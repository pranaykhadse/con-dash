// TEMPORARY diagnostic: reports the function region and timings. Removed after use.
import { createClient } from "@/lib/supabase/server";
export const dynamic = "force-dynamic";
export async function GET() {
  const supabase = await createClient();
  const out: Record<string, unknown> = { region: process.env.AWS_REGION ?? "unknown" };
  const T = async (k: string, f: () => PromiseLike<unknown>) => { const s = performance.now(); await f(); out[k] = Math.round(performance.now() - s); };
  await T("claims1", () => supabase.auth.getClaims());
  await T("claims2", () => supabase.auth.getClaims());
  await T("profile", () => supabase.from("profiles").select("id, org_id, full_name, role, email, active").limit(1));
  await T("profile2", () => supabase.from("profiles").select("id, org_id, full_name, role, email, active").limit(1));
  await T("projects", () => supabase.from("projects").select("*"));
  await T("summary_view", () => supabase.from("project_summary").select("*"));
  await T("fin_view", () => supabase.from("project_financials").select("*"));
  await T("tasks", () => supabase.from("tasks").select("id").limit(50));
  await T("snags", () => supabase.from("snags").select("id").limit(50));
  await T("parallel5", () => Promise.all([
    supabase.from("projects").select("*"), supabase.from("project_summary").select("*"), supabase.from("project_financials").select("*"),
    supabase.from("tasks").select("id").limit(50), supabase.from("expenses").select("id").limit(50)]));
  return Response.json(out);
}
