import { createFileRoute, redirect } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useState } from "react";
import { Check, X, Loader2, Users, Wallet, ShoppingBag, Zap, RefreshCw, Link2, Plus, Pencil, Trash2, Eye, EyeOff } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { getProviderBalance, syncOrderStatus, submitOrderToProvider, importProviderCatalog, verifyServiceMappings } from "@/lib/smm.functions";
import { approveFunding, rejectFunding } from "@/lib/funding.functions";
import { upsertService, toggleServiceActive, deleteService, type ServiceUpsertInput } from "@/lib/services.functions";
import { StatusBadge } from "./dashboard";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({ meta: [{ title: "Admin — Engageflow" }] }),
  beforeLoad: async () => {
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) throw redirect({ to: "/auth" });
    const { data } = await supabase.from("user_roles").select("role").eq("user_id", u.user.id).eq("role", "admin").maybeSingle();
    if (!data) throw redirect({ to: "/dashboard" });
  },
  component: AdminPage,
});

function AdminPage() {
  const [tab, setTab] = useState<"funding" | "orders" | "services" | "provider" | "stats">("funding");

  return (
    <div className="space-y-6 animate-float-up">
      <div>
        <h1 className="text-2xl sm:text-3xl font-black">Admin Panel</h1>
        <p className="text-muted-foreground mt-1">Approve funding, manage orders, map services, sync provider.</p>
      </div>

      <div className="flex gap-2 border-b border-border overflow-x-auto">
        {[
          { id: "funding", label: "Funding", icon: Wallet },
          { id: "orders", label: "Orders", icon: ShoppingBag },
          { id: "services", label: "Services", icon: Link2 },
          { id: "provider", label: "Provider", icon: Zap },
          { id: "stats", label: "Stats", icon: Users },
        ].map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button key={t.id} onClick={() => setTab(t.id as any)}
              className={`shrink-0 px-4 py-2.5 -mb-px border-b-2 text-sm font-semibold inline-flex items-center gap-2 transition ${active ? "border-[#ff6b35] text-[#ff6b35]" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
              <Icon className="h-4 w-4" /> {t.label}
            </button>
          );
        })}
      </div>

      {tab === "funding" && <FundingTab />}
      {tab === "orders" && <OrdersTab />}
      {tab === "services" && <ServicesMappingTab />}
      {tab === "provider" && <ProviderTab />}
      {tab === "stats" && <StatsTab />}
    </div>
  );
}

function FundingTab() {
  const qc = useQueryClient();
  const approveFundingFn = useServerFn(approveFunding);
  const rejectFundingFn = useServerFn(rejectFunding);
  const { data: requests = [], isLoading } = useQuery({
    queryKey: ["admin-funding"],
    queryFn: async () => {
      const { data, error } = await supabase.from("funding_requests").select("*").order("created_at", { ascending: false }).limit(100);
      if (error) throw error;
      return data;
    },
  });
  const [busy, setBusy] = useState<string | null>(null);

  async function approve(id: string) {
    setBusy(id);
    try {
      await approveFundingFn({ data: { fundingId: id } });
      toast.success("Funding approved & wallet credited");
      qc.invalidateQueries({ queryKey: ["admin-funding"] });
    } catch (e: any) {
      toast.error(e?.message ?? "Failed");
    } finally { setBusy(null); }
  }
  async function reject(id: string) {
    const reason = prompt("Reason for rejection?") ?? "";
    setBusy(id);
    try {
      await rejectFundingFn({ data: { fundingId: id, reason } });
      toast.success("Rejected");
      qc.invalidateQueries({ queryKey: ["admin-funding"] });
    } catch (e: any) {
      toast.error(e?.message ?? "Failed");
    } finally { setBusy(null); }
  }


  if (isLoading) return <div className="text-center py-12"><Loader2 className="h-5 w-5 animate-spin mx-auto text-muted-foreground" /></div>;

  return (
    <div className="rounded-3xl bg-card border border-border overflow-hidden">
      {requests.length === 0 && <div className="p-12 text-center text-sm text-muted-foreground">No funding requests.</div>}
      <div className="divide-y divide-border">
        {requests.map((r) => (
          <div key={r.id} className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_auto] gap-3 items-center">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-base font-black">₦{Number(r.amount).toLocaleString()}</span>
                <span className="text-xs font-semibold px-2 py-0.5 rounded bg-accent">{r.method.replace("_", " ")}</span>
                <StatusBadge status={r.status} />
              </div>
              <div className="text-xs text-muted-foreground mt-1">Ref: {r.reference || "—"}</div>
              <div className="text-[11px] text-muted-foreground">User: {r.user_id.slice(0, 8)}… • {new Date(r.created_at).toLocaleString()}</div>
              {r.notes && <div className="text-xs mt-1 italic">{r.notes}</div>}
            </div>
            {r.status === "pending" && (
              <div className="flex gap-2">
                <button onClick={() => approve(r.id)} disabled={busy === r.id} className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-emerald-500 text-white text-sm font-bold hover:bg-emerald-600 disabled:opacity-60">
                  <Check className="h-4 w-4" /> Approve
                </button>
                <button onClick={() => reject(r.id)} disabled={busy === r.id} className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-red-500 text-white text-sm font-bold hover:bg-red-600 disabled:opacity-60">
                  <X className="h-4 w-4" /> Reject
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function OrdersTab() {
  const qc = useQueryClient();
  const { data: orders = [], isLoading } = useQuery({
    queryKey: ["admin-orders"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("orders").select("*, services(platform, name)")
        .order("created_at", { ascending: false }).limit(100);
      if (error) throw error;
      return data;
    },
  });

  async function setStatus(id: string, status: "pending" | "processing" | "completed" | "cancelled" | "refunded") {
    const { error } = await supabase.from("orders").update({ status, updated_at: new Date().toISOString() }).eq("id", id);
    if (error) return toast.error(error.message);
    toast.success(`Order → ${status}`);
    qc.invalidateQueries({ queryKey: ["admin-orders"] });
  }


  if (isLoading) return <div className="text-center py-12"><Loader2 className="h-5 w-5 animate-spin mx-auto text-muted-foreground" /></div>;

  return (
    <div className="rounded-3xl bg-card border border-border overflow-hidden">
      {orders.length === 0 && <div className="p-12 text-center text-sm text-muted-foreground">No orders yet.</div>}
      <div className="divide-y divide-border">
        {orders.map((o: any) => (
          <OrderRow key={o.id} order={o} onChange={() => qc.invalidateQueries({ queryKey: ["admin-orders"] })} setStatus={setStatus} />
        ))}
      </div>
    </div>
  );
}

function StatsTab() {
  const { data } = useQuery({
    queryKey: ["admin-stats"],
    queryFn: async () => {
      const [orders, funding, wallets] = await Promise.all([
        supabase.from("orders").select("price, status"),
        supabase.from("funding_requests").select("amount, status"),
        supabase.from("wallets").select("balance"),
      ]);
      const o = orders.data ?? [];
      const f = funding.data ?? [];
      const w = wallets.data ?? [];
      return {
        users: w.length,
        totalOrders: o.length,
        revenue: o.filter((x) => x.status === "completed").reduce((s, x) => s + Number(x.price), 0),
        pendingFunding: f.filter((x) => x.status === "pending").length,
        approvedFundingTotal: f.filter((x) => x.status === "approved").reduce((s, x) => s + Number(x.amount), 0),
        walletsHeld: w.reduce((s, x) => s + Number(x.balance), 0),
      };
    },
  });

  const cards = [
    { label: "Users", value: data?.users ?? 0 },
    { label: "Total Orders", value: data?.totalOrders ?? 0 },
    { label: "Revenue (completed)", value: `₦${(data?.revenue ?? 0).toLocaleString()}` },
    { label: "Pending Funding", value: data?.pendingFunding ?? 0 },
    { label: "Total Approved Funding", value: `₦${(data?.approvedFundingTotal ?? 0).toLocaleString()}` },
    { label: "Wallets Held", value: `₦${(data?.walletsHeld ?? 0).toLocaleString()}` },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {cards.map((c) => (
        <div key={c.label} className="rounded-2xl bg-card border border-border p-5">
          <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{c.label}</div>
          <div className="mt-2 text-2xl font-black">{c.value}</div>
        </div>
      ))}
    </div>
  );
}

function OrderRow({ order: o, onChange, setStatus }: { order: any; onChange: () => void; setStatus: (id: string, s: any) => void }) {
  const sync = useServerFn(syncOrderStatus);
  const resubmit = useServerFn(submitOrderToProvider);
  const [busy, setBusy] = useState<string | null>(null);

  async function doSync() {
    setBusy("sync");
    try { await sync({ data: { orderId: o.id } }); toast.success("Synced"); onChange(); }
    catch (e: any) { toast.error(e.message); }
    setBusy(null);
  }
  async function doResubmit() {
    setBusy("resub");
    try {
      const res = await resubmit({ data: { orderId: o.id } });
      if ((res as any)?.manual) toast.message("No provider service mapped");
      else toast.success("Submitted to provider");
      onChange();
    } catch (e: any) { toast.error(e.message); }
    setBusy(null);
  }

  return (
    <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_auto] gap-3">
      <div className="min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-bold uppercase tracking-wider text-[#ff6b35]">{o.services?.platform}</span>
          <span className="font-bold">{o.services?.name}</span>
          <span className="text-xs">× {o.quantity.toLocaleString()}</span>
          <span className="font-black text-[#ff6b35]">₦{Number(o.price).toLocaleString()}</span>
          <StatusBadge status={o.status} />
          {o.provider_status && <span className="text-[10px] px-2 py-0.5 rounded bg-accent font-semibold">Provider: {o.provider_status}</span>}
        </div>
        <a href={o.link} target="_blank" rel="noopener noreferrer" className="text-xs text-muted-foreground hover:text-[#ff6b35] break-all">{o.link}</a>
        <div className="text-[11px] text-muted-foreground">
          {o.provider_order_id ? <>Provider #{o.provider_order_id} • </> : <span className="text-amber-600">Not sent to provider • </span>}
          {o.remains != null && <>Remains: {o.remains} • </>}
          User: {o.user_id.slice(0, 8)}… • {new Date(o.created_at).toLocaleString()}
        </div>
        {o.error_message && <div className="text-[11px] text-red-600 mt-1">{o.error_message}</div>}
      </div>
      <div className="flex flex-col gap-2 items-stretch sm:items-end">
        <div className="flex gap-2">
          {o.provider_order_id ? (
            <button onClick={doSync} disabled={busy !== null} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-500 text-white text-xs font-bold hover:bg-blue-600 disabled:opacity-60">
              {busy === "sync" ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />} Sync
            </button>
          ) : (
            <button onClick={doResubmit} disabled={busy !== null} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#ff6b35] text-white text-xs font-bold hover:bg-[#ff5722] disabled:opacity-60">
              {busy === "resub" ? <Loader2 className="h-3 w-3 animate-spin" /> : <Zap className="h-3 w-3" />} Send
            </button>
          )}
        </div>
        <select
          value={o.status}
          onChange={(e) => setStatus(o.id, e.target.value)}
          className="text-sm border border-input rounded-lg px-3 py-1.5 bg-background"
        >
          <option value="pending">Pending</option>
          <option value="processing">Processing</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
          <option value="refunded">Refunded</option>
        </select>
      </div>
    </div>
  );
}

function ServicesMappingTab() {
  const qc = useQueryClient();
  const upsertFn = useServerFn(upsertService);
  const toggleFn = useServerFn(toggleServiceActive);
  const deleteFn = useServerFn(deleteService);
  const [editing, setEditing] = useState<any | null>(null);
  const [search, setSearch] = useState("");

  const { data: services = [], isLoading } = useQuery({
    queryKey: ["admin-services"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("services")
        .select("id, platform, name, description, category, price_per_unit, min_quantity, max_quantity, provider_service_id, is_active")
        .order("platform").order("name");
      if (error) throw error;
      return data;
    },
  });

  const filtered = (services as any[]).filter((s) =>
    search === "" || `${s.platform} ${s.name} ${s.provider_service_id ?? ""}`.toLowerCase().includes(search.toLowerCase())
  );

  async function toggle(s: any) {
    try { await toggleFn({ data: { id: s.id, is_active: !s.is_active } }); toast.success(!s.is_active ? "Service enabled" : "Service hidden"); qc.invalidateQueries({ queryKey: ["admin-services"] }); qc.invalidateQueries({ queryKey: ["services"] }); }
    catch (e: any) { toast.error(e.message); }
  }
  async function remove(s: any) {
    if (!confirm(`Delete "${s.name}"? This cannot be undone.`)) return;
    try { await deleteFn({ data: { id: s.id } }); toast.success("Deleted"); qc.invalidateQueries({ queryKey: ["admin-services"] }); qc.invalidateQueries({ queryKey: ["services"] }); }
    catch (e: any) { toast.error(e.message); }
  }

  if (isLoading) return <div className="text-center py-12"><Loader2 className="h-5 w-5 animate-spin mx-auto text-muted-foreground" /></div>;

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-blue-50 border border-blue-200 p-4 text-sm text-blue-900">
        <strong>Tip:</strong> Set the <em>provider service ID</em> so orders auto-submit to the provider. Log in to <a href="https://thekclaut.com/services" target="_blank" rel="noopener" className="underline font-bold">thekclaut.com/services</a>, copy the numeric ID from the leftmost column, and paste it below.
      </div>

      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search services..."
          className="flex-1 px-3 py-2 rounded-lg border border-input bg-background text-sm"
        />
        <button
          onClick={() => setEditing({})}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#ff6b35] text-white text-sm font-bold hover:bg-[#ff5722]"
        >
          <Plus className="h-4 w-4" /> New service
        </button>
      </div>

      <div className="rounded-3xl bg-card border border-border overflow-hidden divide-y divide-border">
        {filtered.length === 0 && <div className="p-12 text-center text-sm text-muted-foreground">No services.</div>}
        {filtered.map((s: any) => (
          <div key={s.id} className="p-4 grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_auto] gap-3 items-center">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#ff6b35]">{s.platform}</span>
                <span className="font-semibold truncate">{s.name}</span>
                {!s.is_active && <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-muted text-muted-foreground">HIDDEN</span>}
                {s.provider_service_id
                  ? <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-100 text-emerald-700 font-semibold">Mapped #{s.provider_service_id}</span>
                  : <span className="text-[10px] px-2 py-0.5 rounded bg-amber-100 text-amber-700 font-semibold">Unmapped</span>}
              </div>
              <div className="text-[11px] text-muted-foreground mt-1">
                ₦{(Number(s.price_per_unit) * 1000).toLocaleString()} / 1000 · Range {s.min_quantity.toLocaleString()}–{s.max_quantity.toLocaleString()}
              </div>
            </div>
            <div className="flex gap-2 flex-wrap">
              <button onClick={() => setEditing(s)} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-border hover:border-[#ff6b35] hover:text-[#ff6b35] text-xs font-bold">
                <Pencil className="h-3 w-3" /> Edit
              </button>
              <button onClick={() => toggle(s)} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-border hover:border-[#ff6b35] hover:text-[#ff6b35] text-xs font-bold">
                {s.is_active ? <><EyeOff className="h-3 w-3" /> Hide</> : <><Eye className="h-3 w-3" /> Show</>}
              </button>
              <button onClick={() => remove(s)} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 text-xs font-bold">
                <Trash2 className="h-3 w-3" /> Delete
              </button>
            </div>
          </div>
        ))}
      </div>

      {editing !== null && (
        <ServiceEditor
          initial={editing}
          onClose={() => setEditing(null)}
          onSave={async (input) => {
            try {
              await upsertFn({ data: input });
              toast.success(input.id ? "Service updated" : "Service created");
              qc.invalidateQueries({ queryKey: ["admin-services"] });
              qc.invalidateQueries({ queryKey: ["services"] });
              setEditing(null);
            } catch (e: any) { toast.error(e.message); }
          }}
        />
      )}
    </div>
  );
}

function ServiceEditor({ initial, onClose, onSave }: { initial: any; onClose: () => void; onSave: (input: ServiceUpsertInput) => Promise<void> }) {
  const [form, setForm] = useState<ServiceUpsertInput>({
    id: initial.id,
    platform: initial.platform ?? "Instagram",
    name: initial.name ?? "",
    description: initial.description ?? "",
    category: initial.category ?? "",
    price_per_unit: Number(initial.price_per_unit ?? 0),
    min_quantity: Number(initial.min_quantity ?? 100),
    max_quantity: Number(initial.max_quantity ?? 100000),
    provider_service_id: initial.provider_service_id ?? "",
    is_active: initial.is_active ?? true,
  });
  const [saving, setSaving] = useState(false);

  const platforms = ["Instagram", "TikTok", "YouTube", "Twitter / X", "Facebook", "LinkedIn", "Telegram", "Twitch", "Pinterest", "Snapchat", "Reddit"];

  return (
    <div className="fixed inset-0 z-50 bg-black/60 overflow-y-auto p-4 flex items-start sm:items-center justify-center" onClick={onClose}>
      <div className="bg-background rounded-3xl w-full max-w-lg p-6 shadow-2xl my-auto animate-float-up" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-black">{form.id ? "Edit service" : "New service"}</h2>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-accent"><X className="h-5 w-5" /></button>
        </div>

        <div className="mt-4 space-y-3">
          <Field label="Platform">
            <select value={form.platform} onChange={(e) => setForm({ ...form, platform: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-input bg-background text-sm">
              {platforms.map((p) => <option key={p}>{p}</option>)}
            </select>
          </Field>
          <Field label="Service name">
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Instagram Followers – Real"
              className="w-full px-3 py-2 rounded-lg border border-input bg-background text-sm" />
          </Field>
          <Field label="Description (optional)">
            <textarea value={form.description ?? ""} onChange={(e) => setForm({ ...form, description: e.target.value })}
              rows={2}
              className="w-full px-3 py-2 rounded-lg border border-input bg-background text-sm" />
          </Field>
          <div className="grid grid-cols-3 gap-3">
            <Field label="Price / unit (₦)">
              <input type="number" step="0.0001" value={form.price_per_unit}
                onChange={(e) => setForm({ ...form, price_per_unit: parseFloat(e.target.value || "0") })}
                className="w-full px-3 py-2 rounded-lg border border-input bg-background text-sm" />
            </Field>
            <Field label="Min qty">
              <input type="number" value={form.min_quantity}
                onChange={(e) => setForm({ ...form, min_quantity: parseInt(e.target.value || "0", 10) })}
                className="w-full px-3 py-2 rounded-lg border border-input bg-background text-sm" />
            </Field>
            <Field label="Max qty">
              <input type="number" value={form.max_quantity}
                onChange={(e) => setForm({ ...form, max_quantity: parseInt(e.target.value || "0", 10) })}
                className="w-full px-3 py-2 rounded-lg border border-input bg-background text-sm" />
            </Field>
          </div>
          <div className="text-[11px] text-muted-foreground -mt-1">
            Preview: ₦{(form.price_per_unit * 1000).toLocaleString()} per 1000
          </div>
          <Field label="SMMStone service ID (for auto-submit)">
            <input value={form.provider_service_id ?? ""} onChange={(e) => setForm({ ...form, provider_service_id: e.target.value })}
              placeholder="e.g. 1234"
              className="w-full px-3 py-2 rounded-lg border border-input bg-background text-sm" />
          </Field>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.is_active ?? true} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />
            Active (visible to users)
          </label>
        </div>

        <div className="mt-5 flex gap-2 justify-end">
          <button onClick={onClose} className="px-4 py-2 rounded-lg border border-border text-sm font-bold">Cancel</button>
          <button
            disabled={saving}
            onClick={async () => { setSaving(true); await onSave(form); setSaving(false); }}
            className="px-4 py-2 rounded-lg bg-[#ff6b35] text-white text-sm font-bold hover:bg-[#ff5722] disabled:opacity-60 inline-flex items-center gap-2"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {form.id ? "Save changes" : "Create service"}
          </button>
        </div>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-1 block">{label}</label>
      {children}
    </div>
  );
}

function ProviderTab() {
  const qc = useQueryClient();
  const getBalance = useServerFn(getProviderBalance);
  const importFn = useServerFn(importProviderCatalog);
  const verifyFn = useServerFn(verifyServiceMappings);
  const { data, isLoading, refetch, error } = useQuery({
    queryKey: ["provider-balance"],
    queryFn: () => getBalance(),
    retry: false,
  });
  const [importing, setImporting] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [verifyResult, setVerifyResult] = useState<any | null>(null);

  async function runOrderSync() {
    const res = await fetch("/api/public/hooks/sync-orders", { method: "POST" });
    const json = await res.json();
    if (json.ok) toast.success(`Synced ${json.synced}/${json.total ?? 0} orders`);
    else toast.error(json.error ?? "Sync failed");
  }

  async function runImport() {
    setImporting(true);
    try {
      const r: any = await importFn({ data: { all: true } });
      const list: any[] = r.all ? r.results : [r];
      toast.success(list.map((x) => x.error ? `${x.provider}: ${x.error}` : `${x.provider}: +${x.created} new, ${x.updated} updated`).join(" | "));
      qc.invalidateQueries({ queryKey: ["admin-services"] });
      qc.invalidateQueries({ queryKey: ["services"] });
    } catch (e: any) { toast.error(e.message); }
    finally { setImporting(false); }
  }

  async function runVerify() {
    setVerifying(true);
    setVerifyResult(null);
    try {
      const r: any = await verifyFn({ data: {} });
      setVerifyResult(r);
      toast.success(`Checked ${r.totalMapped} mappings: ${r.valid} OK, ${r.stale.length} stale, ${r.drift.length} price drift`);
    } catch (e: any) { toast.error(e.message); }
    finally { setVerifying(false); }
  }

  return (
    <div className="space-y-4">
      <div className="rounded-3xl bg-card border border-border p-6">
        <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Upstream balances</div>
        {isLoading ? <Loader2 className="h-5 w-5 animate-spin mt-2" /> : error ? (
          <div className="text-sm text-red-600 mt-1">{(error as any).message}</div>
        ) : (
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {(data?.providers ?? []).map((p: any) => (
              <div key={p.code} className="rounded-2xl border border-border p-4">
                <div className="font-black">{p.name} <code className="text-xs text-muted-foreground">{p.code}</code></div>
                {p.error ? (
                  <div className="text-sm text-red-600 mt-1">{p.error}</div>
                ) : (
                  <>
                    <div className={`text-2xl font-black mt-1 ${p.low ? "text-red-600" : "text-[#ff6b35]"}`}>
                      {Number(p.balance).toFixed(2)} <span className="text-sm text-muted-foreground">{p.currency}</span>
                    </div>
                    {p.currency !== "NGN" && (
                      <div className="text-xs text-muted-foreground">≈ ₦{Number(p.balance_ngn ?? 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}</div>
                    )}
                    {p.low && <div className="text-xs font-bold text-red-600 mt-1">Low balance</div>}
                  </>
                )}
              </div>
            ))}
          </div>
        )}
        <button onClick={() => refetch()} className="mt-3 text-sm text-[#ff6b35] font-semibold inline-flex items-center gap-1"><RefreshCw className="h-3 w-3" /> Refresh</button>
      </div>

      <div className="rounded-3xl bg-card border border-border p-6">
        <div className="font-black text-lg">Service catalog</div>
        <p className="text-sm text-muted-foreground mt-1">
          Import the latest service list from thekclaut. New services are added as <em>hidden</em> so you can review pricing before publishing. Existing mapped services get their prices and quantity limits refreshed (rows marked <em>manual price</em> are preserved). Runs automatically every day at 03:00.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button onClick={runImport} disabled={importing} className="btn-primary inline-flex items-center gap-2 disabled:opacity-60">
            {importing ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
            Import catalog (all providers)
          </button>
          <button onClick={runVerify} disabled={verifying} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-border font-bold text-sm hover:border-[#ff6b35] hover:text-[#ff6b35] disabled:opacity-60">
            {verifying ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
            Verify mappings
          </button>
        </div>

        {verifyResult && (
          <div className="mt-4 space-y-3 text-sm">
            <div className="flex flex-wrap gap-2">
              <span className="px-2 py-1 rounded bg-emerald-100 text-emerald-800 font-semibold text-xs">{verifyResult.valid} valid</span>
              <span className="px-2 py-1 rounded bg-red-100 text-red-800 font-semibold text-xs">{verifyResult.stale.length} stale</span>
              <span className="px-2 py-1 rounded bg-amber-100 text-amber-800 font-semibold text-xs">{verifyResult.drift.length} price drift</span>
            </div>
            {verifyResult.stale.length > 0 && (
              <div>
                <div className="font-bold text-xs uppercase tracking-wider text-red-700 mb-1">Stale mappings (provider ID no longer exists)</div>
                <ul className="text-xs space-y-1">
                  {verifyResult.stale.slice(0, 20).map((s: any) => (
                    <li key={s.id}>• <strong>{s.platform}</strong> — {s.name} <span className="text-muted-foreground">#{s.provider_service_id}</span></li>
                  ))}
                </ul>
              </div>
            )}
            {verifyResult.drift.length > 0 && (
              <div>
                <div className="font-bold text-xs uppercase tracking-wider text-amber-700 mb-1">Price drift (upstream USD price changed)</div>
                <ul className="text-xs space-y-1">
                  {verifyResult.drift.slice(0, 20).map((s: any) => (
                    <li key={s.id}>• <strong>{s.platform}</strong> — {s.name}: ${Number(s.provider_price_usd).toFixed(4)} → ${Number(s.upstream_price_usd).toFixed(4)}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="rounded-3xl bg-card border border-border p-6">
        <div className="font-black text-lg">Sync orders now</div>
        <p className="text-sm text-muted-foreground mt-1">Pulls latest delivery status for all in-flight orders from thekclaut. Also runs automatically every 5 minutes.</p>
        <button onClick={runOrderSync} className="mt-4 btn-primary inline-flex items-center gap-2"><RefreshCw className="h-4 w-4" /> Run sync now</button>
      </div>
    </div>
  );
}
