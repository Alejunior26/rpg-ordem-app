export const AFFINITY_ELEMENTS = ["Conhecimento", "Energia", "Morte", "Sangue"];
export const STARTING_AFFINITY = { element: "", active: false };
export const STARTING_HEALTH = { condition: "normal", scene: "", round: 0, turns: 0 };
export const STARTING_REST = { quality: "normal", slept: false, relaxed: false, companions: 0, favoriteMeal: false, other: 0 };

const trainingBase = { Combatente: 2, Especialista: 5, Ocultista: 3 };

export function trainingProgress(skills, classe, intellect, nex, extraChoices = 0) {
  const perMilestone = trainingBase[classe] + intellect;
  const veteran = Object.values(skills).filter(skill => ["veterano", "expert"].includes(skill.treino)).length;
  const expert = Object.values(skills).filter(skill => skill.treino === "expert").length;
  const first = nex >= 35 ? perMilestone : 0;
  const second = nex >= 70 ? perMilestone : 0;
  return {
    veteran,
    expert,
    maxExpert: second + extraChoices,
    maxVeteran: first + second + extraChoices - expert,
  };
}

export const EQUIPMENT = {
  "Proteção Leve": { slot: "armor", limit: 1, defense: 5 },
  "Proteção Pesada": { slot: "armor", limit: 1, defense: 10 },
  Escudo: { slot: "shield", limit: 1, defense: 2 },
  Vestimenta: { slot: "clothing", limit: 2, skillBonus: 2 },
  Utensílio: { slot: "tool", limit: 2, skillBonus: 2 },
};

export function gearBonuses(inventory) {
  let defense = 0;
  let heavyArmor = false;
  const skills = {};
  for (const item of inventory) {
    const gear = EQUIPMENT[item.nome];
    if (!item.equipped || !gear) continue;
    defense += gear.defense || 0;
    heavyArmor ||= item.nome === "Proteção Pesada";
    if (item.skillBonusSkill && gear.skillBonus) {
      const skill = item.skillBonusSkill;
      skills[skill] = Math.max(skills[skill] || 0, gear.skillBonus);
    }
  }
  return { defense, skills, heavyArmor };
}

export function observeDyingTurn(health, pv, scene, startedRound) {
  if (health.condition === "dead") return health;
  if (health.condition === "normal" && pv <= 0) {
    const turns = health.scene === scene ? health.turns : 0;
    return { condition: "dying", scene, round: startedRound, turns };
  }
  if (health.condition === "stable" && pv > 0) {
    return { ...health, condition: "normal" };
  }
  if (!scene) return health;
  const current = health.scene === scene ? health : { ...health, scene, round: 0, turns: 0 };
  if (current.condition !== "dying" || startedRound <= current.round) return current;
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
