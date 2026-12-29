'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {Session}=require('./lib/mw-practice-heats');
const {Stopwatch,format,prescribedRestSeconds,createNarrator}=require('./coach/timing-tools');

const liveCoach=fs.readFileSync('coach/app-live-20261005-r1.js','utf8');
const performanceStart=liveCoach.indexOf('function performanceToolsPage(){');
const performanceEnd=liveCoach.indexOf('function morePage(){',performanceStart);
const paceStart=liveCoach.indexOf('async function pacingPage(){');
const paceEnd=liveCoach.indexOf('const paceout=document.getElementById',paceStart);
assert.ok(performanceStart>=0&&performanceEnd>performanceStart&&paceStart>=0&&paceEnd>paceStart,'active Coach screens must exist');
const performanceView=liveCoach.slice(performanceStart,performanceEnd),paceView=liveCoach.slice(paceStart,paceEnd);
assert.match(performanceView,/id="openCoachDistancePacer"/,'Distance Pacer remains accessible from Performance Tools');
const stopwatchStart=liveCoach.indexOf('function coachStopwatchPage(){');
const stopwatchEnd=liveCoach.indexOf('function morePage(){',stopwatchStart);
const stopwatchView=liveCoach.slice(stopwatchStart,stopwatchEnd);
assert.match(performanceView,/data-page="stopwatch"/,'Stopwatch opens via a Performance Tools card');
assert.doesNotMatch(performanceView.slice(0,performanceView.indexOf('function coachStopwatchPage(){')),/id="coachStopwatch"/,'Stopwatch controls are not exposed on Performance Tools');
assert.match(stopwatchView,/id="coachStopwatch"/,'Separate stopwatch workspace keeps the original timing controls');
assert.ok(stopwatchView.includes("mountStopwatch(document.getElementById('coachStopwatch'))"),'Stopwatch controls mount when the stopwatch opens');
assert.match(stopwatchView,/data-page="tools"/,'Stopwatch can navigate back');
assert.doesNotMatch(paceView,/paceToolsTab|paceToolsPanel|id="coachStopwatch"/,'Pace AI must contain only group and individual pacing');
assert.match(paceView,/paceTabIds=\['paceGroupTab','paceIndividualTab'\]/,'Pace AI retains two functional tabs');
assert.match(paceView,/data-page="tools"/,'Pace AI has a visible Performance Tools back action');
const base=liveCoach.split('function pageBase(')[1].split('\n')[0];
assert.match(base,/Performance Intelligence.*?includes\(title\)\?'← Performance Tools'/);
assert.match(base,/getElementById\('back'\).onclick=.*?openPage.*?Performance Intelligence.*?includes\(title\)\?'tools'/);

assert.equal(prescribedRestSeconds('8 x 300m. Rest 75–90 sec between reps and 5 min between sets.'),90);
assert.equal(prescribedRestSeconds('5 x 200m @ 80%. Rest 3-4 min.'),240);
assert.equal(prescribedRestSeconds('6 x 30m @ 100%'),null,'rep distances are never mistaken for recovery');

// A paused rep excludes pause time; Stop freezes finishes without inventing athlete results.
let now=0;
const session=new Session({coachId:'coach',date:'2026-10-10',clock:()=>now});
const athletes=[{id:'a'},{id:'b'}],groups=[{id:'g',name:'Sprint group',athleteIds:['a','b']},{id:'other',name:'Second group',athleteIds:['a']}];
const plans={a:{workoutKey:'a:1',reps:2},b:{workoutKey:'b:1',reps:2}};
session.reconcile(groups,athletes,plans);session.setRestSeconds(5);session.start(['a','b']);
now=1250;session.finish('a',{});session.pause();now=20000;
assert.equal(session.elapsed(),1250);assert.throws(()=>session.select('other:0'),/running rep/);
assert.throws(()=>session.toSave(),/running/);assert.equal(session.finish('b',{}),false);
const paused=new Session({coachId:'coach',date:'2026-10-10',clock:()=>now,draft:JSON.parse(JSON.stringify(session.snapshot()))});
assert.equal(paused.elapsed(),1250);paused.start(['b']);now+=750;paused.stop();now+=5000;
assert.equal(paused.elapsed(),2000);assert.throws(()=>paused.next(2),/Finish/);
paused.finish('b',{});assert.equal(paused.heats[paused.active].repResults[1].ms,2000);
assert.equal(paused.restRemaining(),5000);now+=2000;paused.toggleRest();now+=20000;
assert.equal(paused.restRemaining(),3000);paused.toggleRest();now+=4000;
assert.equal(paused.restRemaining(),0);assert.equal(paused.restComplete(),true);
assert.equal(paused.rest(),6000,'elapsed recovery remains accurate after countdown reaches zero');
paused.next(2);paused.start(['a','b']);assert.equal(paused.heats[paused.active].repRestSeconds,6);
paused.reset();assert.equal(paused.heats[paused.active].results.length,2);assert.equal(paused.restRemaining(),5000);
assert.throws(()=>paused.setRestSeconds(0),/1 second/);assert.throws(()=>paused.setRestSeconds(NaN),/1 second/);

