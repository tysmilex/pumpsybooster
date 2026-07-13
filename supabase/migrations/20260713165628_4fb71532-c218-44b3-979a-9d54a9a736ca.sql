
CREATE TABLE public.providers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  api_url text NOT NULL,
  api_key_env text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  balance numeric(14,4),
  balance_currency text,
  balance_updated_at timestamptz,
  low_balance_threshold numeric(14,4) DEFAULT 5,
  last_error text,
  last_error_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.providers TO authenticated;
GRANT ALL ON public.providers TO service_role;

ALTER TABLE public.providers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins manage providers" ON public.providers
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER trg_touch_providers BEFORE UPDATE ON public.providers
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

INSERT INTO public.providers (code, name, api_url, api_key_env)
VALUES
  ('thekclaut', 'TheKclaut', 'https://thekclaut.com/api/v2', 'THEKCLAUT_API_KEY'),
  ('n1panel',   'N1Panel',   'https://n1panel.com/api/v2',   'N1PANEL_API_KEY')
ON CONFLICT (code) DO NOTHING;

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS backup_provider text,
  ADD COLUMN IF NOT EXISTS backup_provider_service_id text;
