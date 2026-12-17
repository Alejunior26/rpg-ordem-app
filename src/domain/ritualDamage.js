// Somente dano de PV resolvido pelo jogador. Efeitos mentais, transferência
// e bônus aplicados a um ataque não autorizam outro desconto de PV.
const damage = new Set([
  "Convocar o Algoz", "Decadência", "Deflagração de Energia", "Descarnar",
  "Eco Espiral", "Eletrocussão", "Ferver Sangue", "Fim Inevitável",
  "Flagelo de Sangue", "Hemofagia", "Inexistir", "Lâmina do Medo",
  "Miasma Entrópico", "Paradoxo", "Poeira da Podridão", "Presença do Medo",
  "Tentáculos de Lodo", "Vomitar Pestes",
]);

export function ritualDealsDamage(name, form, mode) {
  if (!["basico", "discente", "verdadeiro"].includes(form)) return false;
  switch (name) {
    case "Invadir Mente": return mode === "Rajada Mental";
    case "Perturbação": return form !== "basico" && mode === "Sofra";
    case "Consumir Manancial":
    case "Contenção Fantasmagórica":
    case "Tecer Ilusão": return form === "verdadeiro";
    case "Polarização Caótica": return form === "discente";
    case "Chamas do Caos": return form !== "basico" || ["Esquentar", "Modelar"].includes(mode);
    case "Transfigurar Água": return mode === "Evaporar";
    case "Transfigurar Terra": return mode === "Amolecer";
    default: return damage.has(name);
  }
}
