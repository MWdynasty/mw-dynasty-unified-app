const {getAccountContext,SUPABASE_URL,SUPABASE_KEY}=require('../../lib/mw-coach-auth');
const {coachRepTrackingEnabled}=require('../../lib/mw-coach-performance-access');
const {phaseForWeek,classifyRecord,explanation,defaultProgressionConfig}=require('../../lib/mw-progression-config');

async function rows(path,token){
  const r=await fetch(`${SUPABASE_URL}/rest/v1/${path}`,{headers:{apikey:SUPABASE_KEY,Authorization:`Bearer ${token}`}});
  const d=await r.json().catch(()=>[]);
  if(!r.ok)throw Object.assign(new Error(d?.message||d?.hint||d?.error||'Performance query failed'),{status:r.status});
  return Array.isArray(d)?d:[];
}
const cleanId=(v)=>String(v||'').replace(/[^a-f0-9-]/gi,'');
const inList=(values)=>`(${[...new Set(values.map(cleanId).filter(Boolean))].join(',')})`;
const clamp=(n,min=0,max=100)=>Math.max(min,Math.min(max,n));
const avg=(a)=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null;
const std=(a)=>{if(a.length<2)return 0;const m=avg(a);return Math.sqrt(a.reduce((s,x)=>s+Math.pow(x-m,2),0)/a.length)};
const round=(n,d=1)=>Number.isFinite(n)?Number(n.toFixed(d)):null;

function checkpointCoverage(checkpoints=[]){
  const scheduled=checkpoints.length;
  const completed=checkpoints.filter(x=>x.status==='completed').length;
  const missing=checkpoints.filter(x=>x.status==='missing').length;
  const requiredOpen=checkpoints.filter(x=>x.required&&['scheduled','missing'].includes(x.status)).length;
  const active=checkpoints.filter(x=>!['waived','superseded'].includes(x.status));
  return {
    scheduled,
    completed,
    missing,
    required_open:requiredOpen,
    completion_percentage:active.length?round(completed/active.length*100,1):null
  };
}

function sprintEventProgression(rows,athleteId){
  const groups=new Map();
  for(const row of (rows||[]).filter(x=>x.athlete_id===athleteId)){
    const approval=String(row.approval_status||row.verification_status||row.benchmark_status||row.mark_type||'').toLowerCase();
    if(['pending','pending_review','pending_coach_review','rejected'].includes(approval))continue;
    if(row.verified!==true && !['approved','coach_approved','verified','official','confirmed'].includes(approval))continue;
    const value=Number(row.time_seconds),date=String(row.date_recorded||'').slice(0,10),event=String(row.event||'').trim(),timing=String(row.timing_method||'unspecified').toLowerCase();
    if(!event||!date||!Number.isFinite(value)||value<=0)continue;
    const key=event.toLowerCase()+'|'+timing;
    if(!groups.has(key))groups.set(key,{event,timing_method:timing,points:[]});
    groups.get(key).points.push({date,value:round(value,3),verified:row.verified===true,mark_type:row.mark_type||null});
  }
  return [...groups.values()].map(series=>{
    series.points.sort((a,b)=>a.date.localeCompare(b.date));
    const first=series.points[0]||null,latest=series.points[series.points.length-1]||null;
    return {...series,first,latest,change_seconds:first&&latest?round(latest.value-first.value,3):null};
  }).sort((a,b)=>(Number(String(a.event).match(/\d+/)?.[0])||9999)-(Number(String(b.event).match(/\d+/)?.[0])||9999)||a.event.localeCompare(b.event));
}

