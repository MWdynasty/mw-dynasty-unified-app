Warning: truncated output (original token count: 97461)
Total output lines: 3258

const app=document.getElementById('app');
const MW_QA_PREVIEW=false;
// Coach sign-in must use the same canonical production account system as MW Velocity and MW Evolve.
// Preview builds change the UI only; they must not change which Supabase project owns credentials.
const SUPABASE_URL='https://keqgunlfwhjgcsurynef.supabase.co';
const SUPABASE_KEY='sb_publishable_JWCLQzrdWA_ZmvbpV5urVg_rcT6NECm';
const SESSION_KEY='mwCoachSupabaseSession';
const MW_APP_VERSION='3.0.16';
window.MW_SUPABASE_URL=SUPABASE_URL;
window.MW_SUPABASE_KEY=SUPABASE_KEY;
const MW_IOS_BUILD='13';
let authSession=null;
let accountAccess={role:null,tier:null,isFounder:false,firstName:'',lastName:'',organization:'',coachTitle:'',email:'',features:{}};
function coachTransient(error,status=0){return !navigator.onLine||error?.mwTransient===true||window.MWResilience?.isTransientStatus?.(status)===true||window.MWResilience?.isTransientError?.(error)===true}
function coachAccessError(message,status=0){const e=new Error(message);e.status=status;e.mwTransient=window.MWResilience?.isTransientStatus?.(status)===true;return e}

const PLANS={
 core:{name:'Coach Core',theme:'',title:'COACH CORE',tag:'MANAGE. ORGANIZE. COACH.',sub:'Coach Core helps you run the program.',side:'COACH\nCORE',footer:'BUILD\nDEVELOP\nCOMPETE',planCode:'coach_core',monthly:49,sponsor:5},
 intelligence:{name:'Coach Intelligence',theme:'blue',title:'COACH INTELLIGENCE',tag:'YOUR PROGRAM. AMPLIFIED.',sub:'Coach Intelligence helps you understand the program.',side:'COACH\nINTELLIGENCE',footer:'DATA\nINTELLIGENCE\nRESULTS',planCode:'coach_intelligence',monthly:79,sponsor:6},
 performance:{name:'Coach Velocity',theme:'gold',title:'COACH VELOCITY',tag:'PROVEN SPEED. A STRONGER FUTURE.',sub:'Coach Velocity includes the complete MW Velocity training system to drive the program.',side:'COACH\nVELOCITY',footer:'SPEED\nINTELLIGENCE\nLEGACY',planCode:'mw_sprint_performance',monthly:109,sponsor:7}
};
let pricingCatalogLoaded=false;
function centsToDollars(cents,fallback){const n=Number(cents);return Number.isFinite(n)?n/100:fallback}
async function loadPricingCatalog(){
  try{
    const r=await fetch('/api/pricing',{cache:'no-store'}),d=await r.json().catch(()=>({}));
    if(!r.ok||!Array.isArray(d.plans))throw new Error(d.error||'Pricing lookup failed');
    const byCode=new Map(d.plans.map(p=>[p.plan_code,p]));
    for(const p of Object.values(PLANS)){
      const live=byCode.get(p.planCode);if(!live)continue;
      p.monthly=centsToDollars(live.monthly_price_cents,p.monthly);
      p.sponsor=centsToDollars(live.sponsored_athlete_price_cents,p.sponsor);
    }
    pricingCatalogLoaded=true;
    return d.plans;
  }catch(e){console.warn('MW pricing catalog unavailable; using built-in locked fallback prices.',e);return null}
}
let experience='core';
const nav={
 core:[['dashboard','⌂','Dashboard'],['athletes','♟','Athletes'],['practice','🏃','Practice Mode'],['messages','✉','Messages'],['account','⚙','Settings']],
 intelligence:[['dashboard','⌂','Dashboard'],['athletes','♟','Athletes'],['practice','🏃','Practice Mode'],['tools','📊','Performance Tools'],['insights','↗','Progression'],['coachmw','MW','Coach Mus'],['messages','✉','Messages'],['account','Billing','Billing'],['account','⚙','Settings']],
 performance:[['dashboard','⌂','Dashboard'],['athletes','♟','Athletes'],['practice','🏃','Practice Mode'],['tools','📊','Performance Tools'],['insights','↗','Progression'],['coachmw','MW','Coach Mus'],['messages','✉','Messages'],['account','Billing','Billing'],['account','⚙','Settings']]
};
function sideNav(){
  const items=[...nav[experience]];
  const artById={dashboard:'mwNavHome',athletes:'mwNavProfile',train:'mwNavTrain',practice:'mwNavTrain',programs:'mwNavTrain',tools:'mwNavProgram',insights:'mwNavProgram',coachmw:'mwNavCoach',messages:'mwNavProgram',account:'mwNavProfile'};
  return items.map(([id,ic,label],idx)=>{
    const divider=(experience!=='core'&&id==='calendar')|| (experience==='core'&&id==='calendar');
    const icon=id==='calendar'
      ?'<span class="nav-icon mwCalendarNav" aria-hidden="true">📅</span>'
      :`<span class="nav-icon mwNavArt ${artById[id]||''}" aria-hidden="true"></span>`;
    return `${divider?'<span class="side-nav-divider" aria-hidden="true"></span>':''}<button class="nav-btn ${id==='dashboard'?'active':''}" data-page="${id}">${icon}<span>${label}</span></button>`;
  }).join('');
}
function mobileCoachNav(activePage){
  const active=String(activePage||history.state?.mwCoachPage||'dashboard');
  const trainPages=new Set(['train','practice','programs','mwtrack','strength','pacing','grouppacing']);
  const shownActive=trainPages.has(active)?'practice':active;
  const items=experience==='core'
    ?[['dashboard','mwNavHome','DASHBOARD'],['athletes','mwNavProfile','ATHLETES'],['practice','mwNavTrain','PRACTICE MODE'],['messages','mwNavProgram','MESSAGES']]
    :[['dashboard','mwNavHome','DASHBOARD'],['athletes','mwNavProfile','ATHLETES'],['practice','mwNavTrain','PRACTICE MODE'],['tools','mwNavProgram','PERFORMANCE TOOLS'],['coachmw','mwNavCoach','COACH MUS']];
  const primaryIds=new Set(items.map(x=>x[0]));
  const menuActive=!primaryIds.has(shownActive);
  return `<nav class="coach-mobile-nav ${experience==='core'?'coach-core-nav':''} mwDepthNav mwImageNav" aria-label="Coach navigation">
    ${items.map(([id,art,label])=>`<button type="button" class="${shownActive===id?'active':''}" data-page="${id}" aria-label="${label}"><b class="mwNavArt ${art}" aria-hidden="true"></b><span>${label==='COACH MUS'?'Coach Mus':experience==='core'&&label==='PRACTICE MODE'?'Practice':label[0]+label.slice(1).toLowerCase()}</span></button>`).join('')}
    <button type="button" class="${menuActive?'active':''}" data-page="more" aria-label="Menu"><b class="mwNavArt coachMobileMenuArt" aria-hidden="true"><img src="/assets/mw-nav-menu.webp" alt="" draggable="false"></b><span>Menu</span></button>
  </nav>`;
}
function shell(content){const p=PLANS[experience],coachName=[accountAccess.firstName,accountAccess.lastName].filter(Boolean).join(' ')||'MW Coach',defaultRole=accountAccess.isFounder?'Founder / Coach':accountAccess.role==='admin'?'MW Administrator':'Coach',coachRole=accountAccess.coachTitle||defaultRole,coachMeta=[coachRole,accountAccess.organization].filter(Boolean).join(' · '),profileNudge=accountAccess.role==='coach'&&(!accountAccess.organization||!accountAccess.coachTitle)?`<div class="tile mw-profile-nudge"><div><div class="eyebrow">COACH PROFILE</div><b>Complete your coaching identity</b><p>Add your school / organization and coaching title so athletes know exactly who is coaching them.</p></div><button class="action" data-page="account">Complete Profile</button></div>`:'';app.innerHTML=`<div class="app ${p.theme}"><div class="top-ribbon"><span>THREE PLATFORMS. ONE ECOSYSTEM.</span><span>${experience==='performance'?'SAME FOUNDATION. DIFFERENT POWER.':'GREATER ATHLETES. BETTER COACHES. A STRONGER FUTURE.'}</span></div><div class="frame"><header class="brand-head"><img class="mwHybridBrandCrest" src="/assets/mw-nav-mw.webp" alt="MW Dynasty"><div><div class="brand-title">${p.title}</div><div class="brand-tag">MW DYNASTY</div><div class="brand-sub">${p.sub}</div></div></header><div class="workspace"><aside class="sidebar"><div class="side-brand-row"><div class="side-logo"><span class="mw-mark">MW</span><span>${p.side.replace('\n','<br>')}</span></div><button class="mobile-menu" id="mobileMenu" type="button" aria-expanded="false" aria-controls="sideNav">Menu</button></div><nav class="side-nav" id="sideNav">${sideNav()}</nav><div class="side-account"><button class="coach-row coach-profile-entry" data-page="account" type="button" aria-label="Open Coach profile"><span class="avatar coach-initials" aria-hidden="true">${escapeHtml(((accountAccess.firstName?.[0]||'M')+(accountAccess.lastName?.[0]||'W')).toUpperCase())}</span><span class="coach-profile-copy"><span class="coach-name">${escapeHtml(coachName)}</span><span class="coach-role">${escapeHtml(coachMeta)}</span></span></button><button class="signout" id="signout">Sign Out</button></div></aside><main class="main">${profileNudge}${content}</main></div><footer class="footer"><div class="footer-brand">MW DYNASTY</div><div class="footer-mid">GREATER ATHLETES. BETTER COACHES. A STRONGER FUTURE.</div><div class="footer-right">${p.footer}</div></footer></div>${mobileCoachNav('dashboard')}</div>`; bindGlobal();hydrateLiveAthleteCount();}
function topbar(placeholder){return `<div class="topbar"><div class="mw-search-wrap"><label class="search">⌕<input id="dashSearch" autocomplete="off" placeholder="${placeholder}"></label><div id="dashSearchResults" class="mw-search-results" hidden></div></div><button class="icon-btn mw-notification-btn" id="notificationBell" type="button" aria-label="Notifications">🔔<span id="notificationBadge" class="mw-notification-badge" hidden>0</span></button></div>`}
function stats(items){return `<div class="stats">${items.map(([n,l])=>`<button class="stat" data-stat="${l}"><b>${n}</b><span>${l}</span></button>`).join('')}</div>`}
function athleteStatusClassify(a){
  const now=Date.now();
  const last=a?.last_completed_workout_at?new Date(a.last_completed_workout_at).getTime():0;
  const days=last?Math.max(0,(now-last)/86400000):null;
  const hasPr=Array.isArray(a?.prs)&&a.prs.length>0;
  const explicit=String(a?.status||'').toLowerCase();
  const reasons=[];
  let level='ontrack';
  const perf=a?.performance||null,perfFlags=Array.isArray(perf?.flags)?perf.flags:[],latest=perf?.sprint?.latest||null,latestWorkout=a?.latest_workout||null;
  if(perfFlags.some(f=>f.level==='attention')){level='attention';reasons.push(perfFlags.find(f=>f.level==='attention')?.message||'Performance execution needs review')}
  else if(perfFlags.some(f=>f.level==='watch')){level='watch';reasons.push(perfFlags.find(f=>f.level==='watch')?.message||'Performance trend worth watching')}
  else if(latest?.execution_score_pct!=null){reasons.push(`${latest.execution_score_pct}% pace execution in latest check-in`)}
  else if(latest?.source==='timed_reps'&&Number(latest.rep_count)>0){reasons.push(`${latest.rep_count} timed reps recorded; no pace target recorded`)}
  else if(Number(latestWorkout?.pace_reps_total)>0){
    const hit=Math.max(0,Number(latestWorkout.pace_reps_hit||0)),total=Number(latestWorkout.pace_reps_total),pct=hit/total*100;
    if(pct<50)level='attention';else if(pct<80)level='watch';
    reasons.push(`${hit}/${total} reps were on target pace`);
  }
  if(days!==null&&days>14){level='attention';reasons.push(`No recorded workout in ${Math.floor(days)} days`)}
  else if(days===null){if(level==='ontrack')level='watch';reasons.push('No completed workout recorded yet')}
  else if(days>7){if(level==='ontrack')level='watch';reasons.push(`Last workout ${Math.floor(days)} days ago`)}
  if(!hasPr){if(level==='ontrack')level='watch';reasons.push('PR data incomplete')}
  if(/attention|at risk|behind|inactive/.test(explicit)){level='attention';reasons.unshift(a.status)}
  else if(/watch|monitor|review/.test(explicit)&&level!=='attention'){level='watch';reasons.unshift(a.status)}
  if(!reasons.length)reasons.push('Training activity and athlete data are current');
  return {level,reasons:[...new Set(reasons)]};
}
function athleteStatusLabel(level){return level==='attention'?'Needs Attention':level==='watch'?'Watch':'On Track'}
function athleteStatusBoardShell(){return `<section class="section athlete-status-section"><div class="section-head"><div><div class="status-kicker">LIVE ROSTER INTELLIGENCE</div><h2>Athlete Status Board</h2><p class="status-subcopy">See who is on track, who to watch, and who needs your attention.</p></div><button class="link-btn" data-page="athletes">View Athletes →</button></div><div id="athleteStatusBoard" class="athlete-status-board"><div class="tile">Analyzing live athlete status…</div></div></section>`}
async function hydrateAthleteStatusBoard(){
  const el=document.getElementById('athleteStatusBoard');if(!el)return;
  try{
    const [d,p]=await Promise.all([fetchCoachRoster(),fetchCoachPerformance().catch(()=>({athletes:[]}))]),athletes=Array.isArray(d.athletes)?d.athletes:[],perfMap=new Map((p.athletes||[]).map(x=>[x.athlete_id,x]));
    const groups={ontrack:[],watch:[],attention:[]};
    for(const raw of athletes){const a={...raw,performance:perfMap.get(raw.id)||null},c=athleteStatusClassify(a);groups[c.level].push({...a,_status:c})}
    const summary=`<div class="status-summary"><div class="status-summary-card ontrack"><span class="status-dot"></span><b>${groups.ontrack.length}</b><small>On Track</small></div><div class="status-summary-card watch"><span class="status-dot"></span><b>${groups.watch.length}</b><small>Watch</small></div><div class="status-summary-card attention"><span class="status-dot"></span><b>${groups.attention.length}</b><small>Needs Attention</small></div></div>`;
    const ordered=[...groups.attention,...groups.watch,...groups.ontrack];
    const cards=ordered.slice(0,12).map(a=>{const level=a._status.level;const reason=a._status.reasons[0];const event=a.event||a.primary_event||'Event not set';const week=Number(a.current_week||1),lw=a.latest_workout||null,acc=a.performance?.sprint?.latest?.execution_score_pct;const paceTotal=Number(lw?.pace_reps_total||0),paceHit=Math.max(0,Number(lw?.pace_reps_hit||0));const liveWorkout=lw?`W${Number(lw.program_week)||week} · D${Number(lw.program_day)||1}${a.performance?.sprint?.latest?.source==='timed_reps'&&a.performance.sprint.latest.target_rep_count===0?` · ${a.performance.sprint.latest.rep_count} timed reps · no pace target`:paceTotal>0?` · ${paceHit}/${paceTotal} on pace`:''}`:null;return `<button class="athlete-status-card ${level}" data-athlete-id="${escapeHtml(a.id)}"><div class="athlete-status-top"><span class="status-pill ${level}"><span class="status-dot"></span>${athleteStatusLabel(level)}</span><span class="athlete-status-week">WEEK ${week}</span></div><h3>${escapeHtml(a.name||'Athlete')}</h3><p>${escapeHtml(event)}</p><div class="athlete-status-reason">${escapeHtml(reason)}</div><div class="athlete-status-foot"><span>${liveWorkout?escapeHtml(liveWorkout):acc!=null?`Pace execution ${acc}%`:a.last_completed_workout_at?`Last workout ${escapeHtml(fmtDate(a.last_completed_workout_at))}`:'No performance data yet'}</span><span>Open →</span></div></button>`}).join('');
    el.innerHTML=summary+(cards?`<div class="athlete-status-grid">${cards}</div>`:`<div class="tile"><h3>No athletes connected yet</h3><p>Connect athletes to activate roster intelligence.</p></div>`);
    el.querySelectorAll('[data-athlete-id]').forEach(b=>b.onclick=()=>athleteDetail(b.dataset.athleteId));
  }catch(e){el.innerHTML=`<div class="tile"><h3>Status board unavailable</h3><p>${escapeHtml(e.message)}</p></div>`}
}
function coachPhaseName(phase){return ({1:'Foundation',2:'Strength & Speed Development',3:'Power / Pre-Competition',4:'Competition',5:'Peak / Championship'})[Number(phase)]||'MW Progression'}
function coachTrainingYearShell(){return `<button type="button" class="coach-training-year-card" data-page="account"><span class="coach-training-year-icon">▣</span><span class="coach-training-year-copy"><small id="coachTrainingYearLabel">MW TRAINING YEAR</small><b id="coachTrainingYearMain">Loading your training calendar…</b><span id="coachTrainingYearSub">Standard calendar + coach-controlled placement</span></span><span class="coach-training-year-arrow">→</span></button>`}
async function hydrateCoachTrainingYearCard(){
  const label=document.getElementById('coachTrainingYearLabel'),main=document.getElementById('coachTrainingYearMain'),sub=document.getElementById('coachTrainingYearSub');if(!main)return;
  try{
    const cal=await coachSeasonCalendarRequest(),total=Number(cal?.seasonLengthWeeks||41),custom=cal?.mode==='custom'||!!cal?.coachingLevel;
    if(label)label.textContent=custom?'COACH TRAINING CALENDAR':'MW STANDARD TRAINING YEAR';
    if(cal?.status==='active')main.textContent=`Week ${cal.week} of ${total} · ${coachPhaseName(cal.phase)}`;
    else if(cal?.status==='preseason')main.textContent=`Preseason · ${total}-week calendar begins ${cal.startDate||'on your saved start date'}`;
    else main.textContent=`Training calendar complete · ${total} weeks`;
    const meta=[cal?.coachingLevel?mwCoachLevelLabel(cal.coachingLevel):null,cal?.competitionState||null,cal?.seasonType?String(cal.seasonType).replace(/^./,x=>x.toUpperCase()):null].filter(Boolean).join(' · ');
    if(sub)sub.textContent=meta?meta+' · '+mwCalendarSourceLabel(cal.calendarSource||cal.source):(custom?'Assigned athletes inherit your coach calendar and placement.':'Open Profile to set your state and generate estimated season dates.');
  }catch(e){main.textContent='Training calendar unavailable';if(sub)sub.textContent='Open Profile to review the MW training-year setting.'}
}
function simpleCoachHome(primaryPage,primaryLabel,showIntel=false){
  const hour=new Date().getHours(),greeting=hour<12?'Good morning':hour<18?'Good afternoon':'Good evening';
  const today=new Date().toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'});
  const coachMW=experience==='core'?'':`<button type="button" class="mwHybridCoachLink" data-page="coachmw"><img src="/assets/mw-nav-mw.webp" alt=""><span><strong>Coach Mus</strong><small>Your next move, made clear.</small></span><em aria-hidden="true">›</em></button>`;
  const attention=showIntel?athleteStatusBoardShell():'';
  shell(`<div class="mwHybridCoachHome">${topbar('Search your team...')}
  <section class="coach-command-head"><div class="mwCoachEyebrow">MW Coach Intelligence · Executive performance view</div><span class="status-kicker">TODAY · ${escapeHtml(today.toUpperCase())}</span><h1>${greeting}, Coach.</h1><p>See team readiness, athlete development, and the next coaching decision from one command center.</p></section>
  <div class="mwCoachKpis"><div class="mwCoachKpi"><span>Live roster</span><strong data-coach-kpi-roster>Connected</strong></div><div class="mwCoachKpi"><span>Team readiness</span><strong>Live</strong></div><div class="mwCoachKpi"><span>Needs attention</span><strong>Review</strong></div><div class="mwCoachKpi"><span>Coach authority</span><strong>Active</strong></div></div>
  <div class="mwCoachGrid"><section class="mwCoachPanel"><h2>Today’s command view</h2><div class="mwHybridHomeGrid">
    <section class="mwHybridPracticeCard"><span class="status-kicker">YOUR NEXT PRACTICE</span><h2>Run your next practice.</h2><p>Open today’s session, time your groups, and record results.</p><div class="stats"><button type="button" class="stat" data-stat="Athletes" data-count-state="loading" aria-busy="true"><b aria-live="polite" aria-atomic="true">Loading…</b><span data-coach-count-label>Athletes connected</span></button></div><p class="mwHybridRosterStatus" data-coach-count-status role="status" hidden></p><button type="button" class="back mwHybridRosterRetry" data-coach-count-retry hidden>Retry athlete count</button><button type="button" class="action" data-page="practice">Open practice</button></section>
    <div class="mwHybridHomeSecondary"><section class="mwHybridAttention"><h2>Team check-in</h2><button type="button" data-page="athletes"><span>Review your athletes</span><em aria-hidden="true">›</em></button><button type="button" data-page="messages"><span>Open messages</span><em aria-hidden="true">›</em></button><button type="button" data-page="${primaryPage}"><span>Open ${escapeHtml(primaryLabel.toLowerCase())}</span><em aria-hidden="true">›</em></button></section>${coachMW}</div>
  </div></section><aside class="mwCoachPanel"><h2>Decision queue</h2><p>On-track athletes, watch-list signals, and support needs appear here as live data loads.</p><button type="button" class="action" data-page="athletes">Open athlete monitoring →</button></aside></div>
  ${attention}
  ${coachTrainingYearShell()}
  <details class="coach-first-run"><summary>Set up your team <small>Profile → connect athletes → set the team season</small></summary><div class="coach-first-run-actions"><button data-page="account"><b>1</b><span>Complete Profile</span><em>→</em></button><button data-page="athletes"><b>2</b><span>Connect Athletes</span><em>→</em></button><button type="button" data-coach-setup-season><b>3</b><span>Set Team Season</span><em>→</em></button></div></details></div>`);
  const setupSeason=document.querySelector('[data-coach-setup-season]');
  if(setupSeason)setupSeason.onclick=async()=>{let cal={};try{cal=await coachSeasonCalendarRequest()}catch{}coachSeasonAssessmentOpen=false;renderCoachSeasonAssessment(cal)};
}

