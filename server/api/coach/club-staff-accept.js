const crypto = require('crypto');
const { SUPABASE_URL, SUPABASE_KEY, bearer } = require('../../lib/mw-coach-auth');

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  try {
    const token = String(req.body?.invitation_token || req.body?.token || '');
    const password = String(req.body?.password || '');
    const email = String(req.body?.email || '').trim().toLowerCase();
    if (!token && !email) return res.status(400).json({ error: 'Invitation link or invited email is required.' });
    if (password && password.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters.' });
    const hash = token ? crypto.createHash('sha256').update(token).digest('hex') : '';
    const lookup = token ? await fetch(`${SUPABASE_URL}/rest/v1/mw_club_staff_invitations?token_hash=eq.${hash}&select=*`, { headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` } }) : null;
    const rows = lookup ? await lookup.json() : [];
    let inv = rows?.[0];
    if (!inv) {
      const auth = bearer(req);
      if (auth) {
        const current = await (await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${auth}` } })).json();
        if (current?.email) {
          const fallback = await fetch(`${SUPABASE_URL}/rest/v1/mw_club_staff_invitations?email_normalized=eq.${encodeURIComponent(String(current.email).toLowerCase())}&status=in.(pending,sent)&order=created_at.desc&limit=1&select=*`, { headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` } });
          inv = (await fallback.json())?.[0];
        }
      }
    }
    if (!inv && email) {
      const usersResponse = await fetch(`${SUPABASE_URL}/auth/v1/admin/users?per_page=1000`, { headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` } });
      const usersData = await usersResponse.json();
      const confirmed = (usersData.users || []).some(u => String(u.email || '').toLowerCase() === email && u.email_confirmed_at);
      if (confirmed) {
        const fallback = await fetch(`${SUPABASE_URL}/rest/v1/mw_club_staff_invitations?email_normalized=eq.${encodeURIComponent(email)}&status=in.(pending,sent)&order=created_at.desc&limit=1&select=*`, { headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` } });
        inv = (await fallback.json())?.[0];
      }
    }
    if (!inv) return res.status(404).json({ error: 'Invitation not found.' });
    if (new Date(inv.expires_at) < new Date() && inv.status !== 'accepted') return res.status(410).json({ error: 'Invitation expired.' });
    if (inv.status === 'accepted') return res.json({ ok: true, status: 'accepted', role: inv.role });
    let userId;
    const authToken = bearer(req);
    if (authToken) {
      const current = await (await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${authToken}` } })).json();
      if (current?.id && String(current.email || '').toLowerCase() === inv.email_normalized) userId = current.id;
    }
    const adminHeaders = { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`, 'Content-Type': 'application/json' };
    if (!userId) {
      const usersResponse = await fetch(`${SUPABASE_URL}/auth/v1/admin/users?per_page=1000`, { headers: adminHeaders });
      const usersData = await usersResponse.json();
      const existing = (usersData.users || []).find(u => String(u.email || '').toLowerCase() === inv.email_normalized);
      if (existing) userId = existing.id;
      if (!userId) {
        if (!password) return res.status(400).json({ error: 'Create a password to accept this invitation.' });
        const created = await fetch(`${SUPABASE_URL}/auth/v1/admin/users`, { method: 'POST', headers: adminHeaders, body: JSON.stringify({ email: inv.email_normalized, password, email_confirm: true }) });
        const createdData = await created.json();
        if (!created.ok) return res.status(400).json({ error: createdData.msg || createdData.message || 'Coach account could not be created.' });
        userId = createdData.id;
      } else if (password) {
        const updated = await fetch(`${SUPABASE_URL}/auth/v1/admin/users/${userId}`, { method: 'PUT', headers: adminHeaders, body: JSON.stringify({ password, email_confirm: true }) });
        if (!updated.ok) return res.status(400).json({ error: 'Coach password could not be saved.' });
      }
    }
    const now = new Date().toISOString();
    await fetch(`${SUPABASE_URL}/rest/v1/mw_club_staff_invitations?id=eq.${inv.id}`, { method: 'PATCH', headers: { ...adminHeaders, Prefer: 'return=minimal' }, body: JSON.stringify({ status: 'accepted', accepted_at: now, accepted_by: userId }) });
    await fetch(`${SUPABASE_URL}/rest/v1/mw_club_staff`, { method: 'POST', headers: { ...adminHeaders, Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ club_id: inv.club_id, user_id: userId, role: inv.role, status: 'active', invited_by: inv.invited_by, accepted_at: now }) });
    return res.json({ ok: true, status: 'accepted', role: inv.role });
  } catch (e) { return res.status(500).json({ error: e.message }); }
};