function sprintSession(group,completion){
  const reps=group.rows.filter(r=>Number(r.actual_seconds)>0&&r.result_status!=='dnf').sort((a,b)=>Number(a.rep_number)-Number(b.rep_number));
  const distances=new Set(reps.map(r=>Number(r.distance_m)));
  const comparable=reps.length>1&&distances.size===1&&[...distances][0]>0;
  const actuals=reps.map(r=>Number(r.actual_seconds));
  const targeted=reps.filter(r=>Number(r.target_seconds)>0);
  const ratios=targeted.map(r=>Number(r.actual_seconds)/Number(r.target_seconds));
  const deviations=targeted.map(r=>Math.abs(Number(r.actual_seconds)-Number(r.target_seconds))/Number(r.target_seconds)*100);
  const meanDeviation=avg(deviations);
  const paceAccuracy=meanDeviation==null?null:clamp(100-meanDeviation);
  const explicitPace=targeted.filter(r=>['on_pace','outside_target'].includes(String(r.pace_status||'')));
  const explicitHits=explicitPace.filter(r=>String(r.pace_status)==='on_pace').length;
  const explicitExecution=explicitPace.length?clamp(explicitHits/explicitPace.length*100):null;
  const execution=explicitExecution==null?paceAccuracy:explicitExecution;
  const ratioMean=avg(ratios);
  const consistency=ratios.length&&ratioMean?clamp(100-(std(ratios)/ratioMean*100)):null;
  const dropoff=ratios.length>1?((ratios[ratios.length-1]/ratios[0])-1)*100:null;
  const rpe=completion?.session_rpe==null?null:Number(completion.session_rpe);
  let flag='recorded',reason=targeted.length?'Performance recorded':`${reps.length} timed reps recorded; no pace target recorded`;
  if(explicitExecution!=null){
    if(explicitHits===explicitPace.length){flag='ontrack';reason='All prescribed reps were on target pace'}
    else if(explicitExecution<50){flag='review';reason=`Only ${explicitHits}/${explicitPace.length} reps were on target pace`}
    else if(explicitExecution<80){flag='watch';reason=`${explicitHits}/${explicitPace.length} reps were on target pace`}
    else {flag='ontrack';reason=`${explicitHits}/${explicitPace.length} reps were on target pace`}
  }else if(paceAccuracy!=null){
    if((meanDeviation??0)>=6 || (dropoff??0)>=6){flag='review';reason=(dropoff??0)>=6?'Late-rep drop-off needs review':'Target deviation needs review'}
    else if((meanDeviation??0)>=3.5 || (dropoff??0)>=3.5 || (rpe??0)>=9){flag='watch';reason=(rpe??0)>=9?'High reported session effort':'Execution trend worth watching'}
    else {flag='ontrack';reason='Execution stayed close to target'}
  }else if((rpe??0)>=9){flag='watch';reason='High reported session effort'}
  return {
    workout_key:group.workout_key,
    program_week:group.program_week,
    program_day:group.program_day,
    recorded_at:group.latest,
    completed_at:completion?.completed_at||null,
    source:'timed_reps',
    entry_sources:[...new Set(reps.map(r=>r.entry_source||'athlete'))],
    timing_sources:[...new Set(reps.map(r=>r.timing_source||r.entry_source||'athlete'))],
    coach_session_ids:[...new Set(reps.map(r=>r.coach_session_id).filter(Boolean))],
    rep_count:reps.length,
    target_rep_count:targeted.length,
    pace_reps_hit:explicitExecution==null?null:explicitHits,
    pace_reps_total:explicitExecution==null?null:explicitPace.length,
    average_actual_seconds:round(avg(actuals),2),
    best_actual_seconds:actuals.length?round(Math.min(...actuals),2):null,
    comparable_reps:comparable,
    time_variation_pct:comparable?round(std(actuals)/avg(actuals)*100,1):null,
    raw_first_to_last_change_pct:comparable?round((actuals[actuals.length-1]/actuals[0]-1)*100,1):null,
    average_target_seconds:round(avg(targeted.map(r=>Number(r.target_seconds))),2),
    mean_target_deviation_pct:round(meanDeviation,1),
    target_accuracy_pct:round(paceAccuracy,1),
    execution_score_pct:round(execution,1),
    consistency_score:round(consistency,1),
    first_to_last_dropoff_pct:round(dropoff,1),
    session_rpe:rpe,
    flag,reason,
    reps:reps.map(r=>({rep_number:Number(r.rep_number),distance_m:r.distance_m==null?null:Number(r.distance_m),target_seconds:r.target_seconds==null?null:Number(r.target_seconds),actual_seconds:Number(r.actual_seconds),pace_status:r.pace_status||null,entry_source:r.entry_source||'athlete',timing_source:r.timing_source||r.entry_source||'athlete',result_status:r.result_status||'finished'}))
  };
}


