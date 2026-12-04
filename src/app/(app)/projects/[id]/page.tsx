import Link from "next/link";
import { getCtx } from "@/lib/auth";
import { can } from "@/lib/perms";
import { elapsedPct, financials, money, scheduleState } from "@/lib/data";
import { ago, fdate, inr, num, pct } from "@/lib/format";
import { Badge, Card, Empty, Progress, Stat } from "@/components/ui";
import type { Row } from "@/lib/types";

export default async function Overview({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await getCtx();
  const { supabase, profile } = ctx;
  const [{ data: p }, { data: boq }, { data: tasks }, { data: updates }, fin, { data: mgr }] = await Promise.all([
    supabase.from("projects").select("*").eq("id", id).single(),
    supabase.from("boq_items").select("category, planned_qty, completed_qty, est_rate").eq("project_id", id),
    supabase.from("tasks").select("id, title, status, due_date, assignee_label").eq("project_id", id).neq("status", "done").order("due_date").limit(5),
    supabase.from("progress_reports").select("id, summary, status, report_date, created_at, issues").eq("project_id", id).order("report_date", { ascending: false }).limit(4),
    financials(ctx),
    supabase.from("profiles").select("full_name").limit(1),
  ]);
  void mgr;
  if (!p) return null;
  const cats = new Map<string, { plan: number; done: number }>();
  (boq ?? []).forEach((b) => {
    const c = cats.get(b.category) ?? { plan: 0, done: 0 };
    c.plan += num(b.planned_qty) * num(b.est_rate);
    c.done += Math.min(num(b.completed_qty), num(b.planned_qty)) * num(b.est_rate);
    cats.set(b.category, c);
  });
  const total = [...cats.values()].reduce((s, c) => s + c.plan, 0);
  const done = [...cats.values()].reduce((s, c) => s + c.done, 0);
  const progress = pct(done, total);
  const m = money(fin.get(id));
  const st = scheduleState(p, progress);
  const daysLeft = Math.ceil((new Date(p.end_date).getTime() - Date.now()) / 864e5);
  const showMoney = can(profile.role, "viewFinance");

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Overall progress" value={`${progress}%`} hint={st === "delayed" ? `Behind: ${elapsedPct(p)}% of time used` : `${elapsedPct(p)}% of time used`} tone={st === "delayed" ? "warn" : "good"} />
        <Stat label="Days remaining" value={daysLeft < 0 ? `${-daysLeft} late` : daysLeft} hint={`Due ${fdate(p.end_date)}`} tone={daysLeft < 0 ? "warn" : undefined} />
        {showMoney ? (
          <>
            <Stat label="Contract value" value={inr(p.contract_value)} hint={`Cost budget ${inr(p.budget)}`} />
            <Stat label="Budget used" value={`${Math.round(m.used)}%`} hint={`${inr(m.actual)} spent + ${inr(m.committed)} committed`} tone={m.used > 100 ? "warn" : undefined} />
          </>
        ) : (
          <>
            <Stat label="Area" value={p.area_sqft ? `${num(p.area_sqft).toLocaleString("en-IN")} sqft` : "—"} />
            <Stat label="Started" value={fdate(p.start_date)} />
          </>
        )}
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Progress by work category" action={<Link href={`/projects/${id}/boq`} className="text-xs font-medium text-amber-700">Open BOQ</Link>}>
          {cats.size ? (
            <ul className="space-y-3">
              {[...cats.entries()].map(([c, v]) => (
                <li key={c}><div className="mb-1 flex justify-between text-sm"><span>{c}</span><span className="text-slate-600">{pct(v.done, v.plan)}%</span></div><Progress value={pct(v.done, v.plan)} /></li>
              ))}
            </ul>
          ) : <Empty title="No BOQ yet" hint="Add the work items and quantities. Progress is calculated from approved site updates." action={<Link href={`/projects/${id}/boq`} className="btn btn-primary">Add BOQ</Link>} />}
        </Card>
        <Card title="Next tasks" action={<Link href={`/projects/${id}/tasks`} className="text-xs font-medium text-amber-700">All tasks</Link>}>
          {tasks?.length ? (
            <ul className="divide-y divide-slate-100">
              {tasks.map((t: Row) => {
                const late = t.due_date && new Date(t.due_date) < new Date();
                return <li key={t.id} className="flex items-center justify-between gap-2 py-2 text-sm"><div><p className="font-medium">{t.title}</p><p className="text-xs text-slate-500">{t.assignee_label ?? "Unassigned"}</p></div><span className={`text-xs ${late ? "font-medium text-red-600" : "text-slate-500"}`}>{fdate(t.due_date)}</span></li>;
              })}
            </ul>
          ) : <p className="text-sm text-slate-500">No open tasks. Create tasks in Tasks &amp; Schedule.</p>}
        </Card>
        <Card title="Latest site updates" className="lg:col-span-2" action={<Link href={`/projects/${id}/site`} className="text-xs font-medium text-amber-700">All updates</Link>}>
          {updates?.length ? (
            <ul className="divide-y divide-slate-100">
              {updates.map((u) => (
                <li key={u.id} className="flex items-start justify-between gap-3 py-2 text-sm">
                  <div><p className="font-medium">{u.summary ?? "Daily update"}</p>{u.issues && <p className="text-xs text-red-600">Issue: {u.issues}</p>}<p className="text-xs text-slate-500">{fdate(u.report_date)} · {ago(u.created_at)}</p></div>
                  <Badge s={u.status} />
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-slate-500">No site updates yet. Site engineers can submit one in about two minutes.</p>}
        </Card>
      </div>
      {p.description && <p className="text-sm text-slate-500">{p.description}</p>}
    </div>
  );
}
