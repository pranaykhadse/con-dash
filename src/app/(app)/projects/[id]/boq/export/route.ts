import * as XLSX from "xlsx";
import { createClient } from "@/lib/supabase/server";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return new Response("Unauthorized", { status: 401 });
  const template = new URL(req.url).searchParams.has("template");
  const { data: items } = await supabase.from("boq_items").select("*").eq("project_id", id).order("sort").order("created_at");
  const rows = template
    ? [{ Category: "Flooring", Item: "Vitrified tile flooring", Unit: "Sqft", Qty: 1000, Rate: 120, "Client Rate": 150 }]
    : (items ?? []).map((i) => ({
        Category: i.category, Item: i.name, Unit: i.unit, Qty: Number(i.planned_qty), Rate: Number(i.est_rate), "Client Rate": Number(i.sell_rate),
        "Est. Amount": Number(i.est_amount), Completed: Number(i.completed_qty),
        "Progress %": i.planned_qty > 0 ? Math.round((i.completed_qty / i.planned_qty) * 100) : 0, Status: i.status,
      }));
  const ws = XLSX.utils.json_to_sheet(rows);
  ws["!cols"] = [{ wch: 18 }, { wch: 36 }, { wch: 8 }, { wch: 10 }, { wch: 10 }, { wch: 12 }, { wch: 14 }, { wch: 11 }, { wch: 10 }, { wch: 10 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "BOQ");
  const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
  return new Response(buf, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${template ? "boq-template" : "boq"}.xlsx"`,
    },
  });
}
