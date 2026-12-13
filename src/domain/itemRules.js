export const MOD_RULES = {
  "Armas Corpo a Corpo": ["Certeira", "Cruel", "Discreta", "Perigosa", "Tática"],
  "Armas de Disparo": ["Certeira", "Cruel", "Discreta", "Perigosa", "Tática"],
  "Armas de Fogo": [
    "Alongada",
    "Calibre Grosso",
    "Compensador",
    "Discreta",
    "Ferrolho Automático",
    "Mira Laser",
    "Mira Telescópica",
    "Silenciador",
    "Tática",
    "Visão de Calor",
  ],
  "Armas Pesadas": [
    "Alongada",
    "Calibre Grosso",
    "Compensador",
    "Discreta",
    "Ferrolho Automático",
    "Mira Laser",
    "Mira Telescópica",
    "Silenciador",
    "Tática",
    "Visão de Calor",
  ],
  "Proteção:Proteção Leve": ["Discreta", "Reforçada"],
  "Proteção:Proteção Pesada": ["Antibombas", "Blindada", "Reforçada"],
  "Proteção:Escudo": ["Reforçada"],
  "Acessórios": ["Aprimorado", "Discreto", "Função Adicional", "Instrumental"],
  "Munição:Balas Curtas (Pacote)": ["Dum Dum", "Explosiva"],
  "Munição:Balas Longas (Pacote)": ["Dum Dum", "Explosiva"],
};

export const MOD_FULL_DESC = {
  Antibombas: "A proteção pesada recebe tratamento contra calor, clarões e estilhaços. Você ganha +5 em testes de resistência contra efeitos de área. Disponível apenas para proteção pesada.",
  Blindada: "Placas de aço e cerâmica elevam de 2 para 5 a resistência da proteção pesada a dano balístico, corte, impacto e perfuração. A proteção ocupa 1 espaço a mais. Disponível apenas para proteção pesada.",
  Reforçada: "Aumenta em +2 a Defesa fornecida pela proteção e faz o item ocupar 1 espaço a mais. Uma proteção com Discreta não pode receber Reforçada.",
  Aprimorado: "Eleva para +5 o bônus de perícia fornecido pelo acessório. Se o acessório tiver Função Adicional, você pode aplicar Aprimorado novamente para elevar também o bônus dessa segunda perícia.",
  "Aprimorado (função adicional)": "Eleva para +5 o bônus da perícia concedida por Função Adicional.",
  Discreto: "Ocupa 1 espaço a menos. Concede +5 em Crime para ocultar o acessório, mesmo sem treinamento.",
  "Função Adicional": "Oferece +2 em outra perícia escolhida com a aprovação do mestre.",
  Instrumental: "Ao aplicar esta modificação, escolha uma perícia. O acessório também pode ser usado como um kit dessa perícia.",
  Alongada:
    "Com um cano mais longo, que aumenta a precisão dos disparos, a arma fornece +2 nos testes de ataque.",
  "Calibre Grosso":
    "A arma causa um dado de dano adicional do mesmo tipo e exige munição de calibre grosso. Essa munição tem a mesma categoria da munição comum correspondente e só pode ser usada em armas com Calibre Grosso.",
  Compensador:
    "Apenas para armas automáticas. Um sistema de amortecimento reduz o coice da arma, anulando a penalidade em testes de ataque por disparar rajadas.",
  Certeira:
    "Fabricada para ser mais precisa e balanceada, a arma fornece +2 nos testes de ataque.",
  Cruel:
    "A arma possui a lâmina especialmente afiada ou foi fabricada com materiais mais densos. Fornece +2 nas rolagens de dano.",
  Discreta:
    "Ocupa 1 espaço a menos e concede +5 em Crime para ocultar o item, mesmo sem treinamento. Entre as proteções, só se aplica à proteção leve.",
  "Ferrolho Automático":
    "A arma se torna automática. Você pode disparar um tiro único normalmente ou uma rajada. A rajada impõe −1d20 no teste de ataque e causa um dado de dano adicional do mesmo tipo.",
  "Mira Laser":
    "Um laser interno ajuda disparos mais letais. Aumenta a margem de ameaça em +2.",
  "Mira Telescópica":
    "A luneta aumenta o alcance da arma em uma categoria, de curto para médio, de médio para longo ou de longo para extremo. Também permite usar Ataque Furtivo em qualquer alcance, cumprindo os demais requisitos da habilidade.",
  Perigosa:
    "A arma possui impacto terrível. Aumenta a margem de ameaça em +2.",
  Silenciador:
    "Ao tentar se esconder no mesmo turno em que atacou com esta arma de fogo, reduza em 2d20 a penalidade do teste de Furtividade. A penalidade usual de −3d20 passa a −1d20.",
  Tática:
    "A arma possui acessórios que facilitam manuseio. Você pode sacar a arma como ação livre.",
  "Visão de Calor":
    "A mira sobrepõe imagens visíveis e infravermelho. Ao disparar com a arma, você ignora qualquer camuflagem do alvo.",
  "Dum Dum":
    "Estas balas se expandem no impacto. Só em balas curtas/longas. Aumenta o multiplicador de crítico em +1.",
  Explosiva:
    "Estas munições explodem ao atingir o alvo. Só em balas curtas/longas. Aumenta o dano em +2d6.",
};

