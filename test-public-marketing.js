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
  const native=response();await publicSite({method:'GET',headers:{'user-agent':'MWDynasty-iOS/3.0.16'},query:{path:'athlete',source:'native'}},native);assert.equal(native.statusCode,307);assert.equal(native.headers.location,'https://app.mwdynasty.com/athlete?source=native');
 }finally{global.fetch=originalFetch}
 for(const role of ['athlete','coach']){const r=response();await membership({headers:{},query:{role}},r);assert.equal(r.statusCode,302);assert.equal(r.headers.location,'https://mwdynasty.com/'+(role==='coach'?'coaches':'athletes'));const n=response();await membership({headers:{'user-agent':'MWDynasty-iOS/3'},query:{role}},n);assert.equal(n.headers.location,'https://app.mwdynasty.com/'+role+'/')}
 const hostile=response();await membership({headers:{},query:{role:'https://attacker.example'}},hostile);assert.equal(hostile.headers.location,'https://mwdynasty.com/athletes');
 assert(fs.readFileSync('marketing/athlete.html','utf8').includes('id6812790320'));
 const config=JSON.parse(fs.readFileSync('vercel.json'));assert.equal(config.functions['api/public-site.js'].includeFiles,'marketing/**');
 const {Window}=await import('happy-dom');let checked=0;
 for(const role of ['athlete','coach']){
  const w=new Window({url:'https://mwdynasty.com/'+role+'s.html'});w.document.write(fs.readFileSync('marketing/'+role+'.html','utf8').replace(/<script[^>]+><\/script>/g,''));w.fetch=()=>{throw new Error('Tour must not send live requests')};vm.runInContext(fs.readFileSync('marketing/'+role+'.js','utf8'),vm.createContext(w));
  if(role==='athlete'){for(const tab of w.document.querySelectorAll('[data-screen]')){tab.click();assert.equal(tab.getAttribute('aria-selected'),'true');assert(w.document.querySelector('#demo-screen').textContent.length>100);checked++}}
  else{for(const [tier,base,rate,count] of [['core',49,5,4],['intelligence',79,6,6],['velocity',109,7,7]]){w.document.querySelector('[data-tier="'+tier+'"]').click();const tabs=w.document.querySelectorAll('[data-feature]');assert.equal(tabs.length,count);for(const tab of tabs){tab.click();assert.equal(tab.getAttribute('aria-selected'),'true');assert(w.document.querySelector('#demo-screen').textContent.length>100);checked++}const input=w.document.querySelector('#sponsor-count');input.value='10';input.dispatchEvent(new w.Event('input'));assert.equal(w.document.querySelector('#estimate-total').textContent,'$'+(base+10*rate))}}
  const ids=[...w.document.querySelectorAll('[id]')].map(x=>x.id);assert.equal(ids.length,new Set(ids).size);for(const a of w.document.querySelectorAll('a[href^="#"]'))assert(w.document.getElementById(a.getAttribute('href').slice(1)));await w.happyDOM.abort();
 }
 console.log('PASS: '+checked+' public tour views, sponsorship math, real signup handoffs, native/legacy routing, bundled fonts/assets, HEAD and traversal protection');
}
main().catch(e=>{console.error(e);process.exitCode=1});
