
-- Admin audit log (append-only)
CREATE TABLE public.admin_audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id uuid NOT NULL,
  action text NOT NULL,
  entity_type text,
  entity_id text,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.admin_audit_log TO authenticated;
GRANT ALL ON public.admin_audit_log TO service_role;
ALTER TABLE public.admin_audit_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admin read audit log" ON public.admin_audit_log FOR SELECT
  TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admin insert audit log" ON public.admin_audit_log FOR INSERT
  TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin') AND admin_id = auth.uid());
-- No update/delete policies = immutable

-- Admin settings singleton
CREATE TABLE public.admin_settings (
  id int PRIMARY KEY DEFAULT 1,
  low_balance_threshold_ngn numeric(14,2) NOT NULL DEFAULT 5000,
  large_order_threshold_ngn numeric(14,2) NOT NULL DEFAULT 200000,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT admin_settings_single CHECK (id = 1)
);
GRANT SELECT, INSERT, UPDATE ON public.admin_settings TO authenticated;
GRANT ALL ON public.admin_settings TO service_role;
ALTER TABLE public.admin_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admin manage settings" ON public.admin_settings FOR ALL
  TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
INSERT INTO public.admin_settings (id) VALUES (1) ON CONFLICT DO NOTHING;

-- Provider balance cache
CREATE TABLE public.provider_balance_cache (
  id int PRIMARY KEY DEFAULT 1,
  balance_usd numeric(14,4),
  balance_ngn numeric(14,2),
  currency text,
  fetched_at timestamptz NOT NULL DEFAULT now(),
  error text,
  CONSTRAINT provider_balance_single CHECK (id = 1)
);
GRANT SELECT, INSERT, UPDATE ON public.provider_balance_cache TO authenticated;
GRANT ALL ON public.provider_balance_cache TO service_role;
ALTER TABLE public.provider_balance_cache ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admin read balance" ON public.provider_balance_cache FOR SELECT
  TO authenticated USING (public.has_role(auth.uid(), 'admin'));
INSERT INTO public.provider_balance_cache (id) VALUES (1) ON CONFLICT DO NOTHING;

-- Webhook events log
CREATE TABLE public.webhook_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider text NOT NULL,
  reference text,
  event_type text,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'ok',
  error text,
  reconciled boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX webhook_events_reference_idx ON public.webhook_events (reference);
CREATE INDEX webhook_events_created_idx ON public.webhook_events (created_at DESC);
GRANT SELECT, UPDATE ON public.webhook_events TO authenticated;
GRANT ALL ON public.webhook_events TO service_role;
ALTER TABLE public.webhook_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admin read webhook events" ON public.webhook_events FOR SELECT
  TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admin update webhook events" ON public.webhook_events FOR UPDATE
  TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Customer profiles (for status/ban)
CREATE TYPE public.customer_status AS ENUM ('active', 'suspended', 'banned');
CREATE TABLE public.customer_profiles (
  user_id uuid PRIMARY KEY,
  status public.customer_status NOT NULL DEFAULT 'active',
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.customer_profiles TO authenticated;
GRANT ALL ON public.customer_profiles TO service_role;
ALTER TABLE public.customer_profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "user read own profile" ON public.customer_profiles FOR SELECT
  TO authenticated USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admin manage profiles" ON public.customer_profiles FOR ALL
  TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Extend orders with provider cost + raw response
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS provider_cost_ngn numeric(14,2);
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS provider_raw jsonb;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS admin_notes text;

-- Extend services with previous price for change tracking
ALTER TABLE public.services ADD COLUMN IF NOT EXISTS previous_provider_price_usd numeric(14,4);
ALTER TABLE public.services ADD COLUMN IF NOT EXISTS price_changed_at timestamptz;

-- Admin-scoped policies so admins can see everything
CREATE POLICY "admin read all orders" ON public.orders FOR SELECT
  TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admin update all orders" ON public.orders FOR UPDATE
  TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "admin read all transactions" ON public.transactions FOR SELECT
  TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "admin read all wallets" ON public.wallets FOR SELECT
  TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admin update wallets" ON public.wallets FOR UPDATE
  TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "admin read all funding" ON public.funding_requests FOR SELECT
  TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "admin manage services" ON public.services FOR ALL
  TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Wallet adjustment RPC (admin-only, atomic, audit-logged)
CREATE OR REPLACE FUNCTION public.admin_adjust_wallet(
  p_admin_id uuid,
  p_user_id uuid,
  p_amount numeric,
  p_reason text
) RETURNS wallets
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_wallet public.wallets%ROWTYPE;
BEGIN
  IF NOT public.has_role(p_admin_id, 'admin') THEN RAISE EXCEPTION 'Admin only'; END IF;
  IF p_reason IS NULL OR length(trim(p_reason)) < 3 THEN RAISE EXCEPTION 'Reason required'; END IF;
  INSERT INTO public.wallets (user_id, balance) VALUES (p_user_id, GREATEST(p_amount, 0))
    ON CONFLICT (user_id) DO UPDATE SET balance = public.wallets.balance + p_amount, updated_at = now()
    RETURNING * INTO v_wallet;
  IF v_wallet.balance < 0 THEN RAISE EXCEPTION 'Adjustment would make balance negative'; END IF;
  INSERT INTO public.transactions (user_id, type, amount, description)
    VALUES (p_user_id, CASE WHEN p_amount >= 0 THEN 'credit' ELSE 'debit' END, abs(p_amount),
      'Admin adjustment: ' || p_reason);
  INSERT INTO public.admin_audit_log (admin_id, action, entity_type, entity_id, details)
    VALUES (p_admin_id, 'wallet_adjust', 'user', p_user_id::text,
      jsonb_build_object('amount', p_amount, 'reason', p_reason, 'new_balance', v_wallet.balance));
  RETURN v_wallet;
END $$;
