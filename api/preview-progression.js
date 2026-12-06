'use strict';

const page = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#050a12">
<title>Progression Review Preview · MW Dynasty</title>
<style>
:root{color-scheme:dark;--bg:#050a12;--panel:#0d1725;--panel2:#101e2e;--line:#2a394b;--gold:#e5ba58;--text:#f4f6fa;--muted:#a9b5c5;--green:#b4cc91}
*{box-sizing:border-box}body{margin:0;background:radial-gradient(ellipse at 50% 0,#10263d 0,transparent 46%),var(--bg);color:var(--text);font:16px/1.55 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
main{max-width:920px;margin:auto;padding:28px 20px 72px}.top{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:8px 0 24px;border-bottom:1px solid var(--line)}
.brand{font-size:12px;letter-spacing:.2em;font-weight:800}.brand span{display:block;color:var(--gold);font-size:10px;letter-spacing:.22em;margin-top:2px}
.sample{border:1px solid #826b39;border-radius:999px;padding:6px 11px;color:#f0ce7d;font-size:10px;font-weight:800;letter-spacing:.13em}
h1{font-size:clamp(32px,7vw,52px);line-height:1.05;letter-spacing:-.04em;margin:30px 0 8px}h2{font-size:18px;margin:0 0 16px}h3{font-size:12px;color:var(--gold);letter-spacing:.16em;margin:0 0 12px}
.sub{color:var(--muted);margin:0 0 22px}.stats{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin:22px 0}
.stat,.card{background:linear-gradient(145deg,#122033,#0a121e);border:1px solid var(--line);border-radius:18px;padding:18px}
.stat strong{display:block;font-size:25px;line-height:1.1}.stat span{display:block;color:var(--muted);font-size:11px;letter-spacing:.12em;margin-top:7px}
.card{margin-top:16px}.journey{display:flex;align-items:center;justify-content:space-between;gap:16px}.journey strong{font-size:18px}.track{height:8px;background:#26374a;border-radius:99px;margin-top:13px;overflow:hidden}.track i{display:block;width:7.3%;height:100%;background:linear-gradient(90deg,#b9842c,var(--gold));border-radius:99px}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:16px}.pathway-toggle{display:flex;gap:8px;margin:24px 0 8px}.pathway-toggle button{flex:1;border:1px solid #526076;border-radius:12px;background:#0d1725;color:#dce4ef;padding:12px;font-weight:800}.pathway-toggle button[aria-selected=true]{background:linear-gradient(100deg,#b9842c,#e5ba58);color:#071019;border-color:#f0ce7d}.pathway-note{padding:14px 16px;border:1px solid var(--line);border-radius:14px;background:#0d1725;color:var(--muted)}.tutorial-note{color:#f0ce7d;font-size:13px;margin-top:8px}.record{display:flex;justify-content:space-between;gap:12px;padding:13px 0;border-top:1px solid #29384a}.record:first-of-type{border-top:0}.record b{display:block}.record small{color:var(--muted)}.value{text-align:right;white-space:nowrap}.value strong{display:block;font-size:20px}.tag{color:var(--green);font-size:10px;letter-spacing:.08em;text-transform:uppercase}
.chart-wrap{overflow:hidden}.chart{width:100%;height:auto;display:block}.legend{display:flex;justify-content:space-between;color:var(--muted);font-size:11px}.note{color:#8191a5;font-size:12px;margin:12px 0 0}
.coach-copy{color:var(--muted);margin:0}.chips{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}.chip{border:1px solid #526076;border-radius:999px;padding:5px 10px;color:#dce4ef;font-size:11px}
footer{color:#718096;font-size:11px;text-align:center;margin-top:28px}
@media(max-width:620px){main{padding:18px 15px 48px}.stats{gap:8px}.stat{padding:13px 10px}.stat strong{font-size:20px}.stat span{font-size:9px;letter-spacing:.07em}.grid{grid-template-columns:1fr}.card{padding:16px}.journey{align-items:flex-start;flex-direction:column}.record{align-items:flex-start}.value{white-space:normal}}
</style>
</head>
<body>
<main>
<header class="top"><div class="brand">MW DYNASTY<span>PROGRESSION</span></div><div class="sample">REVIEW PREVIEW · SAMPLE DATA</div></header>
<h1>Your Progress</h1>
<p class="sub">See every saved sprint event and your weightlifting progress over time.</p>
<div class="pathway-toggle" role="tablist" aria-label="Athlete pathway preview">
<button id="velocity-tab" type="button" role="tab" aria-selected="true" aria-controls="pathway-note">MW Velocity</button>
<button id="evolve-tab" type="button" role="tab" aria-selected="false" aria-controls="pathway-note">MW Evolve</button>
</div>
<p class="pathway-note" id="pathway-note" role="tabpanel">MW Velocity progression follows the MW training program. Compare each saved event and your weightlifting progress over time.</p>
<p class="tutorial-note" id="evolve-tutorial" hidden>MW Evolve keeps its getting-started tutorial before the dashboard. After completing it, athletes can open Progression and review coach-led training logged in Smart Log.</p>
<div class="stats"><div class="stat"><strong>6</strong><span>WORKOUTS COMPLETED</span></div><div class="stat"><strong>3 / 41</strong><span>PROGRAM WEEKS</span></div><div class="stat"><strong>3</strong><span>SAVED SPRINT EVENTS</span></div></div>
<section class="card"><h3>YOUR TRAINING JOURNEY</h3><div class="journey"><strong>Week 3 of 41</strong><span class="tag">Progress saved</span></div><div class="track"><i></i></div><p class="note">Based on the week of your latest saved workout.</p></section>
<div class="grid">
<section class="card"><h3>ALL SAVED SPRINT EVENTS</h3>
<div class="record"><div><b>100m</b><small>Electronic timing · Apr 20, 2026</small></div><div class="value"><strong>11.80s</strong><span class="tag">Verified</span></div></div>
<div class="record"><div><b>200m</b><small>Hand timing · May 2, 2026</small></div><div class="value"><strong>24.20s</strong><span class="tag">Athlete recorded</span></div></div>
<div class="record"><div><b>400m</b><small>Electronic timing · May 16, 2026</small></div><div class="value"><strong>52.40s</strong><span class="tag">Verified</span></div></div>
<p class="note">Verification and timing method stay visible with each saved record.</p></section>
<section class="card"><h3>WEIGHTLIFTING PROGRESSION</h3><p class="note">Strength max history across your saved lifts.</p>
<div class="record"><div><b>Back squat</b><small>Since first saved max</small></div><div class="value"><strong>285 lb</strong><span class="tag">+10 lb</span></div></div>
<div class="record"><div><b>Front squat</b><small>Since first saved max</small></div><div class="value"><strong>230 lb</strong><span class="tag">+5 lb</span></div></div>
<p class="note">A separate history panel keeps max tests visible even when detailed set logs are empty.</p></section>
</div>
<section class="card chart-wrap"><h3>30m STARTS &amp; ACCELERATION</h3>
<svg class="chart" viewBox="0 0 680 220" role="img" aria-label="Sample 30 meter acceleration split improves from 4.45 to 4.18 seconds">
<line x1="42" y1="35" x2="650" y2="35" stroke="#29384a"/><line x1="42" y1="100" x2="650" y2="100" stroke="#29384a"/><line x1="42" y1="165" x2="650" y2="165" stroke="#29384a"/>
<path d="M70 50 L350 106 L620 154" fill="none" stroke="#e5ba58" stroke-width="4" stroke-linecap="round"/>
<circle cx="70" cy="50" r="7" fill="#e5ba58"/><circle cx="350" cy="106" r="7" fill="#e5ba58"/><circle cx="620" cy="154" r="7" fill="#e5ba58"/>
<text x="70" y="34" fill="#f4f6fa" font-size="14" text-anchor="middle">4.45s</text><text x="350" y="90" fill="#f4f6fa" font-size="14" text-anchor="middle">4.30s</text><text x="620" y="138" fill="#f4f6fa" font-size="14" text-anchor="middle">4.18s</text>
<text x="70" y="198" fill="#a9b5c5" font-size="12" text-anchor="middle">Week 1</text><text x="350" y="198" fill="#a9b5c5" font-size="12" text-anchor="middle">Week 2</text><text x="620" y="198" fill="#a9b5c5" font-size="12" text-anchor="middle">Week 3</text></svg>
<p class="note">Short acceleration split only. Each point is one saved 30m result.</p><div class="legend"><span>Earlier result</span><span>Lower time = faster</span><span>Latest result</span></div></section>
<section class="card chart-wrap"><h3>100m SPRINT TIME PROGRESSION</h3>
<svg class="chart" viewBox="0 0 680 220" role="img" aria-label="Example 100 meter sprint results improve from 12.10 to 11.80 seconds">
<line x1="42" y1="35" x2="650" y2="35" stroke="#29384a"/><line x1="42" y1="100" x2="650" y2="100" stroke="#29384a"/><line x1="42" y1="165" x2="650" y2="165" stroke="#29384a"/>
<path d="M70 50 L350 106 L620 154" fill="none" stroke="#e5ba58" stroke-width="4" stroke-linecap="round"/>
<circle cx="70" cy="50" r="7" fill="#e5ba58"/><circle cx="350" cy="106" r="7" fill="#e5ba58"/><circle cx="620" cy="154" r="7" fill="#e5ba58"/>
<text x="70" y="34" fill="#f4f6fa" font-size="14" text-anchor="middle">12.10s</text><text x="350" y="90" fill="#f4f6fa" font-size="14" text-anchor="middle">11.95s</text><text x="620" y="138" fill="#f4f6fa" font-size="14" text-anchor="middle">11.80s</text>
<text x="70" y="198" fill="#a9b5c5" font-size="12" text-anchor="middle">Week 1</text><text x="350" y="198" fill="#a9b5c5" font-size="12" text-anchor="middle">Week 2</text><text x="620" y="198" fill="#a9b5c5" font-size="12" text-anchor="middle">Week 3</text></svg>
<p class="note">Each point is one saved 100m result. Other events are viewed separately.</p><div class="legend"><span>Earlier result</span><span>Lower time = faster sprint</span><span>Latest result</span></div></section>
<section class="card chart-wrap"><h3>200m SPRINT TIME PROGRESSION</h3>
<svg class="chart" viewBox="0 0 680 220" role="img" aria-label="Sample 200 meter times progress from 24.80 to 24.20 seconds">
<line x1="42" y1="35" x2="650" y2="35" stroke="#29384a"/><line x1="42" y1="100" x2="650" y2="100" stroke="#29384a"/><line x1="42" y1="165" x2="650" y2="165" stroke="#29384a"/>
<path d="M70 50 L350 106 L620 154" fill="none" stroke="#e5ba58" stroke-width="4" stroke-linecap="round"/>
<circle cx="70" cy="50" r="7" fill="#e5ba58"/><circle cx="350" cy="106" r="7" fill="#e5ba58"/><circle cx="620" cy="154" r="7" fill="#e5ba58"/>
<text x="70" y="34" fill="#f4f6fa" font-size="14" text-anchor="middle">24.80s</text><text x="350" y="90" fill="#f4f6fa" font-size="14" text-anchor="middle">24.50s</text><text x="620" y="138" fill="#f4f6fa" font-size="14" text-anchor="middle">24.20s</text>
<text x="70" y="198" fill="#a9b5c5" font-size="12" text-anchor="middle">Week 1</text><text x="350" y="198" fill="#a9b5c5" font-size="12" text-anchor="middle">Week 2</text><text x="620" y="198" fill="#a9b5c5" font-size="12" text-anchor="middle">Week 3</text></svg>
<p class="note">Each point is one saved 200m result. Lower time = faster sprint.</p><div class="legend"><span>Earlier result</span><span>Latest result</span></div></section>
<section class="card chart-wrap"><h3>400m SPRINT TIME PROGRESSION</h3>
<svg class="chart" viewBox="0 0 680 220" role="img" aria-label="Sample 400 meter times progress from 54.10 to 52.40 seconds">
<line x1="42" y1="35" x2="650" y2="35" stroke="#29384a"/><line x1="42" y1="100" x2="650" y2="100" stroke="#29384a"/><line x1="42" y1="165" x2="650" y2="165" stroke="#29384a"/>
<path d="M70 50 L350 106 L620 154" fill="none" stroke="#e5ba58" stroke-width="4" stroke-linecap="round"/>
<circle cx="70" cy="50" r="7" fill="#e5ba58"/><circle cx="350" cy="106" r="7" fill="#e5ba58"/><circle cx="620" cy="154" r="7" fill="#e5ba58"/>
<text x="70" y="34" fill="#f4f6fa" font-size="14" text-anchor="middle">54.10s</text><text x="350" y="90" fill="#f4f6fa" font-size="14" text-anchor="middle">53.20s</text><text x="620" y="138" fill="#f4f6fa" font-size="14" text-anchor="middle">52.40s</text>
<text x="70" y="198" fill="#a9b5c5" font-size="12" text-anchor="middle">Week 1</text><text x="350" y="198" fill="#a9b5c5" font-size="12" text-anchor="middle">Week 2</text><text x="620" y="198" fill="#a9b5c5" font-size="12" text-anchor="middle">Week 3</text></svg>
<p class="note">Each point is one saved 400m result. Lower time = faster sprint.</p><div class="legend"><span>Earlier result</span><span>Latest result</span></div></section>
<section class="card"><h3>COACH REVIEW ACCESS</h3><p class="coach-copy">Coach Intelligence and Coach Velocity can review saved sprint progression for athletes assigned to that coach. Coach Core keeps its current roster and practice tools.</p><div class="chips"><span class="chip">Coach Intelligence · progression review</span><span class="chip">Coach Velocity · MW training system</span></div></section>
<footer>Illustrative sample only · No athlete account or production records are used.</footer>
<script>
(function(){
 const velocity=document.getElementById('velocity-tab'),evolve=document.getElementById('evolve-tab'),note=document.getElementById('pathway-note'),tutorial=document.getElementById('evolve-tutorial');
 function select(isEvolve){
  velocity.setAttribute('aria-selected',String(!isEvolve));evolve.setAttribute('aria-selected',String(isEvolve));
  note.textContent=isEvolve?'MW Evolve progression uses practice the athlete recorded from their existing coach. Sprint events and lifts stay separated by matching distance, intent, timing method, lift, reps, and unit.':'MW Velocity progression follows the MW training program. Compare each saved event and your weightlifting progress over time.';
  tutorial.hidden=!isEvolve;
 }
 velocity.addEventListener('click',function(){select(false)});evolve.addEventListener('click',function(){select(true)});
})();
</script>
</main>
</body>
</html>`;

module.exports = (req,res) => {
  if (process.env.VERCEL_ENV !== 'preview') return res.status(404).json({error:'Preview route unavailable'});
  res.setHeader('Cache-Control','private, no-store');
  res.setHeader('Content-Type','text/html; charset=utf-8');
  return res.status(200).send(page);
};
