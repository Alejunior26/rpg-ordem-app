export const AFFINITY_ELEMENTS = ["Conhecimento", "Energia", "Morte", "Sangue"];
export const STARTING_AFFINITY = { element: "", active: false };
export const STARTING_HEALTH = { condition: "normal", scene: "", round: 0, turns: 0, stabilizations: 0 };
export const STARTING_REST = { quality: "normal", slept: false, relaxed: false, companions: 0, favoriteMeal: false, other: 0 };

export function applyParanormalSanityLoss(sanity, loss, permanentLoss, unscarredCap) {
  const current = Math.min(sanity.current, unscarredCap - sanity.permanentLoss);
  return {
    ...sanity,
    current: Math.max(0, current - loss - permanentLoss),
    permanentLoss: sanity.permanentLoss + permanentLoss,
  };
}

const resistanceSkills = ["Fortitude", "Reflexos", "Vontade"];

export function characterResourceCaps({ rule, attrs, level, origin, transcends, tough, bloodOfIron, effortPerLevel }) {
  const advances = level - 1;
  return {
    pv: rule.pvBase + attrs.VIG + advances * (rule.pvNivel + attrs.VIG) +
      level * (Number(origin === "Desgarrado") + Number(tough) + 2 * Number(bloodOfIron)),
    pe: rule.peBase + attrs.PRE + advances * (rule.peNivel + attrs.PRE) +
      level * effortPerLevel + (origin === "Universitário" ? Math.ceil(level / 2) : 0),
    san: (origin === "Cultista Arrependido" ? Math.floor(rule.sanBase / 2) : rule.sanBase) +
      (advances - transcends) * rule.sanNivel + (origin === "Vítima" ? level : 0),
  };
}

export function passiveSkillBonuses(skill, powers, bloodOfIronAffinity) {
  return [
    powers.includes("Precognição") && resistanceSkills.includes(skill) && { source: "Precognição", value: 2 },
    powers.includes("Sensitivo") && ["Diplomacia", "Intimidação", "Intuição"].includes(skill) && { source: "Sensitivo", value: 5 },
    powers.includes("Visão do Oculto") && skill === "Percepção" && { source: "Visão do Oculto", value: 5 },
    bloodOfIronAffinity && skill === "Fortitude" && { source: "Sangue de Ferro com afinidade", value: 5 },
  ].filter(Boolean);
}

const trainingBase = { Combatente: 2, Especialista: 5, Ocultista: 3 };

export function trainingProgress(purchasedSteps, classe, intellect, nex) {
  const perMilestone = trainingBase[classe] + intellect;
  const free = purchasedSteps.filter(steps => steps.includes("treinado")).length;
  const veteran = purchasedSteps.filter(steps => steps.includes("veterano")).length;
  const expert = purchasedSteps.filter(steps => steps.includes("expert")).length;
  const first = nex >= 35 ? perMilestone : 0;
  const second = nex >= 70 ? perMilestone : 0;
  // Expert promotions use the same NEX 70 slots as Veteran promotions
  // that did not fit in the NEX 35 budget.
  const veteranFromSecond = Math.max(0, veteran - first);
  const maxExpert = Math.max(0, second - veteranFromSecond);
  const maxVeteran = first + second - expert;
  return {
    free,
    veteran,
    expert,
    maxExpert,
    maxVeteran,
    remaining: Math.max(0, maxVeteran - veteran),
  };
}

export const EQUIPMENT = {
  "Proteção Leve": { slot: "armor", limit: 1, defense: 5 },
  "Proteção Pesada": { slot: "armor", limit: 1, defense: 10 },
  Escudo: { slot: "shield", limit: 1, defense: 2 },
  "Traje Hazmat": { slot: "hazmat", limit: 1 },
  Vestimenta: { slot: "clothing", limit: 2, skillBonus: 2 },
  Utensílio: { slot: "tool", limit: 2, skillBonus: 2 },
};

export function equipmentSlot(item) {
  if (item.custom) return null;
  return EQUIPMENT[item.nome] || (item.nome === "Kit de Perícia" && item.modificacoes?.includes("Função Adicional") ? EQUIPMENT.Utensílio : null);
}

export const KIT_SKILLS = ["Crime", "Enganação", "Medicina", "Tecnologia"];

export function equipmentSkillFields(item) {
  return [
    equipmentSlot(item)?.skillBonus && item.nome !== "Kit de Perícia" &&
      { field: "skillBonusSkill", label: `Perícia de ${item.nome}`, excluded: item.modificacoes?.includes("Função Adicional") ? item.extraSkill : "", requiredForEquip: true },
    item.modificacoes?.includes("Função Adicional") &&
      { field: "extraSkill", label: "Perícia da Função Adicional", excluded: item.skillBonusSkill, requiredForEquip: true },
    (item.nome === "Kit de Perícia" || item.modificacoes?.includes("Instrumental")) &&
      { field: "kitSkill", label: item.nome === "Kit de Perícia" ? "Perícia do kit" : "Perícia do kit instrumental",
        allowed: KIT_SKILLS },
  ].filter(Boolean);
}

const twoHanded = new Set([
  "Cajado", "Acha", "Gadanho", "Katana", "Marreta", "Montante", "Motosserra",
  "Arco", "Besta", "Arco Composto", "Balestra", "Bazuca", "Lança-Chamas",
]);

