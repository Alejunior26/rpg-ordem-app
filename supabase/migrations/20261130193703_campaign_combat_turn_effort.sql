alter table public.missions add column if not exists combat_turns_enabled boolean not null default true;
alter table public.asa_combat_state add column if not exists turn_effort jsonb not null default '{}'::jsonb;

-- The action RPC is kept in sync with the state transitions that clear turn effort.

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
  manager:=public.is_dm_or_admin() or exists(select 1 from public.missions where id=p_mission_id and created_by=auth.uid());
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

revoke all on function public.asa_create_profile() from public,anon,authenticated;
revoke all on function public.handle_new_user() from public,anon,authenticated;

create function public.asa_spend_turn_pe(
  p_mission_id uuid, p_character_id uuid, p_expected_version bigint, p_expected_revision bigint,
  p_cost integer, p_kind text, p_minimum boolean, p_reaction boolean, p_action text
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  state_row public.asa_combat_state;
  sheet_row public.characters;
  actor text := auth.uid()::text;
  current_actor text;
  participant jsonb;
  base_limit integer;
  ritual_limit integer;
  nex integer;
  available integer;
  spent integer;
  other_spent integer;
begin
  if actor is null or not public.asa_can_access_mission(p_mission_id)
    or not exists (select 1 from public.missions where id = p_mission_id and combat_turns_enabled) then
    raise exception 'turn effort is unavailable for this mission' using errcode = '42501';
  end if;
  if p_cost is null or p_cost not between 1 and 999 or p_kind is null or p_kind not in ('ritual', 'ability')
    or p_action is null or length(btrim(p_action)) not between 1 and 500 then
    raise exception 'invalid effort action' using errcode = '22023';
  end if;

  select * into state_row from public.asa_combat_state where mission_id = p_mission_id for update;
  if not found or p_expected_version is distinct from state_row.version then
    raise exception 'combat changed: refresh and try again' using errcode = '40001';
  end if;
  current_actor := state_row.turn_order ->> state_row.turn_index;
  if current_actor is null or state_row.turn_done_by ? current_actor
    or (current_actor <> actor and not coalesce(p_reaction, false))
    or not (state_row.turn_order ? actor) then
    raise exception 'there is no eligible turn for this action' using errcode = 'P0001';
  end if;

  select * into sheet_row from public.characters
    where id = p_character_id and owner_id = auth.uid() and mission_id = p_mission_id for update;
  if not found then raise exception 'character not owned by current user' using errcode = '42501'; end if;
  if sheet_row.revision is distinct from p_expected_revision then
    raise exception 'sheet conflict: reload required' using errcode = '40001';
  end if;
  select entry into participant from jsonb_array_elements(state_row.participants) entry
    where entry ->> 'userId' = actor;
  if participant is null or (participant ? 'characterId' and participant ->> 'characterId' is distinct from p_character_id::text)
    or (not (participant ? 'characterId') and participant ->> 'nome' is distinct from sheet_row.name) then
    raise exception 'select the character in this combat' using errcode = '42501';
  end if;

  nex := coalesce((sheet_row.sheet_json ->> 'nex')::integer, 5);
  base_limit := case when nex = 99 then 20 else greatest(1, nex / 5) end;
  if sheet_row.sheet_json ->> 'origin' = 'Universitário' then base_limit := base_limit + 1; end if;
  ritual_limit := base_limit;
  if nex >= 40 and sheet_row.sheet_json ->> 'classe' = 'Ocultista'
    and sheet_row.sheet_json ->> 'trilha' = 'Intuitivo' then
    ritual_limit := ritual_limit + coalesce((sheet_row.sheet_json #>> '{attrs,PRE}')::integer, 0);
  end if;
  available := coalesce((sheet_row.sheet_json ->> 'peAtual')::integer, 0);
  if p_cost > available then raise exception 'insufficient effort points' using errcode = 'P0001'; end if;

  spent := coalesce((state_row.turn_effort #>> array[actor, 'total'])::integer, 0);
  other_spent := coalesce((state_row.turn_effort #>> array[actor, 'ability'])::integer, 0);
  if p_kind = 'ability' then other_spent := other_spent + p_cost; end if;
  if (spent + p_cost > ritual_limit or other_spent > base_limit)
    and not (spent = 0 and coalesce(p_minimum, false)) then
    raise exception 'turn effort limit exceeded' using errcode = 'P0001';
  end if;

  update public.characters set sheet_json = jsonb_set(sheet_json, '{peAtual}', to_jsonb(available - p_cost)),
    revision = revision + 1, updated_at = now() where id = p_character_id returning * into sheet_row;
  update public.asa_combat_state set
    turn_effort = jsonb_set(turn_effort, array[actor], jsonb_build_object('total', spent + p_cost, 'ability', other_spent)),
    version = version + 1, updated_at = now()
    where mission_id = p_mission_id returning * into state_row;
  insert into public.asa_combat_log(mission_id, author_id, personagem, acao, rodada)
    values (p_mission_id, auth.uid(), sheet_row.name, btrim(p_action) || ' [-' || p_cost || ' PE]', state_row.rodada);
  return jsonb_build_object('state', to_jsonb(state_row), 'character', to_jsonb(sheet_row));
end;
$$;

revoke all on function public.asa_spend_turn_pe(uuid, uuid, bigint, bigint, integer, text, boolean, boolean, text) from public, anon, authenticated;
grant execute on function public.asa_spend_turn_pe(uuid, uuid, bigint, bigint, integer, text, boolean, boolean, text) to authenticated;
