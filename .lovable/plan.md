
# Engageflow Admin Panel

Private, admin-only dashboard at `/control-panel`. Not linked from the customer site. All admin data locked behind RLS + `has_role(admin)` checks.

## 1. Auth & access

- Reuse existing `user_roles` + `has_role()` (already in DB). Admin = `role='admin'`.
- Seed one admin: `Toyofrancis@gmail.com` / `Toyofran6ix` via a one-shot server function (idempotent — skips if user exists). Grants `admin` role in `user_roles`.
- New route tree `src/routes/_admin/` with a client-only layout gate:
  - `supabase.auth.getUser()` → if no user OR `has_role` returns false → `router.navigate('/', replace)`. No error message, no hint the panel exists.
- Login page at `/control-panel` (top-level, public route rendering a plain email+password form). On success, checks admin role; non-admins are signed out and bounced to `/`.
- 30-min idle timeout (activity listener) → auto sign-out.
- All admin server functions use `requireSupabaseAuth` + server-side `has_role(userId,'admin')` check; deny otherwise.
- Multi-admin/roles: deferred (per your choice).

## 2. Schema additions (migration)

Reuses existing `orders`, `services`, `wallets`, `transactions`, `funding_requests`, `user_roles`.

New tables:
- `admin_audit_log` — `id, admin_id, action, entity_type, entity_id, details jsonb, created_at`. Append-only: RLS allows admin SELECT + INSERT only, no UPDATE/DELETE policy. Revoke UPDATE/DELETE grants.
- `admin_settings` — singleton row: `low_balance_threshold numeric, large_order_threshold numeric, updated_at`. Seed 5000 / 200000.
- `provider_balance_cache` — `id, balance_usd, balance_ngn, fetched_at`.
- `webhook_events` — `id, provider, reference, payload jsonb, status ('ok'|'failed'), error, created_at`. Populated by paystack webhook route (patch existing handler to log failures).

New columns:
- `orders.provider_cost_ngn numeric` — cost paid to provider (computed from `services.provider_price_usd * qty * fx / 1000` at order-place time). Backfill for existing rows.
- `orders.provider_raw jsonb` — last raw provider API response (for debugging).
- `services.previous_provider_price_usd numeric` — set on resync when price changes so admin can review.
- Auth: extend `user_roles` app_role enum? no — keep as-is.

GRANTs: authenticated + service_role on all new tables; no anon.

## 3. Provider integration (TheKclaut)

- Secret: `THEKCLAUT_API_KEY` (request via secure form).
- Base URL stored in `app_settings.jap_api_url` (already exists), default `https://thekclaut.com/api/v2`.
- Server functions (admin-only): `getProviderBalance`, `resyncServices` (fetch catalog, upsert into `services`, flag price changes), `resyncOrderStatus(orderId)`, `refreshBalance`.
- Balance cached in `provider_balance_cache`; refresh on dashboard load + manual button.

## 4. Admin pages (under `_admin/`)

Sidebar layout with: Dashboard, Orders, Customers, Services, Financials, Audit Log, Alerts, Settings.

- **Dashboard** — revenue/cost/profit cards (today/week/month/all), status breakdown, signups, top-5 services, revenue-vs-cost-vs-profit chart (Recharts, date range picker), provider balance card with refresh + low-balance banner.
- **Orders** — paginated sortable table with all specified columns; filters (status, date, service, customer, payment method); search; detail drawer showing raw `provider_raw`; actions: refund, cancel+refund, resync, mark complete, add note. Each writes to audit log.
- **Customers** — table of all `auth.users` joined with wallet balance + order aggregates (via a server fn using admin client + `auth.admin.listUsers`); detail view with orders + funding history; adjust wallet (+/-, requires reason); suspend/ban (sets `user_roles` or a `banned` flag — will add `customer_status` col on a new `customer_profiles` table since we can't touch auth schema).
- **Services** — table with cost, price, margin; edit price; bulk % markup by category; toggle active; resync catalog with price-change flags.
- **Financials** — revenue by payment method, cost by category, profit + prev-period comparison, transactions ledger with webhook-failure flags, CSV export.
- **Audit Log** — read-only chronological table with filters.
- **Alerts** — list of active alerts (low balance, failed orders, failed webhooks, large orders); dismissible.
- **Settings** — edit thresholds, view (not reveal) provider key status.

## 5. Money handling

Existing schema uses `numeric(14,2)` — keep it (Postgres numeric is exact, not float). All new money columns use `numeric(14,2)`.

## 6. Design

Dense internal-tool aesthetic: neutral slate/zinc palette, Inter font, compact tables, sidebar nav, no marketing polish. Distinct from customer-facing Engageflow brand.

## 7. Files (high-level)

- Migration: `20260709_admin_panel.sql`
- `src/routes/control-panel.tsx` — admin login
- `src/routes/_admin/route.tsx` — gated layout + sidebar
- `src/routes/_admin/{index,orders,customers,services,financials,audit,alerts,settings}.tsx`
- `src/lib/admin/*.functions.ts` — server fns (all admin-gated)
- `src/lib/admin/provider.server.ts` — TheKclaut API client
- Seed admin: `src/lib/admin/seed.functions.ts` (one-shot, idempotent, guarded)

## 8. What I'll need from you after approval

- `THEKCLAUT_API_KEY` via the secure form (I'll trigger it).
- Nothing else — password and email captured.

## 9. Deferred (won't build)

- Staff accounts / permission tiers.
- Editing/rotating admin password in-UI (use Supabase password reset).
