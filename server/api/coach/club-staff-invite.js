const crypto=require('crypto');
const {getAccountContext,SUPABASE_URL,SUPABASE_KEY}=require('../../lib/mw-coach-auth');
async function rest(path,token,opts={}){const r=await fetch(`${SUPABASE_URL}/rest/v1/${path}`,{method:opts.method||'GET',headers:{apikey:SUPABASE_KEY,Authorization:`Bearer ${token}`,'Content-Type':'application/json',Prefer:opts.prefer||'return=representation'},body:opts.body?JSON.stringify(opts.body):undefined});const d=await r.json().catch(()=>null);if(!r.ok)throw Object.assign(new Error(d?.message||d?.hint||`Request failed (${r.status})`),{status:r.status});return d}
module.exports=async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  if(req.method!=='POST')return res.status(405).json({error:'POST only'});
  try{
    const c=await getAccountContext(req),b=req.body||{},clubId=String(b.clubId||''),email=String(b.email||'').trim().toLowerCase(),role=['head_coach','assistant_coach','staff'].includes(b.role)?b.role:'staff';
    if(!clubId||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return res.status(400).json({error:'Club and valid email are required.'});
    const members=await rest(`mw_club_staff?select=role,status&club_id=eq.${encodeURIComponent(clubId)}&user_id=eq.${encodeURIComponent(c.user.id)}&limit=1`,c.token);
    const clubs=await rest(`mw_clubs?select=created_by&id=eq.${encodeURIComponent(clubId)}&limit=1`,SUPABASE_KEY);
    const authorized=clubs?.[0]?.created_by===c.user.id||(members?.[0]?.status==='active'&&['club_owner','head_coach'].includes(members[0].role));
    if(!authorized)return res.status(403).json({error:'Only an active club owner or head coach can invite staff.'});
    const token=crypto.randomBytes(32).toString('base64url'),expires=new Date(Date.now()+7*86400000).toISOString(),hash=crypto.createHash('sha256').update(token).digest('hex');
    const created=await rest('mw_club_staff_invitations',c.token,{method:'POST',body:{club_id:clubId,email,role,token_hash:hash,expires_at:expires,invited_by:c.user.id,status:'pending'}}),row=created[0];
    const origin=`${req.headers['x-forwarded-proto']||'https'}://${req.headers.host||'app.mwdynasty.com'}`,link=`${origin}/coach/club-invite.html?token=${encodeURIComponent(token)}`;
    const mail=await fetch(`${SUPABASE_URL}/auth/v1/otp?redirect_to=${encodeURIComponent(link)}`,{method:'POST',headers:{apikey:SUPABASE_KEY,'Content-Type':'application/json'},body:JSON.stringify({email,create_user:true,data:{mw_club_invitation_id:row.id,mw_club_role:role,mw_account_type:'coach',account_type:'coach'}})}),md=await mail.json().catch(()=>({}));
    if(!mail.ok){await rest(`mw_club_staff_invitations?id=eq.${row.id}`,c.token,{method:'PATCH',body:{status:'failed',failure_reason:md.msg||md.message||`Email failed (${mail.status})`}});return res.status(502).json({error:'Invitation email failed.',details:md.msg||md.message||mail.status});}
    const sent=(await rest(`mw_club_staff_invitations?id=eq.${row.id}`,c.token,{method:'PATCH',body:{status:'sent',sent_at:new Date().toISOString()}}))[0];
    return res.status(201).json({invitation:sent});
  }catch(e){return res.status(e.status||500).json({error:e.message})}
};
