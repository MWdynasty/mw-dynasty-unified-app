const fs = require('fs');
const assert = require('assert');
const migration = fs.readFileSync('supabase/migrations/20261231194208_universal_club_operating_system.sql','utf8');
for (const required of ['create table if not exists public.mw_clubs','create table if not exists public.mw_club_staff','alter table public.coach_calendar_events','create table if not exists public.mw_club_action_audit','public.mw_club_record_action','enable row level security','idempotency_key','awaiting_confirmation']) assert.ok(migration.includes(required), required);
assert.ok(!migration.includes('PWC'));
assert.ok(!migration.includes('MWdynasty'));
console.log('Universal club operating system migration checks passed');
