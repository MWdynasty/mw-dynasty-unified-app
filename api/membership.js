'use strict';
// Keep existing membership links working while the public experiences have their own URLs.
module.exports=async function membership(req,res){
 const role=String(req.query?.role||'').toLowerCase()==='coach'?'coach':'athlete';
 const native=/MWDynasty-iOS\//i.test(String(req.headers?.['user-agent']||''));
 res.statusCode=302;res.setHeader('Cache-Control','no-store, max-age=0');
 res.setHeader('Location',native?`https://app.mwdynasty.com/${role}/`:`https://mwdynasty.com/${role==='coach'?'coaches':'athletes'}`);
 res.end();
};
