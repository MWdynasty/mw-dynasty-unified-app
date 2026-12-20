'use strict';
const {graphEligible,graphKey}=require('./mw-progression-config');
function recoveredTime(workout,rep){
  if(rep.time_seconds!=null&&Number.isFinite(Number(rep.time_seconds))&&Number(rep.time_seconds)>0)return Number(rep.time_seconds);
  const text=String(workout.summary||'');
  const distance=String(Number(rep.distance_m));
  const direct=new RegExp('\\\\b'+distance+'\\\\s*(?:m|meters?)?\\\\s*(?:in|at|=|ran|run)\\\\s*(\\\\d+(?:\\\\.\\\\d+)?)\\\\s*(?:s|sec|secs|seconds?)?\\\\b','i').exec(text);
  const reverse=new RegExp('\\\\b(\\\\d+(?:\\\\.\\\\d+)?)\\\\s*(?:s|sec|secs|seconds?)\\\\s*(?:for|in)\\\\s*'+distance+'\\\\s*(?:m|meters?)?\\\\b','i').exec(text);
  const value=Number(direct?.[1]||reverse?.[1]);
  return Number.isFinite(value)&&value>0?value:null;
}
function addDailyBest(groups,label,date,value,choose){
  const dates=groups.get(label)||new Map();
  dates.set(date,dates.has(date)?choose(dates.get(date),value):value);
  groups.set(label,dates);
}
function changes(groups,unit){
  const comparisons=[];
  for(const [label,days] of groups){
    const ordered=[...days.keys()].sort();
    if(ordered.length<2)continue;
    const firstDate=ordered[0],lastDate=ordered[ordered.length-1];
    comparisons.push({label,unit,firstDate,lastDate,first:days.get(firstDate),last:days.get(lastDate)});
  }
  return comparisons.sort((a,b)=>a.label.localeCompare(b.label));
}
function timeForRecord(workout,rep){
  if(rep.time_seconds!=null&&Number.isFinite(Number(rep.time_seconds))&&Number(rep.time_seconds)>0)return Number(rep.time_seconds);
  const text=String(workout.summary||''),distance=String(Number(rep.distance_m));
  const direct=new RegExp('\\\\b'+distance+'\\\\s*(?:m|meters?)?\\\\s*(?:in|at|=|ran|run)\\\\s*(\\\\d+(?:\\\\.\\\\d+)?)\\\\s*(?:s|sec|secs|seconds?)?\\\\b','i').exec(text);
  const reverse=new RegExp('\\\\b(\\\\d+(?:\\\\.\\\\d+)?)\\\\s*(?:s|sec|secs|seconds?)\\\\s*(?:for|in)\\\\s*'+distance+'\\\\s*(?:m|meters?)?\\\\b','i').exec(text);
  const value=Number(direct?.[1]||reverse?.[1]);return Number.isFinite(value)&&value>0?value:null;
}
function companionEvidence(history){
  const days=new Set(),timed=new Map(),trackDays=new Map(),liftDays=new Map();
  const sprintSeries=new Map(),benchmarkSeries=new Map(),strengthSeries=new Map(),liftTests=new Map();
  let distance=0,sets=0;
  for(const workout of history){
    days.add(workout.date);
    for(const set of workout.details.sets){
      sets++;
      const label=set.exercise.trim().toLowerCase()+' · '+set.reps+' reps · '+set.unit;
      addDailyBest(liftDays,label,workout.date,set.weight,Math.max);
      const key=[set.exercise.trim(),set.reps,set.unit].join('|');
      const series=strengthSeries.get(key)||{exercise:set.exercise.trim(),reps:set.reps,unit:set.unit,days:new Map()};
      const previous=series.days.get(workout.date);
      series.days.set(workout.date,previous==null?set.weight:Math.max(previous,set.weight));
      strengthSeries.set(key,series);
      if(graphEligible({...set,kind:'strength',source:'athlete_recorded',coach_connected:workout.training_authority!=='external_coach'})){
        const test=liftTests.get(key)||{exercise:series.exercise,reps:set.reps,unit:set.unit,days:new Map()};
        test.days.set(workout.date,Math.max(test.days.get(workout.date)||0,set.weight));
        liftTests.set(key,test);
      }
    }
    for(const rep of workout.details.reps){
      distance+=rep.distance_m;
      const key=[rep.distance_m,rep.timing_method,rep.intent].join('|');
      const series=sprintSeries.get(key)||{distance_m:rep.distance_m,timing_method:rep.timing_method,intent:rep.intent,attempts:0,days:new Map(),record_type:'workload',benchmark_eligible:false};
      series.attempts++;
      const benchmark=graphEligible({...rep,time_seconds:timeForRecord(workout,rep),source:'athlete_recorded',coach_connected:workout.source==="Coach practice",approval_required:workout.source==="Coach practice"});
      if(benchmark){
        const benchmarkKey=graphKey({...rep,time_seconds:timeForRecord(workout,rep)});
        const approved=benchmarkSeries.get(benchmarkKey)||{distance_m:rep.distance_m,timing_method:rep.timing_method,intent:rep.intent,attempts:0,days:new Map(),record_type:'benchmark',benchmark_eligible:true};
        approved.attempts++;
        const benchmarkTime=timeForRecord(workout,rep);
        if(benchmarkTime!=null){const prior=approved.days.get(workout.date);approved.days.set(workout.date,prior==null?benchmarkTime:Math.min(prior,benchmarkTime));}
        benchmarkSeries.set(benchmarkKey,approved);
      }
      const label=rep.distance_m+' m · '+rep.timing_method+' timing · '+rep.intent;
      const time=timeForRecord(workout,rep);
      if(time!=null){
        const previous=timed.get(label);
        if(!previous||time<previous.seconds)timed.set(label,{label,seconds:time,date:workout.date});
        const dailyBest=series.days.get(workout.date);
        series.days.set(workout.date,dailyBest==null?time:Math.min(dailyBest,time));
        if(rep.timing_method!=='unknown'&&['acceleration','maximum_velocity','speed_endurance','competition'].includes(rep.intent)){
          addDailyBest(trackDays,label,workout.date,time,Math.min);
        }
      }
      sprintSeries.set(key,series);
    }
  }
  const points=daysMap=>[...daysMap].sort((a,b)=>a[0].localeCompare(b[0])).map(([date,value])=>({date,value}));
  return {sessions:history.length,practiceDays:days.size,distanceMeters:distance,strengthSets:sets,
    fastestRecorded:[...timed.values()].sort((a,b)=>a.label.localeCompare(b.label)),
    trackChanges:changes(trackDays,'s'),strengthChanges:changes(liftDays,'load'),
    sprintProgression:[...sprintSeries.values()].map(series=>({...series,points:points(series.days)})).sort((a,b)=>a.distance_m-b.distance_m||a.intent.localeCompare(b.intent)||a.timing_method.localeCompare(b.timing_method)),
    liftBenchmarks:[...liftTests.values()].map(({days,...s})=>({...s,points:points(days)})),
    benchmarkProgression:[...benchmarkSeries.values()].map(series=>({...series,points:points(series.days)})).sort((a,b)=>a.distance_m-b.distance_m||a.intent.localeCompare(b.intent)),
    strengthProgression:[...strengthSeries.values()].map(series=>({...series,points:points(series.days)})).sort((a,b)=>a.exercise.localeCompare(b.exercise)||a.reps-b.reps||a.unit.localeCompare(b.unit)),
    source:'Athlete-confirmed external practice'};
}
module.exports={companionEvidence};
