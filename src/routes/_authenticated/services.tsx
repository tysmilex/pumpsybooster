import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  Loader2, Sparkles, Wallet, Building2, Bitcoin, CreditCard,
  ListOrdered, ArrowRight, HelpCircle, Clipboard,
} from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { submitOrderToProvider } from "@/lib/smm.functions";
import { placeOrder } from "@/lib/orders.functions";
import { deriveUsername } from "@/lib/username";

export const Route = createFileRoute("/_authenticated/services")({
  head: () => ({ meta: [{ title: "New Order — Engageflow" }] }),
  component: NewOrderPage,
});

type Service = {
  id: string;
  platform: string;
  category: string | null;
  name: string;
  description: string | null;
  price_per_unit: number;
  min_quantity: number;
  max_quantity: number;
  refill_type: "no_refill" | "refill" | "non_drop";
  refill_days: number | null;
  avg_completion_time: string | null;
  supports_drip_feed: boolean;
};

const PLATFORM_ICONS: Record<string, string> = {
  Instagram: "📸", TikTok: "🎵", YouTube: "▶️",
  "Twitter / X": "𝕏", Twitter: "𝕏", Facebook: "📘", LinkedIn: "in",
  Telegram: "✈️", Spotify: "🎧", Twitch: "🎮", Pinterest: "📌",
  Snapchat: "👻", Reddit: "🤖", SoundCloud: "☁️",
};

const QUICK_QTYS = [100, 500, 1000, 5000, 10000];

