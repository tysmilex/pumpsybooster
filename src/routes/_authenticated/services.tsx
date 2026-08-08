import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Loader2, Sparkles, Clipboard, Search, ChevronDown } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { listProducts, placeProductOrder } from "@/lib/catalog/catalog.functions";
import { BrandIcon } from "@/components/BrandIcon";


export const Route = createFileRoute("/_authenticated/services")({
  head: () => ({ meta: [{ title: "New Order — Engageflow" }] }),
  component: NewOrderPage,
});

type Product = {
  id: string;
  platform: string;
  category: string | null;
  display_name: string;
  description: string | null;
  provider_service_id: string;
  refill_status: string | null;
  avg_time: string | null;
  cost_per_1k: number | null;
  selling_per_1k: number | null;
  price_override_per_1k: number | null;
  min_order: number | null;
  max_order: number | null;
  mapping_ok: boolean;
};

const NG_RE = /(nigeria|nigerian|\bng\b|🇳🇬)/i;

/** Nigerian services get grouped under their own "NG" platform category. */
function plat(p: Product) {
  if (NG_RE.test(`${p.display_name} ${p.category ?? ""} ${p.platform}`)) return "NG";
  return p.platform;
}


const QUICK_QTYS = [100, 500, 1000, 5000, 10000];
const SUB_TABS = ["New Order", "Mass Order", "Favorites", "Recent"] as const;

