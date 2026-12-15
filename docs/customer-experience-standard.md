# MW Dynasty customer experience standard

Complexity belongs in the back office. Simplicity belongs in the customer experience.

Base44 is the primary design and prototyping environment for the growth initiative. The existing repository remains the production implementation source. Reuse existing systems; do not create parallel customer databases or billing systems.

## Customer-facing architecture
- Two entry points: Athlete and Coach.
- MW Velocity: guided training. MW Evolve: development tracking under an existing coach.
- Coach Core: manage athletes. Coach Intelligence: understand development. Coach Velocity: MW training system. Existing plan entitlements remain authoritative.
- Invite My Coach is an MW Evolve sharing feature, not a fourth coach membership. The free coach view is read-only, limited to explicitly shared athlete development. No training authority, paid tools, automatic subscription, or change to athlete pathway. Sharing must be revocable, scoped, authenticated, and subject to applicable minor safeguards.
- Provide a clear optional link to existing coach memberships and pilot application; no automatic enrollment.

## Across all platforms
Keep formulas, classification, permissions, configuration, audit trails, and automation in the back office. Show clear outcomes and relevant next actions. Use plain language, consistent names, progressive disclosure, accessible mobile layouts, and no unnecessary choices. Founder OS surfaces executive metrics with operational detail available on demand.

## Release gates
Base44 prototype review; integration into existing code; verify access boundaries, revocation, unchanged athlete pathway, existing paid entitlements, no billing side effects, responsive accessibility, and regression tests. Do not interfere with iOS release repairs. No production deployment, App Store submission, external outreach or billing changes without explicit founder approval.
