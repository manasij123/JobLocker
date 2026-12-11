-- Run once in Supabase Dashboard -> SQL Editor.
-- Ensures a user can only attach notifications to jobs they own.

drop policy if exists "Users can insert own notifications" on public.notifications;
create policy "Users can insert own notifications"
  on public.notifications for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.jobs j
      where j.id = job_id and j.user_id = auth.uid()
    )
  );

drop policy if exists "Users can update own notifications" on public.notifications;
create policy "Users can update own notifications"
  on public.notifications for update
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.jobs j
      where j.id = job_id and j.user_id = auth.uid()
    )
  );
