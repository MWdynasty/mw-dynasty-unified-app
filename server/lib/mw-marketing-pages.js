'use strict';
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'../../marketing');
const pages=new Map([
 ['accessibility','accessibility.html'],['accessibility.html','accessibility.html'],
 ['athletes','athlete.html'],['athletes.html','athlete.html'],['athlete-system','athlete.html'],['athlete','athlete.html'],['athlete.html','athlete.html'],['athlete-experience','athlete.html'],
 ['coaches','coach.html'],['coaches.html','coach.html'],['coach-system','coach.html'],['coach','coach.html'],['coach.html','coach.html'],['coach-experience','coach.html']
]);
const assets=new Set(['athlete.css','coach.css','athlete.js','coach.js','showcase.css','showcase.js','assets/athlete.jpg','assets/coach.jpg','assets/crest.png','assets/crest-full.webp','assets/cin-track.webp','assets/cin-strength.webp','assets/cin-pacing.webp','assets/cin-progress.webp','assets/cin-mus.webp','fonts/barlow-condensed-700.ttf','fonts/manrope-400.ttf','fonts/manrope-500.ttf','fonts/manrope-600.ttf','fonts/manrope-700.ttf','fonts/manrope-800.ttf']);
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'application/javascript; charset=utf-8','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.ttf':'font/ttf'};
function serveMarketing(req,res,requestPath){
 const clean=String(requestPath||'').replace(/^\/+|\/+$/g,'');
 const assetRequest=clean.startsWith('mw-site/');
 const asset=assetRequest?clean.slice('mw-site/'.length):'';
 const file=assetRequest?(assets.has(asset)?asset:null):pages.get(clean);
 if(!file&&!assetRequest)return false;
 if(!['GET','HEAD'].includes(req.method||'GET')){res.statusCode=405;res.setHeader('Allow','GET, HEAD');res.end();return true}
 if(!file){res.statusCode=404;res.setHeader('Content-Type','text/plain; charset=utf-8');res.end('Not found');return true}
 const body=fs.readFileSync(path.join(root,file));
 res.statusCode=200;res.setHeader('Content-Type',types[path.extname(file)]);
 res.setHeader('Cache-Control',assetRequest?'public, max-age=3600':'public, max-age=0, must-revalidate');
 res.setHeader('Content-Length',body.length);
 if(!assetRequest)res.setHeader('X-Robots-Tag','index, follow');
 res.end(req.method==='HEAD'?undefined:body);return true;
}
module.exports={serveMarketing};
