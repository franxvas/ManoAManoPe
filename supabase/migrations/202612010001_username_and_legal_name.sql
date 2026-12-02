-- Agrega nombre de usuario público (@username) en profiles
-- y guarda el nombre legal de forma privada en identity_verifications.
alter table public.profiles
  add column if not exists username text;

create unique index if not exists profiles_username_uidx
  on public.profiles (lower(username))
  where username is not null;

alter table public.identity_verifications
  add column if not exists legal_name text;
