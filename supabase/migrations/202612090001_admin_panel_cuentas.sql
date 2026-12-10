-- Panel de administración, verificación profesional, moderación de denuncias
-- y ciclo de vida de cuentas (suspensión y desactivación por inactividad).
--
-- Principios:
--  * Nada de esto es editable desde la app: todo pasa por funciones SECURITY DEFINER
--    que comprueban is_admin() en el servidor.
--  * Las tablas nuevas no tienen acceso directo (revoke all); la app y el panel usan RPC.
--  * profiles es de lectura pública, por eso el estado de la cuenta y la última actividad
--    viven en tablas privadas aparte.

-- ---------- 1. Administradores ----------
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  handle text not null unique,
  created_at timestamptz not null default now()
);
alter table public.admin_users enable row level security;
revoke all on public.admin_users from public, anon, authenticated;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admin_users where user_id = auth.uid());
$$;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- Registro de acciones de los administradores.
create table if not exists public.admin_audit_log (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid not null references auth.users(id),
  action text not null,
  target_type text not null,
  target_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
alter table public.admin_audit_log enable row level security;
revoke all on public.admin_audit_log from public, anon, authenticated;
create index if not exists admin_audit_log_created_idx on public.admin_audit_log (created_at desc);

create or replace function public.require_admin() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'Acceso solo para administradores' using errcode = '42501';
  end if;
end $$;
revoke all on function public.require_admin() from public, anon, authenticated;

-- ---------- 2. Estado de la cuenta ----------
create table if not exists public.account_status (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  status text not null default 'active' check (status in ('active', 'deactivated', 'suspended')),
  last_active_at timestamptz not null default now(),
  status_reason text,
  -- Motivo clasificado de una suspensión. 'fraude' es definitiva: no se puede apelar desde la app.
  suspension_code text check (suspension_code in ('fraude', 'incumplimiento', 'spam', 'otro')),
  status_changed_at timestamptz not null default now(),
  status_changed_by uuid references auth.users(id)
);
alter table public.account_status enable row level security;
revoke all on public.account_status from public, anon, authenticated;
create index if not exists account_status_inactive_idx on public.account_status (last_active_at) where status = 'active';

-- Cuentas existentes: empiezan activas y con actividad de hoy, para no desactivar a nadie el primer día.
insert into public.account_status (user_id)
select id from public.profiles
on conflict (user_id) do nothing;

create or replace function public.create_account_status() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.account_status (user_id) values (new.id) on conflict (user_id) do nothing;
  return new;
end $$;
drop trigger if exists profiles_create_account_status on public.profiles;
create trigger profiles_create_account_status after insert on public.profiles
  for each row execute function public.create_account_status();
revoke all on function public.create_account_status() from public, anon, authenticated;

-- Sin fila se considera activa.
create or replace function public.account_is_active(p_user_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select status = 'active' from public.account_status where user_id = p_user_id), true);
$$;
revoke all on function public.account_is_active(uuid) from public, anon;
grant execute on function public.account_is_active(uuid) to authenticated;

-- Marca actividad. Solo escribe si pasó más de una hora, para no cargar la base.
-- Una cuenta desactivada o suspendida NO se reactiva por llamarla.
create or replace function public.touch_activity() returns text
language plpgsql security definer set search_path = '' as $$
declare st text;
begin
  if auth.uid() is null then return 'anonymous'; end if;
  update public.account_status set last_active_at = now()
   where user_id = auth.uid() and status = 'active' and last_active_at < now() - interval '1 hour';
  select status into st from public.account_status where user_id = auth.uid();
  return coalesce(st, 'active');
end $$;
revoke all on function public.touch_activity() from public, anon;
grant execute on function public.touch_activity() to authenticated;

-- La persona reactiva su cuenta desactivada por inactividad. Una suspensión solo la levanta un admin.
create or replace function public.reactivate_my_account() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare s public.account_status;
begin
  if auth.uid() is null then raise exception 'Inicia sesión'; end if;
  select * into s from public.account_status where user_id = auth.uid() for update;
  if not found or s.status = 'active' then return jsonb_build_object('status', 'active'); end if;
  if s.status = 'suspended' then
    raise exception 'Tu cuenta está suspendida. Solo el equipo de soporte puede reactivarla.';
  end if;
  update public.account_status
     set status = 'active', last_active_at = now(), status_reason = null, suspension_code = null,
         status_changed_at = now(), status_changed_by = null
   where user_id = auth.uid();
  return jsonb_build_object('status', 'active');
