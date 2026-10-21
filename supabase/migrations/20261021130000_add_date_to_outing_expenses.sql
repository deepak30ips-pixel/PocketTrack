-- PocketTrack outing expense dates (stage 5 of setup).
-- Lets each outing expense record the actual day it was spent, which can
-- differ from the outing's own date (multi-day trips) and can be in the past.
-- Additive only: the outing date column already existed and supported any
-- date, so no outing table changes are needed. RLS policies are per-user and
-- column-agnostic, so none are touched.
-- Apply with: supabase db push   (or paste into the SQL editor once).

alter table public.outing_expenses
  add column if not exists date date;

-- Existing expenses were all recorded "as part of" their outing, so the
-- parent outing's date is the truest date we can give them.
update public.outing_expenses
set date = o.date
from public.outings o
where outing_expenses.outing_id = o.id
  and outing_expenses.date is null;

-- Nothing should remain null, but never leave the column nullable.
update public.outing_expenses
set date = current_date
where date is null;

alter table public.outing_expenses
  alter column date set not null,
  alter column date set default current_date;
