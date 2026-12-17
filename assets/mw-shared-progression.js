/* Shared presentation for athlete and coach progression. Data stays in each authorized view. */
(function(root){
  'use strict';
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const number=v=>Number.isFinite(Number(v))&&Number(v)>0?Number(v):null;
  function overview(data={}){
    const lifts=(data.lifts||[]).filter(x=>number(x.value)&&['lb','lbs','kg','kgs'].includes(String(x.unit||'').toLowerCase()));
    const normalized=x=>Number(x.value)*(/^kg/i.test(x.unit)?1:0.45359237);
    const max=Math.max(0,...lifts.map(normalized));
    const pace=data.pace!=null&&Number.isFinite(Number(data.pace))&&Number(data.pace)>=0&&Number(data.pace)<=100?Number(data.pace):null;
    const facts=(data.facts||[]).filter(x=>x&&x[1]!=null);
    const status=['attention','watch','track','baseline'].includes(data.status)?data.status:'baseline';
    const card=(title,body)=>'<section class="mwsp-card"><h3>'+esc(title)+'</h3>'+body+'</section>';
    let html='';
    if(data.session)html+=card('TODAY’S SESSION','<strong>'+esc(data.session)+'</strong>'+(data.sessionNote?'<p>'+esc(data.sessionNote)+'</p>':''));
    if(data.latest)html+=card('LATEST MEASURED PRACTICE','<strong>'+esc(data.latest)+'</strong>'+(pace!==null?'<div class="mwsp-pace">'+pace+'% target pace</div><div class="mwsp-track"><i style="width:'+pace+'%"></i></div>':'')+(data.latestNote?'<p>'+esc(data.latestNote)+'</p>':''));
    if(data.journey)html+=card('Your training journey','<strong>'+esc(data.journey)+'</strong>'+(data.journeyNote?'<p>'+esc(data.journeyNote)+'</p>':'')+(number(data.percent)?'<div class="mwsp-track"><i style="width:'+Math.min(100,Number(data.percent))+'%"></i></div>':''));
    if(data.stats?.length)html+='<div class="mwsp-stats">'+data.stats.map(x=>'<div><strong>'+esc(x[0])+'</strong><small>'+esc(x[1])+'</small></div>').join('')+'</div>';
    if(lifts.length)html+=card('WEIGHTLIFTING PROGRESSION',lifts.map(x=>'<div class="mwsp-lift"><div><strong>'+esc(x.name)+'</strong><small>'+esc(x.value+' '+x.unit+(x.note?' · '+x.note:''))+'</small></div><div class="mwsp-track"><i style="width:'+(100*normalized(x)/max)+'%"></i></div></div>').join('')+'<p>Bars compare recorded loads. Open detailed history for changes over time.</p>');
    if(data.starts)html+=card('STARTS & ACCELERATION','<p>'+esc(data.starts)+'</p>');
    if(data.response)html+='<section class="mwsp-response" data-status="'+status+'"><small>HOW YOU ARE RESPONDING</small><strong>'+esc(data.response)+'</strong>'+(data.responseNote?'<p>'+esc(data.responseNote)+'</p>':'')+'<div class="mwsp-response-grid"><div>'+(pace!==null?'<small>TARGET PACE</small><strong>'+pace+'%</strong><div class="mwsp-track"><i style="width:'+pace+'%"></i></div>':'')+(data.trend?'<small>PERFORMANCE TREND</small><strong>'+esc(data.trend)+'</strong>':'')+'</div><div class="mwsp-facts">'+facts.map(x=>'<div><span>'+esc(x[0])+'</span><b>'+esc(x[1])+'</b></div>').join('')+'</div></div>'+(data.action?'<div class="mwsp-action"><b>Coach action </b>'+esc(data.action)+'</div>':'')+'</section>';
    return '<div class="mwsp-overview">'+html+'</div>';
  }
  function evolve(e,entries){
    const count=entries.length,days=Number(e.practiceDays)||0;
    const lifts=(e.strengthProgression||[]).filter(s=>s.points?.length).map(s=>({name:s.exercise,value:s.points.at(-1).value,unit:s.unit,note:s.reps+' reps'}));
    const starts=(e.benchmarkProgression||[]).filter(s=>Number(s.distance_m)<=60&&s.intent==='acceleration'&&s.points?.length);
    return {latest:count?'Latest practice · '+entries[0].date:null,latestNote:count?'Coach-assigned practice saved in your journal.':null,
      journey:days?days+' practice day'+(days===1?'':'s')+' this month':'Your journal starts here',
      journeyNote:'Practice activity for the selected month.',response:count?'PRACTICE RECORDED':'BUILDING BASELINE',status:'baseline',responseNote:count?'Review your saved results with your coach to assess your response.':'Log practice to start building your development history.',facts:[['Practice days',days],['Strength sets',e.strengthSets||0]],stats:[[count,'PRACTICES'],[e.strengthSets||0,'STRENGTH SETS']],lifts,
      starts:starts.length?starts.length+' recorded acceleration series.':'No eligible starts or acceleration results saved this month.'};
  }
  function coach(perf,athlete,enabled){
    const sprint=perf?.sprint, strength=perf?.strength, latest=enabled?sprint?.latest:null;
    const flags=enabled?(perf?.flags||[]):[];
    const flag=flags.find(f=>f.level==='attention')||flags.find(f=>f.level==='watch');
    const trend=enabled?sprint?.trend:null, max=strength?.max_progression;
    const names=[['Power clean','power_clean'],['Front squat','front_squat'],['Back squat','back_squat'],['Deadlift','deadlift']];
    const lifts=names.map(([name,key])=>({name,value:max?.changes?.[key]?.current,unit:max?.weight_unit||'lb',note:max?.changes?.[key]?.delta==null?'no newer max':(max.changes[key].delta>=0?'+':'')+max.changes[key].delta+' '+(max.weight_unit||'lb')})).filter(x=>number(x.value));
    const week=number(athlete.current_week);
    return {journey:week?'Week '+week+' of 41':null,journeyNote:'Current assigned program week.',percent:week?week/41*100:null,
      latest:latest?'Latest measured practice':null,latestNote:latest?(latest.rep_count||0)+' recorded reps':null,
      stats:enabled?[[sprint?.session_count||0,'SPRINT SESSIONS'],[strength?.session_count||0,'STRENGTH CHECK-INS']]:[],
      lifts:enabled?lifts:[],starts:enabled?'See detailed history for recorded sprint events and acceleration.':null,
      pace:latest?.execution_score_pct,response:enabled?(flag?(flag.level==='attention'?'NEEDS ATTENTION':'WATCH'):trend&&trend!=='insufficient_data'?'ON TRACK':'BUILDING BASELINE'):null,
      status:flag?.level||((trend&&trend!=='insufficient_data')?'track':'baseline'),
      responseNote:flag?.message||'Review recorded training response with the athlete.',
      trend:trend?String(trend).replaceAll('_',' '):null,
      facts:[['Workload',enabled?(sprint?.session_count||0)+' sessions':null],['Strength',enabled?String(strength?.response_trend||'insufficient_data').replaceAll('_',' '):null]],
      action:flag?.message?'Review recent results before changing the workload.':'Continue reviewing saved results with the athlete.'};
  }
  root.MWSharedProgression={overview,evolve,coach};
})(typeof window!=='undefined'?window:globalThis);
