// TEMPORARY diagnostic: reports the function region and database round-trip time. Removed after use.
export const dynamic = "force-dynamic";
export async function GET() {
  const url = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/`;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  const times: number[] = [];
  for (let i = 0; i < 5; i++) {
    const s = performance.now();
    await fetch(url + "profiles?select=id&limit=1", { headers: { apikey: key }, cache: "no-store" });
    times.push(Math.round(performance.now() - s));
  }
  return Response.json({ region: process.env.AWS_REGION ?? process.env.AWS_DEFAULT_REGION ?? "unknown", times });
}
