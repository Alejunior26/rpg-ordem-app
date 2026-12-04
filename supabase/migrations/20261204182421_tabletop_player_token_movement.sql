alter policy tabletop_tokens_update on public.asa_tabletop_tokens
  using (public.asa_can_access_mission(mission_id) and (
    public.asa_can_manage_mission(mission_id) or (
      kind = 'player' and owner_id = (select auth.uid()) and visible and not deleted
      and public.asa_tabletop_position_allowed(scene_id, x, y, size)
    )
  ))
  with check (public.asa_can_access_mission(mission_id) and (
    public.asa_can_manage_mission(mission_id) or (
      kind = 'player' and owner_id = (select auth.uid()) and visible and not deleted
      and public.asa_tabletop_position_allowed(scene_id, x, y, size)
    )
  ));
