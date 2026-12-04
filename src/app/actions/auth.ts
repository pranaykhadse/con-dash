"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { str } from "@/lib/form";

export async function login(fd: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email: str(fd, "email"), password: str(fd, "password") });
  if (error) redirect(`/login?error=${encodeURIComponent(error.message)}`);
  // Block disabled accounts at the door (their profile is hidden from them by RLS).
  const { data: u } = await supabase.auth.getUser();
  const { data: profile } = await supabase.from("profiles").select("active").eq("id", u.user?.id ?? "").maybeSingle();
  if (!profile || profile.active === false) {
    await supabase.auth.signOut();
    redirect(`/login?error=${encodeURIComponent("Your account is disabled. Please contact your admin.")}`);
  }
  redirect("/dashboard");
}

export async function signup(fd: FormData) {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: str(fd, "email"),
    password: str(fd, "password"),
    options: { data: { full_name: str(fd, "full_name"), org_name: str(fd, "org_name") } },
  });
  if (error) redirect(`/signup?error=${encodeURIComponent(error.message)}`);
  if (!data.session) {
    redirect(`/login?ok=${encodeURIComponent("Account created. Check your email to confirm, then sign in.")}`);
  }
  redirect("/dashboard");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
