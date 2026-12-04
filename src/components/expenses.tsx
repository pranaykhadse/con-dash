import { getCtx } from "@/lib/auth";
import { can } from "@/lib/perms";
import { decideExpense, } from "@/app/actions/finance";
import { submitExpense } from "@/app/actions/finance";
import { signedUrl } from "@/lib/data";
import { fdate, inr } from "@/lib/format";
import { Badge, Card, Empty, Field, Select, Table } from "@/components/ui";
import { today } from "@/lib/format";
import type { Row } from "@/lib/types";

export const EXPENSE_CATEGORIES = ["Labour", "Contractor payment", "Transport", "Equipment hire", "Site miscellaneous", "Food & travel", "Permits & fees", "Other"];

export function ExpenseForm({ projects, projectId, back }: { projects: Row[]; projectId?: string; back: string }) {
  return (
    <Card title="Add expense">
      <form action={submitExpense} className="grid gap-3 sm:grid-cols-2">
        <input type="hidden" name="back" value={back} />
        {projectId ? <input type="hidden" name="project_id" value={projectId} /> : (
          <Field label="Project *"><Select name="project_id" required placeholder="Select…" options={projects.map((p) => ({ value: p.id, label: p.name }))} /></Field>
        )}
        <Field label="Category *"><Select name="category" required options={EXPENSE_CATEGORIES.map((c) => ({ value: c, label: c }))} /></Field>
        <Field label="Amount (₹) *"><input name="amount" type="number" step="any" min="1" required inputMode="decimal" className="input" /></Field>
        <Field label="Date"><input name="expense_date" type="date" defaultValue={today()} className="input" /></Field>
        <div className="sm:col-span-2"><Field label="What was it for?"><input name="description" className="input" /></Field></div>
        <div className="sm:col-span-2"><Field label="Receipt photo" hint="Material purchases go through purchase orders, not expenses, so nothing is counted twice."><input type="file" name="receipt" accept="image/*,application/pdf" capture="environment" className="input py-1.5" /></Field></div>
        <div><button className="btn btn-primary">Submit expense</button></div>
      </form>
    </Card>
  );
}

export async function ExpenseList({ projectId, back }: { projectId?: string; back: string }) {
  const ctx = await getCtx();
  const { supabase, profile, user } = ctx;
  let q = supabase.from("expenses").select("*, projects(name)").order("expense_date", { ascending: false }).limit(50);
  if (projectId) q = q.eq("project_id", projectId);
  const { data } = await q;
  const { data: ppl } = await supabase.from("profiles").select("id, full_name");
  const names = new Map((ppl ?? []).map((p) => [p.id, p.full_name]));
  const rows: Row[] = await Promise.all((data ?? []).map(async (e: Row) => ({ ...e, url: await signedUrl(ctx, e.receipt_path) })));
  const approver = can(profile.role, "approveExpense");
  if (!rows.length) return <Empty title="No expenses yet" hint="Site and project expenses are listed here once submitted. Managers or finance approve them before they count against the budget." />;
  return (
    <div className="card">
      <Table head={["Date", ...(projectId ? [] : ["Project"]), "Category", "Details", "By", "Amount", "Status", ""]}>
        {rows.map((e) => (
          <tr key={e.id}>
            <td className="td">{fdate(e.expense_date)}</td>{!projectId && <td className="td">{e.projects?.name}</td>}
            <td className="td">{e.category}</td>
            <td className="td max-w-xs text-slate-600">{e.description}{e.url && <> · <a href={e.url} target="_blank" className="text-amber-700">receipt</a></>}</td>
            <td className="td text-slate-500">{names.get(e.created_by) ?? "—"}</td>
            <td className="td font-medium">{inr(e.amount)}</td><td className="td"><Badge s={e.status} /></td>
            <td className="td">
              {e.status === "pending" && approver && (e.created_by !== user.id || profile.role === "admin") && (
                <div className="flex gap-1">{(["approved", "rejected"] as const).map((s) => (
                  <form key={s} action={decideExpense}><input type="hidden" name="id" value={e.id} /><input type="hidden" name="status" value={s} /><input type="hidden" name="back" value={back} /><button className={`btn btn-sm ${s === "approved" ? "btn-primary" : "btn-danger"}`}>{s === "approved" ? "Approve" : "Reject"}</button></form>
                ))}</div>
              )}
            </td>
          </tr>
        ))}
      </Table>
    </div>
  );
}
