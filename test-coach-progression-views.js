'use strict';
const fs=require('node:fs');
const assert=require('node:assert/strict');

const server=fs.readFileSync('server/api/coach/performance.js','utf8');
const start=server.indexOf('function sprintEventProgression(');
const end=server.indexOf('function sprintSession(',start);
assert.ok(start>=0&&end>start,'server exposes sprint event progression builder');
const build=new Function("const round=(n,d=1)=>Number.isFinite(n)?Number(n.toFixed(d)):null;"+server.slice(start,end)+";return sprintEventProgression;")();

const rows=[
  {athlete_id:'a',event:'30m',time_seconds:4.42,date_recorded:'2026-01-01',timing_method:'electronic',verified:true},
  {athlete_id:'a',event:'30m',time_seconds:4.18,date_recorded:'2026-02-01',timing_method:'electronic',verified:true},
  {athlete_id:'a',event:'100m',time_seconds:12.10,date_recorded:'2026-01-03',timing_method:'electronic',verified:true},
  {athlete_id:'a',event:'100m',time_seconds:11.80,date_recorded:'2026-02-03',timing_method:'electronic',verified:true},
  {athlete_id:'a',event:'100m',approval_status:'approved',time_seconds:12.00,date_recorded:'2026-02-04',timing_method:'hand',verified:false},
  {athlete_id:'a',event:'200m',approval_status:'approved',time_seconds:24.80,date_recorded:'2026-01-05',timing_method:'hand',verified:false},
  {athlete_id:'a',event:'200m',approval_status:'approved',time_seconds:24.20,date_recorded:'2026-02-05',timing_method:'hand',verified:false},
  {athlete_id:'a',event:'400m',time_seconds:54.10,date_recorded:'2026-01-07',timing_method:'electronic',verified:true},
  {athlete_id:'a',event:'400m',time_seconds:52.40,date_recorded:'2026-02-07',timing_method:'electronic',verified:true},
  {athlete_id:'outside',event:'100m',time_seconds:10.10,date_recorded:'2026-02-08',timing_method:'electronic',verified:true}
];
rows.push(...['pending','rejected'].map(approval_status=>({...rows[0],event:'150m',verified:true,approval_status})),{...rows[0],event:'250m',verified:false,mark_type:'training'});
const series=build(rows,'a');
assert.deepEqual(series.map(x=>x.event),['30m','100m','100m','200m','400m']);
assert.equal(series.find(x=>x.event==='30m').change_seconds,-0.24);
assert.equal(series.find(x=>x.event==='100m'&&x.timing_method==='electronic').change_seconds,-0.3);
assert.equal(series.find(x=>x.event==='100m'&&x.timing_method==='hand').points.length,1);
assert.equal(series.find(x=>x.event==='200m').change_seconds,-0.6);
assert.equal(series.find(x=>x.event==='400m').change_seconds,-1.7);
assert.equal(series.some(x=>x.points.some(p=>p.value===10.1)),false,'unassigned athlete records stay out of the response');

const client=fs.readFileSync('coach/app-live-20261005-r1.js','utf8');
assert.match(client,/Team Progression Overview/);
assert.match(client,/Starts \/ Accel\./);
assert.match(client,/Event-by-event progression/);
assert.match(client,/Starts & Acceleration/);
assert.match(client,/100m/);
assert.match(client,/200m/);
assert.match(client,/400m/);
assert.match(client,/Weightlifting/);
assert.match(client,/mwCoachIndividualProgression\(perf,repTrackingEnabled\)/);
assert.match(client,/Missing data is shown as missing/);
console.log('PASS: coach team overview and individual event progression stay scoped and event-specific');
