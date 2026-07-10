import { createFileRoute } from "@tanstack/react-router";

const DEFAULT_URL = "https://thekclaut.com/api/v2";

const PLATFORM_KEYWORDS: Array<[RegExp, string]> = [
  [/instagram|\binsta\b|\big\b/i, "Instagram"],
  [/tiktok|tik\s?tok/i, "TikTok"],
  [/youtube|\byt\b/i, "YouTube"],
  [/twitter|(^|\b)x(\b|$)/i, "Twitter"],
  [/facebook|\bfb\b/i, "Facebook"],
  [/linkedin/i, "LinkedIn"],
  [/telegram/i, "Telegram"],
  [/whatsapp/i, "WhatsApp"],
  [/spotify/i, "Spotify"],
  [/website|traffic/i, "Website"],
];
function detectPlatform(category: string, name: string): string {
  const hay = `${category} ${name}`;
  for (const [rx, label] of PLATFORM_KEYWORDS) if (rx.test(hay)) return label;
  return "Other";
}

export const Route = createFileRoute("/api/public/hooks/sync-provider-catalog")({
  server: {
    handlers: {
      POST: async () => {
        const url = (process.env.SMM_PROVIDER_URL as string) || DEFAULT_URL;
        const key = process.env.THEKCLAUT_API_KEY;
        if (!key) return Response.json({ ok: false, error: "no api key" }, { status: 500 });

        try {
          const form = new URLSearchParams({ key, action: "services" });
          const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: form.toString() });
          const text = await res.text();
          const services: any = JSON.parse(text);
          if (!Array.isArray(services)) return Response.json({ ok: false, error: "unexpected response" }, { status: 502 });

          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const rows = services.map((s: any) => {
            const service_id = String(s.service ?? s.id ?? "").trim();
            const name = String(s.name ?? "").trim() || `Service ${service_id}`;
            const category = String(s.category ?? "").trim();
            return {
              provider: "thekclaut", service_id, name, category: category || null,
              platform: detectPlatform(category, name),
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
            const { error } = await supabaseAdmin.from("provider_services").upsert(chunk as any, { onConflict: "provider,service_id" });
            if (error) return Response.json({ ok: false, error: error.message }, { status: 500 });
            upserted += chunk.length;
          }
          return Response.json({ ok: true, upserted, upstream: services.length });
        } catch (e: any) {
          return Response.json({ ok: false, error: e?.message ?? "sync failed" }, { status: 500 });
        }
      },
    },
  },
});
