create function public.asa_player_document_recipients(p_mission_id uuid, p_material_id uuid)
returns table(user_id uuid, label text, delivered boolean)
language sql stable security definer set search_path = '' as $$
  with members as (
    select member.user_id from public.asa_mission_members member
    where member.mission_id=p_mission_id and member.role='player'
    union
    select c.owner_id from public.characters c join public.missions m on m.id=c.mission_id
    where c.mission_id=p_mission_id and (m.created_by=c.owner_id
      or exists (select 1 from public.asa_mission_members member where member.mission_id=m.id and member.user_id=c.owner_id)
      or exists (select 1 from public.profiles profile where profile.id=c.owner_id and profile.role='admin'))
  )
  select member.user_id,
    coalesce(names.label, 'Jogador '||row_number() over (order by member.user_id)),
    exists (select 1 from public.asa_material_recipients r where r.mission_id=p_mission_id
      and r.material_id=p_material_id and r.user_id=member.user_id)
  from members member
  left join lateral (
    select string_agg(distinct c.name, ' / ' order by c.name) as label
    from public.characters c join public.asa_character_introductions i on i.character_id=c.id and i.mission_id=c.mission_id
    where c.mission_id=p_mission_id and c.owner_id=member.user_id and i.revealed
  ) names on true
  where member.user_id<>(select auth.uid())
    and exists(select 1 from public.asa_player_materials(p_mission_id) material where material.id=p_material_id)
  order by 2,1;
$$;

create function public.asa_player_share_document(p_mission_id uuid, p_material_id uuid, p_user_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.asa_player_document_recipients(p_mission_id,p_material_id) recipient
    where recipient.user_id=p_user_id)
  then raise exception 'document or recipient unavailable' using errcode='42501'; end if;
  insert into public.asa_material_recipients(mission_id,material_id,user_id)
  values(p_mission_id,p_material_id,p_user_id)
  on conflict do nothing;
end;
$$;
revoke all on function public.asa_player_document_recipients(uuid,uuid), public.asa_player_share_document(uuid,uuid,uuid)
from public,anon;
grant execute on function public.asa_player_document_recipients(uuid,uuid), public.asa_player_share_document(uuid,uuid,uuid)
to authenticated;
