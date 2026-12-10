-- Segunda parte de moderación y verificación:
--  * Solo las cuentas con identidad verificada (DNI) pueden denunciar a personas o conversaciones.
--  * Denunciar una conversación guarda una copia de los últimos mensajes como evidencia
--    (los admin no tienen acceso general a los mensajes: solo ven lo que la persona denunciante reportó).
--  * Con 5 denuncias abiertas de personas distintas, la cuenta se suspende de forma preventiva
--    (se puede apelar) hasta que un administrador la revise.
--  * Verificación de negocio con RUC: la consulta a SUNAT la hace la Edge Function verify-ruc;
--    aquí se guarda el resultado y se exige un RUC ACTIVO y HABIDO para enviar la solicitud.
--  * El perfil se crea bien también con inicio de sesión de Google (nombre y foto).

-- ---------- 1. Registro de acciones del sistema ----------
alter table public.admin_audit_log alter column admin_id drop not null;

create or replace function public.admin_list_audit(p_limit integer default 100) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.require_admin();
  return coalesce((
    select jsonb_agg(row_to_json(t)::jsonb) from (
      select g.id, g.action, g.target_type, g.target_id, g.details, g.created_at,
             coalesce(a.handle, g.admin_id::text, 'sistema') as admin
        from public.admin_audit_log g left join public.admin_users a on a.user_id = g.admin_id
       order by g.created_at desc limit least(greatest(p_limit, 1), 500)) t), '[]'::jsonb);
end $$;

-- ---------- 2. Tipo de suspensión automática ----------
alter table public.account_status drop constraint if exists account_status_suspension_code_check;
alter table public.account_status add constraint account_status_suspension_code_check
  check (suspension_code in ('fraude', 'incumplimiento', 'spam', 'otro', 'denuncias'));

-- ---------- 3. Denuncias con evidencia de conversación ----------
alter table public.user_reports
  add column if not exists conversation_id uuid references public.conversations(id) on delete set null,
  add column if not exists evidence jsonb;

-- Suspensión preventiva al llegar a 5 denuncias abiertas de personas distintas (últimos 90 días).
create or replace function public.auto_suspend_on_reports(p_user_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare n integer; s text;
begin
  if exists (select 1 from public.admin_users where user_id = p_user_id) then return; end if;
  select count(distinct reporter_id) into n from public.user_reports
   where reported_id = p_user_id and status = 'open' and created_at > now() - interval '90 days';
  if n < 5 then return; end if;
  select status into s from public.account_status where user_id = p_user_id;
  if s = 'suspended' then return; end if;
  insert into public.account_status (user_id, status, status_reason, suspension_code, status_changed_at, status_changed_by, last_active_at)
  values (p_user_id, 'suspended', 'Suspensión preventiva: recibió 5 denuncias de personas verificadas. Un administrador la está revisando.',
          'denuncias', now(), null, now())
  on conflict (user_id) do update
     set status = 'suspended', status_reason = excluded.status_reason, suspension_code = 'denuncias',
         status_changed_at = now(), status_changed_by = null;
  update public.listings set status = 'paused' where owner_id = p_user_id and status = 'published';
  insert into public.notifications (user_id, type, title, body, data)
  values (p_user_id, 'account', 'Cuenta suspendida de forma preventiva',
          'Recibiste varias denuncias y suspendimos tu cuenta mientras un administrador las revisa. Puedes apelar desde la app.', '{}'::jsonb);
  insert into public.admin_audit_log (admin_id, action, target_type, target_id, details)
  values (null, 'account_auto_suspended', 'user', p_user_id::text, jsonb_build_object('open_reports', n));
end $$;
revoke all on function public.auto_suspend_on_reports(uuid) from public, anon, authenticated;

create or replace function public.report_user(p_user_id uuid, p_reason text, p_details text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Inicia sesión para denunciar'; end if;
  if not public.account_is_active(uid) then raise exception 'Tu cuenta no está activa'; end if;
  if not coalesce((select verified from public.profiles where id = uid), false) then
    raise exception 'Solo las cuentas con identidad verificada pueden denunciar. Verifica tu DNI primero.';
  end if;
  if p_user_id = uid then raise exception 'No puedes denunciarte a ti mismo'; end if;
  if not exists (select 1 from public.profiles where id = p_user_id) then raise exception 'Perfil no disponible'; end if;
  if exists (select 1 from public.admin_users where user_id = p_user_id) then
    raise exception 'No se puede denunciar a una cuenta del equipo. Escribe a soporte.';
  end if;
  if p_reason not in ('estafa', 'suplantacion', 'acoso', 'ofensivo', 'spam', 'otro') then raise exception 'Motivo no válido'; end if;
  if (select count(*) from public.user_reports where reporter_id = uid and created_at > now() - interval '1 day') >= 10 then
    raise exception 'Alcanzaste el límite de denuncias de hoy';
  end if;
  begin
    insert into public.user_reports (reported_id, reporter_id, reason, details)
    values (p_user_id, uid, p_reason, nullif(trim(p_details), ''));
  exception when unique_violation then
    raise exception 'Ya denunciaste a esta persona y seguimos revisándolo';
  end;
  perform public.auto_suspend_on_reports(p_user_id);
end $$;

-- Denuncia a la otra persona de una conversación. Guarda los últimos 30 mensajes como evidencia.
create or replace function public.report_conversation(p_conversation_id uuid, p_reason text, p_details text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); c public.conversations; other uuid; ev jsonb;
begin
  if uid is null then raise exception 'Inicia sesión para denunciar'; end if;
  if not public.account_is_active(uid) then raise exception 'Tu cuenta no está activa'; end if;
  if not coalesce((select verified from public.profiles where id = uid), false) then
    raise exception 'Solo las cuentas con identidad verificada pueden denunciar. Verifica tu DNI primero.';
  end if;
  select * into c from public.conversations where id = p_conversation_id;
  if not found or uid not in (c.buyer_id, c.seller_id) then raise exception 'Conversación no disponible'; end if;
  other := case when uid = c.buyer_id then c.seller_id else c.buyer_id end;
  if exists (select 1 from public.admin_users where user_id = other) then
    raise exception 'No se puede denunciar a una cuenta del equipo. Escribe a soporte.';
  end if;
  if p_reason not in ('estafa', 'suplantacion', 'acoso', 'ofensivo', 'spam', 'otro') then raise exception 'Motivo no válido'; end if;
  if (select count(*) from public.user_reports where reporter_id = uid and created_at > now() - interval '1 day') >= 10 then
    raise exception 'Alcanzaste el límite de denuncias de hoy';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('at', m.created_at,
           'from', case when m.sender_id = uid then 'denunciante' else 'denunciado' end,
           'type', m.message_type, 'body', left(m.body, 500)) order by m.created_at), '[]'::jsonb)
    into ev
    from (select created_at, sender_id, message_type, body from public.messages
           where conversation_id = p_conversation_id order by created_at desc limit 30) m;
  begin
    insert into public.user_reports (reported_id, reporter_id, reason, details, conversation_id, evidence)
    values (other, uid, p_reason, nullif(trim(p_details), ''), p_conversation_id, ev);
  exception when unique_violation then
    raise exception 'Ya denunciaste a esta persona y seguimos revisándolo';
  end;
  perform public.auto_suspend_on_reports(other);
