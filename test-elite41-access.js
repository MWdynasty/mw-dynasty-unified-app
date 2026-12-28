'use strict';
const assert=require('node:assert/strict');
const {contextFor}=require('./server/lib/elite41-context');
const {programWeek}=require('./server/lib/elite41');
const fixture=require('./test-elite41-fixture');
const c={token:'fake',profile:{role:'coach'},user:{id:'coach'}};
const calendar={startDate:'2026-09-07',coachUserId:'coach'};
const original=global.fetch;
async function test(){
 let calls=0;
 global.fetch=async url=>{
   calls++;
   assert.match(url,/coach_calendar_events/);
   return {ok:true,json:async()=>[{id:'1',starts_at:'2026-09-12T01:00:00Z',ends_at:'2026-09-14T01:00:00Z'}]};
 };
 const load=w=>contextFor(c,{calendar},w,null,'ready','America/Chicago');
 const ctx=await load(1);
 assert.deepEqual(ctx.meetDays,[5,6,7]);
 const after=await load(2);
 assert.equal(after.postMeet,true);
 const plan=await fixture.run(c,()=>programWeek(1,'performance','performance','200',ctx));
 assert.deepEqual(plan.strength.sections.map(x=>x.day),[2]);
 for(const day of plan.track.sessions.slice(4))assert.match(day.work,/Competition rounds/);
 global.fetch=async()=>({ok:false});
 await assert.rejects(()=>load(1),/verify meet/);
 for(const mod of ['mw-auth','mw-coach-auth']){
   const path=require.resolve('./server/lib/'+mod);
   require.cache[path]={loaded:true,exports:{SUPABASE_URL:'https://fixture.invalid',SUPABASE_KEY:'fake',getAccountContext:async()=>c}};
 }
 for(const tier of ['coach_intelligence','coach_core',null]){
   global.fetch=async url=>{
     assert.match(url,/mw_coach_access_tier/);
     calls++;
     return {ok:true,json:async()=>tier};
   };
   for(const endpoint of ['program','coach/program']){
     const res={setHeader(){},status(code){this.code=code;return this},json(){}};
     await require('./server/api/'+endpoint)({method:'GET',headers:{},query:{}},res);
     assert.equal(res.code,403);
   }
 }
 assert.equal(calls,8);
 console.log('PASS: local multi-day meet, post-meet recovery, calendar errors and both Velocity coach gates');
}
test().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{global.fetch=original});
