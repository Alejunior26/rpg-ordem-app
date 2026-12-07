create table public.asa_campaign_covers (
  mission_id uuid primary key references public.missions(id) on delete cascade,
  image text not null check (
    length(image) between 1 and 120000
    and image ~ '^data:image/(webp|png);base64,[A-Za-z0-9+/=]+$'
  )
);

alter table public.asa_campaign_covers enable row level security;
revoke all on public.asa_campaign_covers from public, anon, authenticated;
grant select, insert, update, delete on public.asa_campaign_covers to authenticated;

create policy campaign_cover_read on public.asa_campaign_covers
  for select to authenticated
  using (public.asa_can_access_mission(mission_id));

create policy campaign_cover_create on public.asa_campaign_covers
  for insert to authenticated
  with check (public.asa_can_manage_mission(mission_id));

create policy campaign_cover_update on public.asa_campaign_covers
  for update to authenticated
  using (public.asa_can_manage_mission(mission_id))
  with check (public.asa_can_manage_mission(mission_id));

create policy campaign_cover_remove on public.asa_campaign_covers
  for delete to authenticated
  using (public.asa_can_manage_mission(mission_id));
