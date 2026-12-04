import Link from "next/link";
import { Plus } from "lucide-react";
import { getCtx } from "@/lib/auth";
import { can } from "@/lib/perms";
import { decideReport } from "@/app/actions/site";
import { fdate, qty } from "@/lib/format";
import { signedUrl } from "@/lib/data";
import { Badge, Card, Empty } from "@/components/ui";
import type { Row } from "@/lib/types";

export default async function SiteUpdates({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await getCtx();
  const { supabase, profile, user } = ctx;
  const { data: reports } = await supabase.from("progress_reports")
    .select("*, progress_entries(qty, boq_items(name, unit))")
    .eq("project_id", id).order("report_date", { ascending: false }).order("created_at", { ascending: false }).limit(40);
  const { data: ppl } = await supabase.from("profiles").select("id, full_name");
  const names = new Map((ppl ?? []).map((x) => [x.id, x.full_name]));
  const approve = can(profile.role, "approveRequests");
  const here = `/projects/${id}/site`;
  const withPhotos: Row[] = await Promise.all((reports ?? []).map(async (r: Row) => ({ ...r, urls: (await Promise.all((r.photos ?? []).slice(0, 4).map((p: string) => signedUrl(ctx, p)))).filter(Boolean) as string[] })));

  return (
    <div className="space-y-4">
      {can(profile.role, "submitProgress") && <div><Link href={`/projects/${id}/site/new`} className="btn btn-primary"><Plus size={16} /> Submit today&apos;s update</Link></div>}
      {!withPhotos.length ? <Empty title="No site updates yet" hint="Site engineers record the work done, workers, hours, photos and issues. Once approved, BOQ progress and the dashboard update by themselves." />
        : withPhotos.map((r) => (
          <Card key={r.id}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div><p className="font-semibold">{r.summary ?? "Daily update"}</p><p className="text-xs text-slate-500">{fdate(r.report_date)} · {names.get(r.created_by) ?? "—"} · {r.workers} workers · {r.hours} hrs</p></div>
              <Badge s={r.status} />
            </div>
            {r.progress_entries?.length > 0 && (
              <ul className="mt-3 flex flex-wrap gap-2">{r.progress_entries.map((e: Row, i: number) => <li key={i} className="rounded-full bg-slate-100 px-2.5 py-1 text-xs">{e.boq_items?.name}: <b>{qty(e.qty)} {e.boq_items?.unit}</b></li>)}</ul>
            )}
            {r.issues && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">Issue: {r.issues}</p>}
            {r.urls.length > 0 && <div className="mt-3 flex gap-2 overflow-x-auto">{r.urls.map((u: string) => /* eslint-disable-next-line @next/next/no-img-element */ <img key={u} src={u} alt="Site photo" className="h-24 w-32 rounded-lg object-cover" />)}</div>}
            {r.status === "pending" && approve && (
              <div className="mt-3 flex items-center gap-2">
                {r.created_by === user.id && profile.role !== "admin" ? <span className="text-xs text-slate-500">Someone else must approve your own update.</span> : (
                  <>
                    {(["approved", "rejected"] as const).map((s) => (
                      <form key={s} action={decideReport}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="status" value={s} /><input type="hidden" name="back" value={here} />
                        <button className={`btn btn-sm ${s === "approved" ? "btn-primary" : "btn-danger"}`}>{s === "approved" ? "Approve" : "Reject"}</button></form>
                    ))}
                  </>
                )}
              </div>
            )}
          </Card>
        ))}
    </div>
  );
}
