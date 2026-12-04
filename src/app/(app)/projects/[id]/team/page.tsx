import { getCtx } from "@/lib/auth";
import { can, ROLE_LABEL } from "@/lib/perms";
import { addMember, removeMember } from "@/app/actions/projects";
import { Card, Select, Table } from "@/components/ui";
import type { Role, Row } from "@/lib/types";

export default async function Team({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, profile } = await getCtx();
  const [{ data: members }, { data: people }, { data: p }] = await Promise.all([
    supabase.from("project_members").select("user_id, profiles(id, full_name, email, role)").eq("project_id", id),
    supabase.from("profiles").select("id, full_name, role").eq("org_id", profile.org_id).eq("active", true).order("full_name"),
    supabase.from("projects").select("manager_id").eq("id", id).single(),
  ]);
  const inTeam = new Set((members ?? []).map((m) => m.user_id));
  const edit = can(profile.role, "createProject");
  const here = `/projects/${id}/team`;
  return (
    <div className="grid gap-5 lg:grid-cols-3">
      <Card title={`Team (${members?.length ?? 0})`} className="lg:col-span-2">
        <Table head={["Name", "Role", "Email", ""]}>
          {(members ?? []).map((m: Row) => (
            <tr key={m.user_id}>
              <td className="td font-medium">{m.profiles?.full_name}{p?.manager_id === m.user_id && <span className="badge ml-2 bg-amber-100 text-amber-800">Manager</span>}</td>
              <td className="td">{ROLE_LABEL[m.profiles?.role as Role]}</td><td className="td text-slate-500">{m.profiles?.email}</td>
              <td className="td">{edit && p?.manager_id !== m.user_id && <form action={removeMember}><input type="hidden" name="project_id" value={id} /><input type="hidden" name="user_id" value={m.user_id} /><input type="hidden" name="back" value={here} /><button className="btn btn-sm btn-danger">Remove</button></form>}</td>
            </tr>
          ))}
        </Table>
        <p className="mt-3 text-xs text-slate-400">Only team members (and admins) can open this project. Add people from Settings first if they are missing.</p>
      </Card>
      {edit && (
        <Card title="Add team member">
          <form action={addMember} className="space-y-3">
            <input type="hidden" name="project_id" value={id} /><input type="hidden" name="back" value={here} />
            <Select name="user_id" required placeholder="Select person…" options={(people ?? []).filter((x) => !inTeam.has(x.id)).map((x) => ({ value: x.id, label: `${x.full_name} (${ROLE_LABEL[x.role as Role]})` }))} />
            <button className="btn btn-primary">Add to project</button>
          </form>
        </Card>
      )}
    </div>
  );
}
