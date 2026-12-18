create function public.asa_visible_combat_targets(p_mission_id uuid) returns uuid[]
language sql stable security definer set search_path='' as $$
 select array(select distinct t.id from public.asa_combat_state s
 join public.asa_tabletop_rooms r on r.mission_id=s.mission_id and r.active_scene_id=s.combat_scene
 join public.asa_tabletop_tokens t on t.scene_id=r.active_scene_id and t.mission_id=s.mission_id
 cross join lateral jsonb_array_elements(s.participants) p
 where s.mission_id=p_mission_id and public.asa_can_access_mission(s.mission_id)
 and p->>'kind'='monster' and p->>'tokenId'=t.id::text and t.kind='enemy'
 and (s.turn_order='[]'::jsonb or s.turn_order ? (p->>'userId'))
 and t.visible and not t.deleted and public.asa_tabletop_revealed(t.scene_id,t.x,t.y,t.size))
$$;
revoke all on function public.asa_visible_combat_targets(uuid) from public,anon;
grant execute on function public.asa_visible_combat_targets(uuid) to authenticated;

create table public.asa_npc_hits(
 mission_id uuid not null references public.missions(id) on delete cascade,
 encounter uuid not null, round_no int not null, actor uuid not null,
 target_id uuid not null references public.characters(id) on delete cascade,
 amount int not null check(amount between 1 and 9999), applied_at timestamptz,
 primary key(mission_id,encounter,round_no,actor)
);
alter table public.asa_npc_hits enable row level security;
revoke all on public.asa_npc_hits from public,anon,authenticated;
create index asa_hits_pending on public.asa_npc_hits(target_id) where applied_at is null;

create function public.asa_npc_damage(p_mission_id uuid,p_expected_version bigint,p_payload jsonb)
returns public.asa_combat_state language plpgsql security definer set search_path='' as $$
declare s public.asa_combat_state; actor uuid:=(p_payload->>'tokenId')::uuid;
 victim uuid:=(p_payload->>'characterId')::uuid; amount int:=(p_payload->>'amount')::int;
begin
 if public.asa_can_manage_mission(p_mission_id) is not true then raise exception 'access denied' using errcode='42501'; end if;
 select * into s from public.asa_combat_state where mission_id=p_mission_id for update;
 if not found or s.version is distinct from p_expected_version then raise exception 'combat changed' using errcode='40001'; end if;
 if not exists(select 1 from jsonb_array_elements(s.participants) p
 join public.asa_tabletop_tokens t on t.id=actor and t.mission_id=p_mission_id and t.scene_id=s.combat_scene
 join public.asa_tabletop_rooms r on r.active_scene_id=s.combat_scene and r.mission_id=p_mission_id
 where p->>'kind' in ('monster','npc') and p->>'tokenId'=actor::text and not t.deleted and t.kind in ('enemy','npc')
 and p->>'userId'=s.turn_order->>s.turn_index and not(s.turn_done_by ? (p->>'userId')))
 or not exists(select 1 from jsonb_array_elements(s.participants) p
 join public.characters c on c.id=victim and c.mission_id=p_mission_id and c.owner_id::text=p->>'userId'
 join public.asa_tabletop_tokens t on t.character_id=c.id and t.scene_id=s.combat_scene and not t.deleted and t.id::text=p->>'tokenId'
 where p->>'kind'='player' and p->>'characterId'=victim::text and s.turn_order ? (p->>'userId'))
 then raise exception 'invalid turn or target'; end if;
 insert into public.asa_npc_hits(mission_id,encounter,round_no,actor,target_id,amount)
 values(p_mission_id,s.initiative_session,s.rodada,actor,victim,amount);
 update public.asa_combat_state set version=version+1,updated_at=now() where mission_id=p_mission_id returning * into s;
 return s;
end; $$;
revoke all on function public.asa_npc_damage(uuid,bigint,jsonb) from public,anon;
grant execute on function public.asa_npc_damage(uuid,bigint,jsonb) to authenticated;

create or replace function public.asa_pending_ritual_heal(p_character_id uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.characters c where c.id=p_character_id and c.owner_id=auth.uid() and
 (exists(select 1 from public.asa_ritual_heals h where h.target_id=c.id and h.mission_id=c.mission_id and h.applied_at is null)
 or exists(select 1 from public.asa_npc_hits h where h.target_id=c.id and h.mission_id=c.mission_id and h.applied_at is null)))
$$;
create or replace function public.asa_apply_ritual_heals(p_character_id uuid,p_revision bigint,p_max_pv integer)
returns public.characters language plpgsql security definer set search_path='' as $$
declare damage integer; target public.characters; total integer; best integer; hp integer; h jsonb; count_aid integer;
begin
  select * into target from public.characters where id=p_character_id and owner_id=(select auth.uid()) for update;
  if not found or p_max_pv is null or p_max_pv not between 1 and 1000
    then raise exception 'invalid character' using errcode='42501'; end if;
  if target.revision is distinct from p_revision then raise exception 'sheet changed' using errcode='40001'; end if;
  with claimed as (
    update public.asa_ritual_heals set applied_at=clock_timestamp()
    where target_id=target.id and mission_id=target.mission_id and applied_at is null returning amount,aid_test
  ) select sum(amount),max(aid_test) into total,best from claimed;
  with hits as (update public.asa_npc_hits set applied_at=clock_timestamp()
 where target_id=target.id and mission_id=target.mission_id and applied_at is null returning amount)
 select sum(amount) into damage from hits;
 if total is null and damage is null then return null; end if;
 total:=coalesce(total,0);
  if target.sheet_json#>>'{health,condition}'='dead' then return target; end if;
  h:=target.sheet_json->'health';
  hp:=greatest(0,coalesce((target.sheet_json->>'pvAtual')::integer,p_max_pv));
  count_aid:=coalesce((h->>'stabilizations')::int,0);
  if h->>'condition'='dying' and best>=20+5*count_aid then
    hp:=greatest(1,hp);
    target.sheet_json:=jsonb_set(target.sheet_json,'{health}',h||jsonb_build_object('condition','normal','stabilizations',count_aid+1));
  end if;
  hp:=greatest(0,least(p_max_pv,hp+total)-coalesce(damage,0));
  if hp=0 and damage>0 then
    target.sheet_json:=jsonb_set(target.sheet_json,'{health}',coalesce(h,'{}'::jsonb)||jsonb_build_object('condition','dying'));
  end if;
  update public.characters set sheet_json=jsonb_set(target.sheet_json,'{pvAtual}',to_jsonb(hp)),
    revision=revision+1, updated_at=clock_timestamp() where id=target.id returning * into target;
  return target;
end;
$$;