end $$;
revoke all on function public.reactivate_my_account() from public, anon;
grant execute on function public.reactivate_my_account() to authenticated;

-- Desactiva cuentas sin actividad en 90 días. No toca sus publicaciones. Los admin quedan fuera.
create or replace function public.deactivate_inactive_accounts() returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  with moved as (
    update public.account_status a
       set status = 'deactivated', status_reason = 'Inactividad de 90 días', suspension_code = null,
           status_changed_at = now(), status_changed_by = null
     where a.status = 'active'
       and a.last_active_at < now() - interval '90 days'
       and not exists (select 1 from public.admin_users u where u.user_id = a.user_id)
    returning a.user_id
  ), notified as (
    insert into public.notifications (user_id, type, title, body, data)
    select user_id, 'account', 'Cuenta desactivada por inactividad',
           'No usaste la app en 3 meses. Inicia sesión y reactiva tu cuenta cuando quieras volver.', '{}'::jsonb
      from moved
    returning 1
  )
  select count(*) into n from moved;
  return n;
end $$;
revoke all on function public.deactivate_inactive_accounts() from public, anon, authenticated;

-- Programación diaria (03:00 UTC). Si pg_cron no está habilitado, la migración sigue y
-- hay que programarla desde Database > Extensions.
do $$
begin
  create extension if not exists pg_cron with schema pg_catalog;
  perform cron.unschedule(jobid) from cron.job where jobname = 'deactivate-inactive-accounts';
  perform cron.schedule('deactivate-inactive-accounts', '0 3 * * *', 'select public.deactivate_inactive_accounts()');
exception when others then
  raise notice 'pg_cron no disponible (%): programa public.deactivate_inactive_accounts() manualmente', sqlerrm;
end $$;

-- Una cuenta desactivada o suspendida no puede crear ni modificar contenido.
-- Políticas RESTRICTIVE: se suman a las existentes sin reemplazarlas.
drop policy if exists "active accounts only" on public.listings;
create policy "active accounts only" on public.listings as restrictive for insert
  with check (public.account_is_active(auth.uid()));
drop policy if exists "active accounts only update" on public.listings;
create policy "active accounts only update" on public.listings as restrictive for update
  using (public.account_is_active(auth.uid())) with check (public.account_is_active(auth.uid()));
drop policy if exists "active accounts only" on public.messages;
create policy "active accounts only" on public.messages as restrictive for insert
  with check (public.account_is_active(auth.uid()));
drop policy if exists "active accounts only" on public.offers;
create policy "active accounts only" on public.offers as restrictive for insert
  with check (public.account_is_active(auth.uid()));
drop policy if exists "active accounts only" on public.reviews;
create policy "active accounts only" on public.reviews as restrictive for insert
  with check (public.account_is_active(auth.uid()));
drop policy if exists "active accounts only" on public.favorites;
create policy "active accounts only" on public.favorites as restrictive for insert
  with check (public.account_is_active(auth.uid()));

-- ---------- 3. Verificación profesional y de negocio ----------
alter table public.profiles
  add column if not exists professional_verified boolean not null default false,
  add column if not exists professional_verified_at timestamptz,
  add column if not exists business_verified boolean not null default false,
  add column if not exists business_verified_at timestamptz;
-- profiles solo permite actualizar las columnas listadas en grant update: estas no están, así que
-- la persona no puede marcarse verificada desde la app.

create table if not exists public.verification_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('professional', 'business')),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  message text check (char_length(message) <= 500),
  reject_reason text,
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.verification_requests enable row level security;
revoke all on public.verification_requests from public, anon, authenticated;
create unique index if not exists verification_one_pending_idx
  on public.verification_requests (user_id, kind) where status = 'pending';
create index if not exists verification_status_idx on public.verification_requests (status, created_at);

