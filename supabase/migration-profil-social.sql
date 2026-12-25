-- Profil « réseau social » : liens vers les réseaux, ville représentée, son du moment, top artistes.
-- À coller dans Supabase → SQL Editor → Run. Sans danger si relancé.
alter table public.profiles add column if not exists socials jsonb not null default '{}'::jsonb;
alter table public.profiles add column if not exists city text;
alter table public.profiles add column if not exists now_playing text;
alter table public.profiles add column if not exists top_artists text[] not null default '{}';

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_social_sizes') then
    alter table public.profiles add constraint profiles_social_sizes check (
      pg_column_size(socials) < 1500
      and (city is null or char_length(city) <= 40)
      and (now_playing is null or char_length(now_playing) <= 80)
      and coalesce(array_length(top_artists, 1), 0) <= 3
    );
  end if;
end $$;
