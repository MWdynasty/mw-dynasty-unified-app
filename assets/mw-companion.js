'use strict';
(() => {
  const el=id=>document.getElementById(id);
  let sharedProfile=false;
  function showPanel(){
    if(sharedProfile && location.hash==='#profile'){location.replace('/athlete/?companionView=athlete');return;}
    const tabs=document.querySelectorAll('nav a');
    const active=Array.from(tabs).find(tab=>tab.hash && tab.hash===location.hash)?.hash || '#home';
    for(const panel of document.querySelectorAll('[data-panel]'))panel.hidden=panel.dataset.panel!==active.slice(1);
    for(const tab of tabs){
      if(tab.hash===active)tab.setAttribute('aria-current','page');
      else tab.removeAttribute('aria-current');
    }
    window.scrollTo(0,0);
  }
  window.addEventListener('hashchange',showPanel);
  showPanel();
  const day=new Date();
  const date=[day.getFullYear(),String(day.getMonth()+1).padStart(2,'0'),String(day.getDate()).padStart(2,'0')].join('-');
  el('date').value=date;
  el('month').value=date.slice(0,7);
  el('progressMonth').value=date.slice(0,7);
  let draft, dictation, retryID, source='manual', requestNumber=0;
  const status=message=>{el("journalResponse").textContent="";el('status').textContent=message;};
  async function api(url,options={}) {
    const scope=window.MWAccountScope,token=scope.session()?.access_token;
    if(!token||!scope.check())throw Error('Sign in to your athlete account.');
    const current=scope.leaseForToken(token);
    const response=await fetch(url,{...options,cache:'no-store',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json','X-MW-Time-Zone':Intl.DateTimeFormat().resolvedOptions().timeZone}});
    if(!current?.())throw Error('Your account changed. Reopen MW Evolve.');
    const data=await response.json();
    if(!response.ok)throw Error(data.error||'Request failed. Try again.');
    return data;
  }
  function describe({reps,sets}){
    const groups=new Map();
    for(const entry of [...reps.map(r=>r.distance_m+' m'+(r.time_seconds?' in '+r.time_seconds+' s':'')+(r.recovery_seconds!=null?' · '+r.recovery_seconds+' s rest':'')),...sets.map(s=>s.exercise+' · '+s.reps+' reps at '+s.weight+' '+s.unit)]){
      groups.set(entry,(groups.get(entry)||0)+1);
    }
    return Array.from(groups,([label,count])=>count+' × '+label).join(' • ')||'Description only. Add distances or sets above to track them separately.';
  }
  function reviewEntries(workout){
    const container=el('entryFields');
    container.replaceChildren();
    function editor(entry,title,fields){
      const group=document.createElement('details'), heading=document.createElement('summary');
      heading.textContent=title;
      group.append(heading);
      for(const [key,labelText,min,max,step] of fields){
        const label=document.createElement('label');
        const input=document.createElement(key==='unit'?'select':'input');
        if(key==='unit'){
          for(const unit of ['lb','kg']){
            const option=document.createElement('option');option.value=unit;option.textContent=unit;input.append(option);
          }
        }else if(min!=null){
          input.type='number';input.min=min;input.max=max;input.step=step||'any';
          input.required=!['time_seconds','recovery_seconds'].includes(key);
        }else{
          input.required=true;input.maxLength=100;
        }
        input.value=entry[key]??'';
        input.oninput=()=>{
          entry[key]=input.type==='number'?(input.value===''?null:Number(input.value)):input.value;
          el('quantities').textContent=describe(workout);
        };
        label.append(labelText,input);group.append(label);
      }
      container.append(group);
    }
    workout.reps.forEach((rep,i)=>editor(rep,'Edit rep '+(i+1),[
      ['distance_m','Distance (m)',1,100000],['time_seconds','Time (seconds)',0.01,86400],
      ['recovery_seconds','Rest (seconds)',0,86400]
    ]));
    workout.sets.forEach((set,i)=>editor(set,'Edit set '+(i+1),[
      ['exercise','Exercise'],['reps','Repetitions',1,100,1],['weight','Weight',0,2000],['unit','Unit']
    ]));
  }
  function drawCalendar(entries,month){
    const grid=el('calendar'),days=new Map();
    for(const w of entries)days.set(w.date,(days.get(w.date)||0)+1);
    grid.replaceChildren();el('allDates').hidden=true;
    for(const label of ['Sun','Mon','Tue','Wed','Thu','Fri','Sat']){
      const title=document.createElement('small');title.textContent=label;grid.append(title);
    }
    const [year,index]=month.split('-').map(Number);
    for(let pad=0;pad<new Date(year,index-1,1).getDay();pad++)grid.append(document.createElement('span'));
    for(let day=1;day<=new Date(year,index,0).getDate();day++){
      const key=month+'-'+String(day).padStart(2,'0'), count=days.get(key)||0;
      const cell=document.createElement('button');cell.type='button';cell.textContent=String(day);
      const label=new Date(year,index-1,day).toLocaleDateString(undefined,{month:'long',day:'numeric',year:'numeric'});
      const result=count ? count+' logged '+(count===1?'practice':'practices') : 'No practice logged';
      cell.dataset.logged=String(count>0);
      cell.dataset.date=key;
      cell.setAttribute('aria-label',label+' · '+result);
      cell.setAttribute('aria-pressed','false');
      cell.onclick=()=>{
        for(const button of grid.querySelectorAll('button'))button.setAttribute('aria-pressed',String(button===cell));
        for(const row of el('history').children){row.hidden=row.dataset.date!==key;row.open=!row.hidden;}
        el('dateResult').textContent=result+' on '+label+'.';
        el('allDates').hidden=false;
      };
      grid.append(cell);
    }
    el('allDates').onclick=()=>{el('dateResult').textContent='';for(const button of grid.querySelectorAll('button'))button.setAttribute('aria-pressed','false');for(const row of el('history').children){row.hidden=false;row.open=false;}el('allDates').hidden=true;};
  }
  function renderProgressCharts(evidence){
    const container=el('progressCharts');if(!container)return;
    if(!el('mwEvolvePremiumHero')){
      const hero=document.createElement('section');hero.id='mwEvolvePremiumHero';hero.className='mw-evolve-premium-hero';
      hero.innerHTML='<div class="mw-evolve-brand">MW DYNASTY <span>|</span> <b>MW EVOLVE</b></div><h1>MW EVOLVE</h1><h2>Your Progress</h2><p>Your training, made simple.</p><div class="mw-evolve-rule"></div><div class="mw-evolve-response"><div class="mw-evolve-eyebrow">HOW YOU ARE RESPONDING</div><strong>BUILDING BASELINE</strong><p>Save matching target-pace sessions to see your response over time.</p><div class="mw-evolve-response-facts"><span>Target / Workload <b>Building</b></span><span>Recovery <b>Building</b></span><span>Confidence <b>Building</b></span></div><div class="mw-evolve-next">Next: Keep logging your planned training.</div></div></section>';
      container.parentElement.insertBefore(hero,container);
    }
    container.replaceChildren();
    const sprint=evidence?.benchmarkProgression||[],strength=evidence?.strengthProgression||[];
    const cards=[];
    const sprintKeys=new Set();
    for(const series of sprint){
      const distance=Number(series.distance_m);
      const intent=series.intent && series.intent!=='unknown'?series.intent.replace(/_/g,' '):'Practice result';
      const timing=series.timing_method && series.timing_method!=='unknown'?series.timing_method+' timing':'Timing method unspecified';
      const shortAcceleration=distance<=60&&series.intent==='acceleration';
      const title=shortAcceleration?'Starts & Acceleration · '+distance+'m':distance+'m Sprint Time Progression';
      sprintKeys.add(shortAcceleration?'acceleration':String(distance));
      const attempts=Number(series.attempts||0);
      const points=series.points||[];
      cards.push({title,subtitle:intent+' · '+timing,points,attempts,lower:true,unit:'s'});
    }
    for(const series of strength){
      cards.push({title:'Weightlifting Progression · '+series.exercise,subtitle:series.reps+' reps · '+series.unit+' · athlete recorded',points:series.points||[],attempts:Number(series.attempts||0),lower:false,unit:' '+series.unit});
    }
    const placeholders=[];
    if(!sprintKeys.has('acceleration'))placeholders.push({title:'Starts & Acceleration',subtitle:'Short sprint distances · 10m–60m',points:[],lower:true,unit:'s'});
    for(const distance of [100,200,400]){
      if(!sprintKeys.has(String(distance)))placeholders.push({title:distance+'m Sprint Time Progression',subtitle:'Event results stay separate',points:[],lower:true,unit:'s'});
    }
    if(!strength.length)placeholders.push({title:'Weightlifting Progression',subtitle:'Recorded lift, reps and weight',points:[],lower:false,unit:' lb'});
    cards.push(...placeholders);
    for(const item of cards){
      const card=document.createElement('article');card.className='mw-evolve-chart mwpi-panel';
      const heading=document.createElement('h3');heading.textContent=item.title;card.append(heading);
      const subtitle=document.createElement('p');subtitle.className='mw-evolve-chart-meta';subtitle.textContent=item.subtitle;card.append(subtitle);
      const points=[...item.points].sort((a,b)=>a.date.localeCompare(b.date));
      const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
      svg.setAttribute('viewBox','0 0 640 210');svg.setAttribute('role','img');
      svg.setAttribute('aria-label',item.title+' trend, '+points.length+' saved results');
      [35,95,155].forEach(y=>{const line=document.createElementNS(svg.namespaceURI,'line');line.setAttribute('x1','42');line.setAttribute('x2','620');line.setAttribute('y1',String(y));line.setAttribute('y2',String(y));line.setAttribute('stroke','#2d3943');svg.append(line)});
      if(points.length){
        const values=points.map(p=>Number(p.value)),min=Math.min(...values),max=Math.max(...values),span=Math.max(max-min,Math.abs(max)*.03,.01);
        const coords=points.map((point,index)=>({point,x:points.length===1?331:55+552*index/(points.length-1),y:points.length===1?95:35+120*(item.lower?(Number(point.value)-min)/span:(max-Number(point.value))/span)}));
        const path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d',coords.map((p,i)=>(i?'L':'M')+p.x+' '+p.y).join(' '));path.setAttribute('fill','none');path.setAttribute('stroke','#f0c768');path.setAttribute('stroke-width','4');path.setAttribute('stroke-linecap','round');path.setAttribute('stroke-linejoin','round');svg.append(path);
        coords.forEach(({point,x,y})=>{const circle=document.createElementNS(svg.namespaceURI,'circle');circle.setAttribute('cx',String(x));circle.setAttribute('cy',String(y));circle.setAttribute('r','6');circle.setAttribute('fill','#f0c768');svg.append(circle);const title=document.createElementNS(svg.namespaceURI,'title');title.textContent=Number(point.value).toFixed(item.lower?2:1)+item.unit+' · '+point.date;circle.append(title)});
        const label=document.createElementNS(svg.namespaceURI,'text');label.setAttribute('x','50%');label.setAttribute('y','198');label.setAttribute('text-anchor','middle');label.setAttribute('fill','#b7c3cd');label.setAttribute('font-size','12');label.textContent=points.length===1?points[0].date:points[0].date+'  →  '+points.at(-1).date;svg.append(label);
      }
      if(!points.length){
        const placeholder=document.createElementNS(svg.namespaceURI,'line');
        placeholder.setAttribute('x1','42');placeholder.setAttribute('x2','620');placeholder.setAttribute('y1','95');placeholder.setAttribute('y2','95');
        placeholder.setAttribute('stroke','#405568');placeholder.setAttribute('stroke-width','3');placeholder.setAttribute('stroke-dasharray','10 10');svg.append(placeholder);
      }
      card.append(svg);
      const note=document.createElement('p');note.className='mw-evolve-chart-note';
      note.textContent=!points.length && item.attempts
        ? item.attempts+' logged attempt'+(item.attempts===1?'':'s')+' — add a '+(item.lower?'time':'weight')+' to plot progress.'
        : !points.length?(item.lower?'Your first result will appear here. Add an approved benchmark to plot progress.':'Your first result will appear here. Add an approved strength benchmark to plot progress.')
        : points.length<2?'One matching result saved. Add another approved result to see a trend.'
        : item.lower?'Lower times mean faster. This chart compares matching distance, training goal, and timing method.'
        :'Higher loads show more weight for the same lift, reps, and unit.';
      card.append(note);container.append(card);
    }
  }
  function renderPracticeActivity(entries){
    const dates=el('practiceDates');
    dates.replaceChildren();
    const counts=new Map();
    for(const workout of entries)counts.set(workout.date,(counts.get(workout.date)||0)+1);
    el('practiceSummary').textContent=entries.length
      ? entries.length+' saved '+(entries.length===1?'practice':'practices')+' across '+counts.size+' '+(counts.size===1?'day':'days')+' this month.'
      : 'No saved practices in this month.';
    for(const date of [...counts.keys()].sort().reverse()){
      const button=document.createElement('button');
      button.type='button';
      const label=new Date(date+'T12:00:00').toLocaleDateString(undefined,{month:'short',day:'numeric'});
      const count=counts.get(date);
      button.textContent=label+' · '+count+' '+(count===1?'practice':'practices');
      button.setAttribute('aria-label','Open practices for '+label);
      button.onclick=()=>{
        location.hash='home';
        const day=[...el('calendar').querySelectorAll('button')].find(cell=>cell.dataset.date===date);
        day?.click();
        requestAnimationFrame(()=>el('dateResult').scrollIntoView({block:'center'}));
      };
      dates.append(button);
    }
    el('practiceActivity').hidden=false;
  }
  async function history(){
    const request=++requestNumber;
    el('progressMonth').value=el('month').value;
    for(const line of document.querySelectorAll('[data-companion-change]'))line.remove();
    el('allDates').hidden=true;el('dateResult').textContent='';
    el('history').replaceChildren();el('calendar').replaceChildren();
    el('practiceActivity').hidden=true;
    for(const id of ['totals','season','answer'])el(id).textContent='';
    const {history:entries,evidence}=await api('/api/companion?month='+encodeURIComponent(el('month').value));
    if(request!==requestNumber)return;
    drawCalendar(entries,el('month').value);
    renderPracticeActivity(entries);
    const connected=window.mwJournalConnected;
    const track=entries.flatMap(w=>w.details.reps.map(r=>({...r,speed_test_eligible:/^(acceleration|maximum_velocity|speed_endurance)$/.test(r.intent),effort:w.details.effort,recorded_at:w.date,workout_key:w.id,intent_group:r.intent})));
    const lifts=entries.flatMap(w=>w.details.sets.map(s=>({...s,recorded_at:w.date})));
    const records=connected?[]:(evidence?.benchmarkProgression||[]).filter(s=>s.intent==='competition').flatMap(s=>s.points.map(p=>({
      event:s.distance_m+'m',time_seconds:p.value,date_recorded:p.date,timing_method:s.timing_method,record_status:'self_reported'
    })));
    const [year,month]=el('month').value.split('-').map(Number);
    const monthEnd=new Date(Date.UTC(year,month,0)).toISOString().slice(0,10);
    const asOf=[monthEnd,new Date().toISOString().slice(0,10)].sort()[0];
    window.MWJournalDevelopment={asOf,week:entries[0]?.week,phase:entries[0]?.phase,track,lifts,records,count:entries.length,focus:entries[0]?.summary||'Log a practice to begin'};
    window.mwPaintJournal?.();
    if(!connected)renderProgressCharts(evidence);
    window.MW_REFRESH_PERFORMANCE_PROGRESSION?.();
    const meters=entries.reduce((sum,w)=>sum+w.details.reps.reduce((total,r)=>total+r.distance_m,0),0);
    el('totals').textContent=entries.length+' logged sessions · '+meters+' m of recorded running';
    if(evidence){
      el('season').textContent=evidence.practiceDays+' practice days logged this month, including '+evidence.strengthSets+' strength sets.';
    }
    for(const w of entries){
      const row=document.createElement('details'),title=document.createElement('summary'),body=document.createElement('p'),numbers=document.createElement('p');
      title.textContent=w.date+' · '+w.details.category;
      body.textContent=w.summary;numbers.textContent=describe(w.details)+' · '+(w.evidenceLabel||'Athlete reported')+' · '+w.source;
      row.dataset.date=w.date;row.append(title,body,numbers);el('history').append(row);
    }
  }
  el('log').onsubmit=event=>{
    event.preventDefault();cancelDictation();
    try {
      const summary=el('summary').value.trim();
      if(!summary)throw Error('Describe your workout first.');
      draft={...extractWorkout(summary),id:retryID||crypto.randomUUID(),date:el('date').value,summary,source};
      el('optionalEdits').open=false;reviewEntries(draft);
      el('effort').disabled=false;el('effort').value=draft.effort||'';
      el('trackContext').hidden=!draft.reps.length;el('timing').disabled=el('intent').disabled=false;el('timing').value=/\bhand[- ]timed\b/i.test(summary)?'hand':/\b(electronically timed|electronic timing|fully automatic timing)\b/i.test(summary)?'electronic':'unknown';
      const intents={'speed endurance':'speed_endurance','top speed':'maximum_velocity','maximum velocity':'maximum_velocity',tempo:'tempo',acceleration:'acceleration',technique:'technical',competition:'competition',recovery:'recovery'};
      el('intent').value=Object.entries(intents).find(([word])=>summary.toLowerCase().includes(word) && (word!=='recovery'||/recovery (day|run|session)/i.test(summary)))?.[1]||'unknown';
      el('preview').textContent=draft.date+' · '+summary;el('quantities').textContent=describe(draft);
      el('log').hidden=true;el('review').hidden=false;status('');
    }catch(error){status(error.message);}
  };
  el('edit').onclick=()=>{draft=null;el('log').hidden=false;el('review').hidden=true;el('summary').focus();};
  el('confirm').onclick=async()=>{
    if(!draft||el('confirm').disabled)return;
    for(const field of el('entryFields').querySelectorAll('input')){
      if(!field.checkValidity()){
        field.closest('details').open=true;field.reportValidity();return;
      }
    }
    el('confirm').disabled=el('edit').disabled=true;
    // Freeze the reviewed payload after the first attempt, even if its response was lost.
    retryID=draft.id;
    if(!el('effort').checkValidity()){el('effort').reportValidity();el('confirm').disabled=el('edit').disabled=false;return;}
    if(!draft.confirmed){
      draft.reps=draft.reps.map(rep=>({...rep,timing_method:el('timing').value,intent:el('intent').value}));
      draft.effort=el('effort').value?Number(el('effort').value):null;el('effort').disabled=true;
      draft.confirmed=true;
      for(const field of el('entryFields').querySelectorAll('input,select'))field.disabled=true;
    }
    el('timing').disabled=el('intent').disabled=true;
    try{
      await api('/api/companion',{method:'POST',body:JSON.stringify({...draft,confirmed:true})});
      const saved=draft;
      retryID=null;el('month').value=draft.date.slice(0,7);el('summary').value='';source='manual';el('edit').onclick();
      status('Workout saved.');
      el('journalResponse').textContent=[saved.reps.length&&window.MWDevelopment?window.MWDevelopment.response(saved.reps):'',saved.sets.length?saved.sets.length+' strength sets logged':'',saved.effort?'Effort '+saved.effort+'/10':''].filter(Boolean).join(' · ');
      await history().catch(()=>status('Workout saved. Reopen Home to refresh your history.'));
    }catch(error){status('Save was not confirmed. Tap Save practice to retry this same entry. '+error.message);}finally{el('confirm').disabled=false;el('edit').disabled=!!retryID;}
  };
  el('ask').onclick=async()=>{
    el('ask').disabled=true;
    try{
      if(!await window.MWAISharing.ensure(window.MWAccountScope.session()?.access_token))return;
      const answer=await api('/api/chat',{method:'POST',body:JSON.stringify({month:el('month').value,messages:[{role:'user',content:el('coachQuestion').value.trim() || 'Summarize what my training records show this month and suggest one question I could ask my coach.'}]})});
      el('answer').textContent=answer.text;
    }catch(error){el('answer').textContent=error.message;}finally{el('ask').disabled=false;}
  };
  el('transition').onsubmit=async event=>{
    event.preventDefault();const form=el('transition'),button=form.querySelector('button');button.disabled=true;
    try{
      await window.MWPathwayScreen.saveChoice(api,'independent');
      window.MWPathwayScreen.enter('/athlete/');
    }catch(error){el('transitionStatus').textContent=error.message;}finally{button.disabled=false;}
  };
  const bridge=window.webkit?.messageHandlers?.mwSmartLogVoice;
  let recording=null;
  function cancelDictation(){
    if(dictation){
      const active=dictation;
      dictation=null;
      active.abort();
    }
    if(recording){bridge?.postMessage({action:'cancel',id:recording});recording=null;}
    el('voice').textContent='Speak your workout';
  }
  window.addEventListener('pagehide',cancelDictation);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelDictation();});
  window.addEventListener('mw:account-changed',cancelDictation);
  window.mwSmartLogTranscript=result=>{
    if(!recording||result.id!==recording)return;
    recording=null;el('voice').textContent='Speak your workout';
    if(result.error){status(result.error);return;}
    if(el('log').hidden||!result.text)return;
    el('summary').value=(el('summary').value+' '+result.text).trim().slice(0,2000);source='voice';
    el('log').requestSubmit();
  };
  const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(bridge){
    el('voice').hidden=false;
    el('voice').onclick=()=>{
      if(recording){bridge.postMessage({action:'finish',id:recording});return;}
      recording=crypto.randomUUID();el('voice').textContent='Finish dictation';
      bridge.postMessage({action:'start',id:recording});status('Listening…');
    };
  }else if(Speech){
    el('voice').hidden=false;
    el('voice').onclick=()=>{
      if(dictation){dictation.stop();return;}
      const active=new Speech();
      dictation=active;active.lang='en-US';
      active.onresult=event=>{
        if(dictation!==active||el('log').hidden)return;
        const field=el('summary');
        field.value=(field.value+' '+event.results[0][0].transcript).trim().slice(0,2000);
        source='voice';el('log').requestSubmit();
      };
      active.onerror=()=>{
        if(dictation===active)status('Dictation unavailable. Type your practice or use keyboard dictation.');
      };
      active.onend=()=>{
        if(dictation!==active)return;
        dictation=null;el('voice').textContent='Speak your workout';
      };
      try{
        active.start();el('voice').textContent='Finish dictation';status('Listening…');
      }catch(error){active.onend();status(error.message);}
    };
  }
  el('month').onchange=()=>{el('progressMonth').value=el('month').value;history().catch(error=>status(error.message));};
  el('progressMonth').onchange=()=>{el('month').value=el('progressMonth').value;history().catch(error=>status(error.message));};
  el('log').hidden=true;
  api('/api/companion').then(async({pathway,available,canEnroll})=>{
    const coachConnected=pathway==='coach_connected';
    window.mwJournalConnected=coachConnected;
    const evolveActive=pathway==='external_coach'||coachConnected;
    el('practiceFocus').hidden=!evolveActive;
    el('evolvePathwayBar').hidden=!(available===true && evolveActive);
    el('evolveSwitch').textContent='MW Velocity →';
    if(evolveActive){
      sharedProfile=true;
      const profile=document.querySelector('nav a[href="#profile"]');
      profile.href='/athlete/?companionView=athlete';
      if(location.hash==='#profile'){showPanel();return;}
    }
    el('evolveSwitch').onclick=coachConnected?()=>location.assign('/athlete/'):()=>window.MWPathwayScreen.choose(mode=>window.MWPathwayScreen.saveChoice(api,mode),'external_coach');
    for(const note of document.querySelectorAll('.locked'))note.hidden=evolveActive;
    if(coachConnected){
      // The coach owns the plan. Evolve shows the same saved practice record,
      // context, and progression without offering a competing workout editor.
      for(const id of ['log','transition'])el(id).closest('section').hidden=true;
      const logNotice=document.querySelector('[data-panel=log] .locked');
      logNotice.replaceChildren();
      const explanation=document.createElement('p');
      explanation.textContent='Your coach assigns your workouts. Record and save your results in MW Velocity so your coach and MW Evolve see the same training record.';
      const openTraining=document.createElement('a');
      openTraining.href='/athlete/';
      openTraining.className='primary';
      openTraining.textContent='Open MW Velocity training →';
      logNotice.append(explanation,openTraining);
      logNotice.hidden=false;
      el('setup').hidden=false;
      el('setupMessage').textContent='Your coach controls the training plan. This view shows the same saved practices, results, and development context they see.';
      el('startCompanion').hidden=true;
      return history().catch(()=>status('Coach-linked history could not load. Return to MW Velocity and reopen MW Evolve.'));
    }
    if(pathway!=='external_coach'){
      const params=new URLSearchParams(location.search);
      if(!params.has('home')&&(!pathway||!params.has('history'))){location.replace('/athlete/');return;}
      for(const id of ['log','ask','transition'])el(id).closest('section').hidden=true;
      if(params.has('home') && available===true){
        el('setup').hidden=false;
        const eligible=canEnroll===true;
        el('setupMessage').textContent=eligible
          ? 'Upload your own workouts or follow an outside coach. No coach connection is required. You can keep your training history.'
          : 'Try Smart Log below. You can review a practice entry here. Saving requires an independent Athlete account with full individual access.';
        if(!eligible){
          el('log').closest('section').hidden=false;
          el('log').hidden=false;
          el('confirm').hidden=true;
          el('summary').placeholder='Try: 4 x 100m in 12.5 seconds';
        }
        el('startCompanion').hidden=!eligible;
        el('startCompanion').onclick=async()=>{
          el('startCompanion').disabled=true;
          try{
            await window.MWPathwayScreen.saveChoice(api,'external_coach');
            location.replace('/athlete/companion');
          }catch(error){el('setupMessage').textContent=error.message;el('startCompanion').disabled=false;}
        };
      }
      if(!el('log').hidden)document.querySelector('[data-panel=log] .locked').hidden=true;
      return history();
    }
    el('log').hidden=false;return history().catch(()=>status('History could not load. You can still record practice.'));
  }).catch(error=>{status(error.message);const note=document.querySelector('[data-panel=log] .locked');note.textContent='Smart Log could not load. Reopen MW Evolve and try again. '+error.message;note.hidden=false;});
})();


