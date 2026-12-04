"use server";

import { redirect } from "next/navigation";
import { getCtx } from "@/lib/auth";
import { back, check, flash, numf, optStr, str } from "@/lib/form";

export async function saveProject(fd: FormData) {
  const { supabase } = await getCtx();
  const existing = str(fd, "id");
  const row = {
    name: str(fd, "name"),
    client_name: str(fd, "client_name"),
    location: str(fd, "location"),
    project_type: str(fd, "project_type"),
    manager_id: str(fd, "manager_id") || null,
    start_date: str(fd, "start_date"),
    end_date: str(fd, "end_date"),
    contract_value: numf(fd, "contract_value"),
    budget: numf(fd, "budget"),
    area_sqft: numf(fd, "area_sqft") || null,
    description: optStr(fd, "description"),
  };
  const here = existing ? `/projects/${existing}/edit` : "/projects/new";
  if (row.end_date < row.start_date) flash(here, "error", "Completion date must be after the start date");

  if (existing) {
    const { error } = await supabase.from("projects").update(row).eq("id", existing);
    check(error, here);
    if (row.manager_id) {
      await supabase.from("project_members").upsert({ project_id: existing, user_id: row.manager_id }, { onConflict: "project_id,user_id", ignoreDuplicates: true });
    }
    flash(`/projects/${existing}`, "ok", "Project updated");
  }
  const id = crypto.randomUUID(); // generated here so we do not need to read the row back before membership exists
  const { error } = await supabase.from("projects").insert({ id, ...row });
  check(error, here);
  flash(`/projects/${id}`, "ok", "Project created. Add BOQ items next.");
}

export async function setProjectStatus(fd: FormData) {
  const { supabase } = await getCtx();
  const id = str(fd, "id");
  const status = str(fd, "status");
  const { error } = await supabase.from("projects").update({ status }).eq("id", id);
  check(error, back(fd));
  flash(back(fd), "ok", `Project marked ${status.replace("_", " ")}`);
}

export async function duplicateProject(fd: FormData) {
  const { supabase } = await getCtx();
  const src = str(fd, "id");
  const { data: p } = await supabase.from("projects").select("*").eq("id", src).single();
  if (!p) flash("/projects", "error", "Project not found");
  const id = crypto.randomUUID();
  const { error } = await supabase.from("projects").insert({
    id, name: `${p!.name} (copy)`, client_name: p!.client_name, location: p!.location, project_type: p!.project_type,
    manager_id: p!.manager_id, start_date: p!.start_date, end_date: p!.end_date, contract_value: p!.contract_value,
    budget: p!.budget, area_sqft: p!.area_sqft, description: p!.description, status: "active",
  });
  check(error, "/projects");
  const { data: items } = await supabase.from("boq_items").select("category,name,unit,planned_qty,est_rate,sell_rate,sort").eq("project_id", src);
  if (items?.length) {
    await supabase.from("boq_items").insert(items.map((i) => ({ ...i, project_id: id, completed_qty: 0, status: "draft" })));
  }
  flash(`/projects/${id}`, "ok", "Project duplicated with a fresh draft BOQ");
}

export async function addMember(fd: FormData) {
  const { supabase, profile } = await getCtx();
  const project_id = str(fd, "project_id");
  const { error } = await supabase.from("project_members").upsert(
    { project_id, user_id: str(fd, "user_id"), org_id: profile.org_id },
    { onConflict: "project_id,user_id", ignoreDuplicates: true });
  check(error, back(fd));
  flash(back(fd), "ok", "Team member added");
}

export async function removeMember(fd: FormData) {
  const { supabase } = await getCtx();
  const { error } = await supabase.from("project_members").delete()
    .eq("project_id", str(fd, "project_id")).eq("user_id", str(fd, "user_id"));
  check(error, back(fd));
  flash(back(fd), "ok", "Team member removed");
}

export async function goProject(fd: FormData) {
  redirect(`/projects/${str(fd, "project_id")}`);
}
