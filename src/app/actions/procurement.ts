"use server";

import { getCtx } from "@/lib/auth";
import { back, check, flash, numf, optStr, str } from "@/lib/form";
import { notifyApprovers } from "@/lib/notify";

export async function createVendor(fd: FormData) {
  const { supabase } = await getCtx();
  const { error } = await supabase.from("vendors").insert({
    name: str(fd, "name"), category: optStr(fd, "category"), contact_person: optStr(fd, "contact_person"),
    phone: optStr(fd, "phone"), email: optStr(fd, "email"), gstin: optStr(fd, "gstin"),
  });
  check(error, back(fd));
  flash(back(fd), "ok", "Vendor added");
}

export async function createMaterial(fd: FormData) {
  const { supabase } = await getCtx();
  const { error } = await supabase.from("materials").insert({
    name: str(fd, "name"), category: optStr(fd, "category"), unit: str(fd, "unit") || "Nos", std_rate: numf(fd, "std_rate"),
  });
  check(error, back(fd));
  flash(back(fd), "ok", "Material added");
}

function lines(fd: FormData, withRate: boolean) {
  const ids = fd.getAll("material_id").map(String);
  const q = fd.getAll("qty").map(Number);
  const r = fd.getAll("rate").map(Number);
  return ids.map((material_id, i) => ({ material_id, qty: q[i], ...(withRate ? { rate: r[i] || 0 } : {}) }))
    .filter((l) => l.material_id && l.qty > 0);
}

export async function createRequest(fd: FormData) {
  const ctx = await getCtx();
  const { supabase } = ctx;
  const project_id = str(fd, "project_id");
  const here = `/purchases/requests/new?project=${project_id}`;
  const ls = lines(fd, false);
  if (!ls.length) flash(here, "error", "Add at least one material with a quantity");
  const id = crypto.randomUUID();
  const { error } = await supabase.from("material_requests").insert({
    id, project_id, needed_by: optStr(fd, "needed_by"), notes: optStr(fd, "notes"), status: "pending",
  });
  check(error, here);
  const { error: e2 } = await supabase.from("material_request_items").insert(ls.map((l) => ({ ...l, request_id: id, project_id })));
  check(e2, here);
  await notifyApprovers(ctx, project_id, "Material request to approve", "/approvals");
  flash("/purchases", "ok", "Material request sent for approval");
}

export async function decideRequest(fd: FormData) {
  const { supabase } = await getCtx();
  const status = str(fd, "status");
  const { error } = await supabase.from("material_requests").update({ status }).eq("id", str(fd, "id"));
  check(error, back(fd));
  flash(back(fd), "ok", status === "approved" ? "Request approved. The purchase team can now raise a PO." : "Request rejected");
}

export async function createPO(fd: FormData) {
  const { supabase } = await getCtx();
  const project_id = str(fd, "project_id");
  const request_id = optStr(fd, "request_id");
  const here = `/purchases/new?project=${project_id}${request_id ? `&request=${request_id}` : ""}`;
  const ls = lines(fd, true);
  if (!ls.length) flash(here, "error", "Add at least one material with quantity and rate");
  const id = crypto.randomUUID();
  const { error } = await supabase.from("purchase_orders").insert({
    id, project_id, vendor_id: str(fd, "vendor_id"), request_id, expected_date: optStr(fd, "expected_date"),
    notes: optStr(fd, "notes"), status: "ordered",
  });
  check(error, here);
  const { error: e2 } = await supabase.from("po_items").insert(ls.map((l) => ({ ...l, po_id: id, project_id })));
  if (e2) {
    await supabase.from("purchase_orders").delete().eq("id", id);
    flash(here, "error", e2.message);
  }
  if (request_id) await supabase.from("material_requests").update({ status: "ordered" }).eq("id", request_id);
  flash(`/purchases/${id}`, "ok", "Purchase order created");
}

export async function setPOStatus(fd: FormData) {
  const { supabase } = await getCtx();
  const { error } = await supabase.from("purchase_orders").update({ status: str(fd, "status") }).eq("id", str(fd, "id"));
  check(error, back(fd));
  flash(back(fd), "ok", "Purchase order updated");
}

export async function receiveGoods(fd: FormData) {
  const { supabase } = await getCtx();
  const po_id = str(fd, "po_id");
  const project_id = str(fd, "project_id");
  const here = `/purchases/${po_id}`;
  const { data: items } = await supabase.from("po_items").select("id, material_id, qty, received_qty").eq("po_id", po_id);
  const rows: { po_item_id: string; material_id: string; received_qty: number; accepted_qty: number }[] = [];
  for (const it of items ?? []) {
    const rec = numf(fd, `recv_${it.id}`);
    if (rec <= 0) continue;
    const accRaw = str(fd, `acc_${it.id}`);
    const acc = accRaw === "" ? rec : Number(accRaw);
    if (acc > rec) flash(here, "error", "Accepted quantity cannot be more than delivered quantity");
    if (Number(it.received_qty) + acc > Number(it.qty)) flash(here, "error", "You cannot receive more than was ordered");
    rows.push({ po_item_id: it.id, material_id: it.material_id, received_qty: rec, accepted_qty: acc });
  }
  if (!rows.length) flash(here, "error", "Enter the delivered quantity for at least one item");
  const receipt_id = crypto.randomUUID();
  const { error } = await supabase.from("goods_receipts").insert({
    id: receipt_id, project_id, po_id, challan_no: optStr(fd, "challan_no"), notes: optStr(fd, "notes"),
    receipt_date: str(fd, "receipt_date") || undefined,
  });
  check(error, here);
  const { error: e2 } = await supabase.from("goods_receipt_items").insert(rows.map((r) => ({ ...r, receipt_id, project_id })));
  if (e2) {
    await supabase.from("goods_receipts").delete().eq("id", receipt_id);
    flash(here, "error", e2.message);
  }
  flash(here, "ok", "Delivery recorded and stock updated");
}

export async function issueMaterial(fd: FormData) {
  const { supabase } = await getCtx();
  const type = str(fd, "type") || "issue";
  const { error } = await supabase.from("stock_movements").insert({
    project_id: str(fd, "project_id"), material_id: str(fd, "material_id"), type,
    qty: type === "adjustment" ? numf(fd, "qty") : Math.abs(numf(fd, "qty")),
    boq_item_id: optStr(fd, "boq_item_id"), note: optStr(fd, "note"), ref: type === "issue" ? "Site issue" : type,
  });
  check(error, back(fd));
  flash(back(fd), "ok", type === "issue" ? "Material issued to site" : "Stock updated");
}
