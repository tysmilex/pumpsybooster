import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import priceList from "./price-list.seed.json";

/** Provider-aware call: routes to the right API URL + key based on the provider code. */
async function callProvider(providerCode: string, body: Record<string, string | number>) {
  const { callProvider: callAny } = await import("@/lib/providers/provider.server");
  return callAny(providerCode, body);
}


async function assertAdmin(ctx: { supabase: any; userId: string }) {
  const { data, error } = await ctx.supabase.rpc("has_role", { _user_id: ctx.userId, _role: "admin" });
  if (error || !data) throw new Error("Admin only");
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
  [/website|traffic/i, "Website"],
  [/twitch/i, "Twitch"],
  [/threads/i, "Threads"],
];

function detectPlatform(category: string, name: string): string {
  const hay = `${category} ${name}`;
  for (const [rx, label] of PLATFORM_KEYWORDS) if (rx.test(hay)) return label;
  return "Other";
}

/** Admin: sync a provider's catalog into provider_services (upsert by provider,service_id).
 *  Optionally auto-creates active products for any service that has no product yet. */
export const syncProviderCatalog = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d?: { code?: string; autoCreateProducts?: boolean }) => d ?? {})
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const code = data.code ?? "thekclaut";
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const services = await callProvider(code, { action: "services" });
    if (!Array.isArray(services)) throw new Error("Provider did not return an array");

    const rows = services.map((s: any) => {
      const service_id = String(s.service ?? s.id ?? "").trim();
      const name = String(s.name ?? "").trim() || `Service ${service_id}`;
      const category = String(s.category ?? "").trim();
      return {
        provider: code,
        service_id,
        name,
        category: category || null,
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

    // Which service_ids did we already know about before this pull?
    const knownBefore = new Set<string>();
    for (let from = 0; ; from += 1000) {
      const { data: page } = await supabaseAdmin
        .from("provider_services").select("service_id").eq("provider", code).range(from, from + 999);
      if (!page?.length) break;
      for (const r of page) knownBefore.add(String(r.service_id));
      if (page.length < 1000) break;
    }
    const brandNew = rows.filter((r) => !knownBefore.has(r.service_id));

    // upsert in chunks
    let upserted = 0;
    for (let i = 0; i < rows.length; i += 500) {
      const chunk = rows.slice(i, i + 500);
      const { error } = await supabaseAdmin.from("provider_services").upsert(chunk as any, { onConflict: "provider,service_id" });
      if (error) throw new Error(error.message);
      upserted += chunk.length;
    }

    // Mark stale rows (no longer returned upstream) — do NOT delete so history stays
    const seen = new Set(rows.map((r) => r.service_id));
    const stale: string[] = [];
    for (const id of knownBefore) if (!seen.has(id)) stale.push(id);

    // Auto-create products for services that have none yet
    let createdProducts = 0;
    const byPlatform: Record<string, number> = {};
    if (data.autoCreateProducts) {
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
        display_name: r.name,
        description: null,
        is_active: true,
        sort_order: 0,
      }));
      for (let i = 0; i < toCreate.length; i += 500) {
        const chunk = toCreate.slice(i, i + 500);
        const { error } = await supabaseAdmin.from("products").insert(chunk as any);
        if (error) throw new Error(error.message);
        createdProducts += chunk.length;
        for (const c of chunk) byPlatform[c.platform] = (byPlatform[c.platform] ?? 0) + 1;
      }
    }

    await supabaseAdmin.from("admin_audit_log").insert({
      admin_id: context.userId, action: "provider_catalog_sync", entity_type: "provider", entity_id: code,
      details: { upserted, upstream_total: services.length, new_services: brandNew.length, stale_count: stale.length, created_products: createdProducts },
    });

    return {
      provider: code,
      upserted,
      upstream: services.length,
      newServices: brandNew.length,
      knownServices: rows.length - brandNew.length,
      stale: stale.length,
      createdProducts,
      createdByPlatform: byPlatform,
    };
  });


