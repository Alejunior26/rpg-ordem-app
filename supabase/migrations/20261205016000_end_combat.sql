alter table public.asa_combat_state add column ended_at timestamptz;

create function public.asa_end_combat(p_mission_id uuid, p_expected_version bigint)
returns public.asa_combat_state
language plpgsql security definer set search_path = '' as $$
declare
  combat public.asa_combat_state;
  last_round integer;
begin
  if not public.asa_can_manage_mission(p_mission_id)
    or not exists (select 1 from public.missions where id=p_mission_id and combat_turns_enabled)
  then raise exception 'master required for turn-based combat' using errcode='42501'; end if;

  select * into combat from public.asa_combat_state where mission_id=p_mission_id for update;
  if not found or combat.version is distinct from p_expected_version
    then raise exception 'combat changed: refresh and try again' using errcode='40001'; end if;
  if jsonb_array_length(combat.participants)=0 and jsonb_array_length(combat.turn_order)=0 then
    return combat;
  end if;

  last_round := combat.rodada;
  update public.asa_combat_state
  set rodada=1, participants='[]', turn_order='[]', turn_done_by='[]', turn_index=0,
      turn_effort='{}', version=version+1, updated_at=clock_timestamp(), ended_at=clock_timestamp()
  where mission_id=p_mission_id returning * into combat;

  update public.asa_ritual_effects set ended=true
  where mission_id=p_mission_id and not ended and expires_round is not null;

  insert into public.asa_combat_log(mission_id,author_id,personagem,acao,rodada)
  values(p_mission_id,auth.uid(),'SISTEMA A.S.A.','Combate encerrado pelo mestre.',last_round);
  return combat;
end;
$$;

revoke all on function public.asa_end_combat(uuid,bigint) from public,anon;
grant execute on function public.asa_end_combat(uuid,bigint) to authenticated;
