const fs=require('fs');
const pages=[
  'index.html','athlete/index.html','athlete/companion.html','coach/index.html',
  'founder/index.html','marketing/athlete.html','marketing/coach.html'
];
for(const file of pages){
  const html=fs.readFileSync(file,'utf8');
  if(!html.includes('/assets/mw-premium-modernization.css')) throw new Error('Missing premium layer: '+file);
}
const css=fs.readFileSync('assets/mw-premium-modernization.css','utf8');
for(const token of ['--mw-obsidian','--mw-gold','prefers-reduced-motion','@media(max-width:760px)']){
  if(!css.includes(token)) throw new Error('Missing design-system token: '+token);
}
console.log('Premium visual modernization coverage passed:', pages.length, 'surfaces');
