import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Provider-aware call: routes to the right API URL + key based on the provider code. */
async function callProvider(providerCode: string, body: Record<string, string | number>) {
  const { callProvider: callAny } = await import("@/lib/providers/provider.server");
  return callAny(providerCode, body);
}

async function assertAdmin(ctx: { supabase: any; userId: string }) {
  const { data } = await ctx.supabase.rpc("has_role", { _user_id: ctx.userId, _role: "admin" });
  if (!data) throw new Error("Admin only");
}

/** Submits an existing order to the SMM provider. Called right after place_order on the client. */
export const submitOrderToProvider = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { orderId: string }) => d)
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Authorize: caller must own the order OR be admin
    const { data: order, error: orderErr } = await supabaseAdmin
      .from("orders").select("*, services(provider_service_id, name, platform)").eq("id", data.orderId).single();
    if (orderErr || !order) throw new Error("Order not found");

    const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (order.user_id !== context.userId && !isAdmin) throw new Error("Forbidden");

    if (order.provider_order_id) return { ok: true, providerOrderId: order.provider_order_id, already: true };

    // Resolve primary provider + service id. Prefer the snapshot stored on the order,
    // fall back to the joined services row for legacy orders.
    const primaryProvider: string = String(order.provider ?? (order as any).services?.provider ?? "thekclaut");
    const primaryServiceId: string | undefined = (order as any).provider_service_id_snapshot
      ?? (order as any).services?.provider_service_id;
    if (!primaryServiceId) {
      await supabaseAdmin.from("orders").update({ provider_status: "unmapped", error_message: "No provider_service_id mapped — admin must process manually." }).eq("id", order.id);
      return { ok: false, manual: true };
    }

    let backupProvider: string | null = null;
    let backupServiceId: string | null = null;
    if (order.product_id) {
      const { data: p } = await supabaseAdmin.from("products")
        .select("backup_provider, backup_provider_service_id").eq("id", order.product_id).maybeSingle();
      backupProvider = p?.backup_provider ?? null;
      backupServiceId = p?.backup_provider_service_id ?? null;
    }

    const { callProvider: callAny } = await import("@/lib/providers/provider.server");
    async function submit(providerCode: string, serviceId: string) {
      const r = await callAny(providerCode, { action: "add", service: serviceId, link: order!.link, quantity: order!.quantity });
      const oid = String(r.order ?? r.orderId ?? "");
      if (!oid) throw new Error("Provider did not return an order id");
      return oid;
    }

    let providerOrderId = "";
    let usedProvider = primaryProvider;
    let usedServiceId = primaryServiceId;
    let primaryErr: any = null;
    try {
      providerOrderId = await submit(primaryProvider, primaryServiceId);
    } catch (e) { primaryErr = e; }

    if (!providerOrderId && backupProvider && backupServiceId) {
      try {
        providerOrderId = await submit(backupProvider, backupServiceId);
        usedProvider = backupProvider;
        usedServiceId = backupServiceId;
      } catch (e2: any) {
        primaryErr = new Error(`Primary(${primaryProvider}): ${(primaryErr as any)?.message ?? primaryErr}; Backup(${backupProvider}): ${e2.message}`);
      }
    }

    if (providerOrderId) {
      await supabaseAdmin.from("orders").update({
        provider_order_id: providerOrderId,
        provider: usedProvider,
        provider_service_id_snapshot: usedServiceId,
        provider_status: "Pending",
        status: "processing",
        last_synced_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        error_message: usedProvider !== primaryProvider ? `Primary ${primaryProvider} failed, used backup ${usedProvider}` : null,
      }).eq("id", order.id);
      return { ok: true, providerOrderId, provider: usedProvider, failedOver: usedProvider !== primaryProvider };
    }

    // Both failed — refund
    const errMsg = String((primaryErr as any)?.message ?? "Provider submit failed");
    await supabaseAdmin.from("orders").update({
      status: "refunded",
      error_message: `Provider submit failed: ${errMsg}`,
      updated_at: new Date().toISOString(),
    }).eq("id", order.id);
    await supabaseAdmin.from("wallets").select("balance").eq("user_id", order.user_id).single().then(async ({ data: w }) => {
      if (w) {
        await supabaseAdmin.from("wallets").update({ balance: Number(w.balance) + Number(order.price), updated_at: new Date().toISOString() }).eq("user_id", order.user_id);
        await supabaseAdmin.from("transactions").insert({ user_id: order.user_id, type: "credit", amount: order.price, description: `Refund: ${errMsg}`, related_order_id: order.id });
      }
    });
    throw new Error(errMsg);
  });

