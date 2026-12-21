// Run from the repository root with node tests/account-ui-parity.cjs
const assert=require('node:assert/strict');
const read=path=>require('node:fs').readFileSync(path,'utf8');
const home=read('athlete/index.html'), evolve=read('athlete/companion.html'), journal=read('assets/mw-companion.js');
for(const page of [home,evolve])assert.match(page,/mw-athlete-frame\.css/);
assert.match(read('assets/mw-athlete-frame.css'),/mw-stadium-athlete/);
const order=['mwPerformanceHero','mwHomeProgramProgress','mwPathwaySwitcher'].map(k=>home.search(new RegExp('(?:class|id)="'+k+'"')));
assert(order[0]>=0&&order[0]<order[1]&&order[1]<order[2]);
assert.match(journal,/if\(evolveActive\)[\s\S]*profile.href='\/athlete\/\?companionView=athlete'/);
assert.doesNotMatch(home,/MW Velocity \+ MW Evolve|Open MW Evolve →|Switch to Evolve →/);
const part=home.slice(home.indexOf("const modeButton=document.getElementById('changeTrainingMode')"),home.indexOf("document.getElementById('companionHistory').hidden="));
for(const linked of [true,false])for(const profile of [true,false]){
  const window={mwSharedAthleteView:profile?'athlete':null,mwCompanionPathway:linked?'coach_connected':profile?'external_coach':'independent',mwCoachConnected:linked,mwCompanionAvailable:true,mwCompanionCanEnroll:!linked};
  const controls={},document={getElementById:id=>controls[id]??={},querySelector:()=>({})};
  new Function('window','document','hasAthlete','d',part)(window,document,true,{});
  assert.equal(controls.currentTrainingMode.textContent,profile?'MW Evolve':'MW Velocity');
  assert.equal(controls.changeTrainingMode.textContent,profile?'MW Velocity →':'MW Evolve →');
  assert.equal(controls.profileTrainingMode.hidden,false);
}
console.log('Athlete pathway parity passed');
