create table public.asa_tabletop_monsters (
  token_id uuid primary key references public.asa_tabletop_tokens(id) on delete cascade,
  sheet jsonb not null check(jsonb_typeof(sheet) = 'object'
    and length(coalesce(sheet->>'id', '')) between 1 and 200
    and length(coalesce(sheet->>'name', '')) between 1 and 200
    and octet_length(sheet::text) <= 131072),
  hp integer check(hp >= 0),
  movement numeric check(movement >= 0 and movement <= 2147483647),
  revision bigint not null default 0 check(revision >= 0)
);

alter table public.asa_tabletop_monsters enable row level security;
revoke all on public.asa_tabletop_monsters from public, anon, authenticated;
grant select, insert, update (hp, movement, revision) on public.asa_tabletop_monsters to authenticated;

create policy tabletop_monsters_manager on public.asa_tabletop_monsters for all to authenticated
  using (exists (
    select 1 from public.asa_tabletop_tokens token
    where token.id=token_id and not token.deleted and token.kind='enemy'
      and public.asa_can_manage_mission(token.mission_id)
  ))
  with check (exists (
    select 1 from public.asa_tabletop_tokens token
    where token.id=token_id and not token.deleted and token.kind='enemy'
      and public.asa_can_manage_mission(token.mission_id)
  ));

create or replace function public.asa_combat_action(p_mission_id uuid,p_event text,p_payload jsonb default '{}',p_expected_version bigint default null)
returns public.asa_combat_state language plpgsql security definer set search_path = '' as $$
declare s public.asa_combat_state; manager boolean; actor text; participant jsonb; next_order jsonb; actor_name text; initiative jsonb; next_round boolean; begin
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
    if actor=auth.uid()::text or (manager and p_payload->>'kind'='player') then
      select name into actor_name from public.characters where id=(p_payload->>'characterId')::uuid
        and owner_id::text=actor and mission_id=p_mission_id;
      if not found then raise exception 'select your character for this mission' using errcode='42501'; end if;
      participant:=jsonb_build_object('userId',actor,'nome',actor_name,'kind','player','characterId',p_payload->>'characterId');
    elsif p_payload ? 'tokenId' then
      if not manager or actor is distinct from ('monster:' || (p_payload->>'tokenId')) then
        raise exception 'manager and matching token required' using errcode='42501';
      end if;
      select jsonb_build_object('userId',actor,'nome',token.name,'kind','monster','tokenId',token.id)
        into participant
        from public.asa_tabletop_tokens token join public.asa_tabletop_monsters monster on monster.token_id=token.id
        where token.id=(p_payload->>'tokenId')::uuid and token.mission_id=p_mission_id
          and not token.deleted and token.kind='enemy';
      if not found then raise exception 'linked enemy token required' using errcode='42501'; end if;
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
    if p_payload ? 'initiative' then
      initiative:=p_payload->'initiative';
      if jsonb_typeof(initiative)<>'object' then raise exception 'invalid initiative'; end if;
      if (select count(*) from jsonb_object_keys(initiative))<>jsonb_array_length(next_order)
        or exists(select 1 from jsonb_array_elements_text(next_order) id
          where jsonb_typeof(initiative->id) is distinct from 'number'
            or (initiative->>id) !~ '^-?[0-9]{1,10}$'
            or abs((initiative->>id)::numeric)>2147483647)
        then raise exception 'invalid initiative'; end if;
      if exists (
        select 1 from (
          select score, lag(score) over(order by position) as previous
          from (select (initiative->>id)::integer as score, position
            from jsonb_array_elements_text(next_order) with ordinality as ordered(id, position)) scores
        ) ranked where previous < score
      ) then raise exception 'initiative order must be descending'; end if;
      next_round:=jsonb_array_length(s.turn_order)>0
        and jsonb_array_length(s.turn_done_by)=jsonb_array_length(s.turn_order);
      if not next_round and (jsonb_array_length(s.turn_done_by)>0 or s.turn_effort<>'{}')
        then raise exception 'finish all turns before changing initiative'; end if;
      if next_round then s.rodada:=s.rodada+1; end if;
      select coalesce(jsonb_agg(
        case when initiative ? (item->>'userId') then item || jsonb_build_object('initiative',initiative->(item->>'userId'))
          else item-'initiative' end order by position), '[]'::jsonb)
        into s.participants from jsonb_array_elements(s.participants) with ordinality as p(item,position);
    end if;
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
