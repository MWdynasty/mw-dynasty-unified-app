const assert=require('node:assert/strict');
const js=require('node:fs').readFileSync('coach/app-live-20261005-r1.js','utf8');
const start=js.indexOf('async function athleteDetail'),end=js.indexOf('\nfunction ',start+10),detail=js.slice(start,end);
assert.match(detail,/experience==='core'\?Promise\.resolve\(\{data:\{athlete:null,rep_tracking_enabled:false\},error:null\}\)/);
assert.match(detail,/experience==='core'\?'':renderAthleteIntelligenceDetail/);
assert.match(js,/experience==='core'\?Promise\.resolve\(\{athletes:\[\]\}\)/);
assert.match(js,/experience==='core'\?'':\x60<button class="back" data-team-filter="attention"/);
assert.match(js,/experience==='core'\?'Open athlete profile'/);
console.log('Coach Core excludes Intelligence-only athlete analysis');
