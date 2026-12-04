import { saveProject } from "@/app/actions/projects";
import { Field, Select } from "@/components/ui";
import type { Row } from "@/lib/types";

const TYPES = ["Commercial interiors", "Residential interiors", "Civil construction", "Retail fit-out", "Renovation", "Other"];

export function ProjectForm({ project, managers }: { project?: Row; managers: Row[] }) {
  const p = project ?? {};
  return (
    <form action={saveProject} className="card card-pad grid gap-4 sm:grid-cols-2">
      {project && <input type="hidden" name="id" value={p.id} />}
      <div className="sm:col-span-2"><Field label="Project name *"><input name="name" required defaultValue={p.name} className="input" placeholder="e.g. Corporate Office Fit-out" /></Field></div>
      <Field label="Client name *"><input name="client_name" required defaultValue={p.client_name} className="input" /></Field>
      <Field label="Project location *"><input name="location" required defaultValue={p.location} className="input" /></Field>
      <Field label="Project type *"><Select name="project_type" required defaultValue={p.project_type ?? TYPES[0]} options={TYPES.map((t) => ({ value: t, label: t }))} /></Field>
      <Field label="Project manager *"><Select name="manager_id" required defaultValue={p.manager_id} placeholder="Select…" options={managers.map((m) => ({ value: m.id, label: m.full_name }))} /></Field>
      <Field label="Start date *"><input type="date" name="start_date" required defaultValue={p.start_date} className="input" /></Field>
      <Field label="Expected completion date *"><input type="date" name="end_date" required defaultValue={p.end_date} className="input" /></Field>
      <Field label="Contract value (₹)"><input type="number" min="0" step="any" name="contract_value" defaultValue={p.contract_value || ""} className="input" /></Field>
      <Field label="Estimated cost budget (₹)"><input type="number" min="0" step="any" name="budget" defaultValue={p.budget || ""} className="input" /></Field>
      <Field label="Project area (sqft)"><input type="number" min="0" step="any" name="area_sqft" defaultValue={p.area_sqft ?? ""} className="input" /></Field>
      <div className="sm:col-span-2"><Field label="Project description"><textarea name="description" rows={3} defaultValue={p.description ?? ""} className="input" /></Field></div>
      <div className="sm:col-span-2"><button className="btn btn-primary">{project ? "Save changes" : "Create project"}</button></div>
    </form>
  );
}
