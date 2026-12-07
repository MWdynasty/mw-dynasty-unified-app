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
