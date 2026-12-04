import Link from "next/link";
import type { ReactNode } from "react";
import { label } from "@/lib/format";

export function PageHeader({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="h-page">{title}</h1>
        {sub && <p className="mt-0.5 text-sm text-slate-500">{sub}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

export function Card({ title, action, children, className = "" }: { title?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`card ${className}`}>
      {title && (
        <header className="flex items-center justify-between border-b border-slate-100 px-4 py-3 sm:px-5">
          <h2 className="text-sm font-semibold">{title}</h2>
          {action}
        </header>
      )}
      <div className="card-pad">{children}</div>
    </section>
  );
}

export function Stat({ label: l, value, hint, tone }: { label: string; value: ReactNode; hint?: string; tone?: "warn" | "good" }) {
  return (
    <div className="card card-pad">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{l}</p>
      <p className="mt-1 text-2xl font-semibold tracking-tight">{value}</p>
      {hint && (
        <p className={`mt-0.5 text-xs ${tone === "warn" ? "text-red-600" : tone === "good" ? "text-emerald-600" : "text-slate-500"}`}>
          {hint}
        </p>
      )}
    </div>
  );
}

const TONES: Record<string, string> = {
  active: "bg-emerald-100 text-emerald-800",
  approved: "bg-emerald-100 text-emerald-800",
  done: "bg-emerald-100 text-emerald-800",
  received: "bg-emerald-100 text-emerald-800",
  completed: "bg-emerald-100 text-emerald-800",
  pending: "bg-amber-100 text-amber-800",
  open: "bg-red-100 text-red-800",
  fixed: "bg-blue-100 text-blue-800",
  verified: "bg-emerald-100 text-emerald-800",
  in_progress: "bg-blue-100 text-blue-800",
  ordered: "bg-blue-100 text-blue-800",
  partially_received: "bg-violet-100 text-violet-800",
  on_hold: "bg-slate-200 text-slate-700",
  draft: "bg-slate-100 text-slate-700",
  todo: "bg-slate-100 text-slate-700",
  rejected: "bg-red-100 text-red-800",
  cancelled: "bg-red-100 text-red-800",
  high: "bg-red-100 text-red-800",
  medium: "bg-amber-100 text-amber-800",
  low: "bg-slate-100 text-slate-700",
  superseded: "bg-slate-200 text-slate-600",
  closed: "bg-slate-200 text-slate-700",
  archived: "bg-slate-200 text-slate-600",
};
export function Badge({ s }: { s: string }) {
  return <span className={`badge ${TONES[s] ?? "bg-slate-100 text-slate-700"}`}>{label(s)}</span>;
}

export function Progress({ value, tone = "amber" }: { value: number; tone?: "amber" | "red" | "green" }) {
  const c = tone === "red" ? "bg-red-500" : tone === "green" ? "bg-emerald-500" : "bg-amber-500";
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
      <div className={`h-full rounded-full ${c}`} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

export function Empty({ title, hint, action }: { title: string; hint: string; action?: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center">
      <p className="font-medium">{title}</p>
      <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">{hint}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Table({ head, children, className = "" }: { head: ReactNode[]; children: ReactNode; className?: string }) {
  return (
    <div className={`overflow-x-auto ${className}`}>
      <table className="w-full min-w-max">
        <thead>
          <tr>{head.map((h, i) => <th key={i} className="th">{h}</th>)}</tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

export function Field({ name, label: l, children, hint }: { name?: string; label: string; children?: ReactNode; hint?: string }) {
  return (
    <div>
      <label className="label" htmlFor={name}>{l}</label>
      {children}
      {hint && <p className="mt-1 text-xs text-slate-400">{hint}</p>}
    </div>
  );
}

export function Tabs({ items, current }: { items: { href: string; label: string }[]; current: string }) {
  return (
    <nav className="no-print -mx-4 mb-5 flex gap-1 overflow-x-auto border-b border-slate-200 px-4 sm:mx-0 sm:px-0">
      {items.map((t) => {
        const on = current === t.href;
        return (
          <Link key={t.href} href={t.href}
            className={`whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium ${on ? "border-amber-600 text-amber-700" : "border-transparent text-slate-500 hover:text-slate-800"}`}>
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function Select({ name, options, defaultValue, required, placeholder }: {
  name: string; options: { value: string; label: string }[]; defaultValue?: string | null; required?: boolean; placeholder?: string;
}) {
  return (
    <select id={name} name={name} className="input" defaultValue={defaultValue ?? ""} required={required}>
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}

export function BarChart({ data }: { data: { label: string; a: number; b: number }[] }) {
  const max = Math.max(1, ...data.flatMap((d) => [d.a, d.b]));
  return (
    <div>
      <div className="flex h-44 items-end gap-3 border-b border-slate-200 px-1">
        {data.map((d) => (
          <div key={d.label} className="flex h-full flex-1 items-end justify-center gap-1" title={`${d.label}: budget ${d.a.toLocaleString("en-IN")}, actual ${d.b.toLocaleString("en-IN")}`}>
            <div className="w-1/2 max-w-6 rounded-t bg-slate-300" style={{ height: `${(d.a / max) * 100}%` }} />
            <div className="w-1/2 max-w-6 rounded-t bg-amber-500" style={{ height: `${(d.b / max) * 100}%` }} />
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex gap-3 px-1">
        {data.map((d) => <span key={d.label} className="flex-1 text-center text-xs text-slate-500">{d.label}</span>)}
      </div>
      <div className="mt-3 flex gap-4 text-xs text-slate-500">
        <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm bg-slate-300" />Budget</span>
        <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm bg-amber-500" />Actual</span>
      </div>
    </div>
  );
}
