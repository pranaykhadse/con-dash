import Link from "next/link";
import { getCtx } from "@/lib/auth";
import { can } from "@/lib/perms";
import { createTask, deleteTask, setTaskStatus } from "@/app/actions/tasks";
import { fdate, label, num, pct } from "@/lib/format";
import { Badge, Card, Empty, Progress, Select } from "@/components/ui";
import type { Row } from "@/lib/types";

const COLS = [["todo", "To do"], ["in_progress", "In progress"], ["done", "Completed"]] as const;

function TaskCard({ t, here, edit, prof }: { t: Row; here: string; edit: boolean; prof: Row }) {
  const linked = !!t.boq_items;
  const p = linked ? pct(t.boq_items.completed_qty, t.boq_items.planned_qty) : t.pct;
  const late = t.status !== "done" && t.due_date && new Date(t.due_date) < new Date(new Date().toDateString());
  const next = t.status === "todo" ? ["in_progress", "Start"] : t.status === "in_progress" ? ["done", "Complete"] : ["todo", "Reopen"];
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm">
      <div className="flex items-start justify-between gap-2"><p className="text-sm font-medium">{t.title}</p><Badge s={t.priority} /></div>
      <p className="mt-0.5 text-xs text-slate-500">{prof?.full_name ?? t.assignee_label ?? "Unassigned"}{t.boq_items && ` · ${t.boq_items.name}`}</p>
      <div className="mt-2"><Progress value={p} tone={late ? "red" : "amber"} /></div>
      <div className="mt-1.5 flex items-center justify-between text-xs">
        <span className={late ? "font-medium text-red-600" : "text-slate-500"}>{late ? "Overdue · " : "Due "}{fdate(t.due_date)}</span>
        <span className="text-slate-500">{p}%{linked && " (from BOQ)"}</span>
      </div>
      {(edit || t.assignee_id) && (
        <div className="mt-2 flex gap-1.5">
          <form action={setTaskStatus}><input type="hidden" name="id" value={t.id} /><input type="hidden" name="status" value={next[0]} /><input type="hidden" name="back" value={here} />{linked && <input type="hidden" name="linked" value="1" />}<button className="btn btn-sm">{next[1]}</button></form>
          {edit && <form action={deleteTask}><input type="hidden" name="id" value={t.id} /><input type="hidden" name="back" value={here} /><button className="btn btn-sm btn-danger">Delete</button></form>}
        </div>
      )}
    </div>
  );
}

