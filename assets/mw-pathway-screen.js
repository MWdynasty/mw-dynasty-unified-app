'use strict';
window.MWPathwayScreen=(()=>{
  function screen(){
    let dialog=document.getElementById('mwPathwayScreen');
    if(!dialog){
      dialog=document.createElement('dialog');
      dialog.id='mwPathwayScreen';dialog.setAttribute('aria-labelledby','modeTitle');
      const style=document.createElement('style');
      style.textContent=`
        #mwPathwayScreen{color:#f5f6f8;background:#0b1620;border:1px solid #594d32;border-radius:20px;width:min(92vw,430px);padding:26px;box-sizing:border-box}
        #mwPathwayScreen::backdrop{background:#040a11f5}
        #mwPathwayScreen h2{font:800 27px/1.1 system-ui;margin:12px 0 18px}
        #mwPathwayScreen button{display:block;text-align:left;width:100%;padding:16px;margin:12px 0;border-radius:13px;border:1px solid #77643a;background:#192530;color:#f4d27d;font:750 17px system-ui}
        #mwPathwayScreen small{display:block;font:400 14px/1.45 system-ui;margin-top:4px;color:#d4dbe0}
        #mwPathwayScreen button[hidden]{display:none}
        #mwPathwayScreen button[aria-current="true"]{border-color:#d6b46b;background:#25251f}
        #mwPathwayScreen img{width:60px;border-radius:14px}#mwPathwayScreen.wait{text-align:center}
        @keyframes mwEnterPath{50%{transform:scale(1.09);filter:drop-shadow(0 0 12px #c19a48)}}
        #mwPathwayScreen.wait img{animation:var(--dyn-load, mwEnterPath .9s ease-in-out infinite)}
        @media(prefers-reduced-motion:reduce){#mwPathwayScreen.wait img{animation:none}}
      `;document.head.append(style);document.body.append(dialog);
      dialog.addEventListener('cancel',event=>{
        const back=dialog.querySelector('[data-dismiss]');
        if(!back || back.hidden || back.disabled)event.preventDefault();
      });
    }
    if(!dialog.open)dialog.showModal();
    return dialog;
  }
  function enter(destination){
    const d=screen();d.className='wait';
    d.innerHTML='<img src="/mw-dynasty-app-icon-512.png" alt=""><h2 id="modeTitle">Opening your dashboard…</h2>';
    setTimeout(()=>location.replace(destination),matchMedia('(prefers-reduced-motion: reduce)').matches?0:650);
  }
  async function saveChoice(api,mode){
    const result=await api('/api/companion',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'choose_mode',mode})});
    if(result?.pathway!==mode)throw Error('Your selection could not be confirmed. Try again.');
    return result.pathway;
  }
  function choose(save,current){
    const d=screen();if(d.className==='wait')return;
    d.innerHTML='<img src="/mw-dynasty-app-icon-512.png" alt="MW Dynasty"><h2 id="modeTitle">Choose your training path</h2><p>Choose who owns the training plan and what this dashboard will show.</p><button data-mode="independent">MW Velocity<small>MW Dynasty builds and manages your sprint + strength plan.</small></button><button data-mode="external_coach">MW Evolve<small>Follow a coach-led plan, with or without a connected coach. Log the workouts you do and track your development.</small></button><p role="status"></p>';
    const cancel=document.createElement('button');cancel.type='button';cancel.dataset.dismiss='';
    cancel.textContent=current?'Keep current dashboard':'Return to dashboard';
    // Never trap the athlete in the chooser. The current dashboard remains
    // usable even when a pathway save is rejected by the eligibility API.
    cancel.hidden=false;
    cancel.onclick=()=>d.close();d.append(cancel);
    if(current)d.querySelector('[data-mode="'+current+'"]')?.setAttribute('aria-current','true');
    for(const button of d.querySelectorAll('[data-mode]'))button.onclick=async()=>{
      const buttons=d.querySelectorAll('button');buttons.forEach(b=>b.disabled=true);
      const mode=button.dataset.mode;
      if(mode===current){d.close();return;}
      if(current==='external_coach'&&mode==='independent'){
        d.innerHTML='<h2 id="modeTitle">Switch to MW Velocity?</h2><p>MW Velocity will become your active training plan. Your outside coach’s workouts will no longer appear as the plan for today.</p><ul><li>Your saved Evolve practice history stays preserved.</li><li>Your coach connection and messages stay available.</li><li>Future training guidance will come from MW Velocity.</li></ul><label style="display:flex;gap:9px;align-items:flex-start;text-align:left;margin:18px 0;font:500 14px/1.4 system-ui"><input type="checkbox" data-switch-agree style="margin-top:3px"> I understand that switching changes who controls my training plan.</label><button type="button" data-switch-confirm disabled>Continue to MW Velocity</button><button type="button" data-switch-cancel>Keep MW Evolve</button><p role="status"></p>';
        const agree=d.querySelector('[data-switch-agree]'),confirm=d.querySelector('[data-switch-confirm]');
        agree.onchange=()=>{confirm.disabled=!agree.checked};
        d.querySelector('[data-switch-cancel]').onclick=()=>choose(save,current);
        confirm.onclick=()=>commitMode('independent');
        return;
      }
      commitMode(mode);
    };
    async function commitMode(mode){
      const buttons=d.querySelectorAll('button');buttons.forEach(b=>b.disabled=true);
      d.querySelector('[role=status]').textContent='Saving your pathway…';
      try{await save(mode);enter(mode==='independent'?'/athlete/':'/athlete/companion');}
      catch(error){
        d.querySelector('[role=status]').textContent=error.message||'Your selection could not be saved. Try again.';
        buttons.forEach(b=>b.disabled=false);
      }
    }
  }
  return {enter,choose,saveChoice};
})();
