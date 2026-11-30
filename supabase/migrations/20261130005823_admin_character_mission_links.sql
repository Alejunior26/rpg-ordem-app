create or replace function public.asa_admin_link_character_mission(
  p_character_id uuid,
  p_mission_id uuid,
  p_previous_mission_id uuid
) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  character_row public.characters;
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'admin role required' using errcode = '42501';
  end if;
  if not public.asa_can_access_mission(p_mission_id) then
    raise exception 'mission access denied' using errcode = '42501';
  end if;

  select * into character_row from public.characters where id = p_character_id for update;
  if not found then
    raise exception 'character not found' using errcode = 'P0002';
  end if;
  if character_row.mission_id is distinct from p_mission_id
    and character_row.mission_id is distinct from p_previous_mission_id then
    raise exception 'mission link changed; reload required' using errcode = '40001';
  end if;

  insert into public.asa_mission_members (mission_id, user_id)
    values (p_mission_id, character_row.owner_id) on conflict do nothing;
  -- Linking changes campaign membership, while revision tracks concurrent sheet edits.
  update public.characters
    set mission_id = p_mission_id, updated_at = now()
    where id = p_character_id and mission_id is distinct from p_mission_id;
end;
$$;

revoke all on function public.asa_admin_link_character_mission(uuid, uuid, uuid) from public, anon;
grant execute on function public.asa_admin_link_character_mission(uuid, uuid, uuid) to authenticated;
