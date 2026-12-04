import { getCtx } from "@/lib/auth";
import { fdate, inr, num, qty } from "@/lib/format";
import { PrintButton } from "@/components/client";

export default async function BoqPrint({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await getCtx();
  const [{ data: p }, { data: items }] = await Promise.all([
    supabase.from("projects").select("name, client_name, location").eq("id", id).single(),
    supabase.from("boq_items").select("*").eq("project_id", id).order("sort").order("created_at"),
  ]);
  const total = (items ?? []).reduce((s, i) => s + num(i.est_amount), 0);
  return (
    <div className="card card-pad">
      <div className="mb-4 flex items-start justify-between">
        <div><h1 className="h-page">Bill of Quantities</h1><p className="text-sm text-slate-600">{p?.name} · {p?.client_name} · {p?.location}</p><p className="text-xs text-slate-400">Generated {fdate(new Date().toISOString())}</p></div>
        <PrintButton />
      </div>
      <table className="w-full text-sm">
        <thead><tr>{["#", "Category", "Item", "Unit", "Qty", "Rate", "Amount"].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead>
        <tbody>
          {(items ?? []).map((i, n) => (
            <tr key={i.id}><td className="td">{n + 1}</td><td className="td">{i.category}</td><td className="td">{i.name}</td><td className="td">{i.unit}</td><td className="td">{qty(i.planned_qty)}</td><td className="td">{qty(i.est_rate)}</td><td className="td text-right">{inr(i.est_amount)}</td></tr>
          ))}
          <tr className="font-semibold"><td className="td" colSpan={6}>Total estimated cost</td><td className="td text-right">{inr(total)}</td></tr>
        </tbody>
      </table>
    </div>
  );
}
