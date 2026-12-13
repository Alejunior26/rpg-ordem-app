create table public.asa_ritual_effects (
  log_id bigint not null,
  mission_id uuid not null references public.missions(id) on delete cascade,
  caster_id uuid not null references public.characters(id) on delete cascade,
  target_id uuid not null references public.characters(id) on delete cascade,
  ritual text not null,
  form text not null check (form in ('basico','discente','verdadeiro')),
  choice text not null default '' check (length(choice) <= 85),
  scene timestamptz,
  expires_round integer,
  expires_at timestamptz,
  spent integer not null default 0 check (spent between 0 and 999),
  ended boolean not null default false,
  primary key (log_id,target_id)
);
create index ritual_effects_active_target on public.asa_ritual_effects(target_id, mission_id, log_id) where not ended;
create index ritual_effects_active_campaign on public.asa_ritual_effects(mission_id) where not ended and scene is not null;
create index ritual_effects_transferred on public.asa_ritual_effects(caster_id,mission_id)
  where not ended and ritual='Canalizar o Medo';
alter table public.asa_ritual_effects enable row level security;
revoke all on public.asa_ritual_effects from public,anon,authenticated;
grant select on public.asa_ritual_effects to authenticated;
create policy ritual_effect_read on public.asa_ritual_effects for select to authenticated
  using (public.asa_can_access_mission(mission_id) and (public.asa_can_manage_mission(mission_id)
    or exists (select 1 from public.characters c where c.id in (target_id,caster_id)
      and c.mission_id=asa_ritual_effects.mission_id and c.owner_id=(select auth.uid()))));

create function public.asa_ritual_buff_targets(p_mission_id uuid)
returns table(id uuid, name text)
language sql stable security definer set search_path='' as $$
  select c.id, case when c.owner_id=(select auth.uid()) or i.revealed then c.name
    else 'Aliado '||row_number() over (order by c.id) end
  from public.characters c join public.missions m on m.id=c.mission_id
  left join public.asa_character_introductions i on i.mission_id=c.mission_id and i.character_id=c.id
  where c.mission_id=p_mission_id and public.asa_can_access_mission(p_mission_id)
    and (c.owner_id=m.created_by or exists(select 1 from public.asa_mission_members member
      where member.mission_id=m.id and member.user_id=c.owner_id)
      or exists(select 1 from public.profiles profile where profile.id=c.owner_id and profile.role='admin'))
  order by 2,1
$$;
revoke all on function public.asa_ritual_buff_targets(uuid) from public,anon;
grant execute on function public.asa_ritual_buff_targets(uuid) to authenticated;

create function public.asa_register_ritual_effects()
returns trigger language plpgsql security definer set search_path='' as $$
declare
  cast_parts text[];
  effect_parts text[];
  borrowed_parts text[];
  spell text;
  form text;
  choice text;
  caster uuid;
  targets uuid[];
  target uuid;
  scene_start timestamptz;
  expiry timestamptz;
  until_round integer;
  round_limit integer;
  self_only boolean;
