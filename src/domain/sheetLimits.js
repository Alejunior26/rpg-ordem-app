export function maxRitualCircle(nex, occultist) {
  const thresholds = occultist ? [25, 55, 85] : [45, 75];
  return 1 + thresholds.filter(threshold => nex >= threshold).length;
}

export function ritualLearningError(circles, { nex, occultist, classSlots, powerSlots }) {
  const powerCircle = maxRitualCircle(nex, false);
  const classCircle = occultist ? maxRitualCircle(nex, true) : 0;
  if (circles.some(circle => circle > Math.max(classCircle, powerSlots ? powerCircle : 0))) {
    return "Este círculo ainda não está disponível para a ficha.";
  }
  if (circles.filter(circle => circle > powerCircle).length > classSlots
      || circles.length > classSlots + powerSlots) {
    return "A ficha atingiu o limite de rituais conhecidos.";
  }
  return "";
}

export const categoryLabels = ["0", "I", "II", "III", "IV"];

export function requisitionError(category, used, limits) {
  if (category === 0) return "";
  const label = categoryLabels[category];
  if (!label) return "A categoria efetiva precisa ser IV ou menor para requisitar o item.";
  if ((used[label] ?? 0) >= (limits[label] ?? 0)) {
    return "A patente não tem vaga de requisição para a categoria " + label + ".";
  }
  return "";
}
