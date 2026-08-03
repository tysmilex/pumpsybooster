import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function assertAdmin(ctx: { supabase: any; userId: string }) {
  const { data } = await ctx.supabase.rpc("has_role", { _user_id: ctx.userId, _role: "admin" });
  if (!data) throw new Error("Admin only");
}

/** Admin: list providers with secret-presence flag. */
export const listProviders = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.from("providers").select("*").order("code");
    if (error) throw new Error(error.message);
    const rows = (data ?? []).map((p: any) => ({
      ...p,
      api_key_present: Boolean(process.env[p.api_key_env]),
    }));
    // service-count per provider
    const { data: counts } = await supabaseAdmin
      .from("provider_services").select("provider");
    const productCounts: Record<string, number> = {};
    for (const r of counts ?? []) productCounts[r.provider] = (productCounts[r.provider] ?? 0) + 1;
    const { data: pcounts } = await supabaseAdmin.from("products").select("provider");
    const mapped: Record<string, number> = {};
    for (const r of pcounts ?? []) mapped[r.provider] = (mapped[r.provider] ?? 0) + 1;
    return rows.map((r) => ({ ...r, service_count: productCounts[r.code] ?? 0, product_count: mapped[r.code] ?? 0 }));
  });

/** Admin: update provider config (active, threshold, api_url only — key stays in env). */
export const updateProvider = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string; patch: Partial<{ is_active: boolean; api_url: string; low_balance_threshold: number; name: string }> }) => d)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("providers").update(data.patch as any).eq("id", data.id);
    if (error) throw new Error(error.message);
    await supabaseAdmin.from("admin_audit_log").insert({
      admin_id: context.userId, action: "provider_update", entity_type: "provider", entity_id: data.id, details: data.patch,
    });
    return { ok: true };
  });

/** Admin: fetch balance from provider and cache it. */
export const refreshProviderBalance = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { code: string }) => d)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { callProvider } = await import("./provider.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const res = await callProvider(data.code, { action: "balance" });
    const balance = Number(res?.balance ?? 0);
    const currency = String(res?.currency ?? "");
    await supabaseAdmin.from("providers").update({
      balance, balance_currency: currency, balance_updated_at: new Date().toISOString(),
      last_error: null, last_error_at: null,
    }).eq("code", data.code);
    return { balance, currency };
  });

/** Admin: fetch full services catalog from a provider and upsert into provider_services. */
export const syncProviderServices = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { code: string }) => d)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { callProvider, detectPlatform } = await import("./provider.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const services = await callProvider(data.code, { action: "services" });
    if (!Array.isArray(services)) throw new Error("Provider did not return an array");

    const rows = services.map((s: any) => {
      const service_id = String(s.service ?? s.id ?? "").trim();
      const name = String(s.name ?? "").trim() || `Service ${service_id}`;
      const category = String(s.category ?? "").trim();
      return {
        provider: data.code, service_id, name,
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

    let upserted = 0;
    for (let i = 0; i < rows.length; i += 500) {
      const chunk = rows.slice(i, i + 500);
      const { error } = await supabaseAdmin.from("provider_services").upsert(chunk as any, { onConflict: "provider,service_id" });
      if (error) throw new Error(error.message);
      upserted += chunk.length;
    }

    // Flag stale rows (upstream removed them) — do not delete; disable orphaned products.
    const seen = new Set(rows.map((r) => r.service_id));
    const { data: existing } = await supabaseAdmin
      .from("provider_services").select("id, service_id").eq("provider", data.code);
    const staleIds: string[] = [];
    for (const e of existing ?? []) if (!seen.has(String(e.service_id))) staleIds.push(String(e.service_id));

    if (staleIds.length) {
      await supabaseAdmin.from("products")
        .update({ is_active: false, disabled_reason: `Provider ${data.code} removed this service` })
        .eq("provider", data.code).in("provider_service_id", staleIds);
    }

    await supabaseAdmin.from("admin_audit_log").insert({
      admin_id: context.userId, action: "provider_services_sync", entity_type: "provider", entity_id: data.code,
      details: { upserted, upstream: services.length, stale: staleIds.length },
    });

    return { upserted, upstream: services.length, stale: staleIds.length };
  });

/** Admin: list provider_services for a specific provider (search + paginate). */
export const listProviderServicesFor = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { code: string; search?: string; limit?: number; offset?: number }) => d)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let q = supabaseAdmin.from("provider_services").select("*", { count: "exact" })
      .eq("provider", data.code).order("platform").order("name");
    if (data.search) q = q.ilike("name", `%${data.search}%`);
    q = q.range(data.offset ?? 0, (data.offset ?? 0) + (data.limit ?? 100) - 1);
    const { data: rows, count, error } = await q;
    if (error) throw new Error(error.message);
    return { rows: rows ?? [], count: count ?? 0 };
  });

