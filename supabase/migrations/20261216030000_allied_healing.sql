alter table public.asa_ritual_heals drop constraint asa_ritual_heals_amount_check,
  add constraint asa_ritual_heals_amount_check check(amount between 0 and 150),
  add column aid_test integer check(aid_test between -50 and 150);

-- Enqueue in the same transaction as the action. No write access to allies' sheets.
create function public.asa_log_recovery() returns trigger language plpgsql security definer set search_path='' as $$
declare m text[]; recipient public.characters; cap integer; aid boolean;
begin
  if new.author_id is not null and new.acao like 'Conjurou Cicatrização (%' and strpos(new.acao,'[group:')>0 then
    m:=regexp_match(new.acao,'\[group:([0-9a-f-]{36}):([0-9a-f-]{36}):([0-9]{1,2}):([0-9a-f,-]+)\]');
    if m is null or m[3]::int not between 4 and 83 or cardinality(string_to_array(m[4],','))>8
      or not public.asa_can_access_mission(new.mission_id)
      or not exists(select 1 from public.characters where id=m[2]::uuid and owner_id=new.author_id and mission_id=new.mission_id)
      then raise exception 'invalid group recovery'; end if;
    insert into public.asa_ritual_heals(id,mission_id,caster_id,target_id,amount)
      select md5(m[1]||c.id::text)::uuid,new.mission_id,m[2]::uuid,c.id,m[3]::int
      from public.asa_ritual_buff_targets(new.mission_id) c
      where c.id=any(string_to_array(m[4],',')::uuid[]) and c.id<>m[2]::uuid
      on conflict do nothing;
    return new;
  end if;
  if new.author_id is null or strpos(new.acao,'[aid:')=0 then return new; end if;
  m:=regexp_match(new.acao,'\[aid:([0-9a-f-]{36}):([0-9a-f-]{36}):([0-9a-f-]{36}):(-?[0-9]{1,3})\]');
  if m is null then raise exception 'invalid recovery'; end if;
  aid:=new.acao like 'Usou Primeiros Socorros.%';
  cap:=case when aid then 150 when new.acao like 'Usou Paramédico.%' then 70
    when new.acao like 'Usou Cicatrizante.%' then 38
    when new.acao like 'Usou Frasco de Lodo.%' then 88
    when new.acao like 'Conjurou Transfusão Vital (BASICO)%' then 50
    when new.acao like 'Conjurou Transfusão Vital (DISCENTE)%' then 70
    when new.acao like 'Conjurou Transfusão Vital (VERDADEIRO)%' then 120 else 0 end;
  if cap=0 or m[4]::int not between (case when aid then -50 else 1 end) and cap
    or not exists(select 1 from public.characters where id=m[2]::uuid and owner_id=new.author_id and mission_id=new.mission_id)
    or not public.asa_can_access_mission(new.mission_id)
    then raise exception 'invalid recovery source'; end if;
  select c.* into recipient from public.characters c join public.asa_ritual_buff_targets(new.mission_id) i on i.id=c.id
    where c.id=m[3]::uuid and c.mission_id=new.mission_id and c.id<>m[2]::uuid;
  if not found or recipient.sheet_json#>>'{health,condition}'='dead' then raise exception 'invalid recovery target'; end if;
  insert into public.asa_ritual_heals(id,mission_id,caster_id,target_id,amount,aid_test)
    values(m[1]::uuid,new.mission_id,m[2]::uuid,recipient.id,case when aid then 0 else m[4]::int end,
      case when aid then m[4]::int end) on conflict do nothing;
  return new;
end; $$;
revoke all on function public.asa_log_recovery() from public,anon,authenticated;
create trigger asa_log_recovery after insert on public.asa_combat_log for each row execute function public.asa_log_recovery();

create or replace function public.asa_apply_ritual_heals(p_character_id uuid,p_revision bigint,p_max_pv integer)
returns public.characters language plpgsql security definer set search_path='' as $$
declare target public.characters; total integer; best integer; hp integer; h jsonb; count_aid integer;
begin
  select * into target from public.characters where id=p_character_id and owner_id=(select auth.uid()) for update;
  if not found or p_max_pv is null or p_max_pv not between 1 and 1000
    then raise exception 'invalid character' using errcode='42501'; end if;
  if target.revision is distinct from p_revision then raise exception 'sheet changed' using errcode='40001'; end if;
  with claimed as (
    update public.asa_ritual_heals set applied_at=clock_timestamp()
    where target_id=target.id and mission_id=target.mission_id and applied_at is null returning amount,aid_test
  ) select sum(amount),max(aid_test) into total,best from claimed;
  if total is null then return null; end if;
  if target.sheet_json#>>'{health,condition}'='dead' then return target; end if;
  h:=target.sheet_json->'health';
  hp:=greatest(0,coalesce((target.sheet_json->>'pvAtual')::integer,p_max_pv));
  count_aid:=coalesce((h->>'stabilizations')::int,0);
  if h->>'condition'='dying' and best>=20+5*count_aid then
    hp:=greatest(1,hp);
    target.sheet_json:=jsonb_set(target.sheet_json,'{health}',h||jsonb_build_object('condition','normal','stabilizations',count_aid+1));
  end if;
  update public.characters set sheet_json=jsonb_set(target.sheet_json,'{pvAtual}',to_jsonb(least(p_max_pv,hp+total))),
    revision=revision+1, updated_at=clock_timestamp() where id=target.id returning * into target;
  return target;
end;
$$;
