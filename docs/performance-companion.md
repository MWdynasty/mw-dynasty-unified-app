# Performance Companion integration
Work on feature/performance-companion only. Public release requires founder approval.
- Tested locally: training pathway decisions, workout validation, private storage, authenticated RPCs, retry identity, athlete isolation, expired sessions and consent. Run node test-performance-companion-db.js, node test-training-pathway.js and node test-external-workout-validation.js.
- Applied storage migration to MW Dynasty Season Intelligence Test (nktemtmsfhjcgjvkavrm). Phase 1 Staging lacks mw_current_session_active and mw_my_feature_access. Do not point tests at production.
- Baseline npm test stops at test-public-marketing.js:31 on untouched f9de09a (expected 2, actual 1).
- Pending: Smart Entry and dashboard activation, program and direct database authority guards, assessed return to Velocity, editable Smart Log voice/text review, calendar, history and evidence consumers, existing account regression, authenticated preview, native compile/sign and iPhone validation.

## Preview dashboard milestone
- Implemented the preview-only external Smart Entry choice, persisted-pathway redirect, authenticated logging/history API and companion screen. The existing independent and connected screens still need end-to-end regression.
- Smart Log supports typed input, browser speech recognition where available, review/edit, explicit confirmation and retry identity. The calendar groups practice records by selected month. The parser recognizes explicit distance, time, sets, reps and weights; unmatched language stays in the original summary.
- node test-performance-companion-ui.js passed with a simulated browser and network interruption. Physical voice capture and authenticated Vercel execution remain unverified.
- Gateway blocks existing MW program, pace, season and performance endpoints for the external pathway in preview. Direct Supabase writes, transition reassessment and all three intelligence consumers still need integration.

## Return, evidence and native candidate
- Implemented an atomic return transaction with fresh Smart Entry assessment, rollback on hold/review, retained history, and conservative Foundation placement. Database triggers guard self-service program state, entry, completion and season-plan writes while external. Local PostgreSQL exercised successful return, held return, prior locked assessment, denied post-transition writes and historical readback. Validate concurrent coach assignment, legacy direct writes and staging rollout before launch.
- Implemented companion Progression timing groups and Season Intelligence monthly volume, days and strength sets. Coach Mus uses the same monthly evidence after existing AI sharing consent. Authenticated AI response and physical dictation remain unverified.
- Preview alias is mwdynastyunifiedappv31tiered13plusdeploy-git-f-3df147-mw-sprint.vercel.app. Dashboard commit ed705c1 returned 200 for the page and bootstrap and 401 for the anonymous data API. Use the branch alias for browser testing because its content security policy permits the test database.
- First migration applied to Season Intelligence Test. Second migration requires Supabase connector confirmation. Verify installed functions and run an authenticated synthetic account test before declaring staging ready.
- npm run test:companion passes five suites. Running the 58 existing package-script test files separately produced 53 passes. The five failures reproduced on f9de09a: public marketing, shared season flow, athlete button wiring, launch integrity and AI sharing client. Diagnose the assertions and real entry points before release.
- Prepared iOS 3.0.17 candidate build 20 and updated microphone/speech descriptions. Verify Apple build number availability, macOS compile, signed archive, physical iPhone, TestFlight and final release approval. Production feature activation still requires a reviewed rollout gate.
