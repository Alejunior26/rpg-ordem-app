import React, { createContext, useContext, useState } from "react";
import { participantToken } from "../domain/tabletopCombat";
import { safePortrait } from "./CampaignIntroductions";
import "./turnDock.css";

const Target = createContext(null);

export function MapTargetButton({ options, onChoose }) {
  const target = useContext(Target);
  if (!target || !options.some(option => option.value === target.value)) return null;
  return <button type="button" onClick={() => onChoose(target.value)}>Usar {target.label}</button>;
}

export function InitiativeRail({ view, scene, tokens, manager, round, done, focus }) {
  return <div className="turn-rail" aria-label="Ordem de iniciativa" role="group">
    <b>Rodada {round}</b>
    {view.order.map(p => {
      const token = participantToken(p, scene, tokens, manager);
      const portrait = safePortrait(token?.asa_tabletop_player_art?.portrait);
      const finished = done.includes(p.userId);
      return <button key={p.userId} type="button" disabled={!token}
        aria-current={!finished && view.currentId === p.userId ? "step" : undefined}
        onClick={() => focus(token)}>
        {portrait ? <img src={portrait} alt="" /> : <i>{p.nome?.slice(0,1)}</i>}
        {p.nome}{finished && " ✓"}
      </button>;
    })}
    {!manager && !view.current && <span>Turno do mestre</span>}
  </div>;
}

function Damage({ weapons, target, combat, character, ritual }) {
  const [message, notify] = useState("");
  const [id, choose] = useState("");
  const [roll, enter] = useState("");
  const [manual, adjust] = useState("");
  const weapon = weapons.find(w => w.id === id);
  const bonus = weapon?.extras?.reduce((sum, [, n]) => sum + n, 0) || 0;
  const fixed = Number(weapon?.formula?.match(/^\s*\d+d\d+\s*([+-]\s*\d+)\s*$/i)?.[1]?.replace(/\s/g,"") || 0);
  const total = Math.max(0, Number(roll) + bonus + fixed + Number(manual));
  const valid = /^\d{1,5}$/.test(roll) && (!manual || /^-?\d{1,4}$/.test(manual));
  async function apply() {
    if (!valid || !target || !total || combat.busy) return;
    notify("");
    const ok = await combat.action("DAMAGE", {tokenId:target.value.slice(6), characterId:character.id,
      amount:total, source:ritual ? "Ritual" : weapon?.name || "Outro ataque"});
    if (ok) {
      enter(""); adjust("");
      notify(total + " de dano aplicado. Você pode encerrar o turno.");
    }
  }
  return <fieldset className="turn-damage" disabled={combat.busy} onChange={()=>notify("")}>
    <legend>Dano bruto · {target?.label || "Sem alvo"}</legend>
    {!ritual && <label>Ataque <select value={id} onChange={event => { choose(event.target.value); enter(""); adjust(""); }}>
      <option value="">Outro ataque</option>
      {weapons.map(w => <option key={w.id} value={w.id}>{w.name} · {w.formula}</option>)}
    </select></label>}
    {weapon?.extraDie && <strong>Golpe Pesado · role mais um dado do mesmo tipo.</strong>}
    <label>Soma dos dados físicos <input type="number" min="0" value={roll} onChange={event => enter(event.target.value)} /></label>
    <label>Ajuste (+ bônus ou − resistência) <input type="number" placeholder="0" value={manual} onChange={event => adjust(event.target.value)} /></label>
    {!!fixed && <span>Arma {fixed>0?"+":""}{fixed}</span>}
    {weapon?.extras?.map(([source, value]) => <span key={source}>{source} +{value}</span>)}
    <output>{valid ? total + " de dano" : "Informe os dados"}</output>
    <button type="button" disabled={!target || !valid || !total || combat.logBusy} onClick={apply}>Aplicar dano</button>
    <small>{ritual ? "Conjure primeiro. Use este campo só para dano, sem gastar PE outra vez. A cura fica no ritual." : "Se errou, encerre o turno sem aplicar dano."} Role os dados extras na mesa. Inclua no ajuste somente valores que não aparecem acima.</small>
    {message && <strong role="status">{message}</strong>}
    {combat.error && <span role="alert">{combat.error}</span>}
  </fieldset>;
}

const menu = [
  ["armas", "Atacar"], ["rituais", "Rituais"], ["classe", "Poderes"],
  ["inventario", "Inventário"], ["status", "Defesa"], ["pericias", "Perícias"],
];

