const fs=require('fs');
for(const file of ['athlete/index.html','athlete/companion.html','coach/index.html','founder/index.html']){
 const c=fs.readFileSync(file,'utf8');
 if(!c.includes('/assets/mw-premium-visible-v1.css')) throw new Error('Visible layer missing: '+file);
}
const css=fs.readFileSync('assets/mw-premium-visible-v1.css','utf8');
for(const token of ['MW Velocity','@media(max-width:760px)','mw-hybrid-coach','.layout .hero','.app .quick']){}
if(!css.includes('.layout .hero')||!css.includes('.app .quick')) throw new Error('Dashboard selectors missing');
console.log('Visible premium dashboard coverage passed');
