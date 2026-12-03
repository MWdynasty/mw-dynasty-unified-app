const assert=require('node:assert/strict');
const Module=require('node:module');

const apiPath=require.resolve('./server/api/founder');
const originalLoad=Module._load;
const originalFetch=global.fetch;
const envNames=[
  'VERCEL_ENV','VERCEL_GIT_COMMIT_REF','VERCEL_GIT_COMMIT_SHA','VERCEL_DEPLOYMENT_ID','VERCEL_URL',
  'APP_STORE_CONNECT_ISSUER_ID','APP_STORE_CONNECT_KEY_ID','APP_STORE_CONNECT_PRIVATE_KEY'
];
const previousEnv=Object.fromEntries(envNames.map(name=>[name,process.env[name]]));

Object.assign(process.env,{
  VERCEL_ENV:'production',
  VERCEL_GIT_COMMIT_REF:'main',
  VERCEL_GIT_COMMIT_SHA:'abcdef1234567890',
  VERCEL_DEPLOYMENT_ID:'dpl-test',
  VERCEL_URL:'mw-test.vercel.app'
});
for(const name of ['APP_STORE_CONNECT_ISSUER_ID','APP_STORE_CONNECT_KEY_ID','APP_STORE_CONNECT_PRIVATE_KEY'])delete process.env[name];

Module._load=function(request,parent,isMain){
  if(parent?.filename===apiPath&&request==='../lib/mw-auth')return {SUPABASE_URL:'https://unit.test',SUPABASE_KEY:'test'};
  if(parent?.filename===apiPath&&request==='../lib/founder-auth')return {founderAuth:async()=>({token:'founder',profile:{user_id:'founder-test'}})};
  return originalLoad.call(this,request,parent,isMain);
};

global.fetch=async url=>{
  if(String(url).includes('/rpc/mw_founder_os_snapshot'))return {ok:true,status:200,json:async()=>({app_version:'3.0.17',ios_build:'21'})};
  if(String(url).includes('api.github.com/repos/MWdynasty/mw-dynasty-unified-app'))return {ok:true,status:200,json:async()=>({workflow_runs:[{
    id:41,name:'Build and QA',event:'push',status:'completed',conclusion:'success',head_branch:'main',
    head_sha:'abcdef1234567890',created_at:'2026-12-03T10:00:00Z',
    html_url:'https://github.com/MWdynasty/mw-dynasty-unified-app/actions/runs/41'
  }]})};
  throw new Error(`Unexpected request: ${url}`);
};

const handler=require('./server/api/founder');
const response={statusCode:200,setHeader(){},status(code){this.statusCode=code;return this;},json(body){this.body=body;return this;}};

(async()=>{
  try{
    await handler({method:'GET',query:{section:'system'},headers:{}},response);
    const release=response.body?.data?.release_integrations;
    assert.equal(response.statusCode,200);
    assert.equal(release.vercel.environment,'production');
    assert.equal(release.vercel.git_sha,'abcdef1234567890');
    assert.equal(release.github.connected,true);
    assert.equal(release.github.runs[0].conclusion,'success');
    assert.equal(release.app_store_connect.mode,'manual_evidence_only');
    assert.doesNotMatch(JSON.stringify(release),/PRIVATE_KEY|test-secret/i);
    console.log('PASS: Founder release status reports Vercel and GitHub evidence and labels App Store Connect as manual when credentials are absent.');
  }finally{
    Module._load=originalLoad;
    global.fetch=originalFetch;
    for(const [name,value] of Object.entries(previousEnv)){
      if(value===undefined)delete process.env[name];else process.env[name]=value;
    }
    delete require.cache[apiPath];
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
