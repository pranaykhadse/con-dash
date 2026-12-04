import { redirect } from "next/navigation";
import { getCtx } from "@/lib/auth";
import { can, ROLE_LABEL } from "@/lib/perms";
import { addSampleProject, inviteUser, setUserActive, setUserRole } from "@/app/actions/admin";
import { Card, Field, PageHeader, Select, Table } from "@/components/ui";
import type { Role } from "@/lib/types";

const ROLES = Object.entries(ROLE_LABEL).map(([value, label]) => ({ value, label }));

export default async function Settings() {
  const { supabase, profile } = await getCtx();
  if (!can(profile.role, "manageUsers")) redirect("/dashboard");
  const [{ data: org }, { data: users }] = await Promise.all([
    supabase.from("organisations").select("name").eq("id", profile.org_id).single(),
    supabase.from("profiles").select("*").eq("org_id", profile.org_id).order("full_name"),
  ]);
  return (
    <>
      <PageHeader title="Settings" sub={org?.name} />
      <div className="space-y-5">
        <Card title="Users and roles">
          <Table head={["Name", "Email", "Role", "Status", ""]}>
            {(users ?? []).map((u) => (
              <tr key={u.id}>
                <td className="td font-medium">{u.full_name}</td><td className="td text-slate-500">{u.email}</td>
                <td className="td">
                  {u.id === profile.id ? ROLE_LABEL[u.role as Role] : (
                    <form action={setUserRole} className="flex gap-1"><input type="hidden" name="id" value={u.id} />
                      <select name="role" defaultValue={u.role} className="input min-h-8 w-40 py-0">{ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}</select><button className="btn btn-sm">Save</button></form>
                  )}
                </td>
                <td className="td">{u.active ? "Active" : "Disabled"}</td>
                <td className="td">{u.id !== profile.id && <form action={setUserActive}><input type="hidden" name="id" value={u.id} /><input type="hidden" name="active" value={String(!u.active)} /><button className="btn btn-sm">{u.active ? "Disable" : "Enable"}</button></form>}</td>
              </tr>
            ))}
          </Table>
        </Card>
        <div className="grid gap-5 lg:grid-cols-2">
          <Card title="Add a user">
            <form action={inviteUser} className="grid gap-3 sm:grid-cols-2">
              <Field label="Full name"><input name="full_name" required className="input" /></Field>
              <Field label="Email"><input name="email" type="email" required className="input" /></Field>
              <Field label="Role"><Select name="role" required defaultValue="site_engineer" options={ROLES} /></Field>
              <Field label="Temporary password" hint="Share it with them; they should change it after signing in."><input name="password" type="text" minLength={8} required autoComplete="off" className="input" /></Field>
              <div className="sm:col-span-2"><button className="btn btn-primary">Create user</button></div>
            </form>
            <p className="mt-3 text-xs text-slate-400">After creating a user, add them to projects from each project&apos;s Team tab. Non-admins only see projects they belong to.</p>
          </Card>
          <Card title="Sample project">
            <p className="mb-3 text-sm text-slate-500">Adds &quot;Corporate Office Fit-out&quot; (Gurugram, ₹50 lakh): 25 BOQ items, 20 tasks, 15 site updates, 10 purchase orders, expenses and documents. Great for demos and training.</p>
            <form action={addSampleProject}><button className="btn">Add sample project</button></form>
          </Card>
        </div>
      </div>
    </>
  );
}
