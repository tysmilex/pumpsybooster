
-- 1. provider_services: synced catalog from upstream provider
CREATE TABLE public.provider_services (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider TEXT NOT NULL DEFAULT 'thekclaut',
  service_id TEXT NOT NULL,
  name TEXT NOT NULL,
  category TEXT,
  platform TEXT,
  service_type TEXT,
  cost_per_1k NUMERIC(14,4) NOT NULL,
  min_order INTEGER NOT NULL DEFAULT 1,
  max_order INTEGER NOT NULL DEFAULT 100000,
  refill BOOLEAN NOT NULL DEFAULT false,
  cancellable BOOLEAN NOT NULL DEFAULT false,
  raw JSONB,
  last_synced_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (provider, service_id)
);
GRANT SELECT ON public.provider_services TO authenticated;
GRANT ALL ON public.provider_services TO service_role;
ALTER TABLE public.provider_services ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage provider_services" ON public.provider_services FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE INDEX idx_provider_services_platform ON public.provider_services(platform);
CREATE INDEX idx_provider_services_category ON public.provider_services(category);

-- 2. products: customer-facing catalog
CREATE TABLE public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  platform TEXT NOT NULL,
  category TEXT,
  display_name TEXT NOT NULL,
  description TEXT,
  provider_service_id TEXT NOT NULL,
  provider TEXT NOT NULL DEFAULT 'thekclaut',
  is_active BOOLEAN NOT NULL DEFAULT true,
  disabled_reason TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.products TO authenticated, anon;
GRANT INSERT, UPDATE, DELETE ON public.products TO authenticated;
GRANT ALL ON public.products TO service_role;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view active products" ON public.products FOR SELECT
  USING (is_active = true OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins manage products" ON public.products FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE INDEX idx_products_platform ON public.products(platform);
CREATE INDEX idx_products_provider_service_id ON public.products(provider, provider_service_id);

-- 3. app_settings.markup_percent
ALTER TABLE public.app_settings ADD COLUMN IF NOT EXISTS markup_percent NUMERIC(6,4) NOT NULL DEFAULT 0.20;

-- 4. orders: product linkage + snapshot
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS product_id UUID REFERENCES public.products(id) ON DELETE SET NULL;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS provider_service_id_snapshot TEXT;
CREATE INDEX IF NOT EXISTS idx_orders_product_id ON public.orders(product_id);

-- 5. updated_at trigger helper (idempotent)
CREATE OR REPLACE FUNCTION public.touch_updated_at() RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END $$;

DROP TRIGGER IF EXISTS trg_touch_provider_services ON public.provider_services;
CREATE TRIGGER trg_touch_provider_services BEFORE UPDATE ON public.provider_services
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

DROP TRIGGER IF EXISTS trg_touch_products ON public.products;
CREATE TRIGGER trg_touch_products BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- 6. place_product_order: transactional wallet debit + order create using product mapping
CREATE OR REPLACE FUNCTION public.place_product_order(
  p_user_id UUID,
  p_product_id UUID,
  p_link TEXT,
  p_quantity INTEGER
) RETURNS public.orders
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_product public.products%ROWTYPE;
  v_ps public.provider_services%ROWTYPE;
  v_markup NUMERIC(6,4);
  v_price NUMERIC(14,2);
  v_balance NUMERIC(14,2);
  v_order public.orders%ROWTYPE;
  v_service_uuid UUID;
BEGIN
  IF p_user_id IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF p_link IS NULL OR length(trim(p_link)) < 5 THEN RAISE EXCEPTION 'A valid link is required'; END IF;
  IF p_quantity IS NULL OR p_quantity <= 0 THEN RAISE EXCEPTION 'Invalid quantity'; END IF;

  SELECT * INTO v_product FROM public.products WHERE id = p_product_id AND is_active = true;
  IF NOT FOUND THEN RAISE EXCEPTION 'Product not available'; END IF;

  SELECT * INTO v_ps FROM public.provider_services
    WHERE provider = v_product.provider AND service_id = v_product.provider_service_id;
  IF NOT FOUND THEN
    UPDATE public.products SET is_active = false, disabled_reason = 'Provider service no longer exists' WHERE id = v_product.id;
    RAISE EXCEPTION 'Product mapping is stale; please try again later';
  END IF;

  IF p_quantity < v_ps.min_order OR p_quantity > v_ps.max_order THEN
    RAISE EXCEPTION 'Quantity must be between % and %', v_ps.min_order, v_ps.max_order;
  END IF;

  SELECT COALESCE(markup_percent, 0.20) INTO v_markup FROM public.app_settings WHERE id = 1;
  v_price := ROUND(v_ps.cost_per_1k * (1 + v_markup) * p_quantity / 1000.0, 2);

  SELECT balance INTO v_balance FROM public.wallets WHERE user_id = p_user_id FOR UPDATE;
  IF v_balance IS NULL THEN
    INSERT INTO public.wallets (user_id) VALUES (p_user_id);
    v_balance := 0;
  END IF;
  IF v_balance < v_price THEN RAISE EXCEPTION 'Insufficient wallet balance. Please fund your account.'; END IF;

  -- Try to reuse an existing services row for orders.service_id (NOT NULL FK); create shim if missing
  SELECT id INTO v_service_uuid FROM public.services
    WHERE provider = v_product.provider AND provider_service_id = v_product.provider_service_id LIMIT 1;
  IF v_service_uuid IS NULL THEN
    INSERT INTO public.services (platform, name, description, category, price_per_unit, min_quantity, max_quantity,
      provider, provider_service_id, provider_price_usd, price_is_manual, is_active)
    VALUES (v_product.platform, v_product.display_name, v_product.description, v_product.category,
      ROUND(v_ps.cost_per_1k * (1 + v_markup) / 1000.0, 4), v_ps.min_order, v_ps.max_order,
      v_product.provider, v_product.provider_service_id, v_ps.cost_per_1k, false, false)
    RETURNING id INTO v_service_uuid;
  END IF;

  INSERT INTO public.orders (user_id, service_id, product_id, provider_service_id_snapshot,
    link, quantity, price, provider)
  VALUES (p_user_id, v_service_uuid, v_product.id, v_product.provider_service_id,
    p_link, p_quantity, v_price, v_product.provider)
  RETURNING * INTO v_order;

  UPDATE public.wallets SET balance = balance - v_price, updated_at = now() WHERE user_id = p_user_id;
  INSERT INTO public.transactions (user_id, type, amount, description, related_order_id)
    VALUES (p_user_id, 'debit', v_price, v_product.platform || ' — ' || v_product.display_name || ' x' || p_quantity, v_order.id);
  RETURN v_order;
END $$;

REVOKE ALL ON FUNCTION public.place_product_order(UUID, UUID, TEXT, INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.place_product_order(UUID, UUID, TEXT, INTEGER) TO authenticated, service_role;

-- 7. Auto-disable products whose provider mapping vanishes
CREATE OR REPLACE FUNCTION public.disable_orphaned_products() RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  UPDATE public.products
    SET is_active = false, disabled_reason = 'Provider service no longer exists'
    WHERE provider = OLD.provider AND provider_service_id = OLD.service_id AND is_active = true;
  RETURN OLD;
END $$;

DROP TRIGGER IF EXISTS trg_disable_orphaned_products ON public.provider_services;
CREATE TRIGGER trg_disable_orphaned_products AFTER DELETE ON public.provider_services
  FOR EACH ROW EXECUTE FUNCTION public.disable_orphaned_products();
