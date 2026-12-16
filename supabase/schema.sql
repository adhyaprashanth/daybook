-- Run this once in your Supabase project's SQL Editor (Dashboard -> SQL Editor -> New Query)
create table if not exists public.tracker_stores (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.tracker_stores enable row level security;

drop policy if exists "Users manage own tracker store" on public.tracker_stores;
create policy "Users manage own tracker store"
  on public.tracker_stores
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
