'use strict';
// Explicit quantities only; review before saving.
function normalizeSpokenQuantities(text){
 const digits=['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen'],tens={twenty:20,thirty:30,forty:40,fifty:50,sixty:60,seventy:70,eighty:80,ninety:90};
 const words=[...digits,...Object.keys(tens),'hundred','point'];
 const group=new RegExp('\\b(?:'+words.join('|')+')(?:[ -]+(?:'+words.join('|')+'))*\\b','gi');
 return text.replace(group,phrase=>{let total=0,decimal=null;for(const token of phrase.toLowerCase().split(/[ -]+/)){const d=digits.indexOf(token);if(decimal!==null){if(d<0||d>9)return phrase;decimal+=d;}else if(token==='point')decimal='';else if(token==='hundred')total=(total||1)*100;else total+=d<0?tens[token]:d;}return String(total)+(decimal?'.'+decimal:'');});
}
function extractWorkout(description) {
 const text=normalizeSpokenQuantities(description).replace(/×/g,'x').replace(/\b(?:pounds?|lbs)\b/gi,'lb').replace(/\b(?:kilograms?|kgs)\b/gi,'kg');
 const reps=[],sets=[];
 const distances=[...text.matchAll(/\b(?:(\d+)\s*(?:x|by)\s*|(\d+)\s+(?:sets?\s+of\s+|(?:reps?|repetitions?|intervals?|sprints?)\s+(?:of\s+)?)?)?(\d+(?:\.\d+)?)\s*[- ]?\s*(kilometers?|kilometres?|km|meters?|metres?|m|yards?|yds?|miles?|mi)\b/gi)];
 for(const [i,m] of distances.entries()){
  const count=Number(m[1]||m[2]||1),unit=m[4].toLowerCase();
  if(count<1||count+reps.length>200)throw Error('Use up to 200 repetitions per workout.');
  const distance=Number(m[3])*(/^(km|kilo)/.test(unit)?1000:/^(yd|yard)/.test(unit)?0.9144:/^(mi|mile)/.test(unit)?1609.344:1);
  const tail=text.slice(m.index+m[0].length,distances[i+1]?.index).split(/;|\n|\.(?!\d)/)[0];
  const rest=tail.match(/\b(\d+(?:\.\d+)?)\s*[- ]?\s*(seconds?|secs?|s|minutes?|mins?)\s+(?:of\s+)?(?:rest|recovery)\b/i);
  const recovery=rest?Number(rest[1])*(/^min/i.test(rest[2])?60:1):null;
  const timed=tail.match(/^\s*(?:(?:sprints?|runs?|reps?|repetitions?|intervals?)\s+)?(?:(?:and\s+)?(?:I\s+)?ran|in|at|times?\s+(?:were|was))\s+(\d+(?:\.\d+)?(?:(?:\s*,\s*(?:and\s+)?|\s+and\s+|\s*&\s*|\s+)\d+(?:\.\d+)?)*)(?:\s*(?:seconds?|secs?|s)\b|(?=\s+with\b))/i);
  const times=timed?timed[1].match(/\d+(?:\.\d+)?/g).map(Number):[];
  const shared=times.length===1&&(count===1||!!m[1]||/\b(?:each|every)\b/i.test(tail));
  for(let j=0;j<count;j++)reps.push({distance_m:Math.round(distance*1000)/1000,time_seconds:shared?times[0]:times.length<=count?(times[j]??null):null,recovery_seconds:recovery,timing_method:'unknown',intent:'unknown'});
 }
 const seen=[];
 const patterns=[
 /\b(\d+)\s+sets?\s+of\s+(\d+)\s+(?:reps?\s+of\s+)?([a-z][a-z -]{0,60}?)\s+(?:at|with)\s+(\d+(?:\.\d+)?)\s*(kg|lb)\b/gi,
 /(?:^|[;.\n]|\band\s+|\balso\s+)(?:\s*(?:i\s+)?(?:did|completed|performed|lifted)\s+)?\s*([a-z][a-z -]{0,60}?)\s+(\d+)\s*(?:x|by|sets?\s+of)\s*(\d+)\s+(?:reps?\s+)?(?:at\s+)?(\d+(?:\.\d+)?)\s*(kg|lb)\b/gi
 ];
 for(const [p,pattern] of patterns.entries())for(const m of text.matchAll(pattern)){
  if(seen.some(([a,b])=>m.index<b&&m.index+m[0].length>a))continue;
  seen.push([m.index,m.index+m[0].length]);
  const [count,repeat,exercise]=p===0?[+m[1],+m[2],m[3]]:[+m[2],+m[3],m[1]];
  if(count<1||count+sets.length>200)throw Error('Use up to 200 sets per workout.');
  for(let j=0;j<count;j++)sets.push({exercise:exercise.trim(),reps:repeat,weight:+m[4],unit:m[5].toLowerCase()});
 }
 return {category:reps.length?(sets.length?'combined':'track'):(sets.length?'strength':/\b(?:recovery day|recovery session|rest day)\b/i.test(text)?'recovery':'other'),reps,sets};
}
if(typeof module!=='undefined')module.exports={extractWorkout};
