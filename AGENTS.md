# MW Dynasty universal release policy

Every approved MW Dynasty product change is global by default. This applies to MW Velocity, MW Evolve, Coach Core, Coach Intelligence, Coach Velocity, the athlete app, the coach app, shared services, and every existing and future account in Supabase.

Never implement, deploy, test, style, label, or route a product change for only one email address, account ID, founder account, pilot account, roster, or test identity unless the request explicitly names that limited scope. A record may be used as a fixture for testing, but it must never be the condition that determines who receives the released product behavior.

A global change must use shared code, shared configuration, or a data migration that reaches all eligible Supabase records. It must not require manual account-by-account updates. If a change cannot safely reach all eligible accounts, stop before release and report the specific limitation.

Roles, subscription tiers, permissions, training pathways, personal records, roster membership, billing, and coach authority remain account-specific. They determine access to the appropriate feature and data. They must not create a different visual system, navigation structure, wording, quality level, layout architecture, or version of a shared feature.

Design and architecture policy: an approved change to a visual system, layout, navigation, component, page architecture, shared wording, or interaction pattern applies to every eligible account in the named MW Dynasty platform. An approved shared coach change applies to Coach Core, Coach Intelligence, and Coach Velocity. An approved shared athlete change applies to MW Velocity and MW Evolve. Tier names and tier-only tools may differ, but every tier uses the same premium MW Dynasty design system and its corresponding shared screen architecture.

For every approved change, verify each applicable state before production:
- Athlete account states: MW Velocity, MW Evolve independent, MW Evolve coach-connected, sponsored access, new account, returning account, empty data, and populated data.
- Coach account states: Coach Core, Coach Intelligence, Coach Velocity, new account, returning account, empty roster, and populated roster.
- Shared surfaces: direct links, mobile navigation, web session, and production assets.

For Supabase changes, confirm the migration or query is set-based, scoped to all eligible records, idempotent where practical, and preserves unrelated data. Do not alter subscription, billing, permission, roster, training, benchmark, or personal records merely to make accounts appear alike.

Before release, document the eligibility rule in the change and add or update regression coverage for the account states affected. Production verification must state what is universal, what is tier-gated, and which physical-device checks remain unverified.
