# Founder OS revenue and customer intelligence
Approved scope: integrate into existing growth initiative and PR #288; no separate app or database. Base44 leads design, existing repository remains production source.

## Executive experience
Six daily questions remain the homepage. Drill down into financial, customer, growth, department, business health and CEO action centers. Preserve existing navigation and workflows.

## Reporting requirements
- Revenue: actual collected cash, refunds, failed payments, discounts, sponsorships, outstanding amounts, MRR/ARR, new/expansion/contraction/churned recurring revenue, by membership and billing channel. Reconcile payment events, avoid duplicate revenue and distinguish cash from run rate.
- Acquisition: first and last known source, campaign, referral, influencer, coach invitation, website and App Store where available; unknown stays unknown. No private identifiers in campaign URLs.
- Conversion: unique visitors, membership page views, signup starts, account creation, checkout, confirmed paid membership; define cohort and time window; deduplicate events and distinguish trials/free accounts.
- Retention: new, cancelled, reactivated, upgrades, downgrades, net growth, churn, cancellation reasons, failed payments and engagement; distinguish cancellation request from access expiration.
- Geography: aggregate country/state/city, revenue and membership mix; suppress small groups, no exact addresses; label source and confidence.
- Marketing: spend, attributable paid customers, CAC, ARPU, estimated LTV, ROAS and net revenue retention; show assumptions and unavailable denominators. Never present revenue as profit.
- Evolve coach sharing: invitations, acceptance, unique free observer accounts, paid upgrades and attributed revenue. Keep observer access separate from coach assignment and preserve athlete consent and pathway.
- Annual revenue goal: configurable initial target $250,000; actual recognized revenue period and cash collections separately labeled; monthly and weekly planning targets; never treat ARR as earned revenue.

## Implementation and release gates
Audit existing Founder OS endpoints, Stripe and App Store evidence, membership records, analytics, campaign and referral infrastructure before extending. Reuse authoritative sources; keep calculations and configuration server-side. Enforce founder-only authorization, aggregation, idempotency and audit trails. Provide period and membership filters, source freshness, explicit missing-data states and reconciliation tests. Test responsive layout, zero vs missing, duplicates, refunds, churn, attribution and permissions. No production deployment, external outreach, billing changes or App Store submission without explicit approval. Do not interfere with ongoing iOS repairs.
