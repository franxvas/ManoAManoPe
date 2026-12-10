-- Panel de administración: eliminar una cuenta de usuario.
--  * Exige administrador, motivo, y no permite eliminarse a sí mismo ni a otro administrador.
--  * Primero se registra la acción en admin_audit_log (con correo y nombre, porque luego ya no existirán).
--  * Intenta borrar la cuenta de verdad. Lo que cuelga de ella con "on delete cascade" se va con ella
--    (publicaciones, mensajes, guardados, reseñas, denuncias...).
--  * Si la persona tiene tratos, agenda o solicitudes que otras personas necesitan conservar (llaves foráneas
--    sin cascade), no se borra: la cuenta queda ANONIMIZADA (sin nombre, foto, teléfono ni correo, sin poder
--    entrar y con sus publicaciones pausadas). La función devuelve cuál de las dos cosas pasó.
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
  begin
    delete from auth.users where id = p_user_id;
    return jsonb_build_object('result', 'deleted');
  exception when foreign_key_violation then
    update public.listings set status = 'paused' where owner_id = p_user_id and status = 'published';
    update public.profiles
       set display_name = 'Cuenta eliminada', username = null, avatar_url = null, cover_url = null, bio = null,
           phone = null, profession = null, service_area = null, availability = null, verified = false
     where id = p_user_id;
    insert into public.account_status (user_id, status, status_reason, suspension_code, status_changed_at, status_changed_by, last_active_at)
    values (p_user_id, 'deactivated', 'Cuenta eliminada por un administrador', null, now(), auth.uid(), now())
    on conflict (user_id) do update
       set status = 'deactivated', status_reason = 'Cuenta eliminada por un administrador', suspension_code = null,
           status_changed_at = now(), status_changed_by = auth.uid();
    delete from auth.identities where user_id = p_user_id;
    update auth.users
       set email = 'eliminada-' || p_user_id::text || '@eliminada.invalid', phone = null,
           encrypted_password = '', banned_until = 'infinity', raw_user_meta_data = '{}'::jsonb
     where id = p_user_id;
    perform public.admin_log('user_delete_anonymized', 'user', p_user_id::text,
                             jsonb_build_object('reason', trim(p_reason), 'email', v_email, 'name', v_name));
    return jsonb_build_object('result', 'anonymized');
  end;
end $$;
revoke all on function public.admin_delete_user(uuid, text) from public, anon, authenticated;
grant execute on function public.admin_delete_user(uuid, text) to authenticated;
