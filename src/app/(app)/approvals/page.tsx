import { getCtx } from "@/lib/auth";
import { can } from "@/lib/perms";
import { decideExpense } from "@/app/actions/finance";
import { decideRequest } from "@/app/actions/procurement";
import { decideReport } from "@/app/actions/site";
import { markNotificationsRead } from "@/app/actions/admin";
import { ago, fdate, inr, num } from "@/lib/format";
import { Card, Empty, PageHeader } from "@/components/ui";
import type { Row } from "@/lib/types";

function Buttons({ action, id, mine, admin }: { action: (fd: FormData) => Promise<void>; id: string; mine: boolean; admin: boolean }) {
  if (mine && !admin) return <span className="text-xs text-slate-400">Your submission</span>;
  return (
    <div className="flex gap-1.5">
      {(["approved", "rejected"] as const).map((s) => (
        <form key={s} action={action}><input type="hidden" name="id" value={id} /><input type="hidden" name="status" value={s} /><input type="hidden" name="back" value="/approvals" />
          <button className={`btn btn-sm ${s === "approved" ? "btn-primary" : "btn-danger"}`}>{s === "approved" ? "Approve" : "Reject"}</button></form>
      ))}
    </div>
  );
}

export default async function Approvals() {
  const { supabase, profile, user } = await getCtx();
  const [{ data: reports }, { data: reqs }, { data: exps }, { data: notes }, { data: ppl }] = await Promise.all([
    supabase.from("progress_reports").select("*, projects(name), progress_entries(qty, boq_items(name, unit))").eq("status", "pending").order("created_at"),
    supabase.from("material_requests").select("*, projects(name), material_request_items(qty, materials(name, unit))").eq("status", "pending").order("created_at"),
    supabase.from("expenses").select("*, projects(name)").eq("status", "pending").order("created_at"),
    supabase.from("notifications").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(10),
    supabase.from("profiles").select("id, full_name"),
  ]);
  const names = new Map((ppl ?? []).map((p) => [p.id, p.full_name]));
  const a1 = can(profile.role, "approveRequests"), a2 = can(profile.role, "approveExpense");
  const admin = profile.role === "admin";
  const total = (reports?.length ?? 0) + (reqs?.length ?? 0) + (exps?.length ?? 0);

  return (
    <>
      <PageHeader title="Approval centre" sub={total ? `${total} item${total > 1 ? "s" : ""} waiting` : "Nothing is waiting for approval"} />
      <div className="space-y-5">
        {!total && <Empty title="All clear" hint="Site updates, material requests and expenses that need a decision will appear here." />}
        {!!reports?.length && (
          <Card title={`Site updates (${reports.length})`}>
            <ul className="divide-y divide-slate-100">
              {reports.map((r: Row) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                  <div><p className="font-medium">{r.summary ?? "Daily update"}</p><p className="text-xs text-slate-500">{r.projects?.name} · {names.get(r.created_by)} · {fdate(r.report_date)}</p>
                    <p className="text-xs text-slate-500">{r.progress_entries?.map((e: Row) => `${e.boq_items?.name} ${num(e.qty)} ${e.boq_items?.unit}`).join(" · ")}</p></div>
                  {a1 && <Buttons action={decideReport} id={r.id} mine={r.created_by === user.id} admin={admin} />}
                </li>
              ))}
            </ul>
          </Card>
        )}
        {!!reqs?.length && (
          <Card title={`Material requests (${reqs.length})`}>
            <ul className="divide-y divide-slate-100">
              {reqs.map((r: Row) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                  <div><p className="font-medium">{r.number} · {r.projects?.name}</p><p className="text-xs text-slate-500">{r.material_request_items?.map((i: Row) => `${i.materials?.name} × ${num(i.qty)} ${i.materials?.unit}`).join(", ")}</p><p className="text-xs text-slate-500">By {names.get(r.created_by)} · needed {fdate(r.needed_by)}</p></div>
                  {a1 && <Buttons action={decideRequest} id={r.id} mine={r.created_by === user.id} admin={admin} />}
                </li>
              ))}
            </ul>
          </Card>
        )}
        {!!exps?.length && (
          <Card title={`Expenses (${exps.length})`}>
            <ul className="divide-y divide-slate-100">
              {exps.map((e: Row) => (
                <li key={e.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                  <div><p className="font-medium">{inr(e.amount)} · {e.category}</p><p className="text-xs text-slate-500">{e.projects?.name} · {names.get(e.created_by)} · {e.description}</p></div>
                  {a2 && <Buttons action={decideExpense} id={e.id} mine={e.created_by === user.id} admin={admin} />}
                </li>
              ))}
            </ul>
          </Card>
        )}
        <Card title="Notifications" action={<form action={markNotificationsRead}><button className="text-xs font-medium text-amber-700">Mark all read</button></form>}>
          {notes?.length ? (
            <ul className="divide-y divide-slate-100 text-sm">
              {notes.map((n) => <li key={n.id} className={`py-2 ${n.read ? "text-slate-400" : ""}`}><b>{n.title}</b> {n.body && <span>— {n.body}</span>} <span className="text-xs text-slate-400">{ago(n.created_at)}</span></li>)}
            </ul>
          ) : <p className="text-sm text-slate-500">No notifications.</p>}
        </Card>
      </div>
    </>
  );
}
