const growth=require("../lib/founder-growth");
const {SUPABASE_URL,SUPABASE_KEY}=require('../lib/mw-auth');
const {founderAuth}=require('../lib/founder-auth');
const {SUPPORTED_ACTIONS,invokeFounderAction}=require('./founder-commander-actions');

async function rpc(token,name,args={}){
  const r=await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`,{
    method:'POST',
    headers:{apikey:SUPABASE_KEY,Authorization:`Bearer ${token}`,'Content-Type':'application/json'},
    body:JSON.stringify(args)
  });
  const d=await r.json().catch(()=>null);
  if(!r.ok)throw Object.assign(new Error(d?.message||d?.hint||'Founder request failed'),{status:r.status});
  return d;
}
async function rest(token,path,{method='GET',body=null,prefer='return=representation'}={}){
  const headers={apikey:SUPABASE_KEY,Authorization:`Bearer ${token}`};
  if(body!==null){headers['Content-Type']='application/json';headers.Prefer=prefer}
  const r=await fetch(`${SUPABASE_URL}/rest/v1/${path}`,{method,headers,body:body===null?undefined:JSON.stringify(body)});
  const d=await r.json().catch(()=>[]);
  if(!r.ok)throw Object.assign(new Error(d?.message||d?.hint||'Founder data update failed'),{status:r.status});
  return d;
}
function clean(v,max=500){return String(v??'').trim().slice(0,max)}
function one(rows){return Array.isArray(rows)?rows[0]||null:rows}
function humanOutreachCopy(value){
  return String(value??'').replace(/[\u2013\u2014]/g,',').replace(/\s+,/g,',').replace(/,{2,}/g,',');
}
function salesOutreachText(value){
  const copy=humanOutreachCopy(value)
    .replace(/\n\s*(?:best|regards|respectfully|sincerely|thank you|thanks)[,\s]*\n[\s\S]*$/i,'')
    .trim();
  return copy+'\n\nBest,\nMW Dynasty Sales Team\nSales Representative\nMW Dynasty\nhttps://mwdynasty.com';
}
function escapeEmailHtml(value){
  return String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
}
function brandedOutreachHtml({subject,bodyText}){
  subject=humanOutreachCopy(subject);
  bodyText=humanOutreachCopy(bodyText);
  const paragraphs=String(bodyText||'').split(/\n\s*\n/).filter(Boolean).map(block=>
    '<p style="margin:0 0 22px;color:#d7dde2;font-family:Arial,sans-serif;font-size:16px;line-height:1.65;">'+escapeEmailHtml(block).replace(/\n/g,'<br>')+'</p>'
  ).join('');
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>'+escapeEmailHtml(subject)+'</title></head>'+
    '<body style="margin:0;padding:0;background:#05070a;"><span style="display:none!important;visibility:hidden;opacity:0;color:transparent;height:0;width:0;overflow:hidden;">MW Dynasty · structured athlete development for coaches.</span>'+
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="width:100%;margin:0;padding:0;background:#05070a;"><tr><td align="center" style="padding:28px 12px;">'+
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="width:100%;max-width:620px;background:#0a1017;border:1px solid #6c5725;border-radius:18px;overflow:hidden;">'+
    '<tr><td style="padding:26px 30px 22px;background:linear-gradient(135deg,#111b26,#05080c);border-bottom:2px solid #d4a73d;">'+
    '<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="vertical-align:middle;padding-right:14px;"><img src="https://app.mwdynasty.com/mw-dynasty-app-icon-512.png" width="54" height="54" alt="MW Dynasty crest" style="display:block;width:54px;height:54px;border:0;border-radius:12px;"></td><td style="vertical-align:middle;"><div style="color:#f4cf6c;font-family:Arial,sans-serif;font-size:11px;font-weight:700;letter-spacing:2px;">MW DYNASTY</div><div style="margin-top:5px;color:#f7f8fa;font-family:Arial,sans-serif;font-size:18px;font-weight:700;">Performance Intelligence</div></td></tr></table>'+
    '</td></tr><tr><td style="padding:34px 30px 18px;">'+
    '<div style="margin:0 0 22px;color:#f6f8fa;font-family:Arial,sans-serif;font-size:27px;line-height:1.18;font-weight:700;">'+escapeEmailHtml(subject)+'</div>'+
    '<div style="width:54px;height:3px;background:#e2b64c;margin:0 0 25px;"></div>'+paragraphs+
    '<table role="presentation" cellpadding="0" cellspacing="0" style="margin:4px 0 30px;"><tr><td style="border-radius:8px;background:#e5b94f;"><a href="https://mwdynasty.com" style="display:inline-block;padding:13px 20px;color:#0a0d10;font-family:Arial,sans-serif;font-size:14px;font-weight:700;text-decoration:none;">Explore MW Dynasty →</a></td></tr></table>'+
    '</td></tr><tr><td style="padding:21px 30px 25px;border-top:1px solid #28333d;background:#080d12;">'+
    '<p style="margin:0 0 7px;color:#f1c55d;font-family:Arial,sans-serif;font-size:11px;font-weight:700;letter-spacing:1.3px;">BUILT FOR COACHES. BUILT FOR ATHLETES.</p>'+
    '<p style="margin:0;color:#8f9ba6;font-family:Arial,sans-serif;font-size:12px;line-height:1.55;">MW Dynasty helps coaches bring structure, visibility, and measurable athlete development into one system.</p>'+
    '<p style="margin:14px 0 0;color:#8f9ba6;font-family:Arial,sans-serif;font-size:11px;line-height:1.55;">Questions or preferences? Reply directly to this email or contact <a href="mailto:outreach@mwdynasty.com" style="color:#dcb34d;text-decoration:none;">outreach@mwdynasty.com</a>.</p>'+
    '</td></tr></table></td></tr></table></body></html>';
}
async function resendApprovedOutreach({id,toEmail,subject,bodyText}){
  subject=humanOutreachCopy(subject);
  bodyText=salesOutreachText(bodyText);
  const apiKey=process.env.RESEND_OUTREACH_API_KEY;
  if(!apiKey)throw Object.assign(new Error('Secure outreach sender is not configured.'),{status:503});
  const response=await fetch('https://api.resend.com/emails',{
    method:'POST',
    headers:{
      Authorization:`Bearer ${apiKey}`,
      'Content-Type':'application/json',
      'Idempotency-Key':`founder-outreach-${id}`
    },
    body:JSON.stringify({
      from:'MW Dynasty <outreach@mwdynasty.com>',
      reply_to:'outreach@mwdynasty.com',
      to:[toEmail],
      subject,
      text:bodyText,
      html:brandedOutreachHtml({subject,bodyText})
    })
  });
  const data=await response.json().catch(()=>({}));
  if(!response.ok)throw Object.assign(new Error(data?.message||data?.name||'Email provider rejected this message.'),{status:502});
  return data;
}
function outputText(data){
  if(typeof data?.output_text==='string'&&data.output_text.trim())return data.output_text.trim();
  const parts=[];for(const item of data?.output||[])for(const content of item?.content||[])if((content?.type==='output_text'||content?.type==='text')&&content?.text)parts.push(content.text);
  return parts.join('\n').trim();
}
function parseJsonPayload(text){
  return JSON.parse(String(text||'').trim().replace(/^\`\`\`(?:json)?/i,'').replace(/\`\`\`$/,'').trim());
}
async function researchProspects({market,geo,maxResults}){
  if(!process.env.OPENAI_API_KEY)throw Object.assign(new Error('Prospecting research is temporarily unavailable.'),{status:503});
  const target=['coach','school','club','facility'].includes(market)?market:'coach';
  const region=clean(geo,180)||'United States';
  const max=Math.max(1,Math.min(10,Number(maxResults)||10));
  const nullableString={anyOf:[{type:'string'},{type:'null'}]};
  const candidateSchema={
    type:'object',additionalProperties:false,
    properties:{
      name:nullableString,organization:{type:'string'},role:nullableString,
      lead_type:{type:'string',enum:['coach','school','club','facility']},
      public_email:nullableString,public_phone:nullableString,contact_kind:{type:'string',enum:['direct_email','direct_phone','organization_email','organization_phone','contact_form','unverified']},website_url:nullableString,source_url:{type:'string'},
      region:nullableString,fit_summary:{type:'string'},qualification_score:{type:'number'},
      evidence:{type:'array',maxItems:2,items:{type:'object',additionalProperties:false,properties:{url:{type:'string'},title:{type:'string'},claim:{type:'string'}},required:['url','title','claim']}}
    },
    required:['name','organization','role','lead_type','public_email','public_phone','contact_kind','website_url','source_url','region','fit_summary','qualification_score','evidence']
  };
  const instructions=`You are the MW Dynasty Sales Development Representative conducting limited, ethical public-web prospect research.
Find up to ${max} plausible ${target} prospects in ${region} for MW Dynasty, a track and field athlete-development platform.
Only identify organizations and adult decision makers such as coaches, athletic directors, club directors, facility owners, or program leaders. Never include minors.
Prefer official school, club, facility, or organization websites. You may include a public work email or public work/office phone only when clearly published by the organization. Never guess an email, infer an address pattern, or use personal contact details. Label contact_kind as direct_email/direct_phone only when it clearly belongs to the individual; otherwise use organization_email, organization_phone, or contact_form.
Do not contact anyone. This is an internal research result only.
For each candidate, provide an official or credible public source URL, concise evidence, and a specific fit reason based only on public information. Keep every field brief. If information is uncertain, omit the candidate.`;
  const response=await fetch('https://api.openai.com/v1/responses',{
    method:'POST',
    headers:{Authorization:`Bearer ${process.env.OPENAI_API_KEY}`,'Content-Type':'application/json'},
    body:JSON.stringify({
      model:process.env.OPENAI_PROSPECTING_MODEL||process.env.OPENAI_MODEL||'gpt-5.6-sol',
      instructions,
      input:`Research target: ${target}. Geography: ${region}. Find only candidates that have a public web source and could be relevant for a track and field coaching or athlete-development conversation.`,
      tools:[{type:'web_search',search_context_size:'low'}],
      max_tool_calls:5,
      text:{format:{type:'json_schema',name:'mw_prospect_candidates',strict:true,schema:{type:'object',additionalProperties:false,properties:{prospects:{type:'array',maxItems:max,items:candidateSchema}},required:['prospects']}}},
      max_output_tokens:8000,
      store:false
    })
  });
  const data=await response.json().catch(()=>({}));
  if(!response.ok)throw Object.assign(new Error(data?.error?.message||'Prospecting research failed.'),{status:response.status||502});
  if(data?.status==='incomplete')throw Object.assign(new Error('Prospecting research could not finish. No prospects were saved. Please try again.'),{status:502});
  let payload;
  try{payload=parseJsonPayload(outputText(data));}
  catch(_){throw Object.assign(new Error('Prospecting research returned an unreadable result. No prospects were saved. Please try again.'),{status:502});}
  const prospects=Array.isArray(payload?.prospects)?payload.prospects:[];
  return prospects.slice(0,max).map(x=>({
    name:clean(x?.name,160)||null,
    organization:clean(x?.organization,200),
    role:clean(x?.role,160)||null,
    lead_type:['coach','school','club','facility'].includes(x?.lead_type)?x.lead_type:target,
    public_email:/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean(x?.public_email,240))?clean(x?.public_email,240):null,
    public_phone:clean(x?.public_phone,80)||null,
    contact_kind:['direct_email','direct_phone','organization_email','organization_phone','contact_form','unverified'].includes(x?.contact_kind)?x.contact_kind:'unverified',
    website_url:/^https:\/\//i.test(clean(x?.website_url,1200))?clean(x?.website_url,1200):null,
    source_url:/^https:\/\//i.test(clean(x?.source_url,1200))?clean(x?.source_url,1200):null,
    region:clean(x?.region,180)||null,
    fit_summary:clean(x?.fit_summary,2000),
    qualification_score:Math.max(0,Math.min(100,Math.round(Number(x?.qualification_score)||0))),
    evidence:Array.isArray(x?.evidence)?x.evidence.slice(0,2).map(e=>({url:/^https:\/\//i.test(clean(e?.url,1200))?clean(e?.url,1200):null,title:clean(e?.title,300)||null,claim:clean(e?.claim,800)||null})).filter(e=>e.url):[]
  })).filter(x=>x.organization&&x.source_url&&x.fit_summary);
}
async function checkUrl(url){
  const started=Date.now();const ctl=new AbortController();const timer=setTimeout(()=>ctl.abort(),5500);
  try{
    const r=await fetch(url,{method:'GET',redirect:'follow',signal:ctl.signal,headers:{'User-Agent':'MW-Dynasty-Founder-Health/1.0'}});
    return {url,ok:r.ok,status:r.status,latency_ms:Date.now()-started,checked_at:new Date().toISOString()};
  }catch(e){
    return {url,ok:false,status:0,latency_ms:Date.now()-started,error:e?.name==='AbortError'?'timeout':'unreachable',checked_at:new Date().toISOString()};
  }finally{clearTimeout(timer)}
}
async function githubActionsSnapshot(){
  const checkedAt=new Date().toISOString();
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),5000);
  try{
    const url='https://api.github.com/repos/MWdynasty/mw-dynasty-unified-app/actions/runs?branch=main&per_page=8';
    const r=await fetch(url,{headers:{Accept:'application/vnd.github+json','User-Agent':'MW-Dynasty-Founder-OS/1.0'},signal:controller.signal});
    const d=await r.json().catch(()=>({}));
    if(!r.ok)return {connected:false,checked_at:checkedAt,http_status:r.status,error:r.status===403?'GitHub Actions status is rate limited or requires authorization.':'GitHub Actions status is temporarily unavailable.',runs:[]};
    const runs=Array.isArray(d.workflow_runs)?d.workflow_runs:[];
    return {connected:true,checked_at:checkedAt,runs:runs.map(x=>({
      id:x.id,name:x.name||x.display_title||'GitHub Actions run',event:x.event||null,
      status:x.status||'unknown',conclusion:x.conclusion||null,branch:x.head_branch||null,
      commit_sha:x.head_sha||null,created_at:x.created_at||null,updated_at:x.updated_at||null,
      url:x.html_url||null
    }))};
  }catch(e){
    return {connected:false,checked_at:checkedAt,error:e?.name==='AbortError'?'GitHub Actions status check timed out.':'GitHub Actions status is unreachable.',runs:[]};
  }finally{clearTimeout(timer)}
}
function deploymentSnapshot(){
  return {
    environment:process.env.VERCEL_ENV||'unknown',
    git_ref:process.env.VERCEL_GIT_COMMIT_REF||null,
    git_sha:process.env.VERCEL_GIT_COMMIT_SHA||null,
    deployment_id:process.env.VERCEL_DEPLOYMENT_ID||null,
    url:process.env.VERCEL_URL?`https://${process.env.VERCEL_URL}`:null
  };
}

