import { classPowers, originsData, paranormalPowers, powerMilestones, rulesByClass } from "../data/gameData";

export const trainingGrades = ["destreinado", "treinado", "veterano", "expert"];
export const powerAcquisitionNex = slot => slot === "versatility" ? 50 : slot === "origin" ? 5 : powerMilestones[slot];
export const maxTrainingRank = nex => nex >= 70 ? 3 : nex >= 35 ? 2 : 1;

export function skillEntitlements(origin, classe, choices, intellect) {
  const rule = rulesByClass[classe];
  const fromOrigin = originsData[origin] ?? [];
  const fromClass = choices.filter((name, index) => rule.fixedChoices[index]?.options.includes(name));
  const automatic = new Set([...fromOrigin, ...fromClass]);
  const free = rule.freeChoicesBase + intellect + fromOrigin.length + fromClass.length - automatic.size;
  return { automatic, fromOrigin, fromClass, free };
}

// Legacy sheets stored only the highest grade. New choices track the steps paid
// from the regular budget separately from automatic and power-granted steps.
export function rankSteps(states, skill, automatic) {
  const state = states[skill];
  if (Array.isArray(state?.trainingSteps)) return state.trainingSteps;
  const rank = trainingGrades.indexOf(state?.treino);
  return trainingGrades.slice(1, rank > 0 ? rank + 1 : 1)
    .filter(grade => grade !== "treinado" || !automatic.has(skill));
}

export function skillProgress(states, automatic, selections, nex) {
  const limit = maxTrainingRank(nex);
  const skills = new Set([...Object.keys(states), ...automatic]);
  const grants = new Map();
  const grades = new Map();
  for (const skill of skills) {
    const purchased = rankSteps(states, skill, automatic);
    const granted = [];
    let rank = 0;
    // A higher step only takes effect while all lower steps have a source.
    for (const grade of trainingGrades.slice(1, limit + 1)) {
      const fromPower = selections.some(choice => choice?.skill === skill && choice.grade === grade);
      if (!fromPower && !purchased.includes(grade) && !(grade === "treinado" && automatic.has(skill))) break;
      if (fromPower) granted.push(grade);
      rank += 1;
    }
    grants.set(skill, granted);
    grades.set(skill, trainingGrades[rank]);
  }
  return { grades, grants };
}

export function resolvePowerTraining(sources, details, states, automatic) {
  const ordered = [...sources].sort((a, b) => powerAcquisitionNex(a.slot) - powerAcquisitionNex(b.slot));
  const resolved = [];
  for (const { slot } of ordered) {
    const milestone = powerAcquisitionNex(slot);
    const { grades } = skillProgress(states, automatic, resolved.flatMap(entry => entry.choices), milestone);
    const seen = new Set();
    const choices = (details[slot]?.training || []).filter(choice => {
      if (!choice || !grades.has(choice.skill) || seen.has(choice.skill)) return false;
      const rank = trainingGrades.indexOf(choice.grade);
      if (rank > maxTrainingRank(milestone) || rank !== trainingGrades.indexOf(grades.get(choice.skill)) + 1) return false;
      seen.add(choice.skill);
      return true;
    });
    resolved.push({ slot, choices });
  }
  return resolved;
}

const paranormalByName = new Map(paranormalPowers.map(power => [power.nome, power]));

export function paranormalRequirement(power, otherEntries) {
  const missing = /Pré-requisitos?:\s*(Conhecimento|Energia|Morte|Sangue)\s+(\d)/u.exec(power.desc);
  if (!missing) return "";
  const [, element, count] = missing;
  const valid = new Set(otherEntries.filter(entry =>
    entry.name !== power.nome && (entry.element || paranormalByName.get(entry.name)?.elemento) === element)
    .map(entry => entry.ritual || entry.name));
  return valid.size < Number(count) ? `Requer ${count} ${count === "1" ? "poder" : "poderes"} de ${element}.` : "";
}

export function paranormalChoiceRequirement(power, slot, earlierEntries, affinity) {
  const acquisition = powerAcquisitionNex(slot);
  const copies = earlierEntries.filter(entry => entry.name === power.nome).length;
  if (!["Aprender Ritual", "Resistir a Elemento"].includes(power.nome) && copies) {
    const upgrade = copies === 1 && acquisition >= 50 && affinity === power.elemento && power.desc.includes("Afinidade:");
    if (!upgrade) return "A segunda escolha exige afinidade com o elemento no NEX desta vaga.";
  }
  return paranormalRequirement(power, earlierEntries);
}

export function paranormalSlotRequirement(power, slot, validEntries, affinity) {
  const acquisition = powerAcquisitionNex(slot);
  const earlier = validEntries.filter(entry => powerAcquisitionNex(entry.slot) < acquisition);
  const message = paranormalChoiceRequirement(power, slot, earlier, affinity);
  if (!message || !paranormalRequirement(power, earlier)) return message;

  const current = validEntries.find(entry => entry.slot === slot);
  if (current && !paranormalRequirement(power, [...earlier, current])) {
    return `${message} ${current.name} já ocupa esta vaga de NEX ${acquisition}%. Mantenha essa escolha e use uma vaga posterior.`;
  }

  // Later acquisitions are sorted in the order they became available.
  const acquired = [...earlier];
  for (const entry of validEntries) {
    const nex = powerAcquisitionNex(entry.slot);
    if (nex <= acquisition) continue;
    acquired.push(entry);
    if (!paranormalRequirement(power, acquired)) {
      return `${message} ${entry.name} foi adquirido no NEX ${nex}%, depois desta vaga de NEX ${acquisition}%. Use uma vaga posterior ao NEX ${nex}%.`;
    }
  }
  return message;
}

export function validParanormalChoices(entries, affinity) {
  const valid = [];
  for (const entry of [...entries].sort((a, b) => powerAcquisitionNex(a.slot) - powerAcquisitionNex(b.slot))) {
    const power = paranormalByName.get(entry.name);
    if (power && !paranormalChoiceRequirement(power, entry.slot, valid, affinity)) valid.push(entry);
  }
  return valid;
}

export function classPowerRequirement(power, { attrs, nex, grades, names, elements, element }) {
  const description = power.desc.replace(/\s+/g, " ");
  const requirement = /Pré-requisitos?: (.+?)\./u.exec(description)?.[1];
  if (!requirement) return "";
  const unmet = requirement.split(", ").some(part => {
    const attr = /^(For|Agi|Int|Pre|Vig) (\d)$/u.exec(part);
    if (attr) return attrs[attr[1].toUpperCase()] < Number(attr[2]);
    const milestone = /^NEX (\d+)%$/u.exec(part);
    if (milestone) return nex < Number(milestone[1]);
    const skill = /^(treinado|veterano|expert) em (.+)$/iu.exec(part);
    if (skill) {
      const minimum = trainingGrades.indexOf(skill[1].toLowerCase());
      const hasGrade = name => trainingGrades.indexOf(grades.get(name)) >= minimum;
      return !skill[2].split(" ou ").some(group => group.split(" e ").every(hasGrade));
    }
    if (part === "Especialista em Elemento no elemento escolhido") {
      return element ? !elements.includes(element) : !elements.length;
    }
    return !names.includes(part);
  });
  return unmet ? `Requer ${requirement}.` : "";
}

export function powersFromOtherClasses(classe) {
  const own = new Set(classPowers[classe].map(power => power.nome));
  const options = new Map();
  for (const [source, powers] of Object.entries(classPowers)) {
    for (const power of powers) {
      if (!own.has(power.nome) && !options.has(power.nome)) {
        options.set(power.nome, { ...power, source });
      }
    }
  }
  return options;
}
