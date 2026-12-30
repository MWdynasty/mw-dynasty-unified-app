const assert=require('assert');
const fs=require('fs');
const {
  phaseAllocation,sourceWeekMap,derivePlan,positionForPlan,levelGroup
}=require('./server/lib/mw-season-intelligence');
const {recommendedTiers,developmentalLoadProfile}=require('./server/lib/mw-developmental-load');
const {coachSeasonMode,coachSeasonCapabilities,athleteSeasonEngineEnabled}=require('./server/lib/mw-season-entitlements');
const {adaptationRecommendation}=require('./server/lib/mw-season-adaptation');

function counts(plan){return ['foundation','pre_competition','competition','peak'].map(k=>plan[k].count)}
function sum(xs){return xs.reduce((a,b)=>a+b,0)}

assert.deepStrictEqual(counts(phaseAllocation(8)),[2,2,3,1]);
assert.deepStrictEqual(counts(phaseAllocation(12)),[3,3,4,2]);
assert.deepStrictEqual(counts(phaseAllocation(16)),[4,4,6,2]);
assert.deepStrictEqual(counts(phaseAllocation(24)),[6,6,9,3]);

for(const weeks of [4,6,8,10,12,16,18,20,24,30,41]){
  const phases=phaseAllocation(weeks);
  assert.equal(sum(counts(phases)),weeks,`phase counts must sum to ${weeks}`);
  const map=sourceWeekMap(phases);
  assert.equal(Object.keys(map).length,weeks,`source map must cover every season week for ${weeks}`);
  let previous=0;
  for(let w=1;w<=weeks;w++){
    const source=Number(map[String(w)]?.sourceWeek);
    assert(source>=1&&source<=41,`source week must stay within master program: ${source}`);
    assert(source>=previous,`source weeks must be monotonic at season week ${w}`);
    previous=source;
  }
}

assert.equal(levelGroup('7','school'),'middle_school');
assert.equal(levelGroup('10','school'),'high_school');
assert.equal(levelGroup('10','usatf'),'youth_club');
assert.equal(levelGroup('collegiate','ncaa'),'collegiate');
assert.equal(levelGroup('professional','professional_open'),'professional');

const template={minWeeks:12,targetWeeks:16,maxWeeks:17};
const plan=derivePlan({
  seasonType:'outdoor',competitionLevel:'10',competitionState:'AL',competitionPath:'school',seasonYear:2027,
  startDate:'2027-01-18',firstMeetDate:'2027-02-25',primaryPeakDate:'2027-05-08',
  template,registry:null,continuation:false
});
assert.equal(plan.needsDates,false);
assert(plan.seasonLengthWeeks>=16&&plan.seasonLengthWeeks<=17);
assert.equal(Object.keys(plan.sourceWeekMap).length,plan.seasonLengthWeeks);

const active=positionForPlan({
  season_start_date:plan.seasonStartDate,primary_peak_date:plan.primaryPeakDate,
  season_length_weeks:plan.seasonLengthWeeks,phase_plan:plan.phasePlan,source_week_map:plan.sourceWeekMap
},new Date('2027-03-10T12:00:00Z'));
assert.equal(active.status,'active');
assert(active.week>=1&&active.week<=plan.seasonLengthWeeks);
assert(active.sourceWeek>=1&&active.sourceWeek<=41);

const preseason=positionForPlan({
  season_start_date:plan.seasonStartDate,primary_peak_date:plan.primaryPeakDate,
  season_length_weeks:plan.seasonLengthWeeks,phase_plan:plan.phasePlan,source_week_map:plan.sourceWeekMap
},new Date('2026-12-01T12:00:00Z'));
assert.equal(preseason.status,'preseason');
assert.equal(preseason.week,1);

const completed=positionForPlan({
  season_start_date:plan.seasonStartDate,primary_peak_date:plan.primaryPeakDate,
  season_length_weeks:plan.seasonLengthWeeks,phase_plan:plan.phasePlan,source_week_map:plan.sourceWeekMap
},new Date('2027-06-01T12:00:00Z'));
assert.equal(completed.status,'completed');
assert.equal(completed.week,plan.seasonLengthWeeks);

const continuationPhases=phaseAllocation(16,{continuation:true});
const continuationMap=sourceWeekMap(continuationPhases,{continuation:true});
assert(Number(continuationMap['1'].sourceWeek)>=7);
for(const n of [14,18]){const m=sourceWeekMap(phaseAllocation(n,{continuation:true}),{continuation:true});assert.equal(new Set(Object.values(m).map(x=>x.sourceWeek)).size,n);}

console.log('MW Season Intelligence tests passed');


const young=recommendedTiers({athlete:{date_of_birth:'2013-10-01'}},{dateOfBirth:'2013-10-01',trainingAge:0,lifting:0,continuity:3,speedExposure:3,recentRace:1});
assert.equal(young.trackTier,'foundation');
assert.equal(young.strengthTier,'foundation');
const youngLoad=developmentalLoadProfile({dateOfBirth:'2013-10-01',trainingYears:0,trackTier:young.trackTier,strengthTier:young.strengthTier});
assert.equal(youngLoad.track.volumeFactor,0.60);
assert.equal(youngLoad.track.recoveryFactor,1.20);
assert.equal(youngLoad.strength.rpeCap,6);

