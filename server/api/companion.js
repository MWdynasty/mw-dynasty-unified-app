'use strict';
const {authenticate,rpc} = require('../lib/mw-auth');
const {companionEnabled} = require('../lib/mw-companion-runtime');
const {validateExternalWorkout} = require('../lib/mw-external-workout-validation');
module.exports = async (req,res) => {
  res.setHeader('Cache-Control','private, no-store');
  if (!companionEnabled) return res.status(404).json({error:'Pathway unavailable'});
  const {token} = await authenticate(req);
  const available = require('../lib/mw-companion-runtime').companionPreview || await rpc('mw_companion_available',token);
  if (!available) {
    if(req.method==='GET' && req.query.month===undefined) return res.json({available:false,pathway:null});
    return res.status(404).json({error:'Pathway unavailable'});
  }
  if (req.method==='GET') {
    const month=req.query.month;
    if (month===undefined) return res.json({velocityChosen:require('../lib/mw-companion-runtime').companionPreview ? true : await rpc('mw_has_velocity_choice',token),available:true,pathway:await rpc('mw_training_pathway',token),canEnroll:require('../lib/mw-companion-runtime').companionPreview ? undefined : await rpc('mw_companion_can_enroll',token)});
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return res.status(400).json({error:'Choose a calendar month.'});
    const history=await rpc('mw_external_workout_history',token,{p_month:month+'-01'});
    return res.json({history,evidence:require('../lib/mw-companion-evidence').companionEvidence(history)});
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