function NewOrderPage() {
  const { user } = Route.useRouteContext();

  const { data: services = [] } = useQuery({
    queryKey: ["services"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("services").select("*").eq("is_active", true)
        .order("platform").order("category").order("name");
      if (error) throw error;
      return data as Service[];
    },
  });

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

  const [platformFilter, setPlatformFilter] = useState<string>("All");
  const [categoryKey, setCategoryKey] = useState<string>(""); // "Platform||Category"
  const [serviceId, setServiceId] = useState<string>("");

  // All distinct platforms
  const platforms = useMemo(
    () => ["All", ...Array.from(new Set(services.map((s) => s.platform)))],
    [services],
  );

  // Distinct (platform, category) pairs, filtered by platform filter
  const categoryPairs = useMemo(() => {
    const seen = new Set<string>();
    const out: { key: string; label: string; platform: string; category: string }[] = [];
    for (const s of services) {
      if (platformFilter !== "All" && s.platform !== platformFilter) continue;
      const cat = s.category?.trim() || "Other";
      const key = `${s.platform}||${cat}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ key, label: `${s.platform}: ${cat}`, platform: s.platform, category: cat });
    }
    return out.sort((a, b) => a.label.localeCompare(b.label));
  }, [services, platformFilter]);

  // Reset category if it no longer matches the platform filter
  useEffect(() => {
    if (categoryKey && !categoryPairs.some((c) => c.key === categoryKey)) {
      setCategoryKey("");
      setServiceId("");
    }
  }, [platformFilter, categoryPairs, categoryKey]);

  const servicesInCategory = useMemo(() => {
    if (!categoryKey) return [];
    const [plat, cat] = categoryKey.split("||");
    return services.filter((s) => s.platform === plat && (s.category?.trim() || "Other") === cat);
  }, [services, categoryKey]);

  // Reset service if not in current category
  useEffect(() => {
    if (serviceId && !servicesInCategory.some((s) => s.id === serviceId)) {
      setServiceId("");
    }
  }, [servicesInCategory, serviceId]);

  const selected = useMemo(
    () => services.find((s) => s.id === serviceId) ?? null,
    [services, serviceId],
  );

  return (
    <div className="space-y-6 animate-float-up">
      <div>
        <h1 className="text-2xl sm:text-3xl font-black">Welcome, @{deriveUsername(user.email, user.id)} 👋</h1>
        <p className="text-muted-foreground mt-1">Pick a category, choose your service, paste your link, and place your order.</p>
      </div>

      {/* Wallet header */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="rounded-3xl bg-gradient-to-br from-[#ff6b35] to-[#ff5722] text-white p-6 shadow-lg shadow-[#ff6b35]/30">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider opacity-90">
            <Wallet className="h-3.5 w-3.5" /> Your wallet
          </div>
          <div className="mt-2 text-3xl font-black">₦{(wallet?.balance ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
          <p className="mt-1 text-xs opacity-90">@{deriveUsername(user.email, user.id)} · {user.email}</p>
          <div className="mt-4 flex gap-2">
            <Link to="/wallet" className="inline-flex items-center gap-1 text-xs font-bold bg-white text-[#ff5722] px-3 py-2 rounded-full hover:bg-white/90 transition">
              + Fund wallet
            </Link>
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

      {/* New Order Card */}
      <div className="rounded-3xl bg-card border border-border p-6 sm:p-8 space-y-6">
        <div>
          <h2 className="text-xl font-black">New Order</h2>
          <p className="text-sm text-muted-foreground">Choose a platform, then a category and a service.</p>
        </div>

        {/* Platform icon filter row */}
        <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-1">
          {platforms.map((p) => {
            const active = platformFilter === p;
            return (
              <button
                key={p}
                onClick={() => setPlatformFilter(p)}
                className={`shrink-0 h-11 min-w-11 px-4 rounded-full text-sm font-semibold border transition flex items-center gap-2 ${
                  active ? "bg-[#ff6b35] text-white border-[#ff6b35]" : "bg-background border-border hover:border-[#ff6b35]"
                }`}
                title={p}
              >
                <span>{p === "All" ? "🌐" : PLATFORM_ICONS[p] ?? "•"}</span>
                <span className="hidden sm:inline">{p}</span>
              </button>
            );
          })}
        </div>

        {/* Category dropdown */}
        <div>
          <label className="text-sm font-bold mb-1.5 block">Category</label>
          <select
            value={categoryKey}
            onChange={(e) => setCategoryKey(e.target.value)}
            className="w-full px-4 py-3 rounded-xl border border-input bg-background focus:outline-none focus:ring-2 focus:ring-[#ff6b35]"
          >
            <option value="">Select a category…</option>
            {categoryPairs.map((c) => (
              <option key={c.key} value={c.key}>{c.label}</option>
            ))}
          </select>
        </div>

        {/* Service dropdown + description */}
        {categoryKey && (
          <div className="space-y-4">
            <div>
              <label className="text-sm font-bold mb-1.5 block">Service</label>
              <select
                value={serviceId}
                onChange={(e) => setServiceId(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-input bg-background focus:outline-none focus:ring-2 focus:ring-[#ff6b35]"
              >
                <option value="">Select a service…</option>
                {servicesInCategory.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} — NGN {(Number(s.price_per_unit) * 1000).toLocaleString(undefined, { minimumFractionDigits: 2 })} per 1000
                  </option>
                ))}
              </select>
            </div>

            {selected && <ServiceDescription service={selected} />}
          </div>
        )}

        {/* Link / Quantity / Charge / Submit */}
        {selected && (
          <OrderForm
            service={selected}
            balance={wallet?.balance ?? 0}
          />
        )}
      </div>
    </div>
  );
}

function ServiceDescription({ service }: { service: Service }) {
  const terms =
    service.refill_type === "refill"
      ? `⚠️ THIS IS A ${service.refill_days ?? ""}-DAY REFILL SERVICE — we will refill if there's a drop within ${service.refill_days ?? ""} days. Please ensure you use the correct link. Contact support if you experience a drop and need to request a refill.`
      : service.refill_type === "non_drop"
      ? `⚠️ THIS IS A NON-DROP SERVICE — high-quality accounts with minimal drop risk.`
      : `⚠️ THIS SERVICE HAS NO REFILL GUARANTEE — if it drops, no replacement will be issued. Please ensure you use the correct link before submitting.`;

  return (
    <div className="rounded-2xl border border-border bg-background/60 p-5 space-y-4">
      <div className="text-xs uppercase tracking-wider font-bold text-muted-foreground">Service description</div>
      <p className="text-sm leading-relaxed text-foreground whitespace-pre-line">{terms}</p>
      {service.description && (
        <p className="text-sm text-muted-foreground whitespace-pre-line">{service.description}</p>
      )}
      <div className="pt-3 border-t border-border">
        <div className="text-sm font-bold">
          Average Time: {service.avg_completion_time?.trim() || "—"}
        </div>
        <div className="text-xs text-muted-foreground mt-0.5">
          Estimated time to complete your order based on recent deliveries.
        </div>
      </div>
    </div>
  );
}

function OrderForm({ service, balance }: { service: Service; balance: number }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const submitToProvider = useServerFn(submitOrderToProvider);
  const placeOrderFn = useServerFn(placeOrder);
  const [link, setLink] = useState("");
  const [qty, setQty] = useState<number>(service.min_quantity);
  const [loading, setLoading] = useState(false);

  useEffect(() => { setQty(service.min_quantity); setLink(""); }, [service.id, service.min_quantity]);

  const charge = +(Number(service.price_per_unit) * qty).toFixed(2);
  const qtyOk = Number.isFinite(qty) && qty >= service.min_quantity && qty <= service.max_quantity;
  const linkOk = link.trim().length >= 5;
  const fundsOk = balance >= charge;
  const canSubmit = qtyOk && linkOk && fundsOk && !loading;

  const inlineError =
    !linkOk ? "Paste a valid link to continue."
    : !qtyOk ? `Quantity must be between ${service.min_quantity.toLocaleString()} and ${service.max_quantity.toLocaleString()}.`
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
    let order: any;
    try {
      const res = await placeOrderFn({ data: { serviceId: service.id, link: link.trim(), quantity: qty } });
      if (!res?.ok) {
        setLoading(false);
        return toast.error(res?.error ?? "Order failed");
      }
      order = res.order;
    } catch (e: any) {
      setLoading(false);
      return toast.error(e?.message ?? "Order failed");
    }

    const shortId = String((order as any).id).slice(0, 8);
    try {
      const res = await submitToProvider({ data: { orderId: (order as any).id } });
      if ((res as any)?.manual) toast.success(`Order #${shortId} placed — admin will process manually.`);
      else toast.success(`Order #${shortId} placed & sent to provider 🚀`);
    } catch (e: any) {
      toast.error(`Order #${shortId}: provider rejected (${e.message}). You've been refunded.`);
    }

    setLoading(false);
    qc.invalidateQueries({ queryKey: ["wallet"] });
    qc.invalidateQueries({ queryKey: ["dashboardStats"] });
    qc.invalidateQueries({ queryKey: ["orders"] });
    setLink("");
    setQty(service.min_quantity);
  }

  return (
    <div className="space-y-5 pt-2">
      {/* Link */}
      <div>
        <label className="text-sm font-bold mb-1.5 block">Link</label>
        <div className="flex gap-2">
          <input
            value={link}
            onChange={(e) => setLink(e.target.value)}
            placeholder={`Paste your ${service.platform} link`}
            className="flex-1 px-4 py-3 rounded-xl border border-input bg-background focus:outline-none focus:ring-2 focus:ring-[#ff6b35]"
          />
          <button
            type="button"
            onClick={paste}
            className="px-4 py-3 rounded-xl border border-input bg-background hover:border-[#ff6b35] text-sm font-semibold inline-flex items-center gap-1.5"
          >
            <Clipboard className="h-4 w-4" /> Paste
          </button>
        </div>
      </div>

      {/* Quantity */}
      <div>
        <label className="text-sm font-bold mb-1.5 block">Quantity</label>
        <input
          type="number"
          value={qty}
          min={service.min_quantity}
          max={service.max_quantity}
          onChange={(e) => setQty(Math.max(0, parseInt(e.target.value || "0", 10)))}
          className="w-full px-4 py-3 rounded-xl border border-input bg-background focus:outline-none focus:ring-2 focus:ring-[#ff6b35]"
        />
        <div className="mt-2 inline-block text-xs font-semibold text-muted-foreground bg-muted/60 rounded-md px-2.5 py-1">
          Min: {service.min_quantity.toLocaleString()} — Max: {service.max_quantity.toLocaleString()}
        </div>
        <div className="mt-3 flex gap-2 flex-wrap">
          {QUICK_QTYS.filter((n) => n >= service.min_quantity && n <= service.max_quantity).map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setQty(n)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                qty === n ? "bg-[#ff6b35] text-white border-[#ff6b35]" : "bg-background border-border hover:border-[#ff6b35]"
              }`}
            >
              {n.toLocaleString()}
            </button>
          ))}
        </div>
      </div>

      {/* Drip-feed (inert if unsupported) */}
      <label className={`flex items-center gap-2 text-sm ${service.supports_drip_feed ? "" : "opacity-50 cursor-not-allowed"}`}>
        <input type="checkbox" disabled={!service.supports_drip_feed} className="h-4 w-4 accent-[#ff6b35]" />
        <span className="font-semibold">Drip-feed</span>
        <HelpCircle className="h-3.5 w-3.5 text-muted-foreground" aria-label="Deliver the order gradually over time" />
        {!service.supports_drip_feed && <span className="text-xs text-muted-foreground">(not available for this service)</span>}
      </label>

      {/* Charge */}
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
            <button
              onClick={() => navigate({ to: "/wallet" })}
              className="shrink-0 text-xs font-bold bg-red-600 text-white px-3 py-1.5 rounded-full hover:bg-red-700"
            >
              Fund now
            </button>
          )}
        </div>
      )}

      <button
        onClick={submit}
        disabled={!canSubmit}
        className="w-full btn-primary py-3 disabled:opacity-60 disabled:cursor-not-allowed inline-flex items-center justify-center gap-2"
      >
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Submit"}
      </button>
    </div>
  );
}

function FundOption({ icon: Icon, label, sub }: { icon: any; label: string; sub: string }) {
  return (
    <div className="p-3 rounded-xl border border-border bg-background">
      <Icon className="h-4 w-4 text-[#ff6b35]" />
      <div className="mt-2 text-sm font-bold">{label}</div>
      <div className="text-[11px] text-muted-foreground">{sub}</div>
    </div>
  );
}