const experienced=recommendedTiers({athlete:{date_of_birth:'2004-01-01'}},{dateOfBirth:'2004-01-01',trainingAge:5,lifting:2,continuity:3,speedExposure:3,recentRace:1,prs:[{event:'100m',time_seconds:10.4,timing_method:'fat',mark_type:'race_pr'}]});
assert.equal(experienced.trackTier,'performance');
assert.equal(experienced.strengthTier,'performance');

const eliteYouth=recommendedTiers({athlete:{date_of_birth:'2010-10-01'}},{dateOfBirth:'2010-10-01',trainingAge:3,lifting:1,continuity:2,speedExposure:2,recentRace:1,prs:[{event:'100m',time_seconds:10.1,timing_method:'fat',mark_type:'race_pr'}]});
assert.equal(eliteYouth.trackTier,'performance');
assert.equal(eliteYouth.strengthTier,'development');
const experiencedLoad=developmentalLoadProfile({dateOfBirth:'2004-01-01',trainingYears:5,trackTier:experienced.trackTier,strengthTier:experienced.strengthTier});
assert.equal(experiencedLoad.track.volumeFactor,1);
assert.equal(experiencedLoad.strength.rpeCap,8);


assert.equal(coachSeasonMode('core','coach'),'none');
assert.equal(coachSeasonMode('intelligence','coach'),'insights');
assert.equal(coachSeasonMode('mw_sprint_performance','coach'),'engine');
assert.equal(coachSeasonMode(null,'founder_owner'),'engine');
assert.equal(coachSeasonCapabilities('intelligence','coach').season_intelligence_engine,false);
assert.equal(coachSeasonCapabilities('intelligence','coach').season_intelligence_insights,true);
assert.equal(coachSeasonCapabilities('mw_sprint_performance','coach').season_intelligence_engine,true);
assert.equal(athleteSeasonEngineEnabled({mw_training_system:true,smart_entry:true}),true);
assert.equal(athleteSeasonEngineEnabled({mw_training_system:false,smart_entry:false}),false);

console.log('MW Season Intelligence entitlement boundaries passed');


const oneMiss=adaptationRecommendation({phaseCode:'competition',daysToPrimaryPeak:21,missedSessions7d:1,nextMeetPriority:'C'});
assert.equal(oneMiss.action,'continue_no_makeup');
assert.equal(oneMiss.taper,'none');

const peakMiss=adaptationRecommendation({phaseCode:'peak',daysToPrimaryPeak:5,missedSessions7d:2,nextMeetPriority:'A',nextMeetIsPrimary:true});
assert.equal(peakMiss.action,'protect_peak');
assert.equal(peakMiss.loadAdjustment,'reduce_low_priority_volume');
assert.equal(peakMiss.taper,'primary_peak');

const qualifier=adaptationRecommendation({phaseCode:'competition',daysToPrimaryPeak:28,nextMeetPriority:'A',nextMeetIsPrimary:false});
assert.equal(qualifier.taper,'qualifier_freshness');

const youthDisruption=adaptationRecommendation({phaseCode:'pre_competition',daysToPrimaryPeak:35,missedSessions7d:2,ageBand:'mid_adolescent',trainingTier:'foundation'});
assert.equal(youthDisruption.coachReview,true);

console.log('MW Season Intelligence adaptation guardrails passed');


const athleteHtml=fs.readFileSync('athlete/index.html','utf8');
assert(
  athleteHtml.indexOf('let mwSeasonCalendar=null;') < athleteHtml.indexOf('function activeSeasonPlanId()'),
  'mwSeasonCalendar must be initialized before completion/practice helpers use it'
);
const fridayHotfix=fs.readFileSync('supabase/migrations/20260925_v3_friday_workout_status_hotfix.sql','utf8');
assert(fridayHotfix.includes('p_program_day > 5'),'Friday program_day 5 must be accepted by workout status RPC');
console.log('MW V3 Friday interaction hotfix guards passed');


const {buildPersonalPerformancePlan}=require('./server/lib/mw-season-intelligence');
const personal=buildPersonalPerformancePlan({startDate:'2026-10-19'});
assert.equal(personal.seasonLengthWeeks,41);
assert.equal(personal.primaryPeakDate,null);
assert.equal(personal.seasonStartDate,'2026-10-19');
assert.equal(personal.seasonEndDate,'2027-08-01');
assert.equal(Object.keys(personal.sourceWeekMap).length,41);
assert.equal(personal.trackAndStrengthSynchronized,true);
for(let week=1;week<=41;week++)assert.equal(personal.sourceWeekMap[String(week)].sourceWeek,week);
assert.equal(personal.phasePlan.foundation.count,10);
assert.equal(personal.phasePlan.pre_competition.count,10);
assert.equal(personal.phasePlan.competition.count,12);
assert.equal(personal.phasePlan.peak.count,9);
assert.throws(()=>buildPersonalPerformancePlan({startDate:'invalid'}));
console.log('MW Personal Performance 41-week continuity tests passed');
