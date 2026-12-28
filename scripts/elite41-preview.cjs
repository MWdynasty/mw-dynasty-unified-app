'use strict';
const fs=require('node:fs'),path=require('node:path');
const env=process.env;
if(env.VERCEL_ENV!=='preview'||env.VERCEL_GIT_COMMIT_REF!=='migration/elite41')process.exit(0);
const url=env.SUPABASE_URL,key=env.SUPABASE_PUBLISHABLE_KEY;
if(url!=='https://uuggbmccnyswiwkjgydo.supabase.co'||!/^sb_publishable_[\w-]+$/.test(key)||!env.MW_ELITE41_READ_KEY)throw Error('Incomplete preview binding');
const prod='keqgunlfwhjgcsurynef';
let count=0;
function visit(dir){
  for(const f of fs.readdirSync(dir,{withFileTypes:true})){
    if(f.isSymbolicLink()||f.name.startsWith('.')||f.name==='node_modules')continue;
    const file=path.join(dir,f.name);
    if(f.isDirectory())visit(file);
    else if(/\.(html|js)$/.test(file)){
      const raw=fs.readFileSync(file,'utf8');
      if(!raw.includes(prod))continue;
      const next=raw.replaceAll(prod,new URL(url).hostname.split('.')[0]).replace(/sb_publishable_[\w-]+/g,key);
      fs.writeFileSync(file,next);
      count++;
    }
  }
}
visit('.');
if(!count)throw Error('No preview bindings found');
console.log('Elite 41 preview bindings applied to '+count+' files');
