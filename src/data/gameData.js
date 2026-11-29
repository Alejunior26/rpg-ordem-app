import { cursedItemsCatalog } from "./cursedItems";

export const NEX_VALUES = [
  5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 99,
];
export const ATTR_KEYS = ["FOR", "AGI", "INT", "VIG", "PRE"];
export const TRAINING_BONUS = {
  destreinado: 0,
  treinado: 5,
  veterano: 10,
  expert: 15,
};
export const TRAINING_LABEL = {
  destreinado: "0",
  treinado: "5",
  veterano: "10",
  expert: "15",
};
export const TRAINING_THEME = {
  destreinado: { text: "#8a8a8a", border: "#2f2f35", glow: "none" },
  treinado: {
    text: "#00f5d4",
    border: "#00f5d466",
    glow: "0 0 12px rgba(0,245,212,0.25)",
  },
  veterano: {
    text: "#ff4fd8",
    border: "#ff4fd866",
    glow: "0 0 12px rgba(255,79,216,0.25)",
  },
  expert: {
    text: "#ffd166",
    border: "#ffd16666",
    glow: "0 0 12px rgba(255,209,102,0.28)",
  },
  auto: {
    text: "#7c4dff",
    border: "#7c4dff88",
    glow: "0 0 14px rgba(124,77,255,0.32)",
  },
  normal: { text: "#ffffff", border: "#333333", glow: "none" },
};

export { colors } from "./theme";

export const MISSIONS_CATALOG = [
  "Operação Aurora",
  "Rastro no Outro Lado",
  "Confinamento 19",
  "Eco de Sangue",
];


export const rulesByClass = {
  Combatente: {
    pvBase: 20,
    pvNivel: 4,
    peBase: 2,
    peNivel: 2,
    sanBase: 12,
    sanNivel: 3,
    fixedChoices: [
      { label: "Combate Base", options: ["Luta", "Pontaria"] },
      { label: "Resistência Base", options: ["Fortitude", "Reflexos"] },
    ],
    freeChoicesBase: 1,
    defaultTrilha: "Aniquilador",
  },
  Especialista: {
    pvBase: 16,
    pvNivel: 3,
    peBase: 3,
    peNivel: 3,
    sanBase: 16,
    sanNivel: 4,
    fixedChoices: [],
    freeChoicesBase: 7,
    defaultTrilha: "Atirador de Elite",
  },
  Ocultista: {
    pvBase: 12,
    pvNivel: 2,
    peBase: 4,
    peNivel: 4,
    sanBase: 20,
    sanNivel: 5,
    fixedChoices: [
      { label: "Treino Base 1", options: ["Ocultismo"] },
      { label: "Treino Base 2", options: ["Vontade"] },
    ],
    freeChoicesBase: 3,
    defaultTrilha: "Conduíte",
  },
};