// A regular stopwatch handles a zero-valued start timestamp, pauses, laps, Stop and Reset.
now=0;const watch=new Stopwatch(()=>now);watch.start();now=1234;watch.lap();watch.pause();now=10000;
assert.equal(watch.milliseconds(),1234);watch.start();now+=1000;watch.lap();watch.stop();now+=9000;
assert.equal(watch.milliseconds(),2234);assert.deepEqual(watch.laps.map(l=>l.split),[1234,1000]);
assert.equal(format(62345),'01:02.34');watch.reset();assert.equal(watch.milliseconds(),0);assert.equal(watch.laps.length,0);

// Meet timing waits for the gun, never a spoken Go, with cancellation and failure guards.
let timerId=0;const timers=new Map(),spoken=[];
const schedule=(fn,delay)=>{const id=++timerId;timers.set(id,{fn,delay});return id;},unschedule=id=>timers.delete(id);
class Utterance{constructor(text){this.text=text;}}
const speech={speak:u=>spoken.push(u),cancel(){},getVoices:()=>[]};
let gunShots=0;
const voice=createNarrator({speech,Utterance,schedule,unschedule,gun:({canFire,onFire})=>{if(!canFire())return false;gunShots++;onFire();return true;}});let starts=0,errors=0;
const runGap=()=>{const entry=[...timers.entries()].find(([,x])=>x.delay<2000);assert.ok(entry);timers.delete(entry[0]);entry[1].fn();};
voice.start({onGo:()=>starts++,onError:()=>errors++});assert.equal(starts,0);
spoken.at(-1).onstart();spoken.at(-1).onend();runGap();assert.equal(spoken.at(-1).text,'Set');
spoken.at(-1).onstart();assert.equal(starts,0);spoken.at(-1).onend();assert.equal(starts,0);runGap();assert.equal(gunShots,1);assert.equal(starts,1);assert.equal(voice.isActive(),false);assert.ok(!spoken.some(u=>u.text==='Go'));
voice.start({onGo:()=>starts++});const cancelled=spoken.at(-1).onend;voice.cancel();cancelled();assert.equal(timers.size,0);assert.equal(starts,1);
voice.start({onGo:()=>starts++,onError:()=>errors++});[...timers.values()][0].fn();assert.equal(errors,1);assert.equal(starts,1);
createNarrator({speech:null,Utterance:null,schedule,unschedule}).start({onError:()=>errors++});assert.equal(errors,2);
voice.start({onGo:()=>starts++});spoken.at(-1).onstart();spoken.at(-1).onend();runGap();spoken.at(-1).onstart();spoken.at(-1).onend();voice.cancel();assert.equal(timers.size,0);assert.equal(gunShots,1,'cancel after Set suppresses the gun');

