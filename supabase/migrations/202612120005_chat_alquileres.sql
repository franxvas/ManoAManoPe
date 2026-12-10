-- Permite que un chat pertenezca a un alquiler (resource_posts) en vez de a una publicación (listings).
alter table public.conversations alter column listing_id drop not null;
alter table public.conversations add column if not exists resource_post_id uuid references public.resource_posts(id) on delete cascade;
alter table public.conversations add constraint conversations_one_target check ((listing_id is null) <> (resource_post_id is null));
create unique index if not exists conversations_resource_unique on public.conversations (resource_post_id, buyer_id, seller_id) where resource_post_id is not null;

create or replace function public.open_or_create_resource_conversation(p_post_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_post public.resource_posts; v_id uuid;
begin
  if auth.uid() is null then raise exception 'authentication required'; end if;
  select * into v_post from public.resource_posts where id = p_post_id and ends_at > now();
  if not found or v_post.owner_id = auth.uid() then raise exception 'invalid post'; end if;
  select id into v_id from public.conversations where resource_post_id = v_post.id and buyer_id = auth.uid() and seller_id = v_post.owner_id;
  if v_id is null then
    insert into public.conversations (resource_post_id, buyer_id, seller_id) values (v_post.id, auth.uid(), v_post.owner_id) returning id into v_id;
  end if;
  return v_id;
end $$;
revoke all on function public.open_or_create_resource_conversation(uuid) from public, anon;
grant execute on function public.open_or_create_resource_conversation(uuid) to authenticated;
