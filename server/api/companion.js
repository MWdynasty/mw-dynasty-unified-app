'use strict';
const {authenticate,rpc,getAthleteContext,SUPABASE_URL,SUPABASE_KEY} = require('../lib/mw-auth');
const {companionEnabled} = require('../lib/mw-companion-runtime');
const {validateExternalWorkout} = require('../lib/mw-external-workout-validation');
// Coach-linked athletes can see the same saved practice facts in MW Evolve.
// The athlete JWT and row-level permissions remain the authority; this never exposes team data.
async function coachLinkedHistory(token,month,context){
  const owners=new Set(context.coachRelationship.coaches.map(x=>x.coach_user_id).filter(Boolean));
  const athleteId=context.athlete?.id;
  if(!athleteId) throw Error('Athlete profile not found.');
  const start=month+'-01';
  const end=new Date(Date.UTC(Number(month.slice(0,4)),Number(month.slice(5,7)),1)).toISOString().slice(0,10);
  const headers={apikey:SUPABASE_KEY,Authorization:'Bearer '+token};
  const read=async path=>{
    const response=await fetch(SUPABASE_URL+'/rest/v1/'+path,{headers});
    const data=await response.json().catch(()=>[]);
    if(!response.ok) throw Error(data?.message||'Could not load coach-linked history.');
    return data;
  };
  const encoded=encodeURIComponent(athleteId);
  const [completions,reps,custom]=await Promise.all([
    read('workout_completions?athlete_id=eq.'+encoded+'&completion_status=eq.completed&scheduled_date=gte.'+start+'&scheduled_date=lt.'+end+'&select=workout_key,program_week,program_day,scheduled_date,completed_at,pace_reps_total,pace_reps_hit&order=scheduled_date.desc'),
    read('athlete_practice_rep_results?athlete_id=eq.'+encoded+'&recorded_at=gte.'+start+'T00:00:00Z&recorded_at=lt.'+end+'T00:00:00Z&coach_session_id=not.is.null&select=coach_user_id,coach_session_id,rep_number,target_seconds,target_min_seconds,target_max_seconds,pace_status,result_status,workout_key,distance_m,time_seconds,timing_source,mw_intent,recorded_at&order=recorded_at.asc'),
    read('coach_custom_practice_results?athlete_id=eq.'+encoded+'&session_date=gte.'+start+'&session_date=lt.'+end+'&select=id,coach_user_id,session_date,revision,assignment_id,block_index,prescription,results')
  ]);
  const repsByWorkout=new Map();
  for(const rep of reps){
    if(!rep.workout_key||!owners.has(rep.coach_user_id)) continue;
    const rows=repsByWorkout.get(rep.workout_key)||[];
    rows.push({rep_number:rep.rep_number,target_seconds:rep.target_seconds,target_min_seconds:rep.target_min_seconds,target_max_seconds:rep.target_max_seconds,pace_status:rep.pace_status,result_status:rep.result_status,distance_m:Number(rep.distance_m)||0,time_seconds:rep.time_seconds==null?null:Number(rep.time_seconds),recovery_seconds:null,timing_method:rep.timing_source||'unknown',intent:rep.mw_intent||'unknown'});
    repsByWorkout.set(rep.workout_key,rows);
  }
  return completions.filter(row=>repsByWorkout.has(row.workout_key)).map(row=>{
    const completed=Number(row.pace_reps_total)>0?' · '+Number(row.pace_reps_hit||0)+'/'+Number(row.pace_reps_total)+' pace reps saved':'';
    return {id:row.workout_key,date:row.scheduled_date||String(row.completed_at||'').slice(0,10),source:'Coach practice',evidenceLabel:'Coach saved',summary:'Coach-saved practice · Week '+row.program_week+' · Session '+row.program_day+completed,details:{category:'track',sets:[],reps:repsByWorkout.get(row.workout_key)||[]}};
  }).concat(custom.filter(x=>owners.has(x.coach_user_id)).map(require('../lib/mw-custom-development').session)).sort((a,b)=>b.date.localeCompare(a.date));
}