begin
  cast_parts := regexp_match(new.acao, '^Conjurou (.+) \((BASICO|DISCENTE|VERDADEIRO)\) em ');
  if cast_parts is null then return new; end if;
  borrowed_parts := regexp_match(new.acao, ' \[borrow:([0-9]+):([0-9a-f-]{36})\]');
  if borrowed_parts is not null then
    update public.asa_ritual_effects e set ended=true
    where e.log_id=borrowed_parts[1]::bigint and e.target_id=borrowed_parts[2]::uuid
      and e.mission_id=new.mission_id and e.ritual='Canalizar o Medo' and not e.ended
      and split_part(e.choice,'|',1)=cast_parts[1]
      and exists(select 1 from public.characters c where c.id=e.target_id and c.owner_id=new.author_id and c.mission_id=new.mission_id);
    if not found then raise exception 'borrowed ritual no longer available' using errcode='42501'; end if;
  end if;
  effect_parts := regexp_match(new.acao, ' \[buff:([0-9a-f-]{36}):([0-9a-f,-]+):([^]]{0,85})\]');
  if effect_parts is null then return new; end if;
  spell := cast_parts[1];
  form := lower(cast_parts[2]);
  caster := effect_parts[1]::uuid;
  targets := string_to_array(effect_parts[2], ',')::uuid[];
  choice := effect_parts[3];
  if spell not in (
    'Alterar Destino','Aprimorar Físico','Aprimorar Mente','Armadura de Sangue',
    'Amaldiçoar Arma','Amaldiçoar Tecnologia','Arma Atroz','Canalizar o Medo','Chamas do Caos','Cinerária',
    'Coincidência Forçada','Compreensão Paranormal','Consumir Manancial','Contato Paranormal','Corpo Adaptado',
    'Desacelerar Impacto','Descarnar','Detecção de Ameaças','Distorção Temporal','Distorcer Aparência','Embaralhar',
    'Enfeitiçar','Esconder dos Olhos','Forma Monstruosa','Fortalecimento Sensorial','Hemofagia','Invadir Mente',
    'Localização','Luz','Medo Tangível','Nuvem de Cinzas','Ódio Incontrolável','Proteção contra Rituais',
    'Salto Fantasma','Tela de Ruído','Terceiro Olho','Velocidade Mortal','Vínculo de Sangue'
  ) then raise exception 'invalid ritual effect'; end if;
  if not exists (select 1 from public.characters c where c.id=caster and c.owner_id=new.author_id
    and c.mission_id=new.mission_id) or cardinality(targets) not between 1 and 8
    then raise exception 'invalid ritual caster or targets' using errcode='42501'; end if;
  self_only := spell in ('Armadura de Sangue','Amaldiçoar Arma','Amaldiçoar Tecnologia','Arma Atroz',
    'Chamas do Caos','Compreensão Paranormal','Consumir Manancial','Contato Paranormal','Descarnar',
    'Detecção de Ameaças','Distorção Temporal','Embaralhar','Enfeitiçar','Forma Monstruosa',
    'Fortalecimento Sensorial','Hemofagia','Medo Tangível','Salto Fantasma','Terceiro Olho')
    or (spell='Alterar Destino' and form<>'verdadeiro')
    or (spell in ('Distorcer Aparência','Esconder dos Olhos','Tela de Ruído') and form='basico')
    or (spell='Tela de Ruído' and form='discente');
  if self_only and (cardinality(targets)<>1 or targets[1]<>caster)
    then raise exception 'ritual can only affect its caster' using errcode='42501'; end if;
  if spell='Consumir Manancial' and (choice !~ '^[0-9]{1,3}$'
    or choice::integer not between (case form when 'basico' then 3 when 'discente' then 6 else 0 end)
      and (case form when 'basico' then 18 when 'discente' then 36 else 999 end))
    then raise exception 'invalid temporary health roll'; end if;
  if (spell='Aprimorar Físico' and choice not in ('','FOR','AGI'))
    or (spell='Aprimorar Mente' and choice not in ('','INT','PRE')) then
    raise exception 'invalid ritual attribute';
  end if;
  if spell='Canalizar o Medo' and (cardinality(targets)<>1 or targets[1]=caster
    or split_part(choice,'|',1)='' or split_part(choice,'|',2) !~ '^[1-6]$')
    then raise exception 'invalid transferable ritual'; end if;
  if spell='Distorção Temporal' then round_limit := 3;
  elsif spell='Esconder dos Olhos' and form='basico' then round_limit := 1;
  end if;
  if (spell in ('Contato Paranormal','Invadir Mente')) or (spell in ('Corpo Adaptado','Terceiro Olho') and form='discente')
    or (spell='Detecção de Ameaças' and form='verdadeiro') then expiry := new.created_at + interval '1 day';
  elsif spell='Localização' then expiry := new.created_at + interval '1 hour';
  end if;
  if expiry is null and spell<>'Canalizar o Medo' then
    select reset_at, case when round_limit is not null and jsonb_array_length(turn_order)>0 then rodada+round_limit end
    into scene_start,until_round from public.asa_combat_state where mission_id=new.mission_id;
  end if;
  foreach target in array targets loop
    if not exists (select 1 from public.characters c join public.missions m on m.id=c.mission_id
      where c.id=target and c.mission_id=new.mission_id
      and (c.owner_id=new.author_id or c.owner_id=m.created_by or exists(select 1 from public.asa_mission_members member
        where member.mission_id=m.id and member.user_id=c.owner_id)
        or exists(select 1 from public.profiles profile where profile.id=c.owner_id and profile.role='admin'))) then
      raise exception 'target must be an eligible character in this campaign' using errcode='42501';
    end if;
    insert into public.asa_ritual_effects(log_id,mission_id,caster_id,target_id,ritual,form,choice,scene,expires_round,expires_at)
    values(new.id,new.mission_id,caster,target,spell,form,
      case when target<>caster and spell in ('Aprimorar Físico','Aprimorar Mente') then '' else choice end,
      scene_start,until_round,expiry)
    on conflict do nothing;
  end loop;
  return new;
