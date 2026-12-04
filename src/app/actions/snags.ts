"use server";

import { getCtx } from "@/lib/auth";
import { back, check, flash, optStr, str } from "@/lib/form";
import { notifyApprovers, uploadFiles } from "@/lib/notify";

export async function raiseSnag(fd: FormData) {
  const ctx = await getCtx();
  const { supabase, profile } = ctx;
  const project_id = str(fd, "project_id");
  const here = `/projects/${project_id}/snags`;
  const title = str(fd, "title");
  if (!title) flash(here, "error", "Give the snag a short title");
  let photos: string[] = [];
  try {
    photos = await uploadFiles(ctx, project_id, "snags", fd.getAll("photos") as File[]);
  } catch (e) {
    flash(here, "error", (e as Error).message);
  }
  const { error } = await supabase.from("snags").insert({
    project_id, title, description: optStr(fd, "description"), location: optStr(fd, "location"), trade: optStr(fd, "trade"),
    priority: str(fd, "priority") || "medium", assignee_id: optStr(fd, "assignee_id"), due_date: optStr(fd, "due_date"), photos,
  });
  check(error, here);
  await notifyApprovers(ctx, project_id, "New snag raised", here, `${profile.full_name}: ${title}`);
  flash(here, "ok", "Snag raised");
}

/** open -> fixed (with optional "after" photos), fixed -> verified or back to open. */
export async function updateSnag(fd: FormData) {
  const ctx = await getCtx();
  const { supabase } = ctx;
  const id = str(fd, "id");
  const status = str(fd, "status");
  const to = back(fd);
  const patch: Record<string, unknown> = { status };
  if (status === "fixed") {
    const project_id = str(fd, "project_id");
    try {
      const photos = await uploadFiles(ctx, project_id, "snags", fd.getAll("photos") as File[]);
      if (photos.length) patch.fix_photos = photos;
    } catch (e) {
      flash(to, "error", (e as Error).message);
    }
    patch.fix_note = optStr(fd, "fix_note");
  }
  const { error } = await supabase.from("snags").update(patch).eq("id", id);
  check(error, to);
  flash(to, "ok", status === "fixed" ? "Marked as fixed. A manager will verify it." : status === "verified" ? "Snag verified and closed" : "Snag reopened");
}

export async function deleteSnag(fd: FormData) {
  const { supabase } = await getCtx();
  const { error } = await supabase.from("snags").delete().eq("id", str(fd, "id"));
  check(error, back(fd));
  flash(back(fd), "ok", "Snag deleted");
}
