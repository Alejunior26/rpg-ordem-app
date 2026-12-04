-- A linked sheet can belong to an account that already has campaign access
-- through ownership or site administration, without a membership row.
alter table public.asa_material_recipients
  drop constraint asa_material_recipients_mission_id_user_id_fkey,
  add constraint asa_material_recipients_user_id_fkey foreign key (user_id) references auth.users(id) on delete cascade;

create function public.asa_can_receive_material(p_mission_id uuid, p_user_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select ((select auth.uid()) = p_user_id or public.asa_can_manage_library(p_mission_id)) and (
    exists (
      select 1 from public.asa_mission_members member
      where member.mission_id = p_mission_id and member.user_id = p_user_id
    ) or exists (
      select 1 from public.characters c
      join public.missions mission on mission.id = c.mission_id
      where c.mission_id = p_mission_id and c.owner_id = p_user_id
        and (mission.created_by = p_user_id or exists (
          select 1 from public.profiles profile where profile.id = p_user_id and profile.role = 'admin'
        ))
    )
  );
$$;
revoke all on function public.asa_can_receive_material(uuid, uuid) from public, anon;
grant execute on function public.asa_can_receive_material(uuid, uuid) to authenticated;

alter policy material_recipients_insert on public.asa_material_recipients
  with check (public.asa_can_manage_library(mission_id)
    and public.asa_can_receive_material(mission_id, user_id)
    and exists (
      select 1 from public.asa_mission_materials m
      where m.id = material_id and m.mission_id = asa_material_recipients.mission_id and not m.gm_only
    )
  );

create or replace function public.asa_material_is_delivered(p_mission_id uuid, p_material_id uuid)
returns boolean language sql stable security invoker set search_path = '' as $$
  select public.asa_can_receive_material(p_mission_id, (select auth.uid()))
    and exists (
      select 1 from public.asa_material_recipients r
      where r.mission_id = p_mission_id and r.material_id = p_material_id and r.user_id = (select auth.uid())
    );
$$;

create function public.asa_revoke_departed_material_deliveries()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.asa_material_recipients r
  where r.mission_id = old.mission_id and r.user_id = old.user_id;
  return old;
end;
$$;
revoke all on function public.asa_revoke_departed_material_deliveries() from public, anon, authenticated;
create trigger revoke_departed_material_deliveries
  after delete on public.asa_mission_members for each row
  execute function public.asa_revoke_departed_material_deliveries();

create or replace function public.asa_material_recipient_options(p_mission_id uuid, p_material_id uuid)
returns table(user_id uuid, label text, delivered boolean)
language sql stable security invoker set search_path = '' as $$
  with names as (
    select c.owner_id as user_id, string_agg(distinct c.name, ' / ' order by c.name) as label
    from public.characters c where c.mission_id = p_mission_id
    group by c.owner_id
  ), recipients as (
    select r.user_id from public.asa_material_recipients r
    where r.mission_id = p_mission_id and r.material_id = p_material_id
  ), candidates as (
    select member.user_id from public.asa_mission_members member
    where member.mission_id = p_mission_id and member.role = 'player'
    union select names.user_id from names
    union select recipients.user_id from recipients
  )
  select candidate.user_id,
    coalesce(names.label, nullif(profile.nome_personagem, ''), nullif(profile.email, ''), 'Jogador'),
    recipients.user_id is not null
  from public.asa_mission_materials material
  cross join candidates candidate
  left join names using (user_id)
  left join recipients using (user_id)
  left join public.profiles profile on profile.id = candidate.user_id
  where material.id = p_material_id and material.mission_id = p_mission_id and not material.gm_only
    and public.asa_can_manage_library(p_mission_id)
    and (recipients.user_id is not null or public.asa_can_receive_material(p_mission_id, candidate.user_id))
  order by 2, candidate.user_id;
$$;
