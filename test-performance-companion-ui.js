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
  assert.equal(extractWorkout('Easy jog').category,'other');
  assert.throws(()=>extractWorkout('999 x 200m'));
  assert.equal(el('status').textContent,'Workout saved.');
  await w.happyDOM.abort();console.log('Smart Log review, extraction, calendar load and retry identity passed.');
}
run().catch(e=>{console.error(e);process.exitCode=1;});
