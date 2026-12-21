const fs=require('fs');
const path=require('path');
const root=__dirname;
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
let failures=[];
const ok=(cond,msg)=>{if(!cond)failures.push(msg)};
const includes=(p,s,msg)=>ok(read(p).includes(s),msg||`${p} missing ${s}`);
const excludes=(p,s,msg)=>ok(!read(p).includes(s),msg||`${p} unexpectedly contains ${s}`);

const pkg=JSON.parse(read('package.json'));
ok(pkg.version==='3.0.16','package.json version must be 3.0.16');
includes('manifest.webmanifest','App 3.0.16','manifest description must match 3.0.16');
includes('assets/mw-native.js',"MW_APP_VERSION='3.0.16'",'web native bridge version mismatch');
includes('athlete/index.html','MW Dynasty 3.0.16 · iOS Build 16','athlete visible app version mismatch');
includes('ios_v3_0_16_patch/Config/Release.xcconfig','MARKETING_VERSION = 3.0.17','iOS marketing version mismatch');
const build=read('ios_v3_0_16_patch/Config/Release.xcconfig').match(/^CURRENT_PROJECT_VERSION\s*=\s*([1-9]\d*)$/m)?.[1];
ok(Boolean(build),'iOS Release.xcconfig must declare a positive build number');
for(const file of ['ios_v3_0_16_patch/MWDynasty.xcodeproj/project.pbxproj','codemagic.yaml']){
  const versions=[...read(file).matchAll(/CURRENT_PROJECT_VERSION\s*=\s*(\d+)/g)].map(match=>match[1]);
  ok(versions.length>0 && versions.every(version=>version===build),file+' must match the release build number');
}
includes('ios_v3_0_16_patch/MWDynasty/WebViewController.swift','MWDynasty-iOS/3.0.17','iOS user agent version mismatch');
includes('ios_v3_0_16_patch/MWDynasty/WebViewController.swift','MWCompanionPreviewHost','missing internal Companion preview gate');
includes('ios_v3_0_16_patch/MWDynasty/WebViewController.swift','guard companionPreviewHost == nil else { return }','preview origin can reach privileged native bridges');
excludes('ios_v3_0_16_patch/MWDynasty/Info.plist','MWCompanionPreviewHost','production plist embeds the Companion preview host');
includes('codemagic.yaml','if [ "$CM_BRANCH" = "testflight-performance-companion" ]; then','signed Companion preview is not branch constrained');
includes('ios_v3_0_16_patch/MWDynasty/WebViewController.swift','com.mwdynasty.app.athlete.monthly','Athlete App Store product ID missing');
includes('ios_v3_0_16_patch/MWDynasty/WebViewController.swift','com.mwdynasty.app.coach.core.monthly','Coach Core App Store product ID missing');
includes('ios_v3_0_16_patch/MWDynasty/WebViewController.swift','com.mwdynasty.app.coach.intelligence.monthly','Coach Intelligence App Store product ID missing');
includes('ios_v3_0_16_patch/MWDynasty/WebViewController.swift','com.mwdynasty.app.coach.sprintperformance.monthly','Sprint Performance App Store product ID missing');
includes('codemagic.yaml','submit_to_testflight: true','Codemagic signed build must submit to TestFlight');
includes('codemagic.yaml','bundle_identifier: com.mwdynasty.app','Codemagic bundle identifier mismatch');
includes('account/index.html',"document.documentElement.classList.contains('mw-native-app')",'Native billing mode detection missing');
includes('account/index.html','window.webkit?.messageHandlers?.mwPurchase','Native StoreKit purchase bridge missing from Account Billing');
includes('account/index.html','restorePurchasesBtn','Restore Purchases control missing');
includes('account/index.html','/terms.html','Terms of Use link missing from native subscription flow');
includes('account/index.html','/privacy.html','Privacy Policy link missing from native subscription flow');
includes('ios_v3_0_16_patch/MWDynasty/WebViewController.swift','let planCode = (body["planCode"] as? String) ?? "auto"','Automatic App Store restore discovery missing');
includes('assets/mw-diagnostics.js',"window.MWDiag={event:event,snapshot:snapshot,flush:flush,report:report,enable:enable,status:status,version:VERSION}",'Launch diagnostics client missing');
includes('server/api/diagnostics.js','launch_diagnostics','Launch diagnostics API missing');
includes('api/mw.js',"'diagnostics': require('../server/api/diagnostics')",'Diagnostics API gateway route missing');
includes('vercel.json','"/api/diagnostics"','Diagnostics Vercel rewrite missing');
includes('coach/index.html','/assets/mw-diagnostics.js','Coach diagnostics client missing');
includes('athlete/index.html','/assets/mw-diagnostics.js','Athlete diagnostics client missing');
includes('account/index.html','/assets/mw-diagnostics.js','Account diagnostics client missing');
includes('supabase/migrations/20260921_launch_diagnostics.sql','mw_launch_diagnostics_insert_own','Diagnostics RLS insert policy missing');
includes('founder/index.html','id="pageTitle">MW Headquarters</h1>','Founder Headquarters shell missing');
includes('founder/index.html','Website & Growth','Founder OS website center missing');
includes('founder/index.html','AI Company','Founder OS AI company missing');
includes('founder/index.html','MW Knowledge','Founder OS methodology center missing');
includes('server/api/founder.js',"require('../lib/founder-auth')",'Founder API must use centralized Founder authorization');
includes('server/api/founder-ai.js',"require('../lib/founder-auth')",'Founder AI must use centralized Founder authorization');
includes('server/lib/founder-auth.js','Founder / Owner access required','Centralized Founder authorization gate missing');
includes('server/lib/founder-auth.js',"profile.role!=='founder_owner'",'Founder role enforcement missing');
includes('server/lib/founder-auth.js',"profile.account_status!=='active'",'Founder active-account enforcement missing');
includes('server/api/founder-ai.js','Consequential actions must be prepared as approval requests','Founder AI human-approval guard missing');
includes('server/api/founder-ai.js','SHARED MW DYNASTY SALES OPERATING SYSTEM','Shared Sales Operating System missing from live AI runtime');
includes('server/api/founder-ai.js','salesOperatingSystem(agent.code)','Sales AI conversations must receive the shared Sales Operating System');
includes('server/api/founder-ai.js','Coach Core is the operational foundation','Sales AI must not position Coach Core as performance intelligence');
includes('server/api/founder-ai.js','Do not auto-send.','Sales AI must retain Founder approval before outreach');
includes('supabase/migrations/20261221000004_founder_prospect_research_queue.sql','founder_prospect_candidates','Founder prospect research queue migration missing');
includes('supabase/migrations/20261221000004_founder_prospect_research_queue.sql','enable row level security','Founder prospect research queue must enable RLS');
includes('server/api/founder.js',"action==='research_prospects'",'Founder prospect research action missing');
includes('server/api/founder.js',"action==='approve_prospect_to_crm'",'Founder must approve a prospect before CRM creation');
includes('server/api/founder.js',"tools:[{type:'web_search'",'Prospecting research must use controlled public web search');
includes('founder/index.html','Prospecting Center','Founder prospect review UI missing');
includes('founder/index.html','Sales & Leads','Founder navigation must expose Sales & Leads');
includes('founder/index.html','Approve to CRM','Prospects must require Founder approval before CRM entry');
includes('api/mw.js',"'founder': require('../server/api/founder')",'Founder API route missing');
includes('api/mw.js',"'founder/ai': require('../server/api/founder-ai')",'Founder AI route missing');
includes('assets/mw-web-analytics.js','mw_record_web_event','Website analytics client missing');
includes('supabase/migrations/20260920_founder_os_v1.sql','mw_founder_os_snapshot','Founder OS database snapshot RPC missing');
includes('supabase/migrations/20260920_founder_os_v1.sql','private.mw_is_founder()','Founder OS database role gate missing');
includes('supabase/migrations/20260920_founder_os_v1.sql','founder_ai_agents','Founder AI workforce schema missing');
includes('supabase/migrations/20260920_founder_os_v2_program_control.sql','mw_founder_program_control','Founder Program Control migration missing');
includes('supabase/migrations/20260920_founder_os_v3_ai_runs.sql','founder_ai_runs','Founder AI work-run audit table missing');
includes('supabase/migrations/20260920_founder_os_v4_management_intelligence.sql','mw_founder_customer_health','Founder customer-health intelligence missing');
includes('supabase/migrations/20260920_founder_os_v4_management_intelligence.sql','mw_founder_finance_snapshot','Founder finance intelligence missing');
includes('supabase/migrations/20260920_founder_os_v5_audit.sql','mw_audit_founder_os_change','Founder mutation audit trigger missing');
includes('supabase/migrations/20260920_founder_os_v6_operating_sops.sql','App Store / TestFlight Release Gate','Founder launch SOP seeds missing');
includes('supabase/migrations/20260920_founder_os_v7_launch_readiness.sql','mw_founder_launch_readiness','Founder launch-readiness RPC missing');
includes('supabase/migrations/20260920_founder_os_v8_launch_audit.sql','mw_audit_founder_launch_gates','Founder launch gate audit missing');
includes('supabase/migrations/20260920_founder_os_v9_launch_billing_gate.sql','internal_test_coach_entitlements','Founder launch billing gate correction missing');
includes('supabase/migrations/20260920_founder_os_v10_human_org_plan.sql','Chief Operating Officer','Founder human organization plan missing');
includes('supabase/migrations/20260920_founder_os_v11_notifications.sql','mw_founder_notifications_snapshot','Founder notification center migration missing');
includes('supabase/migrations/20260920_founder_os_v12_notification_sync.sql','mw_sync_founder_notifications','Founder notification sync missing');
includes('supabase/migrations/20260920_founder_os_v13_rls_intentionality_review.sql','fail-closed','Founder RLS intentionality review missing');
includes('supabase/migrations/20260920_founder_os_v14_security_snapshot.sql','mw_founder_security_snapshot','Founder live security snapshot missing');
includes('supabase/migrations/20260920_founder_os_v15_objectives.sql','mw_founder_ai_objectives_snapshot','Founder objective portfolio migration missing');
includes('server/api/founder.js',"section==='objectives'",'Founder objective API route missing');
includes('server/api/founder-ai.js','founder_ai_objectives','Founder AI objective creation missing');
includes('founder/index.html','COMPANY OBJECTIVES','Founder company objective UI missing');
includes('founder/index.html','Run Next Safe Task','Founder objective execution control missing');
includes('supabase/migrations/20260920_founder_os_v16_ai_playbooks.sql','mw_founder_ai_playbooks_snapshot','Founder AI playbook migration missing');
includes('server/api/founder-ai.js',"mode==='department_brief'",'Founder AI department briefing mode missing');
includes('founder/index.html','Department Leadership Briefs','Founder department briefing UI missing');
includes('founder/index.html','View Playbook','Founder AI employee playbook UI missing');
includes('supabase/migrations/20260920_founder_os_v17_partnerships.sql','mw_founder_partnerships_snapshot','Founder partnership migration missing');
includes('server/api/founder.js',"section==='partnerships'",'Founder partnership API route missing');
includes('server/api/founder-ai.js',"mode==='partnership_proposal'",'Founder partnership AI drafting mode missing');
includes('founder/index.html','BUSINESS DEVELOPMENT & PARTNERSHIPS','Founder partnership center missing');
includes('founder/index.html','Record as Sent','Founder proposal human-send recording control missing');
includes('supabase/migrations/20260920_founder_os_v18_ai_operating_queue.sql','mw_founder_ai_operating_queue_snapshot','Founder proactive AI operating queue missing');
includes('supabase/migrations/20260920_founder_os_v19_queue_reconciliation.sql','System signal resolved','Founder AI signal reconciliation missing');
includes('founder/index.html','Proactive AI Operating Queue','Founder proactive AI queue UI missing');
includes('supabase/migrations/20260920_founder_os_v20_ai_work_to_sop.sql','source_ai_task_id','Founder AI-to-SOP migration missing');
includes('server/api/founder.js',"action==='promote_ai_task_to_sop'",'Founder AI-to-SOP API action missing');
includes('founder/index.html','data-task-to-sop','Founder AI-to-SOP review control missing');
includes('founder/index.html','data-launch-ai','Founder launch AI prep control missing');
includes('founder/index.html','Launch AI Prep','Founder launch AI prep review missing');
includes('server/api/founder.js',"section==='security_review'",'Founder security review API route missing');
includes('founder/index.html','SECURITY DEFINER Inventory','Founder security inventory UI missing');
includes('founder/index.html','Settings & Tour','Founder Settings & Tour navigation missing');
includes('founder/index.html','Replay Full Founder Tour','Founder replayable tour missing');
includes('founder/index.html','FOUNDER_TOUR_VIEWS','Founder full-section tour plan missing');
includes('founder/index.html','querySelectorAll("#content button")','Founder live-button tour scan missing');
includes('founder/index.html','FOUNDER_TOUR_REFERENCE_CONTROLS','Founder hidden-control tour references missing');
includes('founder/index.html','maybeStartFounderTour','Founder first-access tour trigger missing');
includes('founder/index.html','FOUNDER_RESUME_VIEW_KEY','Founder self-healing resume state missing');
includes('founder/index.html','healFounderAuth','Founder automatic auth repair missing');
includes('founder/index.html','founderWatchdog','Founder session watchdog missing');
includes('founder/index.html','Connection interrupted','Founder offline self-recovery UX missing');
includes('founder/index.html','Automatic recovery was attempted','Founder bounded recovery fallback missing');