function NewOrderPage() {
  const { user } = Route.useRouteContext();
  const navigate = useNavigate();
  const listFn = useServerFn(listProducts);

  const { data: productsData, isLoading } = useQuery({
    queryKey: ["products"],
    queryFn: () => listFn({ data: {} }),
  });
  const products: Product[] = (productsData?.products ?? []) as any;

  const { data: wallet } = useQuery({
    queryKey: ["wallet", user.id],
    queryFn: async () => {
      const { data } = await supabase.from("wallets").select("balance").eq("user_id", user.id).maybeSingle();
      return { balance: Number(data?.balance ?? 0) };
    },
  });

  const [subTab, setSubTab] = useState<(typeof SUB_TABS)[number]>("New Order");
  const [platformFilter, setPlatformFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [categoryKey, setCategoryKey] = useState("");
  const [productId, setProductId] = useState("");

  const platforms = useMemo(() => {
    const set = new Set(products.map((p) => plat(p)));
    const hasNg = set.delete("NG");
    const rest = Array.from(set).sort((a, b) => a.localeCompare(b));
    return ["All", ...(hasNg ? ["NG"] : []), ...rest];
  }, [products]);

  const searched = useMemo(() => {
    const s = search.trim().toLowerCase();
    if (!s) return products;
    return products.filter((p) =>
      [p.display_name, p.platform, p.category].filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(s))
    );
  }, [products, search]);

  const categoryPairs = useMemo(() => {
    const seen = new Set<string>();
    const out: { key: string; label: string }[] = [];
    for (const p of searched) {
      const platform = plat(p);
      if (platformFilter !== "All" && platform !== platformFilter) continue;
      const cat = p.category?.trim() || "Other";
      const key = `${platform}||${cat}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ key, label: `${platform}: ${cat}` });
    }
    return out.sort((a, b) => a.label.localeCompare(b.label));
  }, [searched, platformFilter]);

  useEffect(() => {
    if (categoryKey && !categoryPairs.some((c) => c.key === categoryKey)) {
      setCategoryKey(""); setProductId("");
    }
  }, [platformFilter, categoryPairs, categoryKey]);

  const productsInCategory = useMemo(() => {
    if (!categoryKey) return [];
    const [platform, cat] = categoryKey.split("||");
    return searched
      .filter((p) => plat(p) === platform && (p.category?.trim() || "Other") === cat)
      .sort((a, b) => (a.selling_per_1k ?? 0) - (b.selling_per_1k ?? 0));
  }, [searched, categoryKey]);


  useEffect(() => {
    if (productId && !productsInCategory.some((p) => p.id === productId)) setProductId("");
  }, [productsInCategory, productId]);

  const selected = products.find((p) => p.id === productId) ?? null;

  function handleSubTab(tab: (typeof SUB_TABS)[number]) {
    setSubTab(tab);
    if (tab === "Mass Order") navigate({ to: "/mass-order" });
    if (tab === "Recent") navigate({ to: "/orders" });
  }

  return (
    <div className="space-y-6 animate-float-up">
      <div>
        <h1 className="text-2xl sm:text-3xl font-black">New Order</h1>
        <p className="text-muted-foreground mt-1">Pick a platform, category, and service — then paste your link and submit.</p>
      </div>

      <div className="rounded-3xl bg-card border border-border p-5 sm:p-6 space-y-5">
        {isLoading ? (
          <div className="text-center py-8 text-muted-foreground"><Loader2 className="inline h-5 w-5 animate-spin" /> Loading services…</div>
        ) : products.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">No services available yet.</div>
        ) : (
          <>
            {/* 1. Platform grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-2">
              {platforms.map((p) => {
                const active = platformFilter === p;
                return (
                  <button key={p} onClick={() => setPlatformFilter(p)}
                    className={`h-12 px-3 rounded-2xl text-sm font-semibold border transition flex items-center gap-2 min-w-0 ${
                      active ? "bg-[#ff6b35] text-white border-[#ff6b35] shadow-md shadow-[#ff6b35]/25" : "bg-background border-border hover:border-[#ff6b35]"
                    }`}>
                    <BrandIcon name={p} className="h-5 w-5 shrink-0" />
                    <span className="truncate">{p}</span>
                  </button>
                );
              })}
            </div>

            {/* 2. Sub-tabs */}
            <div className="flex gap-1 border-b border-border">
              {SUB_TABS.map((tab) => {
                const active = subTab === tab;
                return (
                  <button key={tab} onClick={() => handleSubTab(tab)}
                    className={`px-4 py-2.5 text-sm font-semibold border-b-2 -mb-px transition ${
                      active ? "border-[#ff6b35] text-[#ff6b35]" : "border-transparent text-muted-foreground hover:text-foreground"
                    }`}>
                    {tab}
                  </button>
                );
              })}
            </div>

            {/* 3. Search */}
            <div className="relative">
              <Search className="h-4 w-4 absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search Services"
                className="w-full pl-11 pr-4 py-3 rounded-xl border border-input bg-background focus:outline-none focus:ring-2 focus:ring-[#ff6b35]" />
            </div>

            {/* 4. Category */}
            <div>
              <label className="text-sm font-bold mb-1.5 block">Category</label>
              <select value={categoryKey} onChange={(e) => setCategoryKey(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-input bg-background focus:outline-none focus:ring-2 focus:ring-[#ff6b35]">
                <option value="">Select a category…</option>
                {categoryPairs.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
              </select>
            </div>

            {/* 5. Service */}
            {categoryKey && (
              <div className="space-y-4">
                <div>
                  <label className="text-sm font-bold mb-1.5 block">Service</label>
                  <ServicePicker products={productsInCategory} value={productId} onChange={setProductId} />
                </div>

                {/* 6. Selected service preview + description */}
                {selected && (
                  <>
                    <div className="rounded-2xl border border-[#ff6b35]/30 bg-[#fff7f3] p-4 flex items-center gap-3">
                      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-background border border-border">
                        <BrandIcon name={plat(selected)} className="h-6 w-6" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-[#ff5722]">You are ordering</div>
                        <div className="font-bold truncate">{selected.display_name}</div>
                        <div className="text-xs text-muted-foreground truncate">{plat(selected)} · {selected.category?.trim() || "Other"}</div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-sm font-black text-[#ff5722]">{fmtPrice(selected)}</div>
                      </div>
                    </div>
                    <ProductDescription product={selected} />
                  </>
                )}
              </div>
            )}


            {/* 7. Order form */}
            {selected && selected.mapping_ok && (
              <OrderForm product={selected} balance={wallet?.balance ?? 0} />
            )}
            {selected && !selected.mapping_ok && (
              <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
                ⚠️ This service is temporarily unavailable (provider mapping missing). Please try another.
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function fmtPrice(p: Product) {
  return `₦${Number(p.selling_per_1k ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}/1000`;
}

function ServicePicker({
  products, value, onChange,
}: { products: Product[]; value: string; onChange: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selected = products.find((p) => p.id === value) ?? null;

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return products;
    return products.filter((p) => p.display_name.toLowerCase().includes(s));
  }, [products, q]);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onDoc = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  function select(id: string) {
    onChange(id);
    setOpen(false);
    setQ("");
  }

  return (
    <div className="relative" ref={wrapRef} onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); }}>
      <button type="button" aria-haspopup="listbox" aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="w-full px-4 py-3 rounded-xl border border-input bg-background text-left flex items-center justify-between gap-3 focus:outline-none focus:ring-2 focus:ring-[#ff6b35]">
        <span className={`truncate text-sm ${selected ? "" : "text-muted-foreground"}`}>
          {selected ? `${selected.display_name} — ${fmtPrice(selected)}` : "Select a service…"}
        </span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-muted-foreground transition ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="absolute z-30 mt-2 w-full rounded-xl border border-input bg-background shadow-xl overflow-hidden">
          <div className="p-2 border-b border-border">
            <div className="relative">
              <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input ref={inputRef} value={q} onChange={(e) => setQ(e.target.value)}
                placeholder="Search service"
                onKeyDown={(e) => {
                  if (e.key === "Enter" && filtered[0]) { e.preventDefault(); select(filtered[0].id); }
                }}
                className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-input bg-background text-sm focus:outline-none focus:ring-2 focus:ring-[#ff6b35]" />
            </div>
          </div>
          <ul role="listbox" className="max-h-72 overflow-y-auto">
            {filtered.length === 0 ? (
              <li className="px-4 py-3 text-sm text-muted-foreground">No services match your search.</li>
            ) : filtered.map((p) => {
              const active = p.id === value;
              return (
                <li key={p.id} role="option" aria-selected={active}>
                  <button type="button" onClick={() => select(p.id)}
                    className={`w-full text-left px-4 py-2.5 text-sm flex items-center justify-between gap-3 transition ${
                      active ? "bg-[#ff6b35]/10 text-[#ff5722] font-semibold" : "hover:bg-muted"
                    }`}>
                    <span className="min-w-0 truncate">{p.display_name}</span>
                    <span className="shrink-0 text-xs font-semibold text-muted-foreground">{fmtPrice(p)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}


function ProductDescription({ product }: { product: Product }) {
  const refill = product.refill_status?.trim();
  const isNoRefill = refill && /no.?refill/i.test(refill);
  const items: { label: string; value: string }[] = [];

  if (refill) {
    items.push({
      label: "Refill",
      value: isNoRefill ? "No refill guarantee" : `Yes — ${refill}`,
    });
  }
  if (product.avg_time) {
    items.push({ label: "Speed", value: product.avg_time });
  }
  if (product.min_order != null && product.max_order != null) {
    items.push({
      label: "Order limits",
      value: `${product.min_order.toLocaleString()} – ${product.max_order.toLocaleString()} per order`,
    });
  }

  const blurb =
    product.description?.trim() ||
    `${product.display_name} delivered to your ${plat(product)} link. Start is usually quick after the order is confirmed, and the quantity you choose is added to the exact link you submit. Make sure your account is public and the link is correct before ordering — orders cannot be changed once submitted.`;

  return (
    <div className="rounded-2xl border border-border bg-background/60 p-5 space-y-3">
      <div className="text-xs uppercase tracking-wider font-bold text-muted-foreground">Service description</div>
      <p className="text-sm leading-relaxed text-foreground">{blurb}</p>
      {items.length > 0 && (
        <ul className="grid gap-1.5 sm:grid-cols-2 pt-1">
          {items.map((item) => (
            <li key={item.label} className="text-sm leading-relaxed text-foreground">
              <span className="font-semibold text-muted-foreground">{item.label}:</span> {item.value}
            </li>
          ))}
        </ul>
      )}
    </div>
  );

}

function OrderForm({ product, balance }: { product: Product; balance: number }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const placeFn = useServerFn(placeProductOrder);
  const [link, setLink] = useState("");
  const minQ = product.min_order ?? 1;
  const maxQ = product.max_order ?? 100000;
  const [qty, setQty] = useState<number>(minQ);
  const [loading, setLoading] = useState(false);

  useEffect(() => { setQty(minQ); setLink(""); }, [product.id, minQ]);

  const pricePerUnit = (product.selling_per_1k ?? 0) / 1000;
  const charge = +(pricePerUnit * qty).toFixed(2);
  const qtyOk = Number.isFinite(qty) && qty >= minQ && qty <= maxQ;
  const linkOk = link.trim().length >= 5;
  const fundsOk = balance >= charge;
  const canSubmit = qtyOk && linkOk && fundsOk && !loading;

  const inlineError =
    !linkOk ? "Paste a valid link to continue."
    : !qtyOk ? `Quantity must be between ${minQ.toLocaleString()} and ${maxQ.toLocaleString()}.`
    : !fundsOk ? `Insufficient funds — you need ₦${charge.toLocaleString()} but your balance is ₦${balance.toLocaleString()}.`
    : "";

  async function paste() {
    try {
      const text = await navigator.clipboard.readText();
      if (text) setLink(text.trim());
    } catch { toast.error("Clipboard access blocked by browser."); }
  }

  async function submit() {
    if (!canSubmit) return;
    setLoading(true);
    try {
      const res = await placeFn({ data: { productId: product.id, link: link.trim(), quantity: qty } });
      if (!res?.ok) { setLoading(false); return toast.error(res?.error ?? "Order failed"); }
      const shortId = String((res as any).order.id).slice(0, 8);
      toast.success(`Order #${shortId} placed & sent to provider 🚀`);
      qc.invalidateQueries({ queryKey: ["wallet"] });
      qc.invalidateQueries({ queryKey: ["orders"] });
      qc.invalidateQueries({ queryKey: ["dashboardStats"] });
      qc.invalidateQueries({ queryKey: ["platformOrderCount"] });
      setLink(""); setQty(minQ);
    } catch (e: any) {
      toast.error(e?.message ?? "Order failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-5 pt-2">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-border bg-muted/40 px-4 py-3 min-w-0">
          <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Selected service</div>
          <div className="text-sm font-semibold truncate">{product.display_name}</div>
        </div>
        <div className="rounded-xl border border-border bg-muted/40 px-4 py-3 min-w-0">
          <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Category</div>
          <div className="text-sm font-semibold truncate">{plat(product)} · {product.category?.trim() || "Other"}</div>
        </div>
      </div>

      <div>

        <label className="text-sm font-bold mb-1.5 block">Link / Username</label>
        <div className="flex gap-2">
          <input value={link} onChange={(e) => setLink(e.target.value)}
            placeholder={`Paste your ${product.platform} link`}
            className="flex-1 px-4 py-3 rounded-xl border border-input bg-background focus:outline-none focus:ring-2 focus:ring-[#ff6b35]" />
          <button type="button" onClick={paste}
            className="px-4 py-3 rounded-xl border border-input bg-background hover:border-[#ff6b35] text-sm font-semibold inline-flex items-center gap-1.5">
            <Clipboard className="h-4 w-4" /> Paste
          </button>
        </div>
      </div>

      <div>
        <label className="text-sm font-bold mb-1.5 block">Quantity</label>
        <input type="number" value={qty} min={minQ} max={maxQ}
          onChange={(e) => setQty(Math.max(0, parseInt(e.target.value || "0", 10)))}
          className="w-full px-4 py-3 rounded-xl border border-input bg-background focus:outline-none focus:ring-2 focus:ring-[#ff6b35]" />
        <div className="mt-2 inline-block text-xs font-semibold text-muted-foreground bg-muted/60 rounded-md px-2.5 py-1">
          Min: {minQ.toLocaleString()} — Max: {maxQ.toLocaleString()}
        </div>
        <div className="mt-3 flex gap-2 flex-wrap">
          {QUICK_QTYS.filter((n) => n >= minQ && n <= maxQ).map((n) => (
            <button key={n} type="button" onClick={() => setQty(n)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                qty === n ? "bg-[#ff6b35] text-white border-[#ff6b35]" : "bg-background border-border hover:border-[#ff6b35]"
              }`}>
              {n.toLocaleString()}
            </button>
          ))}
        </div>
      </div>

      <div className="p-4 rounded-2xl bg-gradient-to-br from-[#fff4ee] to-[#ffe0d3] border border-[#ff6b35]/20 flex items-center justify-between">
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-[#ff5722]">Charge</div>
          <div className="text-2xl font-black text-[#ff5722]">₦{charge.toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
          <div className="text-[11px] text-[#ff5722]/80 mt-0.5">Wallet: ₦{balance.toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
        </div>
        <Sparkles className="h-8 w-8 text-[#ff6b35]" />
      </div>

      {inlineError && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center justify-between gap-3">
          <span>⚠️ {inlineError}</span>
          {!fundsOk && (
            <button onClick={() => navigate({ to: "/wallet" })}
              className="shrink-0 text-xs font-bold bg-red-600 text-white px-3 py-1.5 rounded-full hover:bg-red-700">
              Fund now
            </button>
          )}
        </div>
      )}

      <button onClick={submit} disabled={!canSubmit}
        className="w-full px-6 py-3.5 rounded-2xl bg-gradient-to-r from-[#ff6b35] to-[#ff5722] text-white font-bold shadow-lg shadow-[#ff6b35]/30 disabled:opacity-50 disabled:cursor-not-allowed transition hover:shadow-xl">
        {loading ? <span className="inline-flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" /> Placing order…</span> : "Submit order"}
      </button>
    </div>
  );
}

function FundOption({ icon: Icon, label, sub }: { icon: any; label: string; sub: string }) {
  return (
    <div className="rounded-2xl border border-border p-3 flex flex-col items-start gap-1">
      <Icon className="h-5 w-5 text-[#ff6b35]" />
      <div className="text-sm font-bold">{label}</div>
      <div className="text-[11px] text-muted-foreground">{sub}</div>
    </div>
  );
}
