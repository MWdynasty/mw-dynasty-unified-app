'use strict';
const companionPreview = process.env.VERCEL_ENV === 'preview'
  && process.env.VERCEL_GIT_COMMIT_REF === 'feature/performance-companion';
// Production activation is a separate release operation after migrations.
const companionEnabled = companionPreview || (process.env.VERCEL_ENV === 'production'
  && process.env.MW_PERFORMANCE_COMPANION_ENABLED === 'true');
module.exports = { companionPreview, companionEnabled };
