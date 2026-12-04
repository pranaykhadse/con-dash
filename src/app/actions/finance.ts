"use server";

import { getCtx } from "@/lib/auth";
import { back, check, flash, numf, optStr, str } from "@/lib/form";
import { notifyApprovers, uploadFiles } from "@/lib/notify";

export async function submitExpense(fd: FormData) {
  const ctx = await getCtx();
  const project_id = str(fd, "project_id");
  const here = back(fd, "/expenses");
  const amount = numf(fd, "amount");
  if (amount <= 0) flash(here, "error", "Enter an amount greater than zero");
  let receipt: string[] = [];
  try {
    receipt = await uploadFiles(ctx, project_id, "receipts", [fd.get("receipt") as File]);
  } catch (e) {
    flash(here, "error", (e as Error).message);
  }
  const { error } = await ctx.supabase.from("expenses").insert({
    project_id, category: str(fd, "category"), description: optStr(fd, "description"), amount,
    expense_date: str(fd, "expense_date") || undefined, receipt_path: receipt[0] ?? null,
  });
  check(error, here);
  await notifyApprovers(ctx, project_id, "Expense to approve", "/approvals");
  flash(here, "ok", "Expense submitted for approval");
}

export async function decideExpense(fd: FormData) {
  const { supabase } = await getCtx();
  const status = str(fd, "status");
  const { error } = await supabase.from("expenses").update({ status }).eq("id", str(fd, "id"));
  check(error, back(fd));
  flash(back(fd), "ok", status === "approved" ? "Expense approved" : "Expense rejected");
}

export async function uploadDocument(fd: FormData) {
  const ctx = await getCtx();
  const project_id = str(fd, "project_id");
  const here = back(fd);
  const file = fd.get("file") as File | null;
  if (!file || !file.size) flash(here, "error", "Choose a file to upload");
  const folder = str(fd, "folder") || "Other documents";
  const name = str(fd, "name") || file!.name;
  let path: string[] = [];
  try {
    path = await uploadFiles(ctx, project_id, "documents", [file!]);
  } catch (e) {
    flash(here, "error", (e as Error).message);
  }
  // A new file with the same name in the same folder becomes the next version
  const { data: prev } = await ctx.supabase.from("documents").select("id, version").eq("project_id", project_id).eq("folder", folder).eq("name", name).order("version", { ascending: false });
  const version = prev?.length ? Number(prev[0].version) + 1 : 1;
  const { error } = await ctx.supabase.from("documents").insert({
    project_id, folder, name, version, storage_path: path[0], size_bytes: file!.size, status: "draft",
  });
  check(error, here);
  if (prev?.length) await ctx.supabase.from("documents").update({ status: "superseded" }).in("id", prev.map((p) => p.id)).eq("status", "approved");
  flash(here, "ok", version > 1 ? `Uploaded as version ${version}` : "Document uploaded");
}

export async function setDocStatus(fd: FormData) {
  const { supabase } = await getCtx();
  const { error } = await supabase.from("documents").update({ status: str(fd, "status") }).eq("id", str(fd, "id"));
  check(error, back(fd));
  flash(back(fd), "ok", "Document status updated");
}

export async function deleteDocument(fd: FormData) {
  const { supabase } = await getCtx();
  const { data: d } = await supabase.from("documents").select("storage_path").eq("id", str(fd, "id")).single();
  const { error } = await supabase.from("documents").delete().eq("id", str(fd, "id"));
  check(error, back(fd));
  if (d?.storage_path) await supabase.storage.from("project-files").remove([d.storage_path]);
  flash(back(fd), "ok", "Document deleted");
}
