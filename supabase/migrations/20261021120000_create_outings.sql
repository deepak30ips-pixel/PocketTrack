-- PocketTrack outings schema (stage 4 of setup).
-- An outing is a named event (a trip, a day out) that owns its own list of
-- expenses. Outing expenses are intentionally stored in a SEPARATE table from
-- transactions: they never appear in the dashboard, analytics, or budgets.
-- Apply with: supabase db push   (or paste into the SQL editor once).

create table if not exists public.outings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 80),
  date date not null default current_date,
  note text check (note is null or char_length(note) <= 200),
  created_at timestamptz not null default now(),
  -- Composite key lets outing_expenses reference (outing_id, user_id) so an
  -- expense can never point at an outing that belongs to a different user,
  -- even if RLS were bypassed.
  constraint outings_id_user_id_key unique (id, user_id)
);

create index if not exists outings_user_id_date_idx
  on public.outings (user_id, date desc);

create table if not exists public.outing_expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  outing_id uuid not null,
  title text not null check (char_length(title) between 1 and 200),
  amount numeric(12, 2) not null check (amount > 0 and amount <= 1000000),
  category text not null,
  note text check (note is null or char_length(note) <= 200),
  created_at timestamptz not null default now(),
  constraint outing_expenses_outing_fk
    foreign key (outing_id, user_id)
    references public.outings (id, user_id)
    on delete cascade
);

create index if not exists outing_expenses_user_id_idx
  on public.outing_expenses (user_id, outing_id);
