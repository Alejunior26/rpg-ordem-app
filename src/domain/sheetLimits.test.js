import { expect, it } from "vitest";
import { isExclusiveTrailRitual, maxRitualCircle, requisitionError, ritualCastingRules, ritualLearningError, ritualLearningSlots, trailRitualGrants } from "./sheetLimits";
import { rituaisCatalog, trilhasData } from "../data/gameData";

it("applies the 1 PE floor to accessories and charges only the upgrade of a known seal", () => {
  const ritual = rituaisCatalog.find(entry => entry.nome === "Arma Atroz");
  const context = { maxCircle: 2, peLimit: 6 };
  const accessory = { ...context, source: { kind: "accessory", known: true } };
  expect(ritualCastingRules(ritual, "basico", accessory)).toMatchObject({ cost: 1, reason: "" });
  expect(ritualCastingRules(ritual, "discente", accessory)).toMatchObject({ cost: 2, reason: "" });
  const seal = { ...context, source: { kind: "seal", known: false } };
  expect(ritualCastingRules(ritual, "basico", { ...seal, maxCircle: 0 })).toMatchObject({ cost: 0, reason: "" });
  expect(ritualCastingRules(ritual, "discente", seal).reason).toContain("conhecer");
  expect(ritualCastingRules(ritual, "discente", { ...seal, source: { kind: "seal", known: true } }))
    .toMatchObject({ cost: 2, reason: "" });
});

it.each([
  ["Conduíte", "Canalizar o Medo"],
  ["Flagelador", "Medo Tangível"],
  ["Graduado", "Conhecendo o Medo"],
  ["Intuitivo", "Presença do Medo"],
  ["Lâmina Paranormal", "Lâmina do Medo"],
])("grants the exclusive ritual for %s at NEX 99 only", (trilha, ritual) => {
  expect(isExclusiveTrailRitual(ritual)).toBe(true);
  expect(trailRitualGrants({ classe: "Ocultista", trilha, nex: 95 }).has(ritual)).toBe(false);
  expect(trailRitualGrants({ classe: "Ocultista", trilha, nex: 99 }).get(ritual)).toMatchObject({ nex: 99 });
});

it("grants only Lâmina Maldita through Versatilidade", () => {
  const versatileTrail = trilhasData.Ocultista["Lâmina Paranormal"][0];
  const settings = { classe: "Ocultista", trilha: "Conduíte", versatileTrail };
  expect(trailRitualGrants({ ...settings, nex: 45 }).size).toBe(0);
  expect(trailRitualGrants({ ...settings, nex: 50 }).get("Amaldiçoar Arma"))
    .toEqual({ ability: "Lâmina Maldita", nex: 50 });
  expect(trailRitualGrants({ ...settings, nex: 99 }).has("Lâmina do Medo")).toBe(false);
  expect(isExclusiveTrailRitual("Amaldiçoar Arma")).toBe(false);
  expect(isExclusiveTrailRitual("Cinerária")).toBe(false);
});

it("uses different NEX thresholds for class rituals and Aprender Ritual", () => {
  expect([24,25,55,85].map(nex => maxRitualCircle(nex, true))).toEqual([1,2,3,4]);
  expect([44,45,75,99].map(nex => maxRitualCircle(nex, false))).toEqual([1,2,3,3]);
  const learnedEarly = ritualLearningSlots({ nex: 75, intellect: 2, learnRitualNex: [15, 75] });
  expect(ritualLearningError([1,3], learnedEarly)).toBe("");
  expect(ritualLearningError([2,3], learnedEarly)).toContain("limite");
  expect(ritualLearningError([2], ritualLearningSlots({ nex: 25, intellect: 2, learnRitualNex: [15] }))).toContain("círculo");
});

