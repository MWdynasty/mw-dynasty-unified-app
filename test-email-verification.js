'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const helper=fs.readFileSync('assets/mw-email-verification.js','utf8');
const signup=fs.readFileSync('athlete/signup.html','utf8');
const athlete=fs.readFileSync('athlete/index.html','utf8');
const external=fs.readFileSync('assets/mw-athlete-auth-v1.js','utf8');
const signIn=require('./assets/mw-signin-v3.js');
const flush=async()=>{for(let i=0;i<50;i++)await Promise.resolve()};
async function setup(url='https://app.mwdynasty.com/athlete/'){
  const {Window}=await import('happy-dom'),w=new Window({url});
  w.document.body.innerHTML='<input id="mwAuthEmail" value="runner@example.com"><input id="mwAuthPassword" value="fixture-password"><div id="mwAuthStatus"></div><details><div id="mwEmailVerificationHelp"></div></details><div id="waiting"></div>';
  const calls=[],context=vm.createContext(w);context.console=console;
  w.fetch=async(url,opts)=>{calls.push({url,opts});return {ok:true,status:200,json:async()=>({})}};
  vm.runInContext(helper,context);
  return {w,context,calls,close:()=>w.happyDOM.abort()};
}
async function resend(){
 const t=await setup(),{w,calls}=t,host=w.document.querySelector('#waiting');
 w.MWEmailVerification.show({host,email:' RUNNER@example.com ',url:'https://fixture.supabase.co',key:'public-fixture',signup:true});
 assert.match(host.textContent,/runner@example.com/);assert.equal(calls.length,0,'Rendering confirmation never sends an email automatically');
 const b=host.querySelector('button');b.click();await flush();assert.equal(calls.length,1);assert.equal(b.disabled,true);
 assert.equal(calls[0].url,'https://fixture.supabase.co/auth/v1/resend?redirect_to='+encodeURIComponent('https://app.mwdynasty.com/athlete/?plan=mw_athlete'));
 assert.deepEqual(JSON.parse(calls[0].opts.body),{type:'signup',email:'runner@example.com'});
 assert.equal(calls[0].opts.headers.apikey,'public-fixture');assert.equal(calls[0].opts.referrerPolicy,'no-referrer');
 b.click();await flush();assert.equal(calls.length,1,'Cooldown prevents double-send');
 assert.equal(w.localStorage.length,0,'Verification never stores a password or an unverified session');
 assert.equal(host.querySelector('a').getAttribute('href'),'/athlete/');
 host.replaceChildren();await flush();await t.close();
 const x=await setup();x.w.MWEmailVerification.show({host:x.w.document.querySelector('#waiting'),email:'runner@example.com',url:'https://fixture.supabase.co',key:'fixture',justSent:true});
 assert.equal(x.w.document.querySelector('#waiting button').disabled,true,'Signup starts the initial resend cooldown');await x.close();
}
async function errorCases(){
 for(const status of [429,500]){
  const t=await setup(),{w}=t,host=w.document.querySelector('#waiting');
  w.fetch=async()=>({ok:false,status,json:async()=>({msg:'private provider details'})});
  w.MWEmailVerification.show({host,getEmail:()=>w.document.querySelector('#mwAuthEmail').value,url:'https://fixture.supabase.co',key:'fixture'});
  host.querySelector('button').click();await flush();
  assert.ok(!host.textContent.includes('private provider details'));
  assert.match(host.textContent,status===429?/wait a minute/:/couldn’t send/);
  assert.equal(host.querySelector('button').disabled,status===429);await t.close();
 }
 const t=await setup(),{w,calls}=t,host=w.document.querySelector('#waiting');
 w.MWEmailVerification.show({host,getEmail:()=>'',url:'https://fixture.supabase.co',key:'fixture'});host.querySelector('button').click();await flush();
 assert.equal(calls.length,0);assert.match(host.textContent,/Enter your account email/);await t.close();
}
async function signupFlow(native=false){
 const t=await setup('https://mwdynasty.com/athlete/signup.html'),{w,context,calls}=t;
 w.document.write(signup.replace(/<script[\s\S]*?<\/script>/g,''));
 if(native)Object.defineProperty(w.navigator,'userAgent',{value:'MWDynasty-iOS/3.0.17'});
 vm.runInContext(signup.match(/<script>\s*const SUPABASE_URL[\s\S]*?<\/script>/)[0].replace(/^<script>|<\/script>$/g,''),context);
 for(const [id,value] of Object.entries({first:'Test',last:'Runner',dob:'2000-01-01',email:'runner@example.com',password:'fixture-password',confirm:'fixture-password'}))w.document.getElementById(id).value=value;
 w.document.querySelector('input[name="trainingContext"]').checked=true;w.document.querySelector('#terms').checked=true;
 await w.document.getElementById('create').onclick();await flush();
 assert.equal(calls.length,1);assert.match(calls[0].url,/\/auth\/v1\/signup\?redirect_to=/);
 assert.equal(new URL(calls[0].url).searchParams.get('redirect_to'),w.MWEmailVerification.athleteRedirect,'Web and native emails always return to the trusted app origin');
 assert.equal(JSON.parse(calls[0].opts.body).data.signup_source,native?'ios':'website');
 assert.equal(w.localStorage.length,0,'Unverified signup is never persisted as a signed-in session');
 assert.match(w.document.querySelector('#emailVerification').textContent,/Check your email/);
 assert.equal(w.document.querySelector('#email').disabled,true);assert.equal(w.document.querySelector('#password').value,'');
 assert.equal(w.document.querySelector('#create').hidden,true);assert.equal(w.document.querySelector('#emailVerification button').disabled,true);
 assert.equal(w.location.pathname,'/athlete/signup.html','No checkout or app access before confirmation');await t.close();
}
async function unconfirmedLogin(source){
 const t=await setup(),{w,context}=t;let saves=0,clears=0;
 Object.assign(context,{hideRoleMismatch(){},showRoleMismatch(){return false},authStatus(msg){w.document.querySelector('#mwAuthStatus').textContent=msg},
 transientProblem(){return false},clearSession(){clears++},saveSession(){saves++},mwSession:null,SUPABASE_URL:'https://fixture.supabase.co',SUPABASE_KEY:'fixture'});
 w.fetch=async()=>({ok:false,status:400,json:async()=>({error_code:'email_not_confirmed',msg:'Email not confirmed'})});
 vm.runInContext(source.slice(source.indexOf('  async function login(){'),source.indexOf('  function confirmedSignupSessionFromUrl(){')),context);
 await context.login();assert.equal(saves,0);assert.equal(clears,1);assert.match(w.document.querySelector('#mwAuthStatus').textContent,/Verify your email/);
 assert.equal(w.document.querySelector('details').open,true);assert.match(w.document.querySelector('#mwEmailVerificationHelp').textContent,/Resend/);await t.close();
}
async function coachLinks(){
 const source=fs.readFileSync('coach/app-live-20261005-r1.js','utf8');
 const t=await setup('https://app.mwdynasty.com/coach/#error=access_denied&error_code=otp_expired');
 let message='',lookups=0;
 Object.assign(t.context,{SUPABASE_URL:'https://fixture.supabase.co',SUPABASE_KEY:'fixture',loadPricingCatalog:async()=>{},renderLogin:text=>{message=text},readStoredSession:()=>{lookups++;return null}});
 t.w.fetch=async()=>({ok:false,json:async()=>({error_code:'email_not_confirmed'})});
 vm.runInContext(source.slice(source.indexOf('async function supabasePasswordLogin('),source.indexOf('async function validateSession(')),t.context);
 await assert.rejects(t.context.supabasePasswordLogin('coach@example.com','fixture'),/Coach setup email/);
 vm.runInContext(source.slice(source.indexOf('async function initAuth(){'),source.indexOf('/* ===== V11.21')),t.context);
 await t.context.initAuth();assert.match(message,/expired or was already used/);assert.equal(t.w.location.hash,'');assert.equal(lookups,0);await t.close();
}
async function links(){
 const t=await setup('https://app.mwdynasty.com/athlete/?plan=mw_athlete#error=access_denied&error_code=otp_expired&error_description=private');
 assert.match(t.w.MWEmailVerification.linkError(),/expired or was already used/);assert.equal(t.w.location.hash,'');
 assert.equal(t.w.location.search,'?plan=mw_athlete');assert.match(t.w.MWEmailVerification.linkError(),/expired/,'Both auth bootstraps see the same link state');await t.close();
 const x=await setup('https://app.mwdynasty.com/athlete/#type=recovery&error=access_denied');assert.equal(x.w.MWEmailVerification.linkError(),'');assert.match(x.w.location.hash,/recovery/);await x.close();
 const y=await setup('https://app.mwdynasty.com/athlete/#type=signup&access_token=fixture&refresh_token=refresh');
 vm.runInContext(external.slice(external.indexOf('  function confirmedSignupSessionFromUrl(){'),external.indexOf('  function recoveryRedirect(){')),y.context);
 assert.equal(y.context.confirmedSignupSessionFromUrl().access_token,'fixture');await y.close();
}
(async()=>{
 assert(signIn.render('athlete').includes('mwEmailVerificationHelp'));
 for(const s of [athlete,external]){assert(s.includes('MWEmailVerification?.linkError()'));assert(s.includes('MWEmailVerification?.isUnconfirmed(e)'))}
 assert(athlete.includes('/assets/mw-email-verification.js?v=20261128'));
 await resend();await errorCases();await signupFlow();await signupFlow(true);await unconfirmedLogin(athlete);await unconfirmedLogin(external);await links();await coachLinks();
 console.log('PASS: web/iOS signup stays unverified; resend, cooldown, errors, callback and both live auth bootstraps');
})().catch(e=>{console.error(e);process.exitCode=1});