/** Admin: list provider_services (paginated + filtered). */
export const listProviderServices = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { search?: string; platform?: string; category?: string; provider?: string; limit?: number; offset?: number }) => d ?? {})
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let q = supabaseAdmin.from("provider_services").select("*", { count: "exact" }).order("provider").order("platform").order("name");
    if (data.provider) q = q.eq("provider", data.provider);
    if (data.platform) q = q.eq("platform", data.platform);
    if (data.category) q = q.eq("category", data.category);
    if (data.search) q = q.ilike("name", `%${data.search}%`);
    q = q.range(data.offset ?? 0, (data.offset ?? 0) + (data.limit ?? 50) - 1);
    const { data: rows, count, error } = await q;
    if (error) throw new Error(error.message);
    return { rows: rows ?? [], count: count ?? 0 };
  });

async function buildProductList(data: { includeInactive?: boolean; platform?: string }, full: boolean) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  let q = supabaseAdmin.from("products").select("*").order("platform").order("sort_order").order("display_name");
  if (!data.includeInactive) q = q.eq("is_active", true);
  if (data.platform) q = q.eq("platform", data.platform);
  const { data: products, error } = await q;
  if (error) throw new Error(error.message);

  const providersInUse = Array.from(new Set((products ?? []).map((p: any) => p.provider))).filter(Boolean) as string[];
  const ids = Array.from(new Set((products ?? []).map((p: any) => p.provider_service_id)));
  const { data: psRows } = ids.length && providersInUse.length
    ? await supabaseAdmin.from("provider_services").select("provider, service_id, cost_per_1k, min_order, max_order, refill").in("provider", providersInUse).in("service_id", ids)
    : { data: [] as any[] };
  const psMap = new Map<string, any>();
  for (const r of psRows ?? []) psMap.set(`${r.provider}::${r.service_id}`, r);

  const { data: settings } = await supabaseAdmin.from("app_settings").select("markup_percent").eq("id", 1).maybeSingle();
  const defaultMarkup = Number(settings?.markup_percent ?? 0.2);
  const { data: providerRows } = await supabaseAdmin.from("providers").select("code, markup_percent, currency, fx_rate_to_ngn");
  const markupByProvider = new Map<string, number>();
  const fxByProvider = new Map<string, { currency: string; fx: number }>();
  for (const r of providerRows ?? []) {
    if ((r as any).markup_percent != null) markupByProvider.set(r.code, Number((r as any).markup_percent));
    fxByProvider.set(r.code, {
      currency: String((r as any).currency ?? "NGN").toUpperCase(),
      fx: Number((r as any).fx_rate_to_ngn ?? 1),
    });
  }

  const enriched = (products ?? []).map((p: any) => {
    const ps = psMap.get(`${p.provider}::${p.provider_service_id}`);
    const cost = ps ? Number(ps.cost_per_1k) : null;
    const markup = markupByProvider.get(p.provider) ?? defaultMarkup;
    const fxCfg = fxByProvider.get(p.provider) ?? { currency: "NGN", fx: 1 };
    // Mirrors place_product_order exactly: convert provider currency -> NGN, then apply markup.
    const costNgn = cost != null ? (fxCfg.currency === "NGN" ? cost : cost * fxCfg.fx) : null;
    const computed = costNgn != null ? Number((costNgn * (1 + markup)).toFixed(4)) : null;
    const selling_per_1k = p.price_override_per_1k != null ? Number(p.price_override_per_1k) : computed;

    // Customer-safe allowlist: never leak provider identity, upstream service id, or wholesale cost.
    const safe = {
      id: p.id,
      platform: p.platform,
      category: p.category,
      display_name: p.display_name,
      description: p.description,
      is_active: p.is_active,
      sort_order: p.sort_order,
      price_override_per_1k: p.price_override_per_1k,
      disabled_reason: p.disabled_reason,
      refill_status: p.refill_status,
      avg_time: p.avg_time,
      selling_per_1k,
      min_order: ps?.min_order ?? null,
      max_order: ps?.max_order ?? null,
      refill: ps?.refill ?? null,
      mapping_ok: !!ps,
    };
    if (!full) return safe;
    return {
      ...safe,
      provider: p.provider,
      provider_service_id: p.provider_service_id,
      cost_per_1k: cost,
      cost_per_1k_ngn: costNgn,
      provider_currency: fxCfg.currency,
      provider_fx_rate_to_ngn: fxCfg.fx,
    };
  });

  return {
    products: enriched,
    markup_percent: defaultMarkup,
    markup_by_provider: Object.fromEntries(markupByProvider),
  };
}

