const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const worker=require('./server/api/founder-autonomous-task');
const source=fs.readFileSync(require.resolve('./supabase/functions/_shared/founder-autonomous-task.mjs'),'utf8');
const loop=fs.readFileSync('supabase/functions/mw-founder-autonomy-loop/index.ts','utf8');
test('worker is loadable and required peer review fails closed',()=>{
  assert.equal(typeof worker,'function');
  assert.match(source,/clean\(finalOutput,12000\)/);
  assert.doesNotMatch(source,/clean\(primary,12000\)/);
  assert.match(source,/const approved=parsed\?\.approved===true/);
  assert.match(source,/if\(!approved&&disposition==='completed_internal'\)disposition='blocked_evidence'/);
  assert.match(source,/approved:false,notes:'Required peer review could not be completed/);
  assert.match(source,/if\(Date\.now\(\)-runStarted>=24000\)throw/);
});
test('loop separates blocked and approval-required tasks from completions',()=>{
  assert.match(loop,/return \{task_id:task.id,status:disposition\}/);
  assert.match(loop,/const completed=results.filter\(x=>x.status==="completed_internal"\).length/);
  for(const disposition of ['blocked_evidence','founder_required','specialist_required','failed']){
    assert.ok(loop.includes('x.status==="'+disposition+'"'));
  }
  assert.match(loop,/status:completed===tasks.length\?"completed":"partial"/);
});

test('Chief of Staff review is assigned to QA and empty work fails closed',()=>{
  assert.ok(source.includes("if(agent?.code==='chief_of_staff')return {code:'release_qa'"));
  assert.ok(source.includes("if(!usableOutput&&disposition==='completed_internal')disposition='blocked_evidence'"));
  assert.ok(source.includes("typeof primaryResult?.output==='string'"));
});

 // Execute the real handler in an isolated VM with synthetic credentials and a mocked provider.
 const vm=require('node:vm');
 const crypto=require('node:crypto');
 async function executeWorker(replies,taskOverrides={}){
   const calls=[];
   const secret='local-test-only';
   const digest=crypto.createHash('sha256').update(secret).digest('hex');
   const isolatedSource=source.replace(/const EXPECTED_SECRET_SHA256='[a-f0-9]{64}'/,"const EXPECTED_SECRET_SHA256='"+digest+"'");
   const sandbox={module:{exports:{}},require,Buffer,AbortController,setTimeout,clearTimeout,process:{env:{OPENAI_API_KEY:'test-only'}},fetch:async(url,opts)=>{
     calls.push(JSON.parse(opts.body));
     assert.ok(replies.length,'unexpected provider request');
     const reply=replies.shift();
     if(reply instanceof Error)throw reply;
     return {ok:true,json:async()=>({output_text:typeof reply==='string'?reply:JSON.stringify(reply)})};
   }};
   const vmSource=isolatedSource.replace(/^import .*;$/gm,'').replace('export default ','module.exports=').replace('export const forWorkerDigest=','module.exports.forWorkerDigest=');
   Object.assign(sandbox,{createHash:crypto.createHash,timingSafeEqual:crypto.timingSafeEqual});
   vm.runInNewContext(vmSource,sandbox);
   let status,body;
   const res={setHeader(){},status(n){status=n;return this},json(x){body=x;return this}};
   await sandbox.module.exports({method:'POST',headers:{authorization:'Bearer '+secret},body:{task:{id:'test-task',title:'Prepare internal briefing',priority:'high',...taskOverrides},agent:{code:'chief_of_staff',title:'Chief of Staff AI'}}},res);
   return {status,body,calls};
 }
 const completed=()=>({disposition:'completed_internal',output:'Internal briefing with evidence and handoff.'});
 test('Chief of Staff completes only after independent QA approval',async()=>{
   const r=await executeWorker([completed(),{approved:true,notes:'Verified'}]);
   assert.equal(r.status,200);
   assert.equal(r.body.disposition,'completed_internal');
   assert.equal(r.body.review.reviewer_code,'release_qa');
   assert.equal(r.body.review.approved,true);
   assert.equal(r.calls.length,2);
   assert.ok(r.calls[1].input.includes(completed().output));
   assert.ok(r.calls[1].input.includes(r.calls[0].input));
 });
 test('negative, malformed, or unavailable required review blocks completion',async()=>{
   for(const reply of [{approved:false},{approved:'true'},'not JSON',new Error('provider unavailable')]){
     const r=await executeWorker([completed(),reply]);
     assert.equal(r.status,200);
     assert.equal(r.body.disposition,'blocked_evidence');
     assert.equal(r.body.review.approved,false);
   }
 });
 test('empty output and founder-required work cannot become completed',async()=>{
   for(const primary of [{disposition:'completed_internal',output:'   '},{disposition:'founder_required',output:'Approval needed'}]){
     const r=await executeWorker([primary,{approved:true}]);
     assert.equal(r.body.disposition,primary.disposition==='founder_required'?'founder_required':'blocked_evidence');
   }
 });

test('scheduler refuses mismatched or unverified worker completions',()=>{
  // Exercise the exact validation block used before the database RPC.
  const start=loop.indexOf('if(d?.ok!==true');
  const end=loop.indexOf('const recorded=await rpc("mw_autonomy_record_task_result"',start);
  assert.ok(start>=0&&end>start);
  const validate=new Function('d','task','item','dispositions',loop.slice(start,end)+'return {disposition,answer};');
  const task={id:'task-1',priority:'high'};
  const item={agent:{code:'chief_of_staff'}};
  const dispositions=['completed_internal','blocked_evidence','founder_required','specialist_required'];
  const good={ok:true,task_id:'task-1',disposition:'completed_internal',answer:'Verified briefing',review:{approved:true,reviewer_code:'release_qa'}};
  const run=d=>validate(d,task,item,dispositions);
  assert.equal(run(good).disposition,'completed_internal');
  assert.throws(()=>run({...good,task_id:'other'}),/identity/);
  assert.throws(()=>run({...good,ok:false}),/success flag/);
  for(const bad of [{answer:''},{answer:{}},{review:null},{review:{approved:false,reviewer_code:'release_qa'}},{review:{approved:true,reviewer_code:'chief_of_staff'}},{review:{approved:'true',reviewer_code:'release_qa'}}]){
    assert.equal(run({...good,...bad}).disposition,'blocked_evidence');
  }
  assert.equal(run({...good,disposition:'founder_required'}).disposition,'founder_required');
});

test('shared employee rejects missing or wrong credentials before accessing the provider',async()=>{
  const {forWorkerDigest}=await import('./supabase/functions/_shared/founder-autonomous-task.mjs');
  const handle=forWorkerDigest(crypto.createHash('sha256').update('isolated-worker').digest('hex'));
  for(const authorization of ['', 'Bearer wrong']){
    let status;
    const res={setHeader(){},status(value){status=value;return this},json(){}};
    await handle({method:'POST',headers:{authorization}},res);
    assert.equal(status,401);
  }
});
test('department leads require independent peer review',async()=>{
  for(const [department,code] of [['Legal / Compliance','legal_risk'],['Product','product_manager']]){
    const src=source.slice(source.indexOf('function reviewerFor('),source.indexOf('async function handle('));
    const reviewer=new Function(src+';return reviewerFor;')()({department},{code});
    assert.notEqual(reviewer.code,code);
  }
});
