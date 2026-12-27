-- Supabase SQL Editor에서 한 번 실행하세요.
create table if not exists public.user_snapshots (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null check (pg_column_size(data) < 5242880),
  updated_at timestamptz not null default now()
);
alter table public.user_snapshots enable row level security;
alter table public.user_snapshots force row level security;
revoke all on public.user_snapshots from anon;
grant select, insert, update, delete on public.user_snapshots to authenticated;

drop policy if exists "own select" on public.user_snapshots;
drop policy if exists "own insert" on public.user_snapshots;
drop policy if exists "own update" on public.user_snapshots;
drop policy if exists "own delete" on public.user_snapshots;
create policy "own select" on public.user_snapshots for select to authenticated using ((select auth.uid()) = user_id);
create policy "own insert" on public.user_snapshots for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "own update" on public.user_snapshots for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own delete" on public.user_snapshots for delete to authenticated using ((select auth.uid()) = user_id);
