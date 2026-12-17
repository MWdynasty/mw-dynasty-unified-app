-- Enable the Athlete-initiated MW Evolve Coach observer path in production.
-- This grants only relationship-scoped read-only practice visibility; it does not grant Coach tools or billing access.
update private.mw_evolve_observer_rollout set enabled=true where singleton=true;
