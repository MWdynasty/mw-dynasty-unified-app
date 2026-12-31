const assert = require('assert');
const { confirmationRequirement } = require('./server/lib/mw-club-action-policy');
assert.equal(confirmationRequirement({ type: 'calendar_create' }).required, false);
const pending = confirmationRequirement({ type: 'club_cancel_event', affectedScope: { label: 'the entire club' } });
assert.equal(pending.required, true); assert.equal(pending.ready, false); assert.match(pending.prompt, /entire club/);
const approved = confirmationRequirement({ type: 'club_cancel_event', confirmed: true, affectedScope: { label: 'the entire club' } });
assert.equal(approved.status, 'approved'); assert.equal(approved.prompt, null);
console.log('Club action confirmation policy checks passed');