function coachTrainingDayFromCalendar(calendar){
  const c=calendar||{};
  if(c.status==='preseason'){const dow=new Date().getDay();return dow===0?7:dow}
  if(!c.startDate){
    const dow=new Date().getDay();
    return dow===0?7:dow;
  }
  const [y,m,d]=String(c.startDate).split('-').map(Number);
  if(!(y&&m&&d))return 1;
  const now=new Date();
  const todayUTC=Date.UTC(now.getFullYear(),now.getMonth(),now.getDate());
  const startUTC=Date.UTC(y,m-1,d);
  const diff=Math.floor((todayUTC-startUTC)/86400000);
  if(diff<0)return 1;
  return ((diff%7)+7)%7+1;
}
function coachSessionDayNumber(value){
  const n=Number(value);
  if(Number.isFinite(n)&&n>=1&&n<=7)return n;
  const s=String(value||'').trim().toUpperCase();
  const match=s.match(/\d+/);if(match){const x=Number(match[0]);if(x>=1&&x<=7)return x}
  const map={MON:1,MONDAY:1,TUE:2,TUESDAY:2,WED:3,WEDNESDAY:3,THU:4,THURSDAY:4,FRI:5,FRIDAY:5,SAT:6,SATURDAY:6,SUN:7,SUNDAY:7};
  return map[s]||null;
}
function coachTrainingDayLabel(day){
  return ['','DAY 1','DAY 2','DAY 3','DAY 4','DAY 5','DAY 6','DAY 7'][Number(day)||1]||'TODAY';
}
function coachStrengthDayCode(day){
  return ['','MON','TUE','WED','THU','FRI','SAT','SUN'][Number(day)||1]||'MON';
}
async function coachSeasonCalendarRequest(){return coachCurrentCalendar()}
async function coachCurrentCalendar(){
  const token=mwSessionToken();if(!token)throw new Error('Coach session expired. Sign in again.');
  const r=await fetch('/api/season-calendar',{headers:{Authorization:'Bearer '+token,'X-MW-Time-Zone':mwClientTimeZone()},cache:'no-store'});
  const d=await r.json().catch(()=>({}));
  if(!r.ok)throw new Error(d.error||'Training calendar unavailable');
  return d.calendar||{};
}
async function coachProgramData(week,eventGroup='100_200',trackTier='performance',strengthTier=trackTier){
  const token=mwSessionToken();if(!token)throw new Error('Coach session expired. Sign in again.');
  const qs=new URLSearchParams({week:String(week||1),trackTier:String(trackTier||'performance'),strengthTier:String(strengthTier||trackTier||'performance'),eventGroup:String(eventGroup||'100_200')});
  const r=await fetch('/api/coach/program?'+qs.toString(),{headers:{Authorization:'Bearer '+token,'X-MW-Time-Zone':mwClientTimeZone()},cache:'no-store'});
  const d=await r.json().catch(()=>({}));
  if(!r.ok)throw new Error(d.error||'Today’s MW training could not be loaded');
  return d;
}
function coachPracticeTier(a){
  const direct=String(a?.track_tier||'').toLowerCase();if(['foundation','development','performance'].includes(direct))return direct;
  const x=String(a?.experience_level||'').toLowerCase();
  if(/advanced|elite|professional|\bpro\b/.test(x))return 'performance';
  if(/intermediate|trained/.test(x))return 'development';
  return 'foundation';
}
function coachPracticeStrengthTier(a){
  const direct=String(a?.strength_tier||'').toLowerCase();return ['foundation','development','performance'].includes(direct)?direct:coachPracticeTier(a)
}
function coachPracticeEventGroup(a){
  const primary=String(a?.primary_event||a?.event||'').toLowerCase();
  return /400/.test(primary)&&!/100|200/.test(primary)?'400':'100_200'
}
function coachTodaySessionHTML(session,label,week,day){
  if(!session)return `<article class="coach-today-session empty"><div class="coach-today-session-top"><span>${escapeHtml(label)}</span><b>WEEK ${week} · ${escapeHtml(coachTrainingDayLabel(day))}</b></div><h3>No sprint session is prescribed for this training day.</h3><p>Use recovery, meet, travel, or schedule context as appropriate. Open the full week if you need another training day.</p></article>`;
  const work=session.prescribedWork||session.work||session.structure||'Follow the MW prescription.';
  const recovery=session.recovery||'As prescribed';
  const warm=session.warmup||'MW warm-up';
  return `<article class="coach-today-session">
    <div class="coach-today-session-top"><span>${escapeHtml(label)}</span><b>WEEK ${week} · ${escapeHtml(coachTrainingDayLabel(day))}</b></div>
    <h3>${escapeHtml(session.title||session.focus||'Today’s Sprint Session')}</h3>
    ${session.focus?`<p class="coach-today-focus">${escapeHtml(session.focus)}</p>`:''}
    <div class="coach-today-prescription"><span>WARM-UP</span><b>${escapeHtml(warm)}</b></div>
    <div class="coach-today-prescription coach-today-work"><span>WORK</span><b>${escapeHtml(work)}</b></div>
    <div class="coach-today-prescription"><span>RECOVERY</span><b>${escapeHtml(recovery)}</b></div>
    ${Array.isArray(session.cues)&&session.cues.length?`<div class="coach-today-cues">${session.cues.slice(0,4).map(x=>`<span>✓ ${escapeHtml(x)}</span>`).join('')}</div>`:''}
  </article>`;
}
function coachTodayStrengthHTML(strength,week,day){
  const code=coachStrengthDayCode(day);
  const sections=(strength?.sections||[]).filter(sec=>String(sec.title||'').toUpperCase().startsWith(code+' -'));
  if(!sections.length)return `<article class="coach-today-session strength empty"><div class="coach-today-session-top"><span>STRENGTH & POWER</span><b>WEEK ${week} · ${escapeHtml(coachTrainingDayLabel(day))}</b></div><h3>No weight-room session is prescribed today.</h3></article>`;
  return `<article class="coach-today-session strength"><div class="coach-today-session-top"><span>STRENGTH & POWER</span><b>WEEK ${week} · ${escapeHtml(coachTrainingDayLabel(day))}</b></div><h3>Today’s Weight Room</h3><div class="coach-today-strength-list">${sections.map(sec=>`<div><b>${escapeHtml(String(sec.title||'').replace(/^\w+\s*-\s*/i,''))}</b>${(sec.entries||[]).slice(0,8).map(row=>`<span>${escapeHtml(row?.[0]||'')} <em>${escapeHtml(row?.[1]||'')}</em></span>`).join('')}</div>`).join('')}</div></article>`;
}
async function hydrateCoachTodayPractice(targetId='coachTodayPractice',options={}){
  const el=document.getElementById(targetId);if(!el)return;
  const practiceOnly=options.practiceMode===true;
  if(experience!=='performance'){
    await window.MWCoachPrograms.today(el,customProgramDeps(),practiceOnly);return;
  }
  el.innerHTML='<div class="tile">Loading today’s MW practice…</div>';
  try{
    const [calendar,rosterData]=await Promise.all([coachCurrentCalendar(),fetchCoachRoster().catch(()=>({athletes:[]}))]);
    const calendarWeek=Math.max(1,Math.min(41,Number(calendar.week)||1)),calendarDay=coachTrainingDayFromCalendar(calendar),roster=Array.isArray(rosterData?.athletes)?rosterData.athletes:[];
    const calendarLabel=calendar.status==='preseason'?'PRESEASON':calendar.status==='offseason'?'OFFSEASON':`WEEK ${calendarWeek} · ${coachPhaseName(calendar.phase)}`;
    let sessionCards='',strengthCard='';
    if(roster.length){
      const groups=new Map();
      for(const a of roster){
        const week=Math.max(1,Math.min(41,Number(a.current_week)||calendarWeek)),sourceWeek=Math.max(1,Math.min(41,Number(a.source_week)||week)),day=Math.max(1,Math.min(7,Number(a.current_day)||calendarDay)),trackTier=coachPracticeTier(a),strengthTier=coachPracticeStrengthTier(a),eventGroup=coachPracticeEventGroup(a);
        const key=[week,sourceWeek,day,trackTier,strengthTier,eventGroup].join('|');
        if(!groups.has(key))groups.set(key,{week,sourceWeek,day,trackTier,strengthTier,eventGroup,athletes:[]});
        groups.get(key).athletes.push(a);
      }
      const cohorts=await Promise.all([...groups.values()].map(async g=>({...g,program:await coachProgramData(g.sourceWeek,g.eventGroup,g.trackTier,g.strengthTier)})));
      sessionCards=cohorts.map(g=>{
        const session=(g.program.track?.sessions||[]).find(s=>coachSessionDayNumber(s.day)===g.day)||null;
        const names=g.athletes.slice(0,3).map(a=>a.name).filter(Boolean).join(', ')+(g.athletes.length>3?` +${g.athletes.length-3}`:'');
        const label=`${g.eventGroup==='400'?'400M':'100M / 200M'} · ${g.trackTier.toUpperCase()}${names?' · '+names:''}`;
        return coachTodaySessionHTML(session,label,g.week,g.day);
      }).join('');
      const first=cohorts[0];if(first)strengthCard=coachTodayStrengthHTML(first.program.strength,first.week,first.day);
    }else if(practiceOnly){
      sessionCards='<article class="coach-today-session empty"><div class="coach-today-session-top"><span>ATHLETE-SYNCED PRACTICE</span><b>NO ASSIGNED ATHLETES</b></div><h3>No athlete workout is shown until an athlete is assigned.</h3><p>This prevents Practice Mode from showing a generic 200m prescription when an athlete’s actual MW prescription is different. Assign an athlete and MW will load that athlete’s exact season week, mapped source week, tier, event group, and PR-based pace target.</p></article>';
      strengthCard='';
    }else{
      const [short,long]=await Promise.all([coachProgramData(calendarWeek,'100_200'),coachProgramData(calendarWeek,'400')]);
      const shortSession=(short.track?.sessions||[]).find(s=>coachSessionDayNumber(s.day)===calendarDay)||null;
      const longSession=(long.track?.sessions||[]).find(s=>coachSessionDayNumber(s.day)===calendarDay)||null;
      sessionCards=coachTodaySessionHTML(shortSession,'100M / 200M GROUP',calendarWeek,calendarDay)+coachTodaySessionHTML(longSession,'400M GROUP',calendarWeek,calendarDay);
      strengthCard=coachTodayStrengthHTML(short.strength,calendarWeek,calendarDay);
    }
    el.innerHTML=`
      <div class="coach-today-banner"><div><span class="status-kicker">${practiceOnly?'LIVE PRACTICE':'TODAY’S PRACTICE'}</span><h2>${practiceOnly?'Today only. No week browsing.':'Your practice is ready.'}</h2><p>${escapeHtml(calendarLabel)} · ${escapeHtml(coachTrainingDayLabel(calendarDay))}${roster.length?' · ATHLETE PRESCRIPTIONS SYNCED':''}</p></div>${practiceOnly?'':'<button class="action" data-page="practice">START PRACTICE MODE</button>'}</div>
      <div class="coach-today-event-grid">${sessionCards}</div>
      ${strengthCard}
      ${practiceOnly?'':`<div class="coach-today-actions"><button class="back" data-page="mwtrack">OPEN FULL MW WEEK</button><button class="back" data-page="pacing">OPEN PACE AI</button></div>`}`;
    bindPageNavigation(el);
  }catch(e){
    el.innerHTML=`<div class="tile"><h3>Today’s practice could not load.</h3><p>${escapeHtml(e.message)}</p>${practiceOnly?'':'<button class="action" data-page="mwtrack">Open MW Track Program</button>'}</div>`;
    bindPageNavigation(el);
  }
}
async function coachTrainPage(){
  pageBase('Train','Today’s practice, group timing and pacing tools in one place.',`
    <section id="coachTodayPractice" class="coach-today-practice"><div class="tile">Loading today’s practice…</div></section>
    <section class="coach-train-tools">
      <div class="coach-train-tools-head"><span class="status-kicker">PRACTICE TOOLS</span><h2>Run practice from here.</h2><p>You should not have to hunt through the Coach app while athletes are standing on the track.</p></div>
      <div class="coach-train-tool-grid">
        <button class="coach-train-tool" data-page="programs"><b>MY PROGRAM</b><span>Review workout days and manage assignments.</span><em>OPEN →</em></button>
        <button class="coach-train-tool" data-page="pacing"><b>⚡ PACING TOOLS</b><span>Group targets, individual targets and stopwatch.</span><em>OPEN →</em></button>
        <button class="coach-train-tool" id="coachTrainDistance"><b>◎ DISTANCE PACER</b><span>Measure the exact rep distance on a track, football field or open surface.</span><em>OPEN →</em></button>
      </div>
    </section>`);
  document.getElementById('coachTrainDistance').onclick=()=>{location.href='/distance-pacer/?coach=1'};
  hydrateCoachTodayPractice('coachTodayPractice');
}
function groupPacingPage(){return pacingPage()}

