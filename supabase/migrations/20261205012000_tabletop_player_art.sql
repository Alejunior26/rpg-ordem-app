create table public.asa_tabletop_player_art (
  token_id uuid primary key references public.asa_tabletop_tokens(id) on delete cascade,
  revision uuid not null default gen_random_uuid(),
  portrait text not null check (length(portrait) between 1 and 360000 and portrait ~ '^data:image/(webp|png);base64,[A-Za-z0-9+/=]+$')
);
alter table public.asa_tabletop_player_art enable row level security;
revoke all on public.asa_tabletop_player_art from public,anon,authenticated;
grant select on public.asa_tabletop_player_art to authenticated;
create policy player_art_read on public.asa_tabletop_player_art for select to authenticated
  using (exists (
    select 1 from public.asa_tabletop_tokens t
    where t.id=asa_tabletop_player_art.token_id and t.kind='player' and not t.deleted
      and public.asa_can_access_mission(t.mission_id)
      and (public.asa_can_manage_mission(t.mission_id) or
        (t.visible and (public.asa_tabletop_revealed(t.scene_id,t.x,t.y,t.size)
          or (t.owner_id=(select auth.uid()) and public.asa_tabletop_position_allowed(t.scene_id,t.x,t.y,t.size)))))
  ));

create function public.asa_set_tabletop_player_art(p_token_id uuid, p_portrait text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.asa_tabletop_tokens t where t.id=p_token_id and t.kind='player'
    and t.owner_id=(select auth.uid()) and not t.deleted and public.asa_can_access_mission(t.mission_id))
  then raise exception 'own token required' using errcode='42501'; end if;
  if p_portrait is null then
    delete from public.asa_tabletop_player_art where token_id=p_token_id;
  else
    insert into public.asa_tabletop_player_art (token_id,portrait) values(p_token_id,p_portrait)
    on conflict (token_id) do update set portrait=excluded.portrait, revision=excluded.revision;
  end if;
end;
$$;
revoke all on function public.asa_set_tabletop_player_art(uuid,text) from public,anon;
grant execute on function public.asa_set_tabletop_player_art(uuid,text) to authenticated;