includes('server/api/founder.js',"action==='update_notification'",'Founder notification action missing');
includes('founder/index.html','FOUNDER NOTIFICATIONS','Founder notifications UI missing');

includes('founder/index.html','PEOPLE & ORGANIZATION','Founder People organization center missing');

includes('server/api/founder.js',"section==='launch'",'Founder launch-readiness API route missing');
includes('server/api/founder.js',"action==='update_launch_gate'",'Founder launch gate action missing');
includes('server/api/founder-ai.js',"mode==='triage_support'",'Founder support AI triage missing');
includes('founder/index.html','FULL LAUNCH READINESS','Founder Launch Readiness UI missing');
includes('founder/index.html','Customer Success Watch','Founder customer-success watch missing');
includes('founder/index.html','AI Support Triage','Founder support triage UI missing');

includes('server/api/founder-ai.js',"mode==='execute_task'",'Founder AI task execution mode missing');
includes('server/api/founder-ai.js','Oversight mode:','Founder AI oversight context missing');
includes('server/api/founder-ai.js','human_specialist_required','Founder AI specialist-review boundary missing');
includes('server/api/founder-ai.js','Qualified specialist review required','Founder AI specialist escalation language missing');
includes('founder/index.html','Run AI','Founder AI task execution control missing');
includes('founder/index.html','AI AUTONOMOUS','Founder AI oversight badge missing');
includes('founder/index.html','AI + FOUNDER APPROVAL','Founder approval oversight badge missing');
includes('founder/index.html','AI + HUMAN SPECIALIST','Human specialist oversight badge missing');
includes('supabase/migrations/20260921_founder_os_v22_expanded_ai_workforce.sql','strategy_officer','Chief Strategy Officer AI role missing');
includes('supabase/migrations/20260921_founder_os_v22_expanded_ai_workforce.sql','qa_automation','QA Automation AI role missing');
includes('supabase/migrations/20260921_founder_os_v22_expanded_ai_workforce.sql','trust_safety','Trust & Safety AI role missing');
includes('supabase/migrations/20260921_founder_os_v22_expanded_ai_workforce.sql','athlete_safety_medical','Athlete Safety AI role missing');
includes('supabase/migrations/20260921_founder_os_v22_expanded_ai_workforce.sql','human_specialist_required','AI oversight-mode governance missing');
includes('founder/index.html','OFFICIAL MW PROGRAM CONTROL','Founder Program Control UI missing');
includes('supabase/migrations/20260920_founder_os_v4_management_intelligence.sql','mw_founder_customer_health','Founder customer-health intelligence missing');
includes('supabase/migrations/20260920_founder_os_v4_management_intelligence.sql','mw_founder_support_triage_snapshot','Founder support triage migration missing');
includes('supabase/migrations/20260920_founder_os_v4_management_intelligence.sql','mw_founder_capture_kpi_snapshot','Founder KPI snapshot migration missing');
includes('supabase/migrations/20260920_founder_os_v5_audit.sql','mw_audit_founder_os_change','Founder OS audit trigger missing');
includes('supabase/migrations/20260920_founder_os_v6_operating_sops.sql','App Store / TestFlight Release Gate','Founder operating SOP seed missing');
includes('server/api/founder-ai.js',"mode==='triage_support'",'Support Manager AI triage mode missing');
includes('server/api/founder.js',"section==='customer_health'",'Founder customer-health API route missing');
includes('server/api/founder.js',"section==='kpi_history'",'Founder KPI history API route missing');
includes('founder/index.html','Run AI Triage','Founder support AI triage control missing');
includes('founder/index.html','Operating Contribution','Founder finance contribution view missing');
includes('founder/index.html','Visit → Signup','Founder website conversion funnel missing');
includes('founder/index.html','Cancellation scheduled','Coach cancellation status must be visible');
includes('founder/index.html','Access End','Athlete membership access end must be visible');
includes('founder/index.html','Scheduled to End','Sponsored seat ending status must be visible');
includes('server/api/founder.js','mw_founder_sponsor_seat_detail_snapshot','Founder sponsorship directory must load individual sponsored-seat details');
includes('supabase/migrations/20261203000004_founder_account_identity_directory.sql','mw_founder_account_identity_snapshot','Founder account directory identity RPC missing');
includes('founder/index.html','WEBSITE & GROWTH CENTER','Founder Website & Growth Center missing');
includes('founder/index.html','MW Website Design Team','Founder Website Design Studio request flow missing');
includes('founder/index.html','production publishing are not connected yet','Founder website execution connection gap must be visible');
excludes('founder/index.html','data-website-decision="approve_publish"','Website Studio must not present a publish action without a connected publisher');
includes('server/api/founder.js','Website production publishing is not connected','Website publish API must fail closed without its integration');
includes('server/api/founder-ai.js',"mode==='website_redesign'",'Founder AI website redesign mode missing');
includes('server/api/founder-ai.js','Website Design Studio exists inside Founder OS → Website & Growth.','Founder AI capability map missing Website Design Studio');
includes('server/api/founder-ai.js','Skool Content Center exists inside Founder OS → Skool Content.','Founder AI capability map missing Skool Content Center');
includes('founder/index.html','🎙 Speak to Founder AI','Founder AI microphone control missing');
includes('founder/index.html','🔊 Auto Voice: On','Founder AI auto-voice control missing');
includes('founder/index.html','data-agent-talk','AI employee direct conversation control missing');
includes('founder/index.html','🎙 Speak to Design Team','Website Design Team voice input missing');
includes('server/api/founder-ai.js',"'employee_chat'",'Direct AI employee conversation mode missing');
includes('server/api/speak.js',"coachType==='employee'",'AI employee text-to-speech authorization missing');
includes('server/api/transcribe.js',"gpt-4o-mini-transcribe",'Founder voice transcription endpoint missing');
includes('founder/index.html','Financial Source Coverage','CFO financial source coverage UI missing');
includes('supabase/migrations/20260921_founder_cfo_financial_source_registry.sql','founder_financial_sources','CFO financial source registry migration missing');
includes('supabase/migrations/20260921_founder_cfo_financial_source_registry.sql','financial_source_summary','CFO financial source snapshot coverage missing');
includes('api/mw.js',"'transcribe': require('../server/api/transcribe')",'Unified API gateway missing Founder voice transcription route');
includes('vercel.json','"source": "/api/transcribe"','Vercel voice transcription rewrite missing');
includes('vercel.json','microphone=(self)','Founder OS microphone permission policy missing');
includes('server/api/founder.js',"action==='review_website_project'",'Founder website project review action missing');
includes('supabase/migrations/20260921_founder_os_v23_website_design_studio.sql','founder_website_projects','Founder website project schema missing');
includes('supabase/migrations/20260921_founder_os_v23_website_design_studio.sql','approved_for_publish','Founder website publish gate missing');
includes('founder/index.html','SKOOL CONTENT CENTER','Founder Skool Content Center missing');
includes('founder/index.html','Generate 7-Day Plan','Founder Skool weekly generation control missing');
includes('founder/index.html','Copy for Skool','Founder Skool copy workflow missing');
includes('server/api/founder-ai.js',"mode==='generate_skool_week'",'Skool Content AI weekly generation mode missing');
includes('server/api/founder.js',"section==='skool'",'Founder Skool content API route missing');
includes('server/api/founder.js',"action==='update_skool_post'",'Founder Skool post update action missing');
includes('supabase/migrations/20260921_founder_os_v23_skool_content_center.sql','founder_skool_posts','Founder Skool content schema missing');
includes('supabase/migrations/20260921_founder_os_v23_skool_content_center.sql',"status in ('draft','approved','posted','skipped')",'Founder Skool review workflow missing');
includes('assets/mw-web-analytics.js','if(NATIVE)return false','Website analytics must exclude native app sessions');
includes('account/index.html',"MWWebAnalytics?.track('checkout_start'",'Web checkout-start tracking missing');
includes('coach/app.js',"MWWebAnalytics?.track('signup_complete'",'Coach web application completion tracking missing');

