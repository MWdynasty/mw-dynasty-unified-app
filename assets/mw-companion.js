'use strict';
(() => {
  const el=id=>document.getElementById(id);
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
    for(const entry of [...reps.map(r=>r.distance_m+' m'+(r.time_seconds?' in '+r.time_seconds+' s':'')),...sets.map(s=>s.exercise+' · '+s.reps+' reps at '+s.weight+' '+s.unit)]){
      groups.set(entry,(groups.get(entry)||0)+1);
    }
    return Array.from(groups,([label,count])=>count+' × '+label).join(' • ')||'Description only. Add distances or sets above to track them separately.';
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
      const cell=document.createElement(count?'button':'span');cell.textContent=String(day);
      if(count){
        cell.setAttribute('aria-label',key+' · '+count+' logged practices');
        cell.onclick=()=>{
          for(const row of el('history').children){row.hidden=row.dataset.date!==key;row.open=!row.hidden;}
          el('allDates').hidden=false;
        };
      }
      grid.append(cell);
    }
    el('allDates').onclick=()=>{for(const row of el('history').children){row.hidden=false;row.open=false;}el('allDates').hidden=true;};
  }
  async function history(){
    const request=++requestNumber;
    for(const line of document.querySelectorAll('[data-companion-change]'))line.remove();
    el('history').replaceChildren();el('calendar').replaceChildren();
    for(const id of ['totals','season','progress','answer'])el(id).textContent='';
    const {history:entries,evidence}=await api('/api/companion?month='+encodeURIComponent(el('month').value));
    if(request!==requestNumber)return;
    drawCalendar(entries,el('month').value);
    const meters=entries.reduce((sum,w)=>sum+w.details.reps.reduce((total,r)=>total+r.distance_m,0),0);
    el('totals').textContent=entries.length+' logged sessions · '+meters+' m of recorded running';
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
    event.preventDefault();dictation?.abort();cancelNative();
    try {
      const summary=el('summary').value.trim();
      if(!summary)throw Error('Describe your workout first.');
      draft={...extractWorkout(summary),id:retryID||crypto.randomUUID(),date:el('date').value,summary,source};
      el('trackContext').hidden=!draft.reps.length;el('timing').disabled=el('intent').disabled=false;el('timing').value='unknown';el('intent').value='unknown';
      el('preview').textContent=draft.date+' · '+summary;el('quantities').textContent=describe(draft);
      el('log').hidden=true;el('review').hidden=false;status('');
    }catch(error){status(error.message);}
  };
  el('edit').onclick=()=>{draft=null;el('log').hidden=false;el('review').hidden=true;el('summary').focus();};
  el('confirm').onclick=async()=>{
    if(!draft)return;
    el('confirm').disabled=el('edit').disabled=true;
    // Freeze the reviewed payload after the first attempt, even if its response was lost.
    retryID=draft.id;
    if(!draft.confirmed){
      draft.reps=draft.reps.map(rep=>({...rep,timing_method:el('timing').value,intent:el('intent').value}));
      draft.confirmed=true;
    }
    el('timing').disabled=el('intent').disabled=true;
    try{
      await api('/api/companion',{method:'POST',body:JSON.stringify({...draft,confirmed:true})});
      retryID=null;el('month').value=draft.date.slice(0,7);el('summary').value='';source='manual';el('edit').onclick();
      status('Workout saved.');await history();
    }catch(error){status(error.message);}finally{el('confirm').disabled=el('edit').disabled=false;}
  };
  el('ask').onclick=async()=>{
    el('ask').disabled=true;
    try{
      if(!await window.MWAISharing.ensure(window.MWAccountScope.session()?.access_token))return;
      const answer=await api('/api/chat',{method:'POST',body:JSON.stringify({month:el('month').value,messages:[{role:'user',content:'Summarize what my training records show this month and suggest one question I could ask my coach.'}]})});
      el('answer').textContent=answer.text;
    }catch(error){el('answer').textContent=error.message;}finally{el('ask').disabled=false;}
  };
  el('transition').onsubmit=async event=>{
    event.preventDefault();const form=el('transition'),fields=new FormData(form),button=form.querySelector('button');button.disabled=true;
    try{
      const data=Object.fromEntries(fields);
      for(const key of ['years','continuity','speed','race','lifting'])data[key]=Number(data[key]);
      await api('/api/companion',{method:'POST',body:JSON.stringify({...data,externalEnded:fields.has('ended'),action:'return_to_velocity'})});
      location.replace('/athlete/');
    }catch(error){el('transitionStatus').textContent=error.message;}finally{button.disabled=false;}
  };
  const bridge=window.webkit?.messageHandlers?.mwSmartLogVoice;
  let recording=null;
  function cancelNative(){
    if(recording){bridge?.postMessage({action:'cancel',id:recording});recording=null;}
    el('voice').textContent='Dictate workout';
  }
  window.addEventListener('pagehide',cancelNative);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelNative();});
  window.addEventListener('mw:account-changed',cancelNative);
  window.mwSmartLogTranscript=result=>{
    if(!recording||result.id!==recording)return;
    recording=null;el('voice').textContent='Dictate workout';
    if(result.error){status(result.error);return;}
    if(el('log').hidden||!result.text)return;
    el('summary').value=(el('summary').value+' '+result.text).trim().slice(0,2000);source='voice';
    status('Review the transcript before saving.');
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
    dictation=new Speech();dictation.lang='en-US';el('voice').hidden=false;
    dictation.onresult=event=>{if(el('log').hidden)return;const field=el('summary');field.value=(field.value+' '+event.results[0][0].transcript).trim().slice(0,2000);source='voice';status('Review the words and correct anything you heard differently.');};
    dictation.onerror=()=>status('Dictation unavailable. Type your practice or use keyboard dictation.');
    dictation.onend=()=>{el('voice').disabled=false;};
    el('voice').onclick=()=>{try{dictation.start();el('voice').disabled=true;status('Listening…');}catch(error){status(error.message);}};
  }
  el('month').onchange=()=>history().catch(error=>status(error.message));
  el('log').hidden=true;
  api('/api/companion').then(({pathway})=>{
    if(pathway!=='external_coach'){
      if(!pathway||!new URLSearchParams(location.search).has('history')){location.replace('/athlete/');return;}
      for(const id of ['log','ask','transition'])el(id).closest('section').hidden=true;
      return history();
    }
    el('log').hidden=false;return history();
  }).catch(error=>status(error.message));
})();
