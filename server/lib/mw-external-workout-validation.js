'use strict';
// Pure validation only; not wired to production routes or program completion.
function number(v,name,min,max,integer=false){
  if(typeof v!=='number'||!Number.isFinite(v)||v<min||v>max||(integer&&!Number.isInteger(v))) throw new Error('Invalid '+name);
  return v;
}
function validateExternalWorkout(input){
  if(!input||typeof input!=='object'||Array.isArray(input))throw new Error('Workout required');
  const date=input.date;
  if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date))throw new Error('Invalid workout date');
  const d=new Date(date+'T00:00:00Z');
  if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==date)throw new Error('Invalid workout date');
  const source=input.source;
  if(!['manual','voice'].includes(source))throw new Error('Invalid source');
  if(input.confirmed!==true)throw new Error('Athlete confirmation required');
  const rows=input.reps??[],sets=input.sets??[];
  if(!Array.isArray(rows)||!Array.isArray(sets)||rows.length>200||sets.length>200)throw new Error('Invalid workout entries');
  const reps=rows.map(r=>{
    const timing=r.timing_method??'unknown';
    const intent=r.intent??'unknown';
    if(!['unknown','hand','electronic'].includes(timing))throw new Error('Invalid timing method');
    if(!['unknown','acceleration','maximum_velocity','speed_endurance','tempo','technical','competition','recovery'].includes(intent))throw new Error('Invalid intent');
    return {distance_m:number(r.distance_m,'distance',1,100000),time_seconds:r.time_seconds==null?null:number(r.time_seconds,'time',0.01,86400),recovery_seconds:r.recovery_seconds==null?null:number(r.recovery_seconds,'recovery',0,86400),timing_method:timing,intent};
  });
  const strength=sets.map(s=>{
    if(typeof s.exercise!=='string'||!s.exercise.trim()||s.exercise.length>100)throw new Error('Invalid exercise');
    if(!['lb','kg'].includes(s.unit))throw new Error('Invalid weight unit');
    return {exercise:s.exercise.trim(),weight:number(s.weight,'weight',0,2000),reps:number(s.reps,'repetitions',1,100,true),unit:s.unit};
  });
  const category=input.category??'other';
  if(!['track','strength','combined','recovery','other'].includes(category))throw new Error('Invalid category');
  if(!reps.length&&!strength.length&&category!=='recovery'&&category!=='other')throw new Error('Workout details required');
  return {date,source,category,reps,sets:strength,effort:input.effort==null?null:number(input.effort,'effort',1,10,true),training_authority:'external_coach',evidence_status:'self_reported'};
}
module.exports={validateExternalWorkout};
