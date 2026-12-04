# conDash — Construction & Interior Project Management

Next.js 16 (App Router) + Supabase (Postgres, Auth, Storage, RLS) + Tailwind. Eight connected modules:
Dashboard, Projects, BOQ & budget, Tasks, Site progress, Purchase & materials, Expenses, Documents.

## Run it (10 minutes)

1. **Create a Supabase project** (supabase.com). Under *Authentication → Providers → Email*, turn **off "Confirm email"** for demos.
2. **Run the SQL** in the SQL editor, in order: `supabase/migrations/0001_schema.sql`, `0002_demo_seed.sql`, `0003_storage.sql`
   (or `supabase db push` with the CLI), then `0004_performance.sql` and `0005_disabled_users.sql`.
3. `copy .env.example .env.local` and fill in the URL, anon key and service-role key (Settings → API).
4. `npm install` then `npm run dev` → http://localhost:3000
5. **Sign up.** You get a new organisation, you become its admin, and a fully populated sample project
   ("Corporate Office Fit-out", Gurugram, ₹50L) is created. That is the demo.

## How it works

| Topic | Approach |
|---|---|
| Multi-tenancy | Every row has `org_id` (+ `project_id`). **Row Level Security** enforces org and project isolation in the database, not in app code. |
| Roles | `admin`, `project_manager`, `site_engineer`, `purchase`, `finance`. Matrix in `src/lib/perms.ts` (UI) mirrors the RLS policies in `0001_schema.sql` (enforcement). |
| Projects access | Admins see all projects; everyone else only projects they are a member of. |
| BOQ progress | Single source of truth: **approved site updates** add quantities to `boq_items.completed_qty` (DB trigger). Linked tasks derive their % from the BOQ, so progress is never typed twice. |
| Approvals | Site updates, material requests, expenses. A DB trigger blocks self-approval (admin excepted) and approved records cannot be reverted. |
| Procurement | Request → approve → PO → delivery (GRN, partial OK) → stock → issue. Over-receiving and over-issuing are rejected by the database. |
| Cost tracking | `actual` = approved expenses + accepted deliveries at PO rate; `committed` = ordered-but-undelivered PO value. They cannot overlap. Material purchases are not entered as expenses. |
| Audit | Trigger-based `activity_logs` on all key tables → *Activity History* tab. |
| Users | Admin creates users in Settings (service role key, server-side only). Role/org are written to `app_metadata`, which users cannot forge. |
| Files | Private bucket `project-files`, path `org/project/...`, access checked by storage RLS; served via signed URLs. |
| Exports | BOQ and reports → Excel (`xlsx`). PDF = print-friendly pages ("Print / Save PDF"). |

## Demo script (5–7 minutes)

Dashboard → open the project → BOQ (download template, import) → Tasks board → **Site Updates → submit from your phone**
(then approve it from the Approvals page as another user, or as admin) → Materials: request → approve → PO → record delivery
→ Expenses tab: budget vs actual.
Tip: create a second user (Site engineer) in Settings, sign in on your phone with it, and approve as admin on the laptop.

Keep the **demo environment as its own Supabase project**, separate from real customer data.

## Verified vs not verified

- Database: migrations were executed against an embedded Postgres, covering the seed data (25 BOQ items, 20 tasks, 10 POs, 15 site updates, 20 expenses, 30 materials, 5 vendors),
  cross-organisation isolation, role restrictions, self-approval block, BOQ progress rollup, stock guard, PO status transitions.
- App: exercised end to end on the live site (BOQ, tasks, site updates, procurement chain, expenses, documents, reports, exports, users, roles, disabled users). `node scripts/rls-check.mjs` re-checks permissions against your Supabase project.
- Run `0004_performance.sql` (indexes) and `0005_disabled_users.sql` (disabled-user lockout) after the first three migrations.
- Demo and test steps for presenters: `docs/conDash-Demo-and-Test-Guide.html`.

## Not in V1 (by design)

Comments UI (table + RLS exist), automatic RFQ / quotation comparison (check what is reusable from Parnika), native apps, offline sync, accounting,
Gantt dependencies, client/vendor portals.

## Structure

```
supabase/migrations/   schema + RLS + triggers, sample-project seed, storage
src/proxy.ts           session refresh + auth redirect
src/lib/               supabase clients, auth context, permissions, formatting
src/app/actions/       server actions per module (all writes go through RLS)
src/app/(app)/         dashboard, projects/[id]/{boq,tasks,site,materials,expenses,documents,team,activity}, purchases, inventory, expenses, approvals, reports, settings
src/components/        UI kit, nav, client widgets
```
