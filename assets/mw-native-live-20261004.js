(function(){
  window.MW_APP_VERSION='3.0.16';
  window.mwNativePermission=function(type){
    return new Promise(function(resolve){
      try{
        var h=window.webkit&&window.webkit.messageHandlers&&window.webkit.messageHandlers.mwPermissions;
        if(!h){resolve({native:false});return}
        window.__mwPermissionResolve=resolve;
        h.postMessage({type:String(type||'')});
        setTimeout(function(){if(window.__mwPermissionResolve){window.__mwPermissionResolve=null;resolve({native:true,pending:true})}},1500);
      }catch(e){resolve({native:false,error:String(e)})}
    });
  };
  window.mwNativePermissionResult=function(result){
    var r=window.__mwPermissionResolve;window.__mwPermissionResolve=null;if(r)r(result||{native:true});
  };
})();

;(function(){
  window.mwNativeBilling=function(payload){
    return new Promise(function(resolve){
      try{
        var h=window.webkit&&window.webkit.messageHandlers&&window.webkit.messageHandlers.mwBilling;
        if(!h){resolve({native:false,started:false});return}
        window.__mwBillingResolve=resolve;
        h.postMessage(payload||{});
        setTimeout(function(){if(window.__mwBillingResolve){window.__mwBillingResolve=null;resolve({native:true,started:true,pending:true})}},1800);
      }catch(e){resolve({native:false,started:false,error:String(e)})}
    });
  };
  window.mwNativeBillingResult=function(result){
    var r=window.__mwBillingResolve;window.__mwBillingResolve=null;if(r)r(result||{native:true,started:true});
  };
})();


;(function(){
  if(!/MWDynasty-iOS\//i.test(navigator.userAgent||''))return;
  var overlay=null,hideTimer=null;
  function ensureResumeLoader(){
    if(overlay&&document.body&&document.body.contains(overlay))return overlay;
    if(!document.body)return null;
    overlay=document.createElement('div');
    overlay.id='mw-native-resume-loader';
    overlay.setAttribute('aria-hidden','true');
    overlay.innerHTML='<div class="mw-native-resume-ring"><img src="/assets/mw-official-crest.png" alt=""></div>';
    var style=document.createElement('style');
    style.textContent='#mw-native-resume-loader{pointer-events:none;position:fixed;inset:0;z-index:2147483647;display:none;align-items:center;justify-content:center;background:radial-gradient(circle at 50% 48%,rgba(232,186,77,.055),transparent 25%),#02060b;opacity:0;transition:opacity .12s ease}#mw-native-resume-loader.mw-show{display:flex;opacity:1}.mw-native-resume-ring{position:relative;width:132px;height:132px;border-radius:34px;display:grid;place-items:center}.mw-native-resume-ring:before{content:"";position:absolute;inset:10px;border-radius:30px;border:1px solid rgba(232,186,77,.22);box-shadow:0 0 24px rgba(232,186,77,.10);animation:mwNativeHalo .9s ease-out infinite}.mw-native-resume-ring img{position:relative;width:108px;height:108px;object-fit:contain;filter:drop-shadow(0 5px 14px rgba(0,0,0,.48)) drop-shadow(0 0 10px rgba(232,186,77,.16));animation:mwNativeCrest .9s ease-in-out infinite}@keyframes mwNativeCrest{0%,100%{transform:scale(.985);opacity:.92}50%{transform:scale(1.015);opacity:1}}@keyframes mwNativeHalo{0%{transform:scale(.94);opacity:.15}45%{opacity:.48}100%{transform:scale(1.08);opacity:0}}@media(prefers-reduced-motion:reduce){.mw-native-resume-ring:before,.mw-native-resume-ring img{animation:none}}';
    document.head.appendChild(style);document.body.appendChild(overlay);return overlay;
  }
  // The cached coach page is already painted on return from Distance Pacer.
  var pacerAway=false,quietUntil=0;
  if(/^\/coach(?:\/|$)/.test(location.pathname)){
    document.addEventListener('click',function(event){
      if(!event.target.closest?.('#openCoachDistancePacer,#coachTrainDistance'))return;
      pacerAway=true;
      clearTimeout(hideTimer);
      overlay?.classList.remove('mw-show');
    },true);
  }
  function showResumeLoader(){
    if(pacerAway){
      pacerAway=false;
      quietUntil=Date.now()+750;
    }
    if(Date.now()<quietUntil)return;
    var el=ensureResumeLoader();if(!el)return;
    clearTimeout(hideTimer);el.classList.add('mw-show');
    hideTimer=setTimeout(function(){el.classList.remove('mw-show')},1400);
  }
  function hideResumeLoader(){
    var el=overlay;if(!el)return;
    clearTimeout(hideTimer);hideTimer=setTimeout(function(){el.classList.remove('mw-show')},420);
  }
  document.addEventListener('visibilitychange',function(){
    if(document.visibilityState==='visible'){showResumeLoader();requestAnimationFrame(function(){requestAnimationFrame(hideResumeLoader)})}
  });
  window.addEventListener('pageshow',function(e){if(e.persisted){showResumeLoader();hideResumeLoader()}});
})();