// Exercise the retained Web Audio graph: rest alert and bounded starting-gun transient.
async function audioChecks(){
  const nodes=[],buffers=[];
  const parameter=()=>({value:0,events:[],setValueAtTime(v,t){this.events.push({v,t});},linearRampToValueAtTime(v,t){this.events.push({v,t});}});
  const node=kind=>{const n={kind,gain:parameter(),frequency:parameter(),Q:parameter(),connect(){},disconnect(){this.disconnected=true;},start(t){this.startedAt=t;},stop(t){this.stoppedAt=t;}};nodes.push(n);return n;};
  let resume;
  class AudioContext{
    constructor(){this.state='running';this.currentTime=10;this.sampleRate=8000;this.destination={};}
    resume(){return new Promise(resolve=>{resume=()=>{this.state='running';resolve();};});}
    createGain(){return node('gain');}createOscillator(){return node('oscillator');}createBiquadFilter(){return node('filter');}createBufferSource(){return node('source');}
    createBuffer(channels,length){const data=new Float32Array(length);buffers.push(data);return {getChannelData:()=>data};}
  }
  const sandbox={AudioContext,Math,setInterval,clearInterval};sandbox.globalThis=sandbox;vm.createContext(sandbox);vm.runInContext(fs.readFileSync('coach/timing-tools.js','utf8'),sandbox);
  const audio=sandbox.MWCoachTimingTools.audio;
  assert.equal(audio.whistle,undefined,'whistle tool is removed');assert.equal(await audio.alert(),true);assert.deepEqual(nodes.filter(n=>n.kind==='oscillator').map(n=>n.frequency.events[0].v),[523.25,659.25,783.99,523.25,659.25,783.99],'two fuller three-note rest chimes');
  assert.ok(nodes.filter(n=>n.kind==='oscillator').at(-1).stoppedAt-nodes.filter(n=>n.kind==='oscillator')[0].startedAt>2.4,'rest chime lasts over two seconds');
  let fires=0;assert.equal(await audio.gun({onFire:()=>fires++}),true);assert.equal(fires,1);const gunBuffer=buffers.at(-1);assert.ok(gunBuffer.some(x=>x!==0));assert.ok(gunBuffer.every(x=>Math.abs(x)<=.81));assert.ok(Math.abs(gunBuffer.at(-1))<.002,'gun decays, not a sustained piercing tone');
  const before=nodes.length;assert.equal(await audio.gun({canFire:()=>false,onFire:()=>fires++}),false);assert.equal(fires,1);assert.equal(nodes.length,before);
  // If sound unlocking resumes late, a cancelled start must not emit a gun or start a clock.
  class Suspended extends AudioContext{constructor(){super();this.state='suspended';}}
  sandbox.AudioContext=Suspended;const lateAudio=sandbox.MWCoachTimingTools.createAudio();let allowed=true;const pending=lateAudio.gun({canFire:()=>allowed,onFire:()=>fires++});allowed=false;resume();assert.equal(await pending,false);assert.equal(fires,1);
  const unavailable={globalThis:null};unavailable.globalThis=unavailable;vm.createContext(unavailable);vm.runInContext(fs.readFileSync('coach/timing-tools.js','utf8'),unavailable);assert.equal(await unavailable.MWCoachTimingTools.audio.gun(),false);
}

