import { useState } from "react";

export default function ActionChoices({ name, rule, context, optionsFor, onUse, errorFor, busy, initial }) {
  const [draft, setDraft] = useState(initial || {});
  const [message, setMessage] = useState("");
  const fields = typeof rule.fields === "function" ? rule.fields({ ...context, draft }) : rule.fields;
  const entries = fields.map(field => {
    const options = field.options?.map(label => ({ value: label, label })) || optionsFor(field.kind);
    const selected = (field.fixed ? options.map(option => option.value) : draft[field.label] || []).filter(value =>
      ["text", "number"].includes(field.kind) || value.startsWith("scene:") ||
      options.some(option => option.value === value));
    const names = selected.map(value => {
      if (field.kind === "text") return value.trim();
      if (field.kind === "number") return value !== "" && Number.isInteger(Number(value)) &&
        Number(value) >= field.minimum && Number(value) <= field.maximum ? value : "";
      return value.startsWith("scene:") ? value.slice(6).trim() : options.find(option => option.value === value)?.label;
    }).filter(Boolean);
    return { field, options, selected, names };
  });
  const choices = entries.map(({ selected }) => selected);
  const complete = entries.every(({ field, names }) =>
    names.length >= (field.min ?? (field.optional ? 0 : 1)) && names.length <= (field.max ?? 1));
  const cost = typeof rule.cost === "function" ? rule.cost({ ...context, choices }) : rule.cost || 0;
  const error = complete ? rule.validate?.(choices) || errorFor(cost, rule.reaction) : "";
  const update = (label, next) => {
    setDraft(previous => ({ ...previous, [label]: next }));
    setMessage("");
  };

  return <details className="sheet-rule-panel sheet-action-choices">
    <summary>{rule.binding ? "Configurar" : "Usar"} {name}</summary>
    <form onSubmit={async event => {
      event.preventDefault();
      if (!complete || error || busy) return;
      const effect = entries.filter(({ names }) => names.length)
        .map(({ field, names }) => `${field.label}: ${names.join(", ")}`).join(" · ");
      if (await onUse(name, cost, effect, rule.reaction, Object.fromEntries(entries.map(({ field, selected }) => [field.label, selected])))) {
        if (rule.sheetOnly) setDraft({});
        setMessage(rule.binding ? "Escolha salva." : name === "Primeiros Socorros" ? "Teste enviado. A ficha do aliado verifica a DT da cena ao sincronizar." : "Uso registrado.");
      }
    }}>
      <div className="sheet-rule-fields">
        {entries.map(({ field, options, selected }) => {
          const { label, kind, max } = field;
          const external = selected.find(value => value.startsWith("scene:"));
          const canNameTarget = !rule.sheetOnly && ["ally", "selfOrAlly", "enemy", "person", "personOrItem", "item", "melee", "firearm", "weapon", "explosive", "anyRitual"].includes(kind);
          if (field.fixed) return <small key={label}>{label} · {options[0]?.label || "Escolha a arma favorita no inventário"}</small>;
          if (kind === "text") return <label key={label}>{label}
            <input value={selected[0] || ""} maxLength={80} onChange={event => update(label, [event.target.value])} />
          </label>;
          if (kind === "number") return <label key={label}>{label}
            <input type="number" value={selected[0] || ""} min={field.minimum} max={field.maximum} step="1"
              onChange={event => update(label, [event.target.value])} />
          </label>;
          if (max !== undefined) return <fieldset key={label}>
            <legend>{label}{Number.isFinite(max) && ` · até ${max}`}</legend>
            {options.map(option => <label className="sheet-action-option" key={option.value}>
              <input type="checkbox" checked={selected.includes(option.value)}
                disabled={!selected.includes(option.value) && selected.length >= max}
                onChange={event => update(label, event.target.checked ? [...selected, option.value] : selected.filter(value => value !== option.value))} />
              {option.label}
            </label>)}
            {canNameTarget && max > 0 && <label>Outros na cena
              <input value={external?.slice(6) || ""} maxLength={80}
                disabled={!external && selected.length >= max}
                onChange={event => update(label, [...selected.filter(value => !value.startsWith("scene:")),
                  ...(event.target.value ? [`scene:${event.target.value}`] : [])])} />
            </label>}
          </fieldset>;
          return <div key={label}>
            <label>{label}
              <select value={external ? "scene:" : selected[0] || ""} onChange={event => update(label, event.target.value ? [event.target.value] : [])}>
                <option value="">Selecione</option>
                {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
                {canNameTarget && <option value="scene:">Outro na cena</option>}
              </select>
            </label>
            {external && <label>Identificação na cena
              <input value={external.slice(6)} maxLength={80} onChange={event => update(label, [`scene:${event.target.value}`])} />
            </label>}
          </div>;
        })}
      </div>
      {rule.note && <p>{rule.note}</p>}
      <button type="submit" disabled={busy || !complete || Boolean(error)}>
        {rule.binding ? "Salvar escolha" : `Registrar ${name}`}{cost > 0 ? ` · ${cost} PE` : ""}
      </button>
      {(error || message) && <p role="status">{error || message}</p>}
    </form>
  </details>;
}
