create or replace function public.asa_check_token_turn()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  actor text := auth.uid()::text;
  s public.asa_combat_state;
begin
  if actor is null or public.asa_can_manage_mission(old.mission_id) then return new; end if;
  select cs.* into s from public.asa_combat_state cs
    join public.missions m on m.id=cs.mission_id
    where cs.mission_id=old.mission_id and m.combat_turns_enabled for share of cs;
  if not found or (s.initiative_session is null and s.turn_order='[]') then return new; end if;
  if s.turn_order->>s.turn_index is distinct from actor or s.turn_done_by ? actor
    or (s.combat_scene is not null and s.combat_scene <> old.scene_id)
    or not exists (select 1 from jsonb_array_elements(s.participants) p
      where p->>'userId'=actor and p->>'characterId'=old.character_id::text
        and (p->>'tokenId' is null or p->>'tokenId'=old.id::text)) then
    raise exception 'Aguarde seu turno para mover o token.' using errcode='42501';
  end if;
  return new;
end; $$;
revoke all on function public.asa_check_token_turn() from public;
create trigger asa_check_token_turn before update of x,y on public.asa_tabletop_tokens
  for each row when (old.x is distinct from new.x or old.y is distinct from new.y)
  execute function public.asa_check_token_turn();