const elementalProtection = ["Conhecimento", "Energia", "Morte", "Sangue"].map(
  element => [`Proteção Elemental (${element})`, element]
);

export const CURSE_RULES = {
  "Proteção": ["Abascanta", "Profética", "Sombria", "Cinética", "Lépida", "Voltaica", "Letárgica", "Repulsiva", "Regenerativa", "Sádica"],
  "Acessórios": [
    "Carisma", "Conjuração", "Escudo Mental", "Reflexão", "Sagacidade", "Defesa", "Destreza",
    "Potência", "Esforço Adicional", "Disposição", "Pujança", "Vitalidade",
    ...elementalProtection.map(([name]) => name),
  ],
  "Armas Corpo a Corpo": [
    "Antielemento",
    "Ritualística",
    "Senciente",
    "Empuxo",
    "Energética",
    "Vibrante",
    "Consumidora",
    "Erosiva",
    "Repulsora",
    "Lancinante",
    "Predadora",
    "Sanguinária",
  ],
  "Armas de Disparo": [
    "Antielemento",
    "Ritualística",
    "Senciente",
    "Energética",
    "Vibrante",
    "Consumidora",
    "Erosiva",
    "Repulsora",
    "Lancinante",
    "Predadora",
    "Sanguinária",
  ],
  "Armas de Fogo": [
    "Antielemento",
    "Ritualística",
    "Senciente",
    "Energética",
    "Vibrante",
    "Consumidora",
    "Erosiva",
    "Repulsora",
    "Lancinante",
    "Predadora",
    "Sanguinária",
  ],
  "Armas Pesadas": [
    "Antielemento",
    "Ritualística",
    "Senciente",
    "Energética",
    "Vibrante",
    "Consumidora",
    "Erosiva",
    "Repulsora",
    "Lancinante",
    "Predadora",
    "Sanguinária",
  ],
};

