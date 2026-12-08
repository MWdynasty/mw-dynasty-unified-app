const {getAccountContext,SUPABASE_URL,SUPABASE_KEY}=require('../../lib/mw-coach-auth');
const {PHASES,PROGRESSION_MODES,suggestedBenchmarkCheckpoints}=require('../../lib/mw-progression-config');

const allowedStatuses=new Set(['scheduled','completed','missing','waived','superseded']);
const cleanId=value=>String(value||'').replace(/[^a-f0-9-]/gi,'');
const cleanText=(value,max=160)=>String(value||'').trim().slice(0,max);
const asWeek=value=>value==null||value===''?null:Number(value);

async function request(path,token,{method='GET',body=null,headers={}}={}){
  const response=await fetch(`${SUPABASE_URL}/rest/v1/${path}`,{
    method,
    headers:{apikey:SUPABASE_KEY,Authorization:`Bearer ${token}`,...(body?{'Content-Type':'application/json'}:{}),...headers},
    body:body?JSON.stringify(body):undefined
  });
  const data=await response.json().catch(()=>[]);
  if(!response.ok)throw Object.assign(new Error(data?.message||data?.hint||'Benchmark checkpoint request failed'),{status:response.status});
  return data;
}

function validateCheckpoint(input){
  const phaseCode=cleanText(input.phase_code,32);
  const benchmarkKind=cleanText(input.benchmark_kind,80);
  const checkpointCode=cleanText(input.checkpoint_code,80);
  const windowStartWeek=asWeek(input.window_start_week);
  const windowEndWeek=asWeek(input.window_end_week);
  const errors=[];
  if(!PHASES[phaseCode])errors.push('A valid season phase is required.');
  if(!benchmarkKind)errors.push('A benchmark type is required.');
  if(!checkpointCode)errors.push('A checkpoint name is required.');
  if(![windowStartWeek,windowEndWeek].every(v=>v==null||(Number.isInteger(v)&&v>=1&&v<=41)))errors.push('Checkpoint weeks must be between 1 and 41.');
  if(windowStartWeek!=null&&windowEndWeek!=null&&windowEndWeek<windowStartWeek)errors.push('The checkpoint end week must not be before its start week.');
  return {valid:errors.length===0,errors,checkpoint:{
    athlete_id:cleanId(input.athlete_id)||null,
    event:cleanText(input.event,80)||null,
    benchmark_kind:benchmarkKind,
    phase_code:phaseCode,
    checkpoint_code:checkpointCode,
    window_start_week:windowStartWeek,
    window_end_week:windowEndWeek,
    scheduled_for:input.scheduled_for||null,
    required:Boolean(input.required),
    status:allowedStatuses.has(input.status)?input.status:'scheduled',
    coach_notes:cleanText(input.coach_notes,1000)||null
  }};
}

