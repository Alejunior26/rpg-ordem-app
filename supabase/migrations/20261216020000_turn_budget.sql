create table public.asa_turn_budgets (
  mission_id uuid references public.missions on delete cascade,
  character_id uuid references public.characters on delete cascade,
  encounter timestamptz not null, round_no integer not null,
  revision bigint not null default 0, snapshot jsonb not null default '{}',
  last_ticket uuid, ticket uuid, expires timestamptz, primary key(mission_id,character_id)
);
alter table public.asa_turn_budgets enable row level security;
revoke all on public.asa_turn_budgets from public, anon, authenticated;

create function public.asa_turn_budget(p_mission_id uuid,p_character_id uuid,p_round integer,
  p_reset_at timestamptz,p_op text,p_revision bigint default 0,p_ticket uuid default null,p_state jsonb default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  s public.asa_combat_state;
  b public.asa_turn_budgets;
  actor text:=auth.uid()::text;
  granted uuid;
begin
  if actor is null or public.asa_can_access_mission(p_mission_id) is not true
    or not exists(select 1 from public.characters where id=p_character_id and owner_id=auth.uid() and mission_id=p_mission_id)
    then raise exception 'access denied' using errcode='42501'; end if;
  select * into s from public.asa_combat_state where mission_id=p_mission_id for update;
  if not found or s.rodada is distinct from p_round or s.reset_at is distinct from p_reset_at
    or (p_op <> 'finish' and (s.turn_order->>s.turn_index is distinct from actor or s.turn_done_by ? actor
      or not exists(select 1 from jsonb_array_elements(s.participants) p where p->>'kind'='player'
        and p->>'characterId'=p_character_id::text and p->>'userId'=actor)))
    then raise exception 'invalid turn'; end if;
  select * into b from public.asa_turn_budgets where mission_id=p_mission_id and character_id=p_character_id for update;
  if not found or b.encounter<>s.reset_at or b.round_no<>s.rodada then
    insert into public.asa_turn_budgets(mission_id,character_id,encounter,round_no,snapshot)
      values(p_mission_id,p_character_id,s.reset_at,s.rodada,
        case when b.encounter=s.reset_at then jsonb_strip_nulls(jsonb_build_object('temporalRound',b.snapshot->'temporalRound')) else '{}'::jsonb end)
      on conflict(mission_id,character_id) do update set encounter=excluded.encounter,round_no=excluded.round_no,
        snapshot=excluded.snapshot,revision=0,last_ticket=null,ticket=null,expires=null returning * into b;
  end if;
  if p_op='acquire' and b.revision=p_revision and (b.ticket is null or b.expires<clock_timestamp()) then
    granted:=gen_random_uuid();
    update public.asa_turn_budgets set ticket=granted,expires=clock_timestamp()+interval '90 seconds'
      where mission_id=p_mission_id and character_id=p_character_id;
  elsif p_op='finish' and (p_ticket is null or b.last_ticket is distinct from p_ticket) then
    if p_ticket is null or b.ticket is distinct from p_ticket or b.revision is distinct from p_revision
      or (p_state is not null and (jsonb_typeof(p_state)<>'object' or length(p_state::text)>65536))
      then raise exception 'invalid reservation'; end if;
    update public.asa_turn_budgets set last_ticket=p_ticket,ticket=null,expires=null,snapshot=coalesce(p_state,snapshot),
      revision=revision+case when p_state is null then 0 else 1 end
      where mission_id=p_mission_id and character_id=p_character_id returning * into b;
  end if;
  return jsonb_build_object('state',b.snapshot,'revision',b.revision,'ticket',granted);
end; $$;
revoke all on function public.asa_turn_budget(uuid,uuid,integer,timestamptz,text,bigint,uuid,jsonb) from public,anon;
grant execute on function public.asa_turn_budget(uuid,uuid,integer,timestamptz,text,bigint,uuid,jsonb) to authenticated;