export const CURSE_FULL_DESC = {
  Abascanta: "Você recebe +5 em testes de resistência contra rituais. Uma vez por cena, quando for alvo de um ritual, pode gastar uma reação e PE iguais ao custo do ritual para refleti-lo ao conjurador. A DT e os demais efeitos se mantêm, e você toma as decisões exigidas pelo ritual.",
  Profética: "A proteção concede resistência a dano de Conhecimento 10. Quando fizer um teste de resistência, você pode gastar 2 PE para rolá-lo de novo.",
  Sombria: "Você recebe +5 em Furtividade e ignora a penalidade de carga nessa perícia. Com uma ação de movimento e 1 PE, pode dar à proteção a aparência de uma roupa comum. Ela conserva suas propriedades, incluindo Defesa, espaços ocupados e penalidades em perícias.",
  Cinética: "+2 de Defesa e RD 2 em proteção leve ou escudo, ou RD 5 em proteção pesada.",
  Lépida: "+10 em Atletismo e +3 m de deslocamento. Por 2 PE, até o fim do turno, ignora terreno difícil, escala à velocidade terrestre e ignora dano de quedas de até 9 m.",
  Voltaica: "A proteção concede resistência a dano de Energia 10. Com uma ação de movimento e 2 PE, você ativa arcos elétricos até o fim da cena. No fim de cada um dos seus turnos, os arcos causam 2d6 de dano de Energia a todos os seres adjacentes.",
  Letárgica: "+2 de Defesa e chance de ignorar dano extra de crítico ou ataque furtivo: 25% em proteção leve ou escudo, 50% em proteção pesada.",
  Repulsiva: "RD 10 de Morte. Uma ação de movimento e 2 PE fazem seus atacantes corpo a corpo sofrerem 2d8 de Morte pelo resto da cena.",
  Regenerativa: "RD 10 de Sangue. Uma ação de movimento e 1 PE recuperam 1d12 PV.",
  Sádica: "No início do turno, ganha +1 em ataque e dano por cada 10 de dano sofrido desde o fim do seu turno anterior.",
  Carisma: "+1 em Presença, sem aumentar PE.",
  "Conjuração": "O acessório contém um ritual de 1º círculo. Enquanto estiver empunhando o item, você pode conjurá-lo como se o conhecesse. Se já conhece o ritual, o custo diminui em 1 PE. A conjuração pelo item dispensa gestos e componentes. Formas avançadas exigem o custo adicional e o cumprimento dos pré-requisitos.",
  "Escudo Mental": "RD mental 10.",
  "Reflexão": "Uma vez por rodada, quando for alvo de um ritual, você pode gastar PE iguais ao custo dele para refleti-lo ao conjurador. A DT e os demais efeitos se mantêm, e você toma as decisões exigidas pelo ritual.",
  Sagacidade: "+1 em Intelecto, sem conceder perícias nem graus de treinamento.",
  Defesa: "+5 de Defesa.",
  Destreza: "+1 em Agilidade.",
  Potência: "+1 na DT de seus poderes, habilidades e rituais.",
  "Esforço Adicional": "+5 PE após um dia de uso.",
  "Disposição": "+1 em Vigor.",
  Pujança: "+1 em Força.",
  Vitalidade: "+15 PV após um dia de uso.",
  ...Object.fromEntries(elementalProtection.map(([name, element]) => [name, `Você recebe resistência a dano de ${element} 10. Para efeitos das regras de itens amaldiçoados, o acessório conta como um item de ${element}.`])),
  Antielemento:
    "A arma é letal contra criaturas de um elemento específico. Ao atacar uma criatura desse elemento, você pode gastar 2 PE. Se acertar, causa +4d8 de dano. Para sortear o elemento afetado, role 1d4. 1 é Conhecimento, 2 é Energia, 3 é Morte e 4 é Sangue.",
  "Ritualística":
    "Você pode armazenar na arma um ritual que tenha um ser como alvo ou afete uma área, pagando os PE da conjuração. O efeito fica guardado até você acertar um ataque com a arma e decidir descarregá-lo como ação livre. O ser atingido vira o alvo do ritual ou o centro da área. Depois de descarregar, você pode armazenar outro ritual.",
  Senciente:
    "Com uma ação de movimento e 2 PE, a arma passa a flutuar ao seu lado. Uma vez por rodada, ela ataca um ser à sua escolha usando as mesmas estatísticas que teria se você a empunhasse. O alcance é curto ou o alcance da arma, o que for maior. No início de cada turno seu, gaste 1 PE para mantê-la flutuando. Se o pagamento não for feito, ela cai. Você pode pegá-la no ar com uma ação de movimento e soltá-la como ação livre para que volte a flutuar.",
  Empuxo:
    "Disponível apenas para armas corpo a corpo. A arma pode ser arremessada em alcance curto. Se já for arremessável, seu alcance sobe uma categoria. Ao arremessá-la, acrescente um dado de dano do mesmo tipo. Após o ataque, ela retorna no mesmo turno e pegá-la exige uma reação.",
  Energética:
    "Você pode gastar 2 PE por ataque para transformar em Energia pura a arma, exceto a empunhadura, ou a munição disparada. Nesse ataque, você recebe +5 no teste de ataque, ignora resistência a dano e converte todo o dano para Energia. Armas corpo a corpo iluminam como uma lâmpada e a munição assume a forma de feixes luminosos de plasma.",
  Vibrante:
    "A arma vibra com um fluxo de Energia. Você recebe a habilidade Ataque Extra da trilha Operações Especiais do combatente; se já a possui, o custo para usá-la diminui em -1 PE.",
  Consumidora:
    "Alvos atingidos ficam lentos até o fim da cena. Ao atacar, você também pode gastar 2 PE para deixar o alvo imóvel por uma rodada se acertar.",
  Erosiva:
    "A arma acelera o envelhecimento dos alvos, causando +1d8 de dano de Morte. Quando ataca, você pode gastar 2 PE. Se acertar, a vítima sofre 2d4 de dano de Morte no início dos turnos pelas próximas duas rodadas.",
  Repulsora:
    "A arma gera uma aura espiralada que desacelera ataques, fornecendo +2 de Defesa enquanto empunhada. Ao bloquear, você pode gastar 2 PE para receber +5 adicional na Defesa.",
  Lancinante:
    "A arma inflige ferimentos terríveis, causando +1d8 de dano de Sangue. Este dado é multiplicado em acertos críticos.",
  Predadora:
    "A arma anula as penalidades por camuflagem leve e cobertura leve. Se for uma arma de ataque à distância, seu alcance aumenta em uma categoria. Ela também dobra a margem de ameaça. Aplique a duplicação antes dos bônus que aumentam a margem.",
  Sanguinária:
    "Os ferimentos causados pela arma se rasgam além da área acertada. Um ser atingido fica sangrando. Sangramento causado pela arma é cumulativo — um ser atingido duas vezes sofre 2d6 pontos de dano de sangramento por rodada. Além disso, quando você faz um acerto crítico com a arma ela drena o sangue derramado, o que deixa o alvo fraco e concede a você 2d10 pontos de vida temporários.",
};

