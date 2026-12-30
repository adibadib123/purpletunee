-- PurpleTune: per-user playlists, queue and search history.
-- Only video IDs and short-lived metadata are stored, never audio or video.

create table public.playlists (
  id          uuid primary key,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 100),
  items       jsonb not null default '[]'::jsonb check (jsonb_typeof(items) = 'array'),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz
);
create index playlists_user_id_idx on public.playlists (user_id);

create table public.user_library (
  user_id             uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  queue               jsonb not null default '[]'::jsonb check (jsonb_typeof(queue) = 'array'),
  queue_updated_at    timestamptz not null default now(),
  history             jsonb not null default '[]'::jsonb check (jsonb_typeof(history) = 'array'),
  history_updated_at  timestamptz not null default now()
);

alter table public.playlists enable row level security;
alter table public.user_library enable row level security;

create policy "own playlists" on public.playlists
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own library" on public.user_library
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

revoke all on public.playlists, public.user_library from anon;
grant select, insert, update, delete on public.playlists, public.user_library to authenticated;
