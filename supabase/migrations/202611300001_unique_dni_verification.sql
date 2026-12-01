-- Garantiza que cada número de DNI solo pueda verificar una única cuenta.
-- Se almacena únicamente el hash SHA-256 del DNI (nunca el número en texto plano, Ley 29733).
create table if not exists public.identity_verifications (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  dni_hash text not null unique,
  verified_at timestamptz not null default now()
);

alter table public.identity_verifications enable row level security;
revoke all on public.identity_verifications from public, anon, authenticated;
