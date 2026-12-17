'use strict';
(async()=>{
 const el=id=>document.getElementById(id),endpoint='/api/mw?route=evolve-observers';
 const status=message=>{el('coachStatus').textContent=message;};
 const invite=new URLSearchParams(location.hash.slice(1)).get('invite');
 let config,email,token;
 try{
   const res=await fetch(endpoint,{cache:'no-store'});
   if(!res.ok)throw Error();
   config=await res.json(); el('coachAccess').hidden=false;
   status('Use the email address your athlete invited.');
 }catch{status('This coach view is not available here.');return;}
 async function auth(path,body){
   const response=await fetch(config.supabaseUrl+'/auth/v1/'+path,{method:'POST',headers:{apikey:config.supabaseKey,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body)});
   if(!response.ok)throw Error('That sign-in step didn’t work. Check the details and try again.');
   return response.json().catch(()=>({}));
 }
 async function action(action,values={}){
   const response=await fetch(endpoint,{method:'POST',cache:'no-store',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({action,...values})});
   if(!response.ok)throw Error(action==='accept'?'This invitation is expired, withdrawn, or for a different email.':'Could not load shared practice.');
   return (await response.json()).result;
 }
 async function load(){
   const data=await action('summary'), out=el('coachWorkoutRows');out.replaceChildren();
   const all=(data||[]).flatMap(x=>x.recent_workouts||[]),recent=all.filter(w=>{const t=Date.parse(String(w.date||''));return Number.isFinite(t)&&Date.now()-t<7*86400000});
   const pulse=el('coachPulseText');if(pulse){pulse.textContent=all.length?`${recent.length} shared practice${recent.length===1?'':'s'} in the last 7 days · ${all.length} total saved. Keep the rhythm going. Updated just now.`:'The athlete has not shared a practice yet. Their first saved session will start the progress story.';}
   for(const item of data||[]){
     const group=document.createElement('section'),title=document.createElement('h3'),list=document.createElement('ul');
     title.textContent=item.athlete_name;
     for(const [index,w] of (item.recent_workouts||[]).entries()){const li=document.createElement('li');li.textContent=(index===0?'LATEST SHARED · ':'HISTORY · ')+w.date+' · '+w.category;list.append(li);}
     if(!list.childElementCount){const li=document.createElement('li');li.textContent='No shared practices yet.';list.append(li);}
     group.append(title,list);out.append(group);
   }
   if(!out.childElementCount)out.textContent='No athlete connections yet.';
   el('coachWorkouts').hidden=false;
 }
 function submit(form,handler){
   form.onsubmit=async event=>{
     event.preventDefault();
     const button=form.querySelector('button');button.disabled=true;
     try{await handler(new FormData(form));}catch(err){status(err.message);}
     finally{button.disabled=false;}
   };
 }
 submit(el('coachEmailForm'),async values=>{
   email=String(values.get('email')).trim();
   await auth('otp',{email,create_user:Boolean(invite)});
   el('coachCodeForm').hidden=false;status('Check your email for the sign-in code.');
 });
 submit(el('coachCodeForm'),async values=>{
   const data=await auth('verify',{email,token:String(values.get('code')).trim(),type:'email'});
   if(!data.access_token)throw Error('That code did not start a session.');
   token=data.access_token;
   el('coachAccess').hidden=true;el('coachInvite').hidden=!invite;
   status(invite?'Email verified. Accept the invitation to connect.':'Signed in.');
   await load();
 });
 el('acceptCoachInvite').onclick=async event=>{
   const button=event.currentTarget;button.disabled=true;
   try{
     await action('accept',{token:invite});
     window.history.replaceState(null,'',location.pathname);
     el('coachInvite').hidden=true;status('Invitation accepted.');await load();
   }catch(err){status(err.message);}
   finally{button.disabled=false;}
 };
 el('coachSignOut').onclick=async()=>{
   try{await auth('logout',{});}catch{}
   token=null;location.reload();
 };
})();
