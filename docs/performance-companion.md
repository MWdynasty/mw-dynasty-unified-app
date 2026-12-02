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