end;
$$;
revoke all on function public.asa_register_ritual_effects() from public,anon,authenticated;
create trigger asa_combat_log_ritual_effects after insert on public.asa_combat_log
for each row execute function public.asa_register_ritual_effects();

create function public.asa_expire_scene_rituals()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  update public.asa_ritual_effects set ended=true
  where mission_id=new.mission_id and not ended
    and ((scene is not null and scene<>new.reset_at) or expires_round<=new.rodada);
  return new;
end;
$$;
revoke all on function public.asa_expire_scene_rituals() from public,anon,authenticated;
create trigger asa_combat_expire_rituals after update of reset_at,rodada on public.asa_combat_state
for each row when (old.reset_at is distinct from new.reset_at or old.rodada is distinct from new.rodada)
execute function public.asa_expire_scene_rituals();

create function public.asa_update_ritual_effect(p_log_id bigint, p_target_id uuid, p_action text, p_value text default '')
returns public.asa_ritual_effects language plpgsql security definer set search_path='' as $$
declare effect public.asa_ritual_effects; own_target boolean;
begin
  select * into effect from public.asa_ritual_effects where log_id=p_log_id and target_id=p_target_id for update;
  if not found or effect.ended or not public.asa_can_access_mission(effect.mission_id)
    then raise exception 'ritual effect unavailable' using errcode='42501'; end if;
  own_target := exists(select 1 from public.characters c where c.id=effect.target_id
    and c.mission_id=effect.mission_id and c.owner_id=(select auth.uid()));
  if p_action='end' and (own_target or public.asa_can_manage_mission(effect.mission_id)
    or exists (select 1 from public.characters c where c.id=effect.caster_id and c.owner_id=(select auth.uid()))) then
    update public.asa_ritual_effects set ended=true where log_id=p_log_id and target_id=p_target_id returning * into effect;
  elsif p_action='attribute' and own_target and effect.choice='' and
    ((effect.ritual='Aprimorar Físico' and p_value in ('FOR','AGI')) or (effect.ritual='Aprimorar Mente' and p_value in ('INT','PRE'))) then
    update public.asa_ritual_effects set choice=p_value where log_id=p_log_id and target_id=p_target_id returning * into effect;
  elsif p_action='spend' and own_target
    and effect.ritual in ('Embaralhar','Contato Paranormal','Consumir Manancial','Forma Monstruosa','Tela de Ruído')
    and p_value~'^[1-9][0-9]{0,2}$' then
    update public.asa_ritual_effects set spent=least(999,spent+p_value::integer)
    where log_id=p_log_id and target_id=p_target_id returning * into effect;
  else raise exception 'action not allowed for this ritual effect' using errcode='42501';
  end if;
  return effect;
end;
$$;

create function public.asa_end_scene_ritual_effects(p_mission_id uuid)
returns void language plpgsql security definer set search_path='' as $$
begin
  if not public.asa_can_manage_mission(p_mission_id) then raise exception 'master required' using errcode='42501'; end if;
  update public.asa_ritual_effects set ended=true
  where mission_id=p_mission_id and scene is not null and not ended;
end;
$$;
revoke all on function public.asa_update_ritual_effect(bigint,uuid,text,text), public.asa_end_scene_ritual_effects(uuid) from public,anon;
grant execute on function public.asa_update_ritual_effect(bigint,uuid,text,text), public.asa_end_scene_ritual_effects(uuid) to authenticated;
