const assert=require('node:assert/strict');
const fs=require('node:fs');
async function run(){const {Window}=await import('happy-dom');
require('./assets/mw-development');
const {panel,trend,response}=global.MWDevelopment;
const {groupLatestPaceSession}=require('./server/lib/mw-performance-intelligence');
const timed={program_week:1,program_day:2,workout_key:'current'};
assert.equal(groupLatestPaceSession([timed,{...timed,workout_key:'prior'}]).length,1);
assert.match(panel({assessment:{status:'coach_review',directive:{progression:'Review training'}}}),/Needs attention.*Review training/);
const rows=[10.3,10.2,10.1].map((time_seconds,i)=>({event:'100 m',recorded_at:'2026-09-0'+(i+1),time_seconds}));
assert.equal(trend(rows).status,'Improving');
assert.equal(trend(rows.slice(1)).status,'Early trend');
assert.equal(trend([rows[0],rows[0]]).points.length,1);
assert.equal(trend(rows.map((r,i)=>({...r,time_seconds:11+i}))).status,'Declining');
for(const k of ['wind','surface','phase','rest_target','timing_method','readiness_band','intensity_percent','workload_band','revision']){
 assert.equal(trend([...rows.slice(0,2),{...rows[2],[k]:1}]).status,'Baseline recorded');
}
assert.equal(trend([{...rows[0],record_status:'pending_coach_review'}]).points.length,0);
assert.match(panel({records:rows}),/10.10s/);
assert.doesNotMatch(panel({focus:'<script>'}),/of 41|Foundation|<script>/);
for(let w=1;w<=41;w++)assert.ok(panel({elite:true,week:w}).includes('Week '+w+' of 41'));
const {session}=require('./server/lib/mw-custom-development');
const custom=session({id:'a',revision:'r',session_date:'2026-01-02',prescription:{title:'Tempo',work:'200s',blocks:[{reps:2,restSeconds:90,setRestSeconds:120,distance:200}]},block_index:0,results:[33.4,33.76,34].map((timeSeconds,i)=>({timeSeconds,repNumber:i+1,targetMinSeconds:33.18,targetMaxSeconds:33.85,actualRestSeconds:i===2?120:90}))});
assert.match(response(custom.details.reps),/2 of 3 on target.*2\/2 rests/);
const asOf='2026-09-04';
const track=rows.map(r=>({...r,pace_status:'on_pace'}));
const report=global.MWDevelopment.readinessReport;
assert.equal(report({records:rows,track,asOf}).percent,100);
assert.equal(report({records:rows.slice(1),track,asOf}).percent,null);
assert.equal(report({records:rows,track,asOf:'2027-01-01'}).percent,null);
assert.equal(report({records:rows,track:track.map(r=>({...r,pace_status:'outside_target'})),asOf}).percent,50);
assert.equal(report({records:rows.map(r=>({...r,record_status:'pending_coach_review'})),track,asOf}).percent,null);
assert.equal(trend(rows.map((r,i)=>({...r,time_seconds:10+i*.01}))).status,'Stable');
assert.match(panel({records:rows.concat({...rows[2],recorded_at:asOf}),track,asOf}),/Prior 3 comparable days/);
const runway=panel({elite:true,week:6,track:rows.map(r=>({...r,distance_m:30,intent_group:'acceleration',speed_test_eligible:true}))});
assert.equal(runway.match(/<i class=/g).length,41);
assert.match(runway,/Starts & acceleration .*Improving/);
assert.doesNotMatch(panel({track:rows.map(r=>({...r,distance_m:30,intent_group:'acceleration',speed_test_eligible:false}))}),/Improving/);
assert.equal(trend(rows.map(r=>({...r,verified:true,approval_status:'pending'}))).points.length,0);
const config=require('./server/lib/mw-progression-config').defaultProgressionConfig({mode:'mw_program'});
assert.deepEqual(config.phases.map(p=>p.end_week),[10,20,32,41]);
const html=fs.readFileSync('pace-ai/index.html','utf8');
const w=new Window();w.document.body.innerHTML='<div id="targetsEmpty"></div><div id="targets"></div>';
w.eval("const $=s=>document.querySelector(s),currentSession={},sessionWorkText=()=>'',currentPlan={target:33.52,low:33.18,high:33.85,distance:200,intensity:.6,reps:2},getLogs=()=>window.logs;window.MW_ATHLETE={repTracking:true};"+html.slice(html.indexOf('function renderTargets()'),html.indexOf('function repLogKey()')));
for(const [logs,match] of [[{},/Ready/],[{1:33.4,2:33.76},/2 of 2 on target/],[{1:33,2:34},/Too fast.*Too slow/]]){
 w.logs=logs;w.renderTargets();assert.match(w.document.body.textContent,match);
 assert.equal(w.document.querySelectorAll('.zoneScale i').length,Object.keys(logs).length);
}
console.log('PASS development, custom program, target zone');
}
run().catch(e=>{console.error(e);process.exitCode=1});
