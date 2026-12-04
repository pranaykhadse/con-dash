-- Performance indexes. Safe to run more than once.
-- Foreign keys used by triggers, views and joins
create index if not exists idx_progress_entries_boq on progress_entries(boq_item_id);
create index if not exists idx_progress_entries_project on progress_entries(project_id);
create index if not exists idx_tasks_boq on tasks(boq_item_id);
create index if not exists idx_tasks_project_status on tasks(project_id, status);
create index if not exists idx_tasks_project_due on tasks(project_id, due_date) where status <> 'done';
create index if not exists idx_po_items_material on po_items(material_id);
create index if not exists idx_gr_items_po_item on goods_receipt_items(po_item_id);
create index if not exists idx_gr_items_project on goods_receipt_items(project_id);
create index if not exists idx_stock_movements_material on stock_movements(material_id);
create index if not exists idx_mri_material on material_request_items(material_id);
create index if not exists idx_po_project_status on purchase_orders(project_id, status);
create index if not exists idx_po_vendor on purchase_orders(vendor_id);
create index if not exists idx_expenses_project_status on expenses(project_id, status);
create index if not exists idx_expenses_project_date on expenses(project_id, expense_date desc);
create index if not exists idx_gr_project_date on goods_receipts(project_id, created_at desc);
create index if not exists idx_documents_project_created on documents(project_id, created_at desc);

-- Approvals queue and nav badge counts only look at pending rows
create index if not exists idx_reports_pending on progress_reports(project_id) where status = 'pending';
create index if not exists idx_requests_pending on material_requests(project_id) where status = 'pending';
create index if not exists idx_expenses_pending on expenses(project_id) where status = 'pending';

-- Row level security filters by org on every table
create index if not exists idx_boq_org on boq_items(org_id);
create index if not exists idx_tasks_org on tasks(org_id);
create index if not exists idx_reports_org on progress_reports(org_id);
create index if not exists idx_po_org on purchase_orders(org_id);
create index if not exists idx_expenses_org on expenses(org_id);
create index if not exists idx_documents_org on documents(org_id);
create index if not exists idx_stock_org on stock_movements(org_id);
create index if not exists idx_members_project_user on project_members(project_id, user_id);

analyze;
