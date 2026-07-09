import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listAllServicesAdmin, updateServicePrice, bulkMarkupCategory, resyncCatalog } from "@/lib/admin/admin.functions";
import { useState, useMemo } from "react";
import { Loader2, RefreshCw, AlertCircle } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/control-panel/services")({
  head: () => ({ meta: [{ title: "Services — Admin" }, { name: "robots", content: "noindex" }] }),
  component: ServicesPage,
});

function ServicesPage() {
  const listFn = useServerFn(listAllServicesAdmin);
  const updateFn = useServerFn(updateServicePrice);
  const bulkFn = useServerFn(bulkMarkupCategory);
  const resyncFn = useServerFn(resyncCatalog);
  const { data, isLoading, refetch } = useQuery({ queryKey: ["admin-services"], queryFn: () => listFn({}) });
  const [filter, setFilter] = useState("");
  const [platform, setPlatform] = useState("");
  const [bulkPct, setBulkPct] = useState("");

  const platforms = useMemo(() => [...new Set((data?.services ?? []).map((s: any) => s.platform))], [data]);

  const updateMut = useMutation({
    mutationFn: (args: any) => updateFn({ data: args }),
    onSuccess: () => { toast.success("Updated"); refetch(); },
    onError: (e: any) => toast.error(e.message),
  });

  const bulkMut = useMutation({
    mutationFn: () => bulkFn({ data: { platform, markupPct: Number(bulkPct) } }),
    onSuccess: (r: any) => { toast.success(`Updated ${r.updated} services`); setBulkPct(""); refetch(); },
    onError: (e: any) => toast.error(e.message),
  });

  const resyncMut = useMutation({
    mutationFn: () => resyncFn({}),
    onSuccess: (r: any) => { toast.success(`Synced ${r.total} services (${r.priceChanged} price changes)`); refetch(); },
    onError: (e: any) => toast.error(e.message),
  });

  const fx = Number(data?.settings?.fx_rate_ngn_per_usd ?? 1500);
  const filtered = (data?.services ?? []).filter((s: any) =>
    (!platform || s.platform === platform) &&
    (!filter || s.name.toLowerCase().includes(filter.toLowerCase()))
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Services</h1>
        <button onClick={() => resyncMut.mutate()} disabled={resyncMut.isPending} className="inline-flex items-center gap-2 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 rounded-md text-sm">
          {resyncMut.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />} Resync catalog
        </button>
      </div>

      <div className="flex flex-wrap gap-2 items-center bg-slate-900 border border-slate-800 rounded-lg p-3">
        <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Search…" className="px-3 py-2 bg-slate-950 border border-slate-800 rounded text-sm flex-1 min-w-[200px]" />
        <select value={platform} onChange={(e) => setPlatform(e.target.value)} className="px-3 py-2 bg-slate-950 border border-slate-800 rounded text-sm">
          <option value="">All platforms</option>
          {platforms.map((p: any) => <option key={p} value={p}>{p}</option>)}
        </select>
        {platform && (
          <>
            <input value={bulkPct} onChange={(e) => setBulkPct(e.target.value)} type="number" placeholder="Markup %" className="w-24 px-3 py-2 bg-slate-950 border border-slate-800 rounded text-sm" />
            <button disabled={!bulkPct || bulkMut.isPending} onClick={() => bulkMut.mutate()} className="px-3 py-2 bg-slate-100 text-slate-900 rounded text-sm font-medium disabled:opacity-50">Apply to {platform}</button>
          </>
        )}
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-950/50 text-xs uppercase text-slate-500">
              <tr>{["Platform", "Service", "Provider ID", "Cost/1k (₦)", "My Price/1k (₦)", "Margin", "Min", "Max", "Active"].map((h) => <th key={h} className="text-left px-3 py-2">{h}</th>)}</tr>
            </thead>
            <tbody>
              {isLoading && <tr><td colSpan={9} className="p-6 text-center text-slate-500"><Loader2 className="inline h-4 w-4 animate-spin" /></td></tr>}
              {filtered.map((s: any) => {
                const costNgn = Number(s.provider_price_usd ?? 0) * 1000 * fx / 1000;
                const priceNgn = Number(s.price_per_unit) * 1000;
                const margin = priceNgn > 0 ? ((priceNgn - costNgn) / priceNgn) * 100 : 0;
                const priceChanged = s.previous_provider_price_usd != null;
                return (
                  <tr key={s.id} className="border-t border-slate-800 hover:bg-slate-950/40">
                    <td className="px-3 py-2 text-slate-400">{s.platform}</td>
                    <td className="px-3 py-2 text-slate-200 max-w-[260px] truncate">{s.name}</td>
                    <td className="px-3 py-2 text-xs text-slate-500 font-mono">{s.provider_service_id ?? "—"}</td>
                    <td className="px-3 py-2 text-right text-amber-400 flex items-center justify-end gap-1">
                      {priceChanged && <AlertCircle className="h-3 w-3 text-red-400" />}
                      ₦{costNgn.toFixed(2)}
                    </td>
                    <td className="px-3 py-2">
                      <input
                        defaultValue={priceNgn.toFixed(2)}
                        type="number"
                        step="0.01"
                        onBlur={(e) => {
                          const v = Number(e.target.value) / 1000;
                          if (v !== Number(s.price_per_unit)) updateMut.mutate({ serviceId: s.id, pricePerUnit: v });
                        }}
                        className="w-28 px-2 py-1 bg-slate-950 border border-slate-800 rounded text-sm text-right"
                      />
                    </td>
                    <td className={`px-3 py-2 text-right text-xs ${margin >= 0 ? "text-emerald-400" : "text-red-400"}`}>{margin.toFixed(1)}%</td>
                    <td className="px-3 py-2 text-right text-xs text-slate-500">{s.min_quantity}</td>
                    <td className="px-3 py-2 text-right text-xs text-slate-500">{s.max_quantity}</td>
                    <td className="px-3 py-2">
                      <button onClick={() => updateMut.mutate({ serviceId: s.id, pricePerUnit: Number(s.price_per_unit), isActive: !s.is_active })} className={`px-2 py-0.5 text-xs rounded ${s.is_active ? "bg-emerald-950 text-emerald-300" : "bg-slate-800 text-slate-400"}`}>{s.is_active ? "ON" : "OFF"}</button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      <div className="text-xs text-slate-500">FX rate used: ₦{fx.toFixed(2)}/USD · Red icon = provider price changed since last sync.</div>
    </div>
  );
}
