'use strict';
const {SUPABASE_URL,SUPABASE_KEY}=require('./mw-auth');
const {loadMaster,withMaster}=require('./elite41');
async function contextFor(c,authority,week,plan,readiness,timeZone){
  const context={readiness,marks:[],meetDays:[]};
  const id=c.athlete?.id;
  const dates=[plan?.first_meet_date,plan?.primary_peak_date,plan?.secondary_peak_date,authority.calendar?.peakDate];
  const start=plan?.season_start_date||authority.calendar?.startDate||c.programState?.start_date;
  const targetsForWeek=new Set();
  if(id){
    async function query(path){
      const response=await fetch(SUPABASE_URL+'/rest/v1/'+path+'&athlete_id=eq.'+encodeURIComponent(id),{
        headers:{apikey:SUPABASE_KEY,Authorization:'Bearer '+c.token},cache:'no-store'});
      if(!response.ok)throw Object.assign(Error('Unable to verify training context'),{status:503});
      return response.json();
    }
    const [marks,targets]=await Promise.all([
      query('athlete_prs?select=event,time_seconds,verified,approval_status&verified=eq.true&order=date_recorded.desc'),
      query('athlete_season_targets?select=target_date,status,coach_calendar_event_id'+(plan?.id?'&season_plan_id=eq.'+encodeURIComponent(plan.id):''))
    ]);
    context.marks=marks.filter(x=>x.verified===true&&!['pending','rejected'].includes(x.approval_status)&&/^\d+\s*m?$/i.test(x.event))
      .map(x=>({verified:true,distance:parseInt(x.event,10),seconds:Number(x.time_seconds),start:'standard'}));
    for(const t of targets)if(!['cancelled','canceled'].includes(t.status)){dates.push(t.target_date);targetsForWeek.add(t.coach_calendar_event_id);}
  }
  if(start){
    const anchor=new Date(String(start).slice(0,10)+'T00:00:00Z');
    const monday=+anchor+((week-1)*7-(anchor.getUTCDay()+6)%7)*86400000;
    const coach=authority.calendar?.coachUserId;
    if(coach){
      const response=await fetch(SUPABASE_URL+'/rest/v1/coach_calendar_events?select=id,starts_at,ends_at,group_id&event_type=eq.meet&coach_user_id=eq.'+encodeURIComponent(coach),{
        headers:{apikey:SUPABASE_KEY,Authorization:'Bearer '+c.token},cache:'no-store'});
      if(!response.ok)throw Object.assign(Error('Unable to verify meet schedule'),{status:503});
      const local=new Intl.DateTimeFormat('sv-SE',{timeZone:timeZone||'UTC',year:'numeric',month:'2-digit',day:'2-digit'});
      for(const meet of await response.json()){
        if(meet.group_id&&!targetsForWeek.has(meet.id))continue;
        const from=Date.parse(local.format(new Date(meet.starts_at)));
        const to=Date.parse(local.format(new Date(meet.ends_at||meet.starts_at)));
        for(let t=Math.max(from,monday-2*86400000);t<=Math.min(to,monday+8*86400000);t+=86400000)dates.push(new Date(t).toISOString());
      }
    }
    for(const date of dates.filter(Boolean)){
      const day=1+(Date.parse(String(date).slice(0,10))-monday)/86400000;
      if(day>=1&&day<=7&&!context.meetDays.includes(day))context.meetDays.push(day);
      if(day===8||day===9)context.nextMeet=Math.min(context.nextMeet||Infinity,day);
      if(day===0||day===-1)context.postMeet=true;
    }
  }
  return context;
}
async function run(c,fn){return withMaster(await loadMaster(c.token),fn)}
module.exports={contextFor,run};
