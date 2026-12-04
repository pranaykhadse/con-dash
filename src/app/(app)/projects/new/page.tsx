import { redirect } from "next/navigation";
import { getCtx } from "@/lib/auth";
import { can } from "@/lib/perms";
import { managers } from "@/lib/data";
import { PageHeader } from "@/components/ui";
import { ProjectForm } from "@/components/project-form";

export default async function NewProject() {
  const ctx = await getCtx();
  if (!can(ctx.profile.role, "createProject")) redirect("/projects");
  return (
    <>
      <PageHeader title="New project" sub="Only the essentials are required. You can add the rest later." />
      <ProjectForm managers={await managers(ctx)} />
    </>
  );
}
