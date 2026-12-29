'use strict';
const assert=require('node:assert/strict');
const {programWeek,withMaster,phaseFromWeek,target,normalizeEventGroup,PROGRAM_VERSION}=require('./server/lib/elite41');
const season=require('./server/lib/mw-season-intelligence');
const rows=Array.from({length:287},(_,i)=>[Math.floor(i/7)+1,i%7+1,i%7,7,8,9]);
const fixture={digest:'191d17ae198659cc08b11408d37aaa74abbfda50e6b24e516273a243c0cddc3b',dict:['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday','Test phase','6x100m @80%. Rest: 6 min.','Clean 4x2. Rest: 3 min.'],days:rows,notes:Array(41).fill(['test'])};
const data=process.env.MW_TEST_MASTER?require(process.env.MW_TEST_MASTER):fixture;
assert.throws(()=>programWeek(1));
assert.throws(()=>withMaster({...data,digest:'wrong'},()=>programWeek(1)));
assert.equal(normalizeEventGroup(['200m','100m']),'200');
assert.equal(target('2x100m @80%',[]),null);
assert.equal(target('2x100m @80%',[{verified:true,distance:100,start:'standard',seconds:12}]).fast,15);
const map=season.sourceWeekMap(season.phaseAllocation(41));
let count=0;
withMaster(data,()=>{
 for(let w=1;w<=41;w++){
  assert.equal(map[w].sourceWeek,w);
  assert.equal(phaseFromWeek(w),season.uiPhaseForCode(map[w].phase));
  for(const event of ['100','200','400'])for(const t of ['foundation','development','performance'])for(const s of ['foundation','development','performance']){
   const {track,strength}=programWeek(w,t,s,event);
   assert.equal(track.sessions.length,7);
   assert.equal(track.eventGroup,event);
   assert.equal(track.programVersion,PROGRAM_VERSION);
   assert.deepEqual(strength.sections.map(x=>x.day),w<=20?[1,3,5]:[2,4]);
   assert.ok(track.sessions.every(x=>x.prescribedWork&&x.recovery));
   if(w>20)assert.match(track.sessions[2].work,/Recovery/);
   const stop=programWeek(w,t,s,event,{pain:true});
   assert.equal(stop.strength.sections.length,0);
   assert.ok(stop.track.sessions.every(x=>x.work.startsWith('Hold')));
   for(const meetDays of [[5],[6],[7],[5,6,7]]){
    const plan=programWeek(w,t,s,event,{meetDays});
    assert.ok(plan.strength.sections.every(x=>x.day<meetDays[0]-2));
    for(const d of meetDays)assert.match(plan.track.sessions[d-1].work,/Competition rounds/);
   }
   count++;
  }
 }
});
console.log('Passed',count,'week/event/track/strength combinations with pain and four meet formats');
withMaster(fixture,()=>{
 const {strength}=programWeek(1,'performance','performance','200');
 assert.deepEqual(strength.sections[0].entries[0],['Clean','4x2']);
 assert.equal(strength.sections[0].entries.at(-1)[0],'Loading');
});
