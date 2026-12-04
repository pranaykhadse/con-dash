import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "./supabase/server";
import type { Role } from "./types";

export type Ctx = {
  supabase: Awaited<ReturnType<typeof createClient>>;
  user: { id: string; email?: string };
  profile: { id: string; org_id: string; full_name: string; role: Role; email: string | null };
};

export const getCtx = cache(async (): Promise<Ctx> => {
  const supabase = await createClient();
  // getClaims verifies the JWT locally (signing keys are cached), saving a network round trip to Supabase Auth.
  const { data: claims } = await supabase.auth.getClaims();
  const sub = claims?.claims?.sub;
  if (!sub) redirect("/login");
  const user = { id: sub, email: claims?.claims?.email as string | undefined };
  const { data: profile } = await supabase
    .from("profiles")
    .select("id, org_id, full_name, role, email, active")
    .eq("id", user.id)
    .single();
  // Disabled users cannot see their own profile (RLS), so a missing or inactive profile means blocked.
  if (!profile || profile.active === false) redirect("/auth/blocked");
  return { supabase, user, profile: profile as unknown as Ctx["profile"] };
});
