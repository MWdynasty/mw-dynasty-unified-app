'use strict';
// Pure decision helper. Not an authorization boundary or a persisted state.
// Callers must supply server-verified access and coach relationship.
function resolveTrainingPathway({access,coachConnected,requestedPathway,persistedPathway}={}){
  if(!access||access.has_access!==true)throw new Error('Active athlete access required');
  if(typeof coachConnected!=='boolean')throw new Error('Coach relationship must be verified');
  const allowed=['independent','coach_connected','external_coach'];
  for(const value of [requestedPathway,persistedPathway]){
    if(value!=null&&!allowed.includes(value))throw new Error('Invalid training pathway');
  }
  if(coachConnected){
    if(requestedPathway&&requestedPathway!=='external_coach'&&requestedPathway!=='coach_connected')throw new Error('Resolve coach assignment before switching');
    // Every connected athlete uses the MW Evolve athlete experience. The
    // connected coach's product (Core, Intelligence, or Velocity) controls
    // what data is delivered; it does not create a fourth athlete pathway.
    return {pathway:'external_coach',dashboard:'performance_companion',trainingAuthority:'connected_coach',externalLogging:false,mwProgramming:false};
  }
  const pathway=requestedPathway??persistedPathway??'independent';
  if(pathway==='coach_connected')throw new Error('Active coach connection required');
  if(pathway==='external_coach'){
    if(access.smart_entry!==true||access.mw_training_system!==true||access.access_mode!=='individual_full')throw new Error('Eligible individual membership required');
    return {pathway,dashboard:'performance_companion',trainingAuthority:'external_coach',externalLogging:true,mwProgramming:false};
  }
  if(persistedPathway==='external_coach')throw new Error('Training transition assessment required');
  return {pathway,dashboard:'existing',trainingAuthority:'mw_velocity',externalLogging:false,mwProgramming:access.mw_training_system===true};
}
module.exports={resolveTrainingPathway};