function coachPracticeWorkoutComplete(a){
  const w=a?.latest_workout||null;
  return !!(w&&String(w.completion_status||'')==='completed'&&MWWorkoutIdentity.matches({...w,athlete_id:a.id},coachPracticeIdentity(a)));
}
function coachPracticeIdentity(a,week=a.current_week||1,day=a.current_day||1){
  return MWWorkoutIdentity.create({athleteId:a.id,seasonPlanId:a.season_plan_id||null,workoutCycleId:a.workout_cycle_id||null,week,day,sessionId:'track'});
}
function coachPracticeCompletionLabel(a){
  const w=a?.latest_workout||null,total=Number(w?.pace_reps_total||0),hit=Math.max(0,Number(w?.pace_reps_hit||0));
  return total>0?`WORKOUT COMPLETE · ${hit}/${total} ON PACE`:'WORKOUT COMPLETE';
}
async function practiceModePage(){
  if(window.MWCoachPractice)return window.MWCoachPractice.mount({escapeHtml,pageBase,hydrateCoachTodayPractice,mwCurrentUser,project:SUPABASE_URL,mwLocalIsoDate,coachPracticeWorkoutComplete,coachPracticeTier,coachPracticeStrengthTier,coachPracticeEventGroup,coachProgramData,coachSessionDayNumber,mwCoachPracticePrescription,mwCoachPracticeRecommendedTarget,coachPracticeIdentity,sbRest,archiveCoachGroup,mwModal,mwClientTimeZone,mwSessionToken,fetchCoachRoster,openPage,customProgram:experience!=='performance',customProgramDeps});
  pageBase('Practice Mode','See today’s practice first, then run groups, capture finish times, and save the session without leaving the track.',`
    <section id="practiceTodayPlan" class="coach-today-practice practice-inline"><div class="tile">Loading today’s practice…</div></section>
    <section class="practice-live-cockpit" aria-label="Live practice timing">
      <div class="practice-live-heading">
        <div><span class="status-kicker">LIVE REP</span><h3>Start → Tap Finish → Recover</h3><p>Keep the live controls together while athletes are moving.</p></div>
        <b id="practiceRepLabel">REP 1</b>
      </div>
      <div class="practice-group-tabs practice-live-group-tabs" id="practiceGroupTabs"><button class="active" data-practice-group="all">ALL</button><button data-practice-group="boys">BOYS</button><button data-practice-group="girls">GIRLS</button></div>
      <div class="practice-timing-clocks practice-live-clocks">
        <div class="practice-mode-head practice-live-clock-card"><div><span class="status-kicker">GROUP TIMING</span><h2 id="practiceClock">00.00</h2><small id="practiceClockState">Ready for Rep 1</small></div><div class="practice-timer-actions"><button class="action" id="practiceTimerStart">START REP</button><button class="back" id="practiceTimerReset" aria-label="Reset rep timer">RESET REP</button></div></div>
        <section id="practiceRest" class="mwRestTimer practice-live-rest-card" aria-label="Rest timer">
          <span class="mwRestLabel">REST TIME</span><strong data-rest-clock role="timer" aria-label="Elapsed rest time" aria-live="off">00:00</strong>
          <span data-rest-status role="status">READY BETWEEN REPS</span>
          <div class="mwRestActions"><button type="button" data-rest-toggle>START REST</button><button type="button" data-rest-reset aria-label="Reset rest timer">RESET</button></div>
        </section>
      </div>
      <div class="practice-live-finish">
        <div class="practice-finish-head"><div><span class="status-kicker">FINISH LINE</span><h3>Tap athletes as they cross</h3><p>No scrolling through setup controls during the rep.</p></div></div>
        <div id="practiceTimingRoster" class="practice-timing-grid"><div class="row">Loading athletes…</div></div>
        <div class="practice-next-actions"><button class="action" id="practiceNextRep" disabled>NEXT REP</button><button class="back" id="practiceFinishSession" disabled>FINISH & SAVE</button></div>
        <div id="practiceTimingState"></div>
      </div>
    </section>
    <details class="practice-drawer practice-secondary-drawer" id="practiceMoreControls">
      <summary><span>MORE REP CONTROLS</span><small>Undo · False Start · DNF · Manual · Retry</small></summary>
      <div class="practice-retry-actions"><button class="back" id="practiceUndoFinish" disabled>UNDO LAST FINISH</button><button class="back" id="practiceFalseStart">FALSE START / RESTART</button><button class="back" id="practiceDNF">DNF</button><button class="back" id="practiceManualTime">MANUAL TIME</button><button class="back" id="practiceRetryRep" disabled>RETRY LAST REP</button></div>
    </details>
    <details class="practice-drawer practice-setup-drawer" id="practiceSetup">
      <summary><span>PRACTICE SETUP</span><small>Group · Pace targets · Track lanes</small></summary>
      <div class="practice-setup-body">
        <div class="practice-group-tools"><label>Group<select id="practiceEventGroup"><option value="All Sprinters">All Sprinters</option><option value="100 / 200">100 / 200</option><option value="400">400</option><option value="Development">Development</option><option value="Varsity">Varsity</option><option value="Relays">Relays</option></select></label><label>Manual Target Override — Fast<input id="practiceTargetMin" type="number" min=".01" step=".01" inputmode="decimal" placeholder="Auto from Pace AI"></label><label>Manual Target Override — Slow<input id="practiceTargetMax" type="number" min=".01" step=".01" inputmode="decimal" placeholder="Auto from Pace AI"></label><label>Track Lanes<select id="practiceLaneCount"><option value="1">1</option><option value="2">2</option><option value="3">3</option><option value="4">4</option><option value="5">5</option><option value="6">6</option><option value="7">7</option><option value="8" selected>8</option><option value="9">9</option></select></label></div>
        <small>MW Pace AI loads each athlete’s recommended target from today’s prescription + live PRs. Open this setup only when you need to change the group, targets or lane count.</small>
      </div>
    </details>
    <div class="panel-grid" style="margin-top:14px"><button class="tile practice-launch mw-coach-launch" id="practiceCoachMW" ${experience==='core'?'style="display:none"':''}><h3><span class="mw-coach-crest" aria-hidden="true">MW</span> Coach Mus</h3><p>Ask a quick coaching question without leaving Practice Mode.</p><b>OPEN →</b></button></div>
    <div class="tile" style="margin-top:14px"><div style="display:flex;justify-content:space-between;gap:12px;align-items:center;flex-wrap:wrap"><div><h3>Quick Attendance</h3><p>Set status and save once.</p></div><b id="practiceAttendanceCount">Loading…</b></div><div class="list" id="practiceRoster" style="margin-top:10px"><div class="row">Loading assigned athletes…</div></div><button class="action" id="practiceSaveAttendance" style="margin-top:14px" disabled>Save Practice Attendance</button><div id="practiceAttendanceState" style="margin-top:10px"></div></div>
  `);
  hydrateCoachTodayPractice('practiceTodayPlan',{practiceMode:true});
  const ai=document.getElementById('practiceCoachMW');if(ai)ai.onclick=()=>openPage('coachmw');
  const clock=document.getElementById('practiceClock'),clockState=document.getElementById('practiceClockState'),startBtn=document.getElementById('practiceTimerStart'),resetBtn=document.getElementById('practiceTimerReset'),nextBtn=document.getElementById('practiceNextRep'),finishBtn=document.getElementById('practiceFinishSession'),timingRoster=document.getElementById('practiceTimingRoster'),timingState=document.getElementById('practiceTimingState'),repLabel=document.getElementById('practiceRepLabel'),targetMinInput=document.getElementById('practiceTargetMin'),targetMaxInput=document.getElementById('practiceTargetMax'),eventGroup=document.getElementById('practiceEventGroup'),laneCountInput=document.getElementById('practiceLaneCount'),undoFinishBtn=document.getElementById('practiceUndoFinish'),falseStartBtn=document.getElementById('practiceFalseStart'),dnfBtn=document.getElementById('practiceDNF'),manualTimeBtn=document.getElementById('practiceManualTime');
  const restTimer=window.MWPracticeRestTimer.mount(document.getElementById('practiceRest')),retryBtn=document.getElementById('practiceRetryRep');
  let rep=1,repStart=0,repElapsed=0,repFinished=false,retryingRep=false,repRestSeconds=null,repAthleteIds=[],tick=null,activeGroup='all',athletes=[],repResults=[],sessionResults=[],saving=false;
  const newPracticeSessionId=()=>globalThis.crypto?.randomUUID?.()||`${Date.now()}-${Math.random().toString(16).slice(2)}`;
  let practiceSessionId=newPracticeSessionId(),practiceSessionDate=null;
  const sexGroups={},practiceTargets={},practicePlans={};
  const elapsedRep=()=>repElapsed+(repStart?performance.now()-repStart:0);
  const fmt=t=>(t/1000).toFixed(2),paintClock=()=>{if(!clock)return;clock.textContent=fmt(elapsedRep())};
  const stopTick=()=>{if(tick){cancelAnimationFrame(tick);tick=null}},loop=()=>{if(!clock.isConnected){stopTick();restTimer.destroy();return}paintClock();if(repStart)tick=requestAnimationFrame(loop)};
  const finishTimingRep=()=>{repElapsed=elapsedRep();stopTick();repStart=0;repFinished=true;paintClock();startBtn.disabled=true;clockState.textContent=`Rep ${rep} finished · Recover`;restTimer.setDisabled(false);restTimer.restart()};
  const visible=()=>athletes.filter(a=>activeGroup==='all'||sexGroups[a.id]===activeGroup).slice(0,Math.max(1,Math.min(9,Number(laneCountInput?.value)||8)));
  const prescribedRepLimit=(athleteId)=>Math.max(0,Number(practicePlans[athleteId]?.reps)||0);
  const athleteEligibleForRep=(a,repNumber=rep)=>{
    if(coachPracticeWorkoutComplete(a)||practicePlans[a.id]?.error)return false;
    const limit=prescribedRepLimit(a.id);
    return !(limit>0)||Number(repNumber)<=limit;
  };
  const timable=()=>visible().filter(a=>athleteEligibleForRep(a));
  const groupMaxPrescribedReps=()=>{
    const limits=visible().filter(a=>!coachPracticeWorkoutComplete(a)).map(a=>prescribedRepLimit(a.id)).filter(x=>x>0);
    return limits.length?Math.max(...limits):null;
  };
  const canAdvanceRep=()=>{
    const max=groupMaxPrescribedReps();
    return max==null||rep<max;
  };
  const syncPracticeAvailability=()=>{
    const list=visible(),open=timable(),max=groupMaxPrescribedReps();
    if(!repStart&&!repElapsed&&!repResults.length){
      startBtn.disabled=!open.length;
      clockState.textContent=open.length?`Ready for Rep ${rep}`:list.some(a=>!coachPracticeWorkoutComplete(a))&&max!=null&&rep>max?'Prescription complete · Save session':'Current workout already completed for this group';
    }
    return open;
  };
  const targetFor=(athleteId)=>{
    const manualFast=Number(targetMinInput?.value),manualSlow=Number(targetMaxInput?.value);
    if(manualFast>0&&manualSlow>0&&manualFast<=manualSlow)return {target:(manualFast+manualSlow)/2,fast:manualFast,slow:manualSlow,source:'manual'};
    const auto=practiceTargets[athleteId],target=Number(auto?.target||0);
    if(target>0)return {target,fast:target*.99,slow:target*1.01,source:'pace_ai',distance:auto.distance,intensityPct:auto.intensityPct};
    return {target:null,fast:null,slow:null,source:null}
  };
  const practiceIntent=(athleteId)=>String(practicePlans[athleteId]?.intent||'pace');
  const pace=(ms,athleteId)=>{const t=targetFor(athleteId);if(!(t.fast>0&&t.slow>0))return {status:null,label:'',...t};const seconds=ms/1000,intent=practiceIntent(athleteId),qualitySpeed=['technical','speed'].includes(intent);if(seconds<t.fast&&qualitySpeed)return {status:'on_pace',label:'ABOVE TARGET · QUALITY SPEED',interpretation:'above_target',intent,...t};return seconds<t.fast?{status:'fast',label:'TOO FAST',interpretation:'pace_violation',intent,...t}:seconds>t.slow?{status:'slow',label:intent==='technical'?'BELOW TARGET · TECHNICAL SPEED':'TOO SLOW',interpretation:'below_target',intent,...t}:{status:'on_pace',label:'ON TARGET',interpretation:'on_target',intent,...t}};
  const loadPracticePlans=async(list)=>{
    const plans={},targets={};
    if(list.length){
      const programCache=new Map();
      await Promise.all(list.map(async a=>{
        try{
          const week=Math.max(1,Math.min(41,Number(a.current_week)||1)),sourceWeek=Math.max(1,Math.min(41,Number(a.source_week)||week)),day=Math.max(1,Math.min(7,Number(a.current_day)||1)),trackTier=coachPracticeTier(a),strengthTier=coachPracticeStrengthTier(a),eg=coachPracticeEventGroup(a),key=[sourceWeek,day,trackTier,strengthTier,eg].join('|');
          if(!programCache.has(key))programCache.set(key,coachProgramData(sourceWeek,eg,trackTier,strengthTier));
          const data=await programCache.get(key),s=(data.track?.sessions||[]).find(x=>coachSessionDayNumber(x.day)===day),plan=mwCoachPracticePrescription(s),target=mwCoachPracticeRecommendedTarget(a,plan.distance,plan.intensityPct);
          const intentText=[s?.title,s?.focus,s?.prescribedWork,s?.work,s?.structure,s?.intensity,...(Array.isArray(s?.cues)?s.cues:[])].filter(Boolean).join(' ').toLowerCase(),intent=/tempo|extensive|recovery|regeneration|easy/.test(intentText)?(/recovery|regeneration|easy/.test(intentText)?'recovery':'pace'):/technical|technique|progressive|fly|flying|wicket|max.?v|max velocity|acceleration|speed/.test(intentText)?(/technical|technique|progressive|fly|flying|wicket/.test(intentText)?'technical':'speed'):'pace';plans[a.id]={reps:plan.reps,distance:plan.distance,intensityPct:plan.intensityPct,raw:plan.raw,intent,week,sourceWeek,day,...coachPracticeIdentity(a,week,day)};
          if(target)targets[a.id]={target,distance:plan.distance,intensityPct:plan.intensityPct,week,sourceWeek,day};
        }catch(e){plans[a.id]={error:e.message||'Workout unavailable'}}
      }));
    }
    return {plans,targets};
  };
  const practiceHasPendingResults=()=>Boolean(repStart||repElapsed||retryingRep||repResults.length||sessionResults.length||saving);
  const refreshPracticeRosterState=async(force=false)=>{
    if(!force&&practiceHasPendingResults())return;
    try{
      const d=await fetchCoachRoster(),fresh=Array.isArray(d.athletes)?d.athletes:[];
      const loaded=await loadPracticePlans(fresh);
      if(!force&&practiceHasPendingResults())return;
      athletes=fresh;
      for(const key of Object.keys(practicePlans))delete practicePlans[key];
      for(const key of Object.keys(practiceTargets))delete practiceTargets[key];
      Object.assign(practicePlans,loaded.plans);Object.assign(practiceTargets,loaded.targets);
      for(const a of athletes)sexGroups[a.id]=a.competition_division||sexGroups[a.id]||'';
      renderTiming();
    }catch(e){console.warn('MW coach practice live refresh unavailable',e)}
  };
  const renderTiming=()=>{
    retryBtn.disabled=Boolean(repStart||retryingRep||(!repFinished&&repResults.length)||(!repResults.length&&!sessionResults.length));
    const list=visible();
    if(!list.length){timingRoster.innerHTML='<div class="row">No athletes assigned to this group. Tap ALL and set athlete competition divisions if needed.</div>';syncPracticeAvailability();return}
    timingRoster.innerHTML=list.map(a=>{
      const locked=coachPracticeWorkoutComplete(a),limit=prescribedRepLimit(a.id),prescriptionDone=!locked&&limit>0&&rep>limit,hit=repResults.find(x=>x.athleteId===a.id),g=sexGroups[a.id]||'',t=targetFor(a.id),targetLabel=t.target?` · MW TARGET ${Number(t.target).toFixed(2)}s`:'',repLabel=limit>0?` · REP ${Math.min(rep,limit)}/${limit}`:'';
      if(practicePlans[a.id]?.error)return `<button class="practice-finish-athlete" disabled><span><b>${escapeHtml(a.name)}</b><small>Workout unavailable. Reopen Practice Mode to retry.</small></span></button>`;
      if(locked)return `<button class="practice-finish-athlete finished" disabled><span><b>LANE ${list.indexOf(a)+1} · ${escapeHtml(a.name)}</b><small>${escapeHtml(a.event||'Events not set')}${escapeHtml(targetLabel)}</small></span><em>WORKOUT COMPLETE</em><i>${escapeHtml(coachPracticeCompletionLabel(a))}</i></button>`;
      if(prescriptionDone)return `<button class="practice-finish-athlete finished" disabled><span><b>LANE ${list.indexOf(a)+1} · ${escapeHtml(a.name)}</b><small>${escapeHtml(a.event||'Events not set')}${escapeHtml(targetLabel)}</small></span><em>PRESCRIPTION COMPLETE</em><i>${limit}/${limit} REPS</i></button>`;
      return `<button class="practice-finish-athlete ${hit?'finished':''}" data-finish-athlete="${escapeHtml(a.id)}" ${hit?'disabled':''}><span><b>LANE ${list.indexOf(a)+1} · ${escapeHtml(a.name)}</b><small>${escapeHtml(a.event||'Events not set')}${escapeHtml(targetLabel)}${escapeHtml(repLabel)}</small></span><em>${hit?fmt(hit.ms)+'s':'TAP FINISH'}</em><i data-sex-athlete="${escapeHtml(a.id)}">${g==='boys'?'BOYS':g==='girls'?'GIRLS':g==='open'?'OPEN':'SET GROUP'}</i>${hit&&hit.paceLabel?`<strong class="pace-${hit.paceStatus}">${hit.paceLabel}</strong>`:''}</button>`
    }).join('');
    document.querySelectorAll('[data-finish-athlete]').forEach(btn=>btn.onclick=e=>{if(e.target.closest('[data-sex-athlete]'))return;if(!repStart)return toast('Start the rep first');const id=btn.dataset.finishAthlete;if(repResults.some(x=>x.athleteId===id))return;const ms=elapsedRep(),p=pace(ms,id);repResults.push({athleteId:id,ms,laneNumber:list.findIndex(a=>a.id===id)+1,division:sexGroups[id]||null,paceStatus:p.status,paceLabel:p.label,mwIntent:p.intent||practiceIntent(id),mwInterpretation:p.interpretation||(p.status==='on_pace'?'on_target':p.status==='fast'?'pace_violation':p.status==='slow'?'below_target':null),targetSeconds:p.target,targetMinSeconds:p.fast,targetMaxSeconds:p.slow});if(repAthleteIds.length&&repAthleteIds.every(aid=>repResults.some(x=>x.athleteId===aid)))finishTimingRep();renderTiming();undoFinishBtn.disabled=false;nextBtn.disabled=!(repFinished&&canAdvanceRep());finishBtn.disabled=false});
    document.querySelectorAll('[data-sex-athlete]').forEach(b=>b.onclick=async e=>{e.preventDefault();e.stopPropagation();const id=b.dataset.sexAthlete,current=sexGroups[id]||'',next=current==='boys'?'girls':current==='girls'?'open':'boys';b.textContent='SAVING…';try{const r=await fetch(SUPABASE_URL+'/rest/v1/rpc/mw_coach_set_competition_division',{method:'POST',headers:{apikey:SUPABASE_KEY,Authorization:'Bearer '+mwSessionToken(),'Content-Type':'application/json'},body:JSON.stringify({p_athlete_id:id,p_division:next})});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.message||d.hint||'Division could not be saved');sexGroups[id]=next;const athlete=athletes.find(x=>x.id===id);if(athlete)athlete.competition_division=next;renderTiming()}catch(err){toast(err.message);renderTiming()}});
    const max=groupMaxPrescribedReps();
    repLabel.textContent=max!=null?`REP ${Math.min(rep,max)} / ${max}`:`REP ${rep}`;
    const prescriptionFinished=repFinished&&max!=null&&rep>=max;
    nextBtn.textContent=prescriptionFinished?'REPS COMPLETE':'NEXT REP';
    if(prescriptionFinished){nextBtn.disabled=true;clockState.textContent=`Rep ${rep} finished · Prescription complete · Save session`}
    syncPracticeAvailability();
  };
  laneCountInput.onchange=()=>{if(repStart||repResults.length)return toast('Change lane count before starting the rep');renderTiming()};
  targetMinInput.oninput=targetMaxInput.oninput=()=>{if(!repStart&&!repResults.length)renderTiming()};
  undoFinishBtn.onclick=()=>{if(saving)return;if(repStart&&repResults.length){const undone=repResults.pop();toast(`${athletes.find(a=>a.id===undone?.athleteId)?.name||'Athlete'} finish removed`);undoFinishBtn.disabled=!repResults.length;renderTiming();return}toast('No finish to undo')};
  dnfBtn.onclick=()=>{if(saving)return;if(!repStart)return toast('Start the rep first');const remaining=timable().filter(a=>!repResults.some(x=>x.athleteId===a.id));if(!remaining.length)return toast('No unfinished athlete');const a=remaining[0],t=targetFor(a.id);repResults.push({athleteId:a.id,ms:elapsedRep(),laneNumber:visible().findIndex(x=>x.id===a.id)+1,division:sexGroups[a.id]||null,paceStatus:null,paceLabel:'DNF',resultStatus:'dnf',targetSeconds:t.target,targetMinSeconds:t.fast,targetMaxSeconds:t.slow});if(repAthleteIds.length&&repAthleteIds.every(aid=>repResults.some(x=>x.athleteId===aid)))finishTimingRep();undoFinishBtn.disabled=false;nextBtn.disabled=!(repFinished&&canAdvanceRep());finishBtn.disabled=false;toast(`${a.name} marked DNF`);renderTiming()};
  manualTimeBtn.onclick=()=>{if(saving)return;const remaining=timable().filter(a=>!repResults.some(x=>x.athleteId===a.id));if(!remaining.length)return toast('No unfinished athlete');if(rep>1&&repRestSeconds==null)repRestSeconds=Number(restTimer.seconds().toFixed(2));const raw=prompt(`Manual time for ${remaining[0].name} (seconds)`);const sec=Number(raw);if(!(sec>0))return;const a=remaining[0],p=pace(sec*1000,a.id);repResults.push({athleteId:a.id,ms:sec*1000,laneNumber:visible().findIndex(x=>x.id===a.id)+1,division:sexGroups[a.id]||null,paceStatus:p.status,paceLabel:p.label,mwIntent:p.intent||practiceIntent(a.id),mwInterpretation:p.interpretation||null,resultStatus:'manual',targetSeconds:p.target,targetMinSeconds:p.fast,targetMaxSeconds:p.slow});if(repAthleteIds.length&&repAthleteIds.every(aid=>repResults.some(x=>x.athleteId===aid)))finishTimingRep();undoFinishBtn.disabled=false;nextBtn.disabled=!(repFinished&&canAdvanceRep());finishBtn.disabled=false;toast(`${a.name} — ${sec.toFixed(2)} ✓`);renderTiming()};
  falseStartBtn.onclick=()=>{if(saving)return;stopTick();repStart=0;repElapsed=0;repFinished=false;repAthleteIds=[];repResults=[];restTimer.reset();restTimer.setDisabled(false);paintClock();startBtn.textContent='START REP';clockState.textContent=`Rep ${rep} restarted · ready`;undoFinishBtn.disabled=true;nextBtn.disabled=true;renderTiming()};
  document.querySelectorAll('[data-practice-group]').forEach(btn=>btn.onclick=()=>{activeGroup=btn.dataset.practiceGroup;document.querySelectorAll('[data-practice-group]').forEach(x=>x.classList.toggle('active',x===btn));renderTiming()});
  startBtn.onclick=()=>{if(saving)return;if(repFinished)return;if(repStart){repElapsed=elapsedRep();stopTick();repStart=0;paintClock();startBtn.textContent='RESUME REP';clockState.textContent='Timer paused';restTimer.setDisabled(true,'REP PAUSED');return}const open=timable();if(!open.length){const max=groupMaxPrescribedReps();return toast(max!=null&&rep>max?'Prescribed reps are complete. Finish & Save this session.':'This workout is already complete for the selected athletes')}if(!repElapsed){repAthleteIds=open.map(a=>a.id);repRestSeconds=rep>1?Number(restTimer.seconds().toFixed(2)):null}restTimer.setDisabled(true);repStart=performance.now();startBtn.textContent='PAUSE';retryBtn.disabled=true;clockState.textContent=`Rep ${rep} running — tap athletes at the line`;loop()};
  resetBtn.onclick=()=>{if(saving)return;stopTick();repStart=0;repElapsed=0;repFinished=false;repAthleteIds=[];repResults=[];restTimer.reset();restTimer.setDisabled(false);paintClock();startBtn.textContent='START REP';clockState.textContent=`Ready for Rep ${rep}`;nextBtn.disabled=true;nextBtn.textContent='NEXT REP';finishBtn.disabled=retryingRep||!sessionResults.length;renderTiming()};
  const commitRep=()=>{const actualRestSeconds=repRestSeconds;const replaced=new Set(repResults.map(x=>x.athleteId));sessionResults=sessionResults.filter(x=>x.repNumber!==rep||!replaced.has(x.athleteId));for(const x of repResults){const t=targetFor(x.athleteId);sessionResults.push({...x,repNumber:rep,targetSeconds:x.targetSeconds??t.target,targetMinSeconds:x.targetMinSeconds??t.fast,targetMaxSeconds:x.targetMaxSeconds??t.slow,actualRestSeconds,groupName:eventGroup.value})}};
  retryBtn.onclick=()=>{if(saving)return;if(retryBtn.disabled)return;if(repResults.length)commitRep();if(!sessionResults.length)return;rep=Math.max(...sessionResults.map(x=>x.repNumber));retryingRep=true;resetBtn.onclick();repLabel.textContent=`RETRY REP ${rep}`;clockState.textContent=`Retime Rep ${rep} · New times replace earlier times`;timingState.textContent='Earlier times are kept until you finish the retry.';};
  nextBtn.onclick=()=>{if(saving)return;if(!repResults.length)return;if(!repFinished)return toast('Finish the current athletes before starting the next rep');if(!canAdvanceRep())return toast('Prescribed reps are complete. Finish & Save this session.');commitRep();retryingRep=false;rep++;repRestSeconds=null;repResults=[];stopTick();repStart=0;repElapsed=0;repFinished=false;repAthleteIds=[];paintClock();repLabel.textContent=`REP ${rep}`;clockState.textContent=`Ready for Rep ${rep}`;startBtn.disabled=false;startBtn.textContent='START REP';nextBtn.disabled=true;renderTiming()};
  finishBtn.onclick=async()=>{if(saving)return;if(repResults.length){commitRep();repResults=[]}if(!sessionResults.length)return;saving=true;repElapsed=elapsedRep();stopTick();repStart=0;repFinished=true;paintClock();restTimer.pause();startBtn.disabled=true;resetBtn.disabled=true;retryBtn.disabled=true;nextBtn.disabled=true;finishBtn.disabled=true;finishBtn.textContent='SAVING…';try{practiceSessionDate=practiceSessionDate||mwLocalIsoDate();const body={sessionId:practiceSessionId,clientTimeZone:mwClientTimeZone(),results:sessionResults.map(x=>({athleteId:x.athleteId,sessionDate:practiceSessionDate,division:x.division,groupName:x.groupName,laneNumber:x.laneNumber,repNumber:x.repNumber,timeSeconds:x.ms/1000,targetSeconds:x.targetSeconds,targetMinSeconds:x.targetMinSeconds,targetMaxSeconds:x.targetMaxSeconds,actualRestSeconds:x.actualRestSeconds,timingSource:x.resultStatus==='manual'?'manual':'coach',resultStatus:x.resultStatus||'finished',paceStatus:x.paceStatus,mwIntent:x.mwIntent||practicePlans[x.athleteId]?.intent||'pace',mwInterpretation:x.mwInterpretation||null,prescribedReps:prescribedRepLimit(x.athleteId),programWeek:Number(practicePlans[x.athleteId]?.week||athletes.find(a=>a.id===x.athleteId)?.current_week||1),programDay:Number(practicePlans[x.athleteId]?.day||athletes.find(a=>a.id===x.athleteId)?.current_day||1),sourceProgramWeek:Number(practicePlans[x.athleteId]?.sourceWeek||athletes.find(a=>a.id===x.athleteId)?.source_week||practicePlans[x.athleteId]?.week||1),workoutKey:practicePlans[x.athleteId]?.workoutKey||coachPracticeIdentity(athletes.find(a=>a.id===x.athleteId)).workoutKey,distanceM:practicePlans[x.athleteId]?.distance==null?null:Number(practicePlans[x.athleteId].distance),seasonPlanId:practicePlans[x.athleteId]?.seasonPlanId||null,workoutCycleId:practicePlans[x.athleteId]?.workoutCycleId||null}))},r=await fetch('/api/coach/practice-timing',{method:'POST',headers:{Authorization:`Bearer ${mwSessionToken()}`,'Content-Type':'application/json'},body:JSON.stringify(body)}),d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||'Timing session could not be saved');timingState.innerHTML=`<b>✓ ${d.count||sessionResults.length} athlete times saved to MW performance history.</b>`;toast('Practice timing saved');practiceSessionId=newPracticeSessionId();practiceSessionDate=null;sessionResults=[];repResults=[];rep=1;repElapsed=0;repFinished=false;retryingRep=false;repAthleteIds=[];restTimer.reset();restTimer.setDisabled(false);repLabel.textContent='REP 1';clockState.textContent='Ready for Rep 1';startBtn.disabled=false;startBtn.textContent='START REP';nextBtn.textContent='NEXT REP';finishBtn.textContent='FINISH & SAVE';paintClock();await refreshPracticeRosterState(true);renderTiming()}catch(e){timingState.innerHTML=`<b>Save error:</b> ${escapeHtml(e.message)}`;finishBtn.disabled=false;finishBtn.textContent='RETRY SAVE'}finally{saving=false;resetBtn.disabled=false}};
  const roster=document.getElementById('practiceRoster'),count=document.getElementById('practiceAttendanceCount'),save=document.getElementById('practiceSaveAttendance'),state=document.getElementById('practiceAttendanceState');
  try{const d=await fetchCoachRoster();athletes=Array.isArray(d.athletes)?d.athletes:[];for(const a of athletes)sexGroups[a.id]=a.competition_division||'';
    const loaded=await loadPracticePlans(athletes);Object.assign(practicePlans,loaded.plans);Object.assign(practiceTargets,loaded.targets);
    renderTiming();if(count)count.textContent=`${athletes.length} athlete${athletes.length===1?'':'s'}`;if(!athletes.length){roster.innerHTML='<div class="row">No assigned athletes yet.</div>';return}roster.innerHTML=athletes.map(a=>`<div class="row practice-athlete"><span><b>${escapeHtml(a.name)}</b><br><small>${escapeHtml(a.event||'Events not set')}</small></span><select data-practice-athlete="${escapeHtml(a.id)}"><option value="present">Present</option><option value="late">Late</option><option value="excused">Excused</option><option value="absent">Absent</option><option value="injured">Injured</option></select></div>`).join('');save.disabled=false;save.onclick=async()=>{const rows=[...document.querySelectorAll('[data-practice-athlete]')];save.disabled=true;save.textContent='Saving…';if(state)state.textContent='Syncing attendance…';try{const token=mwSessionToken(),sessionDate=mwLocalIsoDate();await Promise.all(rows.map(async el=>{const r=await fetch('/api/coach/attendance',{method:'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:JSON.stringify({athleteId:el.dataset.practiceAthlete,status:el.value,sessionDate,sessionType:'training'})});const x=await r.json().catch(()=>({}));if(!r.ok)throw new Error(x.error||'Attendance save failed')}));if(state)state.innerHTML='<b>✓ Practice attendance saved.</b>';toast('Practice attendance saved')}catch(e){if(state)state.innerHTML=`<b>Attendance error:</b> ${escapeHtml(e.message)}`}finally{save.disabled=false;save.textContent='Save Practice Attendance'}}}catch(e){roster.innerHTML=`<div class="row">Roster unavailable: ${escapeHtml(e.message)}</div>`;timingRoster.innerHTML=`<div class="row">Roster unavailable: ${escapeHtml(e.message)}</div>`;if(count)count.textContent='—'}
  if(window.__mwCoachPracticePoll)clearInterval(window.__mwCoachPracticePoll);
  if(window.__mwCoachPracticeFocus)window.removeEventListener('focus',window.__mwCoachPracticeFocus);
  window.__mwCoachPracticeFocus=()=>refreshPracticeRosterState(false);
  window.addEventListener('focus',window.__mwCoachPracticeFocus);
  window.__mwCoachPracticePoll=setInterval(()=>{if(document.getElementById('practiceTimingRoster'))refreshPracticeRosterState(false)},10000);
}
function coreDashboard(){simpleCoachHome('programs','TRAINING',false)}
function intelligenceDashboard(){simpleCoachHome('programs','TRAINING',true)}
function performanceDashboard(){simpleCoachHome('mwtrack','MW TRAINING',true)}
function dashboard(){
  rememberCoachActivePage('dashboard');
  if(!history.state?.mwCoachPage||history.state.mwCoachPage!=='dashboard')history.replaceState({...history.state,mwCoachPage:'dashboard'},'',location.href);
  if(experience==='core')coreDashboard();
  else if(experience==='intelligence'){intelligenceDashboard();hydrateAthleteStatusBoard();hydrateLivePerformanceSummary();hydratePerformanceInsightPreview();}
  else {performanceDashboard();hydrateAthleteStatusBoard();hydrateLivePerformanceSummary();hydratePerformanceInsightPreview();}
  hydrateCoachTrainingYearCard();
  window.setTimeout(()=>maybeStartCoachTour(),180);
}
function pageBase(title,subtitle,body){window.mwStopCoachVoice?.();const p=PLANS[experience],settingsAction=title==='Menu'?'<button class="icon-btn" type="button" data-page="account" aria-label="Settings" title="Settings">⚙</button>':'';app.innerHTML=`<div class="page ${p.theme}"><div class="page-wrap"><div class="page-top"><button class="back" id="back">${['Pace AI','Performance Intelligence','Regular Stopwatch','Pacing Tools','Motion Intelligence'].includes(title)?'← Performance Tools':title==='Performance Tools'?'← Dashboard':'← Back'}</button><div style="flex:1"><div class="eyebrow">${p.name}</div><h1>${title}</h1><div style="color:#adbdc8">${subtitle}</div></div>${settingsAction}<button class="icon-btn mw-notification-btn" id="notificationBell" type="button" aria-label="Notifications">🔔<span id="notificationBadge" class="mw-notification-badge" hidden>0</span></button>${accountAccess.isFounder?'<button class="switch" id="switch">Founder Preview</button>':''}<button class="back mw-page-signout" id="pageSignout" type="button">Sign Out</button></div><div class="panel">${body}</div></div></div>${mobileCoachNav(history.state?.mwCoachPage||'more')}`;document.getElementById('back').onclick=()=>openPage(['Pace AI','Performance Intelligence','Regular Stopwatch','Pacing Tools','Motion Intelligence'].includes(title)?'tools':title==='Performance Tools'?'dashboard':history.state?.mwCoachPreviousPage||'dashboard');const sw=document.getElementById('switch');if(sw)sw.onclick=founderPreviewPage;const bell=document.getElementById('notificationBell');if(bell)bell.onclick=openNotifications;const pageSignout=document.getElementById('pageSignout');if(pageSignout)pageSignout.onclick=signOut;hydrateNotificationBadge();bindPageActions();bindPageNavigation(app);}
function motionIntelligencePage(){
  pageBase('Motion Intelligence','Review movement observations shared by your assigned athletes.',`<div id="mwMotionPanel"><p class="muted" id="mwMotionOpening">Opening Motion Intelligence…</p></div>`);
  const status=document.getElementById('mwMotionOpening');
  if(typeof window.mwOpenCoachMotionIntelligence!=='function') {if(status)status.textContent='Motion Intelligence could not load. Close and reopen MW Dynasty, then try again.';return;}
  Promise.resolve().then(()=>window.mwOpenCoachMotionIntelligence()).catch(error=>{const p=document.getElementById('mwMotionPanel');if(p)p.innerHTML=`<div class="tile"><h3>Motion Intelligence unavailable</h3><p>${escapeHtml(error?.message||'Please retry.')}</p><button class="back" data-page="tools">← Back to Performance Tools</button></div>`;bindPageNavigation(app);});
}
function performanceToolsPage(){
  pageBase('Performance Tools','Performance Intelligence, distance measurement and stopwatch in one place.',`
    <div class="panel-grid">
      <div class="tile"><span class="status-kicker">LIVE</span><h3>Performance Intelligence</h3><p>See athlete development, training effectiveness and coaching priorities.</p><button class="action" data-page="insights">Open Performance Intelligence</button></div>
      <div class="tile"><span class="status-kicker">LIVE</span><h3>Group & Individual Pace AI</h3><p>Create pace targets for groups or individual athletes.</p><button class="action" data-page="pacing">Open Pace AI</button></div>
    </div>
    <div class="coach-pacer-hub" style="margin-top:14px">
      <article class="coach-pacer-card">
        <div><span class="eyebrow">◎ DISTANCE PACER</span><h3>Measure the Rep Anywhere</h3><p>Track, football field or open field — measure the exact distance you need.</p></div>
        <button class="action" id="openCoachDistancePacer">OPEN DISTANCE PACER</button>
      </article>
    </div>
    <div class="tile" style="margin-top:14px"><span class="status-kicker">LIVE</span><h3>Regular Stopwatch</h3><p>Time reps and record laps using the manual stopwatch.</p><button class="action" data-page="stopwatch">Open Stopwatch</button></div>
    <div class="tile" style="margin-top:14px"><b>Coach control remains with you.</b><p>These tools provide information for coach review, not automatic training changes.</p></div>`);
  document.getElementById('openCoachDistancePacer')?.addEventListener('click',()=>{location.href='/distance-pacer/?coach=1'});
}
function coachStopwatchPage(){
  pageBase('Regular Stopwatch','Manual timing and lap recording.',`
    <button class="back" type="button" data-page="tools" style="margin-bottom:14px">← Performance Tools</button>
    <section class="coach-pace-section mwCoachStopwatch" id="coachStopwatch" aria-label="Regular stopwatch">
      <div class="coach-pace-section-head"><div><span class="eyebrow">REGULAR STOPWATCH</span><h2>Your clock. Your controls.</h2></div></div>
      <strong data-stopwatch-clock>00:00.00</strong><p data-stopwatch-status role="status">READY</p>
      <div class="mwCoachStopwatchControls"><button class="action" data-stopwatch-start>START</button><button class="back" data-stopwatch-stop disabled>STOP</button><button class="back" data-stopwatch-lap disabled>LAP</button><button class="back" data-stopwatch-reset>RESET</button></div>
      <ol data-stopwatch-laps aria-label="Stopwatch laps"></ol>
    </section>
  `);
  window.MWCoachTimingTools?.mountStopwatch(document.getElementById('coachStopwatch'));
}
function morePage(){
  const operations=[
    ['messages','✉','Messages','Talk with athletes and send team or group announcements'],
    ['calendar','📅','Calendar','Practices, meets, school breaks and schedule conflicts'],
    ['meets','🏁','Meets','Competition schedule and readiness'],
    ['attendance','✅','Attendance','Practice attendance and availability'],
    ['teams','👥','Groups / Squads','Organize training groups and team structure']
  ];
  const intelligence=experience==='core'?[]:[
    ['taskboard','☑','Task Board','Athletes and follow-up that need your attention'],
    ['season','📅','Season Planner','Build the season around your competition calendar'],
    ['adjustment','↔','Season Adjustment','Review and approve schedule changes']
  ];
  const performance=experience==='performance'?[
    ['mwtrack','🏃','MW Track Program','The protected 41-week sprint system'],
    ['strength','🏋️','Strength & Power','Synchronized weight-room programming'],

    ['pacing','⏱️','Pacing Tools','Individualized training targets'],
    ['tools','📊','Performance Tools','Performance, motion and pacing review']
  ]:[];
  const account=[
    ['activity','◔','Activity Log','Recent coach and athlete activity'],
    ['support','?','Help & Support','Support, privacy and account help']
  ];
  const founder=accountAccess.isFounder?[['founderpreview','◈','Founder Preview','Preview coach experiences and access']]:[];
  const group=(title,subtitle,items)=>items.length?`<section class="coach-menu-group"><div class="coach-menu-group-head"><span>${title}</span><small>${subtitle}</small></div><div class="coach-menu-grid">${items.map(([id,ic,label,desc])=>`<button data-page="${id}"><b>${ic}</b><span><strong>${label}</strong><small>${desc}</small></span><em>→</em></button>`).join('')}</div></section>`:'';
  pageBase('Menu','Open Menu for scheduling, team tools, account and support.',`
    <div class="coach-menu-shell">
      ${group('SCHEDULE & TEAM','Run the day-to-day coaching operation.',operations)}
      ${group('INTELLIGENCE & PLANNING','Review signals, plan the season and approve changes.',intelligence)}
      ${group('MW VELOCITY','Open the deeper performance tools included with your membership.',performance)}
      ${group('ACCOUNT & SUPPORT','Manage your setup without mixing it into daily coaching.',account)}
      ${group('FOUNDER','Founder-only controls.',founder)}
      <div class="coach-menu-session"><div><b>Coach Session</b><span>Securely sign out of this Coach account on this device.</span></div><button class="back" id="coachMoreSignout">Sign Out</button></div>
    </div>`);
  const moreSignout=document.getElementById('coachMoreSignout');if(moreSignout)moreSignout.onclick=signOut;
}
function teamsPage(){pageBase('Teams','Manage squads, groups and coach assignments.',`<div class="panel-grid">${['Varsity Sprint Group','Development Group','400m Group','Relays'].map(n=>`<div class="tile"><h3>${n}</h3><p>Roster, attendance, messages and assignments.</p><button class="action" data-toast="Opened ${n}" style="margin-top:12px">Open Team</button></div>`).join('')}</div>`)}
function programsPage(){pageBase(experience==='performance'?'MW Track Program':'My Program',experience==='performance'?'41-week MW training system.':'Bring your own program and manage workouts.',`<div class="form"><textarea rows="9">Monday — Acceleration\nTuesday — Tempo + Strength\nWednesday — Recovery\nThursday — Max Velocity\nFriday — Speed Endurance</textarea><button class="action" data-toast="Program saved">Save Program</button></div>`)}
function calendarPage(){pageBase('Calendar','Practice, meet and team schedule.',`<div class="list"><div class="row"><span>APR 12 · Spring Invitational</span><button class="action" data-toast="Meet opened">Open</button></div><div class="row"><span>APR 19 · County Championship</span><button class="action" data-toast="Meet opened">Open</button></div><div class="row"><span>MAY 3 · State Qualifier</span><button class="action" data-toast="Meet opened">Open</button></div></div>`)}
function meetsPage(){pageBase('Meets','Manage registration and meet readiness.',`<div class="list"><div class="row"><span><b>Spring Invitational</b><br>Huntsville, AL</span><button class="action" data-toast="Registration opened">Registered</button></div><div class="row"><span><b>County Championship</b><br>Birmingham, AL</span><button class="action" data-toast="Registration opened">Registered</button></div><div class="row"><span><b>State Qualifier</b><br>Montgomery, AL</span><button class="action" data-toast="Registration started">Register</button></div></div>`)}
function messagesPage(){pageBase('Messages','Communicate with athletes and teams.',`<div class="form"><textarea rows="6" placeholder="Message the team..."></textarea><button class="action" data-toast="Message sent">Send Message</button></div>`)}
function activityPage(){pageBase('Activity Log','Recent coach and athlete activity.',`<div class="list"><div class="row"><span>Azel Johnson added to team</span><small>3 hours ago</small></div><div class="row"><span>Attendance updated</span><small>Yesterday</small></div><div class="row"><span>Workout edited</span><small>Yesterday</small></div></div>`)}
function supportPage(){pageBase('Help & Support','MW Dynasty coach support.',`<div class="form"><input placeholder="Subject"><textarea rows="6" placeholder="How can we help?"></textarea><button class="action" data-toast="Support request prepared">Submit Request</button></div>`)}
function taskBoardPage(){pageBase('AI Task Board','Daily coaching tasks and priorities.',`<div class="list"><div class="row"><span><b>Maya T. — Missed Training</b><br>Review workload before next high-intensity day.</span><button class="action" data-toast="Task reviewed">Review</button></div><div class="row"><span><b>Tyler B. — Performance Trend</b><br>Flying 30 trend improved across three sessions.</span><button class="action" data-toast="Task approved">Approve</button></div><div class="row"><span><b>Aaliyah R. — Meet Preparation</b><br>Competition warm-up and race-model review are due.</span><button class="action" data-toast="Task opened">Open</button></div></div>`)}
function seasonPage(){pageBase('AI Season Planner','Build and optimize the season while keeping the coach in control.',`<div class="panel-grid"><div class="tile"><h3>Current Phase</h3><p>Acceleration Development · Week 12</p></div><div class="tile"><h3>Next Meet</h3><p>Spring Invitational · APR 12</p></div></div><button class="action" data-toast="Season recommendation generated" style="margin-top:14px">Generate Recommendation</button>`)}
function adjustmentPage(){pageBase('AI Season Adjustment','Detect → Analyze → Recommend → Coach Approves → System Executes.',`<div class="tile"><h3>Recommended Adjustment</h3><p>Maya T. missed two sessions. Hold the next high-intensity progression until attendance and readiness are reviewed.</p><button class="action" data-toast="Recommendation approved" style="margin-top:12px">Approve Adjustment</button> <button class="back" data-toast="Recommendation dismissed">Dismiss</button></div>`)}
function coachMWPrefs(){
  try{return {...{coachType:'male',voiceSpeed:1,voiceMode:'fast',autoVoice:'off'},...(JSON.parse(window.MWAccountStorage.local.getItem('mwCoachAISettings')||'{}')||{}),coachType:'male',autoVoice:'off'}}catch{return {coachType:'male',voiceSpeed:1,voiceMode:'fast',autoVoice:'off'}}
}
function coachMWSettingsHTML(){
  const pref=coachMWPrefs();
  return `<div class="tile" id="coachMWSettings"><h3>Coach MW Settings</h3><p>Coach MW uses the MW male voice. Choose how quickly it speaks. Tap Read Aloud on an answer to listen.</p><div class="form" style="grid-template-columns:1fr"><label>Voice Speed<select id="coachMWVoiceSpeed"><option value="0.9" ${Number(pref.voiceSpeed)===0.9?'selected':''}>0.9× Relaxed</option><option value="1" ${Number(pref.voiceSpeed)===1?'selected':''}>1.0× Natural</option><option value="1.1" ${Number(pref.voiceSpeed)===1.1?'selected':''}>1.1× Quick</option><option value="1.2" ${Number(pref.voiceSpeed)===1.2?'selected':''}>1.2× Fast</option></select></label><label>Voice Response<select id="coachMWVoiceMode"><option value="fast" ${pref.voiceMode==='fast'?'selected':''}>Fast — start speaking sooner</option><option value="standard" ${pref.voiceMode==='standard'?'selected':''}>Standard — full response audio</option></select></label><label>Coach Voice<select id="coachMWAutoVoice"><option value="off">Read Aloud only</option></select></label></div><button class="action" id="saveCoachMWSettings" style="margin-top:12px">Save Coach MW Settings</button></div>`;
}
function bindCoachMWSettings(){
  const btn=document.getElementById('saveCoachMWSettings');if(!btn)return;
  btn.onclick=()=>{const prefs={coachType:'male',voiceSpeed:Number(document.getElementById('coachMWVoiceSpeed')?.value||1),voiceMode:document.getElementById('coachMWVoiceMode')?.value==='standard'?'standard':'fast',autoVoice:'off'};window.MWAccountStorage.local.setItem('mwCoachAISettings',JSON.stringify(prefs));btn.textContent='✓ Saved';setTimeout(()=>btn.textContent='Save Coach Mus Settings',1000)};
}
const MW_US_STATES=[
  ['AL','Alabama'],['AK','Alaska'],['AZ','Arizona'],['AR','Arkansas'],['CA','California'],['CO','Colorado'],['CT','Connecticut'],['DE','Delaware'],['DC','District of Columbia'],['FL','Florida'],['GA','Georgia'],['HI','Hawaii'],['ID','Idaho'],['IL','Illinois'],['IN','Indiana'],['IA','Iowa'],['KS','Kansas'],['KY','Kentucky'],['LA','Louisiana'],['ME','Maine'],['MD','Maryland'],['MA','Massachusetts'],['MI','Michigan'],['MN','Minnesota'],['MS','Mississippi'],['MO','Missouri'],['MT','Montana'],['NE','Nebraska'],['NV','Nevada'],['NH','New Hampshire'],['NJ','New Jersey'],['NM','New Mexico'],['NY','New York'],['NC','North Carolina'],['ND','North Dakota'],['OH','Ohio'],['OK','Oklahoma'],['OR','Oregon'],['PA','Pennsylvania'],['RI','Rhode Island'],['SC','South Carolina'],['SD','South Dakota'],['TN','Tennessee'],['TX','Texas'],['UT','Utah'],['VT','Vermont'],['VA','Virginia'],['WA','Washington'],['WV','West Virginia'],['WI','Wisconsin'],['WY','Wyoming']
];
function mwSeasonStateOptions(selected=''){
  const s=String(selected||'').toUpperCase();
  return '<option value="">Select state</option>'+MW_US_STATES.map(([code,name])=>`<option value="${code}" ${s===code?'selected':''}>${name}</option>`).join('');
}
function mwPopulateStateSelect(select,selected=''){
  if(!select)return;
  const chosen=String(selected||'').toUpperCase();
  select.replaceChildren();
  const placeholder=document.createElement('option');
  placeholder.value='';placeholder.textContent='Select state';select.appendChild(placeholder);
  MW_US_STATES.forEach(([code,name])=>{
    const option=document.createElement('option');
    option.value=code;option.textContent=name;
    if(chosen===code)option.selected=true;
    select.appendChild(option);
  });
  if(chosen)select.value=chosen;
}
function mwCoachLevelLabel(v){
  return ({middle_school:'Middle School',high_school:'High School',collegiate:'College / University',club:'Club / AAU',private:'Private Coach',professional:'Professional'})[String(v||'')]||'Coaching level';
}
function mwCalendarSourceLabel(v){
  return ({state_registry:'State calendar estimate',state_school_proxy:'State school-window estimate',mw_estimate:'MW estimated calendar',coach_edit:'Coach-edited calendar',coach_setting:'Coach calendar'})[String(v||'')]||'Coach calendar';
}
function seasonCalendarSettingsHTML(){
  const now=new Date(),defaultYear=now.getMonth()>=6?now.getFullYear()+1:now.getFullYear();
  return `<div class="tile" id="seasonCalendarSettings">
    <h3>MW Training Year</h3>
    <p>Tell MW where and at what level you coach. MW will estimate your training start, first meet, and championship window. Review the dates and edit anything that does not match your real schedule.</p>
    <div class="form" style="grid-template-columns:1fr 1fr">
      <label>Coaching Level<select id="seasonCoachLevel">
        <option value="">Select level</option>
        <option value="middle_school">Middle School</option>
        <option value="high_school">High School</option>
        <option value="collegiate">College / University</option>
        <option value="club">Club / AAU</option>
        <option value="private">Private Coach</option>
        <option value="professional">Professional</option>
      </select></label>
      <label>State<select id="seasonCoachState"><option value="">Select state</option></select></label>
      <label>Season<select id="seasonType"><option value="outdoor">Outdoor</option><option value="indoor">Indoor</option><option value="both">Both Indoor + Outdoor</option></select></label>
      <label>Season Year<input id="seasonYear" type="number" min="2025" max="2035" inputmode="numeric" value="${defaultYear}"></label>
    </div>
    <button class="back" id="generateSeasonEstimate" type="button" style="margin-top:12px">Generate Estimated Dates</button>
    <div class="form" style="grid-template-columns:1fr 1fr;margin-top:12px">
      <label>Training Start<input id="seasonCalendarStart" type="date"></label>
      <label>First Meet <small>(estimate / optional)</small><input id="seasonFirstMeet" type="date"></label>
      <label style="grid-column:1/-1">Primary Championship / Peak<input id="seasonPeakDate" type="date"></label>
    </div>
    <div id="seasonCalendarSummary" class="tile" style="margin-top:12px"><small>Choose your coaching level and state to generate an MW estimate.</small></div>
    <button class="action" id="saveSeasonCalendar" type="button" style="margin-top:12px">Save Training Year</button>
  </div>`;
}
function seasonCalendarSummaryHTML(calendar){
  const c=calendar||{},week=Number(c.week||1),total=Number(c.seasonLengthWeeks||41),phase=Number(c.phase||1),status=String(c.status||'active');
  const statusLabel=status==='preseason'?'Preseason':status==='completed'||status==='offseason'?'Completed / Offseason':'Active';
  const identity=[c.coachingLevel?mwCoachLevelLabel(c.coachingLevel):null,c.competitionState||null,c.seasonType?String(c.seasonType).replace(/^./,x=>x.toUpperCase()):null,c.seasonYear||null].filter(Boolean).join(' · ');
  const source=mwCalendarSourceLabel(c.calendarSource||c.source);
  const dates=[c.startDate?`Start ${escapeHtml(c.startDate)}`:null,c.firstMeetDate?`First meet ${escapeHtml(c.firstMeetDate)}`:null,(c.primaryPeakDate||c.peakDate)?`Championship ${escapeHtml(c.primaryPeakDate||c.peakDate)}`:null].filter(Boolean).join(' · ');
  return `<b>${escapeHtml(identity||'MW Training Year')}</b><br><small>${escapeHtml(source)} · ${statusLabel} · Week ${week} of ${total} · Phase ${phase}</small>${dates?`<br><small>${dates}</small>`:''}`;
}
function bindSeasonCalendarSettings(){
  const root=document.getElementById('seasonCalendarSettings');if(!root)return;
  const level=root.querySelector('#seasonCoachLevel'),state=root.querySelector('#seasonCoachState'),type=root.querySelector('#seasonType'),year=root.querySelector('#seasonYear');
  const start=root.querySelector('#seasonCalendarStart'),first=root.querySelector('#seasonFirstMeet'),peak=root.querySelector('#seasonPeakDate');
  mwPopulateStateSelect(state);

  const summary=root.querySelector('#seasonCalendarSummary'),generate=root.querySelector('#generateSeasonEstimate'),save=root.querySelector('#saveSeasonCalendar');
  const token=mwSessionToken();
  let calendarSource='coach_edit',generatedSnapshot='';
  const snapshot=()=>[start?.value||'',first?.value||'',peak?.value||''].join('|');
  const markEdited=()=>{if(generatedSnapshot&&snapshot()!==generatedSnapshot)calendarSource='coach_edit'};
  [start,first,peak].forEach(x=>x?.addEventListener('input',markEdited));
  if(!token){if(summary)summary.innerHTML='<small>Sign in again to manage the training year.</small>';if(save)save.disabled=true;if(generate)generate.disabled=true;return}

  fetch('/api/season-calendar',{headers:{Authorization:`Bearer ${token}`},cache:'no-store'}).then(async r=>{
    const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||'Training year unavailable');
    const c=d.calendar||{};
    if(level&&c.coachingLevel)level.value=c.coachingLevel;
    if(state){mwPopulateStateSelect(state,c.competitionState||'')};
    if(type&&c.seasonType)type.value=c.seasonType;
    if(year&&c.seasonYear)year.value=c.seasonYear;
    if(start&&c.startDate)start.value=c.startDate;
    if(first&&c.firstMeetDate)first.value=c.firstMeetDate;
    if(peak&&(c.primaryPeakDate||c.peakDate))peak.value=c.primaryPeakDate||c.peakDate;
    calendarSource=c.calendarSource||'coach_edit';
    generatedSnapshot=snapshot();
    if(summary)summary.innerHTML=seasonCalendarSummaryHTML(c);
  }).catch(e=>{if(summary)summary.innerHTML=`<small>${escapeHtml(e.message||'Training year unavailable')}</small>`});

  if(generate)generate.onclick=async()=>{
    if(!level?.value)return toast('Choose your coaching level.');
    if(!state?.value)return toast('Choose the state where you coach.');
    const old=generate.textContent;generate.disabled=true;generate.textContent='Generating…';
    try{
      const r=await fetch('/api/season-calendar',{method:'POST',headers:{Authorization:`Bearer ${mwSessionToken()}`,'Content-Type':'application/json'},body:JSON.stringify({action:'estimate',coachingLevel:level.value,stateCode:state.value,seasonType:type?.value||'outdoor',seasonYear:Number(year?.value)})});
      const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||'MW could not generate the estimated dates.');
      const e=d.estimate||{};
      if(start)start.value=e.startDate||'';
      if(first)first.value=e.firstMeetDate||'';
      if(peak)peak.value=e.primaryPeakDate||'';
      calendarSource=e.source||'mw_estimate';generatedSnapshot=snapshot();
      if(summary)summary.innerHTML=seasonCalendarSummaryHTML({...e,status:'preseason',week:1,phase:1,calendarSource})+(e.seasonType==='both'&&e.indoorPeakDate?`<br><small>Indoor championship estimate ${escapeHtml(e.indoorPeakDate)} · Outdoor championship estimate ${escapeHtml(e.outdoorPeakDate||e.primaryPeakDate||'')}</small>`:'');
      toast('Estimated dates generated — review and edit if needed');
    }catch(e){if(summary)summary.innerHTML=`<small>${escapeHtml(e.message||'MW could not generate the estimated dates.')}</small>`}
    finally{generate.disabled=false;generate.textContent=old}
  };

  if(save)save.onclick=async()=>{
    markEdited();
    if(!level?.value)return toast('Choose your coaching level.');
    if(!state?.value)return toast('Choose the state where you coach.');
    if(!start?.value||!peak?.value)return toast('Generate or enter the training start and championship dates.');
    const old=save.textContent;save.disabled=true;save.textContent='Saving…';
    try{
      const r=await fetch('/api/season-calendar',{method:'POST',headers:{Authorization:`Bearer ${mwSessionToken()}`,'Content-Type':'application/json'},body:JSON.stringify({
        action:'save',coachingLevel:level.value,stateCode:state.value,seasonType:type?.value||'outdoor',seasonYear:Number(year?.value),
        startDate:start.value,firstMeetDate:first?.value||null,primaryPeakDate:peak.value,calendarSource
      })});
      const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||'Training year could not be saved');
      generatedSnapshot=snapshot();calendarSource=d.calendar?.calendarSource||calendarSource;
      if(summary)summary.innerHTML=seasonCalendarSummaryHTML(d.calendar||{});
      toast('Training year saved');
    }catch(e){if(summary)summary.innerHTML=`<small>${escapeHtml(e.message||'Training year could not be saved')}</small>`}
    finally{save.disabled=false;save.textContent=old}
  };
}

let coachSeasonAssessmentOpen=false;
async function maybeStartCoachSeasonAssessment(){
  if(coachSeasonAssessmentOpen)return true;
  const token=mwSessionToken();if(!token)return false;
  let cal={};
  try{cal=await coachSeasonCalendarRequest()}catch{return false}
  if(cal?.coachingLevel&&cal?.competitionState&&cal?.startDate&&(cal?.primaryPeakDate||cal?.peakDate))return false;
  coachSeasonAssessmentOpen=true;
  renderCoachSeasonAssessment(cal);
  return true;
}
function renderCoachSeasonAssessment(existing={}){
  document.getElementById('coachSeasonAssessment')?.remove();
  const now=new Date(),defaultYear=now.getMonth()>=6?now.getFullYear()+1:now.getFullYear();
  const el=document.createElement('div');
  el.id='coachSeasonAssessment';
  el.className='mw-modal';
  el.innerHTML=`<div class="mw-modal-backdrop"></div><section class="mw-modal-card" role="dialog" aria-modal="true" aria-labelledby="coachSeasonAssessmentTitle">
    <div class="mw-modal-head"><div><div class="eyebrow">MW COACH SETUP</div><h2 id="coachSeasonAssessmentTitle">Set Your Training Year</h2><p>Tell MW where and at what level you coach. We’ll estimate the season dates, then you can edit anything before saving.</p></div></div>
    <div class="mw-modal-body">
      <div class="form">
        <div class="form-grid">
          <label>Coaching Level<select id="firstSeasonLevel">
            <option value="">Select level</option>
            <option value="middle_school">Middle School</option>
            <option value="high_school">High School</option>
            <option value="collegiate">College / University</option>
            <option value="club">Club / AAU</option>
            <option value="private">Private Coach</option>
            <option value="professional">Professional</option>
          </select></label>
          <label>State<select id="firstSeasonState"><option value="">Select state</option></select></label>
          <label>Season<select id="firstSeasonType"><option value="outdoor">Outdoor</option><option value="indoor">Indoor</option><option value="both">Both Indoor + Outdoor</option></select></label>
          <label>Season Year<input id="firstSeasonYear" type="number" min="2025" max="2035" inputmode="numeric" value="${existing?.seasonYear||defaultYear}"></label>
        </div>
        <button class="back" id="firstSeasonGenerate" type="button">Generate Estimated Dates</button>
        <div class="tile" id="firstSeasonDates">
          <h3 style="margin:0 0 6px">Estimated Dates — Review & Edit</h3>
          <p style="margin:0 0 12px;color:#9fb0ba">Generate MW's estimate, then change any date that does not match your real schedule.</p>
          <div class="form-grid">
            <label>Training Start<input id="firstSeasonStart" type="date"></label>
            <label>First Meet <small>(optional)</small><input id="firstSeasonMeet" type="date"></label>
          </div>
          <label>Primary Championship / Peak<input id="firstSeasonPeak" type="date"></label>
          <div id="firstSeasonSummary" style="margin-top:10px"><small>Choose your coaching level, state, season, and year, then tap Generate Estimated Dates.</small></div>
        </div>
        <button class="action" id="firstSeasonSave" type="button" disabled>Save & Enter Coach Dashboard</button>
        <div id="firstSeasonMessage" class="login-message" role="status" aria-live="polite"></div>
      </div>
    </div>
  </section>`;
  document.body.appendChild(el);

  const level=el.querySelector('#firstSeasonLevel'),state=el.querySelector('#firstSeasonState'),type=el.querySelector('#firstSeasonType'),year=el.querySelector('#firstSeasonYear');
  const start=el.querySelector('#firstSeasonStart'),meet=el.querySelector('#firstSeasonMeet'),peak=el.querySelector('#firstSeasonPeak'),dates=el.querySelector('#firstSeasonDates'),summary=el.querySelector('#firstSeasonSummary'),msg=el.querySelector('#firstSeasonMessage');
  mwPopulateStateSelect(state,existing?.competitionState||'');

  const gen=el.querySelector('#firstSeasonGenerate'),save=el.querySelector('#firstSeasonSave');
  if(existing?.coachingLevel)level.value=existing.coachingLevel;
  if(existing?.seasonType)type.value=existing.seasonType;
  if(existing?.startDate&&existing?.coachingLevel&&existing?.competitionState){
    start.value=existing.startDate||'';meet.value=existing.firstMeetDate||'';peak.value=existing.primaryPeakDate||existing.peakDate||'';
    save.disabled=!(start.value&&peak.value);
  }
  let selectedState=String(existing?.competitionState||state.value||'').toUpperCase();
  state.addEventListener('change',()=>{selectedState=String(state.value||'').toUpperCase(); if(selectedState)state.value=selectedState;});
  let source=existing?.calendarSource||'coach_edit',generated='';
  const snap=()=>[start.value,meet.value,peak.value].join('|');
  [start,meet,peak].forEach(x=>x.addEventListener('input',()=>{if(generated&&snap()!==generated)source='coach_edit';save.disabled=!(start.value&&peak.value)}));

  gen.onclick=async()=>{
    if(!level.value)return toast('Choose your coaching level.');
    selectedState=String(state.value||selectedState||'').toUpperCase();
    if(!selectedState)return toast('Choose the state where you coach.');
    const old=gen.textContent;gen.disabled=true;gen.textContent='Generating…';msg.textContent='';
    try{
      const r=await fetch('/api/season-calendar',{method:'POST',headers:{Authorization:`Bearer ${mwSessionToken()}`,'Content-Type':'application/json'},body:JSON.stringify({action:'estimate',coachingLevel:level.value,stateCode:selectedState,seasonType:type.value,seasonYear:Number(year.value)})});
      const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||'MW could not generate your season dates.');
      const e=d.estimate||{};start.value=e.startDate||'';meet.value=e.firstMeetDate||'';peak.value=e.primaryPeakDate||'';source=e.source||'mw_estimate';generated=snap();
      if(selectedState)state.value=selectedState;
      save.disabled=!(start.value&&peak.value);
      summary.innerHTML=`<b>${escapeHtml(mwCoachLevelLabel(level.value))} · ${escapeHtml(selectedState)} · ${escapeHtml(type.value==='both'?'Indoor + Outdoor':type.value.replace(/^./,x=>x.toUpperCase()))}</b><br><small>${e.seasonLengthWeeks||'—'}-week estimated calendar · ${escapeHtml(mwCalendarSourceLabel(source))}</small>${e.seasonType==='both'&&e.indoorPeakDate?`<br><small>Indoor championship estimate ${escapeHtml(e.indoorPeakDate)} · Outdoor championship estimate ${escapeHtml(e.outdoorPeakDate||e.primaryPeakDate||'')}</small>`:''}<br><small>You can edit any date before saving.</small>`;
    }catch(e){msg.textContent=e.message||'MW could not generate your season dates.';msg.className='login-message show error';if(selectedState)state.value=selectedState}
    finally{gen.disabled=false;gen.textContent=old}
  };

  save.onclick=async()=>{
    selectedState=String(state.value||selectedState||'').toUpperCase();
    if(!level.value||!selectedState||!start.value||!peak.value)return;
    if(generated&&snap()!==generated)source='coach_edit';
    const old=save.textContent;save.disabled=true;save.textContent='Saving…';msg.textContent='';
    try{
      const r=await fetch('/api/season-calendar',{method:'POST',headers:{Authorization:`Bearer ${mwSessionToken()}`,'Content-Type':'application/json'},body:JSON.stringify({action:'save',coachingLevel:level.value,stateCode:selectedState,seasonType:type.value,seasonYear:Number(year.value),startDate:start.value,firstMeetDate:meet.value||null,primaryPeakDate:peak.value,calendarSource:source})});
      const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||'Training year could not be saved.');
      coachSeasonAssessmentOpen=false;el.remove();toast('Coach Training Year saved');dashboard();
    }catch(e){msg.textContent=e.message||'Training year could not be saved.';msg.className='login-message show error';save.disabled=false;save.textContent=old}
  };
}
function mwCoachFormatReply(input){
  // Escape untrusted model output before interpreting headings and emphasis.
  const inline=value=>escapeHtml(String(value||''))
    .replace(/\*\*([^*\n]+)\*\*/g,'<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\n]+)\*/g,'$1<em>$2</em>');
  const lines=String(input||'').replace(/\r\n?/g,'\n').split('\n');
  let html='',inList=false,listType='';
  const closeList=()=>{if(inList){html+='</'+listType+'>';inList=false;listType='';}};
  for(const source of lines){
    const line=source.trim();
    if(!line){closeList();continue;}
    const heading=line.match(/^#{1,4}\s+(.+)$/);
    if(heading){closeList();html+='<h3>'+inline(heading[1])+'</h3>';continue;}
    const bullet=line.match(/^[-*]\s+(.+)$/);
    const ordered=line.match(/^\d+[.)]\s+(.+)$/);
    if(bullet||ordered){
      const kind=ordered?'ol':'ul';
      if(!inList||listType!==kind){closeList();html+='<'+kind+'>';inList=true;listType=kind;}
      html+='<li>'+inline((bullet||ordered)[1])+'</li>';continue;
    }
    closeList();html+='<p>'+inline(line)+'</p>';
  }
  closeList();
  return html||'<p></p>';
}
function mwCoachSpeechText(value){
  return String(value||'')
    .replace(/\[([^\]]+)\]\([^)]+\)/g,'$1')
    .replace(/^\s*#{1,6}\s+/gm,'')
    .replace(/^\s*[-*]\s+/gm,'')
    .replace(/^\s*\d+[.)]\s+/gm,'')
    .replace(/\*\*|__|\x60/g,'')
    .replace(/\n{2,}/g,'. ')
    .replace(/\n/g,' ')
    .replace(/\s+/g,' ')
    .trim();
}
function mwCoachSpeechChunks(value,mode){
  const text=mwCoachSpeechText(value);
  if(!text)return [];
  const chunks=[],sentences=text.match(/[^.!?]+[.!?]+|[^.!?]+$/g)||[text];
  let current='',limit=mode==='fast'?230:540;
  const push=()=>{if(current.trim())chunks.push(current.trim());current='';limit=580;};
  for(const sentence of sentences){
    const part=sentence.trim();
    if(!part)continue;
    if(current&&current.length+part.length+1>limit)push();
    if(part.length>limit){
      for(const word of part.split(/\s+/)){
        if(current&&current.length+word.length+1>limit)push();
        current+=(current?' ':'')+word;
      }
    }else current+=(current?' ':'')+part;
  }
  push();
  return chunks;
}
function coachMWPage(){
  if(experience==='core'){toast('Coach Mus is available with Coach Intelligence and Coach Velocity.');dashboard();return}
  // Coach Mus owns the full mobile surface. Clear any global layer left by a prior
  // page or interrupted transition before rendering the chat controls.
  ['mwCoachEntering','experienceVeil','mwModal','coachSeasonAssessment','coachApplyModal','mw-native-resume-loader'].forEach(id=>{const el=document.getElementById(id);if(!el)return;el.classList.remove('mw-show','show');el.remove()});
  pageBase('Coach Mus','Your coaching assistant. Ask, review, decide.',`
  <section class="coach-mw-athlete-match">
    <div class="coach-mw-athlete-top">
      <div><div class="coach-mw-athlete-logo"><b>MW</b> COACH AI</div><div class="coach-mw-athlete-sub">YOUR PERSONAL MW PERFORMANCE COACH</div></div>
      <div class="coach-mw-athlete-actions"><span><i>●</i> READY</span><button type="button" data-page="account" aria-label="Coach Mus settings">⚙</button></div>
    </div>

    <div class="coach-mw-athlete-shell">
      <div class="coach-mw-athlete-presence">
        <img src="/assets/555BEB0B-845D-4222-8352-57671082E78B.PNG" alt="Coach Mus">
        <b>COACH MUS</b>
        <span>READY • ASK. LEARN. IMPROVE.</span>
        <small>MW SYSTEM • YOUR TEAM • COACHING INTELLIGENCE READY</small>
      </div>

  …47461 tokens truncated…</small><br><b>${escapeHtml(v)}</b></span>`).join('')}</div>`;
  };
  const load=async()=>{
    const state=document.getElementById('coachAppsState'),list=document.getElementById('coachAppsList');state.style.display='block';state.textContent='Loading applications…';list.innerHTML='';
    try{
      const d=await coachAdminRequest(),apps=d.applications||[],needs=apps.filter(a=>a.verification_status==='needs_review'&&a.status==='pending'),verified=apps.filter(a=>['auto_approved','approved'].includes(a.verification_status));
      state.innerHTML=apps.length?`<b>${needs.length} need${needs.length===1?'s':''} your review</b> · ${verified.length} verified · ${apps.length} total`:'No coach applications yet.';
      list.innerHTML=apps.map(a=>{
        const needsReview=a.verification_status==='needs_review'&&a.status==='pending';
        const source=a.verification_detail||'No verification source provided';
        const reason=a.decision_reason||a.review_notes||'Verification decision pending.';
        const decision=a.decision_mode==='automatic'?'Automatic':a.decision_mode==='manual'?'Manual':'Awaiting review';
        return `<article class="founder-app-card">
          <div class="founder-app-top"><div><span class="founder-status ${verificationClass(a)}">${escapeHtml(verificationLabel(a))}</span><h3>${escapeHtml(a.first_name)} ${escapeHtml(a.last_name)}</h3><p>${escapeHtml(a.email)}${a.organization?' · '+escapeHtml(a.organization):''}</p></div><small>${new Date(a.created_at).toLocaleDateString()}</small></div>
          <div class="founder-app-meta"><span>${escapeHtml(a.coach_title||a.coaching_level||'Coach role not provided')}</span><span>${escapeHtml(a.organization||'Organization not provided')}</span><span>${a.years_coaching??'—'} years</span><span>${a.athlete_count??'—'} athletes</span><span>${escapeHtml([a.city,a.state].filter(Boolean).join(', ')||'Location not provided')}</span></div>
          <div class="tile" style="margin-top:12px"><div class="eyebrow">VERIFICATION EVIDENCE</div><p><b>${escapeHtml(a.verification_method||'Verification source')}</b><br><small>${escapeHtml(source)}</small></p>${evidenceHTML(a)}<p><b>MW decision:</b> ${escapeHtml(reason)}</p><small>${escapeHtml(decision)} decision${a.verification_checked_at?' · checked '+new Date(a.verification_checked_at).toLocaleString():''}</small></div>
          ${a.reason?`<p class="founder-reason">${escapeHtml(a.reason)}</p>`:''}
          ${needsReview?`<div class="founder-review"><label>Founder Notes<textarea rows="2" data-notes="${a.id}" placeholder="Optional internal review notes"></textarea></label><div class="founder-actions"><button class="action" data-approve="${a.id}">Approve Coach</button><button class="back founder-reject" data-reject="${a.id}">Deny</button></div><small>Approval verifies the person and sends secure account setup. The coach chooses membership and sponsored-athlete seats next; Coach app access stays locked until payment is confirmed.</small></div>`:`<div class="founder-reviewed"><b>${escapeHtml(verificationLabel(a))}</b><span>${a.payment_status==='paid'?'Payment confirmed':a.payment_status==='ready'?'Membership + payment unlocked':a.payment_status==='checkout_started'?'Checkout started':a.payment_status==='failed'?'Payment failed':'Payment locked'}${a.invited_at?' · setup sent '+new Date(a.invited_at).toLocaleDateString():''}</span></div>`}
        </article>`;
      }).join('');
      bindCoachApplicationActions(load);
    }catch(e){state.textContent=e.message}
  };
  document.getElementById('refreshCoachApps').onclick=load;load();
}
function bindCoachApplicationActions(reload){
  document.querySelectorAll('[data-approve]').forEach(b=>b.onclick=async()=>{
    const id=b.dataset.approve,notes=document.querySelector(`[data-notes="${id}"]`)?.value||'';b.disabled=true;b.textContent='Approving…';
    try{const d=await coachAdminRequest('POST',{id,action:'approve',review_notes:notes});toast(d.message||'Coach verified. Secure setup sent.');await reload()}catch(e){toast(e.message);b.disabled=false;b.textContent='Approve Coach'}
  });
  document.querySelectorAll('[data-reject]').forEach(b=>b.onclick=async()=>{
    const id=b.dataset.reject,reason=prompt('Why is this Coach application being denied?')||'';if(!reason.trim())return;b.disabled=true;
    try{await coachAdminRequest('POST',{id,action:'reject',rejection_reason:reason,review_notes:document.querySelector(`[data-notes="${id}"]`)?.value||''});toast('Coach application denied');await reload()}catch(e){toast(e.message);b.disabled=false}
  });
}

// === V12.0 CONNECTED COACH OPERATING SYSTEM ===
async function sbRest(path,{method='GET',body=null,prefer='return=representation',timeoutMs=12000}={}){
  const token=mwSessionToken();if(!token)throw new Error('Coach session expired. Sign in again.');
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
  try{
    const r=await fetch(`${SUPABASE_URL}/rest/v1/${path}`,{method,signal:controller.signal,headers:{apikey:SUPABASE_KEY,Authorization:`Bearer ${token}`,...(body?{'Content-Type':'application/json'}:{}),...(prefer?{Prefer:prefer}:{})},body:body?JSON.stringify(body):undefined});
    const d=await r.json().catch(()=>null);if(!r.ok)throw new Error(d?.message||d?.hint||`MW data request failed (${r.status})`);return d;
  }catch(e){if(e?.name==='AbortError')throw new Error('Calendar data took too long to load. Please retry.');throw e}
  finally{clearTimeout(timer)}
}
async function logCoachAction(action_type,entity_type=null,entity_id=null,detail={}){try{const u=await mwCurrentUser();if(u?.id)await sbRest('coach_activity_log',{method:'POST',body:{coach_user_id:u.id,action_type,entity_type,entity_id,detail}})}catch{}}
async function liveGroups(){return await sbRest('coach_groups?select=id,name,event_group,description,archived,created_at&archived=eq.false&order=created_at.asc')||[]}
async function liveGroupMembers(groupId){return await sbRest(`coach_group_members?select=id,athlete_id,created_at&group_id=eq.${encodeURIComponent(groupId)}&order=created_at.asc`)||[]}
async function teamsPage(){
  pageBase('Teams / Groups','Create real coaching groups and organize only athletes you are authorized to manage.',`<div style="display:flex;justify-content:flex-end;margin-bottom:14px"><button class="action" id="newGroup">+ Create Group</button></div><div id="groupsLive" class="panel-grid"><div class="tile">Loading live groups…</div></div>`);
  document.getElementById('newGroup').onclick=createGroupModal;const wrap=document.getElementById('groupsLive');
  try{const groups=await liveGroups();if(!groups.length){wrap.innerHTML='<div class="tile"><h3>No groups yet</h3><p>Create your first squad, event group, or relay unit.</p></div>';return}const counts=await Promise.all(groups.map(g=>liveGroupMembers(g.id).then(x=>x.length).catch(()=>0)));wrap.innerHTML=groups.map((g,i)=>`<div class="tile"><h3>${escapeHtml(g.name)}</h3><p>${escapeHtml(g.event_group||'General')} · ${counts[i]} athlete${counts[i]===1?'':'s'}</p><p>${escapeHtml(g.description||'Coach-managed MW group')}</p><button class="action group-open" data-id="${g.id}" style="margin-top:12px">Open Group</button></div>`).join('');wrap.querySelectorAll('.group-open').forEach(b=>b.onclick=()=>groupWorkspaceLive(b.dataset.id));}catch(e){wrap.innerHTML=`<div class="tile"><h3>Groups unavailable</h3><p>${escapeHtml(e.message)}</p></div>`}
}
function createGroupModal(){
  const modal=mwModal('Create Team / Group',`<div class="form"><label>Group Name<input id="groupName" placeholder="100m / 200m Group"></label><label>Event Group<input id="groupEvent" placeholder="Sprints, 400m, Relays..."></label><label>Description<textarea id="groupDesc" rows="3"></textarea></label><div class="mwGroupDialogActions"><button class="action" id="saveGroup">Create Group</button><button class="back" id="cancelGroup" type="button" data-close-modal>Cancel</button></div><p id="groupCreateStatus" role="status"></p></div>`);
  let saving=false;const button=modal.querySelector('#saveGroup');
  modal.querySelectorAll('[data-close-modal]').forEach(el=>el.onclick=()=>{if(!saving)modal.remove();});
  button.onclick=async()=>{
    if(saving||!modal.isConnected)return;
    const name=modal.querySelector('#groupName').value.trim();if(!name)return toast('Group name required');
    const event=modal.querySelector('#groupEvent').value.trim()||null,description=modal.querySelector('#groupDesc').value.trim()||null;
    saving=true;button.disabled=true;modal.querySelector('#cancelGroup').disabled=true;button.textContent='Creating…';
    try{
      const u=await mwCurrentUser();if(!modal.isConnected)return;
      const d=await sbRest('coach_groups',{method:'POST',body:{coach_user_id:u.id,name,event_group:event,description,archived:false}});
      if(!d?.[0]?.id)throw Error('Group creation was not confirmed. Refresh your groups before retrying.');
      await logCoachAction('group_created','coach_group',d[0].id,{name});
      modal.remove();teamsPage();toast('Group created');
    }catch(e){if(modal.isConnected)modal.querySelector('#groupCreateStatus').textContent=e.message;}
    finally{saving=false;if(modal.isConnected){button.disabled=false;modal.querySelector('#cancelGroup').disabled=false;button.textContent='Create Group';}}
  };
}
function editCoachGroup(g){
  const modal=mwModal('Edit Group',`<div class="form"><label>Group Name<input id="editGroupName" value="${escapeHtml(g.name)}"></label><label>Event Group<input id="editGroupEvent" value="${escapeHtml(g.event_group||'')}"></label><label>Description<textarea id="editGroupDescription" rows="3">${escapeHtml(g.description||'')}</textarea></label><div class="mwGroupDialogActions"><button class="action" type="button" id="saveGroupEdit">Save Changes</button><button class="back" type="button" id="cancelGroupEdit">Cancel</button></div><p id="groupEditStatus" role="status" aria-live="polite"></p></div>`);
  let saving=false;const button=modal.querySelector('#saveGroupEdit');
  const cancel=()=>{if(!saving){modal.remove();groupWorkspaceLive(g.id);}};
  modal.querySelectorAll('[data-close-modal]').forEach(el=>el.onclick=cancel);
  modal.querySelector('#cancelGroupEdit').onclick=cancel;
  button.onclick=async()=>{
    if(saving||!modal.isConnected)return;
    const name=modal.querySelector('#editGroupName').value.trim();
    if(!name){modal.querySelector('#groupEditStatus').textContent='Group name required';return;}
    saving=true;button.disabled=true;button.textContent='Saving…';modal.querySelector('#cancelGroupEdit').disabled=true;
    try{
      const u=await mwCurrentUser();if(!u?.id)throw Error('Coach session expired. Sign in again.');
      const rows=await sbRest(`coach_groups?id=eq.${encodeURIComponent(g.id)}&coach_user_id=eq.${encodeURIComponent(u.id)}&archived=eq.false`,{method:'PATCH',body:{name,event_group:modal.querySelector('#editGroupEvent').value.trim()||null,description:modal.querySelector('#editGroupDescription').value.trim()||null}});
      if(rows?.length!==1||rows[0].id!==g.id)throw Error('Changes were not saved. Refresh and check your coach access.');
      await logCoachAction('group_updated','coach_group',g.id,{name});
      modal.remove();await teamsPage();await groupWorkspaceLive(g.id);toast('Group updated');
    }catch(e){if(modal.isConnected)modal.querySelector('#groupEditStatus').textContent=e.message;}
    finally{saving=false;if(modal.isConnected){button.disabled=false;button.textContent='Save Changes';modal.querySelector('#cancelGroupEdit').disabled=false;}}
  };
}
function confirmCoachGroupArchive(name){
  const modal=document.getElementById('mwModal');
  if(!modal)return Promise.resolve(false);
  return new Promise(resolve=>{
    const panel=document.createElement('div');panel.className='tile';panel.id='groupArchiveConfirm';panel.setAttribute('role','alertdialog');panel.setAttribute('aria-label','Confirm group deletion');
    panel.innerHTML=`<h3>Delete ${escapeHtml(name)}?</h3><p>This group will leave active groups. Past results and athlete profiles will be kept.</p><div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:12px"><button class="back" type="button" id="cancelGroupArchive">Cancel</button><button class="action" type="button" id="confirmGroupArchive">Delete Group</button></div>`;
    modal.querySelector('.mw-modal-body').appendChild(panel);
    const closers=Array.from(modal.querySelectorAll('[data-close-modal]'));
    const finish=value=>{closers.forEach(el=>el.removeEventListener('click',cancel));panel.remove();resolve(value);};
    const cancel=()=>finish(false);
    closers.forEach(el=>el.addEventListener('click',cancel));
    panel.querySelector('#cancelGroupArchive').onclick=cancel;
    panel.querySelector('#confirmGroupArchive').onclick=()=>finish(true);
    panel.querySelector('#cancelGroupArchive').focus();
  });
}
async function archiveCoachGroup(id,name){
  if(!await confirmCoachGroupArchive(name))return false;
  const u=await mwCurrentUser();
  if(!u?.id)throw Error('Coach session expired. Sign in again.');
  const rows=await sbRest(`coach_groups?id=eq.${encodeURIComponent(id)}&coach_user_id=eq.${encodeURIComponent(u.id)}&archived=eq.false`,{method:'PATCH',body:{archived:true}});
  if(rows?.length!==1||rows[0].id!==id)throw Error('Group could not be archived. Refresh and check your coach access.');
  await logCoachAction('group_archived','coach_group',id,{name});return true;
}
async function groupWorkspaceLive(id){
  try{const [groups,members,roster]=await Promise.all([sbRest(`coach_groups?select=*&id=eq.${encodeURIComponent(id)}&limit=1`),liveGroupMembers(id),fetchCoachRoster()]);const g=groups?.[0];if(!g)throw new Error('Group not found');const assigned=roster.athletes||[],memberIds=new Set(members.map(m=>m.athlete_id));mwModal(g.name,`<div class="tile"><h3>${escapeHtml(g.event_group||'Team Group')}</h3><p>${escapeHtml(g.description||'Manage this group roster.')}</p></div><div class="form" style="margin-top:12px"><label>Add Assigned Athlete<select id="groupAthlete"><option value="">Select athlete</option>${assigned.filter(a=>!memberIds.has(a.id)).map(a=>`<option value="${a.id}">${escapeHtml(a.name)}</option>`).join('')}</select></label><button class="action" id="addGroupAthlete">Add Athlete</button></div><div class="list" style="margin-top:12px">${assigned.filter(a=>memberIds.has(a.id)).map(a=>`<div class="row"><span><b>${escapeHtml(a.name)}</b><br><small>${escapeHtml(a.event||'Events not set')}</small></span><button class="back remove-member" data-athlete="${a.id}">Remove</button></div>`).join('')||'<div class="tile">No athletes in this group yet.</div>'}</div><div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:14px"><button class="action" id="messageGroup">Message Group</button><button class="back" id="editGroup">Edit Group</button><button class="back" id="archiveGroup">Delete Group</button></div><p id="groupArchiveStatus" role="status" aria-live="polite"></p>`);document.getElementById('addGroupAthlete').onclick=async()=>{const aid=groupAthlete.value;if(!aid)return toast('Select an athlete');const u=await mwCurrentUser();try{await sbRest('coach_group_members',{method:'POST',body:{group_id:id,athlete_id:aid,added_by:u.id}});await logCoachAction('athlete_added_to_group','coach_group',id,{athlete_id:aid});document.getElementById('mwModal')?.remove();groupWorkspaceLive(id)}catch(e){toast(e.message)}};document.querySelectorAll('.remove-member').forEach(b=>b.onclick=async()=>{try{await sbRest(`coach_group_members?group_id=eq.${encodeURIComponent(id)}&athlete_id=eq.${encodeURIComponent(b.dataset.athlete)}`,{method:'DELETE',prefer:'return=minimal'});document.getElementById('mwModal')?.remove();groupWorkspaceLive(id)}catch(e){toast(e.message)}});messageGroup.onclick=()=>{document.getElementById('mwModal')?.remove();messagesPage(id)};document.getElementById('editGroup').onclick=()=>editCoachGroup(g);document.getElementById('archiveGroup').onclick=async()=>{const button=document.getElementById('archiveGroup');if(button.disabled)return;button.disabled=true;try{if(await archiveCoachGroup(id,g.name)){document.getElementById('mwModal')?.remove();teamsPage();toast('Group removed. Past results are kept.')}}catch(e){const status=document.getElementById('groupArchiveStatus');if(status)status.textContent=e.message;toast(e.message)}finally{if(button.isConnected)button.disabled=false}};}catch(e){toast(e.message)}
}
async function programsPage(){
  if(experience==='performance')return mwTrackPage();
  pageBase('My Program','Build, upload, save and manage your own coaching program in the MW workspace.',`<div style="display:flex;justify-content:flex-end;gap:10px;flex-wrap:wrap;margin-bottom:14px"><button class="back" id="uploadProgram">Upload PDF / Word / Excel</button><button class="action" id="newProgram">+ Create Program</button><button class="back" id="scanProgram">Scan a Workout Photo</button></div><div id="programLive" class="list"><div class="tile">Loading programs…</div></div>`);
  document.getElementById('newProgram').onclick=()=>programEditor();document.getElementById('scanProgram').onclick=()=>programEditor(null,false,'photo');document.getElementById('uploadProgram').onclick=()=>programEditor(null,true);const wrap=document.getElementById('programLive');
  try{const rows=await sbRest('coach_programs?select=id,name,program_type,status,content,updated_at&status=neq.archived&order=updated_at.desc')||[];await MWCoachPrograms.list(wrap,rows,customProgramDeps(),programEditor);}catch(e){wrap.innerHTML=`<div class="tile">${escapeHtml(e.message)}</div>`}
}
function customProgramDeps(){return {token:mwSessionToken,timeZone:mwClientTimeZone,roster:fetchCoachRoster,rest:sbRest,modal:mwModal,date:mwLocalIsoDate,toast,bind:bindPageNavigation,programs:programsPage};}
function readFileBase64(file){return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result||'').split(',')[1]||'');r.onerror=()=>reject(new Error('Could not read that file.'));r.readAsDataURL(file)})}
async function prepareCoachWorkoutPhoto(file){
  if(!file)throw Error('Choose a photo first.');
  if(file.size>25*1024*1024)throw Error('Choose a photo smaller than 25 MB.');
  const url=URL.createObjectURL(file);
  try{
    const picture=await new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=()=>reject(Error('This photo format could not be opened. Choose JPG, PNG or WebP; export HEIC as JPG if needed.'));image.src=url;});
    if(!picture.naturalWidth||!picture.naturalHeight||picture.naturalWidth*picture.naturalHeight>100000000)throw Error('Choose a smaller photo of the workout sheet.');
    const scale=Math.min(1,2200/Math.max(picture.naturalWidth,picture.naturalHeight)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(picture.naturalWidth*scale));canvas.height=Math.max(1,Math.round(picture.naturalHeight*scale));const context=canvas.getContext('2d');if(!context)throw Error('Photo preview is unavailable on this device. Try Paste or Type Program.');context.fillStyle='#fff';context.fillRect(0,0,canvas.width,canvas.height);context.drawImage(picture,0,0,canvas.width,canvas.height);
    let dataUrl=canvas.toDataURL('image/jpeg',.88);if(dataUrl.length>3.8*1024*1024)dataUrl=canvas.toDataURL('image/jpeg',.7);if(dataUrl.length>3.8*1024*1024)throw Error('This photo is too large. Photograph a smaller section.');
    return {fileName:file.name.replace(/\.[^.]+$/,'')+'.jpg',mimeType:'image/jpeg',dataBase64:dataUrl.split(',')[1],dataUrl};
  }finally{URL.revokeObjectURL(url);}
}
async function selectCoachWorkoutPhoto(modal,file){
  const state=modal.querySelector('#cpImportState'),preview=modal.querySelector('#cpPhotoPreview'),button=modal.querySelector('#scanCP'),selection=String(Number(modal.dataset.photoSelection||0)+1);modal.dataset.photoSelection=selection;modal.mwPhoto=null;preview.hidden=true;button.disabled=true;state.textContent='Preparing your photo…';
  try{const photo=await prepareCoachWorkoutPhoto(file);if(!modal.isConnected||modal.dataset.photoSelection!==selection)return;modal.mwPhoto=photo;preview.src=photo.dataUrl;preview.hidden=false;button.disabled=false;state.textContent='Photo ready. Check that the whole sheet is readable, then tap Scan & Preview.';}catch(e){if(modal.dataset.photoSelection===selection)state.textContent=e.message;}
}
async function importCoachProgramFile(modal,isPhoto=false){
  if(modal.dataset.importing==='true')return;
  const file=modal.querySelector('#cpFile')?.files?.[0],btn=modal.querySelector(isPhoto?'#scanCP':'#importCP'),state=modal.querySelector('#cpImportState');
  if(isPhoto&&!modal.mwPhoto){state.textContent='Take or choose a photo first.';return;}
  if(!isPhoto&&!file)return toast('Choose a PDF, Word, Excel, CSV, or TXT file first.');if(!isPhoto&&file.size>3*1024*1024)return toast('Keep the program file under 3 MB.');
  const revision=modal.mwCustom.revision,photoSelection=modal.dataset.photoSelection,labels=btn.textContent;modal.dataset.importing='true';btn.disabled=true;btn.textContent=isPhoto?'Scanning Photo…':'Building Preview…';state.textContent=isPhoto?'MW is reading your workout sheet. You will review it before saving.':'MW is reading your program. You will review it before saving.';
  try{
    if(isPhoto&&window.MWAISharing&&!await window.MWAISharing.ensure(mwSessionToken())){state.textContent='Photo scanning is off. Your workouts are kept; you can paste or type your program.';return;}if(!modal.isConnected)return;if(isPhoto&&modal.dataset.photoSelection!==photoSelection)throw Error('A different photo was selected. Tap Scan & Preview again to read the new photo.');
    const payload=isPhoto?{fileName:modal.mwPhoto.fileName,mimeType:modal.mwPhoto.mimeType,dataBase64:modal.mwPhoto.dataBase64}:{fileName:file.name,mimeType:file.type,dataBase64:await readFileBase64(file)},r=await fetch('/api/coach/program-import',{method:'POST',headers:{Authorization:`Bearer ${mwSessionToken()}`,'Content-Type':'application/json'},body:JSON.stringify(payload)}),d=await r.json().catch(()=>({}));
    if(!r.ok)throw new Error(d.error||'Program import failed.');if(!modal.isConnected)return;if(isPhoto&&modal.dataset.photoSelection!==photoSelection)throw Error('A different photo was selected. Tap Scan & Preview again to read the new photo.');if(modal.mwCustom.revision!==revision)throw Error('Your workouts changed while MW was reading the sheet. Your edits are kept. Scan or upload again when you are ready to replace them.');
    if(!modal.querySelector('#cpName').value.trim())modal.querySelector('#cpName').value=d.suggestedName||payload.fileName;modal.querySelector('#cpType').value=d.suggestedType||'track';modal.querySelector('#cpContent').value=d.programText||'';modal.querySelector('#cpContent').dispatchEvent(new Event('input',{bubbles:true}));if(Array.isArray(d.sessions)&&d.structured)modal.mwCustom.loadImported(d.sessions,d.photo?'photo':'template');else modal.querySelector('[data-build]')?.click();modal.dataset.sourceFile=payload.fileName;modal.mwCustom.selectEntry('review');state.innerHTML=`<b>✓ ${isPhoto?'Photo scanned.':'Program preview ready.'}</b><br>Check the weekly preview below. Answer any highlighted questions, then review and assign.${d.warning?`<br><small>${escapeHtml(d.warning)}</small>`:''}`;
  }catch(e){state.innerHTML=`<b>${isPhoto?'Scan failed.':'Import failed.'}</b><br>${escapeHtml(e.message)}`}finally{modal.dataset.importing='false';btn.disabled=false;btn.textContent=labels}
}
async function programEditor(id=null,openUploader=false,entryMode=null){
  let row=null;if(id){try{row=(await sbRest(`coach_programs?select=*&id=eq.${encodeURIComponent(id)}&limit=1`))?.[0]}catch(e){return toast(e.message)}}const content=row?.content||{};
  const modal=mwModal(row?'Edit Program':'New Program',`<div class="form"><div class="tile mwProgramEntry"><h3>Add your program</h3><p>No file needed. Enter your workouts here, or paste a program you already have.</p><div class="mwProgramEntryActions"><button type="button" class="back" data-entry="manual">Build Day by Day</button><button type="button" class="back" data-entry="paste">Paste or Type Program</button><button type="button" class="back" data-entry="upload">Upload a File</button><button type="button" class="back" data-entry="photo">Scan a Workout Photo</button></div></div><div class="tile" id="cpUploadPanel" hidden><h3>Import Existing Program</h3><p>Upload PDF, Word (.docx), Excel, CSV or TXT. MW will organize your program into a weekly preview. Check each day and answer any questions before saving or assigning.</p><input id="cpFile" type="file" accept=".pdf,.docx,.xlsx,.xls,.csv,.txt,text/plain,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"><button class="back" id="importCP" type="button" style="margin-top:10px">UPLOAD & PREVIEW</button></div><div class="tile" id="cpPhotoPanel" hidden><h3>Scan a Workout Sheet</h3><p>Take or choose a clear photo of a printed or handwritten sheet. Include the whole page and avoid shadows. Scanning sends the photo to OpenAI when your AI sharing setting is enabled. Your preview replaces the workout days in this editor; nothing is assigned until you review and save.</p><div class="mwProgramEntryActions"><button type="button" class="back" id="cpTakePhoto">Take Photo</button><button type="button" class="back" id="cpChoosePhoto">Choose Photo</button></div><input type="file" id="cpCamera" accept="image/jpeg,image/png,image/webp" capture="environment" hidden><input type="file" id="cpPhoto" accept="image/jpeg,image/png,image/webp" hidden><img id="cpPhotoPreview" alt="Your selected workout sheet" hidden><button type="button" class="action" id="scanCP" disabled>SCAN & PREVIEW</button></div><div id="cpImportState" style="margin-top:10px;color:#adbdc8"></div><label>Name<input id="cpName" value="${escapeHtml(row?.name||'')}"></label><label>Type<select id="cpType"><option value="track">Track</option><option value="strength">Strength</option><option value="combined">Combined</option></select></label><label>Status<select id="cpStatus"><option value="draft">Draft</option><option value="active">Active</option><option value="archived">Archived</option></select></label><label>Program Content<textarea id="cpContent" rows="14" placeholder="Week / Day / Session structure…">${escapeHtml(content.text||'')}</textarea></label><div class="tile"><b>Coach Review Required</b><p>MW never silently changes your prescription. Verify all workouts before making the program active.</p></div><button class="action" id="saveCP">Save Program</button></div>`);
  modal.dataset.sourceFile=content.source_file||'';modal.querySelector('#cpType').value=row?.program_type||'track';modal.querySelector('#cpStatus').value=row?.status||'draft';modal.querySelector('#importCP').onclick=()=>importCoachProgramFile(modal);if(openUploader)setTimeout(()=>modal.querySelector('#cpFile')?.click(),80);
  window.MWCoachPrograms.enhance(modal,row,customProgramDeps());
  modal.querySelector('#cpTakePhoto').onclick=()=>modal.querySelector('#cpCamera').click();modal.querySelector('#cpChoosePhoto').onclick=()=>modal.querySelector('#cpPhoto').click();for(const id of ['cpCamera','cpPhoto'])modal.querySelector('#'+id).onchange=ev=>{const file=ev.target.files?.[0];if(file)selectCoachWorkoutPhoto(modal,file);};modal.querySelector('#scanCP').onclick=()=>importCoachProgramFile(modal,true);
  modal.mwCustom.selectEntry(entryMode||(openUploader?'upload':row?(content.entry_mode||'review'):'manual'));
  let saving=false;
  modal.mwCustom.save=async(assignAfter=false)=>{
    if(saving)return false;if(modal.dataset.importing==='true'){modal.mwCustom.message('Wait for the scan or upload to finish before saving.');return false;}
    const errors=modal.mwCustom.validate(assignAfter);if(errors.length){modal.mwCustom.message(errors.slice(0,3).join(' ')+(errors.length>3?' '+(errors.length-3)+' more review items remain.':''));return false;}
    const name=modal.querySelector('#cpName').value.trim(),sourceText=modal.querySelector('#cpContent').value,text=modal.dataset.entryMode==='manual'||!sourceText.trim()?window.MWCoachProgram.serialize(modal.mwCustom.sessions):sourceText;
    if(!name||!text.trim()){modal.mwCustom.message(!name?'Program name required.':'Add a workout day or paste your program.');return false;}
    const buttons=[modal.querySelector('#saveCP'),modal.querySelector('[data-save-assign]')],labels=buttons.map(b=>b.textContent);saving=true;buttons.forEach(b=>{b.disabled=true;b.textContent='SAVING…';});modal.mwCustom.message('Saving your program'+(assignAfter?' before assignment…':'…'));
    try{
      const u=await mwCurrentUser();if(!u?.id)throw Error('Sign in again to save this program.');
      const body={coach_user_id:u.id,name,program_type:modal.querySelector('#cpType').value,status:assignAfter?'active':modal.querySelector('#cpStatus').value,content:{text,entry_mode:modal.dataset.entryMode==='manual'?'manual':'text',updated_from:`MW Coach V${MW_APP_VERSION}`,source_file:modal.dataset.sourceFile||null,review_required:!modal.mwCustom.reviewed,reviewed:modal.mwCustom.reviewed,revision:modal.mwCustom.revision,sessions:modal.mwCustom.sessions,schema_version:1}};
      const rows=id?await sbRest(`coach_programs?id=eq.${encodeURIComponent(id)}`,{method:'PATCH',body}):await sbRest('coach_programs',{method:'POST',body});const saved=rows?.[0];if(!saved?.id)throw Error('The saved program could not be confirmed. Please retry.');
      await logCoachAction(id?'program_updated':'program_created','coach_program',saved.id,{name:body.name,source_file:body.content.source_file});
      modal.remove();if(assignAfter)await window.MWCoachPrograms.assignment(saved,customProgramDeps());else{programsPage();toast('Program synced');}return true;
    }catch(e){modal.mwCustom.message(e.message||'Program save failed. Please retry.');return false;}
    finally{saving=false;buttons.forEach((b,i)=>{b.disabled=false;b.textContent=labels[i];});}
  };
  modal.querySelector('#saveCP').onclick=()=>modal.mwCustom.save(false);
}
const MW_SCHOOL_CONSTRAINT_TYPES=new Set(['school_break','exam_week','holiday','facility_closure','travel']);
function coachConstraintLabel(type){return ({school_break:'School Break',exam_week:'Exam Week',holiday:'Holiday',facility_closure:'Facility Closure',travel:'Travel / School Trip'})[type]||'Schedule Constraint'}
function coachConstraintImpactLabel(impact){return ({no_practice:'No Practice',reduced_load:'Reduced Load',awareness_only:'Awareness Only',normal:'Normal Schedule'})[impact]||'Awareness Only'}
function coachAthleteAvailabilityType(type){return ({school_break:'School Break',exam_week:'Exam Week',work:'Work',travel:'Travel',holiday:'Holiday',appointment:'Appointment',unavailable:'Unavailable',other:'Other'})[type]||'Availability'}
function coachAthleteAvailabilityImpact(impact){return ({unavailable:'Unavailable',reduced_load:'Reduced Load',awareness_only:'Awareness Only'})[impact]||'Awareness Only'}
function coachAthleteAvailabilityStatus(status){return ({pending:'Pending Review',approved:'Approved',declined:'Declined',needs_discussion:'Needs Discussion'})[status]||String(status||'pending').replaceAll('_',' ')}
async function coachScheduleRpc(name,args={}){return await sbRest('rpc/'+name,{method:'POST',body:args||{}})}
async function hydrateCoachAthleteAvailability(){
  const wrap=document.getElementById('athleteAvailabilityReports');if(!wrap)return;
  try{
    const rows=await coachScheduleRpc('mw_coach_athlete_schedule_reports',{}),items=Array.isArray(rows)?rows:[];
    wrap.innerHTML=items.length?items.map(r=>`<div class="row athlete-availability-row">
      <span><b>${escapeHtml(r.athleteName||'Athlete')} · ${escapeHtml(r.title)}</b><br><small>${escapeHtml(coachAthleteAvailabilityType(r.type))} · ${escapeHtml(String(r.startsOn||''))}${r.endsOn&&r.endsOn!==r.startsOn?' → '+escapeHtml(String(r.endsOn)):''} · ${escapeHtml(coachAthleteAvailabilityImpact(r.impact))}</small>${r.notes?`<br><small>${escapeHtml(r.notes)}</small>`:''}${r.coachNote?`<br><small><b>Coach note:</b> ${escapeHtml(r.coachNote)}</small>`:''}</span>
      <button class="${r.reviewStatus==='pending'||r.reviewStatus==='needs_discussion'?'action':'back'} athlete-availability-review" data-id="${escapeHtml(r.id)}">${escapeHtml(coachAthleteAvailabilityStatus(r.reviewStatus))}</button>
    </div>`).join(''):'<div class="tile"><h3>No athlete conflicts waiting</h3><p>When a coach-managed athlete reports exams, travel, work, appointments, or unavailable dates, they will appear here.</p></div>';
    wrap.querySelectorAll('.athlete-availability-review').forEach(b=>b.onclick=()=>{const r=items.find(x=>String(x.id)===String(b.dataset.id));if(r)coachAvailabilityReviewModal(r)});
  }catch(e){wrap.innerHTML=`<div class="tile"><h3>Availability reports unavailable</h3><p>${escapeHtml(e.message)}</p></div>`}
}
function coachAvailabilityReviewModal(report){
  const modal=mwModal('Athlete Availability Review',`<div class="tile"><span class="status-kicker">${experience==='core'?'MANUAL AVAILABILITY REVIEW':'SMART SCHEDULING INPUT'}</span><h3>${escapeHtml(report.athleteName||'Athlete')} · ${escapeHtml(report.title)}</h3><p>${escapeHtml(coachAthleteAvailabilityType(report.type))} · ${escapeHtml(String(report.startsOn||''))}${report.endsOn&&report.endsOn!==report.startsOn?' → '+escapeHtml(String(report.endsOn)):''}</p><p><b>Training impact:</b> ${escapeHtml(coachAthleteAvailabilityImpact(report.impact))}</p>${report.notes?`<p>${escapeHtml(report.notes)}</p>`:''}</div><div class="form" style="margin-top:12px"><label>Coach Note<textarea id="availabilityCoachNote" rows="3" placeholder="Optional note to the athlete">${escapeHtml(report.coachNote||'')}</textarea></label><div class="availability-review-actions"><button class="action" data-availability-decision="approved">Approve</button><button class="back" data-availability-decision="needs_discussion">Needs Discussion</button><button class="back" data-availability-decision="declined">Keep Current Schedule</button></div><div id="availabilityReviewState"></div></div>`);
  modal.querySelectorAll('[data-availability-decision]').forEach(btn=>btn.onclick=async()=>{const state=modal.querySelector('#availabilityReviewState'),decision=btn.dataset.availabilityDecision;modal.querySelectorAll('[data-availability-decision]').forEach(x=>x.disabled=true);if(state)state.textContent='Saving review…';try{await coachScheduleRpc('mw_coach_review_schedule_report',{p_constraint_id:report.id,p_decision:decision,p_note:modal.querySelector('#availabilityCoachNote').value.trim()});modal.remove();toast('Athlete availability reviewed');await hydrateNotificationBadge();calendarPage()}catch(e){if(state)state.textContent=e.message;modal.querySelectorAll('[data-availability-decision]').forEach(x=>x.disabled=false)}});
}
function localDateValue(value){if(!value)return'';const d=new Date(value);if(Number.isNaN(d.getTime()))return'';return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10)}
function coachDateRange(e){const start=new Date(e.starts_at),end=e.ends_at?new Date(e.ends_at):null,s=start.toLocaleDateString();return end&&end.toDateString()!==start.toDateString()?`${s} – ${end.toLocaleDateString()}`:s}
function smartScheduleUnlocked(){return experience==='intelligence'||experience==='performance'}
function smartScheduleTierCopy(){
  if(experience==='performance')return {kicker:'MW SMART SCHEDULING · 41-WEEK INTEGRATION',title:'Protect the program. Plan around real life.',body:'Add school breaks, exam weeks, holidays, travel, and facility closures. MW uses those constraints alongside the 41-week MW Velocity + Strength system so recommendations preserve phase intent and training quality.',badge:'MW 41-WEEK INTEGRATION ACTIVE'};
  return {kicker:'MW SMART SCHEDULING',title:'Plan around real life.',body:'Add school breaks, exam weeks, holidays, travel, and facility closures. Coach Mus and the Season Planner use those constraints when helping you organize your own program.',badge:'COACH INTELLIGENCE ACTIVE'};
}
async function calendarPage(){
  const smart=smartScheduleUnlocked(),tier=smartScheduleTierCopy();
  try{window.MWAccountStorage.session.removeItem('mwCalendarRefreshNeeded')}catch{}
  pageBase('Calendar',smart?'School constraints, practices, meets, and team events in one coaching calendar.':'Practice, meet, testing, and team-event scheduling for Coach Core.',`
    ${smart?`<section class="school-calendar-hero">
      <div><span class="status-kicker">${tier.kicker}</span><h2>${tier.title}</h2><p>${tier.body}</p><span class="smart-schedule-badge">${tier.badge}</span></div>
      <button class="action" id="addSchoolConstraint">+ Add School Constraint</button>
    </section>
    <div class="panel-grid school-calendar-summary" style="margin-top:14px">
      <div class="tile"><h3>No Practice</h3><b id="noPracticeCount">—</b><p>Dates MW should keep clear.</p></div>
      <div class="tile"><h3>Reduced Load</h3><b id="reducedLoadCount">—</b><p>Exam or high-stress periods.</p></div>
    </div>
    <section class="section" style="margin-top:14px">
      <div class="section-head"><div><span class="status-kicker">SCHOOL & AVAILABILITY</span><h2>Smart Schedule Constraints</h2></div><button class="link-btn" id="addSchoolConstraint2">+ Add</button></div>
      <div class="list" id="schoolConstraintList" style="padding:14px"><div class="tile">Loading school calendar…</div></div>
    </section>`:`<section class="school-calendar-locked">
      <div><span class="status-kicker">COACH CORE CALENDAR</span><h2>Your team schedule stays simple.</h2><p>Add practices, meets, testing, and other team events below. School breaks, exam-week load awareness, and smart schedule intelligence unlock with Coach Intelligence and Coach Velocity.</p></div>
      <button class="back" data-page="account">View Membership</button>
    </section>`}
    <section class="section athlete-availability-section" style="margin-top:14px">
      <div class="section-head"><div><span class="status-kicker">${experience==='core'?'ATHLETE AVAILABILITY':'SMART SCHEDULING INPUT'}</span><h2>Athlete Availability Reports</h2><p class="status-subcopy">${experience==='core'?'Review athlete conflicts manually. Coach Core does not apply AI schedule adaptation.':'Athlete conflicts feed your scheduling context; you still approve every official change.'}</p></div></div>
      <div class="list" id="athleteAvailabilityReports" style="padding:14px"><div class="tile">Loading athlete availability…</div></div>
    </section>
    <section class="section" style="margin-top:14px">
      <div class="section-head"><div><span class="status-kicker">TEAM SCHEDULE</span><h2>Practices, Meets & Testing</h2></div><button class="link-btn" id="addCalendar">+ Add Event</button></div>
      <div class="list" id="calLive" style="padding:14px"><div class="tile">Loading team events…</div></div>
    </section>`);
  if(smart){
    const openConstraint=()=>schoolConstraintModal();
    document.getElementById('addSchoolConstraint').onclick=openConstraint;
    document.getElementById('addSchoolConstraint2').onclick=openConstraint;
  }
  document.getElementById('addCalendar').onclick=()=>calendarEventModal();
  bindPageNavigation(app);
  hydrateCoachAthleteAvailability();
  try{
    const rows=await sbRest('coach_calendar_events?select=id,title,event_type,starts_at,ends_at,location,notes,registration_status,training_impact&order=starts_at.asc')||[];
    const constraints=rows.filter(e=>MW_SCHOOL_CONSTRAINT_TYPES.has(e.event_type)),events=rows.filter(e=>!MW_SCHOOL_CONSTRAINT_TYPES.has(e.event_type));
    if(smart){
      document.getElementById('noPracticeCount').textContent=constraints.filter(e=>e.training_impact==='no_practice').length;
      document.getElementById('reducedLoadCount').textContent=constraints.filter(e=>e.training_impact==='reduced_load').length;
      const list=document.getElementById('schoolConstraintList');
      list.innerHTML=constraints.map(e=>`<div class="row school-constraint-row"><span><b>${escapeHtml(e.title)}</b><br><small>${escapeHtml(coachConstraintLabel(e.event_type))} · ${escapeHtml(coachDateRange(e))} · <strong>${escapeHtml(coachConstraintImpactLabel(e.training_impact))}</strong></small>${e.notes?`<br><small>${escapeHtml(e.notes)}</small>`:''}</span><button class="action constraint-live" data-id="${e.id}">Edit</button></div>`).join('')||'<div class="tile"><h3>No school constraints yet</h3><p>Add exam weeks, school breaks, holidays, travel, or facility closures here.</p></div>';
      list.querySelectorAll('.constraint-live').forEach(b=>b.onclick=()=>schoolConstraintModal(b.dataset.id));
    }
    calLive.innerHTML=events.map(e=>`<div class="row"><span><b>${escapeHtml(e.title)}</b><br><small>${escapeHtml(e.event_type||'event')} · ${new Date(e.starts_at).toLocaleString()}${e.location?' · '+escapeHtml(e.location):''}</small></span><button class="action cal-live" data-id="${e.id}">Open</button></div>`).join('')||'<div class="tile">No practices, meets, or testing events scheduled yet.</div>';
    calLive.querySelectorAll('.cal-live').forEach(b=>b.onclick=()=>calendarEventModal(b.dataset.id));
  }catch(e){
    const list=document.getElementById('schoolConstraintList');if(list)list.innerHTML=`<div class="tile">${escapeHtml(e.message)}</div>`;
    calLive.innerHTML=`<div class="tile">${escapeHtml(e.message)}</div>`;
  }
}
async function schoolConstraintModal(id=null){
  if(!smartScheduleUnlocked()){
    toast('Smart Schedule Constraints require Coach Intelligence or Coach Velocity.');
    return;
  }
  let row=null;if(id)row=(await sbRest(`coach_calendar_events?select=*&id=eq.${encodeURIComponent(id)}&limit=1`))?.[0];
  const start=localDateValue(row?.starts_at),end=localDateValue(row?.ends_at||row?.starts_at),performance=experience==='performance';
  const modal=mwModal(row?'Edit School Constraint':'Add School Constraint',`<div class="form">
    <label>What is happening?<select id="scType"><option value="school_break">School Break</option><option value="exam_week">Exam Week</option><option value="holiday">Holiday</option><option value="facility_closure">Facility Closure</option><option value="travel">Travel / School Trip</option></select></label>
    <label>Name<input id="scTitle" maxlength="120" placeholder="Example: Fall Break" value="${escapeHtml(row?.title||'')}"></label>
    <div class="form-grid"><label>Start Date<input id="scStart" type="date" value="${start}"></label><label>End Date<input id="scEnd" type="date" value="${end}"></label></div>
    <label>Training Impact<select id="scImpact"><option value="no_practice">No Practice — keep these dates clear</option><option value="reduced_load">Reduced Load — lighter / simplified schedule</option><option value="awareness_only">Awareness Only — coach decides day by day</option></select></label>
    <label>Coach Notes<textarea id="scNotes" rows="3" placeholder="Optional details for Coach Mus and season planning">${escapeHtml(row?.notes||'')}</textarea></label>
    <div class="tile"><b>${performance?'Coach Velocity Integration':'Coach Intelligence Integration'}</b><p>${performance?'MW considers this constraint alongside the synchronized 41-week sprint + strength progression. Recommendations protect the current phase and training quality without silently changing the official program.':'Coach Mus and the Season Planner consider this constraint when helping organize your program. MW recommends around the conflict without silently changing your official schedule.'}</p></div>
    <button class="action" id="saveSC">Save School Calendar</button>
    ${row?'<button class="back" id="deleteSC" type="button">Delete Constraint</button>':''}
  </div>`);
  modal.querySelector('#scType').value=MW_SCHOOL_CONSTRAINT_TYPES.has(row?.event_type)?row.event_type:'school_break';
  modal.querySelector('#scImpact').value=['no_practice','reduced_load','awareness_only'].includes(row?.training_impact)?row.training_impact:'no_practice';
  modal.querySelector('#saveSC').onclick=async()=>{
    const title=modal.querySelector('#scTitle').value.trim(),startDate=modal.querySelector('#scStart').value,endDate=modal.querySelector('#scEnd').value||startDate;
    if(!title||!startDate)return toast('Name and start date are required');if(endDate<startDate)return toast('End date cannot be before start date');
    const u=await mwCurrentUser(),body={coach_user_id:u.id,title,event_type:modal.querySelector('#scType').value,starts_at:new Date(startDate+'T00:00:00').toISOString(),ends_at:new Date(endDate+'T23:59:59').toISOString(),location:null,notes:modal.querySelector('#scNotes').value.trim()||null,registration_status:null,training_impact:modal.querySelector('#scImpact').value};
    try{const d=id?await sbRest(`coach_calendar_events?id=eq.${encodeURIComponent(id)}`,{method:'PATCH',body}):await sbRest('coach_calendar_events',{method:'POST',body});await logCoachAction(id?'school_calendar_updated':'school_calendar_created','calendar_event',d?.[0]?.id||id,{title:body.title,type:body.event_type,impact:body.training_impact,start:startDate,end:endDate,tier:experience});modal.remove();calendarPage();toast('School calendar saved')}catch(e){toast(e.message)}
  };
  const del=modal.querySelector('#deleteSC');if(del)del.onclick=async()=>{if(!confirm('Delete this school calendar constraint?'))return;try{await sbRest(`coach_calendar_events?id=eq.${encodeURIComponent(id)}`,{method:'DELETE'});modal.remove();calendarPage();toast('Constraint deleted')}catch(e){toast(e.message)}};
}
async function calendarEventModal(id=null){
  let row=null;
  if(id)row=(await sbRest(`coach_calendar_events?select=*&id=eq.${encodeURIComponent(id)}&limit=1`))?.[0];
  const local=row?.starts_at?new Date(new Date(row.starts_at).getTime()-new Date(row.starts_at).getTimezoneOffset()*60000).toISOString().slice(0,16):'';
  const smart=smartScheduleUnlocked();
  const modal=mwModal(row?'Edit Event':'Add Event',`<div class="form">
    <label>Title<input id="ceTitle" value="${escapeHtml(row?.title||'')}"></label>
    <label>Type<select id="ceType"><option value="practice">Practice</option><option value="meet">Meet</option><option value="testing">Testing</option><option value="other">Other</option></select></label>
    <label>Date / Time<input id="ceStart" type="datetime-local" value="${local}"></label>
    <label>Location<input id="ceLoc" value="${escapeHtml(row?.location||'')}"></label>
    ${smart?`<div id="ceMeetIntelligence" class="tile" style="display:none">
      <span class="status-kicker">${experience==='performance'?'MW SEASON INTELLIGENCE ENGINE':'SEASON INTELLIGENCE INSIGHTS'}</span>
      <h3>Meet Importance</h3>
      <p>${experience==='performance'?'Meet priority becomes an input to taper/load decisions. A does not mean MW blindly tapers—the primary championship remains the anchor.':'Meet priority helps MW explain calendar pressure and readiness around your own program. It does not generate MW programming.'}</p>
      <div class="form-grid">
        <label>Priority<select id="cePriority"><option value="">Not classified</option><option value="A">A — Championship / Primary</option><option value="B">B — Important / Preparatory</option><option value="C">C — Training / Development</option></select></label>
        <label>Qualification Stage<select id="ceQualification"><option value="">Not specified</option><option value="regular">Regular Meet</option><option value="conference">Conference</option><option value="district">District</option><option value="sectional">Sectional</option><option value="regional">Regional</option><option value="state">State</option><option value="national">National</option><option value="junior_olympics">Junior Olympics</option><option value="ncaa_championship">NCAA Championship</option><option value="professional_championship">Professional Championship</option><option value="other">Other</option></select></label>
      </div>
      <label style="display:flex;gap:8px;align-items:center"><input id="cePrimaryTarget" type="checkbox" style="width:auto"> Primary championship / season target</label>
    </div>`:''}
    <label>Notes<textarea id="ceNotes" rows="3">${escapeHtml(row?.notes||'')}</textarea></label>
    <button class="action" id="saveCE">Save Event</button>
  </div>`);
  const type=modal.querySelector('#ceType'),meetBox=modal.querySelector('#ceMeetIntelligence');
  type.value=['practice','meet','testing','other'].includes(row?.event_type)?row.event_type:'practice';
  if(modal.querySelector('#cePriority'))modal.querySelector('#cePriority').value=row?.meet_priority||'';
  if(modal.querySelector('#ceQualification'))modal.querySelector('#ceQualification').value=row?.qualification_stage||'';
  if(modal.querySelector('#cePrimaryTarget'))modal.querySelector('#cePrimaryTarget').checked=!!row?.is_primary_target;
  const syncMeetFields=()=>{if(meetBox)meetBox.style.display=type.value==='meet'?'block':'none'};
  type.onchange=syncMeetFields;syncMeetFields();

  modal.querySelector('#saveCE').onclick=async()=>{
    const title=modal.querySelector('#ceTitle').value.trim(),startValue=modal.querySelector('#ceStart').value;
    if(!title||!startValue)return toast('Title and date required');
    const u=await mwCurrentUser(),eventType=type.value;
    const body={
      coach_user_id:u.id,title,event_type:eventType,starts_at:new Date(startValue).toISOString(),ends_at:null,
      location:modal.querySelector('#ceLoc').value.trim()||null,notes:modal.querySelector('#ceNotes').value.trim()||null,
      registration_status:row?.registration_status||null,training_impact:'normal'
    };
    if(smart&&eventType==='meet'){
      body.meet_priority=modal.querySelector('#cePriority')?.value||null;
      body.qualification_stage=modal.querySelector('#ceQualification')?.value||null;
      body.is_primary_target=!!modal.querySelector('#cePrimaryTarget')?.checked;
    }else if(smart){
      body.meet_priority=null;body.qualification_stage=null;body.is_primary_target=false;
    }
    try{
      if(smart&&eventType==='meet'&&body.is_primary_target){
        const existingId=id?String(id):'';
        let path='coach_calendar_events?event_type=eq.meet&is_primary_target=eq.true';
        if(existingId)path+='&id=neq.'+encodeURIComponent(existingId);
        await sbRest(path,{method:'PATCH',body:{is_primary_target:false}});
      }
      const d=id?await sbRest(`coach_calendar_events?id=eq.${encodeURIComponent(id)}`,{method:'PATCH',body}):await sbRest('coach_calendar_events',{method:'POST',body});
      await logCoachAction(id?'calendar_updated':'calendar_created','calendar_event',d?.[0]?.id||id,{title:body.title,type:body.event_type,meetPriority:body.meet_priority||null,primaryTarget:!!body.is_primary_target});
      modal.remove();calendarPage();
    }catch(e){toast(e.message)}
  };
}
async function meetsPage(){pageBase('Meets','Meet schedule pulled from your live MW calendar.',`<div id="meetLive" class="list"><div class="tile">Loading meets…</div></div><button class="action" id="newMeet" style="margin-top:14px">+ Add Meet</button>`);newMeet.onclick=()=>calendarEventModal();try{const fields=smartScheduleUnlocked()?'id,title,starts_at,location,registration_status,notes,meet_priority,is_primary_target,qualification_stage':'id,title,starts_at,location,registration_status,notes';const rows=await sbRest(`coach_calendar_events?select=${fields}&event_type=eq.meet&order=starts_at.asc`)||[];meetLive.innerHTML=rows.map(e=>`<div class="row"><span><b>${escapeHtml(e.title)}${e.is_primary_target?' · PRIMARY TARGET':''}</b><br><small>${new Date(e.starts_at).toLocaleDateString()} · ${escapeHtml(e.location||'Location TBD')}${e.meet_priority?' · '+escapeHtml(e.meet_priority)+' meet':''}${e.qualification_stage?' · '+escapeHtml(String(e.qualification_stage).replaceAll('_',' ')):''}</small></span><span><span class="status">${escapeHtml(e.registration_status||'Planned')}</span><button class="back meet-edit" data-id="${e.id}" style="margin-left:8px">Edit</button></span></div>`).join('')||'<div class="tile">No meets scheduled yet.</div>';meetLive.querySelectorAll('.meet-edit').forEach(b=>b.onclick=()=>calendarEventModal(b.dataset.id))}catch(e){meetLive.innerHTML=`<div class="tile">${escapeHtml(e.message)}</div>`}}
async function messagesPage(preselectGroup=null){
  if(window.__mwCoachMessagePoll){clearInterval(window.__mwCoachMessagePoll);window.__mwCoachMessagePoll=null}
  pageBase('Messages','Talk to athletes without digging through separate communication tools.',`
    <div class="mw-message-head"><div><span class="status-kicker">COACH COMMUNICATION</span><h2>Conversations</h2></div><button class="back" id="mwAnnouncementShortcut" type="button">+ Announcement</button></div>
    <div class="mw-msg-tabs"><button class="back active" id="mwDirectTab" type="button">ATHLETES</button><button class="back" id="mwAnnouncementTab" type="button">ANNOUNCEMENTS</button></div>
    <div id="mwDirectMessages" class="mw-message-layout">
      <section class="mw-conversation-pane">
        <div class="mw-message-search"><span>⌕</span><input id="mwMessageSearch" autocomplete="off" placeholder="Search athlete conversations"></div>
        <div id="mwCoachInbox" class="mw-conversation-list"><div class="tile">Loading conversations…</div></div>
      </section>
      <section class="mw-thread-pane" id="mwCoachThreadPane">
        <div class="mw-thread-empty" id="mwCoachThreadEmpty"><div class="mw-thread-empty-icon">💬</div><h3>Select an athlete</h3><p>Choose a conversation to view the complete coach ↔ athlete message thread.</p></div>
        <div id="mwCoachThread" hidden>
          <div class="mw-thread-head"><button class="back mw-thread-mobile-back" id="mwCoachThreadBack" type="button">← Messages</button><div><h3 id="mwCoachThreadName">Athlete</h3><small id="mwCoachThreadStatus">MW Athlete</small></div></div>
          <div id="mwCoachThreadList" class="mw-thread-list"></div>
          <div class="mw-thread-compose"><textarea id="mwCoachThreadText" rows="2" placeholder="Message athlete…"></textarea><button class="action" id="mwCoachThreadSend" type="button">Send</button></div>
          <div id="mwCoachThreadState" class="mw-thread-state"></div>
        </div>
      </section>
    </div>
    <div id="mwAnnouncementMessages" hidden>
      <div class="form mw-announcement-compose"><label>Audience<select id="msgAudience"><option value="all_assigned">All Assigned Athletes</option><option value="group">Group</option></select></label><label id="msgTargetWrap" style="display:none">Group<select id="msgTarget"></select></label><label>Announcement<textarea id="msgText" rows="4" placeholder="Team or group announcement…"></textarea></label><button class="action" id="sendMsg">Send Announcement</button></div>
      <div class="list" id="msgHistory" style="margin-top:16px"><div class="tile">Loading announcements…</div></div>
    </div>`);

  let groups=[],roster=[],coachMessages=[],athleteReplies=[],selectedAthleteId=null,activeMode=preselectGroup?'announcements':'direct';
  const directWrap=document.getElementById('mwDirectMessages'),announceWrap=document.getElementById('mwAnnouncementMessages'),directTab=document.getElementById('mwDirectTab'),announceTab=document.getElementById('mwAnnouncementTab');
  const esc=escapeHtml;
  const initials=name=>String(name||'A').split(/\s+/).filter(Boolean).slice(0,2).map(x=>x[0]?.toUpperCase()).join('')||'A';
  const fmtTime=v=>{if(!v)return '';const d=new Date(v),today=new Date();return d.toDateString()===today.toDateString()?d.toLocaleTimeString([],{hour:'numeric',minute:'2-digit'}):d.toLocaleDateString([],{month:'short',day:'numeric'})};
  const setMode=mode=>{activeMode=mode;const direct=mode==='direct';directWrap.hidden=!direct;announceWrap.hidden=direct;directTab.classList.toggle('active',direct);announceTab.classList.toggle('active',!direct)};
  directTab.onclick=()=>setMode('direct');announceTab.onclick=()=>setMode('announcements');const announcementShortcut=document.getElementById('mwAnnouncementShortcut');if(announcementShortcut)announcementShortcut.onclick=()=>setMode('announcements');setMode(activeMode);

  try{[groups,roster]=await Promise.all([liveGroups(),fetchCoachRoster().then(d=>d.athletes||[])]);}catch(e){toast(e.message)}

  const syncAnnouncementTarget=()=>{const type=msgAudience.value;msgTargetWrap.style.display=type==='group'?'block':'none';msgTarget.innerHTML=groups.map(g=>`<option value="${g.id}">${esc(g.name)}</option>`).join('');if(preselectGroup&&type==='group')msgTarget.value=preselectGroup};
  msgAudience.onchange=syncAnnouncementTarget;if(preselectGroup){msgAudience.value='group'}syncAnnouncementTarget();

  function directCoachMessagesFor(aid){
    const replies=athleteReplies.filter(r=>r.athlete_id===aid),replyParentIds=new Set(replies.map(r=>r.in_reply_to).filter(Boolean));
    return coachMessages.filter(m=>(m.audience_type==='athlete'&&m.athlete_id===aid)||replyParentIds.has(m.id));
  }
  function mergedThread(aid){
    return [...directCoachMessagesFor(aid).map(x=>({...x,kind:'coach'})),...athleteReplies.filter(r=>r.athlete_id===aid).map(x=>({...x,kind:'athlete'}))].sort((a,b)=>new Date(a.created_at)-new Date(b.created_at));
  }
  function inboxSummary(a){
    const thread=mergedThread(a.id),last=thread[thread.length-1],unread=athleteReplies.filter(r=>r.athlete_id===a.id&&!r.coach_read_at).length;
    return {last,unread};
  }
  function renderInbox(){
    const wrap=document.getElementById('mwCoachInbox'),q=String(document.getElementById('mwMessageSearch')?.value||'').trim().toLowerCase();
    const rows=roster.filter(a=>!q||String(a.name||'').toLowerCase().includes(q)).map(a=>({a,...inboxSummary(a)})).sort((x,y)=>new Date(y.last?.created_at||0)-new Date(x.last?.created_at||0));
    wrap.innerHTML=rows.length?rows.map(({a,last,unread})=>`<button class="mw-conversation-row ${selectedAthleteId===a.id?'active':''}" data-athlete-thread="${esc(a.id)}"><span class="mw-conversation-avatar">${esc(initials(a.name))}</span><span class="mw-conversation-copy"><span class="mw-conversation-top"><b>${esc(a.name||'Athlete')}</b><small>${fmtTime(last?.created_at)}</small></span><span class="mw-conversation-preview">${esc(last?.body||'Start a conversation')}</span></span>${unread?`<span class="mw-unread-dot" title="${unread} unread"></span>`:''}</button>`).join(''):'<div class="tile">No athlete conversations found.</div>';
    wrap.querySelectorAll('[data-athlete-thread]').forEach(b=>b.onclick=()=>openAthleteThread(b.dataset.athleteThread));
  }
  function renderThread(){
    const pane=document.getElementById('mwCoachThread'),empty=document.getElementById('mwCoachThreadEmpty'),aid=selectedAthleteId,a=roster.find(x=>x.id===aid);if(!aid||!a){pane.hidden=true;empty.hidden=false;return}
    empty.hidden=true;pane.hidden=false;document.getElementById('mwCoachThreadName').textContent=a.name||'Athlete';document.getElementById('mwCoachThreadStatus').textContent=a.event||'MW Athlete';
    const rows=mergedThread(aid),wrap=document.getElementById('mwCoachThreadList');wrap.innerHTML=rows.length?rows.map(x=>`<article class="mw-thread-bubble ${x.kind}"><div>${esc(x.body)}</div><small>${x.kind==='coach'?'You':'Athlete'} · ${new Date(x.created_at).toLocaleString()}</small></article>`).join(''):'<div class="mw-thread-empty-inline">No messages yet. Send the first message below.</div>';wrap.scrollTop=wrap.scrollHeight;
  }
  async function markThreadRead(aid){
    const ids=athleteReplies.filter(r=>r.athlete_id===aid&&!r.coach_read_at).map(r=>r.id);if(!ids.length)return;
    try{await sbRest(`athlete_coach_replies?id=in.(${ids.join(',')})`,{method:'PATCH',body:{coach_read_at:new Date().toISOString()},prefer:'return=minimal'});athleteReplies.forEach(r=>{if(ids.includes(r.id))r.coach_read_at=new Date().toISOString()})}catch{}
  }
  async function openAthleteThread(aid){selectedAthleteId=aid;renderInbox();renderThread();await markThreadRead(aid);renderInbox();document.getElementById('mwCoachThreadPane')?.classList.add('thread-open')}
  document.getElementById('mwCoachThreadBack').onclick=()=>document.getElementById('mwCoachThreadPane')?.classList.remove('thread-open');
  document.getElementById('mwMessageSearch').oninput=renderInbox;
  document.getElementById('mwCoachThreadSend').onclick=async()=>{const box=document.getElementById('mwCoachThreadText'),state=document.getElementById('mwCoachThreadState'),body=box.value.trim();if(!selectedAthleteId)return toast('Select an athlete');if(!body)return;const u=await mwCurrentUser(),btn=document.getElementById('mwCoachThreadSend');btn.disabled=true;state.textContent='Sending…';try{const d=await sbRest('coach_messages',{method:'POST',body:{coach_user_id:u.id,audience_type:'athlete',body,group_id:null,athlete_id:selectedAthleteId}});await logCoachAction('message_sent','coach_message',d?.[0]?.id,{audience:'athlete',athlete_id:selectedAthleteId});box.value='';state.textContent='';await loadAll();renderThread()}catch(e){state.textContent=e.message}finally{btn.disabled=false}};

  async function loadAnnouncements(){
    const rows=coachMessages.filter(m=>m.audience_type!=='athlete').sort((a,b)=>new Date(b.created_at)-new Date(a.created_at));
    msgHistory.innerHTML=rows.map(m=>`<div class="row"><span><b>${esc(m.audience_type==='group'?'Group Announcement':'All Assigned Athletes')}</b><br>${esc(m.body)}</span><small>${new Date(m.created_at).toLocaleString()}</small></div>`).join('')||'<div class="tile">No team or group announcements yet.</div>';
  }
  sendMsg.onclick=async()=>{const body=msgText.value.trim();if(!body)return toast('Write an announcement first');const u=await mwCurrentUser(),type=msgAudience.value,payload={coach_user_id:u.id,audience_type:type,body,group_id:type==='group'?msgTarget.value:null,athlete_id:null};try{const d=await sbRest('coach_messages',{method:'POST',body:payload});await logCoachAction('message_sent','coach_message',d?.[0]?.id,{audience:type});msgText.value='';await loadAll();toast('Announcement sent')}catch(e){toast(e.message)}};

  async function loadAll(){
    try{[coachMessages,athleteReplies]=await Promise.all([sbRest('coach_messages?select=id,athlete_id,group_id,audience_type,body,created_at&order=created_at.asc&limit=300'),sbRest('athlete_coach_replies?select=id,athlete_id,coach_user_id,in_reply_to,body,created_at,coach_read_at&order=created_at.asc&limit=300')]);coachMessages=coachMessages||[];athleteReplies=athleteReplies||[];renderInbox();renderThread();loadAnnouncements()}catch(e){document.getElementById('mwCoachInbox').innerHTML=`<div class="tile">${esc(e.message)}</div>`}
  }
  await loadAll();
  window.__mwCoachMessagePoll=setInterval(()=>{if(document.getElementById('mwCoachInbox'))loadAll()},12000);
}

