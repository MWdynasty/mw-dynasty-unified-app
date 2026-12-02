const {companionPreview,companionEnabled} = require('../lib/mw-companion-runtime');
module.exports = (req,res) => {
  res.setHeader('Content-Type','application/javascript');
  res.setHeader('Cache-Control','private, no-store');
  const {SUPABASE_URL,SUPABASE_KEY}=require('../lib/mw-auth');
  const config=companionPreview?{MW_COMPANION_PREVIEW:true,MW_SUPABASE_URL:SUPABASE_URL,MW_SUPABASE_KEY:SUPABASE_KEY}:{MW_COMPANION_PREVIEW:false};
  config.MW_COMPANION_ENABLED=companionEnabled;
  res.status(200).send('Object.assign(window,'+JSON.stringify(config)+');');
};
