import Link from "next/link";
import { getCtx } from "@/lib/auth";
import { setTaskStatus } from "@/app/actions/tasks";
import { fdate, pct } from "@/lib/format";
import { Badge, Empty, PageHeader, Progress } from "@/components/ui";

export default async function MyTasks() {
  const { supabase, user } = await getCtx();
  const { data: tasks } = await supabase.from("tasks").select("*, projects(name), boq_items(completed_qty, planned_qty)").eq("assignee_id", user.id).order("due_date");
  const open = (tasks ?? []).filter((t) => t.status !== "done");
  const done = (tasks ?? []).filter((t) => t.status === "done");
  return (
    <>
      <PageHeader title="My tasks" sub="Work assigned to you across projects" />
      {!tasks?.length ? <Empty title="Nothing assigned to you" hint="When a project manager assigns you a task it will show up here." /> : (
        <div className="space-y-3">
          {[...open, ...done].map((t) => {
            const late = t.status !== "done" && t.due_date && new Date(t.due_date) < new Date(new Date().toDateString());
            const p = t.boq_items ? pct(t.boq_items.completed_qty, t.boq_items.planned_qty) : t.pct;
            const next = t.status === "todo" ? ["in_progress", "Start"] : t.status === "in_progress" ? ["done", "Mark done"] : ["todo", "Reopen"];
            return (
              <div key={t.id} className="card card-pad flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{t.title}</p>
                  <p className="text-xs text-slate-500"><Link className="text-amber-700" href={`/projects/${t.project_id}/tasks`}>{t.projects?.name}</Link> · <span className={late ? "font-medium text-red-600" : ""}>Due {fdate(t.due_date)}</span></p>
                  <div className="mt-2 max-w-xs"><Progress value={p} /></div>
                </div>
                <Badge s={t.status} />
                <form action={setTaskStatus}><input type="hidden" name="id" value={t.id} /><input type="hidden" name="status" value={next[0]} /><input type="hidden" name="back" value="/my-tasks" />{t.boq_items && <input type="hidden" name="linked" value="1" />}<button className="btn">{next[1]}</button></form>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
