'use strict';
const assert=require('node:assert/strict');
const {coachRepTrackingEnabled}=require('./server/lib/mw-coach-performance-access');

assert.equal(coachRepTrackingEnabled('core'),false);
assert.equal(coachRepTrackingEnabled('intelligence'),true);
assert.equal(coachRepTrackingEnabled('mw_sprint_performance'),true);
assert.equal(coachRepTrackingEnabled(null),false);
console.log('PASS: sprint progression access follows coach plan entitlements');