it("counts choices from each level and reserves the Saber Ampliado slots for their circle", () => {
  const at30 = { nex: 30, occultist: true, intellect: 2 };
  const base = ritualLearningSlots(at30);
  expect(base).toHaveLength(8);
  expect(ritualLearningError([2,2], base)).toBe("");
  expect(ritualLearningError([2,2,2], base)).toContain("limite");
  const graduated = ritualLearningSlots({ ...at30, graduated: true, extendedKnowledgeNex: 10 });
  expect(graduated).toHaveLength(10);
  expect(ritualLearningError([2,2,2], graduated)).toBe("");
  expect(ritualLearningError([2,2,2,2], graduated)).toContain("limite");
  expect(ritualLearningError(Array(10).fill(1), graduated)).toContain("limite");
  const at55 = ritualLearningSlots({ ...at30, nex: 55, graduated: true, extendedKnowledgeNex: 10 });
  expect(ritualLearningError([3,3,3], at55)).toBe("");
  expect(ritualLearningError([3,3,3,3], at55)).toContain("limite");
  const versatile = ritualLearningSlots({ ...at30, nex: 50, extendedKnowledgeNex: 50 });
  expect(versatile.filter(slot => slot.source === "extended").map(slot => slot.max)).toEqual([1]);
  expect(ritualLearningSlots({ ...at30, nex: 99 }).filter(slot => slot.source === "class")).toHaveLength(22);
});

it("checks advanced forms against their circle, active affinity and PE per cast", () => {
  const atroz = rituaisCatalog.find(ritual => ritual.nome === "Arma Atroz");
  const rules = { maxCircle: 1, activeAffinity: "", peLimit: 2 };
  expect(ritualCastingRules(atroz, "basico", rules).reason).toBe("");
  const discente = ritualCastingRules(atroz, "discente", rules);
  expect(discente.reason).toContain("2º círculo");
  expect(discente.reason).toContain("limite por conjuração");
  expect(ritualCastingRules(atroz, "verdadeiro", { ...rules, maxCircle: 3, peLimit: 11 }).reason).toContain("afinidade ativa com Sangue");
  expect(ritualCastingRules(atroz, "verdadeiro", { maxCircle: 3, peLimit: 11, activeAffinity: "Sangue" })).toEqual({
    element: "Sangue", cost: 6, reason: "",
  });
  const curse = rituaisCatalog.find(ritual => ritual.nome === "Amaldiçoar Arma");
  expect(ritualCastingRules({ ...curse, escolheElemento: undefined }, "basico", rules).reason).toContain("Escolha o elemento");
  expect(ritualCastingRules(curse, "verdadeiro", {
    maxCircle: 3, peLimit: 11, activeAffinity: "Sangue", chosenElement: "Conhecimento",
  }).reason).toContain("afinidade ativa com Conhecimento");
});

it.each(["Aprimorar Mente", "Detecção de Ameaças", "Esconder dos Olhos"])(
  "blocks the Discente of %s at NEX 30 even with an older catalog",
  name => {
    const current = rituaisCatalog.find(ritual => ritual.nome === name);
    const legacy = { ...current, discente: { ...current.discente, requisitos: undefined } };
    const context = { maxCircle: 2, activeAffinity: "", peLimit: 6 };
    expect(ritualCastingRules(legacy, "discente", context)).toMatchObject({
      cost: 6, reason: "Requer acesso ao 3º círculo.",
    });
    expect(ritualCastingRules(legacy, "discente", { ...context, maxCircle: 3 }).reason).toBe("");
  }
);

it("checks the final category against the exact requisition slot", () => {
  const limits = { I: 2, II: 0, III: 0, IV: 0 };
  expect(requisitionError(0, { I: 2 }, limits)).toBe("");
  expect(requisitionError(1, { I: 1 }, limits)).toBe("");
  expect(requisitionError(1, { I: 2 }, limits)).toContain("categoria I.");
  expect(requisitionError(2, {}, limits)).toContain("categoria II.");
  expect(requisitionError(5, {}, limits)).toContain("IV ou menor");
});
