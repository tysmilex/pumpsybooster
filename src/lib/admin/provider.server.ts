// Server-only TheKclaut API client used by admin functions.
// Loaded via dynamic import from *.functions.ts to keep it out of client bundles.

const DEFAULT_URL = "https://thekclaut.com/api/v2";

export async function callProvider(body: Record<string, string | number>) {
  const url = (process.env.SMM_PROVIDER_URL as string) || DEFAULT_URL;
  const key = process.env.THEKCLAUT_API_KEY;
  if (!key) throw new Error("THEKCLAUT_API_KEY not configured");
  const form = new URLSearchParams({
    key,
    ...Object.fromEntries(Object.entries(body).map(([k, v]) => [k, String(v)])),
  });
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: form.toString(),
  });
  const text = await res.text();
  let json: any;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(`Provider returned non-JSON: ${text.slice(0, 300)}`);
  }
  if (json?.error) throw new Error(`Provider: ${json.error}`);
  return json;
}