module.exports=async function handler(req,res){
  res.setHeader('Cache-Control','no-store');
  try{
    const {token}=await founderAuth(req);
    if(req.method==='GET'){
      const section=clean(req.query?.section||'overview',40).toLowerCase();
      if(section==="collections"){
        const period=req.query.period==="30d"?"30d":"year";
        const report=await growth.collections(period).catch(()=>null);
        return res.status(200).json({ok:true,data:{report}});
      }
      const managementSections=new Set(['finance_costs','people','risk','operations']);
      let data;
      if(section==='programs') data=await rpc(token,'mw_founder_program_control',{});
      else if(section==='sponsorships'){
        const [snapshot,seatDetails]=await Promise.all([
          rpc(token,'mw_founder_os_snapshot',{p_section:'sponsorships'}),
          rpc(token,'mw_founder_sponsor_seat_detail_snapshot',{})
        ]);
        const byPackage=new Map((seatDetails.items||[]).map(x=>[String(x.package_id),Array.isArray(x.seats)?x.seats:[]]));
        data={...snapshot,items:(snapshot.items||[]).map(x=>({...x,seats:byPackage.get(String(x.id))||[]}))};
      }
      else if(section==='finance'){
        const [snapshot,stripeResult]=await Promise.all([
          rpc(token,'mw_founder_finance_snapshot',{}),
          fetch(`${SUPABASE_URL}/functions/v1/mw-founder-stripe-cfo`,{headers:{Authorization:`Bearer ${token}`}}).then(async r=>({ok:r.ok,status:r.status,data:await r.json().catch(()=>null)})).catch(()=>({ok:false,status:0,data:null}))
        ]);
        data={...snapshot,stripe:stripeResult.ok?stripeResult.data:{ok:false,connected:false,error:stripeResult.data?.error||'Stripe CFO connection unavailable',status:stripeResult.status}};
      }
      else if(section==='customer_health') data=await rpc(token,'mw_founder_customer_health',{});
      else if(section==='support_triage') data=await rpc(token,'mw_founder_support_triage_snapshot',{});
      else if(section==='notifications') data=await rpc(token,'mw_founder_notifications_snapshot',{});
      else if(section==='objectives') data=await rpc(token,'mw_founder_ai_objectives_snapshot',{});
      else if(section==='partnerships') data=await rpc(token,'mw_founder_partnerships_snapshot',{});
      else if(section==='skool'){
        const posts=await rest(token,'founder_skool_posts?select=id,scheduled_for,title,body,category,post_type,audience,objective,cta,asset_brief,status,source,ai_agent_code,approved_at,posted_at,generation_metadata,created_at,updated_at&order=scheduled_for.asc,created_at.asc&limit=200');
        data={
          posts:Array.isArray(posts)?posts:[],
          summary:{
            draft:(posts||[]).filter(x=>x.status==='draft').length,
            approved:(posts||[]).filter(x=>x.status==='approved').length,
            posted:(posts||[]).filter(x=>x.status==='posted').length,
            upcoming:(posts||[]).filter(x=>['draft','approved'].includes(x.status)&&String(x.scheduled_for||'')>=new Date().toISOString().slice(0,10)).length
          }
        };
      }
      else if(section==='security_review'){
        const [posture,controls]=await Promise.all([
          rpc(token,'mw_founder_security_snapshot',{}),
          rpc(token,'mw_founder_security_controls_snapshot',{})
        ]);
        data={...(posture||{}),controls_framework:controls||{}};
      }
      else if(section==='launch'){
        const [site,app]=await Promise.all([checkUrl('https://mwdynasty.com/'),checkUrl('https://app.mwdynasty.com/')]);
        const ok=!!site.ok&&!!app.ok;
        await rest(token,'founder_launch_gates?gate_code=eq.website_live',{method:'PATCH',body:{
          status:ok?'verified':'blocked',
          evidence:ok?`Both public domains responded successfully. Website ${site.status} / App ${app.status}.`:`Website health: ${site.status||site.error||'unavailable'}; App health: ${app.status||app.error||'unavailable'}.`,
          verified_at:ok?new Date().toISOString():null,
          updated_at:new Date().toISOString()
        }});
        data=await rpc(token,'mw_founder_launch_readiness',{});
        data={...data,health:{website:site,app}};
      }else if(section==='kpi_history'){
        await rpc(token,'mw_founder_capture_kpi_snapshot',{});
        data=await rpc(token,'mw_founder_kpi_history',{p_days:90});
      }else if(managementSections.has(section)) data=await rpc(token,'mw_founder_management_snapshot',{p_section:section});
      else data=await rpc(token,'mw_founder_os_snapshot',{p_section:section});
      if(section==="revenue"){
        const [lifecycle,membershipMix,collections]=await Promise.all([rpc(token,"mw_founder_lifecycle",{}).catch(()=>null),rpc(token,"mw_founder_growth_membership_snapshot",{}).catch(()=>null),growth.collections("year").catch(()=>null)]);
        data={...data,annual_goal_cents:growth.annualGoal(),lifecycle,membership_mix:membershipMix,verified_collections:collections};
      }
      if(section==='system'){
        const github=await githubActionsSnapshot();
        const appStoreCredentialsPresent=!!(process.env.APP_STORE_CONNECT_ISSUER_ID&&process.env.APP_STORE_CONNECT_KEY_ID&&process.env.APP_STORE_CONNECT_PRIVATE_KEY);
        data={...data,release_integrations:{checked_at:new Date().toISOString(),vercel:deploymentSnapshot(),github,app_store_connect:{credentials_present:appStoreCredentialsPresent,mode:appStoreCredentialsPresent?'credentials_configured_unverified':'manual_evidence_only',note:appStoreCredentialsPresent?'Credentials are present, but this dashboard has not verified an App Store Connect API response.':'App Store Connect API is not connected; TestFlight and App Store gates require Founder-entered evidence.'}}};
      }
      if(section==='coaches'||section==='athletes'){
        const [activity,identities]=await Promise.all([
          rpc(token,'mw_founder_account_activity',{}),
          rpc(token,'mw_founder_account_identity_snapshot',{p_role:section==='coaches'?'coach':'athlete'})
        ]);
        const byUser=new Map((activity.items||[]).map(x=>[x.user_id,x]));
        const byIdentity=new Map((identities.items||[]).map(x=>[x.user_id,x]));
        data={...data,generated_at:activity.generated_at,items:(data.items||[]).map(x=>({...x,...(byIdentity.get(x.user_id)||{}),...(byUser.get(x.user_id)||{})}))};
      }
      if(section==='website'||section==='marketing_sales'){
        const acquisition=await rpc(token,'mw_founder_acquisition_snapshot',{}).catch(()=>null);
        if(acquisition&&Array.isArray(acquisition.campaigns)){
          const events=await rest(token,'founder_web_events?select=source,campaign,event_type,session_key&created_at=gte.'+encodeURIComponent(new Date(Date.now()-30*86400000).toISOString())+'&created_at=lte.'+encodeURIComponent(new Date().toISOString())+'&source=in.(mw-referral,mw-influencer)&limit=10000').catch(()=>[]);
          const counts=new Map();
          for(const e of Array.isArray(events)?events:[]){const key=String(e.source||'')+'|'+String(e.campaign||'');if(!key.endsWith('|')){const c=counts.get(key)||{cta_clicks:0,checkout_starts:0};if(e.event_type==='cta_click')c.cta_clicks++;if(e.event_type==='checkout_start')c.checkout_starts++;counts.set(key,c)}}
          acquisition.campaigns=acquisition.campaigns.map(c=>({...c,cta_clicks:counts.get(String(c.channel)+'|'+String(c.code))?.cta_clicks||0,checkout_starts:counts.get(String(c.channel)+'|'+String(c.code))?.checkout_starts||0}));
        }
        data={...data,acquisition,annual_goal_cents:growth.annualGoal()};
        if(section==='marketing_sales'){
          const [outreachMessages,leadContacts,prospects]=await Promise.all([
            rest(token,'founder_outreach_messages?select=id,lead_id,channel,to_email,subject,body_text,status,assigned_agent_code,approved_by,approved_at,sent_at,provider_message_id,failure_reason,created_at,updated_at&order=updated_at.desc&limit=150'),
            rest(token,'founder_crm_leads?select=id,contact_email,contact_phone,contact_kind,contact_source_url,contact_verified_at&limit=250'),
            rest(token,'founder_prospect_candidates?select=id,name,organization,role,lead_type,public_email,public_phone,contact_kind,contact_source_url,contact_verified_at,website_url,source_url,region,fit_summary,qualification_score,research_query,evidence,status,assigned_agent_code,approved_at,created_at,updated_at&order=created_at.desc&limit=150')
          ]);
          const contactByLead=new Map((leadContacts||[]).map(x=>[String(x.id),x]));
          data={...data,leads:(data.leads||[]).map(x=>({...x,...(contactByLead.get(String(x.id))||{})})),outreach_messages:Array.isArray(outreachMessages)?outreachMessages:[],prospect_candidates:Array.isArray(prospects)?prospects:[]};
          return res.status(200).json({ok:true,data});
        }
      }
      if(section==='website'){
        const [site,app,projects,membershipMix]=await Promise.all([
          checkUrl('https://mwdynasty.com/'),
          checkUrl('https://app.mwdynasty.com/'),
          rest(token,'founder_website_projects?select=id,title,request_text,target_scope,source_system,source_reference,status,proposal_summary,proposed_changes,acceptance_criteria,design_notes,build_notes,preview_url,preview_commit_sha,production_commit_sha,production_url,requires_founder_publish_approval,approved_build_at,approved_publish_at,published_at,last_error,created_at,updated_at&order=updated_at.desc&limit=50'),
          rpc(token,'mw_founder_growth_membership_snapshot',{}).catch(()=>null)
        ]);
        return res.status(200).json({ok:true,data:{...data,health:{website:site,app},website_projects:projects,membership_mix:membershipMix}});
      }
      if(section==='ai_company'){
        const [queue,autonomy,controlledExecution]=await Promise.all([
          rpc(token,'mw_founder_ai_operating_queue_snapshot',{}),
          rpc(token,'mw_founder_autonomy_snapshot',{}).catch(()=>null),
          rpc(token,'mw_founder_execution_snapshot',{}).catch(()=>null)
        ]);
        const [refreshed,runs,playbooks]=await Promise.all([
          rpc(token,'mw_founder_os_snapshot',{p_section:'ai_company'}),
          rest(token,'founder_ai_runs?select=id,task_id,agent_code,run_type,status,model,output_summary,metadata,created_at&order=created_at.desc&limit=50'),
          rpc(token,'mw_founder_ai_playbooks_snapshot',{})
        ]);
        return res.status(200).json({ok:true,data:{
          ...refreshed,
          agents:Array.isArray(playbooks?.agents)?playbooks.agents:(refreshed.agents||[]),
          recent_runs:runs,
          department_briefs:Array.isArray(playbooks?.department_briefs)?playbooks.department_briefs:[],
          operating_queue:queue,
          autonomy,
          controlled_execution:controlledExecution
        }});
      }
      return res.status(200).json({ok:true,data});
    }
    if(req.method!=='POST')return res.status(405).json({error:'GET or POST only'});
    const b=typeof req.body==='string'?JSON.parse(req.body||'{}'):(req.body||{});
    const action=clean(b.action,60);
    if(action==="suggest_coach_draft"){
      const draft=await growth.draftCoachMessage().catch(()=>null);
      if(!draft)return res.status(503).json({error:"AI draft unavailable. You can still edit the original invitation."});
      return res.status(200).json({ok:true,draft,executed:false});
    }
    if(action==='set_ai_autonomy'){
      if(typeof b.enabled!=='boolean')return res.status(400).json({error:'Autonomy enabled state is required.'});
      const state=await rpc(token,'mw_founder_set_ai_autonomy',{p_enabled:b.enabled});
      return res.status(200).json({ok:true,autonomy:state});
    }
    if(action==='create_objective'){
      const title=clean(b.title,180),description=clean(b.description,4000);
      if(!title)return res.status(400).json({error:'Objective title is required.'});
      const row=one(await rest(token,'founder_ai_objectives',{method:'POST',body:{title,description,status:'draft',priority:['low','normal','high','urgent'].includes(b.priority)?b.priority:'normal',success_definition:clean(b.successDefinition,3000)||null,owner_agent_code:clean(b.agentCode,80)||null,target_date:clean(b.targetDate,20)||null}}));
      return res.status(200).json({ok:true,item:row});
    }
    if(action==='create_skool_post'){
      const scheduledFor=clean(b.scheduledFor,20),title=clean(b.title,180),body=clean(b.body,12000);
      if(!scheduledFor||!/^\d{4}-\d{2}-\d{2}$/.test(scheduledFor))return res.status(400).json({error:'Valid Skool schedule date required.'});
      if(!title||!body)return res.status(400).json({error:'Skool post title and body are required.'});
      const row=one(await rest(token,'founder_skool_posts',{method:'POST',body:{
        scheduled_for:scheduledFor,
        title,
        body,
        category:clean(b.category,120)||'Community',
        post_type:['discussion','education','challenge','announcement','poll','spotlight','recap'].includes(b.postType)?b.postType:'discussion',
        audience:['athletes','coaches','parents','athletes_and_coaches','everyone'].includes(b.audience)?b.audience:'athletes_and_coaches',
        objective:clean(b.objective,1000)||null,
        cta:clean(b.cta,1000)||null,
        asset_brief:clean(b.assetBrief,2000)||null,
        source:'founder',
        ai_agent_code:null,
        status:'draft',
        generation_metadata:{created_from:'founder_os'}
      }}));
      return res.status(200).json({ok:true,item:row});
    }
    if(action==='update_skool_post'){
      const id=clean(b.id,80);if(!id)return res.status(400).json({error:'Skool post id required.'});
      const auth=await founderAuth(req);
      const patch={updated_at:new Date().toISOString()};
      if(typeof b.scheduledFor==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(b.scheduledFor))patch.scheduled_for=b.scheduledFor;
      if(typeof b.title==='string')patch.title=clean(b.title,180)||'MW Dynasty Community Post';
      if(typeof b.body==='string')patch.body=clean(b.body,12000);
      if(typeof b.category==='string')patch.category=clean(b.category,120)||'Community';
      if(['discussion','education','challenge','announcement','poll','spotlight','recap'].includes(b.postType))patch.post_type=b.postType;
      if(['athletes','coaches','parents','athletes_and_coaches','everyone'].includes(b.audience))patch.audience=b.audience;
      if(typeof b.objective==='string')patch.objective=clean(b.objective,1000)||null;
      if(typeof b.cta==='string')patch.cta=clean(b.cta,1000)||null;
      if(typeof b.assetBrief==='string')patch.asset_brief=clean(b.assetBrief,2000)||null;
      if(['draft','approved','posted','skipped'].includes(b.status)){
        patch.status=b.status;
        if(b.status==='approved'){patch.approved_by=auth.user.id;patch.approved_at=new Date().toISOString()}
        if(b.status==='posted')patch.posted_at=new Date().toISOString();
      }
      const row=one(await rest(token,`founder_skool_posts?id=eq.${encodeURIComponent(id)}`,{method:'PATCH',body:patch}));
      return res.status(200).json({ok:true,item:row});
    }
    if(action==='update_objective'){
      const id=clean(b.id,80);if(!id)return res.status(400).json({error:'Objective id required.'});
      const patch={updated_at:new Date().toISOString()};
      if(['draft','active','paused','completed','cancelled'].includes(b.status))patch.status=b.status;
      if(['low','normal','high','urgent'].includes(b.priority))patch.priority=b.priority;
      if(typeof b.title==='string')patch.title=clean(b.title,180)||'MW Dynasty objective';
      if(typeof b.description==='string')patch.description=clean(b.description,4000)||null;
      if(typeof b.successDefinition==='string')patch.success_definition=clean(b.successDefinition,3000)||null;
      if(typeof b.ownerAgentCode==='string')patch.owner_agent_code=clean(b.ownerAgentCode,80)||null;
      if(typeof b.targetDate==='string')patch.target_date=clean(b.targetDate,20)||null;
      if(patch.status==='completed')patch.completed_at=new Date().toISOString();
      if(['active','draft','paused'].includes(patch.status||''))patch.completed_at=null;
      const row=one(await rest(token,`founder_ai_objectives?id=eq.${encodeURIComponent(id)}`,{method:'PATCH',body:patch}));
      return res.status(200).json({ok:true,item:row});
    }
    if(action==='create_ai_task'){
      const agent=clean(b.agentCode,80),title=clean(b.title,160),description=clean(b.description,2000);
      if(!agent||!title)return res.status(400).json({error:'AI agent and task title are required.'});
      const valid=one(await rest(token,`founder_ai_agents?code=eq.${encodeURIComponent(agent)}&status=eq.active&select=code,department&limit=1`));
      if(!valid)return res.status(400).json({error:'Unknown active AI employee.'});
      const row=one(await rest(token,'founder_ai_tasks',{method:'POST',body:{
        agent_code:agent,title,description:description||null,department:valid.department,
        priority:['low','normal','high','urgent'].includes(b.priority)?b.priority:'normal',
        source:'founder',requires_approval:!!b.requiresApproval,
        approval_status:b.requiresApproval?'pending':null,status:b.requiresApproval?'waiting_approval':'queued',
        objective_id:clean(b.objectiveId,80)||null,
        sequence_no:Number.isFinite(Number(b.sequenceNo))?Math.max(1,Math.round(Number(b.sequenceNo))):null
      }}));
      return res.status(200).json({ok:true,item:row});
    }
    if(action==='update_ai_task'){
      const id=clean(b.id,80);if(!id)return res.status(400).json({error:'Task id required.'});
      const patch={updated_at:new Date().toISOString()};
      if(['queued','in_progress','waiting_approval','completed','blocked','cancelled'].includes(b.status))patch.status=b.status;
      if(['low','normal','high','urgent'].includes(b.priority))patch.priority=b.priority;
      if(typeof b.outputSummary==='string')patch.output_summary=clean(b.outputSummary,4000)||null;
      if(patch.status==='completed')patch.completed_at=new Date().toISOString();
      const row=one(await rest(token,`founder_ai_tasks?id=eq.${encodeURIComponent(id)}`,{method:'PATCH',body:patch}));
      return res.status(200).json({ok:true,item:row});
    }
    if(action==='review_website_project'){
      const id=clean(b.id,80),decision=clean(b.decision,40);
      if(!id||!['approve_build','approve_publish','cancel','retry_build'].includes(decision))return res.status(400).json({error:'Valid website project decision required.'});
      if(['approve_build','retry_build'].includes(decision))return res.status(501).json({error:'Website preview build execution is not connected. This proposal remains a draft; no build was queued.'});
      if(decision==='approve_publish')return res.status(501).json({error:'Website production publishing is not connected. No production change was approved or deployed.'});
      const existing=one(await rest(token,`founder_website_projects?id=eq.${encodeURIComponent(id)}&select=id,status,preview_url,source_system&limit=1`));
      if(!existing)return res.status(404).json({error:'Website project not found.'});
      const patch={updated_at:new Date().toISOString()};
      if(decision==='cancel'){
        if(existing.status==='published')return res.status(409).json({error:'A published website project cannot be cancelled.'});
        patch.status='cancelled';
      }
      const row=one(await rest(token,`founder_website_projects?id=eq.${encodeURIComponent(id)}`,{method:'PATCH',body:patch}));
      return res.status(200).json({ok:true,item:row});
    }
    if(action==='create_knowledge'){
      const title=clean(b.title,180),principle=clean(b.principle,5000);
      if(!title||!principle)return res.status(400).json({error:'Title and Founder principle are required.'});
      const row=one(await rest(token,'founder_knowledge_proposals',{method:'POST',body:{
        title,principle_text:principle,status:'review',
        structured_rule:b.structuredRule&&typeof b.structuredRule==='object'?b.structuredRule:{},
        affected_areas:Array.isArray(b.affectedAreas)?b.affectedAreas.slice(0,30):[],
        conflict_notes:clean(b.conflictNotes,3000)||null
      }}));
      return res.status(200).json({ok:true,item:row});
    }
    if(action==='review_knowledge'){
      const id=clean(b.id,80),decision=clean(b.decision,20);
      if(!id||!['approved','rejected','published','review'].includes(decision))return res.status(400).json({error:'Valid knowledge decision required.'});
      const patch={status:decision,reviewed_at:new Date().toISOString(),updated_at:new Date().toISOString()};
      if(decision==='published')patch.published_at=new Date().toISOString();
      if(typeof b.conflictNotes==='string')patch.conflict_notes=clean(b.conflictNotes,3000)||null;
      const row=one(await rest(token,`founder_knowledge_proposals?id=eq.${encodeURIComponent(id)}`,{method:'PATCH',body:patch}));
      return res.status(200).json({ok:true,item:row});
    }
    if(action==='review_approval'){
      const id=clean(b.id,80),decision=clean(b.decision,20);
      if(!id||!['approved','rejected'].includes(decision))return res.status(400).json({error:'Valid approval decision required.'});
      const auth=await founderAuth(req);
      const existing=one(await rest(token,`founder_approvals?id=eq.${encodeURIComponent(id)}&select=id,task_id,status,category,requested_action&limit=1`));
      if(!existing)return res.status(404).json({error:'Founder approval request not found.'});
      if(existing.status!=='pending')return res.status(409).json({error:`Approval is already ${existing.status} and cannot be reviewed again.`});
      const row=one(await rest(token,`founder_approvals?id=eq.${encodeURIComponent(id)}&status=eq.pending`,{method:'PATCH',body:{
        status:decision,reviewed_by:auth.user.id,review_note:clean(b.note,2000)||null,reviewed_at:new Date().toISOString()
      }}));
      if(!row)return res.status(409).json({error:'Approval was already reviewed by another request.'});
      if(existing.category==='outreach_draft_review'){
        return res.status(200).json({ok:true,item:row,executed:false,queued:false,deliveryEnabled:false});
      }
      if(decision==='rejected'){
        if(existing.task_id)await rest(token,`founder_ai_tasks?id=eq.${encodeURIComponent(existing.task_id)}`,{method:'PATCH',body:{approval_status:'rejected',status:'cancelled',updated_at:new Date().toISOString()}});
        return res.status(200).json({ok:true,item:row,linkedTaskId:existing.task_id||null,executed:false});
      }
      const request=existing.requested_action&&typeof existing.requested_action==='object'?existing.requested_action:{};
      if(existing.category==='commander_action'&&request.action&&request.action!=='create_task'){
        if(!SUPPORTED_ACTIONS.has(request.action)){
          if(existing.task_id)await rest(token,`founder_ai_tasks?id=eq.${encodeURIComponent(existing.task_id)}`,{method:'PATCH',body:{approval_status:'approved',status:'blocked',updated_at:new Date().toISOString()}});
          return res.status(400).json({error:'This approval references an unsupported action; no action was executed.'});
        }
        try{
          const result=await invokeFounderAction(req,{...request.parameters,action:request.action,title:request.title,description:request.description,priority:request.priority,agentCode:request.agentCode});
          const executed=one(await rest(token,`founder_approvals?id=eq.${encodeURIComponent(id)}`,{method:'PATCH',body:{status:'executed',executed_at:new Date().toISOString(),review_note:clean(b.note,1800)||'Approved and executed.'}}));
          if(existing.task_id)await rest(token,`founder_ai_tasks?id=eq.${encodeURIComponent(existing.task_id)}`,{method:'PATCH',body:{approval_status:'approved',status:'completed',updated_at:new Date().toISOString()}});
          return res.status(200).json({ok:true,item:executed,linkedTaskId:existing.task_id||null,executed:true,result});
        }catch(e){
          if(existing.task_id)await rest(token,`founder_ai_tasks?id=eq.${encodeURIComponent(existing.task_id)}`,{method:'PATCH',body:{approval_status:'approved',status:'blocked',updated_at:new Date().toISOString()}});
          return res.status(e.status||500).json({error:`Approval was recorded, but the action did not complete: ${e.message}`,approval:row,executed:false});
        }
      }
      if(existing.task_id)await rest(token,`founder_ai_tasks?id=eq.${encodeURIComponent(existing.task_id)}`,{method:'PATCH',body:{approval_status:'approved',status:'queued',updated_at:new Date().toISOString()}});
      return res.status(200).json({ok:true,item:row,linkedTaskId:existing.task_id||null,executed:false,queued:true});
    }
    if(action==='save_pilot_slot'||action==='prepare_outreach_draft'){
      const id=clean(b.id,36);
      if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))return res.status(400).json({error:'Select an existing coach lead.'});
      const target='founder_crm_leads?id=eq.'+encodeURIComponent(id)+'&lead_type=eq.coach';
      if(action==='save_pilot_slot'){
        const step=clean(b.step,24),slot=Number(b.slot);
        if(!Number.isInteger(slot)||slot<1||slot>20||!['candidate','setup_verified','practice_saved','repeat_verified','paused'].includes(step))
          return res.status(400).json({error:'Choose a slot from 1 to 20 and a valid pilot checkpoint.'});
        const row=one(await rest(token,target,{method:'PATCH',body:{pilot_slot:slot,pilot_step:step,updated_at:new Date().toISOString()}}));
        if(!row)return res.status(404).json({error:'Coach lead not found.'});
        return res.status(200).json({ok:true,item:row});
      }
      const lead=one(await rest(token,target+'&select=id,name,organization,contact_email&limit=1'));
      if(!lead)return res.status(404).json({error:'Coach lead not found.'});
      const recipient=clean(lead.contact_email,240),source=clean(b.source,300),subject=clean(b.subject,150),draft=clean(b.draft,1100);
      if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)||!source||!subject||!draft)
        return res.status(400).json({error:'A CRM email, recipient source, subject and exact draft are required.'});
      const row=one(await rest(token,'founder_approvals',{method:'POST',body:{
        category:'outreach_draft_review',title:'Review coach outreach draft',risk_level:'high',status:'pending',
        description:'DRAFT ONLY. Approval records a review and sends nothing.\nRecipient: '+recipient+'\nVerified source: '+source+'\nSubject: '+subject+'\n\n'+draft,
        requested_action:{kind:'draft_review_only',lead_id:lead.id,recipient,source,subject,draft,delivery_enabled:false}
      }}));
      return res.status(200).json({ok:true,item:row,executed:false,queued:false,deliveryEnabled:false});
    }
    if(action==='create_outreach_draft'){
      const toEmail=clean(b.toEmail,240),subject=humanOutreachCopy(clean(b.subject,2000)),bodyText=salesOutreachText(clean(b.bodyText,20000));
      if(!toEmail||!toEmail.includes('@')||!subject||!bodyText)return res.status(400).json({error:'Recipient email, subject, and message are required.'});
      const row=one(await rest(token,'founder_outreach_messages',{method:'POST',body:{
        lead_id:clean(b.leadId,80)||null,channel:'email',to_email:toEmail,subject,body_text:bodyText,status:'draft',
        assigned_agent_code:clean(b.assignedAgentCode,80)||'sales_rep',
        metadata:{sender:'outreach@mwdynasty.com',delivery_mode:'approval_required',provider_connected:false}
      }}));
      return res.status(200).json({ok:true,item:row});
    }
    if(action==='submit_outreach_for_approval'){
      const id=clean(b.id,80);if(!id)return res.status(400).json({error:'Outreach draft id required.'});
      const current=one(await rest(token,`founder_outreach_messages?id=eq.${encodeURIComponent(id)}&select=id,status&limit=1`));
      if(!current||current.status!=='draft')return res.status(409).json({error:'Only a draft can be submitted for Founder approval.'});
      const row=one(await rest(token,`founder_outreach_messages?id=eq.${encodeURIComponent(id)}&status=eq.draft`,{method:'PATCH',body:{status:'pending_approval',updated_at:new Date().toISOString()}}));
      if(!row)return res.status(409).json({error:'Outreach draft was already updated.'});
      return res.status(200).json({ok:true,item:row});
    }
    if(action==='review_outreach'){
      const id=clean(b.id,80),decision=clean(b.decision,20);
      if(!id||!['approved','rejected'].includes(decision))return res.status(400).json({error:'Valid outreach decision required.'});
      const auth=await founderAuth(req);
      const current=one(await rest(token,`founder_outreach_messages?id=eq.${encodeURIComponent(id)}&select=id,status&limit=1`));
      if(!current||current.status!=='pending_approval')return res.status(409).json({error:'Only outreach awaiting approval can be reviewed.'});
      const patch={status:decision,updated_at:new Date().toISOString()};
      if(decision==='approved'){patch.approved_by=auth.user.id;patch.approved_at=new Date().toISOString()}
      const row=one(await rest(token,`founder_outreach_messages?id=eq.${encodeURIComponent(id)}&status=eq.pending_approval`,{method:'PATCH',body:patch}));
      if(!row)return res.status(409).json({error:'Outreach item was already reviewed.'});
      return res.status(200).json({ok:true,item:row,provider_connected:!!process.env.RESEND_OUTREACH_API_KEY,send_enabled:!!process.env.RESEND_OUTREACH_API_KEY});
    }
    if(action==='send_outreach'){
      const id=clean(b.id,80);
      if(!id)return res.status(400).json({error:'Outreach message id required.'});
      const current=one(await rest(token,`founder_outreach_messages?id=eq.${encodeURIComponent(id)}&select=id,to_email,subject,body_text,status,metadata&limit=1`));
      if(!current||current.status!=='approved')return res.status(409).json({error:'Only a Founder-approved outreach email can be sent.'});
      const result=await resendApprovedOutreach({id:current.id,toEmail:current.to_email,subject:current.subject,bodyText:current.body_text});
      const now=new Date().toISOString();
      const row=one(await rest(token,`founder_outreach_messages?id=eq.${encodeURIComponent(id)}&status=eq.approved`,{method:'PATCH',body:{
        status:'sent',sent_at:now,provider_message_id:clean(result?.id,240)||null,updated_at:now,
        metadata:{...(current.metadata||{}),sender:'outreach@mwdynasty.com',delivery_mode:'founder_approved',provider:'resend',provider_connected:true}
      }}));
      if(!row)return res.status(409).json({error:'Email delivery was accepted, but the outreach record changed before it could be finalized. Check delivery history before retrying.'});
      return res.status(200).json({ok:true,item:row,provider_connected:true,send_enabled:true,provider_message_id:result?.id||null});
    }
    if(action==='cancel_outreach'){
      const id=clean(b.id,80);if(!id)return res.status(400).json({error:'Outreach draft id required.'});
      const row=one(await rest(token,`founder_outreach_messages?id=eq.${encodeURIComponent(id)}&status=in.(draft,pending_approval,approved)`,{method:'PATCH',body:{status:'cancelled',updated_at:new Date().toISOString()}}));
      if(!row)return res.status(409).json({error:'That outreach item can no longer be cancelled.'});
      return res.status(200).json({ok:true,item:row});
    }
    if(action==='research_prospects'){
      const market=['coach','school','club','facility'].includes(clean(b.market,30))?clean(b.market,30):'coach';
      const geography=clean(b.geography,180)||'United States';
      const requested=Math.max(1,Math.min(10,Math.round(Number(b.maxResults)||10)));
      const startOfDay=new Date();startOfDay.setUTCHours(0,0,0,0);
      const existing=await rest(token,'founder_prospect_candidates?select=id&created_at=gte.'+encodeURIComponent(startOfDay.toISOString())+'&limit=11');
      const remaining=Math.max(0,10-(Array.isArray(existing)?existing.length:0));
      if(!remaining)return res.status(429).json({error:'The daily prospecting limit of 10 candidates has been reached. Review the research queue before running another search.'});
      const candidates=await researchProspects({market,geo:geography,maxResults:Math.min(requested,remaining)});
      if(!candidates.length)return res.status(200).json({ok:true,items:[],message:'No verified candidates were found for that search. Try a more specific geography or audience.'});
      const query=market+' prospects in '+geography;
      const rows=await rest(token,'founder_prospect_candidates',{method:'POST',body:candidates.map(x=>({...x,research_query:query,assigned_agent_code:'sdr',status:'research'}))});
      return res.status(200).json({ok:true,items:Array.isArray(rows)?rows:[]});
    }
    if(action==='approve_prospect_to_crm'){
      const id=clean(b.id,80);if(!id)return res.status(400).json({error:'Prospect candidate id required.'});
      const candidate=one(await rest(token,'founder_prospect_candidates?select=*&id=eq.'+encodeURIComponent(id)+'&limit=1'));
      if(!candidate)return res.status(404).json({error:'Prospect candidate not found.'});
      if(candidate.status!=='research')return res.status(409).json({error:'This prospect has already been reviewed.'});
      const duplicate=candidate.public_email?one(await rest(token,'founder_crm_leads?select=id&contact_email=eq.'+encodeURIComponent(candidate.public_email)+'&limit=1')):null;
      if(duplicate)return res.status(409).json({error:'A CRM lead already exists for this public email.'});
      const lead=one(await rest(token,'founder_crm_leads',{method:'POST',body:{
        name:candidate.name||candidate.organization,
        organization:candidate.organization||null,
        contact_email:candidate.public_email||null,
        contact_phone:candidate.public_phone||null,
        contact_kind:candidate.contact_kind||'unverified',
        contact_source_url:candidate.contact_source_url||candidate.source_url||null,
        contact_verified_at:(candidate.public_email||candidate.public_phone)?new Date().toISOString():null,
        lead_type:['coach','school','club','partner','other'].includes(candidate.lead_type)?candidate.lead_type:(candidate.lead_type==='facility'?'partner':'other'),
        stage:'new',source:'AI public-web research',assigned_agent_code:'sdr',estimated_monthly_value_cents:0,
        next_action:'Review prospect fit and prepare a Founder-approved outreach draft.',
        notes:'Public research source: '+candidate.source_url+'\nFit: '+candidate.fit_summary
      }}));
      const auth=await founderAuth(req);
      await rest(token,'founder_prospect_candidates?id=eq.'+encodeURIComponent(id),{method:'PATCH',body:{status:'approved_to_crm',approved_by:auth.user.id,approved_at:new Date().toISOString(),updated_at:new Date().toISOString()}});
      return res.status(200).json({ok:true,item:lead});
    }
    if(action==='reject_prospect'){
      const id=clean(b.id,80);if(!id)return res.status(400).json({error:'Prospect candidate id required.'});
      const row=one(await rest(token,'founder_prospect_candidates?id=eq.'+encodeURIComponent(id)+'&status=eq.research',{method:'PATCH',body:{status:'rejected',updated_at:new Date().toISOString()}}));
      if(!row)return res.status(409).json({error:'That prospect can no longer be rejected.'});
      return res.status(200).json({ok:true,item:row});
    }
    if(action==='create_lead'){
      const row=one(await rest(token,'founder_crm_leads',{method:'POST',body:{
        name:clean(b.name,160)||null,organization:clean(b.organization,200)||null,contact_email:clean(b.contactEmail,240)||null,
        lead_type:['coach','school','club','partner','other'].includes(b.leadType)?b.leadType:'other',
        stage:['new','qualified','contacted','meeting','proposal','negotiation','won','lost'].includes(b.stage)?b.stage:'new',
        source:clean(b.source,120)||null,assigned_agent_code:clean(b.assignedAgentCode,80)||null,
        estimated_monthly_value_cents:Math.max(0,Number(b.estimatedMonthlyValueCents)||0),
        next_action:clean(b.nextAction,500)||null,notes:clean(b.notes,3000)||null
      }}));
      return res.status(200).json({ok:true,item:row});
    }
    if(action==='update_lead'){
      const id=clean(b.id,80);if(!id)return res.status(400).json({error:'Lead id required.'});
      const patch={updated_at:new Date().toISOString()};
      if(['new','qualified','contacted','meeting','proposal','negotiation','won','lost'].includes(b.stage))patch.stage=b.stage;
      if(typeof b.nextAction==='string')patch.next_action=clean(b.nextAction,500)||null;
      if(Number.isFinite(Number(b.estimatedMonthlyValueCents)))patch.estimated_monthly_value_cents=Math.max(0,Number(b.estimatedMonthlyValueCents));
      const row=one(await rest(token,`founder_crm_leads?id=eq.${encodeURIComponent(id)}`,{method:'PATCH',body:patch}));
      return res.status(200).json({ok:true,item:row});
    }
    if(action==='create_partnership'){
      const organization=clean(b.organizationName,220);
      if(!organization)return res.status(400).json({error:'Organization name is required.'});
      const row=one(await rest(token,'founder_partnership_opportunities',{method:'POST',body:{
        organization_name:organization,
        opportunity_type:['school','district','club','team','brand','partner','other'].includes(b.opportunityType)?b.opportunityType:'school',
        stage:['research','qualified','discovery','pilot','proposal','legal','won','lost'].includes(b.stage)?b.stage:'research',
        contact_name:clean(b.contactName,180)||null,
        contact_email:clean(b.contactEmail,240)||null,
        estimated_coaches:Math.max(0,Math.round(Number(b.estimatedCoaches)||0)),
        estimated_athletes:Math.max(0,Math.round(Number(b.estimatedAthletes)||0)),
        estimated_monthly_value_cents:Math.max(0,Math.round(Number(b.estimatedMonthlyValueCents)||0)),
        assigned_agent_code:clean(b.assignedAgentCode,80)||'partnerships',
        next_action:clean(b.nextAction,1000)||null,
        notes:clean(b.notes,4000)||null
      }}));
      return res.status(200).json({ok:true,item:row});
    }
    if(action==='update_partnership'){
      const id=clean(b.id,80);if(!id)return res.status(400).json({error:'Partnership opportunity id required.'});
      const patch={updated_at:new Date().toISOString()};
      if(['research','qualified','discovery','pilot','proposal','legal','won','lost'].includes(b.stage))patch.stage=b.stage;
      if(typeof b.nextAction==='string')patch.next_action=clean(b.nextAction,1000)||null;
      if(typeof b.notes==='string')patch.notes=clean(b.notes,4000)||null;
      if(Number.isFinite(Number(b.estimatedCoaches)))patch.estimated_coaches=Math.max(0,Math.round(Number(b.estimatedCoaches)));
      if(Number.isFinite(Number(b.estimatedAthletes)))patch.estimated_athletes=Math.max(0,Math.round(Number(b.estimatedAthletes)));
      if(Number.isFinite(Number(b.estimatedMonthlyValueCents)))patch.estimated_monthly_value_cents=Math.max(0,Math.round(Number(b.estimatedMonthlyValueCents)));
      const row=one(await rest(token,`founder_partnership_opportunities?id=eq.${encodeURIComponent(id)}`,{method:'PATCH',body:patch}));
      return res.status(200).json({ok:true,item:row});
    }
    if(action==='review_partnership_proposal'){
      const id=clean(b.id,80),decision=clean(b.decision,20);
      if(!id||!['approved','rejected','retired','review'].includes(decision))return res.status(400).json({error:'Valid proposal decision required.'});
      const auth=await founderAuth(req);
      const patch={status:decision,updated_at:new Date().toISOString()};
      if(decision==='approved'){patch.approved_by=auth.user.id;patch.approved_at=new Date().toISOString()}
      const row=one(await rest(token,`founder_partnership_proposals?id=eq.${encodeURIComponent(id)}`,{method:'PATCH',body:patch}));
      return res.status(200).json({ok:true,item:row});
    }
    if(action==='record_partnership_proposal_sent'){
      const id=clean(b.id,80);if(!id)return res.status(400).json({error:'Proposal id required.'});
      const current=one(await rest(token,`founder_partnership_proposals?id=eq.${encodeURIComponent(id)}&select=id,status&limit=1`));
      if(!current||current.status!=='approved')return res.status(409).json({error:'Proposal must be Founder-approved before it can be recorded as sent.'});
      const row=one(await rest(token,`founder_partnership_proposals?id=eq.${encodeURIComponent(id)}`,{method:'PATCH',body:{status:'sent',sent_at:new Date().toISOString(),updated_at:new Date().toISOString()}}));
      return res.status(200).json({ok:true,item:row});
    }
    if(action==='create_campaign'){
      const name=clean(b.name,180),channel=clean(b.channel,100);
      if(!name||!channel)return res.status(400).json({error:'Campaign name and channel are required.'});
      const row=one(await rest(token,'founder_marketing_campaigns',{method:'POST',body:{
        name,channel,status:['draft','scheduled','active','paused','completed','cancelled'].includes(b.status)?b.status:'draft',
        audience:clean(b.audience,160)||null,objective:clean(b.objective,1000)||null,
        budget_cents:Math.max(0,Number(b.budgetCents)||0)
      }}));
      return res.status(200).json({ok:true,item:row});
    }
    if(action==='update_campaign'){
      const id=clean(b.id,80);if(!id)return res.status(400).json({error:'Campaign id required.'});
      const patch={updated_at:new Date().toISOString()};
      if(['draft','scheduled','active','paused','completed','cancelled'].includes(b.status))patch.status=b.status;
      if(typeof b.audience==='string')patch.audience=clean(b.audience,160)||null;
      if(typeof b.objective==='string')patch.objective=clean(b.objective,1000)||null;
      if(Number.isFinite(Number(b.budgetCents)))patch.budget_cents=Math.max(0,Math.round(Number(b.budgetCents)));
      if(Number.isFinite(Number(b.spendCents)))patch.spend_cents=Math.max(0,Math.round(Number(b.spendCents)));
      if(Number.isFinite(Number(b.leads)))patch.leads=Math.max(0,Math.round(Number(b.leads)));
      if(Number.isFinite(Number(b.conversions)))patch.conversions=Math.max(0,Math.round(Number(b.conversions)));
      const row=one(await rest(token,`founder_marketing_campaigns?id=eq.${encodeURIComponent(id)}`,{method:'PATCH',body:patch}));
      return res.status(200).json({ok:true,item:row});
    }
    if(action==='create_cost'){
      const category=clean(b.category,100),amount=Math.max(0,Number(b.amountCents)||0);
      if(!category||!Number.isFinite(amount))return res.status(400).json({error:'Cost category and amount are required.'});
      const row=one(await rest(token,'founder_cost_entries',{method:'POST',body:{
        vendor:clean(b.vendor,160)||null,category,description:clean(b.description,1000)||null,
        amount_cents:Math.round(amount),cadence:['monthly','annual','one_time','usage'].includes(b.cadence)?b.cadence:'monthly',
        status:['active','inactive','planned'].includes(b.status)?b.status:'active',
        incurred_on:clean(b.incurredOn,20)||null,source:'manual'
      }}));
      return res.status(200).json({ok:true,item:row});
    }
    if(action==='update_cost'){
      const id=clean(b.id,80);if(!id)return res.status(400).json({error:'Cost id required.'});
      const patch={updated_at:new Date().toISOString()};
      if(typeof b.vendor==='string')patch.vendor=clean(b.vendor,160)||null;
      if(typeof b.category==='string')patch.category=clean(b.category,100)||'other';
      if(typeof b.description==='string')patch.description=clean(b.description,1000)||null;
      if(Number.isFinite(Number(b.amountCents)))patch.amount_cents=Math.max(0,Math.round(Number(b.amountCents)));
      if(['monthly','annual','one_time','usage'].includes(b.cadence))patch.cadence=b.cadence;
      if(['active','inactive','planned'].includes(b.status))patch.status=b.status;
      if(typeof b.incurredOn==='string')patch.incurred_on=clean(b.incurredOn,20)||null;
      const row=one(await rest(token,`founder_cost_entries?id=eq.${encodeURIComponent(id)}`,{method:'PATCH',body:patch}));
      return res.status(200).json({ok:true,item:row});
    }
    if(action==='update_support_triage'){
      const id=clean(b.id,80);if(!id)return res.status(400).json({error:'Support triage id required.'});
      const patch={updated_at:new Date().toISOString()};
      if(['low','normal','high','urgent'].includes(b.priority))patch.priority=b.priority;
      if(['new','reviewed','draft_ready','waiting_founder','resolved'].includes(b.triageStatus))patch.triage_status=b.triageStatus;
      if(typeof b.issueSummary==='string')patch.issue_summary=clean(b.issueSummary,2000)||null;
      if(typeof b.suggestedNextAction==='string')patch.suggested_next_action=clean(b.suggestedNextAction,2000)||null;
      if(typeof b.responseDraft==='string')patch.response_draft=clean(b.responseDraft,5000)||null;
      if(typeof b.requiresFounder==='boolean')patch.requires_founder=b.requiresFounder;
      if(typeof b.ownerAgentCode==='string')patch.owner_agent_code=clean(b.ownerAgentCode,80)||null;
      const row=one(await rest(token,`founder_support_triage?id=eq.${encodeURIComponent(id)}`,{method:'PATCH',body:patch}));
      return res.status(200).json({ok:true,item:row});
    }
    if(action==='update_notification'){
      const id=clean(b.id,80),status=clean(b.status,20);
      if(!id||!['unread','read','dismissed'].includes(status))return res.status(400).json({error:'Valid notification and status required.'});
      const row=one(await rest(token,`founder_notifications?id=eq.${encodeURIComponent(id)}`,{method:'PATCH',body:{
        status,read_at:status==='read'?new Date().toISOString():null,updated_at:new Date().toISOString()
      }}));
      return res.status(200).json({ok:true,item:row});
    }
    if(action==='mark_all_notifications_read'){
      const rows=await rest(token,'founder_notifications?status=eq.unread',{method:'PATCH',body:{
        status:'read',read_at:new Date().toISOString(),updated_at:new Date().toISOString()
      }});
      return res.status(200).json({ok:true,updated:Array.isArray(rows)?rows.length:0});
    }
    if(action==='update_launch_gate'){
      const gateCode=clean(b.gateCode,100);
      const status=clean(b.status,30);
      const evidence=clean(b.evidence,3000);
      if(!gateCode||!['pending','verified','blocked','not_applicable'].includes(status))return res.status(400).json({error:'Valid launch gate and status required.'});
      const gate=one(await rest(token,`founder_launch_gates?gate_code=eq.${encodeURIComponent(gateCode)}&select=*&limit=1`));
      if(!gate)return res.status(404).json({error:'Launch gate not found.'});
      if(gate.verification_source==='automated')return res.status(400).json({error:'Automated launch gates cannot be manually overridden.'});
      if(status==='verified'&&!evidence)return res.status(400).json({error:'Verification evidence is required before a launch gate can be marked verified.'});
      if(gateCode==='founder_go_live'&&status==='verified'){
        const readiness=await rpc(token,'mw_founder_launch_readiness',{});
        if(!readiness.ready_for_founder_go_live)return res.status(409).json({error:'All other required launch gates must be verified before Founder go-live approval.'});
      }
      const auth=await founderAuth(req);
      const row=one(await rest(token,`founder_launch_gates?gate_code=eq.${encodeURIComponent(gateCode)}`,{method:'PATCH',body:{
        status,
        evidence:evidence||gate.evidence||null,
        verified_by:status==='verified'?auth.user.id:null,
        verified_at:status==='verified'?new Date().toISOString():null,
        updated_at:new Date().toISOString()
      }}));
      return res.status(200).json({ok:true,item:row});
    }
    if(action==='create_risk'){
      const title=clean(b.title,180),category=clean(b.category,100);
      if(!title||!category)return res.status(400).json({error:'Risk title and category are required.'});
      const row=one(await rest(token,'founder_risk_register',{method:'POST',body:{
        category,title,description:clean(b.description,2500)||null,
        severity:['low','medium','high','critical'].includes(b.severity)?b.severity:'medium',
        likelihood:['unlikely','possible','likely'].includes(b.likelihood)?b.likelihood:'possible',
        status:'open',owner_agent_code:clean(b.ownerAgentCode,80)||null,
        mitigation:clean(b.mitigation,2500)||null
      }}));
      return res.status(200).json({ok:true,item:row});
    }
    if(action==='update_risk'){
      const id=clean(b.id,80);if(!id)return res.status(400).json({error:'Risk id required.'});
      const patch={updated_at:new Date().toISOString()};
      if(['open','mitigating','accepted','resolved','closed'].includes(b.status))patch.status=b.status;
      if(typeof b.mitigation==='string')patch.mitigation=clean(b.mitigation,2500)||null;
      const row=one(await rest(token,`founder_risk_register?id=eq.${encodeURIComponent(id)}`,{method:'PATCH',body:patch}));
      return res.status(200).json({ok:true,item:row});
    }
    if(action==='create_people_role'){
      const title=clean(b.title,180),department=clean(b.department,120);
      if(!title||!department)return res.status(400).json({error:'Role title and department are required.'});
      const row=one(await rest(token,'founder_people_roles',{method:'POST',body:{
        title,department,role_type:['founder','human','ai','future_hire','contractor'].includes(b.roleType)?b.roleType:'future_hire',
        status:['active','planned','hiring','filled','paused','closed'].includes(b.status)?b.status:'planned',
        reports_to:clean(b.reportsTo,160)||null,mission:clean(b.mission,2000)||null,
        responsibilities:Array.isArray(b.responsibilities)?b.responsibilities.slice(0,30):[],
        scorecard:Array.isArray(b.scorecard)?b.scorecard.slice(0,30):[],
        priority:['low','normal','high','urgent'].includes(b.priority)?b.priority:'normal'
      }}));
      return res.status(200).json({ok:true,item:row});
    }
    if(action==='promote_ai_task_to_sop'){
      const id=clean(b.id,80);if(!id)return res.status(400).json({error:'AI task id required.'});
      const task=one(await rest(token,`founder_ai_tasks?id=eq.${encodeURIComponent(id)}&select=id,title,description,department,agent_code,status,output_summary&limit=1`));
      if(!task)return res.status(404).json({error:'AI task not found.'});
      if(task.status!=='completed'||!clean(task.output_summary,12000)){
        return res.status(409).json({error:'AI work must be completed before it can become an SOP draft.'});
      }
      const existing=one(await rest(token,`founder_sops?source_ai_task_id=eq.${encodeURIComponent(id)}&select=*&limit=1`));
      if(existing)return res.status(200).json({ok:true,item:existing,alreadyPromoted:true});
      const row=one(await rest(token,'founder_sops',{method:'POST',body:{
        title:clean(b.title,180)||clean(task.title,180)||'AI operating procedure draft',
        department:clean(task.department,120)||'Operations',
        status:'review',
        purpose:clean(task.description,2000)||`Promoted from completed AI work by ${clean(task.agent_code,80)||'MW AI'}.`,
        procedure:clean(task.output_summary,12000),
        owner_agent_code:clean(task.agent_code,80)||null,
        source_ai_task_id:task.id
      }}));
      return res.status(200).json({ok:true,item:row,alreadyPromoted:false});
    }
    if(action==='create_sop'){
      const title=clean(b.title,180),department=clean(b.department,120);
      if(!title||!department)return res.status(400).json({error:'SOP title and department are required.'});
      const row=one(await rest(token,'founder_sops',{method:'POST',body:{
        title,department,status:'review',purpose:clean(b.purpose,2000)||null,
        procedure:clean(b.procedure,12000)||null,owner_agent_code:clean(b.ownerAgentCode,80)||null
      }}));
      return res.status(200).json({ok:true,item:row});
    }
    if(action==='review_sop'){
      const id=clean(b.id,80),decision=clean(b.decision,20);
      if(!id||!['approved','active','retired','review'].includes(decision))return res.status(400).json({error:'Valid SOP decision required.'});
      const auth=await founderAuth(req);
      const patch={status:decision,updated_at:new Date().toISOString()};
      if(['approved','active'].includes(decision)){patch.approved_by=auth.user.id;patch.approved_at=new Date().toISOString()}
      const row=one(await rest(token,`founder_sops?id=eq.${encodeURIComponent(id)}`,{method:'PATCH',body:patch}));
      return res.status(200).json({ok:true,item:row});
    }
    return res.status(400).json({error:'Unsupported Founder OS action'});
  }catch(e){
    return res.status(e.status||500).json({error:e.message||'Founder OS request failed'});
  }
};
