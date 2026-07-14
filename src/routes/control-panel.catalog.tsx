import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Loader2, RefreshCw, Search, Plus, Trash2, AlertTriangle, Sparkles, Download } from "lucide-react";
import {
  syncProviderCatalog, listProviderServices, listProducts,
  createProduct, updateProduct, deleteProduct,
  getMarkup, updateMarkup, seedProductsFromPriceList,
} from "@/lib/catalog/catalog.functions";
import { syncProviderServices, importProviderServicesAsProducts, listProviders } from "@/lib/providers/providers.functions";
import { ProviderBadge } from "@/components/ProviderBadge";

export const Route = createFileRoute("/control-panel/catalog")({
  head: () => ({ meta: [{ title: "Catalog — Admin" }, { name: "robots", content: "noindex" }] }),
  component: CatalogPage,
});

type Tab = "products" | "services" | "markup";
const NGN = (n: number | null | undefined) => n == null ? "—" : "₦" + Number(n).toLocaleString(undefined, { maximumFractionDigits: 2 });

function CatalogPage() {
  const [tab, setTab] = useState<Tab>("products");
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Catalog</h1>
          <p className="text-sm text-slate-400">Sync the provider catalog, map products to provider services, and set your global markup.</p>
        </div>
      </div>
      <div className="flex gap-1 border-b border-slate-800">
        {(["products","services","markup"] as Tab[]).map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm border-b-2 -mb-px transition ${tab===t ? "border-slate-100 text-slate-100" : "border-transparent text-slate-400 hover:text-slate-200"}`}>
            {t === "products" ? "My Products" : t === "services" ? "Provider Services" : "Markup"}
          </button>
        ))}
      </div>
      {tab === "products" && <ProductsTab />}
      {tab === "services" && <ProviderServicesTab />}
      {tab === "markup" && <MarkupTab />}
    </div>
  );
}

/* ---------------- Markup tab ---------------- */
function MarkupTab() {
  const get = useServerFn(getMarkup);
  const upd = useServerFn(updateMarkup);
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["markup"], queryFn: () => get({}) });
  const [percent, setPercent] = useState<string>("");
  useMemo(() => { if (data && percent === "") setPercent(String(Math.round(Number(data.markup_percent) * 100))); }, [data]);
  const mut = useMutation({
    mutationFn: (n: number) => upd({ data: { markup_percent: n } }),
    onSuccess: () => { toast.success("Markup updated"); qc.invalidateQueries({ queryKey: ["markup"] }); qc.invalidateQueries({ queryKey: ["products"] }); },
    onError: (e: any) => toast.error(e.message),
  });
  if (isLoading) return <Spinner />;
  return (
    <div className="max-w-lg bg-slate-900 border border-slate-800 rounded-lg p-5 space-y-3">
      <div className="text-sm font-medium">Global markup</div>
      <p className="text-xs text-slate-400">Selling price = provider cost × (1 + markup). Changes reprice every product instantly.</p>
      <div className="flex items-center gap-2">
        <input type="number" min={0} max={1000} step={1} value={percent} onChange={(e) => setPercent(e.target.value)}
          className="w-32 px-3 py-2 bg-slate-950 border border-slate-800 rounded text-sm" />
        <span className="text-slate-500 text-sm">%</span>
        <button disabled={mut.isPending} onClick={() => mut.mutate(Number(percent) / 100)}
          className="ml-3 px-4 py-2 bg-slate-100 text-slate-900 rounded text-sm font-medium disabled:opacity-50">Save</button>
      </div>
      <div className="text-xs text-slate-500">Current: {Math.round(Number(data?.markup_percent ?? 0) * 100)}%</div>
    </div>
  );
}

/* ---------------- Provider services tab ---------------- */
function ProviderServicesTab() {
  const syncOne = useServerFn(syncProviderServices);
  const list = useServerFn(listProviderServices);
  const listProv = useServerFn(listProviders);
  const importAsProduct = useServerFn(importProviderServicesAsProducts);
  const [search, setSearch] = useState("");
  const [platform, setPlatform] = useState("");
  const [provider, setProvider] = useState("");
  const qc = useQueryClient();

  const provs = useQuery({ queryKey: ["providers-list-catalog"], queryFn: () => listProv({}) });
  const { data, isLoading, isFetching } = useQuery({
    queryKey: ["provider_services", search, platform, provider],
    queryFn: () => list({ data: { search: search || undefined, platform: platform || undefined, provider: provider || undefined, limit: 200 } }),
  });

  const syncMut = useMutation({
    mutationFn: (code: string) => syncOne({ data: { code } }),
    onSuccess: (r: any, code) => { toast.success(`${code}: synced ${r.upserted} services (${r.stale} stale)`); qc.invalidateQueries({ queryKey: ["provider_services"] }); qc.invalidateQueries({ queryKey: ["products"] }); qc.invalidateQueries({ queryKey: ["providers-list-catalog"] }); },
    onError: (e: any) => toast.error(e.message),
  });

  const importMut = useMutation({
    mutationFn: (row: any) => importAsProduct({ data: { code: row.provider, serviceIds: [String(row.service_id)], activate: true } }),
    onSuccess: (r: any) => { toast.success(`Imported ${r.imported} product${r.imported === 1 ? "" : "s"}`); qc.invalidateQueries({ queryKey: ["products"] }); qc.invalidateQueries({ queryKey: ["providers-list-catalog"] }); },
    onError: (e: any) => toast.error(e.message),
  });

  const platforms = useMemo(() => Array.from(new Set((data?.rows ?? []).map((r: any) => r.platform))).filter(Boolean) as string[], [data]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search className="h-4 w-4 text-slate-500 absolute left-2.5 top-2.5" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search service name…"
            className="pl-8 pr-3 py-2 bg-slate-900 border border-slate-800 rounded text-sm w-64" />
        </div>
        <select value={provider} onChange={(e) => setProvider(e.target.value)}
          className="px-3 py-2 bg-slate-900 border border-slate-800 rounded text-sm">
          <option value="">All providers</option>
          {(provs.data ?? []).map((p: any) => (
            <option key={p.code} value={p.code}>{p.name} ({p.service_count ?? 0})</option>
          ))}
        </select>
        <select value={platform} onChange={(e) => setPlatform(e.target.value)}
          className="px-3 py-2 bg-slate-900 border border-slate-800 rounded text-sm">
          <option value="">All platforms</option>
          {platforms.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
        <div className="text-xs text-slate-500 ml-2">{data?.count ?? 0} services · {isFetching && <span className="text-slate-600">refreshing…</span>}</div>
        <div className="ml-auto flex gap-2 flex-wrap">
          {(provs.data ?? []).filter((p: any) => p.is_active).map((p: any) => (
            <button key={p.code} disabled={syncMut.isPending} onClick={() => syncMut.mutate(p.code)}
              className="flex items-center gap-2 px-3 py-2 bg-slate-100 text-slate-900 rounded text-sm font-medium disabled:opacity-50">
              {syncMut.isPending && syncMut.variables === p.code ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />} Sync {p.name}
            </button>
          ))}
        </div>
      </div>
      {isLoading ? <Spinner /> : (
        <div className="overflow-x-auto border border-slate-800 rounded-lg">
          <table className="w-full text-sm">
            <thead className="bg-slate-900 text-slate-400 text-xs uppercase">
              <tr><th className="text-left px-3 py-2">Provider</th><th className="text-left px-3 py-2">Service ID</th><th className="text-left px-3 py-2">Platform</th><th className="text-left px-3 py-2">Category</th><th className="text-left px-3 py-2">Name</th><th className="text-right px-3 py-2">Cost/1K</th><th className="text-right px-3 py-2">Min–Max</th><th className="text-center px-3 py-2">Refill</th><th className="text-right px-3 py-2">Action</th></tr>
            </thead>
            <tbody>
              {(data?.rows ?? []).map((s: any) => (
                <tr key={s.id} className="border-t border-slate-800 hover:bg-slate-900/60">
                  <td className="px-3 py-2"><ProviderBadge provider={s.provider} /></td>
                  <td className="px-3 py-2 font-mono text-xs">{s.service_id}</td>
                  <td className="px-3 py-2">{s.platform}</td>
                  <td className="px-3 py-2 text-slate-400 text-xs">{s.category}</td>
                  <td className="px-3 py-2">{s.name}</td>
                  <td className="px-3 py-2 text-right">{NGN(s.cost_per_1k)}</td>
                  <td className="px-3 py-2 text-right text-xs text-slate-400">{s.min_order}–{s.max_order}</td>
                  <td className="px-3 py-2 text-center text-xs">{s.refill ? "✓" : "—"}</td>
                  <td className="px-3 py-2 text-right">
                    <button disabled={importMut.isPending} onClick={() => importMut.mutate(s)}
                      className="inline-flex items-center gap-1 px-2 py-1 text-xs bg-emerald-800 hover:bg-emerald-700 rounded disabled:opacity-50">
                      <Download className="h-3 w-3" /> Import
                    </button>
                  </td>
                </tr>
              ))}
              {(data?.rows ?? []).length === 0 && (
                <tr><td colSpan={9} className="px-3 py-8 text-center text-slate-500 text-sm">No services yet. Click a "Sync" button above to import a provider's catalog.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}
      {/* eslint-disable-next-line @typescript-eslint/no-unused-vars */}
      <div className="hidden">{syncProviderCatalog.name}</div>
    </div>
  );
}

/* ---------------- Products tab ---------------- */
function ProductsTab() {
  const list = useServerFn(listProducts);
  const del = useServerFn(deleteProduct);
  const upd = useServerFn(updateProduct);
  const seed = useServerFn(seedProductsFromPriceList);
  const qc = useQueryClient();
  const [showNew, setShowNew] = useState(false);
  const [showSeed, setShowSeed] = useState(false);
  const { data, isLoading } = useQuery({ queryKey: ["products", "all"], queryFn: () => list({ data: { includeInactive: true } }) });

  const delMut = useMutation({
    mutationFn: (id: string) => del({ data: { id } }),
    onSuccess: () => { toast.success("Deleted"); qc.invalidateQueries({ queryKey: ["products"] }); },
    onError: (e: any) => toast.error(e.message),
  });
  const toggleMut = useMutation({
    mutationFn: (p: any) => upd({ data: { id: p.id, patch: { is_active: !p.is_active, disabled_reason: p.is_active ? "Disabled by admin" : null } } }),
    onSuccess: () => { toast.success("Updated"); qc.invalidateQueries({ queryKey: ["products"] }); },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <div className="text-xs text-slate-500">{data?.products.length ?? 0} products · Markup: {Math.round(Number(data?.markup_percent ?? 0) * 100)}%</div>
        <button onClick={() => setShowSeed(true)} className="ml-auto flex items-center gap-2 px-3 py-2 bg-slate-800 text-slate-100 rounded text-sm hover:bg-slate-700">
          <Sparkles className="h-4 w-4" /> Seed from price list
        </button>
        <button onClick={() => setShowNew(true)} className="flex items-center gap-2 px-3 py-2 bg-slate-100 text-slate-900 rounded text-sm font-medium">
          <Plus className="h-4 w-4" /> New product
        </button>
      </div>
      {isLoading ? <Spinner /> : (
        <div className="overflow-x-auto border border-slate-800 rounded-lg">
          <table className="w-full text-sm">
            <thead className="bg-slate-900 text-slate-400 text-xs uppercase">
              <tr>
                <th className="text-left px-3 py-2">Provider</th>
                <th className="text-left px-3 py-2">Platform</th>
                <th className="text-left px-3 py-2">Product</th>
                <th className="text-left px-3 py-2">Mapped service_id</th>
                <th className="text-right px-3 py-2">Cost/1K</th>
                <th className="text-right px-3 py-2">Selling/1K</th>
                <th className="text-center px-3 py-2">Status</th>
                <th className="text-right px-3 py-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {(data?.products ?? []).map((p: any) => (
                <tr key={p.id} className="border-t border-slate-800 hover:bg-slate-900/60">
                  <td className="px-3 py-2"><ProviderBadge provider={p.provider} /></td>
                  <td className="px-3 py-2">{p.platform}</td>
                  <td className="px-3 py-2">
                    <div>{p.display_name}</div>
                    {p.category && <div className="text-xs text-slate-500">{p.category}</div>}
                  </td>
                  <td className="px-3 py-2 font-mono text-xs">{p.provider_service_id}</td>
                  <td className="px-3 py-2 text-right">{NGN(p.cost_per_1k)}</td>
                  <td className="px-3 py-2 text-right text-emerald-400">{NGN(p.selling_per_1k)}</td>
                  <td className="px-3 py-2 text-center text-xs">
                    {!p.mapping_ok ? <span className="text-red-400 inline-flex items-center gap-1"><AlertTriangle className="h-3 w-3" /> broken</span>
                      : p.is_active ? <span className="text-emerald-400">active</span> : <span className="text-slate-500">inactive</span>}
                  </td>
                  <td className="px-3 py-2 text-right space-x-2">
                    <button onClick={() => toggleMut.mutate(p)} className="text-xs text-slate-300 hover:text-slate-100">{p.is_active ? "Disable" : "Enable"}</button>
                    <button onClick={() => { if (confirm("Delete this product?")) delMut.mutate(p.id); }} className="text-xs text-red-400 hover:text-red-300"><Trash2 className="h-3.5 w-3.5 inline" /></button>
                  </td>
                </tr>
              ))}
              {(data?.products ?? []).length === 0 && (
                <tr><td colSpan={8} className="px-3 py-8 text-center text-slate-500 text-sm">No products yet. Sync provider services first, then click "New product" or "Seed from price list".</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}
      {showNew && <NewProductModal onClose={() => setShowNew(false)} />}
      {showSeed && <SeedModal onClose={() => setShowSeed(false)} />}
    </div>
  );
}

function NewProductModal({ onClose }: { onClose: () => void }) {
  const listPs = useServerFn(listProviderServices);
  const create = useServerFn(createProduct);
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [platform, setPlatform] = useState("");
  const [selected, setSelected] = useState<any>(null);
  const [displayName, setDisplayName] = useState("");
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  const { data } = useQuery({
    queryKey: ["provider_services_pick", search, platform],
    queryFn: () => listPs({ data: { search: search || undefined, platform: platform || undefined, limit: 50 } }),
  });
  const mut = useMutation({
    mutationFn: () => create({ data: {
      platform: selected.platform, category: category || selected.category, display_name: displayName || selected.name,
      description: description || undefined, provider_service_id: String(selected.service_id), is_active: true,
    } }),
    onSuccess: () => { toast.success("Product created"); qc.invalidateQueries({ queryKey: ["products"] }); onClose(); },
    onError: (e: any) => toast.error(e.message),
  });
  return (
    <div className="fixed inset-0 bg-black/60 grid place-items-center z-50 p-4" onClick={onClose}>
      <div className="w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-lg p-5 space-y-4" onClick={(e) => e.stopPropagation()}>
        <div className="text-lg font-semibold">Create product</div>
        {!selected ? (
          <>
            <div className="flex gap-2">
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search provider services…"
                className="flex-1 px-3 py-2 bg-slate-950 border border-slate-800 rounded text-sm" />
              <input value={platform} onChange={(e) => setPlatform(e.target.value)} placeholder="Platform filter (e.g. Instagram)"
                className="w-56 px-3 py-2 bg-slate-950 border border-slate-800 rounded text-sm" />
            </div>
            <div className="max-h-96 overflow-y-auto border border-slate-800 rounded">
              {(data?.rows ?? []).map((s: any) => (
                <button key={s.id} onClick={() => { setSelected(s); setDisplayName(s.name); setCategory(s.category ?? ""); }}
                  className="w-full text-left px-3 py-2 hover:bg-slate-800 border-b border-slate-800 last:border-0 text-sm">
                  <div className="flex justify-between gap-3">
                    <div>
                      <div>{s.name}</div>
                      <div className="text-xs text-slate-500">{s.platform} · {s.category} · id {s.service_id}</div>
                    </div>
                    <div className="text-emerald-400 text-xs whitespace-nowrap">{NGN(s.cost_per_1k)}/1K</div>
                  </div>
                </button>
              ))}
              {(data?.rows ?? []).length === 0 && <div className="p-6 text-center text-sm text-slate-500">No matches.</div>}
            </div>
          </>
        ) : (
          <>
            <div className="bg-slate-950 border border-slate-800 rounded p-3 text-sm space-y-1">
              <div className="text-xs text-slate-500">Mapped to provider service:</div>
              <div>{selected.name}</div>
              <div className="text-xs text-slate-500">{selected.platform} · {selected.category} · id <span className="font-mono">{selected.service_id}</span></div>
              <div className="text-xs text-emerald-400 mt-1">Cost {NGN(selected.cost_per_1k)}/1K · min {selected.min_order} · max {selected.max_order}</div>
              <button className="text-xs text-slate-400 mt-2 hover:text-slate-200" onClick={() => setSelected(null)}>← pick a different service</button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="text-xs text-slate-400 col-span-2">Display name<input value={displayName} onChange={(e) => setDisplayName(e.target.value)} className="w-full mt-1 px-3 py-2 bg-slate-950 border border-slate-800 rounded text-sm" /></label>
              <label className="text-xs text-slate-400">Category<input value={category} onChange={(e) => setCategory(e.target.value)} className="w-full mt-1 px-3 py-2 bg-slate-950 border border-slate-800 rounded text-sm" /></label>
              <label className="text-xs text-slate-400">Platform<input value={selected.platform} disabled className="w-full mt-1 px-3 py-2 bg-slate-950 border border-slate-800 rounded text-sm text-slate-500" /></label>
              <label className="text-xs text-slate-400 col-span-2">Description<textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} className="w-full mt-1 px-3 py-2 bg-slate-950 border border-slate-800 rounded text-sm" /></label>
            </div>
            <div className="flex justify-end gap-2">
              <button onClick={onClose} className="px-3 py-2 text-sm text-slate-400">Cancel</button>
              <button disabled={mut.isPending} onClick={() => mut.mutate()} className="px-4 py-2 bg-slate-100 text-slate-900 rounded text-sm font-medium disabled:opacity-50">Create product</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function SeedModal({ onClose }: { onClose: () => void }) {
  const seed = useServerFn(seedProductsFromPriceList);
  const qc = useQueryClient();
  const [minScore, setMinScore] = useState(0.6);
  const [preview, setPreview] = useState<any | null>(null);
  const dry = useMutation({ mutationFn: () => seed({ data: { dryRun: true, minScore } }), onSuccess: (r) => setPreview(r), onError: (e: any) => toast.error(e.message) });
  const commit = useMutation({
    mutationFn: () => seed({ data: { dryRun: false, minScore } }),
    onSuccess: (r) => { toast.success(`Inserted ${r.inserted} products`); qc.invalidateQueries({ queryKey: ["products"] }); onClose(); },
    onError: (e: any) => toast.error(e.message),
  });
  return (
    <div className="fixed inset-0 bg-black/60 grid place-items-center z-50 p-4" onClick={onClose}>
      <div className="w-full max-w-3xl max-h-[85vh] overflow-y-auto bg-slate-900 border border-slate-800 rounded-lg p-5 space-y-3" onClick={(e) => e.stopPropagation()}>
        <div className="text-lg font-semibold">Seed products from Engageflow price list</div>
        <p className="text-sm text-slate-400">73 rows from your price list will be fuzzy-matched against synced provider services by platform + name. Existing mappings are skipped.</p>
        <div className="flex items-center gap-3 text-sm">
          <label>Minimum match score
            <input type="number" min={0.3} max={0.95} step={0.05} value={minScore} onChange={(e) => setMinScore(Number(e.target.value))}
              className="ml-2 w-24 px-3 py-1.5 bg-slate-950 border border-slate-800 rounded" />
          </label>
          <button onClick={() => dry.mutate()} disabled={dry.isPending} className="px-3 py-1.5 bg-slate-800 rounded text-slate-100 disabled:opacity-50">Preview</button>
        </div>
        {preview && (
          <>
            <div className="grid grid-cols-4 gap-2 text-xs">
              <Stat label="Matched" value={preview.matched} />
              <Stat label="Low score" value={preview.lowScore} />
              <Stat label="No candidate" value={preview.noCandidates} />
              <Stat label="Already mapped" value={preview.skippedExisting} />
            </div>
            <div className="max-h-72 overflow-y-auto border border-slate-800 rounded">
              <table className="w-full text-xs">
                <thead className="bg-slate-950 sticky top-0"><tr><th className="text-left px-2 py-1.5">Price list row</th><th className="text-left px-2 py-1.5">Match</th><th className="text-right px-2 py-1.5">Score</th><th className="text-left px-2 py-1.5">Status</th></tr></thead>
                <tbody>
                  {preview.results.map((r: any, i: number) => (
                    <tr key={i} className="border-t border-slate-800">
                      <td className="px-2 py-1.5">{r.platform} · {r.input}</td>
                      <td className="px-2 py-1.5 text-slate-400">{r.match ?? "—"} {r.service_id && <span className="text-slate-600">#{r.service_id}</span>}</td>
                      <td className="px-2 py-1.5 text-right">{(r.score * 100).toFixed(0)}%</td>
                      <td className={`px-2 py-1.5 ${r.status === "matched" ? "text-emerald-400" : r.status === "skipped_existing" ? "text-slate-500" : "text-amber-400"}`}>{r.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button onClick={onClose} className="px-3 py-2 text-sm text-slate-400">Cancel</button>
              <button disabled={commit.isPending || preview.matched === 0} onClick={() => commit.mutate()}
                className="px-4 py-2 bg-slate-100 text-slate-900 rounded text-sm font-medium disabled:opacity-50">
                Insert {preview.matched} products
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return <div className="bg-slate-950 border border-slate-800 rounded px-3 py-2"><div className="text-slate-500">{label}</div><div className="text-slate-100 text-base font-semibold">{value}</div></div>;
}
function Spinner() { return <div className="flex items-center gap-2 text-slate-400 py-6"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</div>; }
