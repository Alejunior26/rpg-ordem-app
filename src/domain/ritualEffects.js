const tier = { basico: 0, discente: 1, verdadeiro: 2 };
const durationLabels = {
  scene: "Cena", sustained: "Sustentado", day: "1 dia", hour: "1 hora",
  round: "1 rodada", threeRounds: "3 rodadas", once: "Um uso", ongoing: "Até encerrar",
};

export const ritualEffectDuration = duration => durationLabels[duration] || duration;
const aptitude = (name, choices) => (rank, choice) => ({
  choices, attributes: choices.includes(choice) ? { [choice]: rank + 1 } : {},
  summary: `+${rank + 1} em ${choice || name}, à escolha do alvo.`,
});
const physical = ["balístico", "corte", "impacto", "perfuração"];
const physicalResistance = amount => Object.fromEntries(physical.map(type => [type, amount]));
const elementalDamage = (dice, element) => `+${dice} de dano de ${element}`;
const configured = {
  "Alterar Destino": rank => ({
    target: rank === 2 ? "ally" : "self", duration: "once",
    summary: "+15 na Defesa contra um ataque ou em um teste de resistência. Encerre após usar.",
  }),
  "Aprimorar Físico": aptitude("Força ou Agilidade", ["FOR", "AGI"]),
  "Aprimorar Mente": aptitude("Intelecto ou Presença", ["INT", "PRE"]),
  "Armadura de Sangue": rank => ({
    target: "self", armor: [5, 10, 15][rank], resistance: physicalResistance([0, 5, 10][rank]),
    summary: `+${[5, 10, 15][rank]} em Defesa no lugar da proteção de equipamento, se for maior.`,
  }),
  "Amaldiçoar Arma": (rank, choice) => ({
    target: "item", damageDice: ["1d6", "2d6", "4d6"][rank], element: choice.split("|")[1],
    summary: elementalDamage(["1d6", "2d6", "4d6"][rank], choice.split("|")[1] || "elemento do ritual"),
  }),
  "Amaldiçoar Tecnologia": (rank, choice) => ({
    target: "item", modifications: (choice.split("|")[1] || "").split(";").filter(Boolean).slice(0, rank + 1),
    modificationLimit: rank + 1,
    summary: choice.includes("|") ? `Modificações temporárias · ${choice.split("|")[1].split(";").join(", ")}.`
      : "Escolha as modificações temporárias do item.",
  }),
  "Arma Atroz": rank => ({
    target: "item", duration: "sustained", attack: rank ? 5 : 2, margin: rank === 2 ? 2 : 1, multiplier: rank === 2 ? 2 : 0, summary: rank === 2
      ? "+5 no ataque, +2 na margem de ameaça e +2 no multiplicador de crítico."
      : `+${rank ? 5 : 2} no ataque e +1 na margem de ameaça.`,
  }),
  "Canalizar o Medo": (_rank, choice) => ({
    target: "ally", duration: "ongoing",
    summary: choice ? `${choice.split("|")[0]} pode ser conjurado uma vez. A forma básica custa 0 PE.`
      : "Pode usar uma vez o ritual transferido. A forma básica custa 0 PE.",
  }),
  "Chamas do Caos": (rank, choice) => rank === 0 && choice.startsWith("item:")
    ? { target: "item", damageDice: "1d6", element: "fogo", summary: elementalDamage("1d6", "fogo") } : null,
  "Cinerária": rank => ({
    target: "area", ritualDifficulty: 5, ritualDiscount: rank === 1 ? 2 : 0,
    summary: rank === 2 ? "Dentro da névoa: +5 na DT de rituais e dano maximizado."
      : `Dentro da névoa: +5 na DT de rituais${rank === 1 ? " e −2 PE" : ""}.`,
  }),
  "Coincidência Forçada": rank => ({
    target: rank > 0 ? "group" : "person", allSkills: rank === 2 ? 5 : 2,
    summary: `+${rank === 2 ? 5 : 2} em testes de perícia.`,
  }),
  "Compreensão Paranormal": rank => ({
    target: rank === 2 ? "self" : "caster", summary: rank === 2 ? "Fala, entende e escreve qualquer idioma humano."
      : "Compreende os idiomas e sinais dos alvos tocados ou escolhidos, conforme a forma.",
  }),
  "Consumir Manancial": (rank, choice) => ({
    target: "self", roll: rank === 2 ? { min: 0, max: 999, label: "Dano total causado e confirmado na mesa" }
      : { min: rank ? 6 : 3, max: rank ? 36 : 18, label: `Soma de ${rank ? 6 : 3}d6 rolados na mesa` },
    pool: choice === "" ? 0 : Number(choice), summary: "PV temporários até o fim da cena.",
  }),
  "Contato Paranormal": rank => ({
    target: "self", duration: "day", pool: 6, rollFaces: [6, 8, 12][rank], sanityLoss: [2, 3, 5][rank],
    summary: `Seis d${[6, 8, 12][rank]} para testes de perícia. Ao tirar o máximo, perde ${[2, 3, 5][rank]} SAN.`,
  }),
  "Corpo Adaptado": rank => ({
    target: rank === 2 ? "group" : "person", duration: rank === 1 ? "day" : "scene",
    summary: "Respira no meio oposto ao habitual. Imune a calor e frio extremos e à sufocação por fumaça densa.",
  }),
  "Desacelerar Impacto": rank => ({
    target: rank === 2 ? "group" : "person", duration: "once",
    summary: "Queda livre a até 18 m por rodada sem dano. Um projétil desacelerado causa metade do dano.",
  }),
  "Descarnar": rank => rank === 2 ? ({
    target: "self", duration: "sustained", meleeExtra: "+4d8 de Sangue e hemorragia",
    summary: "Ataques corpo a corpo causam +4d8 de Sangue e hemorragia.",
  }) : null,
  "Detecção de Ameaças": rank => ({
    target: "self", duration: rank === 2 ? "day" : "scene",
    summary: rank ? "Não fica desprevenido contra perigos detectados. +5 em resistências contra armadilhas."
      : "Percebe perigos. Pode determinar direção e distância com Percepção DT 20.",
  }),
  "Distorção Temporal": () => ({
    target: "self", duration: "threeRounds", movementLocked: true,
    summary: "Age no bolsão temporal. O deslocamento, a interação externa e efeitos contínuos ficam suspensos.",
  }),
  "Distorcer Aparência": rank => ({
    target: ["self", "person", "group"][rank],
    summary: "Disfarce sobrenatural. +10 em Enganação para manter o disfarce.",
  }),
  "Embaralhar": rank => ({
    target: "self", pool: [3, 5, 8][rank], imageDefense: true,
    summary: rank === 2 ? "+2 Defesa por cópia visível. Ao destruir uma, o atacante fica ofuscado." : "+2 Defesa por cópia visível.",
  }),
  "Enfeitiçar": rank => rank !== 1 ? ({
    target: "caster", summary: "+10 em Diplomacia com quem foi enfeitiçado. Encerre após ação hostil.",
  }) : null,
  "Esconder dos Olhos": rank => ({
    target: ["self", "area", "person"][rank], duration: rank ? "sustained" : "round", skills: { Furtividade: 15 },
    summary: rank === 2 ? "Invisível, camuflagem total e +15 em Furtividade, mesmo após agir de forma hostil."
      : "Invisível, camuflagem total e +15 em Furtividade. Encerre no alvo após ação hostil.",
  }),
  "Forma Monstruosa": rank => ({
    target: "self", noRituals: true, melee: rank === 2 ? 10 : 5, pool: rank === 2 ? 50 : 30, temporaryPV: true,
    summary: `Forma Grande, +${rank === 2 ? 10 : 5} no ataque e dano corpo a corpo e PV temporários. Sem conjuração.${rank === 1 ? " Imune a atordoamento, fadiga, sangramento, sono e veneno." : ""}`,
  }),
  "Fortalecimento Sensorial": rank => ({
    target: "self", skillDice: { Investigação: 1, Luta: 1, Percepção: 1, Pontaria: 1 },
    defense: rank === 2 ? 10 : 0, skills: rank === 2 ? { Reflexos: 10 } : {},
    summary: rank === 2 ? "+1d20 em Investigação, Luta, Percepção e Pontaria. +10 Defesa e Reflexos. Imune a surpreendido e desprevenido."
      : `+1d20 em Investigação, Luta, Percepção e Pontaria.${rank === 1 ? " Atacantes sofrem −1d20 contra você." : ""}`,
  }),
  "Hemofagia": rank => rank === 2 ? ({
    target: "self", summary: "A cada rodada, pode tocar um ser como ação padrão. Recupere metade do dano confirmado na mesa.",
  }) : null,
  "Invadir Mente": rank => ({
    target: "area", duration: "day", mode: "Ligação telepática",
    summary: rank === 0 ? "Comunicação mental entre os alvos voluntários."
      : "Ligação mental. O conjurador pode usar os sentidos do alvo.",
  }),
  "Localização": rank => rank === 1 ? ({
    target: "person", duration: "hour", summary: "Conhece o caminho mais direto para entrar ou sair do local escolhido.",
  }) : null,
  "Luz": rank => rank === 2 ? ({
    target: "area", skillDice: { Vontade: 1 }, summary: "+1d20 em Vontade enquanto estiver na luz.",
  }) : null,
  "Medo Tangível": () => ({
    target: "self", physicalFloor: 1,
    summary: "Dano físico não reduz abaixo de 1 PV. Imune a doenças, venenos e às condições descritas no ritual. Sem dano adicional de críticos e ataques furtivos.",
  }),
  "Nuvem de Cinzas": rank => rank === 1 ? ({
    target: "area", summary: "Pode enxergar através da nuvem deste ritual.",
  }) : null,
  "Ódio Incontrolável": rank => ({
    noRituals: true, melee: rank === 2 ? 5 : 2, halfPhysical: rank === 2,
    resistance: physicalResistance(rank === 2 ? 0 : 5),
    summary: `+${rank === 2 ? 5 : 2} no ataque e dano corpo a corpo. Sem conjuração.${rank === 1 ? " Um ataque extra contra o mesmo alvo ao agredir." : rank === 2 ? " Sofre metade do dano físico." : ""}`,
  }),
  "Proteção contra Rituais": rank => ({
    target: rank ? "group" : "person", resistance: { paranormal: rank === 2 ? 10 : 5 },
    summary: `+${rank === 2 ? 10 : 5} em resistências contra rituais e habilidades paranormais. RD paranormal ${rank === 2 ? 10 : 5}.`,
  }),
  "Salto Fantasma": rank => rank === 1 ? ({
    target: "self", duration: "once", summary: "+10 Defesa e Reflexos contra o ataque ou efeito que disparou a reação.",
  }) : null,
  "Tela de Ruído": (rank, choice) => rank === 2 ? ({
    target: "person", summary: "Esfera imóvel e impermeável a dano. Resolva a resistência e a posição da esfera na mesa.",
  }) : {
    target: "self", duration: choice === "reaction" ? "once" : "scene", mode: "Tela de Ruído",
    pool: choice === "reaction" ? [15, 30][rank] : [30, 60][rank], temporaryPV: true, physicalOnly: choice !== "reaction",
    summary: choice === "reaction" ? "Redução apenas contra o dano que disparou a reação." : "PV temporários exclusivos contra dano físico.",
  },
  "Terceiro Olho": rank => ({
    target: "self", duration: rank === 1 ? "day" : "scene",
    summary: rank === 2 ? "Enxerga auras paranormais, objetos e seres invisíveis." : "Enxerga e identifica auras paranormais.",
  }),
  "Velocidade Mortal": rank => ({
    target: rank === 2 ? "group" : "person", duration: "sustained",
    summary: rank === 1 ? "+1 ação padrão por turno. Esta ação não serve para conjurar."
      : "+1 ação de movimento por turno. Esta ação não serve para conjurar.",
  }),
  "Vínculo de Sangue": () => ({
    target: "person", duration: "sustained", includeCaster: true,
    summary: "Vínculo de partilha de dano. A direção, a resistência e a parte transferida são resolvidas na mesa.",
  }),
};

