import React, { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

export default function CombatInitiative({ missionId, combat }) {
  const [characters, setCharacters] = useState([]);
  const [loadError, setLoadError] = useState(false);
  const [characterId, setCharacterId] = useState("");
  const [draft, setDraft] = useState({});
  const [ties, setTies] = useState([]);
  const state = combat.state;
  const participants = state?.participants || [];
  const currentOrder = state?.turn_order || [];
  const done = state?.turn_done_by || [];
  const completed = currentOrder.length > 0 && done.length === currentOrder.length;
  const inProgress = currentOrder.length > 0 && !completed &&
    (done.length > 0 || Object.keys(state.turn_effort || {}).length > 0);
  const busy = combat.busy || !state;

  useEffect(() => {
    if (!missionId) return;
    let active = true;
    supabase.from("characters").select("id, name, owner_id").eq("mission_id", missionId).order("name")
      .then(({ data, error }) => {
        if (!active) return;
        setCharacters(data || []);
        setLoadError(Boolean(error));
      });
    return () => { active = false; };
  }, [missionId]);

  useEffect(() => {
    setDraft({});
    setTies([]);
  }, [state?.reset_at, state?.ended_at, state?.initiative_session, missionId]);

  const available = characters.filter(character => !participants.some(participant => participant.userId === character.owner_id));
  const chosen = available.find(character => character.id === characterId);
  const ranked = participants.map(participant => ({
    ...participant, total: draft[participant.userId] ?? String(participant.initiative ?? ""),
  })).filter(({ total }) => /^-?\d+$/.test(total) && Number.isSafeInteger(Number(total)) && Math.abs(Number(total)) <= 2147483647)
    .sort((a, b) => Number(b.total) - Number(a.total) || priority(a.userId) - priority(b.userId));

  function priority(id) {
    const index = ties.indexOf(id);
    if (index >= 0) return index;
    const previous = currentOrder.indexOf(id);
    return ties.length + (previous >= 0 ? previous : currentOrder.length);
  }

  function moveUp(index) {
    const ids = ranked.map(row => row.userId);
    [ids[index - 1], ids[index]] = [ids[index], ids[index - 1]];
    setTies(ids);
  }

  async function addPlayer() {
    if (!chosen) return;
    if (await combat.action("JOIN", { userId: chosen.owner_id, characterId: chosen.id, kind: "player" })) {
      setCharacterId("");
    }
  }

  async function publish() {
    const order = ranked.map(row => row.userId);
    const initiative = Object.fromEntries(ranked.map(row => [row.userId, Number(row.total)]));
    if (await combat.action("SET_ORDER", { order, initiative })) {
      setDraft({});
      setTies([]);
    }
  }

  return <section className="vt-initiative-editor">
    <h3>Iniciativa</h3>
    {!state?.initiative_session && <div className="vt-initiative-row">
      <label>Personagem da campanha
        <select value={chosen ? characterId : ""} onChange={event => setCharacterId(event.target.value)}>
          <option value="">Selecione uma ficha</option>
          {available.map(character => <option key={character.id} value={character.id}>{character.name}</option>)}
        </select>
      </label>
      <button type="button" disabled={busy || !chosen} onClick={addPlayer}>Adicionar jogador</button>
    </div>}
    {loadError && <p role="alert">Não foi possível carregar as fichas da campanha.</p>}
    <p>Digite o total rolado na mesa, com os bônus. Todos os participantes precisam de um total.</p>
    {!!participants.length && <div className="vt-initiative-totals">
      {participants.map(participant => <label key={participant.userId}>{participant.nome}
        <input type="number" step="1" min="-2147483647" max="2147483647" aria-label={`Iniciativa de ${participant.nome}`}
          value={draft[participant.userId] ?? participant.initiative ?? ""}
          onChange={event => setDraft(previous => ({ ...previous, [participant.userId]: event.target.value }))} />
      </label>)}
    </div>}
    {!!ranked.length && <>
      <h4>Prévia da ordem</h4>
      <ol>{ranked.map(({ total, nome, userId }, index) => <li key={userId}>
        <span>{nome} · {total}</span>
        {index > 0 && Number(ranked[index - 1].total) === Number(total) &&
          <button type="button" aria-label={`Subir ${nome} no empate`} onClick={() => moveUp(index)}>Subir no empate</button>}
      </li>)}</ol>
    </>}
    {inProgress && <p>Conclua os turnos desta rodada para aplicar a nova ordem.</p>}
    <button type="button" disabled={busy || inProgress || !ranked.length || ranked.length !== participants.length} onClick={publish}>
      {completed ? "Iniciar próxima rodada com esta ordem" : currentOrder.length ? "Atualizar ordem de iniciativa" : "Iniciar rodada com esta ordem"}
    </button>
  </section>;
}
