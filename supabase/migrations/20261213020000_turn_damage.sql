create function public.asa_apply_turn_damage(p_mission_id uuid,p_expected_version bigint,p_payload jsonb)
returns public.asa_combat_state language plpgsql security definer set search_path='' as $$
declare
  s public.asa_combat_state;
  actor text:=auth.uid()::text;
  target uuid:=(p_payload->>'tokenId')::uuid;
  amount integer:=(p_payload->>'amount')::integer;
  player_name text;
begin
  if actor is null or public.asa_can_access_mission(p_mission_id) is not true
    or not exists(select 1 from public.missions where id=p_mission_id and combat_turns_enabled)
    then raise exception 'access denied' using errcode='42501'; end if;
  select * into s from public.asa_combat_state where mission_id=p_mission_id for update;
  if not found or s.version is distinct from p_expected_version then raise exception 'combat changed' using errcode='40001'; end if;
  select c.name into player_name from public.characters c join jsonb_array_elements(s.participants) p
    on p->>'characterId'=c.id::text and p->>'userId'=actor and p->>'kind'='player'
    where c.owner_id=auth.uid() and c.mission_id=p_mission_id and c.id::text=p_payload->>'characterId';
  if player_name is null or s.turn_order->>s.turn_index is distinct from actor or s.turn_done_by ? actor
    or amount is null or amount not between 1 and 120000
    or not exists(select 1 from jsonb_array_elements(s.participants) p where p->>'tokenId'=target::text and p->>'kind'='monster')
    then raise exception 'invalid turn' using errcode='42501'; end if;
  perform 1 from public.asa_tabletop_tokens t join public.asa_tabletop_rooms r
    on r.active_scene_id=t.scene_id and r.mission_id=t.mission_id
    where t.id=target and t.mission_id=p_mission_id and t.kind='enemy' and not t.deleted and t.visible
    and public.asa_tabletop_revealed(t.scene_id,t.x,t.y,t.size) for share of t,r;
  if not found then raise exception 'invalid target'; end if;
  update public.asa_tabletop_monsters set hp=greatest(0,hp-amount), revision=revision+1
    where token_id=target and hp>0;
  if not found then raise exception 'invalid target'; end if;
  update public.asa_combat_state set version=version+1,updated_at=now() where mission_id=p_mission_id returning * into s;
  insert into public.asa_combat_log(mission_id,author_id,personagem,acao,rodada)
  values(p_mission_id,auth.uid(),player_name,format('%s aplicou %s de dano em uma ameaça.',
    left(translate(coalesce(p_payload->>'source','Ataque'),'[]',''),80),amount),s.rodada);
  return public.asa_player_turns(s);
end; $$;
revoke all on function public.asa_apply_turn_damage(uuid,bigint,jsonb) from public,anon;
grant execute on function public.asa_apply_turn_damage(uuid,bigint,jsonb) to authenticated;
