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

## PR 288 verification notes

- Headquarters uses the Innovation Lab department matrix and KPI rail as the design reference. Revenue & Offers, Growth Systems, Needs Attention and Marketing & Sales remain inside Founder OS. Presentation Center opens Marketing & Sales for both decks.
- The lifecycle migration follows the observer and acquisition migrations. It reads existing records under the active founder check. It does not enable observer rollout. Access retention compares stored intervals at two endpoints, including trials. Revisions and missing historical periods can affect comparisons. A plan switch may count in both a lost and a gained group.
- Source counts use first and last recorded events within a 30-day session window. Ties with conflicting sources become unknown. The allowlist prevents exposing raw tags. Counts describe sessions, not unique paying people.
- Collections uses the existing live Stripe key with read access to charges and refunds. It reads USD records by creation timestamp through the last complete second, with separate refund windows. A timeout, unsupported currency, inconsistent duplicate or incomplete page makes the report unavailable. Captured amounts can include tax or non-membership activity. They exclude payout reconciliation, fees, disputes and Apple. Refunds may relate to earlier charges. The annual planning target defaults to $250,000 and accepts FOUNDER_ANNUAL_GOAL_CENTS on the server.
- Verified recognized revenue, consolidated progress, paid campaign CAC, profitability and plan-level receipts need reconciled statements and a stable link from payment to plan and acquisition cohort. Do not use submitted signups or current plan prices to fill those gaps.
- The optional AI suggestion uses the configured OpenAI model and a fixed brief without CRM fields. Founder review stores the edited draft through the existing approval workflow. There is no delivery tool.
- Run npm test with the locked dependencies. Test data is synthetic. The DOM checks cover rendering and filter changes, not pixel layout or live provider connectivity.
