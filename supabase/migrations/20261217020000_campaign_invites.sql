create table public.asa_campaign_invites (
  token uuid primary key default gen_random_uuid(),
  mission_id uuid not null references public.missions(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours'),
  revoked_at timestamptz,
  redeemed_at timestamptz,
  redeemed_by uuid references auth.users(id) on delete set null,
  character_id uuid references public.characters(id) on delete set null
);

create index asa_campaign_invites_mission_idx on public.asa_campaign_invites(mission_id);
alter table public.asa_campaign_invites enable row level security;
revoke all on public.asa_campaign_invites from public, anon, authenticated;

create function public.asa_manage_campaign_invites(
  p_mission_id uuid, p_action text, p_token uuid default null
) returns table(token uuid, expires_at timestamptz)
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or public.asa_can_manage_mission(p_mission_id) is not true then
    raise exception 'campaign manager required' using errcode = '42501';
  end if;

  case p_action
    when 'create' then
      insert into public.asa_campaign_invites(mission_id) values(p_mission_id);
    when 'revoke' then
      update public.asa_campaign_invites i set revoked_at = now()
        where i.mission_id = p_mission_id and i.token = p_token and i.redeemed_at is null;
    when 'list' then null;
    else raise exception 'invalid invite action' using errcode = '22023';
  end case;

  return query select i.token, i.expires_at from public.asa_campaign_invites i
    where i.mission_id = p_mission_id and i.redeemed_at is null
      and i.revoked_at is null and i.expires_at > now()
    order by i.created_at desc, i.token;
end;
$$;

create function public.asa_campaign_invite_info(p_token uuid)
returns table(mission_id uuid, mission_name text, character_id uuid)
language sql stable security definer set search_path = '' as $$
  select m.id, m.name, i.character_id
    from public.asa_campaign_invites i join public.missions m on m.id = i.mission_id
    where auth.uid() is not null and i.token = p_token
      and ((i.redeemed_at is null and i.revoked_at is null and i.expires_at > now())
        or (i.redeemed_by = auth.uid() and i.character_id is not null
          and public.asa_can_access_mission(i.mission_id)));
$$;

create function public.asa_redeem_campaign_invite(p_token uuid, p_character_id uuid)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  invite public.asa_campaign_invites;
  character_row public.characters;
  player_id uuid := auth.uid();
begin
  if player_id is null then raise exception 'sign in required' using errcode = '42501'; end if;

  select * into invite from public.asa_campaign_invites where token = p_token for update;
  if not found then raise exception 'invite unavailable' using errcode = 'P0002'; end if;

  select * into character_row from public.characters
    where id = p_character_id and owner_id = player_id for update;
  if not found then raise exception 'choose your own character' using errcode = '42501'; end if;

  if invite.redeemed_at is not null then
    if invite.redeemed_by = player_id and invite.character_id = p_character_id
      and character_row.mission_id = invite.mission_id and public.asa_can_access_mission(invite.mission_id) then
      return invite.mission_id;
    end if;
    raise exception 'invite unavailable' using errcode = 'P0002';
  end if;

  if invite.revoked_at is not null or invite.expires_at <= now() then
    raise exception 'invite unavailable' using errcode = 'P0002';
  end if;
  if character_row.mission_id is not null and character_row.mission_id <> invite.mission_id then
    raise exception 'character already linked' using errcode = '23514';
  end if;

  insert into public.asa_mission_members(mission_id, user_id, role)
    values(invite.mission_id, player_id, 'player') on conflict do nothing;

  update public.characters set mission_id = invite.mission_id, revision = revision + 1, updated_at = now()
    where id = p_character_id and mission_id is distinct from invite.mission_id;

  update public.asa_campaign_invites set redeemed_at = now(), redeemed_by = player_id, character_id = p_character_id
    where token = p_token;
  return invite.mission_id;
end;
$$;

revoke all on function public.asa_manage_campaign_invites(uuid,text,uuid),
  public.asa_campaign_invite_info(uuid), public.asa_redeem_campaign_invite(uuid,uuid) from public, anon;
grant execute on function public.asa_manage_campaign_invites(uuid,text,uuid),
  public.asa_campaign_invite_info(uuid), public.asa_redeem_campaign_invite(uuid,uuid) to authenticated;
