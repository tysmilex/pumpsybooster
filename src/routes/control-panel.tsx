import { createFileRoute, Outlet, redirect, Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { LayoutDashboard, ListOrdered, Users, Wrench, LineChart, ScrollText, Bell, Settings, LogOut } from "lucide-react";

export const Route = createFileRoute("/control-panel")({
  ssr: false,
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/" as any });
    const { data: role } = await supabase.from("user_roles").select("role").eq("user_id", data.user.id).eq("role", "admin").maybeSingle();
    if (!role) throw redirect({ to: "/" as any });
    return { user: data.user };
  },
  component: AdminLayout,
});

type NavItem = { to: string; label: string; icon: any; exact?: boolean };
const NAV: NavItem[] = [
  { to: "/_admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { to: "/_admin/orders", label: "Orders", icon: ListOrdered },
  { to: "/_admin/customers", label: "Customers", icon: Users },
  { to: "/_admin/services", label: "Services", icon: Wrench },
  { to: "/_admin/financials", label: "Financials", icon: LineChart },
  { to: "/_admin/audit", label: "Audit Log", icon: ScrollText },
  { to: "/_admin/alerts", label: "Alerts", icon: Bell },
  { to: "/_admin/settings", label: "Settings", icon: Settings },
];

const IDLE_MS = 30 * 60 * 1000;

function AdminLayout() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const timer = useRef<any>(null);

  useEffect(() => {
    const resetTimer = () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(async () => {
        await supabase.auth.signOut();
        qc.clear();
        navigate({ to: "/" as any, replace: true });
      }, IDLE_MS);
    };
    const events = ["mousemove", "keydown", "click", "scroll"];
    events.forEach((e) => window.addEventListener(e, resetTimer));
    resetTimer();
    return () => {
      if (timer.current) clearTimeout(timer.current);
      events.forEach((e) => window.removeEventListener(e, resetTimer));
    };
  }, [navigate, qc]);

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/" as any, replace: true });
  }

  return (
    <div className="min-h-screen flex bg-slate-950 text-slate-100">
      <aside className="w-60 bg-slate-900 border-r border-slate-800 flex flex-col shrink-0">
        <div className="px-5 py-5 border-b border-slate-800">
          <div className="text-xs uppercase tracking-widest text-slate-500">Engageflow</div>
          <div className="text-sm font-semibold text-slate-100 mt-0.5">Admin Console</div>
        </div>
        <nav className="flex-1 p-3 space-y-1">
          {NAV.map((n) => {
            const Icon = n.icon;
            const active = n.exact ? pathname === n.to || pathname === "/_admin/" : pathname.startsWith(n.to);
            return (
              <Link
                key={n.to}
                to={n.to as any}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-md text-sm transition ${active ? "bg-slate-800 text-slate-100" : "text-slate-400 hover:bg-slate-800/60 hover:text-slate-200"}`}
              >
                <Icon className="h-4 w-4" />
                {n.label}
              </Link>
            );
          })}
        </nav>
        <div className="p-3 border-t border-slate-800">
          <button onClick={signOut} className="w-full flex items-center gap-2 px-3 py-2 rounded-md text-sm text-slate-400 hover:bg-slate-800/60 hover:text-slate-200">
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </div>
      </aside>
      <main className="flex-1 min-w-0 overflow-x-auto">
        <div className="p-6 lg:p-8 max-w-[1500px]">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
