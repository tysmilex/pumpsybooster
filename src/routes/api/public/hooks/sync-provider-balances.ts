import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/hooks/sync-provider-balances")({
  server: {
    handlers: {
      POST: async () => {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { callProviderRaw, loadProvider } = await import("@/lib/providers/provider.server");
        const { data: providers } = await supabaseAdmin.from("providers").select("code").eq("is_active", true);
        const results: Array<{ code: string; balance?: number; currency?: string; error?: string; low?: boolean }> = [];
        for (const p of providers ?? []) {
          try {
            const prov = await loadProvider(p.code);
            const r = await callProviderRaw(prov, { action: "balance" });
            const balance = Number(r?.balance ?? 0);
            const currency = String(r?.currency ?? "");
            await supabaseAdmin.from("providers").update({
              balance, balance_currency: currency, balance_updated_at: new Date().toISOString(),
              last_error: null, last_error_at: null,
            }).eq("code", p.code);
            const low = prov.low_balance_threshold != null && balance < Number(prov.low_balance_threshold);
            results.push({ code: p.code, balance, currency, low });
          } catch (e: any) {
            await supabaseAdmin.from("providers").update({
              last_error: String(e?.message ?? e).slice(0, 500),
              last_error_at: new Date().toISOString(),
            }).eq("code", p.code);
            results.push({ code: p.code, error: String(e?.message ?? e) });
          }
        }
        return Response.json({ ok: true, results });
      },
    },
  },
});
