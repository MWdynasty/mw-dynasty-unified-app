/* All eligible dashboards. Callers supply only the current authorized program. */
(function(root){
'use strict';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const date=r=>String(r.date_recorded||r.recorded_at||r.date||'').slice(0,10);
const valid=d=>/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().startsWith(d);
const eventName=v=>String(v||'').toLowerCase().trim().replace(/^(\d+)\s*(?:m|meters?|metres?)?$/,'$1m');
function source(r){
 const flags=[r.approval_status,r.record_status,r.verification_status,r.benchmark_status].map(x=>String(x||'').toLowerCase());
 const s=flags.find(v=>/pending|reject/.test(v))||flags.find(Boolean);
 if(/reject/.test(s))return 'rejected';
 if(/pending|rejected/.test(s))return s;
 return r.verified?'Verified':/^(approved|verified|coach_approved)$/.test(s)?'Coach approved':'Provisional';
}
function trend(rows,lift=false){
 const days=new Map();
 for(const r of rows){
  const d=date(r),v=Number(lift?r.weight:r.time_seconds);
  if(!valid(d)||!Number.isFinite(v)||v<=0||/pending|rejected/.test(source(r)))continue;
  const group=JSON.stringify([eventName(r.event),r.revision,r.assignment_id,r.timing_method,r.phase,r.intent_group,r.distance_m,r.intensity_percent??r.target_seconds,r.rest_target,r.surface,r.wind,r.readiness_band,r.workload_band,r.reps,r.unit,source(r)]);
  const key=d+'|'+group;
  if(!days.has(key)||(lift?v>days.get(key).v:v<days.get(key).v))days.set(key,{d,v,group,r});
 }
 const all=[...days.values()].sort((a,b)=>a.d.localeCompare(b.d));
 const points=all.filter(p=>p.group===all.at(-1).group),last=points.at(-1);
 const delta=points.slice(-3).map(p=>p.v*(lift?1:-1));
 const [a,b,c]=delta;
 const status=!last?'Awaiting result':points.length===1?'Baseline recorded':points.length===2?'Early trend':
 Math.max(...delta)-Math.min(...delta)<=Math.abs(c)*.005?'Stable':a<b&&b<c?'Improving':a>b&&b>c?'Declining':'Developing';
 return {last,status,points};
}
function response(rows){
 const timed=rows.filter(r=>r.time_seconds>0&&r.result_status!=='dnf');
 const scored=timed.filter(r=>['on_pace','outside_target'].includes(r.pace_status)||r.target_min_seconds>0&&r.target_max_seconds>=r.target_min_seconds);
 const hit=scored.filter(r=>r.target_min_seconds>0&&r.target_max_seconds>=r.target_min_seconds?r.time_seconds>=+r.target_min_seconds&&r.time_seconds<=+r.target_max_seconds:r.pace_status==='on_pace').length;
 const rests=rows.filter(r=>r.actual_rest_seconds!=null&&r.rest_min_seconds!=null&&r.rest_max_seconds!=null);
 const times=timed.map(r=>+r.time_seconds);
 const same=timed.length>1&&timed.every(r=>r.distance_m===timed[0].distance_m&&r.target_seconds===timed[0].target_seconds);
 return [scored.length?hit+' of '+scored.length+' on target':timed.length+' timed reps',same?'Spread '+(Math.max(...times)-Math.min(...times)).toFixed(2)+'s':'',rests.length?rests.filter(r=>+r.actual_rest_seconds>=+r.rest_min_seconds&&+r.actual_rest_seconds<=+r.rest_max_seconds).length+'/'+rests.length+' rests in range':'Rest comparison unavailable'].filter(Boolean).join(' · ');
}
function plot(points,lift){
 const shown=points.slice(-10);
 if(!shown.length)return '';
 const values=shown.map(p=>p.v),lo=Math.min(...values),hi=Math.max(...values);
 const coords=shown.map((p,i)=>{
  const x=shown.length===1?60:6+i*108/(shown.length-1);
  const y=lo===hi?24:42-36*(lift?p.v-lo:hi-p.v)/(hi-lo);
  return [x,y];
 });
 const color=source(shown[0].r)==='Provisional'?'#72d5ff':'#ffd473';
 const label=shown.map(p=>p.d+' · '+p.v).join(', ');
 return '<svg viewBox="0 0 120 48" role="img" aria-label="'+esc(label)+'" style="display:block;width:100%;max-width:330px"><polyline fill="none" stroke="'+color+'" stroke-width="2" points="'+coords.map(p=>p.join(',')).join(' ')+'"/>'+coords.map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="3.5" fill="'+color+'"/>').join('')+'</svg>';
}
// Transparent readiness checklist. Missing observations never count as passes.
function readinessReport({track=[],lifts=[],records=[],checkpoints=[],assessment,alert,asOf=new Date().toISOString().slice(0,10)}){
 const recent=r=>valid(date(r))&&date(r)<=asOf&&Date.parse(asOf)-Date.parse(date(r))<28*86400000;
 const timed=track.filter(r=>recent(r)&&r.time_seconds>0&&r.result_status!=='dnf');
 const checks=[];
 const add=(label,pass)=>checks.push({label,pass});
 const benchmarks=[...records,...timed.filter(r=>r.speed_test_eligible===true&&/benchmark|sprint.test|time.trial|competition/i.test(r.mw_intent||r.intent||r.intent_group))].filter(r=>recent(r)&&r.time_seconds>0&&!/pending|rejected/.test(source(r)));
 const series=new Map();
 for(const r of benchmarks){
  const k=eventName(r.event||r.distance_m)+'|'+(r.intent_group||'event');
  if(!series.has(k))series.set(k,[]);
  series.get(k).push(r);
 }
 const trends=[...series.values()].map(rr=>trend(rr)).filter(t=>t.points.length>=3);
 if(trends.length)add('Comparable sprint tests stable or improving',trends.every(t=>['Stable','Improving'].includes(t.status)));
 const scored=timed.filter(r=>['on_pace','outside_target'].includes(r.pace_status)||+r.target_min_seconds>0&&+r.target_max_seconds>=+r.target_min_seconds);
 if(new Set(scored.map(date)).size>=2){
  const hits=scored.filter(r=>+r.target_min_seconds>0&&+r.target_max_seconds>=+r.target_min_seconds?+r.time_seconds>=+r.target_min_seconds&&+r.time_seconds<=+r.target_max_seconds:r.pace_status==='on_pace').length;
  add(hits+' of '+scored.length+' in zone · goal 80%',hits/scored.length>=.8);
 }
 const exercises=new Map();
 for(const r of lifts.filter(recent)){
  const k=[r.exercise,r.reps,r.unit].join('|');
  if(!exercises.has(k))exercises.set(k,[]);
  exercises.get(k).push(r);
 }
 const strength=[...exercises.values()].map(rr=>trend(rr,true)).filter(t=>t.points.length>=3);
 if(strength.length)add('Comparable lifts stable or improving',strength.every(t=>['Improving','Stable'].includes(t.status)));
 const due=checkpoints.filter(x=>x.required&&['missing','completed'].includes(x.status));
 if(due.length)add('Required checkpoints complete',due.every(x=>x.status==='completed'));
 if(assessment?.signals?.length)add('No open workload flags',assessment.status==='ready');
 if(alert)add('No open review alerts',false);
 const passed=checks.filter(x=>x.pass).length;
 return {checks,passed,percent:trends.length&&checks.length>=2?Math.round(100*passed/checks.length):null};
}
function developmentZone(points,unit){
 if(points.length<4)return '';
 const prior=points.slice(-4,-1).map(p=>p.v);
 const low=Math.min(...prior),high=Math.max(...prior),actual=points.at(-1).v;
 return ' · Prior 3 comparable days '+low.toFixed(2)+'–'+high.toFixed(2)+unit+' · Latest '+(actual<low?'below':actual>high?'above':'inside')+' range';
}
function panel({assessment,sourceWeek,elite=false,week,phase,focus,records=[],track=[],lifts=[],checkpoints=[],asOf,alert,meet,taper,total}){
 const w=Number(week)||0;
 if(elite){
   const phaseFor=r=>{const n=Number(r.source_program_week||r.program_week);return n>0?(n<=10?1:n<=20?2:n<=32?3:4):r.phase};
   track=track.map(r=>({...r,phase:phaseFor(r)}));
   lifts=lifts.map(r=>({...r,phase:phaseFor(r)}));
 }
 const stages=['Foundation','Pre-Competition','Competition','Peak / Championship'];
 if(elite){total=41;phase=phase||(w?stages[w<=10?0:w<=20?1:w<=32?2:3]:null);if(!taper&&sourceWeek>=38)taper="Active";}
 const next=checkpoints.filter(x=>['scheduled','pending'].includes(x.status)&&valid(x.scheduled_for)).map(x=>x.scheduled_for).sort()[0];
 const test=elite&&(!sourceWeek||sourceWeek===w)&&w&&[10,20,32].find(n=>n>=w);
 const upcoming=next||(test?'Week '+test:'No checkpoint scheduled');
 const report=readinessReport({track,lifts,records,checkpoints,assessment,alert,asOf});
 const score=report.percent==null?'Building baseline':report.percent+'% of checks met';
 const explanation='<details><summary>How readiness is measured</summary>Last 28 days. Each available check counts equally. A score needs three comparable sprint test days and another check. This measures training evidence only.'+report.checks.map(x=>'<p>'+ (x.pass?'Met · ':'Review · ')+esc(x.label)+'</p>').join('')+'</details>';
 function card(name,rows,lift=false,context=''){
  const {last,status,points}=trend(rows,lift);
  const unit=lift?' '+(last?.r.unit||''):'s';
  const value=last?(lift?last.v:last.v.toFixed(2))+unit:'—';
  const detail=last?[last.d,lift?'':source(last.r),points.length+' comparable days',points.length>=3?'Reliable trend':''].filter(Boolean).join(' · '):rows.some(r=>r.time_seconds>0&&!date(r))?'Undated mark · '+Number(rows.find(r=>r.time_seconds>0&&!date(r)).time_seconds).toFixed(2)+'s · Add the result date.':'Save a dated result to begin.';
  return '<details><summary>'+esc(name)+'<b>'+esc(value)+'</b>'+plot(points,lift)+'<small data-state="'+status+'">'+status+'</small></summary>'+esc(detail+developmentZone(points,unit)+(context?' · '+context:''))+'</details>';
 }
 const buckets=new Map();
 for(const r of track){
  if(!valid(date(r))||!(r.time_seconds>0)||r.result_status==='dnf')continue;
  const label=String(r.intent_group||r.intent||'Practice').replaceAll('_',' ')+' · '+Number(r.distance_m)+'m';
  if(!buckets.has(label))buckets.set(label,[]);
  buckets.get(label).push(r);
 }
 const strength=new Map();
 for(const r of lifts){
  if(!r.exercise||!(r.weight>0))continue;
  const key=r.exercise+' × '+r.reps+' '+r.unit;
  if(!strength.has(key))strength.set(key,[]);
  strength.get(key).push(r);
 }
 const latest=track.filter(r=>valid(date(r))).sort((a,b)=>String(b.recorded_at).localeCompare(String(a.recorded_at)))[0];
 const session=latest?track.filter(r=>date(r)===date(latest)&&r.workout_key===latest.workout_key&&r.workout_cycle_id===latest.workout_cycle_id):[];
 function support(n){
  const selected=track.filter(r=>{
   const d=+r.distance_m,intent=r.intent_group||r.intent||'';
   if(n===100)return [10,20,30,40,60,100].includes(d)||/accel|velocity|contrast/i.test(intent);
   if(n===200)return [30,60,100,133,150,180,200].includes(d)||/curve|broken 200/i.test(intent);
   return [100,133,150,180,200,250,260,300,350,360,400,450,500].includes(d)||/broken|endurance/i.test(intent);
  });
  return selected.length+' supporting reps · '+selected.reduce((sum,r)=>sum+(Number(r.distance_m)||0),0)+'m of work';
 }
 const states=[...strength.values()].map(r=>trend(r,true).status);
 const events=[100,200,400].map(n=>trend(records.filter(r=>eventName(r.event)===n+'m')).status);
 const speed=[...buckets.values()].filter(rs=>rs.every(r=>r.speed_test_eligible===true)).map(rs=>trend(rs).status).concat(events.filter(s=>s!=='Awaiting result'));
 const review=speed.includes('Declining')||states.includes('Declining');
 const flag=assessment?.status==='coach_review'?'Needs attention':assessment?.status==='monitor'?'Watch':null;
 const status=([flag,alert].includes("Needs attention")?"Needs attention":flag||alert)||(review||checkpoints.some(c=>c.required&&c.status==='missing')?'Watch':speed.includes('Improving')?'Improving':speed.includes('Stable')?'Stable':'Developing');
 const action=status==='Watch'||status==='Needs attention'?assessment?.status==='coach_review'?assessment.directive?.progression:'Review recent results and recovery before your next hard session. Ask Coach Mus for help interpreting your training data.':assessment?.directive?.progression||(!speed.length||speed.every(s=>s==='Baseline recorded')?'Log a comparable sprint test to assess speed.':'Repeat the same test conditions at your next checkpoint.');
 const position=w?'Week '+w+(total?' of '+total:''):'Training history';
 const priority=elite&&w?(w<=10?'Build consistent starts and controlled strength.':w<=20?'Compare speed endurance at matching rest.':w<=32?'Check meet dates before the next heavy lift.':'Protect taper recovery and keep sprint quality high.'):'';
 const demands=latest?response(session):'';
 const recovery=assessment?.directive?.recovery||((latest?.effort>=8)?'High reported effort. Review recovery before the next hard session.':'');

 const qualities=[
  ['Starts & acceleration',/accel|start|block/i],
  ['Maximum velocity',/max(?:imum)?.velocity|fly/i],
  ['Speed endurance',/speed.endurance|special.endurance|split.run|broken/i]
 ];
 const qualityView=qualities.map(([name,re])=>{
  const groups=[...buckets].filter(([key,rs])=>re.test(key)&&rs.every(r=>r.speed_test_eligible===true));
  const results=groups.map(([key,rs])=>({key,rs,t:trend(rs)})).filter(g=>g.t.last).sort((a,b)=>b.t.last.d.localeCompare(a.t.last.d));
  const recent=results[0];
  const label=recent?recent.t.status:'No timed reps';
  return '<details><summary>'+name+' <small data-state="'+label+'">'+label+'</small></summary>'+
    (recent?'<p>Latest training group · '+esc(recent.key)+' · '+recent.t.last.d+'</p>'+results.map(g=>card(g.key,g.rs,false,'Practice response only')).join(''):'Record a timed rep with this training purpose.')+'</details>';
 }).join('');
 const signals=[];
 const tests=[...buckets.values()].filter(rs=>rs.every(r=>r.speed_test_eligible===true)).map(rs=>trend(rs));
 for(const rs of strength.values()){
  const lift=trend(rs,true);
  if(!lift.last)continue;
  for(const sprint of tests){
   if(!sprint.last||Math.abs(Date.parse(sprint.last.d)-Date.parse(lift.last.d))>7*86400000)continue;
   const exercise=lift.last.r.exercise;
   if(/clean/i.test(exercise)&&+sprint.last.r.distance_m===30&&lift.status==='Improving'&&sprint.status==='Improving')signals.push('Your clean and 30m times improved together. Check whether that pattern continues at the next test.');
   if(/squat/i.test(exercise)&&lift.status==='Improving'&&sprint.status==='Declining'&&flag)signals.push('Squats improved while sprint times slowed. Review recovery and recent workload before adding volume.');
  }
 }
 const runway=elite&&w?'<div class="runway" aria-label="Week '+w+' of 41">'+Array.from({length:41},(_,i)=>'<i class="'+(i+1===w?'here':i<w?'past':'future')+([10,20,32].includes(i+1)?' boundary':'')+'"></i>').join('')+'</div>':'';
 return '<article class="mwdev"><header><small>'+esc(elite?'ELITE 41 · '+(phase||'Season'):phase||'Your program')+'</small><h2>'+esc(position)+'</h2><strong>'+esc(status)+'</strong> · Competition readiness · '+esc(score)+explanation+'<p>'+esc(focus||'Review your latest training')+'</p>Next test · '+esc(upcoming)+'<p>'+esc([action,priority].filter(Boolean).join(" "))+'</p></header>'+
 '<div class="events">'+[100,200,400].map(n=>card(n+'m',records.filter(r=>eventName(r.event)===n+'m'),false,support(n))).join('')+'</div>'+
 (total&&w?'<h3>Season runway</h3>'+(runway||'<progress aria-label="Program week" max="'+Number(total)+'" value="'+w+'"></progress>')+(elite?stages.map(s=>s===phase?'<strong>'+s+'</strong>':s).join(' · '):esc(phase)):'')+
 (meet?'<p>Meet · '+esc(meet)+'</p>':'')+(taper?'<p>Taper · '+esc(taper)+'</p>':'')+
 (assessment?.directive?'<details><summary>Track, strength & recovery</summary>'+[assessment.explanation,assessment.directive.track,assessment.directive.strength,assessment.directive.recovery].map(v=>'<p>'+esc(v)+'</p>').join('')+'</details>':'')+
 '<h3>Training response</h3>'+(latest?esc(date(latest)+' · '+demands):'Save a practice to see your response.')+(recovery?'<p>'+esc(recovery)+'</p>':'')+
 qualityView+[...new Set(signals)].map(s=>'<p>'+esc(s)+'</p>').join('')+
 [...buckets].filter(([key,rs])=>!rs.every(r=>r.speed_test_eligible===true)||!qualities.some(([,re])=>re.test(key))).map(([name,rs])=>rs.every(r=>r.speed_test_eligible===true)?card(name,rs):'<p>'+esc(name)+' · '+rs.length+' training reps</p>').join('')+
 [...strength].map(([name,rs])=>card(name,rs,true)).join('')+
 (states.includes('Improving')&&speed.includes('Improving')?'<p>Both lifting and sprint tests improved. Check the dates before drawing a connection.</p>':'')+
 '</article>';
}
root.MWDevelopment={readinessReport,trend,panel,response,eventName,source};

if(root.document&&!root.mwShowDevelopment)root.mwShowDevelopment=async(target,kind)=>{
 const week=root.activeMWWeek?.();
 if(!week||!target||!root.loadMWProgramWeek)return;
 const data=await root.loadMWProgramWeek(week,true);
 const a=data?.performanceIntelligence;
 if(!a||!target.isConnected)return;
 const note=root.document.createElement('p');
 note.textContent=[a.directive?.[kind],a.directive?.recovery,a.directive?.progression].filter(Boolean).join(' ');
 target.appendChild(note);
};
})(typeof window==='undefined'?globalThis:window);