/** Admin: upstream account balance for EVERY active provider (so you know when to top up). */
export const getProviderBalance = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: provs } = await supabaseAdmin
      .from("providers").select("code, name, currency, fx_rate_to_ngn, low_balance_threshold").eq("is_active", true).order("code");

    const providers = await Promise.all((provs ?? []).map(async (p: any) => {
      try {
        const res = await callProvider(p.code, { action: "balance" });
        const balance = Number(res.balance ?? 0);
        const currency = String(res.currency ?? p.currency ?? "NGN");
        const fx = Number(p.fx_rate_to_ngn ?? 1);
        const balance_ngn = currency.toUpperCase() === "NGN" ? balance : balance * fx;
        await supabaseAdmin.from("providers").update({
          balance, balance_currency: currency, balance_updated_at: new Date().toISOString(),
          last_error: null, last_error_at: null,
        }).eq("code", p.code);
        return {
          code: p.code, name: p.name, balance, currency, balance_ngn,
          low: p.low_balance_threshold != null && balance < Number(p.low_balance_threshold),
          error: null as string | null,
        };
      } catch (e: any) {
        return { code: p.code, name: p.name, balance: null, currency: p.currency, balance_ngn: null, low: false, error: String(e?.message ?? e) };
      }
    }));

    const first = providers[0];
    return {
      providers,
      // legacy shape kept so existing widgets keep working
      balance: first?.balance ?? 0,
      currency: first?.currency ?? "NGN",
    };
  });


/** Force-sync a single order's status from the provider. Owner or admin. */
export const syncOrderStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { orderId: string }) => d)
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: order } = await supabaseAdmin.from("orders").select("*").eq("id", data.orderId).single();
    if (!order) throw new Error("Order not found");
    const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (order.user_id !== context.userId && !isAdmin) throw new Error("Forbidden");
    if (!order.provider_order_id) throw new Error("Order not yet submitted to provider");
    const res = await callProvider(String(order.provider ?? "thekclaut"), { action: "status", order: order.provider_order_id });
    await applyStatusUpdate(supabaseAdmin, order, res);
    return res;
  });


/** Internal helper used by the cron sync job. */
export async function applyStatusUpdate(supabaseAdmin: any, order: any, res: any) {
  const providerStatus = String(res.status ?? "").trim();
  const remains = res.remains != null ? Number(res.remains) : null;
  const startCount = res.start_count != null ? Number(res.start_count) : null;

  let localStatus: string = order.status;
  let refundAmount = 0;
  let refundReason = "";

  switch (providerStatus.toLowerCase()) {
    case "completed": localStatus = "completed"; break;
    case "in progress":
    case "processing": localStatus = "processing"; break;
    case "pending": localStatus = "pending"; break;
    case "canceled":
    case "cancelled":
      localStatus = "refunded";
      refundAmount = Number(order.price);
      refundReason = "Provider canceled order";
      break;
    case "partial":
      // refund proportional to undelivered portion
      if (remains != null && order.quantity > 0) {
        refundAmount = +(Number(order.price) * (remains / order.quantity)).toFixed(2);
        refundReason = `Partial delivery: ${order.quantity - remains}/${order.quantity}`;
        localStatus = "completed";
      }
      break;
    default: break;
  }

  await supabaseAdmin.from("orders").update({
    provider_status: providerStatus,
    remains,
    start_count: startCount,
    status: localStatus,
    last_synced_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }).eq("id", order.id);

  if (refundAmount > 0 && order.status !== "refunded") {
    const { data: w } = await supabaseAdmin.from("wallets").select("balance").eq("user_id", order.user_id).single();
    if (w) {
      await supabaseAdmin.from("wallets").update({ balance: Number(w.balance) + refundAmount, updated_at: new Date().toISOString() }).eq("user_id", order.user_id);
      await supabaseAdmin.from("transactions").insert({ user_id: order.user_id, type: "credit", amount: refundAmount, description: refundReason, related_order_id: order.id });
    }
  }
}


