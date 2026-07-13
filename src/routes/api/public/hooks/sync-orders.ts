import { createFileRoute } from "@tanstack/react-router";
import { applyStatusUpdate } from "@/lib/smm.functions";

export const Route = createFileRoute("/api/public/hooks/sync-orders")({
  server: {
    handlers: {
      POST: async () => {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { callProviderRaw, loadProvider } = await import("@/lib/providers/provider.server");

        const { data: providers } = await supabaseAdmin.from("providers").select("code").eq("is_active", true);
        if (!providers?.length) return Response.json({ ok: true, synced: 0 });

        let syncedTotal = 0;
        const perProvider: Record<string, number> = {};

        for (const p of providers) {
          const code = p.code as string;
          const { data: orders } = await supabaseAdmin
            .from("orders").select("*")
            .not("provider_order_id", "is", null)
            .eq("provider", code)
            .in("status", ["pending", "processing"])
            .limit(100);
          if (!orders?.length) continue;

          let prov;
          try { prov = await loadProvider(code); } catch { continue; }
          const ids = orders.map((o) => o.provider_order_id).join(",");
          let json: any;
          try {
            json = await callProviderRaw(prov, { action: "status", orders: ids });
          } catch (e: any) {
            console.error(`sync-orders ${code}:`, e?.message);
            continue;
          }
          let synced = 0;
          for (const o of orders) {
            const r = json?.[o.provider_order_id!];
            if (!r) continue;
            try { await applyStatusUpdate(supabaseAdmin, o, r); synced++; } catch (e) { console.error("sync err", o.id, e); }
          }
          perProvider[code] = synced;
          syncedTotal += synced;
        }
        return Response.json({ ok: true, synced: syncedTotal, perProvider });
      },
    },
  },
});
