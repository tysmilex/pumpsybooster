import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getAlerts, updateAdminSettings } from "@/lib/admin/admin.functions";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

export const Route = createFileRoute("/control-panel/settings")({
  head: () => ({ meta: [{ title: "Settings — Admin" }, { name: "robots", content: "noindex" }] }),
  component: SettingsPage,
});

function SettingsPage() {
  const alerts = useServerFn(getAlerts);
  const upd = useServerFn(updateAdminSettings);
  const { data, isLoading, refetch } = useQuery({ queryKey: ["admin-alerts-settings"], queryFn: () => alerts({}) });
  const [low, setLow] = useState("");
  const [large, setLarge] = useState("");

  useEffect(() => {
    if (data?.settings) {
      setLow(String(data.settings.low_balance_threshold_ngn));
      setLarge(String(data.settings.large_order_threshold_ngn));
    }
  }, [data]);

  const mut = useMutation({
    mutationFn: () => upd({ data: { lowBalance: Number(low), largeOrder: Number(large) } }),
    onSuccess: () => { toast.success("Saved"); refetch(); },
    onError: (e: any) => toast.error(e.message),
  });

  if (isLoading || !data) return <div className="flex items-center gap-2 text-slate-400"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</div>;

  return (
    <div className="space-y-6 max-w-2xl">
      <h1 className="text-2xl font-semibold">Settings</h1>

      <div className="bg-slate-900 border border-slate-800 rounded-lg p-5 space-y-4">
        <div className="text-sm font-medium">Alert thresholds</div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">Provider low-balance threshold (₦)</label>
          <input value={low} onChange={(e) => setLow(e.target.value)} type="number" className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded text-sm" />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">Large-order flag threshold (₦)</label>
          <input value={large} onChange={(e) => setLarge(e.target.value)} type="number" className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded text-sm" />
        </div>
        <button disabled={mut.isPending} onClick={() => mut.mutate()} className="px-4 py-2 bg-slate-100 text-slate-900 rounded text-sm font-medium disabled:opacity-50">Save</button>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-lg p-5">
        <div className="text-sm font-medium mb-3">Provider API</div>
        <div className="text-sm text-slate-400">TheKclaut API key: <span className="text-emerald-400">configured</span> (stored as backend secret; never displayed).</div>
      </div>
    </div>
  );
}
