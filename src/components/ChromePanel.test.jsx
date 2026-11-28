import React, { useState } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import ChromePanel from "./ChromePanel";
afterEach(() => { cleanup(); vi.restoreAllMocks(); });
it("limita a SAN ao teto antes da cirurgia e remover não cura", () => {
  vi.spyOn(Math, "random").mockReturnValue(0.5);
  function Sheet() {
    const [gear,setGear] = useState({installed:[], origin:"civil", chips:0});
    const [san,setSan] = useState(20);
    return <><output aria-label="saldo">{san}</output><ChromePanel {...{gear,setGear,san,setSan}} base={20} nex={60} /></>;
  }
  render(<Sheet/>);
  fireEvent.click(screen.getByText("Cromo e Véus"));
  fireEvent.click(screen.getAllByText("Instalar")[2]);
  expect(screen.getByLabelText("saldo").textContent).toBe("20");
  fireEvent.click(screen.getByText("Confirmar cirurgia"));
  expect(screen.getByLabelText("saldo").textContent).toBe("0");
  expect(screen.getByRole("alert").textContent).toContain("DT 18");
  expect(screen.getByText(/Consumir Véu/).disabled).toBe(true);
  fireEvent.click(screen.getByText("Remover"));
  expect(screen.getByLabelText("saldo").textContent).toBe("0");
});

