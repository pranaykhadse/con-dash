import { getCtx } from "@/lib/auth";
import { can } from "@/lib/perms";
import { financials, money } from "@/lib/data";
import { inr, num } from "@/lib/format";
import { Card, Stat } from "@/components/ui";
import { ExpenseForm, ExpenseList } from "@/components/expenses";

export default async function ProjectExpenses({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await getCtx();
  const showMoney = can(ctx.profile.role, "viewFinance");
  const m = money((await financials(ctx)).get(id));
  const { data: cats } = showMoney ? await ctx.supabase.from("expenses").select("category, amount").eq("project_id", id).eq("status", "approved") : { data: [] };
  const byCat = new Map<string, number>();
  (cats ?? []).forEach((c) => byCat.set(c.category, (byCat.get(c.category) ?? 0) + num(c.amount)));
  const total = Math.max(m.budget, m.actual + m.committed, 1);
  const seg = (v: number) => `${Math.max(0, (v / total) * 100)}%`;
  return (
    <div className="space-y-5">
      {showMoney && (
        <Card title="Project cost tracker">
          <p className="mb-3 text-sm text-slate-500">Are we spending more than we planned?</p>
          <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Approved budget" value={inr(m.budget)} />
            <Stat label="Actual costs" value={inr(m.actual)} hint="Approved expenses + accepted deliveries" />
            <Stat label="Committed" value={inr(m.committed)} hint="Open PO value not yet delivered" />
            <Stat label="Available" value={inr(m.available)} hint={`${Math.round(m.used)}% utilised`} tone={m.available < 0 ? "warn" : "good"} />
          </div>
          <div className="flex h-4 overflow-hidden rounded-full bg-slate-100">
            <div className="bg-amber-500" style={{ width: seg(m.actual) }} title="Actual" />
            <div className="bg-amber-200" style={{ width: seg(m.committed) }} title="Committed" />
          </div>
          <div className="mt-2 flex gap-4 text-xs text-slate-500"><span>■ <span className="text-amber-600">Actual</span></span><span>■ <span className="text-amber-300">Committed</span></span><span>■ <span className="text-slate-300">Available</span></span></div>
          {byCat.size > 0 && <p className="mt-4 text-xs text-slate-500">Approved expenses by category: {[...byCat.entries()].map(([k, v]) => `${k} ${inr(v)}`).join(" · ")}</p>}
        </Card>
      )}
      <ExpenseList projectId={id} back={`/projects/${id}/expenses`} />
      <ExpenseForm projects={[]} projectId={id} back={`/projects/${id}/expenses`} />
    </div>
  );
}
