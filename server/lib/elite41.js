'use strict';
const digest='191d17ae198659cc08b11408d37aaa74abbfda50e6b24e516273a243c0cddc3b';
const state=require('node:async_hooks').AsyncLocalStorage;
const storage=new state();
function withMaster(source,fn){
  if(source?.digest!==digest||source.days?.length!==287)throw Error('Master unavailable');
  return storage.run(source,fn);
}
async function loadMaster(token){
  const {SUPABASE_URL,SUPABASE_KEY}=require('./mw-auth');
  const key=process.env.MW_ELITE41_READ_KEY;
  if(!token||!key)throw Object.assign(Error('Program unavailable'),{status:503});
  const response=await fetch(SUPABASE_URL+'/rest/v1/mw_velocity_master?select=payload&digest=eq.'+digest,{
    headers:{apikey:SUPABASE_KEY,Authorization:'Bearer '+token,'x-mw-program-key':key},cache:'no-store',redirect:'error'});
  const rows=response.ok?await response.json():[];
  if(rows.length!==1||rows[0].payload?.digest!==digest)throw Object.assign(Error('Master unavailable'),{status:503});
  return rows[0].payload;
}
const PROGRAM_VERSION='mw-elite41-'+digest.slice(0,12)+'-r1';
const TIERS={
  foundation:{label:'Developing',volumeFactor:.6,rpeCap:6,recoveryFactor:1.2,distanceFactor:1},
  development:{label:'Trained',volumeFactor:.8,rpeCap:7,recoveryFactor:1.1,distanceFactor:1},
  performance:{label:'Elite',volumeFactor:1,rpeCap:8,recoveryFactor:1,distanceFactor:1}
};
function normalizeTier(x){
  x=String(x).trim().toLowerCase();
  if(['elite','advanced','performance','professional','pro'].includes(x))return 'performance';
  if(['trained','intermediate','development'].includes(x))return 'development';
  return 'foundation';
}
function normalizeEventGroup(x){
  for(const s of [x].flat()){
    const m=String(s).match(/^(100|200|400)(?:\s*m)?$/i);
    if(m)return m[1];
  }
  return '100_200';
}
function phaseFromWeek(w){return w<=10?1:w<=20?2:w<=32?3:4}
function pace(seconds,pct){
  if(!(Number.isFinite(seconds)&&seconds>0&&Number.isFinite(pct)&&pct>0&&pct<=100))return null;
  return Math.round(seconds*10000/pct)/100;
}
function target(work,marks=[]){
  const m=work.match(/^\d+x(\d+)m(?: blocks)? @(\d+)(?:[–-](\d+))?%/);
  if(!m)return null;
  const mark=marks.find(x=>x.verified===true&&x.distance===+m[1]&&x.start===(work.includes('blocks')?'blocks':'standard'));
  if(!mark||!pace(mark.seconds,+m[2]))return null;
  return {distance:+m[1],fast:pace(mark.seconds,+(m[3]||m[2])),slow:pace(mark.seconds,+m[2])};
}
const cues=['Project from the blocks','Rise progressively','Stay relaxed at speed','Run through the bend','Maintain posture under fatigue'];
function strengthEntries(lift,guide){
  const [main,...other]=lift.split(/\.\s+(?=Between sets:|Superset:|Core:|Rest:)/i);
  const entries=main.split(/;\s*/).map(part=>{
    const match=part.match(/^(.*?)\s+(\d+x.+)$/);
    return match?[match[1],match[2]]:['Instructions',part];
  });
  for(const note of other){
    const split=note.indexOf(':');
    entries.push(split<0?['Instructions',note]:[note.slice(0,split),note.slice(split+1).trim()]);
  }
  return [...entries,['Loading',guide]];
}
function programWeek(week,trackTier,strengthTier,eventGroup,context={}){
  const w=Number(week);
  if(!Number.isInteger(w)||w<1||w>41)throw new RangeError('Invalid master week');
  const tt=normalizeTier(trackTier),st=normalizeTier(strengthTier),event=normalizeEventGroup(eventGroup);
  const phase=phaseFromWeek(w),late=w>=21;
  const source=storage.getStore();
  if(!source)throw Error("Missing program context");
  const days=source.days.filter(r=>r[0]===w).map(([,,d,p,t,g])=>[d,p,t,g].map(i=>source.dict[i]));
  if(days.length!==7)throw Error('Incomplete master calendar');
  const meets=context.meetDays||[];
  if(!Array.isArray(meets)||meets.some(d=>!Number.isInteger(d)||d<1||d>7))throw Error('Invalid meet days');
  const first=Math.min(context.nextMeet||Infinity,...meets),last=Math.max(...meets);
  const red=context.pain||['red','coach_review'].includes(context.readiness);
  const yellow=['yellow','monitor'].includes(context.readiness);
  const taper=w>=38?[.85,.7,.55,.4][w-38]:1;
  const liftMap=late||meets.length?{2:1,4:4}:{1:1,3:3,5:4};
  const sections=[],sessions=[];
  for(let i=0;i<7;i++){
    const d=i+1,[name,phaseName,track,gym]=days[i];
    let work=track,core=gym,slot=liftMap[d];
    if(slot!==d&&[1,3,4].includes(d))core='Dead bug 2x6/side. Rest 45 sec.';
    if(d===2)work=work.replace(/Hurdle mobility.*$/,late?'4x60m relaxed buildups, 60 sec rest.':'Hurdle mobility and 6x100m relaxed strides, 60 sec rest.');
    if(d===7)work=late?'20 min easy recovery or rest after competition.':'1–2 miles conversational cross-country.';
    if(d===5)work=late?'Easy mobility 10 min.':'Tendon circuit and med-ball throws 2x3. Rest 90 sec.';
    const technical=event==='400'?'400m rhythm':event==='200'?'Curve exit':'Projection and relaxation';
    const quality=d===1||d===2||d===4;
    const groupFactor=d===1?(event==='400'?.85:1):(event==='400'?1:event==='200'?.9:.8);
    const factor=TIERS[tt].volumeFactor*groupFactor*taper*(yellow?.8:1);
    if(quality){
      const parts=work.split('. Rest:');
      parts[0]=parts[0].replace(/(\d+)(?=x| sets:)/g,n=>String(Math.max(1,Math.round(+n*factor))));
      work=parts.join('. Rest:');
      if((/600-400|450m|broken|split/i.test(track))&&(tt!=='performance'||yellow||taper<1)){
        work='Controlled rhythm 2x100m @65%. Rest: 2 min between reps.';
      }
      if(tt==='foundation'&&/(?:350|360|400|450|500|600)m/.test(work))work='2x150m @65%. Rest: 2 min between reps.';
      if(tt==='foundation'||yellow||w>=38)work=work.split('Plyometric contrast')[0].split('Hurdle mobility')[0].split('4x60m relaxed')[0];
    }
    if(!late&&!meets.length&&d===3)work=work.replace(/8x100m/,Math.max(1,Math.round(8*factor))+'x100m');
    if((late||meets.length)&&d===3){
      work='Recovery: 15 min easy walk and mobility.';
      core='Breathing + dead bug 2x6/side. Rest 45 sec.';
    }
    if(meets.length&&d<first-2&&quality&&!red&&!yellow)work='2x30m relaxed starts @85%. Rest: 4 min.';
    if(d>=first-2||red||context.postMeet&&d<=2){
      slot=null;
      core='No loading. Breathing only.';
      work=red?'Hold training and competition pending review.':meets.includes(d)?'Competition rounds. Re-warm, refuel and recover between rounds.':
        d===first-1&&d!==3&&!yellow&&!(context.postMeet&&d<=2)?'Primer: 2x20m relaxed starts. Rest: 3 min.':
        context.postMeet&&d<=2||d>last?'Post-meet rest.':'Rest and mobility only.';
    }
    if(slot){
      const base=days[slot-1][3];
      const loadIndex=['foundation','development','performance'].indexOf(st);
      const deload=[4,8,10,12,16,20,24,28,32,36].includes(w);
      const light=yellow||deload||meets.length||w>=38;
      const percent=st==='foundation'?null:([60,65,60,50][phase-1]+(loadIndex-1)*5+(w%3)*2-(light?10:0));
      const cap=light?2:[2,3,5][loadIndex];
      const rpe=TIERS[st].rpeCap-(light?1:0);
      let lift=base.replace(/\b(\d+)x/g,(_,n)=>Math.min(+n,cap)+'x');
      if(st==='foundation')lift='PVC hinge and shrug 2x3; bodyweight squat 2x5. Between sets: glute bridge 2x6. Core: dead bug 2x6/side. Rest: 2 min primary, 60 sec accessory.';
      else if(light)lift='Technique pull 2x2; between sets: easy hip lock 2x10 sec/side. Core: plank 2x20 sec. Rest: 3 min primary, 60 sec accessory.';
      const guide=(percent?'Primary only: '+percent+'% of verified same-lift max if available. Otherwise use RPE. ':'Technique only. ' )+'RPE ceiling '+rpe+'. Fast, supervised reps. Stop on technique loss.';
      sections.push({day:d,title:name.slice(0,3).toUpperCase()+' - Strength',entries:strengthEntries(lift,guide),percent,rpe});
      core='Core included in strength session.';
    }
    sessions.push({day:d,warmup:d>5||red||d>=first-2||late&&d===3?'Follow recovery or meet protocol':d===3?'Big Warm-Up':'Competition Warm-Up',title:name,role:name,focus:technical+' / '+cues[(w-1)%5],work,prescribedWork:work,
      target:target(work,context.marks),recovery:core,eventGroup:event,tier:tt});
  }
  const common={week:w,phase,phaseName:days[0][1],programVersion:PROGRAM_VERSION};
  return {track:{...common,tier:tt,tierLabel:TIERS[tt].label,eventGroup:event,eventLabel:event==='100_200'?'100m / 200m':event+'m',objective:source.notes[w-1].join(' '),sessions},
    strength:{...common,tier:st,tierLabel:TIERS[st].label,sections,title:'Week '+w+' strength',coachNote:'Track first. No make-up lifts.'}};
}
module.exports={loadMaster,withMaster,programWeek,normalizeEventGroup,normalizeTier,TIERS,PROGRAM_VERSION,phaseFromWeek,pace,target,
  compactTrack:(w,t,e,c)=>programWeek(w,t,t,e,c).track,
  compactStrength:(w,t,c)=>programWeek(w,t,t,null,c).strength};
