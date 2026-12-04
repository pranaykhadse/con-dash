import Link from "next/link";
import { getCtx } from "@/lib/auth";
import { can } from "@/lib/perms";
import { Procurement } from "@/components/procurement";
import { Card, Table } from "@/components/ui";
import { qty } from "@/lib/format";

export default async function ProjectMaterials({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, profile } = await getCtx();
  const [{ data: stock }, { data: mats }] = await Promise.all([
    supabase.from("stock_levels").select("material_id, qty").eq("project_id", id),
    supabase.from("materials").select("id, name, unit"),
  ]);
  const m = new Map((mats ?? []).map((x) => [x.id, x]));
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {can(profile.role, "requestMaterial") && <Link href={`/purchases/requests/new?project=${id}`} className="btn btn-primary">Request material</Link>}
        {can(profile.role, "createPO") && <Link href={`/purchases/new?project=${id}`} className="btn">New purchase order</Link>}
        <Link href={`/inventory?project=${id}`} className="btn">Issue material / full stock</Link>
      </div>
      <Procurement projectId={id} back={`/projects/${id}/materials`} />
      <Card title="Current stock on site">
        {stock?.filter((s) => Number(s.qty) !== 0).length ? (
          <Table head={["Material", "In stock"]}>
            {stock.filter((s) => Number(s.qty) !== 0).map((s) => <tr key={s.material_id}><td className="td">{m.get(s.material_id)?.name}</td><td className="td font-medium">{qty(s.qty)} {m.get(s.material_id)?.unit}</td></tr>)}
          </Table>
        ) : <p className="text-sm text-slate-500">Stock appears here once deliveries are received.</p>}
      </Card>
    </div>
  );
}
