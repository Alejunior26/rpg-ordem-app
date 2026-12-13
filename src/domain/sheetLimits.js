import { NEX_VALUES, trilhasData } from "../data/gameData";

const occultistCircleNex = [25, 55, 85];
const powerCircleNex = [45, 75];

const exclusiveTrailRituals = new Set(
  Object.values(trilhasData).flatMap(trails => Object.values(trails).flatMap(abilities =>
    abilities.filter(ability => ability.ritualExclusivo).map(ability => ability.ritualConcedido)))
);

export const isExclusiveTrailRitual = name => exclusiveTrailRituals.has(name);

export function trailRitualGrants({ classe, trilha, nex, versatileTrail }) {
  const active = (trilhasData[classe]?.[trilha] || []).filter(ability => ability.nex <= nex && ability.ritualConcedido);
  const grants = new Map(active.map(ability => [ability.ritualConcedido, { ability: ability.nome, nex: ability.nex }]));
  if (nex >= 50 && versatileTrail?.ritualConcedido && !grants.has(versatileTrail.ritualConcedido)) {
    grants.set(versatileTrail.ritualConcedido, { ability: versatileTrail.nome, nex: 50 });
  }
  return grants;
}

export function maxRitualCircle(nex, occultist) {
  const thresholds = occultist ? occultistCircleNex : powerCircleNex;
  return 1 + thresholds.filter(threshold => nex >= threshold).length;
}

export function ritualLearningSlots({ nex, occultist, graduated, extendedKnowledgeNex, intellect, learnRitualNex = [] }) {
  const slots = [];
  const dedicate = (circle, source) => slots.push({ min: circle, max: circle, source });
  if (occultist) {
    for (let index = 0; index < 3; index++) dedicate(1, "class");
    for (const milestone of NEX_VALUES.slice(1)) {
      if (milestone > nex) break;
      slots.push({ min: 1, max: maxRitualCircle(milestone, true), source: "class" });
    }
  }
  if (extendedKnowledgeNex && nex >= extendedKnowledgeNex) {
    dedicate(1, "extended");
    occultistCircleNex.forEach((milestone, index) => {
      if (milestone > extendedKnowledgeNex && milestone <= nex) dedicate(index + 2, "extended");
    });
  }
  if (graduated && nex >= 40) {
    for (let index = 0; index < intellect; index++) slots.push({ min: 1, max: 2, source: "grimoire" });
    if (nex >= 55) dedicate(3, "grimoire");
    if (nex >= 85) dedicate(4, "grimoire");
  }
  for (const milestone of learnRitualNex.slice(0, intellect)) {
    slots.push({ min: 1, max: maxRitualCircle(milestone, false), source: "power" });
  }
  return slots;
}

export function ritualLearningError(circles, slots) {
  const accepts = (slot, circle) => slot.min <= circle && slot.max >= circle;
  if (circles.some(circle => !slots.some(slot => accepts(slot, circle)))) {
    return "Este círculo ainda não está disponível para a ficha.";
  }
  // Use the least flexible eligible choice first so later rituals can still use wider slots.
  const available = [...slots].sort((a, b) => a.max - b.max);
  for (const circle of [...circles].sort((a, b) => a - b)) {
    const index = available.findIndex(slot => accepts(slot, circle));
    if (index < 0) return "A ficha atingiu o limite de escolhas para esses círculos.";
    available.splice(index, 1);
  }
  return "";
}

export function turnEffortError({ cost, ritual = false, minimum = false, reaction = false, turn,
  balance, spent = 0, abilitySpent = 0, baseLimit, ritualLimit }) {
  if (turn === "waiting") return "Aguarde o início do próximo turno.";
  if (turn === "not-joined") return "O personagem precisa estar na iniciativa.";
  if (turn === "other" && !reaction) return "Aguarde seu turno.";
  if (cost > balance) return `Você precisa de ${cost} PE disponíveis.`;
  if ((spent + cost > ritualLimit || (!ritual && abilitySpent + cost > baseLimit)) &&
      !(spent === 0 && minimum)) {
    return "Esse gasto ultrapassa o limite de PE do turno.";
  }
  return "";
}

