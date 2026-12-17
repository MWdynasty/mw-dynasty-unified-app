'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const growth=require('./server/lib/founder-growth');
const now=new Date('2026-07-01T00:00:00Z');
const row={id:'ch_1',currency:'usd',livemode:true,status:'succeeded',paid:true,captured:true,amount_captured:7500,created:now/1000-3600};
async function run(){
  for(const block of fs.readFileSync('founder/index.html','utf8').matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g))new Function(block[1]);
  const {Window}=await import('happy-dom');
  const html=fs.readFileSync('founder/index.html','utf8');
  const section=(start,end)=>html.slice(html.indexOf(start),html.indexOf(end,html.indexOf(start)));
  const code=section('const esc=','const money=')+section('const money=','\n')+
    section('function stat(','\n')+section('function sectionHead(','\n')+
    section('async function renderHeadquartersPremium','async function renderHeadquarters()')+
    section('const preciseUSD=','async function renderSponsorships');
  for(const width of [390,1280]){
    const w=new Window({width});
    w.document.body.innerHTML='<main id="content"></main>';
    const $=id=>w.document.getElementById(id);
    const lifecycle={sources:[{first_source:'Referral',last_source:'Unknown',sessions:3,starts:1,submissions:1}],
      changes:[],ending:1,observers:{pending:1,accepted:0,coaches:0},
      cohorts:[{days:30,plan_code:'mw_athlete',starting:4,retained:3,gained:2,lost:1}]};
    const api=async name=>name==='revenue'?{lifecycle,annual_goal_cents:25000000}:
      name==='ai_company'?{approvals:[{status:'approved'}],tasks:[{status:'blocked',department:'Sales'}]}:{};
    const views=new Function('$','api','bindGo','founderFetch',code+';return [renderHeadquartersPremium,renderRevenue]')($,api,()=>{},async()=>({ok:false,json:async()=>({})}));
    await views[0]();
    assert.equal(w.document.querySelectorAll('[aria-label="CEO daily overview"] article').length,6);
    assert.match($('content').textContent,/Referral · 3 sessions/);
    assert.match($('content').textContent,/PARTIAL DATA/);
    await views[1]();
    assert.match($('accessReport').textContent,/75.0%/);
    $('accessDays').value='90';
    $('accessDays').onchange();
    assert.match($('accessReport').textContent,/No recorded/);
    await new Promise(resolve=>setImmediate(resolve));
    assert.match($('stripeReport').textContent,/Unavailable/);
    await w.happyDOM.abort();
  }
  process.env.STRIPE_SECRET_KEY='sk_test_fixture';
  await assert.rejects(growth.collections('year',now));
  process.env.STRIPE_SECRET_KEY='sk_live_fixture';
  let pages=0;
  global.fetch=async(url,options)=>{
    assert.equal(options.method,undefined);
    const u=new URL(url);
    assert.equal(+u.searchParams.get('created[lt]'),now/1000);
    if(u.pathname.endsWith('/refunds'))return {ok:true,json:async()=>({data:[{...row,id:'re_1',amount:1000}],has_more:false})};
    pages++;
    return {ok:true,json:async()=>u.searchParams.has('starting_after')?
      {data:[row,{...row,id:'ch_2',status:'failed',amount_captured:0}],has_more:false}:
      {data:[row],has_more:true}};
  };
  const report=await growth.collections('year',now);
  assert.equal(report.afterRefunds,6500);
  assert.equal(report.charges.failed,1);
  assert.equal(pages,2);
  assert.equal(report.start,Date.UTC(2026,0,1)/1000);
  for(const data of [[{...row,currency:'eur'}],[{...row,livemode:false}],[row,{...row,amount_captured:1}]]){
    global.fetch=async()=>({ok:true,json:async()=>({data,has_more:false})});
    await assert.rejects(growth.collections('year',now));
  }
  global.fetch=async()=>({ok:true,json:async()=>({data:[],has_more:false})});
  const empty=await growth.collections('30d',now);
  assert.equal(empty.afterRefunds,0);
  assert.equal(empty.end-empty.start,30*86400);
  global.fetch=async()=>({ok:false});
  await assert.rejects(growth.collections('year',now));
  process.env.OPENAI_API_KEY='fixture';
  global.fetch=async(url,{body})=>{
    assert.equal(url,'https://api.openai.com/v1/responses');
    assert.equal(JSON.parse(body).store,false);
    assert.equal(JSON.parse(body).tools,undefined);
    return {ok:true,json:async()=>({status:'completed',output:[{type:'message',content:[{type:'output_text',text:'Hello Coach'}]}]})};
  };
  assert.equal(await growth.draftCoachMessage(),'Hello Coach');
  console.log('PASS: Stripe windows, pagination, refunds, duplicate and incomplete evidence, draft-only AI');
}
run().catch(e=>{console.error(e);process.exitCode=1});
