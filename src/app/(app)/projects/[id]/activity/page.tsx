import { getCtx } from "@/lib/auth";
import { ago, label } from "@/lib/format";
import { Empty } from "@/components/ui";
import type { Row } from "@/lib/types";

const NAMES: Record<string, string> = {
  boq_items: "BOQ item", tasks: "Task", progress_reports: "Site update", material_requests: "Material request", purchase_orders: "Purchase order",
  goods_receipts: "Delivery", expenses: "Expense", documents: "Document", stock_movements: "Stock movement", projects: "Project",
};
const VERB: Record<string, string> = { insert: "created", update: "updated", delete: "deleted" };

export default async function Activity({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await getCtx();
  const { data: logs } = await supabase.from("activity_logs").select("*").eq("project_id", id).order("created_at", { ascending: false }).limit(100);
  const { data: people } = await supabase.from("profiles").select("id, full_name");
  const who = new Map((people ?? []).map((p) => [p.id, p.full_name]));
  if (!logs?.length) return <Empty title="No activity yet" hint="Every change to this project is recorded here automatically." />;
  return (
    <div className="card divide-y divide-slate-100">
      {logs.map((l: Row) => (
        <div key={l.id} className="flex items-start justify-between gap-3 px-4 py-2.5 text-sm">
          <p><b>{who.get(l.actor_id) ?? "System"}</b> {VERB[l.action]} {NAMES[l.table_name] ?? l.table_name}{l.summary?.label ? <> · <span className="text-slate-600">{String(l.summary.label).slice(0, 70)}</span></> : null}{l.summary?.status ? <span className="ml-1 text-xs text-slate-400">({label(l.summary.status)})</span> : null}</p>
          <span className="shrink-0 text-xs text-slate-400">{ago(l.created_at)}</span>
        </div>
      ))}
    </div>
  );
}
