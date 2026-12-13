import { expect, it } from "vitest";
import { effectiveRituals, ritualBonuses, ritualEffect } from "./ritualEffects";

it("combines separate ritual benefits without stacking equivalent modifiers", () => {
  const effects = effectiveRituals([
    { ritual: "Coincidência Forçada", form: "basico" },
    { ritual: "Coincidência Forçada", form: "verdadeiro" },
    { ritual: "Aprimorar Físico", form: "discente", choice: "AGI" },
    { ritual: "Armadura de Sangue", form: "discente" },
    { ritual: "Embaralhar", form: "basico", spent: 1 },
    { ritual: "Fortalecimento Sensorial", form: "basico" },
  ]);
  expect(ritualBonuses(effects)).toMatchObject({
    allSkills: 5, attributes: { AGI: 2 }, armor: 10, defense: 4, resistance: { corte: 5 }, skillDice: { Luta: 1 },
  });
});

it("ignores expired and depleted effects and distinguishes conditional forms", () => {
  const rows = [
    { ritual: "Embaralhar", form: "basico", spent: 3 },
    { ritual: "Esconder dos Olhos", form: "basico", expires_round: 3 },
    { ritual: "Terceiro Olho", form: "discente", expires_at: "2026-12-04T23:00:00Z" },
    { ritual: "Ódio Incontrolável", form: "verdadeiro", scene: "2026-12-05T00:00:00Z" },
  ];
  expect(effectiveRituals(rows, { round: 3, scene: "2026-12-05T01:00:00Z", now: Date.parse("2026-12-05T01:00:00Z") })).toEqual([]);
  expect(ritualEffect("Tela de Ruído", "discente", "reaction")).toMatchObject({ duration: "once", pool: 30 });
  expect(ritualEffect("Tela de Ruído", "verdadeiro")).not.toHaveProperty("temporaryPV");
  expect(ritualEffect("Descarnar", "basico")).toBeNull();
});
