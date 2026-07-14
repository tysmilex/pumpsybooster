import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getDashboardStats, refreshProviderBalance } from "@/lib/admin/admin.functions";
import { listProviders, refreshProviderBalance as refreshOne } from "@/lib/providers/providers.functions";
import { RefreshCw, TrendingUp, TrendingDown, DollarSign, Users, ShoppingCart, AlertTriangle, Loader2 } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { toast } from "sonner";
import { ProviderBadge } from "@/components/ProviderBadge";

export const Route = createFileRoute("/control-panel/")({
  head: () => ({ meta: [{ title: "Admin Dashboard" }, { name: "robots", content: "noindex" }] }),
  component: AdminDashboard,
});

const money = (n: number) => `₦${Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function AdminDashboard() {
  const stats = useServerFn(getDashboardStats);
  const refresh = useServerFn(refreshProviderBalance);
  const { data, refetch, isLoading } = useQuery({ queryKey: ["admin-stats"], queryFn: () => stats({}) });

  const refreshMut = useMutation({
    mutationFn: () => refresh({}),
    onSuccess: () => { toast.success("Provider balance refreshed"); refetch(); },
    onError: (e: any) => toast.error(e.message),
  });

  if (isLoading || !data) return <div className="flex items-center gap-2 text-slate-400"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</div>;

  const { totals, statusBreakdown, topByRevenue, topByVolume, newUsers, series, balance, settings } = data;
  const lowBalance = balance && Number(balance.balance_ngn ?? 0) < Number(settings?.low_balance_threshold_ngn ?? 5000);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Dashboard</h1>
        <button onClick={() => refreshMut.mutate()} disabled={refreshMut.isPending} className="inline-flex items-center gap-2 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 rounded-md text-sm">
          {refreshMut.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />} Refresh provider balance
        </button>
      </div>

      {lowBalance && (
        <div className="flex items-start gap-3 p-4 bg-amber-950/40 border border-amber-800/60 rounded-lg">
          <AlertTriangle className="h-5 w-5 text-amber-500 mt-0.5" />
          <div>
            <div className="font-medium text-amber-200">Provider balance is low</div>
            <div className="text-sm text-amber-300/80">TheKclaut balance {money(Number(balance!.balance_ngn ?? 0))} is below your threshold ({money(Number(settings?.low_balance_threshold_ngn ?? 0))}). Top up soon or orders will fail.</div>
          </div>
        </div>
      )}

      <ProvidersRow />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <BalanceCard balance={balance} />
        <SignupsCard newUsers={newUsers} />
        <StatusCard breakdown={statusBreakdown} />
        <TotalOrdersCard totals={totals} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        <PeriodCard label="Today" data={totals.today} />
        <PeriodCard label="This week" data={totals.week} />
        <PeriodCard label="This month" data={totals.month} />
        <PeriodCard label="All time" data={totals.all} />
      </div>

      <Card title="Revenue · Cost · Profit (last 30 days)">
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={series} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
              <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" />
              <XAxis dataKey="date" stroke="#64748b" fontSize={10} tickFormatter={(v) => v.slice(5)} />
              <YAxis stroke="#64748b" fontSize={10} tickFormatter={(v) => `₦${(v / 1000).toFixed(0)}k`} />
              <Tooltip contentStyle={{ background: "#0f172a", border: "1px solid #1e293b", borderRadius: 6 }} formatter={(v: any) => money(Number(v))} />
              <Line type="monotone" dataKey="revenue" stroke="#22c55e" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="cost" stroke="#f59e0b" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="profit" stroke="#3b82f6" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card title="Top services by revenue">
          <TopTable rows={topByRevenue} valueLabel="Revenue" format={money} field="revenue" />
        </Card>
        <Card title="Top services by volume">
          <TopTable rows={topByVolume} valueLabel="Orders" format={(v) => String(v)} field="volume" />
        </Card>
      </div>
    </div>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-lg p-5">
      <div className="text-sm font-medium text-slate-300 mb-3">{title}</div>
      {children}
    </div>
  );
}

function BalanceCard({ balance }: { balance: any }) {
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-lg p-5">
      <div className="text-xs text-slate-500 uppercase tracking-wide">Provider balance</div>
      <div className="text-2xl font-semibold mt-2">{balance ? `$${Number(balance.balance_usd ?? 0).toFixed(2)}` : "—"}</div>
      <div className="text-xs text-slate-500 mt-1">{balance ? money(Number(balance.balance_ngn ?? 0)) : "Never fetched"}</div>
      {balance?.error && <div className="text-xs text-red-400 mt-1">{balance.error}</div>}
    </div>
  );
}

function SignupsCard({ newUsers }: { newUsers: any }) {
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-lg p-5">
      <div className="text-xs text-slate-500 uppercase tracking-wide flex items-center gap-1"><Users className="h-3 w-3" /> Signups</div>
      <div className="text-2xl font-semibold mt-2">{newUsers.all}</div>
      <div className="text-xs text-slate-500 mt-1">+{newUsers.today} today · +{newUsers.week} wk · +{newUsers.month} mo</div>
    </div>
  );
}

function StatusCard({ breakdown }: { breakdown: Record<string, number> }) {
  const entries = Object.entries(breakdown);
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-lg p-5">
      <div className="text-xs text-slate-500 uppercase tracking-wide flex items-center gap-1"><ShoppingCart className="h-3 w-3" /> Orders by status</div>
      <div className="mt-2 space-y-1">
        {entries.length === 0 && <div className="text-sm text-slate-500">No orders yet</div>}
        {entries.map(([k, v]) => (
          <div key={k} className="flex justify-between text-sm">
            <span className="text-slate-400 capitalize">{k}</span>
            <span className="font-medium">{v}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function TotalOrdersCard({ totals }: { totals: any }) {
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-lg p-5">
      <div className="text-xs text-slate-500 uppercase tracking-wide flex items-center gap-1"><DollarSign className="h-3 w-3" /> All-time revenue</div>
      <div className="text-2xl font-semibold mt-2">{money(totals.all.revenue)}</div>
      <div className="text-xs text-slate-500 mt-1">Profit: {money(totals.all.revenue - totals.all.cost)}</div>
    </div>
  );
}

function PeriodCard({ label, data }: { label: string; data: any }) {
  const profit = data.revenue - data.cost;
  const margin = data.revenue > 0 ? (profit / data.revenue) * 100 : 0;
  const positive = profit >= 0;
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-lg p-5">
      <div className="text-xs text-slate-500 uppercase tracking-wide">{label}</div>
      <div className="grid grid-cols-2 gap-x-3 gap-y-1 mt-3 text-sm">
        <div className="text-slate-500">Revenue</div><div className="text-right">{money(data.revenue)}</div>
        <div className="text-slate-500">Cost</div><div className="text-right text-amber-400">{money(data.cost)}</div>
        <div className="text-slate-500">Profit</div>
        <div className={`text-right font-medium flex items-center justify-end gap-1 ${positive ? "text-emerald-400" : "text-red-400"}`}>
          {positive ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
          {money(profit)}
        </div>
        <div className="text-slate-500">Margin</div><div className="text-right text-slate-300">{margin.toFixed(1)}%</div>
        <div className="text-slate-500">Orders</div><div className="text-right">{data.count}</div>
      </div>
    </div>
  );
}

function TopTable({ rows, valueLabel, format, field }: { rows: any[]; valueLabel: string; format: (n: number) => string; field: string }) {
  if (rows.length === 0) return <div className="text-sm text-slate-500">No data</div>;
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="text-xs text-slate-500 uppercase">
          <th className="text-left py-1">Service</th>
          <th className="text-right py-1">{valueLabel}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i} className="border-t border-slate-800">
            <td className="py-2 text-slate-300">{r.name}</td>
            <td className="py-2 text-right">{format(r[field])}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function ProvidersRow() {
  const list = useServerFn(listProviders);
  const refresh = useServerFn(refreshOne);
  const { data, refetch } = useQuery({ queryKey: ["providers-dashboard"], queryFn: () => list({}) });
  const mut = useMutation({
    mutationFn: (code: string) => refresh({ data: { code } }),
    onSuccess: (_r, code) => { toast.success(`${code} balance refreshed`); refetch(); },
    onError: (e: any) => toast.error(e.message),
  });
  const rows = data ?? [];
  if (rows.length === 0) return null;
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {rows.map((p: any) => {
        const low = Number(p.balance ?? 0) < Number(p.low_balance_threshold ?? 0);
        return (
          <div key={p.code} className="bg-slate-900 border border-slate-800 rounded-lg p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ProviderBadge provider={p.code} />
                <span className={`text-xs px-2 py-0.5 rounded ${p.is_active ? "bg-emerald-950 text-emerald-300" : "bg-slate-800 text-slate-400"}`}>{p.is_active ? "active" : "disabled"}</span>
                {!p.api_key_present && <span className="text-xs px-2 py-0.5 rounded bg-red-950 text-red-300">no API key</span>}
              </div>
              <button onClick={() => mut.mutate(p.code)} disabled={mut.isPending && mut.variables === p.code}
                className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-slate-100">
                {mut.isPending && mut.variables === p.code ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />} refresh
              </button>
            </div>
            <div className="mt-3 text-2xl font-semibold">
              {Number(p.balance ?? 0).toFixed(2)} <span className="text-sm text-slate-500">{p.balance_currency || ""}</span>
            </div>
            <div className="text-xs text-slate-500 mt-1">
              {p.service_count ?? 0} services synced · {p.product_count ?? 0} products mapped
            </div>
            {low && <div className="text-xs text-amber-400 mt-1 flex items-center gap-1"><AlertTriangle className="h-3 w-3" /> Below low-balance threshold ({Number(p.low_balance_threshold ?? 0).toFixed(2)})</div>}
            {p.last_error && <div className="text-xs text-red-400 mt-1">{p.last_error}</div>}
          </div>
        );
      })}
    </div>
  );
}

