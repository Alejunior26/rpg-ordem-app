import React, { useState } from "react";

export const modules = [
  { name: "Óptica de inspeção", load: 1, effect: "+2 em Investigação ao examinar um vestígio visível." },
  { name: "Antebraço industrial", load: 2, effect: "+5 em Atletismo para erguer, sustentar ou mover uma carga." },
  { name: "Acelerador de reflexos", load: 3, effect: "Gaste 1 SAN para se deslocar 6 m extras no seu turno." },
];
export function chromeLoad(installed) {
  return installed.reduce((total, key) => total + (modules[key]?.load || 0), 0);
}
export default function ChromePanel({ gear, setGear, base, effectiveCap, san, setSan, nex, setNex }) {
  const [pending, setPending] = useState(null);
  const load = chromeLoad(gear.installed);
  const cap = effectiveCap ?? base - load * 4;
  const drain = load >= 5 ? 3 : load >= 3 ? 2 : Number(load > 0);
  const dt = [0, 15, 18, 20][drain];
  const change = (patch) => setGear({ ...gear, ...patch });
  const spend = (amount, note, patch = {}) => {
    setSan(Math.max(0, Math.min(san, cap) - amount));
    change({ ...patch, note });
  };
  function install(key) {
    const part = modules[key];
    const ceiling = cap - part.load * 4;
    if (ceiling < 1 || load + part.load > 9) return;
    const rolls = Array.from({ length: part.load }, () => 1 + Math.floor(Math.random() * 4));
    setSan(Math.max(0, Math.min(san, ceiling) - rolls.reduce((a,b) => a+b,0)));
    setPending(null);
    change({ installed: [...gear.installed, key], note: part.name + " instalada. Choque cirúrgico: " + rolls.join(" + ") + " SAN." });
  }
  const gain = gear.origin === "agente" ? 5 : 10;
  return <details className="chrome-panel"><summary>Cromo e Véus</summary>
    <p>Carga {load}/9 · SAN de classe {base} · Teto efetivo {cap}</p>
    {modules.map((part,key) => {
      const count = gear.installed.filter(i => i === key).length;
      return <div className="chrome-module" key={part.name}><strong>{part.name}{count > 0 && " ×" + count}</strong>
        <small>{part.effect} Uma vez por cena por modelo. Teto −{4*part.load} · cirurgia {part.load}d4 SAN.</small>
        <button type="button" disabled={cap - 4*part.load < 1 || load + part.load > 9} onClick={() => setPending(key)}>Instalar</button>
        {pending === key && <div>
          <p>Após a instalação, o teto será {cap - 4 * part.load}. A cirurgia tira mais {part.load} a {4 * part.load} SAN atual.</p>
          <button type="button" onClick={() => install(key)}>Confirmar cirurgia</button>
          <button type="button" onClick={() => setPending(null)}>Cancelar</button>
        </div>}
        {count > 0 && <button type="button" onClick={() => { setSan(san); change({ installed: gear.installed.filter((_,i) => i !== gear.installed.indexOf(key)), note: "Módulo removido. O teto sobe, a SAN atual permanece." }); }}>Remover</button>}
      </div>;
    })}
    {load > 0 && <><p>Exposição ao Chiado: −{drain} SAN uma vez por cena. Em zero, Vontade DT {dt}.</p>
      <button disabled={gear.exposure} onClick={() => spend(drain,"Exposição registrada.",{ exposure:true })}>Registrar exposição</button>
      {gear.installed.includes(2) && <button disabled={san < 1 || gear.accelerated || gear.locked} onClick={() => spend(1,"Acelerador ativado.",{accelerated:true})}>Ativar acelerador</button>}
      <button onClick={() => change({exposure:false,accelerated:false,note:"Nova cena."})}>Nova cena</button>
      {san === 0 && <p role="alert">Enlouquecendo. Conte os inícios de turno. Vontade DT {dt}. No primeiro teste de crise falho, repita Vontade ao fim do próximo turno. Duas falhas travam os módulos.</p>}</>}
    {load > 0 && <p><label><input type="checkbox" checked={Boolean(gear.locked)} onChange={e => change({locked:e.target.checked})}/> Módulos travados após duas falhas</label></p>}
    <p><label>Arquétipo inicial <select disabled={gear.chips > 0} value={gear.origin} onChange={e => change({origin:e.target.value})}><option value="">Escolher</option><option value="agente">Agente da Ordem</option><option value="civil">Civil</option></select></label></p>
    <button disabled={!gear.origin || nex + gain > 65} onClick={() => {setNex(nex + gain);change({chips:gear.chips+1,note:"Véu instalado. Revise os atributos, poderes e perícias dos patamares e faça o teste de legibilidade."});}}>Consumir Véu recebido{gear.origin && " (+" + gain + "% NEX)"}</button>
    <small>Véus consumidos nesta ficha: {gear.chips}. O mestre controla os cartuchos disponíveis na missão.</small>
    {gear.note && <p role="status">{gear.note}</p>}
  </details>;
}
