// Permission check against your real Supabase project.
// Creates a throwaway project and a throwaway site engineer, tries actions the engineer must NOT be able to do,
// prints PASS/FAIL for each, then deletes everything it created. Your real projects are only read, never changed.
//
// Run from the project folder:   node scripts/rls-check.mjs
import { createClient } from "@supabase/supabase-js";
import fs from "fs";

const env = Object.fromEntries(
  fs.readFileSync(".env.local", "utf8").split(/\r?\n/).filter((l) => l && !l.startsWith("#"))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim()]),
);
const url = env.NEXT_PUBLIC_SUPABASE_URL;
const admin = createClient(url, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const engineer = createClient(url, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false } });

const email = `rls-check-${Date.now()}@example.test`;
const password = "Chk-" + Math.random().toString(36).slice(2, 12) + "9!";
let uid, pid;
const results = [];
const expectBlocked = (name, { error, data }) =>
  results.push([name, !!error || !data || data.length === 0, error?.message ?? (data?.length ? `allowed (${data.length} rows)` : "no rows changed")]);

try {
  const { data: me } = await admin.from("profiles").select("id, org_id").eq("role", "admin").limit(1).single();
  const org = me.org_id;

  // throwaway engineer, in your organisation
  const { data: u, error: ue } = await admin.auth.admin.createUser({
    email, password, email_confirm: true,
    user_metadata: { full_name: "RLS Check" }, app_metadata: { org_id: org, role: "site_engineer" },
  });
  if (ue) throw ue;
  uid = u.user.id;
  const { data: auto } = await admin.from("profiles").select("org_id").eq("id", uid).maybeSingle();
  if (auto && auto.org_id !== org) {
    await admin.from("projects").delete().eq("org_id", auto.org_id);
    await admin.from("organisations").delete().eq("id", auto.org_id);
  }
  await admin.from("profiles").upsert({ id: uid, org_id: org, full_name: "RLS Check", email, role: "site_engineer" });

  // throwaway project with something to attack
  const { data: p, error: pe } = await admin.from("projects").insert({
    org_id: org, name: "ZZ RLS check (auto-deleted)", client_name: "x", location: "x", project_type: "x",
    start_date: "2027-01-01", end_date: "2027-02-01", manager_id: me.id,
  }).select("id").single();
  if (pe) throw pe;
  pid = p.id;
  await admin.from("project_members").insert({ project_id: pid, user_id: uid, org_id: org });
  const { data: boq } = await admin.from("boq_items").insert({ org_id: org, project_id: pid, name: "ZZ item", unit: "nos", planned_qty: 10, est_rate: 100, status: "approved" }).select("id").single();
  await admin.from("expenses").insert({ org_id: org, project_id: pid, category: "Labour", amount: 100, created_by: me.id });
  const { data: vendor } = await admin.from("vendors").select("id").limit(1).single();

  const { error: se } = await engineer.auth.signInWithPassword({ email, password });
  if (se) throw se;

  // positive control: the engineer CAN submit a site update
  const rep = await engineer.from("progress_reports").insert({ project_id: pid, summary: "ZZ own update", workers: 1 }).select("id");
  results.push(["CONTROL: engineer can submit a site update", !rep.error, rep.error?.message ?? "allowed, as it should be"]);

  expectBlocked("Approve own site update", await engineer.from("progress_reports").update({ status: "approved" }).eq("id", rep.data?.[0]?.id).select("id"));
  expectBlocked("Approve someone else's expense", await engineer.from("expenses").update({ status: "approved" }).eq("project_id", pid).select("id"));
  expectBlocked("Create a project", await engineer.from("projects").insert({ name: "ZZ hack", client_name: "x", location: "x", project_type: "x", start_date: "2027-01-01", end_date: "2027-02-01" }).select("id"));
  expectBlocked("Create a purchase order", await engineer.from("purchase_orders").insert({ project_id: pid, vendor_id: vendor?.id }).select("id"));
  expectBlocked("Promote self to admin", await engineer.from("profiles").update({ role: "admin" }).eq("id", uid).select("role"));
  expectBlocked("Edit a BOQ item", await engineer.from("boq_items").update({ planned_qty: 1 }).eq("id", boq.id).select("id"));
  expectBlocked("Delete the project", await engineer.from("projects").delete().eq("id", pid).select("id"));
  // a project the engineer is not a member of must be invisible
  const other = await engineer.from("projects").select("id").neq("id", pid);
  results.push(["Cannot see projects they are not a member of", (other.data?.length ?? 0) === 0, `${other.data?.length ?? 0} visible`]);
} catch (e) {
  console.error("Setup failed:", e.message ?? e);
  process.exitCode = 1;
} finally {
  if (pid) await admin.from("projects").delete().eq("id", pid);
  if (uid) {
    await admin.from("notifications").delete().eq("user_id", uid);
    await admin.from("profiles").delete().eq("id", uid);
    await admin.auth.admin.deleteUser(uid);
  }
}

console.log("");
for (const [name, ok, note] of results) console.log(`${ok ? "PASS" : "FAIL"}  ${name}  (${note})`);
const bad = results.filter((r) => !r[1]).length;
console.log(bad ? `\n${bad} check(s) FAILED - do not go live until fixed.` : "\nAll checks passed. Test project and user were deleted.");
if (bad) process.exitCode = 1;
