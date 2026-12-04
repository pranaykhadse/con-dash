import * as XLSX from "xlsx";
import { createClient } from "@/lib/supabase/server";

export async function GET(req: Request) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return new Response("Unauthorized", { status: 401 });
  const type = new URL(req.url).searchParams.get("type") ?? "budget";
  const { data: projects } = await supabase.from("projects").select("id, name");
  const pn = new Map((projects ?? []).map((p) => [p.id, p.name]));
  let rows: Record<string, unknown>[] = [];

  if (type === "budget") {
    const { data } = await supabase.from("project_financials").select("*");
    rows = (data ?? []).map((r) => {
      const actual = Number(r.expenses_actual) + Number(r.materials_actual);
      return { Project: r.name, Budget: Number(r.budget), "Actual (expenses)": Number(r.expenses_actual), "Actual (materials)": Number(r.materials_actual), Actual: actual, Committed: Number(r.committed), Available: Number(r.budget) - actual - Number(r.committed) };
    });
  } else if (type === "boq") {
    const { data } = await supabase.from("boq_items").select("*").order("project_id").order("sort");
    rows = (data ?? []).map((i) => ({ Project: pn.get(i.project_id), Category: i.category, Item: i.name, Unit: i.unit, Qty: Number(i.planned_qty), Completed: Number(i.completed_qty), Rate: Number(i.est_rate), Amount: Number(i.est_amount), Status: i.status }));
  } else if (type === "expenses") {
    const { data } = await supabase.from("expenses").select("*").order("expense_date", { ascending: false });
    rows = (data ?? []).map((e) => ({ Date: e.expense_date, Project: pn.get(e.project_id), Category: e.category, Details: e.description, Amount: Number(e.amount), Status: e.status }));
  } else if (type === "stock") {
    const [{ data: s }, { data: m }] = await Promise.all([supabase.from("stock_levels").select("*"), supabase.from("materials").select("id, name, unit")]);
    const mm = new Map((m ?? []).map((x) => [x.id, x]));
    rows = (s ?? []).map((r) => ({ Project: pn.get(r.project_id), Material: mm.get(r.material_id)?.name, Unit: mm.get(r.material_id)?.unit, "In stock": Number(r.qty) }));
  } else return new Response("Unknown report", { status: 400 });

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), type);
  return new Response(XLSX.write(wb, { type: "buffer", bookType: "xlsx" }), {
    headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="${type}.xlsx"` },
  });
}
