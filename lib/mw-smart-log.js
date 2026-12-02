'use strict';
// Extract only explicit quantities. The athlete retains the complete description
// and reviews every detected entry before any request leaves the dashboard.
function extractWorkout(description) {
  const text=description.replace(/×/g,'x');
  const reps=[], sets=[];
  for(const match of text.matchAll(/(?:\b(\d+)\s*(?:x|by)\s*)?\b(\d+(?:\.\d+)?)\s*(?:meters?|metres?|m)\b(?:\s+(?:in|at)\s+(\d+(?:\.\d+)?)\s*(?:seconds?|sec|s)\b)?/gi)){
    const count=Number(match[1]||1);
    if(count<1||count+reps.length>200)throw Error('Use up to 200 repetitions per workout.');
    for(let i=0;i<count;i++) reps.push({distance_m:Number(match[2]),time_seconds:match[3]?Number(match[3]):null,timing_method:'unknown',intent:'unknown'});
  }
  for(const match of text.matchAll(/(?:^|[;.\n])\s*([a-z][a-z -]{1,80}?)\s+(\d+)\s*(?:x|by)\s*(\d+)\s+(?:at\s+)?(\d+(?:\.\d+)?)\s*(kg|lb)s?\b/gi)){
    const count=Number(match[2]);
    if(count<1||count+sets.length>200)throw Error('Use up to 200 sets per workout.');
    for(let i=0;i<count;i++)sets.push({exercise:match[1].trim(),reps:Number(match[3]),weight:Number(match[4]),unit:match[5].toLowerCase()});
  }
  return {category:reps.length?(sets.length?'combined':'track'):(sets.length?'strength':'other'),reps,sets};
}
if(typeof module!=='undefined')module.exports={extractWorkout};
