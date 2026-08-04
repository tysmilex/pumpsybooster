CREATE TABLE public.n1_import_stg (
  service_id text primary key,
  name text,
  category text,
  platform text,
  service_type text,
  cost_per_1k numeric,
  min_order integer,
  max_order integer,
  refill boolean,
  cancellable boolean,
  raw jsonb
);
GRANT ALL ON public.n1_import_stg TO service_role;
ALTER TABLE public.n1_import_stg ENABLE ROW LEVEL SECURITY;