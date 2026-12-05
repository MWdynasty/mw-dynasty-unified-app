module.exports=async function founderAutonomousTask(req,res){
  const {default:handle}=await import('../../supabase/functions/_shared/founder-autonomous-task.mjs');
  return handle(req,res);
};