export const CURSE_ELEMENT = {
  ...Object.fromEntries(Object.entries({
    Conhecimento: ["Antielemento", "Ritualística", "Senciente", "Abascanta", "Profética", "Sombria", "Carisma", "Conjuração", "Escudo Mental", "Reflexão", "Sagacidade"],
    Energia: ["Empuxo", "Energética", "Vibrante", "Cinética", "Lépida", "Voltaica", "Defesa", "Destreza", "Potência"],
    Morte: ["Consumidora", "Erosiva", "Repulsora", "Letárgica", "Repulsiva", "Esforço Adicional"],
    Sangue: ["Lancinante", "Predadora", "Sanguinária", "Regenerativa", "Sádica", "Disposição", "Pujança", "Vitalidade"],
  }).flatMap(([element, names]) => names.map(name => [name, element]))),
  ...Object.fromEntries(elementalProtection),
};

export const ELEMENT_COLORS = {
  Conhecimento: "#4ecdc4",
  Energia: "#ffd166",
  Morte: "#9b5de5",
  Sangue: "#ef476f",
  Medo: "#ffffff",
};

export const OPPRESSOR_ELEMENTS = {
  Sangue: "Morte",
  Conhecimento: "Sangue",
  Energia: "Conhecimento",
  Morte: "Energia",
};

export function getAllowedModsForItem(item, selected = []) {
  if (!item) return [];
  if (item.grupo === "Munição" || item.grupo === "Proteção") {
    return MOD_RULES[`${item.grupo}:${item.nome}`] || [];
  }
  const mods = MOD_RULES[item.grupo] || [];
  if (item.grupo !== "Acessórios") return mods;
  const hasBaseBonus = item.nome !== "Kit de Perícia";
  return [
    ...mods.filter(name => name !== "Aprimorado" || hasBaseBonus),
    ...(selected.includes("Função Adicional") ? ["Aprimorado (função adicional)"] : []),
  ];
}

