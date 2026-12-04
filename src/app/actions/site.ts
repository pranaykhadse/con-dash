"use server";

import { getCtx } from "@/lib/auth";
import { back, check, flash, numf, optStr, str } from "@/lib/form";
import { notifyApprovers, uploadFiles } from "@/lib/notify";

export async function submitUpdate(fd: FormData) {
  const ctx = await getCtx();
  const { supabase, profile } = ctx;
  const project_id = str(fd, "project_id");
  const here = `/projects/${project_id}/site/new`;

  const { data: items } = await supabase.from("boq_items").select("id,name,planned_qty,completed_qty").eq("project_id", project_id).eq("status", "approved");
  const { data: pendingEntries } = await supabase.from("progress_entries").select("boq_item_id, qty, progress_reports!inner(status)").eq("project_id", project_id).eq("progress_reports.status", "pending");
  const pendingByItem = new Map<string, number>();
  (pendingEntries ?? []).forEach((e) => pendingByItem.set(e.boq_item_id, (pendingByItem.get(e.boq_item_id) ?? 0) + Number(e.qty)));

  const entries: { boq_item_id: string; qty: number }[] = [];
  for (const it of items ?? []) {
    const q = numf(fd, `qty_${it.id}`);
    if (q <= 0) continue;
    const remaining = Number(it.planned_qty) - Number(it.completed_qty) - (pendingByItem.get(it.id) ?? 0);
    if (q > remaining + 1e-6) flash(here, "error", `${it.name}: only ${remaining} left to report (planned minus approved and pending work).`);
    entries.push({ boq_item_id: it.id, qty: q });
  }
  const summary = optStr(fd, "summary");
  if (!entries.length && !summary) flash(here, "error", "Add work done today (a quantity or a short note)");

  let photos: string[] = [];
  try {
    photos = await uploadFiles(ctx, project_id, "site-updates", fd.getAll("photos") as File[]);
  } catch (e) {
    flash(here, "error", (e as Error).message);
  }
  const id = crypto.randomUUID();
  const { error } = await supabase.from("progress_reports").insert({
    id, project_id, report_date: str(fd, "report_date") || undefined, summary, workers: numf(fd, "workers"),
    hours: numf(fd, "hours") || 8, issues: optStr(fd, "issues"), photos,
  });
  check(error, here);
  if (entries.length) {
    const { error: e2 } = await supabase.from("progress_entries").insert(entries.map((e) => ({ ...e, project_id, report_id: id })));
    check(e2, here);
  }
  await notifyApprovers(ctx, project_id, "Site update to approve", "/approvals", `${profile.full_name}: ${summary ?? "daily update"}`);
  flash(`/projects/${project_id}/site`, "ok", "Update submitted for approval");
}

export async function decideReport(fd: FormData) {
  const { supabase } = await getCtx();
  const status = str(fd, "status");
  const { error } = await supabase.from("progress_reports").update({ status }).eq("id", str(fd, "id"));
  check(error, back(fd));
  flash(back(fd), "ok", status === "approved" ? "Approved. BOQ progress and dashboard updated." : "Update rejected");
}