export function ritualEffect(name, form, choice = "") {
  const effect = configured[name]?.(tier[form], choice);
  return effect && { duration: "scene", target: "person", ...effect };
}

export function effectPool(row, rule) {
  return Math.max(0, (rule.pool || 0) - (row.spent || 0));
}

export function effectiveRituals(rows, { round, scene, now = Date.now() } = {}) {
  const unique = new Map();
  for (const row of rows) {
    const rule = ritualEffect(row.ritual, row.form, row.choice);
    if (!rule || row.ended || (row.expires_at && Date.parse(row.expires_at) <= now) ||
      (row.scene && scene && Date.parse(row.scene) !== Date.parse(scene)) || (row.expires_round && round >= row.expires_round) ||
      (rule.pool && !effectPool(row, rule))) continue;
    const key = rule.target === "item" ? `${row.ritual}:${row.choice.split("|")[0]}` : row.ritual;
    const previous = unique.get(key);
    if (!previous || tier[row.form] >= tier[previous.row.form]) unique.set(key, { row, rule });
  }
  return [...unique.values()];
}

export function ritualBonuses(effects) {
  const buffs = { attributes: {}, skills: {}, skillDice: {}, resistance: {}, armor: 0, defense: 0,
    allSkills: 0, melee: 0, noRituals: false, halfPhysical: false, physicalFloor: 0, ritualDifficulty: 0, ritualDiscount: 0 };
  for (const { row, rule } of effects) {
    for (const field of ["attributes", "skills", "skillDice", "resistance"]) {
      for (const [key, value] of Object.entries(rule[field] || {})) buffs[field][key] = Math.max(buffs[field][key] || 0, value);
    }
    for (const field of ["armor", "allSkills", "melee", "physicalFloor", "ritualDifficulty", "ritualDiscount"]) {
      buffs[field] = Math.max(buffs[field], rule[field] || 0);
    }
    buffs.defense = Math.max(buffs.defense, rule.imageDefense ? effectPool(row, rule) * 2 : rule.defense || 0);
    buffs.noRituals ||= Boolean(rule.noRituals);
    buffs.halfPhysical ||= Boolean(rule.halfPhysical);
  }
  return buffs;
}

export const physicalDamageTypes = physical;
