import { getCtx } from "@/lib/auth";
import { submitUpdate } from "@/app/actions/site";
import { num, qty, today } from "@/lib/format";
import { Card, Progress } from "@/components/ui";
import { pct } from "@/lib/format";

export default async function NewUpdate({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await getCtx();
  const [{ data: p }, { data: items }] = await Promise.all([
    supabase.from("projects").select("name").eq("id", id).single(),
    supabase.from("boq_items").select("id, category, name, unit, planned_qty, completed_qty").eq("project_id", id).eq("status", "approved").order("sort"),
  ]);
  const open = (items ?? []).filter((i) => num(i.completed_qty) < num(i.planned_qty));
  return (
    <form action={submitUpdate} className="mx-auto max-w-2xl space-y-4">
      <input type="hidden" name="project_id" value={id} />
      <div><h2 className="text-lg font-semibold">Today&apos;s site update</h2><p className="text-sm text-slate-500">{p?.name} · takes about two minutes</p></div>
      <Card title="What work was completed today?">
        <div className="space-y-3">
          <textarea name="summary" rows={2} className="input" placeholder="Short summary, e.g. Tile laying in reception" />
          {open.length === 0 && <p className="text-sm text-slate-500">No approved BOQ items to report against. Approve the BOQ first, or write a note above.</p>}
          {open.map((i) => (
            <div key={i.id} className="rounded-lg border border-slate-200 p-3">
              <div className="flex items-center justify-between gap-2 text-sm"><span className="font-medium">{i.name}</span><span className="text-xs text-slate-500">{pct(i.completed_qty, i.planned_qty)}% done</span></div>
              <Progress value={pct(i.completed_qty, i.planned_qty)} />
              <div className="mt-2 flex items-center gap-2">
                <input name={`qty_${i.id}`} type="number" step="any" min="0" inputMode="decimal" placeholder="Today's quantity" className="input" />
                <span className="w-24 text-xs text-slate-500">{i.unit} · left {qty(num(i.planned_qty) - num(i.completed_qty))}</span>
              </div>
            </div>
          ))}
        </div>
      </Card>
      <Card>
        <div className="grid grid-cols-3 gap-3">
          <div><label className="label">Date</label><input type="date" name="report_date" defaultValue={today()} className="input" /></div>
          <div><label className="label">Workers on site</label><input type="number" name="workers" min="0" inputMode="numeric" className="input" /></div>
          <div><label className="label">Hours worked</label><input type="number" name="hours" min="0" step="0.5" defaultValue="8" inputMode="decimal" className="input" /></div>
        </div>
      </Card>
      <Card>
        <label className="label">Add site photographs</label>
        <input type="file" name="photos" accept="image/*" multiple capture="environment" className="input py-1.5" />
        <label className="label mt-4">Any issues or delays?</label>
        <textarea name="issues" rows={2} className="input" placeholder="e.g. Waiting for electrical materials" />
      </Card>
      <button className="btn btn-primary w-full min-h-12 text-base">Submit update</button>
      <p className="text-center text-xs text-slate-400">Progress changes only after a manager approves this update.</p>
    </form>
  );
}
