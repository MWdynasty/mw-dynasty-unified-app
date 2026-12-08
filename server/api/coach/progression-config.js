const {getAccountContext,SUPABASE_URL,SUPABASE_KEY}=require('../../lib/mw-coach-auth');
const {defaultProgressionConfig,validateProgressionConfig}=require('../../lib/mw-progression-config');

async function request(path,token,{method='GET',body=null,headers={}}={}){
  const response=await fetch(`${SUPABASE_URL}/rest/v1/${path}`,{
    method,
    headers:{apikey:SUPABASE_KEY,Authorization:`Bearer ${token}`,...(body?{'Content-Type':'application/json'}:{}),...headers},
    body:body?JSON.stringify(body):undefined
  });
  const data=await response.json().catch(()=>[]);
  if(!response.ok)throw Object.assign(new Error(data?.message||data?.hint||'Progression configuration request failed'),{status:response.status});
  return data;
}

module.exports=async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  if(!['GET','PUT'].includes(req.method))return res.status(405).json({error:'GET or PUT only'});
  try{
    const c=await getAccountContext(req);
    const role=String(c.profile.role||'');
    if(!['coach','admin','founder_owner'].includes(role))return res.status(403).json({error:'Coach access required'});

    const path=`progression_backoffice_configs?coach_user_id=eq.${encodeURIComponent(c.user.id)}&select=*&limit=1`;
    const existing=await request(path,c.token);
    const current=Array.isArray(existing)?existing[0]:null;

    if(req.method==='GET'){
      const config=current?.config||defaultProgressionConfig();
      return res.status(200).json({
        ok:true,
        persisted:Boolean(current),
        id:current?.id||null,
        version:current?.version||0,
        mode:current?.mode||config.mode,
        config,
        updated_at:current?.updated_at||null
      });
    }

    const body=typeof req.body==='string'?JSON.parse(req.body||'{}'):(req.body||{});
    const config=body.config||body;
    const validation=validateProgressionConfig(config);
    if(!validation.valid)return res.status(400).json({error:'Progression configuration needs correction.',details:validation.errors});

    const version=Number(current?.version||0)+1;
    const payload={coach_user_id:c.user.id,mode:config.mode,config,version,updated_at:new Date().toISOString()};
    const saved=await request('progression_backoffice_configs?on_conflict=coach_user_id',c.token,{
      method:'POST',
      body:payload,
      headers:{Prefer:'resolution=merge-duplicates,return=representation'}
    });
    const row=Array.isArray(saved)?saved[0]:null;
    if(row?.id){
      await request('progression_config_audit',c.token,{
        method:'POST',
        body:{config_id:row.id,actor_user_id:c.user.id,action:current?'updated':'created',before_config:current?.config||null,after_config:config},
        headers:{Prefer:'return=minimal'}
      }).catch(()=>null);
    }
    return res.status(200).json({ok:true,persisted:true,id:row?.id||null,version:row?.version||version,mode:config.mode,config});
  }catch(error){
    return res.status(error.status||500).json({error:error.message||'Progression configuration request failed'});
  }
};