end $$;
revoke all on function public.report_conversation(uuid, text, text) from public, anon;
grant execute on function public.report_conversation(uuid, text, text) to authenticated;

create or replace function public.admin_list_user_reports(p_status text default 'open') returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.require_admin();
  return coalesce((
    select jsonb_agg(row_to_json(t)::jsonb order by t.last_report desc) from (
      select p.id as user_id, p.display_name, p.username, u.email,
             coalesce(a.status, 'active') as account_status, a.suspension_code,
             exists (select 1 from public.admin_users x where x.user_id = p.id) as is_admin,
             (select count(*)::int from public.listings l where l.owner_id = p.id and l.status = 'published') as published_listings,
             count(*)::int as reports, max(r.created_at) as last_report,
             jsonb_agg(jsonb_build_object('reason', r.reason, 'details', r.details, 'reporter', rp.display_name,
                       'at', r.created_at, 'status', r.status, 'conversation_id', r.conversation_id,
                       'evidence', r.evidence) order by r.created_at) as items
        from public.user_reports r
        join public.profiles p on p.id = r.reported_id
        join public.profiles rp on rp.id = r.reporter_id
        join auth.users u on u.id = p.id
        left join public.account_status a on a.user_id = p.id
       where p_status is null or r.status = p_status
       group by p.id, p.display_name, p.username, u.email, a.status, a.suspension_code) t), '[]'::jsonb);
end $$;

