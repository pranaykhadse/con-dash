import Link from "next/link";
import { Plus } from "lucide-react";
import { getCtx } from "@/lib/auth";
import { can } from "@/lib/perms";
import { financials, scheduleState, summaries } from "@/lib/data";
import { inr, num } from "@/lib/format";
import { Badge, Empty, PageHeader, Progress } from "@/components/ui";

const FILTERS = ["active", "on_hold", "completed", "archived"];

export default async function Projects({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status = "active" } = await searchParams;
  const ctx = await getCtx();
  const [{ data: all }, sum, fin] = await Promise.all([
    ctx.supabase.from("projects").select("*").order("created_at", { ascending: false }),
    summaries(ctx),
    financials(ctx),
  ]);
  const money = can(ctx.profile.role, "viewFinance");
  const counts = Object.fromEntries(FILTERS.map((f) => [f, (all ?? []).filter((p) => p.status === f).length]));
  const delayed = (all ?? []).filter((p) => p.status === "active" && scheduleState(p, num(sum.get(p.id)?.progress_pct)) === "delayed").length;
  const list = (all ?? []).filter((p) => p.status === status);

  return (
    <>
      <PageHeader title="Projects">
        {can(ctx.profile.role, "createProject") && <Link href="/projects/new" className="btn btn-primary"><Plus size={16} /> New project</Link>}
      </PageHeader>
      <div className="mb-5 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Link key={f} href={`/projects?status=${f}`} className={`rounded-full border px-3 py-1.5 text-sm ${status === f ? "border-amber-600 bg-amber-600 text-white" : "border-slate-300 bg-white text-slate-700"}`}>
            {f.replace("_", " ").replace(/^./, (c) => c.toUpperCase())} <b>{counts[f]}</b>
          </Link>
        ))}
        {delayed > 0 && <span className="rounded-full bg-red-50 px-3 py-1.5 text-sm text-red-700">Delayed {delayed}</span>}
      </div>
      {!list.length ? (
        <Empty title={`No ${status.replace("_", " ")} projects`} hint="Create a project to start planning, or add the sample project from Settings to see how everything fits together."
          action={can(ctx.profile.role, "createProject") ? <Link href="/projects/new" className="btn btn-primary">Create project</Link> : undefined} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((p) => {
            const prog = num(sum.get(p.id)?.progress_pct);
            return (
              <Link key={p.id} href={`/projects/${p.id}`} className="card card-pad block transition hover:border-amber-400 hover:shadow">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0"><p className="truncate font-semibold">{p.name}</p><p className="text-sm text-slate-500">{p.location} · {p.client_name}</p></div>
                  <Badge s={p.status} />
                </div>
                {money && <p className="mt-3 text-xs text-slate-500">Project budget <b className="text-sm text-slate-900">{inr(num(fin.get(p.id)?.budget) || p.budget)}</b></p>}
                <div className="mt-3"><Progress value={prog} /></div>
                <p className="mt-1.5 text-xs text-slate-500">{Math.round(prog)}% completed{p.is_sample && " · Sample project"}</p>
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}
