"use server";

import { getCtx } from "@/lib/auth";
import { back, check, flash, optStr, str } from "@/lib/form";

export async function createTask(fd: FormData) {
  const { supabase } = await getCtx();
  const { error } = await supabase.from("tasks").insert({
    project_id: str(fd, "project_id"), title: str(fd, "title"), description: optStr(fd, "description"),
    assignee_id: optStr(fd, "assignee_id"), assignee_label: optStr(fd, "assignee_label"),
    boq_item_id: optStr(fd, "boq_item_id"), priority: str(fd, "priority") || "medium",
    start_date: optStr(fd, "start_date"), due_date: optStr(fd, "due_date"),
  });
  check(error, back(fd));
  flash(back(fd), "ok", "Task created");
}

export async function setTaskStatus(fd: FormData) {
  const { supabase } = await getCtx();
  const status = str(fd, "status");
  const patch: Record<string, unknown> = { status };
  if (!str(fd, "linked")) patch.pct = status === "done" ? 100 : status === "todo" ? 0 : 50; // linked tasks get progress from BOQ
  const { error } = await supabase.from("tasks").update(patch).eq("id", str(fd, "id"));
  check(error, back(fd));
  flash(back(fd), "ok", "Task updated");
}

export async function deleteTask(fd: FormData) {
  const { supabase } = await getCtx();
  const { error } = await supabase.from("tasks").delete().eq("id", str(fd, "id"));
  check(error, back(fd));
  flash(back(fd), "ok", "Task deleted");
}
