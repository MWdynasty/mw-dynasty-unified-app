'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

async function main() {
  const {Window} = await import('happy-dom');
  const html = fs.readFileSync('index.html', 'utf8');
  const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  const welcomeSource = fs.readFileSync('assets/mw-welcome-v1.js', 'utf8');
  // Preserve the approved role selection, including both role buttons and desktop choices.
  const roles = h => h.slice(h.indexOf('  <main class="role-stage"'), h.indexOf('</main>') + 7);
  const roleHash = require('node:crypto').createHash('sha256').update(roles(html)).digest('hex');
  assert.equal(roleHash, '19e5baac9b5875285dc030f3c077dde0b89d24ef9cfafe7d286259bab214ce64', 'Retain the approved role selection markup');
  const nativeBootstrap = inline.find(s => s.includes('mwSupabaseSession'));
  const founderBootstrap = inline.find(s => s.includes('founder.mwdynasty.com'));
  const introBootstrap = inline.find(s => s.includes('mwWelcomeSeenV1'));
  const roleScript = inline.find(s => s.includes('function enter('));
  const windows = [];
  function boot({stored = {}, native = false, storageDenied = false, founder = false, desktop = false} = {}) {
    const win = new Window(); windows.push(win);
    // Run production scripts explicitly, without loading analytics, auth, or external resources.
    win.document.write(html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, ''));
    const values = new Map(Object.entries(stored));
    const localStorage = {
      getItem(k) { if (storageDenied) throw Error('Storage disabled'); return values.get(k) || null; },
      setItem(k,v) { if (storageDenied) throw Error('Storage disabled'); values.set(k,String(v)); }
    };
    const navigation = [], events = [];
    const location = {
      hostname: founder ? 'founder.mwdynasty.com' : 'app.mwdynasty.com',
      pathname: '/', search: '?test=1', hash: '#section',
      replace(p) { navigation.push(['replace',p]); },
      assign(p) { navigation.push(['assign',p]); }
    };
    const context = vm.createContext({
      document: win.document, localStorage, location,
      navigator: {userAgent: native ? 'MWDynasty-iOS/3.0.16' : 'Browser'},
      window: {location, matchMedia: q => ({matches: desktop && q.includes('min-width:900px')}), MWWebAnalytics: {track: (...a) => events.push(a)}},
      setTimeout(fn) { fn(); }
    });
    vm.runInContext(nativeBootstrap, context);
    vm.runInContext(founderBootstrap, context);
    if (!navigation.length) {
      vm.runInContext(introBootstrap, context);
      vm.runInContext(welcomeSource, context);
      vm.runInContext(roleScript, context);
    }
    return {doc:win.document, values, navigation, events};
  }
  for (const native of [false,true]) {
    for (const role of ['athlete','coach']) {
      for (const desktop of [false,true]) {
        const b = boot({native,desktop});
        assert.equal(b.doc.getElementById('mwWelcome').hidden,false);
        assert.equal(b.doc.getElementById('mwRoleChoices').hidden,true);
        assert.deepEqual(b.navigation,[],'Introduction must not redirect or choose a role');
        b.doc.getElementById('mwWelcomeStart').click();
        assert.equal(b.doc.getElementById('mwWelcome').hidden,true);
        assert.equal(b.doc.getElementById('mwRoleChoices').hidden,false);
        assert.equal(b.values.get('mwWelcomeSeenV1'),'1');
        assert.equal(b.values.has('mwDynastyRoleChoice'),false);
        assert.equal(b.doc.activeElement.className,'role-stage','Move keyboard focus into role selection');
        b.doc.getElementById(role+(desktop?'Desktop':'Choice')).click();
        assert.deepEqual(b.navigation,[['assign', native ? '/'+role+'/' : '/'+role+'/start.html']]);
        assert.equal(b.values.get('mwDynastyRoleChoice'),role);
        assert.equal(b.events[0][0],'role_choice');
        const returning = boot({stored:Object.fromEntries(b.values),native,desktop});
        assert.equal(returning.doc.getElementById('mwWelcome').hidden,true,'Do not repeat a completed introduction');
        assert.equal(returning.doc.getElementById('mwRoleChoices').hidden,false);
      }
    }
  }
  for (const [stored,path] of [
    [{mwSupabaseSession:'athlete'},'/athlete/'],
    [{mwCoachSupabaseSession:'coach'},'/coach/'],
    [{mwSupabaseSession:'athlete',mwCoachSupabaseSession:'coach',mwDynastyRoleChoice:'coach'},'/coach/'],
    [{mwSupabaseSession:'athlete',mwCoachSupabaseSession:'coach',mwDynastyRoleChoice:'athlete'},'/athlete/']
  ]) assert.deepEqual(boot({native:true,stored}).navigation,[['replace',path]],'Keep existing native session routing');
  assert.deepEqual(boot({founder:true}).navigation,[['replace','/founder/?test=1#section']]);
  const denied = boot({storageDenied:true,native:true});
  denied.doc.getElementById('mwWelcomeStart').click();
  assert.equal(denied.doc.getElementById('mwRoleChoices').hidden,false);
  denied.doc.getElementById('coachChoice').click();
  assert.deepEqual(denied.navigation,[['assign','/coach/']],'Unavailable storage must not lock the user in the introduction');
  const sw = fs.readFileSync('mw-sw.js','utf8');
  for (const asset of ['/assets/mw-welcome-v1.js','/assets/mw-welcome-v1.css','/assets/mw-stadium-athlete-coach-v22.jpg','/mw-dynasty-app-icon-512.png']) {
    assert(sw.includes("'"+asset+"'"),'Welcome assets must be available in the offline shell');
    assert(fs.existsSync(asset.slice(1)));
  }
  for (const win of windows) await win.happyDOM.close();
  console.log('PASS: welcome-to-role transition, unchanged role artwork, native/web routing for both roles and layouts, returning sessions, founder routing, blocked storage, focus and offline assets.');
}
main().catch(e => {console.error(e); process.exitCode=1;});
