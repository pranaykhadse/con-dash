import type { Ctx } from "./auth";

/** Tell the admins and the project's managers that something needs approval. */
export async function notifyApprovers(ctx: Ctx, projectId: string, title: string, link: string, body?: string) {
  const { supabase, profile } = ctx;
  const [{ data: people }, { data: members }] = await Promise.all([
    supabase.from("profiles").select("id, role").eq("org_id", profile.org_id).in("role", ["admin", "project_manager"]),
    supabase.from("project_members").select("user_id").eq("project_id", projectId),
  ]);
  const memberIds = new Set((members ?? []).map((m) => m.user_id));
  const rows = (people ?? [])
    .filter((p) => p.id !== profile.id && (p.role === "admin" || memberIds.has(p.id)))
    .map((p) => ({ org_id: profile.org_id, user_id: p.id, project_id: projectId, title, body: body ?? null, link }));
  if (rows.length) await supabase.from("notifications").insert(rows);
}

export async function uploadFiles(ctx: Ctx, projectId: string, folder: string, files: File[]) {
  const paths: string[] = [];
  for (const f of files) {
    if (!f || !f.size) continue;
    const safe = f.name.replace(/[^\w.\- ]+/g, "_");
    const path = `${ctx.profile.org_id}/${projectId}/${folder}/${Date.now()}-${safe}`;
    const { error } = await ctx.supabase.storage.from("project-files").upload(path, f, { contentType: f.type || undefined });
    if (error) throw new Error(`Upload failed: ${error.message}`);
    paths.push(path);
  }
  return paths;
}
