import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

export const str = (fd: FormData, k: string) => {
  const v = fd.get(k);
  return typeof v === "string" ? v.trim() : "";
};
export const optStr = (fd: FormData, k: string) => str(fd, k) || null;
export const numf = (fd: FormData, k: string) => {
  const v = Number(str(fd, k).replace(/,/g, ""));
  return Number.isFinite(v) ? v : 0;
};
export const back = (fd: FormData, fallback = "/dashboard") => str(fd, "back") || fallback;

/** Redirect back to a page with a message the Flash component shows. */
export function flash(path: string, kind: "ok" | "error", msg: string): never {
  const sep = path.includes("?") ? "&" : "?";
  revalidatePath("/", "layout"); // purge the client router cache too, so cached pages never show stale data
  redirect(`${path}${sep}${kind}=${encodeURIComponent(msg)}`);
}

export function check(error: { message: string } | null, path: string) {
  if (error) flash(path, "error", error.message);
}
