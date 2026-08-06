import { createFileRoute } from "@tanstack/react-router";
import { cleanProductName } from "@/lib/catalog/clean-name";

/**
 * Maintenance hook: rewrite products.display_name into clean, customer-friendly names.
 * Display-only — provider_service_id, routing and pricing are untouched.
 */
export const Route = createFileRoute("/api/public/hooks/clean-product-names")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const url = new URL(request.url);
        const dryRun = url.searchParams.get("dry") === "1";

        let scanned = 0, changed = 0;
        const samples: Array<{ before: string; after: string }> = [];

        for (let from = 0; ; from += 500) {
          const { data: page, error } = await supabaseAdmin
            .from("products").select("id, display_name").order("id").range(from, from + 499);
          if (error) return Response.json({ ok: false, error: error.message }, { status: 500 });
          if (!page?.length) break;
          scanned += page.length;

          for (const p of page) {
            const next = cleanProductName(String(p.display_name ?? ""));
            if (!next || next === p.display_name) continue;
            if (samples.length < 10) samples.push({ before: String(p.display_name), after: next });
            changed++;
            if (!dryRun) await supabaseAdmin.from("products").update({ display_name: next }).eq("id", p.id);
          }
          if (page.length < 500) break;
        }

        return Response.json({ ok: true, dryRun, scanned, changed, samples });
      },
    },
  },
});
