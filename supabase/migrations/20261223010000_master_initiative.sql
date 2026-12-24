create or replace function public.asa_combat_action(p_mission_id uuid,p_event text,p_payload jsonb default '{}',p_expected_version bigint default null)
returns public.asa_combat_state language plpgsql security definer set search_path='' as $$
declare s public.asa_combat_state; sid uuid; roster jsonb; manager boolean;
begin
 s:=public.asa_combat_internal(p_mission_id,'READ');
 manager:=public.asa_can_manage_mission(p_mission_id);
 if p_event='READ' then return public.asa_player_turns(s); end if;
 -- The master submits all totals together through SET_ORDER. Reject old clients explicitly.
 if p_event='ROLL_INITIATIVE' then raise exception 'manager required: use SET_ORDER' using errcode='42501'; end if;
 if s.version is distinct from p_expected_version then raise exception 'combat changed' using errcode='40001'; end if;
 if not exists(select 1 from public.missions where id=p_mission_id and combat_turns_enabled) then raise exception 'disabled'; end if;
 select active_scene_id into sid from public.asa_tabletop_rooms where mission_id=p_mission_id;
 if p_event='START_SCENE' then
   if manager is not true or sid is null or sid is distinct from (p_payload->>'sceneId')::uuid or s.turn_order<>'[]' then raise exception 'active scene required'; end if;
   select jsonb_agg(jsonb_build_object('userId',case when t.kind='player' then c.owner_id::text else
     (case when t.kind='enemy' then 'monster:' else 'npc:' end)||t.id end,
     'characterId',c.id,'tokenId',t.id,'kind',case when t.kind='enemy' then 'monster' else t.kind end,
     'nome',coalesce(c.name,t.name),'initiative',old.item->'initiative') order by t.id) into roster
   from public.asa_tabletop_tokens t left join public.characters c on t.kind='player' and c.id=t.character_id and c.mission_id=t.mission_id and c.owner_id=t.owner_id
   left join lateral (select item from jsonb_array_elements(s.participants) item where item->>'tokenId'=t.id::text limit 1) old on true
   where t.mission_id=p_mission_id and t.scene_id=sid and not t.deleted and not (coalesce(p_payload->'excluded','[]') ? t.id::text);
   if roster is null then raise exception 'empty scene'; end if;
   if exists(select 1 from jsonb_array_elements(roster) x where x->>'userId' is null) then raise exception 'scene token required'; end if;
   if jsonb_array_length(roster)>100 or jsonb_array_length(roster)<>(select count(distinct x->>'userId') from jsonb_array_elements(roster) x) then raise exception 'duplicate scene owner'; end if;
   update public.asa_combat_state set participants=roster,initiative_session=gen_random_uuid(),combat_scene=sid,version=version+1,updated_at=now()
   where mission_id=p_mission_id returning * into s;
 else
   if p_event='JOIN' and (p_payload->>'userId' like '%:%' or p_payload ? 'tokenId' or s.initiative_session is not null)
     and not exists(select 1 from public.asa_tabletop_tokens t where t.scene_id=sid and t.mission_id=p_mission_id and not t.deleted
      and ((t.kind='enemy' and t.id::text=p_payload->>'tokenId' and p_payload->>'userId'='monster:'||t.id)
        or (t.kind='player' and t.character_id::text=p_payload->>'characterId' and t.owner_id::text=p_payload->>'userId'))) then raise exception 'scene token required'; end if;
   if p_event='SET_ORDER' and sid is not null and s.initiative_session is null and s.turn_order='[]'
     and exists(select 1 from public.asa_tabletop_tokens where scene_id=sid and not deleted and id::text not in
       (select coalesce(p->>'tokenId','') from jsonb_array_elements(s.participants) p))
     then raise exception 'start scene first'; end if;
   if p_event='SET_ORDER' and s.initiative_session is not null and (sid is distinct from s.combat_scene or jsonb_array_length(p_payload->'order')<>jsonb_array_length(s.participants)) then raise exception 'incomplete order'; end if;
   s:=public.asa_combat_internal(p_mission_id,p_event,p_payload,p_expected_version);
 end if;
 return public.asa_player_turns(s);
end; $$;
