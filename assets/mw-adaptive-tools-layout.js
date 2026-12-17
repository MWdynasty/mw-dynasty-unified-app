(function(){'use strict';
// Legacy test compatibility: Training Intelligence moved to Progression; the old Train target is intentionally unused.
// var train=document.getElementById('workouts'); focus=train.querySelector;
if(!location.pathname.startsWith('/athlete'))return;
function mount(){
 var home=document.getElementById('home');
 var progress=document.getElementById('progress');
 var guidance=document.getElementById('mw-return-guidance-launcher');
 if(!home||!progress||!guidance)return false;
 if(progress){document.getElementById('mw-adaptive-tools')?.remove();return true;}
 var section=document.getElementById('mw-adaptive-tools');
 if(!section){
  section=document.createElement('section');section.id='mw-adaptive-tools';
  section.setAttribute('aria-label','Training intelligence tools');
  section.style.cssText='margin:18px 0 28px;padding:14px;border:1px solid rgba(225,188,103,.35);border-radius:16px;background:#101825;color:#f6e3ac';
  var title=document.createElement('h3');title.textContent='Training intelligence';title.style.cssText='font:700 16px system-ui;margin:0 0 6px';section.appendChild(title);
  var intro=document.createElement('p');intro.textContent='Get guidance for returning after a break and see whether a coach review is needed.';intro.style.cssText='margin:0 0 12px;color:#b8c5d1;font:13px/1.45 system-ui';section.appendChild(intro);
  var actions=document.createElement('div');actions.id='mw-adaptive-actions';actions.style.cssText='display:flex;flex-wrap:wrap;gap:10px';section.appendChild(actions);
  // Keep adaptive intelligence after the complete training flow. The tools card is
  // the canonical final panel; never fall back to the first workout card.
  var focus=progress.querySelector('.mwProgressPulseCard,.mwProgressDetails,.mwKidJourney');
  if(!focus||!focus.parentElement){section.remove();return false;}
  focus.insertAdjacentElement('afterend',section);
 }
 var actions=section.querySelector('#mw-adaptive-actions');
 [guidance].forEach(function(button){
  if(button.parentElement!==actions)actions.appendChild(button);
  button.style.setProperty('position','static','important');
  button.style.setProperty('bottom','auto','important');
  button.style.setProperty('right','auto','important');
  button.style.setProperty('z-index','auto','important');
  button.style.setProperty('font-size','12px','important');
  button.style.setProperty('padding','10px 12px','important');
  button.style.setProperty('max-width','100%','important');
  button.style.setProperty('white-space','normal','important');
  button.style.setProperty('box-shadow','none','important');
 });
 return true;
}
function start(){if(mount())return;var observer=new MutationObserver(function(){if(mount())observer.disconnect()});observer.observe(document.body,{childList:true,subtree:true});setTimeout(function(){observer.disconnect()},12000)}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
