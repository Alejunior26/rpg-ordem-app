import React, { useState } from "react";
import { chromeCount, chromeInstallError, chromeLoad, chromeRuptureDifficulty, chromeSanCap, chromeSceneReset, initializeTank, modules, normalizeChromeGear, restoreTankSetup } from "../domain/chrome";

export default function ChromePanel({ gear: input, session = false, setGear, base, permanentLoss = 0, effectiveCap, san, setSan, nex, setNex, manager = false, scene = "", combatScene = "", ownTurn = true, onChange, children }) {
  const [pending, setPending] = useState(null);
  const [location, setLocation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const gear = normalizeChromeGear(input);
  const load = chromeLoad(gear.installed);
  const cap = effectiveCap ?? chromeSanCap(base, gear, permanentLoss);
  const dt = chromeRuptureDifficulty(load);
  const liveScene = scene || gear.scene || "";
  const sameScene = !scene || gear.scene === scene;
  const active = sameScene ? gear.active || (gear.accelerated ? ["acelerador"] : []) : [];
  const crisis = sameScene ? gear.crisis : (gear.locked ? "ruptura" : "");
  const warned = crisis === "aviso" && san === 0;

  async function change(patch, nextSan = san, note = "") {
    const next = { ...(sameScene ? gear : chromeSceneReset(gear, liveScene)),
      scene: liveScene, ...patch, ...(note ? { note } : {}) };
    if (patch.tankInitialized === false) {
      delete next.tankInitialized;
      delete next.tankSetupUndo;
    }
    if (nextSan > 0 && next.crisis === "aviso") {
      next.crisis = "";
      next.anchored = false;
    }
    if (!onChange) {
      setGear(next);
      if (nextSan !== san) setSan(nextSan);
      return true;
    }
    setBusy(true);
    setError("");
    try {
      await onChange(next, nextSan, note);
      return true;
    } catch (failure) {
      setError(failure.message || "Não foi possível atualizar o cromo.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function install(part) {
    if (chromeInstallError(gear, part, cap)) return;
    const ceiling = cap - part.load * 4;
    if (await change({ installed: [...gear.installed, { module: part.id, location }],
      ...(part.id === "coracao" && combatScene ? { tempScene: combatScene, tempSpent: 5 } : {}) },
      Math.min(san, ceiling),
      `${part.name} instalado. Role ${part.load}d4 na mesa e desconte o resultado da SAN atual.`)) setPending(null);
  }

  function configureTank() {
    const next = initializeTank(gear);
    const ceiling = chromeSanCap(base, next, permanentLoss);
    const appliedSan = san === cap ? ceiling : Math.min(san, ceiling);
    const tankSetupUndo = { san, appliedSan, appliedCap: ceiling,
      arms: gear.installed.flatMap((part, index) => part.module === "antebraco" ? [{ index, part }] : []) };
    void change({ ...next, tankSetupUndo }, appliedSan, "Braços originais do Tanque configurados. Adaptação +4 SAN máxima.");
  }

  const undo = gear.tankInitialized && Array.isArray(gear.tankSetupUndo?.arms) ? restoreTankSetup(gear) : null;
  const undoExceedsLoad = undo && chromeLoad(undo.installed) > 9;
  const originalArms = gear.installed.filter(part => part.original && part.module === "antebraco").length;
  const staleTankSetup = gear.tankInitialized && !undo && originalArms === 0;
  function undoTank() {
    const ceiling = chromeSanCap(base, undo, permanentLoss);
    const { san: originalSan, appliedSan, appliedCap } = gear.tankSetupUndo;
    const nextSan = cap === appliedCap && san === appliedSan ? originalSan : san;
    void change({ installed: undo.installed, tankInitialized: false }, Math.min(nextSan, ceiling), "Configuração dos braços do Tanque desfeita.");
  }

  const gain = gear.origin === "agente" ? 5 : 10;
  return <details className="chrome-panel"><summary>Cromo e Véus</summary>
    <fieldset disabled={busy} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
    <p>Carga {load}/9 · SAN de classe {base} · Teto efetivo {cap}</p>
    {busy && <p role="status">Salvando cromo na ficha…</p>}
    {error && <p role="alert">{error}</p>}
    {gear.note && <p role="status">{gear.note}</p>}
    {gear.tankInitialized && <p>Tanque · +{2 * originalArms} SAN máxima pelos braços originais presentes.</p>}
    {manager && !gear.tankInitialized && <button type="button" disabled={chromeLoad(initializeTank(gear).installed) > 9}
      onClick={() => { if (window.confirm("Configurar esta ficha como o Tanque e instalar os dois braços originais sem choque cirúrgico?")) configureTank(); }}>
      Configurar braços originais do Tanque
    </button>}
    {manager && undo && <button type="button" disabled={undoExceedsLoad} onClick={undoTank}>Desfazer configuração do Tanque</button>}
    {manager && undoExceedsLoad && <small>Remova cromo suficiente para restaurar os antebraços anteriores dentro do limite de Carga 9.</small>}
    {manager && staleTankSetup && <button type="button"
      onClick={() => void change({ tankInitialized: false }, san, "Marca antiga do Tanque limpa. SAN e módulos instalados preservados.")}>
      Limpar configuração antiga do Tanque
    </button>}
    {manager && gear.tankInitialized && !undo && !staleTankSetup &&
      <small>Os antebraços originais desta configuração antiga podem ser removidos para liberar a opção de limpar a marca do Tanque.</small>}
    {load > 0 && san === 0 && <p role="alert">Enlouquecendo · Vontade DT {dt}. {warned ? "Repita no fim do próximo turno ou após a próxima ação relevante." : "Conte os inícios de turno conforme a regra de Sanidade."}</p>}
    {load > 0 && san > 0 && san * 2 < cap && <p>Perturbado · SAN abaixo da metade do teto.</p>}
    {load > 0 && <p>Em SAN zero · teste de Vontade DT {dt} para evitar a ruptura.</p>}
    {gear.locked && <p>Ruptura · módulos opcionais travados. Nos dois turnos após a ruptura, use a ação padrão para se orientar, largar o que segura e recuar.</p>}
    {children}
    {manager && load > 0 && <>
      <button type="button" onClick={() => change({ ...chromeSceneReset(gear, scene || String(Date.now())), manualCombatScene: "" }, san, "Nova cena de cromo.")}>Nova cena</button>
      {!scene && chromeCount(gear, "coracao") > 0 && !gear.manualCombatScene && <button type="button"
        onClick={() => change({ manualCombatScene: String(Date.now()) }, san, "Cena de combate iniciada. Coração reforçado concede 5 PV temporários.")}>Iniciar cena de combate</button>}
      {san === 0 && !gear.locked && crisis !== "resistiu" && <>
        <button type="button" onClick={() => change({ crisis: "resistiu", anchored: false }, san, "Vontade bem-sucedida. Ruptura evitada nesta cena.")}>Registrar sucesso em Vontade</button>
        <button type="button" onClick={() => change(warned ? { crisis: "ruptura", locked: true } : { crisis: "aviso", anchored: false }, san,
          warned ? "Segunda falha em Vontade. Módulos opcionais travados." : "Primeira falha em Vontade. Repita no fim do próximo turno ou após a próxima ação relevante.")}>
          {warned ? "Registrar segunda falha" : "Registrar primeira falha"}
        </button>
        {warned && <button type="button" disabled={gear.anchored} onClick={() => change({ anchored: true }, san, "Aliado gastou ação padrão para ancorar. +5 no segundo teste de Vontade.")}>Ancorar (+5)</button>}
        {warned && gear.anchored && <p>+5 no segundo teste de Vontade.</p>}
      </>}
      {gear.locked && <button type="button" onClick={() => change({ locked: false, crisis: "", anchored: false }, san, "Módulos recalibrados após 10 minutos em segurança.")}>Recalibrar após 10 minutos</button>}
    </>}
    {modules.map(part => {
      const entries = gear.installed.map((entry, index) => ({ ...entry, index })).filter(entry => entry.module === part.id);
      if (session && !entries.length) return null;
      const blocked = chromeInstallError(gear, part, cap);
      return <div className="chrome-module" key={part.id}>
        <strong title={part.appearance}>{part.name}{entries.length > 0 && " ×" + entries.length}</strong>
        <small>{part.effect} {part.active && "1 SAN, uma vez por cena."} Carga {part.load} · teto −{4 * part.load} · cirurgia {part.load}d4 SAN (rolagem na mesa).</small>
        {!session && <button type="button" disabled={Boolean(blocked)} onClick={() => setPending(part.id)}>Instalar</button>}
        {!session && blocked && <small>{blocked}</small>}
        {pending === part.id && <div>
          <p>Nova Carga {load + part.load} · teto {cap - 4 * part.load} SAN. Depois de confirmar, role {part.load}d4 na mesa e desconte o resultado da SAN atual na ficha.</p>
          <label>Local da cirurgia <select value={location} onChange={event => setLocation(event.target.value)}>
            <option value="">A definir</option><option value="Clínica do Beco">Clínica do Beco</option><option value="Oficina B1.5">Oficina B1.5</option>
          </select></label>
          {location === "Clínica do Beco" && <p>Doc · sem teste.</p>}
          {location === "Oficina B1.5" && <p>Medicina DT 20 e Tecnologia DT 15. Com Doc por rádio, Medicina DT 15.</p>}
          <button type="button" disabled={Boolean(blocked)} onClick={() => install(part)}>Confirmar cirurgia</button>
          <button type="button" onClick={() => setPending(null)}>Cancelar</button>
        </div>}
        {entries.map(entry => <div key={entry.index}>
          {(entry.original || entry.location) && <small>{entry.original ? "Braço original · " : ""}{entry.location}</small>}
          {manager && part.pair && <label><input type="checkbox" checked={entry.functional !== false} onChange={event => {
            const functional = event.target.checked;
            void change({ installed: gear.installed.map((item, index) => index === entry.index ? { ...item, functional } : item) },
              san, `${part.name} ${functional ? "funcional" : "inoperante"}.`);
          }} /> Funcional</label>}
          {!session && <button type="button" onClick={() => change({ installed: gear.installed.filter((_, index) => index !== entry.index),
            active: active.filter(id => id !== part.id) }, san, `${part.name} removido. SAN atual preservada.`)}>Remover</button>}
        </div>)}
        {part.active && entries.length > 0 && <>
          <button type="button" disabled={!chromeCount(gear, part.id) || san < 1 || active.includes(part.id) || (part.id === "acelerador" && !ownTurn)}
            onClick={() => change({ active: [...active, part.id] }, san - 1, `${part.name} ativado por 1 SAN. ${part.effect}`)}>Ativar {part.name} · 1 SAN</button>
          {active.includes(part.id) && !gear.locked && <small>{part.id === "placa" ? "RD física 2 até o fim da cena." : "Deslocamento extra de até 6 m nesta ativação."}</small>}
        </>}
      </div>;
    })}
    {setNex && <>
      <p><label>Arquétipo inicial <select disabled={gear.chips > 0} value={gear.origin} onChange={e => change({ origin: e.target.value })}><option value="">Escolher</option><option value="agente">Agente da Ordem</option><option value="civil">Civil</option></select></label></p>
      <button disabled={!gear.origin || nex + gain > 65} onClick={() => { setNex(nex + gain); change({ chips: gear.chips + 1 }, san, "Véu instalado. Revise a progressão e faça o teste de legibilidade."); }}>Consumir Véu recebido{gear.origin && " (+" + gain + "% NEX)"}</button>
      <small>Véus consumidos nesta ficha: {gear.chips}. O mestre controla os cartuchos disponíveis na missão.</small>
    </>}
    </fieldset>
  </details>;
}
