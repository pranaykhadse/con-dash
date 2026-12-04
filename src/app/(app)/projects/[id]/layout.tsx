import Link from "next/link";
import { notFound } from "next/navigation";
import { Archive, CheckCircle2, Copy, MoreHorizontal, Pause, Pencil, Play } from "lucide-react";
import { getCtx } from "@/lib/auth";
import { can } from "@/lib/perms";
import { duplicateProject, setProjectStatus } from "@/app/actions/projects";
import { Badge } from "@/components/ui";
import { ProjectTabs } from "@/components/nav";

export default async function ProjectLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, profile } = await getCtx();
  const { data: p } = await supabase.from("projects").select("id, name, location, client_name, status, is_sample").eq("id", id).single();
  if (!p) notFound();
  const manage = can(profile.role, "createProject");
  const act = (status: string, text: string, Icon: typeof Pause) => (
    <form action={setProjectStatus}>
      <input type="hidden" name="id" value={id} /><input type="hidden" name="status" value={status} /><input type="hidden" name="back" value={`/projects/${id}`} />
      <button className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-slate-50"><Icon size={14} />{text}</button>
    </form>
  );
  return (
    <>
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/projects" className="text-xs text-slate-500 hover:text-amber-700">← All projects</Link>
          <div className="flex flex-wrap items-center gap-2"><h1 className="h-page">{p.name}</h1><Badge s={p.status} />{p.is_sample && <span className="badge bg-sky-100 text-sky-800">Sample</span>}</div>
          <p className="text-sm text-slate-500">{p.location} · {p.client_name}</p>
        </div>
        {manage && (
          <details className="no-print relative">
            <summary className="btn cursor-pointer list-none"><MoreHorizontal size={16} /> Actions</summary>
            <div className="absolute right-0 z-10 mt-1 w-48 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg">
              <Link href={`/projects/${id}/edit`} className="flex items-center gap-2 px-3 py-2 text-sm hover:bg-slate-50"><Pencil size={14} />Edit</Link>
              <form action={duplicateProject}><input type="hidden" name="id" value={id} /><button className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-slate-50"><Copy size={14} />Duplicate</button></form>
              {p.status !== "active" && act("active", "Reactivate", Play)}
              {p.status === "active" && act("on_hold", "Put on hold", Pause)}
              {p.status !== "completed" && act("completed", "Mark completed", CheckCircle2)}
              {p.status !== "archived" && act("archived", "Archive", Archive)}
            </div>
          </details>
        )}
      </div>
      <ProjectTabs id={id} />
      {children}
    </>
  );
}