export function requiredHands(item, training) {
  if (item.nome === "Katana" && ["veterano", "expert"].includes(training)) return 1;
  return item.firearmHands ?? (twoHanded.has(item.nome) ? 2 : 1);
}

export function handsUsed(inventory) {
  return heldItems(inventory).length;
}

export function heldItems(inventory) {
  return inventory.filter(item => item.ritualHeld ||
    (item.equipped && ["shield", "tool"].includes(equipmentSlot(item)?.slot)));
}

export function gearBonuses(inventory) {
  let defense = 0;
  let heavyArmor = false;
  let physicalResistance = 0;
  let generalResistance = 0;
  let ignoreStealthPenalty = false;
  const skills = {};
  const curses = new Set();
  const resistances = {};
  const addSkillBonus = (skill, bonus) => {
    if (skill) skills[skill] = Math.max(skills[skill] || 0, bonus);
  };
  for (const item of inventory) {
    const gear = equipmentSlot(item);
    if (!item.equipped || !gear) continue;
    const mods = item.modificacoes || [];
    const effects = item.maldicoes || [];
    const heavy = item.nome === "Proteção Pesada";
    if (item.nome === "Traje Hazmat") resistances["químico"] = 10;
    heavyArmor ||= heavy;
    defense += (gear.defense || 0) + (mods.includes("Reforçada") ? 2 : 0);
    if (heavy) physicalResistance = mods.includes("Blindada") ? 5 : 2;
    if (effects.includes("Cinética")) generalResistance = Math.max(generalResistance, heavy ? 5 : 2);
    if (gear.skillBonus) {
      addSkillBonus(item.skillBonusSkill, mods.includes("Aprimorado") ? 5 : gear.skillBonus);
      if (mods.includes("Função Adicional")) {
        addSkillBonus(item.extraSkill, mods.includes("Aprimorado (função adicional)") ? 5 : 2);
      }
    }
    for (const curse of effects) {
      if (curses.has(curse)) continue;
      curses.add(curse);
      if (curse === "Cinética" || curse === "Letárgica") defense += 2;
      if (curse === "Defesa") defense += 5;
      if (curse === "Lépida") addSkillBonus("Atletismo", 10);
      if (curse === "Sombria") {
        addSkillBonus("Furtividade", 5);
        ignoreStealthPenalty = true;
      }
      const resistance = { Profética: "Conhecimento", Voltaica: "Energia", Repulsiva: "Morte", Regenerativa: "Sangue", "Escudo Mental": "mental" }[curse]
        || /^Proteção Elemental \(([^)]+)\)$/.exec(curse)?.[1];
      if (resistance) resistances[resistance] = 10;
    }
  }
  return { defense, skills, heavyArmor, physicalResistance, generalResistance, resistances, ignoreStealthPenalty, movement: curses.has("Lépida") ? 3 : 0 };
}

export function firstAidDT(health) {
  return 20 + 5 * (health.stabilizations ?? 0);
}

export function stabilize(health, pv, firstAid = false) {
  if (health.condition !== "dying" || (firstAid && pv > 0)) return health;
  return {
    ...health,
    condition: firstAid || pv > 0 ? "normal" : "stable",
    stabilizations: (health.stabilizations ?? 0) + 1,
  };
}

export function resetHealthScene(health, scene = "") {
  if (health.condition === "dead") return health;
  return { ...health, scene, round: 0, turns: 0, stabilizations: 0 };
}

export function observeDyingTurn(health, pv, scene, startedRound) {
  if (health.condition === "dead") return health;
  // A missing combat snapshot while loading is not a change of scene.
  const current = scene == null || health.scene === scene ? health : resetHealthScene(health, scene);
  if (current.condition === "normal" && pv <= 0) {
    return { ...current, condition: "dying", round: startedRound };
  }
  if (current.condition === "stable" && pv > 0) {
    return { ...current, condition: "normal" };
  }
  if (!scene || current.condition !== "dying" || startedRound <= current.round) return current;
  return recordDyingTurn({ ...current, round: startedRound });
}

export function recordDyingTurn(health) {
  if (health.condition !== "dying") return health;
  const turns = Math.min(3, health.turns + 1);
  return { ...health, turns, condition: turns === 3 ? "dead" : "dying" };
}

const restFactors = { precarious: 0.5, normal: 1, comfortable: 2, luxury: 3 };

export function restRecovery(peLimit, rest) {
  const base = Math.floor(peLimit * restFactors[rest.quality]);
  return { base, sanity: base + 1 + rest.companions + (rest.favoriteMeal ? 2 : 0) };
}

export function recoverResource(current, max, amount) {
  return current + Math.max(0, Math.min(amount, max - current));
}

// A scene can activate Sangue Vivo only once, even after healing above half.
export function livingBlood(previous, scene, round, hp, max, affinity) {
  const cap = Math.floor(max/2);
  const state = previous?.scene === scene ? previous : {scene,round:0};
  if (state.ended || !scene) return {state,amount:0};
  if (hp > cap) return {state:state.active ? {...state,ended:true} : state,amount:0};
  const current = state.active ? state : {...state,active:true,round};
  if (!round || current.round >= round) return {state:current,amount:0};
  return {state:{...current,round},amount:Math.min(cap-hp,affinity ? 5 : 2)};
}