// ============================================================================
// Catalog sync: import services & prices from provider
// ============================================================================

const PLATFORM_KEYWORDS: Array<[RegExp, string]> = [
  [/instagram|insta\b|ig\b/i, "Instagram"],
  [/tiktok|tik\s?tok/i, "TikTok"],
  [/youtube|yt\b/i, "YouTube"],
  [/twitter|(^|\b)x(\b|$)/i, "Twitter / X"],
  [/facebook|fb\b/i, "Facebook"],
  [/linkedin/i, "LinkedIn"],
  [/telegram/i, "Telegram"],
  [/twitch/i, "Twitch"],
  [/pinterest/i, "Pinterest"],
  [/snapchat/i, "Snapchat"],
  [/reddit/i, "Reddit"],
  [/spotify/i, "Spotify"],
  [/threads/i, "Threads"],
  [/discord/i, "Discord"],
];

function detectPlatform(category: string, name: string): string {
  const hay = `${category} ${name}`;
  for (const [rx, label] of PLATFORM_KEYWORDS) if (rx.test(hay)) return label;
  return "Other";
}

async function fetchAppSettings(supabaseAdmin: any) {
  const { data } = await supabaseAdmin.from("app_settings").select("fx_rate_ngn_per_usd, markup_multiplier").eq("id", 1).maybeSingle();
  const fx = Number(data?.fx_rate_ngn_per_usd ?? 1600);
  const markup = Number(data?.markup_multiplier ?? 1.8);
  return { fx, markup };
}

/**
 * Core routine: fetches the upstream catalog and upserts services keyed on (provider, provider_service_id).
 * - New provider services are inserted as inactive (admin reviews before showing to users).
 * - For rows where price_is_manual = false, price_per_unit / min / max are refreshed.
 * - provider_price_usd is ALWAYS refreshed so we can spot drift.
 * Returns a summary.
 */
