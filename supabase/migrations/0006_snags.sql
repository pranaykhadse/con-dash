-- Snag list: defects found on site that must be fixed and then verified.
-- Run once in the Supabase SQL Editor.

create table snags (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null default auth_org() references organisations(id) on delete cascade,
  project_id uuid not null references projects(id) on delete cascade,
  number text,
  title text not null,
  description text,
  location text,
  trade text,
  priority text not null default 'medium' check (priority in ('low','medium','high')),
  status text not null default 'open' check (status in ('open','fixed','verified')),
  assignee_id uuid references profiles(id) on delete set null,
  due_date date,
  photos text[] not null default '{}',
  fix_photos text[] not null default '{}',
  fix_note text,
  raised_by uuid default auth.uid(),
  fixed_by uuid,
  fixed_at timestamptz,
  verified_by uuid,
  verified_at timestamptz,
  created_at timestamptz not null default now()
);
create index on snags(project_id, status);
create index on snags(assignee_id);

create trigger trg_number before insert on snags for each row execute function assign_number('SNAG-');
create trigger trg_log after insert or update or delete on snags for each row execute function log_activity();

-- Only admins / project managers may verify (close) a snag; stamps who and when.
create function guard_snag() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status is distinct from old.status then
    if new.status = 'verified' then
      if auth_role() not in ('admin','project_manager') then
        raise exception 'Only a project manager or admin can verify a snag';
      end if;
      new.verified_by := auth.uid(); new.verified_at := now();
    elsif new.status = 'fixed' then
      new.fixed_by := auth.uid(); new.fixed_at := now();
      new.verified_by := null; new.verified_at := null;
    elsif new.status = 'open' then
      new.fixed_by := null; new.fixed_at := null; new.verified_by := null; new.verified_at := null;
    end if;
  end if;
  return new;
end $$;
create trigger trg_guard before update on snags for each row execute function guard_snag();

alter table snags enable row level security;
create policy snags_sel on snags for select using (can_access_project(project_id));
create policy snags_ins on snags for insert with check (
  org_id = auth_org() and can_access_project(project_id)
  and auth_role() in ('admin','project_manager','site_engineer') and status = 'open');
create policy snags_upd on snags for update
  using (can_access_project(project_id) and auth_role() in ('admin','project_manager','site_engineer'))
  with check (org_id = auth_org() and can_access_project(project_id)
  and auth_role() in ('admin','project_manager','site_engineer'));
create policy snags_del on snags for delete using (
  org_id = auth_org() and can_access_project(project_id) and auth_role() in ('admin','project_manager'));

grant all on snags to authenticated;
