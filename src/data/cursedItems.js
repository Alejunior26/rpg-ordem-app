export const CURSED_ITEM_GROUP = "Itens Amaldiçoados";

// Livro de Regras, pp. 148–151. Faixas da Vidência segue a versão do marca-páginas.
const specialItems = [
  {
    nome: "Amarras Mortais",
    elemento: "Morte",
    desc: "Correntes que permitem agarrar um alvo Grande ou menor em alcance curto com +10 no teste oposto. Agarrar custa uma ação padrão e 2 PE, uma vez por rodada. Puxar o alvo agarrado para junto de você custa uma ação de movimento.",
  },
  {
    nome: "Anéis do Elo Mental",
    elemento: "Conhecimento",
    desc: "Após 24 horas de uso pelos dois portadores, a ligação telepática de Invadir Mente dura enquanto ambos usarem os anéis. A ligação usa a melhor combinação de dados e bônus de Vontade disponível entre eles. Dano mental, condições mentais e condições de medo atingem os dois. Se cada um sofrer 10 de dano mental, ambos perdem 20 SAN.",
  },
  {
    nome: "Arcabuz dos Moretti",
    firearmHands: 1,
    elemento: "Energia",
    dano: "2d4 a 2d20",
    critico: "x3",
    alcance: "Curto",
    desc: "Arma de fogo simples de uma mão, com +2 no ataque e sem consumo de munição. Role 1d6 a cada disparo para definir os dois dados de dano de Energia, nesta ordem: d4, d6, d8, d10, d12 ou d20.",
  },
  {
    nome: "Bateria Reversa",
    elemento: "Energia",
    desc: "Drena um aparelho em alcance curto com uma ação padrão e 2 PE. Uma ação padrão transfere a carga guardada para um aparelho descarregado em alcance curto. A cada uso, faça Ocultismo (DT 15, +5 por uso anterior no dia). Uma falha causa uma explosão de Energia de 12d6 a até 3 m.",
  },
  {
    nome: "Casaco de Lodo",
    elemento: "Morte",
    desc: "Sobretudo com resistência 5 a corte, impacto, perfuração e Morte. Em troca, o usuário fica vulnerável a dano balístico e de Energia.",
  },
  {
    nome: "Coletora",
    elemento: "Morte",
    desc: "Punhal que pode matar um alvo morrendo como ação completa e guardar 1d8 PE, até 20. Após uma semana portando o punhal, você pode gastar os PE guardados. Pesadelos mantêm suas condições de descanso ruins enquanto você o porta.",
  },
  {
    nome: "Coração Pulsante",
    elemento: "Sangue",
    desc: "Se estiver empunhando o coração, use uma reação para reduzir à metade o dano recebido. Depois faça Fortitude (DT 15, +5 por uso anterior no dia). O coração se rompe em caso de falha. Drene diariamente o compartimento em que o guardar ou o Sangue poderá vazar e danificar outros objetos.",
  },
  {
    nome: "Coroa de Espinhos",
    elemento: "Sangue",
    desc: "Depois de vesti-la por uma semana, você pode converter dano mental recebido em dano de Sangue com uma reação por rodada. Enquanto usa a coroa, o descanso deixa de recuperar SAN.",
  },
  {
    nome: "Crânio Espiral",
    elemento: "Morte",
    desc: "Empunhe o crânio e use uma ação livre para ganhar uma ação padrão adicional, uma vez por rodada. Faça Vontade (DT 15, +5 por uso anterior no dia). Uma falha mantém o benefício, mas envelhece você em 1d4 anos e impede novos usos no dia.",
  },
  {
    nome: "Dedo Decepado",
    elemento: "Variável",
    desc: "Após uma semana de uso, concede um poder paranormal do antigo dono. O poder define o elemento. Ao dormir ou relaxar no interlúdio, role 1d4: um 1 impede recuperar PV, PE e SAN. Se descobrirem que você usa o dedo, sofre –10 em Diplomacia e pode provocar reações hostis.",
  },
  {
    nome: "Faixas da Vidência",
    elemento: "Morte",
    desc: "Versão do marca-páginas. Você fica cego para alvos além do alcance médio. Contra efeitos em alcance médio, você não fica desprevenido, ganha +10 em resistências e recebe +10 na Defesa ao esquivar. Uma vez por cena de investigação, 2 PE dão +5 ao procurar pistas.",
  },
  {
    nome: "Frasco de Lodo",
    elemento: "Morte",
    desc: "Aplicação única, com uma ação padrão. Ferimentos sofridos até uma rodada atrás recuperam 6d8+20 PV. Para ferida mais antiga, role um dado: par recupera 3d8+10 PV, ímpar causa 3d8+10 de dano de Morte.",
  },
  {
    nome: "Frasco de Vitalidade",
    elemento: "Sangue",
    desc: "Leva um minuto para guardar sangue próprio, sofrendo até 20 de dano. Beber o conteúdo, com uma ação padrão, restaura os PV correspondentes. Faça Fortitude (DT 20) para evitar ficar enjoado por uma rodada.",
  },
  {
    nome: "Jaqueta de Veríssimo",
    elemento: "Medo",
    cat: 4,
    unico: true,
    desc: "Apenas um agente pode escolher esta jaqueta. Ela concede resistência 15 a dano paranormal. Use uma reação e 2 PE para receber, no lugar de um aliado adjacente, o dano que ele sofreria.",
  },
  {
    nome: "Lanterna Reveladora",
    elemento: "Conhecimento",
    desc: "Acenda com uma ação padrão e 1 PE. Por uma cena, a luz funciona como Terceiro Olho. Criaturas de Sangue iluminadas priorizam você entre alvos na mesma faixa de alcance.",
  },
  {
    nome: "Máscara das Pessoas nas Sombras",
    elemento: "Conhecimento",
    desc: "Concede resistência 10 a Conhecimento. Com uma ação de movimento e 2 PE, passe de uma sombra adjacente para outra visível em alcance médio. Usá-la pode atrair a atenção da Seita das Máscaras.",
  },
  {
    nome: "Munição Jurada",
    elemento: "Conhecimento",
    desc: "Vincule a bala a um alvo conhecido em uma hora. Contra ele, o disparo ganha +10 no ataque, margem de ameaça dobrada e +6d12 de Conhecimento. Portá-la impõe –2 na Defesa e nos ataques contra os demais alvos.",
  },
  {
    nome: "Peitoral da Segunda Chance",
    elemento: "Energia",
    desc: "Ao chegar a 0 PV, gasta automaticamente 5 PE para restaurar 4d10 PV, se houver PE suficientes. Em cada ativação há 1 chance em 10 de morrer e perder o equipamento, com exceção do próprio peitoral.",
  },
  {
    nome: "Pergaminho da Pertinácia",
    elemento: "Conhecimento",
    desc: "Uma ação padrão concede 5 PE temporários até o fim da cena. Faça Ocultismo (DT 15, +5 por uso anterior no dia). Se falhar, o pergaminho se desfaz.",
  },
  {
    nome: "Pérola de Sangue",
    elemento: "Sangue",
    desc: "Absorva a pérola com uma ação de movimento para ganhar +5 em testes ligados a Agilidade, Força e Vigor na cena. Ao fim dela, faça Fortitude (DT 20). Uma falha fatiga até o fim do dia, ou deixa você morrendo se falhar por 5 ou mais. Morrer assim transforma você em uma criatura de Sangue escolhida pelo mestre, de VD próximo ao seu NEX.",
  },
  {
    nome: "Punhos Enraivecidos",
    elemento: "Sangue",
    dano: "1d8",
    tipo: "Sangue",
    desc: "Seus ataques desarmados passam a causar dano letal e somam +1d8 de dano de Sangue. Ao acertar um ataque desarmado, você pode fazer outro contra o mesmo alvo. Pague 2 PE por ataque já realizado no turno. Se este foi seu primeiro ataque, os extras custam 2 PE, depois 4 PE, depois 6 PE e assim por diante. A sequência termina ao errar ou ficar sem PE.",
  },
  {
    nome: "Relógio de Arnaldo",
    elemento: "Energia",
    unico: true,
    desc: "Apenas um agente pode escolher este relógio. Uma vez por rodada, permite repetir a rolagem de um dado que caiu em 1. O custo começa em 1 PE e sobe em 1 PE a cada ativação no mesmo dia.",
  },
  {
    nome: "Seringa de Transfiguração",
    elemento: "Sangue",
    desc: "Use uma ação padrão para colher sangue de um alvo adjacente. Contra um alvo involuntário, é preciso acertar um ataque corpo a corpo. Com outra ação padrão, injete a amostra em alguém adjacente, que assume a aparência do doador por um dia sob o efeito de Distorcer Aparência. Ao voltar à forma original, um 1 em 1d6 custa 1 PV permanente.",
  },
  {
    nome: "Talismã da Sorte",
    elemento: "Energia",
    desc: "Ao sofrer dano usando o talismã, gaste uma reação e 3 PE para rolar 1d4. Com 2 ou 3, evita o dano. Com 4, evita o dano e perde o talismã. Com 1, sofre o dobro do dano e também perde o item.",
  },
  {
    nome: "Teclado de Conexão Neural",
    elemento: "Energia",
    desc: "Conecte o teclado ao computador com uma ação de movimento. Ignora barreiras tecnológicas e de idioma, dá +10 para hackear e reduz à metade o tempo de busca por arquivos. Causa 1d6 de dano mental por rodada de uso.",
  },
  {
    nome: "Tela do Pesadelo",
    elemento: "Energia",
    desc: "Arme a tela com uma ação padrão e 2 PE. A próxima pessoa a tocar a tela faz um teste de Vontade (DT do ativador +5). A cada falha, fica atordoada, sofre 4d6 de dano mental e deve repetir o teste na rodada seguinte. O efeito termina quando a pessoa passa no teste, enlouquece ou alguém destrói a tela. Após disparar, a tela precisa ser reativada para atingir outra pessoa.",
  },
  {
    nome: "Veículo Energizado",
    elemento: "Energia",
    desc: "O motor dispensa combustível. Com uma reação e Pilotagem (DT 25), o motorista pode fazer veículo e ocupantes atravessarem um obstáculo durante uma colisão.",
  },
  {
    nome: "Vislumbre do Fim",
    elemento: "Morte",
    desc: "Use uma ação de movimento para analisar um ser visível. Para pessoas comuns, os óculos mostram uma contagem até a morte que pode mudar com as ações de um Marcado. Para Marcados e criaturas, revelam a resistência mais baixa e as vulnerabilidades.",
  },
];

const sealItems = [1, 2, 3, 4].map(circle => ({
  nome: `Selos Paranormais · ${circle}º círculo`,
  elemento: "Variável",
  cat: circle,
  desc: `Contém um ritual de ${circle}º círculo. Empunhe o selo e leia os sigilos em voz alta. Use uma ação padrão ou a execução do ritual, o que demorar mais. Se não conhecer o ritual, passe em Ocultismo (DT 20 + custo em PE do ritual) para ativar o selo. Ao ativá-lo, o selo se desfaz e você faz as escolhas do conjurador. Dispensa componentes e o custo básico em PE. Se conhecer o ritual, pode aplicar suas habilidades e usar aprimoramentos pagando apenas os PE adicionais. Aplicam-se O Custo do Paranormal e Invocando o Medo quando cabíveis (p. 121).`,
}));

export const cursedItemsCatalog = [...specialItems, ...sealItems]
  .map(item => ({ grupo: CURSED_ITEM_GROUP, espacos: 1, cat: 2, ...item }))
  .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