// 👇 CATÁLOGO COMPLETO DE RITUAIS COM FORMAS AVANÇADAS 👇
export const rituaisCatalog = [
  // 1º CÍRCULO (Custo Base: 1 PE)
  {
    nome: "Alterar Destino",
    elemento: "Energia",
    circulo: 4,
    custoBase: 10,
    alcance: "Pessoal",
    alvo: "Você",
    desc: "Você vislumbra seu futuro próximo, analisando milhões de possibilidades e escolhendo a melhor. Você recebe +15 em um teste de resistência ou na Defesa contra um ataque.",
    verdadeiro: {
      custoExtra: 5,
      desc: "Verdadeiro (+5 PE): muda o alcance para “curto” e o alvo para “um aliado à sua escolha”.",
    },
  },
  {
    nome: "Alterar Memória",
    elemento: "Conhecimento",
    circulo: 3,
    custoBase: 6,
    alcance: "Toque",
    alvo: "1 pessoa",
    desc: "Você invade a mente do alvo e altera ou apaga suas memórias de até uma hora atrás. Se escolher alterar as memórias, você pode mudar detalhes de eventos recentes, como a identidade de alguém encontrado ou o endereço de um lugar visitado, mas não reescrever completamente esses eventos. O alvo recupera suas memórias após 1d4 dias.",
    verdadeiro: {
      custoExtra: 4,
      desc: "Verdadeiro (+4 PE): você pode alterar ou apagar memórias de até 24 horas atrás. Requer 4º círculo.",
    },
  },
  {
    nome: "Amaldiçoar Arma",
    elemento: "Geral",
    circulo: 1,
    custoBase: 1,
    alcance: "Toque",
    alvo: "1 arma corpo a corpo ou pacote de munição",
    desc: "Quando aprender este ritual, escolha um elemento entre Conhecimento, Energia, Morte e Sangue. Este ritual passa a ser do elemento escolhido. Você imbui a arma ou munições com o elemento, fazendo com que causem +1d6 de dano do tipo do elemento.",
    discente: {
      custoExtra: 2,
      desc: "Discente (+2 PE): muda o bônus de dano para +2d6. Requer 2º círculo.",
    },
    verdadeiro: {
      custoExtra: 5,
      desc: "Verdadeiro (+5 PE): muda o bônus de dano para +4d6. Requer 3º círculo e afinidade.",
    },
  },
  {
    nome: "Amaldiçoar Tecnologia",
    elemento: "Energia",
    circulo: 1,
    custoBase: 1,
    alcance: "Toque",
    alvo: "1 acessório ou arma de fogo",
    desc: "Você imbui o alvo com Energia, fazendo-o funcionar acima de sua capacidade. O item recebe uma modificação a sua escolha.",
    discente: {
      custoExtra: 2,
      desc: "Discente (+2 PE): muda para duas modificações. Requer 2º círculo.",
    },
    verdadeiro: {
      custoExtra: 5,
      desc: "Verdadeiro (+5 PE): muda para três modificações. Requer 3º círculo e afinidade.",
    },
  },
  {
    nome: "Âncora Temporal",
    elemento: "Morte",
    circulo: 3,
    custoBase: 6,
    alcance: "Curto",
    alvo: "1 ser",
    desc: "Uma aura espiralada surge sobre o alvo. No início de cada turno dele, ele deve fazer um teste de Vontade. Se falhar, não poderá se deslocar naquele turno (ele ainda pode agir, só não pode se deslocar). Se o alvo passar nesse teste dois turnos seguidos o efeito termina.",
    verdadeiro: {
      custoExtra: 4,
      desc: "Verdadeiro (+4 PE): muda o alvo para “seres a sua escolha”. Requer 4º círculo.",
    },
  },
  {
    nome: "Aprimorar Físico",
    elemento: "Sangue",
    circulo: 2,
    custoBase: 3,
    alcance: "Toque",
    alvo: "1 ser",
    desc: "O alvo tem seus músculos tonificados e seus ligamentos reforçados, recebendo +1 em Agilidade ou Força, à escolha dele.",
    discente: {
      custoExtra: 3,
      desc: "Discente (+3 PE): muda o bônus para +2. Requer 3º círculo.",
    },
    verdadeiro: {
      custoExtra: 7,
      desc: "Verdadeiro (+7 PE): muda o bônus para +3. Requer 4º círculo e afinidade.",
    },
  },
  {
    nome: "Aprimorar Mente",
    elemento: "Conhecimento",
    circulo: 2,
    custoBase: 3,
    alcance: "Toque",
    alvo: "1 ser",
    desc: "O alvo tem sua mente energizada por fagulhos do Conhecimento. Ele recebe +1 em Intelecto ou Presença, à escolha dele (PE, perícias treinadas ou graus de treinamento).",
    discente: {
      custoExtra: 3,
      desc: "Discente (+3 PE): muda o bônus para +2. Requer 3º círculo.",
    },
    verdadeiro: {
      custoExtra: 7,
      desc: "Verdadeiro (+7 PE): muda o bônus para +3. Requer 4º círculo e afinidade.",
    },
  },
  {
    nome: "Arma Atroz",
    elemento: "Sangue",
    circulo: 1,
    custoBase: 1,
    alcance: "Toque",
    alvo: "1 arma corpo a corpo",
    desc: "A arma é recoberta por veias carmesim e passa a exalar uma aura de violência. Ela fornece +2 em testes de ataque e +1 na margem de ameaça.",
    discente: {
      custoExtra: 2,
      desc: "Discente (+2 PE): muda o bônus para +5 em testes de ataque. Requer 2º círculo.",
    },
    verdadeiro: {
      custoExtra: 5,
      desc: "Verdadeiro (+5 PE): muda o bônus para +5 em testes de ataque e +2 na margem de ameaça e no multiplicador de crítico. Requer 3º círculo e afinidade.",
    },
  },
  {
    nome: "Armadura de Sangue",
    elemento: "Sangue",
    circulo: 1,
    custoBase: 1,
    alcance: "Pessoal",
    alvo: "Você",
    desc: "Seu sangue escorre para fora do corpo, cobrindo-o sob a forma de uma carapaça que fornece +5 em Defesa. Esse bônus é cumulativo com outros rituais, mas não com bônus fornecido por equipamento.",
    discente: {
      custoExtra: 5,
      desc: "Discente (+5 PE): muda o efeito para “fornece +10 na Defesa e resistência a balístico, corte, impacto e perfuração 5”. Requer 3º círculo.",
    },
    verdadeiro: {
      custoExtra: 9,
      desc: "Verdadeiro (+9 PE): muda o efeito para “fornece +15 na Defesa e resistência a balístico, corte, impacto e perfuração 10”. Requer 4º círculo e afinidade.",
    },
  },
  {
    nome: "Canalizar o Medo",
    elemento: "Medo",
    circulo: 4,
    custoBase: 10,
    alcance: "Toque",
    alvo: "1 pessoa",
    desc: "Você transfere parte de seu poder para outra pessoa. Escolha um ritual de até 3º círculo que você conheça; o alvo pode conjurar este ritual em sua forma básica uma vez, sem pagar seu custo em PE (mas pode usar formas avançadas gastando seus próprios PE para isso). Até o ritual transferido ser conjurado, seus PE máximos diminuem em um valor igual ao custo dele.",
  },
  {
    nome: "Capturar o Coração",
    elemento: "Sangue",
    circulo: 4,
    custoBase: 10,
    alcance: "Curto",
    alvo: "1 pessoa",
    desc: "Você desperta uma paixão doentia e obcecada por você no alvo, que passa a querar agradá-lo a todo custo, mesmo que para isso precise ficar contra seus amigos. No início de cada turno do alvo ele deve fazer um teste de Vontade. Se falhar, age de forma a ajudá-lo na melhor de suas capacidades naquele turno. Se o alvo passar nesse teste dois turnos seguidos o efeito termina.",
  },
  {
    nome: "Chamas do Caos",
    elemento: "Energia",
    circulo: 2,
    custoBase: 3,
    alcance: "Curto",
    alvo: "veja texto",
    desc: "Você manipula o calor e o fogo. Ao conjurar o ritual, escolha um dos seguintes efeitos.\nChamejar: o alvo é uma arma corpo a corpo. Ela causa +1d6 pontos de dano de fogo.\nEsquentar: o alvo é um objeto, que começa a esquentar. Ele sofre 1d6 pontos de dano de fogo por rodada e causa o mesmo dano a qualquer ser que o esteja empunhando ou vestindo. A critério do mestre, o objeto ou o ser pode pegar fogo. Um ser pode gastar uma ação completa para resfriar o objeto (jogando areia ou jogando-o numa fonte de água próxima, por exemplo) e cancelar o efeito do ritual.\nExtinguir: o alvo é uma chama de tamanho Grande ou menor, que é apagada. Isso cria uma nuvem de fumaça que ocupa uma esfera de 3m de raio centrada onde estava a chama. Dentro da fumaça, seres têm camuflagem leve.\nModelar: o alvo é uma chama de tamanho Grande ou menor. A cada rodada, você pode gastar uma ação livre para movimentá-la 9m em qualquer direção. Se atravessar o espaço ocupado por um ser, ela causa 3d6 pontos de dano de fogo nele. Um ser só pode sofrer dano dessa maneira uma vez por rodada.",
    discente: {
      custoExtra: 3,
      desc: "Discente (+3 PE): muda a duração para sustentada e adiciona “Resistência: Reflexos reduz à metade”. Em vez do normal, uma vez por rodada você pode gastar uma ação de movimento para projetar uma labareda, num alvo em alcance curto. O alvo sofre 4d6 pontos de dano de Energia (Reflexos reduz à metade).",
    },
    verdadeiro: {
      custoExtra: 7,
      desc: "Verdadeiro (+7 PE): como discente, mas muda o dano para 8d6. Requer 3º círculo.",
    },
  },
  {
    nome: "Cicatrização",
    elemento: "Morte",
    circulo: 1,
    custoBase: 1,
    alcance: "Toque",
    alvo: "1 ser",
    desc: "Você acelera o tempo ao redor das feridas do alvo, que cicatrizam instantaneamente. O alvo recupera 3d8+3 PV, mas envelhece 1 ano automaticamente.",
    discente: {
      custoExtra: 2,
      desc: "Discente (+2 PE): aumenta a cura para 5d8+5 PV. Requer 2º círculo.",
    },
    verdadeiro: {
      custoExtra: 9,
      desc: "Verdadeiro (+9 PE): muda o alcance para “curto”, o alvo para “seres escolhidos” e aumenta a cura para 7d8+7 PV. Requer 4º círculo e afinidade com Morte.",
    },
  },
  {
    nome: "Cinerária",
    elemento: "Medo",
    circulo: 1,
    custoBase: 1,
    alcance: "Curto",
    alvo: "nuvem de 6m de raio",
    desc: "Você manifesta uma névoa carregada de essência paranormal. Rituais conjurados dentro da névoa têm sua DT aumentada em +5.",
    discente: {
      custoExtra: 2,
      desc: "Discente (+2 PE): além do normal, rituais conjurados dentro da névoa custam –2 PE.",
    },
    verdadeiro: {
      custoExtra: 5,
      desc: "Verdadeiro (+5 PE): além do normal, rituais conjurados dentro da névoa causam dano maximizado.",
    },
  },
  {
    nome: "Coincidência Forçada",
    elemento: "Energia",
    circulo: 1,
    custoBase: 1,
    alcance: "Curto",
    alvo: "1 ser",
    desc: "Você manipula os caminhos do caos para que o alvo tenha mais sorte. O alvo recebe +2 em testes de perícias.",
    discente: {
      custoExtra: 2,
      desc: "Discente (+2 PE): muda o alvo para aliados à sua escolha. Requer 2º círculo.",
    },
    verdadeiro: {
      custoExtra: 5,
      desc: "Verdadeiro (+5 PE): muda o alvo para aliados à sua escolha e o bônus para +5. Requer 3º círculo e afinidade.",
    },
  },
  {
    nome: "Compreensão Paranormal",
    elemento: "Conhecimento",
    circulo: 1,
    custoBase: 1,
    alcance: "Toque",
    alvo: "1 ser ou objeto",
    desc: "O ritual confere a você compreensão sobrenatural da linguagem. Se tocar um objeto contendo informação (ou livro, um dispositivo com uma gravação…), você entende as palavras mesmo que não conheça seu idioma, contanto que se trate de um idioma humano (não funciona com símbolos ou sigilos paranormais). Se tocar uma pessoa, pode se comunicar com ela como se falassem um idioma em comum. Se tocar um ser não inteligente, como um animal, pode perceber seus sentimentos básicos, como medo ou felicidade. Um alvo involuntário tem direito a um teste de Vontade.",
    discente: {
      custoExtra: 2,
      desc: "Discente (+2 PE): muda o alcance para “curto” e o alvo para “alvos escolhidos”. Você pode entender todos os alvos afetados. Requer 2º círculo.",
    },
    verdadeiro: {
      custoExtra: 5,
      desc: "Verdadeiro (+5 PE): muda o alcance para “pessoal” e o alvo para “você”. Em vez do normal, você pode falar, entender e escrever qualquer idioma humano. Requer 3º círculo.",
    },
  },
  {
    nome: "Conhecendo o Medo",
    elemento: "Medo",
    circulo: 4,
    custoBase: 10,
    alcance: "Toque",
    alvo: "1 pessoa",
    desc: "Você manifesta medo absoluto na mente do alvo. Se ele falhar no teste de resistência, a Sanidade dele é reduzida a 0 e ele fica enlouquecendo. Se ele passar, sofre 10d6 pontos de dano mental e fica apavorado por 1 rodada. Uma pessoa que fique insana pelo efeito deste ritual se transforma em uma criatura paranormal a critério do mestre.",
  },
  {
    nome: "Consumir Manancial",
    elemento: "Morte",
    circulo: 1,
    custoBase: 1,
    alcance: "Pessoal",
    alvo: "você",
    desc: "Você suga uma pequena porção do tempo de vida de plantas, insetos e até mesmo do solo ao redor, gerando Lodo e recebendo 3d6 pontos de vida temporários. Os PV temporários desaparecem ao final da cena.",
    discente: {
      custoExtra: 2,
      desc: "Discente (+2 PE): muda os PV temporários recebidos para 6d6. Requer 2º círculo.",
    },
    verdadeiro: {
      custoExtra: 5,
      desc: "Verdadeiro (+5 PE): muda o alvo para “área: esfera com 6m de raio centrada em você” e a resistência para “Fortitude reduz à metade”. Em vez do normal, você suga energia de todos os seres vivos na área, causando 3d6 pontos de dano de Morte em cada um e recebendo PV temporários iguais ao dano total causado até o final da cena. Requer 3º círculo e afinidade.",
    },
  },
  {
    nome: "Contato Paranormal",
    elemento: "Conhecimento",
    circulo: 3,
    custoBase: 6,
    alcance: "Pessoal",
    alvo: "você",
    desc: "Você barganha com a entidade de Conhecimento para que o auxilie durante o dia, em troca de se alimentar de sua Sanidade. Quando o ritual é conjurado, você recebe seis d6. Sempre que fizer um teste de perícia, você pode gastar um desses d6, rolá-lo e adicionar o resultado no teste. No entanto, essa ajuda tem um preço: sempre que rolar um 6 no dado, a entidade toma 2 pontos de Sanidade de você. Se você ficar sem dados ou chegar a Sanidade 0, o ritual acaba.",
    discente: {
      custoExtra: 4,
      desc: "Discente (+4 PE): muda os dados de auxílio para d8. Sempre que rolar um 8 num desses dados, a entidade toma 3 pontos de sua Sanidade. Requer 4º círculo.",
    },
    verdadeiro: {
      custoExtra: 9,
      desc: "Verdadeiro (+9 PE): muda os dados de auxílio para d12. Sempre que rolar um 12 num desses dados, a entidade toma 5 pontos de sua Sanidade. Requer 4º círculo e afinidade.",
    },
  },
  {
    nome: "Contenção Fantasmagórica",
    elemento: "Energia",
    circulo: 2,
    custoBase: 3,
    alcance: "Médio",
    alvo: "1 ser",
    desc: "Três laços de Energia surgem do chão e se enroscam no alvo, deixando-o agarrado. O alvo pode tentar se livrar, gastando uma ação padrão para fazer um teste de Atletismo (DT do ritual). Se passar, destrói um laço, mais um laço adicional para cada 5 pontos pelos quais superou a DT. Os laços também podem ser atacados e destruídos: cada um tem Defesa 10, 10 PV, RD 5 e imunidade a Energia. Se todos os laços forem destruídos, o ritual é dissipado. Por serem feitos de Energia, os laços afetam criaturas incorpóreas.",
    discente: {
      custoExtra: 3,
      desc: "Discente (+3 PE): aumenta o número de laços para 6, e você pode escolher o alvo de cada laço, com um mínimo de dois laços por alvo. Requer 3º círculo.",
    },
    verdadeiro: {
      custoExtra: 5,
      desc: "Verdadeiro (+5 PE): como discente, e cada laço destruído libera uma onda de choque que causa 2d6+2 pontos de dano de Energia no alvo agarrado. Requer 3º círculo e afinidade.",
    },
  },
  {
    nome: "Controle Mental",
    elemento: "Conhecimento",
    circulo: 4,
    custoBase: 10,
    alcance: "Médio",
    alvo: "1 pessoa ou animal",
    desc: "Você domina a mente do alvo, que obedece todos os seus comandos, exceto ordens suicidas. Um alvo tem direito a um teste de Vontade no final de cada um de seus turnos para se livrar do efeito. Alvos que passarem no teste ficam pasmos por 1 rodada (apenas uma vez por cena).",
    discente: {
      custoExtra: 5,
      desc: "Discente (+5 PE): muda o alvo para até cinco pessoas ou animais.",
    },
    verdadeiro: {
      custoExtra: 10,
      desc: "Verdadeiro (+10 PE): muda o alvo para até dez pessoas ou animais. Requer afinidade com Conhecimento.",
    },
  },
  {
    nome: "Convocação Instantânea",
    elemento: "Energia",
    circulo: 3,
    custoBase: 6,
    alcance: "Ilimitado",
    alvo: "1 objeto de até 2 espaços",
    desc: "Você invoca um objeto de qualquer lugar para sua mão. O item deve ter sido previamente preparado com o símbolo do ritual e pode ocupar no máximo 2 espaços. Se o objeto estiver sendo empunhado por outra pessoa, ela pode fazer um teste de Vontade para negar o efeito, mas você saberá onde o objeto está e quem o está carregando (ou sua aparência, caso não conheça a pessoa). Por até 1h depois da convocação, você pode gastar uma ação de movimento para enviar o objeto de volta para o local em que ele estava antes.",
    discente: {
      custoExtra: 4,
      desc: "Discente (+4 PE): muda o alvo para um objeto de até 10 espaços.",
    },
    verdadeiro: {
      custoExtra: 9,
      desc: "Verdadeiro (+9 PE): muda o alvo para “1 recipiente Médio (como uma mala ou caixote), com itens que somem até 10 espaços” e a duração para “permanente”. Em vez do normal, você encanta o recipiente para mantê-lo escondido no Outro Lado. Você pode convocar o recipiente para um espaço livre adjacente, ou de volta para o esconderijo paranormal, com uma ação padrão. Para isso, você deve ter em mãos uma miniatura do objeto, que funciona como um utensílio de categoria II. Quando conjura esta versão do ritual, você perde 1 PE permanentemente.",
    },
  },
  {
    nome: "Convocar o Algoz",
    elemento: "Morte",
    circulo: 4,
    custoBase: 10,
    alcance: "1,5m",
    alvo: "1 pessoa",
    desc: "Usando os medos subconscientes do alvo, você manipula a espiral da Morte para criar uma imagem daquilo que ele mais teme. Apenas a própria vítima vê o algoz com nitidez; outros seres presentes (incluindo você) enxergam apenas um vulto sombrio. O algoz surge adjacente a você. No fim de cada turno seu, ele flutua 12m em direção à vítima. Se o algoz terminar o turno em alcance curto da vítima, ela deve fazer um teste de Vontade; se falhar, ficará abalada. Se o algoz terminar o turno adjacente à vítima, ela deve fazer um teste de Fortitude. Se falhar, sofre um colapso e fica com 0 PV. Se passar, sofre 6d6 pontos de dano de Morte (este dano não pode reduzir o alvo a menos de 1 PV). O algoz persegue o alvo implacavelmente, mesmo além do alcance do ritual. Ele é incorpóreo e imune a dano e só desaparece se deixar o alvo morrendo ou se for dissipado.",
  },
  {
    nome: "Corpo Adaptado",
    elemento: "Sangue",
    circulo: 1,
    custoBase: 1,
    alcance: "Toque",
    alvo: "1 pessoa ou animal",
    desc: "Este ritual modifica a biologia do alvo para permitir a sobrevivência em ambientes hostis. O alvo fica imune a calor e frio extremos, pode respirar na água se respirar ar (ou vice-versa) e não sufoca em fumaça densa.",
    discente: {
      custoExtra: 2,
      desc: "Discente (+2 PE): muda a duração para 1 dia.",
    },
    verdadeiro: {
      custoExtra: 5,
      desc: "Verdadeiro (+5 PE): muda o alcance para “curto” e o alvo para “pessoas ou animais escolhidos”.",
    },
  },
  {
    nome: "Decadência",
    elemento: "Morte",
    circulo: 1,
    custoBase: 1,
    alcance: "Toque",
    alvo: "1 ser",
    desc: "Espirais de trevas envolvem sua mão e definham o alvo, que sofre 2d8+2 pontos de dano de Morte.",
    discente: {
      custoExtra: 2,
      desc: "Discente (+2 PE): muda a resistência para “nenhuma” e o dano para 3d8+3. Como parte da execução do ritual, você transfere as espirais para uma arma e faz um ataque corpo a corpo contra o alvo com esta arma. Se acertar, causa o dano da arma e do ritual, somados.",
    },
    verdadeiro: {
      custoExtra: 5,
      desc: "Verdadeiro (+5 PE): muda o alcance para “pessoal” o alvo para “área: explosão com 6m de raio” e o dano para 8d8+8. As espirais afetam todos seres na área. Requer 3º círculo.",
    },
  },
  {
    nome: "Definhar",
    elemento: "Morte",
    circulo: 1,
    custoBase: 1,
    alcance: "Curto",
    alvo: "1 ser",
    desc: "Você dispara uma lufada de cinzas que drena as forças do alvo. O alvo fica fatigado. Se passar no teste de resistência, em vez disso fica vulnerável.",
    discente: {
      custoExtra: 2,
      desc: "Discente (+2 PE): em vez do normal, o alvo fica exausto. Se passar na resistência, fica fatigado. Requer 2º círculo.",
    },
    verdadeiro: {
      custoExtra: 5,
      desc: "Verdadeiro (+5 PE): como discente, mas muda o alvo para “até 5 seres”. Requer 3º círculo e afinidade com Morte.",
    },
  },
  {
    nome: "Deflagração de Energia",
    elemento: "Energia",
    circulo: 4,
    custoBase: 10,
    alcance: "Pessoal",
    alvo: "explosão de 15m de raio",
    desc: "Você acumula uma quantidade imensa de Energia, então a libera em uma explosão intensa, como uma estrela em plena terra. Todos na área sofrem 3d10 x 10 pontos de dano de Energia e todos os itens tecnológicos (armas de fogo, acessórios e utensílios) param de funcionar (em termos de regras, estão quebrados). Você não é afetado pela explosão. Alvos que passem no teste de Fortitude sofrem metade do dano e seus itens voltam a funcionar após 1d4 rodadas.",
    verdadeiro: {
      custoExtra: 5,
      desc: "Verdadeiro (+5 PE): afeta apenas alvos a sua escolha.",
    },
  },
  {
    nome: "Desacelerar Impacto",
    elemento: "Morte",
    circulo: 2,
    custoBase: 3,
    alcance: "Curto",
    alvo: "1 ser ou objetos somando até 10 espaços",
    desc: "O alvo cai lentamente. A velocidade da queda é reduzida para 18m por rodada — o suficiente para não causar dano. Como conjurar este ritual é uma reação, você pode conjurá-lo rápido o bastante para salvar a si ou um aliado de quedas inesperadas. Se o alvo for um projétil — como um disparo de arma ou um objeto largado do alto de um prédio —, o ritual faz com que ele cause metade do dano normal, devido à lentidão.\nEste ritual só funciona em alvos em queda livre ou similar; não pode frear um golpe de faca ou o mergulho rasante de um atacante voador.",
    verdadeiro: {
      custoExtra: 3,
      desc: "Verdadeiro (+3 PE): aumenta o total de alvos para seres ou objetos somando até 100 espaços.",
    },
  },
  {
    nome: "Descarnar",
    elemento: "Sangue",
    circulo: 2,
    custoBase: 3,
    alcance: "Toque",
    alvo: "1 ser",
    desc: "Este ritual cruel faz com que lacerações se manifestem na pele e órgãos do alvo, que sofre 6d8 pontos de dano (metade corte, metade Sangue) e fica com uma hemorragia severa. No início de cada turno dele, o alvo deve fazer um teste de Fortitude. Se falhar, sofre 2d8 pontos de dano de Sangue. Se passar nesse teste dois turnos seguidos, a hemorragia é estancada. Alvos que passem no teste de resistência inicial sofrem metade do dano e não ficam com hemorragia.",
    discente: {
      custoExtra: 3,
      desc: "Discente (+3 PE): muda o dano direto para 10d8 e o dano da hemorragia para 4d8. Requer 3º círculo.",
    },
    verdadeiro: {
      custoExtra: 7,
      desc: "Verdadeiro (+7 PE): muda o alvo para você e a duração para sustentada. Enquanto o ritual durar, seus ataques corpo a corpo causam 4d8 pontos de dano de Sangue adicional e deixam o alvo com hemorragia automaticamente (como no efeito básico do ritual). O alvo ainda tem direito a um teste de Fortitude no início de seus turnos. Requer 3º círculo e afinidade.",
    },
  },
  {
    nome: "Detecção de Ameaças",
    elemento: "Conhecimento",
    circulo: 2,
    custoBase: 3,
    alcance: "Pessoal",
    alvo: "esfera de 18m de raio",
    desc: "Você recebe uma percepção aguçada sobre perigos à sua volta. Quando um ser hostil ou armadilha entra na área do efeito, você tem uma sensação de perigo e pode gastar uma ação de movimento para fazer um teste de Percepção (DT 20). Se passar, sabe a direção e distância do perigo.",
    discente: {
      custoExtra: 3,
      desc: "Discente (+3 PE): além do normal, você não fica desprevenido contra perigos detectados e recebe +5 em testes de resistência contra armadilhas. Requer 3º círculo.",
    },
    verdadeiro: {
      custoExtra: 5,
      desc: "Verdadeiro (+5 PE): muda a duração para “1 dia” e concede os mesmos benefícios de discente. Requer 4º círculo.",
    },
  },
  {
    nome: "Dissipar Ritual",
    elemento: "Medo",
    circulo: 3,
    custoBase: 6,
    alcance: "Médio",
    alvo: "1 ser ou objeto, ou esfera com 3m de raio",
    desc: "Você dissipa rituais ativos, como se a duração deles tivesse acabado. Efeitos de rituais instantâneos não podem ser dissipados (não se pode dissipar uma área de Paradoxo depois que já causou dano…). Faça um teste de Ocultismo; você anula quaisquer rituais ativos no alvo ou na área com DT igual ou menor que o resultado do teste. Você pode conjurar esse ritual em um item amaldiçoado para que se torne um item mundano (perdendo seus poderes) por um dia. Se o item estiver em posse de alguém, seu usuário pode fazer um teste de Vontade para negar o efeito.",
  },
  {
    nome: "Dissonância Acústica",
    elemento: "Energia",
    circulo: 2,
    custoBase: 3,
    alcance: "Médio",
    alvo: "esfera com 6m de raio",
    desc: "Você manipula a vibração do ar, criando uma área de dissonância sonora. Enquanto estiverem na área, todos os seres ficam surdos. Essa dissonância impede que seres dentro da área conjurem rituais.",
    discente: {
      custoExtra: 1,
      desc: "Discente (+1 PE): muda a área para “alvo: 1 objeto”. Em vez do normal, o alvo emana uma área de silêncio com 3m de raio. Se conjurar o ritual num objeto de um ser involuntário, ele tem direito a um teste de Vontade para anulá-lo.",
    },
    verdadeiro: {
      custoExtra: 3,
      desc: "Verdadeiro (+3 PE): muda a duração para cena. Em vez do normal, nenhum som pode deixar a área, mas seres dentro da área podem falar, ouvir e conjurar rituais normalmente. Requer 3º círculo.",
    },
  },
  {
    nome: "Distorção Temporal",
    elemento: "Morte",
    circulo: 4,
    custoBase: 10,
    alcance: "Pessoal",
    alvo: "veja texto",
    desc: "Este ritual distorce o fluxo de tempo em relação a você, criando um pequeno bolsão temporal que dura 3 rodadas. Durante este tempo, você pode agir, mas não pode se deslocar do lugar nem interagir com seres e objetos. Da mesma forma, efeitos contínuos não o afetam, e quaisquer efeitos que você iniciar não afetarão a área ao seu redor. Efeitos de área com duração maior que este efeito vão agir normalmente quando o bolsão temporal acabar.",
  },
  {
    nome: "Distorcer Aparência",
    elemento: "Sangue",
    circulo: 1,
    custoBase: 1,
    alcance: "Pessoal",
    alvo: "você",
    desc: "Você modifica sua aparência de modo a parecer outra pessoa. Isso inclui altura, peso, tom de pele, cor de cabelo, timbre de voz, impressão digital, córnea etc. Você recebe +10 em testes de Enganação para disfarce, mas não recebe habilidades da nova forma nem modifica suas demais estatísticas.",
    discente: {
      custoExtra: 2,
      desc: "Discente (+2 PE): muda o alcance para “curto” e o alvo para “1 ser”. Um alvo involuntária pode anular o efeito com um teste de Vontade.",
    },
    verdadeiro: {
      custoExtra: 5,
      desc: "Verdadeiro (+5 PE): como em Discente, mas muda o alvo para “seres escolhidos”. Requer 3º círculo.",
    },
  },
  {
    nome: "Eco Espiral",
    elemento: "Morte",
    circulo: 2,
    custoBase: 3,
    alcance: "Curto",
    alvo: "1 ser",
    desc: "Você manifesta em suas mãos uma pequena cópia do alvo feita de cinzas. No início do próximo turno após conjurar este ritual, você precisa gastar uma ação padrão para se concentrar nele; caso contrário, ele se dissipa sem efeito. No início do segundo turno, você precisa gastar uma ação padrão para descarregá-lo. Se fizer isso, a cópia explode e o alvo sofre dano de Morte igual a quantidade de dano que sofreu na rodada em que você se concentrou (Fortitude reduz à metade). Se não fizer, o ritual se dissipa sem efeito.",
    discente: {
      custoExtra: 3,
      desc: "Discente (+3 PE): muda o alvo para “até 5 seres”.",
    },
    verdadeiro: {
      custoExtra: 7,
      desc: "Verdadeiro (+7 PE): muda a duração para “até 3 rodadas”, permitindo que você se concentre nas duas primeiras e descarregue na terceira. Requer 4º círculo e afinidade.",
    },
  },
  {
    nome: "Eletrocussão",
    elemento: "Energia",
    circulo: 1,
    custoBase: 1,
    alcance: "Curto",
    alvo: "1 ser ou objeto",
    desc: "Você manifesta e dispara uma corrente elétrica contra o alvo, que sofre 3d6 pontos de dano de eletricidade e fica vulnerável por uma rodada. Se passar no teste de resistência, sofre apenas metade do dano e evita a condição. Se usado contra objetos eletrônicos, este ritual causa o dobro de dano e ignora resistência.",
    discente: {
      custoExtra: 2,
      desc: "Discente (+2 PE): muda o alvo para “área: linha de 30m”. Você dispara um poderoso raio que causa 6d6 pontos de dano de Energia em todos os seres e objetos livres na área. Requer 2º círculo.",
    },
    verdadeiro: {
      custoExtra: 5,
      desc: "Verdadeiro (+5 PE): muda o alvo para “alvos escolhidos”. Em vez do normal, você dispara vários relâmpagos, um para cada alvo escolhido, causando 8d6 pontos de dano de Energia em cada. Requer 3º círculo.",
    },
  },
  {
    nome: "Embaralhar",
    elemento: "Energia",
    circulo: 1,
    custoBase: 1,
    alcance: "Pessoal",
    alvo: "você",
    desc: "Você cria três cópias ilusórias suas, como hologramas extremamente realistas. As cópias ficam ao seu redor e imitam suas ações, tornando difícil para um inimigo saber quem é o verdadeiro. Você recebe +6 na Defesa. Cada vez que um ataque contra você erra, uma das imagens desaparece e o bônus na Defesa diminui em 2. Um oponente deve ver as cópias para ser confundido. Se você estiver invisível, ou o atacante fechar os olhos, você não recebe o bônus (mas o atacante sofre as penalidades normais por não enxergar).",
    discente: {
      custoExtra: 2,
      desc: "Discente (+2 PE): muda o número de cópias para 5 (e o bônus na Defesa para +10). Requer 2º círculo.",
    },
    verdadeiro: {
      custoExtra: 5,
      desc: "Verdadeiro (+5 PE): muda o número de cópias para 8 (e o bônus na Defesa para +16). Além do normal, toda vez que uma cópia é destruída, emite um clarão de luz. O ser que destruiu a cópia fica ofuscado por uma rodada. Requer 3º círculo.",
    },
  },
  {
    nome: "Enfeitiçar",
    elemento: "Conhecimento",
    circulo: 1,
    custoBase: 1,
    alcance: "Curto",
    alvo: "1 pessoa",
    desc: "Este ritual torna o alvo prestativo (veja a página 45). Ele não fica sob seu controle, mas percebe suas palavras e ações da maneira mais favorável possível. Você recebe um bônus de +10 em testes de Diplomacia com ele. Um alvo hostil ou que esteja envolvido em combate recebe +5 em seu teste de resistência. Se você ou seus aliados tomarem qualquer ação hostil contra o alvo, o efeito é dissipado e o alvo retorna à atitude que tinha antes (ou piorada, de acordo com o mestre).",
    discente: {
      custoExtra: 2,
      desc: "Discente (+2 PE): em vez do normal, você sugere uma ação para o alvo e ele obedece. A sugestão deve ser feita de modo que pareça aceitável, a critério do mestre. Pedir que o alvo atire em seu companheiro, por exemplo, dissipa o efeito. Já sugerir a um guarda que descanse um pouco, de modo que você e seus aliados passem por ele, é aceitável. Quando o alvo executa a ação, o efeito termina. Você pode determinar uma condição específica para a sugestão: por exemplo, que o policial prenda a próxima pessoa de casaco verde que ele encontrar. Requer 2º círculo.",
    },
    verdadeiro: {
      custoExtra: 5,
      desc: "Verdadeiro (+5 PE): afeta todos os alvos dentro do alcance. Requer 3º círculo.",
    },
  },
  {
    nome: "Esconder dos Olhos",
    elemento: "Conhecimento",
    circulo: 2,
    custoBase: 3,
    alcance: "Pessoal",
    alvo: "você",
    desc: "Você fica invisível, incluindo seu equipamento, recebendo camuflagem total e +15 em testes de Furtividade. Como o normal, seres que não possam vê-lo ficam desprevenidos contra seus ataques.\nO efeito termina se você faz um ataque ou usa uma habilidade hostil. Ações contra objetos livres não dissipam Esconder dos Olhos (você pode tocar ou apanhar objetos que não estejam sendo segurados por outros seres). Causar dano indiretamente — por exemplo, preparar explosivos para detonar mais tarde — não é considerado um ataque.\nObjetos soltos voltam a ser visíveis e objetos apanhados por você ficam invisíveis. Luz transportada nunca fica invisível (mesmo que sua fonte esteja). Qualquer parte de um item carregado que se estenda além de seu alcance corpo a corpo natural se torna visível.",
    discente: {
      custoExtra: 3,
      desc: "Discente (+3 PE): muda a duração para “sustentada”. Em vez do normal, você gera uma esfera de invisibilidade. Você e todos os aliados a até 3m de você se tornam invisíveis, como no efeito normal do ritual (ainda ficam visíveis caso façam uma ação hostil). A esfera se move junto com você; qualquer coisa que saia da esfera fica visível. Requer 3º círculo.",
    },
    verdadeiro: {
      custoExtra: 7,
      desc: "Verdadeiro (+7 PE): muda a execução para “ação padrão”, o alcance para “toque”, o alvo para “1 ser” e a duração para “sustentada”. O efeito não é dissipado caso o alvo faça um ataque ou ação hostil. Requer 4º círculo e afinidade.",
    },
  },
  {
    nome: "Espirais da Perdição",
    elemento: "Morte",
    circulo: 1,
    custoBase: 1,
    alcance: "Curto",
    alvo: "1 ser",
    desc: "Espirais surgem no corpo do alvo, tornando seus movimentos lentos. O alvo sofre -1d20 em testes de ataque.",
    discente: {
      custoExtra: 2,
      desc: "Discente (+2 PE): muda a penalidade para -2d20. Requer 2º círculo.",
    },
    verdadeiro: {
      custoExtra: 8,
      desc: "Verdadeiro (+8 PE): muda a penalidade para -2d20 e o alvo para “seres escolhidos”. Requer 3º círculo.",
    },
  },
  {
    nome: "Ferver Sangue",
    elemento: "Sangue",
    circulo: 3,
    custoBase: 6,
    alcance: "Curto",
    alvo: "1 ser",
    desc: "O sangue do alvo aquece até entrar em ebulição. Quando o ritual é conjurado, e no início de cada turno do alvo, ele deve fazer um teste de Fortitude. Se falhar, sofre 4d8 pontos de dano de Sangue e fica fraco; se passar, sofre metade do dano e não fica fraco nesta rodada. Se o alvo passar nesse teste dois turnos seguidos o efeito termina.",
    verdadeiro: {
      custoExtra: 4,
      desc: "Verdadeiro (+4 PE): muda o alvo para “seres escolhidos”. Requer 4º círculo e afinidade.",
    },
  },
  {
    nome: "Fim Inevitável",
    elemento: "Morte",
    circulo: 4,
    custoBase: 10,
    alcance: "Extremo",
    alvo: "buraco negro com 1,5m de diâmetro",
    desc: "Você cria um vácuo em um espaço desocupado a sua escolha. No início de cada um de seus quatro turnos seguintes, todos os seres a até 90m do vácuo, incluindo você, devem fazer um teste de Fortitude. Em caso de falha, ficam caídas e são puxadas 30m na direção do vácuo. Objetos soltos também são puxados. Seres podem gastar uma ação de movimento para se segurar em algum objeto fixo, recebendo +5 em seus testes de resistência. Seres e objetos que iniciem seu turno tocando o vácuo temporal sofrem 100 pontos de dano de Morte por rodada.",
    discente: {
      custoExtra: 5,
      desc: "Discente (+5 PE): muda a duração para “5 rodadas” e o efeito para que você não seja afetado. Requer afinidade.",
    },
    verdadeiro: {
      custoExtra: 10,
      desc: "Verdadeiro (+10 PE): muda a duração para “6 rodadas” e o efeito para que seres escolhidos dentro do alcance não sejam afetados. Requer afinidade.",
    },
  },
  {
    nome: "Flagelo de Sangue",
    elemento: "Sangue",
    circulo: 2,
    custoBase: 3,
    alcance: "Toque",
    alvo: "1 pessoa",
    desc: "Você toca uma pessoa, gravando uma marca escarificada no corpo dela enquanto profere uma ordem, como “não ataque a mim ou meus aliados”, “siga-me” ou “não saia desta sala”. A cada rodada que o alvo desobedecer a ordem, a marca inflige uma dor excruciante, que causa 10d6 pontos de dano de Sangue e deixa o alvo enjoado pela rodada (Fortitude reduz o dano à metade e evita a condição). Se o alvo passar nesse teste dois turnos seguidos a marca desaparece.",
    discente: {
      custoExtra: 3,
      desc: "Discente (+3 PE): muda o alvo para “1 ser (exceto criaturas de Sangue)”. Requer 3º círculo.",
    },
    verdadeiro: {
      custoExtra: 7,
      desc: "Verdadeiro (+7 PE): como Discente, e muda a duração para “1 dia”. Requer 4º círculo e afinidade.",
    },
  },
  {
    nome: "Forma Monstruosa",
    elemento: "Sangue",
    circulo: 3,
    custoBase: 6,
    alcance: "Pessoal",
    alvo: "você",
    desc: "Seu corpo se transforma, assumindo uma forma que combina suas características com as de uma criatura de Sangue; suas roupas e proteção se mesclam à sua carne, transformando-se em uma couraça, e quaisquer objetos em suas mãos se fundem aos seus braços, transformando-se em garras pontiagudas. Seu equipamento fica inacessível, mas seus bônus se mantém. Seu tamanho muda para Grande e você recebe +5 em testes de ataque e rolagens de dano corpo a corpo e 30 PV temporários. Enquanto estiver transformado, sua mente é tomada por fúria selvagem; você não pode falar nem conjurar rituais e a cada rodada deve atacar o ser mais próximo possível. Se não houver um ser que possa atacar, deve se deslocar em direção ao ser mais próximo da melhor forma possível. Se o ser mais próximo for um aliado, você pode fazer um teste de Vontade (DT do ritual). Se passar, neste turno você pode escolher qual ser atacar.",
    discente: {
      custoExtra: 3,
      desc: "Discente (+3 PE): além do normal, você recebe imunidade a atordoamento, fadiga, sangramento, sono e veneno.",
    },
    verdadeiro: {
      custoExtra: 9,
      desc: "Verdadeiro (+9 PE): muda os bônus em testes de ataque e rolagens de dano para +10 e os PV temporários para 50. Requer 4º círculo e afinidade.",
    },
  },
  {
    nome: "Fortalecimento Sensorial",
    elemento: "Sangue",
    circulo: 1,
    custoBase: 1,
    alcance: "Pessoal",
    alvo: "você",
    desc: "Você potencializa seus sentidos, recebendo +1d20 em Investigação, Luta, Percepção e Pontaria.",
    discente: {
      custoExtra: 2,
      desc: "Discente (+2 PE): além do normal, seus inimigos sofrem -1d20 em testes de ataque contra você. Requer 2º círculo.",
    },
    verdadeiro: {
      custoExtra: 5,
      desc: "Verdadeiro (+5 PE): além do normal, você apura seus sentidos para perceber perigo. Você fica imune às condições surpreendido e desprevenido e recebe +10 em Defesa e Reflexos. Requer 4º círculo e afinidade.",
    },
  },
  {
    nome: "Hemofagia",
    elemento: "Sangue",
    circulo: 2,
    custoBase: 3,
    alcance: "Toque",
    alvo: "1 ser",
    desc: "Você arranca o sangue do corpo do alvo através da pele dele, causando 6d6 pontos de dano de Sangue. Você então absorve esse sangue, recuperando pontos de vida iguais à metade do dano causado.",
    discente: {
      custoExtra: 3,
      desc: "Discente (+3 PE): muda a resistência para “nenhuma”. Como parte da execução do ritual, você faz um ataque corpo a corpo contra o alvo. Se acertar, causa o dano do ataque e do ritual, recuperando PV em quantidade igual à metade do dano total causado.",
    },
    verdadeiro: {
      custoExtra: 7,
      desc: "Verdadeiro (+7 PE): muda o alcance para “pessoal”, o alvo para “você” e a duração para “cena”. Em vez do normal, a cada rodada você pode gastar uma ação padrão para tocar 1 ser e causar 4d6 pontos de dano de Sangue. Você recupera PV iguais à metade do dano causado. Requer 4º círculo.",
    },
  },
  {
    nome: "Inexistir",
    elemento: "Conhecimento",
    circulo: 4,
    custoBase: 10,
    alcance: "Toque",
    alvo: "1 ser",
    desc: "Este é um ritual extremamente cruel, que já condenou grandes agentes da Ordem ao oblívio. Você toca o alvo com a intenção de apagá-lo por completo da existência, fazendo a mente e o corpo do alvo serem reescritos e desmantelados da existência. O alvo começa a levitar a poucos centímetros do chão e textos narrando todos os momentos de sua vida surgem e brilham por cima de sua pele, até que a existência dele começa a ser destruída de dentro, causando 10d12+10 pontos de dano de Conhecimento. Se o alvo passar no teste de resistência, em vez disso sofre 2d12 pontos de dano e fica debilitado por uma rodada. Independente do resultado do teste de resistência, se os PV do alvo forem reduzidos a 0 ou menos, ele será completamente apagado, não restando nenhum traço de sua existência.",
    discente: {
      custoExtra: 5,
      desc: "Discente (+5 PE): muda o dano para 15d12+15 e o dano resistido para 3d12.",
    },
    verdadeiro: {
      custoExtra: 10,
      desc: "Verdadeiro (+10 PE): muda o dano para 20d12+20 e o dano resistido para 4d12. Requer afinidade.",
    },
  },
  {
    nome: "Invadir Mente",
    elemento: "Conhecimento",
    circulo: 2,
    custoBase: 3,
    alcance: "Médio ou toque",
    alvo: "1 ser ou 2 pessoas voluntárias",
    desc: "Quando conjura este ritual, você gera um dos efeitos a seguir, a sua escolha:\nRajada Mental: você infecta a mente do alvo com o Conhecimento proibido do Outro Lado, dilacerando o cérebro dele. O alvo sofre 6d6 pontos de dano de Conhecimento e fica atordoado por uma rodada. Se passar no teste de Vontade, sofre metade do dano e não fica atordoado. Um mesmo alvo só pode ficar atordoado por este ritual uma vez por cena.\nLigação Telepática: você cria um elo mental entre duas pessoas (você pode ser uma delas), que podem se comunicar independente da distância pela duração do ritual (1 dia).",
    discente: {
      custoExtra: 3,
      desc: "Discente (+3 PE): se escolhar rajada mental, aumenta o dano para 10d6. Se escolher ligação telepática, em vez do normal, você cria um elo mental que permite que você gaste uma ação de movimento para ver e ouvir pelos sentidos do alvo. Um alvo involuntário pode fazer um teste de Vontade para suprimir o ritual por uma hora. Requer 3º círculo.",
    },
    verdadeiro: {
      custoExtra: 7,
      desc: "Verdadeiro (+7 PE): se escolher rajada mental, aumenta o dano para 10d6 e muda o alvo para “seres escolhidos”. Se escolher ligação telepática, você pode criar um vínculo mental entre até 5 pessoas. Requer 4º círculo.",
    },
  },
  {
    nome: "Invólucro de Carne",
    elemento: "Sangue",
    circulo: 4,
    custoBase: 10,
    alcance: "Curto",
    alvo: "1 clone",
    desc: "Você manifesta uma poça de sangue no chão, de onde emerge uma cópia sua. Ela é idêntica em aparência e capacidades (em termos de jogo, tem as mesmas estatísticas) e surge com uma cópia de todo equipamento mundano que você estiver carregando. A cópia não tem consciência (valor de Intelecto e Presença nulos) e não age sem que você dê uma ordem. Você pode gastar uma ação de movimento para dar uma ordem à cópia, como “lute contra aquele ser”. No final de cada um de seus turnos, a cópia segue a ordem da melhor maneira possível, mas ainda é incapaz de tomar decisões sozinha e acatará qualquer ordem perigosa sem hesitar, mesmo que leve à sua destruição. Alternativamente, no início de seu turno, você pode controlar ativamente a cópia. Se fizer isso, você entra num transe temporário e assume o controle da cópia como se fosse seu corpo, usando os sentidos dela. Qualquer ser que interagir com a cópia tem direito a um teste de Percepção (DT do ritual) para perceber que é uma cópia. A cópia se desfaz em uma poça de sangue coagulado se chegar a 0 PV ou sair do alcance.",
  },
  {
    nome: "Lâmina do Medo",
    elemento: "Medo",
    circulo: 4,
    custoBase: 10,
    alcance: "Toque",
    alvo: "1 ser",
    desc: "Você manifesta uma lâmina impossível, que pode ser descrita apenas como uma “fenda na Realidade”, com a qual golpeia um alvo adjacente. Se o alvo falhar no teste de Fortitude, seus PV são reduzidos a 0 e ele fica morrendo; se passar, sofre 10d8 pontos de dano de Medo (ignora todas as resistências) e fica apavorado por uma rodada. Se uma pessoa ficar morrendo pela Lâmina do Medo e sobreviver, o ferimento causado pelo ritual passa a se transformar constantemente, jamais cicatrizando e fazendo com que a pessoa passe a viver em dor constante. Aprender este ritual requer um poder de trilha específico.",
  },
  {
    nome: "Localização",
    elemento: "Conhecimento",
    circulo: 2,
    custoBase: 3,
    alcance: "Pessoal",
    alvo: "círculo com 90m de raio",
    desc: "Este ritual pode encontrar uma pessoa ou objeto a sua escolha. Você pode pensar em termos gerais (“um policial”, “algo de metal”) ou específicos (“A delegada Joana”, “uma pistola”). O ritual indica a direção e distância da pessoa ou objeto mais próximo desse tipo, caso esteja ao alcance. Você pode movimentar-se para continuar procurando. Procurar algo muito específico (“a chave do armazém 4 no porto”) exige que você tenha em mente uma imagem precisa do objeto; caso a imagem não seja parecida com a verdade, o ritual falha, mas você gasta os PE mesmo assim. Este ritual pode ser bloqueado por uma fina camada de chumbo.",
    discente: {
      custoExtra: 3,
      desc: "Discente (+3 PE): muda o alcance para “toque”, o alvo para “1 pessoa” e a duração para “1 hora”. Em vez do normal, a pessoa tocada descobre o caminho mais direto para entrar ou sair de um lugar. Assim, o ritual pode ser usado para descobrir a rota até o relicário de uma catedral ou a saída mais próxima de uma caverna (mas não para encontrar a localização de uma pessoa ou objeto; funciona apenas em relação a lugares). Caso a pessoa demore mais de uma hora para percorrer o caminho, o conhecimento se perde.",
    },
    verdadeiro: {
      custoExtra: 7,
      desc: "Verdadeiro (+7 PE): aumenta a área para círculo de 1km de raio. Requer 4º círculo.",
    },
  },
  {
    nome: "Luz",
    elemento: "Energia",
    circulo: 1,
    custoBase: 1,
    alcance: "Curto",
    alvo: "1 objeto",
    desc: "O alvo emite luz de cores alternadas e brilhantes (mas não produz calor) em uma área com 9m de raio. O objeto pode ser guardado (em um bolso, por exemplo) para interromper a luz, que voltará a funcionar caso o objeto seja revelado. Se o alvo for um objeto em posse de uma pessoa involuntária, ela tem direito a um teste de Vontade para anular o efeito.",
    discente: {
      custoExtra: 2,
      desc: "Discente (+2 PE): muda o alcance para longo e o efeito para 4 esferas brilhantes. Cria esferas flutuantes de pura luz com 10cm de diâmetro, que você pode posicionar onde quiser dentro do alcance. Você pode enviar uma esfera à frente, outra para trás, outra para cima e manter uma perto de você, por exemplo. Uma vez por rodada, você pode mover as esferas com uma ação livre. Cada esfera ilumina uma área de 6m de raio, mas não produz calor. Se uma esfera ocupar o espaço de um ser, ele fica ofuscada e sua silhueta pode ser vista claramente (ela não recebe camuflagem por escuridão ou invisibilidade). Requer 2º círculo.",
    },
    verdadeiro: {
      custoExtra: 5,
      desc: "Verdadeiro (+5 PE): a luz é cálida como a do sol. Dentro da área seus aliados recebem +1d20 em testes de Vontade, e seus inimigos ficam ofuscados. Requer 3º círculo.",
    },
  },
  {
    nome: "Medo Tangível",
    elemento: "Medo",
    circulo: 4,
    custoBase: 10,
    alcance: "Pessoal",
    alvo: "você",
    desc: "O ritual transforma seu corpo em uma manifestação do Medo, tornando-o imune a efeitos mundanos. Você fica imune às condições atordoado, cego, debilitado, enjoado, envenenado, exausto, fatigado, fraco, lento, ofuscado e paralisado, além de doenças e venenos, e não sofre dano adicional por acertos críticos e ataques furtivos. Além disso, dano do tipo balístico, corte, impacto ou perfuração não podem reduzir seu total de pontos de vida abaixo de 1, tornando-o virtualmente imortal contra efeitos mundanos.",
  },
  {
    nome: "Mergulho Mental",
    elemento: "Conhecimento",
    circulo: 3,
    custoBase: 6,
    alcance: "Toque",
    alvo: "1 pessoa",
    desc: "Você mergulha nos pensamentos do alvo para descobrir informações sobre ele. Durante o mergulho, você fica desprevenido. No início de cada turno seu que estiver sustentando o efeito e tocando o alvo, ele deve fazer um teste de Vontade. Se falhar, deve responder uma pergunta sua que possa ser respondida com “sim” ou “não”, sendo incapaz de mentir. O que você descobre depende das suas perguntas e do mestre: talvez você não descubra tudo que há para saber, mas pode ganhar pistas para continuar a investigação.",
    verdadeiro: {
      custoExtra: 4,
      desc: "Verdadeiro (+4 PE): muda a execução para 1 dia, o alcance para ilimitado e adiciona como componente ritualístico uma cuba de ouro cheia d’água e uma máscara (acessório de categoria II). Você pode realizar o mergulho mental à distância, submergindo seu rosto mascarado na água enquanto mentaliza o alvo. Para que esse ritual funcione, você precisa ter alguma informação sobre o alvo, como nome completo, e um objeto pessoal ou fotografia. Requer 4º círculo.",
    },
  },
  {
    nome: "Miasma Entrópico",
    elemento: "Morte",
    circulo: 2,
    custoBase: 3,
    alcance: "Médio",
    alvo: "nuvem com 6m de raio",
    desc: "Cria uma explosão de emanações tóxicas. Seres na área sofrem 4d8 pontos de dano químico e ficam enjoados por 1 rodada. Se passarem na resistência, sofrem metade do dano e não ficam enjoados.",
    discente: {
      custoExtra: 3,
      desc: "Discente (+3 PE): muda o dano para 6d8 de Morte.",
    },
    verdadeiro: {
      custoExtra: 7,
      desc: "Verdadeiro (+7 PE): como a versão discente, mas muda a duração para 3 rodadas. Um ser que inicie seu turno dentro da área sofre o dano novamente. Requer 3º círculo.",
    },
  },
  {
    nome: "Nuvem de Cinzas",
    elemento: "Morte",
    circulo: 1,
    custoBase: 1,
    alcance: "Curto",
    alvo: "nuvem com 6m de raio e 6m de altura",
    desc: "Uma nuvem de fuligem espessa eleva-se de um ponto a sua escolha, obscurecendo toda a visão — seres a até 1,5m têm camuflagem leve e seres a partir de 3m têm camuflagem total. Um vento forte dispersa a nuvem em 4 rodadas e um vendaval a dispersa em 1 rodada. A nuvem não funciona sob a água.",
    discente: {
      custoExtra: 2,
      desc: "Discente (+2 PE): você pode escolher seres no alcance ao conjurar o ritual; eles enxergam através do efeito. Requer 2º círculo.",
    },
    verdadeiro: {
      custoExtra: 5,
      desc: "Verdadeiro (+5 PE): além do normal, a nuvem fica espessa, quase sólida. Qualquer ser dentro dela tem seu deslocamento reduzido para 3m (independente de seu deslocamento normal) e sofre –2 em testes de ataque. Requer 3º círculo.",
    },
  },
  {
    nome: "Ódio Incontrolável",
    elemento: "Sangue",
    circulo: 1,
    custoBase: 1,
    alcance: "Toque",
    alvo: "1 pessoa",
    desc: "O alvo entra em um frenesi, aumentando sua agressividade e capacidade de luta. Ele recebe +2 em testes de ataque e rolagens de dano corpo a corpo e resistência a balístico, corte, impacto e perfuração 5. Enquanto o efeito durar, o alvo não pode fazer nenhuma ação que exige calma e concentração (como usar a perícia Furtividade ou conjurar rituais), e deve sempre atacar um alvo em sua rodada, mesmo que seja um aliado se ele for o único a seu alcance.",
    discente: {
      custoExtra: 2,
      desc: "Discente (+2 PE): além do normal, sempre que o alvo usar a ação agredir, pode fazer um ataque corpo a corpo adicional contra o mesmo alvo.",
    },
    verdadeiro: {
      custoExtra: 5,
      desc: "Verdadeiro (+5 PE): muda o bônus de ataque e dano para +5 e o alvo passa a sofrer apenas metade do dano dos tipos balístico, corte, impacto e perfuração. Requer 3º círculo e afinidade.",
    },
  },
  {
    nome: "Ouvir os Sussurros",
    elemento: "Conhecimento",
    circulo: 1,
    custoBase: 1,
    alcance: "Pessoal",
    alvo: "você",
    desc: "O ritual conecta você com os sussurros, memórias ecoadas pelo Outro Lado, que você pode consultar para receber conhecimento proibido em relação a uma ação que tomará em breve. Ao usar este ritual, faça uma pergunta sobre um evento que você está prestes a fazer (na mesma cena) que possa ser respondida com “sim” ou “não”. O mestre rola 1d6 em segredo; com um resultado de 2 a 6, o ritual funciona e você recebe sua resposta, que pode ser “sim”, “não” ou “sim e não”.\nCom um resultado 1, o ritual falha e oferece o resultado “não”. Não há como saber se esse resultado foi dado porque o ritual falhou ou não. Lançar este ritual múltiplas vezes sobre o mesmo assunto gera sempre o primeiro resultado.",
    discente: {
      custoExtra: 2,
      desc: "Discente (+2 PE): muda a execução para 1 minuto. Em vez do normal, você pode consultar os ecos fazendo uma pergunta sobre um evento que poderá acontecer até um dia no futuro. O mestre rola a chance de falha; com um resultado de 2 a 6, você recebe uma resposta, desde uma simples frase até uma profecia ou enigma. Em geral, este uso oferece pistas, indicando um caminho a tomar para descobrir a resposta que se procura. Numa falha você não recebe resposta alguma. Requer 2º círculo.",
    },
    verdadeiro: {
      custoExtra: 5,
      desc: "Verdadeiro (+5 PE): muda a execução para 10 minutos e a duração para 5 rodadas. Em vez do normal, você consulta os ecos, podendo fazer uma pergunta por rodada, desde que ela possa ser respondida com “sim”, “não” ou “ninguém sabe”. O mestre rola a chance de falha para cada pergunta. Em caso de falha, a resposta também é “ninguém sabe”. Requer 3º círculo.",
    },
  },
  {
    nome: "Paradoxo",
    elemento: "Morte",
    circulo: 2,
    custoBase: 3,
    alcance: "Médio",
    alvo: "esfera com 6m de raio",
    desc: "O ritual cria uma poderosa implosão de distorção temporal contraditória, causando 6d6 pontos de dano de Morte em todos os seres na área.",
    discente: {
      custoExtra: 3,
      desc: "Discente (+3 PE): muda a área para efeito: esfera de 1,5 m de diâmetro e a duração para cena. Em vez do normal, cria uma esfera de emanações espirais sibilantes com 1,5m de diâmetro que causa 4d6 pontos de dano de Morte a qualquer ser no mesmo espaço. Você pode gastar uma ação de movimento para fazer a esfera voar 9m em qualquer direção. Um ser só pode sofrer dano da esfera uma vez por rodada.",
    },
    verdadeiro: {
      custoExtra: 7,
      desc: "Verdadeiro (+7 PE): muda o dano para 13d6. Seres reduzidos a 0 PV pelo dano do Paradoxo devem fazer um teste de Fortitude. Se falharem, são reduzidos a cinzas (morrem imediatamente). Requer 4º círculo.",
    },
  },
  {
    nome: "Perturbação",
    elemento: "Conhecimento",
    circulo: 1,
    custoBase: 1,
    alcance: "Curto",
    alvo: "1 pessoa",
    desc: "Você dá uma ordem que o alvo deve ser capaz de ouvir (mas não precisa entender). Se falhar na resistência, ele deve obedecer à ordem em seu próprio turno da melhor maneira possível. Escolha um dos efeitos.\nFuja: O alvo gasta seu turno tentando se afastar de você (usando todas as suas ações).\nLargue: O alvo solta quaisquer itens que esteja segurando e não pode pegá-los de volta até o início de seu próximo turno. Como esta é uma ação livre, ele ainda pode executar outras ações (exceto pegar aquilo que largou).\nPare: O alvo fica pasmo (não pode realizar ações, só reações).\nSente-se: Com uma ação livre, o alvo se senta no chão (se estava pendurado ou voando, desce até o chão). Ele pode fazer outras ações, mas não se levantar até o início de seu próximo turno.\nVenha: O alvo gasta seu turno se aproximando de você (usando todas as suas ações).",
    discente: {
      custoExtra: 2,
      desc: "Discente (+2 PE): muda o alvo para “1 ser” e adiciona o seguinte comando: “Sofra. O alvo é acometido de dor aguda. Ele sofre 3d8 pontos de dano de Conhecimento e fica abalado por uma rodada”.",
    },
    verdadeiro: {
      custoExtra: 5,
      desc: "Verdadeiro (+5 PE): muda o alvo para “até 5 seres” ou adiciona o seguinte comando: “Ataque. O alvo deve fazer a ação agredir contra um outro alvo a sua escolha em alcance médio, com todas as suas capacidades”. Requer 3º círculo e afinidade.",
    },
  },
  {
    nome: "Poeira da Podridão",
    elemento: "Morte",
    circulo: 3,
    custoBase: 6,
    alcance: "Médio",
    alvo: "nuvem com 6m de raio",
    desc: "Você manifesta uma nuvem de poeira que apodrece os seres na área. Ao conjurar o ritual, e no início de cada um de seus turnos, seres e objetos na área sofrem 4d8 pontos de dano de Morte (Fortitude reduz à metade). Alvos que falharem no teste também não podem recuperar PV de nenhuma forma por uma rodada.",
    verdadeiro: {
      custoExtra: 4,
      desc: "Verdadeiro (+4 PE): muda o dano para 4d8+16.",
    },
  },
  {
    nome: "Polarização Caótica",
    elemento: "Energia",
    circulo: 1,
    custoBase: 1,
    alcance: "Curto",
    alvo: "você",
    desc: "Você gera uma aura magnética sobrenatural. Escolha um dos efeitos a seguir.\nAtrair: você pode usar uma ação de movimento para puxar um objeto metálico de espaço 2 ou menor dentro do alcance. Se o objeto estiver livre, voa para suas mãos (caso tenha mãos livres para apanhá-lo) ou para seus pés.\nRepelir: você repele objetos de espaço 2 ou menor (o que envolve quase todos os projéteis e armas de arremesso), recebendo resistência a balístico, corte, impacto e perfuração 5.",
    discente: {
      custoExtra: 2,
      desc: "Discente (+2 PE): muda a duração para instantânea. nesta versão a energia magnética é expelida de uma única vez e arremessa até 10 objetos, ou um total de 10 espaços, o que for menor. Os objetos devem estar a até 3m uns dos outros. Objetos arremessados podem atingir seres em seu caminho, causando de 1 ponto de dano de impacto por espaço (objetos macios, sem pontas ou sem fio) até 1d6 pontos de dano por espaço (objetos duros, pontudos ou afiados). Seres atingidos têm direito a um teste de Reflexos para reduzir o dano à metade. Seres dentro da capacidade de carga do efeito podem ser arremessados, mas têm direito a um teste de Vontade para evitar o efeito (em si mesmos ou em objetos que estejam segurando). Um ser arremessado contra uma superfície sólida sofre 1d6 pontos de dano de impacto para cada 3m que “voou” no deslocamento (incluindo outros seres; nesse caso, ambos sofrem o dano).",
    },
    verdadeiro: {
      custoExtra: 5,
      desc: "Verdadeiro (+5 PE): muda o alcance para médio e a duração para instantânea. Você pode usar uma ação de movimento para fazer com que a força magnética levite e mova um ser ou objeto de espaço 10 ou menor por até 9m em qualquer direção dentro do alcance. Um ser pode anular o efeito sobre ele, ou sobre um objeto que possua, passando num teste de Vontade. O alvo cai no chão se sair do alcance ou o efeito terminar.",
    },
  },
  {
    nome: "Possessão",
    elemento: "Conhecimento",
    circulo: 4,
    custoBase: 10,
    alcance: "longo",
    alvo: "1 pessoa viva ou morta",
    desc: "Você projeta sua consciência no corpo de uma pessoa viva ou morta. Enquanto possuir o alvo, você assume o controle total do corpo dele (se o alvo estiver vivo, a consciência dele troca de lugar com a sua, ficando inerte dentro do seu corpo desacordado). Em termos de jogo, você continua usando a sua ficha, mas com os atributos físicos (Agilidade, Força e Vigor) e deslocamento do alvo. Se o alvo passar no teste de resistência, sabe que você tentou possuí-lo e fica imune a este ritual por um dia. Caso qualquer um dos envolvidos no ritual morra, a mente sobrevivente ficará permanentemente presa no corpo novo, a não ser que use o ritual outra vez para voltar a seu corpo antigo. Retornar para o seu corpo voluntariamente é uma ação livre.",
  },
  {
    nome: "Presença do Medo",
    elemento: "Medo",
    circulo: 4,
    custoBase: 10,
    alcance: "Pessoal",
    alvo: "emanação de 9m de raio",
    desc: "Você se torna um receptáculo para o Medo puro, emanando ondas de pavor e ruína. Alvos dentro da área no momento da conjuração ou no início de cada um de seus turnos são acometidos por sofrimento intenso e sofrem 5d8 de dano mental e 5d8 de dano de Medo (Vontade reduz ambos à metade). Alvos que falharem no teste ficam atordoados por uma rodada (este efeito funciona apenas uma vez por cena).",
  },
  {
    nome: "Proteção contra Rituais",
    elemento: "Medo",
    circulo: 2,
    custoBase: 3,
    alcance: "Toque",
    alvo: "1 ser",
    desc: "Você canaliza uma aura de Medo puro, que protege o alvo contra efeitos paranormais. O alvo recebe resistência a dano paranormal 5 e +5 em testes de resistência contra rituais e habilidades de criaturas paranormais.",
    discente: {
      custoExtra: 3,
      desc: "Discente (+3 PE): muda o alvo para até 5 seres tocados. Requer 3º círculo.",
    },
    verdadeiro: {
      custoExtra: 6,
      desc: "Verdadeiro (+6 PE): muda o alvo para até 5 seres tocados, a resistência a dano para 10 e o bônus em testes de resistência para +10. Requer 4º círculo.",
    },
  },
  {
    nome: "Purgatório",
    elemento: "Sangue",
    circulo: 3,
    custoBase: 6,
    alcance: "Curto",
    alvo: "área de 6m de raio",
    desc: "Você faz brotar uma poça de sangue pegajoso na área afetada. Inimigos na área se tornam vulneráveis a dano balístico, de corte, de impacto e de perfuração. Um alvo que tente sair da área é acometido de uma dor terrível; sofre 6d6 pontos de dano de Sangue e deve fazer um teste de Fortitude. Se passar, consegue sair. Se falhar, a dor faz com que não consiga se mover e perca a ação de movimento.",
  },
  {
    nome: "Rejeitar Névoa",
    elemento: "Medo",
    circulo: 2,
    custoBase: 3,
    alcance: "Curto",
    alvo: "nuvem de 6m de raio",
    desc: "Você manifesta um leve redemoinho de névoa que se movimenta suavemente dentro da área. Rituais conjurados dentro da área têm seu custo aumentado em +2 PE por círculo e sua execução aumentada em um passo (de livre para movimento, de movimento para padrão, de padrão para completa, de completa para duas rodadas). Rejeitar a Névoa anula os efeitos de Cinerária, a menos que o conjurador de Cinerária use uma ação completa por rodada para manter o ritual ativo, neutralizando o efeito dos dois rituais.",
    discente: {
      custoExtra: 2,
      desc: "Discente (+2 PE): além do normal, a DT de testes de resistência contra rituais realizados na área diminui em –5.",
    },
    verdadeiro: {
      custoExtra: 5,
      desc: "Verdadeiro (+5 PE): como discente, e o dano causado dentro da névoa por rituais é sempre mínimo.",
    },
  },
  {
    nome: "Salto Fantasma",
    elemento: "Energia",
    circulo: 3,
    custoBase: 6,
    alcance: "Médio",
    alvo: "você",
    desc: "Seu corpo se transforma momentaneamente em Energia pura e viaja até outro ponto. Você não precisa perceber nem ter linha de efeito ao seu destino, podendo apenas imaginá-lo, desde que já tenha observado o local de alguma forma (em pessoa, por fotografia, por vídeo…). Por exemplo, pode se transportar 3m adiante para ultrapassar uma porta fechada. Uma vez transportado, você não pode agir pelo resto do seu turno. Este ritual não permite que você apareça dentro de um corpo sólido; se o ponto de chegada não tem espaço livre, você ressurge na área vazia mais próxima.",
    discente: {
      custoExtra: 2,
      desc: "Discente (+2 PE): muda a execução para reação. Em vez do normal, você salta para um espaço adjacente (1,5m), recebendo +10 na Defesa e em testes de Reflexos contra um ataque ou efeito que esteja prestes a atingi-lo.",
    },
    verdadeiro: {
      custoExtra: 4,
      desc: "Verdadeiro (+4 PE): muda o alcance para longo e o alvo para você e até dois outros seres voluntários que você esteja tocando.",
    },
  },
  {
    nome: "Sopro do Caos",
    elemento: "Energia",
    circulo: 2,
    custoBase: 3,
    alcance: "Médio",
    alvo: "varia",
    desc: "Você altera os movimentos de massas de ar de forma caótica. Ao conjurar o ritual, escolha um dos efeitos abaixo.\nAscender: cria uma corrente de ar ascendente capaz de erguer do chão um ser ou objeto Médio, fazendo o alvo flutuar para cima e para baixo conforme sua vontade. Você pode gastar uma ação de movimento para subir ou descer o alvo até 6m por rodada, até um máximo de 30m de altura. Você não pode mover o alvo horizontalmente — mas o alvo pode, por exemplo, escalar uma colina ou se apoiar no teto para mover-se para os lados (com metade de seu deslocamento normal). Um ser levitando fica vulnerável. Alvos involuntários têm direito a um teste de Fortitude no início de cada um de seus turnos para encerrar o efeito. Derrubar um alvo flutuando (simplesmente parando a corrente de ar) causa o dano normal de queda, mas um alvo que passe no teste pode “nadar” para o chão contra a corrente. Você pode usar essa opção para fazer uma manobra derrubar contra um alvo voador dentro do alcance, usando Ocultismo em vez de Luta.\nSopro: cria uma lufada de vento a partir de suas mãos, que empurra qualquer alvo Médio ou menor, em um cone de 4,5m — faça uma manobra empurrar usando Ocultismo em vez de Luta, usando uma mesma rolagem sua para todos os alvos. A lufada de vento também faz qualquer coisa que um vento forte e súbito faria, como levantar pó, dispersar vapores, apagar chamas, espalhar papéis ou mover uma embarcação. Manter o sopro ativo exige uma ação padrão no seu turno.\nVento: cria uma área de vento forte (página 291) dentro do alcance. Se conjurada numa área que já esteja com algum efeito de vento, aumenta esse efeito em um passo. Manter o vento ativo requer uma ação de movimento. Você também pode usar essa opção para reduzir os efeitos de vento em uma área.",
    discente: {
      custoExtra: 3,
      desc: "Discente (+3 PE): passa a afetar alvos Grandes.",
    },
    verdadeiro: {
      custoExtra: 9,
      desc: "Verdadeiro (+9 PE): passa a afetar alvos Enormes.",
    },
  },
  {
    nome: "Tecer Ilusão",
    elemento: "Conhecimento",
    circulo: 1,
    custoBase: 1,
    alcance: "Médio",
    alvo: "ilusão que se estende a até 4 cubos de 1,5m",
    desc: "Este ritual cria uma ilusão visual (uma pessoa, uma parede…) ou sonora (um grito de socorro, um uivo assustador…). O ritual cria apenas imagens ou sons simples, com volume equivalente à voz de uma pessoa para cada cubo de 1,5m no efeito. Não é possível criar cheiros, texturas ou temperaturas, nem sons complexos, como uma música ou diálogo. Seres e objetos atravessam uma ilusão sem sofrer dano, mas o ritual pode, por exemplo, esconder uma armadilha ou emboscada. A ilusão é dissipada se você sair do alcance.",
    discente: {
      custoExtra: 2,
      desc: "Discente (+2 PE): muda o efeito para até 8 cubos de 1,5m e a duração para sustentada. Você pode criar ilusões de imagem e som combinados, e pode criar sons complexos, odores e sensações térmicas. Também pode criar sensações táteis, como texturas; objetos ainda atravessam a ilusão, mas seres não conseguem atravessá-la sem passar em um teste de Vontade. A cada rodada, você pode usar uma ação livre para mover a imagem ou alterar o som, como aumentar o volume ou fazer com que pareça se afastar ou se aproximar, ainda dentro dos limites do efeito. Você pode, por exemplo, criar a ilusão de um fantasma que anda pela sala, controlando seus movimentos. A ilusão ainda é incapaz de causar ou sofrer dano. Quando você para de sustentar o ritual, a imagem ou som persiste por mais uma rodada antes do ritual se dissipar. Requer 2º círculo.",
    },
    verdadeiro: {
      custoExtra: 5,
      desc: "Verdadeiro (+5 PE): você cria a ilusão de um perigo mortal. Quando o ritual é conjurado, e no início de cada um de seus turnos, um alvo interagindo com a ilusão deve fazer um teste de Vontade; se falhar, acredita que a ilusão é real e sofre 6d6 pontos de dano de Conhecimento. O alvo racionaliza o efeito sempre que falha no teste (por exemplo, acredita que o mesmo teto pode cair sobre ele várias vezes). Se um alvo passar em dois testes de Vontade seguidos, o efeito é anulado para ele. Requer 3º círculo.",
    },
  },
  {
    nome: "Tela de Ruído",
    elemento: "Energia",
    circulo: 2,
    custoBase: 3,
    alcance: "Pessoal",
    alvo: "você",
    desc: "Este ritual cria uma película de Energia que recobre seu corpo e absorve energia cinética. Você recebe 30 PV temporários, mas apenas contra dano balístico, de corte, de impacto ou de perfuração. Alternativamente, você pode conjurar este ritual como uma reação quando sofrer dano, recebendo resistência 15 apenas contra esse dano.",
    discente: {
      custoExtra: 3,
      desc: "Discente (+3 PE): aumenta os PV temporário para 60 e a resistência para 30.",
    },
    verdadeiro: {
      custoExtra: 7,
      desc: "Verdadeiro (+7 PE): muda o alcance para curto e o alvo para 1 ser ou objeto Enorme ou menor. Em vez do normal, cria uma esfera imóvel e tremeluzente com o tamanho do alvo e centrada nele. Nenhum ser, objeto ou efeito de dano pode passar pela esfera, embora seres possam respirar normalmente dentro dela. O alvo tem direito a um teste de Reflexos para evitar ser aprisionado. Requer 4º círculo.",
    },
  },
  {
    nome: "Teletransporte",
    elemento: "Energia",
    circulo: 4,
    custoBase: 10,
    alcance: "Toque",
    alvo: "até 5 seres voluntários",
    desc: "O ritual transforma o corpo e equipamento dos alvos em energia pura e os faz reaparecer num lugar a sua escolha a até 1.000km. Quando conjura este ritual, você precisa fazer um teste de Ocultismo, com DT definida pelo seu conhecimento sobre o destino.\nDT 25. Um lugar que você visita com frequência.\nDT 30. Um lugar que você já visitou pelo menos uma vez.\nDT 35. Um lugar que você nunca visitou e só conhece a partir da descrição de outra pessoa que esteve lá.\nVocê não pode se teletransportar para um lugar que nunca visitou sem a descrição de alguém. Ou seja, não pode se transportar para “o local onde Júlia está presa” se nunca esteve lá nem falou com alguém que esteve.\nSe passar no teste, os alvos chegam ao lugar desejado. Se falhar, você chega em um lugar parecido, mas errado ou distante (até 1d10 x 10 km). Se você falhar por 5 ou mais, o ritual falha, mas você gasta PE normalmente e fica atordoado por 1d4 rodadas.",
    verdadeiro: {
      custoExtra: 5,
      desc: "Verdadeiro (+5 PE): pode se teletransportar para qualquer local na Terra.",
    },
  },
  {
    nome: "Tentáculos de Lodo",
    elemento: "Morte",
    circulo: 3,
    custoBase: 6,
    alcance: "Médio",
    alvo: "círculo com 6m de raio",
    desc: "Uma fenda sombria se abre no chão, de onde surgem tentáculos feitos de Lodo da Morte. Ao conjurar o ritual e no início de cada um de seus turnos, você faz um teste da manobra agarrar (usando Ocultismo em vez de Luta) contra cada alvo na área. Se você vencer, o ser é agarrado; se já estava agarrado, é esmagado, sofrendo 4d6 pontos de dano (metade impacto, metade Morte). A área do ritual conta como terreno difícil. Os tentáculos são imunes a dano.",
    verdadeiro: {
      custoExtra: 5,
      desc: "Verdadeiro (+5 PE): aumenta o raio da área para 9m e aumenta o dano dos tentáculos para 6d6.",
    },
  },
  {
    nome: "Terceiro Olho",
    elemento: "Conhecimento",
    circulo: 1,
    custoBase: 1,
    alcance: "Pessoal",
    alvo: "você",
    desc: "Seus olhos se enchem de sigilos e você passa a enxergar auras paranormais em alcance longo. Rituais, itens amaldiçoados e criaturas emitem auras. Você sabe o elemento da aura e seu poder aproximado — rituais de 1º círculo e criaturas de VD até 80 emitem uma aura fraca; rituais de 2º e 3º círculos e criaturas de VD entre 81 e 280 emitem uma aura moderada, e rituais de 4º círculo e criaturas de VD 281 ou maior emitem uma aura poderosa.\nAlém disso, você pode gastar uma ação de movimento para descobrir se um ser que possa ver em alcance médio tem poderes paranormais ou se é capaz de conjurar rituais e de quais elementos.",
    discente: {
      custoExtra: 2,
      desc: "Discente (+2 PE): muda a duração para 1 dia.",
    },
    verdadeiro: {
      custoExtra: 5,
      desc: "Verdadeiro (+5 PE): também pode enxergar objetos e seres invisíveis, que aparecem como formas translúcidas.",
    },
  },
  {
    nome: "Transfigurar Água",
    elemento: "Energia",
    circulo: 3,
    custoBase: 6,
    alcance: "Longo",
    alvo: "esfera com 30m de raio",
    desc: "Você canaliza Energia sobre um corpo de água, para que ele adquira movimentos e comportamentos paranormais e caóticos. Ao conjurar o ritual, escolha um dos seguintes efeitos.\nCongelar: toda a água mundana na área é congelada. Seres nadando na área ficam imóveis; escapar exige gastar uma ação padrão e passar num teste de Atletismo (DT igual a do ritual).\nDerreter: gelo mundano na área vira água e o ritual termina. A critério do mestre, isso pode criar terreno difícil.\nEnchente: eleva o nível da água mundana na área em até 4,5m. A sua escolha, muda área para “alvo: uma embarcação”. O alvo recebe +6m em seu deslocamento pela duração do efeito.\nEvaporar: toda a água e gelo mundano na área evaporam instantaneamente e o ritual termina. Qualquer ser vivo na área sofre 5d8 de dano de Energia (Fortitude reduz à metade).\nPartir: diminui o nível de toda água mundana na área em até 4,5m. Em um corpo d’água raso, isso abre um caminho seco, que pode ser atravessado a pé. Em um corpo d’água profundo, cria um redemoinho que pode prender barcos (um teste de Pilotagem com DT igual à do ritual permite ao piloto livrar a embarcação).",
    verdadeiro: {
      custoExtra: 5,
      desc: "Verdadeiro (+5 PE): aumenta o deslocamento de enchente para +12m e o dano de evaporar para 10d8.",
    },
  },
  {
    nome: "Transfigurar Terra",
    elemento: "Energia",
    circulo: 3,
    custoBase: 6,
    alcance: "Longo",
    alvo: "9 cubos com 1,5m de lado",
    desc: "Você imbui terra, pedra, lama, argila ou areia na área com Energia, gerando efeitos sobrenaturais e caóticos. Ao conjurar o ritual, escolha um dos seguintes efeitos.\nAmolecer: se afetar o teto, uma coluna ou suporte, provoca um desabamento que causa 10d6 pontos de dano de impacto aos seres na área (Reflexos reduz à metade). Se afetar um piso de terra ou pedra, cria terreno difícil de areia ou argila, respectivamente.\nModelar: pode usar pedra ou argila para criar um ou mais objetos simples de tamanho Enorme ou menor (sem mecanismos ou partes móveis). Por exemplo, pode transformar um tijolo em um martelo, criar uma passagem onde antes havia apenas uma parede ou levantar uma ou mais paredes que oferecem cobertura total (RD 8 e 50 PV para cada 3m).\nSolidificar: transforma lama ou areia em terra ou pedra. Seres com os pés na superfície ficam agarrados. Eles podem se soltar com uma ação padrão e um teste de Atletismo (DT igual a do ritual).",
    discente: {
      custoExtra: 3,
      desc: "Discente (+3 PE): muda a área para 15 cubos com 1,5m de lado.",
    },
    verdadeiro: {
      custoExtra: 7,
      desc: "Verdadeiro (+7 PE): também afeta todos os tipos de minerais e metais. Requer 4º círculo.",
    },
  },
  {
    nome: "Transfusão Vital",
    elemento: "Sangue",
    circulo: 2,
    custoBase: 3,
    alcance: "Toque",
    alvo: "1 ser",
    desc: "Você toca outro ser e transfere sua própria energia vital para ele, podendo perder até 30 pontos de vida para que o alvo recupere a mesma quantidade em PV. Você não pode ficar com menos de 1 PV por causa desse ritual.",
    discente: {
      custoExtra: 3,
      desc: "Discente (+3 PE): Você pode transferir até 50 pontos de vida. Requer 3º círculo.",
    },
    verdadeiro: {
      custoExtra: 7,
      desc: "Verdadeiro (+7 PE): Você pode transferir até 100 pontos de vida. Requer 4º círculo.",
    },
  },
  {
    nome: "Velocidade Mortal",
    elemento: "Morte",
    circulo: 2,
    custoBase: 3,
    alcance: "Curto",
    alvo: "1 ser",
    desc: "Você distorce a passagem do tempo ao redor do alvo, tornando-o extremamente veloz. O alvo pode realizar uma ação de movimento adicional por turno. Esta ação não pode ser usada para conjurar rituais.",
    discente: {
      custoExtra: 3,
      desc: "Discente (+3 PE): em vez de uma ação de movimento, o alvo recebe uma ação padrão adicional por turno.",
    },
    verdadeiro: {
      custoExtra: 7,
      desc: "Verdadeiro (+7 PE): muda o alvo para “alvos escolhidos”. Requer 4º círculo e afinidade.",
    },
  },
  {
    nome: "Vidência",
    elemento: "Conhecimento",
    circulo: 3,
    custoBase: 6,
    alcance: "ilimitado",
    alvo: "1 ser",
    desc: "Através de uma superfície reflexiva, como um espelho, uma bacia de água ou mesmo uma TV desligada, você pode ver e ouvir um ser escolhido e seus arredores (cerca de 6m em qualquer direção). O alvo pode estar a qualquer distância, mas tem direito a um teste de resistência no início de cada um de seus turnos para impedir a Vidência naquele turno. Se o alvo passar em dois testes seguidos, o ritual é encerrado e o alvo fica imune a ele por uma semana. Para esse ritual funcionar, você precisa ter alguma informação sobre o alvo, como seu nome ou uma foto. Dependendo do conhecimento que você tiver dele, o alvo recebe bônus ou penalidades em seu teste de resistência.\n- Você sabe o mínimo sobre o alvo: +10.\n- Você possui algumas informações sobre o alvo (idade, profissão…) ou já o viu pessoalmente: +5.\n- Você conhece bem o alvo: -0.\n- Você tem um pertence pessoal ou roupa do alvo: -5.\n- Você tem uma parte do corpo do alvo (unhas, cabelos…): -10.",
  },
  {
    nome: "Vínculo de Sangue",
    elemento: "Sangue",
    circulo: 4,
    custoBase: 10,
    alcance: "Curto",
    alvo: "1 ser",
    desc: "Você manifesta um símbolo de Sangue no seu corpo e no corpo do alvo. Sempre que você sofrer dano, o alvo deve fazer um teste de Fortitude. Se ele falhar, você sofre apenas metade do dano e ele sofre a metade restante.\nVocê pode conjurar o ritual com efeito inverso, fazendo com que você receba metade de todo o dano que o alvo receberia. Alvos voluntários não precisam fazer testes de resistência.",
  },
  {
    nome: "Vomitar Pestes",
    elemento: "Sangue",
    circulo: 3,
    custoBase: 6,
    alcance: "Médio",
    alvo: "1 enxame Grande (quadrado de 3m)",
    desc: "Você vomita um enxame de pequenas criaturas de Sangue, que surge em um ponto adjacente a sua escolha. O enxame pode passar pelo espaço de outros seres e não impede que outros seres entrem no espaço dele. No final de cada um de seus turnos, o enxame causa 5d12 pontos de dano de sangue a qualquer ser no espaço dele (Reflexos reduz à metade). Você pode gastar uma ação de movimento para mover o enxame com deslocamento de 12m.",
    discente: {
      custoExtra: 2,
      desc: "Discente (+2 PE): além do normal, um alvo que falhe no teste de Reflexos fica agarrado (o enxame escala e cobre o corpo dele). O alvo pode gastar uma ação padrão e fazer um teste de Acrobacia ou Atletismo para escapar. Se você mover o enxame, o alvo fica livre.",
    },
    verdadeiro: {
      custoExtra: 5,
      desc: "Verdadeiro (+5 PE): o enxame vira Enorme (cubo de 6m de lado) e ganha deslocamento de voo 18m.",
    },
  },
  {
    nome: "Zerar Entropia",
    elemento: "Morte",
    circulo: 3,
    custoBase: 6,
    alcance: "Curto",
    alvo: "1 pessoa",
    desc: "Você zera completamente a entropia do alvo em relação ao ambiente, deixando-o paralisado. Se passar na resistência, em vez disso fica lento. No início de cada um de seus turnos, o alvo pode gastar uma ação completa para fazer um novo teste de Vontade. Se passar, encerra o efeito.",
    discente: {
      custoExtra: 4,
      desc: "Discente (+4 PE): muda o alvo para “1 ser”. Requer 4º círculo.",
    },
    verdadeiro: {
      custoExtra: 11,
      desc: "Verdadeiro (+11 PE): muda o alvo para “seres escolhidos”. Requer 4º círculo e afinidade.",
    },
  },
];

