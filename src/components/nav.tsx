"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, CheckSquare, ClipboardCheck, FileBarChart, FolderKanban, LayoutDashboard, Menu, Package, Receipt, Settings, ShoppingCart, X } from "lucide-react";
import { useState } from "react";

export type NavItem = { href: string; label: string; icon: string; badge?: number };
const ICONS = { dashboard: LayoutDashboard, projects: FolderKanban, tasks: CheckSquare, purchases: ShoppingCart, inventory: Package, expenses: Receipt, approvals: ClipboardCheck, reports: FileBarChart, settings: Settings } as const;

const active = (path: string, href: string) => path === href || path.startsWith(href + "/");

export function Sidebar({ items }: { items: NavItem[] }) {
  const path = usePathname();
  return (
    <nav className="space-y-0.5">
      {items.map((i) => {
        const Icon = ICONS[i.icon as keyof typeof ICONS] ?? LayoutDashboard;
        const on = active(path, i.href);
        return (
          <Link key={i.href} href={i.href} prefetch={["/reports", "/settings"].includes(i.href) ? undefined : true}
            className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium ${on ? "bg-amber-600 text-white" : "text-slate-300 hover:bg-slate-800 hover:text-white"}`}>
            <Icon size={18} />
            <span className="flex-1">{i.label}</span>
            {!!i.badge && <span className={`rounded-full px-1.5 text-xs ${on ? "bg-white/25" : "bg-amber-600 text-white"}`}>{i.badge}</span>}
          </Link>
        );
      })}
    </nav>
  );
}

export function BottomBar({ items }: { items: NavItem[] }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const main = items.filter((i) => ["/dashboard", "/projects", "/my-tasks", "/approvals"].includes(i.href));
  return (
    <>
      <div className="no-print fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] lg:hidden">
        {main.map((i) => {
          const Icon = ICONS[i.icon as keyof typeof ICONS] ?? LayoutDashboard;
          return (
            <Link key={i.href} href={i.href} className={`relative flex flex-col items-center gap-0.5 py-2 text-[11px] ${active(path, i.href) ? "text-amber-700" : "text-slate-500"}`}>
              <Icon size={20} />{i.label.replace("My ", "")}
              {!!i.badge && <span className="absolute right-1/4 top-1 rounded-full bg-amber-600 px-1 text-[10px] text-white">{i.badge}</span>}
            </Link>
          );
        })}
        <button onClick={() => setOpen(true)} className="flex flex-col items-center gap-0.5 py-2 text-[11px] text-slate-500"><Menu size={20} />More</button>
      </div>
      {open && (
        <div className="fixed inset-0 z-40 bg-black/40 lg:hidden" onClick={() => setOpen(false)}>
          <div className="absolute inset-x-0 bottom-0 rounded-t-2xl bg-white p-4 pb-8" onClick={(e) => e.stopPropagation()}>
            <div className="mb-2 flex justify-between"><b>Menu</b><button onClick={() => setOpen(false)}><X /></button></div>
            <div className="grid grid-cols-3 gap-2">
              {items.map((i) => {
                const Icon = ICONS[i.icon as keyof typeof ICONS] ?? LayoutDashboard;
                return (
                  <Link key={i.href} href={i.href} onClick={() => setOpen(false)} className="flex flex-col items-center gap-1 rounded-xl bg-slate-50 py-3 text-xs font-medium">
                    <Icon size={22} />{i.label}
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function Bell_({ count }: { count: number }) {
  return (
    <Link href="/approvals" className="relative rounded-lg p-2 text-slate-600 hover:bg-slate-100" aria-label="Notifications">
      <Bell size={20} />
      {count > 0 && <span className="absolute right-0.5 top-0.5 rounded-full bg-amber-600 px-1 text-[10px] text-white">{count}</span>}
    </Link>
  );
}

export function ProjectTabs({ id }: { id: string }) {
  const path = usePathname();
  const base = `/projects/${id}`;
  const tabs = [
    ["", "Overview"], ["/boq", "BOQ"], ["/tasks", "Tasks & Schedule"], ["/site", "Site Updates"], ["/dpr", "DPR"], ["/snags", "Snags"], ["/materials", "Materials"],
    ["/expenses", "Expenses"], ["/documents", "Documents"], ["/team", "Team"], ["/activity", "Activity History"],
  ];
  return (
    <nav className="no-print -mx-4 mb-5 flex gap-1 overflow-x-auto border-b border-slate-200 px-4 sm:mx-0 sm:px-0">
      {tabs.map(([p, l]) => {
        const href = base + p;
        const on = p === "" ? path === base : path === href || path.startsWith(href + "/");
        return (
          <Link key={p} href={href} prefetch={["/team", "/activity", "/documents"].includes(p) ? undefined : true} className={`whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium ${on ? "border-amber-600 text-amber-700" : "border-transparent text-slate-500 hover:text-slate-800"}`}>{l}</Link>
        );
      })}
    </nav>
  );
}
