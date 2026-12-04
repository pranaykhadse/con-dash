-- ============================================================
-- 0002: Realistic sample project — "Corporate Office Fit-out", Gurugram
-- Called automatically on sign-up and from Settings > Add sample project.
-- Contract Rs 50L, cost budget Rs 40L, 25 BOQ items, 20 tasks, 5 vendors,
-- 30 materials, 10 POs, 15 site updates, 20 expenses, sample documents.
-- ============================================================
create or replace function seed_demo_project(p_org uuid, p_user uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  pid uuid; rid uuid; oid uuid; poi uuid; grid uuid;
  v uuid[] := '{}'; m uuid[] := '{}'; b uuid[] := '{}'; bq numeric[] := '{}'; bf numeric[] := '{}'; rep uuid[] := '{}';
  mat_rate numeric[] := '{}'; mat_unit text[] := '{}';
  item jsonb; i int; j int; k int; n int; q numeric; frac numeric; cat text;
  vlist text[][] := array[
    ['Shree Ganesh Building Materials','Civil','Ramesh Gupta','98100 11001'],
    ['Sharma Tiles & Marble','Flooring','Anil Sharma','98100 11002'],
    ['Bharat Electricals','Electrical','Sunil Verma','98100 11003'],
    ['Delhi Gypsum Traders','False ceiling','Imran Khan','98100 11004'],
    ['Royal Paints & Hardware','Paint & Hardware','Vikas Malhotra','98100 11005']];
  mats jsonb := '[
    ["OPC 53 Cement","Civil","Bag",400],["River Sand","Civil","Cft",55],["Red Bricks","Civil","Nos",9],
    ["Aggregate 20mm","Civil","Cft",45],["Waterproofing Compound","Civil","Ltr",220],["Binding Wire","Civil","Kg",85],
    ["Vitrified Tile 600x600","Flooring","Sqft",55],["Laminate Wooden Flooring","Flooring","Sqft",130],
    ["Tile Adhesive","Flooring","Bag",450],["Tile Grout","Flooring","Kg",60],["PVC Skirting","Flooring","Rft",35],
    ["Copper Wire 1.5 sqmm","Electrical","Coil",1900],["Copper Wire 2.5 sqmm","Electrical","Coil",3000],
    ["PVC Conduit 25mm","Electrical","Rmt",40],["Modular Switch 6A","Electrical","Nos",95],
    ["LED Panel 600x600","Electrical","Nos",450],["MCB 32A","Electrical","Nos",380],["Cat6 Cable Box","Electrical","Box",9500],
    ["Gypsum Board 12.5mm","False ceiling","Nos",420],["GI Channel","False ceiling","Nos",95],["Ceiling Grid Tile 2x2","False ceiling","Nos",85],
    ["Wall Putty 20kg","Paint","Bag",760],["Primer","Paint","Ltr",180],["Emulsion Paint","Paint","Ltr",320],["Texture Paint","Paint","Ltr",410],
    ["Plywood 19mm","Furniture","Sheet",2100],["Plywood 12mm","Furniture","Sheet",1400],["Laminate Sheet","Furniture","Sheet",1650],
    ["Furniture Hardware Set","Furniture","Set",3500],["Adhesive","Furniture","Ltr",250]]'::jsonb;
  boq jsonb := '[
    ["Civil work","Demolition & debris removal","Sqft",5000,20],["Civil work","Brick partition walls","Sqft",1800,150],
    ["Civil work","Plastering","Sqft",3000,60],["Civil work","Waterproofing - washrooms","Sqft",500,100],
    ["Civil work","Wall chasing & core cutting","Lot",1,200000],
    ["Flooring","Vitrified tile flooring","Sqft",3000,120],["Flooring","Wooden flooring - cabins","Sqft",600,250],
    ["Flooring","Skirting","Rft",1000,60],["Flooring","Tile grouting & polish","Sqft",3000,10],
    ["Electrical work","Electrical points","Nos",150,1500],["Electrical work","Wiring & conduit","Rmt",1500,80],
    ["Electrical work","LED panel lights","Nos",120,500],["Electrical work","DB & MCB panels","Nos",4,20000],
    ["Electrical work","Data & network cabling","Nos",30,500],
    ["False ceiling","Gypsum false ceiling","Sqft",3000,100],["False ceiling","Grid ceiling - common areas","Sqft",800,100],
    ["False ceiling","Cove lighting channel","Rft",200,100],
    ["Painting","Wall putty - 2 coats","Sqft",6000,15],["Painting","Emulsion paint","Sqft",6000,25],["Painting","Texture accent walls","Sqft",400,150],
    ["Furniture","Workstations","Nos",40,15000],["Furniture","Manager cabins","Nos",4,50000],["Furniture","Conference table","Nos",1,150000],
    ["Furniture","Reception desk","Nos",1,150000],["Furniture","Storage cabinets","Nos",12,25000]]'::jsonb;
  site_notes text[] := array[
    'Demolition of old partitions completed','Debris removal and site cleaning done','Brick partition work started on east wing',
    'Brick work continued, 60% of partitions done','Plastering started in conference area','Washroom waterproofing completed',
    'Electrical conduit laying in progress','Wall chasing and core cutting done','Floor tile laying started in reception',
    'Tile laying continued in open workspace','Electrical wiring in cabins','DB panel fixing started',
    'Gypsum ceiling framework started','Ceiling framework 40% done','Skirting and tile polishing in progress'];
  site_issues text[] := array[null,null,'Cement delivery delayed by one day',null,null,null,'Need more electricians',null,null,
    'Tile cutting machine breakdown',null,null,'Waiting for gypsum boards',null,'Lift not available for material shifting'];
  task_titles text[] := array['Site survey and measurements','Design and layout approval','Demolition','Partition walls','Plastering',
    'Washroom waterproofing','Electrical conduit and wiring','DB panel installation','Tile flooring - reception','Tile flooring - workspace',
    'Wooden flooring - cabins','Gypsum false ceiling','Grid ceiling','Putty and primer','Emulsion painting','Texture accent walls',
    'Workstation installation','Manager cabin furniture','Conference and reception furniture','Final cleaning and handover'];
  task_roles text[] := array['Project manager','Architect','Civil contractor','Civil contractor','Civil contractor','Civil contractor',
    'Electrical team','Electrical team','Flooring team','Flooring team','Flooring team','Ceiling team','Ceiling team','Painting team',
    'Painting team','Painting team','Interior team','Interior team','Interior team','Site engineer'];
  task_boq int[] := array[0,0,1,2,3,4,11,13,6,6,7,15,16,18,19,20,21,22,23,0];
  task_status text[] := array['done','done','done','done','done','done','in_progress','in_progress','in_progress','in_progress',
    'todo','in_progress','todo','todo','todo','todo','todo','todo','todo','todo'];
  exp_cat text[] := array['Labour','Labour','Transport','Equipment hire','Contractor payment','Site miscellaneous','Food & travel','Permits & fees'];
