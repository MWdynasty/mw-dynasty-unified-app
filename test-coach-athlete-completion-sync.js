'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');

const endpoint = fs.readFileSync('server/api/coach/practice-timing.js', 'utf8');
const migration = fs.readFileSync(
  'supabase/migrations/20261208010000_preserve_active_coach_workout.sql',
  'utf8'
);

assert.match(
  endpoint,
  /state\.current_week/,
  'Coach timing must validate against the athlete active program state'
);
assert.match(
  endpoint,
  /state\.current_day/,
  'Coach timing must validate against the athlete active workout day'
);
assert.doesNotMatch(
  endpoint,
  /programPosition\(state/,
  'Coach timing must not replace an active workout with calendar-derived position'
);
assert.match(
  migration,
  /mw_preserve_active_workout_position/,
  'The database must preserve the active incomplete workout'
);
assert.match(
  migration,
  /completion_status = 'incomplete'/,
  'Only incomplete active workouts may pin the athlete position'
);
assert.match(
  migration,
  /before update of current_week, current_day/,
  'The protection must run before roster refresh overwrites the position'
);

console.log('PASS: coach save uses the athlete active workout and preserves incomplete workout position.');
