'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {serveMarketing}=require('./server/lib/mw-marketing-pages');
const publicSite=require('./api/public-site'),membership=require('./api/membership');
function response(){return {statusCode:0,headers:{},body:null,setHeader(k,v){this.headers[k.toLowerCase()]=v},end(body){this.body=body}}}
async function main(){
 for(const [role,paths] of [['athlete',['athletes','athletes.html','athlete-system','athlete']],['coach',['coaches','coaches.html','coach-system','coach']]]){
  const source=fs.readFileSync('marketing/'+role+'.html');
  for(const path of paths){const res=response();assert(serveMarketing({method:'GET'},res,path));assert.equal(res.statusCode,200);assert.deepEqual(res.body,source);assert.match(res.headers['content-type'],/text\/html/);assert.equal(res.headers['x-robots-tag'],'index, follow')}
  const h=response();serveMarketing({method:'HEAD'},h,paths[0]);assert.equal(h.body,undefined);assert.equal(h.headers['content-length'],source.length);
  const post=response();serveMarketing({method:'POST'},post,paths[0]);assert.equal(post.statusCode,405);
  const html=source.toString();assert(!/Coach MW|see what you.re paying for|Private review|chatgpt.site|fonts.googleapis/i.test(html));assert(html.includes('https://app.mwdynasty.com/'+role+'/'));
  for(const m of html.matchAll(/(?:src|href)="(\/mw-site\/[^"?]+)(?:\?[^" ]*)?"/g)){const a=response();assert(serveMarketing({method:'GET'},a,m[1]));assert.equal(a.statusCode,200,'asset '+m[1])}
  const css=fs.readFileSync('marketing/'+role+'.css','utf8');assert(!/@import|fonts.googleapis|fonts.gstatic/.test(css));
  for(const m of css.matchAll(/url\(['"]?(\/mw-site\/[^)'" ]+)/g)){const a=response();serveMarketing({method:'GET'},a,m[1]);assert.equal(a.statusCode,200,'CSS asset '+m[1]);assert.ok(a.body.length>100)}
 }
 const untouched=response();assert.equal(serveMarketing({method:'GET'},untouched,''),false,'existing homepage is retained');
 for(const path of ['mw-site/../../package.json','mw-site/%2e%2e/package.json','mw-site/missing.css','mw-site/fonts/../../.env']){const r=response();assert(serveMarketing({method:'GET'},r,path));assert.equal(r.statusCode,404)}
 let fetches=0;const originalFetch=global.fetch;global.fetch=async()=>{fetches++;throw new Error('Public experiences must be served locally')};
 try{
  for(const path of ['athlete-system','coach-system','athletes.html','coaches.html','mw-site/athlete.css']){const r=response();await publicSite({method:'GET',headers:{},query:{path}},r);assert.equal(r.statusCode,200)}
  assert.equal(fetches,0);
  const native=response();await publicSite({method:'GET',headers:{'user-agent':'MWDynasty-iOS/3.0.17'},query:{path:'athlete',source:'native'}},native);assert.equal(native.statusCode,307);assert.equal(native.headers.location,'https://app.mwdynasty.com/athlete?source=native');
 }finally{global.fetch=originalFetch}
 for(const role of ['athlete','coach']){const r=response();await membership({headers:{},query:{role}},r);assert.equal(r.statusCode,302);assert.equal(r.headers.location,'https://mwdynasty.com/'+(role==='coach'?'coaches':'athletes'));const n=response();await membership({headers:{'user-agent':'MWDynasty-iOS/3'},query:{role}},n);assert.equal(n.headers.location,'https://app.mwdynasty.com/'+role+'/')}
 const hostile=response();await membership({headers:{},query:{role:'https://attacker.example'}},hostile);assert.equal(hostile.headers.location,'https://mwdynasty.com/athletes');
 const athletePage=response();await publicSite({method:'GET',headers:{},query:{path:'athletes.html'}},athletePage);
 const athleteHtml=String(athletePage.body);
 assert.match(athleteHtml,/<a class="button gold" href="#membership">See the athlete membership<\/a>/);
 assert.match(athleteHtml,/<a href="#mw-evolve">Already have a coach\? See MW Evolve<\/a>/);
 assert.match(athleteHtml,/<section id="mw-evolve" aria-labelledby="companion-title"/);
 assert.match(athleteHtml,/<a class="button gold" href="https:\/\/app\.mwdynasty\.com\/athlete\/signup\.html\?plan=mw_athlete">Create athlete account<\/a>/);
 assert.match(athleteHtml,/<strong>\$19<\/strong><span>\/ month<\/span>/);
 assert(athleteHtml.includes('id6812790320'));
 const config=JSON.parse(fs.readFileSync('vercel.json'));assert.equal(config.functions['api/public-site.js'].includeFiles,'marketing/**');
 const {Window}=await import('happy-dom');let checked=0;
 const plainSignup='https://app.mwdynasty.com/athlete/signup.html?plan=mw_athlete';
 for(const [search,expected] of [
  ['?utm_source=mw-referral&utm_campaign=mw-a13ax4d9&email=private%40example.test&token=secret',plainSignup+'&utm_source=mw-referral&utm_campaign=mw-a13ax4d9'],
  ['?utm_source=mw-influencer&utm_campaign=mw-q34b678c',plainSignup+'&utm_source=mw-influencer&utm_campaign=mw-q34b678c'],
  ['?utm_source=mw-referral&utm_campaign=private%40example.test',plainSignup],
  ['?utm_source=mw-referral&utm_campaign=mw-q34b678c&utm_campaign=mw-a13ax4d9',plainSignup],
  ['?utm_source=mw-unknown&utm_campaign=mw-q34b678c',plainSignup]
 ]){
  const w=new Window({url:'https://mwdynasty.com/athletes.html'+search});
  w.document.write(athleteHtml.replace(/<script[^>]+><\/script>/g,''));
  w.fetch=()=>{throw new Error('Campaign handoff must not make requests');};
  vm.runInContext(fs.readFileSync('marketing/athlete.js','utf8'),vm.createContext(w));
  assert.equal(w.document.querySelector('.nav-cta').getAttribute('href'),expected);
  assert.equal(w.document.querySelector('#membership .button').getAttribute('href'),expected);
  assert.equal(w.document.querySelector('.store-download').getAttribute('href'),'https://apps.apple.com/app/mw-dynasty/id6812790320');
  await w.happyDOM.abort();
 }

 for(const role of ['athlete','coach']){
  const w=new Window({url:'https://mwdynasty.com/'+role+'s.html'});w.document.write(fs.readFileSync('marketing/'+role+'.html','utf8').replace(/<script[^>]+><\/script>/g,''));w.fetch=()=>{throw new Error('Tour must not send live requests')};const context=vm.createContext(w);vm.runInContext(fs.readFileSync('marketing/'+role+'.js','utf8'),context);vm.runInContext(fs.readFileSync('marketing/showcase.js','utf8'),context);assert.equal(w.document.querySelectorAll('.cinematic-phone').length,role==='athlete'?1:2);assert.equal(w.document.querySelectorAll('.product-stage,.preview-angle-toggle,.product-highlight').length,0,'rejected angled-phone effects are removed');assert.equal(Boolean(w.document.querySelector('.hero-phone .cin-art')),role==='coach');for(const crest of w.document.querySelectorAll('.cin-heading>img')){assert.equal(crest.getAttribute('src'),'/mw-site/assets/crest-full.webp');assert.equal(crest.getAttribute('width'),crest.getAttribute('height'))}assert(w.document.querySelector('#feature-use'));
  if(role==='athlete'){for(const tab of w.document.querySelectorAll('[data-screen]')){tab.click();assert.equal(tab.getAttribute('aria-selected'),'true');assert(w.document.querySelector('#demo-screen').textContent.length>100);const preview=w.document.querySelector('#demo-screen .cin-screen');assert.equal(preview.dataset.tool,tab.dataset.screen||tab.dataset.feature);assert(preview.querySelector('.cin-art'));assert.equal(preview.querySelectorAll('.cin-tile').length,2);assert(w.document.querySelector('#feature-use').textContent.length>50);for(const img of preview.querySelectorAll('img[src^="/mw-site/"]')){const res=response();serveMarketing({method:'GET'},res,img.getAttribute('src'));assert.equal(res.statusCode,200,'cinematic image '+img.getAttribute('src'));assert(res.body.length>1000)}checked++}}
  else{for(const [tier,base,rate,count] of [['core',49,5,4],['intelligence',79,6,6],['velocity',109,7,7]]){w.document.querySelector('[data-tier="'+tier+'"]').click();const tabs=w.document.querySelectorAll('[data-feature]');assert.equal(tabs.length,count);for(const tab of tabs){tab.click();assert.equal(tab.getAttribute('aria-selected'),'true');assert(w.document.querySelector('#demo-screen').textContent.length>100);const preview=w.document.querySelector('#demo-screen .cin-screen');assert.equal(preview.dataset.tool,tab.dataset.screen||tab.dataset.feature);assert(preview.querySelector('.cin-art'));assert.equal(preview.querySelectorAll('.cin-tile').length,2);assert(w.document.querySelector('#feature-use').textContent.length>50);for(const img of preview.querySelectorAll('img[src^="/mw-site/"]')){const res=response();serveMarketing({method:'GET'},res,img.getAttribute('src'));assert.equal(res.statusCode,200,'cinematic image '+img.getAttribute('src'));assert(res.body.length>1000)}checked++}const input=w.document.querySelector('#sponsor-count');input.value='10';input.dispatchEvent(new w.Event('input'));assert.equal(w.document.querySelector('#estimate-total').textContent,'$'+(base+10*rate))}}
  if(role==='athlete'){const images=new Set();for(const tab of w.document.querySelectorAll('[data-screen]')){tab.click();images.add(w.document.querySelector('#demo-screen .cin-art').getAttribute('src'))}assert.equal(images.size,5,'all five athlete tools have distinct cinematic artwork')}
  if(role==='coach'){
   const d=w.document;
   assert.equal(d.querySelectorAll('.tier-selector').length,1,'one shared plan selector');
   assert.equal(d.querySelectorAll('[data-tier]').length,3);
   assert.equal(d.querySelectorAll('[data-select-tier],.table-scroll,.tier-detail,.faq').length,0,'remove redundant comparison and summaries');
   assert.equal(d.querySelectorAll('[data-comparison-row]').length,8);
   assert.equal(d.querySelectorAll('.plan-comparison-table thead th').length,2,'mobile comparison does not hide other plan columns');
   assert(d.querySelector('#tier-panel #compare'),'comparison stays with shared plan selector');
   let jumps=0;w.HTMLElement.prototype.scrollIntoView=()=>{jumps++};
   for(const [tier,name,base,rate,advanced,mw] of [['core','Core',49,5,false,false],['intelligence','Intelligence',79,6,true,false],['velocity','Velocity',109,7,true,true],['core','Core',49,5,false,false]]){
    d.querySelector('[data-tier="'+tier+'"]').click();
    assert.equal(d.querySelector('#comparison-plan-title').textContent,'Coach '+name);
    assert.equal(d.querySelector('#comparison-plan-price').textContent,'$'+base);
    for(const key of ['roster','calendar'])assert.equal(d.querySelector('[data-comparison-row="'+key+'"]').textContent,'Included');
    for(const [keys,included] of [[['tools','ai'],advanced],[['track','strength'],mw]])for(const key of keys){const cell=d.querySelector('[data-comparison-row="'+key+'"]');assert.equal(cell.textContent,included?'Included':'Not included');assert.equal(cell.classList.contains('not-included'),!included)}
    assert.equal(d.querySelector('[data-comparison-row="methodology"]').textContent,mw?'MW training system included':'Use your own program');
    assert.equal(d.querySelector('[data-comparison-row="sponsorship"]').textContent,'Add-on: +$'+rate+' each / month');
    assert.equal(d.querySelector('#estimate-total').textContent,'$'+(base+10*rate),'keep athlete count when switching plans');
    assert.equal(d.querySelector('#tier-panel').getAttribute('aria-labelledby'),'tier-'+tier);
   }
   assert.equal(jumps,0,'switch plans in place');
   d.querySelector('#tier-core').dispatchEvent(new w.KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}));
   assert.equal(d.querySelector('#comparison-plan-title').textContent,'Coach Intelligence');
   d.querySelector('#tier-intelligence').dispatchEvent(new w.KeyboardEvent('keydown',{key:'End',bubbles:true}));
   assert.equal(d.querySelector('#comparison-plan-title').textContent,'Coach Velocity');
   d.querySelector('#tier-velocity').dispatchEvent(new w.KeyboardEvent('keydown',{key:'Home',bubbles:true}));
   assert.equal(d.querySelector('#comparison-plan-title').textContent,'Coach Core');
  }
  const ids=[...w.document.querySelectorAll('[id]')].map(x=>x.id);assert.equal(ids.length,new Set(ids).size);for(const a of w.document.querySelectorAll('a[href^="#"]'))assert(w.document.getElementById(a.getAttribute('href').slice(1)));await w.happyDOM.abort();
 }
 console.log('PASS: '+checked+' cinematic tour views, per-tool art and usage explanations, removed angle effects, all plan comparison states and keyboard controls, sponsorship math, real signup handoffs, native/legacy routing, bundled fonts/assets, HEAD and traversal protection');
}
main().catch(e=>{console.error(e);process.exitCode=1});