includes('coach/app.js','id="coachMembershipBack"','Coach membership back button missing');
includes('coach/app.js',"renderLogin('Your verified Coach profile is saved.",'Coach membership back button must return to Coach sign in without deleting verification');
includes('coach/styles.css','.coach-membership-back','Coach membership back button styling missing');


const coachPracticeLayout=read('coach/app.js');
const cockpitIndex=coachPracticeLayout.indexOf('class="practice-live-cockpit"');
const finishRosterIndex=coachPracticeLayout.indexOf('id="practiceTimingRoster"',cockpitIndex);
const moreControlsIndex=coachPracticeLayout.indexOf('id="practiceMoreControls"',cockpitIndex);
const setupDrawerIndex=coachPracticeLayout.indexOf('id="practiceSetup"',cockpitIndex);
ok(cockpitIndex>=0,'Coach Practice live cockpit missing');
ok(finishRosterIndex>cockpitIndex,'Coach Finish Line must live inside the live timing cockpit');
ok(moreControlsIndex>finishRosterIndex,'Secondary rep controls must come after the Finish Line');
ok(setupDrawerIndex>finishRosterIndex,'Practice Setup must come after the Finish Line');
includes('coach/app.js','Start → Tap Finish → Recover','Coach Practice live workflow label missing');
includes('coach/styles.css','.practice-live-cockpit','Coach Practice live cockpit styling missing');
includes('coach/styles.css','.practice-drawer','Coach Practice collapsed setup/control styling missing');

