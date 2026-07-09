import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  Wallet, CreditCard, Banknote, Bitcoin, Copy, Loader2, ArrowDownLeft, ArrowUpRight, Info,
} from "lucide-react";
import { StatusBadge } from "./dashboard";
import { initPaystack, verifyPaystack } from "@/lib/paystack.functions";


export const Route = createFileRoute("/_authenticated/wallet")({
  head: () => ({ meta: [{ title: "Wallet — Engageflow" }] }),
  component: WalletPage,
});

type Method = "paystack" | "flutterwave" | "bank_transfer" | "crypto_usdt";

const METHODS: { id: Method; label: string; icon: any; sub: string }[] = [
  { id: "paystack", label: "Paystack", icon: CreditCard, sub: "Card, Bank, USSD, Transfer" },
  { id: "flutterwave", label: "Flutterwave", icon: CreditCard, sub: "Card, Bank, Mobile Money" },
  { id: "bank_transfer", label: "Bank Transfer", icon: Banknote, sub: "Direct deposit to our account" },
  { id: "crypto_usdt", label: "USDT Crypto", icon: Bitcoin, sub: "TRC20 / BEP20" },
];

const BANK_DETAILS = {
  bank: "Wema Bank",
  account_name: "Engageflow Services Ltd",
  account_number: "0123456789",
};
const USDT_ADDRESS = "TXyZ1234EngageflowDemoUSDTWalletAddress9876";

