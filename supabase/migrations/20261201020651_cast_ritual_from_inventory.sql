create function public.asa_cast_item_ritual(
  p_character_id uuid, p_inventory_id text, p_revision bigint, p_version bigint,
  p_ritual text, p_form text, p_cost integer, p_reaction boolean, p_roll integer, p_action text
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  sheet public.characters;
  combat public.asa_combat_state;
  campaign uuid;
  item jsonb;
  inventory jsonb;
  participant jsonb;
  active_actor text;
  tracked boolean;
  seal_circle integer;
  available integer;
  known boolean;
  spend_result jsonb;
begin
  if auth.uid() is null or p_inventory_id is null or p_ritual is null
    or p_cost is null or p_cost not between 0 and 999 or p_form not in ('basico', 'discente', 'verdadeiro')
    or p_form is null or p_action is null or length(btrim(p_action)) not between 1 and 500 then
    raise exception 'invalid item cast' using errcode = '22023';
  end if;

  select mission_id into campaign from public.characters where id = p_character_id and owner_id = auth.uid();
  if not found then raise exception 'character not owned by current user' using errcode = '42501'; end if;
  tracked := exists(select 1 from public.missions where id = campaign and combat_turns_enabled);
  if campaign is not null then
    if not public.asa_can_access_mission(campaign) then raise exception 'mission access denied' using errcode = '42501'; end if;
    select * into combat from public.asa_combat_state where mission_id = campaign for update;
  end if;
  select * into sheet from public.characters where id = p_character_id and owner_id = auth.uid() for update;
  if not found then raise exception 'character not owned by current user' using errcode = '42501'; end if;
  if sheet.revision is distinct from p_revision or sheet.mission_id is distinct from campaign then
    raise exception 'sheet conflict: reload required' using errcode = '40001';
  end if;

  inventory := coalesce(sheet.sheet_json -> 'inventario', '[]'::jsonb);
  select entry into item from jsonb_array_elements(inventory) entry where entry ->> 'id' = p_inventory_id limit 1;
  if item is null or item ->> 'curseRitual' is distinct from p_ritual then
    raise exception 'item unavailable' using errcode = 'P0001';
  end if;
  seal_circle := substring(item ->> 'nome' from '^Selos Paranormais · ([1-4])º círculo$')::integer;
  if seal_circle is null then
    if not coalesce((item -> 'maldicoes') ? 'Conjuração', false)
      or item -> 'ritualHeld' is distinct from 'true'::jsonb or p_cost = 0 then
      raise exception 'conjuration accessory must be held' using errcode = 'P0001';
    end if;
  else
    known := coalesce((sheet.sheet_json -> 'rituaisSelecionados') ? p_ritual, false);
    if p_ritual in ('Canalizar o Medo','Medo Tangível','Conhecendo o Medo','Presença do Medo','Lâmina do Medo') then
      known := coalesce((sheet.sheet_json ->> 'nex')::integer, 0) >= 99
        and sheet.sheet_json ->> 'classe' = 'Ocultista'
        and sheet.sheet_json ->> 'trilha' = case p_ritual
          when 'Canalizar o Medo' then 'Conduíte' when 'Medo Tangível' then 'Flagelador'
          when 'Conhecendo o Medo' then 'Graduado' when 'Presença do Medo' then 'Intuitivo'
          else 'Lâmina Paranormal' end;
    elsif p_ritual = 'Amaldiçoar Arma' and sheet.sheet_json ->> 'classe' = 'Ocultista' then
      known := known or (
        coalesce((sheet.sheet_json ->> 'nex')::integer, 0) >= 10 and sheet.sheet_json ->> 'trilha' = 'Lâmina Paranormal'
      ) or (
        coalesce((sheet.sheet_json ->> 'nex')::integer, 0) >= 50
        and sheet.sheet_json #>> '{versatility,kind}' = 'trail'
        and sheet.sheet_json #>> '{versatility,name}' = 'Lâmina Paranormal'
      );
    end if;
    if p_ritual = 'Amaldiçoar Arma' then
      known := known and (item ->> 'curseRitualElement') = (sheet.sheet_json #>> '{ritualElements,Amaldiçoar Arma}');
    end if;
    if not coalesce(known, false) and (
      p_form <> 'basico' or coalesce(p_roll, 0) < 20 + (array[1,3,6,10])[seal_circle]
    ) then raise exception 'seal requires a successful occultism test' using errcode = 'P0001'; end if;
    if p_form = 'basico' and p_cost <> 0 then raise exception 'invalid seal cost' using errcode = '22023'; end if;
    select coalesce(jsonb_agg(entry order by position), '[]'::jsonb) into inventory
      from jsonb_array_elements(inventory) with ordinality as elements(entry, position)
      where entry ->> 'id' is distinct from p_inventory_id;
  end if;

  if tracked then
    if combat.version is null or p_version is distinct from combat.version then
      raise exception 'combat changed: refresh and try again' using errcode = '40001';
    end if;
    active_actor := combat.turn_order ->> combat.turn_index;
    if active_actor is null or combat.turn_done_by ? active_actor
      or (active_actor <> auth.uid()::text and (seal_circle is not null or not coalesce(p_reaction, false)))
      or not (combat.turn_order ? auth.uid()::text) then
      raise exception 'there is no eligible turn for this action' using errcode = 'P0001';
    end if;
    select entry into participant from jsonb_array_elements(combat.participants) entry where entry ->> 'userId' = auth.uid()::text;
    if participant is null or (participant ? 'characterId' and participant ->> 'characterId' is distinct from p_character_id::text)
      or (not (participant ? 'characterId') and participant ->> 'nome' is distinct from sheet.name) then
      raise exception 'select the character in this combat' using errcode = '42501';
    end if;
  end if;

  if tracked and p_cost > 0 then
    spend_result := public.asa_spend_turn_pe(campaign, p_character_id, p_version, p_revision,
      p_cost, 'ritual', p_form = 'basico', seal_circle is null and coalesce(p_reaction, false), p_action);
    select * into sheet from public.characters where id = p_character_id;
    if seal_circle is not null then
      update public.characters set sheet_json = jsonb_set(sheet_json, '{inventario}', inventory)
        where id = p_character_id returning * into sheet;
    end if;
  else
    available := coalesce((sheet.sheet_json ->> 'peAtual')::integer, 0);
    if p_cost > available then raise exception 'insufficient effort points' using errcode = 'P0001'; end if;
    update public.characters set sheet_json = sheet_json || jsonb_build_object('peAtual', available - p_cost, 'inventario', inventory),
      revision = revision + 1, updated_at = now() where id = p_character_id returning * into sheet;
    if campaign is not null then
      insert into public.asa_combat_log(mission_id, author_id, personagem, acao, rodada)
        values (campaign, auth.uid(), sheet.name, btrim(p_action) || ' [-' || p_cost || ' PE]', coalesce(combat.rodada, 1));
    end if;
  end if;
  return jsonb_build_object('state', coalesce(spend_result -> 'state', to_jsonb(combat)), 'character', to_jsonb(sheet));
end;
$$;

revoke all on function public.asa_cast_item_ritual(uuid, text, bigint, bigint, text, text, integer, boolean, integer, text) from public, anon, authenticated;
grant execute on function public.asa_cast_item_ritual(uuid, text, bigint, bigint, text, text, integer, boolean, integer, text) to authenticated;
