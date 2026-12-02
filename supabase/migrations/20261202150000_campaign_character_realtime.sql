-- Character rows remain protected by the campaign-scoped characters_read policy.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'characters'
    )
  then
    alter publication supabase_realtime add table public.characters;
  end if;
end;
$$;
