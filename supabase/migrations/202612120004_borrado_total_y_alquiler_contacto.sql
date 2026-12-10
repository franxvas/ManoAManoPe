-- 1) Eliminar una cuenta la borra por completo de la base de datos (sin anonimizar).
--    Si otras tablas dependen de la persona (tratos, solicitudes, etc.), se borran esas filas y lo que
--    dependa de ellas, de forma recursiva, hasta poder quitar la cuenta.
create or replace function public._purge_rows(p_table regclass, p_col text, p_val text, p_depth int default 0)
returns void language plpgsql security definer set search_path = '' as $$
declare v_cn text; v_tn text; v_ns text; v_detail text; v_child regclass; v_ccol text; v_key text; i int := 0;
begin
  if p_depth > 10 then raise exception 'Demasiadas dependencias al eliminar'; end if;
  loop
    i := i + 1;
    if i > 300 then raise exception 'No se pudo eliminar: demasiadas dependencias'; end if;
    begin
      execute format('delete from %s where %I = $1::uuid', p_table, p_col) using p_val;
      return;
    exception when foreign_key_violation then
      get stacked diagnostics v_cn = constraint_name, v_tn = table_name, v_ns = schema_name, v_detail = pg_exception_detail;
      select c.conrelid, a.attname into v_child, v_ccol
        from pg_constraint c join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
       where c.contype = 'f' and c.conname = v_cn
         and c.conrelid = (quote_ident(v_ns) || '.' || quote_ident(v_tn))::regclass;
      v_key := substring(v_detail from '=\(([^)]+)\)');
      if v_child is null or v_key is null then raise; end if;
      perform public._purge_rows(v_child, v_ccol, v_key, p_depth + 1);
    end;
  end loop;
end $$;
revoke all on function public._purge_rows(regclass, text, text, int) from public, anon, authenticated;

create or replace function public.admin_delete_user(p_user_id uuid, p_reason text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_email text; v_name text;
begin
  perform public.require_admin();
  if p_user_id = auth.uid() then raise exception 'No puedes eliminar tu propia cuenta'; end if;
  if exists (select 1 from public.admin_users where user_id = p_user_id) then
    raise exception 'No se puede eliminar a otro administrador';
  end if;
  if length(trim(coalesce(p_reason, ''))) < 5 then raise exception 'Indica el motivo de la eliminación'; end if;
  select p.display_name, u.email into v_name, v_email
    from public.profiles p join auth.users u on u.id = p.id where p.id = p_user_id;
  if not found then raise exception 'Usuario no encontrado'; end if;

  perform public.admin_log('user_delete', 'user', p_user_id::text,
                           jsonb_build_object('reason', trim(p_reason), 'email', v_email, 'name', v_name));
  perform public._purge_rows('auth.users'::regclass, 'id', p_user_id::text);
  return jsonb_build_object('result', 'deleted');
end $$;
revoke all on function public.admin_delete_user(uuid, text) from public, anon, authenticated;
grant execute on function public.admin_delete_user(uuid, text) to authenticated;

-- 2) Solicitar un alquiler: antes la regla exigía que el alquiler no hubiera empezado (starts_at > now),
--    así que en publicaciones ya vigentes salía "violates row-level security policy".
--    Ahora basta con que siga vigente (ends_at > now) y que no haya un acuerdo ya cerrado.
create or replace function public.resource_post_closed(p_post uuid) returns boolean
language sql security definer stable set search_path = '' as $$
  select exists (select 1 from public.resource_responses r where r.post_id = p_post and r.status in ('accepted', 'delivered'))
$$;
revoke all on function public.resource_post_closed(uuid) from public, anon;
grant execute on function public.resource_post_closed(uuid) to authenticated;

drop policy if exists resource_response_insert on public.resource_responses;
create policy resource_response_insert on public.resource_responses for insert to authenticated
with check (
  user_id = auth.uid() and status = 'pending'
  and exists (select 1 from public.resource_posts p where p.id = post_id and p.owner_id <> auth.uid() and p.ends_at > now())
  and not public.resource_post_closed(post_id)
);