/** Anyone signed-in: list active products with computed selling price (no internal provider data). */
export const listProducts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { includeInactive?: boolean; platform?: string }) => d ?? {})
  .handler(async ({ data, context }) => {
    void context;
    return buildProductList(data, false);
  });

/** Admin only: same list, plus provider identity, upstream service id and wholesale cost. */
export const listProductsAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { includeInactive?: boolean; platform?: string }) => d ?? {})
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    return buildProductList(data, true);
  });


/** Admin: create a product mapping to a provider_service_id. */
export const createProduct = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: {
    platform: string; category?: string; display_name: string; description?: string;
    provider_service_id: string; provider?: string; is_active?: boolean; sort_order?: number;
  }) => {
    if (!d.platform || !d.display_name || !d.provider_service_id) throw new Error("platform, display_name and provider_service_id required");
    return d;
  })
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const provider = data.provider || "thekclaut";
    const { data: ps, error: psErr } = await supabaseAdmin.from("provider_services")
      .select("service_id, name, cost_per_1k").eq("provider", provider).eq("service_id", data.provider_service_id).maybeSingle();
    if (psErr || !ps) throw new Error("provider_service_id not found for provider " + provider);
    const { data: row, error } = await supabaseAdmin.from("products").insert({
      platform: data.platform,
      category: data.category ?? null,
      display_name: data.display_name,
      description: data.description ?? null,
      provider_service_id: data.provider_service_id,
      provider,
      is_active: data.is_active ?? true,
      sort_order: data.sort_order ?? 0,
    }).select().single();
    if (error) throw new Error(error.message);
    await supabaseAdmin.from("admin_audit_log").insert({
      admin_id: context.userId, action: "product_create", entity_type: "product", entity_id: row.id,
      details: { provider, provider_service_id: data.provider_service_id, mapped_name: ps.name },
    });
    return row;
  });

/** Admin: update a product. */
export const updateProduct = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string; patch: Partial<{ display_name: string; description: string | null; category: string | null; platform: string; provider_service_id: string; is_active: boolean; sort_order: number; disabled_reason: string | null; refill_status: string | null; price_override_per_1k: number | null; avg_time: string | null }> }) => d)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    if (data.patch.provider_service_id) {
      const { data: existing } = await supabaseAdmin.from("products").select("provider").eq("id", data.id).maybeSingle();
      const provider = existing?.provider ?? "thekclaut";
      const { data: ps } = await supabaseAdmin.from("provider_services").select("service_id").eq("provider", provider).eq("service_id", data.patch.provider_service_id).maybeSingle();
      if (!ps) throw new Error("provider_service_id not found for provider " + provider);
    }
    if (data.patch.price_override_per_1k != null && (!Number.isFinite(data.patch.price_override_per_1k) || data.patch.price_override_per_1k < 0)) {
      throw new Error("price_override_per_1k must be a non-negative number");
    }
    const { data: row, error } = await supabaseAdmin.from("products").update(data.patch as any).eq("id", data.id).select().single();
    if (error) throw new Error(error.message);
    await supabaseAdmin.from("admin_audit_log").insert({
      admin_id: context.userId, action: "product_update", entity_type: "product", entity_id: data.id, details: data.patch,
    });
    return row;
  });

