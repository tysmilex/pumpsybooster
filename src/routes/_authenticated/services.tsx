import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  Loader2, Sparkles, Wallet, Building2, Bitcoin, CreditCard,
  ListOrdered, ArrowRight, Clipboard,
} from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { listProducts, placeProductOrder } from "@/lib/catalog/catalog.functions";
import { deriveUsername } from "@/lib/username";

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

const PLATFORM_ICONS: Record<string, string> = {
  Instagram: "📸", TikTok: "🎵", YouTube: "▶️",
  "Twitter-X": "𝕏", Twitter: "𝕏", Facebook: "📘", LinkedIn: "in",
  Telegram: "✈️", Spotify: "🎧", Snapchat: "👻", WhatsApp: "💬",
  Audiomack: "🎵", "Website Traffic": "🌍",
};

const QUICK_QTYS = [100, 500, 1000, 5000, 10000];

function NewOrderPage() {
  const { user } = Route.useRouteContext();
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

  const { data: orderCount } = useQuery({
    queryKey: ["orderCount", user.id],
    queryFn: async () => {
      const { count } = await supabase.from("orders").select("id", { count: "exact", head: true }).eq("user_id", user.id);
      return count ?? 0;
    },
  });

  const [platformFilter, setPlatformFilter] = useState("All");
  const [categoryKey, setCategoryKey] = useState("");
  const [productId, setProductId] = useState("");

  const platforms = useMemo(
    () => ["All", ...Array.from(new Set(products.map((p) => p.platform)))],
    [products],
  );

  const categoryPairs = useMemo(() => {
    const seen = new Set<string>();
    const out: { key: string; label: string }[] = [];
    for (const p of products) {
      if (platformFilter !== "All" && p.platform !== platformFilter) continue;
      const cat = p.category?.trim() || "Other";
      const key = `${p.platform}||${cat}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ key, label: `${p.platform}: ${cat}` });
    }
    return out.sort((a, b) => a.label.localeCompare(b.label));
  }, [products, platformFilter]);

  useEffect(() => {
    if (categoryKey && !categoryPairs.some((c) => c.key === categoryKey)) {
      setCategoryKey(""); setProductId("");
    }
  }, [platformFilter, categoryPairs, categoryKey]);

  const productsInCategory = useMemo(() => {
    if (!categoryKey) return [];
    const [plat, cat] = categoryKey.split("||");
    return products.filter((p) => p.platform === plat && (p.category?.trim() || "Other") === cat);
  }, [products, categoryKey]);

  useEffect(() => {
    if (productId && !productsInCategory.some((p) => p.id === productId)) setProductId("");
  }, [productsInCategory, productId]);

  const selected = products.find((p) => p.id === productId) ?? null;

  return (
    <div className="space-y-6 animate-float-up">
      <div>
        <h1 className="text-2xl sm:text-3xl font-black">Welcome, @{deriveUsername(user.email, user.id)} 👋</h1>
        <p className="text-muted-foreground mt-1">Pick a category, choose your service, paste your link, and place your order.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="rounded-3xl bg-gradient-to-br from-[#ff6b35] to-[#ff5722] text-white p-6 shadow-lg shadow-[#ff6b35]/30">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider opacity-90">
            <Wallet className="h-3.5 w-3.5" /> Your wallet
          </div>
          <div className="mt-2 text-3xl font-black">₦{(wallet?.balance ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
          <p className="mt-1 text-xs opacity-90">@{deriveUsername(user.email, user.id)} · {user.email}</p>
          <div className="mt-4 flex gap-2">
            <Link to="/wallet" className="inline-flex items-center gap-1 text-xs font-bold bg-white text-[#ff5722] px-3 py-2 rounded-full hover:bg-white/90 transition">+ Fund wallet</Link>
            <Link to="/orders" className="inline-flex items-center gap-1 text-xs font-bold bg-white/20 hover:bg-white/30 px-3 py-2 rounded-full transition">
              <ListOrdered className="h-3 w-3" /> Orders ({orderCount ?? 0})
            </Link>
          </div>
        </div>

        <div className="lg:col-span-2 rounded-3xl bg-card border border-border p-6">
          <div className="text-xs font-bold uppercase tracking-wider text-[#ff6b35]">How to fund your account</div>
          <div className="mt-1 font-black">4 ways to top up — instant or manual</div>
          <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
            <FundOption icon={CreditCard} label="Paystack" sub="Card / Bank" />
            <FundOption icon={CreditCard} label="Flutterwave" sub="Card / USSD" />
            <FundOption icon={Building2} label="Bank Transfer" sub="Naira NGN" />
            <FundOption icon={Bitcoin} label="USDT Crypto" sub="TRC20 / BEP20" />
          </div>
          <Link to="/wallet" className="mt-4 inline-flex items-center gap-1 text-sm font-bold text-[#ff6b35]">
            Go to wallet to fund <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      <div className="rounded-3xl bg-card border border-border p-6 sm:p-8 space-y-6">
        <div>
          <h2 className="text-xl font-black">New Order</h2>
          <p className="text-sm text-muted-foreground">Choose a platform, then a category and a service.</p>
        </div>

        {isLoading ? (
          <div className="text-center py-8 text-muted-foreground"><Loader2 className="inline h-5 w-5 animate-spin" /> Loading services…</div>
        ) : products.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">No services available yet. Please check back soon.</div>
        ) : (
          <>
            <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-1">
              {platforms.map((p) => {
                const active = platformFilter === p;
                return (
                  <button key={p} onClick={() => setPlatformFilter(p)}
                    className={`shrink-0 h-11 min-w-11 px-4 rounded-full text-sm font-semibold border transition flex items-center gap-2 ${
                      active ? "bg-[#ff6b35] text-white border-[#ff6b35]" : "bg-background border-border hover:border-[#ff6b35]"
                    }`}>
                    <span>{p === "All" ? "🌐" : PLATFORM_ICONS[p] ?? "•"}</span>
                    <span className="hidden sm:inline">{p}</span>
                  </button>
                );
              })}
            </div>

            <div>
              <label className="text-sm font-bold mb-1.5 block">Category</label>
              <select value={categoryKey} onChange={(e) => setCategoryKey(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-input bg-background focus:outline-none focus:ring-2 focus:ring-[#ff6b35]">
                <option value="">Select a category…</option>
                {categoryPairs.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
              </select>
            </div>

            {categoryKey && (
              <div className="space-y-4">
                <div>
                  <label className="text-sm font-bold mb-1.5 block">Service</label>
                  <select value={productId} onChange={(e) => setProductId(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl border border-input bg-background focus:outline-none focus:ring-2 focus:ring-[#ff6b35]">
                    <option value="">Select a service…</option>
                    {productsInCategory.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.display_name} — NGN {((p.selling_per_1k ?? 0)).toLocaleString(undefined, { minimumFractionDigits: 2 })} per 1000
                      </option>
                    ))}
                  </select>
                </div>

                {selected && <ProductDescription product={selected} />}
              </div>
            )}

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

function ProductDescription({ product }: { product: Product }) {
  const refill = product.refill_status?.trim();
  const terms = refill && /no.?refill/i.test(refill)
    ? `⚠️ THIS SERVICE HAS NO REFILL GUARANTEE — if it drops, no replacement will be issued.`
    : refill
    ? `✅ ${refill.toUpperCase()} — refill guarantee applies. Please ensure you use the correct link.`
    : `⚠️ Please ensure you use the correct link before submitting.`;

  return (
    <div className="rounded-2xl border border-border bg-background/60 p-5 space-y-3">
      <div className="text-xs uppercase tracking-wider font-bold text-muted-foreground">Service description</div>
      <p className="text-sm leading-relaxed text-foreground">{terms}</p>
      {product.avg_time && (
        <div className="pt-3 border-t border-border">
          <div className="text-sm font-bold">Average Time: {product.avg_time}</div>
        </div>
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
      setLink(""); setQty(minQ);
    } catch (e: any) {
      toast.error(e?.message ?? "Order failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-5 pt-2">
      <div>
        <label className="text-sm font-bold mb-1.5 block">Link</label>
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
