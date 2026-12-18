import React, { createContext, useContext, useState } from "react";
import { participantToken } from "../domain/tabletopCombat";
import { safePortrait } from "./CampaignIntroductions";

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
  const [agile, setAgile] = useState(false);
  const [brass, setBrass] = useState(false);
  const [lethal, setLethal] = useState(false);
  const strike = weapon?.unarmed;
  const withBrass = strike?.knuckles && brass;
  const useAgility = strike?.martial && agile;
  const extras = [...(weapon?.extras || [])];
  if (strike) extras.push(useAgility ? ["AGI",strike.agility] : ["FOR",strike.strength]);
  if (withBrass) extras.push(["Soqueira",1]);
  const bonus = extras.reduce((sum, [, n]) => sum + n, 0);
  const damageType = withBrass || lethal ? "letal" : "não letal";
  const fixed = Number(weapon?.formula?.match(/^\s*\d+d\d+\s*([+-]\s*\d+)\s*$/i)?.[1]?.replace(/\s/g,"") || 0);
  const [selected, setCost] = useState(0);
  const turn = character.turn;
  const state = turn?.state || {};
  const paid = !ritual && state.paid;
  const cost = ritual || paid ? 0 : selected;
  const special = paid ? paid.bonus : cost ? (cost-1)*(weapon?.melee && turn.double ? 10 : 5) : 0;
  const total = Math.max(0, Number(roll) + bonus + fixed + Number(manual) + special);
  const attack = turn?.check(state.extra ? "livre" : "padrão");
  const casts = state.casts || [];
  const cast = casts.findLast(c => c.damage && !c.hit.includes(target?.value) && (!c.targets.length || c.targets.includes(target?.value)));
  const block = turn && (ritual ? (!cast && "Conjure um ritual para este alvo antes de aplicar o dano.")
    : weapon?.handError || attack.error || (state.repeatGun && (state.lastGun !== id || state.lastTarget !== target?.value) &&
      "Segurar o Gatilho exige a mesma arma e o mesmo alvo.") || (state.meleeOnly && !weapon?.melee && "Escolha uma arma corpo a corpo para Conjuração Marcial.") || (cost ? turn.errorFor(cost) : ""));
  const valid = /^\d{1,5}$/.test(roll) && (!manual || /^-?\d{1,4}$/.test(manual));
  async function apply() {
    if (!valid || !target || !total || combat.busy || block) return;
    notify("");
    if (turn) return turn.run(resolve);
    return resolve();
  }
  async function resolve() {
    if (cost) {
      if (!await turn.pay(cost)) { notify("Gasto não confirmado. Confira o saldo e o turno."); return; }
      turn.commit({paid:{cost,bonus:special}}, cost + " PE gastos · dano pendente");
      setCost(0);
    }
    const ok = await combat.action("DAMAGE", {tokenId:target.value.slice(6), characterId:character.id,
      amount:total, source:ritual ? cast?.name || "Ritual" : (strike ? weapon.name + " · " + damageType : weapon?.name || "Outro ataque")});
    if (ok) {
      enter(""); adjust("");
      const receipt = total + " de dano aplicado · " + (ritual ? "0 PE adicionais" : (paid?.cost || cost) + " PE gastos");
      turn?.commit(ritual ? {casts:casts.map(c => c === cast ? {...c,hit:[...c.hit,target.value]} : c)}
        : {used:attack?.used, paid:null, attacked:true, extra:false, meleeOnly:false, repeatGun:false,
          attacks:(state.attacks || 0)+1, lastGun:weapon?.gun ? id : null, lastTarget:target.value}, receipt);
      notify(receipt + ". Você pode encerrar o turno.");
    } else if (cost || paid) {
      notify("PE já debitados. Reaplique o dano sem pagar novamente.");
    }
  }
  return <fieldset className="turn-damage" disabled={combat.busy || turn?.busy} onChange={()=>notify("")}>
    <legend>Dano bruto · {target?.label || "Sem alvo"}</legend>
    {!ritual && <label>Ataque <select value={id} onChange={event => { choose(event.target.value); setAgile(false); setBrass(false); setLethal(false); enter(""); adjust(""); }}>
      <option value="">Outro ataque</option>
      {weapons.map(w => <option key={w.id} value={w.id}>{w.name} · {w.formula}</option>)}
    </select></label>}
    {strike && <>
      <span>Luta · adjacente · {damageType}</span>
      {strike.martial && <label><input type="checkbox" checked={agile} onChange={e=>setAgile(e.target.checked)}/> Artista Marcial · usar AGI</label>}
      {strike.knuckles && <label><input type="checkbox" checked={brass} onChange={e=>setBrass(e.target.checked)}/> Usar soqueira (+1, letal)</label>}
      {!withBrass && <label><input type="checkbox" checked={lethal} onChange={e=>setLethal(e.target.checked)}/> Dano letal{!strike.martial && " (−5 no teste de ataque)"}</label>}
    </>}
    {turn && !ritual && weapon?.handError && <div>
      <strong>Mãos ocupadas</strong>
      {turn.held?.map(item => <button type="button" key={item.id}
        disabled={!!turn.check("movimento").error}
        onClick={() => turn.stowItem(item)}>Guardar {item.nome} · 1 movimento</button>)}
      {turn.check("movimento").error && <small>{turn.check("movimento").error}</small>}
    </div>}
    {turn && !ritual && <span>{state.extra ? "Ataque adicional" : "Ação padrão"} · {paid ? paid.cost + " PE já pagos" : cost + " PE"}</span>}
    {!ritual && !!turn?.special && !paid && <label>Ataque Especial
      <select value={cost} onChange={e=>setCost(Number(e.target.value))}>
        <option value="0">Comum · 0 PE</option>
        {Array.from({length:turn.special-1},(_,i)=><option key={i} value={i+2}>{i+2} PE · +{(i+1)*(weapon?.melee && turn.double ? 10 : 5)} no dano</option>)}
      </select></label>}
    {!!special && <span>Ataque Especial +{special}</span>}
    {ritual && cast && <span>{cast.name} · {cast.cost} PE já pagos</span>}
    {block && <strong role="alert">{block}</strong>}
    {weapon?.extraDie && <strong>Golpe Pesado · role mais um dado do mesmo tipo.</strong>}
    <label>Soma dos dados físicos <input type="number" min="0" value={roll} onChange={event => enter(event.target.value)} /></label>
    <label>Ajuste (+ bônus ou − resistência) <input type="number" placeholder="0" value={manual} onChange={event => adjust(event.target.value)} /></label>
    {!!fixed && <span>Arma {fixed>0?"+":""}{fixed}</span>}
    {extras.map(([source, value]) => <span key={source}>{source} +{value}</span>)}
    <output>{valid ? total + " de dano" : "Informe os dados"}</output>
    <button type="button" disabled={!!block || !target || !valid || !total || combat.logBusy} onClick={apply}>Aplicar dano</button>
    <small>{ritual ? "Conjure primeiro. Use este campo só para dano, sem gastar PE outra vez. A cura fica no ritual." : "Se errou, encerre o turno sem aplicar dano."} Role os dados extras na mesa. Inclua no ajuste somente valores que não aparecem acima.</small>
    {message && <strong role="status">{message}</strong>}
    {combat.error && <span role="alert">{combat.error}</span>}
  </fieldset>;
}