includes('api/mw.js',"'coach/practice-timing': require('../server/api/coach/practice-timing')",'Coach Practice timing gateway handler missing');
includes('vercel.json','"/api/coach/practice-timing"','Coach Practice timing rewrite missing');
includes('coach/app.js','const prescribedRepLimit=(athleteId)=>','Coach Practice prescribed rep limit missing');
includes('coach/app.js',"nextBtn.textContent=prescriptionFinished?'REPS COMPLETE':'NEXT REP'",'Coach Practice must stop Next Rep at the prescription limit');
includes('coach/app.js','prescribedReps:prescribedRepLimit(x.athleteId)','Coach Practice save payload must carry its prescribed rep limit');
includes('server/api/coach/practice-timing.js',"code:'rep_limit_exceeded'",'Coach Practice API must reject reps beyond the prescription');

includes('server/api/coach/practice-timing.js','rpc/mw_coach_commit_practice_session','Coach Practice saves must use the atomic canonical-history commit');
includes('server/api/coach/practice-timing.js','p_results:rows','Coach Practice atomic commit must carry canonical workout identity in each result');
includes('supabase/migrations/20261003025500_serialize_workout_completion_writes.sql','mw_coach_sync_practice_session_to_athlete','Atomic Practice commit must sync into canonical athlete history');
includes('coach/app.js','seasonPlanId:practicePlans[x.athleteId]?.seasonPlanId||null','Coach Practice save must preserve the captured athlete season/workout context');
includes('athlete/index.html',"source=g.some(x=>x.entry_source==='coach')?'COACH TIMED':'ATHLETE TIMED'",'Athlete Practice history must identify Coach-timed sessions');