export function getAllowedCursesForItem(item) {
  if (!item || item.nome === "Kit de Perícia") return [];
  return CURSE_RULES[item.grupo] || [];
}

const shortBullets = "Balas Curtas (Pacote)";
const longBullets = "Balas Longas (Pacote)";
const shells = "Cartuchos (Pacote)";
const arrows = "Flechas (Pacote)";
const swornAmmo = "Munição Jurada";
const calibers = new Set([shortBullets, longBullets, shells, swornAmmo]);
const weaponAmmo = {
  Pistola: shortBullets,
  Revólver: shortBullets,
  Submetralhadora: shortBullets,
  "Fuzil de Caça": longBullets,
  "Fuzil de Assalto": longBullets,
  "Fuzil de Precisão": longBullets,
  Metralhadora: longBullets,
  Espingarda: shells,
  Arco: arrows,
  Besta: arrows,
  "Arco Composto": arrows,
  Balestra: arrows,
  "Lança-Chamas": "Combustível (Pacote)",
  Bazuca: "Foguete",
};

export const weaponAmmoName = weapon => Object.hasOwn(weaponAmmo, weapon.nome) ? weaponAmmo[weapon.nome] : "";
export const canChooseAmmoCaliber = item => calibers.has(item?.nome);

export function ammoFitsWeapon(weapon, ammo) {
  const expected = weaponAmmoName(weapon);
  if (!expected || !ammo) return false;
  if (ammo.nome === swornAmmo) {
    if (expected !== shortBullets && expected !== longBullets) return false;
  } else if (ammo.nome !== expected) return false;
  return !calibers.has(expected) ||
    Boolean(ammo.heavyCaliber) === Boolean(weapon.modificacoes?.includes("Calibre Grosso"));
}

export function applyAmmoEffects(weapon, ammo) {
  if (!ammoFitsWeapon(weapon, ammo) || (ammo.nome !== shortBullets && ammo.nome !== longBullets) ||
      !ammo.modificacoes?.length) return weapon;
  const crit = parseCrit(weapon.critico);
  const dumDum = ammo.modificacoes.includes("Dum Dum");
  const explosive = ammo.modificacoes.includes("Explosiva");
  return {
    ...weapon,
    critico: dumDum && crit.mult ? formatCrit({ ...crit, mult: crit.mult + 1 }, weapon.critico) : weapon.critico,
    dano: explosive ? addPlusFlatDamage(weapon.dano, "2d6") : weapon.dano,
  };
}

export function swornAmmoAttack(weapon, ammo) {
  if (ammo?.nome !== swornAmmo || !ammoFitsWeapon(weapon, ammo)) return null;
  const crit = parseCrit(weapon.critico);
  return {
    critico: crit.margin ? formatCrit({ ...crit, margin: Math.max(1, 2 * crit.margin - 21) }, weapon.critico) : "",
    dano: addPlusFlatDamage(weapon.dano, "6d12 de Conhecimento"),
  };
}

export function removeInvalidAmmoLinks(inventory) {
  const byId = new Map(inventory.map(item => [String(item.id), item]));
  return inventory.map(item => item.ammoId && !ammoFitsWeapon(item, byId.get(String(item.ammoId)))
    ? { ...item, ammoId: "" } : item);
}

export function applyFavoriteWeapon(item, categoryReduction, killingMachine = false) {
  if (!categoryReduction) return item;
  const weapon = { ...item, cat: Math.max(0, Number(item.cat || 0) - categoryReduction) };
  if (killingMachine) {
    const crit = parseCrit(weapon.critico);
    if (crit.margin) {
      weapon.critico = formatCrit({ ...crit, margin: Math.max(1, crit.margin - 2) }, weapon.critico);
    }
    if (weapon.dano) {
      weapon.dano = weapon.dano.replace(/(^|\/| a )(\d+)d(\d+)/g, (_, prefix, count, die) =>
        `${prefix}${Number(count) + 1}d${die}`);
    }
  }
  return weapon;
}

