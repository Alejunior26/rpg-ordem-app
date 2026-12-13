import React, { useState } from "react";
import { effectPool, ritualEffectDuration } from "../domain/ritualEffects";

export default function RitualEffects({ effects, update, onContactRoll, onHemofagia, canClearScene, onClearScene }) {
  const [value, setValue] = useState({});
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  if (!effects.length) return null;

  async function run(operation) {
    setPending(true);
    setError("");
    setNotice("");
    try {
      const result = await operation();
      if (!result) setError("Não foi possível atualizar o efeito. Tente de novo.");
      else if (typeof result === "string") setNotice(result);
    } catch {
      setError("Não foi possível atualizar o efeito. Tente de novo.");
    } finally { setPending(false); }
  }

  return <section className="sheet-rule-panel" aria-label="Efeitos ativos de rituais">
    <h3>Efeitos ativos de rituais</h3>
    {effects.map(({ row, rule }) => {
      const current = value[row.log_id] ?? "";
      const result = Number(current);
      const hemo = row.ritual === "Hemofagia";
      const valid = current !== "" && Number.isInteger(result) && result >= (hemo ? 0 : 1) &&
        result <= (rule.rollFaces || 24);
      return <article key={row.log_id} className="sheet-rule-panel">
        <strong>{row.ritual}</strong> <small>· {ritualEffectDuration(rule.duration)}</small>
        <p>{rule.summary}</p>
        {!!Object.entries(rule.resistance || {}).filter(([, amount]) => amount).length &&
          <small>RD · {Object.entries(rule.resistance).filter(([, amount]) => amount).map(([type, amount]) => `${type} ${amount}`).join(" · ")}</small>}
        {rule.choices && !row.choice && <div className="sheet-rule-actions">
          {rule.choices.map(attribute => <button key={attribute} type="button" disabled={pending}
            onClick={() => void run(() => update(row, "attribute", attribute))}>Escolher {attribute}</button>)}
        </div>}
        {rule.imageDefense && <p>{effectPool(row, rule)} cópias · Defesa +{effectPool(row, rule) * 2}</p>}
        {rule.imageDefense && <button type="button" disabled={pending}
          onClick={() => void run(() => update(row, "spend", 1))}>Registrar ataque que errou</button>}
        {(rule.temporaryPV || row.ritual === "Consumir Manancial") && <p>{effectPool(row, rule)} {rule.duration === "once" ? "de redução restante" : "PV temporários"}</p>}
        {rule.rollFaces && <p>{effectPool(row, rule)} dados restantes</p>}
        {(rule.rollFaces || hemo) && <div className="sheet-rule-fields">
          <label>{hemo ? "Dano final em Hemofagia" : `Resultado do d${rule.rollFaces} rolado na mesa`}
            <input type="number" min={hemo ? 0 : 1} max={rule.rollFaces || 24} value={current}
              onChange={event => setValue(previous => ({ ...previous, [row.log_id]: event.target.value }))} />
          </label>
          <button type="button" disabled={pending || !valid} onClick={() => void run(async () => {
            const response = await (hemo ? onHemofagia(result) : onContactRoll(row, rule, result));
            if (response) setValue(previous => ({ ...previous, [row.log_id]: "" }));
            return response;
          })}>{hemo ? "Aplicar cura" : "Usar dado"}</button>
        </div>}
        <button type="button" disabled={pending} onClick={() => void run(() => update(row, "end"))}>
          {rule.duration === "once" ? "Encerrar após uso" : "Encerrar efeito"}
        </button>
      </article>;
    })}
    {canClearScene && <button type="button" disabled={pending} onClick={onClearScene}>Encerrar efeitos da cena</button>}
    {error && <p role="alert">{error}</p>}
    {notice && <p role="status">{notice}</p>}
  </section>;
}
