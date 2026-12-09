(function(root){
  'use strict';
  async function mount(d){
    root.__mwCoachPracticeDispose?.();
    const e=d.escapeHtml;
    d.pageBase('Practice','Time one heat. Switch groups between reps.',`<section id="mwHeatRun" class="mwHeatRun" aria-label="Practice heat timing">
      <div class="mwHeatTabs" role="tablist" aria-label="Practice controls"><button class="back" id="heatPracticeTab" role="tab" aria-selected="true" aria-controls="heatPracticePanel">PRACTICE</button><button class="back" id="heatModeTab" role="tab" aria-selected="false" aria-controls="heatModePanel" tabindex="-1">MODE</button></div>
      <section id="heatModePanel" class="mwHeatMode" role="tabpanel" aria-labelledby="heatModeTab" hidden>
        <p id="heatModeGroup"></p>
        <div><label for="heatNarratorMode"><b>Narrator mode</b></label><select id="heatNarratorMode"><option value="off">Off — coach controls timing</option><option value="workout">Workout Guidance — reps & recovery</option><option value="meet">Meet Start — block-start practice</option></select><p id="heatNarratorDescription">No voice. Start the stopwatch manually.</p><p>Meet Start: “On your marks,” “Set,” then a starting-gun sound. The stopwatch starts with the gun. Device voice and volume apply.</p></div>
        <div><b>Rest countdown for this heat</b><p>Uses prescribed rep rest when available. Adjust your group’s recovery time here.</p><div class="mwHeatRestSetting"><label>Minutes<input id="heatRestMinutes" type="number" inputmode="numeric" min="0" max="60" value="1"></label><label>Seconds<input id="heatRestSeconds" type="number" inputmode="numeric" min="0" max="59" value="30"></label><button class="action" id="heatRestApply">SET REST</button></div><p id="heatRestSettingStatus" role="status">Rest starts after the last athlete finishes. An alert sounds at zero.</p></div>
      </section>
      <div id="heatPracticePanel" role="tabpanel" aria-labelledby="heatPracticeTab">
      ${d.customProgram?'<div class="mwHeatGroupRow"><label>Assigned workout block<select id="customWorkoutPicker"></select></label></div>':''}
      <div class="mwHeatGroupRow"><label>Practice group<select id="heatGroup" aria-label="Practice group"></select></label></div>
      <div class="mwHeatPickerRow"><label>Timed heat<select id="heatPicker" aria-label="Timed heat"></select></label><b id="heatRep">REP 1</b></div>
      <p id="heatContext" class="mwHeatContext"></p>
      <section id="heatTimingStage" class="mwHeatTimingStage" aria-label="Active group timing controls">
      <div id="heatRestAlert" class="mwHeatRestAlert" role="alert" aria-live="assertive" hidden><div><b>REST COMPLETE</b><p id="heatRestAlertGroups"></p><span>Ready for the next rep</span></div><button class="back" id="heatRestDismiss" type="button">DISMISS</button></div>
      <div class="mwHeatTimingHeading"><b id="heatTimingGroup">Active heat</b><button class="back" id="heatReset">RESET REP</button></div>
      <div class="mwHeatClocks"><div><span>REP STOPWATCH</span><strong id="heatClock">00.00</strong><small id="heatClockState">Loading athletes…</small></div><div id="heatRestPanel"><span>REST COUNTDOWN</span><strong id="heatRestClock">01:30</strong><small id="heatRestState" role="status">READY BETWEEN REPS</small><div><button class="back" id="heatRestToggle">START REST</button><button class="back" id="heatRestReset">RESET REST</button></div></div></div>
      <div class="mwHeatStartRow"><button class="action" id="heatStart" disabled>START REP</button><button class="back" id="heatStop" disabled>STOP CLOCK</button></div>
      <div id="heatLanes" class="mwHeatLanes"></div>
      <div class="mwHeatPrimary"><button class="action" id="heatNext" disabled>NEXT REP</button><button class="action" id="heatSave" disabled>FINISH & SAVE</button></div><p id="heatSaveStatus" role="status" aria-live="polite" style="margin:8px 0;overflow-wrap:anywhere"></p>
      <details class="mwHeatMore"><summary>Corrections</summary><div><button class="back" id="heatUndo">UNDO LAST FINISH</button><button class="back" id="heatDNF">DID NOT FINISH</button><button class="back" id="heatManual">ENTER A TIME</button></div></details>
      </section>
      <details class="mwHeatPlan"><summary>Today’s workout</summary><div id="practiceTodayPlan"></div></details>
      </div>
      <p id="heatStatus" class="mwHeatStatus" role="status" aria-live="polite">Loading saved groups…</p>
    </section>`);
    d.hydrateCoachTodayPractice('practiceTodayPlan',{practiceMode:true});
    const panel=document.getElementById('mwHeatRun'),find=id=>document.getElementById(id);
    const today=d.mwLocalIsoDate();let customWorkouts=[],customSelection=null;const customComplete=new Set();
    const uid=(await d.mwCurrentUser()).id,storageKey=(d.customProgram?'mw-custom-practice-heats-v1:':'mw-practice-heats-v1:')+d.project+':'+uid+':'+today;
    if(!panel.isConnected)return;
    const settingsKey='mw-practice-mode-v1:'+d.project+':'+uid;
    const narrator=root.MWCoachTimingTools.createNarrator(),audio=root.MWCoachTimingTools.audio;
    let roster=[],groups=[],plans={},targets={},heats=[],selectedGroupId=null,model,saving=false,persistError=false,counting=false,countingCue='',narratorMode='off';
    try{const saved=JSON.parse((root.MWAccountStorage?.local||localStorage).getItem(settingsKey)||'null');narratorMode=['off','workout','meet'].includes(saved?.narratorMode)?saved.narratorMode:saved?.narration===true?'meet':'off';}catch{}
    let restored;
    try{restored=JSON.parse((root.MWAccountStorage?.local||localStorage).getItem(storageKey)||'null')}catch{}
    model=new root.MWPracticeHeats.Session({coachId:uid,date:today,draft:restored});
    const notice=text=>{if(panel.isConnected){find('heatStatus').textContent=text;const status=find('heatSaveStatus');if(status)status.textContent=text;}};
    const guide=text=>{if(narratorMode==='workout'&&document.visibilityState!=='hidden'&&!narrator.speak(text))notice('Workout voice is unavailable on this device. Timing controls still work.');};
    const persist=()=>{try{(root.MWAccountStorage?.local||localStorage).setItem(storageKey,JSON.stringify({...model.snapshot(),...(d.customProgram?{customWorkoutKey:customSelection?.key||restored?.customWorkoutKey}: {})}));persistError=false}catch{persistError=true;notice('Device storage is unavailable. Keep this page open until you save.')}};
    const h=()=>model.heats[model.active];
    const busy=()=>saving||counting||Object.values(model.heats).some(root.MWPracticeHeats.active);
    const name=id=>roster.find(a=>a.id===id)?.name||'Athlete';
    const limit=id=>Math.max(0,Number(plans[id]?.reps)||0);
    const max=heat=>Math.max(0,...heat.athleteIds.map(limit));
    const completed=id=>d.customProgram?customComplete.has(id):d.coachPracticeWorkoutComplete(roster.find(a=>a.id===id));
    const eligible=id=>{const heat=h();return !completed(id)&&!plans[id]?.error&&limit(id)>0&&heat.rep<=limit(id)&&!model.owner(id,heat.key)};
    const workoutsSaved=heat=>!!heat&&(heat.saved||(heat.athleteIds.length>0&&heat.athleteIds.every(completed)));
    const PACE_ZONE_TOLERANCE=.011;
    const intentLabel=intent=>({pace:'CONTROLLED PACE · STAY IN ZONE',recovery:'RECOVERY · STAY CONTROLLED',technical:'TECHNICAL QUALITY · FORM FIRST',speed:'SPEED QUALITY · USE FULL ASSIGNED REST'})[intent]||'PACE TARGET';
    const pace=(seconds,id)=>{
      const t=Number(targets[id]?.target)||null,intent=plans[id]?.intent||'pace';if(!t)return {targetSeconds:null,targetMinSeconds:null,targetMaxSeconds:null,paceStatus:null,paceLabel:'',mwIntent:intent};
      const fast=t*(1-PACE_ZONE_TOLERANCE),slow=t*(1+PACE_ZONE_TOLERANCE),above=seconds<fast,below=seconds>slow,quality=['speed','technical'].includes(intent),assignedRest=Number(plans[id]?.restSeconds),actualRest=Number(h()?.repRestSeconds),shortRest=quality&&Number.isFinite(assignedRest)&&assignedRest>0&&Number.isFinite(actualRest)&&actualRest+2<assignedRest;
      const status=above&&!quality?'fast':below?'slow':'on_pace',interpretation=above?(quality?(shortRest?'pace_violation':'above_target'):'pace_violation'):below?'below_target':'on_target';
      const label=above?(quality?(shortRest?'ABOVE TARGET · REST SHORT':'ABOVE TARGET · QUALITY SPEED'):'ABOVE PRESCRIBED PACE'):below?(intent==='technical'?'BELOW TARGET · TECHNICAL SPEED':'BELOW TARGET'):'ON TARGET';
      return {targetSeconds:t,targetMinSeconds:fast,targetMaxSeconds:slow,mwIntent:intent,paceStatus:shortRest?'fast':status,mwInterpretation:interpretation,paceLabel:label};
    };
    async function loadPlans(){
      const cache=new Map();plans={};targets={};
      if(d.customProgram){
        const data=await root.MWCoachPrograms.api(d.customProgramDeps(),'today');customWorkouts=data.workouts.flatMap(w=>w.session.blocks.map((b,i)=>({...w,blockIndex:i,key:w.assignmentId+':'+w.revision+':'+w.session.id+':'+i})));
        const picker=find('customWorkoutPicker');picker.innerHTML=customWorkouts.length?customWorkouts.map(w=>`<option value="${e(w.key)}">${e(w.programName+' · '+w.session.title+' · Block '+(w.blockIndex+1)+' · '+w.targetName)}</option>`).join(''):'<option value="">No timed workout assigned for today</option>';
        customSelection=customWorkouts.find(w=>w.key===(customSelection?.key||restored?.customWorkoutKey))||customWorkouts[0]||null;if(customSelection)picker.value=customSelection.key;
        customComplete.clear();
        for(const a of roster){if(!customSelection?.athleteIds.includes(a.id)){plans[a.id]={error:'No selected workout assigned'};continue;}
          const customText=[customSelection.session?.phase,customSelection.session?.seasonPhase,customSelection.session?.periodizationPhase,customSelection.session?.title,customSelection.session?.focus,customSelection.session?.work,customSelection.session?.intensity,...(Array.isArray(customSelection.session?.cues)?customSelection.session.cues:[])].filter(Boolean).join(' ').toLowerCase();
          const customIntent=/recovery|regeneration|easy/.test(customText)?'recovery':/technical|technique|progressive|fly|flying|wicket/.test(customText)?'technical':/max.?v|max velocity|acceleration|speed/.test(customText)?'speed':'pace';
          plans[a.id]={...root.MWCoachProgram.plan(customSelection.session,{id:customSelection.assignmentId},customSelection.revision,a.id,today,customSelection.blockIndex),intent:customIntent,phase:customSelection.session?.phase||customSelection.session?.seasonPhase||customSelection.session?.periodizationPhase||null};
          if(customSelection.completed.some(r=>r.athlete_id===a.id&&r.block_index===customSelection.blockIndex))customComplete.add(a.id);
          const p=plans[a.id],t=d.mwCoachPracticeRecommendedTarget(a,p.distance,p.intensityPct);if(t)targets[a.id]=typeof t==='object'?t:{target:t};
        }return;
      }
      await Promise.all(roster.map(async a=>{try{
        const week=Number(a.current_week)||1,sourceWeek=Number(a.source_week)||week,day=Number(a.current_day)||1,tier=d.coachPracticeTier(a),strengthTier=d.coachPracticeStrengthTier(a),eg=d.coachPracticeEventGroup(a),key=[sourceWeek,day,tier,strengthTier,eg].join('|');
        if(!cache.has(key))cache.set(key,d.coachProgramData(sourceWeek,eg,tier,strengthTier));
        const data=await cache.get(key),s=(data.track?.sessions||[]).find(x=>d.coachSessionDayNumber(x.day)===day),p=d.mwCoachPracticePrescription(s),t=d.mwCoachPracticeRecommendedTarget(a,p.distance,p.intensityPct);
        const text=[s?.phase,s?.seasonPhase,s?.periodizationPhase,s?.trainingPhase,s?.title,s?.focus,s?.prescribedWork,s?.work,s?.structure,s?.intensity,...(Array.isArray(s?.cues)?s.cues:[])].filter(Boolean).join(' ').toLowerCase();
        const intent=/recovery|regeneration|easy/.test(text)?'recovery':/technical|technique|progressive|fly|flying|wicket/.test(text)?'technical':/max.?v|max velocity|acceleration|speed/.test(text)?'speed':'pace';
        const restSeconds=root.MWCoachTimingTools.prescribedRestSeconds([p.raw,s?.rest,s?.recovery].filter(Boolean).join(' '));
        plans[a.id]={...p,...d.coachPracticeIdentity(a,week,day),week,day,sourceWeek,intent,phase:s?.phase||s?.seasonPhase||s?.periodizationPhase||s?.trainingPhase||null,restSeconds};if(t)targets[a.id]=typeof t==='object'?t:{target:t,paceBasis:root.MWPace?.calculate(a.prs,p.distance,Number(p.intensityPct)/100)};
      }catch(err){plans[a.id]={error:err.message}}}));
    }
    async function loadGroups(){
      const rows=await d.sbRest('coach_groups?select=id,name,coach_group_members(athlete_id)&archived=eq.false&order=created_at.asc');
      groups=(rows||[]).map(g=>({id:g.id,name:g.name,athleteIds:(g.coach_group_members||[]).map(m=>m.athlete_id)}));
      if(d.customProgram){groups=groups.map(g=>({...g,athleteIds:g.athleteIds.filter(id=>plans[id]?.custom)})).filter(g=>g.athleteIds.length);const grouped=new Set(groups.flatMap(g=>g.athleteIds));const ungrouped=roster.filter(a=>plans[a.id]?.custom&&!grouped.has(a.id)).map(a=>a.id);if(ungrouped.length)groups.push({id:'custom-individual',name:'Assigned athletes',athleteIds:ungrouped});}
      heats=model.reconcile(groups,roster,plans);persist();
      const handoff=root.__mwCoachPaceGroupHandoff;
      if(handoff?.coachId===uid&&handoff.project===d.project){
        const first=heats.find(x=>x.groupId===handoff.groupId);
        if(first&&!Object.values(model.heats).some(root.MWPracticeHeats.pending)){model.select(first.key);persist();}
        root.__mwCoachPaceGroupHandoff=null;
      }
    }
    function paint(){
      if(!panel.isConnected)return;
      const heat=h();find('heatClock').textContent=(model.elapsed(heat)/1000).toFixed(2).padStart(5,'0');
      const sec=Math.ceil(model.restRemaining(heat)/1000);find('heatRestClock').textContent=String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0');
      const complete=model.restComplete(heat);
      find('heatRestPanel').classList.toggle('mwHeatRestComplete',complete);
      find('heatRestState').textContent=complete?'REST COMPLETE':heat?.restPausedAt!=null?'REST PAUSED':heat?.restStartedAt!=null?'RECOVERING':!heat?'CHOOSE A GROUP':root.MWPracticeHeats.active(heat)?'STARTS AFTER LAST FINISH':'READY BETWEEN REPS';
      find('heatRestToggle').textContent=complete?'RESTART REST':heat?.restStartedAt==null?'START REST':heat.restPausedAt==null?'PAUSE REST':'RESUME REST';
      find('heatRestToggle').disabled=saving||counting||root.MWPracticeHeats.active(heat)||!heat;
      const completedRest=Object.values(model.heats).filter(x=>model.restComplete(x)&&!x.restAcknowledged);
      find('heatRestAlert').hidden=!completedRest.length;
      const completedNames=completedRest.map(x=>x.groupName+' · Heat '+x.heatNumber).join('; ');
      if(find('heatRestAlertGroups').textContent!==completedNames)find('heatRestAlertGroups').textContent=completedNames;
      const newlyCompleted=completedRest.filter(x=>!x.restAlerted);
      if(newlyCompleted.length&&document.visibilityState!=='hidden'){
        for(const x of newlyCompleted)x.restAlerted=true;
        persist();audio.alert();
        const names=newlyCompleted.map(x=>x.groupName+' · Heat '+x.heatNumber).join('; ');
        notice(names+' — rest complete.');guide(names+'. Rest complete. Ready for the next rep.');
      }
    }
    function render(){
      if(!panel.isConnected)return;const heat=h(),running=heat?.runningAt!=null,repActive=root.MWPracticeHeats.active(heat),finishable=running||heat?.stopped;
      const groupOptions=groups.slice();for(const x of heats)if(!groupOptions.some(g=>g.id===x.groupId))groupOptions.push({id:x.groupId,name:x.groupName+' · recovered draft'});
      find('heatGroup').innerHTML=groupOptions.length?groupOptions.map(g=>`<option value="${e(g.id)}">${e(g.name)}</option>`).join(''):'<option value="">Create a group in Teams first</option>';
      if(heat)selectedGroupId=heat.groupId;else selectedGroupId=selectedGroupId||groups[0]?.id;
      find('heatGroup').value=selectedGroupId||'';
      find('heatPicker').innerHTML=heats.filter(x=>x.groupId===heat?.groupId).map(x=>`<option value="${e(x.key)}">Heat ${x.heatNumber} · ${x.athleteIds.length} athletes${x.saved?' · Saved':''}</option>`).join('');
      if(heat)find('heatPicker').value=heat.key;
      find('heatGroup').disabled=busy()||!groupOptions.length;
      find('heatPicker').disabled=busy()||!heat;
      find('heatReset').disabled=saving||!heat||workoutsSaved(heat);
      find('heatRep').textContent=heat?`REP ${Math.min(heat.rep,max(heat)||heat.rep)}${max(heat)?' / '+max(heat):''}`:'NO HEAT';
      find('heatTimingGroup').textContent=heat?`${heat.groupName} · Heat ${heat.heatNumber} · Rep ${Math.min(heat.rep,max(heat)||heat.rep)}`:'Choose a group';
      find('heatClockState').textContent=heat?.restOnly?'Rest timer ready · Add athletes in Teams to time reps':counting?countingCue||'Preparing block start…':!heat?'Choose athletes to start':workoutsSaved(heat)?'Workouts already saved':heat.interrupted?'Interrupted rep · Reset to retime':running?'Tap athletes as they cross':heat.paused?'STOPWATCH PAUSED':heat.stopped?'Stopped · Tap finishes or enter times':heat.repResults.length?'Rep finished · Recover':heat.detached?'Recovered draft · Save or review':'Ready for Rep '+heat.rep;
      find('heatStart').textContent=counting?'CANCEL START':running?'PAUSE':heat?.paused?'RESUME REP':heat?.stopped?'STOPPED':'START REP';
      find('heatStart').disabled=saving||!heat||heat.saved||heat.interrupted||heat.detached||heat.stopped||(!running&&!heat.paused&&!counting&&(heat.repResults.length>0||!heat.athleteIds.some(eligible)));
      find('heatStop').disabled=saving||counting||!heat||(!running&&!heat.paused);
      find('heatNext').disabled=saving||counting||!heat||repActive||!heat.repResults.length||heat.rep>=max(heat);
      find('heatNext').textContent=heat&&heat.rep>=max(heat)?'REPS COMPLETE':'NEXT REP';
      const hasResults=Object.values(model.heats).some(x=>!x.saved&&(x.results.length||x.repResults.length));
      const unfinishedCustom=d.customProgram&&Object.values(model.heats).some(x=>!x.saved&&(x.results.length||x.repResults.length)&&x.athleteIds.some(id=>[...x.results,...x.repResults].filter(r=>r.athleteId===id).length<limit(id)));
      find('heatSave').disabled=busy()||!hasResults||unfinishedCustom||Object.values(model.heats).some(x=>x.interrupted);
      find('heatSave').textContent=saving?'SAVING…':'FINISH & SAVE';
      find('heatUndo').disabled=saving||counting||!heat?.repResults.length;
      find('heatDNF').disabled=saving||!finishable;
      find('heatManual').disabled=saving||!finishable;
      find('heatRestToggle').disabled=saving||counting||repActive||!heat;
      find('heatRestReset').disabled=saving||counting||repActive||!heat;
      find('heatRestToggle').textContent=model.restComplete(heat)?'RESTART REST':heat?.restStartedAt==null?'START REST':heat.restPausedAt==null?'PAUSE REST':'RESUME REST';
      if(d.customProgram)find('customWorkoutPicker').disabled=busy();
      find('heatNarratorMode').disabled=busy();find('heatNarratorMode').value=narratorMode;
      find('heatNarratorDescription').textContent=narratorMode==='meet'?'Meet-style block commands and gun. Cancel Start stops the sequence.':narratorMode==='workout'?'Announces rep distance, intensity, recovery and rest completion. You start the clock manually.':'No voice. Start the stopwatch manually.';
      find('heatModeGroup').textContent=heat?heat.groupName+' · Heat '+heat.heatNumber:'Choose a group created in Teams first.';
      for(const id of ['heatRestMinutes','heatRestSeconds','heatRestApply'])find(id).disabled=busy()||!heat;
      const duration=Math.round((heat?.restDurationMs??90000)/1000);find('heatRestMinutes').value=Math.floor(duration/60);find('heatRestSeconds').value=duration%60;
      const firstPlan=plans[heat?.athleteIds[0]];
      find('heatContext').textContent=heat?.restOnly?'This group has no assigned athletes yet. Its rest countdown is available; add athletes in Teams to time reps.':heat?`${firstPlan?.phase?String(firstPlan.phase).toUpperCase()+' · ':''}${intentLabel(firstPlan?.intent)} · ${heat.athleteIds.length} athletes · ${firstPlan?.distance?firstPlan.distance+'m':''}${firstPlan?.intensityPct?' @ '+firstPlan.intensityPct+'%':''} · Assigned rest ${firstPlan?.restSeconds?firstPlan.restSeconds+' sec':'shown below'} · Rep times inside the target zone count ON TARGET`:'Create your group and choose its athletes in Teams, then return here to time practice.';
      find('heatLanes').innerHTML=heat?heat.athleteIds.map((id,i)=>{
        const a=roster.find(x=>x.id===id),r=heat.repResults.find(x=>x.athleteId===id),owner=model.owner(id,heat.key),complete=a&&completed(a?.id),p=plans[id],t=targets[id]?.target;
        const status=heat.saved||complete?'WORKOUT SAVED':owner?'IN ANOTHER HEAT':p?.error?'WORKOUT UNAVAILABLE':heat.rep>limit(id)?'REPS COMPLETE':r?(r.ms/1000).toFixed(2)+' s':finishable?'TAP FINISH':'READY';
        const zone=t?pace(Number(t),id):null;
        return `<button class="mwHeatLane ${r?'finished':''}" data-heat-athlete="${e(id)}" ${saving||!finishable||r||!eligible(id)?'disabled':''}><span>LANE ${i+1}</span><b>${e(a?.name||'Saved athlete')}</b><small>${t?'TARGET ZONE '+Number(zone.targetMinSeconds).toFixed(2)+'–'+Number(zone.targetMaxSeconds).toFixed(2)+' s · target '+Number(t).toFixed(2)+' s'+(targets[id]?.paceBasis?.estimated?' · ESTIMATE':''):''}</small><strong>${e(status)}</strong>${r?.paceLabel?`<em>${e(r.paceLabel)}</em>`:''}</button>`;
      }).join(''):'<p>No athletes available in this group. Manage its roster in Teams.</p>';
      find('heatLanes').querySelectorAll('[data-heat-athlete]').forEach(button=>button.onclick=()=>finish(button.dataset.heatAthlete));
      panel.closest('.page')?.classList.toggle('mw-heat-running',Boolean(repActive||counting));
      panel.classList.toggle('mwHeatTimingFocus',Boolean(repActive||counting));
      paint();
    }
    function change(action){try{action();persist();render()}catch(err){notice(err.message)}}
    function details(id){return {...plans[id],division:roster.find(a=>a.id===id)?.competition_division||null,resultStatus:'finished',...pace(model.elapsed()/1000,id)}}
    function finish(id,override){
      change(()=>{const p=plans[id];if(p?.custom&&!h().restConfigured){const isSetEnd=h().rep%p.repsPerSet===0&&h().rep<p.reps;h().restDurationMs=Math.max(0,isSetEnd?p.setRestSeconds:p.restSeconds)*1000;}model.finish(id,{...details(id),...override});});
      if(h()&&!root.MWPracticeHeats.active(h())&&h().repResults.length)guide('Rep complete. Recover for '+Math.round(h().restDurationMs/1000)+' seconds.');
    }
    if(d.customProgram)find('customWorkoutPicker').onchange=async()=>{if(busy()||Object.values(model.heats).some(root.MWPracticeHeats.pending)){find('customWorkoutPicker').value=customSelection?.key||'';return notice('Save the current workout before switching assigned blocks.');}customSelection=customWorkouts.find(w=>w.key===find('customWorkoutPicker').value);try{await loadPlans();await loadGroups();render();}catch(err){notice(err.message);}};
    find('heatGroup').onchange=()=>change(()=>{selectedGroupId=find('heatGroup').value;const first=heats.find(x=>x.groupId===selectedGroupId);if(first)model.select(first.key);else{model.active=null;notice('No assigned athletes in this group. Choose its athletes in Teams.')}});
    find('heatPicker').onchange=()=>change(()=>model.select(find('heatPicker').value));
    function cancelStart(){narrator.cancel();counting=false;countingCue='';}
    const beginRep=()=>change(()=>{model.start(h().athleteIds.filter(eligible));notice('Rep running · Tap athletes at the finish line.');const p=plans[h().athleteIds[0]];guide('Rep '+h().rep+' started.'+(p?.distance?' '+p.distance+' meters.':'')+(p?.intensityPct?' '+p.intensityPct+' percent intensity.':'')+' Coach, tap each athlete at the finish.');});
    find('heatStart').onclick=()=>{
      if(saving)return;audio.unlock();
      if(counting){cancelStart();render();notice('Block start cancelled. Ready when you are.');return;}
      if(h()?.runningAt!=null){change(()=>model.pause());return;}
      if(h()?.paused||narratorMode!=='meet'){beginRep();return;}
      if(!h()||find('heatStart').disabled)return;
      counting=true;countingCue='Preparing block start…';render();
      narrator.start({onCue:cue=>{countingCue=cue.toUpperCase();if(panel.isConnected)render();},onGo:()=>{if(!panel.isConnected||document.visibilityState==='hidden'){cancelStart();return;}counting=false;beginRep();},onError:err=>{counting=false;if(panel.isConnected){render();notice(err.message);}}});
    };
    find('heatStop').onclick=()=>change(()=>{narrator.cancel();model.stop();notice('Stopwatch stopped. Tap remaining finishes at this time, enter their times, or reset the current rep.');});
    find('heatNext').onclick=()=>change(()=>{model.next(max(h()));guide('Ready for rep '+h().rep+'. Start when your group is ready.');});
    find('heatReset').onclick=()=>change(()=>{if(h()?.repResults.length&&!confirm('Discard only the current rep’s unsaved times? Earlier reps and saved training history stay unchanged.'))return;cancelStart();model.reset();notice('Current rep reset. Earlier reps remain.');});
    find('heatUndo').onclick=()=>change(()=>model.undo());
    find('heatRestToggle').onclick=()=>change(()=>{audio.unlock();model.toggleRest();});
    find('heatRestDismiss').onclick=()=>change(()=>{for(const x of Object.values(model.heats))if(model.restComplete(x))x.restAcknowledged=true;});
    find('heatRestReset').onclick=()=>change(()=>model.resetRest());
    function setTab(mode){for(const [id,selected] of [['heatPracticeTab',!mode],['heatModeTab',mode]]){find(id).setAttribute('aria-selected',String(selected));find(id).tabIndex=selected?0:-1;}find('heatPracticePanel').hidden=mode;find('heatModePanel').hidden=!mode;}
    find('heatPracticeTab').onclick=()=>setTab(false);find('heatModeTab').onclick=()=>setTab(true);
    for(const id of ['heatPracticeTab','heatModeTab'])find(id).onkeydown=event=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(event.key)){event.preventDefault();const mode=event.key==='End'||(event.key!=='Home'&&id==='heatPracticeTab');setTab(mode);find(mode?'heatModeTab':'heatPracticeTab').focus();}};
    find('heatNarratorMode').onchange=()=>{if(busy())return;const value=find('heatNarratorMode').value;if(!['off','workout','meet'].includes(value))return;narrator.cancel();narratorMode=value;try{(root.MWAccountStorage?.local||localStorage).setItem(settingsKey,JSON.stringify({narratorMode}));}catch{notice('Narrator selection could not be saved on this device.');}render();guide('Workout guidance on. Choose your group and start a rep when ready.');};
    find('heatRestApply').onclick=()=>{
      const minutes=Number(find('heatRestMinutes').value),seconds=Number(find('heatRestSeconds').value);
      if(!Number.isInteger(minutes)||!Number.isInteger(seconds)||minutes<0||seconds<0||seconds>59){find('heatRestSettingStatus').textContent='Enter whole minutes and seconds from 0 to 59.';return;}
      try{model.setRestSeconds(minutes*60+seconds);persist();render();find('heatRestSettingStatus').textContent='Rest countdown set. Tap Start Rest on the Practice tab.';}catch(err){find('heatRestSettingStatus').textContent=err.message;}
    };
    find('heatDNF').onclick=()=>{const id=h()?.repAthleteIds?.find(id=>!h().repResults.some(r=>r.athleteId===id));if(!id)return; if(confirm('Mark '+name(id)+' as did not finish this rep?'))finish(id,{resultStatus:'dnf',paceStatus:null,paceLabel:'DID NOT FINISH',mwInterpretation:null})};
    find('heatManual').onclick=()=>{
      const ids=h()?.repAthleteIds?.filter(id=>!h().repResults.some(r=>r.athleteId===id))||[];if(!ids.length)return;
      d.mwModal('Enter a timed result',`<div class="form"><label>Athlete<select id="heatManualAthlete">${ids.map(id=>`<option value="${e(id)}">${e(name(id))}</option>`).join('')}</select></label><label>Time in seconds<input id="heatManualSeconds" type="number" inputmode="decimal" min="0.01" step="0.01"></label><button class="action" id="heatManualSave">RECORD TIME</button><p id="heatManualError" role="alert"></p></div>`);
      find('heatManualSave').onclick=()=>{const id=find('heatManualAthlete').value,seconds=Number(find('heatManualSeconds').value);if(!(seconds>0)){find('heatManualError').textContent='Enter a positive time.';return}finish(id,{...pace(seconds,id),manualSeconds:seconds,resultStatus:'manual'});const r=h().repResults.find(x=>x.athleteId===id);if(r)r.ms=seconds*1000;persist();render();document.getElementById('mwModal')?.remove()};
    };
    find('heatSave').onclick=async()=>{
      if(saving)return;let batches;try{batches=model.toSave()}catch(err){notice(err.message);return}if(!batches.length){notice('No unsaved repetitions found.');return;}
      saving=true;persist();render();let saved=0,warnings=0;
      try{for(const {heat,results} of batches){
        const body={sessionId:heat.sessionId,clientTimeZone:d.mwClientTimeZone(),results:results.map(x=>({athleteId:x.athleteId,assignmentId:x.assignmentId,customSessionId:x.customSessionId,revision:x.revision,blockIndex:x.blockIndex,sessionDate:model.date,division:x.division,groupName:x.groupName,laneNumber:x.laneNumber,repNumber:x.repNumber,timeSeconds:x.ms/1000,targetSeconds:x.targetSeconds,targetMinSeconds:x.targetMinSeconds,targetMaxSeconds:x.targetMaxSeconds,actualRestSeconds:x.actualRestSeconds,timingSource:x.resultStatus==='manual'?'manual':'coach',resultStatus:x.resultStatus||'finished',paceStatus:x.paceStatus,mwIntent:x.mwIntent,mwInterpretation:x.mwInterpretation,prescribedReps:x.reps,programWeek:x.week,programDay:x.day,sourceProgramWeek:x.sourceWeek,workoutKey:x.workoutKey,distanceM:x.distance,seasonPlanId:x.seasonPlanId||null,workoutCycleId:x.workoutCycleId||null}))};
        notice('Saving '+heat.groupName+' · Heat '+heat.heatNumber+'…');
        const custom=results.every(x=>x.custom);if(custom)body.action='practice';
        const response=await fetch(custom?'/api/coach/custom-program':'/api/coach/practice-timing',{method:'POST',headers:{Authorization:'Bearer '+d.mwSessionToken(),'Content-Type':'application/json'},body:JSON.stringify(body),signal:typeof AbortSignal.timeout==='function'?AbortSignal.timeout(25000):undefined}),receipt=await response.json().catch(()=>({}));if(!response.ok||receipt.ok!==true)throw Error(receipt.error||'Practice save failed');
        model.receipt(heat.key);if(custom)for(const x of results)customComplete.add(x.athleteId);persist();saved+=Number(receipt.count)||results.length;warnings+=(receipt.intelligenceWarnings||[]).length;
      }
      // The atomic API receipt confirms coach timing, athlete reps, and completion together.
      try{const fresh=await d.fetchCoachRoster();roster=fresh.athletes||[]}catch{warnings++}
      notice(saved+' times saved to coach history and the correct athlete profiles.'+(warnings?' Performance insights will refresh separately.':''));
      }catch(err){notice((saved?saved+' times already saved. ':'')+err.message+' Unsaved heats are kept; retry Finish & Save.');}finally{saving=false;persist();render()}
    };
    try{
      const data=await d.fetchCoachRoster();if(!panel.isConnected)return;roster=data.athletes||[];await loadPlans();if(!panel.isConnected)return;await loadGroups();if(!panel.isConnected)return;render();
      notice(Object.values(model.heats).some(x=>x.interrupted)?'Recovered earlier reps. The interrupted rep needs Reset before retiming.':Object.values(model.heats).some(root.MWPracticeHeats.pending)?'Unfinished practice restored. Each heat kept its results and rest.':workoutsSaved(h())?'Today’s workouts are already saved for this heat. Existing results are protected; choose an incomplete heat or return to athlete results.':roster.length?'Choose a group and start a rep.':'Connect athletes before creating practice groups.');
    }catch(err){if(!panel.isConnected)return;notice('Practice could not load: '+err.message);find('heatStart').disabled=true;}
    const tick=setInterval(()=>{if(!panel.isConnected){dispose();return}paint()},80);
    const unloading=event=>{cancelStart();persist();if(Object.values(model.heats).some(root.MWPracticeHeats.pending)){event.preventDefault();event.returnValue=''}};
    const visibility=()=>{if(document.visibilityState==='hidden'){const wasCounting=counting;cancelStart();if(wasCounting){render();notice('Block start cancelled while the app was in the background.');}}};
    function dispose(){cancelStart();clearInterval(tick);window.removeEventListener('beforeunload',unloading);document.removeEventListener('visibilitychange',visibility);if(root.__mwCoachPracticeDispose===dispose)root.__mwCoachPracticeDispose=null;}
    window.addEventListener('beforeunload',unloading);
    document.addEventListener('visibilitychange',visibility);root.__mwCoachPracticeDispose=dispose;
    return {model};
  }
  root.MWCoachPractice={mount};
})(window);
