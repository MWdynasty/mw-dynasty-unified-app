-- Do not leave a website build in "building" after its Vercel preview could not be verified.
update public.founder_website_projects
set status = 'blocked_external_editor',
    updated_at = now()
where title = 'Visitor-First Homepage Redesign Proposal'
  and status = 'building'
  and last_error ilike '%no accessible team/project scope%';
