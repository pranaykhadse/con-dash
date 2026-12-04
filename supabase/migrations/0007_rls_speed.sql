-- Faster row-level security. Run once in the Supabase SQL Editor.
-- Before: every row called can_access_project() / auth_org() / auth_role() separately (3+ lookups per row).
-- After: the allowed project ids are worked out once per query and reused for every row.
-- The rules are identical; only how often they are computed changes.

create or replace function my_projects() returns setof uuid
language sql stable security definer set search_path = public as $$
  select p.id from projects p
  where p.org_id = auth_org()
    and (auth_role() = 'admin'
         or exists (select 1 from project_members m where m.project_id = p.id and m.user_id = auth.uid()))
$$;
grant execute on function my_projects() to authenticated;

do $$
declare
  pol record; q text; w text; stmt text;
  fix text[] := array[
    '(public\.)?can_access_project\((project_id|id)\)', '(\2 in (select my_projects()))',
    '(public\.)?auth_org\(\)', '(select auth_org())',
    '(public\.)?auth_role\(\)', '(select auth_role())'];
begin
  for pol in select * from pg_policies where schemaname = 'public' loop
    q := pol.qual; w := pol.with_check;
    if coalesce(q, '') ~ 'my_projects' or coalesce(w, '') ~ 'my_projects' then continue; end if;
    for i in 1..3 loop
      if q is not null then q := regexp_replace(q, fix[2*i-1], fix[2*i], 'g'); end if;
      if w is not null then w := regexp_replace(w, fix[2*i-1], fix[2*i], 'g'); end if;
    end loop;
    stmt := format('alter policy %I on %I.%I', pol.policyname, pol.schemaname, pol.tablename);
    if q is not null then stmt := stmt || ' using (' || q || ')'; end if;
    if w is not null then stmt := stmt || ' with check (' || w || ')'; end if;
    execute stmt;
  end loop;
end $$;
