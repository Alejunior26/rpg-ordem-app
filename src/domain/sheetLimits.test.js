import { expect, it } from "vitest";
import { maxRitualCircle, requisitionError, ritualLearningError } from "./sheetLimits";

it("uses different NEX thresholds for class rituals and Aprender Ritual", () => {
  expect([24,25,55,85].map(nex => maxRitualCircle(nex, true))).toEqual([1,2,3,4]);
  expect([44,45,75,99].map(nex => maxRitualCircle(nex, false))).toEqual([1,2,3,3]);
  expect(ritualLearningError([2], { nex: 25, occultist: false, classSlots: 0, powerSlots: 1 })).toContain("círculo");
  const limits = { nex: 25, occultist: true, classSlots: 2, powerSlots: 1 };
  expect(ritualLearningError([2,2,1], limits)).toBe("");
  expect(ritualLearningError([2,2,2], limits)).toContain("limite");
});

it("checks the final category against the exact requisition slot", () => {
  const limits = { I: 2, II: 0, III: 0, IV: 0 };
  expect(requisitionError(0, { I: 2 }, limits)).toBe("");
  expect(requisitionError(1, { I: 1 }, limits)).toBe("");
  expect(requisitionError(1, { I: 2 }, limits)).toContain("categoria I.");
  expect(requisitionError(2, {}, limits)).toContain("categoria II.");
  expect(requisitionError(5, {}, limits)).toContain("IV ou menor");
});
