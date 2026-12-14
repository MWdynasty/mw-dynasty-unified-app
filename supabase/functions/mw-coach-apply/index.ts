import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const headers = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "content-type, apikey, authorization, x-client-info",
  "access-control-allow-methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers });
const clean = (v: unknown, n = 300) => String(v ?? "").trim().slice(0, n);

async function sha256Hex(value: string) {
  const data = new TextEncoder().encode(value);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function secretKey() {
  const raw = Deno.env.get("SUPABASE_SECRET_KEYS") || "";
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed?.default) return String(parsed.default);
    } catch {}
  }
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
}

function adminHeaders(key: string, extra: Record<string, string> = {}) {
  const out: Record<string, string> = { apikey: key, ...extra };
  if (!key.startsWith("sb_secret_")) out.authorization = `Bearer ${key}`;
  return out;
}

async function readRows(resp: Response) {
  return await resp.json().catch(() => []);
}

const disposableDomains = new Set([
  "mailinator.com", "guerrillamail.com", "10minutemail.com", "tempmail.com",
  "throwawaymail.com", "yopmail.com", "sharklasers.com", "getnada.com",
  "temp-mail.org", "emailondeck.com",
]);

function normalizeToken(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

async function verifyPublicReference(reference: string, first: string, last: string, organization: string | null) {
  const value = reference.trim();
  if (!/^https?:\/\//i.test(value)) return { reachable: false, matched: false, reason: "Reference is not a web URL." };
  try {
    const host = new URL(value).hostname.toLowerCase();
    if (host === "localhost" || host === "::1" || host.startsWith("127.") || host.startsWith("10.") || host.startsWith("192.168.") || host.startsWith("169.254.") || /^172\\.(1[6-9]|2[0-9]|3[0-1])\\./.test(host)) {
      return { reachable: false, matched: false, reason: "Private network references are not accepted." };
    }
    const response = await fetch(value, { method: "GET", redirect: "follow", signal: AbortSignal.timeout(5000) });
    if (!response.ok) return { reachable: false, matched: false, reason: `Reference returned HTTP ${response.status}.` };
    const text = (await response.text()).slice(0, 120000).toLowerCase();
    const firstToken = normalizeToken(first);
    const lastToken = normalizeToken(last);
    const orgToken = organization ? normalizeToken(organization) : "";
    const searchable = normalizeToken(text);
    const nameMatched = Boolean(firstToken && lastToken && searchable.includes(firstToken) && searchable.includes(lastToken));
    const organizationMatched = Boolean(orgToken && searchable.includes(orgToken));
    return {
      reachable: true,
      matched: nameMatched || organizationMatched,
      nameMatched,
      organizationMatched,
      reason: nameMatched || organizationMatched ? "Public reference matched applicant details." : "Public reference was reachable but did not match applicant details.",
    };
  } catch {
    return { reachable: false, matched: false, reason: "Public reference could not be reached automatically." };
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return json({ ok: true });
  if (req.method !== "POST") return json({ ok: false, error: "POST only" }, 405);

  try {
    const payload = await req.json().catch(() => ({})) as Record<string, unknown>;
    const email = clean(payload.email, 320).toLowerCase();
    const first = clean(payload.first_name, 80);
    const last = clean(payload.last_name, 80);
    const organization = clean(payload.organization, 160) || null;
    const coachTitle = clean(payload.coach_title, 120) || null;
    const coachingLevel = clean(payload.coaching_level, 100) || null;
    const websiteOrSocial = clean(payload.website_or_social, 300) || null;
    const reason = clean(payload.reason, 2000);
    const years = Number.isFinite(Number(payload.years_coaching))
      ? Math.max(0, Math.min(80, Number(payload.years_coaching)))
      : null;

    if (!/^\S+@\S+\.\S+$/.test(email) || !first || !last || reason.length < 20) {
      return json({ ok: false, error: "Complete your name, valid email, and a short reason for requesting coach access." }, 400);
    }

    const url = Deno.env.get("SUPABASE_URL") || "";
    const key = secretKey();
    if (!url || !key) return json({ ok: false, error: "Coach application service unavailable." }, 503);
    const base = adminHeaders(key);

    const rawIp = (req.headers.get("x-forwarded-for") || req.headers.get("cf-connecting-ip") || "unknown")
      .split(",")[0].trim();
    const requestFingerprint = await sha256Hex(`mw-coach-apply|${rawIp}`);
    const emailDomain = email.split("@")[1] || "";
    const disposableEmail = disposableDomains.has(emailDomain);
    const cutoff = new Date(Date.now() - 60 * 60 * 1000).toISOString();

    const rateResp = await fetch(
      `${url}/rest/v1/coach_access_applications?request_fingerprint=eq.${encodeURIComponent(requestFingerprint)}&created_at=gte.${encodeURIComponent(cutoff)}&select=id`,
      { headers: base },
    );
    if (!rateResp.ok) throw new Error(`Rate-limit lookup failed (${rateResp.status})`);
    const recent = await readRows(rateResp);
    if (Array.isArray(recent) && recent.length >= 5) {
      return json({ ok: false, error: "Too many applications from this network. Please try again later." }, 429);
    }

    const priorResp = await fetch(
      `${url}/rest/v1/coach_access_applications?email_normalized=eq.${encodeURIComponent(email)}&status=in.(pending,approved,invited,activated)&select=id,status,verification_status&limit=1`,
      { headers: base },
    );
    if (!priorResp.ok) throw new Error(`Duplicate lookup failed (${priorResp.status})`);
    const prior = await readRows(priorResp);
    if (Array.isArray(prior) && prior.length) {
      const existing = prior[0] as Record<string, unknown>;
      return json({
        ok: true,
        status: existing.status || "pending",
        verification_status: existing.verification_status || "pending",
        message: "An application already exists for this email.",
      });
    }

    // Deterministic blocks are the only automatic denial path. Missing or conflicting
    // information is never denied; it is routed to review.
    const blockQueries = [
      `block_type=eq.email&block_value=ilike.${encodeURIComponent(email)}`,
      `block_type=eq.domain&block_value=ilike.${encodeURIComponent(emailDomain)}`,
      `block_type=eq.request_fingerprint&block_value=eq.${encodeURIComponent(requestFingerprint)}`,
    ];
    let block: Record<string, unknown> | null = null;
    for (const query of blockQueries) {
      const blockResp = await fetch(
        `${url}/rest/v1/coach_verification_blocks?${query}&active=eq.true&select=block_type,reason&limit=1`,
        { headers: base },
      );
      if (!blockResp.ok) throw new Error(`Verification block lookup failed (${blockResp.status})`);
      const rows = await readRows(blockResp);
      if (Array.isArray(rows) && rows[0]) {
        block = rows[0] as Record<string, unknown>;
        break;
      }
    }

    const publicReference = websiteOrSocial
      ? await verifyPublicReference(websiteOrSocial, first, last, organization)
      : { reachable: false, matched: false, reason: "No public reference supplied." };
    const missing: string[] = [];
    if (!organization) missing.push("organization");
    if (!coachingLevel) missing.push("coaching_level");
    if (!websiteOrSocial) missing.push("website_or_social");
    if (websiteOrSocial && (!publicReference.reachable || !publicReference.matched)) missing.push("public_reference_verification");

    const evidence = {
      evaluator: "mw-coach-apply",
      version: "2026-12-14.1",
      checks: {
        valid_email: true,
        name_present: true,
        reason_present: true,
        organization_present: Boolean(organization),
        coach_title_present: Boolean(coachTitle),
        coaching_level_present: Boolean(coachingLevel),
        years_coaching_present: years !== null,
        website_or_social_present: Boolean(websiteOrSocial),
        deterministic_block_match: Boolean(block),
        disposable_email_domain: disposableEmail,
        public_reference_reachable: publicReference.reachable,
        public_reference_matched: publicReference.matched,
        public_reference_name_matched: Boolean(publicReference.nameMatched),
        public_reference_organization_matched: Boolean(publicReference.organizationMatched),
      },
      missing_fields: missing,
      email_domain: emailDomain,
      request_fingerprint_sha256: requestFingerprint,
      public_reference_reason: publicReference.reason,
    };

    let status = "pending";
    let verificationStatus = "needs_review";
    let decisionMode = "automatic";
    let decisionReason = "Application needs review because required coaching details are missing.";
    let verificationScore = Math.max(0, 100 - missing.length * 15);
    let paymentStatus = "not_ready";

    if (disposableEmail) {
      status = "rejected";
      verificationStatus = "denied";
      decisionReason = "Automatic denial: disposable email domains are not accepted for Coach accounts.";
      verificationScore = 0;
    } else if (block) {
      status = "rejected";
      verificationStatus = "denied";
      decisionReason = `Automatic denial: ${clean(block.reason, 500) || "a verification block matched this application."}`;
      verificationScore = 0;
    } else if (missing.length === 0) {
      status = "approved";
      verificationStatus = "auto_approved";
      decisionReason = "Automatic approval: identity and required coaching evidence were supplied and no deterministic block matched.";
      verificationScore = 100;
      paymentStatus = "ready";
    }

    const body = {
      email,
      email_domain: emailDomain,
      first_name: first,
      last_name: last,
      organization,
      coach_title: coachTitle,
      city: clean(payload.city, 100) || null,
      state: clean(payload.state, 80) || null,
      coaching_level: coachingLevel,
      years_coaching: years,
      website_or_social: websiteOrSocial,
      reason,
      status,
      verification_status: verificationStatus,
      decision_mode: decisionMode,
      verification_score: verificationScore,
      verification_evidence: evidence,
      verification_checked_at: new Date().toISOString(),
      decision_reason: decisionReason,
      payment_status: paymentStatus,
      request_fingerprint: requestFingerprint,
      rejection_reason: (block || disposableEmail) ? decisionReason : null,
    };

    const insertResp = await fetch(`${url}/rest/v1/coach_access_applications`, {
      method: "POST",
      headers: adminHeaders(key, { "content-type": "application/json", "prefer": "return=representation" }),
      body: JSON.stringify(body),
    });
    const inserted = await readRows(insertResp);
    if (!insertResp.ok || !Array.isArray(inserted) || !inserted[0]?.id) {
      console.error("MW coach application insert failed", insertResp.status, inserted);
      return json({ ok: false, error: "Coach application could not be submitted." }, 500);
    }

    const application = inserted[0] as Record<string, unknown>;
    const applicationId = String(application.id);

    // Keep Founder OS informed of the workflow state, without requiring Founder action.
    const journey = {
      coach_application_id: applicationId,
      audience: "coach",
      channel: "website",
      stage: block ? "verification" : missing.length ? "verification" : "membership",
      status: block ? "blocked" : "in_progress",
      verification_status: verificationStatus,
      payment_status: paymentStatus,
      last_completed_stage: missing.length || block ? null : "verification",
      metadata: { decision_mode: decisionMode, decision_reason: decisionReason },
    };
    const journeyResp = await fetch(`${url}/rest/v1/onboarding_journeys`, {
      method: "POST",
      headers: adminHeaders(key, { "content-type": "application/json", "prefer": "resolution=merge-duplicates,return=minimal" }),
      body: JSON.stringify(journey),
    });
    if (!journeyResp.ok) console.error("Coach onboarding journey write failed", journeyResp.status);

    if (disposableEmail || block) {
      return json({
        ok: true,
        status: "rejected",
        verification_status: "denied",
        message: "Your request was not approved under the coach access requirements.",
      });
    }

    if (missing.length) {
      return json({
        ok: true,
        status: "pending",
        verification_status: "needs_review",
        message: "Your request was received and will be reviewed because some coaching details are missing.",
      });
    }

    // Automatic verification creates only a secure account setup invitation. It does
    // not activate a paid tier or create a coach entitlement; Stripe/Apple payment
    // confirmation remains the access gate.
    const inviteResp = await fetch(`${url}/auth/v1/invite`, {
      method: "POST",
      headers: adminHeaders(key, { "content-type": "application/json" }),
      body: JSON.stringify({
        email,
        data: {
          first_name: first,
          last_name: last,
          account_type: "coach",
          mw_application_id: applicationId,
        },
        redirect_to: "https://app.mwdynasty.com/coach/?onboarding=membership",
      }),
    });
    const invitedUser = await readRows(inviteResp);
    if (!inviteResp.ok || !invitedUser?.id) {
      console.error("Automatic coach setup invitation failed", inviteResp.status, invitedUser);
      return json({
        ok: true,
        status: "approved",
        verification_status: "auto_approved",
        payment_status: "ready",
        message: "Coach verification passed. Account setup will be retried automatically; payment is still required before product access.",
      });
    }

    const patchResp = await fetch(`${url}/rest/v1/coach_access_applications?id=eq.${encodeURIComponent(applicationId)}`, {
      method: "PATCH",
      headers: adminHeaders(key, { "content-type": "application/json", "prefer": "return=minimal" }),
      body: JSON.stringify({ status: "invited", coach_user_id: invitedUser.id, invited_at: new Date().toISOString() }),
    });
    if (!patchResp.ok) console.error("Automatic coach invitation state update failed", patchResp.status);

    const linkJourneyResp = await fetch(`${url}/rest/v1/onboarding_journeys?coach_application_id=eq.${encodeURIComponent(applicationId)}`, {
      method: "PATCH",
      headers: adminHeaders(key, { "content-type": "application/json", "prefer": "return=minimal" }),
      body: JSON.stringify({ user_id: invitedUser.id, stage: "membership", status: "in_progress", verification_status: "auto_approved", payment_status: "ready" }),
    });
    if (!linkJourneyResp.ok) console.error("Automatic coach onboarding link failed", linkJourneyResp.status);

    return json({
      ok: true,
      status: "invited",
      verification_status: "auto_approved",
      payment_status: "ready",
      message: "Coach approved automatically. A secure account setup link was sent. Membership payment is still required before coach access activates.",
    });
  } catch (error) {
    console.error("MW coach application error", error);
    return json({ ok: false, error: "Coach application could not be submitted." }, 500);
  }
});
