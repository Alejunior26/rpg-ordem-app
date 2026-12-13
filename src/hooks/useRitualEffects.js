import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "../lib/supabase";

export function useRitualEffects(missionId, characterId, recentLogId) {
  const key = `${missionId}:${characterId}`;
  const [snapshot, setSnapshot] = useState({ key: "", rows: [] });
  const scope = useRef(key);
  const ticket = useRef(0);
  scope.current = key;
  const refresh = useCallback(async () => {
    if (!missionId || !characterId || document.hidden) return;
    const version = ++ticket.current;
    try {
      const query = supabase.from("asa_ritual_effects").select("*").eq("mission_id", missionId).eq("ended", false);
      if (characterId !== "*") query.eq("target_id", characterId);
      const [{ data, error }, outgoing] = await Promise.all([
        query.order("log_id", { ascending: true }),
        characterId === "*" ? Promise.resolve({ data: [] }) : supabase.from("asa_ritual_effects").select("*")
          .eq("mission_id", missionId).eq("caster_id", characterId).eq("ended", false).eq("ritual", "Canalizar o Medo"),
      ]);
      if (!error && !outgoing.error && scope.current === key && ticket.current === version)
        setSnapshot({ key, rows: data || [], outgoing: outgoing.data || [] });
    } catch {
      // A biblioteca é consultada novamente ao voltar à ficha ou ao sincronizar a sessão.
    }
  }, [missionId, characterId, key]);

  useEffect(() => {
    void refresh();
  }, [refresh, recentLogId]);

  useEffect(() => {
    if (!missionId || !characterId) return;
    const interval = setInterval(refresh, 12000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      ticket.current++;
      clearInterval(interval);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [missionId, characterId, refresh]);

  async function update(row, action, value = "") {
    const { data, error } = await supabase.rpc("asa_update_ritual_effect", {
      p_log_id: row.log_id, p_target_id: characterId, p_action: action, p_value: String(value),
    });
    if (error || !data || scope.current !== key) return false;
    ticket.current++;
    setSnapshot(previous => previous.key === key
      ? { ...previous, rows: previous.rows.map(effect => effect.log_id === row.log_id ? data : effect) }
      : previous);
    return true;
  }

  return { rows: snapshot.key === key ? snapshot.rows : [], outgoing: snapshot.key === key ? snapshot.outgoing || [] : [], refresh, update };
}