create table if not exists public.verification_documents (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.verification_requests(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  doc_type text not null check (doc_type in ('cv', 'certificate', 'ruc', 'license', 'other')),
  storage_path text not null unique,
  file_name text not null check (char_length(file_name) <= 200),
  created_at timestamptz not null default now()
);
alter table public.verification_documents enable row level security;
revoke all on public.verification_documents from public, anon, authenticated;

-- Bucket privado: solo el dueño de la carpeta y los administradores leen.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('verification-docs', 'verification-docs', false, 10485760,
        array['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
drop policy if exists verification_docs_read on storage.objects;
create policy verification_docs_read on storage.objects for select to authenticated
  using (bucket_id = 'verification-docs' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
drop policy if exists verification_docs_insert on storage.objects;
create policy verification_docs_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'verification-docs' and (storage.foldername(name))[1] = auth.uid()::text
              and public.account_is_active(auth.uid()));
drop policy if exists verification_docs_delete on storage.objects;
create policy verification_docs_delete on storage.objects for delete to authenticated
  using (bucket_id = 'verification-docs' and (storage.foldername(name))[1] = auth.uid()::text);

-- La persona envía su solicitud con los documentos que ya subió a su carpeta.
-- p_documents: [{"path": "<uid>/<archivo>", "type": "cv", "name": "mi-cv.pdf"}]
create or replace function public.submit_verification_request(p_kind text, p_message text, p_documents jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); rid uuid; d jsonb; path text;
begin
  if uid is null then raise exception 'Inicia sesión'; end if;
  if not public.account_is_active(uid) then raise exception 'Tu cuenta no está activa'; end if;
  if p_kind not in ('professional', 'business') then raise exception 'Tipo de verificación no válido'; end if;
  if p_documents is null or jsonb_typeof(p_documents) <> 'array' or jsonb_array_length(p_documents) not between 1 and 8 then
    raise exception 'Adjunta entre 1 y 8 documentos';
  end if;
  -- El CV y los certificados son solo para quienes ofrecen servicios.
  if p_kind = 'professional' and not exists (select 1 from public.listings where owner_id = uid and type = 'service') then
    raise exception 'La verificación profesional es para quienes ofrecen servicios. Publica un servicio primero.';
  end if;
  if p_kind = 'professional' and not exists (select 1 from jsonb_array_elements(p_documents) x where x ->> 'type' in ('cv', 'certificate')) then
    raise exception 'Adjunta al menos tu CV o un certificado';
  end if;
  if p_kind = 'business' and exists (select 1 from jsonb_array_elements(p_documents) x where x ->> 'type' = 'cv') then
    raise exception 'El CV solo se usa en la verificación profesional';
  end if;
  if exists (select 1 from public.verification_requests where user_id = uid and kind = p_kind and status = 'pending') then
    raise exception 'Ya tienes una solicitud pendiente';
  end if;
  for d in select value from jsonb_array_elements(p_documents) loop
    path := d ->> 'path';
    if path is null or path not like uid::text || '/%' or path like '%..%'
       or coalesce(d ->> 'type', '') not in ('cv', 'certificate', 'ruc', 'license', 'other')
       or not exists (select 1 from storage.objects where bucket_id = 'verification-docs' and name = path) then
      raise exception 'Documento no autorizado o no disponible';
    end if;
  end loop;
  insert into public.verification_requests (user_id, kind, message) values (uid, p_kind, nullif(trim(p_message), ''))
    returning id into rid;
  insert into public.verification_documents (request_id, user_id, doc_type, storage_path, file_name)
  select rid, uid, x ->> 'type', x ->> 'path', left(coalesce(nullif(x ->> 'name', ''), 'documento'), 200)
    from jsonb_array_elements(p_documents) x;
  return rid;
end $$;
revoke all on function public.submit_verification_request(text, text, jsonb) from public, anon;
grant execute on function public.submit_verification_request(text, text, jsonb) to authenticated;

-- Estado de mis solicitudes (sin documentos).
create or replace function public.my_verification_requests() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'kind', r.kind, 'status', r.status,
           'reject_reason', r.reject_reason, 'created_at', r.created_at, 'reviewed_at', r.reviewed_at)
           order by r.created_at desc), '[]'::jsonb)
    from public.verification_requests r where r.user_id = auth.uid();
$$;
revoke all on function public.my_verification_requests() from public, anon;
grant execute on function public.my_verification_requests() to authenticated;

-- ---------- 4. Moderación de denuncias ----------
alter table public.listing_reports
  add column if not exists status text not null default 'open' check (status in ('open', 'upheld', 'dismissed')),
  add column if not exists reviewed_by uuid references auth.users(id),
  add column if not exists reviewed_at timestamptz,
  add column if not exists resolution_note text;
create index if not exists listing_reports_status_idx on public.listing_reports (status, created_at);