export default function TurnDock({ combat, view, manager, character, userId, activeToken, inspect,
  controls, renderPanel, target, picking, pick, move, canMove }) {
  const [tab, setTab] = useState("");
  const [collapsed, collapse] = useState(false);
  const [spent, mark] = useState({});
  const { turn_done_by: done = [], turn_order: order = [] } = combat.state;
  const joined = character?.id && view.participants.some(p => p.userId === userId &&
    (p.characterId ? p.characterId === character.id : p.nome === character.name));
  const own = joined && view.currentId === userId && !done.includes(userId);
  const ended = order.every(id => done.includes(id));
  const directing = manager && !own;
  const monster = directing && activeToken?.kind === "enemy";
  const busy = combat.busy || combat.logBusy;
  if (!manager && !joined) return null;
  const c = character?.stats;
  const expanded = !collapsed && (own || directing || tab);
  const close = () => { setTab(""); pick(false); };
  const toggle = key => { pick(false); setTab(tab === key ? "" : key); };
  return <section className="turn-dock" aria-label="Comandos de turno" onKeyDown={event => {
    if (event.key === "Escape") { if (picking) pick(false); else close(); }
  }}>
    {expanded && tab && <div hidden={picking} className="turn-tray vt-session" key={tab}>
      <div className="turn-tray-title">
        <strong>{menu.find(x => x[0] === tab)?.[1]}</strong>
        {(tab === "armas" || tab === "rituais") &&
          <button type="button" onClick={() => pick(true)}>{target?.label || "Escolher alvo no mapa"}</button>}
        <button type="button" onClick={close}>Voltar ao mapa</button>
      </div>
      {own && (tab === "armas" || (tab === "rituais" && target)) && <Damage key={tab} ritual={tab==="rituais"} combat={combat} character={character} weapons={tab==="armas" ? character.weapons || [] : []} target={target} />}
      <Target.Provider value={target}>
        {controls.turnEffortControls}
        <div className="vt-action-content">{renderPanel?.(tab)}</div>
      </Target.Provider>
    </div>}
    <div className="turn-line">
      {own && character.portrait && <img src={character.portrait} alt="" />}
      <strong aria-live="polite">{ended ? "Rodada concluída" : own ? "Seu turno · " + character.name :
        directing ? "Turno · " + (view.current?.nome || "Mestre") : "Aguardando sua vez"}</strong>
      {own && c && <div className="turn-bars">{c.bars.map(([label, value, max]) =>
        <span key={label}>{label} {value}/{max}<meter min="0" max={max || 1} value={value} /></span>)}
        <span>{c.move} m · PE gastos {c.spent}/{c.limit}</span></div>}
      {!own && joined && !directing && <button type="button" onClick={() => { collapse(false); toggle("status"); }}>Reações</button>}
      {expanded && !ended && !picking && (own || monster) && ["Padrão","Movimento","Defesa especial"].map(name =>
        <button type="button" key={name} aria-pressed={!!spent[name]} title="Marcar ou desmarcar ação utilizada"
          onClick={() => mark({ ...spent, [name]: !spent[name] })}>{spent[name] ? "✓ " : "○ "}{name}</button>)}
      {(own || directing) && <button type="button" className="turn-fold" onClick={() => { close(); collapse(!collapsed); }}>
        {collapsed ? "Mostrar comandos" : "Recolher"}</button>}
    </div>
    {expanded && <div className="turn-commands">
      {picking ? <><span>Selecione um inimigo visível no mapa.</span><button type="button" onClick={() => pick(false)}>Cancelar alvo</button></> :
        <>
          {own && renderPanel && menu.map(([key,label]) => <button type="button" key={key}
            aria-pressed={tab === key} onClick={() => toggle(key)}>{label}</button>)}
          {own && <button type="button" disabled={!canMove} title={!canMove ? "Movimento indisponível" : undefined}
            onClick={() => { close(); move(); }}>Mover token</button>}
          {monster && <button type="button" onClick={() => inspect(activeToken)}>Ações e ficha da ameaça</button>}
          {directing && <button type="button" onClick={controls.manage}>Gerenciar combate</button>}
          {ended ? manager && <button className="turn-end" type="button" disabled={busy} onClick={controls.onAdvanceRound}>Próxima rodada</button>
            : (own || directing) && <button className="turn-end" type="button" disabled={busy || !view.currentId || done.includes(view.currentId)}
              onClick={own ? controls.onFinishOwnTurn : controls.onFinishCurrentTurn}>Encerrar turno</button>}
        </>}
    </div>}
  </section>;
}
