/* All eligible dashboards. Callers supply only the current authorized program. */
(function(root){
'use strict';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const date=r=>String(r.date_recorded||r.recorded_at||r.date||'').slice(0,10);
const valid=d=>/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().startsWith(d);
const eventName=v=>String(v||'').toLowerCase().trim().replace(/^(\d+)\s*(?:m|meters?|metres?)?$/,'$1m');
function source(r){
 const s=r.approval_status||r.record_status;
 if(/pending|rejected/.test(s))return s;
 return r.verified?'Verified':/^(approved|verified|coach_approved)$/.test(s)?'Coach approved':'Provisional';
}
function trend(rows,lift=false){
 const days=new Map();
 for(const r of rows){
  const d=date(r),v=Number(lift?r.weight:r.time_seconds);
  if(!valid(d)||!Number.isFinite(v)||v<=0||/pending|rejected/.test(source(r)))continue;
  const group=JSON.stringify([r.revision,r.assignment_id,r.timing_method,r.phase,r.intent_group,r.distance_m,r.intensity_percent,r.rest_target,r.surface,r.wind,r.readiness_band,r.workload_band,r.reps,r.unit,source(r)]);
  const key=d+'|'+group;
  if(!days.has(key)||(lift?v>days.get(key).v:v<days.get(key).v))days.set(key,{d,v,group,r});
 }
 const all=[...days.values()].sort((a,b)=>a.d.localeCompare(b.d));
 const points=all.filter(p=>p.group===all.at(-1).group),last=points.at(-1);
 const delta=points.slice(-3).map(p=>p.v*(lift?1:-1));
 const [a,b,c]=delta;
 const status=!last?'Awaiting result':points.length===1?'Baseline recorded':points.length===2?'Early trend':
 a<b&&b<c?'Improving':a>b&&b>c?'Declining':Math.max(...delta)-Math.min(...delta)<=Math.abs(c)*.005?'Stable':'Developing';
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
function panel({assessment,sourceWeek,elite=false,week,phase,focus,records=[],track=[],lifts=[],checkpoints=[],readiness,alert,meet,taper,total}){
 const w=Number(week)||0;
 const stages=['Foundation','Pre-Competition','Competition','Peak / Championship'];
 if(elite){total=41;phase=phase||(w?stages[w<=10?0:w<=20?1:w<=32?2:3]:null);if(!taper&&sourceWeek>=38)taper="Active";}
 const next=checkpoints.find(x=>x.status==='pending'||x.status==='scheduled')?.scheduled_for;
 const test=elite&&(!sourceWeek||sourceWeek===w)&&w&&[10,20,32].find(n=>n>=w);
 const upcoming=next||(test?'Week '+test:'No checkpoint scheduled');
 const score=readiness!=null&&Number.isFinite(+readiness)&&+readiness>=0&&+readiness<=100?Math.round(readiness)+'%':'Building baseline';
 function card(name,rows,lift=false,context=''){
  const {last,status,points}=trend(rows,lift);
  const unit=lift?' '+(last?.r.unit||''):'s';
  const value=last?(lift?last.v:last.v.toFixed(2))+unit:'—';
  const detail=last?[last.d,lift?'':source(last.r),points.length+' comparable days',points.length>=3?'Reliable trend':''].filter(Boolean).join(' · '):rows.some(r=>r.time_seconds>0&&!date(r))?'Undated mark · '+Number(rows.find(r=>r.time_seconds>0&&!date(r)).time_seconds).toFixed(2)+'s · Add the result date.':'Save a dated result to begin.';
  return '<details><summary>'+esc(name)+'<b>'+esc(value)+'</b>'+plot(points,lift)+'<small data-state="'+status+'">'+status+'</small></summary>'+esc(detail+(context?' · '+context:''))+'</details>';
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
 const status=flag||alert||(review?'Watch':speed.includes('Improving')?'Improving':speed.includes('Stable')?'Stable':'Developing');
 const action=assessment?.directive?.progression||(alert||review?'Review recent results and recovery with your coach.':!speed.length||speed.every(s=>s==='Baseline recorded')?'Log a comparable sprint test to assess speed.':'Repeat the same test conditions at your next checkpoint.');
 const position=w?'Week '+w+(total?' of '+total:''):'Training history';
 return '<article class="mwdev"><header><small>'+esc(elite?'ELITE 41 · '+(phase||'Season'):phase||'Your program')+'</small><h2>'+esc(position)+'</h2><strong>'+esc(status)+'</strong> · Competition readiness · '+esc(score)+'<p>'+esc(focus||'Review your latest training')+'</p>Next test · '+esc(upcoming)+'<p>'+esc(action)+'</p></header>'+
 '<div class="events">'+[100,200,400].map(n=>card(n+'m',records.filter(r=>eventName(r.event)===n+'m'),false,support(n))).join('')+'</div>'+
 (total&&w?'<h3>Season runway</h3><progress aria-label="Program week" max="'+Number(total)+'" value="'+w+'"></progress>'+(elite?stages.map(s=>s===phase?'<strong>'+s+'</strong>':s).join(' · '):esc(phase)):'')+
 (meet?'<p>Meet · '+esc(meet)+'</p>':'')+(taper?'<p>Taper · '+esc(taper)+'</p>':'')+
 (assessment?.directive?'<details><summary>Track, strength & recovery</summary>'+[assessment.explanation,assessment.directive.track,assessment.directive.strength,assessment.directive.recovery].map(v=>'<p>'+esc(v)+'</p>').join('')+'</details>':'')+
 '<h3>Training response</h3>'+(latest?esc(date(latest)+' · '+response(session)):'Save a practice to see your response.')+
 [...buckets].map(([name,rs])=>rs.every(r=>r.speed_test_eligible===true)?card(name,rs):'<p>'+esc(name)+' · '+rs.length+' training reps</p>').join('')+
 [...strength].map(([name,rs])=>card(name,rs,true)).join('')+
 (states.includes('Improving')&&speed.includes('Improving')?'<p>Both lifting and sprint tests improved. Check the dates before drawing a connection.</p>':'')+
 '</article>';
}
root.MWDevelopment={trend,panel,response,eventName,source};
})(typeof window==='undefined'?globalThis:window);