/** Admin: import selected provider services as products with a default markup. */
export const importProviderServicesAsProducts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { code: string; serviceIds: string[]; markupPercent?: number; activate?: boolean }) => {
    if (!Array.isArray(d.serviceIds) || d.serviceIds.length === 0) throw new Error("serviceIds required");
    return d;
  })
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: ps, error } = await supabaseAdmin.from("provider_services")
      .select("*").eq("provider", data.code).in("service_id", data.serviceIds);
    if (error) throw new Error(error.message);
    if (!ps?.length) return { imported: 0 };

    const rows = ps.map((s: any) => ({
      provider: data.code,
      provider_service_id: s.service_id,
      platform: s.platform ?? "Other",
      category: s.category,
      display_name: s.name,
      description: null,
      is_active: data.activate ?? true,
      sort_order: 0,
      price_override_per_1k: data.markupPercent != null
        ? Number((Number(s.cost_per_1k) * (1 + data.markupPercent)).toFixed(4))
        : null,
    }));

    const { error: insErr } = await supabaseAdmin.from("products").insert(rows);
    if (insErr) throw new Error(insErr.message);

    await supabaseAdmin.from("admin_audit_log").insert({
      admin_id: context.userId, action: "products_import_from_provider", entity_type: "provider",
      entity_id: data.code, details: { count: rows.length, markupPercent: data.markupPercent ?? null },
    });
    return { imported: rows.length };
  });

/** Admin: set/clear failover backup provider on a product. */
export const setProductBackup = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { productId: string; backup_provider: string | null; backup_provider_service_id: string | null }) => d)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    if (data.backup_provider && data.backup_provider_service_id) {
      const { data: ps } = await supabaseAdmin.from("provider_services")
        .select("service_id").eq("provider", data.backup_provider)
        .eq("service_id", data.backup_provider_service_id).maybeSingle();
      if (!ps) throw new Error("Backup service not found for that provider");
    }
    const { error } = await supabaseAdmin.from("products").update({
      backup_provider: data.backup_provider,
      backup_provider_service_id: data.backup_provider_service_id,
    }).eq("id", data.productId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Admin: bulk-import EVERY synced provider_service for a provider that has no product yet. */
export const importAllProviderServices = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { code: string; markupPercent?: number; activate?: boolean }) => d)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: existing } = await supabaseAdmin
      .from("products").select("provider_service_id").eq("provider", data.code);
    const have = new Set((existing ?? []).map((r: any) => String(r.provider_service_id)));

    const all: any[] = [];
    for (let from = 0; ; from += 1000) {
      const { data: page, error } = await supabaseAdmin
        .from("provider_services").select("*").eq("provider", data.code).range(from, from + 999);
      if (error) throw new Error(error.message);
      if (!page?.length) break;
      all.push(...page);
      if (page.length < 1000) break;
    }

    const rows = all
      .filter((s) => !have.has(String(s.service_id)))
      .map((s) => ({
        provider: data.code,
        provider_service_id: String(s.service_id),
        platform: s.platform ?? "Other",
        category: s.category,
        display_name: s.name,
        description: null,
        is_active: data.activate ?? true,
        sort_order: 0,
        price_override_per_1k: data.markupPercent != null
          ? Number((Number(s.cost_per_1k) * (1 + data.markupPercent)).toFixed(4))
          : null,
      }));

    let imported = 0;
    for (let i = 0; i < rows.length; i += 500) {
      const chunk = rows.slice(i, i + 500);
      const { error } = await supabaseAdmin.from("products").insert(chunk as any);
      if (error) throw new Error(error.message);
      imported += chunk.length;
    }

    await supabaseAdmin.from("admin_audit_log").insert({
      admin_id: context.userId, action: "products_import_all_from_provider", entity_type: "provider",
      entity_id: data.code, details: { imported, available: all.length, skipped_existing: all.length - rows.length },
    });
    return { imported, available: all.length, skippedExisting: all.length - rows.length };
  });
