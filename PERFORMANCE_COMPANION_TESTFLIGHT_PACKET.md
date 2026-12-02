# Performance Companion — TestFlight and App Store handoff

Candidate: MW Dynasty 3.0.17 (Build 21)
Branch: `feature/performance-companion`  
Public production release: **not approved**

## Build separation

| Candidate | Web origin | Native access | Purpose |
| --- | --- | --- | --- |
| Internal Companion TestFlight | Isolated Vercel preview | Smart Log on-device speech only; StoreKit, notifications and other privileged bridges remain disabled | Physical iPhone Companion QA without touching production data |
| Public App Store candidate | `https://app.mwdynasty.com/` | Normal production native bridges | Build only after staging passes, production migrations are separately approved, and the founder gives final release approval |

The staging origin is accepted only when the signed archive contains the exact `MWCompanionPreviewHost` value. Codemagic adds that value only on `testflight-performance-companion`. It is absent from every other signed branch.

## Physical iPhone acceptance checklist

Use an internal test account, never a customer account.

1. Install 3.0.17 (21) from TestFlight. If the private preview asks for a link, paste the active Vercel share link for this branch. Confirm Athlete Home shows **Performance Companion** after sign-in.
2. Sign in with an entitled synthetic athlete and select **I train with a coach outside MW Dynasty**.
3. Deny microphone or speech permission once. Confirm Smart Log explains that typed entry is still available and does not save a workout.
4. Enable both permissions in iPhone Settings, start voice entry, speak “four by one hundred meters in twelve point five seconds with two minutes rest,” and stop recording.
5. Confirm the transcript becomes editable structured workout fields and no record exists before athlete confirmation.
6. Edit one field, choose timing method and training intent, confirm, and verify exactly one history record appears after reopening the app.
7. Repeat the save action during a slow connection and verify retry does not create a duplicate.
8. Record a strength session and verify the calendar, Workout History, Progression and Season Intelligence reflect confirmed evidence only.
9. Confirm Coach Mus describes evidence only after consent and does not replace the external coach or prescribe a conflicting program.
10. Confirm MW Velocity workout/program endpoints are unavailable while external-coach authority is active.
11. Connect an MW coach test account. Confirm coach authority supersedes Companion, history remains visible, and external logging is blocked.
12. Disconnect the test coach. Confirm the dormant Companion pathway returns with all prior history.
13. Return to MW Velocity, complete the fresh assessment, and confirm the new program begins without deleting Companion history.
14. Regression-check independent Athlete, coach-connected Athlete, Coach, purchase/restore/manage-subscription, notifications and account deletion in the production-origin candidate—not the staging-origin build.

## Evidence required before App Store submission

- Codemagic signed archive succeeded and App Store Connect processed the candidate build.
- The physical checklist above is recorded with device model, iOS version, tester, date and screenshots for failures.
- StoreKit sandbox purchase, restore, plan change and subscription-management regression passed on a production-origin release candidate.
- App Privacy answers include workout/performance data and voice transcription behavior as implemented.
- Athlete and Coach review credentials are active and contain no real customer data.
- Production database migration plan is reviewed separately; no staging fixture or synthetic account remains.
- `MW_PERFORMANCE_COMPANION_ENABLED` remains unset/false in production until final approval.
- Founder gives final approval before production migration, public release or feature activation.

## Current hold points

- Physical iPhone microphone, permission-denial, cancellation and background/foreground behavior are unverified.
- The founder’s Codemagic build overview shows build index **39** finished on `testflight-performance-companion` at `303a7a6`, with a signed IPA artifact and App Store distribution step. Codemagic’s index is distinct from the app’s bundle build number. App Store Connect processing, receipt, and physical installation still need independent evidence.
- Feature commit `7c8d6ea` adds individual rep and set editing, preserves explicit recovery in the spoken checklist example, and discards cancelled browser dictation callbacks. For the internal archive, verify that its preview web origin serves this feature revision or a descendant before running items 4–8.
- Local regression commands passed: `npm test`, `npm run test:companion`, `npm run test:workout-identity-db`, and `npm run test:coach-access`. The Companion UI fixture simulated speech input, discarded a stale transcript, checked 120 seconds of recovery, edited one rep from 12.5 to 12.7 seconds, and checked that the retry sent the same reviewed payload. The disposable PostgreSQL suite separately exercised retry and authorization behavior.
- Physical checklist items 1–14 remain open. Record device, iOS version, build, preview revision, tester, date, and per-item result. Use a disposable sandbox identity for item 14 and keep live customer data outside the test.
- Public production rollout remains intentionally blocked.

Build 20 appeared in the founder’s TestFlight screenshot. The iPhone recording showed the athlete evaluation without the Companion option. The founder also reported that External practice history was absent in Settings. The protected preview serves Companion, while unauthenticated navigation redirects to Vercel sign-in. Build 21 adds in-app access via a private preview link; physical verification is pending. Opening the new Home button does not switch training plans. Eligible athletes can opt in, and other signed-in preview athletes can try a Smart Log entry without saving it.
