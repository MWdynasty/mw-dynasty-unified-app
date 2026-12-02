'use strict';
function companionEvidence(history) {
  const days=new Set(),timed=new Map();
  let distance=0,sets=0;
  for (const workout of history) {
    days.add(workout.date);
    sets+=workout.details.sets.length;
    for (const rep of workout.details.reps) {
      distance+=rep.distance_m;
      if(rep.time_seconds==null)continue;
      const label=rep.distance_m+' m · '+rep.timing_method+' timing · '+rep.intent;
      const previous=timed.get(label);
      if(!previous||rep.time_seconds<previous.seconds)timed.set(label,{label,seconds:rep.time_seconds,date:workout.date});
    }
  }
  return {sessions:history.length,practiceDays:days.size,distanceMeters:distance,strengthSets:sets,fastestRecorded:[...timed.values()].sort((a,b)=>a.label.localeCompare(b.label)),source:'Athlete-confirmed external practice'};
}
module.exports={companionEvidence};
