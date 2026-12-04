-- ============================================================
-- conDash — Construction & Interior Project Management
-- 0001: schema, helper functions, triggers, views, RLS
-- Every project record carries org_id + project_id. Isolation is
-- enforced by Row Level Security, not by the application.
-- ============================================================

create type app_role as enum ('admin', 'project_manager', 'site_engineer', 'purchase', 'finance');

-- ---------- Organisations & users ----------
create table organisations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  org_id uuid not null references organisations(id) on delete cascade,
  full_name text not null,
  email text,
  phone text,
  role app_role not null default 'site_engineer',
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index on profiles(org_id);

-- ---------- Helper functions (used by defaults and RLS) ----------
create function auth_org() returns uuid
language sql stable security definer set search_path = public as
$$ select org_id from profiles where id = auth.uid() $$;

create function auth_role() returns app_role
language sql stable security definer set search_path = public as
$$ select role from profiles where id = auth.uid() $$;

-- ---------- Projects ----------
create table projects (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null default auth_org() references organisations(id) on delete cascade,
  name text not null,
  client_name text not null,
  location text not null,
  project_type text not null,
  manager_id uuid references profiles(id) on delete set null,
  start_date date not null,
  end_date date not null,
  contract_value numeric(14,2) not null default 0,
  budget numeric(14,2) not null default 0,
  area_sqft numeric(12,2),
  description text,
  cover_url text,
  status text not null default 'active' check (status in ('active','on_hold','completed','archived')),
  is_sample boolean not null default false,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index on projects(org_id);

create table project_members (
  project_id uuid not null references projects(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  org_id uuid not null default auth_org() references organisations(id) on delete cascade,
  primary key (project_id, user_id)
);
create index on project_members(user_id);

create function can_access_project(pid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from projects p
    where p.id = pid
      and p.org_id = auth_org()
      and (auth_role() = 'admin'
           or exists (select 1 from project_members m where m.project_id = p.id and m.user_id = auth.uid()))
  )
$$;

-- ---------- BOQ ----------
create table boq_items (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null default auth_org() references organisations(id) on delete cascade,
  project_id uuid not null references projects(id) on delete cascade,
  category text not null default 'Civil work',
  name text not null,
  unit text not null default 'Nos',
  planned_qty numeric(14,3) not null default 0 check (planned_qty >= 0),
  completed_qty numeric(14,3) not null default 0 check (completed_qty >= 0),
  est_rate numeric(14,2) not null default 0 check (est_rate >= 0),
  sell_rate numeric(14,2) not null default 0 check (sell_rate >= 0),
  est_amount numeric(16,2) generated always as (planned_qty * est_rate) stored,
  sell_amount numeric(16,2) generated always as (planned_qty * sell_rate) stored,
  status text not null default 'draft' check (status in ('draft','approved')),
  sort int not null default 0,
  created_at timestamptz not null default now()
);
create index on boq_items(project_id);

-- ---------- Tasks ----------
create table tasks (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null default auth_org() references organisations(id) on delete cascade,
  project_id uuid not null references projects(id) on delete cascade,
  boq_item_id uuid references boq_items(id) on delete set null,
  title text not null,
  description text,
  assignee_id uuid references profiles(id) on delete set null,
  assignee_label text,
  priority text not null default 'medium' check (priority in ('low','medium','high')),
  start_date date,
  due_date date,
  status text not null default 'todo' check (status in ('todo','in_progress','done')),
  pct int not null default 0 check (pct between 0 and 100),
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index on tasks(project_id);
create index on tasks(assignee_id);

-- ---------- Daily site progress ----------
create table progress_reports (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null default auth_org() references organisations(id) on delete cascade,
  project_id uuid not null references projects(id) on delete cascade,
  report_date date not null default current_date,
  summary text,
  workers int not null default 0,
  hours numeric(5,1) not null default 8,
  issues text,
  photos text[] not null default '{}',
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_by uuid default auth.uid(),
  approved_by uuid,
  approved_at timestamptz,
  created_at timestamptz not null default now()
);
create index on progress_reports(project_id, report_date desc);

create table progress_entries (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null default auth_org() references organisations(id) on delete cascade,
  project_id uuid not null references projects(id) on delete cascade,
  report_id uuid not null references progress_reports(id) on delete cascade,
  boq_item_id uuid not null references boq_items(id) on delete cascade,
  qty numeric(14,3) not null check (qty > 0)
);
create index on progress_entries(report_id);

-- ---------- Vendors, materials ----------
create table vendors (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null default auth_org() references organisations(id) on delete cascade,
  name text not null,
  category text,
  contact_person text,
  phone text,
  email text,
  gstin text,
  created_at timestamptz not null default now()
);
create index on vendors(org_id);

create table materials (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null default auth_org() references organisations(id) on delete cascade,
  name text not null,
  category text,
  unit text not null default 'Nos',
  std_rate numeric(14,2) not null default 0,
  created_at timestamptz not null default now()
);
create index on materials(org_id);

-- ---------- Material requests ----------
create table material_requests (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null default auth_org() references organisations(id) on delete cascade,
  project_id uuid not null references projects(id) on delete cascade,
  number text,
  status text not null default 'pending' check (status in ('draft','pending','approved','rejected','ordered')),
  needed_by date,
  notes text,
  created_by uuid default auth.uid(),
  approved_by uuid,
  approved_at timestamptz,
  created_at timestamptz not null default now()
);
create index on material_requests(project_id);

create table material_request_items (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null default auth_org() references organisations(id) on delete cascade,
  project_id uuid not null references projects(id) on delete cascade,
  request_id uuid not null references material_requests(id) on delete cascade,
  material_id uuid not null references materials(id),
  qty numeric(14,3) not null check (qty > 0)
);
create index on material_request_items(request_id);

-- ---------- Purchase orders ----------
create table purchase_orders (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null default auth_org() references organisations(id) on delete cascade,
  project_id uuid not null references projects(id) on delete cascade,
  number text,
  vendor_id uuid not null references vendors(id),
  request_id uuid references material_requests(id) on delete set null,
  status text not null default 'ordered' check (status in ('draft','ordered','partially_received','received','closed','cancelled')),
  order_date date not null default current_date,
  expected_date date,
  notes text,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index on purchase_orders(project_id);

create table po_items (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null default auth_org() references organisations(id) on delete cascade,
  project_id uuid not null references projects(id) on delete cascade,
  po_id uuid not null references purchase_orders(id) on delete cascade,
  material_id uuid not null references materials(id),
  qty numeric(14,3) not null check (qty > 0),
  rate numeric(14,2) not null default 0 check (rate >= 0),
  received_qty numeric(14,3) not null default 0,
  amount numeric(16,2) generated always as (qty * rate) stored
);
create index on po_items(po_id);

-- ---------- Goods receipts & stock ----------
create table goods_receipts (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null default auth_org() references organisations(id) on delete cascade,
  project_id uuid not null references projects(id) on delete cascade,
  po_id uuid not null references purchase_orders(id) on delete cascade,
  number text,
  receipt_date date not null default current_date,
  challan_no text,
  notes text,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index on goods_receipts(project_id);

create table goods_receipt_items (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null default auth_org() references organisations(id) on delete cascade,
  project_id uuid not null references projects(id) on delete cascade,
  receipt_id uuid not null references goods_receipts(id) on delete cascade,
  po_item_id uuid not null references po_items(id) on delete cascade,
  material_id uuid not null references materials(id),
  received_qty numeric(14,3) not null check (received_qty >= 0),
  accepted_qty numeric(14,3) not null check (accepted_qty >= 0),
  check (accepted_qty <= received_qty)
);
create index on goods_receipt_items(receipt_id);

create table stock_movements (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null default auth_org() references organisations(id) on delete cascade,
  project_id uuid not null references projects(id) on delete cascade,
  material_id uuid not null references materials(id),
  type text not null check (type in ('receipt','issue','return','adjustment')),
  qty numeric(14,3) not null,           -- signed: receipt/return +, issue -, adjustment +/-
  boq_item_id uuid references boq_items(id) on delete set null,
  ref text,
  note text,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index on stock_movements(project_id, material_id);

-- ---------- Expenses ----------
-- Material purchases are tracked through POs/receipts, NOT as expenses,
-- so costs are never counted twice.
create table expenses (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null default auth_org() references organisations(id) on delete cascade,
  project_id uuid not null references projects(id) on delete cascade,
  category text not null,
  description text,
  amount numeric(14,2) not null check (amount > 0),
  expense_date date not null default current_date,
  receipt_path text,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_by uuid default auth.uid(),
  approved_by uuid,
  approved_at timestamptz,
  created_at timestamptz not null default now()
);
create index on expenses(project_id);

-- ---------- Documents ----------
create table documents (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null default auth_org() references organisations(id) on delete cascade,
  project_id uuid not null references projects(id) on delete cascade,
  folder text not null default 'Other documents',
  name text not null,
  version int not null default 1,
  status text not null default 'draft' check (status in ('draft','approved','superseded')),
  storage_path text,
  size_bytes bigint,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index on documents(project_id, folder);

-- ---------- Collaboration ----------
create table comments (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null default auth_org() references organisations(id) on delete cascade,
  project_id uuid not null references projects(id) on delete cascade,
  record_type text not null,
  record_id uuid not null,
  body text not null,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index on comments(record_type, record_id);

create table activity_logs (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organisations(id) on delete cascade,
  project_id uuid,
  actor_id uuid,
  table_name text not null,
  record_id uuid,
  action text not null,
  summary jsonb,
  created_at timestamptz not null default now()
);
create index on activity_logs(project_id, created_at desc);
create index on activity_logs(org_id, created_at desc);

create table notifications (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null default auth_org() references organisations(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  project_id uuid,
  title text not null,
  body text,
  link text,
  read boolean not null default false,
  created_at timestamptz not null default now()
);
create index on notifications(user_id, read, created_at desc);

-- ============================================================
-- Triggers
-- ============================================================

-- Sequential numbers: MR-0001, PO-0001, GRN-0001 (per organisation)
create function assign_number() returns trigger
language plpgsql as $$
declare n int; prefix text := tg_argv[0];
begin
  if new.number is not null then return new; end if;
  perform pg_advisory_xact_lock(hashtext(new.org_id::text || tg_table_name));
  execute format(
    'select coalesce(max(nullif(regexp_replace(number, ''\D'', '''', ''g''), '''')::int), 0) + 1 from %I where org_id = $1',
    tg_table_name) into n using new.org_id;
  new.number := prefix || lpad(n::text, 4, '0');
  return new;
end $$;

create trigger trg_number before insert on material_requests for each row execute function assign_number('MR-');
create trigger trg_number before insert on purchase_orders   for each row execute function assign_number('PO-');
create trigger trg_number before insert on goods_receipts    for each row execute function assign_number('GRN-');

-- Approval guard: no self-approval (except admin), no un-approving, stamp approver
create function guard_approval() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.status = 'approved' and new.status is distinct from 'approved' and tg_table_name <> 'documents' then
    raise exception 'An approved record cannot be changed back';
  end if;
  if new.status in ('approved','rejected') and old.status is distinct from new.status then
    if auth.uid() is not null and new.created_by = auth.uid() and auth_role() <> 'admin' then
      raise exception 'You cannot approve or reject your own submission';
    end if;
    new.approved_by := auth.uid();
    new.approved_at := now();
  end if;
  return new;
end $$;

create trigger trg_guard before update on progress_reports for each row execute function guard_approval();
create trigger trg_guard before update on material_requests for each row execute function guard_approval();
create trigger trg_guard before update on expenses for each row execute function guard_approval();

-- Approved site update -> BOQ completed quantity (single source of progress)
create function apply_progress() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'approved' and old.status is distinct from 'approved' then
    update boq_items b
       set completed_qty = b.completed_qty + e.q
      from (select boq_item_id, sum(qty) q from progress_entries where report_id = new.id group by boq_item_id) e
     where b.id = e.boq_item_id;
    -- keep linked tasks in sync (percentage is derived from BOQ, never typed twice)
    update tasks t
       set pct = least(100, round(100 * b.completed_qty / nullif(b.planned_qty, 0))::int),
           status = case when b.completed_qty >= b.planned_qty and b.planned_qty > 0 then 'done'
                         when t.status = 'todo' then 'in_progress' else t.status end
      from boq_items b
     where t.boq_item_id = b.id
       and b.id in (select boq_item_id from progress_entries where report_id = new.id);
  end if;
  return new;
end $$;
create trigger trg_apply_progress after update on progress_reports for each row execute function apply_progress();

-- Stock: movements keep their sign; issues cannot exceed stock
create function check_stock() returns trigger
language plpgsql security definer set search_path = public as $$
declare cur numeric;
begin
  if new.type = 'issue' then new.qty := -abs(new.qty);
  elsif new.type in ('receipt','return') then new.qty := abs(new.qty);
  end if;
  if new.qty < 0 then
    select coalesce(sum(qty), 0) into cur from stock_movements
     where project_id = new.project_id and material_id = new.material_id;
    if cur + new.qty < 0 then
      raise exception 'Not enough stock: available %, requested %', cur, abs(new.qty);
    end if;
  end if;
  return new;
end $$;
create trigger trg_check_stock before insert on stock_movements for each row execute function check_stock();

-- Goods receipt line -> stock movement + PO fulfilment + PO status
create function apply_receipt() returns trigger
language plpgsql security definer set search_path = public as $$
declare pi record; gr record; open_lines int;
begin
  select * into pi from po_items where id = new.po_item_id for update;
  select * into gr from goods_receipts where id = new.receipt_id;
  if pi.received_qty + new.accepted_qty > pi.qty then
    raise exception 'Cannot receive more than ordered (ordered %, already received %)', pi.qty, pi.received_qty;
  end if;
  update po_items set received_qty = received_qty + new.accepted_qty where id = pi.id;
  if new.accepted_qty > 0 then
    insert into stock_movements (org_id, project_id, material_id, type, qty, ref, created_by)
    values (new.org_id, new.project_id, new.material_id, 'receipt', new.accepted_qty, gr.number, gr.created_by);
  end if;
  select count(*) into open_lines from po_items where po_id = pi.po_id and received_qty < qty;
  update purchase_orders
     set status = case when open_lines = 0 then 'received' else 'partially_received' end
   where id = pi.po_id and status in ('ordered','partially_received');
  return new;
end $$;
create trigger trg_apply_receipt after insert on goods_receipt_items for each row execute function apply_receipt();

-- Creator and manager are automatically members of a new project
create function add_project_creator() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into project_members (project_id, user_id, org_id)
  select new.id, u, new.org_id from unnest(array[new.created_by, new.manager_id]) u
   where u is not null and exists (select 1 from profiles where id = u)
  on conflict do nothing;
  return new;
end $$;
create trigger trg_project_members after insert on projects for each row execute function add_project_creator();

-- Audit trail
create function log_activity() returns trigger
language plpgsql security definer set search_path = public as $$
declare r jsonb; rec record; pid uuid;
begin
  rec := case when tg_op = 'DELETE' then old else new end;
  r := to_jsonb(rec);
  pid := case when tg_table_name = 'projects' then (r->>'id')::uuid else (r->>'project_id')::uuid end;
  insert into activity_logs (org_id, project_id, actor_id, table_name, record_id, action, summary)
  values ((r->>'org_id')::uuid, pid, auth.uid(), tg_table_name, (r->>'id')::uuid, lower(tg_op),
          jsonb_build_object(
            'label', coalesce(r->>'name', r->>'title', r->>'number', r->>'description', r->>'summary', r->>'category'),
            'status', r->>'status', 'amount', coalesce(r->>'amount', r->>'qty')));
  return null;
end $$;

create trigger trg_log after insert or update or delete on projects          for each row execute function log_activity();
create trigger trg_log after insert or update or delete on boq_items         for each row execute function log_activity();
create trigger trg_log after insert or update or delete on tasks             for each row execute function log_activity();
create trigger trg_log after insert or update or delete on progress_reports  for each row execute function log_activity();
create trigger trg_log after insert or update or delete on material_requests for each row execute function log_activity();
create trigger trg_log after insert or update or delete on purchase_orders   for each row execute function log_activity();
create trigger trg_log after insert or update or delete on goods_receipts    for each row execute function log_activity();
create trigger trg_log after insert or update or delete on expenses          for each row execute function log_activity();
create trigger trg_log after insert or update or delete on documents         for each row execute function log_activity();
create trigger trg_log after insert or update or delete on stock_movements   for each row execute function log_activity();

-- ============================================================
-- Views (security_invoker => RLS of the caller applies)
-- ============================================================
create view project_summary with (security_invoker = true) as
select p.id as project_id, p.org_id,
  coalesce((select round(100 * sum(least(b.completed_qty, b.planned_qty) * b.est_rate)
                         / nullif(sum(b.planned_qty * b.est_rate), 0), 1)
              from boq_items b where b.project_id = p.id), 0) as progress_pct,
  (select count(*) from tasks t where t.project_id = p.id) as tasks_total,
  (select count(*) from tasks t where t.project_id = p.id and t.status = 'done') as tasks_done,
  (select count(*) from tasks t where t.project_id = p.id and t.status <> 'done' and t.due_date < current_date) as tasks_overdue
from projects p;

create view project_financials with (security_invoker = true) as
select p.id as project_id, p.org_id, p.name, p.budget, p.contract_value,
  coalesce((select sum(e.amount) from expenses e where e.project_id = p.id and e.status = 'approved'), 0) as expenses_actual,
  coalesce((select sum(gi.accepted_qty * pi.rate)
              from goods_receipt_items gi join po_items pi on pi.id = gi.po_item_id
             where gi.project_id = p.id), 0) as materials_actual,
  coalesce((select sum((pi.qty - pi.received_qty) * pi.rate)
              from po_items pi join purchase_orders po on po.id = pi.po_id
             where po.project_id = p.id and po.status in ('ordered','partially_received')), 0) as committed
from projects p;

create view stock_levels with (security_invoker = true) as
select org_id, project_id, material_id, sum(qty) as qty
from stock_movements group by org_id, project_id, material_id;

-- ============================================================
-- Row Level Security
-- ============================================================
alter table organisations enable row level security;
alter table profiles enable row level security;

create policy org_select on organisations for select using (id = auth_org());
create policy org_update on organisations for update using (id = auth_org() and auth_role() = 'admin');

create policy profiles_select on profiles for select using (org_id = auth_org());
create policy profiles_update_admin on profiles for update
  using (org_id = auth_org() and auth_role() = 'admin') with check (org_id = auth_org());

-- Generic policy builder
create function _mk(tbl text, scoped boolean, writers text, deleters text, extra_insert_check text default 'true')
returns void language plpgsql as $$
declare vis text; wr text;
begin
  execute format('alter table %I enable row level security', tbl);
  vis := case when scoped then 'can_access_project(project_id)' else 'org_id = auth_org()' end;
  wr  := format('org_id = auth_org() and %s and auth_role() = any (%L::app_role[])', vis, writers);
  execute format('create policy %I on %I for select using (%s)', tbl || '_sel', tbl, vis);
  execute format('create policy %I on %I for insert with check (%s and (%s))', tbl || '_ins', tbl, wr, extra_insert_check);
  execute format('create policy %I on %I for update using (%s) with check (%s)', tbl || '_upd', tbl, wr, wr);
  execute format('create policy %I on %I for delete using (org_id = auth_org() and %s and auth_role() = any (%L::app_role[]))',
                 tbl || '_del', tbl, vis, deleters);
end $$;

-- projects: custom (scope column is id)
alter table projects enable row level security;
create policy projects_sel on projects for select using (can_access_project(id));
create policy projects_ins on projects for insert
  with check (org_id = auth_org() and auth_role() in ('admin','project_manager'));
create policy projects_upd on projects for update
  using (can_access_project(id) and auth_role() in ('admin','project_manager'))
  with check (org_id = auth_org());
create policy projects_del on projects for delete using (can_access_project(id) and auth_role() = 'admin');

select _mk('project_members', true, '{admin,project_manager}', '{admin,project_manager}');
select _mk('boq_items', true, '{admin,project_manager}', '{admin,project_manager}');
select _mk('tasks', true, '{admin,project_manager}', '{admin,project_manager}');
select _mk('progress_reports', true, '{admin,project_manager,site_engineer}', '{admin}', $c$status = 'pending'$c$);
select _mk('progress_entries', true, '{admin,project_manager,site_engineer}', '{admin,project_manager}');
select _mk('vendors', false, '{admin,project_manager,purchase}', '{admin,purchase}');
select _mk('materials', false, '{admin,project_manager,purchase}', '{admin,purchase}');
select _mk('material_requests', true, '{admin,project_manager,site_engineer,purchase}', '{admin,project_manager}', $c$status in ('draft','pending')$c$);
select _mk('material_request_items', true, '{admin,project_manager,site_engineer,purchase}', '{admin,project_manager}');
select _mk('purchase_orders', true, '{admin,purchase}', '{admin}');
select _mk('po_items', true, '{admin,purchase}', '{admin}');
select _mk('goods_receipts', true, '{admin,project_manager,site_engineer,purchase}', '{admin}');
select _mk('goods_receipt_items', true, '{admin,project_manager,site_engineer,purchase}', '{admin}');
select _mk('stock_movements', true, '{admin,project_manager,site_engineer,purchase}', '{admin}');
select _mk('documents', true, '{admin,project_manager,site_engineer}', '{admin,project_manager}');

-- Extra: owners can edit their own pending submissions; assignees can move their tasks
create policy progress_own_upd on progress_reports for update
  using (created_by = auth.uid() and status = 'pending' and can_access_project(project_id))
  with check (created_by = auth.uid() and status = 'pending');
create policy material_requests_own_upd on material_requests for update
  using (created_by = auth.uid() and status in ('draft','pending') and can_access_project(project_id))
  with check (created_by = auth.uid() and status in ('draft','pending'));
create policy tasks_assignee_upd on tasks for update
  using (assignee_id = auth.uid() and can_access_project(project_id))
  with check (assignee_id = auth.uid());

-- Expenses: finance-sensitive. Privileged roles see all; others only their own.
alter table expenses enable row level security;
create policy expenses_sel on expenses for select using (
  can_access_project(project_id)
  and (auth_role() in ('admin','project_manager','finance') or created_by = auth.uid()));
create policy expenses_ins on expenses for insert with check (
  org_id = auth_org() and can_access_project(project_id) and status = 'pending');
create policy expenses_upd on expenses for update
  using (can_access_project(project_id) and auth_role() in ('admin','project_manager','finance'))
  with check (org_id = auth_org());
create policy expenses_own_upd on expenses for update
  using (created_by = auth.uid() and status = 'pending' and can_access_project(project_id))
  with check (created_by = auth.uid() and status = 'pending');
create policy expenses_del on expenses for delete using (
  can_access_project(project_id) and auth_role() = 'admin');

-- Comments
alter table comments enable row level security;
create policy comments_sel on comments for select using (can_access_project(project_id));
create policy comments_ins on comments for insert with check (
  org_id = auth_org() and can_access_project(project_id) and created_by = auth.uid());

-- Activity logs (written only by triggers)
alter table activity_logs enable row level security;
create policy activity_sel on activity_logs for select using (
  org_id = auth_org() and (project_id is null or can_access_project(project_id)));

-- Notifications
alter table notifications enable row level security;
create policy notif_sel on notifications for select using (user_id = auth.uid());
create policy notif_upd on notifications for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy notif_ins on notifications for insert with check (org_id = auth_org());

drop function _mk(text, boolean, text, text, text);

-- ============================================================
-- Sign-up: new organisation (admin + sample project) or invited user
-- Invites are identified by app_metadata, which only the service role can set.
-- ============================================================
create function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare oid uuid; r app_role; nm text;
begin
  nm := coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1));
  if new.raw_app_meta_data ? 'org_id' then
    insert into profiles (id, org_id, full_name, email, role)
    values (new.id, (new.raw_app_meta_data->>'org_id')::uuid, nm, new.email,
            coalesce((new.raw_app_meta_data->>'role')::app_role, 'site_engineer'));
  else
    insert into organisations (name) values (coalesce(nullif(new.raw_user_meta_data->>'org_name', ''), nm || '''s company'))
    returning id into oid;
    insert into profiles (id, org_id, full_name, email, role) values (new.id, oid, nm, new.email, 'admin');
    perform seed_demo_project(oid, new.id);
  end if;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();

-- Admin can (re)create the sample project from Settings
create function create_sample_project() returns uuid
language plpgsql security definer set search_path = public as $$
begin
  if auth_role() is distinct from 'admin' then raise exception 'Only an admin can add the sample project'; end if;
  return seed_demo_project(auth_org(), auth.uid());
end $$;

grant usage on schema public to authenticated;
grant all on all tables in schema public to authenticated;
grant all on all functions in schema public to authenticated;
