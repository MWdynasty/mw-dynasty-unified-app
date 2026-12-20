// Coaching review signals. Compare only approved results in the same event and timing method.
module.exports=function outlook(a,checks,completed,observation,now=Date.now()){
 const recent=(date,days)=>{const age=now-Date.parse(date);return age>=0&&age<=days*86400000};
 const series=a.sprint.event_progression||[];
 const races=series.flatMap(s=>s.points.filter(p=>recent(p.date,90)&&/meet|time[ _-]?trial|competition/i.test(p.mark_type||'')).map(p=>s.event+' '+p.value+'s · '+p.date)).sort((a,b)=>b.slice(-10).localeCompare(a.slice(-10)));
 const pairs=series.filter(s=>s.timing_method!=='unspecified'&&s.points.length>=2&&recent(s.latest.date,42)&&recent(s.points.at(-2).date,42)&&s.points.at(-2).date<s.latest.date);
 function direction(values,up,down){
  if(!values.length)return 'Unknown';
  const signs=new Set(values.map(Math.sign));
  return signs.size>1?'Mixed':values[0]>0?up:values[0]<0?down:'Stable';
 }
 const speed=direction(pairs.map(s=>s.latest.value-s.points.at(-2).value),'Slower','Faster');
 const strength=direction(Object.values(a.strength.max_progression?.changes||{}).map(v=>v?.delta).filter(Number.isFinite),'Up','Down');
 const latest=a.sprint.latest;
 const pace=recent(latest?.recorded_at||latest?.completed_at,14)?latest:null;
 const sessions=completed.filter(c=>c.athlete_id===a.athlete_id&&recent(c.completed_at,7)).length;
 const assigned=checks.filter(c=>c.athlete_id===a.athlete_id&&c.required&&['completed','missing'].includes(c.status));
 const missing=assigned.filter(c=>c.status==='missing').length;
 const response=a.strength.response_history?.filter(x=>recent(x.completed_at,14)).length>=2?a.strength.response_trend:'insufficient_data';
 const signals=observation?[]:a.flags.filter(f=>['attention','watch'].includes(f.level));
 const reasons=signals.map(f=>f.message);
 if(!observation&&missing)reasons.push(missing+' required benchmark(s) missing');
 if(!observation&&speed==='Slower')reasons.push('Latest comparable sprint was slower');
 const stable=response==='stable'&&pace?.flag==='ontrack';
 const status=observation?'Observing':signals.some(f=>f.level==='attention')?'Needs Attention':reasons.length?'Watch':stable&&['Faster','Stable'].includes(speed)&&sessions&&assigned.length?'On Track':'Unknown';
 const ready=status==='On Track'?(speed==='Faster'?'On Track':'Building'):status;
 return {status,ready,speed,strength,sessions,missing,bench:missing?missing+' missing':assigned.length?assigned.length+' completed':'No required results recorded',
 pace:Number.isFinite(pace?.execution_score_pct)?pace.execution_score_pct:null,response:response==='stable'?'Stable':['watch','review'].includes(response)?'Review':'Unknown',
 race:races[0],reason:reasons.join(' · ')||(status==='On Track'?'Recent pace on target with stable strength response and comparable sprint marks.':observation?'Benchmarks are not configured.':'Need '+[!pairs.length&&'comparable sprint marks',!sessions&&'recent completion',!assigned.length&&'required benchmark results',!stable&&'on-target pace and stable strength response'].filter(Boolean).join(', '))};
}