/** Admin: wipe products + provider_services (pre-launch reset). */
export const wipeCatalog = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { count: orderCount } = await supabaseAdmin.from("orders").select("id", { count: "exact", head: true });
    if ((orderCount ?? 0) > 0) throw new Error(`Refusing to wipe: ${orderCount} orders exist`);
    const { error: e1 } = await supabaseAdmin.from("products").delete().neq("id", "00000000-0000-0000-0000-000000000000");
    if (e1) throw new Error(`products: ${e1.message}`);
    const { error: e2 } = await supabaseAdmin.from("provider_services").delete().neq("id", "00000000-0000-0000-0000-000000000000");
    if (e2) throw new Error(`provider_services: ${e2.message}`);
    return { ok: true };
  });

/** Admin: import the bundled live-catalog seed. Verifies each Code against live TheKclaut and inserts as active products using LIVE cost/min/max. */
export const importLiveCatalog = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const seed = (await import("./live-catalog.seed.json")).default as Array<{
      platform: string; category: string | null; code: string; display_name: string;
      refill_status: string | null; avg_time: string | null;
    }>;

    const live = await callProvider("thekclaut", { action: "services" });
    if (!Array.isArray(live)) throw new Error("Provider did not return an array");
    const liveMap = new Map<string, any>();
    for (const s of live) liveMap.set(String(s.service ?? s.id ?? "").trim(), s);

    const psRows: any[] = [];
    const productRows: any[] = [];
    const missing: Array<{ code: string; display_name: string; platform: string }> = [];
    const seenCodes = new Set<string>();

    for (const row of seed) {
      const code = String(row.code).trim();
      if (seenCodes.has(code)) continue;
      seenCodes.add(code);
      const up = liveMap.get(code);
      if (!up) { missing.push({ code, display_name: row.display_name, platform: row.platform }); continue; }
      const name = String(up.name ?? row.display_name).trim();
      const cost = Number(up.rate ?? 0);
      const min = Math.max(1, Number(up.min ?? 1));
      const max = Math.max(min, Number(up.max ?? 100000));
      psRows.push({
        provider: "thekclaut", service_id: code, name, category: row.category ?? (String(up.category ?? "") || null),
        platform: row.platform, service_type: up.type ? String(up.type) : null,
        cost_per_1k: cost, min_order: min, max_order: max,
        refill: Boolean(up.refill), cancellable: Boolean(up.cancel),
        raw: up, last_synced_at: new Date().toISOString(),
      });
      productRows.push({
        provider: "thekclaut", provider_service_id: code,
        platform: row.platform, category: row.category ?? null,
        display_name: row.display_name, refill_status: row.refill_status,
        avg_time: row.avg_time, is_active: true, sort_order: 0,
      });
    }

    // Upsert provider_services in chunks
    for (let i = 0; i < psRows.length; i += 200) {
      const { error } = await supabaseAdmin.from("provider_services")
        .upsert(psRows.slice(i, i + 200), { onConflict: "provider,service_id" });
      if (error) throw new Error(`provider_services: ${error.message}`);
    }
    // Insert products in chunks
    for (let i = 0; i < productRows.length; i += 200) {
      const { error } = await supabaseAdmin.from("products").insert(productRows.slice(i, i + 200));
      if (error) throw new Error(`products: ${error.message}`);
    }

    await supabaseAdmin.from("admin_audit_log").insert({
      admin_id: context.userId, action: "import_live_catalog", entity_type: "products", entity_id: null,
      details: { total_seed: seed.length, imported: productRows.length, missing: missing.length },
    });

    return {
      totalSeed: seed.length,
      imported: productRows.length,
      liveCount: live.length,
      missing,
    };
  });

