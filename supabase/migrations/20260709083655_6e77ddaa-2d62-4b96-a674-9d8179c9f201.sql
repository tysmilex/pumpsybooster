
-- ============ ROLES ============
CREATE TYPE public.app_role AS ENUM ('admin', 'user');

CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role public.app_role)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public
AS $$ SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role) $$;

CREATE POLICY "users read own roles" ON public.user_roles
  FOR SELECT TO authenticated USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admins insert user_roles" ON public.user_roles
  FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admins update user_roles" ON public.user_roles
  FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admins delete user_roles" ON public.user_roles
  FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- ============ WALLETS ============
CREATE TABLE public.wallets (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  balance NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (balance >= 0),
  currency TEXT NOT NULL DEFAULT 'NGN',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.wallets TO authenticated;
GRANT ALL ON public.wallets TO service_role;
ALTER TABLE public.wallets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "users read own wallet" ON public.wallets
  FOR SELECT TO authenticated USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));

-- ============ SERVICES CATALOG ============
CREATE TABLE public.services (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  platform TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  price_per_unit NUMERIC(10,4) NOT NULL,
  min_quantity INT NOT NULL DEFAULT 50,
  max_quantity INT NOT NULL DEFAULT 100000,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  provider TEXT,
  provider_service_id TEXT,
  provider_price_usd NUMERIC(14,6),
  price_is_manual BOOLEAN NOT NULL DEFAULT false,
  category TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.services TO authenticated;
GRANT SELECT (id, platform, name, description, price_per_unit, min_quantity, max_quantity, is_active, price_is_manual, category, created_at) ON public.services TO anon;
GRANT ALL ON public.services TO service_role;
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
CREATE POLICY "anyone can read active services" ON public.services
  FOR SELECT TO authenticated, anon USING (is_active = TRUE OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admins manage services" ON public.services
  FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE UNIQUE INDEX services_provider_unique
  ON public.services(provider, provider_service_id)
  WHERE provider IS NOT NULL AND provider_service_id IS NOT NULL;

-- ============ FUNDING REQUESTS ============
CREATE TYPE public.funding_method AS ENUM ('paystack', 'flutterwave', 'bank_transfer', 'crypto_usdt');
CREATE TYPE public.funding_status AS ENUM ('pending', 'approved', 'rejected');

CREATE TABLE public.funding_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  method public.funding_method NOT NULL,
  amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
  reference TEXT,
  notes TEXT,
  status public.funding_status NOT NULL DEFAULT 'pending',
  reviewed_by UUID REFERENCES auth.users(id),
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.funding_requests TO authenticated;
GRANT ALL ON public.funding_requests TO service_role;
ALTER TABLE public.funding_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "users read own funding" ON public.funding_requests
  FOR SELECT TO authenticated USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "users create own funding" ON public.funding_requests
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "admins update funding" ON public.funding_requests
  FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- ============ TRANSACTIONS ============
CREATE TYPE public.txn_type AS ENUM ('credit', 'debit');

CREATE TABLE public.transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type public.txn_type NOT NULL,
  amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
  description TEXT NOT NULL,
  related_funding_id UUID REFERENCES public.funding_requests(id),
  related_order_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.transactions TO authenticated;
GRANT ALL ON public.transactions TO service_role;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "users read own transactions" ON public.transactions
  FOR SELECT TO authenticated USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));

-- ============ ORDERS ============
CREATE TYPE public.order_status AS ENUM ('pending', 'processing', 'completed', 'cancelled', 'refunded');

CREATE TABLE public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  service_id UUID NOT NULL REFERENCES public.services(id),
  link TEXT NOT NULL,
  quantity INT NOT NULL CHECK (quantity > 0),
  price NUMERIC(14,2) NOT NULL CHECK (price >= 0),
  status public.order_status NOT NULL DEFAULT 'pending',
  notes TEXT,
  provider TEXT,
  provider_order_id TEXT,
  provider_status TEXT,
  start_count INTEGER,
  remains INTEGER,
  last_synced_at TIMESTAMPTZ,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.orders TO authenticated;