function coachPracticeSession(rows){
  const reps=(rows||[]).filter(r=>Number(r.time_seconds)>0).sort((a,b)=>Number(a.rep_number)-Number(b.rep_number));
  if(!reps.length)return null;
  const targeted=reps.filter(r=>Number(r.target_min_seconds)>0&&Number(r.target_max_seconds)>0);
  const onTarget=targeted.filter(r=>Number(r.time_seconds)>=Number(r.target_min_seconds)&&Number(r.time_seconds)<=Number(r.target_max_seconds));
  const tooFast=targeted.filter(r=>Number(r.time_seconds)<Number(r.target_min_seconds));
  const tooSlow=targeted.filter(r=>Number(r.time_seconds)>Number(r.target_max_seconds));
  const execution=targeted.length?onTarget.length/targeted.length*100:null;
  const actuals=reps.map(r=>Number(r.time_seconds));
  const mean=avg(actuals),consistency=mean&&actuals.length>1?clamp(100-(std(actuals)/mean*100)):actuals.length===1?100:null;
  const third=Math.max(1,Math.ceil(reps.length/3));
  const early=avg(reps.slice(0,third).map(r=>Number(r.time_seconds)));
  const late=avg(reps.slice(-third).map(r=>Number(r.time_seconds)));
  const lateDropoff=early&&late?(late/early-1)*100:null;
  const recovery=reps.map(r=>Number(r.actual_rest_seconds)).filter(x=>Number.isFinite(x)&&x>=0);
  return {
    source:'coach_practice',
    session_id:reps[0].session_id||null,
    session_date:reps[0].session_date||null,
    division:reps[0].division||null,
    group_name:reps[0].group_name||null,
    rep_count:reps.length,
    target_rep_count:targeted.length,
    pace_reps_hit:onTarget.length,
    too_fast_count:tooFast.length,
    too_slow_count:tooSlow.length,
    execution_score_pct:round(execution,1),
    consistency_score:round(consistency,1),
    late_session_dropoff_pct:round(lateDropoff,1),
    average_actual_recovery_seconds:round(avg(recovery),1),
    timing_sources:[...new Set(reps.map(r=>r.timing_source||'coach'))],
    reps:reps.map(r=>({rep_number:Number(r.rep_number),lane_number:r.lane_number==null?null:Number(r.lane_number),actual_seconds:Number(r.time_seconds),target_min_seconds:r.target_min_seconds==null?null:Number(r.target_min_seconds),target_max_seconds:r.target_max_seconds==null?null:Number(r.target_max_seconds),pace_status:r.pace_status||null,actual_rest_seconds:r.actual_rest_seconds==null?null:Number(r.actual_rest_seconds)}))
  };
}

function quickSprintSession(completion){
  const total=Number(completion?.pace_reps_total||0),hit=Number(completion?.pace_reps_hit||0);
  if(!(total>0))return null;
  const pct=clamp(hit/total*100);
  let flag='ontrack',reason=`${hit}/${total} reps on target pace`;
  if(hit===total){flag='ontrack';reason='All prescribed reps were on target pace'}
  else if(pct<50){flag='review';reason=`Only ${hit}/${total} reps were on target pace`}
  else if(pct<80){flag='watch';reason=`${hit}/${total} reps were on target pace`}
  return {
    workout_key:completion.workout_key,program_week:completion.program_week,program_day:completion.program_day,
    recorded_at:completion.performance_checked_at||completion.completed_at,completed_at:completion.completed_at||null,source:'quick_checkin',
    rep_count:total,target_rep_count:total,average_actual_seconds:null,average_target_seconds:null,mean_target_deviation_pct:null,
    target_accuracy_pct:null,execution_score_pct:round(pct,1),consistency_score:null,first_to_last_dropoff_pct:null,session_rpe:completion.session_rpe==null?null:Number(completion.session_rpe),
    pace_reps_hit:hit,pace_reps_total:total,flag,reason,reps:[]
  };
}