includes('athlete/index.html','WEIGHT ROOM PROGRESSION','Athlete Progress must include weight-room progression');
includes('athlete/index.html','id="progressStrengthSessions"','Athlete Progress strength session count missing');
includes('athlete/index.html','id="progressStrengthExecution"','Athlete Progress strength execution metric missing');
includes('athlete/index.html','id="progressMaxPowerClean"','Athlete Progress current strength maxes missing');
includes('athlete/index.html','function renderWeightRoomProgressUI()','Athlete weight-room progression renderer missing');
includes('athlete/index.html',"String(x?.lifecycle_status||'')==='completed'",'Weight-room progression must count completed strength sessions');
includes('athlete/index.html','mwStrengthPerformanceRows','Weight-room progression must use saved detailed strength data');
includes('athlete/index.html','Current maxes are your established benchmarks.','Weight-room progression must distinguish current benchmarks from session history');
includes('athlete/index.html','async function saveStrengthFeel(w,day,feel)','Existing Strong / Normal / Heavy response must persist to MW');
includes('athlete/index.html',"p_feel:String(feel)",'Strength response RPC payload missing');
includes('athlete/index.html','session_feel,feel_recorded_at','Athlete strength history must load persisted session response');
includes('athlete/index.html','<span>AS PRESCRIBED</span>','Weight-room Progress must use low-friction completion quality instead of optional set-count logging');
includes('athlete/index.html','<span>RECENT RESPONSE</span>','Weight-room Progress must surface the existing session response');
includes('server/api/coach/performance.js','response_trend:strengthResponseTrend','Coach intelligence must receive strength response trend');
includes('server/api/coach/performance.js','as_prescribed_pct:asWrittenPct','Coach intelligence must receive strength completion quality');
includes('supabase/migrations/20260930_persist_strength_session_feel.sql','mw_set_own_strength_feel','Strength response persistence migration missing');
includes('athlete/index.html','id="progressStrengthSignal"','Weight-room Progress strength response signal missing');
includes('athlete/index.html','id="progressStrengthSprintRead"','Weight-room Progress sprint + strength interpretation missing');
includes('athlete/index.html','athlete_strength_max_history','Athlete Progress must load automatic max history');
includes('athlete/index.html','mw_set_own_strength_session_feel','Existing lift response UI must use the persisted strength-response RPC');
includes('supabase/migrations/20260930_weight_room_progression_v1.sql','athlete_strength_max_history','Weight-room max-history migration missing');
includes('supabase/migrations/20260930_weight_room_progression_v1.sql','mw_set_own_strength_session_feel','Full strength response persistence RPC missing');