GRANT ALL ON public.orders TO service_role;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "users read own orders" ON public.orders
  FOR SELECT TO authenticated USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "users insert own orders" ON public.orders
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "admins update orders" ON public.orders
  FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE INDEX orders_sync_lookup ON public.orders(status, last_synced_at) WHERE provider_order_id IS NOT NULL;

-- ============ APP SETTINGS ============
CREATE TABLE public.app_settings (
  id INTEGER PRIMARY KEY DEFAULT 1,
  fx_rate_ngn_per_usd NUMERIC(14,4) NOT NULL DEFAULT 1600,
  fx_rate_updated_at TIMESTAMPTZ,
  markup_multiplier NUMERIC(6,2) NOT NULL DEFAULT 1.8,
  jap_api_url TEXT NOT NULL DEFAULT 'https://smmstone.com/api/v2',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT app_settings_singleton CHECK (id = 1)
);
GRANT SELECT ON public.app_settings TO authenticated;
GRANT ALL ON public.app_settings TO service_role;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins can read settings" ON public.app_settings
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can update settings" ON public.app_settings
  FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can insert settings" ON public.app_settings
  FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));
INSERT INTO public.app_settings (id) VALUES (1);

-- ============ NEW USER TRIGGER ============
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE existing_count INT;
BEGIN
  INSERT INTO public.wallets (user_id) VALUES (NEW.id) ON CONFLICT DO NOTHING;
  SELECT COUNT(*) INTO existing_count FROM public.user_roles WHERE role = 'admin';
  IF existing_count = 0 THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin') ON CONFLICT DO NOTHING;
  ELSE
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'user') ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============ RPCs ============
CREATE OR REPLACE FUNCTION public.place_order(p_user_id uuid, p_service_id uuid, p_link text, p_quantity integer)
RETURNS public.orders LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_service public.services%ROWTYPE;
  v_price NUMERIC(14,2);
  v_balance NUMERIC(14,2);
  v_order public.orders%ROWTYPE;
BEGIN
  IF p_user_id IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT * INTO v_service FROM public.services WHERE id = p_service_id AND is_active = TRUE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Service not available'; END IF;
  IF p_quantity < v_service.min_quantity OR p_quantity > v_service.max_quantity THEN
    RAISE EXCEPTION 'Quantity must be between % and %', v_service.min_quantity, v_service.max_quantity;
  END IF;
  IF p_link IS NULL OR length(trim(p_link)) < 5 THEN RAISE EXCEPTION 'A valid link is required'; END IF;
  v_price := ROUND(v_service.price_per_unit * p_quantity, 2);
  SELECT balance INTO v_balance FROM public.wallets WHERE user_id = p_user_id FOR UPDATE;
  IF v_balance IS NULL THEN INSERT INTO public.wallets (user_id) VALUES (p_user_id); v_balance := 0; END IF;
  IF v_balance < v_price THEN RAISE EXCEPTION 'Insufficient wallet balance. Please fund your account.'; END IF;
  INSERT INTO public.orders (user_id, service_id, link, quantity, price)
    VALUES (p_user_id, p_service_id, p_link, p_quantity, v_price) RETURNING * INTO v_order;
  UPDATE public.wallets SET balance = balance - v_price, updated_at = now() WHERE user_id = p_user_id;
  INSERT INTO public.transactions (user_id, type, amount, description, related_order_id)
    VALUES (p_user_id, 'debit', v_price, v_service.platform || ' — ' || v_service.name || ' x' || p_quantity, v_order.id);
  RETURN v_order;
END;
$$;

CREATE OR REPLACE FUNCTION public.approve_funding(p_admin_id uuid, p_funding_id uuid)
RETURNS public.funding_requests LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_fr public.funding_requests%ROWTYPE;
BEGIN
  IF p_admin_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = p_admin_id AND role = 'admin') THEN
    RAISE EXCEPTION 'Admin only';
  END IF;
  SELECT * INTO v_fr FROM public.funding_requests WHERE id = p_funding_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Funding request not found'; END IF;
  IF v_fr.status <> 'pending' THEN RAISE EXCEPTION 'Already %', v_fr.status; END IF;
  UPDATE public.funding_requests SET status = 'approved', reviewed_by = p_admin_id, reviewed_at = now()
    WHERE id = p_funding_id RETURNING * INTO v_fr;
  INSERT INTO public.wallets (user_id, balance) VALUES (v_fr.user_id, v_fr.amount)
    ON CONFLICT (user_id) DO UPDATE SET balance = public.wallets.balance + EXCLUDED.balance, updated_at = now();
  INSERT INTO public.transactions (user_id, type, amount, description, related_funding_id)
    VALUES (v_fr.user_id, 'credit', v_fr.amount, 'Wallet funding via ' || v_fr.method::TEXT, v_fr.id);
  RETURN v_fr;