function summarizeAthlete(athleteId,paceRows,completionRows,strengthRows,strengthCheckins,practiceRows=[],strengthMaxHistory=[],personalRecords=[],phaseConfig){
  const completionMap=new Map(completionRows.filter(x=>x.athlete_id===athleteId).map(x=>[x.workout_key,x]));
  const groups=new Map();
  for(const r of paceRows.filter(x=>x.athlete_id===athleteId)){
    const key=r.workout_key||`w${r.program_week}-d${r.program_day}`;
    if(!groups.has(key))groups.set(key,{workout_key:key,program_week:r.program_week,program_day:r.program_day,latest:r.recorded_at,rows:[]});
    const g=groups.get(key);g.rows.push(r);if(new Date(r.recorded_at)>new Date(g.latest))g.latest=r.recorded_at;
  }
  const detailed=[...groups.values()].map(g=>sprintSession(g,completionMap.get(g.workout_key)));
  const detailedKeys=new Set(detailed.map(x=>x.workout_key));
  const quick=completionRows.filter(x=>x.athlete_id===athleteId&&Number(x.pace_reps_total)>0&&!detailedKeys.has(x.workout_key)).map(quickSprintSession).filter(Boolean);
  const sprintSessions=[...detailed,...quick].sort((a,b)=>new Date(b.recorded_at||0)-new Date(a.recorded_at||0));
  const scored=sprintSessions.filter(s=>s.execution_score_pct!=null);
  const recent=scored.slice(0,3),prior=scored.slice(3,6);
  const recentAccuracy=avg(recent.map(x=>x.execution_score_pct)),priorAccuracy=avg(prior.map(x=>x.execution_score_pct));
  let trend='insufficient_data';
  if(recent.length>=2&&prior.length>=2){const delta=recentAccuracy-priorAccuracy;trend=delta>1?'improving':delta<-1?'declining':'stable'}

  const strength=strengthRows.filter(x=>x.athlete_id===athleteId).sort((a,b)=>new Date(b.recorded_at)-new Date(a.recorded_at));
  const strengthGroups=new Map();
  for(const r of strength){
    const date=String(r.recorded_at||'').slice(0,10),key=`${r.program_week}|${r.program_day||0}|${r.session_label||''}|${date}`;
    if(!strengthGroups.has(key))strengthGroups.set(key,{program_week:r.program_week,program_day:r.program_day,session_label:r.session_label||'Strength Session',recorded_at:r.recorded_at,sets:[],actual_volume:0,target_volume:0});
    const g=strengthGroups.get(key);g.sets.push(r);
    if(Number(r.actual_load)>=0&&Number(r.reps_completed)>=0)g.actual_volume+=Number(r.actual_load||0)*Number(r.reps_completed||0);
    if(Number(r.target_load)>=0&&Number(r.reps_completed)>=0)g.target_volume+=Number(r.target_load||0)*Number(r.reps_completed||0);
  }
  const strengthSessions=[...strengthGroups.values()].sort((a,b)=>new Date(b.recorded_at)-new Date(a.recorded_at)).map(g=>({
    program_week:g.program_week,program_day:g.program_day,session_label:g.session_label,recorded_at:g.recorded_at,set_count:g.sets.length,
    actual_volume:round(g.actual_volume,1),target_volume:g.target_volume?round(g.target_volume,1):null,
    exercises:[...new Set(g.sets.map(x=>x.exercise_name))],
    sets:g.sets.slice(0,40).map(x=>({exercise_name:x.exercise_name,set_number:x.set_number,reps_completed:x.reps_completed,target_load:x.target_load,actual_load:x.actual_load,weight_unit:x.weight_unit,set_rpe:x.set_rpe}))
  }));
  const quickStrength=(strengthCheckins||[]).filter(x=>x.athlete_id===athleteId).sort((a,b)=>new Date(b.completed_at||b.recorded_at)-new Date(a.completed_at||a.recorded_at));
  const completedStrength=quickStrength.filter(x=>String(x.lifecycle_status||'completed')==='completed');
  const asWrittenStrength=completedStrength.filter(x=>String(x.status||'')==='as_prescribed');
  const responseStrength=completedStrength.filter(x=>['strong','normal','heavy'].includes(String(x.session_feel||''))).slice(0,6);
  let strengthResponseTrend='insufficient_data';
  if(responseStrength.length>=2){
    const recentFeel=responseStrength.slice(0,2).map(x=>String(x.session_feel||''));
    strengthResponseTrend=recentFeel.every(x=>x==='strong'||x==='normal')?'stable':recentFeel.every(x=>x==='heavy')?'review':'watch';
  }
  const asWrittenPct=completedStrength.length?round(asWrittenStrength.length/completedStrength.length*100,1):null;
  const maxHistory=(strengthMaxHistory||[]).filter(x=>x.athlete_id===athleteId).sort((a,b)=>new Date(a.recorded_at||0)-new Date(b.recorded_at||0));
  const maxBaseline=maxHistory[0]||null,maxLatest=maxHistory[maxHistory.length-1]||null;
  const maxProgression={baseline_at:maxBaseline?.recorded_at||null,latest_at:maxLatest?.recorded_at||null,weight_unit:maxLatest?.weight_unit||maxBaseline?.weight_unit||null,history:maxHistory.map(x=>({recorded_at:x.recorded_at,last_max_test:x.last_max_test||null,weight_unit:x.weight_unit||null,power_clean_max:x.power_clean_max==null?null:Number(x.power_clean_max),front_squat_max:x.front_squat_max==null?null:Number(x.front_squat_max),back_squat_max:x.back_squat_max==null?null:Number(x.back_squat_max),deadlift_max:x.deadlift_max==null?null:Number(x.deadlift_max),deadlift_type:x.deadlift_type||null})),changes:{}};
  for(const [key,col] of [['power_clean','power_clean_max'],['front_squat','front_squat_max'],['back_squat','back_squat_max'],['deadlift','deadlift_max']]){
    const base=Number(maxBaseline?.[col]),current=Number(maxLatest?.[col]),sameUnit=maxBaseline&&maxLatest&&String(maxBaseline.weight_unit||'')===String(maxLatest.weight_unit||'');
    maxProgression.changes[key]={baseline:Number.isFinite(base)?base:null,current:Number.isFinite(current)?current:null,delta:sameUnit&&Number.isFinite(base)&&Number.isFinite(current)?round(current-base,1):null};
  }

  const practiceGroups=new Map();
  for(const r of practiceRows.filter(x=>x.athlete_id===athleteId)){const key=r.session_id||`${r.session_date}|${r.group_name||''}`;if(!practiceGroups.has(key))practiceGroups.set(key,[]);practiceGroups.get(key).push(r)}
  const coachPracticeSessions=[...practiceGroups.values()].map(coachPracticeSession).filter(Boolean).sort((a,b)=>String(b.session_date||'').localeCompare(String(a.session_date||'')));
  const latest=sprintSessions[0]||null;
  const currentPhase=phaseForWeek(latest?.program_week,phaseConfig);
  const benchmarkRecords=(personalRecords||[]).filter(row=>row.athlete_id===athleteId&&classifyRecord({...row,coach_connected:true,distance_m:Number(String(row.event||'').match(/\d+/)?.[0]),time_seconds:row.time_seconds,intent:'competition'}).graph_eligible);
  const latestSprintExecution=latest?.execution_score_pct==null?NaN:Number(latest.execution_score_pct);
  let combinedStrengthSprintSignal='insufficient_shared_data';
  if(completedStrength.length>=2&&Number.isFinite(latestSprintExecution)){
    if(strengthResponseTrend==='review'&&latestSprintExecution<70)combinedStrengthSprintSignal='coach_review';
    else if(strengthResponseTrend==='review')combinedStrengthSprintSignal='strength_response_watch';
    else if(strengthResponseTrend==='stable'&&latestSprintExecution>=70)combinedStrengthSprintSignal='synchronized_on_track';
    else if(latestSprintExecution<70)combinedStrengthSprintSignal='sprint_execution_watch';
    else combinedStrengthSprintSignal='monitor';
  }
  const flags=[];
  if(latest&&latest.flag==='review')flags.push({level:'attention',type:'sprint_execution',message:latest.reason,workout_key:latest.workout_key});
  else if(latest&&latest.flag==='watch')flags.push({level:'watch',type:'sprint_execution',message:latest.reason,workout_key:latest.workout_key});
  if(trend==='declining')flags.push({level:'watch',type:'trend',message:'Recent target accuracy is trending down across recorded sessions.'});
  if(combinedStrengthSprintSignal==='coach_review')flags.push({level:'attention',type:'combined_load_response',message:'Repeated HEAVY strength response is occurring alongside lower sprint target execution. Review total training stress before progressing load.'});
  else if(strengthResponseTrend==='review')flags.push({level:'watch',type:'strength_response',message:'The athlete reported HEAVY on two consecutive completed strength sessions. Review recovery and the next programmed load before progressing.'});
  else if(strengthResponseTrend==='watch')flags.push({level:'watch',type:'strength_response',message:'Recent strength-session responses are mixed. Continue monitoring before changing the programmed progression.'});
  return {
    athlete_id:athleteId,
    phase:currentPhase,
    benchmark_summary:{eligible_sprint_records:benchmarkRecords.length,latest_benchmark:benchmarkRecords.at(-1)||null},
    coach_mus_evidence:explanation({athleteName:'This athlete',phase:currentPhase,metric:'Training response',status:flags[0]?.level||'informational',evidence:flags.map(f=>f.message),recommendation:flags[0]?.message||'Continue monitoring verified performance and workload.'}),
    sprint:{latest,trend,recent_average_execution_pct:round(recentAccuracy,1),session_count:sprintSessions.length,sessions:sprintSessions.slice(0,8),event_progression:sprintEventProgression(personalRecords,athleteId),coach_practice_latest:coachPracticeSessions[0]||null,coach_practice_sessions:coachPracticeSessions.slice(0,8)},
    strength:{session_count:completedStrength.length,detailed_session_count:strengthSessions.length,latest:strengthSessions[0]||null,sessions:strengthSessions.slice(0,6),quick_checkins:quickStrength.slice(0,12),latest_checkin:quickStrength[0]||null,as_prescribed_pct:asWrittenPct,response_trend:strengthResponseTrend,latest_response:responseStrength[0]?.session_feel||null,response_history:responseStrength.map(x=>({program_week:x.program_week,strength_day:x.strength_day,day_label:x.day_label,session_feel:x.session_feel,status:x.status,completed_at:x.completed_at||x.recorded_at})),combined_signal:combinedStrengthSprintSignal,max_progression:maxProgression},
    flags
  };
}

