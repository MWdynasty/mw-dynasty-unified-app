'use strict';
// Keep the prescription revision that was actually run, including set breaks.
function session(row){
 const s=row.prescription,b=s.blocks[row.block_index];
 const reps=row.results.map(r=>{
  const rest=r.repNumber===1?null:(r.repNumber-1)%b.reps===0?b.setRestSeconds:b.restSeconds;
  return {workout_key:row.id,recorded_at:row.session_date,rep_number:r.repNumber,distance_m:b.distance,
   intent:s.title,intent_group:s.title,phase:s.phase,intensity_percent:b.intensityPct,
   timing_method:r.timingSource,result_status:r.resultStatus,time_seconds:r.resultStatus==='dnf'?null:r.timeSeconds,
   target_seconds:r.targetSeconds,target_min_seconds:r.targetMinSeconds,target_max_seconds:r.targetMaxSeconds,
   actual_rest_seconds:r.actualRestSeconds,rest_target:rest,rest_min_seconds:rest,rest_max_seconds:rest,
   revision:row.revision,assignment_id:row.assignment_id};
 });
 return {id:row.id,date:row.session_date,week:s.week,phase:s.phase,source:'Coach program',evidenceLabel:'Coach saved',
  summary:s.title+' · '+s.work,details:{category:'track',sets:[],reps}};
}
module.exports={session};
