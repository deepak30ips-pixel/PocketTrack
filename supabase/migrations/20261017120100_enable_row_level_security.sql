-- PocketTrack row level security (stage 3 of setup).
-- RLS is enabled and deny-by-default: no policies exist for the anon role,
-- and every policy is limited to the signed-in user's own rows.

alter table public.transactions enable row level security;
alter table public.budget_settings enable row level security;
alter table public.category_budgets enable row level security;

-- Defense in depth: the anon role gets no table privileges at all.
revoke all on public.transactions from anon;
revoke all on public.budget_settings from anon;
revoke all on public.category_budgets from anon;

drop policy if exists "transactions_select_own" on public.transactions;
create policy "transactions_select_own"
  on public.transactions
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "transactions_insert_own" on public.transactions;
create policy "transactions_insert_own"
  on public.transactions
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "transactions_update_own" on public.transactions;
create policy "transactions_update_own"
  on public.transactions
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "transactions_delete_own" on public.transactions;
create policy "transactions_delete_own"
  on public.transactions
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "budget_settings_select_own" on public.budget_settings;
create policy "budget_settings_select_own"
  on public.budget_settings
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "budget_settings_insert_own" on public.budget_settings;
create policy "budget_settings_insert_own"
  on public.budget_settings
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "budget_settings_update_own" on public.budget_settings;
create policy "budget_settings_update_own"
  on public.budget_settings
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "budget_settings_delete_own" on public.budget_settings;
create policy "budget_settings_delete_own"
  on public.budget_settings
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "category_budgets_select_own" on public.category_budgets;
create policy "category_budgets_select_own"
  on public.category_budgets
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "category_budgets_insert_own" on public.category_budgets;
create policy "category_budgets_insert_own"
  on public.category_budgets
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "category_budgets_update_own" on public.category_budgets;
create policy "category_budgets_update_own"
  on public.category_budgets
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "category_budgets_delete_own" on public.category_budgets;
create policy "category_budgets_delete_own"
  on public.category_budgets
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);
