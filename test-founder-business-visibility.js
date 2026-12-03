const assert=require('node:assert/strict');
const Module=require('node:module');

const apiPath=require.resolve('./server/api/founder');
const originalLoad=Module._load;
const originalFetch=global.fetch;
const calls=[];
Module._load=function(request,parent,isMain){
  if(parent?.filename===apiPath&&request==='../lib/mw-auth')return {SUPABASE_URL:'https://unit.test',SUPABASE_KEY:'test'};
  if(parent?.filename===apiPath&&request==='../lib/founder-auth')return {founderAuth:async()=>({token:'founder',user:{id:'founder-test'},profile:{user_id:'founder-test'}})};
  return originalLoad.call(this,request,parent,isMain);
};
global.fetch=async(url,options={})=>{
  const name=String(url).split('/').pop();
  const args=options.body?JSON.parse(options.body):{};
  calls.push({name,args});
  const rows={
    mw_founder_os_snapshot:args.p_section==='sponsorships'
      ?{items:[{id:'package-1',coach_name:'Coach One'}]}
      :args.p_section==='coaches'
        ?{items:[{user_id:'coach-1',account_status:'active',billing_status:'active',period_end:'2027-01-01T00:00:00Z',cancel_at_period_end:false}]}
        :{items:[{user_id:'athlete-1',account_status:'active',membership_plan:'mw_athlete',membership_status:'active',access_ends_at:'2027-01-01T00:00:00Z'}]},
    mw_founder_sponsor_seat_detail_snapshot:{items:[{package_id:'package-1',seats:[{seat_number:1,status:'active',athlete_name:'Athlete One'}]}]},
    mw_founder_account_activity:{generated_at:'2026-12-03T00:00:00Z',items:[]},
    mw_founder_account_identity_snapshot:{items:[{user_id:args.p_role==='coach'?'coach-1':'athlete-1',email:args.p_role+'@example.test'}]}
  };
  return {ok:true,status:200,json:async()=>rows[name]||{}};
};

const handler=require('./server/api/founder');
function response(){return {statusCode:200,setHeader(){},status(code){this.statusCode=code;return this},json(body){this.body=body;return this}}}

(async()=>{
  try{
    const sponsor=response();
    await handler({method:'GET',query:{section:'sponsorships'},headers:{}},sponsor);
    assert.equal(sponsor.statusCode,200);
    assert.equal(sponsor.body.data.items[0].seats[0].athlete_name,'Athlete One');

    const coaches=response();
    await handler({method:'GET',query:{section:'coaches'},headers:{}},coaches);
    assert.equal(coaches.body.data.items[0].email,'coach@example.test');
    assert.equal(coaches.body.data.items[0].period_end,'2027-01-01T00:00:00Z');

    const athletes=response();
    await handler({method:'GET',query:{section:'athletes'},headers:{}},athletes);
    assert.equal(athletes.body.data.items[0].email,'athlete@example.test');
    assert.equal(athletes.body.data.items[0].membership_plan,'mw_athlete');
    assert(calls.some(x=>x.name==='mw_founder_sponsor_seat_detail_snapshot'));
    console.log('PASS: Founder directories combine current account identity, subscription periods, athlete access state, and sponsored-seat detail.');
  }finally{
    Module._load=originalLoad;
    global.fetch=originalFetch;
    delete require.cache[apiPath];
  }
})().catch(error=>{console.error(error);process.exitCode=1});
