create or replace function public.asa_save_character(
  p_character_id uuid, p_expected_revision bigint, p_name text, p_sheet jsonb
) returns public.characters
language plpgsql security definer set search_path = '' as $$
declare
  result public.characters;
  slot text;
  details_path text[];
  previous_details jsonb;
  linked_ritual text;
begin
  if auth.uid() is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  if p_name is null or length(btrim(p_name)) not between 1 and 120
    or p_sheet is null or jsonb_typeof(p_sheet) <> 'object' or octet_length(p_sheet::text) > 1000000 then
    raise exception 'invalid character sheet';
  end if;

  select * into result from public.characters
    where id = p_character_id and owner_id = auth.uid() for update;
  if not found then
    raise exception 'character not owned by current user' using errcode = '42501';
  end if;
  if p_expected_revision is null or result.revision <> p_expected_revision then
    raise exception 'sheet conflict: reload required' using errcode = '40001';
  end if;

  foreach slot in array array['0', '1', '2', '3', '4', '5', 'versatility'] loop
    details_path := array['powerDetails', slot];
    previous_details := result.sheet_json #> details_path;
    if previous_details -> 'locked' is distinct from 'true'::jsonb then continue; end if;

    if previous_details is distinct from p_sheet #> details_path
      or result.sheet_json -> 'classe' is distinct from p_sheet -> 'classe'
      or (slot = 'versatility' and (
        result.sheet_json -> 'versatility' is distinct from p_sheet -> 'versatility'
        or (result.sheet_json #>> '{versatility,kind}' = 'trail'
          and result.sheet_json #>> '{versatility,name}' = p_sheet ->> 'trilha'
          and result.sheet_json -> 'trilha' is distinct from p_sheet -> 'trilha')
      ))
      or (slot <> 'versatility' and (
        result.sheet_json #> array['selectedPowers', slot] is distinct from p_sheet #> array['selectedPowers', slot]
        or result.sheet_json #> array['selectedParanormalPowers', slot] is distinct from
          p_sheet #> array['selectedParanormalPowers', slot]
      )) then
      raise exception 'confirmed power slot must be unlocked by campaign management' using errcode = '42501';
    end if;

    linked_ritual := nullif(previous_details ->> 'learnedRitual', '');
    if linked_ritual is not null
      and coalesce((result.sheet_json -> 'rituaisSelecionados') ? linked_ritual, false)
      and not coalesce((p_sheet -> 'rituaisSelecionados') ? linked_ritual, false) then
      raise exception 'confirmed power slot must be unlocked before removing its ritual' using errcode = '42501';
    end if;
  end loop;

  update public.characters
    set name = btrim(p_name), sheet_json = p_sheet, revision = revision + 1, updated_at = now()
    where id = p_character_id returning * into result;
  return result;
end;
$$;

create function public.asa_unlock_character_power(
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
    public.is_admin() or (
      public.is_dm_or_admin() and exists (
        select 1 from public.missions
        where id = result.mission_id and created_by = auth.uid()
      )
    )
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

revoke all on function public.asa_unlock_character_power(uuid, text, bigint) from public, anon, authenticated;
grant execute on function public.asa_unlock_character_power(uuid, text, bigint) to authenticated;

create or replace function public.asa_assign_character_mission(
  p_character_id uuid, p_mission_id uuid, p_expected_revision bigint
) returns public.characters
language plpgsql security definer set search_path = '' as $$
declare
  result public.characters;
begin
  if not public.asa_can_access_mission(p_mission_id) then
    raise exception 'mission access denied' using errcode = '42501';
  end if;

  select * into result from public.characters
    where id = p_character_id and owner_id = auth.uid() for update;
  if not found then
    raise exception 'character not owned by current user' using errcode = '42501';
  end if;
  if p_expected_revision is null or result.revision <> p_expected_revision then
    raise exception 'sheet conflict: reload required' using errcode = '40001';
  end if;

  if not public.is_admin() and result.mission_id is not null
    and result.mission_id is distinct from p_mission_id
    and jsonb_path_exists(result.sheet_json, '$.powerDetails.* ? (@.locked == true)') then
    raise exception 'character mission managed by an administrator while powers are confirmed' using errcode = '42501';
  end if;

  update public.characters
    set mission_id = p_mission_id, revision = revision + 1, updated_at = now()
    where id = p_character_id returning * into result;
  return result;
end;
$$;
