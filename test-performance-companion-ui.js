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
    return {ok:true,json:async()=>url.includes('month=')?{history:[]}:{pathway:'external_coach'}};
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
  w.eval(fs.readFileSync('assets/mw-companion.js','utf8'));
  await new Promise(resolve=>setImmediate(resolve));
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
  assert.equal(extractWorkout('Squat three sets of five at ninety-five pounds').sets[2].weight,95);
  const spoken=extractWorkout('I had three sets of 200 m and ran 24.5 25.6 and 23.9 with two minutes rest in between');
  assert.deepEqual(spoken.reps.map(rep=>[rep.distance_m,rep.time_seconds,rep.recovery_seconds]),[[200,24.5,120],[200,25.6,120],[200,23.9,120]]);
  for(const description of ['Today I ran six 200-meter repetitions in 26, 27, 26, 28, 27 and 28 seconds, with three minutes of rest between each repetition.','I ran six repetitions of 200 meters in 26, 27, 26, 28, 27 and 28 seconds with three minutes rest']){
    const workout=extractWorkout(description);
    assert.equal(workout.reps.length,6);
    assert.equal(workout.reps.reduce((n,r)=>n+r.distance_m,0),1200);
    assert.deepEqual(workout.reps.map(r=>r.time_seconds),[26,27,26,28,27,28]);
    assert.ok(workout.reps.every(r=>r.recovery_seconds===180));
  }
  assert.equal(extractWorkout('Easy jog').category,'other');
  const mixed=extractWorkout('Today I ran three 150-meter sprints in 16.8, 17.1 and 17.3 seconds with six minutes of rest between each rep. I also completed four sets of five squats at 225 pounds. I felt good today.');
  assert.equal(mixed.category,'combined');
  assert.deepEqual(mixed.reps.map(r=>r.time_seconds),[16.8,17.1,17.3]);
  assert.equal(mixed.reps.reduce((n,r)=>n+r.distance_m,0),450);
  assert.equal((mixed.reps.reduce((n,r)=>n+r.time_seconds,0)/3).toFixed(2),'17.07');
  assert(mixed.reps.every(r=>r.recovery_seconds===360));
  assert.equal(mixed.sets.length,4);
  assert.equal(mixed.sets.reduce((n,s)=>n+s.reps*s.weight,0),4500);
  assert.equal(extractWorkout('three 150m sprints in 17 seconds').reps[1].time_seconds,null);
  assert.throws(()=>extractWorkout('999 x 200m'));
  assert.equal(el('status').textContent,'Workout saved.');
  el('summary').value='Easy jog';
  el('log').onsubmit({preventDefault(){}});
  assert.equal(el('trackContext').hidden,true);
  Array.from(el('entryFields').querySelectorAll('button')).find(b=>b.textContent==='Add running repetition').onclick();
  assert.equal(el('trackContext').hidden,false);
  el('edit').onclick();
  for(const [pathway,mode,eligible] of [
    ['independent','individual_full',true],['independent','internal_test',false],['connected_coach','individual_full',false]
  ]){
    const home=new Window({url:'https://preview.example/athlete/companion?home=1',settings:{navigation:{disableMainFrameNavigation:true},disableJavaScriptFileLoading:true,disableCSSFileLoading:true}});
    home.document.write(w.document.documentElement.outerHTML.replace(/<script[^>]*>[\s\S]*?<\/script>|<link[^>]*>/g,''));
    home.MW_COMPANION_PREVIEW=true;
    home.MWAccountScope=w.MWAccountScope;
    home.extractWorkout=extractWorkout;
    const posts=[];
    home.fetch=async(url,options)=>{
      if(options.method==='POST')posts.push([url,JSON.parse(options.body)]);
      const data=url==='/api/me'?{features:{access:{access_mode:mode}}}:url.includes('month=')?{history:[]}:{pathway};
      return {ok:true,json:async()=>data};
    };
    home.eval(fs.readFileSync('assets/mw-companion.js','utf8'));
    await new Promise(resolve=>setImmediate(resolve));
    const button=home.document.getElementById('startCompanion');
    assert.equal(home.document.getElementById('setup').hidden,false);
    assert.equal(button.hidden,!eligible);
    assert.deepEqual(posts,[]);
    if(eligible){
      await button.onclick();
      assert.deepEqual(posts,[['/api/smart-entry',{trainingPathway:'external_coach'}]]);
    }
    if(!eligible){
      assert.equal(home.document.getElementById('log').hidden,false);
      home.document.getElementById('summary').value='4 x 100m';
      home.document.getElementById('log').onsubmit({preventDefault(){}});
      assert.match(home.document.getElementById('quantities').textContent,/4 × 100 m/);
      assert.equal(home.document.getElementById('confirm').hidden,true);
      assert.deepEqual(posts,[]);
    }
    await home.happyDOM.abort();
  }
  await w.happyDOM.abort();console.log('Smart Log review, extraction, calendar load and retry identity passed.');
}
run().catch(e=>{console.error(e);process.exitCode=1;});
