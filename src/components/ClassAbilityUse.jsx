import { useState } from "react";

export default function ClassAbilityUse({
  name, nex, skills, peritoSkills, savePeritoSkills, skillBonus, useAbility, errorFor, busy, doubleMelee, error,
  weapons = [], targets = [],
}) {
  const [skill, setSkill] = useState("");
  const [selectedCost, setSelectedCost] = useState(2);
  const [attackPoints, setAttackPoints] = useState(1);
  const [melee, setMelee] = useState(false);
  const [weaponId, setWeaponId] = useState("");
  const [targetId, setTargetId] = useState("");
  const [peritoRoll, setPeritoRoll] = useState("");
  const [message, setMessage] = useState("");
  const perito = name === "Perito";
  const attack = name === "Ataque Especial";
  const maxCost = nex >= 85 ? 5 : nex >= 55 ? 4 : nex >= 25 ? 3 : 2;
  const cost = name === "Eclético" ? 2 : Math.min(selectedCost, maxCost);
  const points = cost - 1;
  const attackBonus = Math.min(attackPoints, points);
  const damageBonus = points - attackBonus;
  const weapon = weapons.find(entry => entry.id === weaponId);
  const target = targets.find(entry => entry.value === targetId);
  const step = doubleMelee && (weapon ? weapon.melee : melee) ? 10 : 5;
  const die = cost * 2 + 2;
  const availableSkills = perito ? skills.filter(entry => peritoSkills.includes(entry)) : skills;
  const valid = attack || (availableSkills.includes(skill) && (!perito || availableSkills.length === 2));
  const reason = valid ? errorFor(cost) : "";
  const dieResult = Number(peritoRoll);
  const needsRoll = perito && (!Number.isInteger(dieResult) || dieResult < 1 || dieResult > die);

  async function submit(event) {
    event.preventDefault();
    if (!valid || reason || busy || needsRoll) return;
    setMessage("");
    const effect = attack
      ? `+${attackBonus * step} no ataque, +${damageBonus * step} no dano${weapon ? ` com ${weapon.nome}` : ""}${target ? ` contra ${target.label}` : ""}`
      : perito
        ? `${skill} recebe +${dieResult} (1d${die}) neste teste`
        : `${skill} recebe Treinado neste teste (bônus total ${skillBonus(skill) + 5})`;
    if (await useAbility(name, cost, effect)) {
      setMessage(effect);
      setPeritoRoll("");
    }
  }

  return (
    <form className="sheet-rule-panel" onSubmit={submit}>
      <div className="sheet-rule-fields">
        {attack && <label>Arma de Ataque Especial
          <select value={weapon?.id || ""} disabled={busy} onChange={event => setWeaponId(event.target.value)}>
            <option value="">Conforme o ataque da mesa</option>
            {weapons.map(entry => <option key={entry.id} value={entry.id}>{entry.nome}</option>)}
          </select>
        </label>}
        {attack && targets.length > 0 && <label>Alvo de Ataque Especial
          <select value={target?.value || ""} disabled={busy} onChange={event => setTargetId(event.target.value)}>
            <option value="">Conforme o ataque da mesa</option>
            {targets.map(entry => <option key={entry.value} value={entry.value}>{entry.label}</option>)}
          </select>
        </label>}
        {perito && [0, 1].map(index => (
          <label key={index}>{index + 1}ª perícia de Perito
            <select value={skills.includes(peritoSkills[index]) ? peritoSkills[index] : ""}
              disabled={busy} onChange={event => {
                const choices = [peritoSkills[0] || "", peritoSkills[1] || ""];
                choices[index] = event.target.value;
                savePeritoSkills(choices);
                setSkill("");
                setMessage("");
                setPeritoRoll("");
              }}>
              <option value="">Selecione uma perícia treinada</option>
              {skills.filter(entry => entry !== peritoSkills[1 - index]).map(entry => <option key={entry}>{entry}</option>)}
            </select>
          </label>
        ))}
        {!attack && (
          <label>Perícia do teste
            <select value={availableSkills.includes(skill) ? skill : ""} disabled={busy} onChange={event => {
              setSkill(event.target.value);
              setPeritoRoll("");
            }}>
              <option value="">Selecione</option>
              {availableSkills.map(entry => <option key={entry}>{entry}</option>)}
            </select>
          </label>
        )}
        {(attack || perito) && (
          <label>Custo e bônus
            <select value={cost} disabled={busy} onChange={event => {
              const nextCost = Number(event.target.value);
              setSelectedCost(nextCost);
              setAttackPoints(previous => Math.min(previous, nextCost - 1));
              setPeritoRoll("");
            }}>
              {Array.from({ length: maxCost - 1 }, (_, index) => {
                const pe = index + 2;
                return <option key={pe} value={pe}>{pe} PE · {attack ? `+${(pe - 1) * step}` : `1d${pe * 2 + 2}`}</option>;
              })}
            </select>
          </label>
        )}
        {perito && valid && <label>Resultado do d{die} na mesa
          <input type="number" min="1" max={die} step="1" required disabled={busy} value={peritoRoll}
            onChange={event => setPeritoRoll(event.target.value)} />
        </label>}
        {attack && (
          <label>Bônus no ataque
            <select value={attackBonus} disabled={busy} onChange={event => setAttackPoints(Number(event.target.value))}>
              {Array.from({ length: points + 1 }, (_, value) => <option key={value} value={value}>+{value * step}</option>)}
            </select>
            <small>Bônus no dano +{damageBonus * step}</small>
          </label>
        )}
        {attack && doubleMelee && !weapon && <label><input type="checkbox" checked={melee} disabled={busy}
          onChange={event => setMelee(event.target.checked)} /> Arma corpo a corpo</label>}
      </div>
      <button type="submit" style={{ marginTop: 8 }} disabled={busy || !valid || Boolean(reason) || needsRoll}>Usar {name} · {cost} PE</button>
      {(reason || error || message) && <p role="status">{reason || error || message}</p>}
    </form>
  );
}
