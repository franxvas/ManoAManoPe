-- Los alquileres y pedidos se eliminan al pasar su fecha final (junto con sus solicitudes y chats).
create or replace function public.purge_expired_resource_posts() returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  delete from public.resource_posts where ends_at <= now();
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.purge_expired_resource_posts() from public, anon;
grant execute on function public.purge_expired_resource_posts() to authenticated;

-- Renueva los de ejemplo que ya habían vencido (30 días desde hoy) para que se puedan seguir probando.
update public.resource_posts
   set starts_at = now(), ends_at = now() + interval '30 days'
 where ends_at <= now();
