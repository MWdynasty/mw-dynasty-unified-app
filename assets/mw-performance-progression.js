(function(){
  'use strict';
  if(!location.pathname.startsWith('/athlete'))return;

  var base=window.MW_SUPABASE_URL||'https://keqgunlfwhjgcsurynef.supabase.co';
  var key=window.MW_SUPABASE_KEY||'sb_publishable_JWCLQzrdWA_ZmvbpV5urVg_rcT6NECm';
  var groups=['acceleration','maximum_velocity','speed_endurance','competition','tempo','technical','unclassified'];
  var names={acceleration:'Starts & acceleration',maximum_velocity:'Top speed',speed_endurance:'Speed endurance',competition:'Race / time trial',tempo:'Tempo',technical:'Technique practice',unclassified:'Other'};
  var speedEligible=new Set(['acceleration','maximum_velocity','speed_endurance','competition']);
  var ns='http://www.w3.org/2000/svg';

  function session(){
    try{
      var storage=window.MWAccountStorage||{local:localStorage,session:sessionStorage};
      return JSON.parse(storage.local.getItem('mwSupabaseSession')||storage.session.getItem('mwSupabaseSession')||'null');
    }catch(e){return null}
  }
  function node(tag,text,className){var out=document.createElement(tag);if(text!=null)out.textContent=text;if(className)out.className=className;return out}
  function lastOf(list){return list[list.length-1]}
  function previousOf(list){return list[list.length-2]}
  function number(value,digits){var n=Number(value);return Number.isFinite(n)?n.toFixed(digits==null?2:digits):'—'}
  function dateOf(row){var d=new Date(row.recorded_at);return Number.isNaN(d.getTime())?null:d}
  function dayKey(date){return date.getFullYear()+'-'+String(date.getMonth()+1).padStart(2,'0')+'-'+String(date.getDate()).padStart(2,'0')}
  function bucketKey(date,row,period){
    if(period==='month')return date.getFullYear()+'-'+String(date.getMonth()+1).padStart(2,'0');
    return row.program_week?'W'+row.program_week:dayKey(date);
  }
  function bucketLabel(key,period){
    if(period==='month'){
      var parts=key.split('-');return new Date(Number(parts[0]),Number(parts[1])-1,1).toLocaleDateString(undefined,{month:'short',year:'2-digit'});
    }
    return key.startsWith('W')?key:key.slice(5);
  }
  function sessionPoints(rows,selector){
    var sessions=new Map();
    rows.forEach(function(row){
      if(!selector(row))return;
      var date=dateOf(row);if(!date)return;
      var sessionId=[row.workout_cycle_id||'',row.workout_key||'',row.program_week||'',row.program_day||'',dayKey(date)].join('|');
      var point=sessions.get(sessionId);
      var t=Number(row.time_seconds);if(!Number.isFinite(t)||t<=0)return;
      if(!point||t<point.value)sessions.set(sessionId,{value:t,date:date,row:row});
    });
    return [...sessions.values()].sort(function(a,b){return a.date-b.date});
  }
  function bySession(rows,selector,period){
    var periods=new Map();
    sessionPoints(rows,selector).forEach(function(point){
      var key=bucketKey(point.date,point.row,period),prior=periods.get(key);
      if(!prior||point.value<prior.value)periods.set(key,{...point,key:key});
    });
    return [...periods.values()].sort(function(a,b){return a.date-b.date});
  }
  function strengthSessions(rows,exercise,period){
    var sessions=new Map();
    rows.forEach(function(row){
      if(row.exercise+'|'+row.unit!==exercise)return;
      var date=dateOf(row);if(!date)return;
      var id=[row.training_cycle_key||'',row.program_week||'',row.program_day||'',dayKey(date)].join('|');
      var value=Number(row.estimated_1rm);if(!Number.isFinite(value)||value<=0)return;
      var prior=sessions.get(id);if(!prior||value>prior.value)sessions.set(id,{value:value,date:date,row:row});
    });
    var periods=new Map();
    sessions.forEach(function(point){
      var k=bucketKey(point.date,point.row,period),prior=periods.get(k);
      if(!prior||point.value>prior.value)periods.set(k,{...point,key:k});
    });
    return [...periods.values()].sort(function(a,b){return a.date-b.date});
  }
  function groupOptions(rows){
    var found=new Set(rows.map(function(r){return groups.includes(r.intent_group)?r.intent_group:'unclassified'}));
    return groups.filter(function(g){return found.has(g)});
  }
  function drawChart(parent,points,kind,label){
    if(!points.length){
      var empty=node('div',null,'mwpi-emptyGraph'),placeholder=node('div',null,'mwpi-placeholder');
      empty.appendChild(placeholder);empty.appendChild(node('p','Your first result will appear here.','mwpi-empty'));
      parent.appendChild(empty);return;
    }
    var svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 360 190');svg.setAttribute('role','img');svg.setAttribute('aria-label',label);svg.classList.add('mwpi-chart');
    var values=points.map(function(p){return p.value}),min=kind==='execution'?0:Math.min.apply(null,values),max=kind==='execution'?100:Math.max.apply(null,values),span=Math.max(max-min,Math.abs(max)*.025,.01);
    var left=42,right=344,top=18,bottom=145;
    [0,1,2].forEach(function(i){var y=top+(bottom-top)*i/2;var line=document.createElementNS(ns,'line');line.setAttribute('x1',left);line.setAttribute('x2',right);line.setAttribute('y1',y);line.setAttribute('y2',y);line.setAttribute('stroke','#283a49');line.setAttribute('stroke-width','1');svg.appendChild(line)});
    var coordinates=points.map(function(point,index){
      var x=points.length===1?(left+right)/2:left+(right-left)*index/(points.length-1);
      var fraction=kind==='speed'?(max-point.value)/span:(point.value-min)/span;
      var y=points.length===1&&kind!=='execution'?(top+bottom)/2:top+10+(bottom-top-20)*(1-fraction);
      return {x:x,y:y,point:point};
    });
    var path=document.createElementNS(ns,'path');path.setAttribute('d',coordinates.map(function(p,i){return (i?'L':'M')+p.x+' '+p.y}).join(' '));path.setAttribute('fill','none');path.setAttribute('stroke','#f3c768');path.setAttribute('stroke-width','3');path.setAttribute('stroke-linecap','round');path.setAttribute('stroke-linejoin','round');svg.appendChild(path);
    coordinates.forEach(function(c){
      var circle=document.createElementNS(ns,'circle');circle.setAttribute('cx',c.x);circle.setAttribute('cy',c.y);circle.setAttribute('r','6');circle.setAttribute('fill','#f3c768');circle.setAttribute('stroke','#101b29');circle.setAttribute('stroke-width','2');
      var tip=document.createElementNS(ns,'title');tip.textContent=kind==='speed'?number(c.point.value,2)+' seconds · '+names[c.point.row.intent_group]+' · '+c.point.date.toLocaleDateString():kind==='execution'?number(c.point.value,0)+'% of reps met target · '+c.point.date.toLocaleDateString():number(c.point.value,1)+' estimated lift · '+c.point.row.weight+' '+c.point.row.unit+' × '+c.point.row.reps+' · '+c.point.date.toLocaleDateString();circle.appendChild(tip);svg.appendChild(circle);
    });
    var first=points[0],last=lastOf(points);
    [[left,bucketLabel(first.key,parent.dataset.period)],[right,bucketLabel(last.key,parent.dataset.period)]].filter(function(pair,index,arr){return index===0||pair[1]!==arr[0][1]}).forEach(function(pair){var txt=document.createElementNS(ns,'text');txt.setAttribute('x',points.length===1?'50%':pair[0]);txt.setAttribute('y','171');txt.setAttribute('fill','#aebdcc');txt.setAttribute('font-size','10');txt.setAttribute('text-anchor',points.length===1?'middle':pair[0]===left?'start':'end');txt.textContent=pair[1];svg.appendChild(txt)});
    var suffix=kind==='speed'?'s':kind==='execution'?'%':' '+(points[0]?.row?.unit||'');
    var digits=kind==='speed'?2:kind==='execution'?0:1;
    [[kind==='speed'?min:max,23],[kind==='speed'?max:min,147]].forEach(function(axis){var txt=document.createElementNS(ns,'text');txt.setAttribute('x','4');txt.setAttribute('y',axis[1]);txt.setAttribute('fill','#aebdcc');txt.setAttribute('font-size','9');txt.textContent=number(axis[0],digits)+suffix;svg.appendChild(txt)});
    parent.appendChild(svg);
    parent.appendChild(node('p',points.length===1?'One saved result so far.':kind==='speed'?'For sprint times, a lower number means you ran faster.':kind==='execution'?'How to read: this is the percent of reps that hit the target; higher is better.':'How to read: higher dots mean a higher estimated lift.','mwpi-chart-note'));
  }
  function style(){
    if(document.getElementById('mwpi-style'))return;
    var s=node('style');s.id='mwpi-style';s.textContent="#mw-performance-progression{margin:12px 0 24px;padding:16px;border:1px solid #9b7a39;border-radius:18px;background:#101b29;color:#f7f5ef;font:14px system-ui}#mw-performance-progression h2{font-size:22px;letter-spacing:.03em;color:#f3c768;margin:0 0 4px}#mw-performance-progression .mwpi-sub{color:#aebdcc;margin:0 0 10px}#mw-performance-progression h3{color:#f1c466;font-size:17px;margin:18px 0 8px}.mwpi-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;margin:10px 0 16px}.mwpi-card,.mwpi-panel{background:#0a1521;border:1px solid #334657;border-radius:12px;padding:11px;margin:8px 0}.mwpi-card strong{display:block;font-size:21px}.mwpi-card small{display:block;color:#afbecd;margin-top:3px;font-size:12px;line-height:1.2}.mwpi-card .mwpi-answer-value{font-size:17px;line-height:1.15;overflow-wrap:anywhere}.mwpi-card .mwpi-answer-detail{display:block;color:#b8c5d1;font-size:11px;line-height:1.3;margin-top:6px}.mwpi-controls{display:grid;grid-template-columns:repeat(auto-fit,minmax(118px,1fr));gap:8px;margin:10px 0}.mwpi-controls label{display:block;color:#afbecd;font-size:11px}.mwpi-controls select{width:100%;margin-top:5px;padding:9px 10px;border:1px solid #405568;border-radius:8px;background:#0a1521;color:#f7f5ef;font-size:14px}.mwpi-chart{display:block;width:100%;height:auto;min-height:150px}.mwpi-empty,.mwpi-chart-note,.mwpi-legend{color:#b8c5d1;font-size:12px;line-height:1.45}.mwpi-result{color:#f3c768;font-weight:800;margin:6px 0 0;font-size:13px}.mwpi-panel-title{display:block;color:#d8e0e7;font-size:13px;margin:0 0 2px}.mwpi-selector-help{color:#b8c5d1;font-size:12px;line-height:1.45;margin:8px 0}.mwpi-archive{margin:12px 0 0;border:1px solid #334657;border-radius:12px;background:#0a1521}.mwpi-archive>summary{padding:13px;color:#f3c768;font-weight:800;cursor:pointer;letter-spacing:.04em}.mwpi-archive>.mwProgressSection{margin:0;padding:0;border:0;background:transparent}.mwpi-archive[open]{padding:0 12px 12px}.mwpi-archive>.mwProgressHero,.mwpi-archive>.mwProgressStats,.mwpi-archive>.mwDevelopmentGuide,.mwpi-archive>.mwVelocityInsights,.mwpi-archive>.mwProgressSection{margin-top:10px}.mwpi-panel h3{color:#f1c466;font-size:16px;margin:0 0 8px}.mwpi-emptyGraph{padding:10px 12px;color:#aebdcc;font-size:12px}.mwpi-placeholder{height:92px;border-bottom:1px solid #334657;border-left:1px solid #334657;position:relative;margin:0 0 8px}.mwpi-placeholder:after{content:'';position:absolute;left:8%;right:8%;top:50%;border-top:2px dashed #405568}.mwpi-chart-note{margin:5px 0 0}#mw-performance-progression .mwpi-controls select{font-size:13px}@media(max-width:420px){#mw-performance-progression{padding:13px}.mwpi-grid{gap:5px}.mwpi-card{padding:9px}.mwpi-card strong{font-size:18px}.mwpi-card .mwpi-answer-value{font-size:15px}.mwpi-card .mwpi-answer-detail{font-size:10px}.mwpi-card small{font-size:11px}.mwpi-controls{grid-template-columns:1fr 1fr}}#mw-performance-progression .mwpi-journey,#mw-performance-progression .mwpi-help,#mw-performance-progression .mwpi-more{background:#0a1521;border:1px solid #334657;border-radius:14px;padding:13px;margin:10px 0}#mw-performance-progression .mwpi-journey-title{margin:0 0 8px;color:#f3c768;font-size:15px;letter-spacing:.02em}#mw-performance-progression .mwpi-journey-week{display:block;color:#fff;font-size:21px}#mw-performance-progression .mwpi-journey-note{margin:4px 0 9px;color:#c7d1dc;font-size:13px;line-height:1.4}.mwpi-week-track{height:10px;background:#283a49;border-radius:99px;overflow:hidden}.mwpi-week-fill{display:block;height:100%;background:linear-gradient(90deg,#15c8df,#f3c768);border-radius:99px;transition:width .2s ease}.mwpi-help>summary,.mwpi-more>summary{cursor:pointer;color:#f3c768;font-weight:800;list-style:none}.mwpi-help>summary::-webkit-details-marker,.mwpi-more>summary::-webkit-details-marker{display:none}.mwpi-help>summary:after,.mwpi-more>summary:after{content:'＋';float:right;color:#fff}.mwpi-help[open]>summary:after,.mwpi-more[open]>summary:after{content:'−'}.mwpi-tips{margin:10px 0 0;padding-left:20px;color:#d3dbe3;font-size:13px;line-height:1.55}.mwpi-tips li+li{margin-top:5px}.mwpi-more>div{padding-top:5px}#mw-performance-progression .mwpi-card .mwpi-answer-detail{font-size:12px;line-height:1.35}#mw-performance-progression .mwpi-card .mwpi-answer-value{font-size:17px}#mw-performance-progression .mwpi-data-status{border:1px solid #405568;border-radius:12px;background:#07131f;padding:12px;margin:10px 0;color:#dce5ed;line-height:1.45}#mw-performance-progression .mwpi-data-status b{display:block;color:#f3c768;font-size:13px;margin-bottom:4px}#mw-performance-progression .mwpi-data-status small{display:block;color:#b8c5d1;font-size:11px;margin-top:5px}.mwProgressProgramSummary{display:grid;grid-template-columns:1fr;gap:8px;padding:10px;border:1px solid #334657;border-radius:12px;background:#0a1521}.mwProgressProgramSummary p{margin:0;color:#b8c5d1}.mwProgressProgramSummary button,.mwpi-add-benchmark{grid-column:1/-1;padding:10px;border:0;border-radius:9px;background:#e9bd62;color:#071019;font-weight:800}.mwpi-benchmark-form{display:grid;gap:8px;margin-top:10px}.mwpi-benchmark-form input,.mwpi-benchmark-form select{width:100%;box-sizing:border-box;padding:10px;border:1px solid #405568;border-radius:8px;background:#0a1521;color:#f7f5ef}.mwpi-benchmark-form label{color:#b8c5d1;font-size:12px}.mwpi-benchmark-form button{padding:11px;border:0;border-radius:9px;background:#e9bd62;color:#071019;font-weight:800}";
    s.textContent+='.mwProgressProgramSummary button{grid-column:1/-1}.mwpi-strength-snapshot{margin-top:12px}.mwpi-lift-row{display:grid;grid-template-columns:125px minmax(0,1fr) 54px;gap:9px;align-items:center;margin:13px 0}.mwpi-lift-label strong,.mwpi-lift-label small{display:block}.mwpi-lift-label small{color:#afbecd;font-size:11px;margin-top:3px}.mwpi-lift-track{height:12px;border-radius:99px;background:#283a49;overflow:hidden}.mwpi-lift-track span{display:block;height:100%;border-radius:inherit;background:linear-gradient(90deg,#15c8df,#f3c768)}.mwpi-lift-delta{text-align:right;color:#f3c768;font-weight:800;font-size:12px}.mwpi-lift-note{color:#b8c5d1;font-size:12px;line-height:1.45;margin-top:10px}.mwpi-glance-bar{height:12px;border-radius:99px;background:#283a49;overflow:hidden;margin:6px 0 9px}.mwpi-glance-bar span{display:block;height:100%;border-radius:inherit;background:linear-gradient(90deg,#35d6a2,#f3c768)}.mwpi-glance-dots{display:flex;gap:7px;margin-top:7px}.mwpi-glance-dots i{width:22px;height:22px;border-radius:50%;display:grid;place-items:center;color:#071019;font-style:normal;font-size:11px;font-weight:900}.mwpi-journey-visual{margin-top:12px}.mwpi-week-track{height:10px;background:#283a49;border-radius:99px;overflow:hidden}.mwpi-week-fill{display:block;height:100%;border-radius:inherit;background:linear-gradient(90deg,#15c8df,#f3c768)}@media(max-width:420px){.mwpi-lift-row{grid-template-columns:105px minmax(0,1fr) 44px;gap:7px}}';
    s.textContent+='.mwpi-session-action{margin-top:10px;padding:11px 14px;border:0;border-radius:9px;background:#e9bd62;color:#071019;font-weight:800;cursor:pointer}.mwpi-response{position:relative;overflow:hidden;padding:18px;border-radius:16px;background:linear-gradient(145deg,#0a1724,#10263a);border:1px solid #3e566b;margin:10px 0 14px}.mwpi-response:before{content:"";position:absolute;inset:-40% -10% auto;height:140px;background:radial-gradient(ellipse at center,rgba(53,214,162,.28),transparent 68%);pointer-events:none}.mwpi-response-head,.mwpi-response-body,.mwpi-response-action{position:relative;z-index:1}.mwpi-response-kicker{font-size:12px;letter-spacing:.08em;color:#d3dbe3;font-weight:800}.mwpi-response-status{font-size:27px;line-height:1.05;margin:6px 0;color:#62ef91}.mwpi-response-sub{margin:0;color:#dce5ed;font-size:13px}.mwpi-response-body{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(120px,.8fr);gap:14px;margin-top:16px}.mwpi-response-bar{height:13px;border-radius:99px;background:#273e50;overflow:hidden;margin:7px 0 12px}.mwpi-response-bar span{display:block;height:100%;border-radius:inherit;background:linear-gradient(90deg,#35d6a2,#f3c768)}.mwpi-response-trend{height:62px;width:100%;display:block}.mwpi-response-signals{border-left:1px solid #3e566b;padding-left:12px}.mwpi-response-signal{display:flex;justify-content:space-between;gap:8px;padding:7px 0;border-bottom:1px solid #30485b;font-size:12px;color:#b8c5d1}.mwpi-response-signal b{color:#f7f5ef;text-align:right}.mwpi-response-action{margin-top:14px;border:1px solid #e9bd62;border-radius:10px;padding:11px 13px;color:#f3c768;font-weight:800;font-size:13px}.mwpi-response-action span{color:#f7f5ef;font-weight:600;margin-left:8px}@media(max-width:420px){.mwpi-response-body{grid-template-columns:1fr}.mwpi-response-signals{border-left:0;border-top:1px solid #3e566b;padding:8px 0 0}.mwpi-response-status{font-size:24px}}';
    document.head.appendChild(s);
  }
  function mount(){
    var view=document.getElementById('progress');
    document.querySelector('#home .mwHomeProgress')?.remove();
    if(!view||document.getElementById('mw-performance-progression'))return false;
    style();
    var section=node('section');section.id='mw-performance-progression';section.setAttribute('aria-labelledby','mwpi-title');
    section.appendChild(node('h2','Your Progress'));section.querySelector('h2').id='mwpi-title';
    section.appendChild(node('p','See your workouts, best times, and lifts over time.','mwpi-sub'));
    section.appendChild(node('p','Read the chart from left to right: each dot shows one week or month.','mwpi-selector-help'));
    var content=node('div','Loading your saved results…');content.id='mwpi-content';section.appendChild(content);
    var practiceSection=view.querySelector('#mwPracticeProgressResults')?.closest('.mwProgressSection');
    if(practiceSection){
      var practiceTitle=practiceSection.querySelector('.mwProgressTitle');if(practiceTitle)practiceTitle.remove();
    }
    var legacy=[view.querySelector('.mwProgressPulseCard'),view.querySelector('.mwProgressMilestones'),view.querySelector('.mwProgressHero'),view.querySelector('.mwProgressStats'),view.querySelector('.mwDevelopmentGuide'),view.querySelector('.mwVelocityInsights'),view.querySelector('.mwKidAction'),view.querySelector('.mwKidDetails')].concat(Array.from(view.querySelectorAll('.mwProgressSection')));
    var hiddenLegacy=node('div');hiddenLegacy.className='mwpi-legacy-data';hiddenLegacy.style.display='none';hiddenLegacy.setAttribute('aria-hidden','true');
    legacy.filter(function(item){return item&&item!==practiceSection}).forEach(function(item){hiddenLegacy.appendChild(item)});
    view.appendChild(hiddenLegacy);
    var header=view.querySelector('.top');
    if(header)header.insertAdjacentElement('afterend',section);else view.insertBefore(section,view.firstChild);
    var loading=false;
    var load=function(attempt){
      if(loading)return;
      var s=session();
      if(!s||!s.access_token){
        if(attempt<20){content.textContent='Loading your saved performances…';setTimeout(function(){load(attempt+1)},400);return}
        content.textContent='Your saved progression will appear here when your athlete session is ready. Reopen Progression to try again.';return
      }
      loading=true;
      // Only show the initial loading copy when there is no dashboard yet.
      // Refreshes must leave the last good visual in place.
      if(!content.querySelector('.mwProgressStats,.mwpi-response,.mwpi-glance'))content.textContent='Loading your saved performances…';
      var controller=typeof AbortController==='function'?new AbortController():null;
      var timeout= setTimeout(function(){controller?.abort()},8000);
      fetch((window.MW_SUPABASE_URL||base)+'/rest/v1/rpc/mw_get_performance_progression_history',{method:'POST',headers:{apikey:window.MW_SUPABASE_KEY||key,Authorization:'Bearer '+s.access_token,'Content-Type':'application/json'},body:'{}',cache:'no-store',signal:controller?.signal})
        .then(async function(r){var d=await r.json();if(!r.ok)throw Error(d.message||'Unable to load progression');return d})
        .then(async function(data){
          try{
            var response=await fetch((window.MW_SUPABASE_URL||base)+'/rest/v1/rpc/mw_get_athlete_progression_records',{method:'POST',headers:{apikey:window.MW_SUPABASE_KEY||key,Authorization:'Bearer '+s.access_token,'Content-Type':'application/json'},body:'{}',cache:'no-store',signal:controller?.signal});
            var history=await response.json();if(!response.ok)throw Error(history.message||'Strength history unavailable');
            render({...data,strength_max_history:Array.isArray(history?.strength_max_history)?history.strength_max_history:[],personal_records:Array.isArray(history?.personal_records)?history.personal_records:[]});
          }catch(error){render({...data,strength_max_history:[],strength_max_history_unavailable:true})}
        }).catch(function(error){
          if(!content.querySelector('.mwProgressStats,.mwpi-response,.mwpi-glance'))content.innerHTML='<p class="mwpi-empty">Progression is taking longer than expected. Check your connection and try again.</p><button type="button" class="mwpi-session-action" onclick="window.MW_REFRESH_PERFORMANCE_PROGRESSION?.()">Try again</button>';
        }).finally(function(){clearTimeout(timeout);loading=false});
    };
    window.MW_REFRESH_PERFORMANCE_PROGRESSION=function(){load(0)};
    window.addEventListener('mw:today-session-ready',function(){if(document.getElementById('progress')?.classList.contains('active'))window.MW_REFRESH_PERFORMANCE_PROGRESSION?.()});
    window.addEventListener('mw:sync',function(event){
      var detail=event&&event.detail||{};
      if(detail.source==='program'&&document.getElementById('progress')?.classList.contains('active')) window.MW_REFRESH_PERFORMANCE_PROGRESSION?.();
    });
    load(0);
    return true;
  }
  function renderStrengthMaxHistory(parent,rows,unavailable){
    var section=node('section',null,'mwpi-max-history');
    section.appendChild(node('h3','WEIGHTLIFTING PROGRESSION'));
    section.appendChild(node('p','Strength max history across your saved lifts.','mwpi-chart-note'));
    if(unavailable){section.appendChild(node('p','Strength max history is temporarily unavailable.','mwpi-chart-note'));parent.appendChild(section);return}
    var labels=[['Power clean','power_clean_max'],['Front squat','front_squat_max'],['Back squat','back_squat_max'],['Deadlift','deadlift_max']];
    var items=labels.map(function(item){
      var points=(rows||[]).filter(function(row){var value=Number(row[item[1]]);return Number.isFinite(value)&&value>0}).sort(function(a,b){return new Date(a.recorded_at)-new Date(b.recorded_at)});
      if(!points.length)return null;
      var first=points[0],last=lastOf(points),unit=last.weight_unit||first.weight_unit||'lb',delta=Number(last[item[1]])-Number(first[item[1]]);
      var text=item[0]+': '+number(last[item[1]],1)+' '+unit+' latest';
      if(points.length>1)text+=' · '+(delta>0?'+':'')+number(delta,1)+' '+unit+' since first record';
      if(last.recorded_at)text+=' · '+new Date(last.recorded_at).toLocaleDateString();
      return text;
    }).filter(Boolean);
    section.appendChild(node('p',items.length?items.join('  |  '):'No strength max records saved yet.','mwpi-result'));
    parent.appendChild(section);
  }
  function renderPersonalRecords(parent,rows){
    var section=node('section',null,'mwpi-personal-records');
    section.appendChild(node('h3','SPRINT PERFORMANCE RECORDS'));
    var visible=(rows||[]).filter(function(row){return row.record_status!=='rejected'});
    var items=visible.filter(function(row){return Number(row.time_seconds)>0}).map(function(row){
      var text=String(row.event||'Sprint')+': '+number(row.time_seconds,2)+'s';
      if(row.date_recorded){var dateText=String(row.date_recorded),recorded=/^\\d{4}-\\d{2}-\\d{2}$/.test(dateText)?new Date(dateText+'T00:00:00'):new Date(dateText);text+=' · '+recorded.toLocaleDateString();}
      if(row.timing_method)text+=' · '+String(row.timing_method).replace(/_/g,' ');
      text+=' · '+(row.verified===true?'Verified':row.record_status==='self_reported'?'Self-reported':'Pending review');
      return text;
    });
    section.appendChild(node('p',items.length?items.join('  |  '):'No performance benchmark has been saved yet. Workouts stay in training history until they are recorded as a meet, test, or benchmark.','mwpi-result'));
    parent.appendChild(section);
  }
  function eventDate(row){
    var raw=String(row.date_recorded||'');var date=/^\\d{4}-\\d{2}-\\d{2}$/.test(raw)?new Date(raw+'T00:00:00'):new Date(raw);
    return Number.isNaN(date.getTime())?null:date;
  }
  function renderEventProgressions(parent,rows){
    var groups=new Map();
    (rows||[]).forEach(function(row){
      var value=Number(row.time_seconds),event=String(row.event||'').trim(),date=eventDate(row);
      if(!event||!Number.isFinite(value)||value<=0||!date)return;
      var key=event.toLowerCase(),bucket=groups.get(key)||{event:event,days:new Map()};
      var dateKey=dayKey(date),prior=bucket.days.get(dateKey);
      if(!prior||value<prior.value)bucket.days.set(dateKey,{value:value,date:date,row:row});
      groups.set(key,bucket);
    });
    var section=node('section',null,'mwpi-event-progressions');
    section.appendChild(node('h3','SPRINT EVENT PROGRESSION'));
    section.appendChild(node('p','Each event is charted separately from its dated saved results.','mwpi-chart-note'));
    if(!groups.size)return;
    [...groups.values()].sort(function(a,b){
      var order={'100m':1,'200m':2,'400m':3};return (order[a.event.toLowerCase()]||99)-(order[b.event.toLowerCase()]||99)||a.event.localeCompare(b.event)
    }).forEach(function(group){
      var panel=node('div',null,'mwpi-panel');panel.dataset.period='week';
      panel.appendChild(node('strong',group.event+' Sprint Time Progression','mwpi-panel-title'));
      var points=[...group.days.entries()].sort(function(a,b){return a[0].localeCompare(b[0])}).map(function(pair){return {value:pair[1].value,date:pair[1].date,key:pair[0],row:{intent_group:'competition',timing_method:pair[1].row.timing_method}}});
      drawChart(panel,points,'speed',group.event+' sprint time progression');
      panel.appendChild(node('p',points.length<2?'One dated result is saved. Add another result for this event to see a trend.':'Each dot is one saved result; lower times mean faster.','mwpi-chart-note'));
      section.appendChild(panel);
    });
    parent.appendChild(section);
  }
  function renderStartsAccelerationProgressions(parent,rows){
    var groups=new Map();
    (rows||[]).filter(function(row){return row.speed_test_eligible===true&&row.intent_group==='acceleration'&&Number(row.distance_m)>0&&Number(row.distance_m)<=60}).forEach(function(row){
      var distance=Number(row.distance_m),list=groups.get(distance)||[];list.push(row);groups.set(distance,list);
    });
    var section=node('section',null,'mwpi-acceleration-progressions');
    section.appendChild(node('h3','STARTS & ACCELERATION'));
    section.appendChild(node('p','Short-distance splits are charted separately from 100m, 200m, and 400m event results.','mwpi-chart-note'));
    if(!groups.size){section.appendChild(node('p','No starts or acceleration results saved yet.','mwpi-empty'));parent.appendChild(section);return}
    [...groups.entries()].sort(function(a,b){return a[0]-b[0]}).forEach(function(pair){
      var panel=node('div',null,'mwpi-panel');panel.dataset.period='week';panel.appendChild(node('strong','Starts & Acceleration · '+pair[0]+'m','mwpi-panel-title'));
      var points=sessionPoints(pair[1],function(){return true}).map(function(point){return {...point,key:dayKey(point.date)}});
      drawChart(panel,points,'speed','Starts and acceleration split progression at '+pair[0]+' meters');
      section.appendChild(panel);
    });
    parent.appendChild(section);
  }
  function renderStrengthMaxCharts(parent,rows){
    var labels=[['Power clean','power_clean_max'],['Front squat','front_squat_max'],['Back squat','back_squat_max'],['Deadlift','deadlift_max']];
    var available=labels.map(function(item){
      var points=(rows||[]).filter(function(row){return Number(row[item[1]])>0&&row.recorded_at}).sort(function(a,b){return new Date(a.recorded_at)-new Date(b.recorded_at)});
      return {label:item[0],points:points};
    });
    var section=node('section',null,'mwpi-weight-progressions');
    section.appendChild(node('h3','WEIGHTLIFTING PROGRESSION'));
    section.appendChild(node('p','One visual comparison of your saved maximums. Bars show the latest real lift; “no newer max” means more data is needed.','mwpi-chart-note'));
    var snapshot=node('div',null,'mwpi-panel mwpi-strength-snapshot');
    var all=available.reduce(function(acc,item){return acc.concat(item.points.map(function(row){var field=labels.find(function(x){return x[0]===item.label})[1];return Number(row[field])}))},[]),scale=Math.max.apply(null,all.concat([1]));
    available.forEach(function(item){
      if(!item.points.length)return;
      var field=labels.find(function(x){return x[0]===item.label})[1],first=Number(item.points[0][field]),last=Number(lastOf(item.points)[field]),hasNew=item.points.length>1,delta=hasNew?last-first:0,row=node('div',null,'mwpi-lift-row');
      var label=node('div',null,'mwpi-lift-label');label.appendChild(node('strong',item.label));label.appendChild(node('small',first.toFixed(1)+' '+(lastOf(item.points).weight_unit||'lb')+(hasNew?' → '+last.toFixed(1)+' '+(lastOf(item.points).weight_unit||'lb'):' · no newer max')));
      var track=node('div',null,'mwpi-lift-track'),fill=node('span');fill.style.width=Math.max(3,Math.min(100,last/scale*100))+'%';track.appendChild(fill);
      row.appendChild(label);row.appendChild(track);row.appendChild(node('strong',hasNew?((delta>0?'+':'')+delta.toFixed(1)):'—','mwpi-lift-delta'));snapshot.appendChild(row);
    });
    snapshot.appendChild(node('p','Bars are normalized to the strongest saved lift so you can compare at a glance. The number at right is change from your first saved result.','mwpi-lift-note'));section.appendChild(snapshot);
    parent.appendChild(section);
  }
  function renderBenchmarkEntry(parent){
    var details=node('details',null,'mwpi-benchmark-entry');details.appendChild(node('summary','ADD A MEET OR TEST RESULT','mwpi-panel-title'));
    details.appendChild(node('p','Use this only for a real meet result or a full benchmark test. Normal practice reps remain training workload.','mwpi-chart-note'));
    var form=node('form',null,'mwpi-benchmark-form');
    form.innerHTML='<label>Event<select name="event"><option value="100m">100m</option><option value="200m">200m</option><option value="400m">400m</option></select></label><label>Time in seconds<input name="time_seconds" inputmode="decimal" placeholder="Example: 11.04" required></label><label>Date<input name="date_recorded" type="date" required></label><label>Result type<select name="mark_type"><option value="race_pr">Track meet</option><option value="time_trial">Time trial / benchmark test</option></select></label><label>Timing method<select name="timing_method"><option value="fat">Fully automatic</option><option value="hand">Hand timed</option><option value="unknown">Unknown</option></select></label><button type="submit">Save Benchmark Result</button><p class="mwpi-chart-note" role="status"></p>';
    form.elements.date_recorded.value=new Date().toISOString().slice(0,10);
    form.addEventListener('submit',async function(event){event.preventDefault();var status=form.querySelector('[role=status]'),button=form.querySelector('button'),s=session();if(!s?.access_token){status.textContent='Your athlete session is still loading. Please try again.';return}button.disabled=true;status.textContent='Saving result…';try{var values=Object.fromEntries(new FormData(form).entries());values.time_seconds=Number(values.time_seconds);var response=await fetch('/api/athlete/benchmark',{method:'POST',headers:{Authorization:'Bearer '+s.access_token,'Content-Type':'application/json'},body:JSON.stringify(values)}),data=await response.json().catch(function(){return {}});if(!response.ok)throw Error(data.error||'Result could not be saved.');status.textContent=data.message||'Benchmark result saved.';window.MW_REFRESH_PERFORMANCE_PROGRESSION?.()}catch(error){status.textContent=error.message||'Result could not be saved.'}finally{button.disabled=false}});
    details.appendChild(form);parent.appendChild(details);
  }
  function renderDataStatus(parent,sprint,strength){
    var rows=Array.isArray(sprint)?sprint:[];
    var approved=rows.filter(function(row){return row.speed_test_eligible===true}).length;
    var workload=rows.filter(function(row){return row.speed_test_eligible!==true}).length;
    var box=node('div',null,'mwpi-data-status');
    var title,detail;
    if(approved>=2){
      title='Approved benchmark data is on your graph.';
      detail='Your chart can now show a trend from repeated approved results.';
    }else if(approved===1){
      title='Your first approved benchmark is saved.';
      detail='Run the same approved test again to create a progression trend.';
    }else if(workload>0){
      title='Your workout was saved successfully.';
      detail='This workout is counted as training workload. It was not an approved performance test, so it did not create a graph point.';
    }else{
      title='Your graph is ready for approved results.';
      detail='A coach-approved test, race result, or strength benchmark will create the next graph point.';
    }
    box.appendChild(node('b',title));
    box.appendChild(node('span',detail));
    box.appendChild(node('small',approved+' approved benchmark result'+(approved===1?'':'s')+' · '+workload+' training workload record'+(workload===1?'':'s')));
    parent.appendChild(box);
  }

  function renderResponseSummary(parent,latestTarget,targetSessions,strength){
    var pct=latestTarget?Math.round(latestTarget.on/latestTarget.total*100):null;
    var sessions=[...targetSessions.values()].sort(function(a,b){return a.date-b.date});
    var trend='Not enough data',status='BUILDING YOUR BASELINE',sub='Save another matching session to see how your response is changing.',color='#f3c768',actionText='Keep following the plan and collect another matching result.';
    if(sessions.length>=2){
      var prior=sessions.slice(-3,-1).reduce(function(a,x){return a+(x.on/x.total*100)},0)/Math.max(1,sessions.slice(-3,-1).length),current=lastOf(sessions).on/lastOf(sessions).total*100,diff=current-prior;
      if(diff>=5){trend='Improving';status='RESPONDING WELL';sub='Your execution is trending up across recent sessions.';color='#62ef91';actionText='Maintain the plan and keep building.'}
      else if(diff<=-10){trend='Declining';status='NEEDS ATTENTION';sub='Your recent execution is below your normal response.';color='#ff927e';actionText='Review recovery and ask your coach before changing the workload.'}
      else{trend='Stable';status='BUILDING MOMENTUM';sub='Your response is steady while you build consistency.';color='#55d9ef';actionText='Progress as planned with a small, steady increase.'}
    }
    var lifts=(strength||[]).map(function(x){return Number(x.estimated_1rm)}).filter(Number.isFinite).filter(function(x){return x>0});
    var liftSignal=lifts.length>1?(lastOf(lifts)>=lifts[0]?'Up':'Down'):'Not enough data';
    var box=node('section',null,'mwpi-response');
    box.innerHTML='<div class="mwpi-response-head"><div class="mwpi-response-kicker">HOW YOU ARE RESPONDING</div><div class="mwpi-response-status" style="color:'+color+'">'+status+'</div><p class="mwpi-response-sub">'+sub+'</p></div>';
    var body=node('div',null,'mwpi-response-body'),left=node('div'),right=node('div',null,'mwpi-response-signals');
    left.innerHTML='<div class="mwpi-panel-title">TARGET PACE <b style="float:right;font-size:20px;color:#f7f5ef">'+(pct==null?'—':pct+'%')+'</b></div><div class="mwpi-response-bar"><span style="width:'+Math.max(3,pct||3)+'%"></span></div><div class="mwpi-panel-title">PERFORMANCE TREND <b style="float:right;color:'+color+'">'+trend+'</b></div>';
    var svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 260 64');svg.setAttribute('class','mwpi-response-trend');
    var vals=sessions.slice(-6).map(function(x){return x.on/x.total*100});if(!vals.length&&pct!=null)vals=[pct];if(vals.length===1)vals=[vals[0],vals[0]];
    if(vals.length){var min=Math.min.apply(null,vals),max=Math.max.apply(null,vals),range=Math.max(1,max-min),pts=vals.map(function(v,i){return (i*(250/Math.max(1,vals.length-1))+5)+','+(56-((v-min)/range*42))}).join(' ');var poly=document.createElementNS('http://www.w3.org/2000/svg','polyline');poly.setAttribute('points',pts);poly.setAttribute('fill','none');poly.setAttribute('stroke',color);poly.setAttribute('stroke-width','5');poly.setAttribute('stroke-linecap','round');poly.setAttribute('stroke-linejoin','round');svg.appendChild(poly)}
    left.appendChild(svg);
    right.innerHTML='<div class="mwpi-response-signal"><span>Workload</span><b>'+(sessions.length||0)+' sessions</b></div><div class="mwpi-response-signal"><span>Strength</span><b>'+liftSignal+'</b></div><div class="mwpi-response-signal"><span>Confidence</span><b>'+(sessions.length>=3?'High':sessions.length>=2?'Moderate':'Low')+'</b></div>';
    body.appendChild(left);body.appendChild(right);box.appendChild(body);
    var action=node('div',null,'mwpi-response-action');action.textContent='Coach action:';var a=node('span');a.textContent=actionText;action.appendChild(a);box.appendChild(action);parent.appendChild(box);
  }

  function render(data){
    var content=document.getElementById('mwpi-content');if(!content||!content.isConnected)return;
    var preservedScroll=window.scrollY||document.documentElement.scrollTop||document.body.scrollTop||0;
    var previousHeight=content.getBoundingClientRect().height;
    if(previousHeight>0)content.style.minHeight=Math.ceil(previousHeight)+'px';
    while(content.firstChild)content.removeChild(content.firstChild);
    if(data.status==='no_profile'){content.appendChild(node('p','Finish your athlete profile to start tracking progression.','mwpi-empty'));return}
    var sprint=Array.isArray(data.speed_history)?data.speed_history:[];
    var strength=Array.isArray(data.strength_history)?data.strength_history:[];
    var consistency=data.consistency||{};
    var stats=node('div',null,'mwProgressStats');
    [[Number(consistency.completed_workouts||0),'WORKOUTS']].forEach(function(item){var cell=node('div');cell.appendChild(node('strong',String(item[0])));cell.appendChild(node('span',item[1]));stats.appendChild(cell)});
    content.appendChild(stats);
    renderDataStatus(content,sprint,strength);
    var personalRecords=(Array.isArray(data.personal_records)?data.personal_records:[]).filter(function(row){return row.record_status!=='rejected'});
    renderStrengthMaxCharts(content,data.strength_max_history);
    renderEventProgressions(content,personalRecords.filter(function(row){return row.verified===true||row.record_status==='self_reported'}));
    renderStartsAccelerationProgressions(content,sprint);
    var eligible=sprint.filter(function(row){return row.speed_test_eligible===true});
    var speedGroups=new Map();
    eligible.forEach(function(row){var key=Number(row.distance_m)+'|'+row.intent_group;if(!speedGroups.has(key))speedGroups.set(key,[]);speedGroups.get(key).push(row)});
    var speedSeries=[...speedGroups.entries()].map(function(pair){return {key:pair[0],points:sessionPoints(pair[1],function(){return true})}}).filter(function(x){return x.points.length}).sort(function(a,b){return lastOf(b.points).date-lastOf(a.points).date});
    var speedCard;
    if(!speedSeries.length)speedCard={value:'No sprint saved yet',question:'Sprint',detail:'Save a sprint result to see your progress.'};
    else if(speedSeries[0].points.length<2)speedCard={value:'First sprint saved',question:'Sprint',detail:'Run the same distance again to compare.'};
    else{
      var speedPoints=speedSeries[0].points,previousSpeed=previousOf(speedPoints).value,lastSpeed=lastOf(speedPoints).value,change=previousSpeed-lastSpeed;
      speedCard={value:change>0?number(change,2)+' sec faster':change<0?number(Math.abs(change),2)+' sec slower':'Same time',question:'Sprint',detail:'Compared with your last matching sprint.'};
    }
    var targetSessions=new Map();
    sprint.forEach(function(row){
      if(!row.pace_status)return;var d=dateOf(row);if(!d)return;
      var id=[row.workout_cycle_id||'',row.workout_key||'',row.program_week||'',row.program_day||'',dayKey(d),row.intent_group||'',row.distance_m||''].join('|');
      var item=targetSessions.get(id)||{date:d,total:0,on:0,type:row.intent_group,distance:row.distance_m};
      item.total++;if(row.pace_status==='on_pace')item.on++;targetSessions.set(id,item);
    });
    var latestTarget=[...targetSessions.values()].sort(function(a,b){return b.date-a.date})[0];
    var targetCard=latestTarget?{value:latestTarget.on+' of '+latestTarget.total+' runs',question:'Practice',detail:'You hit your goal in your last workout.'}:{value:'No goal runs saved yet',question:'Practice',detail:'Save a workout with a goal to see it here.'};
    renderResponseSummary(content,latestTarget,targetSessions,strength);
    var glance=node('section',null,'mwpi-panel mwpi-glance');
    var todaySummary=window.mwTodaySessionSummary;
    if(todaySummary){
      glance.appendChild(node('h3','TODAY’S SESSION'));
      glance.appendChild(node('p',todaySummary.title||'Today’s training','mwpi-panel-title'));
      glance.appendChild(node('p',todaySummary.detail||'Your prescribed work is ready in Training.','mwpi-chart-note'));
      var action=node('button',todaySummary.actionLabel||'OPEN TRAINING'); action.type='button'; action.className='mwpi-session-action';
      action.addEventListener('click',function(){window.openView?.(todaySummary.actionView||'workouts',true)}); glance.appendChild(action);
    }
    var todayKey=dayKey(new Date()),latestKey=latestTarget?dayKey(latestTarget.date):'';
    var isToday=!!latestTarget&&latestKey===todayKey;
    glance.appendChild(node('h3',isToday?'TODAY AT A GLANCE':'LATEST MEASURED PRACTICE'));
    if(latestTarget){
      var measuredLabel=latestTarget.date.toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'});
      glance.appendChild(node('p',(isToday?'Today’s measured practice':'Latest measured practice · '+measuredLabel),'mwpi-chart-note'));
      if(!isToday)glance.appendChild(node('p','Today’s prescribed workout is shown in Train. This visual updates when measured target reps are saved; training-only work such as sleds does not create pace dots.','mwpi-chart-note'));
    }else glance.appendChild(node('p','Your next measured practice will appear here.','mwpi-chart-note'));
    if(latestTarget){
      var pct=Math.round(latestTarget.on/latestTarget.total*100),bar=node('div',null,'mwpi-glance-bar');bar.innerHTML='<span style="width:'+pct+'%"></span>';glance.appendChild(node('div','Target pace hit · '+pct+'%','mwpi-panel-title'));glance.appendChild(bar);
      var dots=node('div',null,'mwpi-glance-dots');for(var di=0;di<latestTarget.total;di++){var dot=node('i',di<latestTarget.on?'✓':'!');dot.style.background=di<latestTarget.on?'#35d6a2':'#e7a36b';dots.appendChild(dot)}glance.appendChild(node('div',latestTarget.on+' of '+latestTarget.total+' reps on target','mwpi-chart-note'));glance.appendChild(dots);
    }else{glance.appendChild(node('p','Complete a workout with a pace goal to see your rep-by-rep visual.','mwpi-chart-note'))}
    content.insertBefore(glance,content.firstChild);
    var journey=node('section',null,'mwpi-panel mwpi-journey-visual');
    var savedWeeks=Math.max(0,Math.min(41,Number(consistency.program_weeks||0)));journey.innerHTML='<strong class="mwpi-panel-title">YOUR TRAINING JOURNEY</strong><b style="display:block;font-size:22px;margin-top:5px">Week '+savedWeeks+' of 41</b><small style="display:block;color:#afbecd;margin:4px 0 9px">Your latest saved training week</small><div class="mwpi-week-track"><span class="mwpi-week-fill" style="width:'+Math.max(2,savedWeeks/41*100)+'%"></span></div>';glance.insertAdjacentElement('afterend',journey);
    var liftGroups=new Map();
    strength.forEach(function(row){
      var value=Number(row.estimated_1rm),d=dateOf(row);if(!d||!Number.isFinite(value)||value<=0)return;
      var group=row.exercise+'|'+row.unit;if(!liftGroups.has(group))liftGroups.set(group,new Map());
      var sessionId=[row.training_cycle_key||'',row.program_week||'',row.program_day||'',dayKey(d)].join('|'),sessions=liftGroups.get(group),old=sessions.get(sessionId);
      if(!old||value>old.value)sessions.set(sessionId,{value:value,date:d,row:row});
    });
    var liftSeries=[...liftGroups.entries()].map(function(pair){return {name:pair[0],points:[...pair[1].values()].sort(function(a,b){return a.date-b.date})}}).filter(function(x){return x.points.length}).sort(function(a,b){return lastOf(b.points).date-lastOf(a.points).date});
    var strengthCard;
    if(!liftSeries.length)strengthCard={value:'No lift saved yet',question:'Strength',detail:'Save a lift to start tracking it.'};
    else if(liftSeries[0].points.length<2)strengthCard={value:'First lift saved',question:'Strength',detail:'Do this lift again to compare.'};
    else{
      var liftPoints=liftSeries[0].points,previousLift=previousOf(liftPoints).value,lastLift=lastOf(liftPoints).value,liftChange=lastLift-previousLift,liftUnit=lastOf(liftPoints).row.unit;
      strengthCard={value:liftChange>0?'+'+number(liftChange,1)+' '+liftUnit:liftChange<0?number(Math.abs(liftChange),1)+' '+liftUnit+' lower':'Same estimate',question:'Strength',detail:'Compared with your last '+liftSeries[0].name.split('|')[0]+'.'};
    }
    var more=node('details',null,'mwpi-more');more.appendChild(node('summary','Explore detailed history'));
    more.appendChild(node('p','Use this section to compare repeated sessions by workout type, distance, and week or month. Your latest response is already summarized above.','mwpi-selector-help'));
    var results=node('div');renderSprint(results,sprint);renderStrength(results,strength);more.appendChild(results);content.appendChild(more);
    renderBenchmarkEntry(content);
    requestAnimationFrame(function(){requestAnimationFrame(function(){content.style.minHeight='';window.scrollTo(0,preservedScroll)})});
  }
  function renderJourney(parent,rows){
    var journey=node('section',null,'mwpi-journey');
    journey.appendChild(node('h3','Your training journey','mwpi-journey-title'));
    var latest=rows.filter(function(row){return Number(row.program_week)>0&&dateOf(row)}).sort(function(a,b){return dateOf(b)-dateOf(a)})[0];
    var week=latest?Number(latest.program_week):0;
    if(week){
      journey.appendChild(node('strong','Week '+week+' of 41','mwpi-journey-week'));
      journey.appendChild(node('p','This is the week of your latest saved workout.','mwpi-journey-note'));
      var track=node('div',null,'mwpi-week-track'),fill=node('span',null,'mwpi-week-fill');
      fill.style.width=Math.min(100,Math.max(3,week/41*100))+'%';track.appendChild(fill);track.setAttribute('role','progressbar');track.setAttribute('aria-label','Training weeks saved');track.setAttribute('aria-valuemin','1');track.setAttribute('aria-valuemax','41');track.setAttribute('aria-valuenow',String(Math.min(41,week)));journey.appendChild(track);
    }else{
      journey.appendChild(node('strong','Your journey starts here','mwpi-journey-week'));
      journey.appendChild(node('p','Save your first workout and we’ll show your week here.','mwpi-journey-note'));
    }
    parent.appendChild(journey);
  }
  function control(parent,title,values,value,onChange){
    var wrap=node('label',title);var select=node('select');
    values.forEach(function(item){var option=node('option',item.label);option.value=item.value;option.selected=item.value===value;select.appendChild(option)});
    select.addEventListener('change',function(){onChange(select.value)});wrap.appendChild(select);parent.appendChild(wrap);return select;
  }
  function renderSprint(root,rows){
    root.appendChild(node('h3','⚡ SPRINT PROGRESS'));
    var cats=groupOptions(rows);
    if(!rows.length||!cats.length){var empty=node('div',null,'mwpi-panel');empty.appendChild(node('h3','Sprint results'));drawChart(empty,[],'speed','Sprint results');root.appendChild(empty);return}
    if(rows.length<2){var waiting=node('div',null,'mwpi-panel');waiting.appendChild(node('strong','Your first saved result is here.','mwpi-panel-title'));waiting.appendChild(node('p','Save another result with the same workout type and distance to see a comparison trend.','mwpi-chart-note'));root.appendChild(waiting);return}
    var distances=[...new Set(rows.map(function(r){return Number(r.distance_m)}).filter(Number.isFinite))].sort(function(a,b){return a-b});
    var firstCategory=cats.find(function(g){return speedEligible.has(g)})||cats[0],category=firstCategory,distance=String(distances.find(function(v){return [100,200,400].includes(v)})||distances[0]||''),period='week';
    var controls=node('div',null,'mwpi-controls');root.appendChild(controls);
    var graph=node('div',null,'mwpi-panel');graph.dataset.period=period;root.appendChild(graph);
    var redraw=function(){
      while(graph.firstChild)graph.removeChild(graph.firstChild);graph.dataset.period=period;
      var selected=rows.filter(function(r){return r.intent_group===category&&String(r.distance_m)===distance});
      if(speedEligible.has(category))graph.appendChild(node('strong',(category==='acceleration'&&Number(distance)<=60?'Starts & Acceleration · ':'Sprint Time Progression · ')+distance+'m','mwpi-panel-title'));
      if(speedEligible.has(category)){
        var points=bySession(selected,function(){return true},period);
        drawChart(graph,points,'speed','Sprint time progression for '+distance+' meters · '+names[category]);
        var items=sessionPoints(selected,function(){return true});
        if(items.length){var first=items[0].value,last=lastOf(items).value,best=Math.min.apply(null,items.map(function(x){return x.value})),delta=first-last;graph.appendChild(node('p','First '+number(first,2)+'s · Latest '+number(last,2)+'s'+(items.length>1?(delta>0?' · '+number(delta,2)+'s faster':delta<0?' · '+number(Math.abs(delta),2)+'s slower':' · holding steady'):' · first result'),'mwpi-result'))}
      }else{
        var buckets=new Map();
        selected.forEach(function(row){if(!row.pace_status)return;var d=dateOf(row);if(!d)return;var k=bucketKey(d,row,period),v=buckets.get(k)||{total:0,on:0,date:d,row:row};v.total++;if(row.pace_status==='on_pace')v.on++;buckets.set(k,v)});
        var points=[...buckets.entries()].map(function(pair){return {key:pair[0],value:pair[1].on/pair[1].total*100,date:pair[1].date,row:pair[1].row}}).sort(function(a,b){return a.date-b.date});
        var latestPoint=lastOf(points),latestPct=latestPoint?Math.round(latestPoint.value):null;
        graph.appendChild(node('strong',(names[category]||'Practice')+' · '+distance+'m target execution','mwpi-panel-title'));
        graph.appendChild(node('p',latestPct==null?'Target execution will appear here.':'Latest: '+latestPct+'% of reps hit the target · higher is better','mwpi-result'));
        drawChart(graph,points,'execution',names[category]+' target reps');
        graph.appendChild(node('p','This is target execution, not a race time.','mwpi-chart-note'));
        var targeted=selected.filter(function(r){return !!r.pace_status}),on=targeted.filter(function(r){return r.pace_status==='on_pace'}).length;
        if(targeted.length)graph.appendChild(node('p',on+' of '+targeted.length+' reps hit the target.','mwpi-result'));else if(selected.length)graph.appendChild(node('p','Saved reps need a pace target before MW can chart target execution.','mwpi-chart-note'));
      }
    };
    control(controls,'Workout type',cats.map(function(g){return {label:names[g],value:g}}),category,function(v){category=v;redraw()});
    control(controls,'Distance',distances.map(function(v){return {label:v+'m',value:String(v)}}),distance,function(v){distance=v;redraw()});
    control(controls,'Show by',[{label:'Week',value:'week'},{label:'Month',value:'month'}],period,function(v){period=v;redraw()});
    root.insertBefore(node('p','Workout type = what you practiced (like technique or top speed). Distance = how far you ran. Use the same type and distance to compare results.','mwpi-selector-help'),graph);
    redraw();
  }
  function renderStrength(root,rows){
    root.appendChild(node('h3','🏋️ STRENGTH PROGRESS'));
    if(!rows.length)return;
    if(rows.length<2){var waiting=node('div',null,'mwpi-panel');waiting.appendChild(node('strong','Your first lift is here.','mwpi-panel-title'));waiting.appendChild(node('p','Repeat this lift and save it again to see whether your strength is increasing, steady, or decreasing.','mwpi-chart-note'));root.appendChild(waiting);return}
    var exercises=[...new Set(rows.map(function(r){return r.exercise+'|'+r.unit}))].sort();
    var selected=exercises[0],period='week',controls=node('div',null,'mwpi-controls'),graph=node('div',null,'mwpi-panel');graph.dataset.period=period;root.appendChild(controls);root.appendChild(graph);
    var redraw=function(){
      while(graph.firstChild)graph.removeChild(graph.firstChild);graph.dataset.period=period;
      var item=selected.split('|'),exercise=item[0]+'|'+item[1],points=strengthSessions(rows,exercise,period);
      graph.appendChild(node('strong',item[0]+' · '+item[1],'mwpi-panel-title'));
      drawChart(graph,points,'strength',item[0]+' estimated lift progression');
      var days=new Map();rows.filter(function(r){return r.exercise+'|'+r.unit===exercise}).forEach(function(r){var d=dateOf(r);if(!d)return;var k=[r.training_cycle_key||'',r.program_week||'',r.program_day||'',dayKey(d)].join('|'),prior=days.get(k),n=Number(r.estimated_1rm);if(!prior||n>Number(prior.estimated_1rm))days.set(k,r)});
      var ordered=[...days.values()].sort(function(a,b){return new Date(a.recorded_at)-new Date(b.recorded_at)});
      if(ordered.length){var first=Number(ordered[0].estimated_1rm),last=Number(lastOf(ordered).estimated_1rm),gain=last-first;graph.appendChild(node('p','Latest estimate '+number(last,1)+' '+item[1]+(ordered.length>1?(gain>0?' · +'+number(gain,1):gain<0?' · '+number(gain,1):' · steady'):' · first result'),'mwpi-result'))}
    };
    control(controls,'Lift',exercises.map(function(e){var p=e.split('|');return {label:p[0]+' ('+p[1]+')',value:e}}),selected,function(v){selected=v;redraw()});
    control(controls,'Show by',[{label:'Week',value:'week'},{label:'Month',value:'month'}],period,function(v){period=v;redraw()});
    redraw();
  }
  function responseState(change,consistency){
    var trend=change===null?'Building baseline':change<0?'Declining':change>0?'Improving':'Holding steady';
    var missed=Number(consistency?.missed_workouts||0),incomplete=Number(consistency?.incomplete_workouts||0),attendanceIssues=missed+incomplete;
    var weeklyMissed=Number(consistency?.weekly_missed_workouts||0),weeklyIncomplete=Number(consistency?.weekly_incomplete_workouts||0);
    var daysSinceActivity=Number(consistency?.days_since_activity||0);
    var status=change===null?'BUILDING BASELINE':change<=-6?'NEEDS ATTENTION':change<0?'WATCH':'ON TRACK';
    if(daysSinceActivity>=14||weeklyMissed>=5||weeklyIncomplete>=4)status='NEEDS ATTENTION';
    else if(daysSinceActivity>=7||weeklyMissed>=2||weeklyIncomplete>=2)status='WATCH';
    return {status,trend,attendanceIssues,missed,incomplete,weeklyMissed,weeklyIncomplete,daysSinceActivity};
  }
  function renderEvolveProgress(root,entries,evidence,linked,month){
    const rows=entries.slice().sort((a,b)=>b.date.localeCompare(a.date));
    const pace=rows.filter(w=>w.paceTotal>0&&w.paceHit!=null).reverse().map(w=>Math.round(100*w.paceHit/w.paceTotal));
    const latest=pace.at(-1);
    const state=responseState(pace.length>1?latest-pace.at(-2):null);
    const title=pace.length>1?state.status:'GET STARTED';
    const date=d=>new Date(d+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric'});
    root.innerHTML=`<div class="evHero"><b>♔ MW DYNASTY　│　<em>MW EVOLVE</em></b><strong>MW EVOLVE</strong><em>Your Progress</em></div>
      <div class="evCard"><div><b>HOW YOU ARE RESPONDING</b>
      <strong>${title==='ON TRACK'?'✓ ':''}${title}</strong>
      <p>${!rows.length?'Your first practice starts your baseline.':pace.length<2?'Two practices with pace targets show your trend.':'Based on your last two paced practices.'}</p>
      Pace target hits <b style="float:right">${latest==null?'—':latest+'%'}</b>
      <div class="evBar"><div style="width:${latest||0}%"></div></div>
      <div class="evTrend">${state.trend}</div></div>
      <aside>Workload<b>${rows.length} session${rows.length===1?'':'s'}</b>Recovery<b>Unreported</b>Confidence<b>${pace.length<2?'Limited':'Building'}</b></aside></div>
      <a class="evNext" href="${linked?'/athlete/':'#log'}"><b>Next</b>　${linked?'Record coach results in Velocity':rows.length?'Log your next practice':'Log your first practice in Smart Log'} →</a>`;
    if(state.status==='WATCH'||state.status==='NEEDS ATTENTION'){
      const next=root.querySelector('.evNext');
      next.href='#coach';next.textContent='Next • Review your pace trend with Coach Mus →';
      root.querySelector('.evCard strong').style.color='var(--amber)';
    }
    if(pace.length>1)drawChart(root.querySelector('.evTrend'),pace.slice(-6).map((value,i)=>({value,key:String(i),date:new Date(rows.filter(w=>w.paceTotal>0&&w.paceHit!=null)[Math.min(6,pace.length)-1-i].date)})),'execution','Pace target hit rate');
    if(rows.length)root.append(node('h3','Recent coach-led work'));
    for(const w of rows.slice(0,3)){
      const item=node('div',null,'evRow'),{sets,reps,category}=w.details;
      const timed=reps.find(r=>r.time_seconds>0);
      item.append(node('b',date(w.date)),node('span',category==='track'?'Track practice':category[0].toUpperCase()+category.slice(1)+' session'),node('b',timed?timed.distance_m+'m · '+timed.time_seconds+'s':sets.length?sets.length+' sets':'✓ Logged'));
      root.append(item);
    }
    root.append(node('h3','Measured progress'));
    const grid=node('div',null,'evGrid');root.append(grid);
    function plot(series,lift){
      const box=node('div',null,'evPlot');grid.append(box);
      const label=lift?series?series.exercise+' × '+series.reps:'Strength':series?(series.intent==='acceleration'?'Starts · ':'')+series.distance_m+'m':'Sprint benchmarks';
      box.append(node('b',label));
      if(!series||series.points.length<2){
        box.append(node('p',series?'One result saved. Repeat this test to see a trend.':lift?'No repeated lift test yet.':'Compare matching starts, 100m, 200m or 400m benchmarks.'));
        return;
      }
      const points=series.points.map(p=>({...p,key:p.date,date:new Date(p.date+'T12:00:00'),row:{...series,weight:p.value,intent_group:series.intent}}));
      box.append(node('strong',points.at(-1).value+(lift?' '+series.unit:'s')));
      drawChart(box,points,lift?'strength':'speed',label);
      box.querySelectorAll('circle title').forEach((t,i)=>t.textContent=date(points[i].key)+' · '+points[i].value+(lift?' '+series.unit:'s'));
      box.append(node('small',(linked?'Coach saved':'Self-reported')+(lift?'':' · '+series.timing_method+' timing')));
    }
    const sprint=evidence.benchmarkProgression||[],lifts=evidence.liftBenchmarks||[];
    plot(sprint[0],false);plot(lifts[0],true);
    sprint.slice(1).forEach(s=>plot(s,false));lifts.slice(1).forEach(s=>plot(s,true));
    root.append(node('h3','Season intelligence'),node('p',month+' · '+(linked?'Coach saved':'Self-reported')+' · '+new Set(rows.map(w=>w.date)).size+' practice days · '+(evidence.distanceMeters||0)+' m · '+(evidence.strengthSets||0)+' sets'));
  }
  if(document.getElementById('evolveProgress')){window.renderEvolveProgress=renderEvolveProgress;return;}
  function start(){
    var nav=document.querySelector('.nav button[data-v="progress"]');
    if(nav){nav.setAttribute('aria-label','Progression');var label=nav.querySelector('span');if(label)label.textContent='Progression';nav.addEventListener('click',function(){setTimeout(function(){window.MW_REFRESH_PERFORMANCE_PROGRESSION?.()},0)})}
    if(mount())return;
    var observer=new MutationObserver(function(){if(mount())observer.disconnect()});observer.observe(document.body,{childList:true,subtree:true});setTimeout(function(){observer.disconnect()},12000)
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