async function activityPage(){pageBase('Activity Log','A real audit trail of coach actions in MW Dynasty.',`<div id="activityLive" class="list"><div class="tile">Loading activity…</div></div>`);try{const rows=await sbRest('coach_activity_log?select=id,action_type,entity_type,detail,created_at&order=created_at.desc&limit=50')||[];activityLive.innerHTML=rows.map(a=>`<div class="row"><span><b>${escapeHtml(a.action_type.replaceAll('_',' '))}</b><br><small>${escapeHtml(a.entity_type||'MW Coach')} ${a.detail?.name?'· '+escapeHtml(a.detail.name):''}</small></span><small>${new Date(a.created_at).toLocaleString()}</small></div>`).join('')||'<div class="tile">Activity will appear as you use the connected coach workspace.</div>'}catch(e){activityLive.innerHTML=`<div class="tile">${escapeHtml(e.message)}</div>`}}
async function taskBoardPage(){pageBase('Coach Task Board','Live priorities generated from athlete performance, program state and training activity.',`<div id="taskLive" class="list"><div class="tile">Analyzing assigned athletes…</div></div>`);try{const [d,p]=await Promise.all([fetchCoachRoster(),fetchCoachPerformance().catch(()=>({athletes:[]}))]),a=d.athletes||[],pm=new Map((p.athletes||[]).map(x=>[x.athlete_id,x])),tasks=[];for(const x of a){const perf=pm.get(x.id);for(const f of (perf?.flags||[]))tasks.push({n:x.name,d:f.message,p:f.level==='attention'?'Review Now':'Watch'});if(!x.last_completed_workout_at)tasks.push({n:x.name,d:'No completed workout is currently recorded. Review training status.',p:'Review'});else{const days=(Date.now()-new Date(x.last_completed_workout_at).getTime())/86400000;if(days>7)tasks.push({n:x.name,d:`Last recorded workout was ${Math.floor(days)} days ago. Check attendance and readiness.`,p:'High'});}if((x.prs||[]).length===0)tasks.push({n:x.name,d:'No PR or trial times are recorded. Add any one full-effort result to start individualized pacing.',p:'Setup'});}taskLive.innerHTML=tasks.map(t=>`<div class="row"><span><b>${escapeHtml(t.n)}</b><br>${escapeHtml(t.d)}</span><span class="status">${t.p}</span></div>`).join('')||'<div class="tile"><h3>No urgent athlete tasks detected</h3><p>No performance review flags, basic data gaps, or inactivity signals are active right now.</p></div>'}catch(e){taskLive.innerHTML=`<div class="tile">${escapeHtml(e.message)}</div>`}}
function mwCoachInsightSummary(roster,performance,repEnabled){
  // Roster and performance are independently fetched. Never mix an unrelated
  // performance numerator with a different roster denominator.
  const assigned=Array.isArray(roster)?roster:[];
  const records=Array.isArray(performance)?performance:[];
  const rosterIds=new Set(assigned.map(a=>String(a.id||'')));
  const recordById=new Map(records.filter(x=>rosterIds.has(String(x.athlete_id||''))).map(x=>[String(x.athlete_id),x]));
  const missingRecords=assigned.filter(a=>!recordById.has(String(a.id))).length;
  const extraRecords=records.filter(x=>!rosterIds.has(String(x.athlete_id||''))).length;
  const athletes=assigned.map(a=>({profile:a,performance:recordById.get(String(a.id))||null}));
  const sprint=repEnabled?athletes.filter(x=>(x.performance?.sprint?.session_count||0)>0):[];
  const strength=athletes.filter(x=>(x.performance?.strength?.session_count||0)>0||(x.performance?.strength?.quick_checkins||[]).length>0);
  const execution=repEnabled?athletes.map(x=>x.performance?.sprint?.latest?.execution_score_pct).filter(Number.isFinite):[];
  const executionMean=execution.length?Math.round(execution.reduce((sum,v)=>sum+v,0)/execution.length*10)/10:null;
  const improvingExecution=repEnabled?athletes.filter(x=>x.performance?.sprint?.trend==='improving').length:0;
  const strengthProgress=athletes.filter(x=>Object.values(x.performance?.strength?.max_progression?.changes||{}).some(y=>Number.isFinite(y?.delta)&&y.delta>0)).length;
  const flags=athletes.flatMap(x=>(x.performance?.flags||[]).filter(flag=>flag?.level==='watch'||flag?.level==='attention').map(flag=>({
    name:x.profile.name||'Assigned athlete',athleteId:x.profile.id,level:flag.level,message:String(flag.message||'Review recorded training')
  }))).sort((x,y)=>(x.level==='attention'?0:1)-(y.level==='attention'?0:1));
  const phaseCounts={};for(const x of athletes){const phase=String(x.performance?.phase?.label||'Phase not available');phaseCounts[phase]=(phaseCounts[phase]||0)+1}
  const benchmarkCount=athletes.reduce((n,x)=>n+Number(x.performance?.benchmark_summary?.eligible_sprint_records||0),0);
  return {athletes,sprintCount:sprint.length,strengthCount:strength.length,executionMean,
    executionCount:execution.length,improvingExecution,strengthProgress,flags,phaseCounts,benchmarkCount,
    mismatch:extraRecords>0||missingRecords>0,extraRecords,missingRecords};
}
async function insightsPage(){
  pageBase('Performance Intelligence','Team development, training response and your next coaching priorities.',
    `<button class="back" type="button" data-page="tools" style="margin-bottom:14px">← Performance Tools</button><div id="insightLive" class="panel-grid"><div class="tile">Reviewing recorded athlete performance…</div></div><div id="athletePerformanceLive" class="list" style="margin-top:16px"></div>`);
  try{
    const [rosterResult,performanceResult]=await Promise.all([fetchCoachRoster(),fetchCoachPerformance()]);
    const roster=Array.isArray(rosterResult.athletes)?rosterResult.athletes:[];
    const rep=performanceResult.rep_tracking_enabled!==false;
    const view=mwCoachInsightSummary(roster,performanceResult.athletes,rep);
    const total=view.athletes.length;
    const tile=(heading,lead,description)=>`<section class="tile"><h3>${heading}</h3><p><b>${lead}</b></p><small>${description}</small></section>`;
    if(!total){
      insightLive.innerHTML=tile('Athlete Development','No assigned athletes','Connect an athlete to begin tracking development.')
        +tile('Training Effectiveness','Not enough data','Training response appears after athletes are assigned and start recording sessions.')
        +tile('Coach Priorities','Awaiting athletes','No assigned athlete records can be reviewed yet.')
        +(view.extraRecords?`<div class="tile" role="status">Performance records and the assigned roster disagree. No unrelated athlete data is being displayed. Review roster assignments.</div>`:'');
      athletePerformanceLive.innerHTML='';
      return;
    }
    const development=rep
      ?`${view.improvingExecution} of ${total} athletes improving in recorded pace execution; ${view.strengthProgress} with higher comparable recorded strength maxima.`
      :`${view.strengthProgress} of ${total} athletes with higher comparable recorded strength maxima.`;
    const developmentNote='A faster sprint time is not established by pace check-ins. Compare equal-distance timed performances to confirm speed gains.';
    const trainingLead=rep
      ?(view.executionMean==null?'No scored pace targets yet':`${view.executionMean}% average latest target execution`)
      :`${view.strengthCount} of ${total} athletes with strength records`;
    const trainingDescription=rep
      ?`${view.executionCount} of ${total} athletes have scored sprint check-ins; ${view.strengthCount} have strength records. This reflects recorded work, not proof that the program caused improvement.`
      :'Review logged strength sessions and athlete readiness. Rep-by-rep pace analysis remains restricted to Coach Velocity.';
    const priorityLead=view.flags.length?`${view.flags.length} recorded coaching signal${view.flags.length===1?'':'s'}`:'No review flags';
    const priorityDescription=view.flags.length
      ?view.flags.slice(0,3).map(f=>`${escapeHtml(f.name)}: ${escapeHtml(f.message)}`).join(' · ')
      :'No flags currently recorded. Missing athlete data is not evidence that every athlete is doing well.';
    const phaseDescription=Object.entries(view.phaseCounts).map(([phase,count])=>`${count} ${phase}`).join(' · ')||'Phase data not available';
    const coverage=performanceResult.benchmark_coverage||{};
    const coverageDescription=coverage.scheduled
      ?`${coverage.completed||0} complete · ${coverage.missing||0} missing · ${coverage.required_open||0} required checkpoint${Number(coverage.required_open||0)===1?'':'s'} still open.`
      :'No benchmarks are scheduled. Choose a progression mode in Coach Settings when you are ready.';
    insightLive.innerHTML=
      tile('Athlete Development',development,developmentNote)
      +tile('Training Effectiveness',trainingLead,trainingDescription)
      +tile('Season Phase',`${view.benchmarkCount} benchmark result${view.benchmarkCount===1?'':'s'}`,phaseDescription)
      +tile('Benchmark Coverage',coverage.completion_percentage==null?'Not configured':coverage.completion_percentage+'% complete',coverageDescription)
      +tile('Coach Priorities',priorityLead,priorityDescription)
      +(view.mismatch?`<div class="tile" role="status"><b>Roster data needs review.</b><p>Performance records and assigned athletes do not fully match. Only athletes in your current roster are counted.</p></div>`:'');
    athletePerformanceLive.innerHTML='<div class="tile"><h3>Athlete-by-athlete review</h3><small>Choose an assigned athlete for their recorded performance details.</small></div>'
      +view.athletes.map(({profile,performance})=>{
        const latest=rep?performance?.sprint?.latest:null;
        const flag=performance?.flags?.[0];
        const secondary=rep&&latest
          ?`Latest pace execution: ${latest.execution_score_pct==null?'not scored':latest.execution_score_pct+'%'}`
          :performance?.strength?.session_count
            ?`${performance.strength.session_count} strength sessions recorded`
            :'Not enough recorded performance data';
        return `<button class="row" data-athlete-id="${escapeHtml(profile.id)}" style="width:100%;text-align:left"><span><b>${escapeHtml(profile.name||'Assigned athlete')}</b><br><small>${escapeHtml(secondary)}</small><br><small>${escapeHtml(flag?.message||'No recorded review flag')}</small></span><span class="status">${escapeHtml(flag?.level==='attention'?'REVIEW':flag?.level==='watch'?'WATCH':'DETAILS')}</span></button>`;
      }).join('');
    athletePerformanceLive.querySelectorAll('[data-athlete-id]').forEach(btn=>btn.onclick=()=>athleteDetail(btn.dataset.athleteId));
  }catch(error){
    insightLive.innerHTML=`<div class="tile"><h3>Performance Intelligence unavailable</h3><p>${escapeHtml(error.message||'Try again.')}</p></div>`;
  }
}

