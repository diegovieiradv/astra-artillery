-- Run once in the Astra project's Supabase SQL Editor. No browser credentials
-- should be issued for this table. The service-role key is server-only.
create table if not exists public.astra_online_state (
  id smallint primary key check (id = 1),
  revision integer not null default 0 check (revision >= 0),
  payload jsonb not null check (jsonb_typeof(payload) = 'object')
);
alter table public.astra_online_state enable row level security;
revoke all on table public.astra_online_state from public, anon, authenticated;
grant select, update, insert on table public.astra_online_state to service_role;
insert into public.astra_online_state (id, revision, payload)
  values (1, 0, '{"profiles":{},"invites":{},"duels":{}}')
  on conflict (id) do nothing;
