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
