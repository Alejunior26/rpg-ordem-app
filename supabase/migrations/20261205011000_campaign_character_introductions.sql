create table public.asa_character_introductions (
  mission_id uuid not null references public.missions(id) on delete cascade,
  character_id uuid not null references public.characters(id) on delete cascade,
  revealed boolean not null default false,
  primary key (mission_id, character_id)
);
alter table public.asa_character_introductions enable row level security;
revoke all on public.asa_character_introductions from public, anon, authenticated;

create function public.asa_campaign_introductions(p_mission_id uuid)
returns table(id uuid, name text, portrait text, own boolean, revealed boolean)
language sql stable security definer set search_path = '' as $$
  select c.id, c.name, c.sheet_json->>'portrait', c.owner_id=(select auth.uid()), coalesce(i.revealed,false)
  from public.characters c
  left join public.asa_character_introductions i on i.mission_id=c.mission_id and i.character_id=c.id
  where c.mission_id=p_mission_id and public.asa_can_access_mission(p_mission_id)
    and (c.owner_id=(select auth.uid()) or i.revealed)
  order by c.name,c.id;
$$;

create function public.asa_set_character_introduction(p_mission_id uuid, p_character_id uuid, p_revealed boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.asa_can_access_mission(p_mission_id) or p_revealed is null or not exists (
    select 1 from public.characters c where c.id=p_character_id and c.mission_id=p_mission_id and c.owner_id=(select auth.uid())
  ) then raise exception 'own linked character required' using errcode='42501'; end if;
  insert into public.asa_character_introductions(mission_id,character_id,revealed)
  values (p_mission_id,p_character_id,p_revealed)
  on conflict (mission_id,character_id) do update set revealed=excluded.revealed;
end;
$$;
revoke all on function public.asa_campaign_introductions(uuid), public.asa_set_character_introduction(uuid,uuid,boolean) from public,anon;
grant execute on function public.asa_campaign_introductions(uuid), public.asa_set_character_introduction(uuid,uuid,boolean) to authenticated;
