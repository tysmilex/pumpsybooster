
DO $$ BEGIN
  CREATE TYPE public.refill_type AS ENUM ('no_refill', 'refill', 'non_drop');
EXCEPTION WHEN duplicate_object THEN null; END $$;

ALTER TABLE public.services
  ADD COLUMN IF NOT EXISTS refill_type public.refill_type NOT NULL DEFAULT 'no_refill',
  ADD COLUMN IF NOT EXISTS refill_days integer,
  ADD COLUMN IF NOT EXISTS avg_completion_time text,
  ADD COLUMN IF NOT EXISTS supports_drip_feed boolean NOT NULL DEFAULT false;

-- Backfill from name heuristics
UPDATE public.services SET
  refill_type = CASE
    WHEN name ~* 'non[ -]?drop' THEN 'non_drop'::public.refill_type
    WHEN name ~* 'no[ -]?refill' THEN 'no_refill'::public.refill_type
    WHEN name ~* 'refill' THEN 'refill'::public.refill_type
    ELSE refill_type
  END,
  refill_days = CASE
    WHEN name ~* '(\d+)\s*day' THEN (regexp_match(name, '(\d+)\s*day', 'i'))[1]::int
    ELSE refill_days
  END;

ALTER TABLE public.services DROP CONSTRAINT IF EXISTS services_refill_days_check;
ALTER TABLE public.services ADD CONSTRAINT services_refill_days_check
  CHECK (refill_days IS NULL OR refill_days > 0);
