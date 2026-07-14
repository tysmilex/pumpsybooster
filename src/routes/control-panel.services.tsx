import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  listProducts, updateProduct, getMarkup, updateMarkup,
  wipeCatalog, importLiveCatalog, previewProviderPayload,
} from "@/lib/catalog/catalog.functions";
import { useMemo, useState } from "react";
import { Loader2, Search, RefreshCw, Trash2, Eye } from "lucide-react";
import { toast } from "sonner";
import { ProviderBadge } from "@/components/ProviderBadge";

export const Route = createFileRoute("/control-panel/services")({
  head: () => ({ meta: [{ title: "Services — Admin" }, { name: "robots", content: "noindex" }] }),
  component: ServicesPage,
});

const REFILL_OPTIONS = [
  "No Refill", "20-Day Refill", "30-Day Refill", "60-Day Refill", "90-Day Refill",
  "Lifetime Refill", "Lifetime Guarantee", "Non-Drop", "AR", "AR30", "AR60",
];

function ServicesPage() {
  const qc = useQueryClient();
  const listFn = useServerFn(listProducts);
  const updateFn = useServerFn(updateProduct);
  const markupFn = useServerFn(getMarkup);
  const setMarkupFn = useServerFn(updateMarkup);
  const wipeFn = useServerFn(wipeCatalog);
  const importFn = useServerFn(importLiveCatalog);
  const previewFn = useServerFn(previewProviderPayload);

  const products = useQuery({ queryKey: ["admin-products"], queryFn: () => listFn({ data: { includeInactive: true } }) });
  const markup = useQuery({ queryKey: ["admin-markup"], queryFn: () => markupFn({}) });

  const [search, setSearch] = useState("");
  const [markupInput, setMarkupInput] = useState("");
  const [previewResult, setPreviewResult] = useState<any>(null);

  const filtered = useMemo(() => {
    const rows = products.data?.products ?? [];
    if (!search.trim()) return rows;
    const q = search.toLowerCase();
    return rows.filter((p: any) =>
      p.display_name?.toLowerCase().includes(q) ||
      p.platform?.toLowerCase().includes(q) ||
      p.category?.toLowerCase().includes(q) ||
      String(p.provider_service_id).includes(q),
    );
  }, [products.data, search]);

  const updateMut = useMutation({
    mutationFn: (args: any) => updateFn({ data: args }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-products"] }),
    onError: (e: any) => toast.error(e.message),
  });

  const setMarkupMut = useMutation({
    mutationFn: (pct: number) => setMarkupFn({ data: { markup_percent: pct } }),
    onSuccess: () => { toast.success("Markup updated"); qc.invalidateQueries({ queryKey: ["admin-markup"] }); qc.invalidateQueries({ queryKey: ["admin-products"] }); },
    onError: (e: any) => toast.error(e.message),
  });

  const wipeMut = useMutation({
    mutationFn: () => wipeFn({}),
    onSuccess: () => { toast.success("Catalog cleared"); qc.invalidateQueries({ queryKey: ["admin-products"] }); },
    onError: (e: any) => toast.error(e.message),
  });

  const importMut = useMutation({
    mutationFn: () => importFn({}),
    onSuccess: (r: any) => {
      toast.success(`Imported ${r.imported} of ${r.totalSeed} (${r.missing.length} missing on live)`);
      if (r.missing.length) console.warn("Missing from live TheKclaut:", r.missing);
      qc.invalidateQueries({ queryKey: ["admin-products"] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  const previewMut = useMutation({
    mutationFn: (productId: string) => previewFn({ data: { productId, quantity: 100 } }),
    onSuccess: (r) => setPreviewResult(r),
    onError: (e: any) => toast.error(e.message),
  });

  const globalMarkup = markup.data?.markup_percent ?? 0.2;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-2xl font-semibold">Services</h1>
        <div className="flex gap-2">
          <button onClick={() => { if (confirm("Wipe all products & provider_services? (Blocked if any orders exist.)")) wipeMut.mutate(); }}
            disabled={wipeMut.isPending}
            className="inline-flex items-center gap-2 px-3 py-1.5 bg-red-900/40 hover:bg-red-900/60 border border-red-800 rounded-md text-sm text-red-200">
            {wipeMut.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />} Wipe catalog
          </button>
          <button onClick={() => importMut.mutate()} disabled={importMut.isPending}
            className="inline-flex items-center gap-2 px-3 py-1.5 bg-emerald-800 hover:bg-emerald-700 rounded-md text-sm">
            {importMut.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />} Import live catalog (291)
          </button>
        </div>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-lg p-3 flex flex-wrap gap-3 items-center">
        <div className="text-sm text-slate-400">Global markup: <span className="text-emerald-400 font-semibold">{(globalMarkup * 100).toFixed(1)}%</span></div>
        <input value={markupInput} onChange={(e) => setMarkupInput(e.target.value)}
          type="number" step="0.1" placeholder="e.g. 20 for 20%"
          className="w-32 px-2 py-1 bg-slate-950 border border-slate-800 rounded text-sm" />
        <button disabled={!markupInput || setMarkupMut.isPending}
          onClick={() => setMarkupMut.mutate(Number(markupInput) / 100)}
          className="px-3 py-1 bg-slate-100 text-slate-900 rounded text-sm font-medium disabled:opacity-50">Update</button>

        <div className="flex-1 min-w-[240px] relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
          <input value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder={`Search ${products.data?.products.length ?? 0} products…`}
            className="w-full pl-9 pr-3 py-2 bg-slate-950 border border-slate-800 rounded text-sm" />
        </div>
      </div>

      {previewResult && (
        <div className="bg-slate-900 border border-emerald-800 rounded-lg p-4">
          <div className="flex items-center justify-between mb-2">
            <div className="text-sm font-semibold">Provider payload preview — <span className="text-emerald-400">{previewResult.product.display_name}</span></div>
            <button onClick={() => setPreviewResult(null)} className="text-xs text-slate-400 hover:text-white">Close</button>
          </div>
          <div className="text-xs text-slate-400 mb-2">POST {previewResult.endpoint} · {previewResult.contentType}</div>
          <pre className="text-xs bg-slate-950 border border-slate-800 rounded p-3 overflow-auto">{JSON.stringify(previewResult.payload, null, 2)}</pre>
        </div>
      )}

      <div className="bg-slate-900 border border-slate-800 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-950/60 text-xs uppercase text-slate-500">
              <tr>
                {["Provider", "Platform", "Category", "Code", "Service Name", "Cost/1k (₦)", "Price/1k (₦)", "Refill Status", "Active", ""].map((h) =>
                  <th key={h} className="text-left px-3 py-2 whitespace-nowrap">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {products.isLoading && <tr><td colSpan={10} className="p-6 text-center text-slate-500"><Loader2 className="inline h-4 w-4 animate-spin" /></td></tr>}
              {!products.isLoading && filtered.length === 0 && <tr><td colSpan={10} className="p-6 text-center text-slate-500">No products. Click "Import live catalog" to load 291 items.</td></tr>}
              {filtered.map((p: any) => {
                const cost = Number(p.cost_per_1k ?? 0);
                const globalPrice = cost * (1 + globalMarkup);
                const effectivePrice = p.price_override_per_1k != null ? Number(p.price_override_per_1k) : globalPrice;
                const hasOverride = p.price_override_per_1k != null;
                return (
                  <tr key={p.id} className="border-t border-slate-800 hover:bg-slate-950/40 align-top">
                    <td className="px-3 py-2 whitespace-nowrap"><ProviderBadge provider={p.provider} /></td>
                    <td className="px-3 py-2 text-slate-400 whitespace-nowrap">{p.platform}</td>
                    <td className="px-3 py-2 text-slate-400 text-xs">{p.category ?? "—"}</td>
                    <td className="px-3 py-2 font-mono text-xs text-slate-500">{p.provider_service_id}</td>
                    <td className="px-3 py-2 min-w-[280px]">
                      <input defaultValue={p.display_name}
                        onBlur={(e) => { if (e.target.value !== p.display_name) updateMut.mutate({ id: p.id, patch: { display_name: e.target.value } }); }}
                        className="w-full px-2 py-1 bg-slate-950 border border-slate-800 rounded text-sm" />
                    </td>
                    <td className="px-3 py-2 text-right text-amber-400 whitespace-nowrap">₦{cost.toFixed(2)}</td>
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-1">
                        <input
                          key={`${p.id}-${p.price_override_per_1k ?? "auto"}`}
                          defaultValue={effectivePrice.toFixed(2)}
                          type="number" step="0.01"
                          onBlur={(e) => {
                            const v = Number(e.target.value);
                            if (!Number.isFinite(v)) return;
                            if (hasOverride && Math.abs(v - Number(p.price_override_per_1k)) < 0.001) return;
                            if (!hasOverride && Math.abs(v - globalPrice) < 0.001) return;
                            updateMut.mutate({ id: p.id, patch: { price_override_per_1k: v } });
                          }}
                          className={`w-24 px-2 py-1 bg-slate-950 border rounded text-sm text-right ${hasOverride ? "border-emerald-700 text-emerald-300" : "border-slate-800"}`}
                        />
                        {hasOverride && (
                          <button title="Reset to global markup"
                            onClick={() => updateMut.mutate({ id: p.id, patch: { price_override_per_1k: null } })}
                            className="text-[10px] text-slate-400 hover:text-white underline">reset</button>
                        )}
                      </div>
                      <div className="text-[10px] text-slate-500 mt-0.5">
                        {hasOverride ? "override" : `auto @ ${(globalMarkup * 100).toFixed(0)}%`}
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      <select defaultValue={p.refill_status ?? ""}
                        onChange={(e) => updateMut.mutate({ id: p.id, patch: { refill_status: e.target.value || null } })}
                        className="px-2 py-1 bg-slate-950 border border-slate-800 rounded text-xs">
                        <option value="">—</option>
                        {REFILL_OPTIONS.map((r) => <option key={r} value={r}>{r}</option>)}
                        {p.refill_status && !REFILL_OPTIONS.includes(p.refill_status) && <option value={p.refill_status}>{p.refill_status}</option>}
                      </select>
                    </td>
                    <td className="px-3 py-2">
                      <button onClick={() => updateMut.mutate({ id: p.id, patch: { is_active: !p.is_active } })}
                        className={`px-2 py-0.5 text-xs rounded ${p.is_active ? "bg-emerald-950 text-emerald-300" : "bg-slate-800 text-slate-400"}`}>
                        {p.is_active ? "ON" : "OFF"}
                      </button>
                    </td>
                    <td className="px-3 py-2">
                      <button onClick={() => previewMut.mutate(p.id)}
                        title="Preview provider payload"
                        className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-emerald-300">
                        <Eye className="h-3 w-3" /> preview
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      <div className="text-xs text-slate-500">Editing price sets a per-product override. Reset clears it and the product falls back to the global markup.</div>
    </div>
  );
}
