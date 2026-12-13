import { expect, it } from "vitest";
import { skillsCatalog } from "../data/gameData";
import { STARTING_HEALTH, observeDyingTurn, stabilize, firstAidDT } from "./characterPlay";

it("applies table 2.1 training and load flags", () => {
  for (const [nome, trainedOnly, carga] of [
    ["Atletismo", false, false], ["Crime", true, true],
    ["Furtividade", false, true], ["Medicina", false, false],
  ]) expect(skillsCatalog.find(s => s.nome === nome)).toMatchObject({ trainedOnly, carga });
});

it("keeps nonconsecutive turns and previous stabilizations only in the same scene", () => {
  const fallen = observeDyingTurn(STARTING_HEALTH, 0, "a", 0);
  const rescued = stabilize(observeDyingTurn(fallen, 0, "a", 1), 0, true);
  const again = observeDyingTurn(rescued, 0, "a", 1);
  expect(firstAidDT(again)).toBe(25);
  expect(again.turns).toBe(1);
  expect(firstAidDT(observeDyingTurn(again, 0, null, 0))).toBe(25);
  const next = observeDyingTurn(again, 0, "b", 0);
  expect(firstAidDT(next)).toBe(20);
  expect(next.turns).toBe(0);
});
