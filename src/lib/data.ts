import type { Ctx } from "./auth";
import type { Row } from "./types";
import { num } from "./format";

/** Project summary rows keyed by project id (progress %, task counts). */
export async function summaries(ctx: Ctx) {
  const { data } = await ctx.supabase.from("project_summary").select("*");
  return new Map<string, Row>((data ?? []).map((r) => [r.project_id, r]));
}

export async function financials(ctx: Ctx) {
  const { data } = await ctx.supabase.from("project_financials").select("*");
  return new Map<string, Row>((data ?? []).map((r) => [r.project_id, r]));
}

export function money(f?: Row) {
  const budget = num(f?.budget);
  const actual = num(f?.expenses_actual) + num(f?.materials_actual);
  const committed = num(f?.committed);
  return { budget, actual, committed, available: budget - actual - committed, used: budget > 0 ? ((actual + committed) / budget) * 100 : 0 };
}

export function elapsedPct(p: Row) {
  const s = new Date(p.start_date).getTime();
  const e = new Date(p.end_date).getTime();
  return Math.max(0, Math.min(100, Math.round(((Date.now() - s) / Math.max(1, e - s)) * 100)));
}

export function scheduleState(p: Row, progress: number): "ahead" | "on_track" | "delayed" {
  const el = elapsedPct(p);
  if (progress >= el) return "ahead";
  return el - progress <= 12 ? "on_track" : "delayed";
}

export async function managers(ctx: Ctx) {
  const { data } = await ctx.supabase.from("profiles").select("id, full_name, role").eq("org_id", ctx.profile.org_id).in("role", ["admin", "project_manager"]).order("full_name");
  return data ?? [];
}

export async function signedUrl(ctx: Ctx, path: string | null | undefined) {
  if (!path) return null;
  const { data } = await ctx.supabase.storage.from("project-files").createSignedUrl(path, 3600);
  return data?.signedUrl ?? null;
}
