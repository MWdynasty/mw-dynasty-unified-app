const {companionPreview} = require('../lib/mw-companion-runtime');
module.exports = (req,res) => {
  res.setHeader('Content-Type','application/javascript');
  res.setHeader('Cache-Control','private, no-store');
  res.status(200).send('window.MW_COMPANION_PREVIEW=' + JSON.stringify(companionPreview) + ';');
};
