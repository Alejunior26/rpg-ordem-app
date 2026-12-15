import { it, expect } from "vitest";
import { gearBonuses, handsUsed, equipmentSkillFields, AFFINITY_ELEMENTS, KIT_SKILLS } from "./characterPlay";
import { inventoryActionChoices, elementalInventoryItems } from "./actionChoices";
import { abilityActions } from "./turnActions";

it("compartilha mãos de escudo, utensílio e acessório sem contar duas vezes", () => {
  const shield = { nome: "Escudo", equipped: true };
  const tool = { nome: "Utensílio", equipped: true, ritualHeld: true };
  expect(handsUsed([shield, tool, { nome: "Vestimenta", equipped: true }])).toBe(2);
  expect(handsUsed([{ ...shield, equipped: false }, tool])).toBe(1);
});
it("só concede RD química com o traje vestido", () => {
  const item = { nome: "Traje Hazmat" };
  expect(gearBonuses([item]).resistances).toEqual({});
  expect(gearBonuses([{ ...item, equipped: true }]).resistances).toEqual({ químico: 10 });
});
it("escolhe o elemento do emissor ao ativar", () => {
  const name = "Emissor de Pulsos Paranormais";
  expect(elementalInventoryItems.has(name)).toBe(false);
  expect(inventoryActionChoices[name].fields[0].options).toEqual(AFFINITY_ELEMENTS);
  expect(inventoryActionChoices[name].cost).toBe(1);
  expect(abilityActions[name]).toBe("completa");
});
it("limita apenas o kit da modificação Instrumental", () => {
  const [bonus, kit] = equipmentSkillFields({ nome: "Utensílio", modificacoes: ["Instrumental"] });
  expect(bonus.allowed).toBeUndefined();
  expect(kit.allowed).toEqual(KIT_SKILLS);
});
