const melee = item => item.grupo === "Armas Corpo a Corpo" || item.nome === "Coletora";
const technology = item => item.grupo === "Acessórios" || item.grupo === "Armas de Fogo" ||
  item.grupo === "Armas Pesadas" || item.nome === "Arcabuz dos Moretti";
const fitsSpaces = (item, max) => Number(item.espacos) <= max;

export function ritualItemTarget(ritual, form) {
  switch (ritual.nome) {
    case "Amaldiçoar Arma":
      return { label: "Arma corpo a corpo ou munição", accepts: item => melee(item) || item.grupo === "Munição" || item.nome === "Munição Jurada" };
    case "Amaldiçoar Tecnologia":
      return { label: "Acessório ou arma de fogo", accepts: technology };
    case "Arma Atroz":
      return { label: "Arma corpo a corpo", accepts: melee };
    case "Convocação Instantânea":
      return form === "verdadeiro" ? { label: "Recipiente Médio e seu conteúdo (até 10 espaços)", sceneOnly: true }
        : { label: `Objeto preparado (até ${form === "discente" ? 10 : 2} espaços)`,
            accepts: item => fitsSpaces(item, form === "discente" ? 10 : 2) };
    case "Dissonância Acústica":
      return form === "discente" ? { label: "Objeto" } : null;
    case "Luz":
      return form === "discente" ? null : { label: "Objeto" };
    case "Compreensão Paranormal":
      return form === "verdadeiro" ? null : { label: "Ser ou objeto com informação", creatures: true };
    case "Eletrocussão":
      return form === "discente" ? null : { label: "Ser ou objeto", creatures: true };
    case "Desacelerar Impacto":
      return { label: `Ser ou objetos em queda (até ${form === "verdadeiro" ? 100 : 10} espaços no total)`,
        creatures: true, accepts: item => fitsSpaces(item, form === "verdadeiro" ? 100 : 10) };
    case "Dissipar Ritual":
      return { label: "Ser, objeto ou área", creatures: true };
    case "Tela de Ruído":
      return form === "verdadeiro" ? { label: "Ser ou objeto Enorme ou menor", creatures: true } : null;
    case "Chamas do Caos":
      return form === "basico" ? { label: "Arma, objeto ou chama, conforme o efeito" } : null;
    case "Localização":
      return { label: form === "discente" ? "Pessoa que recebe a orientação" : "Pessoa ou objeto procurado", sceneOnly: true };
    case "Transfigurar Água":
      return { label: "Corpo d’água ou embarcação, conforme o efeito", sceneOnly: true };
    case "Sopro do Caos":
      return { label: "Ser, objeto ou área, conforme o efeito", creatures: true };
    case "Polarização Caótica":
      return form === "basico" ? null : { label: "Ser ou objetos metálicos, conforme a forma", creatures: true,
        accepts: item => fitsSpaces(item, 10) };
    default:
      return null;
  }
}

export const ritualAttackWeapon = (ritual, form) =>
  ritual.nome === "Decadência" && form === "discente" ? { label: "Arma do ataque corpo a corpo", accepts: melee } : null;

const baseCommands = ["Fuja", "Largue", "Pare", "Sente-se", "Venha"];
const modes = {
  "Alterar Destino": ["Teste de resistência", "Defesa contra um ataque"],
  "Alterar Memória": ["Alterar detalhes", "Apagar memórias"],
  "Chamas do Caos": ["Chamejar", "Esquentar", "Extinguir", "Modelar"],
  "Invadir Mente": ["Rajada Mental", "Ligação Telepática"],
  "Polarização Caótica": ["Atrair", "Repelir"],
  "Sopro do Caos": ["Ascender", "Sopro", "Vento"],
  "Transfigurar Água": ["Congelar", "Derreter", "Enchente na área", "Enchente na embarcação", "Evaporar", "Partir"],
  "Transfigurar Terra": ["Amolecer", "Modelar", "Solidificar"],
  "Vidência": ["Sabe o mínimo (+10)", "Algumas informações (+5)", "Conhece bem (+0)", "Pertence pessoal (−5)", "Parte do corpo (−10)"],
};
const details = {
  "Alterar Memória": "Memória afetada",
  "Controle Mental": "Ordem que os alvos devem cumprir",
  "Distorcer Aparência": "Aparência escolhida",
  "Flagelo de Sangue": "Ordem gravada na marca",
  "Salto Fantasma": "Destino do salto",
  Teletransporte: "Destino do teletransporte",
  "Tecer Ilusão": "Ilusão criada",
};
export const ritualChoiceDetail = ritual => details[ritual.nome] || "";
const creature = { label: "Alvo do ritual", creatures: true, sceneOnly: true };
const scene = label => ({ label, sceneOnly: true, sceneTarget: true });
const self = { ...creature, personOnly: "self", defaultSelf: true };