includes('server/api/coach/performance.js','athlete_strength_max_history?select=athlete_id','Coach performance must load established strength max history');
includes('server/api/coach/performance.js','combined_signal:combinedStrengthSprintSignal','Coach performance must expose combined sprint + strength signal');
includes('server/api/coach/performance.js','max_progression:maxProgression','Coach performance must expose established max progression');
includes('server/api/coach/coach-mw.js','session_feel,feel_recorded_at','Coach MW must receive persisted lift response');
includes('server/api/coach/coach-mw.js','athlete_strength_max_history?select=athlete_id','Coach MW must receive established max history');
includes('server/api/coach/coach-mw.js','strengthMaxHistory:strengthMaxHistory||[]','Coach MW secured context must include strength max history');
includes('coach/app.js','Weight-Room Progression','Coach athlete detail must show weight-room progression');
includes('coach/app.js','Combined sprint + strength:','Coach athlete detail must show combined sprint + strength interpretation');




const athleteLoginHtml=read('athlete/index.html');
ok(athleteLoginHtml.indexOf('let mwStrengthPerformanceRows=[];')>=0,'Shared strength-performance state declaration missing');
ok(athleteLoginHtml.indexOf('let mwStrengthPerformanceRows=[];')<athleteLoginHtml.indexOf('function renderWeightRoomProgressUI()'),'Strength-performance state must exist before Progress rendering can run');
ok((athleteLoginHtml.match(/let mwStrengthPerformanceRows=\[\];/g)||[]).length===1,'Strength-performance rows must not be shadowed by a second lexical declaration');
includes('athlete/index.html',"console.error('MW post-auth hydration issue',e)",'Athlete post-auth UI hydration must be isolated from authentication');
includes('athlete/index.html',"if(authenticated&&mwSession?.access_token)",'Athlete sign-in must preserve an accepted session when downstream app startup fails');
includes('assets/mw-athlete-auth-v1.js','You are signed in. MW hit a temporary app-loading issue, but your session is safe.','Athlete sign-in must not expose raw feature exceptions as credential failures');