// 👇 CATÁLOGO DE EQUIPAMENTOS E ARMAS DO LIVRO 👇
export const itemsCatalog = [
  // --- ARMAS CORPO A CORPO SIMPLES ---
  {
    nome: "Coronhada",
    cat: 0,
    espacos: 0,
    grupo: "Armas Corpo a Corpo",
    dano: "1d4/1d6",
    critico: "x2",
    tipo: "Impacto",
    desc: "Ataque com a coronha de uma arma.",
  },
  {
    nome: "Faca",
    cat: 0,
    espacos: 1,
    grupo: "Armas Corpo a Corpo",
    dano: "1d4",
    critico: "19",
    alcance: "Curto",
    tipo: "Corte",
    desc: "Uma lâmina afiada, como uma navalha, uma faca de churrasco ou uma faca militar (facas de cozinha pequenas causam apenas 1d3 pontos de dano). É uma arma ágil e pode ser arremessada.",
  },
  {
    nome: "Martelo",
    cat: 0,
    espacos: 1,
    grupo: "Armas Corpo a Corpo",
    dano: "1d6",
    critico: "x2",
    tipo: "Impacto",
    desc: "Esta ferramenta comum pode ser usada como arma na falta de opções melhores.",
  },
  {
    nome: "Punhal",
    cat: 0,
    espacos: 1,
    grupo: "Armas Corpo a Corpo",
    dano: "1d4",
    critico: "x3",
    tipo: "Perfuração",
    desc: "Uma faca de lâmina longa e pontiaguda, usada por cultistas em seus rituais. É uma arma ágil.",
  },
  {
    nome: "Bastão",
    cat: 0,
    espacos: 1,
    grupo: "Armas Corpo a Corpo",
    dano: "1d6/1d8",
    critico: "x2",
    tipo: "Impacto",
    desc: "Um cilindro de madeira maciça. Pode ser um taco de beisebol, um cassetete da polícia, uma tonfa ou apenas uma clava envolta em pregos ou arame farpado. Você pode empunhar um bastão com uma mão (dano 1d6) ou com as duas (dano 1d8).",
  },
  {
    nome: "Machete",
    cat: 0,
    espacos: 1,
    grupo: "Armas Corpo a Corpo",
    dano: "1d6",
    critico: "19",
    tipo: "Corte",
    desc: "Uma lâmina longa e larga, muito usada como ferramenta para abrir trilhas.",
  },
  {
    nome: "Lança",
    cat: 0,
    espacos: 1,
    grupo: "Armas Corpo a Corpo",
    dano: "1d6",
    critico: "x2",
    alcance: "Curto",
    tipo: "Perfuração",
    desc: "Uma haste de madeira com uma ponta metálica afiada, a lança é uma arma arcaica, mas usada ainda hoje por artistas marciais. Pode ser arremessada.",
  },
  {
    nome: "Cajado",
    cat: 0,
    espacos: 2,
    grupo: "Armas Corpo a Corpo",
    dano: "1d6/1d6",
    critico: "x2",
    tipo: "Impacto",
    desc: "Um cabo de madeira ou barra de ferro longos. Inclui o bo usado em artes marciais. É uma arma ágil. Além disso, pode ser usado com Combater com Duas Armas (e poderes similares) para fazer ataques adicionais, como se fosse uma arma de uma mão e uma arma leve.",
  },

  // --- ARMAS CORPO A CORPO TÁTICAS ---
  {
    nome: "Machadinha",
    cat: 0,
    espacos: 1,
    grupo: "Armas Corpo a Corpo",
    dano: "1d6",
    critico: "x3",
    alcance: "Curto",
    tipo: "Corte",
    desc: "Machadinha. Ferramenta útil para cortar madeira, muito comum em fazendas e canteiros de obras. Pode ser arremessada.",
  },
  {
    nome: "Nunchaku",
    cat: 0,
    espacos: 1,
    grupo: "Armas Corpo a Corpo",
    dano: "1d8",
    critico: "x2",
    tipo: "Impacto",
    desc: "Dois bastões curtos de madeira ligados por uma corrente. É uma arma ágil.",
  },
  {
    nome: "Corrente",
    cat: 0,
    espacos: 1,
    grupo: "Armas Corpo a Corpo",
    dano: "1d8",
    critico: "x2",
    tipo: "Impacto",
    desc: "Um pedaço de corrente grossa pode ser usado como uma arma bastante efetiva. A corrente fornece +2 em testes para desarmar e derrubar.",
  },
  {
    nome: "Espada",
    cat: 1,
    espacos: 1,
    grupo: "Armas Corpo a Corpo",
    dano: "1d8/1d10",
    critico: "19",
    tipo: "Corte",
    desc: "Uma arma medieval, como uma espada longa dos cavaleiros europeus ou uma cimitarra sarracena. Você pode empunhar uma espada com uma mão (dano 1d8) ou com as duas (dano 1d10).",
  },
  {
    nome: "Florete",
    cat: 1,
    espacos: 1,
    grupo: "Armas Corpo a Corpo",
    dano: "1d6",
    critico: "18",
    tipo: "Corte",
    desc: "Esta espada de lâmina fina e comprida é usada por esgrimistas. É uma arma ágil.",
  },
  {
    nome: "Machado",
    cat: 1,
    espacos: 1,
    grupo: "Armas Corpo a Corpo",
    dano: "1d8",
    critico: "x3",
    tipo: "Corte",
    desc: "Uma ferramenta importante para lenhadores e bombeiros, um machado pode causar ferimentos terríveis.",
  },
  {
    nome: "Maça",
    cat: 1,
    espacos: 1,
    grupo: "Armas Corpo a Corpo",
    dano: "2d4",
    critico: "x2",
    tipo: "Impacto",
    desc: "Bastão com uma cabeça metálica cheia de protuberâncias.",
  },
  {
    nome: "Acha",
    cat: 1,
    espacos: 2,
    grupo: "Armas Corpo a Corpo",
    dano: "1d12",
    critico: "x3",
    tipo: "Corte",
    desc: "Acha. Um machado grande e pesado, usado no corte de árvores largas.",
  },
  {
    nome: "Gadanho",
    cat: 1,
    espacos: 2,
    grupo: "Armas Corpo a Corpo",
    dano: "2d4",
    critico: "x4",
    tipo: "Corte",
    desc: "Uma ferramenta agrícola, o gadanho é uma versão maior da foice, para uso com as duas mãos. Foi criada para ceifar cereais, mas também pode ceifar vidas.",
  },
  {
    nome: "Katana",
    cat: 1,
    espacos: 2,
    grupo: "Armas Corpo a Corpo",
    dano: "1d10",
    critico: "19",
    tipo: "Corte",
    desc: "Originária do Japão, esta espada longa e levemente curvada transcendeu os séculos. É uma arma ágil. Se você for veterano em Luta pode usá-la como uma arma de uma mão.",
  },
  {
    nome: "Marreta",
    cat: 1,
    espacos: 2,
    grupo: "Armas Corpo a Corpo",
    dano: "3d4",
    critico: "x2",
    tipo: "Impacto",
    desc: "Marreta. Normalmente usada para demolir paredes, também pode ser usada para demolir pessoas. Use estas estatísticas para outras ferramentas de construção civil, como picaretas.",
  },
  {
    nome: "Montante",
    cat: 1,
    espacos: 2,
    grupo: "Armas Corpo a Corpo",
    dano: "2d6",
    critico: "19",
    tipo: "Corte",
    desc: "Enorme e pesada, esta espada de 1,5m de comprimento foi uma das armas mais poderosas em seu tempo.",
  },
  {
    nome: "Motosserra",
    cat: 1,
    espacos: 2,
    grupo: "Armas Corpo a Corpo",
    dano: "3d6",
    critico: "x2",
    tipo: "Corte",
    desc: "Motosserra. Uma ferramenta capaz de causar ferimentos profundos; sempre que rolar um 6 em um dado de dano com uma motosserra, role um dado de dano adicional. Apesar de potente, esta arma é desajeitada e impõe -1d20 nos seus testes de ataque. Ligar uma motosserra gasta uma ação de movimento.",
  },

  // --- ARMAS DE DISPARO ---
  {
    nome: "Arco",
    cat: 0,
    espacos: 2,
    grupo: "Armas de Disparo",
    dano: "1d6",
    critico: "x3",
    alcance: "Médio",
    tipo: "Perfuração",
    desc: "Arco. Um arco e flecha comum, próprio para tiro ao alvo.",
  },
  {
    nome: "Besta",
    cat: 0,
    espacos: 2,
    grupo: "Armas de Disparo",
    dano: "1d8",
    critico: "19",
    alcance: "Médio",
    tipo: "Perfuração",
    desc: "Besta. Esta arma da antiguidade exige uma ação de movimento para ser recarregada a cada disparo.",
  },
  {
    nome: "Arco Composto",
    cat: 1,
    espacos: 2,
    grupo: "Armas de Disparo",
    dano: "1d10",
    critico: "x3",
    alcance: "Médio",
    tipo: "Perfuração",
    desc: "Arco Composto. Este arco moderno usa materiais de alta tensão e um sistema de roldanas para gerar mais pressão. Ao contrário de outras armas de disparo, permite que você aplique seu valor de Força às rolagens de dano.",
  },
  {
    nome: "Balestra",
    cat: 1,
    espacos: 2,
    grupo: "Armas de Disparo",
    dano: "1d12",
    critico: "19",
    alcance: "Médio",
    tipo: "Perfuração",
    desc: "Balestra. Uma besta pesada, capaz de disparos poderosos. Exige uma ação de movimento para ser recarregada a cada disparo.",
  },

  // --- ARMAS DE FOGO ---
  {
    nome: "Pistola",
    cat: 1,
    espacos: 1,
    grupo: "Armas de Fogo",
    dano: "1d12",
    critico: "18",
    alcance: "Curto",
    tipo: "Balístico",
    desc: "Pistola. Uma arma de mão comum entre policiais e militares por ser facilmente recarregável.",
  },
  {
    nome: "Revólver",
    cat: 1,
    espacos: 1,
    grupo: "Armas de Fogo",
    dano: "2d6",
    critico: "19/x3",
    alcance: "Curto",
    tipo: "Balístico",
    desc: "Revólver. A arma de fogo mais comum, e uma das mais confiáveis.",
  },
  {
    nome: "Fuzil de Caça",
    cat: 1,
    espacos: 2,
    grupo: "Armas de Fogo",
    dano: "2d8",
    critico: "19/x3",
    alcance: "Médio",
    tipo: "Balístico",
    desc: "Fuzil de Caça. Esta arma de fogo é bastante popular entre fazendeiros, caçadores e atiradores esportistas.",
  },
  {
    nome: "Submetralhadora",
    cat: 1,
    espacos: 1,
    grupo: "Armas de Fogo",
    dano: "2d6",
    critico: "19/x3",
    alcance: "Curto",
    tipo: "Balístico",
    desc: "Submetralhadora. Esta arma de fogo automática pode ser empunhada com apenas uma mão.",
  },
  {
    nome: "Espingarda",
    cat: 1,
    espacos: 2,
    grupo: "Armas de Fogo",
    dano: "4d6",
    critico: "x3",
    alcance: "Curto",
    tipo: "Balístico",
    desc: "Espingarda. Arma de fogo longa e com cano liso. A espingarda causa apenas metade do dano em alcance médio ou maior.",
  },
  {
    nome: "Fuzil de Assalto",
    cat: 2,
    espacos: 2,
    grupo: "Armas de Fogo",
    dano: "2d10",
    critico: "19/x3",
    alcance: "Médio",
    tipo: "Balístico",
    desc: "Fuzil de Assalto. A arma de fogo padrão da maioria dos exércitos modernos. É uma arma automática.",
  },
  {
    nome: "Fuzil de Precisão",
    cat: 3,
    espacos: 2,
    grupo: "Armas de Fogo",
    dano: "2d10",
    critico: "19/x3",
    alcance: "Longo",
    tipo: "Balístico",
    desc: "Fuzil de Precisão. Esta arma de fogo de uso militar é projetada para disparos longos e precisos. Se for veterano em Pontaria e mirar com um fuzil de precisão (veja a página 87), você recebe +5 na margem de ameaça de seu ataque.",
  },

  // --- ARMAS PESADAS ---
  {
    nome: "Bazuca",
    cat: 3,
    espacos: 2,
    grupo: "Armas Pesadas",
    dano: "10d8",
    critico: "x2",
    alcance: "Médio",
    tipo: "Impacto",
    desc: "Bazuca. Este lança-foguetes foi concebido como uma arma anti-tanques, mas também se mostrou eficaz contra criaturas. A bazuca causa seu dano no alvo atingido e em todos os seres num raio de 3m; esses seres (mas não o alvo atingido diretamente) têm direito a um teste de Reflexos (DT Agi) para reduzir o dano à metade. Você pode disparar o foguete num ponto qualquer em alcance médio, em vez de num ser específico; nesse caso, não precisa rolar ataque e não tem chance de errar (mas também não acerta nenhum ser diretamente). A bazuca exige uma ação de movimento para ser recarregada a cada disparo.",
  },
  {
    nome: "Lança-Chamas",
    cat: 3,
    espacos: 2,
    grupo: "Armas Pesadas",
    dano: "6d6",
    critico: "x2",
    alcance: "Curto",
    tipo: "Fogo",
    desc: "Lança-chamas. Equipamento militar que esguicha líquido inflamável incandescente. Um lança-chamas atinge todos os seres em uma linha de 1,5m de largura com alcance curto, mas não alcança além disso. Faça um único teste de ataque e compare o resultado com a Defesa de todos os seres na área. Além de sofrer dano, seres atingidos ficam em chamas.",
  },
  {
    nome: "Metralhadora",
    cat: 2,
    espacos: 2,
    grupo: "Armas Pesadas",
    dano: "2d12",
    critico: "19/x3",
    alcance: "Médio",
    tipo: "Balístico",
    desc: "Metralhadora. Uma arma de fogo pesada, de uso militar. Para atacar com uma metralhadora, você precisa ter Força 4 ou maior ou gastar uma ação de movimento para apoiá-la em seu tripé ou suporte apropriado; caso contrário, sofre –5 em seus ataques. Uma metralhadora é uma arma automática.",
  },

  // --- PROTEÇÕES ---
  {
    nome: "Proteção Leve",
    cat: 1,
    espacos: 2,
    grupo: "Proteção",
    desc: "Proteção Leve. Jaqueta de couro pesada ou um colete de kevlar. Essa proteção é tipicamente usada por seguranças e policiais.",
  },
  {
    nome: "Proteção Pesada",
    cat: 2,
    espacos: 5,
    grupo: "Proteção",
    desc: "Proteção Pesada. Equipamento usado por forças especiais da polícia e pelo exército. Consiste de capacete, ombreiras, joelheiras e caneleiras, além de um colete com várias camadas de kevlar. Fornece resistência a balístico, corte, impacto e perfuração 2. No entanto, por ser desconfortável e volumosa, impõe -5 em testes de perícias que sofrem penalidade de carga.",
  },
  {
    nome: "Escudo",
    cat: 1,
    espacos: 2,
    grupo: "Proteção",
    desc: "Escudo. Um escudo medieval ou moderno, como aqueles usados por tropas de choque. Precisa ser empunhado em uma mão e fornece Defesa +2. Bônus na Defesa fornecido por um escudo acumula com o de uma proteção. Para efeitos de proficiência e penalidade por não proficiência, escudos contam como proteção pesada.",
  },

  // --- MUNIÇÕES ---
  {
    nome: "Balas Curtas (Pacote)",
    cat: 0,
    espacos: 1,
    grupo: "Munição",
    desc: "Munição básica, usada em pistolas, revólveres e submetralhadoras. Um pacote de balas curtas dura duas cenas.",
  },
  {
    nome: "Balas Longas (Pacote)",
    cat: 1,
    espacos: 1,
    grupo: "Munição",
    desc: "Maior e mais potente, esta munição é usada em fuzis e metralhadoras. Um pacote de balas longas dura uma cena.",
  },
  {
    nome: "Cartuchos (Pacote)",
    cat: 1,
    espacos: 1,
    grupo: "Munição",
    desc: "Usados em espingardas, esses cartuchos são carregados com esferas de chumbo. Um pacote de cartuchos dura uma cena.",
  },
  {
    nome: "Combustível (Pacote)",
    cat: 1,
    espacos: 1,
    grupo: "Munição",
    desc: "Um tanque de combustível para lança-chamas. Dura uma cena.",
  },
  {
    nome: "Flechas (Pacote)",
    cat: 0,
    espacos: 1,
    grupo: "Munição",
    desc: "Usadas em arcos e bestas, flechas podem ser reaproveitadas após cada combate. Por isso, um pacote de flechas dura uma missão inteira.",
  },
  {
    nome: "Foguete",
    cat: 1,
    espacos: 1,
    grupo: "Munição",
    desc: "Disparado por bazucas. Ao contrário de outras munições, cada foguete dura um único disparo, não uma cena. Para fazer vários ataques, você precisará carregar vários foguetes.",
  },

  // --- ACESSÓRIOS ---
  {
    nome: "Kit de Perícia",
    cat: 0,
    espacos: 1,
    grupo: "Acessórios",
    desc: "Um conjunto de ferramentas necessárias para algumas perícias ou usos de perícias. Sem o kit, você sofre –5 no teste. Existe um kit de perícia para cada perícia que exige este item.",
  },
  {
    nome: "Utensílio",
    cat: 1,
    espacos: 1,
    grupo: "Acessórios",
    desc: "Um item comum que tenha uma utilidade específica, como um canivete, uma lupa, um smartphone ou um notebook. Um utensílio fornece +2 em uma perícia (exceto Luta e Pontaria). Utensílios sempre ocupam 1 espaço e precisam ser empunhados para que o bônus seja aplicado.",
  },
  {
    nome: "Vestimenta",
    cat: 1,
    espacos: 1,
    grupo: "Acessórios",
    desc: "Uma peça de vestuário que fornece +2 em uma perícia (exceto Luta ou Pontaria). Você pode receber os bônus de no máximo duas vestimentas ao mesmo tempo. Vestir ou despir uma vestimenta é uma ação completa.",
  },

  // --- EXPLOSIVOS ---
  {
    nome: "Granada de Atordoamento",
    cat: 0,
    espacos: 1,
    grupo: "Explosivos",
    desc: "Também chamadas de flash-bang, por criarem um estouro barulhento e luminoso. Seres na área (6m) ficam atordoados por 1 rodada (Fortitude DT Agi reduz para ofuscado e surdo por uma rodada).",
  },
  {
    nome: "Granada de Fragmentação",
    cat: 1,
    espacos: 1,
    grupo: "Explosivos",
    dano: "8d6",
    alcance: "6m raio",
    tipo: "Perfuração",
    desc: "Espalha fragmentos perfurantes. Seres na área sofrem 8d6 pontos de dano de perfuração (Reflexos DT Agi reduz à metade).",
  },
  {
    nome: "Granada de Fumaça",
    cat: 0,
    espacos: 1,
    grupo: "Explosivos",
    desc: "Produz uma fumaça espessa e escura. Seres na área ficam cegos e sob camuflagem total. A fumaça dura 2 rodadas.",
  },
  {
    nome: "Granada Incendiária",
    cat: 1,
    espacos: 1,
    grupo: "Explosivos",
    dano: "6d6",
    alcance: "6m raio",
    tipo: "Fogo",
    desc: "Espalha labaredas incandescentes. Seres na área sofrem 6d6 pontos de dano de fogo e ficam em chamas (Reflexos DT Agi reduz o dano à metade e evita a condição em chamas).",
  },
  {
    nome: "Mina Antipessoal",
    cat: 1,
    espacos: 1,
    grupo: "Explosivos",
    dano: "12d6",
    alcance: "Cone 6m",
    tipo: "Perfuração",
    desc: "Esta mina é ativada por controle remoto. Se você estiver a até alcance longo dela, pode gastar uma ação padrão para detoná-la. Ao explodir, a mina dispara centenas de bolas de aço em um cone de 6m, causando 12d6 pontos de dano de perfuração em todos os seres na área (Reflexos DT Int reduz à metade). Instalar a mina exige uma ação completa e um teste de Tática contra DT 15.",
  },

  // --- ITENS OPERACIONAIS ---
  {
    nome: "Algemas",
    cat: 0,
    espacos: 1,
    grupo: "Itens Operacionais",
    desc: "Um par de algemas de aço. Para prender uma pessoa que não esteja indefesa você precisa empunhar a algema, agarrar a pessoa e então vencer um novo teste de agarrar contra ela. Você pode prender os dois pulsos da pessoa (–5 em testes que exijam o uso das mãos, impede conjuração). Escapar das algemas exige um teste de Acrobacia contra DT 30.",
  },
  {
    nome: "Arpéu",
    cat: 0,
    espacos: 1,
    grupo: "Itens Operacionais",
    desc: "Um gancho de aço que pode ser amarrado na ponta de uma corda para se fixar em muros, janelas, parapeitos de prédios… Prender um arpéu exige um teste de Pontaria (DT 15). Subir um muro com a ajuda de uma corda fornece +5 no teste de Atletismo.",
  },
  {
    nome: "Bandoleira",
    cat: 1,
    espacos: 1,
    grupo: "Itens Operacionais",
    desc: "Um cinto com bolsos e alças. Uma vez por rodada, você pode sacar ou guardar um item em seu inventário como uma ação livre.",
  },
  {
    nome: "Binóculos",
    cat: 0,
    espacos: 1,
    grupo: "Itens Operacionais",
    desc: "Estes binóculos militares fornecem +5 em testes de Percepção para observar coisas distantes.",
  },
  {
    nome: "Bloqueador de Sinal",
    cat: 1,
    espacos: 1,
    grupo: "Itens Operacionais",
    desc: "Este dispositivo compacto emite ondas que “poluem” a frequência de rádio usada por celulares, impedindo que qualquer aparelho desse tipo em alcance médio se conecte.",
  },
  {
    nome: "Cicatrizante",
    cat: 1,
    espacos: 1,
    grupo: "Itens Operacionais",
    desc: "Um spray contendo um remédio com potente efeito cicatrizante. Você pode gastar uma ação padrão e este item para curar 2d8+2 PV em você ou em um ser adjacente.",
  },
  {
    nome: "Corda",
    cat: 0,
    espacos: 1,
    grupo: "Itens Operacionais",
    desc: "Um rolo com 10 metros de corda resistente. Possui diversas utilidades: pode ajudar a descer um buraco ou prédio (+5 em testes de Atletismo nessas situações), amarrar pessoas inconscientes etc.",
  },
  {
    nome: "Equipamento de Sobrevivência",
    cat: 0,
    espacos: 2,
    grupo: "Itens Operacionais",
    desc: "Uma mochila com saco de dormir, panelas, GPS e outros itens úteis para sobreviver no mato. Fornece +5 em testes de Sobrevivência para acampar e orientar-se e permite que você faça esses testes sem treinamento.",
  },
  {
    nome: "Lanterna Tática",
    cat: 1,
    espacos: 1,
    grupo: "Itens Operacionais",
    desc: "Ilumina um cone de 9m. Além disso, você pode gastar uma ação de movimento para mirar a luz nos olhos de um ser em alcance curto. Ele fica ofuscado por 1 rodada, mas imune à lanterna pelo resto da cena.",
  },
  {
    nome: "Máscara de Gás",
    cat: 0,
    espacos: 1,
    grupo: "Itens Operacionais",
    desc: "Uma máscara com filtro que cobre o rosto inteiro. Fornece +10 em testes de Fortitude contra efeitos que dependam de respiração.",
  },
  {
    nome: "Mochila Militar",
    cat: 1,
    espacos: 0,
    grupo: "Itens Operacionais",
    desc: "Uma mochila leve e de alta qualidade. Ela não usa nenhum espaço e aumenta sua capacidade de carga em 2 espaços.",
  },
  {
    nome: "Óculos de Visão Térmica",
    cat: 1,
    espacos: 1,
    grupo: "Itens Operacionais",
    desc: "Estes óculos eliminam a penalidade em testes por camuflagem.",
  },
  {
    nome: "Pé de Cabra",
    cat: 0,
    espacos: 1,
    grupo: "Itens Operacionais",
    desc: "Esta barra de ferro fornece +5 em testes de Força para arrombar portas. Pode ser usada em combate como um bastão.",
  },
  {
    nome: "Pistola de Dardos",
    cat: 1,
    espacos: 1,
    grupo: "Itens Operacionais",
    desc: "Esta arma leve dispara dardos com um sonífero em alcance curto. Para disparar em um ser, faça um ataque à distância contra ele. Se acertá-lo, ele fica inconsciente até o fim da cena (Fortitude DT Agi reduz para desprevenido e lento por uma rodada). A pistola vem com 2 dardos.",
  },
  {
    nome: "Pistola Sinalizadora",
    cat: 0,
    espacos: 1,
    grupo: "Itens Operacionais",
    desc: "Esta pistola dispara um sinalizador luminoso, útil para chamar outras pessoas para sua localização. Pode ser usada como uma arma de disparo leve com alcance curto que causa 2d6 pontos de dano de fogo. A pistola vem com 2 cargas.",
  },
  {
    nome: "Soqueira",
    cat: 0,
    espacos: 1,
    grupo: "Itens Operacionais",
    dano: "+1",
    tipo: "Impacto",
    desc: "Esta peça de metal é usada entre os dedos e permite socos mais perigosos — fornece +1 em rolagens de dano desarmado e os torna letal. Uma soqueira pode receber modificações e maldições de armas corpo a corpo e aplica os efeitos delas em seus ataques desarmados.",
  },
  {
    nome: "Spray de Pimenta",
    cat: 1,
    espacos: 1,
    grupo: "Itens Operacionais",
    desc: "Este spray dispara um composto químico que causa dor e lacrimação. Você pode gastar uma ação padrão para atingir um ser adjacente. O ser fica cego por 1d4 rodadas (Fortitude DT Agi evita). A carga do spray dura dois usos.",
  },
  {
    nome: "Taser",
    cat: 1,
    espacos: 1,
    grupo: "Itens Operacionais",
    desc: "Um dispositivo de eletrochoque capaz de atordoar ou até incapacitar um alvo. Você pode gastar uma ação padrão para atingir um ser adjacente. O alvo sofre 1d6 pontos de dano de eletricidade e fica atordoado por uma rodada (Fortitude DT Agi evita). A bateria do taser dura dois usos.",
  },
  {
    nome: "Traje Hazmat",
    cat: 1,
    espacos: 2,
    grupo: "Itens Operacionais",
    desc: "Uma roupa impermeável e que cobre o corpo inteiro, usada para impedir o contato do usuário com materiais tóxicos. Fornece +5 em testes de resistência contra efeitos ambientais e resistência a químico 10.",
  },

  // --- ITENS PARANORMAIS ---
  {
    nome: "Amarras Paranormais",
    cat: 2,
    espacos: 1,
    grupo: "Itens Paranormais",
    desc: "Amarras de (Elemento). Cordas ou correntes feitas de um elemento paranormal específico. As amarras são preparadas para imobilizar criaturas do Outro Lado vulneráveis ao elemento que as compõem e podem ser usadas de duas formas. Armadilha: você gasta as amarras, uma ação completa e 2 PE para preparar uma armadilha de 3x3m; uma criatura que atravesse o espaço pela primeira vez em seu turno precisa fazer um teste de Reflexos (DT Int); se falhar, fica imóvel até o final da cena; mesmo se passar, considera o espaço ocupado pela armadilha como terreno difícil. Laçar: você gasta uma ação padrão e 1 PE e escolhe uma criatura em alcance curto; se falhar num teste de Vontade (DT Agi), a criatura fica paralisada até o início de seu próximo turno, quando pode repetir o teste. Manter a criatura enlaçada requer o gasto de 1 PE por rodada.",
  },
  {
    nome: "Câmera de Aura Paranormal",
    cat: 2,
    espacos: 1,
    grupo: "Itens Paranormais",
    desc: "Esta câmera amaldiçoada com Energia possui sigilos de Conhecimento para capturar auras paranormais. Tirar uma foto gasta uma ação padrão e 1 PE. As fotos são instantâneas e revelam a presença de auras paranormais em pessoas e objetos.",
  },
  {
    nome: "Componentes Ritualísticos",
    cat: 0,
    espacos: 1,
    grupo: "Itens Paranormais",
    desc: "Componentes Ritualísticos de (Elemento). Um conjunto de objetos utilizados em rituais de um elemento entre Sangue, Morte, Conhecimento ou Energia (não existem componentes ritualísticos de Medo). Componentes ritualísticos são necessários para a conjuração de rituais do elemento em questão.",
  },
  {
    nome: "Emissor de Pulsos Paranormais",
    cat: 2,
    espacos: 1,
    grupo: "Itens Paranormais",
    desc: "Esta pequena caixa coberta de sigilos foi desenvolvida para servir como uma “isca” de criaturas paranormais. Ativar a caixa gasta uma ação completa e 1 PE. Emite um pulso que atrai criaturas do mesmo elemento e afasta as do elemento oposto. Vontade (DT Pre) evita.",
  },
  {
    nome: "Escuta de Ruídos Paranormais",
    cat: 2,
    espacos: 1,
    grupo: "Itens Paranormais",
    desc: "Este microfone funciona como um aparato espião que consegue captar ruídos paranormais. Ativar a escuta gasta uma ação completa e 2 PE e faz com que ela grave ruídos por até 24 horas. Ouvir a escuta fornece +5 em testes de Ocultismo para identificar criatura.",
  },
  {
    nome: "Medidor de Estabilidade da Membrana",
    cat: 2,
    espacos: 1,
    grupo: "Itens Paranormais",
    desc: "Um dispositivo complexo, composto por diversos medidores. Um agente treinado em Ocultismo pode usar o medidor para avaliar o estado da Membrana em uma área, o que indica a chance de uma entidade se manifestar nela.",
  },
  {
    nome: "Scanner de Manifestação",
    cat: 2,
    espacos: 1,
    grupo: "Itens Paranormais",
    desc: "Scanner de Manifestação Paranormal de (Elemento). Este item é composto por um dispositivo conectado a pequenos objetos amaldiçoados de uma entidade específica e adornado com uma série de sigilos. Ativar o scanner é uma ação padrão. Quando ativado, o scanner consome 1 PE por rodada do usuário, que sempre sabe a direção de todas as manifestações paranormais ativas (rituais, criaturas, itens amaldiçoados etc.) do elemento escolhido em alcance longo. Se o elemento principal de uma criatura for outro, mas ela tiver como complemento o elemento escolhido do scanner, também será detectada.",
  },
  ...cursedItemsCatalog,
];