function WalletPage() {
  const { user } = Route.useRouteContext();
  const qc = useQueryClient();
  const [method, setMethod] = useState<Method>("paystack");
  const verify = useServerFn(verifyPaystack);

  // Handle return from Paystack checkout (?paystack=reference)
  useEffect(() => {
    const url = new URL(window.location.href);
    const ref = url.searchParams.get("paystack") || url.searchParams.get("reference") || url.searchParams.get("trxref");
    if (!ref) return;
    url.searchParams.delete("paystack");
    url.searchParams.delete("reference");
    url.searchParams.delete("trxref");
    window.history.replaceState({}, "", url.pathname + (url.search ? url.search : ""));
    (async () => {
      const t = toast.loading("Verifying your Paystack payment…");
      try {
        const res = await verify({ data: { reference: ref } });
        toast.dismiss(t);
        if (res.credited) {
          toast.success(`Wallet credited with ₦${res.amount?.toLocaleString()}`);
          qc.invalidateQueries({ queryKey: ["wallet"] });
          qc.invalidateQueries({ queryKey: ["transactions"] });
          qc.invalidateQueries({ queryKey: ["funding"] });
        } else {
          toast.error(`Payment status: ${res.status}`);
        }
      } catch (e) {
        toast.dismiss(t);
        toast.error(e instanceof Error ? e.message : "Verification failed");
      }
    })();
  }, [verify, qc]);


  const { data: wallet } = useQuery({
    queryKey: ["wallet", user.id],
    queryFn: async () => {
      const { data } = await supabase.from("wallets").select("balance").eq("user_id", user.id).maybeSingle();
      return { balance: Number(data?.balance ?? 0) };
    },
  });

  const { data: txns = [] } = useQuery({
    queryKey: ["transactions", user.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("transactions").select("*")
        .eq("user_id", user.id).order("created_at", { ascending: false }).limit(20);
      if (error) throw error;
      return data;
    },
  });

  const { data: funding = [] } = useQuery({
    queryKey: ["funding", user.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("funding_requests").select("*")
        .eq("user_id", user.id).order("created_at", { ascending: false }).limit(10);
      if (error) throw error;
      return data;
    },
  });

  return (
    <div className="space-y-8 animate-float-up">
      <div>
        <h1 className="text-2xl sm:text-3xl font-black">My Wallet</h1>
        <p className="text-muted-foreground mt-1">Fund your wallet to start placing orders.</p>
      </div>

      <div className="rounded-3xl bg-gradient-to-br from-[#ff6b35] to-[#ff5722] p-6 sm:p-8 text-white shadow-xl shadow-[#ff6b35]/30">
        <div className="flex items-center gap-3">
          <Wallet className="h-5 w-5" />
          <span className="text-sm font-bold uppercase tracking-wider opacity-90">Current Balance</span>
        </div>
        <div className="mt-3 text-4xl sm:text-5xl font-black">₦{(wallet?.balance ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
        <div className="mt-2 text-sm opacity-90">Funds are credited after admin confirms your payment.</div>
      </div>

      <div className="rounded-3xl bg-card border border-border p-6">
        <h2 className="text-lg font-bold mb-4">Fund your wallet</h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 mb-6">
          {METHODS.map((m) => {
            const Icon = m.icon;
            const active = method === m.id;
            return (
              <button
                key={m.id}
                onClick={() => setMethod(m.id)}
                className={`p-4 rounded-2xl border-2 text-left transition ${active ? "border-[#ff6b35] bg-[#fff4ee]" : "border-border hover:border-[#ff6b35]/50"}`}
              >
                <Icon className={`h-5 w-5 ${active ? "text-[#ff6b35]" : "text-muted-foreground"}`} />
                <div className="mt-2 text-sm font-bold">{m.label}</div>
                <div className="text-[11px] text-muted-foreground">{m.sub}</div>
              </button>
            );
          })}
        </div>

        <FundForm method={method} onSubmitted={() => {
          qc.invalidateQueries({ queryKey: ["funding"] });
        }} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-3xl bg-card border border-border overflow-hidden">
          <div className="p-5 border-b border-border"><h2 className="font-bold">Funding requests</h2></div>
          {funding.length ? (
            <div className="divide-y divide-border">
              {funding.map((f) => (
                <div key={f.id} className="p-4 grid grid-cols-[minmax(0,1fr)_auto] gap-3 items-center">
                  <div className="min-w-0">
                    <div className="text-sm font-bold">₦{Number(f.amount).toLocaleString()} via {f.method.replace("_", " ")}</div>
                    <div className="text-xs text-muted-foreground truncate">{f.reference || "—"}</div>
                    <div className="text-[11px] text-muted-foreground">{new Date(f.created_at).toLocaleString()}</div>
                  </div>
                  <StatusBadge status={f.status} />
                </div>
              ))}
            </div>
          ) : (
            <div className="p-8 text-center text-sm text-muted-foreground">No funding requests yet.</div>
          )}
        </div>

        <div className="rounded-3xl bg-card border border-border overflow-hidden">
          <div className="p-5 border-b border-border"><h2 className="font-bold">Transactions</h2></div>
          {txns.length ? (
            <div className="divide-y divide-border">
              {txns.map((t) => (
                <div key={t.id} className="p-4 grid grid-cols-[auto_minmax(0,1fr)_auto] gap-3 items-center">
                  <div className={`grid h-9 w-9 place-items-center rounded-xl ${t.type === "credit" ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-700"}`}>
                    {t.type === "credit" ? <ArrowDownLeft className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate">{t.description}</div>
                    <div className="text-[11px] text-muted-foreground">{new Date(t.created_at).toLocaleString()}</div>
                  </div>
                  <div className={`font-black ${t.type === "credit" ? "text-emerald-600" : "text-red-600"}`}>
                    {t.type === "credit" ? "+" : "−"}₦{Number(t.amount).toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-8 text-center text-sm text-muted-foreground">No transactions yet.</div>
          )}
        </div>
      </div>
    </div>
  );
}

function FundForm({ method, onSubmitted }: { method: Method; onSubmitted: () => void }) {
  if (method === "paystack") return <PaystackForm />;
  return <ManualFundForm method={method} onSubmitted={onSubmitted} />;
}

function PaystackForm() {
  const [amount, setAmount] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const init = useServerFn(initPaystack);

  async function pay() {
    const amt = Number(amount);
    if (!amt || amt < 100) return toast.error("Minimum funding is ₦100");
    setLoading(true);
    try {
      const callbackUrl = `${window.location.origin}/wallet?paystack=1`;
      const res = await init({ data: { amount: amt, callbackUrl } });
      // Paystack replaces `paystack=1` in callback with `reference=<ref>&trxref=<ref>`
      window.location.href = res.authorization_url;
    } catch (e) {
      setLoading(false);
      toast.error(e instanceof Error ? e.message : "Could not start Paystack payment");
    }
  }

  return (
    <div className="space-y-4">
      <PaymentInstructions>
        <p>Click <b>Pay with Paystack</b> — you'll be taken to Paystack's secure page to pay with card, bank transfer, USSD, or QR. Your wallet is credited automatically the moment payment is confirmed.</p>
      </PaymentInstructions>
      <div>
        <label className="text-sm font-semibold mb-1.5 block">Amount (₦)</label>
        <input
          type="number" min={100} step={100} value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="5000"
          className="w-full px-4 py-3 rounded-xl border border-input bg-background focus:outline-none focus:ring-2 focus:ring-[#ff6b35]"
        />
      </div>
      <button onClick={pay} disabled={loading} className="btn-primary disabled:opacity-60">
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Pay with Paystack"}
      </button>
    </div>
  );
}

function ManualFundForm({ method, onSubmitted }: { method: Method; onSubmitted: () => void }) {
  const [amount, setAmount] = useState<string>("");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);

  const isManual = method === "bank_transfer" || method === "crypto_usdt";
  const refLabel =
    method === "flutterwave" ? "Flutterwave transaction reference"
    : method === "bank_transfer" ? "Bank transfer reference / depositor name"
    : "USDT transaction hash";

  async function submit() {
    const amt = Number(amount);
    if (!amt || amt < 100) return toast.error("Minimum funding is ₦100");
    if (!reference.trim()) return toast.error(`Enter your ${refLabel}`);
    setLoading(true);
    const { error } = await supabase.from("funding_requests").insert({
      user_id: (await supabase.auth.getUser()).data.user!.id,
      method, amount: amt, reference: reference.trim(), notes: notes.trim() || null,
    });
    setLoading(false);
    if (error) return toast.error(error.message);
    toast.success("Funding request submitted — admin will confirm shortly.");
    setAmount(""); setReference(""); setNotes("");
    onSubmitted();
  }

  return (
    <div className="space-y-4">
      {method === "bank_transfer" && (
        <PaymentInstructions>
          <p>Transfer the exact amount to:</p>
          <CopyRow label="Bank" value={BANK_DETAILS.bank} />
          <CopyRow label="Account Name" value={BANK_DETAILS.account_name} />
          <CopyRow label="Account Number" value={BANK_DETAILS.account_number} />
          <p className="text-xs">Use your email as the transfer narration, then submit the form below with your transfer reference.</p>
        </PaymentInstructions>
      )}
      {method === "crypto_usdt" && (
        <PaymentInstructions>
          <p>Send USDT (TRC20 or BEP20) to:</p>
          <CopyRow label="USDT Wallet" value={USDT_ADDRESS} mono />
          <p className="text-xs">Convert at current USD/NGN rate. Submit your transaction hash below for verification.</p>
        </PaymentInstructions>
      )}
      {method === "flutterwave" && (
        <PaymentInstructions>
          <p>Complete your payment on Flutterwave, then submit the transaction reference below. Funds are credited after admin verifies the payment.</p>
        </PaymentInstructions>
      )}

      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <label className="text-sm font-semibold mb-1.5 block">Amount (₦)</label>
          <input
            type="number" min={100} step={100} value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="5000"
            className="w-full px-4 py-3 rounded-xl border border-input bg-background focus:outline-none focus:ring-2 focus:ring-[#ff6b35]"
          />
        </div>
        <div>
          <label className="text-sm font-semibold mb-1.5 block">{refLabel}</label>
          <input
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            placeholder="Paste reference"
            className="w-full px-4 py-3 rounded-xl border border-input bg-background focus:outline-none focus:ring-2 focus:ring-[#ff6b35]"
          />
        </div>
      </div>
      <div>
        <label className="text-sm font-semibold mb-1.5 block">Notes (optional)</label>
        <textarea
          value={notes} onChange={(e) => setNotes(e.target.value)} rows={2}
          className="w-full px-4 py-3 rounded-xl border border-input bg-background focus:outline-none focus:ring-2 focus:ring-[#ff6b35]"
        />
      </div>
      <button onClick={submit} disabled={loading} className="btn-primary disabled:opacity-60">
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : isManual ? "Submit for verification" : "Submit reference"}
      </button>
    </div>
  );
}


function PaymentInstructions({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 text-sm text-amber-900 space-y-2">
      <div className="flex items-center gap-2 font-bold"><Info className="h-4 w-4" /> Payment instructions</div>
      {children}
    </div>
  );
}

function CopyRow({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3 bg-white rounded-lg p-2.5 border border-amber-200">
      <div className="min-w-0">
        <div className="text-[10px] uppercase tracking-wider text-amber-700 font-bold">{label}</div>
        <div className={`text-sm font-bold truncate ${mono ? "font-mono text-xs" : ""}`}>{value}</div>
      </div>
      <button onClick={() => { navigator.clipboard.writeText(value); toast.success("Copied"); }} className="shrink-0 p-2 rounded hover:bg-amber-100">
        <Copy className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
