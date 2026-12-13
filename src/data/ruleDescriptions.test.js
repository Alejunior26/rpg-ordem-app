import { describe, expect, it } from "vitest";
import { itemsCatalog, rituaisCatalog, classBaseAbilities, originPowerDesc } from "./gameData";
import { ritualParameters, ritualResistance } from "./ritualResistance";
import { inventoryItemDescription } from "../domain/itemRules";

describe("descrições mecânicas", () => {
  it("apresenta os parâmetros básicos de cada ritual", () => {
    expect(rituaisCatalog).toHaveLength(82);
    for (const ritual of rituaisCatalog) {
      for (const key of ["execucao", "duracao", "alcance", "tipoAlvo", "alvo"]) {
        expect(ritual[key], ritual.nome).toBeTruthy();
        expect(ritualParameters(ritual)).toContain(ritual[key]);
      }
    }
  });

  it("distingue resistências condicionais e a forma selecionada", () => {
    const find = name => rituaisCatalog.find(r => r.nome === name);
    expect(ritualResistance(find("Convocar o Algoz"))).toMatch(/Vontade.*Fortitude/);
    expect(ritualResistance(find("Luz"))).toContain("portador");
    expect(ritualResistance(find("Vomitar Pestes"))).toBe("Reflexos reduz à metade");
    expect(ritualResistance(find("Decadência"), "discente")).toBe("nenhuma");
    expect(find("Vínculo de Sangue").duracao).toBe("cena");
  });

  it("explica progressão, restrições e exceções de origem", () => {
    expect(originPowerDesc.Chef).toContain("acumular");
    expect(originPowerDesc.Operário).toContain("proficiência");
    for (const ability of Object.values(classBaseAbilities).flat()) {
      if (ability.nome === "Versatilidade") expect(ability.desc).toContain("outra trilha");
      if (ability.nome === "Perito") expect(ability.desc).toContain("exceto Luta e Pontaria");
    }
  });

  it("atualiza o texto antigo sem alterar a ficha ou os itens personalizados", () => {
    const base = itemsCatalog.find(item => item.nome === "Tela do Pesadelo");
    const old = { nome: base.nome, desc: "Arme a tela com uma ação padrão e 2 PE. O próximo toque dispara uma ilusão. Se falhar em Vontade (DT do ativador +5), o alvo sofre 4d6 de dano mental e repete o teste a cada rodada até resistir, enlouquecer ou a tela ser destruída.\n\nNota do jogador" };
    expect(inventoryItemDescription(old, base)).toContain("atordoada");
    expect(inventoryItemDescription(old, base)).toContain("Nota do jogador");
    expect(old.desc).not.toContain("atordoada");
    expect(inventoryItemDescription({ ...old, custom: true }, base)).toBe(old.desc);
  });
});