export const trilhasData = {
  Combatente: {
    Aniquilador: [
      {
        nex: 10,
        nome: "A Favorita",
        desc: "Escolha uma arma para ser sua favorita, como katana ou fuzil de assalto. A categoria da arma escolhida é reduzida em I.",
      },
      {
        nex: 40,
        nome: "Técnica Secreta",
        desc: "A categoria da arma favorita passa a ser reduzida em II. Quando faz um ataque com ela, você pode gastar 2 PE para executar um dos efeitos abaixo como parte do ataque. Você pode adicionar mais efeitos gastando +2 PE por efeito adicional.\n- Amplo. O ataque pode atingir um alvo adicional em seu alcance e adjacente ao original (use o mesmo teste de ataque para ambos).\n- Destruidor. Aumenta o multiplicador de crítico da arma em +1.",
      },
      {
        nex: 65,
        nome: "Técnica Sublime",
        desc: "Você adiciona os seguintes efeitos à lista de sua Técnica Secreta:\n- Letal. Aumenta a margem de ameaça em +2. Você pode escolher este efeito duas vezes para aumentar a margem de ameaça em +5.\n- Perfurante. Ignora até 5 pontos de resistência a dano de qualquer tipo do alvo.",
      },
      {
        nex: 99,
        nome: "Máquina de Matar",
        desc: "A categoria da arma favorita passa a ser reduzida em III, ela recebe +2 na margem de ameaça e seu dano aumenta em um dado do mesmo tipo.",
      },
    ],
    "Comandante de Campo": [
      {
        nex: 10,
        nome: "Inspirar Confiança",
        desc: "Sua liderança inspira seus aliados. Você pode gastar uma reação e 2 PE para fazer um aliado em alcance curto rolar novamente um teste recém realizado.",
      },
      {
        nex: 40,
        nome: "Estrategista",
        desc: "Você pode direcionar aliados em alcance curto. Gaste uma ação padrão e 1 PE por aliado que quiser direcionar (limitado pelo seu Intelecto). No próximo turno dos aliados afetados, eles ganham uma ação de movimento adicional.",
      },
      {
        nex: 65,
        nome: "Brecha na Guarda",
        desc: "Uma vez por rodada, quando um aliado causar dano em um inimigo que esteja em seu alcance curto, você pode gastar uma reação e 2 PE para que você ou outro aliado em alcance curto faça um ataque adicional contra o mesmo inimigo. Além disso, o alcance de inspirar confiança e estrategista aumenta para médio.",
      },
      {
        nex: 99,
        nome: "Oficial Comandante",
        desc: "Você pode gastar uma ação padrão e 5 PE para que cada aliado que você possa ver em alcance médio receba uma ação padrão adicional no próximo turno dele.",
      },
    ],
    Guerreiro: [
      {
        nex: 10,
        nome: "Técnica Letal",
        desc: "Você recebe um aumento de +2 na margem de ameaça com todos os seus ataques corpo a corpo.",
      },
      {
        nex: 40,
        nome: "Revidar",
        desc: "Sempre que bloquear um ataque, você pode gastar uma reação e 2 PE para fazer um ataque corpo a corpo no inimigo que o atacou.",
      },
      {
        nex: 65,
        nome: "Força Opressora",
        desc: "Quando acerta um ataque corpo a corpo, você pode gastar 1 PE para realizar uma manobra derrubar ou empurrar contra o alvo do ataque como ação livre. Se escolher empurrar, recebe um bônus de +5 para cada 10 pontos de dano que causou no alvo. Se escolher derrubar e vencer no teste oposto, você pode gastar 1 PE para fazer um ataque adicional contra o alvo caído.",
      },
      {
        nex: 99,
        nome: "Potência Máxima",
        desc: "Quando usa seu Ataque Especial com armas corpo a corpo, todos os bônus numéricos são dobrados. Por exemplo, se usar 5 PE para receber +5 no ataque e +15 no dano, você recebe +10 no ataque e +30 no dano.",
      },
    ],
    "Operações Especiais": [
      {
        nex: 10,
        nome: "Iniciativa Aprimorada",
        desc: "Você recebe +5 em Iniciativa e uma ação de movimento adicional na primeira rodada.",
      },
      {
        nex: 40,
        nome: "Ataque Extra",
        desc: "Uma vez por rodada, quando faz um ataque, você pode gastar 2 PE para fazer um ataque adicional.",
      },
      {
        nex: 65,
        nome: "Surto de Adrenalina",
        desc: "Uma vez por rodada, você pode gastar 5 PE para realizar uma ação padrão ou de movimento adicional.",
      },
      {
        nex: 99,
        nome: "Sempre Alerta",
        desc: "Você recebe uma ação padrão adicional no início de cada cena de combate.",
      },
    ],
    "Tropa de Choque": [
      {
        nex: 10,
        nome: "Casca Grossa",
        desc: "Você recebe +1 PV para cada 5% de NEX e, quando faz um bloqueio, soma seu Vigor na resistência a dano recebida.",
      },
      {
        nex: 40,
        nome: "Cai Dentro",
        desc: "Sempre que um oponente em alcance curto ataca um de seus aliados, você pode gastar uma reação e 1 PE para fazer com que esse oponente faça um teste de Vontade (DT Vig). Se falhar, o oponente deve atacar você em vez de seu aliado. Este poder só funciona se você puder ser efetivamente atacado e estiver no alcance do ataque (por exemplo, adjacente a um oponente atacando em corpo a corpo ou dentro do alcance de uma arma de ataque à distância). Um oponente que passe no teste de Vontade não pode ser afetado por seu poder Cai Dentro até o final da cena.",
      },
      {
        nex: 65,
        nome: "Duro de Matar",
        desc: "Ao sofrer dano não paranormal, você pode gastar uma reação e 2 PE para reduzir esse dano à metade. Em NEX 85%, você pode usar esta habilidade para reduzir dano paranormal.",
      },
      {
        nex: 99,
        nome: "Inquebrável",
        desc: "Enquanto estiver machucado, você recebe +5 na Defesa e resistência a dano 5. Enquanto estiver morrendo, em vez do normal, você não fica indefeso e ainda pode realizar ações. Você ainda segue as regras de morte normalmente.",
      },
    ],
  },
  Especialista: {
    "Atirador de Elite": [
      {
        nex: 10,
        nome: "Mira de Elite",
        desc: "Você recebe proficiência com armas de fogo que usam balas longas e soma seu Intelecto em rolagens de dano com essas armas.",
      },
      {
        nex: 40,
        nome: "Disparo Letal",
        desc: "Quando faz a ação mirar você pode gastar 1 PE para aumentar em +2 a margem de ameaça do próximo ataque que fizer até o final de seu próximo turno.",
      },
      {
        nex: 65,
        nome: "Disparo Impactante",
        desc: "Quando ataca com uma arma de fogo, você pode gastar 2 PE e, em vez de causar dano, fazer uma manobra entre derrubar, desarmar, empurrar ou quebrar.",
      },
      {
        nex: 99,
        nome: "Atirar para Matar",
        desc: "Quando faz um acerto crítico com uma arma de fogo, você causa dano máximo, sem precisar rolar dados.",
      },
    ],
    Infiltrador: [
      {
        nex: 10,
        nome: "Ataque Furtivo",
        desc: "Você sabe atingir os pontos vitais de um inimigo distraído. Uma vez por rodada, quando atinge um alvo desprevenido com um ataque corpo a corpo ou em alcance curto, ou um alvo que você esteja flanqueando, você pode gastar 1 PE para causar +1d6 pontos de dano do mesmo tipo da arma. Em NEX 40% o dano adicional aumenta para +2d6, em NEX 65% aumenta para +3d6 e em NEX 99% aumenta para +4d6.",
      },
      {
        nex: 40,
        nome: "Gatuno",
        desc: "Você recebe +5 em Atletismo e Crime e pode percorrer seu deslocamento normal quando se esconder sem penalidade (veja a perícia Furtividade).",
      },
      {
        nex: 65,
        nome: "Assassinar",
        desc: "Você pode gastar uma ação de movimento e 3 PE para analisar um alvo em alcance curto. Até o fim de seu próximo turno, seu primeiro Ataque Furtivo que causar dano a ele tem seus dados de dano extras dessa habilidade dobrados. Além disso, se sofrer dano de seu ataque, o alvo fica inconsciente ou morrendo, à sua escolha (Fortitude DT Agi evita).",
      },
      {
        nex: 99,
        nome: "Sombra Fugaz",
        desc: "Quando faz um teste de Furtividade após atacar ou fazer outra ação chamativa, você pode gastar 3 PE para não sofrer a penalidade de -3d20 no teste.",
      },
    ],
    "Médico de Campo": [
      {
        nex: 10,
        nome: "Paramédico",
        desc: "Você pode usar uma ação padrão e 2 PE para curar 2d10 pontos de vida de si mesmo ou de um aliado adjacente. Você pode curar +1d10 PV respectivamente em NEX 40%, 65% e 99%, gastando +1 PE por dado adicional de cura.",
      },
      {
        nex: 40,
        nome: "Equipe de Trauma",
        desc: "Você pode usar uma ação padrão e 2 PE para remover uma condição negativa (exceto morrendo) de um aliado adjacente.",
      },
      {
        nex: 65,
        nome: "Resgate",
        desc: "Uma vez por rodada, se estiver em alcance curto de um aliado machucado ou morrendo, você pode se aproximar do aliado com uma ação livre (desde que seja capaz de fazê-lo usando seu deslocamento normal). Além disso, sempre que curar PV ou remover condições do aliado, você e o aliado recebem +5 na Defesa até o início de seu próximo turno. Por fim, para você, o total de espaços ocupados por carregar um personagem é reduzido pela metade.",
      },
      {
        nex: 99,
        nome: "Reanimação",
        desc: "Uma vez por cena, você pode gastar uma ação completa e 10 PE para trazer de volta à vida um personagem que tenha morrido na mesma cena (exceto morte por dano massivo).",
      },
    ],
    Negociador: [
      {
        nex: 10,
        nome: "Eloquência",
        desc: "Você pode usar uma ação completa e 1 PE por alvo em alcance curto para afetar outras pessoas com sua fala. Faça um teste de Diplomacia, Enganação ou Intimidação contra a Vontade dos alvos. Se você vencer, os alvos ficam fascinados enquanto você se concentrar (uma ação padrão por rodada). Um alvo hostil ou que esteja envolvido em combate recebe +5 em seu teste de resistência e tem direito a um novo teste por rodada, sempre que você se concentrar. Uma pessoa que passar no teste fica imune a este efeito por um dia.",
      },
      {
        nex: 40,
        nome: "Discurso Motivador",
        desc: "Você pode gastar uma ação padrão e 4 PE para inspirar seus aliados com suas palavras. Você e todos os seus aliados em alcance curto ganham +1d20 em testes de perícia até o fim da cena. A partir de NEX 65%, você pode gastar 8 PE para fornecer um bônus total de +2d20.",
      },
      {
        nex: 65,
        nome: "Eu Conheço um Cara",
        desc: "Uma vez por missão, você pode ativar sua rede de contatos para pedir um favor, como por exemplo trocar todo o equipamento do seu grupo (como se tivesse uma segunda fase de preparação de missão), conseguir um local de descanso ou mesmo ser resgatado de uma cena. O mestre tem a palavra final de quando é possível usar essa habilidade e quais favores podem ser obtidos.",
      },
      {
        nex: 99,
        nome: "Truque de Mestre",
        desc: "Acostumado a uma vida de fingimento e manipulação, você pode gastar 5 PE para simular o efeito de qualquer habilidade que você tenha visto um de seus aliados usar durante a cena. Você ignora os pré-requisitos da habilidade, mas ainda precisa pagar todos os seus custos, incluindo ações, PE e materiais, e ela usa os seus parâmetros de jogo, como se você estivesse usando a habilidade em questão.",
      },
    ],
    Técnico: [
      {
        nex: 10,
        nome: "Inventário Otimizado",
        desc: "Você soma seu Intelecto à sua Força para calcular sua capacidade de carga. Por exemplo, se você tem Força 1 e Intelecto 3, seu inventário tem 20 espaços.",
      },
      {
        nex: 40,
        nome: "Remendão",
        desc: "Você pode gastar uma ação completa e 1 PE para remover a condição quebrado de um equipamento adjacente até o final da cena. Além disso, qualquer equipamento geral tem sua categoria reduzida em I para você.",
      },
      {
        nex: 65,
        nome: "Improvisar",
        desc: "Você pode improvisar equipamentos com materiais ao seu redor. Escolha um equipamento geral e gaste uma ação completa e 2 PE, mais 2 PE por categoria do item escolhido. Você cria uma versão funcional do equipamento, que segue suas regras de espaço e categoria como normal. Ao final da cena, seu equipamento improvisado se torna inútil.",
      },
      {
        nex: 99,
        nome: "Preparado para Tudo",
        desc: "Você sempre tem o que precisa para qualquer situação. Sempre que precisar de um item qualquer (exceto armas), pode gastar uma ação de movimento e 3 PE por categoria do item para lembrar que colocou ele no fundo da bolsa! Depois de encontrado, o item segue normalmente as regras de inventário.",
      },
    ],
  },
  Ocultista: {
    Conduíte: [
      {
        nex: 10,
        nome: "Ampliar Ritual",
        desc: "Quando lança um ritual, você pode gastar +2 PE para aumentar seu alcance em um passo (de curto para médio, de médio para longo ou de longo para extremo) ou dobrar sua área de efeito.",
      },
      {
        nex: 40,
        nome: "Acelerar Ritual",
        desc: "Uma vez por rodada, você pode aumentar o custo de um ritual em 4 PE para conjurá-lo como uma ação livre.",
      },
      {
        nex: 65,
        nome: "Anular Ritual",
        desc: "Quando for alvo de um ritual, você pode gastar uma quantidade de PE igual ao custo pago por esse ritual e fazer um teste oposto de Ocultismo contra o conjurador. Se vencer, você anula o ritual, cancelando todos os seus efeitos.",
      },
      {
        nex: 99,
        nome: "Canalizar o Medo",
        desc: "Você aprende o ritual Canalizar o Medo.",
      },
    ],
    Flagelador: [
      {
        nex: 10,
        nome: "Poder do Flagelo",
        desc: "Ao conjurar um ritual, você pode gastar seus próprios pontos de vida para pagar o custo em pontos de esforço, à taxa de 2 PV por PE pago. Pontos de vida gastos dessa forma só podem ser recuperados com descanso.",
      },
      {
        nex: 40,
        nome: "Abraçar a Dor",
        desc: "Sempre que sofrer dano não paranormal, você pode gastar uma reação e 2 PE para reduzir esse dano à metade.",
      },
      {
        nex: 65,
        nome: "Absorver Agonia",
        desc: "Sempre que reduz um ou mais inimigos a 0 PV com um ritual, você recebe uma quantidade de PE temporários igual ao círculo do ritual utilizado. Por exemplo, se ativar esse poder com um ritual de 2º círculo, receberá 2 PE.",
      },
      {
        nex: 99,
        nome: "Medo Tangível",
        desc: "Você aprende o ritual Medo Tangível.",
      },
    ],
    Graduado: [
      {
        nex: 10,
        nome: "Saber Ampliado",
        desc: "Você aprende um ritual de 1º círculo. Toda vez que ganha acesso a um novo círculo, aprende um ritual adicional daquele círculo. Esses rituais não contam no seu limite de rituais.",
      },
      {
        nex: 40,
        nome: "Grimório Ritualístico",
        desc: "Você cria um grimório especial, que armazena rituais que sua mente não seria capaz de guardar. Você aprende uma quantidade de rituais de 1º ou 2º círculos igual ao seu Intelecto. Quando ganha acesso a um novo círculo, pode incluir um novo ritual desse círculo em seu grimório. Esses rituais não contam em seu limite de rituais conhecidos. Para conjurar um ritual armazenado em seu grimório, você precisa antes empunhar o grimório e gastar uma ação completa o folheando para relembrar o ritual. O grimório ocupa 1 espaço em seu inventário. Se perdê-lo, você pode replicá-lo com duas ações de interlúdio.",
      },
      {
        nex: 65,
        nome: "Rituais Eficientes",
        desc: "A DT para resistir a todos os seus rituais aumenta em +5.",
      },
      {
        nex: 99,
        nome: "Conhecendo o Medo",
        desc: "Você aprende o ritual Conhecendo o Medo.",
      },
    ],
    Intuitivo: [
      {
        nex: 10,
        nome: "Mente Sã",
        desc: "Você compreende melhor as entidades do Outro Lado, e passa a ser menos abalado por seus efeitos. Você recebe resistência paranormal +5 (+5 em testes de resistência contra efeitos paranormais).",
      },
      {
        nex: 40,
        nome: "Presença Poderosa",
        desc: "Sua resiliência mental faz com que você possa extrair mais do Outro Lado. Você adiciona sua Presença ao seu limite de PE por turno, mas apenas para conjurar rituais (não para DT).",
      },
      {
        nex: 65,
        nome: "Inabalável",
        desc: "Você recebe resistência a dano mental e paranormal 10. Além disso, quando é alvo de um efeito paranormal que permite um teste de Vontade para reduzir o dano à metade, você não sofre dano algum se passar.",
      },
      {
        nex: 99,
        nome: "Presença do Medo",
        desc: "Você aprende o ritual Presença do Medo.",
      },
    ],
    "Lâmina Paranormal": [
      {
        nex: 10,
        nome: "Lâmina Maldita",
        desc: "Você aprende o ritual Amaldiçoar Arma. Se já o conhece, pode gastar +1 PE quando o lança para reduzir seu tempo de conjuração para movimento. Além disso, quando conjura esse ritual, você pode usar Ocultismo, em vez de Luta ou Pontaria, para testes de ataque com a arma amaldiçoada.",
      },
      {
        nex: 40,
        nome: "Gladiador Paranormal",
        desc: "Sempre que acerta um ataque corpo a corpo em um inimigo, você recebe 2 PE temporários. Você pode ganhar um máximo de PE temporários por cena igual ao seu limite de PE. PE temporários desaparecem no final da cena.",
      },
      {
        nex: 65,
        nome: "Conjuração Marcial",
        desc: "Uma vez por rodada, quando você lança um ritual com execução de uma ação padrão, pode gastar 2 PE para fazer um ataque corpo a corpo como uma ação livre.",
      },
      {
        nex: 99,
        nome: "Lâmina do Medo",
        desc: "Você aprende o ritual Lâmina do Medo.",
      },
    ],
  },
};

