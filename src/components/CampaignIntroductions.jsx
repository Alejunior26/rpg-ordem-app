import React, { useEffect, useRef, useState } from "react";
import { supabase } from "../lib/supabase";

export function safePortrait(value) {
  return /^data:image\/(?:webp|png);base64,[A-Za-z0-9+/=]+$/.test(value || "") ? value : "";
}

export default function CampaignIntroductions({ missionId }) {
  const [characters, setCharacters] = useState(null);
  const [pending, setPending] = useState("");
  const [error, setError] = useState("");
  const ticket = useRef(0);
  useEffect(() => {
    let mounted = true;
    async function load() {
      if (document.hidden) return;
      const version = ++ticket.current;
      try {
        const { data, error: failure } = await supabase.rpc("asa_campaign_introductions", { p_mission_id: missionId });
        if (failure) throw failure;
        if (mounted && version === ticket.current) { setCharacters(data || []); setError(""); }
      } catch {
        if (mounted && version === ticket.current) setError("Não foi possível atualizar as apresentações.");
      }
    }
    void load();
    const interval = setInterval(load, 15000);
    window.addEventListener("focus", load);
    return () => {
      mounted = false;
      clearInterval(interval);
      window.removeEventListener("focus", load);
    };
  }, [missionId]);

  async function toggle(character, revealed) {
    if (pending) return;
    setPending(character.id);
    try {
      const { error: failure } = await supabase.rpc("asa_set_character_introduction", {
        p_mission_id: missionId, p_character_id: character.id, p_revealed: revealed,
      });
      if (failure) throw failure;
      ticket.current++;
      setCharacters(rows => rows.map(row => row.id === character.id ? { ...row, revealed } : row));
    } catch { setError("Não foi possível salvar sua apresentação. Tente novamente."); }
    finally { setPending(""); }
  }

  return <section className="asa-campaign-introductions" aria-label="Apresentações da campanha">
    <h2>Apresentações</h2>
    {error && <p role="alert">{error}</p>}
    {!characters && !error && <p role="status">Carregando apresentações…</p>}
    {characters?.length === 0 && <p>As fotos e os nomes aparecem depois que cada jogador revelar seu personagem.</p>}
    <div className="master-character-grid">
      {characters?.map(character => <article className="master-card asa-campaign-introduction" key={character.id}>
        {safePortrait(character.portrait) && <img className="master-portrait" src={safePortrait(character.portrait)} alt="" />}
        <h3>{character.name}</h3>
        {character.own && <label>
          <input type="checkbox" checked={character.revealed} disabled={Boolean(pending)}
            onChange={event => void toggle(character, event.target.checked)} /> Revelar meu personagem
        </label>}
      </article>)}
    </div>
  </section>;
}
