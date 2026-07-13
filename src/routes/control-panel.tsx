import { createFileRoute, Outlet, Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ensureSeedAdmin } from "@/lib/admin/admin.functions";
import { LayoutDashboard, ListOrdered, Users, Wrench, Package, LineChart, ScrollText, Bell, Settings, LogOut, Lock, Loader2, Plug } from "lucide-react";

export const Route = createFileRoute("/control-panel")({
  ssr: false,
  head: () => ({ meta: [{ title: "Control Panel" }, { name: "robots", content: "noindex, nofollow" }] }),
  component: ControlPanel,
});

type NavItem = { to: string; label: string; icon: any; exact?: boolean };
const NAV: NavItem[] = [
  { to: "/control-panel", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { to: "/control-panel/orders", label: "Orders", icon: ListOrdered },
  { to: "/control-panel/customers", label: "Customers", icon: Users },
  { to: "/control-panel/catalog", label: "Catalog", icon: Package },
  { to: "/control-panel/services", label: "Services", icon: Wrench },
  { to: "/control-panel/providers", label: "Providers", icon: Plug },
  { to: "/control-panel/financials", label: "Financials", icon: LineChart },
  { to: "/control-panel/audit", label: "Audit Log", icon: ScrollText },
  { to: "/control-panel/alerts", label: "Alerts", icon: Bell },
  { to: "/control-panel/settings", label: "Settings", icon: Settings },
];

const IDLE_MS = 30 * 60 * 1000;

function ControlPanel() {
  const seed = useServerFn(ensureSeedAdmin);
  const qc = useQueryClient();
  const [checking, setChecking] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => { seed({}).catch(() => {}); }, [seed]);

  const check = async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) { setUserId(null); setChecking(false); return; }
    const { data: role } = await supabase.from("user_roles").select("role").eq("user_id", data.user.id).eq("role", "admin").maybeSingle();
    if (!role) { await supabase.auth.signOut(); setUserId(null); setChecking(false); return; }
    setUserId(data.user.id);
    setChecking(false);
  };

  useEffect(() => {
    check();
    const { data: sub } = supabase.auth.onAuthStateChange(() => check());
    return () => sub.subscription.unsubscribe();
  }, []);

  if (checking) return <div className="min-h-screen grid place-items-center bg-slate-950 text-slate-500"><Loader2 className="h-5 w-5 animate-spin" /></div>;
  if (!userId) return <LoginForm onSuccess={check} />;
  return <Shell qc={qc} />;
}

function LoginForm({ onSuccess }: { onSuccess: () => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true); setError("");
    const { data, error: signErr } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (signErr || !data.user) { setLoading(false); setError("Invalid credentials"); return; }
    const { data: role } = await supabase.from("user_roles").select("role").eq("user_id", data.user.id).eq("role", "admin").maybeSingle();
    if (!role) { await supabase.auth.signOut(); setLoading(false); setError("Invalid credentials"); return; }
    setLoading(false);
    onSuccess();
  }

  return (
    <div className="min-h-screen grid place-items-center bg-slate-950 p-6">
      <form onSubmit={onSubmit} className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-xl p-8 shadow-2xl">
        <div className="flex items-center gap-3 mb-6">
          <div className="grid h-10 w-10 place-items-center rounded-lg bg-slate-800"><Lock className="h-5 w-5 text-slate-400" /></div>
          <div>
            <h1 className="text-slate-100 font-semibold">Restricted</h1>
            <p className="text-xs text-slate-500">Authorized personnel only</p>
          </div>
        </div>
        <label className="block text-xs text-slate-400 mb-1">Email</label>
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="username"
          className="w-full bg-slate-950 border border-slate-800 text-slate-100 rounded-md px-3 py-2 mb-3 focus:outline-none focus:border-slate-600" />
        <label className="block text-xs text-slate-400 mb-1">Password</label>
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password"
          className="w-full bg-slate-950 border border-slate-800 text-slate-100 rounded-md px-3 py-2 mb-4 focus:outline-none focus:border-slate-600" />
        {error && <div className="text-xs text-red-400 mb-3">{error}</div>}
        <button type="submit" disabled={loading} className="w-full bg-slate-100 text-slate-900 font-medium py-2 rounded-md hover:bg-white transition disabled:opacity-50 flex items-center justify-center gap-2">
          {loading && <Loader2 className="h-4 w-4 animate-spin" />} Sign in
        </button>
      </form>
    </div>
  );
}

function Shell({ qc }: { qc: any }) {
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const timer = useRef<any>(null);

  useEffect(() => {
    const reset = () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(async () => {
        await supabase.auth.signOut();
        qc.clear();
        navigate({ to: "/" });
      }, IDLE_MS);
    };
    const evs = ["mousemove", "keydown", "click", "scroll"];
    evs.forEach((e) => window.addEventListener(e, reset));
    reset();
    return () => { if (timer.current) clearTimeout(timer.current); evs.forEach((e) => window.removeEventListener(e, reset)); };
  }, [navigate, qc]);

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/" });
  }

  return (
    <div className="min-h-screen flex bg-slate-950 text-slate-100">
      <aside className="w-60 bg-slate-900 border-r border-slate-800 flex flex-col shrink-0">
        <div className="px-5 py-5 border-b border-slate-800">
          <div className="text-xs uppercase tracking-widest text-slate-500">Engageflow</div>
          <div className="text-sm font-semibold mt-0.5">Admin Console</div>
        </div>
        <nav className="flex-1 p-3 space-y-1">
          {NAV.map((n) => {
            const Icon = n.icon;
            const active = n.exact ? pathname === n.to || pathname === n.to + "/" : pathname.startsWith(n.to);
            return (
              <Link key={n.to} to={n.to} className={`flex items-center gap-2.5 px-3 py-2 rounded-md text-sm transition ${active ? "bg-slate-800 text-slate-100" : "text-slate-400 hover:bg-slate-800/60 hover:text-slate-200"}`}>
                <Icon className="h-4 w-4" />{n.label}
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
