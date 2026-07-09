
REVOKE ALL ON FUNCTION public.admin_adjust_wallet(uuid, uuid, numeric, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_adjust_wallet(uuid, uuid, numeric, text) TO service_role;
