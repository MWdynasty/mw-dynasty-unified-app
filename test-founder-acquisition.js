'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {PGlite}=require('@electric-sql/pglite');
const founder='11111111-1111-4111-8111-111111111111';
const other='22222222-2222-4222-8222-222222222222';
const cid='abc12345-abcd-4abc-8abc-222222222222',code='mw-abc12345abcd4abc';
const lead='55555555-5555-4555-8555-555555555555';
async function sql(){
 const db=new PGlite();
 try{
  await db.exec(`create role anon; create role authenticated; create schema auth; create schema private;
    grant usage on schema auth,private,public to anon,authenticated;
    create function auth.uid() returns uuid language sql stable as \$\$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid\$\$;
    create function private.mw_authenticated_uid() returns uuid language sql stable as \$\$select case when current_setting('request.session_active',true)='yes' then auth.uid() end\$\$;
    create function private.mw_is_founder() returns boolean language sql stable as \$\$select auth.uid()='${founder}'::uuid\$\$;
    create table public.profiles(user_id uuid,role text,account_status text);
    insert into public.profiles values ('${founder}','founder_owner','active');
    create table public.founder_crm_leads(id uuid primary key default gen_random_uuid(),lead_type text,name text,organization text,contact_email text);
    create table public.founder_marketing_campaigns(id uuid primary key,name text,channel text,status text,created_at timestamptz);
    create table public.founder_web_events(session_key text,event_type text,source text,campaign text,audience text,page_path text,created_at timestamptz);
    insert into public.founder_marketing_campaigns values ('${cid}','Creator A','mw-influencer','draft',now());
    insert into public.founder_web_events values
     ('one','signup_start','mw-influencer','${code}','athlete','/athlete/signup.html',now()),
     ('one','signup_start','mw-influencer','${code}','athlete','/athlete/signup.html',now()),
     ('one','signup_complete','mw-influencer','${code}','athlete','/athlete/signup.html',now()),
     ('two','signup_start','mw-influencer','${code}','athlete','/athlete/signup.html',now()-interval '31 days'),
     ('three','signup_complete','mw-referral','${code}','athlete','/athlete/signup.html',now()),
     ('four','signup_complete','mw-influencer','${code}','coach','/coach/',now()),
     ('five','signup_start','mw-influencer','mw-unknown','athlete','/athlete/signup.html',now());`);
  await db.exec(fs.readFileSync('supabase/migrations/20261214210300_founder_acquisition_snapshot.sql','utf8'));
  await db.exec(`insert into public.founder_crm_leads (id,lead_type,name,organization,contact_email,pilot_slot,pilot_step)
    values ('${lead}','coach','Synthetic','Club A','private@example.test',1,'candidate');`);
  await assert.rejects(db.exec("insert into public.founder_crm_leads(lead_type,pilot_slot,pilot_step) values ('coach',1,'candidate');"),e=>e.code==='23505');
  for(const v of ["'coach',21,'candidate'","'school',2,'candidate'","'coach',2,null","'coach',null,'candidate'"])
    await assert.rejects(db.exec("insert into public.founder_crm_leads(lead_type,pilot_slot,pilot_step) values ("+v+");"),e=>e.code==='23514');
  const read=()=>db.query('select public.mw_founder_acquisition_snapshot() as data');
  for(const [role,id,live] of [['anon','',false],['authenticated',other,true],['authenticated',founder,false],['authenticated',founder,true]]){
    await db.exec('reset role');
    await db.query("select set_config('request.jwt.claim.sub',$1,false),set_config('request.session_active',$2,false)",[id,live?'yes':'no']);
    await db.exec('set role '+role);
    if(id!==founder||!live){await assert.rejects(read(),e=>e.code==='42501');continue;}
    const d=(await read()).rows[0].data;
    assert.deepEqual(d.pilot,[{id:lead,label:'Club A',pilot_slot:1,pilot_step:'candidate'}]);
    assert.deepEqual(d.campaigns,[{id:cid,name:'Creator A',channel:'mw-influencer',status:'draft',code,signup_starts:1,signup_submissions:1}]);
    assert.equal(d.paid_attribution_available,false);
    assert.equal(d.outreach_delivery_enabled,false);
  }
 }finally{await db.close();}
}
async function api(){
 const handler=require('./server/api/founder');
 const original=global.fetch;
 try{
  let profile='founder_owner',data,steps=[];
  global.fetch=async (url,config={})=>{
    let body;
    if(url.endsWith('/auth/v1/user'))body={id:founder};
    else if(url.includes('/rest/v1/profiles?'))body=[{role:profile,account_status:'active'}];
    else if(url.includes('founder_crm_leads?')){steps.push('lead');body=[{id:lead,contact_email:'coach@example.test'}]}
    else if(url.includes('founder_approvals')){
      if(config.method==='POST'){steps.push('create approval');data=JSON.parse(config.body);body=[{id:'review',...data}]}
      else if(config.method==='PATCH'){steps.push('review');body=[{id:'review',...JSON.parse(config.body)}]}
      else {steps.push('read approval');body=[{id:'review',status:'pending',category:'outreach_draft_review',requested_action:{action:'malicious'},task_id:'unexpected'}]}
    }else throw new Error('Unexpected request '+url);
    return {status:200,ok:true,json:async()=>body};
  };
  async function post(body){const res={status(n){this.code=n;return this},setHeader(){},json(b){this.body=b;return this}};await handler({method:'POST',headers:{authorization:'Bearer fixture'},body},res);return res;}
  assert.equal((await post({action:'save_pilot_slot',id:lead,slot:21,step:'candidate'})).code,400);
  assert.deepEqual(steps,[]);
  const req={action:'prepare_outreach_draft',id:lead,source:'Verified directory',subject:'Test',draft:'Test exact text'};
  profile='coach';assert.equal((await post(req)).code,403);assert.deepEqual(steps,[]);
  profile='founder_owner';assert.equal((await post(req)).code,200);
  assert.deepEqual(steps,['lead','create approval']);
  assert.equal(data.requested_action.delivery_enabled,false);
  assert.match(data.description,/coach@example.test[\s\S]+Test exact text/);
  const reviewed=await post({action:'review_approval',id:'review',decision:'approved'});
  assert.equal(reviewed.code,200);assert.equal(reviewed.body.executed,false);assert.equal(reviewed.body.queued,false);
  assert.deepEqual(steps,['lead','create approval','read approval','review']);
 }finally{global.fetch=original;}
}
sql().then(api).then(()=>console.log('PASS: 20 unique pilot places, founder-only acquisition data, deduplication and draft approval without send or queue')).catch(e=>{console.error(e);process.exitCode=1});
