import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { getMarkup, updateMarkup } from "@/lib/catalog/catalog.functions";

/** Per-provider markup list — each provider has its own editable % */
export function ProviderMarkupEditor({ compact = false }: { compact?: boolean }) {
  const get = useServerFn(getMarkup);
  const upd = useServerFn(updateMarkup);
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["markup"], queryFn: () => get({}) });
  const [values, setValues] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!data) return;
    const next: Record<string, string> = {};
    for (const p of data.providers) next[p.code] = String(Number((p.markup_percent * 100).toFixed(2)));
    setValues(next);
  }, [data]);

  const mut = useMutation({
    mutationFn: (args: { provider: string; pct: number }) => upd({ data: { provider: args.provider, markup_percent: args.pct } }),
    onSuccess: () => {
      toast.success("Markup updated");
      qc.invalidateQueries({ queryKey: ["markup"] });
      qc.invalidateQueries({ queryKey: ["products"] });
      qc.invalidateQueries({ queryKey: ["admin-products"] });
      qc.invalidateQueries({ queryKey: ["admin-markup"] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  if (isLoading || !data) return <div className="flex items-center gap-2 text-slate-400 text-sm"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</div>;

  return (
    <div className={`bg-slate-900 border border-slate-800 rounded-lg p-4 space-y-3 ${compact ? "" : "max-w-lg"}`}>
      <div className="text-sm font-medium">Markup per provider</div>
      <p className="text-xs text-slate-400">Selling price = provider cost × (1 + markup). Applied per product based on its provider.</p>
      <div className="space-y-2">
        {data.providers.map((p) => (
          <div key={p.code} className="flex items-center gap-2">
            <div className="w-40 text-sm">
              {p.name} <code className="text-xs text-slate-500">{p.code}</code>
            </div>
            <input
              type="number" min={0} max={1000} step={1}
              value={values[p.code] ?? ""}
              onChange={(e) => setValues((v) => ({ ...v, [p.code]: e.target.value }))}
              className="w-24 px-2 py-1 bg-slate-950 border border-slate-800 rounded text-sm"
            />
            <span className="text-slate-500 text-sm">%</span>
            <button
              disabled={mut.isPending}
              onClick={() => mut.mutate({ provider: p.code, pct: Number(values[p.code]) / 100 })}
              className="px-3 py-1 bg-slate-100 text-slate-900 rounded text-sm font-medium disabled:opacity-50"
            >Save</button>
            {p.is_default && <span className="text-xs text-amber-400">using default</span>}
          </div>
        ))}
      </div>
      <div className="text-xs text-slate-500">Fallback default for providers with no rate: {(data.markup_percent * 100).toFixed(0)}%</div>
    </div>
  );
}