module.exports=async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  if(!['GET','POST','PATCH'].includes(req.method))return res.status(405).json({error:'GET, POST, or PATCH only'});
  try{
    const c=await getAccountContext(req);
    if(!['coach','admin','founder_owner'].includes(String(c.profile.role||'')))return res.status(403).json({error:'Coach access required'});
    const configs=await request(`progression_backoffice_configs?coach_user_id=eq.${encodeURIComponent(c.user.id)}&select=id,version,config,mode&limit=1`,c.token);
    const config=Array.isArray(configs)?configs[0]:null;
    if(!config)return res.status(409).json({error:'Save your progression setup before creating checkpoints.'});

    if(req.method==='GET'){
      const checkpoints=await request(`progression_benchmark_assignments?config_id=eq.${config.id}&select=*&order=scheduled_for.asc.nullslast,window_start_week.asc,created_at.asc&limit=500`,c.token);
      return res.status(200).json({ok:true,config_id:config.id,mode:config.mode,checkpoints});
    }

    const body=typeof req.body==='string'?JSON.parse(req.body||'{}'):(req.body||{});
    if(req.method==='POST'){
      if(body.action==='generate_suggestions'){
        if(config.mode!==PROGRESSION_MODES.mw_program)return res.status(409).json({error:'Switch to MW 41-Week Program before generating MW checkpoint suggestions.'});
        const events=Array.isArray(body.events)?body.events.slice(0,6):[];
        const suggestions=suggestedBenchmarkCheckpoints({events,includeStrength:Boolean(body.include_strength)});
        const existing=await request(`progression_benchmark_assignments?config_id=eq.${config.id}&select=event,benchmark_kind,phase_code,checkpoint_code&limit=2000`,c.token);
        const key=row=>[row.event||'',row.benchmark_kind,row.phase_code,row.checkpoint_code].join('|').toLowerCase();
        const known=new Set((Array.isArray(existing)?existing:[]).map(key));
        const rowsToCreate=suggestions.filter(row=>!known.has(key(row))).map(row=>({
          config_id:config.id,
          athlete_id:null,
          event:row.event,
          benchmark_kind:row.benchmark_kind,
          phase_code:row.phase_code,
          checkpoint_code:row.checkpoint_code,
          window_start_week:row.window_start_week,
          window_end_week:row.window_end_week,
          required:row.required,
          status:'scheduled',
          coach_notes:row.conditional==='only_if_no_valid_meet_result_in_window'?'Use a verified meet result when available; otherwise schedule a controlled test.':null
        }));
        const created=rowsToCreate.length?await request('progression_benchmark_assignments',c.token,{method:'POST',body:rowsToCreate,headers:{Prefer:'return=representation'}}):[];
        if(rowsToCreate.length)await request('progression_config_audit',c.token,{method:'POST',body:{config_id:config.id,actor_user_id:c.user.id,action:'checkpoint_created',before_config:null,after_config:{generated_checkpoint_count:rowsToCreate.length,events}},headers:{Prefer:'return=minimal'}}).catch(()=>null);
        return res.status(201).json({ok:true,created:Array.isArray(created)?created:[],skipped:suggestions.length-rowsToCreate.length});
      }
      const validation=validateCheckpoint(body);
      if(!validation.valid)return res.status(400).json({error:'Checkpoint needs correction.',details:validation.errors});
      if(validation.checkpoint.athlete_id){
        const assignment=await request(`coach_assignments?coach_user_id=eq.${encodeURIComponent(c.user.id)}&athlete_id=eq.${validation.checkpoint.athlete_id}&status=eq.active&select=athlete_id&limit=1`,c.token);
        if(!Array.isArray(assignment)||!assignment.length)return res.status(403).json({error:'This athlete is not assigned to your coach account.'});
      }
      const saved=await request('progression_benchmark_assignments',c.token,{method:'POST',body:{...validation.checkpoint,config_id:config.id},headers:{Prefer:'return=representation'}});
      const row=Array.isArray(saved)?saved[0]:null;
      if(row)await request('progression_config_audit',c.token,{method:'POST',body:{config_id:config.id,actor_user_id:c.user.id,action:'checkpoint_created',before_config:null,after_config:{checkpoint:row}},headers:{Prefer:'return=minimal'}}).catch(()=>null);
      return res.status(201).json({ok:true,checkpoint:row});
    }

    const checkpointId=cleanId(body.id);
    if(!checkpointId)return res.status(400).json({error:'Checkpoint id is required.'});
    const existing=await request(`progression_benchmark_assignments?id=eq.${checkpointId}&config_id=eq.${config.id}&select=*&limit=1`,c.token);
    const prior=Array.isArray(existing)?existing[0]:null;
    if(!prior)return res.status(404).json({error:'Checkpoint not found.'});
    const updates={updated_at:new Date().toISOString()};
    if(body.status!==undefined){
      if(!allowedStatuses.has(body.status))return res.status(400).json({error:'Invalid checkpoint status.'});
      updates.status=body.status;
    }
    if(body.scheduled_for!==undefined)updates.scheduled_for=body.scheduled_for||null;
    if(body.coach_notes!==undefined)updates.coach_notes=cleanText(body.coach_notes,1000)||null;
    const saved=await request(`progression_benchmark_assignments?id=eq.${checkpointId}&config_id=eq.${config.id}`,c.token,{method:'PATCH',body:updates,headers:{Prefer:'return=representation'}});
    const row=Array.isArray(saved)?saved[0]:null;
    if(row)await request('progression_config_audit',c.token,{method:'POST',body:{config_id:config.id,actor_user_id:c.user.id,action:'checkpoint_updated',before_config:{checkpoint:prior},after_config:{checkpoint:row}},headers:{Prefer:'return=minimal'}}).catch(()=>null);
    return res.status(200).json({ok:true,checkpoint:row});
  }catch(error){
    return res.status(error.status||500).json({error:error.message||'Benchmark checkpoint request failed'});
  }
};