export function ritualCanReact(ritual, form) {
  if (ritual.nome === "Alterar Destino") return true;
  if (ritual.nome === "Tela de Ruído") return form !== "verdadeiro";
  const executionChange = ritual[form]?.desc.match(/muda a execução para ([^.,;]+)/iu);
  if (executionChange) return /reação/iu.test(executionChange[1]);
  return /(?:é|como) uma reação/iu.test(ritual.desc);
}

export function ritualChoosesElement(ritual) {
  return ritual?.escolheElemento ?? (ritual?.nome === "Amaldiçoar Arma" && ritual.elemento === "Geral");
}

export function sealRitualCircle(item) {
  return Number(/^Selos Paranormais · ([1-4])º círculo$/u.exec(item?.nome)?.[1] || 0);
}

export function ritualCastingRules(ritual, form, { maxCircle, activeAffinity, chosenElement, peLimit, source, camouflaged, discount = 0, borrowed, enlarged, quickened }) {
  const choosesElement = ritualChoosesElement(ritual);
  const element = choosesElement ? chosenElement : ritual.elemento;
  const variant = form === "basico" ? null : ritual[form];
  if (form !== "basico" && (!["discente", "verdadeiro"].includes(form) || !variant)) {
    return { element, cost: ritual.custoBase, reason: "Esta forma não está disponível para o ritual." };
  }
  const extra = variant?.custoExtra || 0;
  const ordinaryCost = ritual.custoBase + extra;
  const castingExtras = !source ? Number(Boolean(camouflaged)) * 2 + Number(Boolean(enlarged)) * 2 + Number(Boolean(quickened)) * 4 : 0;
  const beforeDiscount = borrowed && form === "basico" ? castingExtras : source?.kind === "seal" ? extra
    : source?.kind === "accessory" && source.known ? Math.max(1, ordinaryCost - 1) : ordinaryCost + castingExtras;
  const cost = beforeDiscount > 0 ? Math.max(1, beforeDiscount - discount) : beforeDiscount;
  const minimum = source?.kind === "seal" ? 0 : ritual.custoBase;
  // A dev server can serve an older catalog with prerequisites only in the description.
  const requirementText = variant?.desc?.match(/\bRequer\s+([^.]+)/i)?.[1] || "";
  const describedCircle = Number(requirementText.match(/([1-4])\s*[º°]\s*círculo/i)?.[1]) || 0;
  const describedAffinity = requirementText.match(/\bafinidade(?:\s+com\s+(Conhecimento|Energia|Morte|Sangue))?/i);
  const requiredCircle = Math.max(ritual.circulo, variant?.requisitos?.circulo || 0, describedCircle);
  const requiredAffinity = describedAffinity?.[1] || variant?.requisitos?.afinidade || Boolean(describedAffinity);
  const affinityElement = requiredAffinity === true ? element : requiredAffinity;
  const reasons = [];
  if (source?.kind === "seal" && variant && !source.known) reasons.push("Para usar uma forma avançada do selo, é preciso conhecer o ritual.");
  if ((!source || variant) && requiredCircle > maxCircle) reasons.push(`Requer acesso ao ${requiredCircle}º círculo.`);
  if (choosesElement && !element) reasons.push("Escolha o elemento do ritual.");
  if (requiredAffinity && affinityElement && activeAffinity !== affinityElement) {
    reasons.push(`Requer afinidade ativa com ${affinityElement}.`);
  }
  if (cost > Math.max(peLimit, minimum)) reasons.push(`Custa ${cost} PE e o limite por conjuração é ${peLimit} PE.`);
  return { element, cost, reason: reasons.join(" ") };
}

export const categoryLabels = ["0", "I", "II", "III", "IV"];

export function requisitionError(category, used, limits) {
  if (category === 0) return "";
  const label = categoryLabels[category];
  if (!label) return "A categoria efetiva precisa ser IV ou menor para requisitar o item.";
  if ((used[label] ?? 0) >= (limits[label] ?? 0)) {
    return "A patente não tem vaga de requisição para a categoria " + label + ".";
  }
  return "";
}
