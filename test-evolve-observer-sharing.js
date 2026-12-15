'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {PGlite}=require('@electric-sql/pglite');
const ids=Object.fromEntries(['athlete','coach','other','minor','different'].map((name,i)=>[name,'00000000-0000-4000-8000-00000000000'+(i+1)]));
const sql=fs.readFileSync('supabase/migrations/20261214210200_evolve_coach_observers.sql','utf8');
(async()=>{
 const db=new PGlite();
 try{
   await db.exec(`create role anon;create role authenticated;create schema auth;create schema private;
   create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);
   create table public.athletes(id uuid primary key,user_id uuid,date_of_birth date);
   create table public.profiles(user_id uuid primary key,role text,account_status text,first_name text);
   create table public.membership_entitlements(user_id uuid,plan_code text,status text,access_starts_at timestamptz,access_ends_at timestamptz,source text,metadata jsonb);
   create table public.coach_assignments(athlete_id uuid,status text);
   create table private.mw_companion_enrollments(athlete_id uuid primary key);
   create table private.mw_external_workouts(athlete_id uuid,workout_date date,details jsonb,confirmed_at timestamptz,summary text);
   create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
   create function private.mw_authenticated_uid() returns uuid language sql stable as $$select case when current_setting('request.session',true)='active' then auth.uid() end$$;
   create function private.mw_companion_owner() returns uuid language sql stable as $$select id from public.athletes where user_id=private.mw_authenticated_uid()$$;
   create function private.mw_require_companion_access() returns uuid language sql stable as $$select private.mw_companion_owner()$$;
   grant usage on schema public,private,auth to anon,authenticated;`);
   await db.exec(sql);
   for(const [name,id] of Object.entries(ids)){
     await db.query('insert into auth.users values($1,$2,now())',[id,name+'@example.test']);
     if(['athlete','minor','different'].includes(name)){
       await db.query("insert into public.athletes values($1,$1,current_date-(case when $2='minor' then interval '16 years' else interval '25 years' end))",[id,name]);
       await db.query("insert into public.profiles values($1,'athlete','active',$2)",[id,name]);
       await db.query('insert into private.mw_companion_enrollments values($1)',[id]);
       await db.query("insert into public.membership_entitlements values($1,'mw_athlete','active',now()-interval '1 year',null,'stripe','{}')",[id]);
       await db.query("insert into private.mw_external_workouts values($1,current_date,'{\"category\":\"track\",\"effort\":6}',now(),'private notes')",[id]);
     }
   }
   async function login(name,role='authenticated',active=true){
     await db.exec('reset role');
     await db.query("select set_config('request.jwt.claim.sub',$1,false),set_config('request.session',$2,false)",[ids[name]||'',active?'active':'expired']);
     await db.exec('set role '+role);
   }
   const invite=(email='coach@example.test',consent=true)=>db.query('select public.mw_evolve_observer_invite($1,$2) as token',[email,consent]);
   const accept=token=>db.query('select public.mw_evolve_observer_accept($1) as ok',[token]);
   const summary=()=>db.query('select * from public.mw_evolve_observer_summary()');
   await login('athlete');await assert.rejects(invite(),e=>e.code==='42501');
   await db.exec('reset role; update private.mw_evolve_observer_rollout set enabled=true');
   await login('minor');await assert.rejects(invite(),e=>e.code==='42501');
   await login('athlete','anon');await assert.rejects(invite(),e=>e.code==='42501');
   await login('athlete');await assert.rejects(invite('coach@example.test',false),e=>e.code==='42501');
   await assert.rejects(invite('athlete@example.test'),e=>e.code==='22023');
   const token=(await invite()).rows[0].token;
   const row=(await db.query('select * from public.mw_evolve_observer_connections()')).rows[0];
   assert.equal(row.status,'pending');
   await assert.rejects(db.query('select * from private.mw_evolve_observers'),e=>e.code==='42501');
   await login('other');await assert.rejects(accept(token),e=>e.code==='42501');assert.equal((await summary()).rows.length,0);
   await login('coach','authenticated',false);await assert.rejects(accept(token),e=>e.code==='42501');
   await db.exec('reset role'); await db.query('update auth.users set email_confirmed_at=null where id=$1',[ids.coach]);
   await login('coach');await assert.rejects(accept(token),e=>e.code==='42501');
   await db.exec('reset role'); await db.query('update auth.users set email_confirmed_at=now() where id=$1',[ids.coach]);
   await login('coach');assert.equal((await accept(token)).rows[0].ok,true);assert.equal((await accept(token)).rows[0].ok,true);
   const rows=(await summary()).rows;assert.equal(rows.length,1);assert.equal(rows[0].athlete_name,'athlete');
   assert.deepEqual(Object.keys(rows[0].recent_workouts[0]).sort(),['category','date']);
   await login('different');await db.query('select public.mw_evolve_observer_revoke($1)',[row.id]);
   await login('coach');assert.equal((await summary()).rows.length,1);
   await db.exec('reset role');await db.query("update public.membership_entitlements set access_ends_at=now()-interval '1 day' where user_id=$1",[ids.athlete]);
   await login('coach');assert.equal((await summary()).rows.length,0);
   await db.exec('reset role');await db.query('update public.membership_entitlements set access_ends_at=null where user_id=$1',[ids.athlete]);
   await login('athlete');await db.query('select public.mw_evolve_observer_revoke($1)',[row.id]);
   await login('coach');assert.equal((await summary()).rows.length,0);await assert.rejects(accept(token),e=>e.code==='42501');
   await db.exec('reset role');assert.equal((await db.query('select count(*)::int as n from public.coach_assignments')).rows[0].n,0);
   process.env.VERCEL_ENV='production';process.env.MW_EVOLVE_OBSERVER_PREVIEW='true';
   const handler=require('./server/api/evolve-observers');
   const response={status(code){this.code=code;return this},json(){return this}};
   await handler({method:'GET'},response);assert.equal(response.code,undefined);
   console.log('PASS: production-enabled gated, adult, consented, verified-email Evolve observer sharing; isolation, expiry, revocation, limited fields and no coach reassignment');
 }finally{await db.close();}
})().catch(err=>{console.error(err);process.exitCode=1});
