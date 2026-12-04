import { redirect } from "next/navigation";
import { getCtx } from "@/lib/auth";
import { can } from "@/lib/perms";
import { createRequest } from "@/app/actions/procurement";
import { Card, Field, PageHeader, Select } from "@/components/ui";
import { LineItems } from "@/components/client";
import { Empty } from "@/components/ui";
import Link from "next/link";

export default async function NewRequest({ searchParams }: { searchParams: Promise<{ project?: string }> }) {
  const { project } = await searchParams;
  const { supabase, profile } = await getCtx();
  if (!can(profile.role, "requestMaterial")) redirect("/purchases");
  const [{ data: projects }, { data: mats }] = await Promise.all([
    supabase.from("projects").select("id, name").eq("status", "active").order("name"),
    supabase.from("materials").select("id, name, unit").order("name"),
  ]);
  if (!mats?.length) return <Empty title="No materials in the catalogue yet" hint="Add the materials you buy often, then come back to raise a request." action={<Link className="btn btn-primary" href="/inventory/masters">Add materials</Link>} />;
  return (
    <>
      <PageHeader title="Material request" sub="Tell the project manager what the site needs." />
      <form action={createRequest} className="max-w-3xl space-y-4">
        <Card>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Project *"><Select name="project_id" required defaultValue={project} placeholder="Select project…" options={(projects ?? []).map((p) => ({ value: p.id, label: p.name }))} /></Field>
            <Field label="Needed by"><input type="date" name="needed_by" className="input" /></Field>
          </div>
        </Card>
        <Card title="Materials"><LineItems materials={mats} /></Card>
        <Card><Field label="Notes (optional)"><textarea name="notes" rows={2} className="input" placeholder="Where is it needed, what is it for?" /></Field></Card>
        <button className="btn btn-primary min-h-11">Send for approval</button>
      </form>
    </>
  );
}