const menu = [
  ["armas", "Atacar"], ["rituais", "Rituais"], ["classe", "Poderes"],
  ["inventario", "Inventário"], ["status", "Defesa"], ["pericias", "Perícias"],
];

function AgentHud({character, open}) {
  const c = character.stats;
  const portrait = safePortrait(character.portrait || character.tokenImage);
  return <button type="button" className="agent-hud" onClick={open} aria-label={"Ajustar recursos de " + character.name}>
    {portrait ? <img src={portrait} alt=""/> : <b>{character.name.slice(0,2).toUpperCase()}</b>}
    <span className="agent-vitals">
      <span><strong>{character.name}</strong><small>{c.role}</small></span>
      {c.bars.map(([name,value,max])=><span key={name} data-resource={name}>
        {name}<i><i style={{width:Math.min(100,100*value/(max||1))+"%"}}/></i>
        <b>{value}/{max}</b>
      </span>)}
    </span>
    <span className="agent-details">
      {[["Defesa",c.defense],["Esquiva",c.dodge],["Bloqueio",c.block],["Desloc.",c.move+" m"],["PE usados",c.spent+"/"+c.limit]].map(([name,value])=>
        <span key={name} title={name} data-abbr={({Defesa:"Def",Esquiva:"Esq",Bloqueio:"Bloq","Desloc.":"Mov","PE usados":"PE"})[name]}>{name}<b>{value ?? "—"}</b></span>)}
    </span>
  </button>;
}