export async function runCatalogImport(opts: { createNew: boolean; code?: string }) {
  const code = opts.code ?? "thekclaut";
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { cleanProductName } = await import("@/lib/catalog/clean-name");
  const services = await callProvider(code, { action: "services" });
  if (!Array.isArray(services)) throw new Error("Provider did not return a services array");

  // Currency + markup come from the provider's own row.
  const { data: prov } = await supabaseAdmin
    .from("providers").select("currency, fx_rate_to_ngn, markup_percent").eq("code", code).maybeSingle();
  const currency = String((prov as any)?.currency ?? "NGN").toUpperCase();
  const fxToNgn = Number((prov as any)?.fx_rate_to_ngn ?? 1);
  const { markup: defaultMultiplier } = await fetchAppSettings(supabaseAdmin);
  const multiplier = (prov as any)?.markup_percent != null
    ? 1 + Number((prov as any).markup_percent)
    : defaultMultiplier;

  const { data: existing } = await supabaseAdmin
    .from("services")
    .select("id, provider, provider_service_id, price_is_manual, price_per_unit, min_quantity, max_quantity, is_active")
    .eq("provider", code);
  const byId = new Map<string, any>();
  for (const s of existing ?? []) byId.set(String(s.provider_service_id), s);

  let created = 0, updated = 0, priceChanged = 0, skippedManual = 0;
  const seenIds = new Set<string>();

  for (const svc of services) {
    const pid = String(svc.service ?? svc.id ?? "").trim();
    if (!pid) continue;
    seenIds.add(pid);

    const rawName = String(svc.name ?? "").trim() || `Service ${pid}`;
    const providerName = cleanProductName(rawName);
    const category = String(svc.category ?? "").trim();
    const rate = Number(svc.rate ?? 0); // per 1000, in the provider's own currency
    const costPer1kNgn = currency === "NGN" ? rate : rate * fxToNgn;
    const minQ = Math.max(1, Number(svc.min ?? 1));
    const maxQ = Math.max(minQ, Number(svc.max ?? 100000));
    const ngnPerUnit = +(costPer1kNgn / 1000 * multiplier).toFixed(4);
    const platform = detectPlatform(category, rawName);

    const row = byId.get(pid);
    if (!row) {
      if (!opts.createNew) continue;
      const { error } = await supabaseAdmin.from("services").insert({
        platform, name: providerName, description: category || null, category: category || null,
        price_per_unit: ngnPerUnit, min_quantity: minQ, max_quantity: maxQ,
        provider: code, provider_service_id: pid, provider_price_usd: rate,
        price_is_manual: false, is_active: false, // requires admin to enable
      });
      if (!error) created++;
      continue;
    }

    const patch: Record<string, any> = { provider_price_usd: rate };
    if (!row.price_is_manual) {
      if (Number(row.price_per_unit) !== ngnPerUnit) { patch.price_per_unit = ngnPerUnit; priceChanged++; }
      patch.min_quantity = minQ;
      patch.max_quantity = maxQ;
    } else {
      skippedManual++;
    }
    const { error } = await supabaseAdmin.from("services").update(patch as any).eq("id", row.id);
    if (!error) updated++;
  }

  // Mark mappings whose provider ID vanished upstream
  const staleIds: string[] = [];
  for (const [pid, row] of byId.entries()) if (!seenIds.has(pid)) staleIds.push(row.id);

  return { provider: code, totalUpstream: services.length, created, updated, priceChanged, skippedManual, stale: staleIds.length, staleIds };
}

/** Run the catalog import for every active provider. */
export async function runCatalogImportAllProviders(opts: { createNew: boolean }) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: provs } = await supabaseAdmin.from("providers").select("code").eq("is_active", true).order("code");
  const results: any[] = [];
  for (const p of provs ?? []) {
    try {
      results.push(await runCatalogImport({ ...opts, code: p.code as string }));
    } catch (e: any) {
      results.push({ provider: p.code, error: String(e?.message ?? e) });
    }
  }
  return results;
}

/** Admin: import provider catalog into the DB (creates new rows as hidden, refreshes prices). */
export const importProviderCatalog = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d?: { code?: string; all?: boolean }) => d ?? {})
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    if (data.all) return { all: true, results: await runCatalogImportAllProviders({ createNew: true }) };
    return runCatalogImport({ createNew: true, code: data.code });
  });

/** Admin: verify that every mapped provider_service_id still exists upstream and prices match. */
export const verifyServiceMappings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d?: { code?: string }) => d ?? {})
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const code = data.code ?? "thekclaut";
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const services = await callProvider(code, { action: "services" });
    if (!Array.isArray(services)) throw new Error("Provider did not return a services array");
    const upstream = new Map<string, any>();
    for (const s of services) upstream.set(String(s.service ?? s.id ?? ""), s);

    const { data: mapped } = await supabaseAdmin
      .from("services")
      .select("id, platform, name, provider_service_id, provider, provider_price_usd, is_active")
      .eq("provider", code)
      .not("provider_service_id", "is", null);

    const valid: any[] = [], stale: any[] = [], drift: any[] = [];
    for (const row of mapped ?? []) {
      const pid = String(row.provider_service_id);
      const up = upstream.get(pid);
      if (!up) { stale.push(row); continue; }
      const upstreamPrice = Number(up.rate ?? 0);
      if (row.provider_price_usd != null && Math.abs(Number(row.provider_price_usd) - upstreamPrice) > 0.0001) {
        drift.push({ ...row, upstream_price_usd: upstreamPrice });
      } else {
        valid.push(row);
      }
    }
    return { provider: code, totalMapped: (mapped ?? []).length, valid: valid.length, stale, drift };
  });