export function addPlusFlatDamage(dano, value) {
  if (!dano) return dano;
  const text = String(dano).trim();
  if (!text) return text;
  return `${text}+${value}`;
}

export function applyWorkWeapon(item) {
  const crit = parseCrit(item.critico);
  return {
    ...item,
    dano: item.dano?.split("/").map(mode => addPlusFlatDamage(mode, 1)).join("/"),
    critico: crit.margin ? formatCrit({ ...crit, margin: Math.max(1, crit.margin - 1) }, item.critico) : item.critico,
    workWeapon: true,
  };
}

export function increaseDiceCount(dano, amount = 1) {
  if (!dano) return dano;
  const match = String(dano).match(/^(\d+)d(\d+)(.*)$/i);
  if (!match) return dano;
  const qtd = Number(match[1]) + amount;
  return `${qtd}d${match[2]}${match[3] || ""}`;
}

export function shiftRangeUp(alcance) {
  const map = {
    Curto: "Médio",
    "Curto ": "Médio",
    Médio: "Longo",
    Longo: "Extremo",
  };
  return map[alcance] || alcance;
}

export function parseCrit(critico) {
  const raw = (critico || "").trim();
  if (!raw) return { margin: null, mult: null };
  const marginMatch = raw.match(/^(\d+)(?:\s*\/\s*x(\d+))?$/i);
  if (marginMatch) {
    return {
      margin: Number(marginMatch[1]),
      mult: marginMatch[2] ? Number(marginMatch[2]) : 2,
    };
  }
  const multMatch = raw.match(/^x(\d+)$/i);
  if (multMatch) {
    return { margin: 20, mult: Number(multMatch[1]) };
  }
  return { margin: null, mult: null };
}

export function formatCrit({ margin, mult }, original) {
  if (!margin || !mult) return original;
  if (margin === 20) return `x${mult}`;
  return `${margin}/x${mult}`;
}

const modificationSection = "Modificações aplicadas:\n";
const curseSection = "Maldições aplicadas:\n";
const modificationLabel = name => name;
const curseLabel = name => CURSE_ELEMENT[name] ? `${name} (${CURSE_ELEMENT[name]})` : name;

function appendUpgradeNotes(description, heading, upgrades, descriptions, label) {
  if (!upgrades.length) return description;
  const notes = upgrades.map(name => `${label(name)}. ${descriptions[name] || ""}`.trimEnd());
  return [description, heading + notes.join("\n\n")].filter(Boolean).join("\n\n").trim();
}

export function applyItemModifications(baseItem, selectedMods) {
  const item = { ...baseItem };
  const crit = parseCrit(item.critico);

  selectedMods.forEach((mod) => {
    item.cat = Number(item.cat || 0) + 1;

    switch (mod) {
      case "Cruel":
        item.dano = addPlusFlatDamage(item.dano, 2);
        break;
      case "Calibre Grosso":
        item.dano = increaseDiceCount(item.dano, 1);
        break;
      case "Blindada":
      case "Reforçada":
        item.espacos = Number(item.espacos || 0) + 1;
        break;
      case "Discreto":
      case "Discreta":
        item.espacos = Math.max(0, Number(item.espacos || 0) - 1);
        break;
      case "Perigosa":
      case "Mira Laser":
        if (crit.margin) crit.margin = Math.max(12, crit.margin - 2);
        break;
      case "Mira Telescópica":
        item.alcance = shiftRangeUp(item.alcance);
        break;
      case "Dum Dum":
        if (crit.mult) crit.mult += 1;
        break;
      case "Explosiva":
        item.dano = addPlusFlatDamage(item.dano, "2d6");
        break;
      default:
        break;
    }
  });

  item.critico = formatCrit(crit, item.critico);
  if (selectedMods.length) item.desc = appendUpgradeNotes(item.desc, modificationSection, selectedMods, MOD_FULL_DESC, modificationLabel);
  item.modificacoes = selectedMods;
  return item;
}

