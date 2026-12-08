(function(){
  'use strict';
  const endpoint='/api/coach/progression-config';
  const checkpointsEndpoint='/api/coach/progression-checkpoints';
  const reviewEndpoint='/api/coach/benchmark-review';
  const token=()=>{
    try{return window.mwGetSessionToken?.()||JSON.parse((window.MWAccountStorage?.local||localStorage).getItem('mwSupabaseSession')||'null')?.access_token||''}catch{return ''}
  };
  const request=async(method='GET',body)=>{
    const headers={Authorization:'Bearer '+token()};
    if(body)headers['Content-Type']='application/json';
    const response=await fetch(endpoint,{method,headers,body:body?JSON.stringify(body):undefined});
    const data=await response.json().catch(()=>({}));
    if(!response.ok)throw new Error(data.error||'Progression settings could not be loaded.');
    return data;
  };
  const checkpointRequest=async(method='GET',body)=>{
    const headers={Authorization:'Bearer '+token()};
    if(body)headers['Content-Type']='application/json';
    const response=await fetch(checkpointsEndpoint,{method,headers,body:body?JSON.stringify(body):undefined});
    const data=await response.json().catch(()=>({}));
    if(!response.ok)throw new Error(data.error||'Benchmark checkpoints could not be loaded.');
    return data;
  };
  const reviewRequest=async(method='GET',body)=>{
    const headers={Authorization:'Bearer '+token()};if(body)headers['Content-Type']='application/json';
    const response=await fetch(reviewEndpoint,{method,headers,body:body?JSON.stringify(body):undefined});
    const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error||'Benchmark review could not be loaded.');return data;
  };
  const escape=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const label={observation:'Observation Mode',guided_setup:'Guided Setup',coach_defined:'Coach-Defined Mode',mw_program:'MW 41-Week Program',external_companion:'External Companion'};
  function card(){
    const item=document.createElement('details');
    item.className='tile coach-profile-section';
    item.id='coachProgressionBackOffice';
    item.innerHTML='<summary><b>PROGRESSION INTELLIGENCE</b></summary><div class="coach-profile-inner"><p>Choose how MW Dynasty should interpret team development. Your dashboards stay simple; detailed rules remain here in your coach settings.</p><label>Coaching mode<select id="coachProgressionMode"><option value="observation">Observation Mode — collect data without rating athletes</option><option value="guided_setup">Guided Setup — approve suggested checkpoints</option><option value="coach_defined">Coach-Defined Mode — use your own checkpoints and targets</option><option value="mw_program">MW 41-Week Program — use MW phase checkpoints</option><option value="external_companion">External Companion — track an outside program without changing it</option></select></label><p id="coachProgressionSummary" class="muted">Loading secure progression settings…</p><button class="action" id="saveCoachProgression">Save Progression Mode</button><div id="coachCheckpointPlanner" hidden><hr><b>MW BENCHMARK CHECKPOINTS</b><p class="muted">Choose the event groups you coach. This creates suggested back-office checkpoints; it does not add weekly tests or override your decisions.</p><label><input type="checkbox" value="100m" data-mw-event> 100m</label> <label><input type="checkbox" value="200m" data-mw-event> 200m</label> <label><input type="checkbox" value="400m" data-mw-event> 400m</label> <label><input type="checkbox" data-mw-strength> Strength</label><br><button type="button" class="action" id="generateCoachCheckpoints">Generate Suggested Checkpoints</button><p id="coachCheckpointSummary" class="muted"></p></div><div id="coachBenchmarkReview"><hr><b>ATHLETE BENCHMARK REVIEW</b><p class="muted">Athlete-entered results stay out of official team reporting until you review them.</p><div id="coachBenchmarkReviewList" class="list"></div></div><div id="coachProgressionState" role="status" style="margin-top:8px"></div></div>';
    return item;
  }
  async function hydrate(root){
    const select=root.querySelector('#coachProgressionMode'),summary=root.querySelector('#coachProgressionSummary'),state=root.querySelector('#coachProgressionState'),button=root.querySelector('#saveCoachProgression'),planner=root.querySelector('#coachCheckpointPlanner'),checkpointSummary=root.querySelector('#coachCheckpointSummary'),generate=root.querySelector('#generateCoachCheckpoints'),reviewList=root.querySelector('#coachBenchmarkReviewList');
    const updatePlanner=()=>{planner.hidden=select.value!=='mw_program'};
    try{
      const data=await request();
      const config=data.config||{};
      select.value=data.mode||config.mode||'observation';
      updatePlanner();
      select.onchange=updatePlanner;
      summary.textContent=data.persisted
        ? (label[select.value]||select.value)+' is active. Version '+(data.version||1)+' is saved in the coach back office.'
        : 'No team progression mode is saved yet. Observation Mode is active until you choose one.';
      button.onclick=async()=>{
        button.disabled=true;state.textContent='Saving…';
        try{
          config.mode=select.value;
          config.status_policy=select.value==='observation'?'observe_only':'configured_targets_required';
          const saved=await request('PUT',{config});
          state.textContent='✓ Saved. '+(label[saved.mode]||saved.mode)+' is now active.';
          summary.textContent=(label[saved.mode]||saved.mode)+' is active. Version '+saved.version+' is saved in the coach back office.';
          updatePlanner();
        }catch(error){state.textContent=error.message||'Could not save progression settings.'}
        finally{button.disabled=false}
      };
      if(select.value==='mw_program'){
        const checkpoints=await checkpointRequest();
        const rows=checkpoints.checkpoints||[];
        checkpointSummary.textContent=rows.length?rows.length+' benchmark checkpoints are saved for this team.':'No MW benchmark checkpoints have been generated yet.';
      }
      generate.onclick=async()=>{
        const events=[...root.querySelectorAll('[data-mw-event]:checked')].map(input=>input.value);
        const includeStrength=root.querySelector('[data-mw-strength]').checked;
        if(!events.length&&!includeStrength){checkpointSummary.textContent='Choose at least one event group or strength before generating.';return}
        generate.disabled=true;checkpointSummary.textContent='Creating suggested checkpoints…';
        try{
          const result=await checkpointRequest('POST',{action:'generate_suggestions',events,include_strength:includeStrength});
          checkpointSummary.textContent=(result.created?.length||0)+' checkpoints added. '+(result.skipped||0)+' existing checkpoints kept unchanged.';
        }catch(error){checkpointSummary.textContent=error.message||'Could not create checkpoints.'}
        finally{generate.disabled=false}
      };
      const refreshReviews=async()=>{try{const pending=(await reviewRequest()).records||[];reviewList.innerHTML=pending.length?pending.map(row=>`<div class="row"><span><b>${escape(row.event)} · ${escape(row.time_seconds)}s</b><br><small>${escape(row.date_recorded)} · ${escape(row.timing_method||'unknown')} timing</small></span><span><button class="action" data-approve="${escape(row.id)}">Approve</button> <button class="back" data-reject="${escape(row.id)}">Reject</button></span></div>`).join(''):'<p class="muted">No athlete benchmarks are waiting for review.</p>';reviewList.querySelectorAll('[data-approve],[data-reject]').forEach(btn=>btn.onclick=async()=>{btn.disabled=true;try{await reviewRequest('PATCH',{id:btn.dataset.approve||btn.dataset.reject,decision:btn.dataset.approve?'approve':'reject'});await refreshReviews()}catch(error){state.textContent=error.message||'Review could not be saved.'}})}catch(error){reviewList.innerHTML='<p class="muted">Benchmark review is unavailable right now.</p>'}};
      refreshReviews();
    }catch(error){summary.textContent='Progression settings are unavailable right now. '+(error.message||'');}
  }
  function mount(){
    const profile=document.getElementById('coachProfileState');
    if(!profile||document.getElementById('coachProgressionBackOffice'))return;
    const item=card();
    const calendar=document.getElementById('seasonCalendarSettings');
    if(calendar)calendar.before(item);else profile.closest('.page-wrap')?.appendChild(item);
    hydrate(item);
  }
  new MutationObserver(mount).observe(document.documentElement,{childList:true,subtree:true});
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount);else mount();
})();
