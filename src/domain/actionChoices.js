import { AFFINITY_ELEMENTS } from "./characterPlay";

const ally = { label: "Aliado", kind: "ally" };
const person = { label: "Pessoa ou criatura", kind: "person" };
const enemy = { label: "Oponente", kind: "enemy" };
const firearm = { label: "Arma de fogo", kind: "firearm" };
const melee = { label: "Arma corpo a corpo", kind: "melee" };
const item = { label: "Item", kind: "item" };
const weapon = { label: "Arma do ataque", kind: "weapon" };
const area = { label: "Local na cena", kind: "text" };
const pick = (label, options) => ({ label, options });
const rename = (field, label) => ({ ...field, label });
const many = (field, max, min = 1) => ({ ...field, max, min });
const move = pick("Manobra", ["Derrubar", "Desarmar", "Empurrar", "Quebrar"]);
const attribute = pick("Atributo-base", ["Força", "Agilidade"]);

export const abilityChoices = {
  "Magnum Opus": { fields: [rename(person, "Quem o reconhece")] },
  Acalentar: { fields: [rename(ally, "Quem será acalmado")] },
  "Espírito Cívico": { cost: 1, fields: [rename(ally, "Quem recebe a ajuda")] },
  "Motor de Busca": { cost: 2, fields: [{ label: "Perícia que será substituída", kind: "allSkills" }] },
  Impostor: { cost: 2, fields: [{ label: "Perícia que será substituída", kind: "allSkills" }] },
  "Inspirar Confiança": { cost: 2, reaction: true, fields: [ally] },
  Estrategista: { cost: ({ choices }) => choices[0].length, fields: ({ intellect }) => [many(ally, intellect)] },
  "Brecha na Guarda": { cost: 2, reaction: true, fields: [rename({ ...ally, kind: "selfOrAlly" }, "Quem faz o ataque adicional"), enemy] },
  "Oficial Comandante": { cost: 5, fields: [many(ally, Infinity)] },
  Revidar: { cost: 2, reaction: true, fields: [melee, enemy] },
  "Força Opressora": { cost: 1, fields: [enemy, pick("Manobra", ["Derrubar", "Empurrar"])] },
  "Surto de Adrenalina": { cost: 5, fields: [pick("Ação adicional", ["Padrão", "Movimento"])] },
  "Cai Dentro": { cost: 1, reaction: true, fields: [ally, enemy] },
  "Disparo Letal": { cost: 1, fields: [firearm] },
  "Disparo Impactante": { cost: 2, fields: [firearm, enemy, move] },
  "Ataque Extra": { cost: 2, fields: [weapon, enemy] },
  "Ataque Furtivo": { cost: 1, fields: [weapon, enemy] },
  Assassinar: { cost: 3, fields: [enemy, pick("Efeito em caso de falha na resistência", ["Inconsciente", "Morrendo"])] },
  "Primeiros Socorros": { note:"Aliado adjacente morrendo. Informe o total de Medicina antes da penalidade por falta de kit. DT 20, +5 por estabilização na cena.",
    fields:[ally,{label:"Total de Medicina",kind:"number",minimum:0,maximum:150}] },
  Regenerativa: {cost:1,fields:[{label:"Resultado de 1d12",kind:"number",minimum:1,maximum:12}]},
  Paramédico: {
    note: "Informe o resultado dos dados da mesa. Escolha você ou um aliado adjacente. Requer kit de Medicina.",
    cost: ({ choices }) => Number(choices[1][0] || 2),
    fields: ({ nex, draft }) => {
      const dice = Number(draft["Dados de cura (d10)"]?.[0] || 2);
      return [rename({ ...ally, kind: "selfOrAlly" }, "Quem recebe a cura"),
        pick("Dados de cura (d10)", ["2", "3", "4", "5"].slice(0, 1 + [40, 65, 99].filter(level => nex >= level).length)),
        { label: "Resultado de cura rolado na mesa", kind: "number", minimum: dice, maximum: 10 * dice }];
    },
  },
  "Equipe de Trauma": { cost: 2, fields: [ally, { label: "Condição a remover", kind: "text" }] },
  Resgate: { fields: [ally] },
  Reanimação: { cost: 10, fields: [ally] },
  Eloquência: {
    cost: ({ choices }) => choices[0].length,
    fields: [many(person, Infinity), pick("Perícia do teste", ["Diplomacia", "Enganação", "Intimidação"])],
  },
  "Discurso Motivador": { cost: ({ choices }) => choices[1][0] === "+2d20" ? 8 : 4,
    fields: ({ nex }) => [many(ally, Infinity, 0), pick("Bônus", nex >= 65 ? ["+1d20", "+2d20"] : ["+1d20"])] },
  "Eu Conheço um Cara": { fields: [{ label: "Favor solicitado", kind: "text" }] },
  "Truque de Mestre": { cost: 5, fields: [ally, { label: "Habilidade que o aliado usou", kind: "text" }] },
  "Golpe Demolidor": { cost: 1, fields: [melee, rename(item, "Objeto que será quebrado")] },
  Incansável: { cost: 2, fields: [attribute] },
  "Presteza Atlética": { cost: 1, fields: [attribute, { ...ally, optional: true }] },
  "Tiro de Cobertura": { cost: 1, fields: [firearm, person] },
  "Conhecimento Aplicado": { cost: 2, fields: [{ label: "Perícia do teste", kind: "skill" }] },
  "Perito em Explosivos": { fields: ({ intellect }) => [{ label: "Explosivo", kind: "explosive" }, many(rename(person, "Alvos poupados"), intellect, 0)] },
  "Criar Selo": {
    cost: ({ choices, rituals }) => rituals.find(ritual => ritual.nome === choices[0][0])?.custoBase || 0,
    fields: [{ label: "Ritual para gravar no selo", kind: "ritual" }],
    note: "Gasta uma ação de interlúdio e guarda o selo do ritual escolhido na mochila.",
  },
  "Anular Ritual": { reaction: true, cost: ({ choices }) => Number(choices[1][0] || 0), fields: [
    { label: "Ritual que você quer anular", kind: "anyRitual" },
    { label: "PE gastos pelo conjurador", kind: "number", minimum: 0, maximum: 999 },
  ], note: "Faça o teste oposto de Ocultismo na mesa." },
  "Improvisar Componentes": { fields: [{ label: "Elemento do componente", kind: "element" },
    { label: "Resultado de Investigação na mesa (DT 15)", kind: "number", minimum: 15, maximum: 999 }] },
  "Intuição Paranormal": { fields: [pick("Atributo que será somado", ["Intelecto", "Presença"])] },
  "Manipular Entropia": { cost: 2, reaction: true, fields: [person, { label: "Dados que o alvo deve rolar novamente", kind: "text" }] },
  "Arma de Sangue": { cost: 2, fields: [pick("Forma da arma", ["Garras", "Chifres", "Lâmina de sangue"])] },
  "Sangue Fervente": { fields: [attribute] },
  "Técnica Secreta": {
    cost: ({ choices }) => 2 * choices[0].length + (choices[0].includes("Letal duas vezes") ? 2 : 0),
    fields: ({ nex, draft }) => [
      many(pick("Efeitos da Técnica", nex >= 65 ? ["Amplo", "Destruidor", "Letal", "Letal duas vezes", "Perfurante"] : ["Amplo", "Destruidor"]), nex >= 65 ? 5 : 2),
      { label: "Arma usada na Técnica Secreta", kind: "favorite", fixed: true },
      enemy,
      ...(draft["Efeitos da Técnica"]?.includes("Amplo") ? [rename(enemy, "Alvo adicional")] : []),
    ],
    validate: choices => choices[0].includes("Letal") && choices[0].includes("Letal duas vezes") ? "Escolha uma das opções de Letal." : "",
  },
};

