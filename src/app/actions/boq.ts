"use server";

import * as XLSX from "xlsx";
import { getCtx } from "@/lib/auth";
import { back, check, flash, numf, str } from "@/lib/form";

export async function addBoqItem(fd: FormData) {
  const { supabase } = await getCtx();
  const est = numf(fd, "est_rate");
  const sell = numf(fd, "sell_rate") || est;
  const { error } = await supabase.from("boq_items").insert({
    project_id: str(fd, "project_id"), category: str(fd, "category") || "Civil work", name: str(fd, "name"),
    unit: str(fd, "unit") || "Nos", planned_qty: numf(fd, "planned_qty"), est_rate: est, sell_rate: sell,
  });
  check(error, back(fd));
  flash(back(fd), "ok", "BOQ item added (draft)");
}

export async function updateBoqItem(fd: FormData) {
  const { supabase } = await getCtx();
  const { error } = await supabase.from("boq_items").update({
    name: str(fd, "name"), category: str(fd, "category"), unit: str(fd, "unit"),
    planned_qty: numf(fd, "planned_qty"), est_rate: numf(fd, "est_rate"), sell_rate: numf(fd, "sell_rate"),
  }).eq("id", str(fd, "id"));
  check(error, back(fd));
  flash(back(fd), "ok", "BOQ item saved");
}

export async function deleteBoqItem(fd: FormData) {
  const { supabase } = await getCtx();
  const { error } = await supabase.from("boq_items").delete().eq("id", str(fd, "id"));
  check(error, back(fd));
  flash(back(fd), "ok", "BOQ item removed");
}

export async function approveBoq(fd: FormData) {
  const { supabase } = await getCtx();
  const { error } = await supabase.from("boq_items").update({ status: "approved" })
    .eq("project_id", str(fd, "project_id")).eq("status", "draft");
  check(error, back(fd));
  flash(back(fd), "ok", "BOQ approved. Site updates can now report progress against it.");
}

const pick = (row: Record<string, unknown>, re: RegExp) => {
  const k = Object.keys(row).find((x) => re.test(x.trim().toLowerCase()));
  return k ? row[k] : undefined;
};

export async function importBoq(fd: FormData) {
  const { supabase } = await getCtx();
  const project_id = str(fd, "project_id");
  const file = fd.get("file") as File | null;
  if (!file || !file.size) flash(back(fd), "error", "Choose an Excel file first");
  const wb = XLSX.read(Buffer.from(await file!.arrayBuffer()), { type: "buffer" });
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[wb.SheetNames[0]], { defval: "" });
  const items = rows.flatMap((r, idx) => {
    const name = String(pick(r, /^(item|description|name|work|particulars)/) ?? "").trim();
    const planned = Number(pick(r, /^(qty|quantity)/) ?? 0);
    const est = Number(pick(r, /^(est|rate|cost)/) ?? 0);
    if (!name || !planned) return [];
    const sell = Number(pick(r, /^(sell|client)/) ?? 0) || est;
    return [{
      project_id, name, planned_qty: planned, est_rate: est || 0, sell_rate: sell,
      category: String(pick(r, /^(category|section|type)/) ?? "").trim() || "Civil work",
      unit: String(pick(r, /^unit/) ?? "").trim() || "Nos", sort: 1000 + idx,
    }];
  });
  if (!items.length) flash(back(fd), "error", "No rows found. Use the columns: Category, Item, Unit, Qty, Rate (download the template).");
  const { error } = await supabase.from("boq_items").insert(items);
  check(error, back(fd));
  flash(back(fd), "ok", `Imported ${items.length} BOQ items as draft. Review and approve them.`);
}