export const classBaseAbilities = {
  Combatente: [
    {
      nex: 5,
      nome: "Ataque Especial",
      tipo: "classe",
      desc: "Quando faz um ataque, você pode gastar 2 PE para receber +5 no teste de ataque ou na rolagem de dano. Conforme avança de NEX, você pode gastar +1 PE para receber mais bônus de +5 (veja a Tabela 1.3). Você pode aplicar cada bônus de +5 em ataque ou dano. Por exemplo, em NEX 55%, você pode gastar 4 PE para receber +5 no teste de ataque e +10 na rolagem de dano.",
    },
    {
      nex: 25,
      nome: "Ataque Especial",
      tipo: "classe",
      desc: "Você pode gastar 3 PE para receber um bônus total de +10 no ataque ou no dano.",
    },
    {
      nex: 55,
      nome: "Ataque Especial",
      tipo: "classe",
      desc: "Você pode gastar 4 PE para receber um bônus total de +15 no ataque ou no dano.",
    },
    {
      nex: 85,
      nome: "Ataque Especial",
      tipo: "classe",
      desc: "Você pode gastar 5 PE para receber um bônus total de +20 no ataque ou no dano.",
    },
    {
      nex: 20,
      nome: "Aumento de Atributo",
      tipo: "progressão",
      desc: "Aumente um atributo em +1.",
    },
    {
      nex: 35,
      nome: "Grau de Treinamento",
      tipo: "progressão",
      desc: "Aumente o grau de treinamento de 3 + Int perícias.",
    },
    {
      nex: 50,
      nome: "Versatilidade",
      tipo: "progressão",
      desc: "Escolha versatilidade.",
    },
    {
      nex: 50,
      nome: "Aumento de Atributo",
      tipo: "progressão",
      desc: "Aumente um atributo em +1.",
    },
    {
      nex: 70,
      nome: "Grau de Treinamento",
      tipo: "progressão",
      desc: "Aumente novamente o grau de treinamento de 3 + Int perícias.",
    },
    {
      nex: 80,
      nome: "Aumento de Atributo",
      tipo: "progressão",
      desc: "Aumente um atributo em +1.",
    },
    {
      nex: 95,
      nome: "Aumento de Atributo",
      tipo: "progressão",
      desc: "Aumente um atributo em +1.",
    },
  ],

  Especialista: [
    {
      nex: 5,
      nome: "Eclético",
      tipo: "classe",
      desc: "Quando faz um teste de uma perícia, você pode gastar 2 PE para receber os benefícios de ser treinado nesta perícia.",
    },
    {
      nex: 5,
      nome: "Perito",
      tipo: "classe",
      desc: "Escolha duas perícias nas quais você é treinado (exceto Luta e Pontaria). Quando faz um teste de uma dessas perícias, você pode gastar 2 PE para somar +1d6 no resultado do teste. Conforme avança de NEX, você pode gastar +1 PE para aumentar o dado de bônus (veja a Tabela 1.4). Por exemplo, em NEX 55%, pode gastar 4 PE para receber +1d10 no teste.",
    },
    {
      nex: 25,
      nome: "Perito",
      tipo: "classe",
      desc: "Você pode gastar 3 PE para somar +1d8 em testes de perícia.",
    },
    {
      nex: 55,
      nome: "Perito",
      tipo: "classe",
      desc: "Você pode gastar 4 PE para somar +1d10 em testes de perícia.",
    },
    {
      nex: 85,
      nome: "Perito",
      tipo: "classe",
      desc: "Você pode gastar 5 PE para somar +1d12 em testes de perícia.",
    },
    {
      nex: 20,
      nome: "Aumento de Atributo",
      tipo: "progressão",
      desc: "Aumente um atributo em +1.",
    },
    {
      nex: 35,
      nome: "Grau de Treinamento",
      tipo: "progressão",
      desc: "Aumente o grau de treinamento de 3 + Int perícias.",
    },
    {
      nex: 50,
      nome: "Versatilidade",
      tipo: "progressão",
      desc: "Escolha versatilidade.",
    },
    {
      nex: 50,
      nome: "Aumento de Atributo",
      tipo: "progressão",
      desc: "Aumente um atributo em +1.",
    },
    {
      nex: 70,
      nome: "Grau de Treinamento",
      tipo: "progressão",
      desc: "Aumente novamente o grau de treinamento de 3 + Int perícias.",
    },
    {
      nex: 80,
      nome: "Aumento de Atributo",
      tipo: "progressão",
      desc: "Aumente um atributo em +1.",
    },
    {
      nex: 95,
      nome: "Aumento de Atributo",
      tipo: "progressão",
      desc: "Aumente um atributo em +1.",
    },
  ],

  Ocultista: [
    {
      nex: 5,
      nome: "Escolhido pelo Outro Lado",
      tipo: "classe",
      desc: "Você teve uma experiência paranormal e foi marcado pelo Outro Lado, absorvendo o conhecimento e poder necessários para realizar rituais. Você pode lançar rituais de 1º círculo. À medida que aumenta seu NEX, pode lançar rituais de círculos maiores (2º círculo em NEX 25%, 3º círculo em NEX 55% e 4º círculo em NEX 85%). Você começa com três rituais de 1º círculo. Sempre que avança de NEX, aprende um ritual de qualquer círculo que possa lançar. Esses rituais não contam no seu limite de rituais conhecidos.",
    },
    {
      nex: 25,
      nome: "Escolhido pelo Outro Lado",
      tipo: "classe",
      desc: "Acesso aos rituais de 2º círculo.",
    },
    {
      nex: 55,
      nome: "Escolhido pelo Outro Lado",
      tipo: "classe",
      desc: "Acesso aos rituais de 3º círculo.",
    },
    {
      nex: 85,
      nome: "Escolhido pelo Outro Lado",
      tipo: "classe",
      desc: "Acesso aos rituais de 4º círculo.",
    },
    {
      nex: 20,
      nome: "Aumento de Atributo",
      tipo: "progressão",
      desc: "Aumente um atributo em +1.",
    },
    {
      nex: 35,
      nome: "Grau de Treinamento",
      tipo: "progressão",
      desc: "Aumente o grau de treinamento de 3 + Int perícias.",
    },
    {
      nex: 50,
      nome: "Versatilidade",
      tipo: "progressão",
      desc: "Escolha versatilidade.",
    },
    {
      nex: 50,
      nome: "Aumento de Atributo",
      tipo: "progressão",
      desc: "Aumente um atributo em +1.",
    },
    {
      nex: 70,
      nome: "Grau de Treinamento",
      tipo: "progressão",
      desc: "Aumente novamente o grau de treinamento de 3 + Int perícias.",
    },
    {
      nex: 80,
      nome: "Aumento de Atributo",
      tipo: "progressão",
      desc: "Aumente um atributo em +1.",
    },
    {
      nex: 95,
      nome: "Aumento de Atributo",
      tipo: "progressão",
      desc: "Aumente um atributo em +1.",
    },
  ],
};

