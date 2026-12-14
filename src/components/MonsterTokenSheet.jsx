import React, { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import MonsterSheet, { monsterMovement, statNumber } from "./MonsterSheet";

const tableName = "asa_tabletop_monsters";
const fields = [
  { key: "hp", label: "PV atual", step: 1 },
  { key: "movement", label: "Deslocamento atual (m)", step: 1.5 },
];

export default function MonsterTokenSheet({ token, entries, combat, onLogAction, onRemove }) {
  const [link, setLink] = useState(null);
  const [chosenId, setChosenId] = useState("");
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [readFailed, setReadFailed] = useState(false);
  const [draft, setDraft] = useState({});
  const [offerRemoval, setOfferRemoval] = useState(false);
  const chosen = entries.find(monster => monster.id === chosenId);
  const combatId = `monster:${token.id}`;
  const enrolled = combat?.state?.participants?.some(participant => participant.userId === combatId);

  useEffect(() => {
    let active = true;
    supabase.from(tableName).select("*").eq("token_id", token.id).maybeSingle()
      .then(({ data, error: readError }) => {
        if (!active) return;
        setLink(previous => {
          if (previous && data && previous.revision > data.revision && previous.token_id === data.token_id) return previous;
          return data;
        });
        setReadFailed(Boolean(readError));
        setError(readError ? "Não foi possível abrir a ficha vinculada. Feche a ficha e tente novamente." : "");
        setBusy(false);
      });
    return () => { active = false; };
  }, [token.id, combat?.state?.version]);

  async function save(values) {
    setBusy(true);
    setError("");
    try {
      const query = supabase.from(tableName);
      const write = link
        ? query.update({ ...values, revision: Number(link.revision) + 1 }).eq("token_id", token.id).eq("revision", link.revision)
        : query.insert({ ...values, token_id: token.id });
      const { data, error: writeError } = await write.select().maybeSingle();
      if (writeError || !data) {
        const { data: fresh, error: refreshError } = await supabase.from(tableName).select("*").eq("token_id", token.id).maybeSingle();
        if (!refreshError) setLink(fresh);
        setError("Não foi possível salvar. Confira os valores e tente novamente.");
        return;
      }
      setLink(data);
      if (values.hp === 0 && link?.hp > 0) setOfferRemoval(true);
      setDraft(previous => Object.fromEntries(Object.entries(previous).filter(([key]) => !(key in values))));
    } catch {
      setError("Falha de conexão ao salvar a ficha.");
    } finally {
      setBusy(false);
    }
  }

  async function enroll() {
    await combat.action("JOIN", { userId: combatId, tokenId: token.id, kind: "monster" });
  }

  const disabled = busy || readFailed;
  return <div className="vt-monster-token">
    {error && <p role="alert">{error}</p>}
    {busy && !link && <p role="status">Carregando ficha…</p>}
    {!link && !busy && !readFailed && <div className="vt-initiative-row">
      <label>Ficha do bestiário
        <select value={chosenId} onChange={event => setChosenId(event.target.value)}>
          <option value="">Escolha uma ameaça</option>
          {entries.map(monster => <option key={monster.id} value={monster.id}>{monster.name}</option>)}
        </select>
      </label>
      <button type="button" disabled={!chosen} onClick={() => save({
        sheet: chosen, hp: statNumber(chosen.hp), movement: statNumber(monsterMovement(chosen)),
      })}>Vincular ao token</button>
      {!entries.length && <p>Cadastre uma ameaça no Bestiário para vincular a ficha.</p>}
    </div>}
    {link && <>
      <div className="vt-monster-resources">
        {fields.map(({ key, label, step }) => {
          const value = draft[key] ?? link[key] ?? "";
          return <form key={key} onSubmit={event => {
            event.preventDefault();
            if (value !== "") void save({ [key]: Number(value) });
          }}>
            <label>{label}<input type="number" min="0" max="2147483647" disabled={disabled} step={key === "hp" ? 1 : "any"} value={value}
              onChange={event => setDraft(previous => ({ ...previous, [key]: event.target.value }))} /></label>
            <button type="button" aria-label={`Reduzir ${label}`} disabled={disabled || !Number(value)}
              onClick={() => save({ [key]: Math.max(0, Number(value) - step) })}>−{step.toLocaleString("pt-BR")}</button>
            <button type="submit" disabled={disabled || value === "" || Number(value) === link[key]}>Salvar</button>
          </form>;
        })}
      </div>
      {combat && <button type="button" disabled={busy || !combat.state || combat.busy || enrolled} onClick={enroll}>
        {enrolled ? "Já está no combate" : "Adicionar token ao combate"}
      </button>}
      {combat?.error && <p role="alert">{combat.error}</p>}
      {offerRemoval && <div role="alert">
        <p>{token.name} chegou a 0 PV. Retirar o token do mapa?</p>
        <button type="button" disabled={disabled} onClick={async () => {
          if (await onRemove?.(token)) setOfferRemoval(false);
          else setError("Não foi possível retirar o token.");
        }}>Retirar token</button>
        <button type="button" onClick={() => setOfferRemoval(false)}>Manter token</button>
      </div>}
      <MonsterSheet monster={link.sheet} onLogAction={onLogAction && (action => onLogAction({ nome: token.name }, action))} />
    </>}
  </div>;
}
