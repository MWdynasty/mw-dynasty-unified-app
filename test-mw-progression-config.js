'use strict';
const assert=require('node:assert/strict');
const {
  PHASES,PROGRESSION_MODES,phaseForWeek,isSprintBenchmark,isStrengthBenchmark,classifyRecord,benchmarkStatus,graphEligible,defaultProgressionConfig,benchmarkPlanForEvent,suggestedBenchmarkCheckpoints,validateProgressionConfig
}=require('./server/lib/mw-progression-config');

assert.equal(phaseForWeek(1).code,'foundation');
assert.equal(phaseForWeek(13).code,'pre_competition');
assert.equal(phaseForWeek(31).code,'competition');
assert.equal(phaseForWeek(41).code,'peak');

assert.equal(PROGRESSION_MODES.coach_defined,'coach_defined');
const observation=defaultProgressionConfig();
assert.equal(observation.mode,'observation');
assert.equal(observation.status_policy,'observe_only');
assert.equal(observation.benchmark_windows.length,7);
assert.equal(validateProgressionConfig(observation).valid,true);
assert.equal(validateProgressionConfig({...observation,mode:'made_up'}).valid,false);
assert.deepEqual(PHASES.foundation.checkpoints,['baseline','foundation_exit']);
assert.equal(isSprintBenchmark({distance_m:100,time_seconds:12,intent:'competition'}),true);
assert.equal(graphEligible({distance_m:100,time_seconds:12,intent:'competition',source:'athlete_recorded',coach_connected:false}),true);
assert.equal(graphEligible({distance_m:100,time_seconds:12,intent:'competition',source:'athlete_recorded',coach_connected:true}),false);
assert.equal(graphEligible({distance_m:100,time_seconds:12,intent:'competition',verification_status:'coach_approved',coach_connected:true}),true);
for(const approval_status of ['pending_coach_review','rejected'])assert.equal(graphEligible({distance_m:100,time_seconds:12,intent:'competition',verified:true,approval_status,source:'athlete_recorded'}),false);
assert.equal(isSprintBenchmark({distance_m:200,time_seconds:24,intent:'time_trial'}),true);
assert.equal(isSprintBenchmark({distance_m:30,time_seconds:4.2,intent:'acceleration'}),true);
assert.equal(isSprintBenchmark({distance_m:350,time_seconds:42,intent:'unknown'}),false);
assert.equal(isSprintBenchmark({distance_m:100,time_seconds:12,intent:'tempo'}),false);
assert.equal(isSprintBenchmark({distance_m:100,time_seconds:null,intent:'competition'}),false);

assert.equal(isStrengthBenchmark({exercise:'Back squat',weight:315,reps:1,intent:'strength_benchmark'}),true);
assert.equal(isStrengthBenchmark({exercise:'Back squat',weight:315,reps:5,intent:'training'}),false);

assert.equal(classifyRecord({distance_m:350,time_seconds:42,intent:'unknown'}).record_type,'workload');
assert.equal(classifyRecord({distance_m:100,time_seconds:12,intent:'competition'}).record_type,'workload');
assert.equal(classifyRecord({distance_m:100,time_seconds:12,intent:'competition',source:'athlete_recorded',coach_connected:false}).record_type,'benchmark');
assert.equal(classifyRecord({distance_m:100,time_seconds:12,intent:'competition',verification_status:'coach_approved',coach_connected:true}).record_type,'benchmark');

assert.equal(benchmarkStatus({baseline:12,latest:11.8}).code,'green');
assert.equal(benchmarkStatus({missing:true}).code,'yellow');
assert.equal(benchmarkStatus({baseline:12,latest:12.5,regressionCount:2}).code,'red');
assert.equal(benchmarkStatus({configured:false}).code,'neutral');

assert.deepEqual(benchmarkPlanForEvent('100m'),['acceleration','maximum_velocity','100m']);
assert.deepEqual(benchmarkPlanForEvent('400m'),['acceleration','speed_endurance','300m_or_400m']);
const suggested=suggestedBenchmarkCheckpoints({events:['100m','400m'],includeStrength:true});
assert.equal(suggested.some(x=>x.event==='100m'&&x.checkpoint_code==='baseline'&&x.benchmark_kind==='100m'),true);
assert.equal(suggested.some(x=>x.event==='400m'&&x.checkpoint_code==='meet_or_controlled_test'&&x.conditional==='only_if_no_valid_meet_result_in_window'),true);
assert.equal(suggested.some(x=>x.benchmark_kind==='approved_strength_benchmark'&&x.phase_code==='peak'),true);

console.log('PASS: centralized progression phase and benchmark configuration');
