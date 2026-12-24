-- ═══ Messagerie v2 : conversations et groupes ═══════════════════════════════
-- Remplace la messagerie chiffrée par appareil (messages illisibles dès qu'on changeait de
-- téléphone ou de navigateur, aucune notification possible, pas de groupes).
-- Les messages sont stockés une fois, lisibles par les seuls membres de la conversation
-- (RLS), sur tous leurs appareils. Toutes les écritures passent par le serveur (/api/chats),
-- qui vérifie l'amitié, l'appartenance, et envoie les notifications.
-- À exécuter une fois dans Supabase › SQL Editor. Idempotent. Ne supprime rien d'existant.

create table if not exists public.chats (
  id              uuid primary key default gen_random_uuid(),
  kind            text not null check (kind in ('dm', 'group')),
  title           text,                         -- groupes seulement
  dm_key          text unique,                  -- "idA|idB" triés : une seule conversation par paire
  created_by      uuid references public.profiles(id) on delete set null,
  created_at      timestamptz not null default now(),
  last_message_at timestamptz not null default now(),
  last_message    text,
  last_sender     uuid
);

create table if not exists public.chat_members (
  chat_id      uuid not null references public.chats(id) on delete cascade,
  user_id      uuid not null references public.profiles(id) on delete cascade,
  role         text not null default 'member',  -- admin | member
  joined_at    timestamptz not null default now(),
  last_read_at timestamptz not null default now(),
  primary key (chat_id, user_id)
);
create index if not exists chat_members_user_idx on public.chat_members (user_id);

create table if not exists public.chat_messages (
  id         bigint generated always as identity primary key,
  chat_id    uuid not null references public.chats(id) on delete cascade,
  sender_id  uuid references public.profiles(id) on delete cascade,  -- compte supprimé = ses messages aussi (null : message système)
  body       text not null check (char_length(body) <= 6000),
  created_at timestamptz not null default now()
);
create index if not exists chat_messages_chat_idx on public.chat_messages (chat_id, id desc);

-- Appartenance, sans récursion de règles (security definer).
create or replace function public.is_chat_member(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.chat_members where chat_id = c and user_id = auth.uid());
$$;
revoke all on function public.is_chat_member(uuid) from public;
grant execute on function public.is_chat_member(uuid) to authenticated;

alter table public.chats enable row level security;
alter table public.chat_members enable row level security;
alter table public.chat_messages enable row level security;

-- Lecture : les membres seulement. Aucune règle d'écriture : seul le serveur écrit.
drop policy if exists "Membres lisent la conversation" on public.chats;
create policy "Membres lisent la conversation" on public.chats for select to authenticated using (public.is_chat_member(id));
drop policy if exists "Membres lisent les membres" on public.chat_members;
create policy "Membres lisent les membres" on public.chat_members for select to authenticated using (public.is_chat_member(chat_id));
drop policy if exists "Membres lisent les messages" on public.chat_messages;
create policy "Membres lisent les messages" on public.chat_messages for select to authenticated using (public.is_chat_member(chat_id));

-- Temps réel
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'chat_messages') then
    alter publication supabase_realtime add table public.chat_messages;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'chat_members') then
    alter publication supabase_realtime add table public.chat_members;
  end if;
end $$;
