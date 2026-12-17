const {companionPreview,companionEnabled,stagingHost} = require('../lib/mw-companion-runtime');
module.exports = (req,res) => {
  res.setHeader('Content-Type','application/javascript');
  res.setHeader('Cache-Control','private, no-store');
  const {SUPABASE_URL,SUPABASE_KEY}=require('../lib/mw-auth');
  const config=companionPreview?{MW_COMPANION_PREVIEW:true,MW_SUPABASE_URL:SUPABASE_URL,MW_SUPABASE_KEY:SUPABASE_KEY}:{MW_COMPANION_PREVIEW:false};
  config.MW_COMPANION_ENABLED=companionEnabled;
  config.MW_EVOLVE_OBSERVER_PREVIEW=require('./evolve-observers').enabled();
  let script='Object.assign(window,'+JSON.stringify(config)+');';
  // Only the two staging branch aliases have a browser policy allowing staging sign-in.
  if(companionPreview && process.env.VERCEL_URL){
    const origin='https://'+stagingHost;
    script+='('+function useStagingAlias(deployment,origin){
      if(location.hostname!==deployment || !/^\/(athlete|coach|account)(\/|$)/.test(location.pathname))return;
      const next=new URL(origin);
      next.pathname=location.pathname;
      const params=new URLSearchParams(location.search);
      if(['code','token','token_hash','type'].some(key=>params.has(key)) || location.hash.includes('='))return;
      for(const [key,values] of Object.entries({home:['1'],history:['1'],companionView:['athlete','coach']})){
        if(values.includes(params.get(key)))next.searchParams.set(key,params.get(key));
      }
      if(['#home','#log','#progress','#profile','#coach'].includes(location.hash))next.hash=location.hash;
      location.replace(next.href);
    }.toString()+')('+JSON.stringify(process.env.VERCEL_URL)+','+JSON.stringify(origin)+');';
  }
  res.status(200).send(script);
};
