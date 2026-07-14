import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listProducts } from "@/lib/catalog/catalog.functions";
import { Loader2, Search } from "lucide-react";
import { ProviderBadge } from "@/components/ProviderBadge";

export const Route = createFileRoute("/_authenticated/services-catalog")({
  head: () => ({ meta: [{ title: "Services — Engageflow" }] }),
  component: ServicesCatalog,
});

function ServicesCatalog() {
  const listFn = useServerFn(listProducts);
  const { data, isLoading } = useQuery({
    queryKey: ["products"],
    queryFn: () => listFn({ data: {} }),
  });
  const products = (data?.products ?? []) as any[];
  const [q, setQ] = useState("");
  const [providerFilter, setProviderFilter] = useState<string>("all");

  const providers = useMemo(
    () => Array.from(new Set(products.map((p) => p.provider).filter(Boolean))) as string[],
    [products]
  );

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return products.filter((p) => {
      if (providerFilter !== "all" && p.provider !== providerFilter) return false;
      if (!s) return true;
      return [p.display_name, p.platform, p.category, p.provider_service_id, p.provider]
        .filter(Boolean).some((v: string) => String(v).toLowerCase().includes(s));
    });
  }, [products, q, providerFilter]);

  return (
    <div className="space-y-6 animate-float-up">
      <div>
        <h1 className="text-2xl sm:text-3xl font-black">Services</h1>
        <p className="text-muted-foreground mt-1">Browse the full price list. Head to New Order to place an order.</p>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search services…"
            className="w-full pl-11 pr-4 py-3 rounded-2xl border border-input bg-background focus:outline-none focus:ring-2 focus:ring-[#ff6b35]" />
        </div>
        <div className="flex gap-2 flex-wrap">
          <button onClick={() => setProviderFilter("all")}
            className={`px-4 py-2 rounded-2xl text-sm font-semibold border transition ${providerFilter === "all" ? "bg-[#ff6b35] text-white border-[#ff6b35]" : "bg-background border-input text-muted-foreground hover:text-foreground"}`}>
            All providers
          </button>
          {providers.map((prov) => (
            <button key={prov} onClick={() => setProviderFilter(prov)}
              className={`px-4 py-2 rounded-2xl text-sm font-semibold border transition ${providerFilter === prov ? "bg-[#ff6b35] text-white border-[#ff6b35]" : "bg-background border-input text-muted-foreground hover:text-foreground"}`}>
              {prov === "thekclaut" ? "Klaut" : prov === "n1panel" ? "N1Panel" : prov}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-3xl bg-card border border-border overflow-hidden">
        {isLoading ? (
          <div className="p-10 text-center text-muted-foreground"><Loader2 className="inline h-5 w-5 animate-spin" /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-muted-foreground text-xs uppercase tracking-wider">
                <tr>
                  <th className="text-left px-4 py-3">Provider</th>
                  <th className="text-left px-4 py-3">Code</th>
                  <th className="text-left px-4 py-3">Platform</th>
                  <th className="text-left px-4 py-3">Service</th>
                  <th className="text-right px-4 py-3">Rate / 1000</th>
                  <th className="text-right px-4 py-3">Min</th>
                  <th className="text-right px-4 py-3">Max</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-muted/30">
                    <td className="px-4 py-3"><ProviderBadge provider={p.provider} /></td>
                    <td className="px-4 py-3 font-mono text-xs">{p.provider_service_id}</td>
                    <td className="px-4 py-3">{p.platform}</td>
                    <td className="px-4 py-3">{p.display_name}</td>
                    <td className="px-4 py-3 text-right font-semibold">₦{Number(p.selling_per_1k ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                    <td className="px-4 py-3 text-right">{p.min_order?.toLocaleString() ?? "—"}</td>
                    <td className="px-4 py-3 text-right">{p.max_order?.toLocaleString() ?? "—"}</td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr><td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">No services match your search.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
