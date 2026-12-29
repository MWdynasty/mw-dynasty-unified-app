const {getAccountContext,SUPABASE_URL,SUPABASE_KEY}=require('../lib/mw-auth');
const {programWeek,PROGRAM_VERSION,normalizeTier,normalizeEventGroup}=require('../lib/mw-program-service');
const {reconcileSeasonPlan,positionForPlan,uiPhaseForCode}=require('../lib/mw-season-intelligence');
const {developmentalLoadProfile}=require('../lib/mw-developmental-load');
const {resolveAuthoritativeState}=require('../lib/mw-authoritative-state');
const {loadPerformanceContext,evaluatePerformance}=require('../lib/mw-performance-intelligence');
const {applyAdaptivePrescription}=require('../lib/mw-adaptive-prescription');

function clampWeek(v){const n=Number(v);return Number.isFinite(n)?Math.max(1,Math.min(41,Math.trunc(n))):1}
function planMap(plan){
  if(!plan)return {};
  try{return typeof plan.source_week_map==='string'?JSON.parse(plan.source_week_map||'{}'):(plan.source_week_map||{})}catch{return {}}
}
function phaseLabel(code){return code==='foundation'?'Foundation':code==='pre_competition'?'Pre-Competition':code==='competition'?'Competition':'Peak / Championship'}
function presentMappedProgram(item,{seasonWeek,sourceWeek,phaseCode}){
  if(!item)return item;
  return {
    ...item,
    masterSourceWeek:sourceWeek,
    masterPhase:item.phase,
    masterPhaseName:item.phaseName,
    week:seasonWeek,
    phase:uiPhaseForCode(phaseCode),
    phaseName:phaseLabel(phaseCode),
    seasonPhaseCode:phaseCode
  };
}
module.exports=async function handler(req,res){
  res.setHeader('Cache-Control','no-store, private');
  if(req.method!=='GET')return res.status(405).json({error:'GET only'});
  try{
    const c=await getAccountContext(req);
    if(c.profile?.role==='coach')return require('./coach/program')(req,res);
    const authority=await resolveAuthoritativeState(c,{timeZone:String(req.headers['x-mw-time-zone']||'').slice(0,80)||null});
    const week=req.query?.week==null?authority.week:clampWeek(req.query?.week);
    const role=String(c.profile?.role||'athlete');
    const privileged=['founder_owner','admin'].includes(role);
    const access=c.features?.access||{};
    if(!privileged && access.mw_training_system!==true){
      return res.status(403).json({
        error:'The complete MW Sprint Performance training system is not included with this sponsored-athlete access level. Open Training to view your coach-assigned program.',
        feature:'mw_training_system',
        accessMode:access.access_mode||'limited',
        upgradeRequired:true
      });
    }
    if(!privileged&&!c.programState?.onboarding_assessment_completed_at)return res.status(403).json({error:'Complete your Athlete Profile Assessment to receive your MW training assignment.',assessmentRequired:true});

    let plan=null,position=null,sourceWeek=week,phaseCode=null;
    const coachCalendar=authority.calendar?.calendarOwner==='coach';
    if(c.athlete&&c.token&&!coachCalendar){
      plan=await reconcileSeasonPlan(c.token);
      if(plan?.id){
        position=positionForPlan(plan);
        const map=planMap(plan),mapped=map[String(week)]||{};
        sourceWeek=clampWeek(mapped.sourceWeek||week);
        phaseCode=String(mapped.phase||position?.phaseCode||'foundation');
      }
    }

    const official=clampWeek(authority.week);
    if(!privileged && week>official)return res.status(403).json({error:`Week ${week} is locked. Your official MW week is ${official}.`,locked:true,officialWeek:official});

    const trackTier=normalizeTier(c.programState?.track_tier||c.athlete?.experience_level);
    const strengthTier=normalizeTier(c.programState?.strength_tier||c.athlete?.experience_level);
    const athleteEvents=[c.athlete?.primary_event,...(Array.isArray(c.athlete?.selected_events)?c.athlete.selected_events:[]),c.athlete?.primary_event,c.athlete?.secondary_event].filter(Boolean);
    const eventGroup=normalizeEventGroup(athleteEvents);
    const perfContext=await loadPerformanceContext(c);
    const performanceIntelligence=evaluatePerformance(perfContext,{
      coachManaged:/^coach_/i.test(String(access.access_mode||'')),officialWeek:authority.week,officialDay:authority.day
    });
    const elite=require('../lib/elite41-context');
    const context=await elite.contextFor(c,authority,week,plan,performanceIntelligence.status,req.headers["x-mw-time-zone"]);
    let {track,strength}=await elite.run(c,()=>programWeek(sourceWeek,trackTier,strengthTier,eventGroup,context));
    let adaptiveAdjustmentError=null,adaptiveAdjustment=null,adaptiveAdjustmentStatus='none';
    if(c.athlete&&c.token&&Number.isInteger(Number(authority.day))){
      try{
        const query=new URLSearchParams({select:'id,program_week,program_day,session_kind,approved_prescription,review_status,reviewed_at',athlete_id:`eq.${c.user.id}`,program_week:`eq.${week}`,program_day:`eq.${Number(authority.day)}`,review_status:'in.(approved,modified)',order:'reviewed_at.desc',limit:'5'});
        const response=await fetch(`${SUPABASE_URL}/rest/v1/mw_adaptive_workout_reviews?${query}`,{headers:{apikey:SUPABASE_KEY,Authorization:`Bearer ${c.token}`,'Content-Type':'application/json'}});
        if(!response.ok)throw new Error(`Adaptive review lookup failed (${response.status})`);
        const reviews=await response.json();
        for(const review of (Array.isArray(reviews)?reviews:[]).filter(r=>r.approved_prescription?.programVersion===PROGRAM_VERSION&&!context.meetDays.length&&!context.postMeet&&!context.nextMeet&&context.readiness==="ready")){
          const result=applyAdaptivePrescription(track,strength,review);
          if(result.applied){track=result.track;strength=result.strength;adaptiveAdjustment=result.applied;adaptiveAdjustmentStatus='applied';break}
        }
      }catch(e){adaptiveAdjustmentStatus='unavailable';adaptiveAdjustmentError='Review unavailable'}
    }
    const developmentalLoad=developmentalLoadProfile({
      dateOfBirth:c.athlete?.date_of_birth,
      trainingYears:c.athlete?.track_training_years,
      trackTier,
      strengthTier
    });
    if(track)track={...track,developmentalLoad};
    if(strength)strength={...strength,developmentalLoad};

    if(plan?.id&&!coachCalendar){
      track=presentMappedProgram(track,{seasonWeek:week,sourceWeek,phaseCode});
      strength=presentMappedProgram(strength,{seasonWeek:week,sourceWeek,phaseCode});
    }

    if(track)track={...track,adaptiveGuidance:performanceIntelligence.directive,performanceStatus:performanceIntelligence.status};
    if(strength)strength={...strength,adaptiveGuidance:performanceIntelligence.directive,performanceStatus:performanceIntelligence.status};

    return res.status(200).json({
      week,officialWeek:official,officialDay:Number(authority.day||1),
      trackTier,strengthTier,eventGroup,eventLabel:track.eventLabel,programVersion:PROGRAM_VERSION,
      developmentalLoad,
      seasonIntelligence:{authority:authority.authority,week:authority.week,day:authority.day,phase:authority.phase,sourceWeek:authority.sourceWeek,diverged:authority.diverged,storedWeek:authority.storedWeek,calendar:authority.calendar},
      performanceIntelligence,adaptiveAdjustment,adaptiveAdjustmentStatus,
      ...(adaptiveAdjustmentStatus==='unavailable'?{adaptiveAdjustmentError}:{}),
      seasonPlan:plan?.id?{
        id:plan.id,seasonType:plan.season_type,seasonLengthWeeks:Number(plan.season_length_weeks||0),
        phaseCode,peakDate:coachCalendar?(authority.calendar?.peakDate||null):plan.primary_peak_date,sourceProgramWeek:sourceWeek,
        calendarOwner:coachCalendar?'coach':'athlete'
      }:null,
      track,strength
    });
  }catch(e){return res.status(e.status||500).json({error:e.message||'MW program lookup failed'})}
};
