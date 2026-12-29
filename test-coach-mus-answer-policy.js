'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {createRequire}=require('node:module');

// Run the real handlers with synthetic auth, database and provider transports.
// No live API calls, paid generations, or athlete/coach writes are performed.
function fixture(audience,{env={},fullMW=false,intelligence=false}={}){
  const file=audience==='coach'?'server/api/coach/coach-mw.js':'server/api/chat.js';
  const requireFromHandler=createRequire(path.resolve(file));
  const calls=[],writes=[];
  let allowed=true,providerStatus=200;
  let provider={status:'completed',output_text:'Keep your shoulders relaxed and your arms moving forward and back.'};
  const result=(data,status=200)=>({ok:status<400,status,json:async()=>data});
  const fetch=async(url,options={})=>{
    if(url==='https://api.openai.com/v1/responses'){
      calls.push(JSON.parse(options.body));return result(provider,providerStatus);
    }
    if(url.includes('/auth/v1/user'))return result({id:'fixture-coach'});
    if(url.includes('/rpc/mw_coach_access_tier'))return result('mw_sprint_performance');
    if(options.method&&options.method!=='GET')writes.push({url,method:options.method});
    if(url.includes('/profiles?'))return result([{user_id:'fixture-coach',first_name:'Coach',role:'coach',account_status:'active'}]);
    return result([]);
  };
  const consent={
    requireConsent:async()=>{if(!allowed)throw Object.assign(new Error('AI sharing is off'),{status:403});},
    permittedAthleteIds:async()=>new Set(),filterAthleteContext:context=>context
  };
  const context={module:{exports:{}},console:{warn(){},info(){}},fetch,
    process:{env:{OPENAI_API_KEY:'fixture-key',...env}},
    require:name=>{
      if(name.includes('mw-ai-consent'))return consent;
      if(name==='../lib/mw-auth')return {
        SUPABASE_URL:'https://fixture.invalid',SUPABASE_KEY:'fixture',
        getAthleteContext:async()=>({token:'fixture-session',user:{id:'fixture-athlete'},profile:{first_name:'Athlete'},athlete:{selected_events:['200m']},prs:[],programState:{onboarding_assessment_completed_at:'2026-11-01',track_tier:'performance',strength_tier:'performance'},features:{access:{has_access:true,mw_training_system:fullMW,ai_intelligence:intelligence}}}),
        rpc:async name=>name==='mw_athlete_schedule_snapshot'?{mode:'coach_managed'}:[]
      };
    if(name.endsWith('/elite41-context'))return require('./test-elite41-fixture');
      if(name.includes('mw-authoritative-state'))return {resolveAuthoritativeState:async()=>({week:1,day:1,sourceWeek:1,authority:'fixture'})};
      if(name.includes('mw-performance-intelligence'))return {loadPerformanceContext:async()=>({}),evaluatePerformance:()=>({status:'ready'})};
      return requireFromHandler(name);
    }
  };
  vm.runInNewContext(fs.readFileSync(file,'utf8'),context,{filename:file});
  return {
    calls,writes,
    provider(data,status=200){provider=data;providerStatus=status;},
    consent(value){allowed=value;},
    async ask(messages){
      const res={statusCode:0,body:null,setHeader(){},status(n){this.statusCode=n;return this;},json(data){this.body=data;return this;}};
      try{await context.module.exports({method:'POST',headers:{authorization:'Bearer fixture-session'},body:{messages}},res);}
      catch(e){res.status(e.status||500).json({error:e.message});}
      return res;
    }
  };
}

