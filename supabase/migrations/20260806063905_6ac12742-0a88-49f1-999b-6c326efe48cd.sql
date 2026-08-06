ALTER TABLE public.providers
  ADD COLUMN IF NOT EXISTS currency text NOT NULL DEFAULT 'NGN',
  ADD COLUMN IF NOT EXISTS fx_rate_to_ngn numeric NOT NULL DEFAULT 1;

CREATE OR REPLACE FUNCTION public.place_product_order(p_user_id uuid, p_product_id uuid, p_link text, p_quantity integer)
 RETURNS orders
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_product public.products%ROWTYPE;
  v_ps public.provider_services%ROWTYPE;
  v_markup NUMERIC(6,4);
  v_currency TEXT;
  v_fx NUMERIC;
  v_cost_ngn NUMERIC(14,4);
  v_price_per_1k NUMERIC(14,4);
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
  IF v_product.provider_service_id IS NULL OR length(trim(v_product.provider_service_id)) = 0 THEN
    RAISE EXCEPTION 'Product is missing provider_service_id; order blocked';
  END IF;

  SELECT * INTO v_ps FROM public.provider_services
    WHERE provider = v_product.provider AND service_id = v_product.provider_service_id;
  IF NOT FOUND THEN
    UPDATE public.products SET is_active = false, disabled_reason = 'Provider service no longer exists' WHERE id = v_product.id;
    RAISE EXCEPTION 'Product mapping is stale; please try again later';
  END IF;

  IF p_quantity < v_ps.min_order OR p_quantity > v_ps.max_order THEN
    RAISE EXCEPTION 'Quantity must be between % and %', v_ps.min_order, v_ps.max_order;
  END IF;

  SELECT p.markup_percent, p.currency, p.fx_rate_to_ngn
    INTO v_markup, v_currency, v_fx
    FROM public.providers p WHERE p.code = v_product.provider;

  IF v_markup IS NULL THEN
    SELECT COALESCE(markup_percent, 0.20) INTO v_markup FROM public.app_settings WHERE id = 1;
  END IF;
  v_markup := COALESCE(v_markup, 0.20);
  v_currency := COALESCE(v_currency, 'NGN');
  v_fx := COALESCE(v_fx, 1);

  IF v_product.price_override_per_1k IS NOT NULL THEN
    v_price_per_1k := v_product.price_override_per_1k;
  ELSE
    IF upper(v_currency) = 'NGN' THEN
      v_cost_ngn := v_ps.cost_per_1k;
    ELSE
      v_cost_ngn := v_ps.cost_per_1k * v_fx;
    END IF;
    v_price_per_1k := v_cost_ngn * (1 + v_markup);
  END IF;
  v_price := ROUND(v_price_per_1k * p_quantity / 1000.0, 2);

  SELECT balance INTO v_balance FROM public.wallets WHERE user_id = p_user_id FOR UPDATE;
  IF v_balance IS NULL THEN
    INSERT INTO public.wallets (user_id) VALUES (p_user_id);
    v_balance := 0;
  END IF;
  IF v_balance < v_price THEN RAISE EXCEPTION 'Insufficient wallet balance. Please fund your account.'; END IF;

  SELECT id INTO v_service_uuid FROM public.services
    WHERE provider = v_product.provider AND provider_service_id = v_product.provider_service_id LIMIT 1;
  IF v_service_uuid IS NULL THEN
    INSERT INTO public.services (platform, name, description, category, price_per_unit, min_quantity, max_quantity,
      provider, provider_service_id, provider_price_usd, price_is_manual, is_active)
    VALUES (v_product.platform, v_product.display_name, v_product.description, v_product.category,
      ROUND(v_price_per_1k / 1000.0, 4), v_ps.min_order, v_ps.max_order,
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
END $function$;