/** Admin: preview the exact provider payload for a product without submitting. */
export const previewProviderPayload = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { productId: string; link?: string; quantity?: number }) => d)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: p, error } = await supabaseAdmin.from("products").select("*").eq("id", data.productId).single();
    if (error || !p) throw new Error("Product not found");
    const { loadProvider } = await import("@/lib/providers/provider.server");
    const prov = await loadProvider(String(p.provider ?? "thekclaut"));
    return {
      product: { id: p.id, display_name: p.display_name, platform: p.platform, category: p.category },
      provider: prov.code,
      endpoint: prov.api_url,
      method: "POST",
      contentType: "application/x-www-form-urlencoded",
      payload: {
        key: `<${prov.api_key_env}>`,
        action: "add",
        service: p.provider_service_id,
        link: (data.link ?? "https://example.com/target").trim(),
        quantity: data.quantity ?? 100,
      },
    };
  });

/** Admin: delete a product. */
export const deleteProduct = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string }) => d)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("products").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    await supabaseAdmin.from("admin_audit_log").insert({
      admin_id: context.userId, action: "product_delete", entity_type: "product", entity_id: data.id, details: {},
    });
    return { ok: true };
  });

/** Read markup: default fallback + per-provider rates. Admin: update either. */
export const getMarkup = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin.from("app_settings").select("markup_percent").eq("id", 1).maybeSingle();
    const { data: provs } = await supabaseAdmin
      .from("providers").select("code, name, markup_percent, is_active, currency, fx_rate_to_ngn").order("code");
    const fallback = Number(data?.markup_percent ?? 0.2);
    return {
      markup_percent: fallback,
      providers: (provs ?? []).map((p: any) => ({
        code: p.code,
        name: p.name,
        is_active: p.is_active,
        markup_percent: p.markup_percent != null ? Number(p.markup_percent) : fallback,
        is_default: p.markup_percent == null,
        currency: String(p.currency ?? "NGN").toUpperCase(),
        fx_rate_to_ngn: Number(p.fx_rate_to_ngn ?? 1),
      })),
    };
  });

export const updateMarkup = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { markup_percent: number; provider?: string; fx_rate_to_ngn?: number }) => {
    if (!Number.isFinite(d.markup_percent) || d.markup_percent < 0 || d.markup_percent > 10) throw new Error("markup_percent must be between 0 and 10");
    if (d.fx_rate_to_ngn != null && (!Number.isFinite(d.fx_rate_to_ngn) || d.fx_rate_to_ngn <= 0 || d.fx_rate_to_ngn > 100000)) {
      throw new Error("fx_rate_to_ngn must be a positive number");
    }
    return d;
  })
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    if (data.provider) {
      const patch: Record<string, any> = { markup_percent: data.markup_percent };
      if (data.fx_rate_to_ngn != null) patch.fx_rate_to_ngn = data.fx_rate_to_ngn;
      const { error } = await supabaseAdmin
        .from("providers").update(patch as any).eq("code", data.provider);
      if (error) throw new Error(error.message);
      await supabaseAdmin.from("admin_audit_log").insert({
        admin_id: context.userId, action: "markup_update", entity_type: "provider", entity_id: data.provider,
        details: patch,
      });
      return { ok: true };
    }
    const { error } = await supabaseAdmin.from("app_settings").upsert({ id: 1, markup_percent: data.markup_percent } as any, { onConflict: "id" });
    if (error) throw new Error(error.message);
    await supabaseAdmin.from("admin_audit_log").insert({
      admin_id: context.userId, action: "markup_update", entity_type: "app_settings", entity_id: "1", details: { markup_percent: data.markup_percent },
    });
    return { ok: true };
  });


