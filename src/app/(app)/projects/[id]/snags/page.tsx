import Link from "next/link";
import { getCtx } from "@/lib/auth";
import { can } from "@/lib/perms";
import { deleteSnag, raiseSnag, updateSnag } from "@/app/actions/snags";
import { fdate, today } from "@/lib/format";
import { signedUrl } from "@/lib/data";
import { Badge, Card, Empty, Field, Select, Stat } from "@/components/ui";
import type { Row } from "@/lib/types";

const FILTERS = ["all", "open", "fixed", "verified"] as const;

export default async function Snags({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ s?: string }> }) {
  const { id } = await params;
  const { s } = await searchParams;
  const filter = FILTERS.includes(s as (typeof FILTERS)[number]) ? (s as string) : "all";
  const ctx = await getCtx();
  const { supabase, profile } = ctx;
  const [{ data: all, error }, { data: ppl }] = await Promise.all([
    supabase.from("snags").select("*").eq("project_id", id).order("created_at", { ascending: false }),
    supabase.from("profiles").select("id, full_name").eq("active", true),
  ]);
  if (error) return <Empty title="Snag list is not set up yet" hint="The database needs the 0006_snags.sql migration. Ask your admin to run it once in the Supabase SQL Editor." />;
  const names = new Map((ppl ?? []).map((x) => [x.id, x.full_name]));
  const count = (st: string) => (all ?? []).filter((r) => r.status === st).length;
  const rows = (all ?? []).filter((r) => filter === "all" || r.status === filter);
  const withUrls: Row[] = await Promise.all(rows.map(async (r: Row) => ({
    ...r,
    urls: (await Promise.all((r.photos ?? []).slice(0, 4).map((p: string) => signedUrl(ctx, p)))).filter(Boolean) as string[],
    fixUrls: (await Promise.all((r.fix_photos ?? []).slice(0, 4).map((p: string) => signedUrl(ctx, p)))).filter(Boolean) as string[],
  })));
  const here = `/projects/${id}/snags${filter === "all" ? "" : `?s=${filter}`}`;
  const canRaise = can(profile.role, "raiseSnag");
  const canVerify = can(profile.role, "verifySnag");

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3">
        <Stat label="Open" value={count("open")} tone={count("open") ? "warn" : "good"} />
        <Stat label="Fixed, to verify" value={count("fixed")} />
        <Stat label="Verified" value={count("verified")} tone="good" />
      </div>
      {canRaise && (
        <details className="card">
          <summary className="cursor-pointer px-4 py-3 text-sm font-semibold sm:px-5">+ Raise a snag</summary>
          <form action={raiseSnag} className="card-pad space-y-3 border-t border-slate-100">
            <input type="hidden" name="project_id" value={id} />
            <Field label="What is wrong?" name="title"><input id="title" name="title" required className="input" placeholder="e.g. Cracked tile in master bathroom" /></Field>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Location" name="location"><input id="location" name="location" className="input" placeholder="e.g. Master bath, 2nd floor" /></Field>
              <Field label="Trade" name="trade"><input id="trade" name="trade" className="input" placeholder="e.g. Tiling" /></Field>
              <Field label="Priority" name="priority"><Select name="priority" defaultValue="medium" options={[{ value: "high", label: "High" }, { value: "medium", label: "Medium" }, { value: "low", label: "Low" }]} /></Field>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Assign to" name="assignee_id"><Select name="assignee_id" placeholder="Unassigned" options={(ppl ?? []).map((x) => ({ value: x.id, label: x.full_name }))} /></Field>
              <Field label="Fix by" name="due_date"><input id="due_date" type="date" name="due_date" min={today()} className="input" /></Field>
            </div>
            <Field label="Details" name="description"><textarea id="description" name="description" rows={2} className="input" /></Field>
            <Field label="Photos (the defect)"><input type="file" name="photos" accept="image/*" multiple capture="environment" className="input py-1.5" /></Field>
            <button className="btn btn-primary">Raise snag</button>
          </form>
        </details>
      )}
      <nav className="flex gap-2">
        {FILTERS.map((f) => (
          <Link key={f} href={`/projects/${id}/snags${f === "all" ? "" : `?s=${f}`}`}
            className={`btn btn-sm ${filter === f ? "btn-primary" : ""}`}>{f === "all" ? "All" : f[0].toUpperCase() + f.slice(1)}</Link>
        ))}
      </nav>
      {!withUrls.length ? <Empty title="No snags here" hint="A snag is a defect found on site. Raise it with a photo, assign it, and a manager verifies it once fixed." />
        : withUrls.map((r) => (
          <Card key={r.id}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-semibold"><span className="mr-2 text-xs font-normal text-slate-400">{r.number}</span>{r.title}</p>
                <p className="text-xs text-slate-500">
                  {[r.location, r.trade, `Raised ${fdate(r.created_at)} by ${names.get(r.raised_by) ?? "—"}`, r.assignee_id && `Assigned to ${names.get(r.assignee_id) ?? "—"}`, r.due_date && `Fix by ${fdate(r.due_date)}`].filter(Boolean).join(" · ")}
                </p>
              </div>
              <div className="flex gap-1.5"><Badge s={r.priority} /><Badge s={r.status} /></div>
            </div>
            {r.description && <p className="mt-2 text-sm text-slate-700">{r.description}</p>}
            {r.urls.length > 0 && <div className="mt-3"><p className="mb-1 text-xs font-medium text-slate-500">Before</p><div className="flex gap-2 overflow-x-auto">{r.urls.map((u: string) => /* eslint-disable-next-line @next/next/no-img-element */ <img key={u} src={u} alt="Snag photo" className="h-24 w-32 rounded-lg object-cover" />)}</div></div>}
            {r.fixUrls.length > 0 && <div className="mt-3"><p className="mb-1 text-xs font-medium text-slate-500">After</p><div className="flex gap-2 overflow-x-auto">{r.fixUrls.map((u: string) => /* eslint-disable-next-line @next/next/no-img-element */ <img key={u} src={u} alt="Fix photo" className="h-24 w-32 rounded-lg object-cover" />)}</div></div>}
            {r.fix_note && <p className="mt-2 rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-900">Fix note: {r.fix_note}</p>}
            {r.status === "verified" && <p className="mt-2 text-xs text-slate-500">Verified by {names.get(r.verified_by) ?? "—"} on {fdate(r.verified_at)}</p>}

            {r.status === "open" && canRaise && (
              <form action={updateSnag} className="mt-3 space-y-2 border-t border-slate-100 pt-3">
                <input type="hidden" name="id" value={r.id} /><input type="hidden" name="project_id" value={id} />
                <input type="hidden" name="status" value="fixed" /><input type="hidden" name="back" value={here} />
                <input name="fix_note" className="input" placeholder="What was done to fix it? (optional)" />
                <input type="file" name="photos" accept="image/*" multiple capture="environment" className="input py-1.5" />
                <button className="btn btn-primary btn-sm">Mark as fixed</button>
              </form>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              {r.status === "fixed" && canVerify && (
                <>
                  <form action={updateSnag}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="status" value="verified" /><input type="hidden" name="back" value={here} /><button className="btn btn-primary btn-sm">Verify and close</button></form>
                  <form action={updateSnag}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="status" value="open" /><input type="hidden" name="back" value={here} /><button className="btn btn-danger btn-sm">Reject, reopen</button></form>
                </>
              )}
              {r.status === "fixed" && !canVerify && <span className="text-xs text-slate-500">Waiting for a manager to verify.</span>}
              {r.status === "verified" && canVerify && (
                <form action={updateSnag}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="status" value="open" /><input type="hidden" name="back" value={here} /><button className="btn btn-sm">Reopen</button></form>
              )}
              {canVerify && (
                <form action={deleteSnag}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="back" value={here} /><button className="btn btn-sm text-red-600">Delete</button></form>
              )}
            </div>
          </Card>
        ))}
    </div>
  );
}
