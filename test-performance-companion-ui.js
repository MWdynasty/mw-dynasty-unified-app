'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {extractWorkout}=require('./lib/mw-smart-log');
async function run(){
  const {Window}=await import('happy-dom');
  const w=new Window({url:'https://preview.example/athlete/companion',settings:{disableJavaScriptFileLoading:true,disableCSSFileLoading:true}});
  w.document.write(fs.readFileSync('athlete/companion.html','utf8').replace(/<script[^>]*><\/script>|<link[^>]*>/g,''));
  w.MWAccountScope={session:()=>({access_token:'synthetic'}),check:()=>true,leaseForToken:()=>()=>true};
  const writes=[];let retry=true;
  w.fetch=async(url,options)=>{
    if(options.method==='POST'){
      writes.push(JSON.parse(options.body));
      if(retry){retry=false;throw Error('Interrupted');}
    }
    return {ok:true,json:async()=>url.includes('month=')?{history:[],evidence:{sprintProgression:[],strengthProgression:[],fastestRecorded:[],trackChanges:[],strengthChanges:[],practiceDays:0,strengthSets:0}}:{pathway:'external_coach'}};
  };
  const el=id=>w.document.getElementById(id);
  let recognition;
  w.SpeechRecognition=class {
    constructor(){recognition=this;}
    start(){}
    stop(){this.onend();}
    abort(){this.aborted=true;this.onend();}
  };
  w.extractWorkout=extractWorkout;
  w.eval(fs.readFileSync('assets/mw-shared-progression.js','utf8'));
  w.eval(fs.readFileSync('assets/mw-companion.js','utf8'));
  await new Promise(resolve=>setImmediate(resolve));
  w.MWAccountStorage={local:{getItem:key=>key==='mwSupabaseSession'?JSON.stringify({access_token:'synthetic',user:{id:'fixture'}}):null},session:{getItem:()=>null}};
  const appFetch=w.fetch;
  w.fetch=async(url,options)=>url.includes('mw_get_performance_progression_history')?{ok:true,json:async()=>({status:'ok',speed_history:[],strength_history:[],consistency:{}})}:appFetch(url,options);
  w.eval(fs.readFileSync('assets/mw-performance-progression.js','utf8'));
  await new Promise(resolve=>setTimeout(resolve,20));
  const progressionText=el('mw-performance-progression').textContent;
  assert.match(progressionText,/Starts & Acceleration/i,'MW Evolve always shows the short-sprint progression panel');
  assert.match(progressionText,/100m Sprint Time Progression/);
  assert.match(progressionText,/200m Sprint Time Progression/);
  assert.match(progressionText,/400m Sprint Time Progression/);
  assert.match(progressionText,/Weightlifting Progression/i,'MW Evolve keeps weightlifting visible while the athlete builds a baseline');
  el('voice').onclick();
  const cancelled=recognition;
  w.dispatchEvent(new w.Event('pagehide'));
  assert.equal(cancelled.aborted,true);
  el('voice').onclick();
  cancelled.onresult({results:[[{transcript:'stale recording'}]]});
  assert.equal(el('summary').value,'');
  recognition.onresult({results:[[{transcript:'four by one hundred meters in twelve point five seconds with two minutes rest; squat 3 x 5 at 95 lb'}]]});
  el('voice').onclick();
  el('log').onsubmit({preventDefault(){}});
  assert.equal(writes.length,0);assert.match(el('quantities').textContent,/4 × 100 m/);
  const repFields=el('entryFields').querySelector('details').querySelectorAll('input');
  assert.equal(repFields[2].value,'120');
  repFields[1].value='12.7';repFields[1].oninput();
  assert.equal(writes.length,0);
  await el('confirm').onclick();
  assert.equal(repFields[1].disabled,true);
  await el('confirm').onclick();
  assert.equal(writes.length,2);assert.deepEqual(writes[0],writes[1]);
  assert.equal(writes[0].source,'voice');
  assert.equal(writes[0].reps[0].time_seconds,12.7);
  assert.equal(writes[0].reps[1].time_seconds,12.5);
  assert.equal(writes[0].reps[3].recovery_seconds,120);
  assert.equal(writes[0].sets.length,3);assert.equal(writes[0].confirmed,true);
  assert.equal(extractWorkout('four by one hundred meters in twelve point five seconds').reps[3].time_seconds,12.5);
  assert.equal(extractWorkout('6x200m').reps.length,6);
  assert.equal(extractWorkout('100m in 12.4.').reps[0].time_seconds,12.4);
  assert.ok(extractWorkout('4 x 2 x 200m').reps.every(rep=>rep.distance_m===200));
  assert.equal(extractWorkout('Squat three sets of five at ninety-five pounds').sets[2].weight,95);
  const spoken=extractWorkout('I had three sets of 200 m and ran 24.5 25.6 and 23.9 with two minutes rest in between');
  assert.deepEqual(spoken.reps.map(rep=>[rep.distance_m,rep.time_seconds,rep.recovery_seconds]),[[200,24.5,120],[200,25.6,120],[200,23.9,120]]);
  const multiplied=extractWorkout('I did 4 x 2 x 200m runs with two minutes rest in between and I ran 25 on all of them');
  assert.equal(multiplied.reps.length,8);
  assert.ok(multiplied.reps.every(rep=>rep.distance_m===200&&rep.time_seconds===25&&rep.recovery_seconds===120));
  assert.equal(extractWorkout('Easy jog').category,'other');
  assert.throws(()=>extractWorkout('999 x 200m'));
  assert.equal(el('status').textContent,'Workout saved.');
  for(const [pathway,eligible] of [
    ['independent',true],['independent',false],['coach_connected',false]
  ]){
    const home=new Window({url:'https://preview.example/athlete/companion?home=1',settings:{navigation:{disableMainFrameNavigation:true},disableJavaScriptFileLoading:true,disableCSSFileLoading:true}});
    home.document.write(fs.readFileSync('athlete/companion.html','utf8').replace(/<script[^>]*>[\s\S]*?<\/script>|<link[^>]*>/g,''));
    home.MW_COMPANION_PREVIEW=true;
    home.MWAccountScope=w.MWAccountScope;
    home.extractWorkout=extractWorkout;
    const posts=[];
    home.fetch=async(url,options)=>{
      if(options.method==='POST')posts.push([url,JSON.parse(options.body)]);
      const data=options.method==='POST'?{pathway:'external_coach'}:url.includes('month=')?{history:[]}:{pathway,available:true,canEnroll:eligible};
      return {ok:true,json:async()=>data};
    };
    home.eval(fs.readFileSync('assets/mw-pathway-screen.js','utf8'));
    home.eval(fs.readFileSync('assets/mw-companion.js','utf8'));
    await new Promise(resolve=>setImmediate(resolve));
    const button=home.document.getElementById('startCompanion');
    assert.equal(home.document.getElementById('setup').hidden,false);
    assert.equal(button.hidden,!eligible);
    assert.deepEqual(posts,[]);
    if(eligible){
      await button.onclick();
      assert.deepEqual(posts,[['/api/companion',{action:'choose_mode',mode:'external_coach'}]]);
    }
    if(pathway==="coach_connected"){assert.equal(home.document.getElementById("log").closest("section").hidden,true);assert.deepEqual(posts,[]);}
    if(!eligible&&pathway!=='coach_connected'){
      assert.equal(home.document.getElementById('log').hidden,false);
      home.document.getElementById('summary').value='4 x 100m';
      home.document.getElementById('log').onsubmit({preventDefault(){}});
      assert.match(home.document.getElementById('quantities').textContent,/4 × 100 m/);
      assert.equal(home.document.getElementById('confirm').hidden,true);
      assert.deepEqual(posts,[]);
    }
    await home.happyDOM.abort();
  }
  const chooser=new Window({url:'https://preview.example/athlete/',settings:{navigation:{disableMainFrameNavigation:true}}});
  chooser.eval(fs.readFileSync('assets/mw-pathway-screen.js','utf8'));
  const screen=chooser.MWPathwayScreen;
  let writesToPathway=0;
  const rejected=async()=>{writesToPathway++;return {pathway:'independent'}};
  screen.choose(mode=>screen.saveChoice(rejected,mode));
  const dialog=chooser.document.getElementById('mwPathwayScreen');
  const pick=dialog.querySelector('[data-mode="external_coach"]');
  await pick.onclick();
  assert.equal(writesToPathway,1);
  assert.match(dialog.querySelector('[role=status]').textContent,/could not be confirmed/);
  assert.equal(pick.disabled,false);
  dialog.querySelector('[data-dismiss]').click();
  assert.equal(dialog.open,false,'an unsuccessful first choice must leave an exit');
  screen.choose(mode=>screen.saveChoice(rejected,mode),'independent');
  await dialog.querySelector('[data-mode="independent"]').onclick();
  assert.equal(writesToPathway,1,'keeping the current pathway does not write');
  await chooser.happyDOM.abort();
  await w.happyDOM.abort();console.log('Smart Log review, extraction, calendar load and retry identity passed.');
}
run().catch(e=>{console.error(e);process.exitCode=1;});