-- ---------- 5. Funciones del panel (todas exigen is_admin) ----------
create or replace function public.admin_log(p_action text, p_type text, p_target text, p_details jsonb default '{}')
returns void language sql security definer set search_path = '' as $$
  insert into public.admin_audit_log (admin_id, action, target_type, target_id, details)
  values (auth.uid(), p_action, p_type, p_target, coalesce(p_details, '{}'::jsonb));
$$;
revoke all on function public.admin_log(text, text, text, jsonb) from public, anon, authenticated;

create or replace function public.admin_dashboard() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.require_admin();
  return jsonb_build_object(
    'pending_verifications', (select count(*) from public.verification_requests where status = 'pending'),
    'open_reports', (select count(distinct listing_id) from public.listing_reports where status = 'open'),
    'open_user_reports', (select count(distinct reported_id) from public.user_reports where status = 'open'),
    'pending_appeals', (select count(*) from public.account_appeals where status = 'pending'),
    'suspended_users', (select count(*) from public.account_status where status = 'suspended'),
    'deactivated_users', (select count(*) from public.account_status where status = 'deactivated'),
    'total_users', (select count(*) from public.profiles));
end $$;

create or replace function public.admin_list_verifications(p_status text default 'pending') returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.require_admin();
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', r.id, 'kind', r.kind, 'status', r.status, 'message', r.message, 'reject_reason', r.reject_reason,
      'created_at', r.created_at, 'reviewed_at', r.reviewed_at,
      'user_id', r.user_id, 'display_name', p.display_name, 'username', p.username, 'email', u.email,
      'identity_verified', p.verified,
      'documents', (select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'type', d.doc_type, 'name', d.file_name,
                       'path', d.storage_path) order by d.created_at), '[]'::jsonb)
                      from public.verification_documents d where d.request_id = r.id))
      order by r.created_at)
    from public.verification_requests r
    join public.profiles p on p.id = r.user_id
    join auth.users u on u.id = r.user_id
    where p_status is null or r.status = p_status), '[]'::jsonb);
end $$;

