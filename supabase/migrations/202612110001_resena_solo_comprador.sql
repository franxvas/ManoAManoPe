-- Reseñas en un solo sentido: solo quien compró o recibió el servicio (buyer) califica a quien vendió
-- o prestó el servicio (seller). El vendedor ya no puede calificar al comprador.
-- La regla vive en el servidor: aunque alguien llame a la función directamente, se rechaza.
-- Las reseñas que ya existen no se tocan.

-- Defensa en el insert: aunque se saltaran las funciones, el trigger exige comprador -> vendedor.
create or replace function public.guard_completed_review() returns trigger
language plpgsql security definer set search_path = '' as $$
declare d public.deals;
begin
  select * into d from public.deals where id = new.deal_id for update;
  if not found or auth.uid() is null or d.status <> 'completed' or auth.uid() not in (d.buyer_id, d.seller_id) then
    raise exception 'La reseña requiere una operación completada entre sus participantes';
  end if;
  if new.reviewer_id <> auth.uid() or new.reviewer_id <> d.buyer_id or new.reviewed_id <> d.seller_id then
    raise exception 'Solo quien compró o recibió el servicio puede calificar a quien vendió o prestó el servicio';
  end if;
  return new;
end $$;

create or replace function public.complete_deal_and_review(p_conversation_id uuid, p_rating smallint, p_comment text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare d public.deals; review_id uuid;
begin
  select * into d from public.deals where conversation_id = p_conversation_id for update;
  if not found or auth.uid() is null or auth.uid() not in (d.buyer_id, d.seller_id) or d.status <> 'completed' then
    raise exception 'Solo se puede reseñar una operación completada';
  end if;
  if auth.uid() <> d.buyer_id then
    raise exception 'Solo quien compró o recibió el servicio puede calificar a quien vendió o prestó el servicio';
  end if;
  if p_rating is null or p_rating not between 1 and 5 or char_length(coalesce(p_comment, '')) > 1000 then
    raise exception 'Reseña inválida';
  end if;
  insert into public.reviews (deal_id, reviewer_id, reviewed_id, rating, comment)
  values (d.id, auth.uid(), d.seller_id, p_rating, nullif(trim(p_comment), ''))
  returning id into review_id;
  return review_id;
end $$;

-- La app usa can_review para decidir si muestra la pantalla de calificar.
create or replace function public.get_review_context(p_conversation_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare d public.deals;
begin
  select * into d from public.deals where conversation_id = p_conversation_id;
  if not found or auth.uid() is null or auth.uid() not in (d.buyer_id, d.seller_id) then
    raise exception 'Operación no disponible';
  end if;
  return jsonb_build_object(
    'completed', d.status = 'completed',
    'can_review', auth.uid() = d.buyer_id,
    'reviewed', exists (select 1 from public.reviews r where r.deal_id = d.id and r.reviewer_id = auth.uid()));
end $$;
