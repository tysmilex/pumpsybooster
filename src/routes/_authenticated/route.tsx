import { createFileRoute, Outlet, redirect, Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ShoppingCart, Layers, Sparkles, ListOrdered, Wallet, Users, LifeBuoy,
  LayoutDashboard, Megaphone, Handshake, PlusCircle, FileText, Terminal,
  UserCircle2, LogOut, Menu, X, Sun, Moon, ChevronDown, ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { deriveUsername } from "@/lib/username";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/auth" });
    if (!data.user.email_confirmed_at) {
      await supabase.auth.signOut();
      throw redirect({ to: "/auth" });
    }
    const { data: profile, error: profileError } = await supabase
      .from("customer_profiles")
      .select("status")
      .eq("user_id", data.user.id)
      .maybeSingle();
    if (profileError || !profile || profile.status !== "active") {
      await supabase.auth.signOut();
      throw redirect({ to: "/auth" });
    }
    return { user: data.user };
  },
  component: AuthenticatedShell,
});

const NAV = [
  { to: "/services", label: "New Order", icon: ShoppingCart },
  { to: "/mass-order", label: "Mass Order", icon: Layers },
  { to: "/services-catalog", label: "Services", icon: Sparkles },
  { to: "/orders", label: "Orders", icon: ListOrdered },
  { to: "/wallet", label: "Add Funds", icon: Wallet },
  { to: "/child-panel", label: "Child Panel", icon: Users },
  { to: "/tickets", label: "Tickets", icon: LifeBuoy },
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/updates", label: "Updates", icon: Megaphone },
  { to: "/affiliates", label: "Affiliates", icon: Handshake },
  { to: "/request-service", label: "Request Service", icon: PlusCircle },
  { to: "/terms", label: "Terms", icon: FileText },
  { to: "/api", label: "API", icon: Terminal },
  { to: "/account", label: "Account", icon: UserCircle2 },
] as const;

