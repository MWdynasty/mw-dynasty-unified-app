const assert = require('assert');
const { generateInvitationToken, hashInvitationToken, invitationTokenFromUrl } = require('./server/lib/club-invitation-token');
const token = generateInvitationToken();
assert.ok(token.length >= 40);
assert.strictEqual(hashInvitationToken(token).length, 64);
assert.notStrictEqual(hashInvitationToken(token), hashInvitationToken(token + 'x'));
assert.strictEqual(invitationTokenFromUrl('https://app.mwdynasty.com/coach/club-invite.html#invitation_token=' + encodeURIComponent(token)), token);
assert.strictEqual(invitationTokenFromUrl('https://app.mwdynasty.com/coach/club-invite.html'), null);
console.log('club invitation token tests passed');
