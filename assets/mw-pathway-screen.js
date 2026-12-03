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
        #mwPathwayScreen img{width:60px;border-radius:14px}#mwPathwayScreen.wait{text-align:center}
        @keyframes mwEnterPath{50%{transform:scale(1.09);filter:drop-shadow(0 0 12px #c19a48)}}
        #mwPathwayScreen.wait img{animation:mwEnterPath .9s ease-in-out infinite}
        @media(prefers-reduced-motion:reduce){#mwPathwayScreen.wait img{animation:none}}
      `;document.head.append(style);document.body.append(dialog);
      dialog.addEventListener('cancel',e=>e.preventDefault());
    }
    if(!dialog.open)dialog.showModal();
    return dialog;
  }
  function enter(destination){
    const d=screen();d.className='wait';
    d.innerHTML='<img src="/mw-dynasty-app-icon-512.png" alt=""><h2 id="modeTitle">Opening your dashboard…</h2>';
    setTimeout(()=>location.replace(destination),matchMedia('(prefers-reduced-motion: reduce)').matches?0:650);
  }
  function choose(save,current){
    const d=screen();if(d.className==='wait')return;
    d.innerHTML='<img src="/mw-dynasty-app-icon-512.png" alt="MW Dynasty"><h2 id="modeTitle">Who plans your training?</h2><button data-mode="independent">MW Velocity<small>Follow your MW Dynasty training plan.</small></button><button data-mode="external_coach">Performance Companion<small>Follow your own coach’s plan and log your practice.</small></button><p role="status"></p>';
    if(current){
      const cancel=document.createElement('button');cancel.textContent='Keep current dashboard';
      cancel.onclick=()=>d.close();d.append(cancel);
    }
    for(const button of d.querySelectorAll('[data-mode]'))button.onclick=async()=>{
      const buttons=d.querySelectorAll('button');buttons.forEach(b=>b.disabled=true);
      try{await save(button.dataset.mode);enter(button.dataset.mode==='independent'?'/athlete/':'/athlete/companion');}
      catch(error){d.querySelector('[role=status]').textContent=error.message;buttons.forEach(b=>b.disabled=false);}
    };
  }
  return {enter,choose};
})();
