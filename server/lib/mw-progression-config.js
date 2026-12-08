'use strict';

/**
 * Central back-office progression configuration.
 * This module owns phase labels, benchmark eligibility, graph identity,
 * status rules, and the evidence contract consumed by every platform.
 */

const PHASES={
  foundation:{code:'foundation',label:'Foundation',startWeek:1,endWeek:12,role:'baseline'},
  pre_competition:{code:'pre_competition',label:'Pre-Competition',startWeek:13,endWeek:30,role:'development'},
  competition:{code:'competition',label:'Competition',startWeek:31,endWeek:35,role:'verification'},
  peak:{code:'peak',label:'Peak / Championship',startWeek:36,endWeek:41,role:'readiness'}
};

const BENCHMARK_RULES={
  sprint:{
    eligibleIntents:new Set(['competition','benchmark','time_trial','maximum_velocity','acceleration']),
    benchmarkDistances:new Set([100,200,400]),
    accelerationMaxDistance:60,
    requiresPositiveTime:true,
    excludesVolume:true
  },
  strength:{
    eligibleIntents:new Set(['benchmark','competition','strength_benchmark']),
    requiresPositiveLoad:true,
    excludesVolume:true
  }
};

function phaseForWeek(week){
  const n=Number(week);
  if(!Number.isFinite(n)||n<1)return null;
  return Object.values(PHASES).find(p=>n>=p.startWeek&&n<=p.endWeek)||null;
}

function normalizedIntent(value){
  return String(value||'').trim().toLowerCase().replace(/[ -]+/g,'_');
}

function isSprintBenchmark(record){
  const distance=Number(record?.distance_m),time=Number(record?.time_seconds);
  const intent=normalizedIntent(record?.intent||record?.mw_intent);
  if(!Number.isFinite(distance)||distance<=0||!Number.isFinite(time)||time<=0)return false;
  if(!BENCHMARK_RULES.sprint.eligibleIntents.has(intent))return false;
  if(intent==='acceleration')return distance<=BENCHMARK_RULES.sprint.accelerationMaxDistance;
  return BENCHMARK_RULES.sprint.benchmarkDistances.has(distance);
}

function isStrengthBenchmark(record){
  const load=Number(record?.weight??record?.actual_load??record?.estimated_1rm);
  const intent=normalizedIntent(record?.intent||record?.mw_intent);
  return Number.isFinite(load)&&load>0&&BENCHMARK_RULES.strength.eligibleIntents.has(intent);
}

function classifyRecord(record){
  const kind=record?.kind||record?.type||(record?.exercise||record?.exercise_name?'strength':'sprint');
  const benchmarkEligible=kind==='strength'?isStrengthBenchmark(record):isSprintBenchmark(record);
  return {
    ...record,
    record_type:benchmarkEligible?'benchmark':'workload',
    benchmark_eligible:benchmarkEligible,
    graph_eligible:benchmarkEligible,
    exclusion_reason:benchmarkEligible?null:
      kind==='strength'?'Strength record is training load or lacks benchmark approval.':
      'Sprint record is volume work, lacks a valid time, or is not an approved benchmark.'
  };
}

function graphKey(record){
  if(record?.record_type==='strength'||record?.exercise||record?.exercise_name){
    return ['strength',String(record.exercise||record.exercise_name||'').trim().toLowerCase(),String(record.unit||record.weight_unit||'').toLowerCase(),Number(record.reps)||0].join('|');
  }
  const distance=Number(record?.distance_m);
  const intent=normalizedIntent(record?.intent||record?.mw_intent);
  return ['sprint',Number.isFinite(distance)?distance:'',intent].join('|');
}

function benchmarkStatus({baseline,latest,targetMin=null,targetMax=null,regressionCount=0,missing=false}={}){
  if(missing)return {code:'yellow',label:'Watch',reason:'A required benchmark is missing.'};
  const b=Number(baseline),l=Number(latest);
  if(!Number.isFinite(b)||!Number.isFinite(l))return {code:'yellow',label:'Watch',reason:'There is not enough verified data yet.'};
  if(regressionCount>=2)return {code:'red',label:'Needs attention',reason:'Repeated regression was detected.'};
  if(Number.isFinite(Number(targetMin))&&l<Number(targetMin))return {code:'yellow',label:'Watch',reason:'Progress is below the configured phase range.'};
  if(Number.isFinite(Number(targetMax))&&l>Number(targetMax))return {code:'yellow',label:'Watch',reason:'The result is outside the configured phase range and needs review.'};
  return {code:'green',label:'On track',reason:'Progress is within the configured phase range.'};
}

function explanation({athleteName='The athlete',phase,metric,status,evidence=[],recommendation='Review the next training decision with the coach.'}={}){
  return {
    athlete:athleteName,phase:phase?.label||phase||'Phase not available',
    metric:metric||'Progression',status,
    evidence:Array.isArray(evidence)?evidence:[],
    recommendation,finalAuthority:'Coach has final authority.'
  };
}

module.exports={PHASES,BENCHMARK_RULES,phaseForWeek,normalizedIntent,isSprintBenchmark,isStrengthBenchmark,classifyRecord,graphKey,benchmarkStatus,explanation};
