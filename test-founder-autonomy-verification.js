const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const worker=require('./server/api/founder-autonomous-task');
const source=fs.readFileSync(require.resolve('./server/api/founder-autonomous-task'),'utf8');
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
