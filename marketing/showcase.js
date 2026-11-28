'use strict';
// Presentation only: keep the existing product-tour content and controls intact.
(()=>{
 const stages=[];
 const reducedMotion=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 function refresh(){
  const active=document.querySelector('[data-screen][aria-selected="true"], [data-feature][aria-selected="true"]');
  for(const stage of stages){
   if(stage.dataset.preview==='feature'){
    stage.querySelector('.highlight-title').textContent=active?.textContent||'Explore the experience';
    stage.querySelector('.highlight-kicker').textContent=document.getElementById('feature-category')?.textContent||'MW DYNASTY';
    stage.dataset.showcaseFeature=active?.dataset.screen||active?.dataset.feature||'';
    stage.classList.remove('scene-enter');
    if(!reducedMotion())requestAnimationFrame(()=>stage.classList.add('scene-enter'));
   }
  }
 }
 document.querySelectorAll('.hero-phone,.demo-phone').forEach((phone,index)=>{
  const stage=document.createElement('div');stage.className='product-stage';
  stage.dataset.preview=phone.classList.contains('hero-phone')?'hero':'feature';
  stage.id='product-preview-'+index;
  const decor=document.createElement('div');decor.className='stage-scenery';decor.setAttribute('aria-hidden','true');
  decor.innerHTML='<div class="stage-halo"></div><div class="depth-sheet depth-sheet-back"></div><div class="depth-sheet depth-sheet-front"></div><div class="stage-floor"></div>';
  const highlight=document.createElement('div');highlight.className='product-highlight';highlight.setAttribute('aria-hidden','true');
  const kicker=document.createElement('span');kicker.className='highlight-kicker';kicker.textContent='MW DYNASTY';
  const title=document.createElement('b');title.className='highlight-title';title.textContent=document.querySelector('[data-tier]')?'Coach experience':'Athlete experience';
  const bars=document.createElement('div');bars.className='highlight-depth';bars.innerHTML='<i></i><i></i><i></i><i></i>';bars.setAttribute('aria-hidden','true');
  highlight.append(kicker,title,bars);
  const toggle=document.createElement('button');toggle.type='button';toggle.className='preview-angle-toggle';toggle.textContent='View straight';toggle.setAttribute('aria-pressed','false');toggle.setAttribute('aria-controls',stage.id);
  toggle.setAttribute('aria-label','View '+(stage.dataset.preview==='hero'?'opening':'selected feature')+' preview straight');
  toggle.addEventListener('click',()=>{
   const flat=stage.classList.toggle('is-flat');toggle.setAttribute('aria-pressed',String(flat));
   toggle.textContent=flat?'Restore 3D view':'View straight';
   toggle.setAttribute('aria-label',(flat?'Restore 3D view of ':'View ')+(stage.dataset.preview==='hero'?'opening':'selected feature')+' preview'+(flat?'':' straight'));
   stage.style.removeProperty('--pointer-x');stage.style.removeProperty('--pointer-y');
  });
  phone.before(stage);stage.append(decor,phone,highlight,toggle);stages.push(stage);
  stage.addEventListener('pointermove',event=>{
   if(reducedMotion()||stage.classList.contains('is-flat')||!window.matchMedia('(hover: hover) and (pointer: fine)').matches)return;
   const box=stage.getBoundingClientRect();if(!box.width||!box.height)return;
   stage.style.setProperty('--pointer-x',Math.max(-3,Math.min(3,((event.clientX-box.left)/box.width-.5)*6))+'deg');
   stage.style.setProperty('--pointer-y',Math.max(-2,Math.min(2,((event.clientY-box.top)/box.height-.5)*-4))+'deg');
  },{passive:true});
  stage.addEventListener('pointerleave',()=>{stage.style.removeProperty('--pointer-x');stage.style.removeProperty('--pointer-y')});
 });
 window.MWProductShowcase={refresh};refresh();
})();