export const classPowers = {
  Combatente: [
    {
      nome: "Armamento Pesado",
      tipo: "classe",
      desc: "Você recebe proficiência com armas pesadas. Pré-requisito: For 2.",
    },
    {
      nome: "Artista Marcial",
      tipo: "classe",
      desc: "Seus ataques desarmados causam 1d6 pontos de dano, podem causar dano letal e se tornam ágeis (veja p. 59). Em NEX 35%, o dano aumenta para 1d8 e, em NEX 70%, para 1d10.",
    },
    {
      nome: "Ataque de Oportunidade",
      tipo: "classe",
      desc: "Sempre que um ser sair voluntariamente de um espaço adjacente ao seu, você pode gastar uma reação e 1 PE para fazer um ataque corpo a corpo contra ele.",
    },
    {
      nome: "Combater com Duas Armas",
      tipo: "classe",
      desc: "Se estiver empunhando duas armas (e pelo menos uma for leve) e fizer a ação agredir, você pode fazer dois ataques, um com cada arma. Se fizer isso, sofre -1d20 em todos os testes de ataque até o seu próximo turno. Pré-requisitos: Agi 3, treinado em Luta ou Pontaria.",
    },
    {
      nome: "Combate Defensivo",
      tipo: "classe",
      desc: "Quando usa a ação agredir, você pode combater defensivamente. Se fizer isso, até seu próximo turno, sofre -1d20 em todos os testes de ataque, mas recebe +5 na Defesa. Pré-requisito: Int 2.",
    },
    {
      nome: "Golpe Demolidor",
      tipo: "classe",
      desc: "Quando usa a manobra quebrar ou ataca um objeto, você pode gastar 1 PE para causar dois dados de dano extra do mesmo tipo de sua arma. Pré-requisitos: For 2, treinado em Luta.",
    },
    {
      nome: "Golpe Pesado",
      tipo: "classe",
      desc: "Enquanto estiver empunhando uma arma corpo a corpo, o dano dela aumenta em mais um dado do mesmo tipo.",
    },
    {
      nome: "Incansável",
      tipo: "classe",
      desc: "Uma vez por cena, você pode gastar 2 PE para fazer uma ação de investigação adicional, mas deve usar Força ou Agilidade como atributo-base do teste.",
    },
    {
      nome: "Presteza Atlética",
      tipo: "classe",
      desc: "Quando faz um teste de facilitar a investigação, você pode gastar 1 PE para usar Força ou Agilidade no lugar do atributo-base da perícia. Se passar no teste, o próximo aliado que usar seu bônus também recebe +1d20 no teste.",
    },
    {
      nome: "Proteção Pesada",
      tipo: "classe",
      desc: "Você recebe proficiência com Proteções Pesadas. Pré-requisito: NEX 30%.",
    },
    {
      nome: "Reflexos Defensivos",
      tipo: "classe",
      desc: "Você recebe +2 em Defesa e em testes de resistência. Pré-requisitos: Agi 2.",
    },
    {
      nome: "Saque Rápido",
      tipo: "classe",
      desc: "Você pode sacar ou guardar itens como uma ação livre (em vez de ação de movimento). Além disso, caso esteja usando a regra opcional de contagem de munição, uma vez por rodada pode recarregar uma arma de disparo como uma ação livre. Pré-requisito: treinado em Iniciativa.",
    },
    {
      nome: "Segurar o Gatilho",
      tipo: "classe",
      desc: "Sempre que acerta um ataque com uma arma de fogo, pode fazer outro ataque com a mesma arma contra o mesmo alvo, pagando 2 PE por cada ataque já realizado no turno. Ou seja, pode fazer o primeiro ataque extra gastando 2 PE e, se acertar, pode fazer um segundo ataque extra gastando mais 4 PE e assim por diante, até errar um ataque ou atingir o limite de seus PE por rodada. Pré-requisito: NEX 60%.",
    },
    {
      nome: "Sentido Tático",
      tipo: "classe",
      desc: "Você pode gastar uma ação de movimento e 2 PE para analisar o ambiente. Se fizer isso, recebe um bônus em Defesa e em testes de resistência igual ao seu Intelecto até o final da cena. Pré-requisitos: Int 2, treinado em Percepção e Tática.",
    },
    {
      nome: "Tanque de Guerra",
      tipo: "classe",
      desc: "Se estiver usando uma proteção pesada, a Defesa e a resistência a dano que ela fornece aumentam em +2. Pré-requisito: Proteção Pesada.",
    },
    {
      nome: "Tiro Certeiro",
      tipo: "classe",
      desc: "Se estiver usando uma arma de disparo, você soma sua Agilidade nas rolagens de dano e ignora a penalidade contra alvos envolvidos em combate corpo a corpo (mesmo se não usar a ação mirar). Pré-requisito: treinado em Pontaria.",
    },
    {
      nome: "Tiro de Cobertura",
      tipo: "classe",
      desc: "Você pode gastar uma ação padrão e 1 PE para disparar uma arma de fogo na direção de um ser no alcance da arma para forçá-lo a se proteger. Faça um teste de Pontaria contra a Vontade do alvo. Se vencer, até o início do seu próximo turno o alvo não pode sair do lugar onde está e sofre –5 em testes de ataque. A critério do mestre, o alvo recebe +5 no teste de Vontade se estiver em um lugar extremamente perigoso, como uma casa em chamas ou um barco afundando. Este é um efeito de medo.",
    },
    {
      nome: "Transcender",
      tipo: "transcender",
      desc: "Escolha um poder paranormal (veja a página 114). Você recebe o poder escolhido, mas não ganha Sanidade neste aumento de NEX. Você pode escolher este poder várias vezes.",
    },
    {
      nome: "Treinamento em Perícia",
      tipo: "classe",
      desc: "Escolha duas perícias. Você se torna treinado nessas perícias. A partir de NEX 35%, você pode escolher perícias nas quais já é treinado para se tornar veterano. A partir de NEX 70%, pode escolher perícias nas quais já é veterano para se tornar expert. Você pode escolher este poder várias vezes.",
    },
  ],

  Especialista: [
    {
      nome: "Artista Marcial",
      tipo: "classe",
      desc: "Seus ataques desarmados causam 1d6 pontos de dano, podem causar dano letal e se tornam ágeis (veja p. 59). Em NEX 35%, o dano aumenta para 1d8 e, em NEX 70%, para 1d10.",
    },
    {
      nome: "Balística Avançada",
      tipo: "classe",
      desc: "Você recebe proficiência com armas táticas de fogo e +2 em rolagens de dano com armas de fogo.",
    },
    {
      nome: "Conhecimento Aplicado",
      tipo: "classe",
      desc: "Quando faz um teste de perícia (exceto Luta e Pontaria), você pode gastar 2 PE para mudar o atributo-base da perícia para Int. Pré-requisito: Int 2.",
    },
    {
      nome: "Hacker",
      tipo: "classe",
      desc: "Você recebe +5 em testes de Tecnologia para invadir sistemas e diminui o tempo necessário para hackear qualquer sistema para uma ação completa. Pré-requisito: treinado em Tecnologia.",
    },
    {
      nome: "Mãos Rápidas",
      tipo: "classe",
      desc: "Ao fazer um teste de Crime, você pode pagar 1 PE para fazê-lo como uma ação livre. Pré-requisitos: Agi 3, treinado em Crime.",
    },
    {
      nome: "Mochila de Utilidades",
      tipo: "classe",
      desc: "Um item a sua escolha (exceto armas) conta como uma categoria abaixo e ocupa 1 espaço a menos.",
    },
    {
      nome: "Movimento Tático",
      tipo: "classe",
      desc: "Você pode gastar 1 PE para ignorar a penalidade em deslocamento por terreno difícil e por escalar até o final do turno. Pré-requisito: treinado em Atletismo.",
    },
    {
      nome: "Na Trilha Certa",
      tipo: "classe",
      desc: "Sempre que tiver sucesso em um teste para procurar pistas, você pode gastar 1 PE para receber +1d20 no próximo teste. Os custos e os bônus são cumulativos (se passar num segundo teste, pode pagar 2 PE para receber um total de +2d20 no próximo teste, e assim por diante).",
    },
    {
      nome: "Nerd",
      tipo: "classe",
      desc: "Você é um repositório de conhecimento útil (e inútil). Uma vez por cena, pode gastar 2 PE para fazer um teste de Atualidades (DT 20). Se passar, recebe uma informação útil para essa cena (se for uma investigação, uma dica para uma pista; se for um combate, uma fraqueza de um inimigo, e assim por diante). A fonte da informação pode ser desde um livro antigo que você leu na biblioteca até um episódio de sua série de ficção favorita.",
    },
    {
      nome: "Ninja Urbano",
      tipo: "classe",
      desc: "Você recebe proficiência com armas táticas de ataque corpo a corpo e de disparo (exceto de fogo) e +2 em rolagens de dano com armas de corpo a corpo e de disparo.",
    },
    {
      nome: "Pensamento Ágil",
      tipo: "classe",
      desc: "Uma vez por rodada, durante uma cena de investigação, você pode gastar 2 PE para fazer uma ação de procurar pistas adicional.",
    },
    {
      nome: "Perito em Explosivos",
      tipo: "classe",
      desc: "Você soma seu Intelecto na DT para resistir aos seus explosivos e pode excluir dos efeitos da explosão um número de alvos igual ao seu valor de Intelecto.",
    },
    {
      nome: "Primeira Impressão",
      tipo: "classe",
      desc: "Você recebe +2d20 no primeiro teste de Diplomacia, Enganação, Intimidação ou Intuição que fizer em uma cena.",
    },
    {
      nome: "Transcender",
      tipo: "transcender",
      desc: "Escolha um poder paranormal (veja a página 114). Você recebe o poder escolhido, mas não ganha Sanidade neste aumento de NEX. Você pode escolher este poder várias vezes.",
    },
    {
      nome: "Treinamento em Perícia",
      tipo: "classe",
      desc: "Escolha duas perícias. Você se torna treinado nessas perícias. A partir de NEX 35%, você pode escolher perícias nas quais já é treinado para se tornar veterano. A partir de NEX 70%, pode escolher perícias nas quais já é veterano para se tornar expert. Você pode escolher este poder várias vezes.",
    },
  ],

  Ocultista: [
    {
      nome: "Camuflar Ocultismo",
      tipo: "classe",
      desc: "Você pode gastar uma ação livre para esconder símbolos e sigilos que estejam desenhados ou gravados em objetos ou em sua pele, tornando-os invisíveis para outras pessoas além de você mesmo. Além disso, quando lança um ritual, pode gastar +2 PE para lançá-lo sem usar componentes ritualísticos e sem gesticular (o que permite conjurar um ritual com as mãos presas), usando apenas concentração. Outros seres só perceberão que você lançou um ritual se passarem num teste de Ocultismo (DT 25).",
    },
    {
      nome: "Criar Selo",
      tipo: "classe",
      desc: "Você sabe fabricar selos paranormais de rituais que conheça (veja a página 151). Fabricar um selo gasta uma ação de interlúdio e um número de PE iguais ao custo de conjurar o ritual. Você pode ter um número máximo de selos criados ao mesmo tempo igual à sua Presença.",
    },
    {
      nome: "Envolto em Mistério",
      tipo: "classe",
      desc: "Sua aparência e postura assombrosas o permitem manipular e assustar pessoas ignorantes ou supersticiosas. O mestre define o que exatamente você pode fazer e quem se encaixa nessa descrição. Como regra geral, você recebe +5 em Enganação e Intimidação contra pessoas não treinadas em Ocultismo.",
    },
    {
      nome: "Especialista em Elemento",
      tipo: "classe",
      desc: "Escolha um elemento. A DT para resistir aos seus rituais desse elemento aumenta em +2.",
    },
    {
      nome: "Ferramentas Paranormais",
      tipo: "classe",
      desc: "Você reduz a categoria de um item paranormal em I e pode ativar itens paranormais sem pagar seu custo em PE.",
    },
    {
      nome: "Fluxo de Poder",
      tipo: "classe",
      desc: "Você pode manter dois efeitos sustentados de rituais ativos ao mesmo tempo com apenas uma ação livre, pagando o custo de cada efeito separadamente. Pré-requisito: NEX 60%.",
    },
    {
      nome: "Guiado pelo Paranormal",
      tipo: "classe",
      desc: "Uma vez por cena, você pode gastar 2 PE para fazer uma ação de investigação adicional.",
    },
    {
      nome: "Identificação Paranormal",
      tipo: "classe",
      desc: "Você recebe +10 em testes de Ocultismo para identificar criaturas, objetos ou rituais.",
    },
    {
      nome: "Improvisar Componentes",
      tipo: "classe",
      desc: "Uma vez por cena, você pode gastar uma ação completa para fazer um teste de Investigação (DT 15). Se passar, encontra objetos que podem servir como componentes ritualísticos de um elemento à sua escolha. O mestre define se é possível usar esse poder na cena atual.",
    },
    {
      nome: "Intuição Paranormal",
      tipo: "classe",
      desc: "Sempre que usa a ação facilitar investigação, você soma seu Intelecto ou Presença no teste (à sua escolha).",
    },
    {
      nome: "Mestre em Elemento",
      tipo: "classe",
      desc: "Escolha um elemento. O custo para lançar rituais desse elemento diminui em –1 PE. Pré-requisitos: Especialista em Elemento no elemento escolhido, NEX 45%.",
    },
    {
      nome: "Ritual Potente",
      tipo: "classe",
      desc: "Você soma seu Intelecto nas rolagens de dano ou nos efeitos de cura de seus rituais. Pré-requisito: Int 2.",
    },
    {
      nome: "Ritual Predileto",
      tipo: "classe",
      desc: "Escolha um ritual que você conhece. Você reduz em –1 PE o custo do ritual. Essa redução se acumula com reduções fornecidas por outras fontes.",
    },
    {
      nome: "Tatuagem Ritualística",
      tipo: "classe",
      desc: "Símbolos marcados em sua pele reduzem em –1 PE o custo de rituais de alcance pessoal que têm você como alvo.",
    },
    {
      nome: "Transcender",
      tipo: "transcender",
      desc: "Escolha um poder paranormal (veja a página 114). Você recebe o poder escolhido, mas não ganha Sanidade neste aumento de NEX. Você pode escolher este poder várias vezes.",
    },
    {
      nome: "Treinamento em Perícia",
      tipo: "classe",
      desc: "Escolha duas perícias. Você se torna treinado nessas perícias. A partir de NEX 35%, você pode escolher perícias nas quais já é treinado para se tornar veterano. A partir de NEX 70%, pode escolher perícias nas quais já é veterano para se tornar expert. Você pode escolher este poder várias vezes.",
    },
  ],
};

