import React, { useState } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import ChromePanel from "./ChromePanel";
import { chromeInstallError, chromeLoad, chromePart, chromeSanCap, chromeSkillBonuses, initializeTank, normalizeChromeGear } from "../domain/chrome";
afterEach(() => { cleanup(); vi.restoreAllMocks(); });
it.each([[20, 8], [6, 6]])("limita SAN %i a %i e deixa a rolagem de cirurgia para a mesa", (initialSan, expectedSan) => {
  function Sheet() {
    const [gear,setGear] = useState({installed:[], origin:"civil", chips:0});
    const [san,setSan] = useState(initialSan);
    return <><output aria-label="saldo">{san}</output><ChromePanel {...{gear,setGear,san,setSan}} base={20} nex={60} setNex={() => {}} /></>;
  }
  render(<Sheet/>);
  fireEvent.click(screen.getByText("Cromo e Véus"));
  fireEvent.click(screen.getAllByText("Instalar")[2]);
  expect(screen.getByLabelText("saldo").textContent).toBe(String(initialSan));
  fireEvent.click(screen.getByText("Confirmar cirurgia"));
  expect(screen.getByLabelText("saldo").textContent).toBe(String(expectedSan));
  expect(screen.getByText(/Acelerador instalado\. Role 3d4 na mesa/)).toBeTruthy();
  expect(screen.getByText(/Consumir Véu/).disabled).toBe(true);
  fireEvent.click(screen.getByText("Remover"));
  expect(screen.getByLabelText("saldo").textContent).toBe(String(expectedSan));
});

it("mantém Carga 4 nos braços originais e limita a adaptação às peças presentes", () => {
  const gear = initializeTank({ installed: [] });
  expect(chromeLoad(gear.installed)).toBe(4);
  expect(chromeSanCap(27, gear)).toBe(15);
  expect(chromeSkillBonuses(gear, "Luta")[0].value).toBe(5);
  expect(chromeSkillBonuses({ ...gear, locked: true }, "Luta")[0].value).toBe(5);
  const oneArm = { ...gear, installed: gear.installed.slice(0, 1) };
  expect(chromeSanCap(27, oneArm)).toBe(21);
  expect(chromeSkillBonuses(oneArm, "Atletismo")[0].value).toBe(2);
  expect(chromeInstallError(oneArm, chromePart("antebraco"), 21)).toContain("originais");
});

it("permite ao mestre desfazer a configuração após reabrir a ficha, restaurando SAN e antebraços", async () => {
  vi.spyOn(window, "confirm").mockReturnValue(true);
  const priorArm = { module: "antebraco", location: "Clínica do Beco" };
  const change = vi.fn().mockResolvedValue(undefined);
  const panel = (gear, san, manager = true) => <ChromePanel {...{ gear, san, manager }} base={27} onChange={change} />;
  const original = render(panel({ installed: [priorArm] }, 18));
  fireEvent.click(screen.getByText("Cromo e Véus"));
  fireEvent.click(screen.getByRole("button", { name: "Configurar braços originais do Tanque" }));
  const [saved, savedSan] = change.mock.calls[0];
  expect(savedSan).toBe(15);

  original.unmount();
  const reopened = render(panel(JSON.parse(JSON.stringify(saved)), savedSan, false));
  fireEvent.click(screen.getByText("Cromo e Véus"));
  expect(screen.queryByRole("button", { name: "Desfazer configuração do Tanque" })).toBeNull();
  reopened.rerender(panel(saved, savedSan));
  fireEvent.click(screen.getByRole("button", { name: "Desfazer configuração do Tanque" }));
  const [restored, restoredSan] = change.mock.calls[1];
  expect(restoredSan).toBe(18);
  expect(restored.installed).toEqual([priorArm]);
  expect(restored.tankInitialized).toBeUndefined();
  expect(restored.tankSetupUndo).toBeUndefined();
});

it("libera uma configuração antiga sem braços originais e preserva os demais implantes e a SAN", () => {
  const gear = { installed: [{ module: "investigacao" }], tankInitialized: true };
  const changed = vi.fn().mockResolvedValue(undefined);
  const panel = (input, manager) => <ChromePanel gear={input} base={27} san={13} manager={manager} onChange={changed} />;
  const { rerender } = render(panel(gear, false));
  fireEvent.click(screen.getByText("Cromo e Véus"));
  expect(screen.queryByRole("button", { name: "Limpar configuração antiga do Tanque" })).toBeNull();
  rerender(panel(gear, true));
  fireEvent.click(screen.getByRole("button", { name: "Limpar configuração antiga do Tanque" }));
  const [cleaned, currentSan] = changed.mock.calls[0];
  expect(currentSan).toBe(13);
  expect(cleaned.installed).toEqual(gear.installed);
  expect(cleaned.tankInitialized).toBeUndefined();
  expect(chromeInstallError(cleaned, chromePart("antebraco"), 23)).toBe("");
  rerender(panel(cleaned, true));
  expect(screen.getByRole("button", { name: "Configurar braços originais do Tanque" })).toBeTruthy();
});

it("migra módulos antigos e respeita os dois encaixes oculares", () => {
  const gear = normalizeChromeGear({ installed: [0, 1, 2], chips: 2, accelerated: true });
  expect(gear.installed.map(part => part.module)).toEqual(["investigacao", "antebraco", "acelerador"]);
  expect(chromeLoad(gear.installed)).toBe(6);
  expect(gear).toMatchObject({ chips: 2, accelerated: true });
  expect(chromeSkillBonuses(gear, "Investigação")).toHaveLength(0);
  expect(chromeSkillBonuses(gear, "Investigação", true)[0].value).toBe(2);
  const eyes = { installed: [{ module: "mira" }, { module: "noturna" }] };
  expect(chromeInstallError(eyes, chromePart("investigacao"), 25)).toContain("oculares");
});

