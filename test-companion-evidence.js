'use strict';
const assert=require('node:assert/strict');
const {companionEvidence}=require('./server/lib/mw-companion-evidence');
const reps=[12,11,13].map((time_seconds,i)=>({distance_m:100,time_seconds,timing_method:i===2?'electronic':'hand',intent:'unknown'}));
const result=companionEvidence([{date:'2026-12-01',details:{reps,sets:[]}},{date:'2026-12-01',details:{reps:[],sets:[{exercise:'Squat',reps:5,unit:'lb',weight:95}]}}]);
assert.equal(result.sessions,2);
assert.equal(result.practiceDays,1);
assert.equal(result.distanceMeters,300);
assert.equal(result.strengthSets,1);
assert.deepEqual(result.fastestRecorded.map(r=>r.seconds),[13,11]);
assert.equal(companionEvidence([]).fastestRecorded.length,0);
console.log('Monthly evidence: sessions, distinct days, distance, strength and comparable timing groups passed.');
const vm=require('node:vm'),fs=require('node:fs');
const config=fs.readFileSync('server/lib/mw-companion-runtime.js','utf8');
function flags(env){const ctx={process:{env},module:{exports:{}}};vm.runInNewContext(config,ctx);return ctx.module.exports;}
assert.equal(flags({VERCEL_ENV:'production'}).companionEnabled,false);
assert.equal(flags({VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:'unrelated',MW_PERFORMANCE_COMPANION_ENABLED:'true'}).companionEnabled,false);
assert.equal(flags({VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:'feature/performance-companion'}).companionEnabled,true);
const candidate=flags({VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:'fix/evolve-progression-log-sync-20261207'});
assert.equal(candidate.companionPreview,true);
const stagingHeaders=JSON.parse(fs.readFileSync('vercel.json')).headers.find(rule=>rule.has?.some(match=>match.value===candidate.stagingHost));
assert.match(stagingHeaders.headers.find(header=>header.key==='Content-Security-Policy').value,/connect-src 'self' https:\/\/nktemtmsfhjcgjvkavrm\.supabase\.co/);
assert.equal(flags({VERCEL_ENV:'production',MW_PERFORMANCE_COMPANION_ENABLED:'true'}).companionPreview,false);
assert.equal(flags({VERCEL_ENV:'production',MW_PERFORMANCE_COMPANION_ENABLED:'true'}).companionEnabled,true);

const sessions=['2026-12-08','2026-12-01'].map((date,i)=>({date,details:{reps:[
  {distance_m:100,time_seconds:11+i,timing_method:'hand',intent:'maximum_velocity'},
  {distance_m:200,time_seconds:25+i,timing_method:'hand',intent:'competition'},
  {distance_m:400,time_seconds:54+i,timing_method:'electronic',intent:'competition'},
  {distance_m:200,time_seconds:25+i,timing_method:'hand',intent:'tempo'}
],sets:[{exercise:'Squat',weight:105-10*i,reps:5,unit:'lb'}]}}));
const comparison=companionEvidence(sessions);
assert.equal(comparison.trackChanges.length,3,'100m, 200m, and 400m progress stay separate');
const hundredChange=comparison.trackChanges.find(change=>change.label.startsWith('100 m'));
assert.equal(hundredChange.first,12);
assert.equal(hundredChange.last,11);
assert.equal(comparison.strengthChanges[0].first,95);
assert.equal(comparison.strengthChanges[0].last,105);
assert.deepEqual(comparison.sprintProgression.map(series=>series.distance_m),[100,200,200,400],'different 200m training purposes remain separate series');
assert.deepEqual(comparison.sprintProgression.find(series=>series.distance_m===400).points.map(point=>point.value),[55,54]);
assert.equal(comparison.strengthProgression[0].points.length,2);
assert.equal(comparison.strengthProgression[0].points[0].value,95);

const untimed=companionEvidence([{date:'2026-12-06',details:{reps:[{distance_m:200,time_seconds:null,timing_method:'unknown',intent:'unknown'}],sets:[]}}]).sprintProgression[0];
assert.equal(untimed.attempts,1,'untimed attempts remain visible');
assert.deepEqual(untimed.points,[],'untimed attempts do not create fake chart points');
const knownIntent=[null,12.4,12.1].map((seconds,i)=>({date:'2026-12-0'+(i+1),details:{reps:[{distance_m:100,time_seconds:seconds,timing_method:'hand',intent:'competition'}],sets:[]}}));
const actual=companionEvidence(knownIntent);
assert.equal(actual.practiceDays,3);
assert.equal(actual.trackChanges[0].first,12.4,'an untimed practice cannot become a zero-second result');
assert.equal(actual.sprintProgression[0].points.length,2);

async function verifyPathwayStatus(){
  const source=fs.readFileSync('server/api/companion.js','utf8');
  const values={mw_companion_available:true,mw_training_pathway:'independent',mw_companion_can_enroll:false,mw_has_velocity_choice:false};
  const auth={authenticate:async()=>({token:'fixture'}),rpc:async name=>values[name]};
  const modules={'../lib/mw-companion-runtime':candidate,'../lib/mw-auth':auth,'../lib/mw-external-workout-validation':{}};
  const ctx={require:name=>modules[name],module:{exports:{}}};
  vm.runInNewContext(source,ctx);
  const response={setHeader(){},json(value){this.value=value}};
  const request={method:'GET',query:{}};
  await ctx.module.exports(request,response);
  assert.equal(response.value.available,true);
  assert.equal(response.value.canEnroll,false);
  assert.equal(response.value.velocityChosen,false);
  values.mw_companion_available=false;
  await ctx.module.exports(request,response);
  assert.equal(response.value.available,false);
}
verifyPathwayStatus().catch(error=>{console.error(error);process.exitCode=1});
