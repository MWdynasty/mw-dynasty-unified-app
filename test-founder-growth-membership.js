'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {PGlite}=require('@electric-sql/pglite');
const founder='11111111-1111-4111-8111-111111111111';
const other='22222222-2222-4222-8222-222222222222';
const member='33333333-3333-4333-8333-333333333333';
const expired='44444444-4444-4444-8444-444444444444';
const sql=fs.readFileSync('supabase/migrations/20261214210100_founder_growth_membership_snapshot.sql','utf8');
async function database(){
 const db=new PGlite();
 try {
  await db.exec(`create role anon; create role authenticated; create schema auth; create schema private;
   create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
   create function private.mw_authenticated_uid() returns uuid language sql stable as $$select case when current_setting('request.session_active',true)='yes' then auth.uid() end$$;
   create table public.profiles(user_id uuid primary key,role text,account_status text);
   create function private.mw_is_founder() returns boolean language sql stable as $$select exists(select 1 from public.profiles where user_id=auth.uid() and role='founder_owner')$$;
   create table public.membership_entitlements(user_id uuid,plan_code text,status text,access_starts_at timestamptz, access_ends_at timestamptz);
   create table public.athletes(user_id uuid,competition_state text);
   grant usage on schema auth,private,public to authenticated,anon;
   insert into public.profiles values ('${founder}','founder_owner','active'),('${other}','coach','active');
   insert into public.membership_entitlements values
   ('${member}','mw_athlete','active',now()-interval '2 days',null),
   ('${member}','mw_athlete','trialing',now()-interval '1 day',null),
   ('${member}','coach_core','cancelled',now()-interval '2 days',now()+interval '1 day'),
   ('${other}','coach_core','active',now()-interval '2 days',null),
   ('${expired}','coach_core','cancelled',now()-interval '2 days',now()-interval '1 day'),
   ('${expired}','coach_core','active',now()+interval '1 day',null),
   ('${expired}','coach_core','past_due',now()-interval '1 day',null),
   (null,'coach_core','active',now()-interval '1 day',null);`);
  await db.exec(sql);
  await db.exec(`create table public.founder_web_events(session_key text,event_type text,created_at timestamptz,source text);
   insert into public.founder_web_events values ('s','signup_start',now()-interval '1 day','mw-referral'),('s','signup_complete',now(),'personal@example.com'),('s','signup_complete',now(),'personal@example.com');
   create table public.billing_transitions(direction text,status text,completed_at timestamptz);
   create table public.billing_subscriptions(beneficiary_user_id uuid,cancel_at_period_end boolean,current_period_end timestamptz,status text);
   create table private.mw_evolve_observers(accepted_by uuid, invite_expires_at timestamptz);
   insert into public.billing_transitions values ('upgrade','completed',now()-interval '40 days'),('upgrade','requested',now());
   insert into public.billing_subscriptions values ('${member}',true,now()+interval '1 day','active');
   insert into private.mw_evolve_observers values ('${other}',now()),('${other}',now()),(null,now()-interval '1 day');`);
  await db.exec(fs.readFileSync('supabase/migrations/20261214210400_founder_lifecycle.sql','utf8'));
  const lifecycle=async()=> (await db.query('select public.mw_founder_lifecycle() as result')).rows[0].result;
  const login=async (role,uid,live)=>{
   await db.exec('reset role');
   await db.query("select set_config('request.jwt.claim.sub',$1,false),set_config('request.session_active',$2,false)",[uid,live?'yes':'no']);
   await db.exec('set role '+role);
  };
  const read=()=>db.query('select public.mw_founder_growth_membership_snapshot() as counts');
  for(const args of [['anon','',false],['authenticated',other,true],['authenticated',founder,false]]){
   await login(...args); await assert.rejects(lifecycle(),e=>e.code==="42501"); await assert.rejects(read(),e=>e.code==='42501');
  }
  await login('authenticated',founder,true);
  assert.deepEqual((await read()).rows[0].counts,{unique_members:2,by_plan:[{plan_code:'coach_core',count:2},{plan_code:'mw_athlete',count:1}],athlete_competition_states:[]});
  await db.exec(`reset role;
    insert into public.athletes values ('${member}','GA');
    insert into public.athletes select gen_random_uuid(), 'AL' from generate_series(1,5);
    insert into public.membership_entitlements select user_id,'mw_athlete','active',now()-interval '1 day',null from public.athletes where competition_state='AL';
    insert into public.athletes values (gen_random_uuid(),'AL');`);
  await login('authenticated',founder,true);
  assert.deepEqual((await read()).rows[0].counts.athlete_competition_states,[{state:'AL',count:5}]);
  await assert.rejects(db.query('select * from public.membership_entitlements'), e=>e.code==='42501');
  await db.exec("reset role; update public.membership_entitlements set access_starts_at=now()-interval '45 days' where status='cancelled'");
  await login('authenticated',founder,true);
  const report=await lifecycle();
  assert.deepEqual(report.sources,[{first_source:'Referral',last_source:'Other',sessions:1,starts:1,submissions:1}]);
  assert.deepEqual(report.observers,{accepted:2,coaches:1,pending:0});
  assert.equal(report.ending,1);
  assert.deepEqual(report.changes,[{direction:'upgrade',days:90,total:1}]);
  assert.deepEqual(report.cohorts.find(x=>x.days===30&&x.plan_code==='coach_core'),{days:30,plan_code:'coach_core',starting:2,retained:1,lost:1,gained:1});
  await db.exec('reset role; delete from public.membership_entitlements');
  await login('authenticated',founder,true);
  assert.deepEqual((await read()).rows[0].counts,{unique_members:0,by_plan:[],athlete_competition_states:[]});
 } finally { await db.close(); }
}
async function websiteApi(){
 const handler=require('./server/api/founder');
 const original=global.fetch;
 try{
  for(const available of [true,false]){
   const response={status(code){this.code=code;return this},setHeader(){},json(body){this.body=body;return this}};
   let role='founder_owner',hits=0;
   global.fetch=async url=>{
    url=String(url); let body,status=200;
    if(url.endsWith('/auth/v1/user'))body={id:founder};
    else if(url.includes('/rest/v1/profiles?'))body=[{user_id:founder,role,account_status:'active'}];
    else if(url.endsWith('/rpc/mw_founder_os_snapshot'))body={sessions_30d:8};
    else if(url.includes('/rest/v1/founder_website_projects?'))body=[];
    else if(url.endsWith('/rpc/mw_founder_growth_membership_snapshot')){hits++; if(available)body={unique_members:0,by_plan:[],athlete_competition_states:[]};else{status=404;body={message:'Unavailable'};}}
    else if(url==='https://mwdynasty.com/'||url==='https://app.mwdynasty.com/')body={};
    else throw new Error('Unexpected URL '+url);
    return {status,ok:status===200,json:async()=>body};
   };
   const req={method:'GET',headers:{authorization:'Bearer fixture'},query:{section:'website'}};
   await handler(req,response);
   assert.equal(response.code,200);
   assert.equal(response.body.data.sessions_30d,8);
   assert.deepEqual(response.body.data.membership_mix,available?{unique_members:0,by_plan:[],athlete_competition_states:[]}:null);
   assert.equal(hits,1);
   role='athlete';
   await handler(req,response);
   assert.equal(response.code,403);assert.equal(hits,1);
  }
 }finally{global.fetch=original;}
}
database().then(websiteApi).then(()=>console.log('PASS: founder-only growth totals; expired access, duplicate plans and unavailable data handled')).catch(e=>{console.error(e);process.exitCode=1});