-- Descartar levanta la suspensión preventiva (la automática). Una suspensión manual se mantiene.
create or replace function public.admin_resolve_user_report(p_user_id uuid, p_action text, p_code text default null,
                                                            p_reason text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare lifted integer := 0;
begin
  perform public.require_admin();
  if p_action not in ('dismiss', 'suspend') then raise exception 'Acción no válida'; end if;
  if not exists (select 1 from public.user_reports where reported_id = p_user_id and status = 'open') then
    raise exception 'No hay denuncias abiertas para esta persona';
  end if;
  if p_action = 'suspend' then
    perform public.admin_set_account_status(p_user_id, 'suspended', p_reason, p_code);
  end if;
  update public.user_reports
     set status = case when p_action = 'suspend' then 'upheld' else 'dismissed' end,
         reviewed_by = auth.uid(), reviewed_at = now(), resolution_note = nullif(trim(p_reason), '')
   where reported_id = p_user_id and status = 'open';
  if p_action = 'dismiss' then
    update public.account_status
       set status = 'active', status_reason = null, suspension_code = null, status_changed_at = now(),
           status_changed_by = auth.uid(), last_active_at = now()
     where user_id = p_user_id and status = 'suspended' and suspension_code = 'denuncias';
    get diagnostics lifted = row_count;
    if lifted > 0 then
      insert into public.notifications (user_id, type, title, body, data)
      values (p_user_id, 'account', 'Cuenta reactivada', 'Revisamos las denuncias y tu cuenta vuelve a estar activa.', '{}'::jsonb);
    end if;
  end if;
  perform public.admin_log('user_report_' || p_action, 'user', p_user_id::text,
                           jsonb_build_object('code', p_code, 'reason', p_reason, 'suspension_lifted', lifted > 0));
end $$;

-- Aceptar una apelación reactiva la cuenta y cierra las denuncias abiertas, para que no la vuelvan a suspender al instante.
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
    perform public.admin_set_account_status(ap.user_id, 'active');
    update public.user_reports
       set status = 'dismissed', reviewed_by = auth.uid(), reviewed_at = now(), resolution_note = 'Apelación aceptada'
     where reported_id = ap.user_id and status = 'open';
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

-- ---------- 4. RUC (SUNAT) ----------
-- El resultado lo escribe la Edge Function verify-ruc con la service role; la app nunca escribe aquí.
-- En un RUC 10 (persona natural) el número contiene el DNI, por eso solo se guarda su hash y una pista.
create table if not exists public.business_ruc (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  ruc_hash text not null,
  ruc_hint text not null,
  razon_social text not null,
  tipo text not null check (tipo in ('persona', 'empresa')),
  estado text not null,
  condicion text not null,
  direccion text,
  -- Solo en RUC 10: el DNI que contiene coincide con el DNI verificado de esta cuenta.
  owner_match boolean not null default false,
  checked_at timestamptz not null default now()
);
alter table public.business_ruc enable row level security;
revoke all on public.business_ruc from public, anon, authenticated;
-- No es único a propósito: el RUC de una empresa es público y alguien podría "ocuparlo" para bloquear al dueño real.
-- Se revisa en el panel: el admin ve si otras cuentas usan el mismo RUC.
create index if not exists business_ruc_hash_idx on public.business_ruc (ruc_hash);

create or replace function public.my_ruc_check() returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when b.user_id is null then null else jsonb_build_object(
    'ruc_hint', b.ruc_hint, 'razon_social', b.razon_social, 'tipo', b.tipo, 'estado', b.estado,
    'condicion', b.condicion, 'direccion', b.direccion, 'owner_match', b.owner_match, 'checked_at', b.checked_at,
    'valid', b.estado = 'ACTIVO' and b.condicion = 'HABIDO') end
  from (select 1) x left join public.business_ruc b on b.user_id = auth.uid();
$$;
revoke all on function public.my_ruc_check() from public, anon;
grant execute on function public.my_ruc_check() to authenticated;

-- Enviar la solicitud de negocio exige un RUC ACTIVO y HABIDO ya validado en SUNAT.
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
  if p_kind = 'professional' and not exists (select 1 from public.listings where owner_id = uid and type = 'service') then
    raise exception 'La verificación profesional es para quienes ofrecen servicios. Publica un servicio primero.';
  end if;
  if p_kind = 'professional' and not exists (select 1 from jsonb_array_elements(p_documents) x where x ->> 'type' in ('cv', 'certificate')) then
    raise exception 'Adjunta al menos tu CV o un certificado';
  end if;
  if p_kind = 'business' and exists (select 1 from jsonb_array_elements(p_documents) x where x ->> 'type' = 'cv') then
    raise exception 'El CV solo se usa en la verificación profesional';
  end if;
  if p_kind = 'business' and not exists (
       select 1 from public.business_ruc where user_id = uid and estado = 'ACTIVO' and condicion = 'HABIDO') then
    raise exception 'Primero valida tu RUC: debe estar ACTIVO y HABIDO en SUNAT.';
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

-- El admin ve junto a cada solicitud lo que respondió SUNAT.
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
      'ruc', case when b.user_id is null then null else jsonb_build_object(
               'hint', b.ruc_hint, 'razon_social', b.razon_social, 'tipo', b.tipo, 'estado', b.estado,
               'condicion', b.condicion, 'direccion', b.direccion, 'owner_match', b.owner_match, 'checked_at', b.checked_at,
               'other_accounts', (select count(*)::int from public.business_ruc o
                                   where o.ruc_hash = b.ruc_hash and o.user_id <> b.user_id)) end,
      'documents', (select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'type', d.doc_type, 'name', d.file_name,
                       'path', d.storage_path) order by d.created_at), '[]'::jsonb)
                      from public.verification_documents d where d.request_id = r.id))
      order by r.created_at)
    from public.verification_requests r
    join public.profiles p on p.id = r.user_id
    join auth.users u on u.id = r.user_id
    left join public.business_ruc b on b.user_id = r.user_id
    where p_status is null or r.status = p_status), '[]'::jsonb);
end $$;

-- ---------- 5. Perfil automático con Google ----------
-- Google entrega full_name / name y avatar_url (o picture) en raw_user_meta_data.
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
declare nm text;
begin
  nm := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
    split_part(new.email, '@', 1));
  if char_length(nm) < 2 then nm := nm || '_'; end if;
  insert into public.profiles (id, display_name, avatar_url)
  values (new.id, left(nm, 100),
          nullif(coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture'), ''));
  return new;
end $$;
