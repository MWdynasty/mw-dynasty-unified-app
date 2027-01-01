const crypto=require('crypto');
const {getAccountContext,SUPABASE_URL,SUPABASE_KEY}=require('../../lib/mw-coach-auth');
async function rest(path,token,opts={}){const r=await fetch(`${SUPABASE_URL}/rest/v1/${path}`,{method:opts.method||'GET',headers:{apikey:SUPABASE_KEY,Authorization:`Bearer ${token}`,'Content-Type':'application/json',Prefer:opts.prefer||'return=representation'},body:opts.body?JSON.stringify(opts.body):undefined});const d=await r.json().catch(()=>null);if(!r.ok)throw Object.assign(new Error(d?.message||d?.hint||`Request failed (${r.status})`),{status:r.status});return d}
module.exports=async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  if(req.method!=='POST')return res.status(405).json({error:'POST only'});
  try{
    const c=await getAccountContext(req),b=req.body||{},clubId=String(b.clubId||''),email=String(b.email||'').trim().toLowerCase(),role=['head_coach','assistant_coach','staff'].includes(b.role)?b.role:'staff';
    if(!clubId||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return res.status(400).json({error:'Club and valid email are required.'});
    try{await rest('rpc/mw_activate_club_owner',c.token,{method:'POST',body:{p_club_id:clubId},prefer:'return=minimal'})}catch{}
    const members=await rest(`mw_club_staff?select=role,status&club_id=eq.${encodeURIComponent(clubId)}&user_id=eq.${encodeURIComponent(c.user.id)}&limit=1`,c.token);
    const authorized=members?.[0]?.status==='active'&&['club_owner','head_coach'].includes(members[0].role);
    if(!authorized)return res.status(403).json({error:'Only an active club owner or head coach can invite staff.'});
    const token=crypto.randomBytes(32).toString('base64url'),expires=new Date(Date.now()+7*86400000).toISOString(),hash=crypto.createHash('sha256').update(token).digest('hex');
    const created=await rest('mw_club_staff_invitations',c.token,{method:'POST',body:{club_id:clubId,email,role,token_hash:hash,expires_at:expires,invited_by:c.user.id,status:'pending'}}),row=created[0];
    const origin='https://app.mwdynasty.com',link=`${origin}/coach/club-invite/${encodeURIComponent(token)}`;
    const resendKey=process.env.RESEND_API_KEY;
    if(!resendKey){await rest(`mw_club_staff_invitations?id=eq.${row.id}`,c.token,{method:'PATCH',body:{status:'failed',failure_reason:'RESEND_API_KEY is not configured'}});return res.status(500).json({error:'Invitation email is not configured yet.'});}
    const roleLabel={head_coach:'Head Coach',assistant_coach:'Assistant Coach',staff:'Staff'}[role];
    const html=`<!doctype html><html><body style="margin:0;background:#071722;font-family:Arial,sans-serif;color:#f8fbff"><div style="max-width:620px;margin:0 auto;padding:36px 20px"><div style="text-align:center;padding:18px 0 26px"><div style="color:#efbf38;font-size:14px;font-weight:700;letter-spacing:5px">MW DYNASTY</div><div style="color:#a8bbc5;font-size:12px;letter-spacing:2px;margin-top:8px">COACH VELOCITY · PERFORMANCE INTELLIGENCE</div></div><div style="border:1px solid #c99c31;border-radius:24px;padding:34px;background:#0d2636"><div style="color:#efbf38;font-size:12px;font-weight:700;letter-spacing:3px">PRIVATE CLUB INVITATION</div><h1 style="font-size:34px;line-height:1.08;margin:14px 0;color:#fff">Your coaching workspace is ready.</h1><p style="font-size:17px;line-height:1.5;color:#bfd0d8">You have been invited to join MW Dynasty as a <strong style="color:#fff">${roleLabel}</strong>. Create your secure Coach password to accept the invitation.</p><p style="font-size:14px;color:#bfd0d8">This invitation expires in 7 days.</p><p style="margin:28px 0"><a href="${link}" style="display:inline-block;background:#eab52d;color:#111;text-decoration:none;font-weight:700;padding:16px 22px;border-radius:12px">Create Password &amp; Accept Invitation</a></p><p style="font-size:12px;color:#8fa6b2;line-height:1.5">If the button does not open, copy and paste this link into your browser:<br><span style="word-break:break-all;color:#d6b044">${link}</span></p></div><p style="text-align:center;color:#8196a2;font-size:12px;margin-top:22px">Secure invitation · MW Dynasty Coach · Your club workspace</p></div></body></html>`;
    const mail=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:`Bearer ${resendKey}`,'Content-Type':'application/json'},body:JSON.stringify({from:'MW Dynasty <invite@mwdynasty.com>',to:[email],subject:'You’re invited to MW Dynasty Coach',html,text:`You’ve been invited to join MW Dynasty as ${roleLabel}. Accept your invitation here: ${link}`,click_tracking:false,open_tracking:false})}),md=await mail.json().catch(()=>({}));
    if(!mail.ok){await rest(`mw_club_staff_invitations?id=eq.${row.id}`,c.token,{method:'PATCH',body:{status:'failed',failure_reason:md.msg||md.message||`Email failed (${mail.status})`}});return res.status(502).json({error:'Invitation email failed.',details:md.msg||md.message||mail.status});}
    const sent=(await rest(`mw_club_staff_invitations?id=eq.${row.id}`,c.token,{method:'PATCH',body:{status:'sent',sent_at:new Date().toISOString()}}))[0];
    return res.status(201).json({invitation:sent});
  }catch(e){return res.status(e.status||500).json({error:e.message})}
};
