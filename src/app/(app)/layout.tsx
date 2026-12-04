import { Suspense } from "react";
import { HardHat, LogOut } from "lucide-react";
import { getCtx } from "@/lib/auth";
import { can, ROLE_LABEL } from "@/lib/perms";
import { logout } from "@/app/actions/auth";
import { Flash, NavProgress, PendingForms } from "@/components/client";
import { Bell_, BottomBar, Sidebar, type NavItem } from "@/components/nav";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { supabase, profile, user } = await getCtx();
  // Badge counts stream in after the page shell so they never block navigation.
  const canApprove = can(profile.role, "approveRequests") || can(profile.role, "approveExpense");
  const badges = Promise.all([
    supabase.from("progress_reports").select("id", { count: "exact", head: true }).eq("status", "pending"),
    supabase.from("material_requests").select("id", { count: "exact", head: true }).eq("status", "pending"),
    supabase.from("expenses").select("id", { count: "exact", head: true }).eq("status", "pending"),
    supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("read", false),
  ]).then(([r, q, e, n]) => ({ approvals: canApprove ? (r.count ?? 0) + (q.count ?? 0) + (e.count ?? 0) : 0, unread: n.count ?? 0 }));

  const items: NavItem[] = [
    { href: "/dashboard", label: "Dashboard", icon: "dashboard" },
    { href: "/projects", label: "Projects", icon: "projects" },
    { href: "/my-tasks", label: "My Tasks", icon: "tasks" },
    { href: "/purchases", label: "Purchases", icon: "purchases" },
    { href: "/inventory", label: "Inventory", icon: "inventory" },
    { href: "/expenses", label: "Expenses", icon: "expenses" },
    { href: "/approvals", label: "Approvals", icon: "approvals" },
    ...(can(profile.role, "viewFinance") ? [{ href: "/reports", label: "Reports", icon: "reports" }] : []),
    ...(can(profile.role, "manageUsers") ? [{ href: "/settings", label: "Settings", icon: "settings" }] : []),
  ];

  return (
    <div className="min-h-screen lg:flex">
      <aside className="hidden w-60 shrink-0 flex-col bg-slate-900 p-4 lg:flex">
        <div className="mb-6 flex items-center gap-2 px-2 text-white">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-amber-600"><HardHat size={18} /></span>
          <span className="text-lg font-semibold tracking-tight">Con Dash</span>
        </div>
        <Suspense fallback={<Sidebar items={items} />}><WithBadges items={items} badges={badges} view="side" /></Suspense>
        <div className="mt-auto rounded-lg bg-slate-800 p-3 text-xs text-slate-300">
          <p className="truncate font-medium text-white">{profile.full_name}</p>
          <p>{ROLE_LABEL[profile.role]}</p>
          <form action={logout}><button className="mt-2 flex items-center gap-1 text-slate-400 hover:text-white"><LogOut size={13} /> Sign out</button></form>
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="no-print sticky top-0 z-20 flex items-center justify-between border-b border-slate-200 bg-white/90 px-4 py-2 backdrop-blur lg:px-8">
          <div className="flex items-center gap-2 lg:hidden"><span className="grid h-7 w-7 place-items-center rounded-lg bg-amber-600 text-white"><HardHat size={16} /></span><b>Con Dash</b></div>
          <p className="hidden text-sm text-slate-500 lg:block">Good day, {profile.full_name.split(" ")[0]}</p>
          <div className="flex items-center gap-1">
            <Suspense fallback={<Bell_ count={0} />}><WithBadges items={items} badges={badges} view="bell" /></Suspense>
            <form action={logout} className="lg:hidden"><button className="rounded-lg p-2 text-slate-600" aria-label="Sign out"><LogOut size={20} /></button></form>
          </div>
        </header>
        <main className="mx-auto max-w-7xl px-4 pb-24 pt-5 lg:px-8 lg:pb-10">
          <NavProgress />
          <PendingForms />
          <Flash />
          {children}
        </main>
      </div>
      <Suspense fallback={<BottomBar items={items} />}><WithBadges items={items} badges={badges} view="bottom" /></Suspense>
    </div>
  );
}

async function WithBadges({ items, badges, view }: { items: NavItem[]; badges: Promise<{ approvals: number; unread: number }>; view: "side" | "bell" | "bottom" }) {
  const b = await badges;
  const withBadge = items.map((i) => (i.href === "/approvals" ? { ...i, badge: b.approvals } : i));
  if (view === "bell") return <Bell_ count={b.unread} />;
  return view === "side" ? <Sidebar items={withBadge} /> : <BottomBar items={withBadge} />;
}