function refreshUpgradeNotes(description, heading, upgrades, descriptions, label) {
  const knownUpgrades = upgrades.filter(name => Object.hasOwn(descriptions, name));
  if (!knownUpgrades.length) return description;

  const paragraphs = description.split("\n\n");
  const sectionIndex = paragraphs.findIndex(paragraph => paragraph.startsWith(heading));
  if (sectionIndex === -1) {
    return appendUpgradeNotes(description, heading, knownUpgrades, descriptions, label);
  }

  // Keep the base description and any item-specific notes outside this section.
  const nextSection = paragraphs.findIndex((paragraph, index) => index > sectionIndex &&
    [modificationSection, curseSection, "Ritual de Conjuração:", "Ritual do selo:"].some(prefix => paragraph.startsWith(prefix)));
  const end = nextSection === -1 ? paragraphs.length : nextSection;
  const notes = paragraphs.slice(sectionIndex, end);
  notes[0] = notes[0].slice(heading.length);
  for (const name of knownUpgrades) {
    const index = notes.findIndex(note => note.startsWith(`${label(name)}. `) || note.startsWith(`${name}. `));
    const current = `${label(name)}. ${descriptions[name]}`;
    if (index === -1) notes.push(current);
    else notes[index] = current;
  }
  return [...paragraphs.slice(0, sectionIndex), heading + notes.filter(Boolean).join("\n\n"), ...paragraphs.slice(end)].join("\n\n");
}

// Only replace known catalog snapshots. Keep custom descriptions and appended notes intact.
const previousItemText = new Map([
  ["Anéis do Elo Mental", "Após 24 horas de uso, o par conecta dois portadores por telepatia. A ligação usa a melhor combinação de dados e bônus de Vontade disponível entre eles. Dano mental, condições mentais e condições de medo atingem os dois."],
  ["Arcabuz dos Moretti", "Arma de fogo simples de uma mão, com +2 no ataque e sem consumo de munição. Role 1d6 a cada disparo para definir os dois dados de dano, nesta ordem: d4, d6, d8, d10, d12 ou d20."],
  ["Bateria Reversa", "Drena um aparelho em alcance curto com uma ação padrão e 2 PE. Uma ação padrão transfere a carga guardada para outro aparelho em alcance curto. A cada uso, faça Ocultismo (DT 15, +5 por uso anterior no dia). Uma falha causa uma explosão de Energia de 12d6 a até 3 m."],
  ["Coração Pulsante", "Se estiver empunhando o coração, use uma reação para reduzir à metade o dano recebido. Depois faça Fortitude (DT 15, +5 por uso anterior no dia). O coração se rompe em caso de falha. Drene diariamente o compartimento em que o guardar."],
  ["Jaqueta de Veríssimo", "Peça única com resistência 15 a dano paranormal. Use uma reação e 2 PE para receber, no lugar de um aliado adjacente, o dano que ele sofreria."],
  ["Pérola de Sangue", "Absorva a pérola com uma ação de movimento para ganhar +5 em testes ligados a Agilidade, Força e Vigor na cena. Ao fim dela, faça Fortitude (DT 20). Uma falha fatiga até o fim do dia, ou deixa você morrendo se falhar por 5 ou mais. Morrer assim transforma você em uma criatura de Sangue."],
  ["Punhos Enraivecidos", "Seus ataques desarmados causam dano de Sangue. Cada acerto permite emendar outro ataque contra o mesmo alvo por 2 PE, depois 4 PE, depois 6 PE e assim por diante, até errar ou ficar sem PE."],
  ["Relógio de Arnaldo", "Peça única. Uma vez por rodada, permite repetir a rolagem de um dado que caiu em 1. O custo começa em 1 PE e sobe em 1 PE a cada ativação no mesmo dia."],
  ["Seringa de Transfiguração", "Use uma ação padrão para colher sangue de um alvo adjacente. Contra um alvo involuntário, é preciso acertar um ataque corpo a corpo. Com outra ação padrão, injete a amostra em alguém adjacente, que assume a aparência do doador por um dia. Ao voltar à forma original, um 1 em 1d6 custa 1 PV permanente."],
  ["Tela do Pesadelo", "Arme a tela com uma ação padrão e 2 PE. O próximo toque dispara uma ilusão. Se falhar em Vontade (DT do ativador +5), o alvo sofre 4d6 de dano mental e repete o teste a cada rodada até resistir, enlouquecer ou a tela ser destruída."],
  ["Vislumbre do Fim", "Use uma ação de movimento para analisar um ser visível. Os óculos estimam o tempo de vida de pessoas comuns. Para Marcados e criaturas, revelam a resistência mais baixa e as vulnerabilidades."],
  ["Kit de Perícia", "Um conjunto de ferramentas necessárias para algumas perícias ou usos de perícias. Sem o kit, você sofre –5 no teste. Existe um kit de perícia para cada perícia que exige este item."],
  ...[1, 2, 3, 4].map(circle => [`Selos Paranormais · ${circle}º círculo`, `Contém um ritual de ${circle}º círculo. Leia o selo em voz alta como ação padrão ou com o tempo do ritual, o que for maior. Se desconhecer o ritual, faça Ocultismo (CD 20 + custo em PE). O selo é consumido ao conjurar, dispensa componentes e mantém os riscos da conjuração.`]),
]);