function AuthenticatedShell() {
  const { user } = Route.useRouteContext();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [dark, setDark] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return document.documentElement.classList.contains("dark");
  });
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  useEffect(() => {
    const saved = localStorage.getItem("ef-theme");
    if (saved === "dark") {
      document.documentElement.classList.add("dark");
      setDark(true);
    }
  }, []);

  function toggleTheme() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("ef-theme", next ? "dark" : "light");
  }

  const { data: isAdmin } = useQuery({
    queryKey: ["isAdmin", user.id],
    queryFn: async () => {
      const { data } = await supabase.from("user_roles").select("role")
        .eq("user_id", user.id).eq("role", "admin").maybeSingle();
      return !!data;
    },
  });

  const { data: wallet } = useQuery({
    queryKey: ["wallet", user.id],
    queryFn: async () => {
      const { data } = await supabase.from("wallets").select("balance, currency")
        .eq("user_id", user.id).maybeSingle();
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

  async function handleSignOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    toast.success("Signed out");
    navigate({ to: "/auth", replace: true });
  }

  const username = deriveUsername(user.email, user.id);

  return (
    <div className="min-h-screen flex bg-[#f9fafb] dark:bg-[#0b0f14]">
      {/* Sidebar */}
      <aside className={`fixed inset-y-0 left-0 z-40 w-60 bg-[#0F1419] text-white flex flex-col transition-transform ${open ? "translate-x-0" : "-translate-x-full"} lg:translate-x-0`}>
        <div className="h-16 px-5 flex items-center justify-between border-b border-white/5">
          <Link to="/services" className="flex items-center gap-2" onClick={() => setOpen(false)}>
            <div className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-[#ff6b35] to-[#ff5722] text-white font-black text-sm">E</div>
            <span className="text-base font-extrabold tracking-tight">Engageflow</span>
          </Link>
          <button onClick={() => setOpen(false)} className="lg:hidden p-1 rounded hover:bg-white/10"><X className="h-5 w-5" /></button>
        </div>

        <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto scrollbar-hide">
          {NAV.map((n) => {
            const Icon = n.icon;
            const active = pathname === n.to || pathname.startsWith(n.to + "/");
            return (
              <Link
                key={n.to}
                to={n.to}
                onClick={() => setOpen(false)}
                className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition ${
                  active
                    ? "bg-[#ff6b35] text-white shadow-md shadow-[#ff6b35]/20"
                    : "text-white/65 hover:bg-white/5 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{n.label}</span>
              </Link>
            );
          })}
          {isAdmin && (
            <Link to="/admin" onClick={() => setOpen(false)}
              className={`mt-2 flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition ${
                pathname.startsWith("/admin") ? "bg-[#ff6b35] text-white" : "text-white/65 hover:bg-white/5 hover:text-white"
              }`}>
              <ShieldCheck className="h-4 w-4" /> Admin
            </Link>
          )}
          <button
            onClick={handleSignOut}
            className="w-full mt-2 flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-white/65 hover:bg-white/5 hover:text-white transition"
          >
            <LogOut className="h-4 w-4" /> Logout
          </button>
        </nav>
      </aside>

      {open && <div className="fixed inset-0 z-30 bg-black/50 lg:hidden" onClick={() => setOpen(false)} />}

      {/* Main */}
      <div className="flex-1 lg:ml-60 min-w-0 flex flex-col">
        {/* Top bar */}
        <header className="sticky top-0 z-20 h-16 bg-white dark:bg-[#111820] border-b border-border flex items-center justify-between px-4 sm:px-6 gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button onClick={() => setOpen(true)} className="lg:hidden p-2 rounded-lg hover:bg-accent">
              <Menu className="h-5 w-5" />
            </button>
            <Link to="/services" className="flex items-center gap-2 lg:hidden">
              <div className="grid h-7 w-7 place-items-center rounded-lg bg-gradient-to-br from-[#ff6b35] to-[#ff5722] text-white font-black text-xs">E</div>
              <span className="font-extrabold">Engageflow</span>
            </Link>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <div className="hidden sm:flex items-center gap-2 h-10 px-3 rounded-full bg-muted/60 border border-border">
              <Wallet className="h-4 w-4 text-[#ff6b35]" />
              <span className="text-sm font-bold">
                ₦{Number(wallet?.balance ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
              </span>
            </div>
            <Link
              to="/wallet"
              className="h-10 inline-flex items-center gap-1.5 px-4 rounded-full bg-gradient-to-r from-[#ff6b35] to-[#ff5722] text-white text-sm font-bold shadow-md shadow-[#ff6b35]/25 hover:shadow-lg transition"
            >
              <PlusCircle className="h-4 w-4" /> Fund Wallet
            </Link>
            <button
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="h-10 w-10 grid place-items-center rounded-full border border-border hover:bg-accent transition"
            >
              {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <ProfileMenu username={username} email={user.email ?? ""} onSignOut={handleSignOut} />
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

function ProfileMenu({ username, email, onSignOut }: { username: string; email: string; onSignOut: () => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (!ref.current) return;
      if (!ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);
  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((v) => !v)}
        className="h-10 inline-flex items-center gap-2 pl-2 pr-3 rounded-full border border-border hover:bg-accent transition"
      >
        <div className="relative">
          <div className="grid h-7 w-7 place-items-center rounded-full bg-gradient-to-br from-[#ff6b35] to-[#ff5722] text-white font-black text-xs">
            {username.slice(0, 1).toUpperCase()}
          </div>
          <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-[#111820]" />
        </div>
        <span className="hidden sm:inline text-sm font-semibold">@{username}</span>
        <ChevronDown className="h-3.5 w-3.5 opacity-60" />
      </button>
      {open && (
        <div className="absolute right-0 top-12 w-64 rounded-2xl border border-border bg-popover shadow-xl p-2 z-40">
          <div className="px-3 py-2">
            <div className="text-sm font-bold">@{username}</div>
            <div className="text-xs text-muted-foreground truncate">{email}</div>
            <div className="mt-1 inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-600">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Online
            </div>
          </div>
          <Link to="/account" onClick={() => setOpen(false)} className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm hover:bg-accent">
            <UserCircle2 className="h-4 w-4" /> Account
          </Link>
          <button onClick={onSignOut} className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm hover:bg-accent text-left">
            <LogOut className="h-4 w-4" /> Logout
          </button>
        </div>
      )}
    </div>
  );
}
