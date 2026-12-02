import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

const empty = { rows: [], loading: true, error: "", connected: false };

export function useCampaignCharacters(missionId) {
  const [state, setState] = useState(empty);
  useEffect(() => {
    if (!missionId) return;
    let active = true;
    let request = 0;
    const patch = changes => {
      if (active) setState(previous => ({ ...(previous.missionId === missionId ? previous : empty), missionId, ...changes }));
    };
    async function refresh() {
      const ticket = ++request;
      try {
        const { data, error } = await supabase.from("characters")
          .select("id, name, mission_id, revision, sheet_json").eq("mission_id", missionId).order("name");
        if (ticket !== request) return;
        if (error) throw error;
        patch({ rows: data || [], loading: false, error: "" });
      } catch {
        if (ticket === request) patch({ loading: false, connected: false, error: "Não foi possível atualizar as fichas da campanha." });
      }
    }
    const filter = { schema: "public", table: "characters", filter: `mission_id=eq.${missionId}` };
    const channel = supabase.channel(`campaign-characters:${missionId}`)
      .on("postgres_changes", { ...filter, event: "INSERT" }, refresh)
      .on("postgres_changes", { ...filter, event: "UPDATE" }, refresh)
      .subscribe(status => {
        patch({ connected: status === "SUBSCRIBED" });
        if (status === "SUBSCRIBED") void refresh();
      });
    void refresh();
    // A row moved to another campaign stops matching the realtime filter.
    const poll = setInterval(refresh, 15000);
    window.addEventListener("focus", refresh);
    return () => {
      active = false;
      clearInterval(poll);
      window.removeEventListener("focus", refresh);
      void supabase.removeChannel(channel);
    };
  }, [missionId]);
  return state.missionId === missionId ? state : empty;
}
