-- ==============================================================================
-- JOBLOCKER Cloud Schema for Supabase (PostgreSQL + RLS + Storage)
-- Run this entire script inside Supabase Dashboard -> SQL Editor -> New Query
-- ==============================================================================

-- 1. CANDIDATE PROFILES (Auto-Eligibility + Personalization)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text not null default '',
  avatar_url text not null default '',
  dob date,
  gender text not null default 'Prefer not to say',
  reservation_category text not null default 'GEN',
  is_pwbd boolean not null default false,
  is_ex_serviceman boolean not null default false,
  qualifications text[] not null default '{}',
  degree_stream text not null default '',
  experience_status text not null default 'FRESHER',
  experience_years integer not null default 0,
  home_state text not null default 'West Bengal',
  target_exam_sections text[] not null default '{}',
  onboarding_completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Users can insert own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id);

-- 2. STORED JOB APPLICATIONS (User-Isolated)
create table if not exists public.jobs (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  applied_date text not null,
  exam_category text not null default 'OTHER_GOVT',
  website_url text not null default '',
  login_id text not null default '',
  login_password text not null default '',
  pdf_filename text not null default '',
  pdf_storage_path text not null default '',
  pdf_summary text not null default '',
  created_at timestamptz not null default now()
);

alter table public.jobs enable row level security;

create policy "Users can view own jobs"
  on public.jobs for select
  using (auth.uid() = user_id);

create policy "Users can insert own jobs"
  on public.jobs for insert
  with check (auth.uid() = user_id);

create policy "Users can update own jobs"
  on public.jobs for update
  using (auth.uid() = user_id);

create policy "Users can delete own jobs"
  on public.jobs for delete
  using (auth.uid() = user_id);

-- 3. EXAM NOTIFICATIONS & RADAR ALERTS (User-Isolated)
create table if not exists public.notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  job_id bigint not null references public.jobs(id) on delete cascade,
  exam_date text,
  message text not null,
  source text not null default 'Manual',
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.notifications enable row level security;

create policy "Users can view own notifications"
  on public.notifications for select
  using (auth.uid() = user_id);

create policy "Users can insert own notifications"
  on public.notifications for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.jobs j
      where j.id = job_id and j.user_id = auth.uid()
    )
  );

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

create policy "Users can delete own notifications"
  on public.notifications for delete
  using (auth.uid() = user_id);

-- 4. PRIVATE STORAGE BUCKET FOR NOTIFICATION PDFs
insert into storage.buckets (id, name, public)
values ('job-pdfs', 'job-pdfs', false)
on conflict (id) do nothing;

create policy "Users can upload own job PDFs"
  on storage.objects for insert
  with check (
    bucket_id = 'job-pdfs'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Users can read own job PDFs"
  on storage.objects for select
  using (
    bucket_id = 'job-pdfs'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Users can delete own job PDFs"
  on storage.objects for delete
  using (
    bucket_id = 'job-pdfs'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

-- 5. PUBLIC AVATARS BUCKET FOR CANDIDATE PROFILE PHOTOS
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do nothing;

create policy "Anyone can view avatars"
  on storage.objects for select
  using (bucket_id = 'avatars');

create policy "Users can upload own avatar"
  on storage.objects for insert
  with check (
    bucket_id = 'avatars'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Users can update own avatar"
  on storage.objects for update
  using (
    bucket_id = 'avatars'
    and auth.uid()::text = (storage.foldername(name))[1]
  );
