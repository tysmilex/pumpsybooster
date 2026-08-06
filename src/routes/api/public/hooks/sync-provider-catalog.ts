import { createFileRoute } from "@tanstack/react-router";

/**
 * Daily cron: refresh `provider_services` for EVERY active provider from its live API,
 * and auto-create active products for any service that doesn't have one yet.
 */
export const Route = createFileRoute("/api/public/hooks/sync-provider-catalog")({
  server: {
    handlers: {
      POST: async () => {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { callProvider, detectPlatform } = await import("@/lib/providers/provider.server");
        const { cleanProductName } = await import("@/lib/catalog/clean-name");

        const { data: providers } = await supabaseAdmin
          .from("providers").select("code").eq("is_active", true).order("code");

        const results: any[] = [];
        for (const p of providers ?? []) {
          const code = p.code as string;
          try {
            const services = await callProvider(code, { action: "services" });
            if (!Array.isArray(services)) throw new Error("unexpected response");

            const rows = services.map((s: any) => {
              const service_id = String(s.service ?? s.id ?? "").trim();
              const rawName = String(s.name ?? "").trim() || `Service ${service_id}`;
              const category = String(s.category ?? "").trim();
              return {
                provider: code,
                service_id,
                name: rawName,
                category: category || null,
                platform: detectPlatform(category, rawName),
                service_type: s.type ? String(s.type) : null,
                cost_per_1k: Number(s.rate ?? 0),
                min_order: Math.max(1, Number(s.min ?? 1)),
                max_order: Math.max(1, Number(s.max ?? 100000)),
                refill: Boolean(s.refill),
                cancellable: Boolean(s.cancel),
                raw: s,
                last_synced_at: new Date().toISOString(),
              };
            }).filter((r) => r.service_id);

            let upserted = 0;
            for (let i = 0; i < rows.length; i += 500) {
              const chunk = rows.slice(i, i + 500);
              const { error } = await supabaseAdmin
                .from("provider_services").upsert(chunk as any, { onConflict: "provider,service_id" });
              if (error) throw new Error(error.message);
              upserted += chunk.length;
            }

            // Auto-create products for services with no product yet
            const havePid = new Set<string>();
            for (let from = 0; ; from += 1000) {
              const { data: page } = await supabaseAdmin
                .from("products").select("provider_service_id").eq("provider", code).range(from, from + 999);
              if (!page?.length) break;
              for (const r of page) havePid.add(String(r.provider_service_id));
              if (page.length < 1000) break;
            }
            const toCreate = rows.filter((r) => !havePid.has(r.service_id)).map((r) => ({
              provider: code,
              provider_service_id: r.service_id,
              platform: r.platform,
              category: r.category,
              display_name: cleanProductName(r.name),
              is_active: true,
              sort_order: 0,
            }));
            let createdProducts = 0;
            for (let i = 0; i < toCreate.length; i += 500) {
              const chunk = toCreate.slice(i, i + 500);
              const { error } = await supabaseAdmin.from("products").insert(chunk as any);
              if (error) throw new Error(error.message);
              createdProducts += chunk.length;
            }

            results.push({ provider: code, upserted, upstream: services.length, createdProducts });
          } catch (e: any) {
            results.push({ provider: code, error: String(e?.message ?? e) });
          }
        }
        return Response.json({ ok: true, results });
      },
    },
  },
});
