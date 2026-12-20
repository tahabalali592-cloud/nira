-- NIRA chat additions: online/last-seen presence and message replies. Safe to run more than once.

-- Reply snapshot fields keep quoted messages readable even when the original is outside the loaded history.
alter table public.chat_messages add column if not exists reply_to_client_id text;
alter table public.chat_messages add column if not exists reply_to_sender_id uuid references auth.users(id) on delete set null;
alter table public.chat_messages add column if not exists reply_to_body text;

-- One presence row per member and workspace.
create table if not exists public.chat_presence (
  workspace_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  last_seen_at timestamptz not null default now(),
  primary key (workspace_id,user_id)
);

create index if not exists chat_presence_workspace_seen_idx
on public.chat_presence(workspace_id,last_seen_at desc);

alter table public.chat_presence enable row level security;
revoke all on public.chat_presence from anon,authenticated;
grant select,insert,update on public.chat_presence to authenticated;

drop policy if exists "Workspace members can read chat presence" on public.chat_presence;
create policy "Workspace members can read chat presence"
on public.chat_presence for select to authenticated
using (exists (select 1 from public.workspace_members wm where wm.workspace_id=chat_presence.workspace_id and wm.user_id=(select auth.uid())));

drop policy if exists "Members can create own chat presence" on public.chat_presence;
create policy "Members can create own chat presence"
on public.chat_presence for insert to authenticated
with check (user_id=(select auth.uid()) and exists (select 1 from public.workspace_members wm where wm.workspace_id=chat_presence.workspace_id and wm.user_id=(select auth.uid())));

drop policy if exists "Members can update own chat presence" on public.chat_presence;
create policy "Members can update own chat presence"
on public.chat_presence for update to authenticated
using (user_id=(select auth.uid()) and exists (select 1 from public.workspace_members wm where wm.workspace_id=chat_presence.workspace_id and wm.user_id=(select auth.uid())))
with check (user_id=(select auth.uid()) and exists (select 1 from public.workspace_members wm where wm.workspace_id=chat_presence.workspace_id and wm.user_id=(select auth.uid())));

-- Enable realtime updates for presence (safe if already added).
do $$
begin
  if exists (select 1 from pg_publication where pubname='supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='chat_presence') then
    alter publication supabase_realtime add table public.chat_presence;
  end if;
end $$;
