create table public.asa_material_recipients (
  mission_id uuid not null,
  material_id uuid not null,
  user_id uuid not null,
  primary key (mission_id, material_id, user_id),
  foreign key (material_id, mission_id) references public.asa_mission_materials(id, mission_id) on delete cascade,
  foreign key (mission_id, user_id) references public.asa_mission_members(mission_id, user_id) on delete cascade
);
create index asa_material_recipients_member_idx on public.asa_material_recipients(mission_id, user_id);

alter table public.asa_material_recipients enable row level security;
revoke all on public.asa_material_recipients from public, anon, authenticated;
grant select, insert, delete on public.asa_material_recipients to authenticated;

create policy material_recipients_read on public.asa_material_recipients for select to authenticated
  using (user_id = (select auth.uid()) or public.asa_can_manage_library(mission_id));
create policy material_recipients_insert on public.asa_material_recipients for insert to authenticated
  with check (public.asa_can_manage_library(mission_id) and exists (
    select 1 from public.asa_mission_materials m
    where m.id = material_id and m.mission_id = asa_material_recipients.mission_id and not m.gm_only
  ));
create policy material_recipients_delete on public.asa_material_recipients for delete to authenticated
  using (public.asa_can_manage_library(mission_id));

create function public.asa_material_is_delivered(p_mission_id uuid, p_material_id uuid)
returns boolean language sql stable security invoker set search_path = '' as $$
  select exists (
    select 1 from public.asa_material_recipients r
    where r.mission_id = p_mission_id and r.material_id = p_material_id and r.user_id = (select auth.uid())
  );
$$;

alter policy library_material_player on public.asa_mission_materials
  using (not gm_only and public.asa_can_access_mission(mission_id)
    and (released or public.asa_material_is_delivered(mission_id, id)));
alter policy library_files_player on public.asa_mission_material_files
  using (available and exists (
    select 1 from public.asa_mission_materials m
    where m.id = material_id and m.mission_id = asa_mission_material_files.mission_id
      and not m.gm_only and public.asa_can_access_mission(m.mission_id)
      and (m.released or public.asa_material_is_delivered(m.mission_id, m.id))
  ));

-- Apply player visibility even when the account also has master privileges.
create function public.asa_player_materials(p_mission_id uuid)
returns setof public.asa_mission_materials language sql stable security invoker set search_path = '' as $$
  select m.* from public.asa_mission_materials m
  where m.mission_id = p_mission_id and public.asa_can_access_mission(p_mission_id)
    and not m.gm_only and (m.released or public.asa_material_is_delivered(m.mission_id, m.id));
$$;

create function public.asa_material_recipient_options(p_mission_id uuid, p_material_id uuid)
returns table(user_id uuid, label text, delivered boolean)
language sql stable security invoker set search_path = '' as $$
  select member.user_id,
    coalesce(names.label, nullif(profile.nome_personagem, ''), nullif(profile.email, ''), 'Jogador'),
    recipient.user_id is not null
  from public.asa_mission_members member
  join public.asa_mission_materials material on material.mission_id = member.mission_id
    and material.id = p_material_id and not material.gm_only
  left join public.profiles profile on profile.id = member.user_id
  left join lateral (
    select string_agg(distinct c.name, ' / ' order by c.name) as label
    from public.characters c where c.mission_id = member.mission_id and c.owner_id = member.user_id
  ) names on true
  left join public.asa_material_recipients recipient on recipient.mission_id = member.mission_id
    and recipient.material_id = material.id and recipient.user_id = member.user_id
  where member.mission_id = p_mission_id and public.asa_can_manage_library(p_mission_id)
    and (member.role = 'player' or recipient.user_id is not null)
  order by 2, member.user_id;
$$;

revoke all on function public.asa_material_is_delivered(uuid, uuid), public.asa_player_materials(uuid),
  public.asa_material_recipient_options(uuid, uuid) from public, anon;
grant execute on function public.asa_material_is_delivered(uuid, uuid), public.asa_player_materials(uuid),
  public.asa_material_recipient_options(uuid, uuid) to authenticated;