export function inventoryItemDescription(item, catalogItem) {
  let description = item.desc || "";
  if (!item.custom && catalogItem?.desc && catalogItem.nome === item.nome) {
    const previous = previousItemText.get(item.nome);
    if (!description) description = catalogItem.desc;
    else if (previous && description.startsWith(previous)) {
      description = catalogItem.desc + description.slice(previous.length);
    }
  }
  const withModifications = refreshUpgradeNotes(description, modificationSection,
    item.modificacoes || [], MOD_FULL_DESC, modificationLabel);
  return refreshUpgradeNotes(withModifications, curseSection, item.maldicoes || [], CURSE_FULL_DESC, curseLabel);
}

const curseDamageElements = new Map([["Lancinante", "Sangue"], ["Erosiva", "Morte"]]);
const obsoleteCurseDamageElements = new Map([["Vibrante", "Energia"], ["Senciente", "Conhecimento"]]);

function addCurseDamage(item, element) {
  item.dano = addPlusFlatDamage(item.dano, "1d8");
  item.tipo = item.tipo ? `${item.tipo} + ${element}` : element;
}

export function repairLegacyCurseDamage(item, catalogItem) {
  const curses = item.maldicoes || [];
  if (!curses.some(name => obsoleteCurseDamageElements.has(name))) return item;
  if (!item.upgradeBase && !catalogItem) return item;

  const base = { ...catalogItem, ...item.upgradeBase };
  const modified = applyItemModifications(base, item.modificacoes || []);
  const legacy = { ...modified };
  const corrected = { ...modified };
  for (const curse of curses) {
    const element = curseDamageElements.get(curse);
    const legacyElement = element || obsoleteCurseDamageElements.get(curse);
    if (legacyElement) addCurseDamage(legacy, legacyElement);
    if (element) addCurseDamage(corrected, element);
  }

  // Match the obsolete calculation before adjusting a saved field, so custom stats are preserved.
  const damage = item.dano === legacy.dano ? corrected.dano : item.dano;
  const type = item.tipo === legacy.tipo ? corrected.tipo : item.tipo;
  return damage === item.dano && type === item.tipo ? item : { ...item, dano: damage, tipo: type };
}

export function applyItemCurses(baseItem, selectedCurses) {
  const item = { ...baseItem };
  selectedCurses.forEach((curse, index) => {
    item.cat = Number(item.cat || 0) + (index === 0 ? 2 : 1);
    const element = curseDamageElements.get(curse);
    if (element) addCurseDamage(item, element);
  });
  if (selectedCurses.length) item.desc = appendUpgradeNotes(item.desc, curseSection, selectedCurses, CURSE_FULL_DESC, curseLabel);
  item.maldicoes = selectedCurses;
  return item;
}
