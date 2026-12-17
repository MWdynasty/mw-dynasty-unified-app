'use strict';
const {authenticate,rpc,SUPABASE_URL,SUPABASE_KEY}=require('../lib/mw-auth');
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const actions=new Map([
 ['connections',['mw_evolve_observer_connections',()=>({})]],
 ['summary',['mw_evolve_observer_summary',()=>({})]],
 ['accept',['mw_evolve_observer_accept',b=>uuid.test(b.token||'')?{p_token:b.token}:null]],
 ['revoke',['mw_evolve_observer_revoke',b=>uuid.test(b.id||'')?{p_id:b.id}:null]],
 ['invite',['mw_evolve_observer_invite',b=>typeof b.email==='string'&&b.email.length<=254&&b.consent===true?{p_email:b.email,p_consent:true}:null]]
]);
function enabled(){
 const production=process.env.VERCEL_ENV==='production' && SUPABASE_URL==='https://keqgunlfwhjgcsurynef.supabase.co';
 const staging=process.env.MW_EVOLVE_OBSERVER_STAGING_URL;
 const isolatedPreview=process.env.VERCEL_ENV==='preview' &&
   process.env.VERCEL_GIT_COMMIT_REF==='feature/growth-conversion-phase-one' &&
   process.env.MW_EVOLVE_OBSERVER_PREVIEW==='true' &&
   /^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(staging||'') && staging===SUPABASE_URL &&
   staging!=='https://keqgunlfwhjgcsurynef.supabase.co';
 return (production||isolatedPreview) && SUPABASE_KEY.startsWith('sb_publishable_');
}
module.exports=async(req,res)=>{
 if(!enabled())return res.status(404).json({error:'Coach sharing preview unavailable.'});
 const method=req.method;
 if(method==='GET')return res.json({supabaseUrl:SUPABASE_URL,supabaseKey:SUPABASE_KEY});
 if(method!=='POST')return res.status(405).json({error:'GET or POST required.'});
 const b=req.body;
 const rule=actions.get(b?.action);
 const args=rule?.[1](b);
 if(!args)return res.status(400).json({error:'Check the invitation details and try again.'});
 const {token}=await authenticate(req);
 return res.json({result:await rpc(rule[0],token,args)});
};
module.exports.enabled=enabled;
