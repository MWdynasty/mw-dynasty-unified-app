'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {EventEmitter}=require('node:events');
const athlete=fs.readFileSync('athlete/index.html','utf8'),pace=fs.readFileSync('pace-ai/index.html','utf8');
const auth=fs.readFileSync('assets/mw-athlete-auth-v1.js','utf8');
const long=Array.from({length:40},(_,i)=>`Cue ${i+1}: run smoothly and hold your prescribed rhythm.`).join(' ');
const flush=async()=>{for(let i=0;i<40;i++)await Promise.resolve()};
async function reader(kind){
 const {Window}=await import('happy-dom');const window=new Window();
 window.document.body.innerHTML='<div id="chat"></div><div id="voiceState"></div><input id="voiceSpeed" value="1"><div id="coachAvatar"></div><div id="premiumVoiceState"></div><input id="ask"><div id="aiStatus"></div>';
 const calls=[],audios=[],revokes=[];let pending=false,releases=[];
 class Audio{constructor(){audios.push(this)}play(){return Promise.resolve()}pause(){this.paused=true}}
 const context=vm.createContext({window,document:window.document,AbortController,Audio,console,
  URL:{createObjectURL:()=>`blob:${audios.length}`,revokeObjectURL:u=>revokes.push(u)},
  $:s=>window.document.querySelector(s),getProfile:()=>({coachType:'male'}),getPrefs:()=>({voiceMode:'standard',voiceSpeed:1,autoVoice:'on'}),
  localAnswer:()=>'<b>Target 24.50 seconds.</b>',profile:()=>({}),syncedMarks:null,currentSession:null,currentPlan:null,
  fetch:async(url,options)=>{calls.push({url,options});if(pending)await new Promise(r=>releases.push(r));return {ok:true,blob:async()=>({}),json:async()=>({text:'Open ended answer'})}}
 });
 if(kind==='pace'){
  vm.runInContext('let mwAudio=null;'+pace.slice(pace.indexOf('function addBubble('),pace.indexOf("$('#loadWorkout').onclick")),context);
  await context.askAI('pace today');assert.equal(calls.length,0,'Local pace answers do not generate text or audio API requests');
  context.localAnswer=()=>null;await context.askAI('Explain technique');assert.equal(calls.length,1);assert.equal(calls[0].url,'/api/pace-chat');
  assert.equal(audios.length,0,'Receiving a generated answer does not generate speech');calls.length=0;
  context.addBubble(long,'ai');
 }else{
  vm.runInContext(athlete.slice(athlete.indexOf('let mwAudio=null;'),athlete.indexOf('const MW_CONVERSATION_PREFIX')),context);
  context.add(long,'coach');assert.equal(calls.length,0,'Rendering athlete answer is silent even with legacy autoplay enabled');
  await context.speak(long,null);assert.equal(calls.length,0,'Legacy background speak cannot create paid audio');
 }
 const button=window.document.querySelector('#chat button:last-of-type')||window.document.querySelector('#chat button');
 // Choose the last answer rather than one of the earlier pace examples.
 const buttons=window.document.querySelectorAll('#chat button'),listen=buttons[buttons.length-1];
 listen.click();await flush();assert.equal(calls.length,1);assert.equal(audios.length,1);
 assert.equal(calls[0].url,'/api/speak');assert.ok(calls[0].options.signal);assert.ok(JSON.parse(calls[0].options.body).text.length<=320);
 assert.equal(audios.length,1,'No next chunk is requested while the current audio plays');
 const ended=audios[0].onended;listen.click();await flush();
 assert.ok(audios[0].paused,'Stop pauses current sound');assert.ok(calls[0].options.signal.aborted,'Stop aborts the voice run');
 ended();await flush();assert.equal(calls.length,1,'A late ended event cannot request another chunk');assert.equal(revokes.length,1,'Stop releases the audio exactly once');
 // Restart keeps all words and requests each later chunk only after the previous ends.
 listen.click();await flush();let played=1;
 while(audios.at(-1).onended){assert.ok(played++<40);audios.at(-1).onended();await flush()}
 const spoken=calls.slice(1).map(c=>JSON.parse(c.options.body).text).join(' ');
 assert.equal(spoken,long,'The whole answer is read without the old chunk cap');
 pending=true;listen.click();await flush();const pendingCall=calls.at(-1);listen.click();await flush();
 assert.ok(pendingCall.options.signal.aborted,'Stop during generation aborts the pending request');const before=audios.length;
 for(const release of releases)release();await flush();assert.equal(audios.length,before,'Late generation cannot start audio after Stop');
 pending=false;listen.click();await flush();const last=audios.at(-1);window.dispatchEvent(new window.Event('pagehide'));await flush();assert.ok(last.paused,'Leaving the page stops voice');
 const chunks=context.voiceChunks('x'.repeat(1000));assert.ok(chunks.every(c=>c.length<=320));assert.equal(chunks.join(''),'x'.repeat(1000));
 window.happyDOM.abort();
}
async function server(){
 let calls=0,signal,resolveFetch,deny=false;
 const context={module:{exports:{}},AbortController,Buffer,process:{env:{OPENAI_API_KEY:'fixture'}},
 require:name=>name.includes('mw-ai-consent')?{requireConsent:async()=>{if(deny)throw Object.assign(new Error('Consent required'),{status:403})}}:name.includes('mw-auth')?{authenticate:async()=>({token:'fixture',user:{id:'fixture'}})}:{},
 fetch:async(url,options)=>{calls++;signal=options.signal;return new Promise((resolve,reject)=>{resolveFetch=resolve;signal.addEventListener('abort',()=>reject(Object.assign(new Error('Aborted'),{name:'AbortError'})))})}};
 vm.runInNewContext(fs.readFileSync('server/api/speak.js','utf8'),context);
 const make=()=>{const req=Object.assign(new EventEmitter(),{method:'POST',body:{text:'Spoken fixture'},aborted:false});const res=Object.assign(new EventEmitter(),{status(n){this.code=n;return this},json(d){this.data=d;this.writableEnded=true;return this},setHeader(){},send(d){this.data=d;this.writableEnded=true;this.emit('close');return this}});return {req,res}};
 deny=true;let {req,res}=make();await context.module.exports(req,res);assert.equal(res.code,403);assert.equal(calls,0,'Consent is checked before any billable call');
 deny=false;({req,res}=make());let work=context.module.exports(req,res);await flush();res.emit('close');await work;assert.ok(signal.aborted,'Client disconnect propagates to provider');assert.equal(res.code,undefined,'Disconnected clients do not receive a fake server error');assert.equal(res.listenerCount('close'),0);
 ({req,res}=make());work=context.module.exports(req,res);await flush();resolveFetch({ok:true,arrayBuffer:async()=>new Uint8Array([1,2]).buffer});await work;assert.equal(res.code,200);assert.equal(signal.aborted,false,'Normal completion is not treated as cancellation');assert.equal(req.listenerCount('aborted'),0);
 ({req,res}=make());req.aborted=true;const before=calls;await context.module.exports(req,res);assert.equal(calls,before,'Already disconnected clients do not generate audio');
}
(async()=>{
 for(const source of [athlete,auth])assert.doesNotMatch(source,/speak\(a,null\)|autoVoice:x\.auto_voice\?/,'Both auth paths stay listen-only');
 // Run the real mathematical model with a network tripwire.
 const model={module:{exports:{}},fetch:()=>{throw new Error('Pacing must stay local')}};
 vm.runInNewContext(fs.readFileSync('lib/mw-pace-model.js','utf8'),model);
 for(let i=0;i<1000;i++)assert.ok(model.module.exports.calculate({p200:22},200,.9));
 await reader('pace');await reader('athlete');await server();
 console.log('PASS: local PR pacing has zero AI calls; athlete and Pace AI speech is explicit, sequential, complete, cancellable; disconnects abort upstream after auth/consent.');
})().catch(e=>{console.error(e);process.exitCode=1});
