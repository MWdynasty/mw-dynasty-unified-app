'use strict';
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
function companionEvidence(history){
  const days=new Set(),timed=new Map(),trackDays=new Map(),liftDays=new Map();
  let distance=0,sets=0;
  for(const workout of history){
    days.add(workout.date);
    for(const set of workout.details.sets){
      sets++;
      const label=set.exercise.trim().toLowerCase()+' · '+set.reps+' reps · '+set.unit;
      addDailyBest(liftDays,label,workout.date,set.weight,Math.max);
    }
    for(const rep of workout.details.reps){
      distance+=rep.distance_m;
      if(rep.time_seconds==null)continue;
      const label=rep.distance_m+' m · '+rep.timing_method+' timing · '+rep.intent;
      const previous=timed.get(label);
      if(!previous||rep.time_seconds<previous.seconds)timed.set(label,{label,seconds:rep.time_seconds,date:workout.date});
      if(rep.timing_method!=='unknown'&&['acceleration','maximum_velocity','speed_endurance','competition'].includes(rep.intent)){
        addDailyBest(trackDays,label,workout.date,rep.time_seconds,Math.min);
      }
    }
  }
  return {sessions:history.length,practiceDays:days.size,distanceMeters:distance,strengthSets:sets,
    fastestRecorded:[...timed.values()].sort((a,b)=>a.label.localeCompare(b.label)),
    trackChanges:changes(trackDays,'s'),strengthChanges:changes(liftDays,'load'),
    source:'Athlete-confirmed external practice'};
}
module.exports={companionEvidence};
