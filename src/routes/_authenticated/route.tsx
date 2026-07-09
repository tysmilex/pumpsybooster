import { createFileRoute, Outlet, redirect, Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  LayoutDashboard, Sparkles, Wallet, ListOrdered, ShieldCheck,
  LogOut, Menu, X, UserCircle2,
} from "lucide-react";
import { toast } from "sonner";
import { deriveUsername } from "@/lib/username";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/auth" });
    return { user: data.user };
  },
  component: AuthenticatedShell,
});

const NAV_BASE = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/services", label: "Services", icon: Sparkles },
  { to: "/wallet", label: "Wallet", icon: Wallet },
  { to: "/orders", label: "Orders", icon: ListOrdered },
] as const;

function AuthenticatedShell() {
  const { user } = Route.useRouteContext();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  const { data: isAdmin } = useQuery({
    queryKey: ["isAdmin", user.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id)
        .eq("role", "admin")
        .maybeSingle();
      if (error) return false;
      return !!data;
    },
  });

  const { data: wallet } = useQuery({
    queryKey: ["wallet", user.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("wallets")
        .select("balance, currency")
        .eq("user_id", user.id)
        .maybeSingle();
      if (error) throw error;
      return data ?? { balance: 0, currency: "NGN" };
    },
  });

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        qc.clear();
        navigate({ to: "/auth", replace: true });
      }
    });
    return () => sub.subscription.unsubscribe();
  }, [navigate, qc]);

  const nav = [...NAV_BASE, ...(isAdmin ? [{ to: "/admin" as const, label: "Admin", icon: ShieldCheck }] : [])];

  async function handleSignOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    toast.success("Signed out");
    navigate({ to: "/auth", replace: true });
  }

  const username = deriveUsername(user.email, user.id);

  return (
    <div className="min-h-screen flex bg-[#f9fafb]">
      {/* Sidebar */}
      <aside className={`fixed inset-y-0 left-0 z-40 w-64 bg-[#0F1419] text-white flex flex-col transition-transform ${open ? "translate-x-0" : "-translate-x-full"} lg:translate-x-0`}>
        <div className="p-6 flex items-center justify-between">
          <Link to="/dashboard" className="flex items-center gap-2">
            <div className="grid h-9 w-9 place-items-center rounded-full bg-gradient-to-br from-[#ff6b35] to-[#ff5722] text-white font-black">E</div>
            <span className="text-lg font-extrabold">Engageflow</span>
          </Link>
          <button onClick={() => setOpen(false)} className="lg:hidden p-1 rounded hover:bg-white/10"><X className="h-5 w-5" /></button>
        </div>

        <div className="px-4 mb-3">
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/5">
            <UserCircle2 className="h-5 w-5 text-[#ff6b35]" />
            <div className="min-w-0">
              <div className="text-[10px] uppercase tracking-wider opacity-60 font-bold">Username</div>
              <div className="text-sm font-bold truncate">@{username}</div>
            </div>
          </div>
        </div>

        <div className="px-4 mb-4">
          <div className="rounded-2xl bg-gradient-to-br from-[#ff6b35] to-[#ff5722] p-4 shadow-lg shadow-[#ff6b35]/30">
            <div className="text-[10px] font-bold uppercase tracking-wider opacity-90">Wallet Balance</div>
            <div className="mt-1 text-2xl font-black">₦{Number(wallet?.balance ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
            <Link to="/wallet" onClick={() => setOpen(false)} className="mt-3 inline-block text-xs font-bold bg-white/20 hover:bg-white/30 px-3 py-1.5 rounded-full transition">
              + Add funds
            </Link>
          </div>
        </div>

        <nav className="flex-1 px-3 space-y-1">
          {nav.map((n) => {
            const Icon = n.icon;
            const active = pathname === n.to;
            return (
              <Link
                key={n.to}
                to={n.to}
                onClick={() => setOpen(false)}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition ${active ? "bg-[#ff6b35] text-white" : "text-white/70 hover:bg-white/5 hover:text-white"}`}
              >
                <Icon className="h-4 w-4" />
                {n.label}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10">
          <div className="text-xs text-white/60 truncate mb-2">{user.email}</div>
          <button onClick={handleSignOut} className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-semibold text-white/70 hover:bg-white/5 hover:text-white transition">
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </div>
      </aside>

      {open && <div className="fixed inset-0 z-30 bg-black/50 lg:hidden" onClick={() => setOpen(false)} />}

      {/* Main */}
      <div className="flex-1 lg:ml-64 min-w-0">
        <header className="lg:hidden sticky top-0 z-20 bg-background border-b border-border px-4 h-14 flex items-center justify-between">
          <button onClick={() => setOpen(true)} className="p-2 rounded-lg hover:bg-accent"><Menu className="h-5 w-5" /></button>
          <div className="flex items-center gap-2">
            <div className="grid h-7 w-7 place-items-center rounded-full bg-gradient-to-br from-[#ff6b35] to-[#ff5722] text-white font-black text-sm">E</div>
            <span className="font-extrabold">@{username}</span>
          </div>
          <Link to="/wallet" className="text-sm font-bold text-[#ff6b35]">₦{Number(wallet?.balance ?? 0).toLocaleString()}</Link>
        </header>
        <main className="p-4 sm:p-6 lg:p-10 max-w-7xl mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