async function run(){
  const messages=[{role:'user',content:'What should I focus on?'},{role:'assistant',content:'Relax your shoulders.'},{role:'user',content:'What about my arms?',imageDataUrl:'data:image/png;base64,fixture'}];
  for(const audience of ['athlete','coach']){
    const f=fixture(audience),r=await f.ask(messages),request=f.calls[0];
    assert.equal(r.statusCode,200);
    assert.equal(r.body[audience==='coach'?'answer':'text'],'Keep your shoulders relaxed and your arms moving forward and back.');
    assert.equal(request.text.verbosity,'low');
    assert.equal(request.max_output_tokens,audience==='coach'?2600:1800,'Keep the existing combined reasoning/output ceiling');
    assert.equal(request.reasoning.effort,audience==='coach'?'medium':'low','Do not lower thinking quality to shorten the visible answer');
    assert.equal(request.model,'gpt-5.6-luna');
    assert.equal(request.input.length,3,'Preserve follow-up context');
    assert.equal(request.input[1].content[0].text,messages[1].content);
    assert.equal(request.input[2].content[0].text,messages[2].content);
    assert.equal(request.input[2].content[1].image_url,messages[2].imageDataUrl);
    assert.match(request.instructions,/Answer the actual question in the first sentence/);
    assert.match(request.instructions,audience==='coach'?/75-150 words/:/50-100 words/);
    assert.match(request.instructions,/coach approval requirements/);
    assert.match(request.instructions,/may exceed these targets/);
    assert.equal(f.writes.length,0);

    // Never present a cut-off workout or a partially generated action as usable.
    for(const partial of [
      {status:'incomplete',incomplete_details:{reason:'max_output_tokens'},output_text:'Run through sharp pain. MW_ACTION_JSON: {"type":"calendar_create"}'},
      {status:'incomplete',incomplete_details:{reason:'max_output_tokens'},output:[]},
      {status:'completed',output:[{status:'incomplete',content:[{type:'output_text',text:'Partial workout'}]}]}
    ]){
      f.provider(partial);const failed=await f.ask(messages);
      assert.equal(failed.statusCode,502);
      assert.equal(failed.body.code,'COACH_MW_INCOMPLETE_RESPONSE');
      assert.equal(failed.body.action,undefined);
      assert.equal(failed.body.text,undefined);
      assert.equal(failed.body.answer,undefined);
    }
    assert.equal(f.calls.length,4,'No automatic extra paid retry after an incomplete response');
    f.provider({error:{message:'Provider quota exceeded'}},429);
    assert.equal((await f.ask(messages)).statusCode,429,'Preserve provider quota errors');
    const before=f.calls.length;f.consent(false);
    assert.equal((await f.ask(messages)).statusCode,403);
    assert.equal(f.calls.length,before,'Consent failure makes no provider request');
  }

  // A full assigned sequence must survive even when it exceeds the normal target.
  const athlete=fixture('athlete',{fullMW:true});
  const workout='Competition Warm-Up: '+Array.from({length:24},(_,i)=>`Step ${i+1}: keep the prescribed sequence and technique.`).join(' ')+' Finish with 3 x 150m at 90%, 6 minutes recovery. Stop for sharp pain and contact your coach.';
  athlete.provider({status:'completed',output:[{type:'message',status:'completed',content:[{type:'output_text',text:workout}]}]});
  const full=await athlete.ask([{role:'user',content:'Explain my complete assigned workout, including every warm-up step.'}]);
  assert.equal(full.body.text,workout,'Do not trim the answer by characters or words');
  assert.match(athlete.calls[0].instructions,/PROGRAM_CONTEXT/);
  assert.match(athlete.calls[0].instructions,/Preserve exact distances, reps, percentages, recovery/);
  assert.match(athlete.calls[0].instructions,/sharp pain/);

  const coach=fixture('coach');
  const action={type:'calendar_create',title:'Team practice',eventType:'practice',startDate:'2026-12-02',endDate:'2026-12-02',trainingImpact:'awareness_only',notes:'Keep the prescribed recovery.'};
  coach.provider({status:'completed',output_text:'Team practice is ready for approval.\nMW_ACTION_JSON: '+JSON.stringify(action)});
  const preview=await coach.ask([{role:'user',content:'Draft a team practice calendar entry for December 2, 2026.'}]);
  assert.equal(preview.body.answer,'Team practice is ready for approval.');
  assert.deepEqual(JSON.parse(JSON.stringify(preview.body.action)),action,'Preserve the complete action for approval');
  assert.equal(coach.writes.length,0,'Concise action preview does not execute a calendar write');

  const overridden=fixture('coach',{env:{OPENAI_MODEL:'gpt-5.6-sol',OPENAI_REASONING_EFFORT:'high'}});
  await overridden.ask([{role:'user',content:'Explain the evidence in detail.'}]);
  assert.equal(overridden.calls[0].model,'gpt-5.6-sol');
  assert.equal(overridden.calls[0].reasoning.effort,'high','Preserve deployment configuration');
  console.log('PASS: athlete/coach concise request settings, preserved reasoning/history/images/prescriptions, complete action previews, incomplete-response rejection, quota propagation, and consent before provider calls (synthetic transports only).');
}
run().catch(e=>{console.error(e);process.exitCode=1;});
