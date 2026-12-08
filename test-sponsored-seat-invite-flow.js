'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');

const app = fs.readFileSync('coach/app.js', 'utf8');

assert.match(app, /No sponsored seat is currently available/);
assert.match(app, /Add Sponsored Seats/);
assert.match(app, /location\.href='\/account\/\?manage=sponsors'/);
assert.match(app, /Sponsored seats are purchased through MW Account & Billing on the web/);

console.log('PASS: invite flow explains unavailable sponsored seats and links to sponsor billing.');
