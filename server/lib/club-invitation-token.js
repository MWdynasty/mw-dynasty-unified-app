const crypto = require('crypto');
function generateInvitationToken() { return crypto.randomBytes(32).toString('base64url'); }
function hashInvitationToken(token) { return crypto.createHash('sha256').update(String(token), 'utf8').digest('hex'); }
function invitationTokenFromUrl(urlLike) {
  const url = new URL(String(urlLike), 'https://app.mwdynasty.com');
  const fragment = new URLSearchParams(url.hash.startsWith('#') ? url.hash.slice(1) : url.hash);
  return fragment.get('invitation_token') || null;
}
module.exports = { generateInvitationToken, hashInvitationToken, invitationTokenFromUrl };
