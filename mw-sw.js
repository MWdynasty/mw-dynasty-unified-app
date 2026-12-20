const CACHE='mw-dynasty-shell-v31-evolve-progress';
const CORE=[
  '/',
  '/athlete/',
  '/coach/',
  '/athlete/start.html',
  '/coach/start.html',
  '/athlete/signup.html',
  '/manifest.webmanifest',
  '/favicon.png',
  '/coach/app.js',
  '/lib/mw-workout-identity.js',
  '/lib/mw-account-scope.js?v=1',
  '/coach/styles.css',
  '/assets/mw-unified-theme.css',
  '/assets/mw-signin-v3.js',
  '/assets/mw-ai-sharing.js?v=20261109-consent',
  '/assets/mw-athlete-auth-v1.js?v=20261208-session-recovery-2',
  '/assets/mw-performance-progression.js?v=20261218-shared-2',
  '/assets/mw-shared-progression.js?v=1',
  '/assets/mw-shared-progression.css?v=1',
  '/assets/mw-companion.js?v=evolve-progress-1',
  '/assets/evolve-progress.css',
  '/assets/mw-performance-progression.js?v=evolve-progress-1',
  '/assets/mw-email-verification.js?v=20261128',
  '/assets/mw-email-verification.css?v=20261128',
  '/assets/mw-signin-v3.css',
  '/assets/mw-dynasty-luxe-v21.css',
  '/assets/mw-responsive-v25.css',
  '/assets/mw-welcome-v1.css',
  '/assets/mw-welcome-v1.js',
  '/assets/mw-stadium-athlete-coach-v22.jpg',
  '/mw-dynasty-app-icon-512.png'
];

self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE);
    await Promise.allSettled(CORE.map(async url=>{
      try{
        const r=await fetch(new Request(url,{cache:'reload'}));
        if(r.ok)await cache.put(url,r.clone())
      }catch{}
    }));
    await self.skipWaiting()
  })())
});

self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const keys=await caches.keys();
    await Promise.all(keys.filter(k=>k.startsWith('mw-dynasty-shell-')&&k!==CACHE).map(k=>caches.delete(k)));
    await self.clients.claim()
  })())
});

function excluded(url){
  return url.pathname.startsWith('/api/')||
    url.pathname.startsWith('/coach/')||
    url.pathname.startsWith('/founder/')||
    url.pathname.startsWith('/account/')||
    url.pathname.startsWith('/.well-known/');
}
function fallbackFor(url){
  if(url.pathname.startsWith('/athlete'))return '/athlete/';
  if(url.pathname.startsWith('/coach'))return '/coach/';
  return '/'
}
async function networkFirst(request){
  const cache=await caches.open(CACHE);
  const ctl=new AbortController();
  const timer=setTimeout(()=>ctl.abort(),6000);
  try{
    const r=await fetch(request,{signal:ctl.signal});
    clearTimeout(timer);
    if(r&&r.ok&&!/private|no-store/i.test(r.headers.get('Cache-Control')||''))cache.put(request,r.clone()).catch(()=>{});
    return r
  }catch(e){
    clearTimeout(timer);
    const cached=await cache.match(request,{ignoreSearch:true});
    if(cached)return cached;
    if(request.mode==='navigate'){
      const shell=await cache.match(fallbackFor(new URL(request.url)));
      if(shell)return shell
    }
    throw e
  }
}

self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET')return;
  if(request.headers.has('Authorization'))return;
  const url=new URL(request.url);
  if(url.origin!==self.location.origin||excluded(url))return;
  event.respondWith(networkFirst(request))
});