// Exercise the served practice UI against disposable roster/storage/transports.
class Element{
  constructor(id=''){this.id=id;this.value='';this.textContent='';this.disabled=false;this.hidden=false;this.isConnected=true;this.dataset={};this.attributes={};this.children=[];this.classList={toggle(){}};}
  set innerHTML(html){this.html=html;this.children=[...String(html).matchAll(/data-heat-athlete="([^"]+)"/g)].map(m=>{const n=new Element();n.dataset.heatAthlete=m[1];return n;});}
  get innerHTML(){return this.html||'';}
  setAttribute(name,value){this.attributes[name]=value;}
  getAttribute(name){return this.attributes[name];}
  querySelectorAll(){return this.children;}
  closest(){return {classList:{toggle(){}}};}
  focus(){}
  remove(){this.isConnected=false;}
}
async function runUi(){
  now=1000;const elements=new Map(),storage=new Map(),intervals=new Map(),timeouts=new Map(),spoken=[],requests=[];
  let id=0,alerts=0,shots=0;
  const document={visibilityState:'visible',getElementById:key=>elements.get(key),addEventListener(){},removeEventListener(){}};
  const context={AbortSignal,console,document,Date:class extends Date{static now(){return now;}},crypto:{randomUUID:()=> 'session-'+(++id)},localStorage:{getItem:key=>storage.get(key)||null,setItem:(key,value)=>storage.set(key,value)},setInterval:fn=>{const key=++id;intervals.set(key,fn);return key;},clearInterval:key=>intervals.delete(key),setTimeout:(fn,delay)=>{const key=++id;timeouts.set(key,{fn,delay});return key;},clearTimeout:key=>timeouts.delete(key),addEventListener(){},removeEventListener(){},confirm:()=>true,SpeechSynthesisUtterance:Utterance,speechSynthesis:{speak:u=>spoken.push(u),cancel(){},getVoices:()=>[]},fetch:async(url,options)=>{requests.push(JSON.parse(options.body));return {ok:true,json:async()=>({ok:true,count:JSON.parse(options.body).results.length})};}};
  context.window=context;vm.createContext(context);
  for(const file of ['lib/mw-practice-heats.js','coach/timing-tools.js','coach/practice-heats.js'])vm.runInContext(fs.readFileSync(file,'utf8'),context);
  context.MWCoachTimingTools.audio.unlock=async()=>true;context.MWCoachTimingTools.audio.alert=async()=>{alerts++;return true;};context.MWCoachTimingTools.audio.gun=({canFire,onFire})=>{if(!canFire())return false;shots++;onFire();return true;};
  const roster=Array.from({length:16},(_,i)=>({id:'athlete-'+i,name:'Athlete '+i,current_week:1,current_day:1,competition_division:i<8?'boys':'girls'}));
  const savedGroups=Array.from({length:4},(_,i)=>({id:'group-'+i,name:'Group '+i,coach_group_members:roster.slice(i*4,i*4+4).map(a=>({athlete_id:a.id}))}));
  const dependencies={escapeHtml:s=>String(s??''),pageBase:(title,subtitle,html)=>{elements.clear();for(const m of html.matchAll(/id="([^"]+)"/g))elements.set(m[1],new Element(m[1]));},hydrateCoachTodayPractice(){},mwLocalIsoDate:()=> '2026-10-10',mwCurrentUser:async()=>({id:'coach'}),project:'fixture',coachPracticeWorkoutComplete:()=>false,coachPracticeTier:()=>1,coachPracticeStrengthTier:()=>1,coachPracticeEventGroup:()=> 'sprint',coachProgramData:async()=>({track:{sessions:[{day:1,title:'Acceleration',prescribedWork:'2 x 30m'}]}}),coachSessionDayNumber:day=>day,mwCoachPracticePrescription:()=>({reps:2,distance:30,raw:'2 x 30m'}),mwCoachPracticeRecommendedTarget:()=>null,coachPracticeIdentity:a=>({workoutKey:a.id+':w1:d1'}),sbRest:async()=>savedGroups,mwModal(){},mwClientTimeZone:()=> 'America/Chicago',mwSessionToken:()=> 'disposable',fetchCoachRoster:async()=>({athletes:roster}),openPage(){}};
  const {model}=await context.MWCoachPractice.mount(dependencies),find=id=>elements.get(id),paint=()=>{for(const fn of [...intervals.values()])fn();};
  assert.equal(find('heatNarratorMode').value,'off');find('heatModeTab').onclick();assert.equal(find('heatModePanel').hidden,false);
  find('heatRestMinutes').value='0';find('heatRestSeconds').value='3';find('heatRestApply').onclick();assert.equal(model.restRemaining(),3000);
  assert.equal(find('heatRestToggle').disabled,false);find('heatRestToggle').onclick();now+=1000;paint();assert.equal(find('heatRestClock').textContent,'00:02','manual Start Rest counts down');
  find('heatRestToggle').onclick();now+=5000;paint();assert.equal(find('heatRestClock').textContent,'00:02','Pause Rest holds remaining time');
  find('heatRestToggle').onclick();now+=500;paint();assert.equal(find('heatRestState').textContent,'RECOVERING');
  find('heatRestReset').onclick();assert.equal(find('heatRestClock').textContent,'00:03');assert.equal(find('heatRestToggle').textContent,'START REST');
  find('heatNarratorMode').value='meet';find('heatNarratorMode').onchange();assert.equal(JSON.parse(storage.get('mw-practice-mode-v1:fixture:coach')).narratorMode,'meet');find('heatPracticeTab').onclick();find('heatStart').onclick();
  assert.equal(model.heats[model.active].runningAt,null);assert.equal(find('heatStart').textContent,'CANCEL START');
  find('heatStart').onclick();assert.equal(timeouts.size,0);assert.equal(model.heats[model.active].runningAt,null);
  find('heatStart').onclick();
  spoken.at(-1).onstart();spoken.at(-1).onend();let next=[...timeouts.entries()].find(([,x])=>x.delay<2000);timeouts.delete(next[0]);next[1].fn();
  assert.equal(spoken.at(-1).text,'Set');spoken.at(-1).onstart();spoken.at(-1).onend();assert.equal(model.heats[model.active].runningAt,null);
  now+=2000;next=[...timeouts.entries()].find(([,x])=>x.delay<2000);timeouts.delete(next[0]);next[1].fn();assert.equal(model.heats[model.active].runningAt,now);assert.equal(shots,1);
  now+=1500;find('heatStart').onclick();assert.equal(find('heatStart').textContent,'RESUME REP');now+=9000;assert.equal(model.elapsed(),1500);
  find('heatStart').onclick();assert.equal(model.heats[model.active].runningAt,now);now+=500;find('heatStop').onclick();assert.equal(model.elapsed(),2000);
  for(const button of [...find('heatLanes').children])button.onclick();assert.equal(model.heats[model.active].repResults.length,4);
  assert.equal(find('heatRestClock').textContent,'00:03');now+=4000;paint();assert.equal(find('heatRestClock').textContent,'00:00');assert.equal(find('heatRestState').textContent,'REST COMPLETE');assert.equal(alerts,1);paint();assert.equal(alerts,1,'only one rest alert per heat');assert.equal(find('heatRestAlert').hidden,false);assert.match(find('heatRestAlertGroups').textContent,/Group 0/);find('heatRestDismiss').onclick();paint();assert.equal(find('heatRestAlert').hidden,true,'Dismiss acknowledges completion');assert.equal(find('heatRestState').textContent,'REST COMPLETE','Dismiss leaves the countdown complete');
  assert.equal(find('heatRestToggle').textContent,'RESTART REST');assert.equal(find('heatRestToggle').disabled,false);
  find('heatRestToggle').onclick();assert.equal(find('heatRestClock').textContent,'00:03');now+=4000;paint();assert.equal(alerts,2,'restarted countdown alerts once');assert.equal(find('heatRestAlert').hidden,false,'Restart creates a fresh persistent alert');
  find('heatModeTab').onclick();find('heatRestSeconds').value='5';find('heatRestApply').onclick();assert.equal(find('heatRestClock').textContent,'00:05','setting new rest clears expired timer');
  find('heatRestToggle').onclick();now+=6000;paint();assert.equal(find('heatRestClock').textContent,'00:00');find('heatPracticeTab').onclick();
  find('heatNext').onclick();assert.equal(model.heats[model.active].rep,2);
  find('heatGroup').value='group-1';find('heatGroup').onchange();assert.equal(find('heatRestClock').textContent,'01:30','each group keeps its own countdown');assert.equal(find('heatRestAlert').hidden,false,'alert for completed group stays visible in another group');assert.match(find('heatRestAlertGroups').textContent,/Group 0/);
  find('heatGroup').value='group-0';find('heatGroup').onchange();assert.equal(find('heatRestClock').textContent,'00:00');
  await find('heatSave').onclick();assert.equal(requests.length,1,find('heatSaveStatus').textContent);assert.equal(requests[0].results.length,4);assert.deepEqual(requests[0].results.map(x=>x.athleteId).sort(),roster.slice(0,4).map(a=>a.id));assert.ok(requests[0].results.every(x=>x.timeSeconds===2));
  assert.equal(find('heatWhistle'),undefined);assert.equal(find('heatModeWhistle'),undefined);
  const draft=JSON.parse([...storage.entries()].find(([key])=>key.includes('heats'))[1]);assert.equal(draft.heats['group-0:0'].saved,true);
  find('heatGroup').value='group-1';find('heatGroup').onchange();find('heatNarratorMode').value='workout';find('heatNarratorMode').onchange();assert.match(spoken.at(-1).text,/Workout guidance on/);
  find('heatStart').onclick();assert.equal(model.heats[model.active].runningAt,now,'workout guidance never delays coach start');assert.match(spoken.at(-1).text,/Rep 1 started.*30 meters/);assert.equal(shots,1);
  for(const button of [...find('heatLanes').children])button.onclick();assert.match(spoken.at(-1).text,/Recover for 90 seconds/);
  find('heatNext').onclick();assert.match(spoken.at(-1).text,/Ready for rep 2/);
  find('heatNarratorMode').value='off';find('heatNarratorMode').onchange();const count=spoken.length;find('heatStart').onclick();assert.equal(spoken.length,count,'Off never speaks');assert.equal(shots,1,'Off never fires gun');find('heatReset').onclick();
  // The standalone stopwatch controls are operational without athlete PRs or API responses.
  const selectors=['clock','status','start','stop','lap','reset','laps'],nodes=new Map(selectors.map(s=>['[data-stopwatch-'+s+']',new Element(s)]));
  const watchPanel={isConnected:true,querySelector:selector=>nodes.get(selector)};
  const ui=context.MWCoachTimingTools.mountStopwatch(watchPanel);
  nodes.get('[data-stopwatch-start]').onclick();now+=1250;nodes.get('[data-stopwatch-lap]').onclick();nodes.get('[data-stopwatch-start]').onclick();now+=5000;
  assert.equal(ui.stopwatch.milliseconds(),1250);assert.equal(nodes.get('[data-stopwatch-start]').textContent,'RESUME');
  nodes.get('[data-stopwatch-start]').onclick();now+=250;nodes.get('[data-stopwatch-stop]').onclick();assert.equal(nodes.get('[data-stopwatch-clock]').textContent,'00:01.50');
  nodes.get('[data-stopwatch-reset]').onclick();assert.equal(nodes.get('[data-stopwatch-clock]').textContent,'00:00.00');ui.destroy();
  find('heatNarratorMode').value='workout';find('heatNarratorMode').onchange();await context.MWCoachPractice.mount(dependencies);assert.equal(find('heatNarratorMode').value,'workout','mode persists after remount');
  storage.set('mw-practice-mode-v1:fixture:coach',JSON.stringify({narration:true}));await context.MWCoachPractice.mount(dependencies);assert.equal(find('heatNarratorMode').value,'meet','legacy On migrates safely to Meet Start');
  savedGroups.push({id:'empty-group',name:'Empty team',coach_group_members:[]});
  await context.MWCoachPractice.mount(dependencies);find('heatReset').onclick();find('heatGroup').value='empty-group';find('heatGroup').onchange();
  assert.equal(find('heatStart').disabled,true,'empty group cannot record reps');assert.equal(find('heatRestToggle').disabled,false,'empty group can still use rest countdown');
  find('heatModeTab').onclick();find('heatRestMinutes').value='0';find('heatRestSeconds').value='10';find('heatRestApply').onclick();find('heatPracticeTab').onclick();find('heatRestToggle').onclick();now+=2000;paint();assert.equal(find('heatRestClock').textContent,'00:08');
  const recovering=await context.MWCoachPractice.mount(dependencies);assert.equal(find('heatRestClock').textContent,'00:08','empty group countdown survives remount');now+=2000;paint();assert.equal(find('heatRestClock').textContent,'00:06');assert.ok(recovering.model.toSave().every(batch=>batch.heat.groupId!=='empty-group'),'rest-only heat produces no fake athlete results');
  context.__mwCoachPracticeDispose();assert.equal(intervals.size,0);assert.equal(timeouts.size,0);
}
Promise.all([runUi(),audioChecks()]).then(()=>console.log('PASS: whistle removed; three narrator modes, starting gun, rest alerts, timing controls, 16-athlete fixture, correct saves, and standalone stopwatch preserved.')).catch(err=>{console.error(err);process.exitCode=1;});
