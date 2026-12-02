'use strict';
const companionPreview = process.env.VERCEL_ENV === 'preview'
  && process.env.VERCEL_GIT_COMMIT_REF === 'feature/performance-companion';
module.exports = { companionPreview };
