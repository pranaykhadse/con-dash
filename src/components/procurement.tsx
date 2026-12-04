import Link from "next/link";
import { getCtx } from "@/lib/auth";
import { can } from "@/lib/perms";
import { decideRequest } from "@/app/actions/procurement";
import { fdate, inr, num } from "@/lib/format";
import { Badge, Card, Empty, Table } from "@/components/ui";
import type { Row } from "@/lib/types";

export function ProjectPicker({ projects, current, action }: { projects: Row[]; current?: string; action: string }) {
  return (
    <form action={action} className="flex gap-2">
      <select name="project" defaultValue={current ?? ""} className="input w-56">
        <option value="">All projects</option>
        {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>
      <button className="btn">Show</button>
    </form>
  );
}

export async function Procurement({ projectId, back }: { projectId?: string; back: string }) {
  const { supabase, profile, user } = await getCtx();
  let rq = supabase.from("material_requests").select("*, projects(name), material_request_items(qty, materials(name, unit))").order("created_at", { ascending: false }).limit(30);
  let po = supabase.from("purchase_orders").select("*, projects(name), vendors(name), po_items(amount)").order("created_at", { ascending: false }).limit(30);
  if (projectId) { rq = rq.eq("project_id", projectId); po = po.eq("project_id", projectId); }
  const [{ data: reqs }, { data: pos }] = await Promise.all([rq, po]);
  const approve = can(profile.role, "approveRequests");
  const mkPO = can(profile.role, "createPO");

  return (
    <div className="space-y-5">
      <Card title="Material requests">
        {!reqs?.length ? <Empty title="No material requests" hint="Site engineers raise a request, the project manager approves quantities, then the purchase team creates the PO." /> : (
          <Table head={["No.", ...(projectId ? [] : ["Project"]), "Materials", "Needed by", "Status", ""]}>
            {reqs.map((r: Row) => (
              <tr key={r.id}>
                <td className="td font-medium">{r.number}</td>
                {!projectId && <td className="td">{r.projects?.name}</td>}
                <td className="td max-w-xs text-slate-600">{r.material_request_items?.map((i: Row) => `${i.materials?.name} × ${num(i.qty)}`).join(", ")}</td>
                <td className="td">{fdate(r.needed_by)}</td><td className="td"><Badge s={r.status} /></td>
                <td className="td">
                  <div className="flex gap-1">
                    {r.status === "pending" && approve && (r.created_by !== user.id || profile.role === "admin") && (["approved", "rejected"] as const).map((s) => (
                      <form key={s} action={decideRequest}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="status" value={s} /><input type="hidden" name="back" value={back} /><button className={`btn btn-sm ${s === "approved" ? "btn-primary" : "btn-danger"}`}>{s === "approved" ? "Approve" : "Reject"}</button></form>
                    ))}
                    {r.status === "approved" && mkPO && <Link className="btn btn-sm btn-primary" href={`/purchases/new?project=${r.project_id}&request=${r.id}`}>Create PO</Link>}
                  </div>
                </td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      <Card title="Purchase orders">
        {!pos?.length ? <Empty title="No purchase orders yet" hint="Create a PO from an approved material request, or start one from scratch." /> : (
          <Table head={["PO", ...(projectId ? [] : ["Project"]), "Vendor", "Date", "Value", "Status"]}>
            {pos.map((o: Row) => (
              <tr key={o.id}>
                <td className="td"><Link href={`/purchases/${o.id}`} className="font-medium text-amber-700">{o.number}</Link></td>
                {!projectId && <td className="td">{o.projects?.name}</td>}
                <td className="td">{o.vendors?.name}</td><td className="td">{fdate(o.order_date)}</td>
                <td className="td">{inr(o.po_items?.reduce((s: number, i: Row) => s + num(i.amount), 0))}</td><td className="td"><Badge s={o.status} /></td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </div>
  );
}
