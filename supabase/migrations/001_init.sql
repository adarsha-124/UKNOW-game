-- UKNOW (UNO Show 'Em No Mercy) Server-Authoritative Schema
-- Run this in your Supabase SQL Editor to enable full server-authoritative mode.

create table if not exists public.uknow_rooms (
  room_code text primary key,
  public_state jsonb not null,
  server_state jsonb not null,
  revision integer not null default 1,
  updated_at timestamptz not null default now()
);

create table if not exists public.uknow_hands (
  room_code text not null references public.uknow_rooms(room_code) on delete cascade,
  player_id text not null,
  hand jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (room_code, player_id)
);

-- Separate secret table or RLS-protected access:
-- Clients can ONLY read public_state (never server_state) via a view or column-level grants,
-- and can ONLY read their own row in uknow_hands.

alter table public.uknow_rooms enable row level security;
alter table public.uknow_hands enable row level security;

-- Revoke direct select on server_state from anon/authenticated so clients cannot peek at drawPile
revoke all on public.uknow_rooms from anon, authenticated;
grant select (room_code, public_state, revision, updated_at) on public.uknow_rooms to anon, authenticated;

drop policy if exists "Authenticated users can read public room state" on public.uknow_rooms;
create policy "Authenticated users can read public room state"
  on public.uknow_rooms
  for select
  to authenticated
  using (true);

drop policy if exists "Players can read only their own hand" on public.uknow_hands;
create policy "Players can read only their own hand"
  on public.uknow_hands
  for select
  to authenticated
  using (auth.uid()::text = player_id);

-- Enable Supabase Realtime on both tables
alter publication supabase_realtime add table public.uknow_rooms;
alter publication supabase_realtime add table public.uknow_hands;
