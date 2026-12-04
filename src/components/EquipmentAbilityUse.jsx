import { useState } from "react";

export default function EquipmentAbilityUse({ name, items, busy, useAbility, errorFor }) {
  const [choice, setChoice] = useState("");
  const [message, setMessage] = useState("");
  const improvising = name === "Improvisar";
  const item = items.find(entry => String(entry.id ?? entry.nome) === choice);
  const cost = improvising ? 2 + 2 * Number(item?.cat || 0) : 1;
  const error = item ? errorFor(cost) : "";

  async function submit(event) {
    event.preventDefault();
    if (!item || error || busy) return;
    const effect = improvising
      ? `${item.nome} improvisado (${item.espacos} espaço(s)) até o fim da cena`
      : `${item.nome} funciona até o fim da cena se estava quebrado e adjacente`;
    setMessage("");
    if (await useAbility(name, cost, effect)) setMessage(effect);
  }

  return <form className="sheet-rule-panel" onSubmit={submit}>
    <label className="sheet-rule-fields">{improvising ? "Equipamento geral para improvisar" : "Equipamento para remendar"}
      <select value={item ? choice : ""} disabled={busy} onChange={event => {
        setChoice(event.target.value);
        setMessage("");
      }}>
        <option value="">Selecione um equipamento</option>
        {items.map(entry => <option key={entry.id ?? entry.nome} value={String(entry.id ?? entry.nome)}>{entry.nome}</option>)}
      </select>
    </label>
    <small>Ação completa · efeito até o fim da cena.</small>
    <button type="submit" disabled={!item || Boolean(error) || busy}>Usar {name} · {cost} PE</button>
    {(error || message) && <p role="status">{error || message}</p>}
  </form>;
}
