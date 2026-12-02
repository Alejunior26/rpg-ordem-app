create index if not exists missions_created_by_idx on public.missions (created_by);

alter policy missions_create on public.missions
  with check (
    created_by = (select auth.uid())
    and char_length(btrim(name)) between 1 and 120
    and (content_pack = 'generic' or (select public.is_admin()))
  );

create function asa_private.limit_owned_campaigns() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.created_by is not null then
    -- Serialize each owner's creates so simultaneous requests cannot exceed the cap.
    perform pg_advisory_xact_lock(hashtextextended('asa-campaigns:' || new.created_by::text, 0));
    if (select count(*) from public.missions where created_by = new.created_by) >= 10 then
      raise exception 'campaign limit reached' using errcode = '23514';
    end if;
  end if;
  perform pg_advisory_xact_lock(hashtextextended('asa-campaign-id:' || new.id::text, 0));
  if exists (select 1 from asa_private.deleted_campaigns where id = new.id) then
    raise exception 'deleted campaign id is reserved' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function asa_private.limit_owned_campaigns() from public, anon, authenticated;

create trigger missions_limit_per_owner
  before insert on public.missions
  for each row execute function asa_private.limit_owned_campaigns();

-- Keep the former owner's cleanup right after the campaign and its DB rows are removed.
-- The client uses the Storage API to remove the underlying blobs.
create table asa_private.deleted_campaigns (
  id uuid primary key,
  owner_id uuid not null references auth.users(id) on delete cascade
);
create index deleted_campaigns_owner_idx on asa_private.deleted_campaigns (owner_id);
revoke all on table asa_private.deleted_campaigns from public, anon, authenticated;

create function public.asa_delete_campaign(p_mission_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
begin
  if actor is null then
    raise exception 'campaign owner required' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('asa-campaigns:' || actor::text, 0));
  perform pg_advisory_xact_lock(hashtextextended('asa-campaign-id:' || p_mission_id::text, 0));
  perform 1 from public.missions where id = p_mission_id and created_by = actor for update;
  if not found then
    if exists (select 1 from asa_private.deleted_campaigns where id = p_mission_id and owner_id = actor) then
      return;
    end if;
    raise exception 'campaign owner required' using errcode = '42501';
  end if;

  insert into asa_private.deleted_campaigns (id, owner_id) values (p_mission_id, actor);
  update public.characters
    set mission_id = null, revision = revision + 1, updated_at = now()
    where mission_id = p_mission_id;
  delete from public.missions where id = p_mission_id;
end;
$$;
revoke all on function public.asa_delete_campaign(uuid) from public, anon;
grant execute on function public.asa_delete_campaign(uuid) to authenticated;

create function asa_private.can_clean_deleted_campaign_upload(object_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from asa_private.deleted_campaigns d
    where d.owner_id = auth.uid() and d.id::text = split_part(object_name, '/', 1)
  );
$$;
revoke all on function asa_private.can_clean_deleted_campaign_upload(text) from public, anon;
grant execute on function asa_private.can_clean_deleted_campaign_upload(text) to authenticated;

create policy deleted_campaign_uploads_read on storage.objects
  for select to authenticated using (
    bucket_id in ('asa-tabletop', 'asa-materials')
    and asa_private.can_clean_deleted_campaign_upload(name)
  );
create policy deleted_campaign_uploads_delete on storage.objects
  for delete to authenticated using (
    bucket_id in ('asa-tabletop', 'asa-materials')
    and asa_private.can_clean_deleted_campaign_upload(name)
  );

create function public.asa_deleted_campaign_uploads()
returns table (bucket_id text, name text)
language sql stable security definer set search_path = '' as $$
  select o.bucket_id, o.name
    from asa_private.deleted_campaigns d
    join storage.objects o on o.name like d.id::text || '/%'
    where d.owner_id = auth.uid() and o.bucket_id in ('asa-tabletop', 'asa-materials')
    order by o.bucket_id, o.name
    limit 500;
$$;
revoke all on function public.asa_deleted_campaign_uploads() from public, anon;
grant execute on function public.asa_deleted_campaign_uploads() to authenticated;
