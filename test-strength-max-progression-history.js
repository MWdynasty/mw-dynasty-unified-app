'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs');
const {PGlite}=require('@electric-sql/pglite');
const migration=fs.readFileSync('supabase/migrations/20261206010000_strength_max_progression_history.sql','utf8');

async function run(){
  const db=new PGlite();
  try{
    await db.exec(`
      create role anon;
      create role authenticated;
      create schema auth;
      create function auth.uid() returns uuid language sql stable as $$
        select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
      $$;
      create table public.athletes(id uuid primary key,user_id uuid not null,created_at timestamptz default now());
      create table public.athlete_prs(athlete_id uuid not null,event text not null,time_seconds numeric,date_recorded date,verified boolean,timing_method text,mark_type text);
      create table public.athlete_strength_max_history(
        athlete_id uuid not null,power_clean_max numeric,front_squat_max numeric,
        back_squat_max numeric,deadlift_max numeric,deadlift_type text not null,
        weight_unit text not null,last_max_test date,recorded_at timestamptz not null,
        change_source text not null
      );
      grant usage on schema public,auth to authenticated,anon;
      grant execute on function auth.uid() to authenticated,anon;
    `);
    await db.exec(migration);
    await db.query('insert into public.athletes(id,user_id) values($1,$2),($3,$4)',[
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','11111111-1111-4111-8111-111111111111',
      'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','22222222-2222-4222-8222-222222222222'
    ]);
    await db.query(`insert into public.athlete_strength_max_history values
      ($1,180,225,275,315,'conventional','lb',null,'2026-01-01T00:00:00Z','baseline'),
      ($1,185,230,285,325,'conventional','lb',null,'2026-02-01T00:00:00Z','profile_update'),
      ($2,100,150,200,250,'trap_bar','kg',null,'2026-02-01T00:00:00Z','baseline')`,[
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
    ]);
    await db.query(`insert into public.athlete_prs values
      ($1,'100m',11.8,'2026-02-02',true,'electronic','personal_best'),
      ($2,'200m',24.2,'2026-02-03',false,'hand','personal_best')`,[
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
    ]);
    await db.exec('set role authenticated');
    await db.query("select set_config('request.jwt.claim.sub',$1,false)",['11111111-1111-4111-8111-111111111111']);
    const own=(await db.query('select public.mw_get_athlete_progression_records() as data')).rows[0].data;
    assert.equal(own.strength_max_history.length,2);
    assert.equal(own.strength_max_history[0].front_squat_max,225);
    assert.equal(own.strength_max_history[1].front_squat_max,230);
    assert.equal(own.personal_records.length,1);
    assert.equal(own.personal_records[0].event,'100m');
    assert.equal(own.personal_records[0].verified,true);
    await db.query("select set_config('request.jwt.claim.sub',$1,false)",['22222222-2222-4222-8222-222222222222']);
    const other=(await db.query('select public.mw_get_athlete_progression_records() as data')).rows[0].data;
    assert.equal(other.strength_max_history.length,1);
    assert.equal(other.strength_max_history[0].deadlift_max,250);
    assert.equal(other.personal_records.length,1);
    assert.equal(other.personal_records[0].event,'200m');
    console.log('PASS: strength max history and sprint PRs are returned only to their owner');
  }finally{await db.close()}
}
run().catch(error=>{console.error(error);process.exitCode=1});
