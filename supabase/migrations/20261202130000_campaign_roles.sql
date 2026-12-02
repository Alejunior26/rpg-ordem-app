-- The profile role controls administration of the site. Master access belongs to a mission.
alter table public.asa_mission_members
  add column role text not null default 'player' check (role in ('player', 'dm'));

update public.profiles set role = 'player' where role = 'dm';
alter table public.profiles drop constraint profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('player', 'admin'));

create or replace function public.is_dm_or_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_admin();
$$;

create function public.asa_can_manage_mission(target uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and exists (
    select 1 from public.missions m where m.id = target and (
      public.is_admin() or m.created_by = auth.uid() or exists (
        select 1 from public.asa_mission_members mm
        where mm.mission_id = m.id and mm.user_id = auth.uid() and mm.role = 'dm'
      )
    )
  );
$$;
revoke all on function public.asa_can_manage_mission(uuid) from public, anon;
grant execute on function public.asa_can_manage_mission(uuid) to authenticated;

create or replace function public.asa_can_manage_library(target uuid) returns boolean
language sql stable security invoker set search_path = '' as $$
  select public.asa_can_manage_mission(target);
$$;

create function public.asa_can_manage_mission_member(target uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.asa_mission_members mm
    where mm.user_id = target and public.asa_can_manage_mission(mm.mission_id)
  );
$$;
revoke all on function public.asa_can_manage_mission_member(uuid) from public, anon;
grant execute on function public.asa_can_manage_mission_member(uuid) to authenticated;

alter policy profiles_read on public.profiles
  using (id = (select auth.uid()) or (select public.is_admin()) or public.asa_can_manage_mission_member(id));
alter policy characters_read on public.characters
  using (owner_id = (select auth.uid()) or (select public.is_admin()) or public.asa_can_manage_mission(mission_id));
alter policy members_read on public.asa_mission_members
  using (user_id = (select auth.uid()) or public.asa_can_manage_mission(mission_id));
alter policy missions_create on public.missions
  with check ((select public.is_admin()) and created_by = (select auth.uid()));

create function public.asa_set_mission_role(p_mission_id uuid, p_user_id uuid, p_role text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'admin role required' using errcode = '42501';
  end if;
  if p_role is null or p_role not in ('player', 'dm') then
    raise exception 'invalid mission role' using errcode = '22023';
  end if;
  insert into public.asa_mission_members (mission_id, user_id, role)
    values (p_mission_id, p_user_id, p_role)
    on conflict (mission_id, user_id) do update set role = excluded.role;
end;
$$;
revoke all on function public.asa_set_mission_role(uuid, uuid, text) from public, anon;
grant execute on function public.asa_set_mission_role(uuid, uuid, text) to authenticated;

create or replace function public.asa_can_access_mission(target uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and exists(select 1 from public.missions m where m.id=target and
    (public.is_admin() or m.created_by=auth.uid() or exists(
      select 1 from public.asa_mission_members mm where mm.mission_id=m.id and mm.user_id=auth.uid())));
$$;

create or replace function public.admin_update_profile_role(target_profile_id uuid,next_role text) returns public.profiles
language plpgsql security definer set search_path = '' as $$
declare result public.profiles; begin
  perform pg_advisory_xact_lock(910290001);
  if not public.is_admin() then raise exception 'admin role required' using errcode='42501'; end if;
  if next_role is null or next_role not in ('player','admin') then raise exception 'invalid role'; end if;
  if next_role<>'admin' and exists(select 1 from public.profiles where id=target_profile_id and role='admin')
    and (select count(*) from public.profiles where role='admin')<=1 then raise exception 'cannot remove the last admin'; end if;
  update public.profiles set role=next_role where id=target_profile_id returning * into result;
  if not found then raise exception 'profile not found'; end if;
  return result;
end; $$;

create or replace function public.asa_set_mission_member(p_mission_id uuid,p_user_id uuid,p_allowed boolean) returns void
language plpgsql security definer set search_path = '' as $$ begin
  if not public.is_admin() then raise exception 'manager required' using errcode='42501'; end if;
  if p_allowed then insert into public.asa_mission_members (mission_id, user_id) values(p_mission_id,p_user_id) on conflict do nothing;
  else delete from public.asa_mission_members where mission_id=p_mission_id and user_id=p_user_id; end if;
end; $$;

create or replace function public.asa_tabletop_validate() returns trigger language plpgsql security invoker set search_path='' as $$
declare s public.asa_tabletop_scenes; f jsonb; begin
  if tg_op='UPDATE' then
    if new.mission_id is distinct from old.mission_id then raise exception 'mission is immutable' using errcode='42501'; end if;
    new.version:=old.version+1;
  else new.version:=0; end if;
  new.updated_at:=clock_timestamp();
  if tg_table_name='asa_tabletop_tokens' then
    select * into s from public.asa_tabletop_scenes where id=new.scene_id and mission_id=new.mission_id;
    if not found or new.x+new.size>s.columns or new.y+new.size>s.rows then raise exception 'token outside scene'; end if;
    if new.image_path is not null and split_part(new.image_path,'/',1)<>new.mission_id::text then raise exception 'asset outside mission'; end if;
    if auth.uid() is not null and not public.asa_can_manage_mission(new.mission_id) then
      if not s.allow_player_moves or not exists(select 1 from public.asa_tabletop_rooms r where r.mission_id=new.mission_id and r.active_scene_id=new.scene_id) then
        raise exception 'player movement paused' using errcode='42501'; end if;
      if tg_op='UPDATE' and (to_jsonb(new)-array['x','y','version','updated_at']) is distinct from (to_jsonb(old)-array['x','y','version','updated_at']) then
        raise exception 'players can only move their own token' using errcode='42501'; end if;
      if tg_op='INSERT' then
        if new.size<>1 or new.image_path is not null or new.image_url is not null then raise exception 'invalid player token' using errcode='42501'; end if;
        select c.name into new.name from public.characters c where c.id=new.character_id and c.owner_id=auth.uid() and c.mission_id=new.mission_id;
        if not found then raise exception 'own character required' using errcode='42501'; end if;
      end if;
    end if;
  elsif tg_table_name='asa_tabletop_scenes' then
    if new.map_path is not null and split_part(new.map_path,'/',1)<>new.mission_id::text then raise exception 'asset outside mission'; end if;
    for f in select * from jsonb_array_elements(new.fog) loop
      if jsonb_typeof(f)<>'object' or (f->>'x') is null or (f->>'y') is null or (f->>'w') is null or (f->>'h') is null
        or (f->>'x')::integer<0 or (f->>'y')::integer<0 or (f->>'w')::integer<1 or (f->>'h')::integer<1
        or (f->>'x')::integer+(f->>'w')::integer>new.columns or (f->>'y')::integer+(f->>'h')::integer>new.rows then raise exception 'invalid fog area'; end if;
    end loop;
    if exists(select 1 from public.asa_tabletop_tokens t where t.scene_id=new.id and not t.deleted and (t.x+t.size>new.columns or t.y+t.size>new.rows)) then
      raise exception 'grid would strand a token'; end if;
  elsif tg_table_name='asa_tabletop_rooms' and new.active_scene_id is not null then
    if not exists(select 1 from public.asa_tabletop_scenes published_scene where published_scene.id=new.active_scene_id and published_scene.mission_id=new.mission_id and published_scene.published) then
      raise exception 'publish the scene before activating'; end if;
  end if;
  return new;
end; $$;

create or replace function public.asa_tabletop_activate(p_scene_id uuid,p_expected_version bigint default null) returns public.asa_tabletop_rooms
language plpgsql security invoker set search_path='' as $$
declare s public.asa_tabletop_scenes; r public.asa_tabletop_rooms; begin
  if auth.uid() is null then raise exception 'manager required' using errcode='42501'; end if;
  select * into s from public.asa_tabletop_scenes where id=p_scene_id;
  if not found or not public.asa_can_manage_mission(s.mission_id) then raise exception 'scene access denied' using errcode='42501'; end if;
  insert into public.asa_tabletop_rooms(mission_id) values(s.mission_id) on conflict do nothing;
  select * into r from public.asa_tabletop_rooms where mission_id=s.mission_id for update;
  if p_expected_version is not null and p_expected_version<>r.version then raise exception 'table changed' using errcode='40001'; end if;
  update public.asa_tabletop_scenes set published=true where id=s.id;
  update public.asa_tabletop_rooms set active_scene_id=s.id where mission_id=s.mission_id returning * into r;
  return r;
end; $$;

create or replace function public.asa_tabletop_asset_access(object_name text,write_access boolean default false) returns boolean
language plpgsql stable security invoker set search_path='' as $$
declare mid uuid; begin
  if auth.uid() is null then return false; end if;
  begin mid:=split_part(object_name,'/',1)::uuid; exception when invalid_text_representation then return false; end;
  if not public.asa_can_access_mission(mid) then return false; end if;
  if public.asa_can_manage_mission(mid) then return true; end if;
  if write_access then return false; end if;
  return exists(select 1 from public.asa_tabletop_scenes s where s.mission_id=mid and s.map_path=object_name)
    or exists(select 1 from public.asa_tabletop_tokens t where t.mission_id=mid and t.image_path=object_name and not t.deleted);
end; $$;

create or replace function public.asa_tabletop_install_catalog(p_mission_id uuid,p_catalog jsonb,p_replacements jsonb default '[]'::jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare item jsonb; asset_path text; asset_count integer:=0; scene_count integer:=0; token_count integer:=0; affected integer; begin
  if auth.uid() is null or not public.asa_can_manage_mission(p_mission_id) then
    raise exception 'manager required' using errcode='42501'; end if;
  if not public.asa_has_campaign_pack(p_mission_id) then raise exception 'campaign pack not enabled' using errcode='42501'; end if;
  if jsonb_typeof(p_catalog) is distinct from 'array' or jsonb_array_length(p_catalog)>64
    or jsonb_typeof(p_replacements) is distinct from 'array' or jsonb_array_length(p_replacements)>200 then
    raise exception 'invalid catalog'; end if;
  for item in select * from jsonb_array_elements(p_catalog) loop
    if (item->>'id') is null or (item->>'id')!~'^[A-Z0-9_]{1,20}$'
      or (item->>'kind') is null or (item->>'kind') not in ('map','token') then
      raise exception 'invalid catalog item'; end if;
    asset_path:=p_mission_id::text||'/catalog/v6/'||(item->>'id')||'.png';
    insert into public.asa_tabletop_assets(mission_id,name,kind,path)
      values(p_mission_id,item->>'name',item->>'kind',asset_path) on conflict(path) do nothing;
    get diagnostics affected=row_count; asset_count:=asset_count+affected;
    if item->>'kind'='map' then
      insert into public.asa_tabletop_scenes(mission_id,name,map_path,columns,rows,grid_visible,vision_mode,vision_areas,catalog_key,spawn_x,spawn_y)
        values(p_mission_id,(item->>'id')||' · '||(item->>'name'),asset_path,
          (item->>'columns')::integer,(item->>'rows')::integer,false,'rooms',item->'areas','v6/'||(item->>'id'),coalesce((item->>'spawn_x')::integer,0),coalesce((item->>'spawn_y')::integer,0))
        on conflict(mission_id,catalog_key) do nothing;
      get diagnostics affected=row_count; scene_count:=scene_count+affected;
    end if;
  end loop;
  for item in select * from jsonb_array_elements(p_replacements) loop
    if not exists(select 1 from public.asa_tabletop_assets a where a.mission_id=p_mission_id
      and a.kind='token' and a.path=item->>'old') or not exists(
      select 1 from public.asa_tabletop_assets a where a.mission_id=p_mission_id and a.kind='token'
      and a.path=item->>'new' and a.path like p_mission_id::text||'/catalog/v6/%') then
      raise exception 'asset outside mission' using errcode='42501'; end if;
    update public.asa_tabletop_tokens set image_path=item->>'new',image_url=null
      where mission_id=p_mission_id and image_path=item->>'old' and not deleted;
    get diagnostics affected=row_count; token_count:=token_count+affected;
  end loop;
  return jsonb_build_object('assets',asset_count,'scenes',scene_count,'tokens',token_count);
end; $$;

create or replace function public.asa_combat_action(p_mission_id uuid,p_event text,p_payload jsonb default '{}',p_expected_version bigint default null)
returns public.asa_combat_state language plpgsql security definer set search_path = '' as $$
declare s public.asa_combat_state; manager boolean; actor text; participant jsonb; next_order jsonb; actor_name text; begin
  if not public.asa_can_access_mission(p_mission_id) then raise exception 'mission access denied' using errcode='42501'; end if;
  if p_payload is null or jsonb_typeof(p_payload)<>'object' then raise exception 'invalid payload'; end if;
  insert into public.asa_combat_state(mission_id) values(p_mission_id) on conflict do nothing;
  select * into s from public.asa_combat_state where mission_id=p_mission_id for update;
  if p_event='READ' then return s; end if;
  if not exists(select 1 from public.missions where id=p_mission_id and combat_turns_enabled) then
    raise exception 'combat turns disabled for this mission' using errcode='42501';
  end if;
  if p_expected_version is null or p_expected_version<>s.version then raise exception 'combat changed: refresh and try again' using errcode='40001'; end if;
  manager:=public.asa_can_manage_mission(p_mission_id);
  if p_event='JOIN' then
    actor:=p_payload->>'userId';
    if actor=auth.uid()::text then
      select name into actor_name from public.characters where id=(p_payload->>'characterId')::uuid
        and owner_id=auth.uid() and mission_id=p_mission_id;
      if not found then raise exception 'select your character for this mission' using errcode='42501'; end if;
      participant:=jsonb_build_object('userId',actor,'nome',actor_name,'kind','player','characterId',p_payload->>'characterId');
    else
      if not manager or actor is null or actor not similar to '(npc|monster):%' then raise exception 'cannot join for another user' using errcode='42501'; end if;
      if length(coalesce(p_payload->>'nome','')) not between 1 and 200 then raise exception 'invalid participant name'; end if;
      participant:=p_payload;
    end if;
    if not exists(select 1 from jsonb_array_elements(s.participants) x where x->>'userId'=actor) then
      if jsonb_array_length(s.participants)>=100 then raise exception 'participant limit reached'; end if;
      s.participants:=s.participants||jsonb_build_array(participant);
    end if;
  elsif p_event='SET_ORDER' then
    if not manager then raise exception 'manager required' using errcode='42501'; end if;
    next_order:=p_payload->'order';
    if next_order is null or jsonb_typeof(next_order)<>'array' then raise exception 'invalid order'; end if;
    if jsonb_array_length(next_order)=0 or jsonb_array_length(next_order)>100
      or (select count(distinct x) from jsonb_array_elements_text(next_order) x)<>jsonb_array_length(next_order)
      or exists(select 1 from jsonb_array_elements_text(next_order) a where not exists(
        select 1 from jsonb_array_elements(s.participants) b where b->>'userId'=a)) then raise exception 'invalid order'; end if;
    s.turn_effort:='{}'; s.turn_order:=next_order; s.turn_done_by:='[]'; s.turn_index:=0;
  elsif p_event='TURN_DONE' then
    actor:=p_payload->>'userId';
    if actor is null or (not manager and actor<>auth.uid()::text) then raise exception 'cannot finish another turn' using errcode='42501'; end if;
    if (p_payload->>'round')::integer is distinct from s.rodada then raise exception 'round changed' using errcode='40001'; end if;
    if s.turn_order->>s.turn_index is distinct from actor or s.turn_done_by ? actor then raise exception 'not current turn'; end if;
    s.turn_effort:='{}'; s.turn_done_by:=s.turn_done_by||jsonb_build_array(actor);
    s.turn_index:=least(s.turn_index+1,greatest(jsonb_array_length(s.turn_order)-1,0));
  elsif p_event='ROUND_RESET' then
    if not manager then raise exception 'manager required' using errcode='42501'; end if;
    if jsonb_array_length(s.turn_order)=0 or exists(select 1 from jsonb_array_elements_text(s.turn_order) a where not s.turn_done_by ? a)
      then raise exception 'finish all turns before advancing'; end if;
    s.turn_effort:='{}'; s.rodada:=s.rodada+1; s.turn_index:=0; s.turn_done_by:='[]';
  elsif p_event='RESET' then
    if not manager then raise exception 'manager required' using errcode='42501'; end if;
    s.turn_effort:='{}'; s.rodada:=1; s.participants:='[]'; s.turn_order:='[]'; s.turn_done_by:='[]'; s.turn_index:=0; s.reset_at:=clock_timestamp();
  else raise exception 'unsupported combat event'; end if;
  update public.asa_combat_state set rodada=s.rodada,participants=s.participants,turn_order=s.turn_order,
    turn_done_by=s.turn_done_by,turn_index=s.turn_index,reset_at=s.reset_at,turn_effort=s.turn_effort,version=version+1,updated_at=clock_timestamp()
    where mission_id=p_mission_id returning * into s;
  return s;
end; $$;

create or replace function public.asa_unlock_character_power(
  p_character_id uuid, p_slot text, p_expected_revision bigint
) returns public.characters
language plpgsql security definer set search_path = '' as $$
declare
  result public.characters;
  lock_path text[];
begin
  if auth.uid() is null or p_slot is null or p_slot not in ('0', '1', '2', '3', '4', '5', 'versatility') then
    raise exception 'power unlock denied' using errcode = '42501';
  end if;

  select * into result from public.characters where id = p_character_id for update;
  if not found or not (
    public.is_admin() or public.asa_can_manage_mission(result.mission_id)
  ) then
    raise exception 'power unlock denied' using errcode = '42501';
  end if;
  if p_expected_revision is null or result.revision <> p_expected_revision then
    raise exception 'sheet conflict: reload required' using errcode = '40001';
  end if;

  lock_path := array['powerDetails', p_slot, 'locked'];
  if result.sheet_json #> lock_path is distinct from 'true'::jsonb then return result; end if;

  update public.characters
    set sheet_json = sheet_json #- lock_path, revision = revision + 1, updated_at = now()
    where id = p_character_id returning * into result;
  return result;
end;
$$;

alter policy tabletop_scenes_read on public.asa_tabletop_scenes
  using(public.asa_can_access_mission(mission_id) and (public.asa_can_manage_mission(mission_id) or published));
alter policy tabletop_scenes_insert on public.asa_tabletop_scenes
  with check(public.asa_can_manage_mission(mission_id) and public.asa_can_access_mission(mission_id));
alter policy tabletop_scenes_update on public.asa_tabletop_scenes
  using(public.asa_can_manage_mission(mission_id) and public.asa_can_access_mission(mission_id))
  with check(public.asa_can_manage_mission(mission_id) and public.asa_can_access_mission(mission_id));
alter policy tabletop_rooms_insert on public.asa_tabletop_rooms
  with check(public.asa_can_manage_mission(mission_id) and public.asa_can_access_mission(mission_id));
alter policy tabletop_rooms_update on public.asa_tabletop_rooms
  using(public.asa_can_manage_mission(mission_id) and public.asa_can_access_mission(mission_id))
  with check(public.asa_can_manage_mission(mission_id) and public.asa_can_access_mission(mission_id));
alter policy tabletop_assets_read on public.asa_tabletop_assets
  using(public.asa_can_access_mission(mission_id) and (public.asa_can_manage_mission(mission_id)
    or exists(select 1 from public.asa_tabletop_scenes s where s.map_path=path)
    or exists(select 1 from public.asa_tabletop_tokens t where t.image_path=path and not t.deleted)));
alter policy tabletop_assets_insert on public.asa_tabletop_assets
  with check(public.asa_can_manage_mission(mission_id) and public.asa_can_access_mission(mission_id) and split_part(path,'/',1)=mission_id::text);
alter policy tabletop_assets_delete on public.asa_tabletop_assets
  using(public.asa_can_manage_mission(mission_id) and public.asa_can_access_mission(mission_id));
alter policy tabletop_tokens_read on public.asa_tabletop_tokens
  using(public.asa_can_access_mission(mission_id) and (public.asa_can_manage_mission(mission_id)
    or (visible and not deleted and (public.asa_tabletop_revealed(scene_id,x,y,size)
      or (owner_id=(select auth.uid()) and public.asa_tabletop_position_allowed(scene_id,x,y,size))))));
alter policy tabletop_tokens_insert on public.asa_tabletop_tokens
  with check(public.asa_can_access_mission(mission_id) and (public.asa_can_manage_mission(mission_id) or (
    kind='player' and owner_id=(select auth.uid()) and visible and not deleted
    and public.asa_tabletop_position_allowed(scene_id,x,y,size)
    and exists(select 1 from public.characters c where c.id=character_id and c.owner_id=(select auth.uid()) and c.mission_id=asa_tabletop_tokens.mission_id)
    and exists(select 1 from public.asa_tabletop_rooms r where r.mission_id=asa_tabletop_tokens.mission_id and r.active_scene_id=scene_id))));
alter policy tabletop_tokens_update on public.asa_tabletop_tokens
  using(public.asa_can_access_mission(mission_id) and (public.asa_can_manage_mission(mission_id) or
    (owner_id=(select auth.uid()) and not deleted and visible and public.asa_tabletop_position_allowed(scene_id,x,y,size))))
  with check(public.asa_can_access_mission(mission_id) and (public.asa_can_manage_mission(mission_id) or
    (owner_id=(select auth.uid()) and not deleted and visible and public.asa_tabletop_position_allowed(scene_id,x,y,size))));
