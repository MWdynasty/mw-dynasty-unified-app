const fs=require('fs');
const athlete=fs.readFileSync('athlete/index.html','utf8');
const css=fs.readFileSync('assets/mw-premium-visible-v1.css','utf8');
for(const token of ['mwPerformanceCommand','mwProgressionCard','mwTodayPanel','mwPerformanceHero']){
 if(!athlete.includes(token)&&!css.includes(token)) throw new Error('Missing real command-center token: '+token);
}
for(const id of ['homeName','homeWeek','homeDone','homePct','homeProgressBar']) if(!athlete.includes('id="'+id+'"')) throw new Error('Existing binding removed: '+id);
console.log('Real athlete command-center structure passed');
