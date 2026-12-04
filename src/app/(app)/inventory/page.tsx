import Link from "next/link";
import { getCtx } from "@/lib/auth";
import { can } from "@/lib/perms";
import { issueMaterial } from "@/app/actions/procurement";
import { fdate, label, qty } from "@/lib/format";
import { Card, Empty, Field, PageHeader, Select, Table } from "@/components/ui";
import { ProjectPicker } from "@/components/procurement";
import type { Row } from "@/lib/types";

export default async function Inventory({ searchParams }: { searchParams: Promise<{ project?: string }> }) {
  const { project } = await searchParams;
  const { supabase, profile } = await getCtx();
  const { data: projects } = await supabase.from("projects").select("id, name").in("status", ["active", "on_hold"]).order("name");
  const pid = project || projects?.[0]?.id;
  const [{ data: stock }, { data: mats }, { data: moves }, { data: boq }] = await Promise.all([
    pid ? supabase.from("stock_levels").select("material_id, qty").eq("project_id", pid) : Promise.resolve({ data: [] }),
    supabase.from("materials").select("id, name, unit, category, std_rate").order("name"),
    pid ? supabase.from("stock_movements").select("*, materials(name, unit)").eq("project_id", pid).order("created_at", { ascending: false }).limit(15) : Promise.resolve({ data: [] }),
    pid ? supabase.from("boq_items").select("id, name").eq("project_id", pid).order("sort") : Promise.resolve({ data: [] }),
  ]);
  const q = new Map<string, number>((stock ?? []).map((s: Row) => [s.material_id, Number(s.qty)]));
  const m = new Map((mats ?? []).map((x) => [x.id, x]));
  const rows = (mats ?? []).filter((x) => q.has(x.id) && q.get(x.id) !== 0);
  const here = `/inventory?project=${pid}`;
  const canIssue = can(profile.role, "receiveMaterial");

  return (
    <>
      <PageHeader title="Inventory" sub="Stock on site = accepted deliveries − issues">
        <ProjectPicker projects={projects ?? []} current={pid} action="/inventory" />
        {can(profile.role, "manageMasters") && <Link href="/inventory/masters" className="btn">Vendors &amp; materials</Link>}
      </PageHeader>
      {!pid ? <Empty title="No projects yet" hint="Stock is tracked per project site." /> : (
        <div className="grid gap-5 lg:grid-cols-3">
          <Card title="Current stock" className="lg:col-span-2">
            {rows.length ? (
              <Table head={["Material", "Category", "In stock"]}>
                {rows.map((r) => <tr key={r.id}><td className="td font-medium">{r.name}</td><td className="td text-slate-500">{r.category}</td><td className={`td font-medium ${(q.get(r.id) ?? 0) < 0 ? "text-red-600" : ""}`}>{qty(q.get(r.id))} {r.unit}</td></tr>)}
              </Table>
            ) : <Empty title="No stock yet" hint="Receive a delivery against a purchase order and it will show up here." />}
          </Card>
          {canIssue && (
            <Card title="Issue material to work">
              <form action={issueMaterial} className="space-y-3">
                <input type="hidden" name="project_id" value={pid} /><input type="hidden" name="back" value={here} /><input type="hidden" name="type" value="issue" />
                <Field label="Material"><Select name="material_id" required placeholder="Select…" options={rows.map((r) => ({ value: r.id, label: `${r.name} (${qty(q.get(r.id))} ${r.unit})` }))} /></Field>
                <Field label="Quantity"><input name="qty" type="number" step="any" min="0.001" required className="input" /></Field>
                <Field label="For BOQ item (optional)"><Select name="boq_item_id" placeholder="—" options={(boq ?? []).map((b: Row) => ({ value: b.id, label: b.name }))} /></Field>
                <Field label="Note"><input name="note" className="input" placeholder="Issued to…" /></Field>
                <button className="btn btn-primary">Issue</button>
              </form>
            </Card>
          )}
          <Card title="Recent movements" className="lg:col-span-3">
            {moves?.length ? (
              <Table head={["Date", "Material", "Type", "Qty", "Reference"]}>
                {moves.map((x: Row) => <tr key={x.id}><td className="td">{fdate(x.created_at)}</td><td className="td">{x.materials?.name}</td><td className="td">{label(x.type)}</td><td className={`td font-medium ${x.qty < 0 ? "text-red-600" : "text-emerald-700"}`}>{x.qty > 0 ? "+" : ""}{qty(x.qty)} {x.materials?.unit ?? m.get(x.material_id)?.unit}</td><td className="td text-slate-500">{x.ref ?? x.note}</td></tr>)}
              </Table>
            ) : <p className="text-sm text-slate-500">No movements yet.</p>}
          </Card>
        </div>
      )}
    </>
  );
}
