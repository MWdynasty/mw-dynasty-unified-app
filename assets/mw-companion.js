'use strict';
(() => {
  const el=id=>document.getElementById(id);
  function showPanel(){
    const shared={'#coach':'coach','#profile':'athlete'}[location.hash];
    if(shared){location.replace('/athlete/?companionView='+shared);return;}
    const tabs=document.querySelectorAll('nav a');
    const active=Array.from(tabs).find(tab=>tab.hash===location.hash)?.hash || '#home';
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
  let draft, dictation, retryID, source='manual', requestNumber=0;
  const status=message=>{el('status').textContent=message;};
  async function api(url,options={}) {
    const scope=window.MWAccountScope,token=scope.session()?.access_token;
    if(!token||!scope.check())throw Error('Sign in to your athlete account.');
    const current=scope.leaseForToken(token);
    const response=await fetch(url,{...options,cache:'no-store',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json','X-MW-Time-Zone':Intl.DateTimeFormat().resolvedOptions().timeZone}});
    if(!current?.())throw Error('Your account changed. Reopen Performance Companion.');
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
  function drawReview(workout){
    const box=el('reviewCards');box.replaceChildren();
    function card(title,lines){
      const section=document.createElement('div');section.className='reviewCard';
      const h=document.createElement('h3');h.textContent=title;section.append(h);
      for(const line of lines){const p=document.createElement('p');p.textContent=line;section.append(p);}
      box.append(section);
    }
    const times=workout.reps.map(r=>r.time_seconds).filter(t=>Number.isFinite(t)&&t>0);
    if(workout.reps.length)card('Sprint / track training',[
      workout.reps.length+' repetitions · '+workout.reps.reduce((n,r)=>n+(r.distance_m||0),0).toFixed(2).replace(/\.00$/,'')+' m total',
      times.length===workout.reps.length&&times.length?'Average time: '+(times.reduce((n,t)=>n+t,0)/times.length).toFixed(2)+' s':'Average time: incomplete timing',
      ...workout.reps.map((r,i)=>'Rep '+(i+1)+' · '+(r.distance_m??'—')+' m · '+(r.time_seconds==null?'Time not recorded':r.time_seconds+' s')+(r.recovery_seconds==null?'':' · '+(r.recovery_seconds/60).toFixed(2).replace(/\.00$/,'')+' min rest'))
    ]);
    const groups=new Map();
    for(const s of workout.sets){const key=s.exercise+' · '+s.reps+' reps at '+s.weight+' '+s.unit;const g=groups.get(key)||{count:0,volume:0,unit:s.unit};g.count++;g.volume+=(s.reps||0)*(s.weight||0);groups.set(key,g);}
    if(groups.size)card('Strength training',[...Array.from(groups,([k,g])=>g.count+' sets · '+k+' · '+g.volume.toLocaleString()+' '+g.unit+' volume')]);
    card('Athlete notes',[workout.summary,'Athlete reported · not independently verified']);
    if(!workout.reps.length&&!workout.sets.length)card('No structured entries detected',['Edit your description or add entries before saving if you want measured performance recorded.']);
  }
  function reviewEntries(workout){
    const container=el('entryFields');
    container.replaceChildren();drawReview(workout);
    el('trackContext').hidden=!workout.reps.length;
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
          el('quantities').textContent=describe(workout);drawReview(workout);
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
    for(const [label,entries,blank] of [['Add running repetition',workout.reps,{distance_m:null,time_seconds:null,recovery_seconds:null,timing_method:'unknown',intent:'unknown'}],['Add strength set',workout.sets,{exercise:'',reps:null,weight:null,unit:'lb'}]]){
      const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=()=>{if(workout.confirmed||entries.length>=200)return;entries.push({...blank});reviewEntries(workout);};container.append(b);
    }
  }
  function drawCalendar(entries,month){
    const grid=el('calendar'),days=new Map();
    for(const w of entries){const list=days.get(w.date)||[];list.push(w);days.set(w.date,list);}
    grid.replaceChildren();el('dateResult').textContent='';el('allDates').hidden=true;
    for(const label of ['Sun','Mon','Tue','Wed','Thu','Fri','Sat']){
      const title=document.createElement('small');title.textContent=label;grid.append(title);
    }
    const [year,index]=month.split('-').map(Number);
    for(let pad=0;pad<new Date(year,index-1,1).getDay();pad++)grid.append(document.createElement('span'));
    for(let day=1;day<=new Date(year,index,0).getDate();day++){
      const key=month+'-'+String(day).padStart(2,'0'), list=days.get(key)||[],count=list.length;
      const cell=document.createElement('button');cell.type='button';cell.textContent=String(day);
      cell.dataset.logged=String(count>0);cell.dataset.today=String(key===date);cell.setAttribute('aria-pressed','false');
      const marks=new Set();
      for(const w of list){const d=w.details||{};if(d.reps?.length)marks.add('S');if(d.sets?.length)marks.add('L');if(d.category==='recovery')marks.add('R');if(d.reps?.some(r=>r.intent==='competition'))marks.add('C');}
      if(marks.size){const mark=document.createElement('small');mark.textContent=Array.from(marks).join(' ');cell.append(mark);}
      const label=count?count+' logged practices':'No practice recorded';
      cell.setAttribute('aria-label',key+' · '+label);
      cell.onclick=()=>{
        for(const b of grid.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b===cell));
        for(const row of el('history').children){row.hidden=row.dataset.date!==key;row.open=!row.hidden;}
        el('dateResult').textContent=key+' · '+label;el('allDates').hidden=false;
      };
      grid.append(cell);
    }
    el('allDates').onclick=()=>{el('dateResult').textContent='';for(const b of grid.querySelectorAll('button'))b.setAttribute('aria-pressed','false');for(const row of el('history').children){row.hidden=false;row.open=false;}el('allDates').hidden=true;};
  }
  async function history(){
    const request=++requestNumber;
    for(const line of document.querySelectorAll('[data-companion-change]'))line.remove();
    el('allDates').hidden=true;el('dateResult').textContent='';
    el('history').replaceChildren();el('calendar').replaceChildren();
    for(const id of ['totals','season','progress','answer'])el(id).textContent='';
    const {history:entries,evidence}=await api('/api/companion?month='+encodeURIComponent(el('month').value));
    if(request!==requestNumber)return;
    drawCalendar(entries,el('month').value);
    const meters=entries.reduce((sum,w)=>sum+w.details.reps.reduce((total,r)=>total+r.distance_m,0),0);
    const volumes={lb:0,kg:0};let setCount=0;
    for(const w of entries)for(const s of w.details.sets){setCount++;volumes[s.unit]+=s.reps*s.weight;}
    el('totals').textContent=entries.length+' logged sessions · '+Number(meters.toFixed(2))+' m of recorded running · '+setCount+' strength sets'+Object.entries(volumes).filter(([,v])=>v>0).map(([u,v])=>' · '+Number(v.toFixed(2)).toLocaleString()+' '+u+' lifted').join('');
    if(evidence){
      el('progress').textContent=evidence.fastestRecorded.map(r=>r.label+' · '+r.seconds+' s on '+r.date).join(' • ')||'No timed repetitions recorded this month.';
      for(const change of [...(evidence.trackChanges||[]),...(evidence.strengthChanges||[])]){
        const line=document.createElement('p');
        line.textContent=change.label+': '+change.first+' on '+change.firstDate+' → '+change.last+' on '+change.lastDate+'.';
        el('progress').after(line);line.dataset.companionChange='true';
      }
      el('season').textContent=evidence.practiceDays+' practice days logged this month, including '+evidence.strengthSets+' strength sets.';
    }
    for(const w of entries){
      const row=document.createElement('details'),title=document.createElement('summary'),body=document.createElement('p'),numbers=document.createElement('p');
      title.textContent=w.date+' · '+w.details.category;
      body.textContent=w.summary;numbers.textContent=describe(w.details)+' · Athlete reported · '+w.source;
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
    if(!draft.confirmed)draft.category=draft.reps.length?(draft.sets.length?'combined':'track'):(draft.sets.length?'strength':draft.category==='recovery'?'recovery':'other');
    el('confirm').disabled=el('edit').disabled=true;
    // Freeze the reviewed payload after the first attempt, even if its response was lost.
    retryID=draft.id;
    if(!draft.confirmed){
      draft.reps=draft.reps.map(rep=>({...rep,timing_method:el('timing').value,intent:el('intent').value}));
      draft.confirmed=true;
      for(const field of el('entryFields').querySelectorAll('input,select'))field.disabled=true;
    }
    el('timing').disabled=el('intent').disabled=true;
    try{
      await api('/api/companion',{method:'POST',body:JSON.stringify({...draft,confirmed:true})});
      retryID=null;el('month').value=draft.date.slice(0,7);el('summary').value='';source='manual';el('edit').onclick();
      status('Workout saved.');await history().catch(()=>status('Workout saved. Reopen Home to refresh your history.'));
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
      await api('/api/companion',{method:'POST',body:JSON.stringify({action:'choose_mode',mode:'independent'})});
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
    el('voice').textContent='Speak your workout';el('voice').disabled=false;el('cancelVoice').hidden=true;
  }
  el('cancelVoice').onclick=()=>{cancelDictation();status('Recording cancelled.');};
  window.addEventListener('pagehide',cancelDictation);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelDictation();});
  window.addEventListener('mw:account-changed',cancelDictation);
  window.mwSmartLogTranscript=result=>{
    if(!recording||result.id!==recording)return;
    recording=null;el('voice').textContent='Speak your workout';el('voice').disabled=false;el('cancelVoice').hidden=true;
    if(result.error){status(result.error);return;}
    if(el('log').hidden||!result.text)return;
    el('summary').value=(el('summary').value+' '+result.text).trim().slice(0,2000);source='voice';
    status('Review the transcript before saving.');
  };
  const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(bridge){
    el('voice').hidden=false;
    el('voice').onclick=()=>{
      if(recording){el('voice').disabled=true;status('Processing recording…');bridge.postMessage({action:'finish',id:recording});return;}
      recording=crypto.randomUUID();el('voice').textContent='Stop recording';el('cancelVoice').hidden=false;
      bridge.postMessage({action:'start',id:recording});status('Listening…');
    };
  }else if(Speech){
    el('voice').hidden=false;
    el('voice').onclick=()=>{
      if(dictation){status('Processing recording…');dictation.stop();return;}
      const active=new Speech();
      dictation=active;active.lang='en-US';
      active.onresult=event=>{
        if(dictation!==active||el('log').hidden)return;
        const field=el('summary');
        field.value=(field.value+' '+event.results[0][0].transcript).trim().slice(0,2000);
        source='voice';status('Review the transcript before saving.');
      };
      active.onerror=()=>{
        if(dictation===active)status('Dictation unavailable. Type your practice or use keyboard dictation.');
      };
      active.onend=()=>{
        if(dictation!==active)return;
        dictation=null;el('voice').textContent='Speak your workout';el('cancelVoice').hidden=true;
      };
      try{
        active.start();el('voice').textContent='Stop recording';el('cancelVoice').hidden=false;status('Listening…');
      }catch(error){active.onend();status(error.message);}
    };
  }
  el('month').onchange=()=>history().catch(error=>status(error.message));
  el('log').hidden=true;
  api('/api/companion').then(async({pathway,available,canEnroll})=>{
    el('practiceFocus').hidden=pathway!=='external_coach';
    for(const note of document.querySelectorAll('.locked'))note.hidden=pathway==='external_coach';
    if(pathway!=='external_coach'){
      const params=new URLSearchParams(location.search);
      if(!params.has('home')&&(!pathway||!params.has('history'))){location.replace('/athlete/');return;}
      for(const id of ['log','ask','transition'])el(id).closest('section').hidden=true;
      if(params.has('home') && (available===true || window.MW_COMPANION_PREVIEW===true)){
        el('setup').hidden=false;
        const account=await api('/api/me');
        const eligible=canEnroll ?? (pathway==='independent'&&account.features?.access?.access_mode==='individual_full');
        el('setupMessage').textContent=eligible
          ? 'Choose this when a coach outside MW Dynasty sets your workouts. You can keep your training history.'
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
            if(!window.MW_COMPANION_PREVIEW){location.replace('/athlete/');return;}
            await api('/api/smart-entry',{method:'POST',body:JSON.stringify({trainingPathway:'external_coach'})});
            location.replace('/athlete/companion');
          }catch(error){el('setupMessage').textContent=error.message;el('startCompanion').disabled=false;}
        };
      }
      if(!el('log').hidden)document.querySelector('[data-panel=log] .locked').hidden=true;
      return history();
    }
    el('log').hidden=false;return history().catch(()=>status('History could not load. You can still record practice.'));
  }).catch(error=>status(error.message));
})();

