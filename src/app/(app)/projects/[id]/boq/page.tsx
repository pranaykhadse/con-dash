import Link from "next/link";
import { Download, Printer, Upload } from "lucide-react";
import { getCtx } from "@/lib/auth";
import { can } from "@/lib/perms";
import { addBoqItem, approveBoq, deleteBoqItem, importBoq, updateBoqItem } from "@/app/actions/boq";
import { inr, num, pct, qty } from "@/lib/format";
import { Badge, Card, Empty, Progress } from "@/components/ui";
import { LiveAmount } from "@/components/client";

const CATS = ["Civil work", "Flooring", "Electrical work", "Plumbing", "False ceiling", "Painting", "Carpentry", "Furniture", "HVAC", "Other"];

export default async function BoqPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, profile } = await getCtx();
  const { data: items } = await supabase.from("boq_items").select("*").eq("project_id", id).order("sort").order("created_at");
  const edit = can(profile.role, "manageBoq");
  const here = `/projects/${id}/boq`;
  const rows = items ?? [];
  const est = rows.reduce((s, r) => s + num(r.est_amount), 0);
  const sell = rows.reduce((s, r) => s + num(r.sell_amount), 0);
  const drafts = rows.filter((r) => r.status === "draft").length;
  const earned = rows.reduce((s, r) => s + Math.min(num(r.completed_qty), num(r.planned_qty)) * num(r.est_rate), 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-slate-500">Quantities, rates and progress for this project. Progress comes from approved site updates only.</p>
        <div className="flex flex-wrap gap-2">
          <a href={`/projects/${id}/boq/export`} className="btn btn-sm"><Download size={14} /> Excel</a>
          <Link href={`/projects/${id}/boq/print`} className="btn btn-sm"><Printer size={14} /> PDF</Link>
          {edit && drafts > 0 && (
            <form action={approveBoq}><input type="hidden" name="project_id" value={id} /><input type="hidden" name="back" value={here} /><button className="btn btn-sm btn-primary">Approve {drafts} draft item{drafts > 1 ? "s" : ""}</button></form>
          )}
        </div>
      </div>

      {rows.length === 0 ? (
        <Empty title="Your BOQ is empty" hint="Upload your Excel BOQ (columns: Category, Item, Unit, Qty, Rate) or add items one by one below." />
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[980px]">
            <thead><tr>{["Category", "Item", "Unit", "Qty", "Est. rate ₹", "Client rate ₹", "Est. amount", "Done", "Progress", "Status", ""].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead>
            <tbody>
              {rows.map((r) => {
                const p = pct(r.completed_qty, r.planned_qty);
                const fid = `f-${r.id}`;
                return (
                  <tr key={r.id} className="align-middle">
                    <td className="td">{edit ? <select form={fid} name="category" defaultValue={r.category} className="input min-h-8 py-0">{[...new Set([...CATS, r.category])].map((c) => <option key={c}>{c}</option>)}</select> : r.category}</td>
                    <td className="td">{edit ? <input form={fid} name="name" defaultValue={r.name} className="input min-h-8 min-w-48" /> : r.name}</td>
                    <td className="td">{edit ? <input form={fid} name="unit" defaultValue={r.unit} className="input min-h-8 w-16" /> : r.unit}</td>
                    <td className="td">{edit ? <input form={fid} name="planned_qty" type="number" step="any" defaultValue={r.planned_qty} className="input min-h-8 w-24" /> : qty(r.planned_qty)}</td>
                    <td className="td">{edit ? <input form={fid} name="est_rate" type="number" step="any" defaultValue={r.est_rate} className="input min-h-8 w-24" /> : qty(r.est_rate)}</td>
                    <td className="td">{edit ? <input form={fid} name="sell_rate" type="number" step="any" defaultValue={r.sell_rate} className="input min-h-8 w-24" /> : qty(r.sell_rate)}</td>
                    <td className="td font-medium">{inr(r.est_amount)}</td>
                    <td className="td text-slate-600">{qty(r.completed_qty)}</td>
                    <td className="td w-32"><div className="flex items-center gap-2"><Progress value={p} /><span className="text-xs text-slate-500">{p}%</span></div></td>
                    <td className="td"><Badge s={r.status} /></td>
                    <td className="td">
                      {edit && (
                        <div className="flex gap-1">
                          <form id={fid} action={updateBoqItem}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="back" value={here} /><button className="btn btn-sm">Save</button></form>
                          <form action={deleteBoqItem}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="back" value={here} /><button className="btn btn-sm btn-danger">✕</button></form>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="bg-slate-50 font-semibold">
                <td className="td" colSpan={6}>Total estimated cost</td><td className="td">{inr(est)}</td>
                <td className="td" colSpan={4}>Client value {inr(sell)} · Margin {inr(sell - est)} · Earned {inr(earned)} ({pct(earned, est)}%)</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      {edit && (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card title="Add BOQ item">
            <form action={addBoqItem} className="space-y-3">
              <input type="hidden" name="project_id" value={id} /><input type="hidden" name="back" value={here} />
              <div className="grid grid-cols-2 gap-2">
                <select name="category" className="input">{CATS.map((c) => <option key={c}>{c}</option>)}</select>
                <input name="unit" className="input" placeholder="Unit (Sqft, Nos…)" defaultValue="Sqft" />
              </div>
              <input name="name" required className="input" placeholder="Item description" />
              <LiveAmount qtyName="planned_qty" rateName="est_rate" />
              <input name="sell_rate" type="number" step="any" min="0" className="input" placeholder="Client selling rate ₹ (optional, defaults to est. rate)" />
              <button className="btn btn-primary">Add item</button>
            </form>
          </Card>
          <Card title="Import from Excel">
            <form action={importBoq} className="space-y-3">
              <input type="hidden" name="project_id" value={id} /><input type="hidden" name="back" value={here} />
              <p className="text-sm text-slate-500">Use the first sheet with columns: <b>Category, Item, Unit, Qty, Rate</b> (optional: Client Rate). Items arrive as drafts for you to review.</p>
              <input type="file" name="file" accept=".xlsx,.xls,.csv" required className="input py-1.5" />
              <div className="flex gap-2"><button className="btn btn-primary"><Upload size={14} /> Import</button><a href={`/projects/${id}/boq/export?template=1`} className="btn">Download template</a></div>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}