create or replace function public.admin_review_verification(p_id uuid, p_approve boolean, p_reason text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare r public.verification_requests;
begin
  perform public.require_admin();
  select * into r from public.verification_requests where id = p_id for update;
  if not found then raise exception 'Solicitud no encontrada'; end if;
  if r.status <> 'pending' then raise exception 'La solicitud ya fue revisada'; end if;
  if not p_approve and length(trim(coalesce(p_reason, ''))) < 5 then
    raise exception 'Indica el motivo del rechazo';
  end if;
  update public.verification_requests
     set status = case when p_approve then 'approved' else 'rejected' end,
         reject_reason = case when p_approve then null else trim(p_reason) end,
         reviewed_by = auth.uid(), reviewed_at = now()
   where id = p_id;
  if p_approve then
    if r.kind = 'professional' then
      update public.profiles set professional_verified = true, professional_verified_at = now() where id = r.user_id;
    else
      update public.profiles set business_verified = true, business_verified_at = now() where id = r.user_id;
    end if;
  end if;
  insert into public.notifications (user_id, type, title, body, data)
  values (r.user_id, 'verification',
          case when p_approve then 'Verificación aprobada' else 'Verificación rechazada' end,
          case when p_approve then 'Tu perfil ahora tiene la insignia de verificación.'
               else 'Tu solicitud no fue aprobada: ' || trim(p_reason) end,
          jsonb_build_object('request_id', p_id));
  perform public.admin_log(case when p_approve then 'verification_approved' else 'verification_rejected' end,
                           'verification_request', p_id::text,
                           jsonb_build_object('user_id', r.user_id, 'kind', r.kind, 'reason', p_reason));
end $$;

create or replace function public.admin_list_reports(p_status text default 'open') returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.require_admin();
  return coalesce((
    select jsonb_agg(row_to_json(t)::jsonb order by t.last_report desc) from (
      select l.id as listing_id, l.title, l.type, l.status as listing_status, l.owner_id,
             o.display_name as owner_name, o.username as owner_username,
             count(*)::int as reports, max(rp.created_at) as last_report,
             jsonb_agg(jsonb_build_object('reason', rp.reason, 'details', rp.details,
                       'reporter', rpp.display_name, 'at', rp.created_at, 'status', rp.status)
                       order by rp.created_at) as items
        from public.listing_reports rp
        join public.listings l on l.id = rp.listing_id
        join public.profiles o on o.id = l.owner_id
        join public.profiles rpp on rpp.id = rp.reporter_id
       where p_status is null or rp.status = p_status
       group by l.id, o.display_name, o.username) t), '[]'::jsonb);
end $$;

-- p_action: 'dismiss' (denuncia infundada), 'restore' (infundada y se republica), 'pause' (fundada, se pausa).
create or replace function public.admin_resolve_report(p_listing_id uuid, p_action text, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare l public.listings;
begin
  perform public.require_admin();
  if p_action not in ('dismiss', 'restore', 'pause') then raise exception 'Acción no válida'; end if;
  select * into l from public.listings where id = p_listing_id for update;
  if not found then raise exception 'Publicación no encontrada'; end if;
  update public.listing_reports
     set status = case when p_action = 'pause' then 'upheld' else 'dismissed' end,
         reviewed_by = auth.uid(), reviewed_at = now(), resolution_note = nullif(trim(p_note), '')
   where listing_id = p_listing_id and status = 'open';
  if p_action = 'pause' and l.status = 'published' then
    update public.listings set status = 'paused' where id = p_listing_id;
  elsif p_action = 'restore' and l.status = 'paused' then
    update public.listings set status = 'published' where id = p_listing_id;
  end if;
  insert into public.notifications (user_id, type, title, body, data)
  values (l.owner_id, 'report',
          case p_action when 'pause' then 'Publicación pausada tras revisión'
                        else 'Revisamos las denuncias de tu publicación' end,
          case p_action when 'pause' then 'Tu publicación "' || l.title || '" incumple las normas y sigue pausada.'
                        when 'restore' then 'Tu publicación "' || l.title || '" fue revisada y vuelve a estar visible.'
                        else 'Tu publicación "' || l.title || '" fue revisada y las denuncias se descartaron.' end,
          jsonb_build_object('listing_id', l.id));
  perform public.admin_log('report_' || p_action, 'listing', p_listing_id::text, jsonb_build_object('note', p_note));
end $$;

create or replace function public.admin_list_users(p_search text default null, p_status text default null,
                                                    p_limit integer default 50, p_offset integer default 0)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare q text := nullif(trim(coalesce(p_search, '')), '');
begin
  perform public.require_admin();
  return coalesce((
    select jsonb_agg(row_to_json(t)::jsonb) from (
      select p.id, p.display_name, p.username, u.email, p.verified, p.professional_verified, p.business_verified,
             coalesce(a.status, 'active') as status, a.status_reason, a.suspension_code, a.last_active_at, p.created_at,
             exists (select 1 from public.admin_users x where x.user_id = p.id) as is_admin
        from public.profiles p
        join auth.users u on u.id = p.id
        left join public.account_status a on a.user_id = p.id
       where (p_status is null or coalesce(a.status, 'active') = p_status)
         and (q is null or p.display_name ilike '%' || q || '%' or p.username ilike '%' || q || '%' or u.email ilike '%' || q || '%')
       order by p.created_at desc
       limit least(greatest(p_limit, 1), 200) offset greatest(p_offset, 0)) t), '[]'::jsonb);
end $$;

-- p_status: 'suspended' (exige motivo y código), 'active' (levanta suspensión o desactivación), 'deactivated'.
-- p_code: 'fraude' (definitiva, sin apelación), 'incumplimiento', 'spam', 'otro'.
create or replace function public.admin_set_account_status(p_user_id uuid, p_status text, p_reason text default null,
                                                           p_code text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare paused integer := 0;
begin
  perform public.require_admin();
  if p_status not in ('active', 'suspended', 'deactivated') then raise exception 'Estado no válido'; end if;
  if p_user_id = auth.uid() then raise exception 'No puedes cambiar el estado de tu propia cuenta'; end if;
  if exists (select 1 from public.admin_users where user_id = p_user_id) then
    raise exception 'No se puede cambiar el estado de otro administrador';
  end if;
  if not exists (select 1 from public.profiles where id = p_user_id) then raise exception 'Usuario no encontrado'; end if;
  if p_status = 'suspended' then
    if length(trim(coalesce(p_reason, ''))) < 5 then raise exception 'Indica el motivo de la suspensión'; end if;
    if p_code is null or p_code not in ('fraude', 'incumplimiento', 'spam', 'otro') then
      raise exception 'Elige el tipo de suspensión';
    end if;
  end if;
  insert into public.account_status (user_id, status, status_reason, suspension_code, status_changed_at, status_changed_by, last_active_at)
  values (p_user_id, p_status, nullif(trim(p_reason), ''), case when p_status = 'suspended' then p_code end, now(), auth.uid(), now())
  on conflict (user_id) do update
     set status = excluded.status, status_reason = excluded.status_reason, suspension_code = excluded.suspension_code,
         status_changed_at = now(), status_changed_by = auth.uid(),
         last_active_at = case when excluded.status = 'active' then now() else public.account_status.last_active_at end;
  -- Una suspensión por moderación sí oculta lo publicado; la desactivación por inactividad no.
  if p_status = 'suspended' then
    update public.listings set status = 'paused' where owner_id = p_user_id and status = 'published';
    get diagnostics paused = row_count;
  end if;
  insert into public.notifications (user_id, type, title, body, data)
  values (p_user_id, 'account',
          case p_status when 'suspended' then 'Cuenta suspendida'
                        when 'active' then 'Cuenta reactivada' else 'Cuenta desactivada' end,
          case p_status when 'suspended' then 'Tu cuenta fue suspendida: ' || trim(p_reason)
                        when 'active' then 'Un administrador reactivó tu cuenta.'
                        else 'Tu cuenta fue desactivada. Inicia sesión para reactivarla.' end,
          '{}'::jsonb);
  perform public.admin_log('account_' || p_status, 'user', p_user_id::text,
                           jsonb_build_object('reason', p_reason, 'code', p_code, 'listings_paused', paused));
end $$;

create or replace function public.admin_list_audit(p_limit integer default 100) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.require_admin();
  return coalesce((
    select jsonb_agg(row_to_json(t)::jsonb) from (
      select g.id, g.action, g.target_type, g.target_id, g.details, g.created_at,
             coalesce(a.handle, g.admin_id::text) as admin
        from public.admin_audit_log g left join public.admin_users a on a.user_id = g.admin_id
       order by g.created_at desc limit least(greatest(p_limit, 1), 500)) t), '[]'::jsonb);
end $$;

-- ---------- 6. Denuncias a personas ----------
create table if not exists public.user_reports (
  id uuid primary key default gen_random_uuid(),
  reported_id uuid not null references public.profiles(id) on delete cascade,
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  reason text not null check (reason in ('estafa', 'suplantacion', 'acoso', 'ofensivo', 'spam', 'otro')),
  details text check (char_length(details) <= 500),
  status text not null default 'open' check (status in ('open', 'upheld', 'dismissed')),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  resolution_note text,
  created_at timestamptz not null default now(),
  check (reported_id <> reporter_id)
);
alter table public.user_reports enable row level security;
revoke all on public.user_reports from public, anon, authenticated;
-- Una denuncia abierta por pareja; si se resuelve, se puede volver a denunciar por hechos nuevos.
create unique index if not exists user_reports_one_open_idx on public.user_reports (reported_id, reporter_id) where status = 'open';
create index if not exists user_reports_status_idx on public.user_reports (status, created_at);

create or replace function public.report_user(p_user_id uuid, p_reason text, p_details text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Inicia sesión para denunciar'; end if;
  if not public.account_is_active(uid) then raise exception 'Tu cuenta no está activa'; end if;
  if p_user_id = uid then raise exception 'No puedes denunciarte a ti mismo'; end if;
  if not exists (select 1 from public.profiles where id = p_user_id) then raise exception 'Perfil no disponible'; end if;
  if exists (select 1 from public.admin_users where user_id = p_user_id) then
    raise exception 'No se puede denunciar a una cuenta del equipo. Escribe a soporte.';
  end if;
  if p_reason not in ('estafa', 'suplantacion', 'acoso', 'ofensivo', 'spam', 'otro') then raise exception 'Motivo no válido'; end if;
  -- Freno al abuso: máximo 10 denuncias a personas por día.
  if (select count(*) from public.user_reports where reporter_id = uid and created_at > now() - interval '1 day') >= 10 then
    raise exception 'Alcanzaste el límite de denuncias de hoy';
  end if;
  begin
    insert into public.user_reports (reported_id, reporter_id, reason, details)
    values (p_user_id, uid, p_reason, nullif(trim(p_details), ''));
  exception when unique_violation then
    raise exception 'Ya denunciaste a esta persona y seguimos revisándolo';
  end;
end $$;
revoke all on function public.report_user(uuid, text, text) from public, anon;
grant execute on function public.report_user(uuid, text, text) to authenticated;

create or replace function public.admin_list_user_reports(p_status text default 'open') returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.require_admin();
  return coalesce((
    select jsonb_agg(row_to_json(t)::jsonb order by t.last_report desc) from (
      select p.id as user_id, p.display_name, p.username, u.email,
             coalesce(a.status, 'active') as account_status,
             exists (select 1 from public.admin_users x where x.user_id = p.id) as is_admin,
             (select count(*)::int from public.listings l where l.owner_id = p.id and l.status = 'published') as published_listings,
             count(*)::int as reports, max(r.created_at) as last_report,
             jsonb_agg(jsonb_build_object('reason', r.reason, 'details', r.details, 'reporter', rp.display_name,
                       'at', r.created_at, 'status', r.status) order by r.created_at) as items
        from public.user_reports r
        join public.profiles p on p.id = r.reported_id
        join public.profiles rp on rp.id = r.reporter_id
        join auth.users u on u.id = p.id
        left join public.account_status a on a.user_id = p.id
       where p_status is null or r.status = p_status
       group by p.id, p.display_name, p.username, u.email, a.status) t), '[]'::jsonb);
end $$;

-- p_action: 'dismiss' (infundada) o 'suspend' (fundada: suspende la cuenta, exige tipo y motivo).
create or replace function public.admin_resolve_user_report(p_user_id uuid, p_action text, p_code text default null,
                                                            p_reason text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_admin();
  if p_action not in ('dismiss', 'suspend') then raise exception 'Acción no válida'; end if;
  if not exists (select 1 from public.user_reports where reported_id = p_user_id and status = 'open') then
    raise exception 'No hay denuncias abiertas para esta persona';
  end if;
  -- Primero se suspende (valida motivo y tipo); si falla, las denuncias siguen abiertas.
  if p_action = 'suspend' then
    perform public.admin_set_account_status(p_user_id, 'suspended', p_reason, p_code);
  end if;
  update public.user_reports
     set status = case when p_action = 'suspend' then 'upheld' else 'dismissed' end,
         reviewed_by = auth.uid(), reviewed_at = now(), resolution_note = nullif(trim(p_reason), '')
   where reported_id = p_user_id and status = 'open';
  perform public.admin_log('user_report_' || p_action, 'user', p_user_id::text,
                           jsonb_build_object('code', p_code, 'reason', p_reason));
end $$;

-- ---------- 7. Apelaciones ----------
create table if not exists public.account_appeals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  message text not null check (char_length(message) between 20 and 1000),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected')),
  response text,
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.account_appeals enable row level security;
revoke all on public.account_appeals from public, anon, authenticated;
create unique index if not exists account_appeals_one_pending_idx on public.account_appeals (user_id) where status = 'pending';

-- Estado de la propia cuenta, para que la app decida qué pantalla mostrar.
create or replace function public.my_account_status() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare s public.account_status; ap public.account_appeals; tries integer;
begin
  if auth.uid() is null then raise exception 'Inicia sesión'; end if;
  select * into s from public.account_status where user_id = auth.uid();
  if not found then return jsonb_build_object('status', 'active'); end if;
  select * into ap from public.account_appeals where user_id = auth.uid() order by created_at desc limit 1;
  select count(*) into tries from public.account_appeals where user_id = auth.uid() and created_at >= s.status_changed_at;
  return jsonb_build_object(
    'status', s.status, 'reason', s.status_reason, 'code', s.suspension_code,
    'changed_at', s.status_changed_at, 'last_active_at', s.last_active_at,
    -- Se puede apelar una suspensión que no sea por fraude, sin apelación pendiente y hasta 2 veces por suspensión.
    'can_appeal', s.status = 'suspended' and s.suspension_code is distinct from 'fraude' and tries < 2
                  and coalesce(ap.status, '') <> 'pending',
    'appeal_status', case when ap.created_at >= s.status_changed_at then ap.status end,
    'appeal_response', case when ap.created_at >= s.status_changed_at then ap.response end);
end $$;
revoke all on function public.my_account_status() from public, anon;
grant execute on function public.my_account_status() to authenticated;

create or replace function public.submit_appeal(p_message text) returns void
language plpgsql security definer set search_path = '' as $$
declare s public.account_status; tries integer;
begin
  if auth.uid() is null then raise exception 'Inicia sesión'; end if;
  select * into s from public.account_status where user_id = auth.uid() for update;
  if not found or s.status <> 'suspended' then raise exception 'Tu cuenta no está suspendida'; end if;
  if s.suspension_code = 'fraude' then
    raise exception 'Las suspensiones por fraude no se pueden apelar desde la app.';
  end if;
  if length(trim(coalesce(p_message, ''))) < 20 then raise exception 'Cuéntanos tu caso en al menos 20 caracteres'; end if;
  select count(*) into tries from public.account_appeals where user_id = auth.uid() and created_at >= s.status_changed_at;
  if tries >= 2 then raise exception 'Ya usaste tus apelaciones para esta suspensión'; end if;
  begin
    insert into public.account_appeals (user_id, message) values (auth.uid(), trim(p_message));
  exception when unique_violation then
    raise exception 'Ya tienes una apelación en revisión';
  end;
end $$;
revoke all on function public.submit_appeal(text) from public, anon;
grant execute on function public.submit_appeal(text) to authenticated;

create or replace function public.admin_list_appeals(p_status text default 'pending') returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.require_admin();
  return coalesce((
    select jsonb_agg(row_to_json(t)::jsonb order by t.created_at) from (
      select ap.id, ap.message, ap.status, ap.response, ap.created_at, ap.reviewed_at,
             p.id as user_id, p.display_name, p.username, u.email,
             a.status_reason as suspension_reason, a.suspension_code, a.status_changed_at as suspended_at,
             (select count(*)::int from public.user_reports r where r.reported_id = p.id) as total_reports
        from public.account_appeals ap
        join public.profiles p on p.id = ap.user_id
        join auth.users u on u.id = p.id
        left join public.account_status a on a.user_id = p.id
       where p_status is null or ap.status = p_status) t), '[]'::jsonb);
end $$;

create or replace function public.admin_review_appeal(p_id uuid, p_accept boolean, p_response text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare ap public.account_appeals;
begin
  perform public.require_admin();
  select * into ap from public.account_appeals where id = p_id for update;
  if not found then raise exception 'Apelación no encontrada'; end if;
  if ap.status <> 'pending' then raise exception 'La apelación ya fue revisada'; end if;
  if length(trim(coalesce(p_response, ''))) < 5 then raise exception 'Escribe una respuesta para la persona'; end if;
  if p_accept then
    -- Reactivar valida admin, que no sea uno mismo y deja registro.
    perform public.admin_set_account_status(ap.user_id, 'active');
  end if;
  update public.account_appeals
     set status = case when p_accept then 'accepted' else 'rejected' end, response = trim(p_response),
         reviewed_by = auth.uid(), reviewed_at = now()
   where id = p_id;
  insert into public.notifications (user_id, type, title, body, data)
  values (ap.user_id, 'account',
          case when p_accept then 'Apelación aceptada' else 'Apelación rechazada' end,
          trim(p_response), jsonb_build_object('appeal_id', p_id));
  perform public.admin_log(case when p_accept then 'appeal_accepted' else 'appeal_rejected' end, 'user',
                           ap.user_id::text, jsonb_build_object('response', p_response));
end $$;

revoke all on function public.admin_dashboard(), public.admin_list_verifications(text),
  public.admin_review_verification(uuid, boolean, text), public.admin_list_reports(text),
  public.admin_resolve_report(uuid, text, text), public.admin_list_users(text, text, integer, integer),
  public.admin_set_account_status(uuid, text, text, text), public.admin_list_audit(integer),
  public.admin_list_user_reports(text), public.admin_resolve_user_report(uuid, text, text, text),
  public.admin_list_appeals(text), public.admin_review_appeal(uuid, boolean, text) from public, anon;
grant execute on function public.admin_dashboard(), public.admin_list_verifications(text),
  public.admin_review_verification(uuid, boolean, text), public.admin_list_reports(text),
  public.admin_resolve_report(uuid, text, text), public.admin_list_users(text, text, integer, integer),
  public.admin_set_account_status(uuid, text, text, text), public.admin_list_audit(integer),
  public.admin_list_user_reports(text), public.admin_resolve_user_report(uuid, text, text, text),
  public.admin_list_appeals(text), public.admin_review_appeal(uuid, boolean, text) to authenticated;
