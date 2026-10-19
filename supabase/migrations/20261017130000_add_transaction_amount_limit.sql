-- Enforce the per-transaction amount rule at the database layer.
-- The application form validates first, but writes go straight to Postgres
-- through RLS, so this constraint is the authoritative server-side guard
-- (mirrors MAX_TRANSACTION_AMOUNT / checkTransactionAmount in src/lib/data.ts).
--
-- Additive and non-destructive:
--   * only adds a check constraint; no data is deleted or rewritten
--   * `not valid` skips validating pre-existing rows, so any historical amount
--     already above the ceiling is preserved while every new insert/update is
--     still checked
-- Apply with: supabase db push

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'transactions_amount_limit'
      and conrelid = 'public.transactions'::regclass
  ) then
    alter table public.transactions
      add constraint transactions_amount_limit
      check (amount > 0 and amount <= 1000000) not valid;
  end if;
end $$;
