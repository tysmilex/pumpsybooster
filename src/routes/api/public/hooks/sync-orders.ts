import { createFileRoute } from "@tanstack/react-router";
import { applyStatusUpdate } from "@/lib/smm.functions";

const DEFAULT_PROVIDER_URL = "https://thekclaut.com/api/v2";

export const Route = createFileRoute("/api/public/hooks/sync-orders")({
  server: {
    handlers: {
      POST: async () => {
        const url = (process.env.SMM_PROVIDER_URL as string) || DEFAULT_PROVIDER_URL;
        const key = process.env.THEKCLAUT_API_KEY;
        if (!key) return Response.json({ error: "no api key" }, { status: 500 });

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: orders, error } = await supabaseAdmin
          .from("orders")
          .select("*")
          .not("provider_order_id", "is", null)
          .in("status", ["pending", "processing"])
          .limit(100);
        if (error) return Response.json({ error: error.message }, { status: 500 });
        if (!orders?.length) return Response.json({ ok: true, synced: 0 });

        const ids = orders.map((o) => o.provider_order_id).join(",");
        const form = new URLSearchParams({ key, action: "status", orders: ids });
        const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: form.toString() });
        const text = await res.text();
        let json: any;
        try { json = JSON.parse(text); } catch { return Response.json({ error: "non-json", body: text.slice(0, 200) }, { status: 502 }); }

        let synced = 0;
        for (const o of orders) {
          const r = json?.[o.provider_order_id!];
          if (!r) continue;
          try { await applyStatusUpdate(supabaseAdmin, o, r); synced++; } catch (e) { console.error("sync err", o.id, e); }
        }
        return Response.json({ ok: true, synced, total: orders.length });
      },
    },
  },
});