END;
$$;

CREATE OR REPLACE FUNCTION public.reject_funding(p_admin_id uuid, p_funding_id uuid, p_reason text)
RETURNS public.funding_requests LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_fr public.funding_requests%ROWTYPE;
BEGIN
  IF p_admin_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = p_admin_id AND role = 'admin') THEN
    RAISE EXCEPTION 'Admin only';
  END IF;
  UPDATE public.funding_requests
    SET status = 'rejected', reviewed_by = p_admin_id, reviewed_at = now(),
        notes = COALESCE(notes,'') || E'\nRejected: ' || COALESCE(p_reason,'')
    WHERE id = p_funding_id AND status = 'pending' RETURNING * INTO v_fr;
  IF NOT FOUND THEN RAISE EXCEPTION 'Funding request not found or not pending'; END IF;
  RETURN v_fr;
END;
$$;

CREATE OR REPLACE FUNCTION public.refund_order(p_order_id UUID, p_reason TEXT)
RETURNS public.orders LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_order public.orders%ROWTYPE;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Admin only'; END IF;
  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Order not found'; END IF;
  IF v_order.status = 'refunded' THEN RAISE EXCEPTION 'Already refunded'; END IF;
  UPDATE public.orders
    SET status = 'refunded', error_message = COALESCE(error_message,'') || E'\nRefund: ' || COALESCE(p_reason,''), updated_at = now()
    WHERE id = p_order_id RETURNING * INTO v_order;
  UPDATE public.wallets SET balance = balance + v_order.price, updated_at = now() WHERE user_id = v_order.user_id;
  INSERT INTO public.transactions (user_id, type, amount, description, related_order_id)
    VALUES (v_order.user_id, 'credit', v_order.price, 'Refund: ' || COALESCE(p_reason,'order failed'), v_order.id);
  RETURN v_order;
END;
$$;

CREATE OR REPLACE FUNCTION public.partial_refund_order(p_order_id UUID, p_refund_amount NUMERIC, p_reason TEXT)
RETURNS public.orders LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_order public.orders%ROWTYPE;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Admin only'; END IF;
  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Order not found'; END IF;
  IF p_refund_amount <= 0 OR p_refund_amount > v_order.price THEN RAISE EXCEPTION 'Invalid refund amount'; END IF;
  UPDATE public.wallets SET balance = balance + p_refund_amount, updated_at = now() WHERE user_id = v_order.user_id;
  INSERT INTO public.transactions (user_id, type, amount, description, related_order_id)
    VALUES (v_order.user_id, 'credit', p_refund_amount, 'Partial refund: ' || COALESCE(p_reason,''), v_order.id);
  RETURN v_order;
END;
$$;

