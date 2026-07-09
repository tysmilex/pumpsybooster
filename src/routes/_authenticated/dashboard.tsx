import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Wallet, ShoppingBag, CheckCircle2, Clock, ArrowRight } from "lucide-react";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard — Engageflow" }] }),
  component: Dashboard,
});

function Dashboard() {
  const { user } = Route.useRouteContext();

  const { data: stats } = useQuery({
    queryKey: ["dashboardStats", user.id],
    queryFn: async () => {
      const [wallet, orders, recent] = await Promise.all([
        supabase.from("wallets").select("balance").eq("user_id", user.id).maybeSingle(),
        supabase.from("orders").select("status").eq("user_id", user.id),
        supabase.from("orders").select("id, link, quantity, price, status, created_at, services(platform, name)")
          .eq("user_id", user.id).order("created_at", { ascending: false }).limit(5),
      ]);
      const all = orders.data ?? [];
      return {
        balance: Number(wallet.data?.balance ?? 0),
        totalOrders: all.length,
        completed: all.filter((o) => o.status === "completed").length,
        pending: all.filter((o) => o.status === "pending" || o.status === "processing").length,
        recent: recent.data ?? [],
      };
    },
  });

  return (
    <div className="space-y-8 animate-float-up">
      <div>
        <h1 className="text-2xl sm:text-3xl font-black">Welcome back 👋</h1>
        <p className="text-muted-foreground mt-1">Here's an overview of your account.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Wallet Balance" value={`₦${(stats?.balance ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}`} icon={Wallet} color="#ff6b35" />
        <StatCard label="Total Orders" value={String(stats?.totalOrders ?? 0)} icon={ShoppingBag} color="#3b82f6" />
        <StatCard label="Completed" value={String(stats?.completed ?? 0)} icon={CheckCircle2} color="#10b981" />
        <StatCard label="In Progress" value={String(stats?.pending ?? 0)} icon={Clock} color="#f59e0b" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Link to="/services" className="card-hover rounded-3xl bg-gradient-to-br from-[#ff6b35] to-[#ff5722] text-white p-6 shadow-lg shadow-[#ff6b35]/30">
          <div className="text-xs font-bold uppercase tracking-wider opacity-90">New order</div>
          <div className="mt-1 text-xl font-black">Browse services</div>
          <p className="mt-2 text-sm opacity-90">Pick a platform, paste your link, choose a quantity.</p>
          <div className="mt-4 inline-flex items-center gap-1 text-sm font-bold">Start ordering <ArrowRight className="h-4 w-4" /></div>
        </Link>
        <Link to="/wallet" className="card-hover rounded-3xl bg-card border border-border p-6">
          <div className="text-xs font-bold uppercase tracking-wider text-[#ff6b35]">Fund wallet</div>
          <div className="mt-1 text-xl font-black">Top up your balance</div>
          <p className="mt-2 text-sm text-muted-foreground">Paystack, Flutterwave, bank transfer, or USDT crypto.</p>
          <div className="mt-4 inline-flex items-center gap-1 text-sm font-bold text-[#ff6b35]">Add funds <ArrowRight className="h-4 w-4" /></div>
        </Link>
      </div>

      <div className="rounded-3xl bg-card border border-border overflow-hidden">
        <div className="p-5 border-b border-border flex items-center justify-between">
          <h2 className="font-bold">Recent orders</h2>
          <Link to="/orders" className="text-sm font-semibold text-[#ff6b35]">View all</Link>
        </div>
        {stats?.recent.length ? (
          <div className="divide-y divide-border">
            {stats.recent.map((o: any) => (
              <div key={o.id} className="p-4 sm:p-5 grid grid-cols-[minmax(0,1fr)_auto] gap-4 items-center">
                <div className="min-w-0">
                  <div className="text-sm font-bold truncate">{o.services?.platform} — {o.services?.name} × {o.quantity}</div>
                  <div className="text-xs text-muted-foreground truncate">{o.link}</div>
                </div>
                <div className="text-right">
                  <div className="font-black text-[#ff6b35]">₦{Number(o.price).toLocaleString()}</div>
                  <StatusBadge status={o.status} />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-8 text-center text-sm text-muted-foreground">No orders yet. <Link to="/services" className="font-bold text-[#ff6b35]">Place your first order</Link>.</div>
        )}
      </div>
    </div>
  );
}

function StatCard({ label, value, icon: Icon, color }: { label: string; value: string; icon: any; color: string }) {
  return (
    <div className="card-hover p-5 rounded-2xl bg-card border border-border">
      <div className="flex items-center justify-between">
        <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{label}</div>
        <div className="grid h-9 w-9 place-items-center rounded-xl" style={{ background: `${color}15`, color }}>
          <Icon className="h-4 w-4" />
        </div>
      </div>
      <div className="mt-3 text-2xl font-black">{value}</div>
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    pending: "bg-amber-100 text-amber-700",
    processing: "bg-blue-100 text-blue-700",
    completed: "bg-emerald-100 text-emerald-700",
    cancelled: "bg-gray-100 text-gray-700",
    refunded: "bg-purple-100 text-purple-700",
    approved: "bg-emerald-100 text-emerald-700",
    rejected: "bg-red-100 text-red-700",
  };
  return <span className={`mt-1 inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${map[status] ?? "bg-gray-100"}`}>{status}</span>;
}