// ---------- Seed products from the uploaded price list ----------
function normalize(s: string) {
  return s.toLowerCase()
    .replace(/[|_\-–—:().,'"“”]/g, " ")
    .replace(/\brecommended\b/g, "")
    .replace(/\bbasic\b/g, "")
    .replace(/\b(higher\s+volume)\b/g, "hv")
    .replace(/\s+/g, " ").trim();
}
function tokens(s: string) { return new Set(normalize(s).split(" ").filter(Boolean)); }
function score(a: string, b: string) {
  const A = tokens(a), B = tokens(b);
  if (!A.size || !B.size) return 0;
  let hits = 0;
  for (const t of A) if (B.has(t)) hits++;
  return hits / Math.max(A.size, B.size);
}

/** Admin: for each row in the uploaded price list, find the closest provider_service match and create products. */
export const seedProductsFromPriceList = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { dryRun?: boolean; minScore?: number; skipExisting?: boolean } | undefined) => d ?? {})
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const dryRun = data.dryRun ?? false;
    const minScore = data.minScore ?? 0.5;
    const skipExisting = data.skipExisting ?? true;

    const { data: ps } = await supabaseAdmin.from("provider_services").select("service_id, name, platform, category, cost_per_1k").eq("provider", "thekclaut");
    if (!ps || ps.length === 0) throw new Error("provider_services is empty — run catalog sync first");

    const byPlatform = new Map<string, any[]>();
    for (const s of ps) {
      const key = String(s.platform ?? "Other");
      const arr = byPlatform.get(key) ?? [];
      arr.push(s); byPlatform.set(key, arr);
    }

    const { data: existingProducts } = await supabaseAdmin.from("products").select("provider_service_id");
    const existingIds = new Set((existingProducts ?? []).map((p: any) => String(p.provider_service_id)));

    const results: Array<{ input: string; platform: string; match?: string; service_id?: string; cost?: number; score: number; status: "matched" | "low_score" | "no_candidates" | "duplicate" | "inserted" | "skipped_existing" }> = [];
    const toInsert: any[] = [];

    for (const row of priceList as any[]) {
      const candidates = byPlatform.get(row.platform) ?? ps;
      let best: any = null; let bestScore = 0;
      for (const c of candidates) {
        const sc = score(row.display_name, c.name);
        if (sc > bestScore) { bestScore = sc; best = c; }
      }
      if (!best || bestScore < minScore) {
        results.push({ input: row.display_name, platform: row.platform, score: bestScore, status: best ? "low_score" : "no_candidates", match: best?.name, service_id: best?.service_id });
        continue;
      }
      if (skipExisting && existingIds.has(String(best.service_id))) {
        results.push({ input: row.display_name, platform: row.platform, match: best.name, service_id: best.service_id, cost: Number(best.cost_per_1k), score: bestScore, status: "skipped_existing" });
        continue;
      }
      results.push({ input: row.display_name, platform: row.platform, match: best.name, service_id: best.service_id, cost: Number(best.cost_per_1k), score: bestScore, status: dryRun ? "matched" : "inserted" });
      if (!dryRun) {
        toInsert.push({
          platform: row.platform,
          category: row.category,
          display_name: row.display_name,
          description: row.notes ?? null,
          provider: "thekclaut",
          provider_service_id: String(best.service_id),
          is_active: true,
        });
        existingIds.add(String(best.service_id));
      }
    }

    if (!dryRun && toInsert.length) {
      const { error } = await supabaseAdmin.from("products").insert(toInsert as any);
      if (error) throw new Error(error.message);
      await supabaseAdmin.from("admin_audit_log").insert({
        admin_id: context.userId, action: "products_seed_from_pricelist", entity_type: "products", entity_id: null,
        details: { inserted: toInsert.length, total_rows: (priceList as any[]).length, min_score: minScore },
      });
    }

    return {
      totalRows: (priceList as any[]).length,
      inserted: dryRun ? 0 : toInsert.length,
      matched: results.filter((r) => r.status === "matched").length,
      lowScore: results.filter((r) => r.status === "low_score").length,
      noCandidates: results.filter((r) => r.status === "no_candidates").length,
      skippedExisting: results.filter((r) => r.status === "skipped_existing").length,
      results,
    };
  });

