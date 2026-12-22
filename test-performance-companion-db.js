'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { randomUUID } = require('node:crypto');
const { PGlite } = require('@electric-sql/pglite');

async function run() {
  const db = new PGlite();
  const read = path => fs.readFileSync(path, 'utf8');
  try {
    await db.exec(read('test-fixtures/coach-pilot.sql'));
    const sessionSql = read('supabase/migrations/20261011123850_account_isolation_session_and_relationship_guards.sql');
    await db.exec(sessionSql.slice(0, sessionSql.indexOf('grant execute on function public.mw_current_session_active()')) + 'commit;');
    // This fixture isolates the pathway from the billing engine. The separate
    // coach-pilot suite exercises the actual membership implementation.
    await db.exec("create function public.mw_my_feature_access() returns jsonb language sql as $$ select current_setting('test.access')::jsonb $$");
    await db.exec(read('supabase/migrations/20261202000000_performance_companion.sql'));
    await db.exec(read('test-fixtures/companion-placement.sql'));
    const smart=read('supabase/migrations/20260925_season_intelligence_authority_v2.sql');
    await db.exec(smart.slice(smart.indexOf('create or replace function'),smart.indexOf('to authenticated;')+17));
    await db.exec(read('supabase/migrations/20261202000001_companion_transitions.sql'));
    await db.exec(read('supabase/migrations/20261202000002_companion_first_velocity_placement.sql'));
    await db.exec(read('supabase/migrations/20261202000003_companion_legacy_training_guards.sql'));
    await db.exec(read('supabase/migrations/20261202000004_companion_rollout.sql'));
    await db.exec(read('supabase/migrations/20261202000005_companion_pilot_eligibility.sql'));
    await db.exec(read('supabase/migrations/20261202000006_saved_pathway_choice.sql'));
    await db.exec(read('supabase/migrations/20261220000000_reversible_training_pathways.sql'));
    const access = { has_access:true, smart_entry:true, mw_training_system:true, access_mode:'individual_full' };
    const users = [];
    for (let i=0;i<2;i++) {
      const user=randomUUID(), session=randomUUID();
      await db.query('insert into auth.users(id) values($1)',[user]);
      await db.query('insert into auth.sessions(id,user_id) values($1,$2)',[session,user]);
      await db.query("insert into public.profiles(user_id,role,account_status) values($1,'athlete','active')",[user]);
      await db.query('insert into public.athletes(user_id) values($1)',[user]);
      users.push({sub:user,session_id:session,role:'authenticated'});
    }
    const firstAthlete=(await db.query('select id from public.athletes where user_id=$1',[users[0].sub])).rows[0].id;
    const scalar=async(sql,args=[])=>Object.values((await db.query(sql,args)).rows[0])[0];
    // This athlete has never received a Velocity program-state row.
    await db.query("insert into public.athlete_entry_assessments(athlete_id,status) select id,'LEGACY LOCKED' from public.athletes");
    const login=claims=>db.query("select set_config('request.jwt.claims',$1,false)",[JSON.stringify(claims)]);
    const entitlement=value=>db.query("select set_config('test.access',$1,false)",[JSON.stringify(value)]);
    const id=randomUUID();
    const details={category:'track',reps:[{distance_m:100,time_seconds:12,timing_method:'hand',intent:'unknown'}],sets:[]};
    const save=(data=details,confirmed=true,summary='School practice')=>scalar("select public.mw_confirm_external_workout($1,'2026-11-30','manual',$2,$3,$4)",[id,summary,JSON.stringify(data),confirmed]);
    const history=()=>scalar("select count(*)::int from public.mw_external_workout_history('2026-11-01')");
    await db.exec('set role authenticated');
    await login(users[0]);
    await entitlement(access);
    assert.equal(await scalar('select public.mw_training_pathway()'),'independent');
    await assert.rejects(save(),{code:'42501'});
    await entitlement({...access,has_access:false});
    await assert.rejects(scalar('select public.mw_enter_companion()'),{code:'42501'});
    await entitlement(access);
    await scalar('select public.mw_enter_companion()');
    assert.equal(await scalar('select public.mw_training_pathway()'),'external_coach');
    for(const table of ['athlete_strength_checkins','athlete_strength_session_logs','athlete_practice_rep_results']){
      await assert.rejects(db.query('insert into public.'+table+'(athlete_id) values($1)',[firstAthlete]),{code:'42501'});
    }
    await assert.rejects(save(details,false),{code:'22023'});
    await assert.rejects(save({...details,reps:[{}]}),{code:'22023'});
    await assert.rejects(save({...details,verified:true}),{code:'22023'});
    assert.equal(await save(),id);
    assert.equal(await save(),id);
    await assert.rejects(save(details,true,'Different practice'),{code:'23505'});
    assert.equal(await history(),1);
    // A newly connected MW coach immediately becomes the training authority.
    // The dormant Companion enrollment and its history remain available if the
    // relationship later ends, so the athlete does not lose prior records.
    const coach=randomUUID();
    await db.exec('reset role');
    await db.query('insert into auth.users(id) values($1)',[coach]);
    await db.query("insert into public.profiles(user_id,role,account_status) values($1,'coach','active')",[coach]);
    await db.exec('set role authenticated');
    await login(users[0]);
    await db.query("select public.test_set_coach_assignment($1,$2,'active')",[coach,firstAthlete]);
    assert.equal(await scalar('select public.mw_training_pathway()'),'coach_connected');
    await assert.rejects(save(),{code:'42501'});
    assert.equal(await history(),1);
    await db.query("select public.test_set_coach_assignment($1,$2,'ended')",[coach,firstAthlete]);
    assert.equal(await scalar('select public.mw_training_pathway()'),'external_coach');
    assert.equal(await history(),1);
    const moveBack=health=>scalar("select public.mw_return_to_velocity(true,2,'foundation','short',2,2,2,0,1,$1)",[health]);
    await assert.rejects(moveBack('pain'),{code:'22023'});
    assert.equal(await scalar('select public.mw_training_pathway()'),'external_coach');
    const returned=await moveBack('clear');
    assert.equal(returned.locked,false);
    assert.equal(await scalar('select public.mw_training_pathway()'),'independent');
    assert.equal(await history(),1);
    const choose=mode=>scalar("select public.mw_choose_training_mode($1,2,'foundation')",[mode]);
    assert.equal(await scalar('select public.mw_companion_can_enroll()'),true);
    assert.equal(await choose('external_coach'),'external_coach');
    assert.equal(await scalar('select public.mw_training_pathway()'),'external_coach');
    assert.equal(await choose('independent'),'independent');
    assert.equal(await scalar('select public.mw_has_velocity_choice()'),true);
    assert.equal(await history(),1);
    await assert.rejects(save(),{code:'42501'});
    // A dashboard switch is reversible: it preserves Evolve access and history.
    assert.equal(await choose('external_coach'),'external_coach');
    assert.equal(await scalar('select public.mw_training_pathway()'),'external_coach');
    assert.equal(await history(),1);
    await login(users[1]);
    assert.equal(await history(),0);
    await assert.rejects(db.exec('select * from private.mw_external_workouts'),{code:'42501'});
    await login({...users[0],session_id:randomUUID()});
    assert.equal(await history(),0);
    await assert.rejects(save(),{code:'42501'});
    await db.exec('set role anon');
    await assert.rejects(history(),{code:'42501'});
    console.log('Passed disposable PostgreSQL pathway, entitlement, session, ownership, confirmation, provenance and retry tests.');
  } finally { await db.close(); }
}
run().catch(error=>{console.error(error.message,error.code);process.exitCode=1;});
