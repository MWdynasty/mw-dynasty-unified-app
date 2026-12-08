'use strict';
const stagingHosts = new Map([
  ['feature/performance-companion','mwdynastyunifiedappv31tiered13plusdeploy-git-f-3df147-mw-sprint.vercel.app'],
  ['fix/evolve-progression-log-sync-20261207','mwdynastyunifiedappv31tiered13plusdeploy-git-f-8a6847-mw-sprint.vercel.app']
]);
const stagingHost = process.env.VERCEL_ENV === 'preview' && stagingHosts.get(process.env.VERCEL_GIT_COMMIT_REF);
const companionPreview = Boolean(stagingHost);
// Production activation is a separate release operation after migrations.
const companionEnabled = companionPreview || (process.env.VERCEL_ENV === 'production'
  && process.env.MW_PERFORMANCE_COMPANION_ENABLED === 'true');
module.exports = { companionPreview, companionEnabled, stagingHost };
