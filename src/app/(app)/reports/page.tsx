import { redirect } from "next/navigation";
import { Download } from "lucide-react";
import { getCtx } from "@/lib/auth";
import { can } from "@/lib/perms";
import { financials, money, summaries } from "@/lib/data";
import { inr, num } from "@/lib/format";
import { Card, PageHeader, Progress, Table } from "@/components/ui";

export default async function Reports() {
  const ctx = await getCtx();
  if (!can(ctx.profile.role, "viewFinance")) redirect("/dashboard");
  const [{ data: projects }, fin, sum] = await Promise.all([
    ctx.supabase.from("projects").select("id, name, status, contract_value, budget").neq("status", "archived").order("name"),
    financials(ctx),
    summaries(ctx),
  ]);
  const exp = (t: string, l: string) => <a href={`/api/export?type=${t}`} className="btn btn-sm"><Download size={14} /> {l}</a>;
  return (
    <>
      <PageHeader title="Reports" sub="Budget vs actual and progress by project">{exp("budget", "Budget vs actual")}{exp("boq", "All BOQ")}{exp("expenses", "Expenses")}{exp("stock", "Stock")}</PageHeader>
      <Card title="Budget vs actual">
        <Table head={["Project", "Budget", "Actual", "Committed", "Available", "Utilised", "Progress"]}>
          {(projects ?? []).map((p) => {
            const m = money(fin.get(p.id));
            const prog = num(sum.get(p.id)?.progress_pct);
            return (
              <tr key={p.id}>
                <td className="td font-medium">{p.name}</td><td className="td">{inr(m.budget)}</td><td className="td">{inr(m.actual)}</td><td className="td">{inr(m.committed)}</td>
                <td className={`td ${m.available < 0 ? "font-medium text-red-600" : ""}`}>{inr(m.available)}</td>
                <td className="td w-40"><div className="flex items-center gap-2"><Progress value={m.used} tone={m.used > 100 ? "red" : "amber"} /><span className="text-xs">{Math.round(m.used)}%</span></div></td>
                <td className="td">{Math.round(prog)}%</td>
              </tr>
            );
          })}
        </Table>
        <p className="mt-3 text-xs text-slate-400">Actual = approved expenses + accepted material deliveries valued at PO rate. Committed = ordered but not yet delivered. They never overlap.</p>
      </Card>
    </>
  );
}
