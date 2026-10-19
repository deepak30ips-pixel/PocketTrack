-- PocketTrack initial schema (stage 2 of setup).
-- Every table is scoped to a Supabase Auth user via user_id -> auth.users.
-- Apply with: supabase db push   (or paste into the SQL editor once).

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  amount numeric(12, 2) not null check (amount >= 0),
  type text not null check (type in ('income', 'expense')),
  category text not null,
  date date not null,
  created_at timestamptz not null default now()
);

create index if not exists transactions_user_id_date_idx
  on public.transactions (user_id, date desc);

create table if not exists public.budget_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  monthly_limit numeric(12, 2) not null default 0 check (monthly_limit >= 0),
  updated_at timestamptz not null default now()
);

create table if not exists public.category_budgets (
  user_id uuid not null references auth.users (id) on delete cascade,
  category text not null,
  category_limit numeric(12, 2) not null default 0 check (category_limit >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, category)
);
