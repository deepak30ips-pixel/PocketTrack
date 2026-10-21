-- PocketTrack outing row level security (stage 5 of setup).
-- Same deny-by-default shape as the transactions tables: RLS enabled, the anon
-- role gets no privileges, and every policy is limited to the signed-in user's
-- own rows. Delete cascades (outing -> its expenses, user -> everything) run
-- with the table owner's rights, so they are unaffected by these policies.

alter table public.outings enable row level security;
alter table public.outing_expenses enable row level security;

-- Defense in depth: the anon role gets no table privileges at all.
revoke all on public.outings from anon;
revoke all on public.outing_expenses from anon;

drop policy if exists "outings_select_own" on public.outings;
create policy "outings_select_own"
  on public.outings
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "outings_insert_own" on public.outings;
create policy "outings_insert_own"
  on public.outings
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "outings_update_own" on public.outings;
create policy "outings_update_own"
  on public.outings
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "outings_delete_own" on public.outings;
create policy "outings_delete_own"
  on public.outings
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "outing_expenses_select_own" on public.outing_expenses;
create policy "outing_expenses_select_own"
  on public.outing_expenses
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "outing_expenses_insert_own" on public.outing_expenses;
create policy "outing_expenses_insert_own"
  on public.outing_expenses
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "outing_expenses_update_own" on public.outing_expenses;
create policy "outing_expenses_update_own"
  on public.outing_expenses
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "outing_expenses_delete_own" on public.outing_expenses;
create policy "outing_expenses_delete_own"
  on public.outing_expenses
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);
