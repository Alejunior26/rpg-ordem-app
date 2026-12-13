import { useState } from "react";

export default function FollowUpAttack({ firearms, targets = [], errorFor, useAbility, busy, error, voiceMode }) {
  const [weapon, setWeapon] = useState("");
  const [target, setTarget] = useState("");
  const [targetId, setTargetId] = useState("");
  const [attacks, setAttacks] = useState("1");
  const [hit, setHit] = useState(false);
  const [chain, setChain] = useState(false);
  const [finished, setFinished] = useState(false);
  const count = Number(attacks);
  const weaponName = firearms.find(item => String(item.id) === weapon)?.nome;
  const targetName = targetId ? targets.find(entry => entry.value === targetId)?.label || "" : target.trim();
  const valid = Number.isInteger(count) && count >= 1 && count <= 499 && Boolean(weaponName && targetName);
  const cost = valid ? 2 * count : 0;
  const reason = valid && !finished ? errorFor(cost, false) : "";

  async function submit(event) {
    event.preventDefault();
    if (finished || !hit || !valid || reason || busy) return;
    if (await useAbility("Segurar o Gatilho", cost, `Ataque adicional com ${weaponName} contra ${targetName}`, false)) {
      setChain(true);
      setAttacks(String(count + 1));
      setHit(false);
    }
  }

  return (
    <form className="sheet-rule-panel" onSubmit={submit}>
      <p>Informe o último ataque com arma de fogo. Cada disparo adicional exige um novo acerto com a mesma arma e contra o mesmo alvo.</p>
      <div className="sheet-rule-fields">
        <label>Arma de fogo
          <select value={weapon} disabled={busy || chain} onChange={event => { setWeapon(event.target.value); setHit(false); }}>
            <option value="">Selecione</option>
            {firearms.map(item => <option key={item.id} value={item.id}>{item.nome}</option>)}
          </select>
        </label>
        {targets.length > 0 && <label>Token do alvo
          <select value={targetId} disabled={busy || chain} onChange={event => { setTargetId(event.target.value); setHit(false); }}>
            <option value="">Outro alvo na cena</option>
            {targets.map(entry => <option key={entry.value} value={entry.value}>{entry.label}</option>)}
          </select>
        </label>}
        {!targetId && <label>Alvo do ataque
          <input value={target} maxLength={100} disabled={busy || chain} onChange={event => { setTarget(event.target.value); setHit(false); }} />
        </label>}
        <label>Ataques já feitos no turno
          <input type="number" min="1" max="499" value={attacks} disabled={busy || chain}
            onChange={event => { setAttacks(event.target.value); setHit(false); }} />
        </label>
      </div>
      <label><input type="checkbox" checked={hit} disabled={busy || finished}
        onChange={event => setHit(event.target.checked)} /> O último ataque acertou</label>
      <div className="sheet-rule-actions">
        <button type="submit" disabled={busy || finished || !hit || !valid || Boolean(reason)}>
          Registrar ataque adicional{valid ? ` · ${cost} PE` : ""}
        </button>
        {chain && <button type="button" disabled={busy || finished} onClick={() => { setFinished(true); setHit(false); }}>Encerrar sequência</button>}
        {voiceMode && chain && <button type="button" disabled={busy} onClick={() => {
          setChain(false);
          setFinished(false);
          setAttacks("1");
          setHit(false);
        }}>Novo turno</button>}
      </div>
      {(finished || error || reason) && <p role="status">{finished ? "Sequência encerrada." : error || reason}</p>}
    </form>
  );
}
