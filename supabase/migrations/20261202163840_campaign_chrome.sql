create function public.asa_manage_character_chrome(
  p_character_id uuid, p_mission_id uuid, p_expected_revision bigint, p_gear jsonb, p_san integer, p_note text
) returns public.characters
language plpgsql security definer set search_path = '' as $$
declare
  result public.characters;
  round_number integer;
begin
  if auth.uid() is null or p_mission_id is null or not public.asa_can_manage_mission(p_mission_id)
    or not public.asa_has_campaign_pack(p_mission_id) then
    raise exception 'chrome management denied' using errcode = '42501';
  end if;
  if p_gear is null or jsonb_typeof(p_gear) <> 'object' or octet_length(p_gear::text) > 12000
    or jsonb_typeof(p_gear -> 'installed') is distinct from 'array'
    or p_san is null or p_san < 0 or length(coalesce(p_note, '')) > 1000 then
    raise exception 'invalid chrome change' using errcode = '22023';
  end if;

  select * into result from public.characters
    where id = p_character_id and mission_id = p_mission_id for update;
  if not found then
    raise exception 'chrome management denied' using errcode = '42501';
  end if;
  if p_expected_revision is null or result.revision <> p_expected_revision then
    raise exception 'sheet conflict: reload required' using errcode = '40001';
  end if;

  update public.characters
    set sheet_json = sheet_json || jsonb_build_object('gear', p_gear, 'sanAtual', p_san),
        revision = revision + 1, updated_at = now()
    where id = p_character_id returning * into result;
  if nullif(btrim(p_note), '') is not null then
    select rodada into round_number from public.asa_combat_state where mission_id = p_mission_id;
    insert into public.asa_combat_log (mission_id, personagem, acao, rodada)
      values (p_mission_id, result.name, p_note, coalesce(round_number, 1));
  end if;
  return result;
end;
$$;

revoke all on function public.asa_manage_character_chrome(uuid, uuid, bigint, jsonb, integer, text) from public, anon;
grant execute on function public.asa_manage_character_chrome(uuid, uuid, bigint, jsonb, integer, text) to authenticated;
