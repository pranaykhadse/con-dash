import type { Row } from "@/lib/types";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCtx } from "@/lib/auth";
import { can } from "@/lib/perms";
import { createPO } from "@/app/actions/procurement";
import { Card, Empty, Field, PageHeader, Select } from "@/components/ui";
import { LineItems } from "@/components/client";

export default async function NewPO({ searchParams }: { searchParams: Promise<{ project?: string; request?: string }> }) {
  const { project, request } = await searchParams;
  const { supabase, profile } = await getCtx();
  if (!can(profile.role, "createPO")) redirect("/purchases");
  const [{ data: projects }, { data: mats }, { data: vendors }, req] = await Promise.all([
    supabase.from("projects").select("id, name").eq("status", "active").order("name"),
    supabase.from("materials").select("id, name, unit, std_rate").order("name"),
    supabase.from("vendors").select("id, name").order("name"),
    request ? supabase.from("material_requests").select("project_id, material_request_items(material_id, qty, materials(std_rate))").eq("id", request).single() : Promise.resolve({ data: null }),
  ]);
  if (!mats?.length || !vendors?.length) return <Empty title="Add a vendor and a material first" hint="Purchase orders need at least one vendor and one material." action={<Link className="btn btn-primary" href="/inventory/masters">Open masters</Link>} />;
  const initial = ((req.data?.material_request_items ?? []) as Row[]).map((i) => ({ material_id: i.material_id, qty: String(i.qty), rate: String((Array.isArray(i.materials) ? i.materials[0] : i.materials)?.std_rate ?? "") }));
  return (
    <>
      <PageHeader title="New purchase order" sub={request ? "Pre-filled from the approved material request." : undefined} />
      <form action={createPO} className="max-w-3xl space-y-4">
        {request && <input type="hidden" name="request_id" value={request} />}
        <Card>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Project *"><Select name="project_id" required defaultValue={project ?? req.data?.project_id} placeholder="Select…" options={(projects ?? []).map((p) => ({ value: p.id, label: p.name }))} /></Field>
            <Field label="Vendor *"><Select name="vendor_id" required placeholder="Select vendor…" options={(vendors ?? []).map((v) => ({ value: v.id, label: v.name }))} /></Field>
            <Field label="Expected delivery"><input type="date" name="expected_date" className="input" /></Field>
          </div>
        </Card>
        <Card title="Items"><LineItems materials={mats.map((m) => ({ id: m.id, name: m.name, unit: m.unit, rate: Number(m.std_rate) }))} withRate initial={initial} /></Card>
        <Card><Field label="Terms / notes"><textarea name="notes" rows={2} className="input" /></Field></Card>
        <button className="btn btn-primary min-h-11">Create purchase order</button>
      </form>
    </>
  );
}
