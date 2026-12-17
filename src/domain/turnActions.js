export function execution(ritual, form, context, choice) {
  if (context.quickened) return "livre";
  if (ritual.nome === "Tela de Ruído" && choice === "reaction" && form !== "verdadeiro") return "reação";
  const kind = ritual[form]?.desc?.match(/muda a execução para ([^.,;]+)/iu)?.[1] || ritual.execucao || "padrão";
  if (/minuto|dia|hora/i.test(kind)) return "longa";
  return kind.match(/padrão|movimento|completa|livre|reação/i)?.[0].toLowerCase() || "padrão";
}

export const abilityActions = {
  "Emissor de Pulsos Paranormais": "completa",
  "Frasco de Vitalidade":"padrão", "Primeiros Socorros":"padrão", Cicatrizante:"padrão", "Frasco de Lodo":"padrão", Regenerativa:"movimento", "Toque de Hemofagia":"padrão",
  "Paramédico": "padrão", "Equipe de Trauma": "padrão", Estrategista: "padrão",
  "Reanimação": "completa", "Eloquência": "completa", "Discurso Motivador": "padrão",
  "Remendão": "completa", Improvisar: "completa", "Preparado para Tudo": "movimento",
  "Oficial Comandante": "padrão", Assassinar: "movimento", "Disparo Letal": "movimento",
};

export function budget(round, abilities, effects, state) {
  const speed = effects.filter(({row}) => row.ritual === "Velocidade Mortal");
  const fast = speed.some(({row}) => row.form === "discente");
  return {
    standard: 1 + Number(round === 1 && abilities.includes("Sempre Alerta")) + (state.standardBonus || 0),
    move: 1 + Number(round === 1 && abilities.includes("Iniciativa Aprimorada")) + (state.moveBonus || 0),
    fastStandard: Number(fast), fastMove: Number(!fast && speed.length > 0),
  };
}

export function plan(pool, state, kind, ritual = false) {
  const used = { ...state.used };
  const left = key => Math.max(0, pool[key] - (used[key] || 0));
  const available = { standard: left("standard") + left("fastStandard"), move: left("move") + left("fastMove") };
  const take = key => {
    if (!left(key)) return false;
    used[key] = (used[key] || 0) + 1;
    return true;
  };
  const standard = () => (!ritual && take("fastStandard")) || take("standard");
  const movement = () => (!ritual && take("fastMove")) || take("move");
  let error = "";
  if (kind === "longa") error = "Execução prolongada. Resolva com o mestre fora do turno.";
  if (kind === "completa" && !(standard() && movement())) error = "A ação completa exige uma padrão e um movimento.";
  if (kind === "padrão" && !standard()) error = "Sem ação padrão disponível.";
  if (kind === "movimento" && !movement() && !standard()) error = "Sem movimento ou ação padrão para converter.";
  if (error && ritual && (left("fastStandard") || left("fastMove"))) error += " Velocidade Mortal não permite conjurar.";
  return { available, error, used: error ? state.used : used };
}

export function walk(pool, state, meters, speed) {
  if (!speed) return {error:"Deslocamento indisponível."};
  let remaining = (state.remaining || 0) - meters;
  let used = state.used;
  while (remaining < -0.00001) {
    const result = plan(pool, {used}, "movimento");
    if (result.error) return {error:"Deslocamento insuficiente. Escolha uma casa mais próxima."};
    used = result.used;
    remaining += speed;
  }
  return {used, remaining:Math.max(0, remaining)};
}
