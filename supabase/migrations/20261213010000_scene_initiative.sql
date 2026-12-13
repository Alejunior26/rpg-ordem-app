alter table public.asa_combat_state add column initiative_session uuid, add column combat_scene uuid;
alter table public.asa_combat_log add column master_only boolean not null default false;
alter policy combat_log_read on public.asa_combat_log using(public.asa_can_access_mission(mission_id) and (not master_only or public.asa_can_manage_mission(mission_id)));
alter policy combat_read on public.asa_combat_state using(public.asa_can_manage_mission(mission_id));

create function public.asa_player_turns(s public.asa_combat_state) returns public.asa_combat_state
language plpgsql stable security definer set search_path='' as $$
declare ids jsonb; actor text; idx int;
begin
 if s.mission_id is null or public.asa_can_manage_mission(s.mission_id) then return s; end if;
 actor:=s.turn_order->>s.turn_index;
 select coalesce(jsonb_agg(value),'[]') into s.participants from jsonb_array_elements(s.participants)
 where value->>'kind'='player' and value->>'userId' not like '%:%';
 select coalesce(jsonb_agg(value->>'userId'),'[]') into ids from jsonb_array_elements(s.participants);
 select coalesce(jsonb_agg(v order by i),'[]'),count(*) filter(where i<=s.turn_index)
 into s.turn_order,idx from jsonb_array_elements_text(s.turn_order) with ordinality t(v,i) where ids ? v;
 select coalesce(jsonb_agg(value),'[]') into s.turn_done_by from jsonb_array_elements_text(s.turn_done_by) where ids ? value;
 if actor is not null and not (ids ? actor) then
   s.turn_order:=s.turn_order||'["master"]'::jsonb;
   idx:=jsonb_array_length(s.turn_order)-1;
 end if;
 s.turn_index:=idx;
 s.turn_effort:=case when s.turn_effort ? auth.uid()::text then jsonb_build_object(auth.uid()::text,s.turn_effort->auth.uid()::text) else '{}'::jsonb end;
 return s;
end; $$;
revoke all on function public.asa_player_turns(public.asa_combat_state) from public,anon,authenticated;

alter function public.asa_combat_action(uuid,text,jsonb,bigint) rename to asa_combat_internal;
revoke all on function public.asa_combat_internal(uuid,text,jsonb,bigint) from public,anon,authenticated;
create function public.asa_combat_action(p_mission_id uuid,p_event text,p_payload jsonb default '{}',p_expected_version bigint default null)
returns public.asa_combat_state language plpgsql security definer set search_path='' as $$
declare s public.asa_combat_state; sid uuid; roster jsonb; actor text:=auth.uid()::text; manager boolean;
begin
 s:=public.asa_combat_internal(p_mission_id,'READ');
 manager:=public.asa_can_manage_mission(p_mission_id);
 if p_event='READ' then return public.asa_player_turns(s); end if;
 if s.version is distinct from p_expected_version and not (p_event='ROLL_INITIATIVE' and s.initiative_session is not null and s.initiative_session::text is not distinct from p_payload->>'session') then raise exception 'combat changed' using errcode='40001'; end if;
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
 elsif p_event='ROLL_INITIATIVE' then
   if s.initiative_session is null or s.turn_order<>'[]' or coalesce(p_payload->>'total','') !~ '^-?[0-9]{1,10}$'
   or abs((p_payload->>'total')::numeric)>2147483647 or not exists(select 1 from jsonb_array_elements(s.participants) x
   where x->>'userId'=actor and x->>'characterId'=p_payload->>'characterId' and x->>'initiative' is null) then raise exception 'invalid initiative'; end if;
   update public.asa_combat_state set participants=(select jsonb_agg(case when x->>'userId'=actor then x||jsonb_build_object('initiative',(p_payload->>'total')::int) else x end)
     from jsonb_array_elements(s.participants) x),version=version+1,updated_at=now() where mission_id=p_mission_id returning * into s;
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
revoke all on function public.asa_combat_action(uuid,text,jsonb,bigint) from public,anon;
grant execute on function public.asa_combat_action(uuid,text,jsonb,bigint) to authenticated;

create function public.asa_clear_initiative() returns trigger language plpgsql set search_path='' as $$
begin
 if new.ended_at is distinct from old.ended_at or new.reset_at is distinct from old.reset_at then
   new.initiative_session:=null; new.combat_scene:=null;
 end if;
 return new;
end; $$;
create trigger clear_initiative before update on public.asa_combat_state for each row execute function public.asa_clear_initiative();

-- Keep the original validations and redact combat state in both sheet responses.
do $$
declare f regprocedure; original text; filtered text;
begin
 foreach f in array array[
   'public.asa_spend_turn_pe(uuid,uuid,bigint,bigint,integer,text,boolean,boolean,text)'::regprocedure,
   'public.asa_cast_item_ritual(uuid,text,bigint,bigint,text,text,integer,boolean,integer,text)'::regprocedure
 ] loop
   original:=pg_get_functiondef(f);
   filtered:=replace(replace(original,'to_jsonb(state_row)','to_jsonb(public.asa_player_turns(state_row))'),
     'to_jsonb(combat)','to_jsonb(public.asa_player_turns(combat))');
   if filtered=original then raise exception 'unexpected combat response in %',f; end if;
   execute filtered;
 end loop;
end; $$;
