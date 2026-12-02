/* Signup confirmation is enforced by Supabase. This UI never confirms users locally. */
(function(root){
  'use strict';
  const athleteRedirect='https://app.mwdynasty.com/athlete/?plan=mw_athlete';
  const browserOnIOS = !/MWDynasty-iOS\//i.test(root.navigator.userAgent) &&
    (/iPhone|iPad|iPod/.test(root.navigator.userAgent) ||
      (root.navigator.platform === 'MacIntel' && root.navigator.maxTouchPoints > 1));
  function offerApp(role, before){
    if (!browserOnIOS || !before || !['athlete','coach'].includes(role)) return;
    const link = before.ownerDocument.createElement('a');
    link.href = 'mwdynasty://' + role + '/sign-in';
    link.textContent = 'Open MW Dynasty App';
    link.style.cssText = 'display:block;padding:14px;text-align:center;color:#edc96d;font-weight:800';
    before.before(link);
    return link;
  }
  if (browserOnIOS && /^\/athlete\/?$/.test(root.location.pathname)) {
    const fields = new URLSearchParams(root.location.hash.slice(1));
    if (!fields.has('error') && ['signup','email'].includes(fields.get('type')) && fields.get('access_token')) {
      root.history.replaceState({}, '', root.location.pathname + root.location.search);
      root.location.replace('/athlete/email-confirmed.html');
    }
  }
  const sentAt=new Map();
  const normalize=email=>String(email||'').trim().toLowerCase();
  function isUnconfirmed(error){return error?.code==='email_not_confirmed'||/email not confirmed/i.test(String(error?.message||''))}
  function linkError(){
    if(root.mwVerificationLinkError)return root.mwVerificationLinkError;
    const h=new URLSearchParams(root.location.hash.replace(/^#/,''));
    const q=new URLSearchParams(root.location.search);
    // Recovery links are handled by the existing password-reset flow.
    if(!h.get('error')||h.get('type')==='recovery')return '';
    root.history.replaceState({},root.document.title,root.location.pathname+root.location.search);
    root.mwVerificationLinkError='This verification link expired or was already used. Try signing in if you already verified. Otherwise, enter your email and resend the verification email below.';
    return root.mwVerificationLinkError;
  }
  function show(options){
    const {host,url,key,getEmail,signup=false,justSent=false}=options;
    if(!host)return;
    const email=normalize(options.email);
    if(justSent&&email)sentAt.set(email,Date.now());
    host.replaceChildren();
    const doc=host.ownerDocument,box=doc.createElement('section');box.className='mw-email-verification';
    const heading=doc.createElement('b');heading.textContent=signup?'Check your email':'Verify your email';box.appendChild(heading);
    const copy=doc.createElement('p');
    copy.textContent=signup?`Open the MW Dynasty email sent to ${email} and tap the confirmation link. Check spam or junk if you don’t see it.`:'Open your MW Dynasty confirmation email. Need another? Enter your account email above, then tap Resend.';
    box.appendChild(copy);
    const note=doc.createElement('p');note.textContent=signup?'After verifying, return to the MW Dynasty app and sign in to continue setup. You can also continue in this browser.':'Already verified? Sign in with your email and password.';box.appendChild(note);
    const button=doc.createElement('button');button.type='button';button.className='mw-verification-resend';box.appendChild(button);
    const status=doc.createElement('p');status.setAttribute('role','status');status.setAttribute('aria-live','polite');box.appendChild(status);
    let busy=false,timer=null;
    const currentEmail=()=>normalize(getEmail?getEmail():email);
    const secondsLeft=()=>Math.max(0,Math.ceil((60000-(Date.now()-(sentAt.get(currentEmail())||0)))/1000));
    const update=()=>{
      const seconds=secondsLeft();button.disabled=busy||seconds>0;
      button.textContent=busy?'Sending…':seconds?`Resend in ${seconds}s`:'Resend verification email';
    };
    const stop=()=>{if(timer!==null){root.clearInterval(timer);timer=null}};
    const tick=()=>{update();if(!secondsLeft())stop()};
    const cooldown=()=>{stop();update();if(secondsLeft())timer=root.setInterval(tick,1000)};
    button.addEventListener('click',async()=>{
      if(busy||secondsLeft())return;
      const targetEmail=currentEmail();
      if(!/^\S+@\S+\.\S+$/.test(targetEmail)){status.textContent='Enter your account email address above first.';return}
      busy=true;update();status.textContent='Requesting a verification email…';
      // No passwords, sessions, or keys are added to the URL or persisted for this step.
      try{
        const response=await root.fetch(url+'/auth/v1/resend?redirect_to='+encodeURIComponent(athleteRedirect),{
          method:'POST',headers:{apikey:key,'Content-Type':'application/json'},
          body:JSON.stringify({type:'signup',email:targetEmail}),referrerPolicy:'no-referrer'
        });
        const data=await response.json().catch(()=>({}));
        if(!response.ok){
          if(response.status===429){sentAt.set(targetEmail,Date.now());throw new Error('Please wait a minute before requesting another email.')}
          // Do not reveal whether another person has an account or display raw provider internals.
          throw new Error('We couldn’t send the email right now. Check your connection and try again, or contact MW Support.');
        }
        sentAt.set(targetEmail,Date.now());
        status.textContent='If this account needs verification, a new email has been sent. Check your inbox and spam folder. If already verified, sign in.';
      }catch(error){status.textContent=error.message?.startsWith('Please wait')||error.message?.startsWith('We couldn’t')?error.message:'We couldn’t send the email. Check your connection and try again.'}
      finally{busy=false;cooldown()}
    });
    if(signup){
      const signIn=doc.createElement('a');signIn.href='/athlete/';signIn.textContent='I’ve verified — Sign in';box.appendChild(signIn);
      offerApp('athlete',signIn);
      const change=doc.createElement('a');change.href='/athlete/signup.html';change.textContent='Used the wrong email? Start again';box.appendChild(change);
    }
    host.appendChild(box);cooldown();
    if(signup){box.tabIndex=-1;box.focus({preventScroll:true});box.scrollIntoView({block:'center',behavior:'smooth'})}
    const observer=new root.MutationObserver(()=>{if(!box.isConnected){stop();observer.disconnect()}});
    observer.observe(doc.body,{childList:true,subtree:true});
    root.addEventListener('pagehide',()=>{stop();observer.disconnect()},{once:true});
  }
  root.MWEmailVerification=Object.freeze({athleteRedirect,isUnconfirmed,linkError,show,offerApp});
})(window);
