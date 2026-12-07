'use strict';
// Extract only explicit quantities. The athlete retains the complete description
// and reviews every detected entry before any request leaves the dashboard.
const spokenDigits=['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen'];
const tens={twenty:20,thirty:30,forty:40,fifty:50,sixty:60,seventy:70,eighty:80,ninety:90};
function normalizeSpokenQuantities(text) {
  const words=[...spokenDigits,...Object.keys(tens),'hundred','point'];
  const group=new RegExp('\\b(?:'+words.join('|')+')(?:[ -]+(?:'+words.join('|')+'))*\\b','gi');
  return text.replace(group,phrase=>{
    const tokens=phrase.toLowerCase().split(/[ -]+/);
    let total=0,decimal=null;
    for(const token of tokens){
      const digit=spokenDigits.indexOf(token);
      if(decimal!==null){if(digit<0||digit>9)return phrase;decimal+=digit;}
      else if(token==='point'){decimal='';}
      else if(token==='hundred'){total=(total||1)*100;}
      else total+=digit<0?tens[token]:digit;
    }
    return String(total)+(decimal?'.'+decimal:'');
  });
}
function extractWorkout(description) {
  const text=normalizeSpokenQuantities(description).replace(/×/g,'x')
    .replace(/(\d)\s*sets? of\s*(\d+)/gi,'$1 x $2')
    .replace(/(\d)x(?=\d)/gi,'$1 x ')
    .replace(/\bpounds?\b/gi,'lb').replace(/\bkilograms?\b/gi,'kg');
  const reps=[], sets=[];
  const distances=Array.from(text.matchAll(/(?:\b(\d+)\s*(?:x|by)\s*)?(?:\b(\d+)\s*(?:x|by)\s*)?\b(\d+(?:\.\d+)?)\s*(?:meters?|metres?|m)\b/gi));
  for(const [index,match] of distances.entries()){
    const count=Number(match[1]||1)*Number(match[2]||1);
    if(count<1||count+reps.length>200)throw Error('Use up to 200 repetitions per workout.');
    const tail=text.slice(match.index+match[0].length,distances[index+1]?.index).split(/[;\n]/)[0];
    const rest=tail.match(/\b(\d+(?:\.\d+)?)\s*[- ]?\s*(seconds?|secs?|minutes?|mins?)\s+(?:of\s+)?(?:rest|recovery)\b/i);
    const recovery=rest?Number(rest[1])*(/^min/i.test(rest[2])?60:1):null;
    const beforeRest=tail.slice(0,rest?rest.index:tail.length);
    const timed=beforeRest.match(/\b(?:(?:and\s+)?(?:I\s+)?ran|in|at|times?\s+(?:were|was))\s+((?:\d+(?:\.\d+)?(?:\s*(?:,|and|&)\s*|\s+|$))+)/i);
    const times=timed?timed[1].match(/\d+(?:\.\d+)?/g).map(Number):[];
    const shared=times.length===1 && (count===1 || /\b(?:each|every|in|at|all)\b/i.test(tail));
    for(let i=0;i<count;i++) reps.push({distance_m:Number(match[2]),time_seconds:shared?times[0]:times.length<=count?(times[i]??null):null,recovery_seconds:recovery,timing_method:'unknown',intent:'unknown'});
  }
  for(const match of text.matchAll(/(?:^|[;.\n])\s*([a-z][a-z -]{1,80}?)\s+(\d+)\s*(?:x|by)\s*(\d+)\s+(?:at\s+)?(\d+(?:\.\d+)?)\s*(kg|lb)s?\b/gi)){
    const count=Number(match[2]);
    if(count<1||count+sets.length>200)throw Error('Use up to 200 sets per workout.');
    for(let i=0;i<count;i++)sets.push({exercise:match[1].trim(),reps:Number(match[3]),weight:Number(match[4]),unit:match[5].toLowerCase()});
  }
  return {category:reps.length?(sets.length?'combined':'track'):(sets.length?'strength':'other'),reps,sets};
}
if(typeof module!=='undefined')module.exports={extractWorkout};
