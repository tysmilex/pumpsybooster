import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { listProviders, updateProvider, refreshProviderBalance, syncProviderServices, listProviderServicesFor, importProviderServicesAsProducts, importAllProviderServices } from "@/lib/providers/providers.functions";
import { Loader2, RefreshCw, Download, Search, AlertTriangle, CheckCircle2 } from "lucide-react";

export const Route = createFileRoute("/control-panel/providers")({
  ssr: false,
  head: () => ({ meta: [{ title: "Providers · Control Panel" }] }),
  component: ProvidersPage,
});

function ProvidersPage() {
  const list = useServerFn(listProviders);
  const { data, isLoading, refetch } = useQuery({ queryKey: ["providers"], queryFn: () => list({}) });
  const [browse, setBrowse] = useState<string | null>(null);

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Providers</h1>
          <p className="text-sm text-slate-500">Upstream SMM panels — API keys are set as environment secrets.</p>
        </div>
        <button onClick={() => refetch()} className="px-3 py-1.5 text-sm border border-slate-700 rounded hover:bg-slate-800">Refresh</button>
      </header>

      {isLoading ? <div className="text-slate-500 flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</div> : (
        <div className="grid gap-4">
          {(data ?? []).map((p: any) => (
            <ProviderCard key={p.id} p={p} onBrowse={() => setBrowse(p.code)} onChanged={refetch} />
          ))}
        </div>
      )}

      {browse && <BrowseServicesModal code={browse} onClose={() => { setBrowse(null); refetch(); }} />}
    </div>
  );
}

function ProviderCard({ p, onBrowse, onChanged }: { p: any; onBrowse: () => void; onChanged: () => void }) {
  const upd = useServerFn(updateProvider);
  const refresh = useServerFn(refreshProviderBalance);
  const sync = useServerFn(syncProviderServices);
  const importAll = useServerFn(importAllProviderServices);
  const qc = useQueryClient();
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string>("");
  const [threshold, setThreshold] = useState<string>(String(p.low_balance_threshold ?? ""));

  async function run(name: string, fn: () => Promise<any>) {
    setBusy(name); setMsg("");
    try { const r = await fn(); setMsg(typeof r === "object" ? JSON.stringify(r) : String(r)); }
    catch (e: any) { setMsg(`Error: ${e.message}`); }
    finally { setBusy(null); qc.invalidateQueries({ queryKey: ["providers"] }); onChanged(); }
  }

  const low = p.balance != null && p.low_balance_threshold != null && Number(p.balance) < Number(p.low_balance_threshold);

  return (
    <div className="border border-slate-800 bg-slate-900 rounded-lg p-5">
      <div className="flex items-start justify-between mb-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-semibold">{p.name}</h2>
            <code className="text-xs text-slate-500">{p.code}</code>
            {p.api_key_present ? (
              <span className="text-xs text-emerald-400 flex items-center gap-1"><CheckCircle2 className="h-3 w-3" /> {p.api_key_env} set</span>
            ) : (
              <span className="text-xs text-red-400 flex items-center gap-1"><AlertTriangle className="h-3 w-3" /> {p.api_key_env} missing</span>
            )}
          </div>
          <div className="text-xs text-slate-500 mt-1">{p.api_url}</div>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={p.is_active} onChange={(e) => run("toggle", () => upd({ data: { id: p.id, patch: { is_active: e.target.checked } } }))} />
          Active
        </label>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-sm">
        <div><div className="text-xs text-slate-500">Balance</div><div className="font-mono">{p.balance != null ? `${p.balance} ${p.balance_currency ?? ""}` : "—"}</div></div>
        <div><div className="text-xs text-slate-500">Updated</div><div>{p.balance_updated_at ? new Date(p.balance_updated_at).toLocaleString() : "—"}</div></div>
        <div><div className="text-xs text-slate-500">Services synced</div><div>{p.service_count}</div></div>
        <div><div className="text-xs text-slate-500">Products mapped</div><div>{p.product_count}</div></div>
      </div>

      {low && <div className="mt-3 text-xs text-amber-400 flex items-center gap-1"><AlertTriangle className="h-3 w-3" /> Balance below threshold — top up.</div>}
      {p.last_error && <div className="mt-2 text-xs text-red-400">Last error: {p.last_error}</div>}

      <div className="flex flex-wrap items-center gap-2 mt-4">
        <button disabled={!!busy || !p.api_key_present} onClick={() => run("bal", () => refresh({ data: { code: p.code } }))}
          className="px-3 py-1.5 text-sm border border-slate-700 rounded hover:bg-slate-800 disabled:opacity-40 flex items-center gap-1">
          {busy === "bal" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />} Refresh balance
        </button>
        <button disabled={!!busy || !p.api_key_present} onClick={() => run("sync", () => sync({ data: { code: p.code } }))}
          className="px-3 py-1.5 text-sm border border-slate-700 rounded hover:bg-slate-800 disabled:opacity-40 flex items-center gap-1">
          {busy === "sync" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />} Sync services
        </button>
        <button disabled={!!busy} onClick={() => run("importall", () => importAll({ data: { code: p.code, activate: true } }))}
          className="px-3 py-1.5 text-sm border border-emerald-700 text-emerald-300 rounded hover:bg-slate-800 disabled:opacity-40 flex items-center gap-1">
          {busy === "importall" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />} Import all as products
        </button>
        <button disabled={!p.api_key_present} onClick={onBrowse}
          className="px-3 py-1.5 text-sm border border-slate-700 rounded hover:bg-slate-800 disabled:opacity-40">
          Browse / import services
        </button>
        <div className="flex items-center gap-1 ml-auto">
          <label className="text-xs text-slate-500">Low-balance alert &lt;</label>
          <input value={threshold} onChange={(e) => setThreshold(e.target.value)}
            onBlur={() => run("thr", () => upd({ data: { id: p.id, patch: { low_balance_threshold: Number(threshold) || 0 } } }))}
            className="w-20 bg-slate-950 border border-slate-800 rounded px-2 py-1 text-sm" />
        </div>
      </div>

      {msg && <div className="mt-3 text-xs text-slate-400 font-mono break-all">{msg}</div>}
    </div>
  );
}