/** Place a product order (customer). Debits wallet, creates order, submits to provider, refunds on failure. */
export const placeProductOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { productId: string; link: string; quantity: number }) => {
    if (!d.productId) throw new Error("productId required");
    if (!d.link || d.link.trim().length < 5) throw new Error("A valid link is required");
    if (!Number.isInteger(d.quantity) || d.quantity <= 0) throw new Error("Invalid quantity");
    return d;
  })
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // 1) Transactional wallet debit + order create (via SECURITY DEFINER RPC)
    const { data: order, error } = await supabaseAdmin.rpc("place_product_order", {
      p_user_id: context.userId, p_product_id: data.productId, p_link: data.link.trim(), p_quantity: data.quantity,
    });
    if (error) return { ok: false as const, error: error.message };

    // 2) Submit to provider using the SNAPSHOTTED provider code + service id (never re-looked-up)
    const providerCode = String((order as any).provider ?? "thekclaut");
    try {
      const res = await callProvider(providerCode, {
        action: "add",
        service: (order as any).provider_service_id_snapshot,
        link: (order as any).link,
        quantity: (order as any).quantity,
      });
      const providerOrderId = String(res.order ?? res.orderId ?? "");
      if (!providerOrderId) throw new Error("Provider did not return an order id");
      await supabaseAdmin.from("orders").update({
        provider_order_id: providerOrderId,
        provider: providerCode,
        provider_status: "Pending",
        status: "processing",
        last_synced_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }).eq("id", (order as any).id);
      return { ok: true as const, order: { ...(order as any), provider_order_id: providerOrderId } };
    } catch (e: any) {
      // Refund wallet
      const { data: w } = await supabaseAdmin.from("wallets").select("balance").eq("user_id", context.userId).single();
      if (w) {
        await supabaseAdmin.from("wallets").update({ balance: Number(w.balance) + Number((order as any).price), updated_at: new Date().toISOString() }).eq("user_id", context.userId);
        await supabaseAdmin.from("transactions").insert({ user_id: context.userId, type: "credit", amount: (order as any).price, description: `Refund: ${e.message}`, related_order_id: (order as any).id });
      }
      await supabaseAdmin.from("orders").update({
        status: "cancelled", error_message: `Provider submit failed: ${e.message}`, updated_at: new Date().toISOString(),
      }).eq("id", (order as any).id);
      return { ok: false as const, error: e.message };
    }
  });

/** Bulk status check for all processing orders (called by cron and admin button). Grouped per provider. */
export const checkOrdersStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: orders } = await supabaseAdmin.from("orders").select("*").in("status", ["pending", "processing"]).not("provider_order_id", "is", null).limit(500);
    if (!orders?.length) return { synced: 0, total: 0 };
    const { applyStatusUpdate } = await import("@/lib/smm.functions");

    // Group by the order's own provider so each batch hits the right API.
    const byProvider = new Map<string, any[]>();
    for (const o of orders as any[]) {
      const code = String(o.provider ?? "thekclaut");
      const arr = byProvider.get(code) ?? [];
      arr.push(o);
      byProvider.set(code, arr);
    }

    let synced = 0;
    for (const [code, group] of byProvider) {
      const ids = group.map((o) => o.provider_order_id).join(",");
      let res: any;
      try {
        res = await callProvider(code, { action: "status", orders: ids });
      } catch (e) {
        console.error(`checkOrdersStatus ${code}:`, (e as any)?.message);
        continue;
      }
      for (const o of group) {
        const r = res?.[o.provider_order_id];
        if (!r) continue;
        try { await applyStatusUpdate(supabaseAdmin, o, r); synced++; } catch { /* skip */ }
      }
    }
    return { synced, total: orders.length };
  });
