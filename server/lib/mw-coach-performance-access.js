'use strict';

function coachRepTrackingEnabled(tier){
  return ['intelligence','mw_sprint_performance'].includes(String(tier||''));
}

module.exports={coachRepTrackingEnabled};
