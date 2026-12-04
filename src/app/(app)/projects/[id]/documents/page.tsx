import { FileText, Folder } from "lucide-react";
import { getCtx } from "@/lib/auth";
import { can } from "@/lib/perms";
import { deleteDocument, setDocStatus, uploadDocument } from "@/app/actions/finance";
import { fdate } from "@/lib/format";
import { Badge, Card, Empty, Field, Select } from "@/components/ui";

const FOLDERS = ["Architectural drawings", "Electrical drawings", "Client agreements", "Purchase orders", "Site photographs", "Other documents"];

export default async function Documents({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ folder?: string }> }) {
  const { id } = await params;
  const { folder } = await searchParams;
  const { supabase, profile } = await getCtx();
  const { data: docs } = await supabase.from("documents").select("*").eq("project_id", id).order("name").order("version", { ascending: false });
  const edit = can(profile.role, "manageDocs");
  const counts = new Map<string, number>();
  (docs ?? []).forEach((d) => counts.set(d.folder, (counts.get(d.folder) ?? 0) + 1));
  const folders = [...new Set([...FOLDERS, ...counts.keys()])];
  const shown = (docs ?? []).filter((d) => !folder || d.folder === folder);
  const here = `/projects/${id}/documents${folder ? `?folder=${encodeURIComponent(folder)}` : ""}`;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
        {folders.map((f) => (
          <a key={f} href={`/projects/${id}/documents?folder=${encodeURIComponent(f)}`} className={`card p-3 text-sm hover:border-amber-400 ${folder === f ? "border-amber-500 bg-amber-50" : ""}`}>
            <Folder size={18} className="text-amber-600" /><p className="mt-1 font-medium leading-tight">{f}</p><p className="text-xs text-slate-500">{counts.get(f) ?? 0} files</p>
          </a>
        ))}
      </div>
      {folder && <a href={`/projects/${id}/documents`} className="text-sm text-amber-700">← All folders</a>}
      {!shown.length ? <Empty title="No documents here" hint="Upload drawings, agreements and photos. Re-uploading a file with the same name creates a new version." /> : (
        <div className="card divide-y divide-slate-100">
          {shown.map((d) => (
            <div key={d.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
              <div className="flex min-w-0 items-center gap-3"><FileText size={18} className="shrink-0 text-slate-400" />
                <div className="min-w-0"><p className="truncate text-sm font-medium">{d.name} <span className="text-xs text-slate-400">v{d.version}</span></p><p className="text-xs text-slate-500">{d.folder} · {fdate(d.created_at)}{!d.storage_path && " · sample entry (no file)"}</p></div></div>
              <div className="flex items-center gap-2">
                <Badge s={d.status} />
                {d.storage_path && <a className="btn btn-sm" href={`/projects/${id}/documents/${d.id}`} target="_blank">Open</a>}
                {edit && d.status === "draft" && can(profile.role, "approveRequests") && <form action={setDocStatus}><input type="hidden" name="id" value={d.id} /><input type="hidden" name="status" value="approved" /><input type="hidden" name="back" value={here} /><button className="btn btn-sm btn-primary">Approve</button></form>}
                {can(profile.role, "approveRequests") && <form action={deleteDocument}><input type="hidden" name="id" value={d.id} /><input type="hidden" name="back" value={here} /><button className="btn btn-sm btn-danger">Delete</button></form>}
              </div>
            </div>
          ))}
        </div>
      )}
      {edit && (
        <Card title="Upload document">
          <form action={uploadDocument} className="grid gap-3 sm:grid-cols-2">
            <input type="hidden" name="project_id" value={id} /><input type="hidden" name="back" value={here} />
            <Field label="Folder"><Select name="folder" defaultValue={folder ?? FOLDERS[0]} options={folders.map((f) => ({ value: f, label: f }))} /></Field>
            <Field label="Name (optional)"><input name="name" className="input" placeholder="Defaults to the file name" /></Field>
            <div className="sm:col-span-2"><input type="file" name="file" required className="input py-1.5" /></div>
            <div><button className="btn btn-primary">Upload</button></div>
          </form>
        </Card>
      )}
    </div>
  );
}