export const inventoryActionChoices = {
  "Emissor de Pulsos Paranormais": { cost: 1, fields: [pick("Elemento do pulso", AFFINITY_ELEMENTS)] },
  Algemas: { fields: [person] },
  Arpéu: { fields: [area] },
  Cicatrizante: { fields: [rename({ ...ally, kind: "selfOrAlly" }, "Quem recebe o cicatrizante"), {label:"Resultado de 2d8",kind:"number",minimum:2,maximum:16}] },
  "Granada de Atordoamento": { fields: [area] },
  "Granada de Fragmentação": { fields: [area] },
  "Granada de Fumaça": { fields: [area] },
  "Granada Incendiária": { fields: [area] },
  "Mina Antipessoal": { fields: [area] },
  "Pistola de Dardos": { fields: [person] },
  "Spray de Pimenta": { fields: [person] },
  Taser: { fields: [person] },
  "Amarras Paranormais": {
    cost: ({ choices }) => choices[0][0] === "Armadilha" ? 2 : 1,
    fields: ({ draft }) => [pick("Uso das amarras", ["Armadilha", "Laçar"]), draft["Uso das amarras"]?.[0] === "Armadilha" ? area : enemy],
  },
  "Câmera de Aura Paranormal": { cost: 1, fields: [rename({ ...person, kind: "personOrItem" }, "Pessoa ou objeto fotografado")] },
  "Medidor de Estabilidade da Membrana": { fields: [area] },
  "Bateria Reversa": { cost: ({ choices }) => choices[0][0] === "Drenar" ? 2 : 0,
    fields: [pick("Operação da bateria", ["Drenar", "Transferir carga"]), rename(item, "Aparelho")] },
  "Amarras Mortais": { cost: 2, fields: [person] },
  "Anéis do Elo Mental": { binding: true, fields: [rename(person, "Pessoa com o outro anel")] },
  Coletora: { fields: [rename(person, "Alvo morrendo")] },
  "Frasco de Vitalidade": {fields:[]},
  "Frasco de Lodo": { fields: ({draft})=>{
    const recent = draft["Ferimento"]?.[0] === "Até uma rodada";
    return [rename({...ally,kind:"selfOrAlly"},"Quem recebe o conteúdo"),
      pick("Ferimento",["Até uma rodada","Antigo · par","Antigo · ímpar"]),
      {label:recent?"Resultado de 6d8":"Resultado de 3d8",kind:"number",minimum:recent?6:3,maximum:recent?48:24}];
  } },
  "Jaqueta de Veríssimo": { cost: 2, reaction: true, fields: [rename(ally, "Aliado protegido")] },
  "Máscara das Pessoas nas Sombras": { cost: 2, fields: [rename(area, "Sombra de destino")] },
  "Munição Jurada": { binding: true, fields: [rename(person, "Alvo da munição")] },
  "Dedo Decepado": { binding: true, fields: [{ label: "Poder paranormal do dono anterior", kind: "paranormal" }] },
  "Seringa de Transfiguração": { fields: [rename(person, "Doador de sangue"), rename(person, "Quem recebe a amostra")] },
  "Teclado de Conexão Neural": { fields: [rename(item, "Computador")] },
  "Tela do Pesadelo": { cost: 2, fields: [area] },
  "Veículo Energizado": { reaction: true, fields: [rename(area, "Obstáculo")] },
  "Vislumbre do Fim": { fields: [person] },
};

export const elementalInventoryItems = new Set([
  "Componentes Ritualísticos", "Amarras Paranormais", "Scanner de Manifestação",
]);