CREATE OR REPLACE FUNCTION public.credit_wallet_paystack(p_user_id UUID, p_amount NUMERIC, p_reference TEXT)
RETURNS public.funding_requests LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_fr public.funding_requests%ROWTYPE;
BEGIN
  SELECT * INTO v_fr FROM public.funding_requests WHERE method = 'paystack' AND reference = p_reference LIMIT 1;
  IF FOUND THEN RETURN v_fr; END IF;
  INSERT INTO public.funding_requests (user_id, method, amount, reference, status, reviewed_at, notes)
    VALUES (p_user_id, 'paystack', p_amount, p_reference, 'approved', now(), 'Auto-credited via Paystack')
    RETURNING * INTO v_fr;
  INSERT INTO public.wallets (user_id, balance) VALUES (p_user_id, p_amount)
    ON CONFLICT (user_id) DO UPDATE SET balance = public.wallets.balance + EXCLUDED.balance, updated_at = now();
  INSERT INTO public.transactions (user_id, type, amount, description, related_funding_id)
    VALUES (p_user_id, 'credit', p_amount, 'Wallet funding via Paystack (' || p_reference || ')', v_fr.id);
  RETURN v_fr;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.place_order(uuid, uuid, text, integer) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.approve_funding(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.reject_funding(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.refund_order(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.partial_refund_order(uuid, numeric, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.credit_wallet_paystack(uuid, numeric, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.place_order(uuid, uuid, text, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.approve_funding(uuid, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.reject_funding(uuid, uuid, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.refund_order(uuid, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.partial_refund_order(uuid, numeric, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.credit_wallet_paystack(uuid, numeric, text) TO service_role;

-- ============ SEED SERVICES ============
INSERT INTO public.services (platform, name, description, price_per_unit, min_quantity, max_quantity) VALUES
('Instagram','Followers','Real Instagram followers with refill guarantee',5.00,50,100000),
('Instagram','Likes','Instant Instagram post likes',3.00,50,50000),
('Instagram','Views','Reel & video views',2.50,100,500000),
('Instagram','Comments','Custom/random Instagram comments',4.00,10,5000),
('Instagram','Story Views','Story view boost',2.00,100,100000),
('Instagram','Saves','Post saves',3.50,50,50000),
('Instagram','Shares','Post shares',3.80,50,50000),
('TikTok','Followers','TikTok followers with refill',4.00,50,100000),
('TikTok','Likes','TikTok video likes',3.00,50,100000),
('TikTok','Views','TikTok views',1.50,100,1000000),
('TikTok','Comments','TikTok comments',3.50,10,5000),
('TikTok','Shares','TikTok shares',3.00,50,50000),
('TikTok','Video Plays','Video plays',2.00,100,1000000),
('TikTok','Live Viewers','Live stream viewers',5.00,50,10000),
('YouTube','Subscribers','Real YouTube subscribers',6.00,50,50000),
('YouTube','Views','Video views, high retention',2.00,500,1000000),
('YouTube','Likes','Video likes',2.50,50,50000),
('YouTube','Comments','Custom YouTube comments',4.00,5,2000),
('YouTube','Watch Time Hours','Monetization watch hours',8.00,100,10000),
('YouTube','Shares','Video shares',3.00,50,50000),
('Twitter / X','Followers','Twitter/X followers',4.00,50,50000),
('Twitter / X','Likes','Tweet likes',2.00,50,50000),
('Twitter / X','Retweets','Retweets',2.50,50,50000),
('Twitter / X','Replies','Tweet replies',3.00,10,5000),
('Twitter / X','Impressions','Tweet impressions',3.50,500,1000000),
('Facebook','Followers','Profile/page followers',3.50,50,100000),
('Facebook','Likes','Post likes',2.50,50,50000),
('Facebook','Comments','Comments',3.00,10,5000),
('Facebook','Shares','Post shares',2.80,50,50000),
('Facebook','Page Likes','Page likes',4.00,50,50000),
('Facebook','Video Views','Video views',2.00,100,1000000),
('LinkedIn','Followers','Profile/page followers',5.00,50,50000),
('LinkedIn','Likes','Post likes',3.00,50,10000),
('LinkedIn','Comments','Post comments',4.00,5,2000),
('LinkedIn','Connections','Connection requests',4.50,10,5000),
('Telegram','Members','Channel/group members',4.50,100,100000),
('Telegram','Views','Post views',2.00,500,1000000),
('Telegram','Reactions','Post reactions',3.00,50,50000),
('Twitch','Followers','Channel followers',5.50,50,50000),
('Twitch','Viewers','Live viewers',4.00,50,10000),
('Twitch','Subscriptions','Channel subscriptions',10.00,10,1000),
('Pinterest','Followers','Pinterest followers',4.00,50,50000),
('Pinterest','Saves','Pin saves',3.00,50,50000),
('Pinterest','Clicks','Pin clicks',2.50,100,100000),
('Snapchat','Followers','Snapchat followers',3.50,50,50000),
('Snapchat','Views','Snap views',2.00,100,100000),
('Reddit','Upvotes','Post/comment upvotes',2.00,10,10000),
('Reddit','Followers','Profile followers',4.00,50,10000);
