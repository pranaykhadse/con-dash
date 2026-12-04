import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { getCtx } from "@/lib/auth";
import { can } from "@/lib/perms";
import { fdate, inr, num, qty, today } from "@/lib/format";
import { signedUrl } from "@/lib/data";
import { Badge, Card, Empty, Stat } from "@/components/ui";
import { PrintButton } from "@/components/client";
import type { Row } from "@/lib/types";

const shift = (d: string, n: number) => {
  const t = new Date(d + "T00:00:00Z");
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
};

export default async function Dpr({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ date?: string }> }) {
  const { id } = await params;
  const { date } = await searchParams;
  const d = date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : today();
  const ctx = await getCtx();
  const { supabase, profile } = ctx;
  const finance = can(profile.role, "viewFinance");
  const from = `${d}T00:00:00Z`, to = `${shift(d, 1)}T00:00:00Z`;

  const [{ data: project }, { data: reports }, { data: tasks }, { data: moves }, { data: spend }, snagRes, { data: ppl }] = await Promise.all([
    supabase.from("projects").select("name, location").eq("id", id).single(),
    supabase.from("progress_reports").select("*, progress_entries(qty, boq_items(name, unit))").eq("project_id", id).eq("report_date", d).order("created_at"),
    supabase.from("tasks").select("title, status, pct, due_date").eq("project_id", id).eq("status", "in_progress").order("due_date"),
    supabase.from("stock_movements").select("type, qty, note, ref, materials(name, unit)").eq("project_id", id).in("type", ["receipt", "issue"]).gte("created_at", from).lt("created_at", to),
    finance ? supabase.from("expenses").select("category, description, amount, status").eq("project_id", id).eq("expense_date", d) : Promise.resolve({ data: [] as Row[] }),
    supabase.from("snags").select("number, title, status, priority, location, created_at, fixed_at").eq("project_id", id).or(`and(created_at.gte.${from},created_at.lt.${to}),and(fixed_at.gte.${from},fixed_at.lt.${to})`),
    supabase.from("profiles").select("id, full_name"),
  ]);
  const names = new Map((ppl ?? []).map((x) => [x.id, x.full_name]));
  const approved = (reports ?? []).filter((r) => r.status === "approved");
  const workers = Math.max(0, ...approved.map((r) => num(r.workers)));
  const manHours = approved.reduce((a, r) => a + num(r.workers) * num(r.hours), 0);
  const issues = (reports ?? []).filter((r) => r.issues);
  const photoPaths: string[] = (reports ?? []).flatMap((r) => r.photos ?? []).slice(0, 8);
  const urls = (await Promise.all(photoPaths.map((p) => signedUrl(ctx, p)))).filter(Boolean) as string[];
  const work = new Map<string, { qty: number; unit: string }>();
  approved.forEach((r) => (r.progress_entries ?? []).forEach((e: Row) => {
    const k = e.boq_items?.name ?? "Item";
    work.set(k, { qty: (work.get(k)?.qty ?? 0) + num(e.qty), unit: e.boq_items?.unit ?? "" });
  }));
  const snags = snagRes.data ?? [];
  const base = `/projects/${id}/dpr`;

  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Link href={`${base}?date=${shift(d, -1)}`} className="btn btn-sm" aria-label="Previous day"><ChevronLeft size={16} /></Link>
          <form className="flex items-center gap-1.5"><input type="date" name="date" defaultValue={d} max={today()} className="input" /><button className="btn btn-sm">Go</button></form>
          <Link href={`${base}?date=${shift(d, 1)}`} className="btn btn-sm" aria-label="Next day"><ChevronRight size={16} /></Link>
        </div>
        <PrintButton />
      </div>

      <div>
        <h2 className="text-lg font-semibold">Daily Progress Report</h2>
        <p className="text-sm text-slate-500">{project?.name}{project?.location ? ` · ${project.location}` : ""} · {fdate(d)}</p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Workers on site" value={workers} />
        <Stat label="Man-hours" value={qty(manHours)} />
        <Stat label="Updates" value={(reports ?? []).length} hint={`${approved.length} approved`} />
        <Stat label="Snags today" value={snags.length} />
      </div>
      {(reports ?? []).some((r) => r.status === "pending") && <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">Some updates for this day are still pending approval. Their quantities and workers count once approved.</p>}

      {!(reports ?? []).length ? <Empty title="No site update for this day" hint="Once a site engineer submits an update for this date, it appears here." /> : (
        <>
          <Card title="Work done">
            {work.size > 0 ? (
              <ul className="flex flex-wrap gap-2">{[...work].map(([k, v]) => <li key={k} className="rounded-full bg-slate-100 px-2.5 py-1 text-xs">{k}: <b>{qty(v.qty)} {v.unit}</b></li>)}</ul>
            ) : <p className="text-sm text-slate-500">No approved quantities yet.</p>}
            <div className="mt-3 space-y-2">
              {(reports ?? []).map((r) => (
                <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span>{r.summary ?? "Daily update"} <span className="text-xs text-slate-500">· {names.get(r.created_by) ?? "—"} · {r.workers} workers · {r.hours} hrs</span></span>
                  <Badge s={r.status} />
                </div>
              ))}
            </div>
          </Card>
          {issues.length > 0 && <Card title="Issues and delays"><ul className="space-y-1 text-sm text-red-800">{issues.map((r) => <li key={r.id}>• {r.issues}</li>)}</ul></Card>}
          {urls.length > 0 && <Card title="Photos"><div className="flex flex-wrap gap-2">{urls.map((u) => /* eslint-disable-next-line @next/next/no-img-element */ <img key={u} src={u} alt="Site photo" className="h-28 w-36 rounded-lg object-cover" />)}</div></Card>}
        </>
      )}

      <Card title="Tasks in progress">
        {(tasks ?? []).length ? (
          <ul className="space-y-1 text-sm">{(tasks ?? []).map((t, i) => <li key={i} className="flex justify-between gap-2"><span>{t.title}</span><span className="text-xs text-slate-500">{t.pct}%{t.due_date ? ` · due ${fdate(t.due_date)}` : ""}</span></li>)}</ul>
        ) : <p className="text-sm text-slate-500">No tasks in progress.</p>}
      </Card>

      <Card title="Materials received and issued">
        {(moves ?? []).length ? (
          <ul className="space-y-1 text-sm">{(moves ?? []).map((m: Row, i) => <li key={i} className="flex justify-between gap-2"><span>{m.type === "receipt" ? "Received" : "Issued"}: {m.materials?.name}</span><b>{qty(Math.abs(num(m.qty)))} {m.materials?.unit}</b></li>)}</ul>
        ) : <p className="text-sm text-slate-500">No material movement this day.</p>}
      </Card>

      {finance && (
        <Card title="Expenses">
          {(spend ?? []).length ? (
            <ul className="space-y-1 text-sm">{(spend ?? []).map((e: Row, i) => <li key={i} className="flex items-center justify-between gap-2"><span>{e.category}{e.description ? ` · ${e.description}` : ""} <Badge s={e.status} /></span><b>{inr(e.amount)}</b></li>)}</ul>
          ) : <p className="text-sm text-slate-500">No expenses this day.</p>}
        </Card>
      )}

      {!snagRes.error && (
        <Card title="Snags">
          {snags.length ? (
            <ul className="space-y-1 text-sm">{snags.map((s: Row) => <li key={s.number} className="flex items-center justify-between gap-2"><span>{s.number} · {s.title}{s.location ? ` (${s.location})` : ""}</span><Badge s={s.status} /></li>)}</ul>
          ) : <p className="text-sm text-slate-500">No snags raised or fixed this day.</p>}
        </Card>
      )}
    </div>
  );
}