export const paranormalPowers = [
  {
    nome: "Aprender Ritual",
    elemento: "Geral",
    desc: "Através de uma conexão com as memórias de ocultistas do passado e os segredos das entidades, você aprende e pode conjurar um ritual de 1º círculo à sua escolha. Além disso, você pode substituir um ritual que já conhece por outro. A partir de 45% de NEX, quando escolhe este poder, você aprende um ritual de até 2º círculo e, a partir de 75% de NEX, aprende um ritual de até 3º círculo. Você pode escolher esse poder quantas vezes quiser, mas está sujeito ao limite de rituais conhecidos. Este poder conta como um poder do elemento do ritual escolhido.",
  },
  {
    nome: "Resistir a Elemento", // Ajustado para ser mais claro na interface
    elemento: "Geral",
    desc: "Escolha entre Conhecimento, Energia, Morte ou Sangue. Você recebe resistência 10 contra esse elemento. Este poder conta como um poder do elemento escolhido. Afinidade: aumenta a resistência para 20.",
  },
  {
    nome: "Expansão de Conhecimento",
    elemento: "Conhecimento",
    desc: "Você se conecta com o Conhecimento do Outro Lado, rompendo os limites de sua compreensão. Você aprende um poder de classe que não pertença à sua classe (caso o poder possua pré-requisitos, você precisa preenchê-los). Pré-requisito: Conhecimento 1. Afinidade: você aprende um segundo poder de classe que não pertença à sua classe.",
  },
  {
    nome: "Percepção Paranormal",
    elemento: "Conhecimento",
    desc: "O Conhecimento sussurra em sua mente. Em cenas de investigação, sempre que fizer um teste para procurar pistas, você pode rolar novamente um dado com resultado menor que 10. Você deve aceitar a segunda rolagem, mesmo que seja menor que a primeira. Afinidade: você pode rolar novamente até dois dados com resultado menor que 10.",
  },
  {
    nome: "Precognição",
    elemento: "Conhecimento",
    desc: "Você possui um “sexto sentido” que o avisa do perigo antes que ele aconteça. Você recebe +2 em Defesa e em testes de resistência. Pré-requisito: Conhecimento 1. Afinidade: você fica imune à condição desprevenido.",
  },
  {
    nome: "Sensitivo",
    elemento: "Conhecimento",
    desc: "Você consegue sentir as emoções e intenções de outros seres, como medo, raiva ou malícia, recebendo +5 em testes de Diplomacia, Intimidação e Intuição. Afinidade: quando você faz um teste oposto usando uma dessas perícias, o oponente sofre -1d20.",
  },
  {
    nome: "Visão do Oculto",
    elemento: "Conhecimento",
    desc: "Você não enxerga mais pelos olhos, mas sim pela percepção do Conhecimento em sua mente. Você recebe +5 em testes de Percepção e enxerga no escuro. Afinidade: você ignora camuflagem.",
  },
  {
    nome: "Afortunado",
    elemento: "Energia",
    desc: "A Energia considera resultados medíocres entediantes. Uma vez por rolagem, você pode rolar novamente um resultado 1 em qualquer dado que não seja d20. Afinidade: além disso, uma vez por teste, você pode rolar novamente um resultado 1 em d20.",
  },
  {
    nome: "Campo Protetor",
    elemento: "Energia",
    desc: "Você consegue gerar um campo de Energia que o protege de perigos. Quando usa a ação esquiva, você pode gastar 1 PE para receber +5 em Defesa. Pré-requisito: Energia 1. Afinidade: quando usa este poder, você também recebe +5 em Reflexo e, até o início de seu próximo turno, se passar em um teste de Reflexo que reduziria o dano à metade, em vez disso não sofre nenhum dano.",
  },
  {
    nome: "Causalidade Fortuita",
    elemento: "Energia",
    desc: "A Energia o conduz rumo a descobertas. Em cenas de investigação, a DT para procurar pistas diminui em –5 para você até você encontrar uma pista. Afinidade: a DT para procurar pistas sempre diminui em –5 para você.",
  },
  {
    nome: "Golpe de Sorte",
    elemento: "Energia",
    desc: "Seus ataques recebem +1 na margem de ameaça. Pré-requisito: Energia 1. Afinidade: seus ataques recebem +1 no multiplicador de crítico.",
  },
  {
    nome: "Manipular Entropia",
    elemento: "Energia",
    desc: "Nada diverte mais a Energia do que a possibilidade de um desastre ainda maior. Quando outro ser em alcance curto faz um teste de perícia, você pode gastar 2 PE para fazê-lo rolar novamente um dos dados desse teste. Pré-requisito: Energia 1. Afinidade: o alvo rola novamente todos os dados que você escolher.",
  },
  {
    nome: "Encarar a Morte",
    elemento: "Morte",
    desc: "Sua conexão com a Morte faz com que você não hesite em situações de perigo. Durante cenas de ação, seu limite de gasto de PE aumenta em +1 (isso não afeta a DT de seus efeitos). Afinidade: durante cenas de ação, seu limite de gasto de PE aumenta em +2 (para um total de +3).",
  },
  {
    nome: "Escapar da Morte",
    elemento: "Morte",
    desc: "A Morte tem um interesse especial em sua caminhada. Uma vez por cena, quando receber dano que o deixaria com 0 PV, você fica com 1 PV. Não funciona em caso de dano massivo. Pré-requisito: Morte 1. Afinidade: em vez do normal, você evita completamente o dano. Em caso de dano massivo, você fica com 1 PV.",
  },
  {
    nome: "Potencial Aprimorado",
    elemento: "Morte",
    desc: "A Morte lhe concede potencial latente de momentos roubados de outro lugar. Você recebe +1 ponto de esforço por NEX. Quando sobe de NEX, os PE que recebe por este poder aumentam de acordo. Por exemplo, se escolher este poder em NEX 30%, recebe 6 PE. Quando subir para NEX 35%, recebe +1 PE adicional, e assim por diante. Afinidade: você recebe +1 PE adicional por NEX (para um total de +2 PE por NEX).",
  },
  {
    nome: "Potencial Reaproveitado",
    elemento: "Morte",
    desc: "Você absorve os momentos desperdiçados de outros seres. Uma vez por rodada, quando passa num teste de resistência, você ganha 2 PE temporários cumulativos. Os pontos desaparecem no final da cena. Afinidade: você ganha 3 PE temporários, em vez de 2.",
  },
  {
    nome: "Surto Temporal",
    elemento: "Morte",
    desc: "A sua percepção temporal se torna distorcida e espiralizada, fazendo com que a noção de passagem do tempo nunca mais seja a mesma para você. Uma vez por cena, durante seu turno, você pode gastar 3 PE para realizar uma ação padrão adicional. Pré-requisito: Morte 2. Afinidade: em vez de uma vez por cena, você pode usar este poder uma vez por turno.",
  },
  {
    nome: "Anatomia Insana",
    elemento: "Sangue",
    desc: "O seu corpo é transfigurado e parece desenvolver um instinto próprio separado da sua consciência. Você tem 50% de chance (resultado par em 1d4) de ignorar o dano adicional de um acerto crítico ou ataque furtivo. Pré-requisito: Sangue 2. Afinidade: você é imune aos efeitos de acertos críticos e ataques furtivos.",
  },
  {
    nome: "Arma de Sangue",
    elemento: "Sangue",
    desc: "O Sangue devora parte de seu corpo e se manifesta como parte de você. Você pode gastar uma ação de movimento e 2 PE para produzir garras, chifres ou uma lâmina de sangue cristalizado que brota de seu antebraço. Qualquer que seja sua escolha, é considerada uma arma simples, corpo a corpo e leve, que você não precisa empunhar e causa 1d6 pontos de dano de Sangue. Uma vez por turno, quando você usa a ação agredir, pode gastar 1 PE para fazer um ataque adicional com essa arma. A arma dura até o final da cena, e então se desfaz numa poça de sangue coagulado. Afinidade: a arma se torna parte permanente de você e causa 1d10 pontos de dano de Sangue.",
  },
  {
    nome: "Sangue de Ferro",
    elemento: "Sangue",
    desc: "O seu sangue flui de forma paranormal e agressiva, concedendo vigor não natural. Você recebe +2 pontos de vida por NEX. Quando sobe de NEX, os PV que recebe por este poder aumentam de acordo. Por exemplo, se escolher este poder em NEX 50%, recebe 20 PV. Quando subir para NEX 55%, recebe +2 PV, e assim por diante. Afinidade: você recebe +5 em Fortitude e se torna imune a venenos e doenças.",
  },
  {
    nome: "Sangue Fervente",
    elemento: "Sangue",
    desc: "A intensidade da dor desperta em você sentimentos bestiais e prazerosos que você nem imaginava que existiam. Enquanto estiver machucado, você recebe +1 em Agilidade ou Força, à sua escolha (escolha sempre que este efeito for ativado). Pré-requisito: Sangue 2. Afinidade: o bônus que você recebe em Agilidade ou Força aumenta para +2.",
  },
  {
    nome: "Sangue Vivo",
    elemento: "Sangue",
    desc: "A carnificina não pode parar, o Sangue precisa continuar fluindo. Na primeira vez que ficar machucado durante uma cena, você recebe cura acelerada 2 (veja a página 179). Esse efeito nunca cura você acima da metade dos PV máximos (ou seja, você nunca deixa de estar machucado) e termina no fim da cena ou caso você perca a condição machucado. Pré-requisito: Sangue 1. Afinidade: a cura acelerada aumenta para 5.",
  },
];

