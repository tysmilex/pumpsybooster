import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getAlerts, reconcileWebhook } from "@/lib/admin/admin.functions";
import { Loader2, AlertTriangle, Bell } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/control-panel/alerts")({
  head: () => ({ meta: [{ title: "Alerts — Admin" }, { name: "robots", content: "noindex" }] }),
  component: AlertsPage,
});

const money = (n: any) => `₦${Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}`;

function AlertsPage() {
  const fn = useServerFn(getAlerts);
  const rec = useServerFn(reconcileWebhook);
  const { data, isLoading, refetch } = useQuery({ queryKey: ["admin-alerts"], queryFn: () => fn({}) });
  const mut = useMutation({
    mutationFn: (id: string) => rec({ data: { id } }),
    onSuccess: () => { toast.success("Reconciled"); refetch(); },
    onError: (e: any) => toast.error(e.message),
  });

  if (isLoading || !data) return <div className="flex items-center gap-2 text-slate-400"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</div>;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold flex items-center gap-2"><Bell className="h-6 w-6" /> Alerts</h1>

      {data.lowBalance && (
        <Section title="Low provider balance" tone="amber">
          <div className="text-sm">TheKclaut balance: {money(Number(data.balance?.balance_ngn ?? 0))} (below {money(Number(data.settings?.low_balance_threshold_ngn ?? 0))})</div>
        </Section>
      )}

      <Section title={`Failed orders (${data.failedOrders.length})`} tone={data.failedOrders.length ? "red" : "neutral"}>
        {data.failedOrders.length === 0 ? <div className="text-sm text-slate-500">None</div> : (
          <div className="space-y-1">
            {data.failedOrders.map((o: any) => (
              <div key={o.id} className="flex justify-between text-sm py-1 border-b border-slate-800">
                <span className="text-slate-400 font-mono text-xs">{o.id.slice(0, 8)}</span>
                <span className="text-red-400 flex-1 mx-3 truncate">{o.error_message}</span>
                <span>{money(o.price)}</span>
              </div>
            ))}
          </div>
        )}
      </Section>

      <Section title={`Failed / unreconciled webhooks (${data.failedWebhooks.length})`} tone={data.failedWebhooks.length ? "red" : "neutral"}>
        {data.failedWebhooks.length === 0 ? <div className="text-sm text-slate-500">None</div> : (
          <div className="space-y-1">
            {data.failedWebhooks.map((w: any) => (
              <div key={w.id} className="flex justify-between items-center text-sm py-1 border-b border-slate-800">
                <span className="text-slate-400 text-xs">{w.provider} · {w.reference}</span>
                <span className="text-red-400 flex-1 mx-3 truncate">{w.error}</span>
                <button onClick={() => mut.mutate(w.id)} className="px-2 py-0.5 bg-slate-800 hover:bg-slate-700 rounded text-xs">Reconcile</button>
              </div>
            ))}
          </div>
        )}
      </Section>

      <Section title={`Large orders (${data.largeOrders.length})`} tone={data.largeOrders.length ? "amber" : "neutral"}>
        {data.largeOrders.length === 0 ? <div className="text-sm text-slate-500">None above threshold</div> : (
          <div className="space-y-1">
            {data.largeOrders.map((o: any) => (
              <div key={o.id} className="flex justify-between text-sm py-1 border-b border-slate-800">
                <span className="text-slate-400 font-mono text-xs">{o.id.slice(0, 8)}</span>
                <span>{money(o.price)}</span>
                <span className="text-xs text-slate-500">{new Date(o.created_at).toLocaleDateString()}</span>
              </div>
            ))}
          </div>
        )}
      </Section>
    </div>
  );
}

function Section({ title, tone, children }: { title: string; tone: "amber" | "red" | "neutral"; children: React.ReactNode }) {
  const border = tone === "amber" ? "border-amber-800/60 bg-amber-950/20" : tone === "red" ? "border-red-800/60 bg-red-950/20" : "border-slate-800 bg-slate-900";
  const icon = tone === "amber" || tone === "red" ? <AlertTriangle className={`h-4 w-4 ${tone === "amber" ? "text-amber-400" : "text-red-400"}`} /> : null;
  return (
    <div className={`border rounded-lg p-5 ${border}`}>
      <div className="text-sm font-medium mb-3 flex items-center gap-2">{icon}{title}</div>
      {children}
    </div>
  );
}
