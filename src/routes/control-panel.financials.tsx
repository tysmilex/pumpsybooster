import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getFinancials } from "@/lib/admin/admin.functions";
import { useState } from "react";
import { Loader2, Download } from "lucide-react";

export const Route = createFileRoute("/control-panel/financials")({
  head: () => ({ meta: [{ title: "Financials — Admin" }, { name: "robots", content: "noindex" }] }),
  component: FinancialsPage,
});

const money = (n: any) => `₦${Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}`;

function csvDownload(name: string, rows: any[]) {
  if (rows.length === 0) return;
  const headers = Object.keys(rows[0]);
  const csv = [headers.join(","), ...rows.map((r) => headers.map((h) => JSON.stringify(r[h] ?? "")).join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = `${name}.csv`; a.click();
  URL.revokeObjectURL(url);
}

function FinancialsPage() {
  const fn = useServerFn(getFinancials);
  const today = new Date().toISOString().slice(0, 10);
  const monthAgo = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
  const [from, setFrom] = useState(monthAgo);
  const [to, setTo] = useState(today);
  const { data, isLoading } = useQuery({
    queryKey: ["admin-financials", from, to],
    queryFn: () => fn({ data: { from: new Date(from).toISOString(), to: new Date(to + "T23:59:59").toISOString() } }),
  });

  if (isLoading || !data) return <div className="flex items-center gap-2 text-slate-400"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</div>;
  const profitChange = data.prevProfit === 0 ? 0 : ((data.profit - data.prevProfit) / Math.abs(data.prevProfit)) * 100;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h1 className="text-2xl font-semibold">Financials</h1>
        <div className="flex items-center gap-2">
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="bg-slate-900 border border-slate-800 rounded px-2 py-1 text-sm" />
          <span className="text-slate-500">→</span>
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="bg-slate-900 border border-slate-800 rounded px-2 py-1 text-sm" />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Kpi label="Revenue" value={money(data.revenue)} />
        <Kpi label="Cost" value={money(data.cost)} tone="amber" />
        <Kpi label="Profit" value={money(data.profit)} tone={data.profit >= 0 ? "green" : "red"} sub={`${profitChange >= 0 ? "+" : ""}${profitChange.toFixed(1)}% vs prev period`} />
        <Kpi label="Margin" value={`${data.margin.toFixed(1)}%`} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-lg p-5">
          <div className="text-sm font-medium mb-3">Revenue by payment method (approved fundings)</div>
          {Object.keys(data.byPaymentMethod).length === 0 && <div className="text-sm text-slate-500">No funding in range</div>}
          {Object.entries(data.byPaymentMethod).map(([m, v]: any) => (
            <div key={m} className="flex justify-between text-sm py-1 border-b border-slate-800">
              <span className="text-slate-400 capitalize">{m}</span><span>{money(v)}</span>
            </div>
          ))}
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-lg p-5">
          <div className="text-sm font-medium mb-3">Cost by category</div>
          {Object.keys(data.byCategory).length === 0 && <div className="text-sm text-slate-500">No orders in range</div>}
          {Object.entries(data.byCategory).map(([p, v]: any) => (
            <div key={p} className="flex justify-between text-sm py-1 border-b border-slate-800">
              <span className="text-slate-400">{p}</span>
              <span className="text-amber-400">{money(v.cost)}</span>
              <span className="text-emerald-400">{money(v.revenue - v.cost)}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-lg">
        <div className="flex items-center justify-between p-4 border-b border-slate-800">
          <div className="text-sm font-medium">Transactions ledger ({data.transactions.length})</div>
          <button onClick={() => csvDownload("transactions", data.transactions)} className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 rounded text-xs"><Download className="h-3 w-3" /> Export CSV</button>
        </div>
        <div className="overflow-x-auto max-h-96">
          <table className="w-full text-sm">
            <thead className="bg-slate-950/50 text-xs uppercase text-slate-500 sticky top-0">
              <tr>{["Date", "Type", "Amount", "Description"].map((h) => <th key={h} className="text-left px-3 py-2">{h}</th>)}</tr>
            </thead>
            <tbody>
              {data.transactions.slice(0, 500).map((t: any) => (
                <tr key={t.id} className="border-t border-slate-800">
                  <td className="px-3 py-2 text-xs text-slate-500">{new Date(t.created_at).toLocaleString()}</td>
                  <td className="px-3 py-2"><span className={`text-xs px-2 py-0.5 rounded ${t.type === "credit" ? "bg-emerald-950 text-emerald-300" : "bg-red-950 text-red-300"}`}>{t.type}</span></td>
                  <td className="px-3 py-2 text-right">{money(t.amount)}</td>
                  <td className="px-3 py-2 text-slate-400">{t.description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {data.webhookEvents.length > 0 && (
        <div className="bg-slate-900 border border-slate-800 rounded-lg">
          <div className="flex items-center justify-between p-4 border-b border-slate-800">
            <div className="text-sm font-medium">Webhook events ({data.webhookEvents.length})</div>
            <button onClick={() => csvDownload("webhook_events", data.webhookEvents)} className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 rounded text-xs"><Download className="h-3 w-3" /> Export CSV</button>
          </div>
          <div className="overflow-x-auto max-h-64">
            <table className="w-full text-sm">
              <thead className="bg-slate-950/50 text-xs uppercase text-slate-500 sticky top-0">
                <tr>{["Date", "Provider", "Reference", "Status", "Reconciled"].map((h) => <th key={h} className="text-left px-3 py-2">{h}</th>)}</tr>
              </thead>
              <tbody>
                {data.webhookEvents.map((w: any) => (
                  <tr key={w.id} className={`border-t border-slate-800 ${w.status === "failed" ? "bg-red-950/20" : ""}`}>
                    <td className="px-3 py-2 text-xs text-slate-500">{new Date(w.created_at).toLocaleString()}</td>
                    <td className="px-3 py-2">{w.provider}</td>
                    <td className="px-3 py-2 text-xs font-mono">{w.reference}</td>
                    <td className="px-3 py-2">{w.status}</td>
                    <td className="px-3 py-2">{w.reconciled ? "✓" : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

function Kpi({ label, value, tone, sub }: { label: string; value: string; tone?: "amber" | "green" | "red"; sub?: string }) {
  const color = tone === "amber" ? "text-amber-400" : tone === "green" ? "text-emerald-400" : tone === "red" ? "text-red-400" : "text-slate-100";
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-lg p-5">
      <div className="text-xs uppercase text-slate-500">{label}</div>
      <div className={`text-2xl font-semibold mt-2 ${color}`}>{value}</div>
      {sub && <div className="text-xs text-slate-500 mt-1">{sub}</div>}
    </div>
  );
}
