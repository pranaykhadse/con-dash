"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Plus, Printer, X } from "lucide-react";

function FlashInner() {
  const sp = useSearchParams();
  const ok = sp.get("ok");
  const error = sp.get("error");
  const [hidden, setHidden] = useState<string | null>(null);
  const msg = error ?? ok;
  if (!msg || hidden === msg) return null;
  return (
    <div className={`no-print mb-4 flex items-start justify-between gap-3 rounded-lg border px-4 py-3 text-sm ${error ? "border-red-200 bg-red-50 text-red-800" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}>
      <span>{msg}</span>
      <button onClick={() => setHidden(msg)} aria-label="Dismiss"><X size={16} /></button>
    </div>
  );
}
export function Flash() {
  return <Suspense><FlashInner /></Suspense>;
}

export function PrintButton() {
  return (
    <button type="button" className="btn no-print" onClick={() => window.print()}>
      <Printer size={16} /> Print / Save PDF
    </button>
  );
}

type Opt = { id: string; name: string; unit?: string; rate?: number };
type Line = { material_id: string; qty: string; rate: string };

/** Repeating material lines (request / purchase order). Submits material_id[], qty[], rate[]. */
export function LineItems({ materials, withRate, initial }: { materials: Opt[]; withRate?: boolean; initial?: Line[] }) {
  const [lines, setLines] = useState<Line[]>(initial?.length ? initial : [{ material_id: "", qty: "", rate: "" }]);
  const set = (i: number, patch: Partial<Line>) =>
    setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  const total = lines.reduce((s, l) => s + (Number(l.qty) || 0) * (Number(l.rate) || 0), 0);
  return (
    <div className="space-y-2">
      {lines.map((l, i) => {
        const m = materials.find((x) => x.id === l.material_id);
        return (
          <div key={i} className="grid grid-cols-[1fr_5.5rem_auto] items-center gap-2 sm:grid-cols-[1fr_7rem_7rem_auto]">
            <select name="material_id" className="input col-span-3 sm:col-span-1" value={l.material_id} required
              onChange={(e) => {
                const mm = materials.find((x) => x.id === e.target.value);
                set(i, { material_id: e.target.value, rate: withRate && mm?.rate ? String(mm.rate) : l.rate });
              }}>
              <option value="">Select material…</option>
              {materials.map((x) => <option key={x.id} value={x.id}>{x.name} ({x.unit})</option>)}
            </select>
            <input name="qty" type="number" step="any" min="0.001" required placeholder={`Qty${m?.unit ? " (" + m.unit + ")" : ""}`}
              className="input" value={l.qty} onChange={(e) => set(i, { qty: e.target.value })} />
            {withRate ? (
              <input name="rate" type="number" step="any" min="0" required placeholder="Rate ₹" className="input" value={l.rate}
                onChange={(e) => set(i, { rate: e.target.value })} />
            ) : null}
            <button type="button" className="btn btn-sm" aria-label="Remove line" disabled={lines.length === 1}
              onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))}><X size={14} /></button>
          </div>
        );
      })}
      <div className="flex items-center justify-between">
        <button type="button" className="btn btn-sm" onClick={() => setLines((ls) => [...ls, { material_id: "", qty: "", rate: "" }])}>
          <Plus size={14} /> Add material
        </button>
        {withRate && <span className="text-sm font-medium">Total ₹{total.toLocaleString("en-IN")}</span>}
      </div>
    </div>
  );
}

/** Live amount preview for BOQ add form. */
export function LiveAmount({ qtyName, rateName }: { qtyName: string; rateName: string }) {
  const [q, setQ] = useState("");
  const [r, setR] = useState("");
  return (
    <div className="grid grid-cols-3 gap-2">
      <input name={qtyName} type="number" step="any" min="0" placeholder="Qty" className="input" value={q} onChange={(e) => setQ(e.target.value)} required />
      <input name={rateName} type="number" step="any" min="0" placeholder="Est. rate ₹" className="input" value={r} onChange={(e) => setR(e.target.value)} required />
      <div className="flex items-center rounded-lg bg-slate-50 px-3 text-sm text-slate-600">₹{((Number(q) || 0) * (Number(r) || 0)).toLocaleString("en-IN")}</div>
    </div>
  );
}