export default async function Tasks({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ view?: string }> }) {
  const { id } = await params;
  const { view = "board" } = await searchParams;
  const { supabase, profile } = await getCtx();
  const [{ data: tasks }, { data: members }, { data: boq }] = await Promise.all([
    supabase.from("tasks").select("*, boq_items(name, completed_qty, planned_qty)").eq("project_id", id).order("due_date"),
    supabase.from("project_members").select("user_id, profiles(id, full_name)").eq("project_id", id),
    supabase.from("boq_items").select("id, name").eq("project_id", id).order("sort"),
  ]);
  const people = new Map<string, Row>((members ?? []).map((m: Row) => [m.user_id, m.profiles]));
  const edit = can(profile.role, "assignTasks");
  const here = `/projects/${id}/tasks?view=${view}`;
  const list = tasks ?? [];

  return (
    <div className="space-y-5">
      <div className="flex gap-2">
        {["board", "list", "timeline"].map((v) => (
          <Link key={v} href={`/projects/${id}/tasks?view=${v}`} className={`rounded-full border px-3 py-1.5 text-sm ${view === v ? "border-amber-600 bg-amber-600 text-white" : "border-slate-300 bg-white"}`}>{label(v)}</Link>
        ))}
      </div>

      {!list.length ? <Empty title="No tasks yet" hint="Create tasks and assign them to your team. Link a task to a BOQ item and its progress will follow the site updates automatically." />
        : view === "board" ? (
          <div className="grid gap-4 md:grid-cols-3">
            {COLS.map(([s, name]) => (
              <div key={s} className="rounded-xl bg-slate-100 p-3">
                <p className="mb-2 text-sm font-semibold">{name} <span className="font-normal text-slate-500">{list.filter((t) => t.status === s).length}</span></p>
                <div className="space-y-2">{list.filter((t) => t.status === s).map((t) => <TaskCard key={t.id} t={t} here={here} edit={edit} prof={people.get(t.assignee_id)!} />)}</div>
              </div>
            ))}
          </div>
        ) : view === "list" ? (
          <div className="card overflow-x-auto">
            <table className="w-full min-w-[700px]"><thead><tr>{["Task", "Assigned to", "Priority", "Start", "Due", "Progress", "Status"].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead>
              <tbody>{list.map((t) => (
                <tr key={t.id}><td className="td font-medium">{t.title}</td><td className="td">{people.get(t.assignee_id)?.full_name ?? t.assignee_label ?? "—"}</td><td className="td"><Badge s={t.priority} /></td><td className="td">{fdate(t.start_date)}</td><td className="td">{fdate(t.due_date)}</td>
                  <td className="td w-32"><Progress value={t.boq_items ? pct(t.boq_items.completed_qty, t.boq_items.planned_qty) : t.pct} /></td><td className="td"><Badge s={t.status} /></td></tr>
              ))}</tbody></table>
          </div>
        ) : <Timeline list={list} />}

      {edit && (
        <Card title="Add task">
          <form action={createTask} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <input type="hidden" name="project_id" value={id} /><input type="hidden" name="back" value={here} />
            <div className="sm:col-span-2 lg:col-span-3"><input name="title" required className="input" placeholder="Task name, e.g. Tile flooring - reception" /></div>
            <Select name="assignee_id" placeholder="Assign to team member…" options={[...people.values()].map((p) => ({ value: p.id, label: p.full_name }))} />
            <input name="assignee_label" className="input" placeholder="…or a team / contractor name" />
            <Select name="boq_item_id" placeholder="Link to BOQ item (optional)" options={(boq ?? []).map((b) => ({ value: b.id, label: b.name }))} />
            <Select name="priority" defaultValue="medium" options={["low", "medium", "high"].map((x) => ({ value: x, label: label(x) }))} />
            <input type="date" name="start_date" className="input" aria-label="Start date" />
            <input type="date" name="due_date" className="input" aria-label="Due date" />
            <div className="sm:col-span-2 lg:col-span-3"><textarea name="description" rows={2} className="input" placeholder="Description (optional)" /></div>
            <div><button className="btn btn-primary">Create task</button></div>
          </form>
        </Card>
      )}
    </div>
  );
}

function Timeline({ list }: { list: Row[] }) {
  const dated = list.filter((t) => t.start_date && t.due_date);
  if (!dated.length) return <Empty title="No dates to plot" hint="Give tasks a start and due date to see them on the timeline." />;
  const min = Math.min(...dated.map((t) => new Date(t.start_date).getTime()));
  const max = Math.max(...dated.map((t) => new Date(t.due_date).getTime()));
  const span = Math.max(1, max - min);
  const todayPos = ((Date.now() - min) / span) * 100;
  return (
    <div className="card card-pad overflow-x-auto">
      <div className="relative min-w-[640px] space-y-1.5">
        {todayPos >= 0 && todayPos <= 100 && <div className="absolute inset-y-0 z-10 w-px bg-red-400" style={{ left: `calc(11rem + (100% - 11rem) * ${todayPos / 100})` }} title="Today" />}
        {dated.map((t) => {
          const l = ((new Date(t.start_date).getTime() - min) / span) * 100;
          const w = Math.max(2, ((new Date(t.due_date).getTime() - new Date(t.start_date).getTime()) / span) * 100);
          return (
            <div key={t.id} className="flex items-center gap-2">
              <p className="w-44 shrink-0 truncate text-xs">{t.title}</p>
              <div className="relative h-5 flex-1 rounded bg-slate-50">
                <div className={`absolute h-5 rounded ${t.status === "done" ? "bg-emerald-400" : t.status === "in_progress" ? "bg-blue-400" : "bg-slate-300"}`} style={{ left: `${l}%`, width: `${Math.min(w, 100 - l)}%` }} title={`${fdate(t.start_date)} → ${fdate(t.due_date)}`} />
              </div>
            </div>
          );
        })}
      </div>
      <p className="mt-3 text-xs text-slate-400">{fdate(new Date(min).toISOString())} → {fdate(new Date(max).toISOString())} · red line is today</p>
    </div>
  );
}
void num;