function mwCoachPaceTarget(event,timeSeconds,repDistance,intensityPct){return window.MWPace?.calculate([{event,time_seconds:timeSeconds}],repDistance,Number(intensityPct)/100)?.target||null}
function mwCoachPracticePrescription(session){
  const raw=String(session?.prescribedWork||session?.work||session?.structure||'');
  const rep=raw.match(/(\d+)\s*[x×]\s*(\d+)\s*m\b/i);
  const pct=(raw+' '+String(session?.intensity||'')).match(/(?:@|at)?\s*(\d{2,3})(?:\s*[–-]\s*(\d{2,3}))?\s*%/i);
  return {reps:rep?Number(rep[1]):null,distance:rep?Number(rep[2]):null,intensityPct:pct?Number(pct[2]||pct[1]):null,raw}
}
function mwCoachPracticeRecommendedTarget(athlete,distance,intensityPct){return window.MWPace?.calculate(athlete?.prs||[],distance,Number(intensityPct)/100)?.target||null}
function mwCoachEventPr(athlete,event){
  const needle=String(event||'').replace(/[^0-9]/g,'');
  return (athlete?.prs||[]).find(p=>String(p.event||'').replace(/[^0-9]/g,'')===needle)||null;
}
function mwCoachClusterByPr(rows,tolerancePct=3,maxSize=6){
  const tol=Math.max(.25,Math.min(10,Number(tolerancePct)||3))/100;
  const cap=Math.max(2,Math.min(12,Number(maxSize)||6));
  const time=row=>Number(row.target??row.pr);
  const sorted=[...rows].filter(row=>Number.isFinite(time(row))&&time(row)>0).sort((a,b)=>time(a)-time(b)||String(a.athlete?.name||'').localeCompare(String(b.athlete?.name||''))),groups=[];
  for(const row of sorted){
    let g=groups[groups.length-1];
    const fastest=g?.length?time(g[0]):0;
    const close=!!g&&g.length<cap&&(time(row)-fastest)/fastest<=tol;
    if(!close){g=[];groups.push(g)}
    g.push(row);
  }
  return groups;
}
async function pacingPage(){
  pageBase('Pace AI','Pace targets for groups and individual athletes.',`
  <button class="back" type="button" data-page="tools" style="margin-bottom:14px">← Performance Tools</button>
  <div class="mwPaceTabs" role="tablist" aria-label="Pacing tools"><button class="back" id="paceGroupTab" role="tab" aria-selected="true" aria-controls="coachGroupPaceAI">GROUPS</button><button class="back" id="paceIndividualTab" role="tab" aria-selected="false" aria-controls="coachSprintPace" tabindex="-1">INDIVIDUAL</button></div>
  <section class="coach-pace-section" id="coachSprintPace" role="tabpanel" aria-labelledby="paceIndividualTab" hidden>
    <div class="coach-pace-section-head"><div><span class="eyebrow">INDIVIDUAL PACE AI</span><h2>Calculate one athlete.</h2><p>Choose the athlete. MW uses their available PRs or full-effort trials to calculate a starting target.</p></div></div>
    <div class="form coach-pace-grid">
      <label>Athlete<select id="paceAthlete"></select></label>
      <label>Available results<select id="pacePr"></select></label>
      <label>Rep Distance<input id="rd" type="number" value="150" min="10" max="1000"></label>
      <label>Intensity %<input id="pi" type="number" value="90" min="50" max="100"></label>
      <button class="action coach-pace-span" id="calc">CALCULATE INDIVIDUAL TARGET</button>
      <div id="paceout" class="tile coach-pace-span">Loading athlete PRs…</div>
    </div>
  </section>

  <section class="coach-pace-section" id="coachGroupPaceAI" role="tabpanel" aria-labelledby="paceGroupTab">
    <div class="coach-pace-section-head">
      <div><span class="eyebrow">MW GROUP PACE AI</span><h2>Your groups. Ready to run.</h2><p>Automatically sorted fastest to slowest within each division. Every athlete has a clear rep target.</p></div>
      <span class="coach-ai-badge">AI GROUPING</span>
    </div>
    <div class="form coach-group-controls">
      <label>Rep Distance<input id="groupPaceDistance" type="number" min="10" max="500" value="150"></label>
      <label>Intensity %<input id="groupPaceIntensity" type="number" min="50" max="100" value="90"></label>
      <details class="mwPaceAdvanced coach-pace-span"><summary>Grouping settings · 3% closeness · 4 per group</summary><div class="mwPaceAdvancedFields">
      <label>Reference distance<select id="groupPaceEvent"><option value="100m">100m</option><option value="150m">150m</option><option value="200m">200m</option><option value="300m">300m</option><option value="400m">400m</option><option value="500m">500m</option></select></label>
      <label>Target closeness<select id="groupPaceTolerance"><option value="1">Very tight · 1%</option><option value="2">Tight · 2%</option><option value="3" selected>Balanced · 3%</option><option value="5">Broad · 5%</option></select></label>
      <label>Max per group<select id="groupPaceMax"><option value="4" selected>4 athletes</option><option value="5">5 athletes</option><option value="6">6 athletes</option><option value="8">8 athletes</option></select></label>
      </div></details>
      <button class="back coach-pace-span" id="buildPaceGroups">REFRESH GROUPS</button>
    </div>

    <div id="groupPaceResults" class="coach-group-results" aria-live="polite"><div class="tile">Organizing your roster…</div></div>
    <button class="action" id="savePaceGroups" disabled>SAVE GROUPS & OPEN PRACTICE</button><p id="paceSaveStatus" role="status"></p>
    <small class="mwPacePracticeNote">Practice uses each athlete’s assigned workout and its targets. Saved groups may split into heats when workouts differ or a group has more than four athletes.</small>
    <details class="coach-division-panel" id="paceDivisions">
      <summary id="paceDivisionSummary">Roster & competition divisions</summary>
      <div class="coach-division-head"><div><b>Competition Division</b><span>MW never guesses from an athlete’s name. Set Boys, Girls, or Open once and the pace groups will use it automatically.</span></div></div>
      <div id="paceDivisionRoster" class="coach-division-roster"><div class="tile">Loading roster…</div></div>
    </details>
  </section>`);

  const paceTabIds=['paceGroupTab','paceIndividualTab'],pacePanelIds=['coachGroupPaceAI','coachSprintPace'];
  function selectPaceTab(index){paceTabIds.forEach((id,i)=>{const tab=document.getElementById(id);tab.setAttribute('aria-selected',String(i===index));tab.tabIndex=i===index?0:-1;document.getElementById(pacePanelIds[i]).hidden=i!==index;});}
  paceTabIds.forEach((id,index)=>{const tab=document.getElementById(id);tab.onclick=()=>selectPaceTab(index);tab.onkeydown=event=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;event.preventDefault();const next=event.key==='Home'?0:event.key==='End'?1:(index+1)%2;selectPaceTab(next);document.getElementById(paceTabIds[next]).focus();};});
  const paceout=document.getElementById('paceout'),divisionWrap=document.getElementById('paceDivisionRoster'),results=document.getElementById('groupPaceResults');
  let athletes=[],generatedGroups=[],savingGroups=false;
  try{
    athletes=(await fetchCoachRoster()).athletes||[];
  }catch(e){
    paceout.textContent=e.message;
    divisionWrap.innerHTML=`<div class="tile"><h3>Roster unavailable</h3><p>${escapeHtml(e.message)}</p></div>`;
    results.innerHTML=`<div class="tile"><h3>Group Pace AI unavailable</h3><p>${escapeHtml(e.message)}</p></div>`;
    return;
  }

  const paceAthlete=document.getElementById('paceAthlete'),pacePr=document.getElementById('pacePr');
  paceAthlete.innerHTML=athletes.length?athletes.map((x,i)=>`<option value="${i}">${escapeHtml(x.name)}</option>`).join(''):'<option value="">No athletes assigned</option>';
  const syncIndividual=()=>{
    const x=athletes[Number(paceAthlete.value)],prs=x?.prs||[];
    pacePr.innerHTML=prs.length?prs.map((p,i)=>`<option value="${i}">${escapeHtml(p.event)} — ${Number(p.time_seconds).toFixed(2)}s</option>`).join(''):'<option value="">No PR or trial recorded</option>';
    paceout.innerHTML=prs.length?'<b>Ready.</b><br><small>Select distance and intensity, then calculate.</small>':'Add any one PR or full-effort time trial to start.';
  };
  paceAthlete.onchange=syncIndividual;syncIndividual();pacePr.disabled=true;pacePr.title="Targets use all available results automatically";
  document.getElementById('calc').onclick=()=>{
    const x=athletes[Number(paceAthlete.value)],p=x?.prs?.[Number(pacePr.value)];
    if(!p)return toast('Select an athlete with a PR or time trial');
    const dist=Number(document.getElementById('rd').value),intensity=Number(document.getElementById('pi').value),estimate=window.MWPace?.calculate(x.prs,dist,intensity/100),target=estimate?.target;
    if(!target)return toast('Check pacing inputs');
    paceout.innerHTML=`<b>${escapeHtml(x.name)}</b><br><strong style="font-size:28px;color:var(--accent)">${target.toFixed(2)}s</strong> for ${dist}m at ${intensity}%<br><small>${escapeHtml(estimate.anchor)}. ${escapeHtml(estimate.note)}</small>`;
  };

  const divisionLabel=v=>v==='boys'?'Boys':v==='girls'?'Girls':v==='open'?'Open':'Not set';
  function renderDivisionRoster(){
    const event=document.getElementById('groupPaceEvent')?.value||'100m';
    if(!athletes.length){divisionWrap.innerHTML='<div class="tile">No assigned athletes yet.</div>';return}
    divisionWrap.innerHTML=athletes.map(a=>{
      const reference=window.MWPace?.calculate(a.prs,Number(event.replace('m','')),1),pr=reference?{time_seconds:reference.referenceTime}:null;
      const division=a.competition_division||'';
      return `<div class="coach-division-row">
        <span><b>${escapeHtml(a.name)}</b><small>${pr?`${escapeHtml(event)} ${reference.estimated?'estimate':'recorded'} · ${Number(pr.time_seconds).toFixed(2)}s`:'No PR or trial time recorded'}</small></span>
        <select data-pace-division="${escapeHtml(a.id)}" aria-label="Competition division for ${escapeHtml(a.name)}">
          <option value="" ${!division?'selected':''}>Choose division</option>
          <option value="boys" ${division==='boys'?'selected':''}>Boys</option>
          <option value="girls" ${division==='girls'?'selected':''}>Girls</option>
          <option value="open" ${division==='open'?'selected':''}>Open</option>
        </select>
      </div>`;
    }).join('');
    divisionWrap.querySelectorAll('[data-pace-division]').forEach(sel=>sel.onchange=async()=>{
      const athlete=athletes.find(a=>a.id===sel.dataset.paceDivision),value=sel.value;
      if(!athlete||!value){return}
      sel.disabled=true;
      try{
        const r=await fetch(SUPABASE_URL+'/rest/v1/rpc/mw_coach_set_competition_division',{method:'POST',headers:{apikey:SUPABASE_KEY,Authorization:'Bearer '+mwSessionToken(),'Content-Type':'application/json'},body:JSON.stringify({p_athlete_id:athlete.id,p_division:value})});
        const d=await r.json().catch(()=>({}));
        if(!r.ok)throw new Error(d.message||d.hint||'Division could not be saved');
        athlete.competition_division=value;toast(athlete.name+' → '+divisionLabel(value));buildGroups();
      }catch(e){toast(e.message);sel.value=athlete.competition_division||''}finally{sel.disabled=false}
    });
  }
  document.getElementById('groupPaceEvent').onchange=()=>{renderDivisionRoster();buildGroups()};
  renderDivisionRoster();

  function buildGroups(){
    if(savingGroups||!results.isConnected)return;
    generatedGroups=[];document.getElementById('savePaceGroups').disabled=true;
    const event=document.getElementById('groupPaceEvent').value;
    const dist=Number(document.getElementById('groupPaceDistance').value);
    const intensity=Number(document.getElementById('groupPaceIntensity').value);
    const tolerance=Number(document.getElementById('groupPaceTolerance').value);
    const maxSize=Number(document.getElementById('groupPaceMax').value);
    document.querySelector('.mwPaceAdvanced summary').textContent=`Grouping settings · ${tolerance}% closeness · ${maxSize} per group`;
    if(!Number.isFinite(dist)||dist<10||dist>500||!Number.isFinite(intensity)||intensity<50||intensity>100){results.innerHTML='<div class="tile">Enter a distance from 10–500m and an intensity from 50–100%.</div>';return;}
    const usable=[],missingDivision=[],missingPr=[];
    for(const a of athletes){
      if(!a.competition_division){missingDivision.push(a);continue}
      const estimate=window.MWPace?.calculate(a.prs,event.replace('m',''),1),p=estimate?{time_seconds:estimate.referenceTime}:null;
      if(!p){missingPr.push(a);continue}
      const target=mwCoachPracticeRecommendedTarget(a,dist,intensity);
      if(!target)continue;
      const paceBasis=window.MWPace?.calculate(a.prs,dist,intensity/100);
      usable.push({athlete:a,division:a.competition_division,pr:Number(p.time_seconds),target,estimated:paceBasis?.estimated});
    }
    const sections=[];
    for(const [division,title] of [['boys','BOYS'],['girls','GIRLS'],['open','OPEN']]){
      const rows=usable.filter(x=>x.division===division);
      if(!rows.length)continue;
      const groups=mwCoachClusterByPr(rows,tolerance,maxSize);
      sections.push(`<section class="coach-pace-division-result"><div class="coach-pace-result-title"><b>${title}</b><span>${rows.length} athlete${rows.length===1?'':'s'} · ${event}</span></div>
        <div class="coach-pace-group-grid">${groups.map((g,i)=>{
          const prs=g.map(x=>x.pr),targets=g.map(x=>x.target),minPr=Math.min(...prs),maxPr=Math.max(...prs),minT=Math.min(...targets),maxT=Math.max(...targets);
          const name=`${divisionLabel(division)} ${i+1}`;
          generatedGroups.push({name:`Pace · ${name} · ${dist}m @ ${intensity}%`,athleteIds:g.map(x=>x.athlete.id)});
          return `<article class="coach-pace-group-card"><div class="coach-pace-group-head"><span>${escapeHtml(name)}</span><b>${minT===maxT?minT.toFixed(2):minT.toFixed(2)+'–'+maxT.toFixed(2)}s</b></div><small>${g.length} athletes · ${dist}m @ ${intensity}%</small><div class="coach-pace-athlete-labels"><span>Athlete</span><span>Rep target</span></div><div class="coach-pace-athletes">${g.map(x=>`<div><span><b>${escapeHtml(x.athlete.name)}</b><small>${x.estimated?'Estimated target':'Recorded-distance target'}</small></span><strong>${x.target.toFixed(2)}s</strong></div>`).join('')}</div></article>`;
        }).join('')}</div></section>`);
    }
    if(!sections.length){
      results.innerHTML='<div class="tile"><h3>No eligible athletes yet.</h3><p>Set divisions below and add at least one PR or full-effort trial per athlete. No times are invented.</p></div>';
      document.getElementById('paceDivisions').open=missingDivision.length>0;
      document.getElementById('paceDivisionSummary').textContent=`Roster & divisions · ${missingDivision.length} need a division`;
      return;
    }
    const issues=[
      missingDivision.length?`<div><b>Division needed:</b> ${missingDivision.map(x=>escapeHtml(x.name)).join(', ')}</div>`:'',
      missingPr.length?`<div><b>PR or trial needed:</b> ${missingPr.map(x=>escapeHtml(x.name)).join(', ')}</div>`:''
    ].filter(Boolean).join('');
    results.innerHTML=`<div class="coach-group-summary"><b>${generatedGroups.length} groups · ${usable.length} athletes</b><span>${dist}m @ ${intensity}% · Fastest groups first · Targets within ${tolerance}% of the fastest athlete in each group.</span></div>${issues?`<div class="coach-group-issues">Not grouped yet: ${issues}</div>`:''}${sections.join('')}`;
    document.getElementById('savePaceGroups').disabled=false;
    document.getElementById('paceDivisionSummary').textContent=missingDivision.length?`Roster & divisions · ${missingDivision.length} need a division`:'Roster & divisions · All divisions set';
  }
  document.getElementById('buildPaceGroups').onclick=buildGroups;
  for(const id of ['groupPaceDistance','groupPaceIntensity','groupPaceTolerance','groupPaceMax'])document.getElementById(id).onchange=buildGroups;
  document.getElementById('savePaceGroups').onclick=async()=>{
    if(savingGroups||!generatedGroups.length)return;
    const button=document.getElementById('savePaceGroups'),status=document.getElementById('paceSaveStatus'),snapshot=generatedGroups.map(g=>({...g,athleteIds:[...g.athleteIds]}));
    savingGroups=true;button.disabled=true;button.textContent='SAVING GROUPS…';
    let count=0,firstGroupId=null;
    try{
      const coachId=(await mwCurrentUser()).id;
      const existing=await sbRest('coach_groups?select=id,name,coach_group_members(athlete_id)&archived=eq.false');
      const sameMembers=(group,ids)=>{const members=(group.coach_group_members||[]).map(m=>m.athlete_id).sort();return JSON.stringify(members)===JSON.stringify([...ids].sort());};
      if(snapshot.some(g=>{const match=existing.find(x=>x.name===g.name);return match&&!sameMembers(match,g.athleteIds);})&&!window.confirm('Update the memberships of matching pace groups? Other groups and saved workout results will not be changed.'))return;
      for(const group of snapshot){
        const match=existing.find(x=>x.name===group.name);
        const saved=(!match||!sameMembers(match,group.athleteIds))?await sbRest('rpc/mw_coach_save_training_group',{method:'POST',body:{p_group_id:match?.id||null,p_name:group.name,p_athlete_ids:group.athleteIds}}):match;
        firstGroupId=firstGroupId||saved?.id||saved?.[0]?.id||match?.id;
        count++;status.textContent=`${count} of ${snapshot.length} groups saved.`;
      }
      if(!button.isConnected)return;
      window.__mwCoachPaceGroupHandoff={coachId,project:SUPABASE_URL,groupId:firstGroupId};
      toast('Pace groups saved');openPage('practice');
    }catch(error){status.textContent=`${count} groups saved. ${error.message} Retry to continue; matching groups will not be duplicated.`;}
    finally{savingGroups=false;if(button.isConnected){button.disabled=false;button.textContent='SAVE GROUPS & OPEN PRACTICE';}}
  };
  buildGroups();
}
const MW_FIELD_CIRCUIT_REFERENCE={
  structure:'2 sets · 2 full-circuit reps per set · 4 full circuits total · 8 × 100m sprints',
  steps:[
    '100m sprint',
    '30 sec walk / rest through the first half of the end zone',
    'Bear crawl through the second half of the end zone',
    '15 sec rest at the corner',
    '100m sprint back',
    '30 sec walk / rest through the first half of the end zone',
    'High knees through the second half of the end zone',
    '15 sec rest at the corner'
  ]
};
function mwDetailLine(label,value){return value?`<div class="mw-detail-line"><span>${escapeHtml(label)}</span><b>${escapeHtml(value)}</b></div>`:''}
function mwOrdered(items){return Array.isArray(items)&&items.length?`<ol class="mw-order-list">${items.map(x=>`<li>${escapeHtml(x)}</li>`).join('')}</ol>`:''}
function mwCueList(items){return Array.isArray(items)&&items.length?`<div class="mw-cues">${items.map(x=>`<span>✓ ${escapeHtml(x)}</span>`).join('')}</div>`:''}
function renderTrackSession(s){
  const genericCircuit=s.title==='General Sprint Circuit'&&!s.circuit;
  const circuit=genericCircuit?MW_FIELD_CIRCUIT_REFERENCE.steps:s.circuit;
  const structure=genericCircuit?MW_FIELD_CIRCUIT_REFERENCE.structure:s.structure;
  return `<section class="mw-session-card">
    <div class="mw-session-top"><div><small>DAY ${escapeHtml(s.day)}</small><h3>${escapeHtml(s.title||s.focus||'Session')}</h3></div>${s.intensity?`<span class="mw-chip">${escapeHtml(s.intensity)}</span>`:''}</div>
    ${mwDetailLine('Focus',s.focus)}
    ${mwDetailLine('Warm-Up',s.warmup)}
    ${mwDetailLine('Daily Wickets',s.wickets?[s.wickets.type,s.wickets.passes?`${s.wickets.passes} passes`:'',s.wickets.spacing,s.wickets.intent].filter(Boolean).join(' · '):'')}
    ${mwDetailLine('Work',s.prescribedWork||s.work)}
    ${mwDetailLine('Setup',s.setup)}
    ${mwDetailLine('Structure',structure)}
    ${Array.isArray(s.sequence)&&s.sequence.length?`<div class="mw-detail-block"><b>Sequence</b>${mwOrdered(s.sequence)}</div>`:''}
    ${Array.isArray(circuit)&&circuit.length?`<div class="mw-detail-block mw-circuit-block"><b>${genericCircuit?'General Sprint Circuit · MW Field Circuit Reference':'Circuit · Exact Movement Order'}</b>${genericCircuit?`<p class="mw-reference-note">Coach reference: use this visual to understand the MW field-circuit flow. The weekly session card remains the source for the prescribed volume and intensity.</p>`:''}${mwOrdered(circuit)}${genericCircuit?`<img class="mw-circuit-img" src="mw-field-circuit-reference.png" alt="MW Field Circuit training diagram">`:''}</div>`:''}
    ${mwDetailLine('Recovery',s.recovery)}
    ${mwCueList(s.cues)}
  </section>`;
}
function mwStrengthDayLabel(code){
  return ({MON:'MONDAY',TUE:'TUESDAY',WED:'WEDNESDAY',THU:'THURSDAY',FRI:'FRIDAY',SAT:'SATURDAY',SUN:'SUNDAY'})[code]||code||'SESSION';
}
function mwStrengthGroups(sections){
  const groups=[];
  (sections||[]).forEach(sec=>{
    const raw=String(sec.title||'Session');
    const m=raw.match(/^(MON|TUE|WED|THU|FRI|SAT|SUN)\s*-\s*(.*)$/i);
    const code=(m?.[1]||'SESSION').toUpperCase();
    const title=m?.[2]||raw;
    let g=groups.find(x=>x.code===code);
    if(!g){g={code,label:mwStrengthDayLabel(code),blocks:[]};groups.push(g)}
    g.blocks.push({title,entries:sec.entries||[]});
  });
  return groups;
}
function renderStrengthWeek(x,week){
  const groups=mwStrengthGroups(x.sections||[]);
  return `<div class="mw-strength-week mw-strength-readable">
    <div class="mw-week-banner"><small>MW STRENGTH & POWER · ${escapeHtml(x.tierLabel||'FOUNDATION')}</small><h3>${escapeHtml(x.title||`Week ${week}`)}</h3>${x.phaseName?`<p>${escapeHtml(x.phaseName)}</p>`:''}<div class="mw-week-guide">Exercise <span>•</span> Prescription <span>•</span> Circuits <span>•</span> Coach note</div></div>
    ${x.tierGuidance?`<section class="mw-coach-note"><b>${escapeHtml(x.tierLabel||'')} TIER RULES</b><p>${escapeHtml(x.tierGuidance.volume||'')} ${escapeHtml(x.tierGuidance.effort||'')} ${escapeHtml(x.tierGuidance.loading||'')} ${escapeHtml(x.tierGuidance.priority||'')}</p></section>`:''}
    ${groups.map((g,gi)=>`<details class="mw-day-card" ${gi===0?'open':''}>
      <summary><span><small>TRAINING DAY</small><b>${escapeHtml(g.label)}</b></span><span class="mw-day-toggle">⌄</span></summary>
      <div class="mw-day-body">${g.blocks.map(block=>`<section class="mw-strength-block">
        <div class="mw-strength-block-title">${escapeHtml(block.title)}</div>
        <div class="mw-strength-table"><div class="mw-strength-head"><span>EXERCISE</span><span>PRESCRIPTION</span></div>
        ${(block.entries||[]).map(row=>`<div class="mw-lift-row"><b>${escapeHtml(row?.[0]||'')}</b><span>${escapeHtml(row?.[1]||'')}</span></div>`).join('')}</div>
      </section>`).join('')}</div>
    </details>`).join('')}
    ${x.coachNote?`<section class="mw-coach-note"><b>COACH MUS NOTE</b><p>${escapeHtml(x.coachNote)}</p></section>`:''}
  </div>`;
}
async function mwProgramWeek(week,kind='track',eventGroup='100_200'){
  try{
    const token=mwSessionToken();
    const qs=new URLSearchParams({week:String(week),trackTier:'performance',strengthTier:'performance',eventGroup:String(eventGroup||'100_200')});
    const r=await fetch('/api/coach/program?'+qs.toString(),{headers:{Authorization:`Bearer ${token}`,'X-MW-Time-Zone':mwClientTimeZone()}});
    const d=await r.json();
    if(!r.ok)throw new Error(d.error||'Program unavailable');
    const x=kind==='strength'?d.strength:d.track;
    if(!x)return mwModal(`${kind==='strength'?'Strength & Power':'MW Track Program'} · Week ${week}`,'<div class="tile">No verified prescription is connected for this week.</div>');
    const branchControls=kind==='track'?'<div style="display:flex;gap:8px;flex-wrap:wrap;margin:0 0 12px"><button class="action mw-event-branch" data-event="100_200">100m / 200m</button><button class="back mw-event-branch" data-event="400">400m</button></div>':'';
    const body=kind==='strength'?renderStrengthWeek(x,week):`<div class="mw-track-week">${branchControls}<div class="mw-week-banner"><small>MW TRACK PROGRAM · ${escapeHtml(d.eventLabel||x.eventLabel||'100m / 200m')}</small><h3>Week ${week} · ${escapeHtml(x.phaseName||'MW Sprint Development')}</h3><p>${escapeHtml(x.objective||'')}</p></div>${(x.sessions||[]).map(renderTrackSession).join('')}</div>`;
    mwModal(`${kind==='strength'?'Strength & Power':'MW Track Program'} · Week ${week}`,body);
    if(kind==='track')document.querySelectorAll('.mw-event-branch').forEach(b=>b.onclick=()=>{document.getElementById('mwModal')?.remove();mwProgramWeek(week,'track',b.dataset.event)});
  }catch(e){toast(e.message)}
}
async function mwTrackPage(){
  let cal={week:1,status:'active'};
  try{cal=await coachCurrentCalendar()}catch{}
  const current=Math.max(1,Math.min(41,Number(cal.week)||1)),founder=!!accountAccess.isFounder;
  const cards=Array.from({length:41},(_,i)=>i+1).map(w=>{
    let access='upcoming',label='🔒 UPCOMING',desc='Unlocks when this training week arrives';
    if(founder){access='open';label='FOUNDER PREVIEW';desc='Founder access · full program preview'}
    else if(w===current){access='open';label='CURRENT WEEK';desc='Full coaching access'}
    else if(w===current-1){access='review';label='REVIEW WINDOW';desc='Previous week · 7-day review access'}
    else if(w<current-1){access='archived';label='🔒 ARCHIVED';desc='Results remain available in athlete progression'}
    return `<div class="tile mw-access-${access}"><h3>Week ${w}</h3><p>${desc}</p>${access==='open'||access==='review'?`<button class="action mw-week" data-week="${w}">${access==='review'?'Review Week':'Open Week'}</button>`:`<button class="back" type="button" disabled>${label}</button>`}</div>`;
  }).join('');
  pageBase('MW Track Program','Your season timeline controls access. Current week is open, the previous week has a 7-day review window, older weeks archive, and future weeks unlock automatically.',`<div class="panel-grid">${cards}</div>`);
  document.querySelectorAll('.mw-week').forEach(b=>b.onclick=()=>mwProgramWeek(+b.dataset.week,'track'));
}
function strengthPage(){pageBase('Strength & Power','The complete MW weight-room plan — organized by training day, lift, prescription, circuits and Coach Mus notes.',`<div class="panel-grid">${Array.from({length:41},(_,i)=>i+1).map(w=>`<div class="tile"><h3>Week ${w}</h3><p>MW Strength & Power</p><button class="action mw-strength" data-week="${w}">Open Week</button></div>`).join('')}</div>`);document.querySelectorAll('.mw-strength').forEach(b=>b.onclick=()=>mwProgramWeek(+b.dataset.week,'strength'))}

window.addEventListener('mw:session-refreshed',e=>{if(e?.detail?.key===SESSION_KEY&&e.detail.session)authSession=e.detail.session});
window.addEventListener('online',()=>{if(readStoredSession()&&!document.querySelector('.app'))setTimeout(()=>initAuth(),220)});
initAuth();
