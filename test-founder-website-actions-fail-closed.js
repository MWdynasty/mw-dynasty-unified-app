const assert=require('node:assert/strict');
const Module=require('node:module');

const apiPath=require.resolve('./server/api/founder');
const originalLoad=Module._load;
const originalFetch=global.fetch;
let requestCount=0;
Module._load=function(request,parent,isMain){
  if(parent?.filename===apiPath&&request==='../lib/mw-auth')return {SUPABASE_URL:'https://unit.test',SUPABASE_KEY:'test'};
  if(parent?.filename===apiPath&&request==='../lib/founder-auth')return {founderAuth:async()=>({token:'founder',user:{id:'founder-test'},profile:{user_id:'founder-test'}})};
  return originalLoad.call(this,request,parent,isMain);
};
global.fetch=async()=>{requestCount++;throw new Error('External side effect must not be attempted.')};

const handler=require('./server/api/founder');
function response(){return {statusCode:200,headers:{},setHeader(k,v){this.headers[k]=v},status(code){this.statusCode=code;return this},json(body){this.body=body;return this}}}

(async()=>{
  try{
    for(const decision of ['approve_build','retry_build','approve_publish']){
      const res=response();
      await handler({method:'POST',query:{},headers:{},body:{action:'review_website_project',id:'project-test',decision}},res);
      assert.equal(res.statusCode,501,`${decision} must report an unconnected capability`);
      assert.match(res.body.error,/not connected/i);
    }
    assert.equal(requestCount,0,'No project state or external deployment may be changed without a connected worker.');
    console.log('PASS: Website Studio build, retry, and publish controls fail closed until their execution integrations are connected.');
  }finally{
    Module._load=originalLoad;
    global.fetch=originalFetch;
    delete require.cache[apiPath];
  }
})().catch(error=>{console.error(error);process.exitCode=1});
