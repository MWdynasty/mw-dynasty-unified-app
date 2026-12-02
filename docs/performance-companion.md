# Performance Companion release checklist

Work on feature/performance-companion. Founder approval is required for public release. Customer billing products and the production database have not been changed.

| Area | State | Evidence or next verification |
| --- | --- | --- |
| Smart Entry and eligibility | Implemented in preview | Existing individual_full entitlement. Database derives ownership, active session and connected-coach precedence. Complete the real signed-in browser journey for each role. |
| Private storage and integrity | Tested | PostgreSQL tests cover isolation, confirmation, invalid entries, expired sessions and retry conflicts. External records carry self-reported provenance, separate from verified PRs and MW completions. |
| Smart Log and calendar | Implemented and fixture-tested | Editable description, explicit-quantity extraction, confirmation, idempotent retries, monthly dates and history. Browser speech support and native on-device dictation need real microphone testing. |
| Progression, Season Intelligence, Coach Mus | Implemented in Companion | Timing results grouped by distance, timing method and intent. Monthly volume and training days use confirmed records. Coach Mus receives monthly totals after existing consent. Verify a real consented model response in preview. |
| Return to Velocity | Tested locally and on isolated database | A fresh assessment ran despite a prior locked assessment. Record history survived successful return. Held or rejected return preserves authority. Test concurrent tabs, coach connection, and a newly accepted coach invitation in preview. |
| Staging | All three migrations applied | MW Dynasty Season Intelligence Test (nktemtmsfhjcgjvkavrm). scripts/test-companion-staging.sql passed under authenticated role in a rolled-back transaction with synthetic membership and no external billing calls. Phase 1 Staging lacks required pre-existing membership/session functions. First-time Velocity placement without a pre-existing program-state row also passed in the test database. |
| Vercel | HTTP smoke tested | f68346a: build-info identified the correct branch and SHA; bootstrap enabled; dashboard HTTP 200; data API HTTP 401 without a session. Use the branch alias below for authenticated browser testing. |
| Existing experiences and memberships | Local regression suites passed | npm test, npm run test:workout-identity-db, npm run test:coach-access, npm run test:companion. Updated stale assertions for existing marketing, settings, consent and build behavior. Also check actual independent and coach-connected test accounts. |
| iPhone | Candidate source prepared | Version 3.0.17 build 20. Unsigned GitHub Actions and Codemagic compile checks configured on feature branch push. Confirm successful macOS build, available build number, physical microphone permission/denial, cancellation, review and save. Verify signed archive and TestFlight receipt before requesting release approval. |
| Release | Held | Production activation requires the approved database rollout and the explicit MW_PERFORMANCE_COMPANION_ENABLED=true environment setting. The default is disabled. Verify no competing program via old clients, physical iPhone, StoreKit regression and final founder approval. |

## Preview
https://mwdynastyunifiedappv31tiered13plusdeploy-git-f-3df147-mw-sprint.vercel.app/athlete/

## Reproduce
Run npm ci, npm test, npm run test:companion, npm run test:workout-identity-db and npm run test:coach-access. Use only the isolated test database for the staging fixture. For simulator testing, set MW_COMPANION_PREVIEW=1 in the Debug scheme launch environment. The preview origin cannot access purchase, restore or subscription management bridges.
