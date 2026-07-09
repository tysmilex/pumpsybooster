import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { StatusBadge } from "./dashboard";
import { ExternalLink, RefreshCw, Loader2, Copy } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { syncOrderStatus } from "@/lib/smm.functions";
import { useState } from "react";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/orders")({
  head: () => ({ meta: [{ title: "Orders — Engageflow" }] }),
  component: OrdersPage,
});

function OrdersPage() {
  const { user } = Route.useRouteContext();
  const qc = useQueryClient();
  const sync = useServerFn(syncOrderStatus);
  const [syncing, setSyncing] = useState<string | null>(null);

  const { data: orders = [] } = useQuery({
    queryKey: ["orders", user.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("orders")
        .select("*, services(platform, name)")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  async function refresh(id: string) {
    setSyncing(id);
    try {
      await sync({ data: { orderId: id } });
      await qc.invalidateQueries({ queryKey: ["orders", user.id] });
      toast.success("Status updated");
    } catch (e: any) {
      toast.error(e.message ?? "Could not refresh status");
    } finally {
      setSyncing(null);
    }
  }

  return (
    <div className="space-y-6 animate-float-up">
      <div>
        <h1 className="text-2xl sm:text-3xl font-black">My Orders</h1>
        <p className="text-muted-foreground mt-1">Track every order you've placed. Tap refresh to sync live delivery status.</p>
      </div>

      <div className="rounded-3xl bg-card border border-border overflow-hidden">
        {orders.length ? (
          <div className="divide-y divide-border">
            {orders.map((o: any) => (
              <div key={o.id} className="p-5 grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_auto] gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#ff6b35]">{o.services?.platform}</span>
                    <span className="font-bold">{o.services?.name}</span>
                    <span className="text-xs text-muted-foreground">× {o.quantity.toLocaleString()}</span>
                  </div>
                  <a href={o.link} target="_blank" rel="noopener noreferrer" className="mt-1 text-xs text-muted-foreground inline-flex items-center gap-1 hover:text-[#ff6b35] break-all">
                    {o.link} <ExternalLink className="h-3 w-3 shrink-0" />
                  </a>
                  <div className="mt-2 flex items-center gap-3 flex-wrap text-[11px] text-muted-foreground">
                    <button
                      onClick={() => { navigator.clipboard.writeText(o.id); toast.success("Order ID copied"); }}
                      className="inline-flex items-center gap-1 hover:text-[#ff6b35]"
                      title="Copy order ID"
                    >
                      <Copy className="h-3 w-3" /> ID: {String(o.id).slice(0, 8)}…
                    </button>
                    {o.provider_order_id && <span>Provider #{o.provider_order_id}</span>}
                    {o.provider_status && <span>· {o.provider_status}</span>}
                    {o.remains != null && <span>· Remains: {Number(o.remains).toLocaleString()}</span>}
                    <span>· {new Date(o.created_at).toLocaleString()}</span>
                  </div>
                  {o.error_message && (
                    <div className="mt-2 text-[11px] text-red-500">{o.error_message}</div>
                  )}
                </div>
                <div className="text-left sm:text-right flex sm:flex-col items-start sm:items-end gap-2">
                  <div className="font-black text-[#ff6b35]">₦{Number(o.price).toLocaleString()}</div>
                  <StatusBadge status={o.status} />
                  {o.provider_order_id && ["pending", "processing"].includes(o.status) && (
                    <button
                      onClick={() => refresh(o.id)}
                      disabled={syncing === o.id}
                      className="inline-flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-full border border-border hover:border-[#ff6b35] hover:text-[#ff6b35] disabled:opacity-50"
                    >
                      {syncing === o.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
                      Refresh
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-12 text-center">
            <p className="text-sm text-muted-foreground">No orders yet.</p>
            <Link to="/services" className="mt-3 inline-block btn-primary">Browse services</Link>
          </div>
        )}
      </div>
    </div>
  );
}
