
CREATE OR REPLACE FUNCTION public.set_order_provider_cost() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_price_usd numeric;
  v_fx numeric;
BEGIN
  SELECT provider_price_usd INTO v_price_usd FROM public.services WHERE id = NEW.service_id;
  SELECT fx_rate_ngn_per_usd INTO v_fx FROM public.app_settings WHERE id = 1;
  IF v_price_usd IS NOT NULL AND v_fx IS NOT NULL THEN
    NEW.provider_cost_ngn := ROUND((v_price_usd * NEW.quantity / 1000.0) * v_fx, 2);
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_set_order_provider_cost ON public.orders;
CREATE TRIGGER trg_set_order_provider_cost
  BEFORE INSERT ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.set_order_provider_cost();

-- Backfill existing orders
UPDATE public.orders o SET provider_cost_ngn = ROUND(
  (COALESCE(s.provider_price_usd, 0) * o.quantity / 1000.0) *
  COALESCE((SELECT fx_rate_ngn_per_usd FROM public.app_settings WHERE id = 1), 1500), 2)
FROM public.services s
WHERE s.id = o.service_id AND o.provider_cost_ngn IS NULL;
