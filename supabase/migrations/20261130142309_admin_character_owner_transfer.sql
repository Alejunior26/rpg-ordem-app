create or replace function public.asa_admin_transfer_character(
  p_character_id uuid,
  p_previous_owner_id uuid,
  p_new_owner_id uuid
) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_character public.characters;
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'admin role required' using errcode = '42501';
  end if;

  select * into current_character
    from public.characters
    where id = p_character_id
    for update;
  if not found then
    raise exception 'character not found' using errcode = 'P0002';
  end if;
  if current_character.owner_id = p_new_owner_id then
    return;
  end if;
  if current_character.owner_id is distinct from p_previous_owner_id then
    raise exception 'character owner changed; reload required' using errcode = '40001';
  end if;
  if not exists (select 1 from public.profiles where id = p_new_owner_id) then
    raise exception 'new owner not found' using errcode = 'P0002';
  end if;

  if current_character.mission_id is not null then
    insert into public.asa_mission_members (mission_id, user_id)
      values (current_character.mission_id, p_new_owner_id) on conflict do nothing;

    update public.asa_tabletop_tokens
      set owner_id = p_new_owner_id
      where character_id = current_character.id
        and mission_id = current_character.mission_id
        and owner_id = current_character.owner_id and kind = 'player' and not deleted;
  end if;

  update public.characters
    set owner_id = p_new_owner_id, revision = revision + 1, updated_at = now()
    where id = current_character.id;
end;
$$;

revoke all on function public.asa_admin_transfer_character(uuid, uuid, uuid) from public, anon;
grant execute on function public.asa_admin_transfer_character(uuid, uuid, uuid) to authenticated;
