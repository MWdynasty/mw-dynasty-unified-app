'use strict';
const {authenticate,rpc} = require('../lib/mw-auth');
const {companionPreview} = require('../lib/mw-companion-runtime');
const {validateExternalWorkout} = require('../lib/mw-external-workout-validation');
module.exports = async (req,res) => {
  res.setHeader('Cache-Control','private, no-store');
  if (!companionPreview) return res.status(404).json({error:'Pathway unavailable'});
  const {token} = await authenticate(req);
  if (req.method==='GET') {
    const month=req.query.month;
    if (month===undefined) return res.json({pathway:await rpc('mw_training_pathway',token)});
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return res.status(400).json({error:'Choose a calendar month.'});
    return res.json({history:await rpc('mw_external_workout_history',token,{p_month:month+'-01'})});
  }
  if (req.method!=='POST') return res.status(405).json({error:'GET or POST required'});
  const input=req.body;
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
