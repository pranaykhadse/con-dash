import { notFound } from "next/navigation";
import { getCtx } from "@/lib/auth";
import { can } from "@/lib/perms";
import { receiveGoods, setPOStatus } from "@/app/actions/procurement";
import { fdate, inr, num, qty, today } from "@/lib/format";
import { Badge, Card, PageHeader, Table } from "@/components/ui";
import { PrintButton } from "@/components/client";
import type { Row } from "@/lib/types";

export default async function PODetail({ params }: { params: Promise<{ poId: string }> }) {
  const { poId } = await params;
  const { supabase, profile } = await getCtx();
  const { data: po } = await supabase.from("purchase_orders").select("*, projects(name, location), vendors(*), po_items(*, materials(name, unit))").eq("id", poId).single();
  if (!po) notFound();
  const { data: receipts } = await supabase.from("goods_receipts").select("*, goods_receipt_items(received_qty, accepted_qty, materials(name, unit))").eq("po_id", poId).order("created_at", { ascending: false });
  const items: Row[] = po.po_items ?? [];
  const total = items.reduce((s, i) => s + num(i.amount), 0);
  const open = ["ordered", "partially_received"].includes(po.status);
  const here = `/purchases/${poId}`;

  return (
    <div className="space-y-5">
      <PageHeader title={`Purchase order ${po.number}`} sub={`${po.projects?.name} · ${po.projects?.location}`}>
        <Badge s={po.status} /><PrintButton />
        {can(profile.role, "createPO") && open && (
          <>
            <form action={setPOStatus}><input type="hidden" name="id" value={poId} /><input type="hidden" name="status" value="closed" /><input type="hidden" name="back" value={here} /><button className="btn btn-sm" title="Stop waiting for the remaining quantity">Short-close</button></form>
            <form action={setPOStatus}><input type="hidden" name="id" value={poId} /><input type="hidden" name="status" value="cancelled" /><input type="hidden" name="back" value={here} /><button className="btn btn-sm btn-danger">Cancel PO</button></form>
          </>
        )}
      </PageHeader>
      <Card>
        <div className="mb-4 grid gap-4 text-sm sm:grid-cols-3">
          <div><p className="text-xs text-slate-500">Vendor</p><p className="font-medium">{po.vendors?.name}</p><p className="text-slate-500">{po.vendors?.contact_person} {po.vendors?.phone}</p></div>
          <div><p className="text-xs text-slate-500">Order date</p><p className="font-medium">{fdate(po.order_date)}</p></div>
          <div><p className="text-xs text-slate-500">Expected delivery</p><p className="font-medium">{fdate(po.expected_date)}</p></div>
        </div>
        <Table head={["Material", "Ordered", "Rate", "Amount", "Received", "Pending"]}>
          {items.map((i) => (
            <tr key={i.id}><td className="td font-medium">{i.materials?.name}</td><td className="td">{qty(i.qty)} {i.materials?.unit}</td><td className="td">{inr(i.rate)}</td><td className="td">{inr(i.amount)}</td><td className="td">{qty(i.received_qty)}</td><td className="td">{qty(num(i.qty) - num(i.received_qty))}</td></tr>
          ))}
          <tr className="font-semibold"><td className="td" colSpan={3}>Total</td><td className="td">{inr(total)}</td><td className="td" colSpan={2} /></tr>
        </Table>
        {po.notes && <p className="mt-3 text-sm text-slate-500">Notes: {po.notes}</p>}
      </Card>

      {open && can(profile.role, "receiveMaterial") && (
        <Card title="Record delivery (GRN)">
          <form action={receiveGoods} className="space-y-4">
            <input type="hidden" name="po_id" value={poId} /><input type="hidden" name="project_id" value={po.project_id} />
            <div className="grid gap-3 sm:grid-cols-3">
              <div><label className="label">Delivery date</label><input type="date" name="receipt_date" defaultValue={today()} className="input" /></div>
              <div><label className="label">Challan / invoice no.</label><input name="challan_no" className="input" /></div>
              <div><label className="label">Notes</label><input name="notes" className="input" placeholder="Damaged, short, etc." /></div>
            </div>
            <div className="space-y-2">
              {items.filter((i) => num(i.received_qty) < num(i.qty)).map((i) => (
                <div key={i.id} className="grid grid-cols-[1fr_6rem_6rem] items-center gap-2 rounded-lg border border-slate-200 p-2 text-sm">
                  <div><p className="font-medium">{i.materials?.name}</p><p className="text-xs text-slate-500">Pending {qty(num(i.qty) - num(i.received_qty))} {i.materials?.unit}</p></div>
                  <input name={`recv_${i.id}`} type="number" step="any" min="0" placeholder="Delivered" className="input" />
                  <input name={`acc_${i.id}`} type="number" step="any" min="0" placeholder="Accepted" className="input" title="Leave blank to accept everything delivered" />
                </div>
              ))}
            </div>
            <p className="text-xs text-slate-400">Partial deliveries are fine. Only accepted quantities are added to stock and counted as cost.</p>
            <button className="btn btn-primary">Save delivery</button>
          </form>
        </Card>
      )}

      {!!receipts?.length && (
        <Card title="Delivery history">
          <ul className="divide-y divide-slate-100 text-sm">
            {receipts.map((r: Row) => (
              <li key={r.id} className="py-2"><b>{r.number}</b> · {fdate(r.receipt_date)}{r.challan_no && ` · Challan ${r.challan_no}`}
                <span className="block text-slate-500">{r.goods_receipt_items?.map((g: Row) => `${g.materials?.name}: ${qty(g.accepted_qty)}/${qty(g.received_qty)} ${g.materials?.unit}`).join(" · ")}</span></li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
