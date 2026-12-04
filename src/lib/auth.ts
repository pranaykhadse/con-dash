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
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");
  const { data: profile } = await supabase
    .from("profiles")
    .select("id, org_id, full_name, role, email")
    .eq("id", data.user.id)
    .single();
  if (!profile) redirect("/login");
  return { supabase, user: data.user, profile: profile as Ctx["profile"] };
});