begin
  -- Project --------------------------------------------------
  insert into projects (org_id, name, client_name, location, project_type, manager_id, start_date, end_date,
                        contract_value, budget, area_sqft, description, status, is_sample, created_by)
  values (p_org, 'Corporate Office Fit-out', 'Apex Consulting Pvt Ltd (fictional)', 'Gurugram', 'Commercial interiors', p_user,
          current_date - 40, current_date + 50, 5000000, 4000000, 5000,
          'Fictional demonstration project: 5,000 sqft corporate office fit-out including civil, flooring, electrical, ceiling, painting and furniture.',
          'active', true, p_user)
  returning id into pid;
  insert into project_members (project_id, user_id, org_id) values (pid, p_user, p_org) on conflict do nothing;

  -- Vendors & materials ---------------------------------------
  for i in 1..5 loop
    insert into vendors (org_id, name, category, contact_person, phone, email)
    values (p_org, vlist[i][1], vlist[i][2], vlist[i][3], vlist[i][4],
            lower(split_part(vlist[i][3], ' ', 1)) || '@example.com')
    returning id into rid;
    v := v || rid;
  end loop;
  for item in select * from jsonb_array_elements(mats) loop
    insert into materials (org_id, name, category, unit, std_rate)
    values (p_org, item->>0, item->>1, item->>2, (item->>3)::numeric) returning id into rid;
    m := m || rid; mat_rate := mat_rate || (item->>3)::numeric; mat_unit := mat_unit || (item->>2);
  end loop;

  -- BOQ (approved; ~45% complete, weighted by cost) -----------
  i := 0;
  for item in select * from jsonb_array_elements(boq) loop
    i := i + 1;
    cat := item->>0;
    frac := case cat when 'Civil work' then 1.0 when 'Flooring' then 0.7 when 'Electrical work' then 0.5
                     when 'False ceiling' then 0.3 when 'Painting' then 0.1 else 0.15 end;
    insert into boq_items (org_id, project_id, category, name, unit, planned_qty, completed_qty, est_rate, sell_rate, status, sort)
    values (p_org, pid, cat, item->>1, item->>2, (item->>3)::numeric, round((item->>3)::numeric * frac, 3),
            (item->>4)::numeric, round((item->>4)::numeric * 1.25, 2), 'approved', i)
    returning id into rid;
    b := b || rid; bq := bq || (item->>3)::numeric; bf := bf || frac;
  end loop;

  -- Site updates (13 approved, 2 pending) + quantity entries ---
  for i in 1..15 loop
    insert into progress_reports (org_id, project_id, report_date, summary, workers, hours, issues, status, created_by, approved_by, approved_at)
    values (p_org, pid, current_date - (16 - i), site_notes[i], 10 + (i % 5) * 2, 8, site_issues[i],
            case when i <= 13 then 'approved' else 'pending' end, p_user,
            case when i <= 13 then p_user end, case when i <= 13 then now() - (16 - i) * interval '1 day' end)
    returning id into rid;
    rep := rep || rid;
  end loop;
  for i in 1..25 loop
    if bf[i] > 0 then
      for j in 0..2 loop
        insert into progress_entries (org_id, project_id, report_id, boq_item_id, qty)
        values (p_org, pid, rep[((i * 2 + j) % 13) + 1], b[i], round(bq[i] * bf[i] / 3, 3));
      end loop;
    end if;
  end loop;

  -- Tasks ------------------------------------------------------
  for i in 1..20 loop
    insert into tasks (org_id, project_id, boq_item_id, title, assignee_id, assignee_label, priority, start_date, due_date, status, pct, created_by)
    values (p_org, pid, case when task_boq[i] > 0 then b[task_boq[i]] end, task_titles[i],
            case when i % 4 = 0 then p_user end, task_roles[i],
            case when i % 5 = 0 then 'high' when i % 3 = 0 then 'low' else 'medium' end,
            current_date - 40 + i * 3, current_date - 38 + i * 4 - (case when task_status[i] = 'done' then 6 else 0 end),
            task_status[i],
            case task_status[i] when 'done' then 100 when 'in_progress' then 50 else 0 end, p_user);
  end loop;
  -- linked tasks take their progress from the BOQ item, never from typed percentages
  update tasks t set pct = least(100, round(100 * bi.completed_qty / nullif(bi.planned_qty, 0))::int), status = case when bi.completed_qty >= bi.planned_qty then 'done' when bi.completed_qty > 0 then 'in_progress' else 'todo' end
    from boq_items bi where t.boq_item_id = bi.id and t.project_id = pid;

  -- Material requests ------------------------------------------
  for i in 1..4 loop
    insert into material_requests (org_id, project_id, status, needed_by, notes, created_by)
    values (p_org, pid, (array['approved','approved','pending','pending'])[i], current_date + i * 3,
            (array['Tiles for reception area','Wiring material for cabins','Gypsum boards for ceiling','Paint for first coat'])[i], p_user)
    returning id into rid;
    insert into material_request_items (org_id, project_id, request_id, material_id, qty)
    values (p_org, pid, rid, m[7 + i * 3], 100 * i), (p_org, pid, rid, m[8 + i * 3], 40 * i);
  end loop;

  -- Purchase orders (4 received, 2 partial, 3 ordered, 1 draft) --
  for i in 1..10 loop
    insert into purchase_orders (org_id, project_id, vendor_id, status, order_date, expected_date, created_by)
    values (p_org, pid, v[((i - 1) % 5) + 1], case when i = 10 then 'draft' else 'ordered' end,
            current_date - (35 - i * 3), current_date - (30 - i * 3), p_user)
    returning id into oid;
    for k in 0..1 loop
      n := i + k * 10;
      insert into po_items (org_id, project_id, po_id, material_id, qty, rate)
      values (p_org, pid, oid, m[n], 20 * i + 10, mat_rate[n]) returning id into poi;
      if i <= 6 then
        if k = 0 then
          insert into goods_receipts (org_id, project_id, po_id, receipt_date, challan_no, created_by)
          values (p_org, pid, oid, current_date - (30 - i * 3), 'CH-' || (1000 + i), p_user) returning id into grid;
        end if;
        q := case when i <= 4 then 20 * i + 10 when i <= 6 then round((20 * i + 10) * 0.6) else 0 end;
        if q > 0 then
          insert into goods_receipt_items (org_id, project_id, receipt_id, po_item_id, material_id, received_qty, accepted_qty)
          values (p_org, pid, grid, poi, m[n], q, q);
        end if;
      end if;
    end loop;
  end loop;

  -- Material issues to site ---------------------------------------
  for i in 1..4 loop
    insert into stock_movements (org_id, project_id, material_id, type, qty, ref, note, created_by)
    values (p_org, pid, m[i], 'issue', round((20 * i + 10) * 0.25), 'Site issue', 'Issued for site work', p_user);
  end loop;

  -- Expenses (approved / pending / rejected) -------------------------
  for i in 1..20 loop
    insert into expenses (org_id, project_id, category, description, amount, expense_date, status, created_by, approved_by, approved_at)
    values (p_org, pid, exp_cat[((i - 1) % 8) + 1],
            (array['Weekly labour wages','Contract labour - civil','Tempo for material shifting','Core cutting machine rental',
                   'Running bill - ceiling contractor','Site consumables','Team lunch & travel','Society NOC fee'])[((i - 1) % 8) + 1],
            (array[48000, 36000, 6500, 18000, 150000, 9200, 7800, 15000])[((i - 1) % 8) + 1] + i * 350,
            current_date - (40 - i * 2),
            case when i in (19, 20) then 'pending' when i = 17 then 'rejected' else 'approved' end,
            p_user, case when i < 17 then p_user end, case when i < 17 then now() end);
  end loop;

  -- Documents ---------------------------------------------------------
  insert into documents (org_id, project_id, folder, name, version, status, created_by)
  select p_org, pid, d.folder, d.name, d.version, d.status, p_user
  from (values
    ('Architectural drawings','Floor plan - layout.dwg',1,'superseded'),
    ('Architectural drawings','Floor plan - layout.dwg',2,'approved'),
    ('Architectural drawings','Reflected ceiling plan.pdf',1,'approved'),
    ('Architectural drawings','Furniture layout.pdf',1,'draft'),
    ('Electrical drawings','Lighting layout.pdf',1,'approved'),
    ('Electrical drawings','Power and data layout.pdf',1,'approved'),
    ('Electrical drawings','DB schedule.xlsx',1,'draft'),
    ('Client agreements','Work order - signed.pdf',1,'approved'),
    ('Client agreements','Scope of work.pdf',1,'approved'),
    ('Other documents','Site safety checklist.pdf',1,'approved'),
    ('Other documents','Material approval samples.pdf',1,'draft')
  ) as d(folder, name, version, status);

  return pid;
end $$;

revoke execute on function seed_demo_project(uuid, uuid) from public, anon, authenticated;
