DROP TRIGGER IF EXISTS trg_touch_customer_profiles ON public.customer_profiles;
CREATE TRIGGER trg_touch_customer_profiles
  BEFORE UPDATE ON public.customer_profiles
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();