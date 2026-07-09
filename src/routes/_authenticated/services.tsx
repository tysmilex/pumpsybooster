import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Search, X, Loader2, Sparkles, Wallet, Building2, Bitcoin, CreditCard, ListOrdered, ArrowRight } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { submitOrderToProvider } from "@/lib/smm.functions";
import { placeOrder } from "@/lib/orders.functions";
import { deriveUsername } from "@/lib/username";

export const Route = createFileRoute("/_authenticated/services")({
  head: () => ({ meta: [{ title: "Services — Engageflow" }] }),
  component: ServicesPage,
});

type Service = {
  id: string; platform: string; name: string; description: string | null;
  price_per_unit: number; min_quantity: number; max_quantity: number;
};

const PLATFORM_COLORS: Record<string, string> = {
  Instagram: "#E4405F", TikTok: "#000000", YouTube: "#FF0000",
  "Twitter / X": "#1DA1F2", Facebook: "#1877F2", LinkedIn: "#0A66C2",
  Telegram: "#26A5E4", Twitch: "#9146FF", Pinterest: "#E60023",
  Snapchat: "#FFCC00", Reddit: "#FF4500",
};

function ServicesPage() {
  const { user } = Route.useRouteContext();

  const { data: services = [] } = useQuery({
    queryKey: ["services"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("services").select("*").eq("is_active", true)
        .order("platform").order("name");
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

  const [platform, setPlatform] = useState<string>("All");
  const [search, setSearch] = useState("");
  const [picked, setPicked] = useState<Service | null>(null);

  const platforms = useMemo(() => ["All", ...Array.from(new Set(services.map((s) => s.platform)))], [services]);
  const filtered = useMemo(() => services.filter((s) =>
    (platform === "All" || s.platform === platform) &&
    (search === "" || `${s.platform} ${s.name}`.toLowerCase().includes(search.toLowerCase()))
  ), [services, platform, search]);

  return (
    <div className="space-y-6 animate-float-up">
      <div>
        <h1 className="text-2xl sm:text-3xl font-black">Welcome, @{deriveUsername(user.email, user.id)} 👋</h1>
        <p className="text-muted-foreground mt-1">Pick a service, paste your link, choose a quantity. The cost is deducted from your wallet.</p>
      </div>

      {/* Account + funding overview */}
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


      <div className="relative">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search services..."
          className="w-full pl-11 pr-4 py-3 rounded-xl bg-card border border-border focus:outline-none focus:ring-2 focus:ring-[#ff6b35]"
        />
      </div>

      <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-2 -mx-4 px-4 sm:mx-0 sm:px-0 sm:flex-wrap">
        {platforms.map((p) => (
          <button
            key={p}
            onClick={() => setPlatform(p)}
            className={`shrink-0 px-4 py-2 rounded-full text-sm font-semibold transition border ${platform === p ? "bg-[#ff6b35] text-white border-[#ff6b35]" : "bg-card border-border hover:border-[#ff6b35]"}`}
          >
            {p}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {filtered.map((s) => {
          const color = PLATFORM_COLORS[s.platform] ?? "#ff6b35";
          return (
            <button
              key={s.id}
              onClick={() => setPicked(s)}
              className="card-hover text-left p-5 rounded-2xl bg-card border border-border"
            >
              <div className="text-xs font-bold uppercase tracking-wider" style={{ color }}>{s.platform}</div>
              <h3 className="mt-1 font-bold">{s.name}</h3>
              {s.description && <p className="mt-2 text-xs text-muted-foreground line-clamp-2">{s.description}</p>}
              <div className="mt-4 pt-4 border-t border-border flex items-end justify-between">
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-bold">Per 1000</div>
                  <div className="text-lg font-black text-[#ff6b35]">₦{(Number(s.price_per_unit) * 1000).toLocaleString()}</div>
                </div>
                <div className="text-xs text-muted-foreground">{s.min_quantity.toLocaleString()}–{s.max_quantity.toLocaleString()}</div>
              </div>
            </button>
          );
        })}
        {filtered.length === 0 && (
          <div className="col-span-full text-center text-sm text-muted-foreground py-12">No services match your filters.</div>
        )}
      </div>

      {picked && <OrderModal service={picked} balance={wallet?.balance ?? 0} onClose={() => setPicked(null)} />}
    </div>
  );
}

function OrderModal({ service, balance, onClose }: { service: Service; balance: number; onClose: () => void }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const submitToProvider = useServerFn(submitOrderToProvider);
  const placeOrderFn = useServerFn(placeOrder);
  const [link, setLink] = useState("");
  const [qty, setQty] = useState(service.min_quantity);
  const [loading, setLoading] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const linkRef = useRef<HTMLInputElement>(null);
  const price = +(service.price_per_unit * qty).toFixed(2);
  const insufficient = balance < price;

  useEffect(() => {
    // Lock background scroll and bring the order form into view
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    requestAnimationFrame(() => {
      panelRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      linkRef.current?.focus({ preventScroll: true });
    });
    return () => { document.body.style.overflow = prev; };
  }, []);

  function notifyNoFunds() {
    toast.error("Not enough funds in your wallet", {
      description: `You need ₦${price.toLocaleString()} but your balance is ₦${balance.toLocaleString()}. Fund your account to continue.`,
      action: { label: "Fund now", onClick: () => { onClose(); navigate({ to: "/wallet" }); } },
    });
  }

  async function submit() {
    if (link.trim().length < 5) return toast.error("Paste a valid link");
    if (qty < service.min_quantity || qty > service.max_quantity)
      return toast.error(`Quantity must be ${service.min_quantity}–${service.max_quantity}`);
    if (insufficient) return notifyNoFunds();
    setLoading(true);
    let order: any;
    try {
      const res = await placeOrderFn({ data: { serviceId: service.id, link: link.trim(), quantity: qty } });
      if (!res?.ok) {
        setLoading(false);
        if (/insufficient/i.test(res?.error ?? "")) return notifyNoFunds();
        return toast.error(res?.error ?? "Order failed");
      }
      order = res.order;
    } catch (e: any) {
      setLoading(false);
      return toast.error(e?.message ?? "Order failed");
    }
    if (!order) { setLoading(false); return toast.error("Order failed"); }

    const shortId = String((order as any).id).slice(0, 8);
    // Auto-submit to provider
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
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/60 overflow-y-auto p-4 flex items-start sm:items-center justify-center" onClick={onClose}>
      <div ref={panelRef} className="bg-background rounded-3xl w-full max-w-lg p-6 sm:p-8 shadow-2xl animate-float-up my-auto" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-[#ff6b35]">{service.platform}</div>
            <h2 className="mt-1 text-xl font-black">{service.name}</h2>
            {service.description && <p className="mt-1 text-sm text-muted-foreground">{service.description}</p>}
          </div>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-accent"><X className="h-5 w-5" /></button>
        </div>

        <div className="mt-5 space-y-4">
          <div>
            <label className="text-sm font-semibold mb-1.5 block">Target link</label>
            <input
              ref={linkRef}
              value={link}
              onChange={(e) => setLink(e.target.value)}
              placeholder={`Paste your ${service.platform} link`}
              className="w-full px-4 py-3 rounded-xl border border-input bg-background focus:outline-none focus:ring-2 focus:ring-[#ff6b35]"
            />
          </div>
          <div>
            <label className="text-sm font-semibold mb-1.5 block">Quantity ({service.min_quantity.toLocaleString()}–{service.max_quantity.toLocaleString()})</label>
            <input
              type="number"
              value={qty}
              min={service.min_quantity}
              max={service.max_quantity}
              onChange={(e) => setQty(Math.max(0, parseInt(e.target.value || "0", 10)))}
              className="w-full px-4 py-3 rounded-xl border border-input bg-background focus:outline-none focus:ring-2 focus:ring-[#ff6b35]"
            />
          </div>

          <div className="p-4 rounded-2xl bg-gradient-to-br from-[#fff4ee] to-[#ffe0d3] border border-[#ff6b35]/20 flex items-center justify-between">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[#ff5722]">Total</div>
              <div className="text-2xl font-black text-[#ff5722]">₦{price.toLocaleString()}</div>
              <div className="text-[11px] text-[#ff5722]/80 mt-0.5">Wallet: ₦{balance.toLocaleString()}</div>
            </div>
            <Sparkles className="h-8 w-8 text-[#ff6b35]" />
          </div>

          {insufficient && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center justify-between gap-3">
              <span>⚠️ You don't have enough funds. Please top up your wallet first.</span>
              <button
                onClick={() => { onClose(); navigate({ to: "/wallet" }); }}
                className="shrink-0 text-xs font-bold bg-red-600 text-white px-3 py-1.5 rounded-full hover:bg-red-700"
              >
                Fund now
              </button>
            </div>
          )}

          <button
            onClick={insufficient ? notifyNoFunds : submit}
            disabled={loading}
            className="w-full btn-primary py-3 disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : insufficient ? "Fund wallet to order" : "Place Order"}
          </button>
        </div>
      </div>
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
