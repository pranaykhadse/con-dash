export const num = (v: unknown) => Number(v ?? 0) || 0;

export const inr = (v: unknown) =>
  "₹" + num(v).toLocaleString("en-IN", { maximumFractionDigits: 0 });

export function inrShort(v: unknown) {
  const n = num(v);
  const a = Math.abs(n);
  if (a >= 1e7) return `₹${(n / 1e7).toFixed(2)} Cr`;
  if (a >= 1e5) return `₹${(n / 1e5).toFixed(1)} L`;
  return inr(n);
}

export const qty = (v: unknown) =>
  num(v).toLocaleString("en-IN", { maximumFractionDigits: 2 });

export function fdate(v?: string | null) {
  if (!v) return "—";
  return new Date(v).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export function ago(v: string) {
  const s = (Date.now() - new Date(v).getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} hr ago`;
  return `${Math.floor(s / 86400)} d ago`;
}

export const pct = (a: unknown, b: unknown) => {
  const d = num(b);
  return d > 0 ? Math.min(100, Math.round((num(a) / d) * 100)) : 0;
};

export const today = () => new Date().toISOString().slice(0, 10);
export const label = (s: string) => s.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
