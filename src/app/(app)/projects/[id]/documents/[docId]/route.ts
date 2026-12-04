import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(_: Request, { params }: { params: Promise<{ id: string; docId: string }> }) {
  const { docId } = await params;
  const supabase = await createClient();
  const { data: doc } = await supabase.from("documents").select("storage_path").eq("id", docId).single(); // RLS decides access
  if (!doc?.storage_path) return new NextResponse("Not found", { status: 404 });
  const { data } = await supabase.storage.from("project-files").createSignedUrl(doc.storage_path, 300);
  if (!data) return new NextResponse("Not found", { status: 404 });
  return NextResponse.redirect(data.signedUrl);
}
