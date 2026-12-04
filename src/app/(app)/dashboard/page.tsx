import Link from "next/link";
import { ClipboardPlus, FilePlus2, Plus, Receipt, ShoppingCart } from "lucide-react";
import { getCtx } from "@/lib/auth";
import { can } from "@/lib/perms";
import { ago, inrShort, num } from "@/lib/format";
import { financials, money, scheduleState, summaries } from "@/lib/data";
import { BarChart, Card, Empty, PageHeader, Progress, Stat } from "@/components/ui";
import type { Row } from "@/lib/types";

const MONTHS = 5;

export default async function Dashboard() {
  const ctx = await getCtx();
  const { supabase, profile } = ctx;
  const showMoney = can(profile.role, "viewFinance");
  const [{ data: projects }, sum, fin, { data: updates }, pr, rq, ex, { data: exp }, { data: rec }] = await Promise.all([
    supabase.from("projects").select("*").neq("status", "archived").order("created_at", { ascending: false }),
    summaries(ctx), financials(ctx),
    supabase.from("progress_reports").select("id, summary, status, created_at, report_date, project_id, projects(name)").order("created_at", { ascending: false }).limit(5),
    supabase.from("progress_reports").select("id", { count: "exact", head: true }).eq("status", "pending"),
    supabase.from("material_requests").select("id", { count: "exact", head: true }).eq("status", "pending"),
    supabase.from("expenses").select("id", { count: "exact", head: true }).eq("status", "pending"),
    showMoney ? supabase.from("expenses").select("amount, expense_date").eq("status", "approved") : Promise.resolve({ data: null }),
    showMoney ? supabase.from("goods_receipt_items").select("accepted_qty, po_items(rate), goods_receipts(receipt_date)") : Promise.resolve({ data: null }),
  ]);
  const list: Row[] = projects ?? [];
  const active = list.filter((p) => p.status === "active");
  const onSchedule = active.filter((p) => scheduleState(p, num(sum.get(p.id)?.progress_pct)) !== "delayed").length;
  const totalValue = active.reduce((s, p) => s + num(p.contract_value), 0);
  const overdue = active.reduce((s, p) => s + num(sum.get(p.id)?.tasks_overdue), 0);
  const overdueProjects = active.filter((p) => num(sum.get(p.id)?.tasks_overdue) > 0).length;
  const approvals = (can(profile.role, "approveRequests") ? (pr.count ?? 0) + (rq.count ?? 0) : 0) + (can(profile.role, "approveExpense") ? (ex.count ?? 0) : 0);

  // Monthly planned (budget spread over project duration) vs actual (approved expenses + accepted deliveries)
  let chart: { label: string; a: number; b: number }[] = [];
  if (showMoney && active.length) {
    const now = new Date();
    const months = Array.from({ length: MONTHS }, (_, i) => new Date(now.getFullYear(), now.getMonth() - (MONTHS - 1 - i), 1));
    const key = (d: Date) => `${d.getFullYear()}-${d.getMonth()}`;
    const actual = new Map<string, number>(); const plan = new Map<string, number>();
    (exp ?? []).forEach((e) => { const k = key(new Date(e.expense_date)); actual.set(k, (actual.get(k) ?? 0) + num(e.amount)); });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (rec ?? []).forEach((r: any) => { const d = r.goods_receipts?.receipt_date; if (!d) return; const k = key(new Date(d)); actual.set(k, (actual.get(k) ?? 0) + num(r.accepted_qty) * num(r.po_items?.rate)); });
    list.forEach((p) => {
      const s = new Date(p.start_date).getTime(); const e = new Date(p.end_date).getTime();
      const days = Math.max(1, (e - s) / 864e5);
      months.forEach((m) => {
        const ms = m.getTime(); const me = new Date(m.getFullYear(), m.getMonth() + 1, 1).getTime();
        const overlap = Math.max(0, Math.min(e, me) - Math.max(s, ms)) / 864e5;
        plan.set(key(m), (plan.get(key(m)) ?? 0) + (num(p.budget) / days) * overlap);
      });
    });
    chart = months.map((m) => ({ label: m.toLocaleString("en-IN", { month: "short" }), a: plan.get(key(m)) ?? 0, b: actual.get(key(m)) ?? 0 }));
  }

  return (
    <>
      <PageHeader title="Project Overview" sub="Here's what's happening across your projects.">
        {can(profile.role, "createProject") && <Link href="/projects/new" className="btn btn-primary"><Plus size={16} /> New project</Link>}
      </PageHeader>

      <div className="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          { href: "/projects", icon: ClipboardPlus, t: "Daily update", show: can(profile.role, "submitProgress") },
          { href: "/purchases/requests/new", icon: ShoppingCart, t: "Request material", show: can(profile.role, "requestMaterial") },
          { href: "/expenses", icon: Receipt, t: "Add expense", show: true },
          { href: "/approvals", icon: FilePlus2, t: "Approvals", show: true },
        ].filter((q) => q.show).map((q) => (
          <Link key={q.t} href={q.href} className="card flex items-center gap-3 p-3 text-sm font-medium hover:border-amber-400">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-amber-50 text-amber-700"><q.icon size={18} /></span>{q.t}
          </Link>
        ))}
      </div>

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Active projects" value={String(active.length).padStart(2, "0")} hint={`${onSchedule} on schedule`} />
        <Stat label="Total project value" value={showMoney ? inrShort(totalValue) : "—"} hint="Across active projects" />
        <Stat label="Pending approvals" value={String(approvals).padStart(2, "0")} hint={approvals ? "Needs a decision" : "All clear"} tone={approvals ? "warn" : "good"} />
        <Stat label="Overdue tasks" value={String(overdue).padStart(2, "0")} hint={overdue ? `Across ${overdueProjects} project${overdueProjects > 1 ? "s" : ""}` : "Nothing overdue"} tone={overdue ? "warn" : "good"} />
      </div>

      {!list.length ? (
        <Empty title="No projects yet" hint="Create your first project, or add the sample project from Settings to explore with realistic data." action={<Link className="btn btn-primary" href="/projects/new">Create a project</Link>} />
      ) : (
        <div className="grid gap-5 lg:grid-cols-5">
          <Card title="Project progress" className="lg:col-span-3" action={<Link href="/projects" className="text-xs font-medium text-amber-700">All projects</Link>}>
            <ul className="space-y-4">
              {list.slice(0, 7).map((p) => {
                const prog = num(sum.get(p.id)?.progress_pct);
                const st = scheduleState(p, prog);
                const m = money(fin.get(p.id));
                return (
                  <li key={p.id}>
                    <div className="mb-1 flex items-center justify-between text-sm">
                      <Link href={`/projects/${p.id}`} className="font-medium hover:text-amber-700">{p.name}</Link>
                      <span className="text-slate-600">{Math.round(prog)}%</span>
                    </div>
                    <Progress value={prog} tone={st === "delayed" ? "red" : prog >= 100 ? "green" : "amber"} />
                    <p className="mt-1 text-xs text-slate-500">
                      {p.location} · {st === "delayed" ? <span className="text-red-600">Behind schedule</span> : "On track"}
                      {showMoney && m.budget > 0 && ` · ${Math.round(m.used)}% of budget used or committed`}
                    </p>
                  </li>
                );
              })}
            </ul>
          </Card>
          <Card title="Recent site updates" className="lg:col-span-2">
            {updates?.length ? (
              <ul className="space-y-3">
                {updates.map((u) => (
                  <li key={u.id} className="text-sm">
                    <p className="font-medium">{u.summary ?? "Daily update"}</p>
                    {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                    <p className="text-xs text-slate-500">{(u as any).projects?.name} · {ago(u.created_at)}</p>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-slate-500">Site engineers&apos; daily updates will appear here.</p>}
          </Card>
          {showMoney && chart.length > 0 && (
            <Card title="Monthly project expenditure" className="lg:col-span-5">
              <BarChart data={chart} />
              <p className="mt-2 text-xs text-slate-400">Budget is each project&apos;s budget spread evenly over its duration. Actual is approved expenses plus accepted material deliveries.</p>
            </Card>
          )}
        </div>
      )}
    </>
  );
}
