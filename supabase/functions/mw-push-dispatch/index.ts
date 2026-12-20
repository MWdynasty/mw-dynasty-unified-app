import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });

function b64url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function textBytes(value: string): Uint8Array {
  return new TextEncoder().encode(value);
}

function decodeSigningKey(input: string): Uint8Array {
  let value = input.trim();
  for (let pass = 0; pass < 2; pass++) {
    value = value.replace(/^APNS_PRIVATE_KEY\s*=\s*/i, "").replace(/^["'\x60]|["'\x60]$/g, "")
      .replace(/\\+[rn]/g, "\n").trim();
    const block = value.match(/-----BEGIN PRIVATE KEY-----([\s\S]*?)-----END PRIVATE KEY-----/);
    const raw = (block?.[1] ?? value).replace(/\s/g, "").replace(/-/g, "+").replace(/_/g, "/");
    let binary;
    try { binary = atob(raw); } catch { throw new Error("Invalid APNs key encoding"); }
    if (binary.charCodeAt(0) === 0x30) return Uint8Array.from(binary, c => c.charCodeAt(0));
    value = binary;
  }
  throw new Error("APNs requires a PKCS8 signing key");
}

async function apnsJwt(): Promise<string> {
  const keyId = Deno.env.get("APNS_KEY_ID");
  const teamId = Deno.env.get("APNS_TEAM_ID");
  const pem = Deno.env.get("APNS_PRIVATE_KEY")?.replace(/\\n/g, "\n");
  if (!keyId || !teamId || !pem) throw new Error("APNs credentials are not configured");
  const der = decodeSigningKey(pem);
  const cryptoKey = await crypto.subtle.importKey("pkcs8", der, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const header = b64url(textBytes(JSON.stringify({ alg: "ES256", kid: keyId })));
  const payload = b64url(textBytes(JSON.stringify({ iss: teamId, iat: Math.floor(Date.now() / 1000) })));
  const signature = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, cryptoKey, textBytes(`${header}.${payload}`)));
  return `${header}.${payload}.${b64url(signature)}`;
}

async function audience(record: Record<string, unknown>, table: string): Promise<string | null> {
  if (table === "coach_notifications") return typeof record.coach_user_id === "string" ? record.coach_user_id : null;
  if (table === "athlete_notifications" && typeof record.athlete_id === "string") {
    const { data } = await admin.from("athletes").select("user_id").eq("id", record.athlete_id).maybeSingle();
    return data?.user_id ?? null;
  }
  return null;
}

function preferenceFor(record: Record<string, unknown>): string | null {
  const type = String(record.notification_type ?? "").toLowerCase();
  if (type.includes("scripture") || type.includes("bible")) return "scripture_encouragement";
  if (type.includes("coach_mus")) return "coach_mus_motivation";
  if (type.includes("inactivity") || type.includes("workout_reminder")) return "inactivity_reminders";
  if (type.includes("weekly") || type.includes("progress_summary")) return "progress_summaries";
  if (type.includes("adaptive") || type.includes("progress") || type.includes("personal_record") || type === "pr") return "adaptive_updates";
  return null;
}

function localHour(timezone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());
  return Number(parts.find((part) => part.type === "hour")?.value ?? "0");
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  try {
    const event = await req.json();
    const data = event?.data && typeof event.data === "object" ? event.data : {};
    const table = String(event.table ?? data.table ?? event.event?.table ?? "");
    let rawRecord = event.record ?? event.new_record ?? data.record ?? data.new_record ?? event.event?.record ?? event;
    if (typeof rawRecord === "string") {
      try { rawRecord = JSON.parse(rawRecord); } catch { rawRecord = {}; }
    }
    const record = (rawRecord && typeof rawRecord === "object" ? rawRecord : {}) as Record<string, unknown>;
    if (table !== "athlete_notifications" && table !== "coach_notifications") return Response.json({ ignored: true });
    let userId = await audience(record, table);
    if (!userId && table === "athlete_notifications") {
      const notificationId = record.id ?? data.id ?? event.id;
      if (typeof notificationId === "string") {
        const { data: notification, error: notificationError } = await admin
          .from("athlete_notifications").select("athlete_id").eq("id", notificationId).maybeSingle();
        if (notificationError) throw notificationError;
        if (typeof notification?.athlete_id === "string") {
          userId = await audience({ athlete_id: notification.athlete_id }, table);
        }
      }
    }
    if (!userId) {
      console.warn("Push event has no resolvable recipient", { table, eventKeys: Object.keys(event ?? {}), recordKeys: Object.keys(record) });
      return Response.json({ ignored: true, reason: "no-recipient", table, recordKeys: Object.keys(record) });
    }

    const { data: preferences, error: preferenceError } = await admin
      .from("mw_notification_preferences").select("*").eq("user_id", userId).maybeSingle();
    if (preferenceError) throw preferenceError;
    if (!preferences?.push_enabled) return Response.json({ sent: 0, reason: "push-disabled" });

    const preference = preferenceFor(record);
    if (preference && preferences[preference] === false) {
      return Response.json({ sent: 0, reason: "category-disabled" });
    }
    const timezone = String(preferences.timezone || "America/Chicago");
    const hour = localHour(timezone);
    if (preferences.quiet_hours_enabled && (hour >= 21 || hour < 7)) {
      return Response.json({ sent: 0, reason: "quiet-hours" });
    }

    const bundleId = Deno.env.get("APNS_BUNDLE_ID") ?? "com.mwdynasty.app";
    const { data: devices, error } = await admin.from("mw_push_devices")
      .select("id,device_token").eq("user_id", userId).eq("environment", "production")
      .eq("app_bundle_id", bundleId).is("disabled_at", null);
    if (error) throw error;
    if (!devices?.length) return Response.json({ sent: 0, reason: "no-devices" });

    const notificationId = String(record.id ?? "");
    if (!notificationId) return Response.json({ sent: 0, reason: "no-notification-id" });
    const jwt = await apnsJwt();
    const { data: claimed, error: claimError } = await admin.rpc("mw_claim_push_delivery", {
      p_user_id: userId,
      p_notification_id: notificationId,
      p_daily_limit: Number(preferences.max_daily_pushes ?? 3),
    });
    if (claimError) throw claimError;
    if (!claimed) return Response.json({ sent: 0, reason: "daily-limit-or-duplicate" });

    const title = String(record.title ?? "MW Dynasty");
    const body = String(record.body ?? "You have a new MW Dynasty update.");
    const results = [];
    for (const device of devices) {
      const response = await fetch(`https://api.push.apple.com/3/device/${encodeURIComponent(device.device_token)}`, {
        method: "POST",
        headers: { authorization: `bearer ${jwt}`, "apns-push-type": "alert", "apns-topic": bundleId, "content-type": "application/json" },
        body: JSON.stringify({ aps: { alert: { title, body }, sound: "default", badge: 1 } }),
      });
      results.push(response.status);
      const failure = response.ok ? null : await response.json().catch(() => null);
      if (!response.ok) console.warn("Apple rejected push", response.status, failure?.reason);
      if (failure?.reason === "BadDeviceToken" || response.status === 410) {
        await admin.from("mw_push_devices").update({ disabled_at: new Date().toISOString() }).eq("id", device.id);
      }
    }
    return Response.json({ sent: results.filter((status) => status >= 200 && status < 300).length, statuses: results });
  } catch (error) {
    console.error("mw-push-dispatch failed", error instanceof Error ? error.message : "unknown error");
    return Response.json({ error: "Push dispatch failed" }, { status: 500 });
  }
});