function BrowseServicesModal({ code, onClose }: { code: string; onClose: () => void }) {
  const list = useServerFn(listProviderServicesFor);
  const importFn = useServerFn(importProviderServicesAsProducts);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [markup, setMarkup] = useState("0.20");
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["provider-services", code, search],
    queryFn: () => list({ data: { code, search: search || undefined, limit: 200 } }),
  });
  const mut = useMutation({
    mutationFn: () => importFn({ data: { code, serviceIds: Array.from(selected), markupPercent: Number(markup), activate: true } }),
    onSuccess: () => { qc.invalidateQueries(); onClose(); },
  });

  function toggle(id: string) {
    const s = new Set(selected);
    if (s.has(id)) s.delete(id); else s.add(id);
    setSelected(s);
  }

  return (
    <div className="fixed inset-0 bg-black/60 z-50 grid place-items-center p-4" onClick={onClose}>
      <div className="bg-slate-900 border border-slate-800 rounded-lg w-full max-w-4xl max-h-[85vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <h3 className="font-semibold">Import services from {code}</h3>
          <button onClick={onClose} className="text-slate-500 hover:text-slate-200">✕</button>
        </div>
        <div className="p-4 border-b border-slate-800 flex items-center gap-3">
          <div className="flex-1 relative">
            <Search className="absolute left-2 top-2.5 h-4 w-4 text-slate-500" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search services…"
              className="w-full bg-slate-950 border border-slate-800 rounded pl-8 pr-3 py-2 text-sm" />
          </div>
          <div className="flex items-center gap-1 text-sm">
            <span className="text-slate-500">Markup</span>
            <input value={markup} onChange={(e) => setMarkup(e.target.value)} className="w-16 bg-slate-950 border border-slate-800 rounded px-2 py-1" />
            <span className="text-slate-500">= {(Number(markup) * 100).toFixed(0)}%</span>
          </div>
          <button disabled={selected.size === 0 || mut.isPending} onClick={() => mut.mutate()}
            className="px-3 py-1.5 text-sm bg-emerald-600 rounded hover:bg-emerald-500 disabled:opacity-40 flex items-center gap-1">
            {mut.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Import {selected.size} selected
          </button>
        </div>
        <div className="overflow-auto flex-1">
          {isLoading ? <div className="p-6 text-slate-500 flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</div> :
            <table className="w-full text-sm">
              <thead className="bg-slate-950 sticky top-0">
                <tr className="text-left text-xs text-slate-500">
                  <th className="p-2 w-8"></th><th className="p-2">Code</th><th className="p-2">Name</th><th className="p-2">Platform</th>
                  <th className="p-2 text-right">Cost/1k</th><th className="p-2 text-right">Min</th><th className="p-2 text-right">Max</th>
                </tr>
              </thead>
              <tbody>
                {(data?.rows ?? []).map((r: any) => (
                  <tr key={r.id} className="border-t border-slate-800 hover:bg-slate-800/40">
                    <td className="p-2"><input type="checkbox" checked={selected.has(r.service_id)} onChange={() => toggle(r.service_id)} /></td>
                    <td className="p-2 font-mono text-xs">{r.service_id}</td>
                    <td className="p-2">{r.name}</td>
                    <td className="p-2 text-slate-400">{r.platform}</td>
                    <td className="p-2 text-right font-mono">{r.cost_per_1k}</td>
                    <td className="p-2 text-right">{r.min_order}</td>
                    <td className="p-2 text-right">{r.max_order}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          }
        </div>
      </div>
    </div>
  );
}
