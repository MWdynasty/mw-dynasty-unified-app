const assert=require('node:assert/strict');
const js=require('node:fs').readFileSync('coach/app-live-20261005-r1.js','utf8');
const page=js.slice(js.indexOf('async function athletesPage()'),js.indexOf('  bindPageNavigation(document);',js.indexOf('async function athletesPage()')));
const plans={core:{title:'COACH CORE'},intelligence:{title:'COACH INTELLIGENCE'},performance:{title:'COACH VELOCITY'}};
(async()=>{
for(const experience of Object.keys(plans)){
  let markup;
  await new Function('experience','PLANS','escapeHtml','pageBase',page+'} return athletesPage()')(experience,plans,String,(_,__,html)=>markup=html);
  assert.equal(markup.includes('Team Progression Overview'),experience!=='core');
  if(experience==='core')assert(!markup.includes('INTELLIGENCE'));
  else assert(markup.includes(plans[experience].title));
}
assert.equal(js.split('${teamReviewNav()}').length,3);
console.log('Coach roster identities and shared review navigation passed');
})().catch(err=>{console.error(err);process.exitCode=1});
