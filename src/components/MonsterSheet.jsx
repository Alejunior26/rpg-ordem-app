import React from "react";
import ActionConditions from "./ActionConditions";
import "./MonsterSheet.css";

export const monsterAttributes = ["FOR", "AGI", "INT", "PRE", "VIG"];
const names = ["forca", "agilidade", "intelecto", "presenca", "vigor"];
const attributeValue = (attributes, label, index) => attributes?.[label] ?? attributes?.[label.toLowerCase()] ?? attributes?.[names[index]];

export function monsterMovement(monster) {
  return monster.movement ?? monster.deslocamento ?? monster.speed;
}

export function statNumber(value) {
  const number = String(value ?? "").trim().match(/^\d+(?:[,.]\d+)?/);
  return number ? Number(number[0].replace(",", ".")) : null;
}

function detail(value) {
  if (value == null || value === "") return "—";
  if (Array.isArray(value)) return value.map(detail).join(" · ");
  if (typeof value === "object") return Object.entries(value).map(([key, entry]) => `${key} ${detail(entry)}`).join(" · ");
  return String(value);
}

export default function MonsterSheet({ monster, onLogAction }) {
  const attributes = monster.attributes || monster.atributos || monster;
  const presenceLine = /^Presen[çc]a Perturbadora:\s*/i;
  const traits = monster.traits || [];
  const presence = monster.disturbingPresence ?? monster.presencaPerturbadora ?? monster.presenca_perturbadora ?? monster.presence ??
    traits.find(trait => presenceLine.test(trait))?.replace(presenceLine, "");
  const stats = [
    ["Defesa", monster.defense], ["PV da ficha", monster.hp],
    ["Deslocamento base", monsterMovement(monster)],
    ["Iniciativa", monster.initiative ?? monster.iniciativa ?? String(monster.senses ?? "").match(/Iniciativa\s*:?\s*([^;|]+)/i)?.[1]],
    ["Sentidos", monster.senses],
    ["Fortitude", monster.fortitude], ["Reflexos", monster.reflexes ?? monster.reflexos],
    ["Vontade", monster.will ?? monster.vontade],
    ["Imunidades", monster.immunities ?? monster.imunidades],
    ["Resistências", monster.resistances], ["Vulnerabilidades", monster.vulnerabilities],
    ["Perícias", monster.skills ?? monster.pericias],
  ];
  return <article className="monster-sheet">
    <header><h3>{monster.name}</h3><p>{[monster.type, monster.size, monster.element, monster.vd != null && `VD ${monster.vd}`].filter(Boolean).join(" · ")}</p></header>
    <dl className="monster-attributes" aria-label="Atributos">
      {monsterAttributes.map((label, index) => <div key={label}><dt>{label}</dt><dd>{detail(attributeValue(attributes, label, index))}</dd></div>)}
    </dl>
    <dl className="monster-stats">
      {stats.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{detail(value)}</dd></div>)}
    </dl>
    <section><h4>Presença Perturbadora</h4><p>{detail(presence)}</p></section>
    {traits.some(trait => !presenceLine.test(trait)) && <section><h4>Traços</h4><ul>{traits.filter(trait => !presenceLine.test(trait)).map((trait, index) => <li key={index}>{detail(trait)}</li>)}</ul></section>}
    {!!monster.actions?.length && <section><h4>Ações e habilidades</h4>
      {monster.actions.map((action, index) => <div className="monster-action" key={index}>
        <strong>{[action.type, action.name].filter(Boolean).join(" · ")}</strong>
        <p>{action.text}</p>
        <ActionConditions ids={action.condition_ids} />
        {onLogAction && <button type="button" onClick={() => onLogAction(action)}>Registrar {action.name}</button>}
      </div>)}
    </section>}
  </article>;
}
