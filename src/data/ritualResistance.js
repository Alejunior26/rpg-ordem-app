const baseResistance = {
  "Alterar Memória": "Vontade anula",
  "Âncora Temporal": "Vontade parcial",
  "Capturar o Coração": "Vontade parcial",
  "Compreensão Paranormal": "Vontade anula",
  "Conhecendo o Medo": "Vontade parcial",
  "Contenção Fantasmagórica": "Reflexos anula",
  "Controle Mental": "Vontade parcial",
  "Convocação Instantânea": "Vontade anula",
  "Convocar o Algoz": "Vontade parcial em alcance curto e Fortitude parcial quando adjacente",
  "Decadência": "Fortitude reduz à metade",
  "Definhar": "Fortitude parcial",
  "Deflagração de Energia": "Fortitude parcial",
  "Descarnar": "Fortitude parcial",
  "Distorcer Aparência": "Vontade desacredita",
  "Eco Espiral": "Fortitude reduz à metade",
  "Eletrocussão": "Fortitude parcial",
  "Enfeitiçar": "Vontade anula",
  "Ferver Sangue": "Fortitude parcial",
  "Fim Inevitável": "Fortitude parcial",
  "Flagelo de Sangue": "Fortitude parcial",
  "Hemofagia": "Fortitude reduz à metade",
  "Inexistir": "Vontade parcial",
  "Invadir Mente": "Vontade parcial ou nenhuma",
  "Lâmina do Medo": "Fortitude parcial",
  "Luz": "Vontade anula se o portador do objeto se opuser",
  "Mergulho Mental": "Vontade parcial",
  "Miasma Entrópico": "Fortitude parcial",
  "Paradoxo": "Fortitude reduz à metade",
  "Perturbação": "Vontade anula",
  "Poeira da Podridão": "Fortitude · veja o efeito",
  "Polarização Caótica": "Vontade anula",
  "Possessão": "Vontade anula",
  "Purgatório": "Fortitude parcial",
  "Sopro do Caos": "Conforme o efeito",
  "Tecer Ilusão": "Vontade desacredita",
  "Transfigurar Água": "Conforme o efeito",
  "Transfigurar Terra": "Conforme o efeito",
  "Vidência": "Vontade anula",
  "Vínculo de Sangue": "Fortitude anula",
  "Vomitar Pestes": "Reflexos reduz à metade",
  "Zerar Entropia": "Vontade parcial"
};

export function ritualResistance(ritual, form) {
  const change = ritual[form]?.desc?.match(/resistência para [“"]([^”"]+)[”"]/i)?.[1];
  return change || baseResistance[ritual.nome] || "Sem teste indicado";
}

export function ritualParameters(ritual) {
  return `Forma básica · ${ritual.custoBase} PE · Execução ${ritual.execucao} · Alcance ${ritual.alcance} · ${ritual.tipoAlvo} ${ritual.alvo} · Duração ${ritual.duracao}`;
}