includes('server/api/coach/performance.js','entry_sources:[...new Set(reps.map(r=>r.entry_source','Coach intelligence must receive Practice timing provenance');
includes('supabase/migrations/20260929_unify_coach_athlete_practice_history.sql','mw_coach_sync_practice_session_to_athlete','Shared Coach/Athlete practice sync migration missing');


includes('coach/app.js',"if(!repStart&&!repElapsed&&!repResults.length){",'Coach Practice reset must recompute Start Rep availability even when earlier reps are stored');
includes('supabase/migrations/20260929_grant_coach_practice_timing_authenticated_crud.sql','grant select, insert, update, delete','Coach Practice timing authenticated table grants missing');



includes('coach/app.js',"function coachPracticeWorkoutComplete(a)",'Coach Practice Mode completion lock helper missing');
includes('coach/app.js',"WORKOUT COMPLETE",'Coach Practice Mode must visibly lock completed athlete workouts');
includes('coach/app.js',"if(coachPracticeWorkoutComplete(a)||practicePlans[a.id]?.error)return false;",'Coach Practice Mode must exclude completed athletes and unavailable prescriptions from live timing');
includes('coach/app.js',"const timable=()=>visible().filter(a=>athleteEligibleForRep(a))",'Coach Practice Mode must gate live timing through authoritative eligibility');
includes('server/api/coach/practice-timing.js',"completedCurrentWorkouts",'Coach practice timing API must check authoritative workout completion');
includes('server/api/coach/practice-timing.js',"workout_already_completed",'Coach practice timing API must reject duplicate completed-workout timing');