export default function TurnDock({ commandRequest, combat, view, manager, character, userId, activeToken, inspect,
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
  const monster = directing && ["enemy","npc"].includes(activeToken?.kind);
  const [victim,chooseVictim]=useState("");
  const [hit,setHit]=useState("");
  const players=view.participants.filter(p=>p.characterId && order.includes(p.userId));
  const busy = combat.busy || combat.logBusy || character?.turn?.busy;
  React.useEffect(()=>{ if (commandRequest && own) { collapse(false); setTab(""); } },[commandRequest,own]);
  if (!manager && !joined) return null;
  const c = character?.stats;
  const expanded = !collapsed && (own || directing || tab);
  const close = () => { setTab(""); pick(false); };
  const toggle = key => { pick(false); setTab(tab === key ? "" : key); };
  return <section className={"turn-dock"+(joined && c ? " with-agent" : "")+(tab && !picking ? " action-open" : "")} aria-label="Comandos de turno" onKeyDown={event => {
    if (event.key === "Escape") { if (picking) pick(false); else close(); }
  }}>
    {expanded && tab && <div hidden={picking} className="turn-tray vt-session" key={tab}>
      <div className="turn-tray-title">
        <strong>{menu.find(x => x[0] === tab)?.[1]}</strong>
        {own && (tab === "armas" || tab === "rituais") &&
          <button type="button" onClick={() => pick(true)}>{target?.label || "Escolher alvo no mapa"}</button>}
        <button type="button" onClick={close}>Voltar ao mapa</button>
      </div>
      {own && character.turn?.state.message && <strong role="status">{character.turn.state.message}</strong>}
      {own && character.turn && ["classe","armas","rituais"].includes(tab) && character.turn.options.map(option =>
        <div key={option.name}>
          <button type="button" disabled={character.turn.busy || !!option.error} onClick={option.use}>
            {option.name} · +1 {option.label} · {option.cost} PE
          </button>
          {option.error && <small>{option.error}</small>}
        </div>)}
      {own && (tab === "armas" || (tab === "rituais" && target)) && <Damage key={tab} ritual={tab==="rituais"} combat={combat} character={character} weapons={tab==="armas" ? character.weapons || [] : []} target={target} />}
      {monster && tab==="armas" && <fieldset className="turn-damage" disabled={busy || spent["Padrão"]}>
        <legend>Ataque de {activeToken.name}</legend>
        <label>Alvo <select value={victim} onChange={e=>chooseVictim(e.target.value)}><option value="">Escolher jogador</option>{players.map(p=><option key={p.characterId} value={p.characterId}>{p.nome}</option>)}</select></label>
        <label>Dano final após resistência <input type="number" min="1" max="9999" value={hit} onChange={e=>setHit(e.target.value)}/></label>
        <button type="button" disabled={!players.some(p=>p.characterId===victim)||!/^[1-9]\d{0,3}$/.test(hit)} onClick={async()=>{if(await combat.action("NPC_DAMAGE",{tokenId:activeToken.id,characterId:victim,amount:Number(hit)})){mark(prev=>({...prev,"Padrão":true}));setHit("");}}}>Aplicar dano</button>
      </fieldset>}
      {!monster && <Target.Provider value={target}>
        {tab === "classe" && controls.turnEffortControls}
        <div className="vt-action-content">{renderPanel?.(tab)}</div>
      </Target.Provider>}
    </div>}
    <div className="turn-line">
      {joined && c && <AgentHud character={character} open={()=>{collapse(false);toggle("status");}}/>}
      <strong aria-live="polite">{ended ? "Rodada concluída" : own ? <>Seu turno<span className="turn-agent-name"> · {character.name}</span></> :
        directing ? "Turno · " + (view.current?.nome || "Mestre") : "Aguardando sua vez"}</strong>

      {!own && joined && !directing && <button type="button" onClick={() => { collapse(false); toggle("status"); }}>Reações</button>}
      {own && character.turn && expanded && !picking && <>
        {["Padrão","Movimento"].map((label,i) => {
          const {available,check,commit,busy} = character.turn;
          const action = check(label.toLowerCase());
          const count = i ? available.move : available.standard;
          return <button key={label} type="button" aria-pressed={!count} disabled={busy || !count}
            title="Gastar ação resolvida verbalmente na mesa"
            aria-label={label+" "+count} data-short={i ? "Mov. "+count : "Padrão "+count}
            onClick={()=>commit({used:action.used},label + " usado na mesa")}>{label} {count}</button>;
        })}
        {!tab && character.turn.state.message && <small role="status">{character.turn.state.message}</small>}
      </>}
      {expanded && !ended && !picking && (own || monster) && (own && character.turn ? ["Defesa especial"] : ["Padrão","Movimento","Defesa especial"]).map(name =>
        <button type="button" key={name} aria-pressed={!!spent[name]} title="Marcar ou desmarcar ação utilizada"
          aria-label={name} data-short={name==="Defesa especial" ? "Def. esp." : name}
          onClick={() => mark({ ...spent, [name]: !spent[name] })}>{spent[name] ? "✓ " : "○ "}{name}</button>)}
      {(own || directing) && <button type="button" className="turn-fold" aria-label={collapsed ? "Mostrar comandos" : "Recolher"} data-short={collapsed ? "Mostrar" : "−"} onClick={() => { close(); collapse(!collapsed); }}>
        {collapsed ? "Mostrar comandos" : "Recolher"}</button>}
    </div>
    {expanded && <div className="turn-commands">
      {picking ? <><span>Selecione um inimigo visível no mapa.</span><button type="button" onClick={() => pick(false)}>Cancelar alvo</button></> :
        <>
          {own && renderPanel && menu.map(([key,label]) => <button type="button" key={key}
            aria-pressed={tab === key} onClick={() => toggle(key)}>{label}</button>)}
          {own && <button type="button" disabled={!canMove} title={!canMove ? "Movimento indisponível" : undefined}
            onClick={() => { close(); move(); }}>Mover token</button>}
          {monster && !ended && <button type="button" onClick={()=>toggle("armas")}>Atacar</button>}
          {monster && <button type="button" onClick={() => inspect(activeToken)}>Ações e ficha da ameaça</button>}
          {directing && <button type="button" onClick={controls.manage}>Gerenciar combate</button>}
          {ended ? manager && <button className="turn-end" type="button" disabled={busy} onClick={controls.onAdvanceRound}>Próxima rodada</button>
            : (own || directing) && <button className="turn-end" type="button" disabled={busy || !view.currentId || done.includes(view.currentId)}
              onClick={own ? controls.onFinishOwnTurn : controls.onFinishCurrentTurn}>Encerrar turno</button>}
        </>}
    </div>}
  </section>;
}
