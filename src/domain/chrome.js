export const modules = [
  { id: "investigacao", name: "Óptica de investigação", load: 1, eye: true, stock: 1, extraStock: 1, skills: ["Investigação"], context: "Vestígio visível", effect: "+2 em Investigação ao examinar um vestígio visível.", appearance: "Lente analítica com zoom, filtro de contraste, ultravioleta e íris com anel azul." },
  { id: "antebraco", name: "Antebraço", load: 2, stock: 2, pair: true, skills: ["Atletismo", "Luta"], effect: "+2 em Atletismo e Luta. Com dois braços funcionais, +5.", appearance: "Prótese do cotovelo à mão com atuadores hidráulicos." },
  { id: "acelerador", name: "Acelerador", load: 3, stock: 1, active: true, effect: "No seu turno, mova até 6 m extras imediatamente.", appearance: "Supercapacitores na lombar e eletrodos nas coxas." },
  { id: "noturna", name: "Óptica noturna", load: 1, stock: 1, eye: true, effect: "Remove a penalidade de penumbra. Escuridão total ainda penaliza.", appearance: "Sensor de luz residual na órbita, com íris âmbar." },
  { id: "interface", name: "Dedos de interface", load: 1, stock: 1, skills: ["Tecnologia"], context: "Console por contato físico", effect: "+2 em Tecnologia ao operar um console por contato físico.", appearance: "Microconectores retráteis nas pontas dos dedos." },
  { id: "vocalizador", name: "Vocalizador", load: 1, stock: 1, skills: ["Enganação", "Diplomacia"], context: "Teste só pela voz", effect: "+2 em Enganação ou Diplomacia em testes só pela voz.", appearance: "Processador de voz e alto-falante na laringe." },
  { id: "amortecedor", name: "Amortecedor sináptico", load: 2, stock: 1, skills: ["Vontade"], context: "Resistir a efeito mental ou paranormal", effect: "+2 em Vontade contra efeitos mentais ou paranormais.", appearance: "Módulo atrás da orelha ligado ao córtex." },
  { id: "biomonitor", name: "Biomonitor pessoal", load: 2, stock: 1, skills: ["Medicina"], effect: "+2 em Medicina. Identifica aliados a até 9 m abaixo de metade dos PV.", appearance: "Sensores sob a pele do pulso e do pescoço." },
  { id: "pernas", name: "Reforço de pernas", load: 2, stock: 1, skills: ["Reflexos"], effect: "+2 em Reflexos.", appearance: "Atuadores no quadril e nos joelhos e tendões sintéticos nas panturrilhas." },
  { id: "reflexo", name: "Reflexo de combate", load: 2, stock: 1, skills: ["Iniciativa"], effect: "+2 em Iniciativa.", appearance: "Derivação espinhal da nuca à lombar." },
  { id: "coracao", name: "Coração reforçado", load: 2, stock: 1, effect: "5 PV temporários no início de cada cena de combate.", appearance: "Bomba auxiliar no peito e capilares sintéticos." },
  { id: "proximidade", name: "Sensores de proximidade", load: 2, stock: 1, effect: "+2 em Defesa.", appearance: "Emissores sob a pele dos ombros e do peito." },
  { id: "mira", name: "Mira integrada", load: 2, stock: 2, eye: true, pair: true, skills: ["Pontaria"], effect: "+2 em Pontaria. Com dois olhos funcionais, +5.", appearance: "Lente com retículo projetado e telemetria." },
  { id: "placa", name: "Placa subdérmica", load: 3, stock: 1, active: true, effect: "RD 2 contra dano físico até o fim da cena.", appearance: "Placas finas de liga sob a pele do tronco." },
];

const catalog = new Map(modules.map(part => [part.id, part]));
export const chromePart = id => catalog.get(id);
export function normalizeChromeGear(gear) {
  const installed = Array.isArray(gear?.installed) ? gear.installed : [];
  return {
    origin: "", chips: 0, ...gear,
    installed: installed.flatMap(entry => {
      if (typeof entry === "number") return entry >= 0 && entry <= 2 && modules[entry] ? [{ module: modules[entry].id }] : [];
      const part = typeof entry === "string" ? { module: entry } : entry;
      return catalog.has(part?.module) ? [part] : [];
    }),
  };
}

export const chromeLoad = installed => normalizeChromeGear({ installed }).installed
  .reduce((total, entry) => total + chromePart(entry.module).load, 0);

export function chromeRuptureDifficulty(load) {
  return load >= 5 ? 20 : load >= 3 ? 18 : load > 0 ? 15 : 0;
}

export function chromeSceneReset(gear, scene) {
  return { ...gear, scene, active: [], accelerated: false,
    crisis: gear.locked ? "ruptura" : "", anchored: false };
}

export function chromeSanCap(base, gear, permanentLoss = 0) {
  const installed = normalizeChromeGear(gear).installed;
  const adaptation = 2 * Math.min(2, installed.filter(entry => entry.module === "antebraco" && entry.original).length);
  return Math.max(0, Math.max(1, base - 4 * chromeLoad(installed) + adaptation) - permanentLoss);
}

export function chromeCount(gear, id) {
  return normalizeChromeGear(gear).installed.filter(part =>
    part.module === id && part.functional !== false && (!gear?.locked || part.original)).length;
}

export function chromeSkillBonuses(gear, skill, includeContext = false) {
  return modules.flatMap(part => {
    if (!part.skills?.includes(skill) || (part.context && !includeContext)) return [];
    const count = chromeCount(gear, part.id);
    return count ? [{ name: part.name, value: part.pair && count >= 2 ? 5 : 2, context: part.context }] : [];
  });
}

export function chromeSkillDice(attribute, modifier = 0) {
  const count = attribute + modifier;
  return { count: count > 0 ? count : Math.max(2, attribute - modifier), takeHighest: count > 0 };
}

export function chromeInstallError(gear, part, cap) {
  const { installed, tankInitialized } = normalizeChromeGear(gear);
  if (chromeLoad(installed) + part.load > 9) return "A Carga passaria de 9.";
  if (cap - 4 * part.load < 1) return "O teto de SAN ficaria abaixo de 1.";
  if (part.id === "antebraco" && tankInitialized) return "O Tanque usa apenas os antebraços originais.";
  if (part.eye && installed.filter(entry => chromePart(entry.module).eye).length >= 2) return "Os dois encaixes oculares estão ocupados.";
  if (installed.filter(entry => entry.module === part.id).length >= (part.pair ? 2 : 1)) return "Limite desse módulo atingido.";
  return "";
}

export function initializeTank(gear) {
  const normalized = normalizeChromeGear(gear);
  if (normalized.tankInitialized) return normalized;
  const others = normalized.installed.filter(entry => entry.module !== "antebraco");
  const arms = normalized.installed.filter(entry => entry.module === "antebraco");
  return {
    ...normalized,
    tankInitialized: true,
    installed: [...others, { ...arms[0], module: "antebraco", original: true }, { ...arms[1], module: "antebraco", original: true }],
  };
}

export function restoreTankSetup(gear) {
  const { tankInitialized, tankSetupUndo, ...previous } = gear;
  const installed = previous.installed.filter(part => part.module !== "antebraco");
  for (const { index, part } of tankSetupUndo.arms) {
    installed.splice(index, 0, part);
  }
  return { ...previous, installed };
}
