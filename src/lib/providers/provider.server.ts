// Generic multi-provider SMM panel client (server-only).
// Reads provider config from the `providers` table and the API key from
// the env var whose name is stored in `api_key_env`.

export type ProviderRow = {
  id: string;
  code: string;
  name: string;
  api_url: string;
  api_key_env: string;
  is_active: boolean;
  balance: number | null;
  balance_currency: string | null;
  balance_updated_at: string | null;
  low_balance_threshold: number | null;
  last_error: string | null;
};

export async function loadProvider(code: string): Promise<ProviderRow> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("providers")
    .select("*")
    .eq("code", code)
    .maybeSingle();
  if (error || !data) throw new Error(`Provider "${code}" not configured`);
  return data as ProviderRow;
}

export async function callProviderRaw(
  provider: ProviderRow,
  body: Record<string, string | number>
): Promise<any> {
  if (!provider.is_active) throw new Error(`Provider ${provider.code} is disabled`);
  const key = process.env[provider.api_key_env];
  if (!key) throw new Error(`${provider.api_key_env} not configured`);
  const form = new URLSearchParams({
    key,
    ...Object.fromEntries(Object.entries(body).map(([k, v]) => [k, String(v)])),
  });
  let res: Response;
  try {
    res = await fetch(provider.api_url, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: form.toString(),
    });
  } catch (e: any) {
    throw new Error(`Provider unreachable: ${e?.message ?? "network error"}`);
  }
  const text = await res.text();
  let json: any;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(`Provider returned non-JSON: ${text.slice(0, 200)}`);
  }
  if (json?.error) throw new Error(String(json.error));
  return json;
}

/** Call by provider code — loads config, sends request, records last_error on failure. */
export async function callProvider(code: string, body: Record<string, string | number>) {
  const p = await loadProvider(code);
  try {
    const r = await callProviderRaw(p, body);
    return r;
  } catch (e: any) {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin
      .from("providers")
      .update({ last_error: String(e?.message ?? e).slice(0, 500), last_error_at: new Date().toISOString() })
      .eq("code", code);
    throw e;
  }
}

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
  [/twitch/i, "Twitch"],
  [/threads/i, "Threads"],
  [/website|traffic/i, "Website"],
];

export function detectPlatform(category: string, name: string): string {
  const hay = `${category} ${name}`;
  for (const [rx, label] of PLATFORM_KEYWORDS) if (rx.test(hay)) return label;
  return "Other";
}