includes('athlete/index.html','/assets/mw-web-analytics.js','Athlete web entry analytics missing');
includes('coach/index.html','/assets/mw-web-analytics.js','Coach web entry analytics missing');



const accountHtml=read('account/index.html');
ok((accountHtml.match(/<!doctype html>/gi)||[]).length===1,'Account page must contain exactly one document');
ok((accountHtml.match(/<\/html>/gi)||[]).length===1,'Account page must contain exactly one closing html tag');




const signup=read('athlete/signup.html');
ok(signup.includes('id="dob"')&&signup.includes('id="last"'),'athlete signup must collect last name and DOB');
ok(signup.includes('date_of_birth:dob'),'athlete signup must send DOB in auth metadata');
ok(signup.includes('ageAtLeast13'),'athlete signup must enforce 13+ before submit');
includes('privacy.html','users age 13 or older','privacy policy must state 13+ athlete eligibility');
includes('terms.html','at least 13 years old','terms must state 13+ athlete eligibility');
includes('supabase/migrations/20260915_disable_athlete_annual_until_approved.sql','annual_enabled = false','athlete annual billing must remain disabled');

const pricing=read('server/api/pricing.js');
ok(!pricing.includes('SUPABASE_SERVICE_ROLE_KEY'),'public pricing endpoint must never select the service-role key');
includes('server/api/pricing.js',"version:'3.0.16'",'pricing API version mismatch');
includes('server/api/status.js',"version:'mw-dynasty-3.0.16'",'status API version mismatch');

// Ensure no actual secret material is packaged.
function walk(dir){let out=[];for(const n of fs.readdirSync(dir)){const p=path.join(dir,n);const s=fs.statSync(p);if(s.isDirectory())out=out.concat(walk(p));else out.push(p)}return out}
const textExt=new Set(['.js','.html','.json','.txt','.md','.sql','.swift','.plist','.xcconfig','.pbxproj','.webmanifest']);
for(const f of walk(root)){if(!textExt.has(path.extname(f))&&!f.endsWith('project.pbxproj'))continue;const t=fs.readFileSync(f,'utf8');ok(!/sk-proj-[A-Za-z0-9_-]{12,}/.test(t),`OpenAI secret appears packaged in ${path.relative(root,f)}`);ok(!/sb_secret_[A-Za-z0-9_-]{12,}/.test(t),`Supabase secret appears packaged in ${path.relative(root,f)}`);}

// Local HTML asset/link integrity for launch pages.
const htmlFiles=walk(root).filter(f=>f.endsWith('.html'));
for(const f of htmlFiles){const t=fs.readFileSync(f,'utf8');const re=/(?:src|href)=["']([^"']+)["']/g;let m;while((m=re.exec(t))){const v=m[1];if(/^(?:https?:|mailto:|tel:|data:|javascript:|#)/.test(v))continue;const raw=v.split(/[?#]/)[0];if(!raw)continue;let target=raw.startsWith('/')?path.join(root,raw.slice(1)):path.resolve(path.dirname(f),raw);if(fs.existsSync(target)&&fs.statSync(target).isDirectory())target=path.join(target,'index.html');if(!fs.existsSync(target)&&fs.existsSync(target+'.html')&&require('./vercel.json').cleanUrls)target+='.html';if(raw==='/api/companion-bootstrap'&&require('./vercel.json').rewrites.some(r=>r.source===raw&&r.destination==='/api/mw?route=companion-bootstrap')&&read('api/mw.js').includes("'companion-bootstrap': require('../server/api/companion-bootstrap')"))continue;if(!fs.existsSync(target)&&raw.startsWith('/')){const response={statusCode:0,setHeader(){},end(){}};if(require('./server/lib/mw-marketing-pages').serveMarketing({method:'HEAD'},response,raw)&&response.statusCode===200)continue;}ok(fs.existsSync(target),`Missing local link from ${path.relative(root,f)} -> ${v}`);}}

if(failures.length){console.error('MW launch integrity FAILED');for(const f of failures)console.error(' - '+f);process.exit(1)}
console.log('PASS: MW Dynasty V3.0.16 launch-integrity checks');
