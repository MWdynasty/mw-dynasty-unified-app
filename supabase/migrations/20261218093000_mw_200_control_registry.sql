-- MW Dynasty 200-control registry: 10 domains x 20 enforceable controls.
-- Controls begin as planned until an implementation source and evidence are
-- attached; Founder OS must not represent planned controls as active.
with domains(code,platform) as (values
 ('ID','identity'),('AUTHZ','authorization'),('SYNC','synchronization'),
 ('DATA','data_integrity'),('AI','ai_governance'),('API','api'),
 ('DB','database_privacy'),('BILL','billing_entitlements'),
 ('OBS','monitoring_audit'),('REC','recovery_continuity')
), controls(n,name) as (values
 (1,'Identity inventory'),(2,'Server-side verification'),(3,'Session expiry'),
 (4,'Refresh-token protection'),(5,'Device/session revocation'),(6,'MFA readiness'),
 (7,'Role separation'),(8,'Relationship scope'),(9,'Least privilege'),
 (10,'Input validation'),(11,'Rate limiting'),(12,'Replay protection'),
 (13,'Freshness metadata'),(14,'Audit evidence'),(15,'Drift detection'),
 (16,'Alerting and escalation'),(17,'Safe retry policy'),(18,'Circuit breaker'),
 (19,'Recovery procedure'),(20,'Verification test'))
insert into public.company_security_controls
 (control_code,platform,cia_dimensions,control_family,name,description,status,criticality,implementation_source,evidence,owner_role,last_verified_at)
select 'MW-'||d.code||'-'||lpad(c.n::text,3,'0'),d.platform,
 array['confidentiality','integrity','availability'],
 case when c.n in (1,2,3,4,5,7,8,9,10,11,12) then 'preventive'
      when c.n in (13,14,15,16) then 'detective'
      when c.n in (17,18,19) then 'corrective' else 'compensating' end,
 c.name||' · '||d.platform,
 'Define, enforce, observe, and recover this control for the '||d.platform||' domain. Evidence is required before activation.',
 'planned','high',null,jsonb_build_object('registry_layer',c.n,'domain',d.platform,'evidence_required',true),'founder_owner',null
from domains d cross join controls c
on conflict (control_code) do nothing;

