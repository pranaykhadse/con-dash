"use server";

import { revalidatePath } from "next/cache";
import { getCtx } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { can } from "@/lib/perms";
import { check, flash, str } from "@/lib/form";

const here = "/settings";

export async function inviteUser(fd: FormData) {
  const { profile } = await getCtx();
  if (!can(profile.role, "manageUsers")) flash(here, "error", "Only an admin can add users");
  const password = str(fd, "password");
  if (password.length < 8) flash(here, "error", "Temporary password must be at least 8 characters");
  const admin = createAdminClient();
  // app_metadata can only be written with the service role, so users cannot pick their own org or role.
  const role = str(fd, "role");
  const full_name = str(fd, "full_name");
  const email = str(fd, "email");
  const { data, error } = await admin.auth.admin.createUser({
    email, password, email_confirm: true,
    user_metadata: { full_name },
    app_metadata: { org_id: profile.org_id, role },
  });
  check(error, here);
  // Supabase applies app_metadata after the sign-up trigger has run, so the trigger gives the new user
  // their own organisation. Remove it and attach the user to this organisation instead.
  const uid = data.user!.id;
  const { data: auto } = await admin.from("profiles").select("org_id").eq("id", uid).maybeSingle();
  if (auto && auto.org_id !== profile.org_id) {
    // Delete the auto-created sample project first: removing the organisation directly fails because the audit
    // trigger writes a log row that points at the organisation being deleted.
    await admin.from("projects").delete().eq("org_id", auto.org_id);
    await admin.from("organisations").delete().eq("id", auto.org_id); // then the org and the auto-created profile
  }
  const { error: pe } = await admin.from("profiles").upsert({ id: uid, org_id: profile.org_id, full_name, email, role });
  if (pe) {
    await admin.auth.admin.deleteUser(uid);
    flash(here, "error", pe.message);
  }
  flash(here, "ok", "User created. Share the email and temporary password with them.");
}

export async function setUserRole(fd: FormData) {
  const { supabase } = await getCtx();
  const { error } = await supabase.from("profiles").update({ role: str(fd, "role") }).eq("id", str(fd, "id"));
  check(error, here);
  flash(here, "ok", "Role updated");
}

export async function setUserActive(fd: FormData) {
  const { supabase } = await getCtx();
  const { error } = await supabase.from("profiles").update({ active: str(fd, "active") === "true" }).eq("id", str(fd, "id"));
  check(error, here);
  flash(here, "ok", "User updated");
}

export async function addSampleProject() {
  const { supabase } = await getCtx();
  const { data, error } = await supabase.rpc("create_sample_project");
  check(error, here);
  flash(`/projects/${data}`, "ok", "Sample project added");
}

export async function markNotificationsRead() {
  const { supabase, user } = await getCtx();
  await supabase.from("notifications").update({ read: true }).eq("user_id", user.id).eq("read", false);
  revalidatePath("/", "layout");
}