export function ritualModes(ritual, form) {
  if (ritual.nome === "Perturbação") {
    return [...baseCommands, ...(form !== "basico" ? ["Sofra"] : []), ...(form === "verdadeiro" ? ["Ataque"] : [])];
  }
  if (ritual.nome === "Chamas do Caos" && form !== "basico") return [];
  if (ritual.nome === "Polarização Caótica" && form !== "basico") return [];
  return modes[ritual.nome] || [];
}

export function configuredRitualTarget(ritual, form, mode) {
  const advanced = form !== "basico";
  const trueForm = form === "verdadeiro";
  switch (ritual.nome) {
    case "Chamas do Caos":
      if (advanced) return scene("Local das chamas");
      if (mode === "Chamejar") return { label: "Arma corpo a corpo", accepts: melee };
      if (mode === "Esquentar") return { label: "Objeto que será aquecido" };
      return scene("Chama na cena");
    case "Invadir Mente":
      return { ...creature, buffAllies: true, max: trueForm ? 5 : mode === "Ligação Telepática" && !advanced ? 2 : 1,
        min: mode === "Ligação Telepática" && !advanced ? 2 : 1 };
    case "Sopro do Caos":
      return mode === "Ascender" ? { label: "Ser ou objeto a erguer", creatures: true } : scene("Área do vento");
    case "Transfigurar Água":
      return scene(mode === "Enchente na embarcação" ? "Embarcação" : "Corpo d’água");
    case "Transfigurar Terra":
      return scene("Área ou material a transfigurar");
    case "Transfusão Vital":
      return { ...creature, buffAllies: true, personOnly:"ally" };
    case "Controle Mental":
      return { ...creature, max: trueForm ? 10 : advanced ? 5 : 1 };
    case "Cicatrização":
      return { ...creature, buffAllies:true, max: trueForm ? 8 : 1, defaultSelf: true };
    case "Desacelerar Impacto":
      return { ...ritualItemTarget(ritual, form), max: trueForm ? 100 : 10, itemSpaces: trueForm ? 100 : 10,
        onlyItemsTogether: !trueForm };
    case "Definhar":
      return { ...creature, max: trueForm ? 5 : 1, defaultSelf: true };
    case "Âncora Temporal":
    case "Ferver Sangue":
      return { ...creature, max: trueForm ? 8 : 1, defaultSelf: true };
    case "Eco Espiral":
      return { ...creature, max: advanced ? 5 : 1, defaultSelf: true };
    case "Eletrocussão":
      return form === "discente" ? scene("Direção da linha elétrica")
        : { ...ritualItemTarget(ritual, form), max: trueForm ? 8 : 1 };
    case "Compreensão Paranormal":
      return trueForm ? self : { ...ritualItemTarget(ritual, form), max: advanced ? 8 : 1 };
    case "Luz":
      return form === "discente" ? { ...scene("Posição da primeira esfera"), max: 4 } : null;
    case "Polarização Caótica":
      if (!advanced) return mode === "Atrair" ? { label: "Objeto metálico para atrair (até 2 espaços)", accepts: item => fitsSpaces(item, 2) } : self;
      return { ...ritualItemTarget(ritual, form), max: form === "discente" ? 10 : 1, itemSpaces: 10 };
    case "Perturbação":
      return { ...creature, max: trueForm && mode !== "Ataque" ? 5 : 1 };
    case "Salto Fantasma":
      return trueForm ? { ...creature, companion: true, defaultSelf: true, max: 3 } : self;
    case "Nuvem de Cinzas":
      return { ...scene("Centro da nuvem"), creatures: form === "discente", buffAllies: form === "discente", max: form === "discente" ? 8 : 1 };
    case "Teletransporte":
      return { ...creature, max: 5 };
    case "Decadência":
      return trueForm ? self : null;
    case "Consumir Manancial":
      return self;
    default:
      return null;
  }
}

export function defaultRitualTarget(ritual) {
  if (/^voc[eê]$/i.test(ritual.alvo || "")) return self;
  if (/^(?:nuvem|esfera|explosão|área|círculo|emanação|ilusão|buraco negro|\d+ cubos)\b/i.test(ritual.alvo || "")) {
    return ritual.alcance === "Pessoal" ? self : scene("Local do efeito");
  }
  return null;
}
