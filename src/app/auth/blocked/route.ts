import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Signs out a user whose account is disabled (or has no profile) and sends them to the login page.
export async function GET(request: NextRequest) {
  const supabase = await createClient();
  await supabase.auth.signOut();
  const msg = "Your account is disabled. Please contact your admin.";
  return NextResponse.redirect(new URL(`/login?error=${encodeURIComponent(msg)}`, request.url));
}
