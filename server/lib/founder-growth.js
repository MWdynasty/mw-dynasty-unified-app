'use strict';

function annualGoal(){
  const cents=Number(process.env.FOUNDER_ANNUAL_GOAL_CENTS);
  return Number.isSafeInteger(cents)&&cents>0?cents:25000000;
}

// Use separate event windows. A refund this year can belong to last year's charge.
async function collections(period='year',now=new Date()){
  const key=process.env.STRIPE_SECRET_KEY||'';
  if(!/^(sk|rk)_live_/.test(key))throw Error('Live reporting unavailable');
  const end=Math.floor(now.getTime()/1000);
  const start=period==='30d'?end-30*86400:Date.UTC(now.getUTCFullYear(),0,1)/1000;
  const signal=AbortSignal.timeout(8500);
  async function total(resource){
    const query=new URLSearchParams({'created[gte]':start,'created[lt]':end,limit:100});
    const seen=new Map();
    const campaigns=new Map();
    const memberships=new Map();
    let cents=0,failed=0,pending=0;
    for(let page=0;page<100;page++){
      const response=await fetch('https://api.stripe.com/v1/'+resource+'?'+query,{
        headers:{Authorization:'Bearer '+key},signal,redirect:'error'
      });
      if(!response.ok)throw Error('Provider unavailable');
      const {data,has_more}=await response.json();
      if(!Array.isArray(data)||typeof has_more!=='boolean')throw Error('Incomplete list');
      for(const row of data){
        const amount=resource==='charges'?row.amount_captured:row.amount;
        if(!row.id||row.livemode!==true||row.currency!=='usd'||!Number.isSafeInteger(amount)||amount<0||
          !Number.isInteger(row.created)||row.created<start||row.created>=end||
          !['succeeded','pending','failed','requires_action','canceled'].includes(row.status))
          throw Error('Unsupported record');
        const signature=[amount,row.status,row.paid,row.captured].join('/');
        if(seen.has(row.id)){
          if(seen.get(row.id)!==signature)throw Error('Conflicting records');
          continue;
        }
        seen.set(row.id,signature);
        if(row.status==='failed')failed++;
        else if(row.status==='pending'||row.status==='requires_action')pending++;
        else if(row.status==='succeeded'){
          if(resource==='charges'&&amount>0&&(row.paid!==true||row.captured!==true))throw Error('Capture mismatch');
          cents+=amount;
          if(resource==='charges'){
            const plan=String(row.metadata?.mw_plan_code||'');
            const membershipKey=plan||'unmatched';
            const membership=memberships.get(membershipKey)||{plan_code:plan||null,provider:'stripe',paid_charges:0,paid_cents:0};
            membership.paid_charges++;
            membership.paid_cents+=amount;
            memberships.set(membershipKey,membership);
            const source=String(row.metadata?.mw_campaign_source||'');
            const campaign=String(row.metadata?.mw_campaign||'');
            if(source&&campaign&&['mw-referral','mw-influencer'].includes(source)&&/^mw-[a-z0-9]{8,24}$/.test(campaign)){
              const key=source+'|'+campaign;
              const current=campaigns.get(key)||{source,campaign,paid_charges:0,paid_cents:0};
              current.paid_charges++;
              current.paid_cents+=amount;
              campaigns.set(key,current);
            }
          }
          if(!Number.isSafeInteger(cents))throw Error('Overflow');
        }
      }
      if(!has_more)return {cents,failed,pending,campaigns:[...campaigns.values()],memberships:[...memberships.values()]};
      if(!data.length)break;
      query.set('starting_after',data.at(-1).id);
    }
    throw Error('Incomplete period');
  }
  const [charges,refunds]=await Promise.all([total('charges'),total('refunds')]);
  return {start,end,charges,refunds,afterRefunds:charges.cents-refunds.cents,paid_attribution:charges.campaigns.length?charges.campaigns:null,membership_collections:charges.memberships};
}

async function draftCoachMessage(){
  if(!process.env.OPENAI_API_KEY)throw Error('AI unavailable');
  // No CRM fields or tools are sent to the model.
  const r=await fetch('https://api.openai.com/v1/responses',{
    method:'POST',signal:AbortSignal.timeout(15000),
    headers:{Authorization:'Bearer '+process.env.OPENAI_API_KEY,'Content-Type':'application/json'},
    body:JSON.stringify({model:process.env.OPENAI_MODEL||'gpt-4.1-mini',store:false,
      input:'Draft only the plain text body of a short invitation from Mus Williams, founder of MW Dynasty, to a sprint coach. Ask if they would try logging one practice and finding the results with sample data in our planned 20-coach pilot. Ask what would make it useful weekly. No links, prices, claims, invented details, commitments or placeholders. Under 100 words.'})
  });
  if(!r.ok)throw Error('Draft unavailable');
  const result=await r.json();
  const draft=result.output?.find(x=>x.type==='message')?.content?.find(x=>x.type==='output_text')?.text?.trim();
  if(result.status!=='completed'||!draft||draft.length>1100)throw Error('Incomplete draft');
  return draft;
}
module.exports={collections,annualGoal,draftCoachMessage};
