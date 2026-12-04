import { notFound, redirect } from "next/navigation";
import { getCtx } from "@/lib/auth";
import { can } from "@/lib/perms";
import { managers } from "@/lib/data";
import { ProjectForm } from "@/components/project-form";

export default async function EditProject({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await getCtx();
  if (!can(ctx.profile.role, "createProject")) redirect(`/projects/${id}`);
  const { data: p } = await ctx.supabase.from("projects").select("*").eq("id", id).single();
  if (!p) notFound();
  return <ProjectForm project={p} managers={await managers(ctx)} />;
}