module.exports=async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  if(req.method!=='GET')return res.status(405).json({error:'GET only'});
  try{
    const c=await getAccountContext(req);const role=String(c.profile.role||'');
    if(!['founder_owner','admin','coach'].includes(role))return res.status(403).json({error:'Coach access required'});
    let coachTier=['founder_owner','admin'].includes(role)?'mw_sprint_performance':null;
    if(role==='coach'){
      const tr=await fetch(`${SUPABASE_URL}/rest/v1/rpc/mw_coach_access_tier`,{method:'POST',headers:{apikey:SUPABASE_KEY,Authorization:`Bearer ${c.token}`,'Content-Type':'application/json'},body:'{}'});
      coachTier=await tr.json().catch(()=>null);
      if(!tr.ok||!['intelligence','mw_sprint_performance'].includes(coachTier))return res.status(403).json({error:'Coach Intelligence or MW Sprint Performance access required'});
    }
    // Coach Intelligence includes performance review; Coach Velocity adds the MW training system.
    const repTrackingEnabled=coachRepTrackingEnabled(coachTier);
    const configRows=await rows(`progression_backoffice_configs?select=id,mode,config,version,updated_at&coach_user_id=eq.${encodeURIComponent(c.user.id)}&limit=1`,c.token).catch(()=>[]);
    const velocity=coachTier==='mw_sprint_performance';
    const savedConfig=Array.isArray(configRows)?configRows.find(x=>velocity?x.mode==='mw_program':['coach_defined','guided_setup','observation'].includes(x.mode)):null;
    const fallbackConfig=defaultProgressionConfig({mode:coachTier==='mw_sprint_performance'?'mw_program':'observation'});
    const progressionConfig={
      persisted:Boolean(savedConfig),
      id:savedConfig?.id||null,
      mode:savedConfig?.mode||fallbackConfig.mode,
      version:Number(savedConfig?.version||0),
      updated_at:savedConfig?.updated_at||null,
      config:savedConfig?.config||fallbackConfig
    };
    const checkpointRows=await rows(`progression_benchmark_assignments?config_id=eq.${progressionConfig.id||'00000000-0000-0000-0000-000000000000'}&select=id,athlete_id,required,status,phase_code,checkpoint_code,event,scheduled_for,window_start_week,window_end_week&limit=2000`,c.token).catch(()=>[]);
    const requested=cleanId(req.query?.athleteId);
    let athleteIds=[];
    if(role==='coach'){
      const assignments=await rows(`coach_assignments?select=athlete_id&coach_user_id=eq.${encodeURIComponent(c.user.id)}&status=eq.active&limit=500`,c.token);
      athleteIds=assignments.map(x=>x.athlete_id).filter(Boolean);
      if(requested&&!athleteIds.includes(requested))return res.status(403).json({error:'This athlete is not assigned to your coach account.'});
    }else if(requested){athleteIds=[requested]}
    else {const all=await rows('athletes?select=id&limit=500',c.token);athleteIds=all.map(x=>x.id)}
    if(requested)athleteIds=[requested];
    if(!athleteIds.length)return res.status(200).json({ok:true,rep_tracking_enabled:repTrackingEnabled,progression_configuration:progressionConfig,benchmark_coverage:checkpointCoverage(checkpointRows),athletes:[],summary:{athletes_with_sprint_data:0,athletes_with_strength_data:0,review_flags:0,watch_flags:0,average_latest_execution_pct:null}});
    const filter=`athlete_id=in.${inList(athleteIds)}`;
    const [athletePractice,completions,strength,strengthCheckins,practiceTiming,strengthMaxHistory,personalRecords]=await Promise.all([
      // Pace calculator entries are drafts until practice finalization.
      velocity?rows(`athlete_practice_rep_results?select=athlete_id,program_week,program_day,workout_key,rep_number,distance_m,time_seconds,mw_intent,coach_user_id,target_min_seconds,target_max_seconds,target_seconds,pace_status,recorded_at,entry_source,timing_source,result_status,coach_session_id&${filter}&time_seconds=not.is.null${role==='coach'?'&or=(coach_user_id.is.null,coach_user_id.eq.'+encodeURIComponent(c.user.id)+')':''}&order=recorded_at.desc&limit=1500`,c.token):Promise.resolve([]),
      velocity?rows(`workout_completions?select=athlete_id,program_week,program_day,workout_key,completion_status,session_rpe,pace_check_status,pace_reps_total,pace_reps_hit,performance_checked_at,completed_at&${filter}&completion_status=eq.completed&order=completed_at.desc&limit=1000`,c.token):Promise.resolve([]),
      velocity?rows(`athlete_strength_session_logs?select=athlete_id,program_week,program_day,session_label,exercise_name,set_number,reps_completed,target_load,actual_load,weight_unit,set_rpe,recorded_at&${filter}&order=recorded_at.desc&limit=1500`,c.token):Promise.resolve([]),
      velocity?rows(`athlete_strength_checkins?select=athlete_id,program_week,strength_day,day_label,status,note,session_feel,lifecycle_status,completed_at,recorded_at&${filter}&order=recorded_at.desc&limit=1000`,c.token):Promise.resolve([]),
      velocity?rows(`coach_practice_timing_results?select=session_id,athlete_id,session_date,division,group_name,lane_number,rep_number,time_seconds,target_min_seconds,target_max_seconds,actual_rest_seconds,timing_source,pace_status,created_at&${filter}&order=created_at.desc&limit=2000`,c.token).catch(()=>[]):Promise.resolve([]),
      rows(`athlete_strength_max_history?select=athlete_id,power_clean_max,front_squat_max,back_squat_max,deadlift_max,deadlift_type,weight_unit,last_max_test,recorded_at,change_source&${filter}&order=recorded_at.asc&limit=1500`,c.token).catch(()=>[]),
      rows(`athlete_prs?select=athlete_id,event,time_seconds,date_recorded,verified,approval_status,timing_method,mark_type&${filter}&order=date_recorded.asc&limit=2000`,c.token).catch(()=>[])
    ]);
    const observationOnly=progressionConfig.mode==='observation';
    const paceMap=new Map();

    for(const row of athletePractice||[]){
      paceMap.set(`${row.athlete_id}|${row.workout_key}|${row.rep_number}`,{
        athlete_id:row.athlete_id,program_week:row.program_week,program_day:row.program_day,workout_key:row.workout_key,
        rep_number:row.rep_number,distance_m:row.distance_m,target_seconds:row.target_seconds,
        actual_seconds:row.time_seconds,pace_status:row.pace_status,recorded_at:row.recorded_at,
        entry_source:row.entry_source||'athlete',timing_source:row.timing_source||row.entry_source||'athlete',
        result_status:row.result_status||'finished',coach_session_id:row.coach_session_id||null
      });
    }
    const completeKeys=new Set(completions.map(r=>r.athlete_id+'|'+r.workout_key));
    const combinedPace=[...paceMap.values()].filter(r=>completeKeys.has(r.athlete_id+'|'+r.workout_key));
    const custom=coachTier==='intelligence'?await rows('coach_custom_practice_results?select=id,athlete_id,revision,assignment_id,session_date,block_index,prescription,results&coach_user_id=eq.'+encodeURIComponent(c.user.id)+'&'+filter+'&order=session_date.desc',c.token):[];
    const coachDate=require('../../lib/mw-season-calendar').localCalendarDate(new Date(),req.headers?.['x-mw-time-zone']||'UTC').toISOString().slice(0,10);
    const plans=coachTier==='intelligence'?await require('./custom-program').workouts(c,coachDate):[];
    for(const item of custom){
      const session=require('../../lib/mw-custom-development').session(item);
      for(const rep of session.details.reps){
        const zoned=rep.target_min_seconds>0&&rep.target_max_seconds>=rep.target_min_seconds&&rep.time_seconds>0;
        combinedPace.push({...rep,athlete_id:item.athlete_id,program_week:session.week,program_day:item.prescription.day,
          actual_seconds:rep.time_seconds,timing_source:rep.timing_method,entry_source:'coach',
          pace_status:zoned?(rep.time_seconds>=rep.target_min_seconds&&rep.time_seconds<=rep.target_max_seconds?'on_pace':'outside_target'):null});
      }
    }
    const phaseMap=velocity?require('../../lib/mw-progression-config').VELOCITY_PHASES:
      (savedConfig?.config?.phases||[]).map(p=>({...p,startWeek:p.start_week,endWeek:p.end_week}));
    const rawAthletes=athleteIds.map(id=>summarizeAthlete(id,combinedPace,completions,repTrackingEnabled?strength:[],repTrackingEnabled?strengthCheckins:[],repTrackingEnabled?practiceTiming:[],strengthMaxHistory,personalRecords,phaseMap));
    for(const athlete of rawAthletes){
      const own=r=>r.athlete_id===athlete.athlete_id;
      const elite=coachTier==='mw_sprint_performance';
      const finalized=new Set(completions.filter(own).map(r=>r.workout_key));
      const assigned=plans.filter(x=>x.athleteIds.includes(athlete.athlete_id));
      const today=assigned[0]?.session;
      const ranges=progressionConfig.persisted?(progressionConfig.config.phases||[]):[];
      const week=today?.week||custom.find(own)?.prescription?.week;
      const block=ranges.find(x=>week>=x.start_week&&week<=x.end_week);
      const uploaded=custom.filter(own).map(require('../../lib/mw-custom-development').session);
      const track=elite?athletePractice.filter(r=>own(r)&&finalized.has(r.workout_key)).map(r=>({...r,speed_test_eligible:/accel|start|velocity|flying|speed.endurance|time.trial|sprint.test/i.test(r.mw_intent)&&!/tempo|recovery|drill|technical/i.test(r.mw_intent),intent_group:r.mw_intent,timing_method:r.timing_source})):uploaded.flatMap(x=>x.details.reps);
      const lifts=(elite?strength.filter(own):[]).map(r=>({program_week:r.program_week,recorded_at:r.recorded_at,exercise:r.exercise_name,reps:r.reps_completed,weight:r.actual_load,unit:r.weight_unit}));
      if(!elite)for(const row of strengthMaxHistory.filter(own)){
        for(const key of ['power_clean','front_squat','back_squat','deadlift']){
          if(row[key+'_max']>0)lifts.push({recorded_at:row.last_max_test||row.recorded_at,exercise:key.replaceAll('_',' ')+' benchmark',reps:1,unit:row.weight_unit,weight:row[key+'_max']});
        }
      }
      athlete.development={elite,week:elite?athlete.sprint.latest?.program_week:week,total:elite?41:Math.max(0,...ranges.map(x=>+x.end_week)),phase:elite?null:today?.phase||block?.label||uploaded[0]?.phase,focus:assigned.map(p=>p.programName+' · '+p.session.title+' · '+p.session.work).join(' / ')||uploaded[0]?.summary,
        checkpoints:checkpointRows.filter(own),records:personalRecords.filter(r=>own(r)&&!['pending_coach_review','rejected'].includes(r.approval_status)&&(r.verified||['approved','verified'].includes(r.approval_status))),
        track,lifts,alert:observationOnly?null:athlete.flags.some(f=>f.level==='attention')?'Needs attention':athlete.flags.length?'Watch':null};
    }
    const athletes=observationOnly?rawAthletes.map(athlete=>({
      ...athlete,
      flags:[],
      coach_mus_evidence:explanation({athleteName:'This athlete',phase:athlete.phase,metric:'Observed development',status:'observing',evidence:['Training data is being collected. Coach benchmarks have not been configured yet.'],recommendation:'Configure benchmarks when you want MW Dynasty to assess phase progress. Coach has final authority.'})
    })):rawAthletes;
    if(coachTier==='mw_sprint_performance'&&repTrackingEnabled){
      const evaluate=require('../../lib/mw-velocity-review');
      for(const athlete of athletes) athlete.velocityReview=evaluate(athlete,checkpointRows,completions,observationOnly);
    }
    const latestExec=athletes.map(a=>a.sprint.latest?.execution_score_pct).filter(Number.isFinite);
    const summary={
      athletes_with_sprint_data:athletes.filter(a=>a.sprint.session_count>0).length,
      athletes_with_strength_data:athletes.filter(a=>a.strength.session_count>0||a.strength.quick_checkins.length>0).length,
      review_flags:athletes.reduce((n,a)=>n+a.flags.filter(f=>f.level==='attention').length,0),
      watch_flags:athletes.reduce((n,a)=>n+a.flags.filter(f=>f.level==='watch').length,0),
      average_latest_execution_pct:round(avg(latestExec),1)
    };
    return res.status(200).json({ok:true,rep_tracking_enabled:repTrackingEnabled,progression_configuration:progressionConfig,benchmark_coverage:checkpointCoverage(checkpointRows),athletes,summary,athlete:requested?athletes[0]||null:undefined});
  }catch(e){return res.status(e.status||500).json({error:e.message||'Performance intelligence request failed'})}
};