module.exports = async (req,res) => {
  res.setHeader('Cache-Control','private, no-store');
  if (!companionEnabled) return res.status(404).json({error:'Pathway unavailable'});
  const {token} = await authenticate(req);
  const available = await rpc('mw_companion_available',token);
  if (!available) {
    if(req.method==='GET' && req.query.month===undefined) return res.json({available:false,pathway:null});
    return res.status(404).json({error:'Pathway unavailable'});
  }
  if (req.method==='GET') {
    const month=req.query.month;
    if (month===undefined) {
      const [pathway,canEnroll,velocityChosen]=await Promise.all([
        rpc('mw_training_pathway',token),rpc('mw_companion_can_enroll',token),rpc('mw_has_velocity_choice',token)
      ]);
      return res.json({available:true,pathway,canEnroll,velocityChosen});
    }
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return res.status(400).json({error:'Choose a calendar month.'});
      const context=await getAthleteContext({headers:{authorization:'Bearer '+token}});
      const history=context.coachRelationship?.connected
        ? await coachLinkedHistory(token,month,context)
        : await rpc('mw_external_workout_history',token,{p_month:month+'-01'});
    return res.json({history,evidence:require('../lib/mw-companion-evidence').companionEvidence(history,Boolean(context.coachRelationship?.connected))});
  }
  if (req.method!=='POST') return res.status(405).json({error:'GET or POST required'});
  const input=req.body;
  if(input?.action==='choose_mode'){
    let week=null,phase=null;
    if(input.mode==='independent' && await rpc('mw_training_pathway',token)==='external_coach'){
      const {effectiveCalendar}=require('../lib/mw-season-calendar');
      const calendar=await effectiveCalendar(token,{timeZone:req.headers['x-mw-time-zone']});
      week=calendar.week;phase=calendar.phaseCode||['foundation','strength_speed','pre_competition','competition','peak'][Number(calendar.phase)-1];
    }
    return res.json({pathway:await rpc('mw_choose_training_mode',token,{p_mode:input.mode,p_week:week,p_phase:phase})});
  }
  if(input?.action==='return_to_velocity'){
    const {effectiveCalendar}=require('../lib/mw-season-calendar');
    const calendar=await effectiveCalendar(token,{timeZone:req.headers['x-mw-time-zone']});
    const phase=calendar.phaseCode||['foundation','strength_speed','pre_competition','competition','peak'][Number(calendar.phase)-1];
    const placement=await rpc('mw_return_to_velocity',token,{p_external_ended:input.externalEnded===true,p_week:calendar.week,p_phase:phase,p_event:input.event,p_years:input.years,p_continuity:input.continuity,p_speed:input.speed,p_race:input.race,p_lifting:input.lifting,p_health:input.health});
    return res.json({pathway:'independent',placement});
  }
  const connectedContext=await getAthleteContext({headers:{authorization:'Bearer '+token}});
  if(connectedContext.coachRelationship?.connected){
    return res.status(409).json({error:'Connected athletes receive coach-saved practices through MW Evolve; athlete-created external workouts are unavailable.'});
  }
  let workout;
  try {
    workout=validateExternalWorkout(input);
    if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(input.id)) throw Error('Invalid workout ID');
    if (typeof input.summary!=='string'||!input.summary.trim()||input.summary.length>2000) throw Error('Add a short workout description.');
  } catch(error) {return res.status(400).json({error:error.message});}
  const {category,reps,sets,effort}=workout;
  const id=await rpc('mw_confirm_external_workout',token,{p_id:input.id,p_date:workout.date,p_source:workout.source,p_summary:input.summary,p_details:{category,reps,sets,effort},p_confirmed:true});
  return res.json({id});
};