export const powerMilestones = [15, 30, 45, 60, 75, 90];
export function getPowerSlots(nex) {
  return powerMilestones.filter((value) => nex >= value).length;
}
export function getPowerUnlocks(oldNex, newNex, classe) {
  return powerMilestones
    .filter((value) => value > oldNex && value <= newNex)
    .map((value) => ({
      nome: "Poder de Classe/Paranormal",
      tipo: "poder",
      nex: value,
      desc: "Desbloqueou slot.",
    }));
}
export function getUnlocksForNexRange(oldNex, newNex, classe, trilha) {
  const b =
    classBaseAbilities[classe]?.filter(
      (h) => h.nex > oldNex && h.nex <= newNex
    ) || [];
  const t =
    trilhasData[classe][trilha]?.filter(
      (h) => h.nex > oldNex && h.nex <= newNex
    ) || [];
  const p = getPowerUnlocks(oldNex, newNex, classe);
  return [...b, ...t, ...p].sort((a, b) => a.nex - b.nex);
}

export const originsData = {
  Acadêmico: ["Ciências", "Investigação"],
  "Agente de Saúde": ["Intuição", "Medicina"],
  Amnésico: [],
  Artista: ["Artes", "Enganação"],
  Atleta: ["Acrobacia", "Atletismo"],
  Chef: ["Fortitude", "Profissão"],
  Criminoso: ["Crime", "Furtividade"],
  "Cultista Arrependido": ["Ocultismo", "Religião"],
  Desgarrado: ["Fortitude", "Sobrevivência"],
  Engenheiro: ["Profissão", "Tecnologia"],
  Executivo: ["Diplomacia", "Profissão"],
  Investigador: ["Investigação", "Percepção"],
  Lutador: ["Luta", "Reflexos"],
  Magnata: ["Diplomacia", "Pilotagem"],
  Mercenário: ["Iniciativa", "Intimidação"],
  Militar: ["Pontaria", "Tática"],
  Operário: ["Fortitude", "Profissão"],
  Policial: ["Percepção", "Pontaria"],
  Religioso: ["Religião", "Vontade"],
  "Servidor Público": ["Intuição", "Vontade"],
  "Teórico da Conspiração": ["Investigação", "Ocultismo"],
  "T.I.": ["Investigação", "Tecnologia"],
  "Trabalhador Rural": ["Adestramento", "Sobrevivência"],
  Trambiqueiro: ["Crime", "Enganação"],
  Universitário: ["Atualidades", "Investigação"],
  Vítima: ["Reflexos", "Vontade"],
};

export const originPowerName = {
  Acadêmico: "Saber é Poder",
  "Agente de Saúde": "Técnica Medicinal",
  Amnésico: "Vislumbres do Passado",
  Artista: "Magnum Opus",
  Atleta: "110%",
  Chef: "Ingrediente Secreto",
  Criminoso: "O Crime Compensa",
  "Cultista Arrependido": "Traços do Outro Lado",
  Desgarrado: "Calejado",
  Engenheiro: "Ferramenta Favorita",
  Executivo: "Processo Otimizado",
  Investigador: "Faro para Pistas",
  Lutador: "Mão Pesada",
  Magnata: "Patrocinador da Ordem",
  Mercenário: "Posição de Combate",
  Militar: "Para Bellum",
  Operário: "Ferramenta de Trabalho",
  Policial: "Patrulha",
  Religioso: "Acalentar",
  "Servidor Público": "Espírito Cívico",
  "Teórico da Conspiração": "Eu Já Sabia",
  "T.I.": "Motor de Busca",
  "Trabalhador Rural": "Desbravador",
  Trambiqueiro: "Impostor",
  Universitário: "Dedicação",
  Vítima: "Cicatrizes Psicológicas",
};

export const originPowerDesc = {
  Acadêmico:
    "Quando faz um teste usando Intelecto, você pode gastar 2 PE para receber +5 nesse teste.",
  "Agente de Saúde":
    "Sempre que cura um personagem, você adiciona seu Intelecto no total de PV curados.",
  Amnésico:
    "Uma vez por sessão, você pode fazer um teste de Intelecto (DT 10) para reconhecer pessoas ou lugares familiares. Se passar, recebe 1d4 PE temporários e, a critério do mestre, uma informação útil.",
  Artista:
    "Uma vez por missão, você pode determinar que uma pessoa envolvida em uma cena de interação o reconheça. Você recebe +5 em testes de Presença e perícias baseadas em Presença contra ela.",
  Atleta:
    "Quando faz um teste de perícia usando Força ou Agilidade (exceto Luta e Pontaria), você pode gastar 2 PE para receber +5 nesse teste.",
  Chef:
    "Em cenas de interlúdio, ao fazer a ação alimentar-se para cozinhar um prato especial, você e aliados que se alimentarem recebem o benefício de dois pratos.",
  Criminoso:
    "No final de uma missão, escolha um item encontrado nela. Na próxima missão, você pode incluir esse item no inventário sem contar no limite de itens por patente.",
  "Cultista Arrependido":
    "Você possui um poder paranormal à sua escolha. Porém, começa o jogo com metade da Sanidade normal para sua classe.",
  Desgarrado: "Você recebe +1 PV para cada 5% de NEX.",
  Engenheiro:
    "Um item à sua escolha (exceto armas) conta como uma categoria abaixo.",
  Executivo:
    "Sempre que faz um teste de perícia durante teste estendido, ou ação para revisar documentos, pode pagar 2 PE para receber +5 nesse teste.",
  Investigador:
    "Uma vez por cena, quando fizer um teste para procurar pistas, você pode gastar 1 PE para receber +5 nesse teste.",
  Lutador: "Você recebe +2 em rolagens de dano com ataques corpo a corpo.",
  Magnata: "Seu limite de crédito é sempre considerado um acima do atual.",
  Mercenário:
    "No primeiro turno de cada cena de ação, você pode gastar 2 PE para receber uma ação de movimento adicional.",
  Militar: "Você recebe +2 em rolagens de dano com armas de fogo.",
  Operário:
    "Escolha uma arma simples ou tática adequada à profissão. Você recebe +1 em ataques, dano e margem de ameaça com ela.",
  Policial: "Você recebe +2 em Defesa.",
  Religioso:
    "Você recebe +5 em testes de Religião para acalmar. Além disso, quando acalma uma pessoa, ela recupera 1d6 + Presença de Sanidade.",
  "Servidor Público":
    "Sempre que faz um teste para ajudar, você pode gastar 1 PE para aumentar o bônus concedido em +2.",
  "Teórico da Conspiração":
    "Você recebe resistência a dano mental igual ao seu Intelecto.",
  "T.I.":
    "Sempre que tiver acesso à internet, a critério do mestre, você pode gastar 2 PE para substituir um teste de perícia por um teste de Tecnologia.",
  "Trabalhador Rural":
    "Quando faz um teste de Adestramento ou Sobrevivência, você pode gastar 2 PE para receber +5. Além disso, não sofre penalidade por terreno difícil.",
  Trambiqueiro:
    "Uma vez por cena, você pode gastar 2 PE para substituir um teste de perícia qualquer por um teste de Enganação.",
  Universitário:
    "Você recebe +1 PE, e +1 PE adicional a cada NEX ímpar (15%, 25%...). Além disso, seu limite de PE por turno aumenta em 1.",
  Vítima: "Você recebe +1 de Sanidade para cada 5% de NEX.",
};

export const originDescription = {
  Acadêmico:
    "Você era um pesquisador ou professor universitário. De forma proposital ou não, seus estudos tocaram em assuntos misteriosos e chamaram a atenção da Ordo Realitas.",
  "Agente de Saúde":
    "Você era um profissional da saúde, como enfermeiro, farmacêutico, médico, psicólogo ou socorrista, treinado no atendimento e cuidado de pessoas.",
  Amnésico:
    "Você perdeu a maior parte da memória. Sua amnésia pode ser resultado de trauma paranormal ou ritual. Hoje, a Ordem é a única família que você conhece.",
  Artista:
    "Você era ator, músico, escritor, dançarino, influenciador... Seu trabalho pode ter sido inspirado por experiências paranormais e chamou atenção da Ordem.",
  Atleta:
    "Você competia em esporte individual ou coletivo. Seu desempenho e rotina podem ter cruzado com o paranormal em competições ou treinamentos.",
  Chef:
    "Você é cozinheiro amador ou profissional. Ninguém sabe exatamente como sua comida o conectou ao paranormal, mas sua presença em missão é sempre valorizada.",
  Criminoso:
    "Você viveu fora da lei, de pequenos golpes a facções criminosas. Em algum momento, trombou com algo da Ordem e foi recrutado pelos talentos que possui.",
  "Cultista Arrependido":
    "Você fez parte de um culto paranormal. Algo abriu seus olhos e agora você luta pelo lado certo, carregando marcas e desconfiança do passado.",
  Desgarrado:
    "Você não vivia de acordo com as normas da sociedade. A vida sem confortos modernos o deixou mais forte para enfrentar o impossível.",
  Engenheiro:
    "Enquanto outros discutem teoria, você coloca a mão na massa. Seu talento técnico e prático chamou a atenção da Ordem para operações de campo.",
  Executivo:
    "Você tinha carreira de escritório em empresa, banco ou corporação. Sua rotina mudou quando descobriu algo paranormal nos bastidores da organização.",
  Investigador:
    "Você era investigador do governo ou privado, como perito forense, policial federal ou detetive particular, com grande foco em resolução de mistérios.",
  Lutador:
    "Você pratica arte marcial, esporte de luta ou aprendeu briga de rua. Já quebrou ossos e transformou isso em método para sobreviver ao paranormal.",
  Magnata:
    "Você possui muito dinheiro ou patrimônio, e decidiu usar seus recursos para apoiar uma causa maior ao lado da Ordem.",
  Mercenário:
    "Você é soldado de aluguel, sozinho ou em organização militar privada. Missões de risco o levaram naturalmente a conflitos com o Outro Lado.",
  Militar:
    "Você serviu em força militar como exército ou marinha, treinando disciplina, armas de fogo e tática para cumprir missões de alto risco.",
  Operário:
    "Pedreiro, industriário, operador de máquinas... Seu trabalho braçal deu visão pragmática do mundo e preparo para situações extremas.",
  Policial:
    "Você fez parte de força de segurança pública, civil ou militar. Em patrulha ou atendimento, se deparou com um caso paranormal e sobreviveu.",
  Religioso:
    "Você é devoto ou sacerdote de uma fé e se dedica a auxiliar pessoas com problemas espirituais, o que o colocou em contato com o paranormal.",
  "Servidor Público":
    "Você tinha carreira em órgão do governo, lidando com burocracia e atendimento. Descobertas sombrias o levaram a trocar a rotina pela Ordem.",
  "Teórico da Conspiração":
    "Você investigava conspirações e verdades ocultas. Sua determinação parecia loucura até encontrar evidências reais do Outro Lado.",
  "T.I.":
    "Programador, engenheiro de software ou simplesmente “o cara da T.I.”, você tem treinamento e experiência para lidar com sistemas informatizados. Seu talento (ou curiosidade exagerada) chamou a atenção da Ordem.",
  "Trabalhador Rural":
    "Você trabalhava no campo ou em áreas isoladas, como fazendeiro, pescador, biólogo ou veterinário, convivendo com natureza e histórias estranhas.",
  Trambiqueiro:
    "Você vivia de pequenos golpes, jogatina e falcatruas. Um dia enganou a pessoa errada e acabou servindo à Ordem.",
  Universitário:
    "Você era aluno de faculdade. Em meio a estudos e rotina acadêmica, encontrou algo amaldiçoado ou proibido e foi convocado pela Ordem.",
  Vítima:
    "Em algum momento da vida, você encontrou o paranormal de forma traumática. Sobreviveu e decidiu impedir que outros passem pelo mesmo.",
};

export const classInfo = {
  Combatente: {
    role: "Treinado para lutar com armas brancas e de fogo, servindo como linha de frente contra o Outro Lado.",
    full:
      "Um perito em armas brancas e de fogo, este agente serve como a linha de frente na luta contra o Outro Lado. Combatentes apresentam ampla gama de técnicas para confronto direto, liderança em batalha e sobrevivência sob pressão.",
    pv: "20 + VIG",
    pe: "2 + PRE",
    san: "12",
    pericias: "Luta ou Pontaria; Fortitude ou Reflexos; + (1 + INT) à escolha.",
    prof: "Armas simples, armas táticas e proteções leves.",
    corePowers:
      "Ataque Especial: quando faz um ataque, pode gastar 2 PE para +5 no teste de ataque ou no dano (escala com NEX).\nPoder de Combatente: recebe em NEX 15% e depois a cada 15%.\nTrilha: escolhe em NEX 10% e evolui em 40%, 65% e 99%.",
  },
  Especialista: {
    role: "Agente de conhecimento, esperteza e lábia, focado em resolver problemas diversos.",
    full:
      "Com conhecimento, esperteza e lábia, este agente é focado em resolver problemas diversos. Especialistas dominam perícias, improviso e apoio tático/social, sendo peças-chave em investigação e infiltração.",
    pv: "16 + VIG",
    pe: "3 + PRE",
    san: "16",
    pericias: "7 + INT perícias à escolha.",
    prof: "Armas simples e proteções leves.",
    corePowers:
      "Eclético: quando faz teste de perícia, pode gastar 2 PE para receber os benefícios de treinado naquela perícia.\nPerito: em duas perícias treinadas, pode gastar PE para somar dado extra no teste (+1d6, escalando por NEX).\nTrilha: escolhe em NEX 10% e evolui em 40%, 65% e 99%.",
  },
  Ocultista: {
    role: "Estudioso do paranormal, focado em rituais e no domínio dos elementos do Outro Lado.",
    full:
      "Um estudioso do paranormal que busca entender os mistérios dos elementos e usá-los a seu favor. Ocultistas conjuram rituais, controlam efeitos do Outro Lado e atuam como especialistas em ameaças paranormais.",
    pv: "12 + VIG",
    pe: "4 + PRE",
    san: "20",
    pericias: "Ocultismo e Vontade; + (3 + INT) à escolha.",
    prof: "Armas simples.",
    corePowers:
      "Escolhido pelo Outro Lado: começa com 3 rituais de 1º círculo, aprende novos por NEX e libera círculos maiores em 25%, 55% e 85%.\nPoder de Ocultista: recebe em NEX 15% e depois a cada 15%.\nTrilha: escolhe em NEX 10% e evolui em 40%, 65% e 99%.",
  },
};

export const skillsCatalog = [
  {
    nome: "Acrobacia",
    attr: "AGI",
    trainedOnly: false,
    carga: true,
    color: "#ffffff",
  },
  {
    nome: "Adestramento",
    attr: "PRE",
    trainedOnly: true,
    carga: false,
    color: "#ffffff",
  },
  {
    nome: "Artes",
    attr: "PRE",
    trainedOnly: true,
    carga: false,
    color: "#ffffff",
  },
  {
    nome: "Atletismo",
    attr: "FOR",
    trainedOnly: false,
    carga: true,
    color: "#ffffff",
  },
  {
    nome: "Atualidades",
    attr: "INT",
    trainedOnly: false,
    carga: false,
    color: "#ffffff",
  },
  {
    nome: "Ciências",
    attr: "INT",
    trainedOnly: true,
    carga: false,
    color: "#ffffff",
  },
  {
    nome: "Crime",
    attr: "AGI",
    trainedOnly: true,
    carga: false,
    color: "#ffffff",
  },
  {
    nome: "Diplomacia",
    attr: "PRE",
    trainedOnly: false,
    carga: false,
    color: "#37d65a",
  },
  {
    nome: "Enganação",
    attr: "PRE",
    trainedOnly: false,
    carga: false,
    color: "#ffffff",
  },
  {
    nome: "Fortitude",
    attr: "VIG",
    trainedOnly: false,
    carga: false,
    color: "#ff9d00",
  },
  {
    nome: "Furtividade",
    attr: "AGI",
    trainedOnly: true,
    carga: true,
    color: "#ffd644",
  },
  {
    nome: "Iniciativa",
    attr: "AGI",
    trainedOnly: false,
    carga: false,
    color: "#ffffff",
  },
  {
    nome: "Intimidação",
    attr: "PRE",
    trainedOnly: false,
    carga: false,
    color: "#ffffff",
  },
  {
    nome: "Intuição",
    attr: "PRE",
    trainedOnly: false,
    carga: false,
    color: "#37d65a",
  },
  {
    nome: "Investigação",
    attr: "INT",
    trainedOnly: false,
    carga: false,
    color: "#00a6ff",
  },
  {
    nome: "Luta",
    attr: "FOR",
    trainedOnly: false,
    carga: false,
    color: "#ffffff",
  },
  {
    nome: "Medicina",
    attr: "INT",
    trainedOnly: true,
    carga: false,
    color: "#ff9d00",
  },
  {
    nome: "Ocultismo",
    attr: "INT",
    trainedOnly: true,
    carga: false,
    color: "#ffffff",
  },
  {
    nome: "Percepção",
    attr: "PRE",
    trainedOnly: false,
    carga: false,
    color: "#37d65a",
  },
  {
    nome: "Pilotagem",
    attr: "AGI",
    trainedOnly: true,
    carga: false,
    color: "#ffffff",
  },
  {
    nome: "Pontaria",
    attr: "AGI",
    trainedOnly: false,
    carga: false,
    color: "#ffffff",
  },
  {
    nome: "Profissão",
    attr: "INT",
    trainedOnly: true,
    carga: false,
    color: "#ffffff",
  },
  {
    nome: "Reflexos",
    attr: "AGI",
    trainedOnly: false,
    carga: false,
    color: "#ff9d00",
  },
  {
    nome: "Religião",
    attr: "PRE",
    trainedOnly: true,
    carga: false,
    color: "#00a6ff",
  },
  {
    nome: "Sobrevivência",
    attr: "INT",
    trainedOnly: false,
    carga: false,
    color: "#ff9d00",
  },
  {
    nome: "Tática",
    attr: "INT",
    trainedOnly: true,
    carga: false,
    color: "#ffffff",
  },
  {
    nome: "Tecnologia",
    attr: "INT",
    trainedOnly: true,
    carga: false,
    color: "#ffffff",
  },
  {
    nome: "Vontade",
    attr: "PRE",
    trainedOnly: false,
    carga: false,
    color: "#ff9d00",
  },
];

export const createDefaultSkillState = () =>
  skillsCatalog.reduce((acc, skill) => {
    acc[skill.nome] = { treino: "destreinado", outros: 0 };
    return acc;
  }, {});
