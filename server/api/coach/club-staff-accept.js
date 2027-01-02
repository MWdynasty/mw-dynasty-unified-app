const { SUPABASE_URL } = require('../../lib/mw-coach-auth');
const { hashInvitationToken } = require('../../lib/club-invitation-token');
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

async function supabase(path, options = {}) {
  const headers = {
    apikey: SERVICE_KEY,
    Authorization: 'Bearer ' + SERVICE_KEY,
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };
  const response = await fetch(SUPABASE_URL + path, { ...options, headers });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(data?.msg || data?.message || data?.hint || ('Supabase request failed (' + response.status + ')'));
    error.status = response.status;
    throw error;
  }
  return data;
}

module.exports = async function acceptClubStaffInvitation(req, res) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  try {
    if (!SERVICE_KEY) return res.status(503).json({ error: 'Invitation acceptance is not configured.' });
    const body = req.body || {};
    const token = typeof body.invitation_token === 'string' ? body.invitation_token : '';
    const password = typeof body.password === 'string' ? body.password : '';
    if (!token) return res.status(400).json({ error: 'Invitation token is required.', diagnostics: { token_present: false, token_length: 0, hash_match: false } });
    if (token.length > 512) return res.status(400).json({ error: 'Invitation token is invalid.', diagnostics: { token_present: true, token_length: token.length, hash_match: false } });
    if (password.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters.' });

    const tokenHash = hashInvitationToken(token);
    const rows = await supabase('/rest/v1/mw_club_staff_invitations?token_hash=eq.' + encodeURIComponent(tokenHash) + '&select=*');
    const invitation = Array.isArray(rows) ? rows[0] : null;
    const diagnostics = { token_present: true, token_length: token.length, hash_match: Boolean(invitation) };
    if (!invitation) return res.status(404).json({ error: 'Invitation not found.', diagnostics });
    if (invitation.status === 'accepted') return res.status(409).json({ error: 'Invitation has already been accepted.', diagnostics });
    if (!['pending', 'sent'].includes(invitation.status)) return res.status(410).json({ error: 'Invitation is no longer valid.', diagnostics });
    if (new Date(invitation.expires_at).getTime() <= Date.now()) {
      await supabase('/rest/v1/mw_club_staff_invitations?id=eq.' + encodeURIComponent(invitation.id), { method: 'PATCH', body: JSON.stringify({ status: 'expired' }) });
      return res.status(410).json({ error: 'Invitation expired.', diagnostics });
    }

    const users = await supabase('/auth/v1/admin/users?per_page=1000');
    const existing = (users?.users || []).find((user) => String(user.email || '').toLowerCase() === invitation.email_normalized);
    let userId = existing?.id;
    if (userId) {
      await supabase('/auth/v1/admin/users/' + encodeURIComponent(userId), { method: 'PUT', body: JSON.stringify({ password, email_confirm: true, user_metadata: { role: invitation.role } }) });
    } else {
      const created = await supabase('/auth/v1/admin/users', { method: 'POST', body: JSON.stringify({ email: invitation.email_normalized, password, email_confirm: true, user_metadata: { role: invitation.role } }) });
      userId = created.id;
    }
    // Profiles use the app's coach enum; club-staff role remains assistant_coach.
    // Ensure an existing athlete profile is promoted when accepting a staff invite.
    await supabase('/rest/v1/profiles?user_id=eq.' + encodeURIComponent(userId), {
      method: 'PATCH',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({ role: 'coach', account_status: 'active' })
    });
    const now = new Date().toISOString();
    const membership = await supabase('/rest/v1/mw_club_staff?club_id=eq.' + encodeURIComponent(invitation.club_id) + '&user_id=eq.' + encodeURIComponent(userId) + '&select=id');
    const membershipBody = { club_id: invitation.club_id, user_id: userId, role: invitation.role, status: 'active', invited_by: invitation.invited_by, accepted_at: now, revoked_at: null };
    if (Array.isArray(membership) && membership.length) {
      await supabase('/rest/v1/mw_club_staff?id=eq.' + encodeURIComponent(membership[0].id), { method: 'PATCH', body: JSON.stringify(membershipBody) });
    } else {
      await supabase('/rest/v1/mw_club_staff', { method: 'POST', body: JSON.stringify(membershipBody) });
    }
    await supabase('/rest/v1/mw_club_staff_invitations?id=eq.' + encodeURIComponent(invitation.id), { method: 'PATCH', body: JSON.stringify({ status: 'accepted', accepted_at: now, accepted_by: userId }) });
    return res.status(200).json({ ok: true, status: 'accepted', role: invitation.role, redirect: 'https://app.mwdynasty.com/coach/' });
  } catch (error) {
    return res.status(error.status || 500).json({ error: error.message || 'Invitation could not be accepted.' });
  }
};
