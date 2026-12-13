create table public.asa_ritual_heals (
  id uuid primary key,
  mission_id uuid not null references public.missions(id) on delete cascade,
  target_id uuid not null references public.characters(id) on delete cascade,
  caster_id uuid not null references public.characters(id) on delete cascade,
  amount integer not null check(amount between 4 and 63),
  applied_at timestamptz
);
create index asa_ritual_heals_pending on public.asa_ritual_heals(target_id) where applied_at is null;
alter table public.asa_ritual_heals enable row level security;
revoke all on public.asa_ritual_heals from public,anon,authenticated;
grant select on public.asa_ritual_heals to authenticated;
create policy ritual_heals_target on public.asa_ritual_heals for select to authenticated
  using (exists (select 1 from public.characters c where c.id=target_id and c.mission_id=asa_ritual_heals.mission_id and c.owner_id=(select auth.uid())));

create function public.asa_queue_ritual_heal(p_id uuid,p_mission_id uuid,p_caster_id uuid,p_target_id uuid,p_form text,p_dice integer)
returns void language plpgsql security definer set search_path='' as $$
declare dice integer;
begin
  dice:=case p_form when 'basico' then 3 when 'discente' then 5 when 'verdadeiro' then 7 end;
  if dice is null or p_dice is null or p_dice not between dice and dice*8
    or not public.asa_can_access_mission(p_mission_id)
    or not exists (select 1 from public.characters c where c.id=p_caster_id and c.mission_id=p_mission_id and c.owner_id=(select auth.uid()))
    or not exists (
      select 1 from public.asa_combat_log l
      where l.mission_id=p_mission_id and l.author_id=(select auth.uid())
        and l.created_at>now()-interval '10 minutes'
        and l.acao like 'Conjurou Cicatrização ('||upper(p_form)||') em %'
        and strpos(l.acao, '[cura:'||p_id::text||':'||p_target_id::text||':'||p_dice::text||']')>0
    )
    or not exists (
      select 1 from public.characters c join public.asa_character_introductions i on i.character_id=c.id and i.mission_id=c.mission_id
      where c.id=p_target_id and c.mission_id=p_mission_id and i.revealed
    ) then raise exception 'invalid ritual healing target or result' using errcode='42501'; end if;
  insert into public.asa_ritual_heals(id,mission_id,target_id,caster_id,amount)
  values (p_id,p_mission_id,p_target_id,p_caster_id,p_dice+dice) on conflict do nothing;
end;
$$;

create function public.asa_pending_ritual_heal(p_character_id uuid)
returns boolean language sql stable security definer set search_path='' as $$
  select exists (
    select 1 from public.asa_ritual_heals h join public.characters c
      on c.id=h.target_id and c.mission_id=h.mission_id
    where c.id=p_character_id and c.owner_id=(select auth.uid()) and h.applied_at is null
  )
$$;

create function public.asa_campaign_spell_targets(p_mission_id uuid)
returns table(id uuid, name text) language sql stable security definer set search_path='' as $$
  select c.id, c.name
  from public.characters c join public.asa_character_introductions i on i.character_id=c.id and i.mission_id=c.mission_id
  where c.mission_id=p_mission_id and c.owner_id<>(select auth.uid()) and i.revealed
    and public.asa_can_access_mission(p_mission_id)
  order by 2, 1
$$;

create function public.asa_apply_ritual_heals(p_character_id uuid,p_revision bigint,p_max_pv integer)
returns public.characters language plpgsql security definer set search_path='' as $$
declare target public.characters; total integer;
begin
  select * into target from public.characters where id=p_character_id and owner_id=(select auth.uid()) for update;
  if not found or p_max_pv is null or p_max_pv not between 1 and 1000
    then raise exception 'invalid character' using errcode='42501'; end if;
  if target.revision is distinct from p_revision then raise exception 'sheet changed' using errcode='40001'; end if;
  with claimed as (
    update public.asa_ritual_heals set applied_at=clock_timestamp()
    where target_id=target.id and mission_id=target.mission_id and applied_at is null returning amount
  ) select sum(amount) into total from claimed;
  if total is null then return null; end if;
  if target.sheet_json#>>'{health,condition}'='dead' then return target; end if;
  update public.characters set sheet_json=jsonb_set(sheet_json,'{pvAtual}',
    to_jsonb(least(p_max_pv, greatest(0,coalesce((sheet_json->>'pvAtual')::integer,p_max_pv))+total))),
    revision=revision+1, updated_at=clock_timestamp() where id=target.id returning * into target;
  return target;
end;
$$;
revoke all on function public.asa_queue_ritual_heal(uuid,uuid,uuid,uuid,text,integer), public.asa_apply_ritual_heals(uuid,bigint,integer), public.asa_pending_ritual_heal(uuid), public.asa_campaign_spell_targets(uuid)
from public,anon;
grant execute on function public.asa_queue_ritual_heal(uuid,uuid,uuid,uuid,text,integer), public.asa_apply_ritual_heals(uuid,bigint,integer), public.asa_pending_ritual_heal(uuid), public.asa_campaign_spell_targets(uuid)
to authenticated;
