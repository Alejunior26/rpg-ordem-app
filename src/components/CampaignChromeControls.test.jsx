import { useState } from "react";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { TabletopView } from "./VirtualTabletop";
import { saveCampaignChrome } from "../services/campaignChrome";

const { fixtureRows } = vi.hoisted(() => ({
  fixtureRows: [
    { id: "tank", name: "Tanque", sheet_json: { sanAtual: 14, nex: 30, gear: { installed: [1, 1] } } },
    { id: "analyst", name: "Analista", sheet_json: { sanAtual: 14, nex: 30, gear: { installed: [2], active: ["acelerador"] } } },
    { id: "locked", name: "Agente em ruptura", sheet_json: { sanAtual: 0, nex: 30, gear: { installed: [2], locked: true, exposure: true } } },
    { id: "civil", name: "Civil", sheet_json: { sanAtual: 14, nex: 30 } },
  ],
}));
vi.mock("../lib/supabase", () => ({ supabase: {} }));
vi.mock("../services/campaignChrome", () => ({ saveCampaignChrome: vi.fn() }));
vi.mock("../hooks/useCampaignCharacters", () => ({
  useCampaignCharacters() {
    const [rows, setRows] = useState(fixtureRows);
    return { rows, loading: false, error: "", updateCharacter: row => setRows(previous => previous.map(item => item.id === row.id ? row : item)) };
  },
}));
afterEach(() => { cleanup(); vi.clearAllMocks(); });

function tabletop({ manager = true, contentPack = "asa_tower_2077" } = {}) {
  const scene = { id: "map", name: "Cena", columns: 24, rows: 18, fog: [], grid_visible: true };
  return <TabletopView manager={manager} contentPack={contentPack} userId="gm" missionId="mission"
    table={{ scenes: [scene], tokens: [], assets: [], images: {}, room: { active_scene_id: scene.id }, loading: false }} />;
}

it("inicia a próxima cena do grupo sem drenagem, cura ou recalibração", async () => {
  saveCampaignChrome.mockImplementation(async (row, gear, san) => ({ ...row, sheet_json: { ...row.sheet_json, gear, sanAtual: san } }));
  render(tabletop());
  fireEvent.click(screen.getByRole("button", { name: "Cromo" }));
  const panel = within(screen.getByRole("dialog", { name: "Cromo" }));
  expect(panel.queryByText("Civil")).toBeNull();
  expect(panel.queryByRole("button", { name: /registrar exposição/i })).toBeNull();
  fireEvent.click(panel.getByRole("button", { name: "Nova cena para o grupo" }));
  await panel.findByText("Nova cena registrada em 3 ficha(s).");
  expect(saveCampaignChrome.mock.calls.map(([row, gear, san]) => [row.id, gear.active, gear.crisis, san])).toEqual([
    ["tank", [], "", 14], ["analyst", [], "", 14], ["locked", [], "ruptura", 0],
  ]);
});

it("oculta os controles de jogadores e de outras campanhas", () => {
  const { rerender } = render(tabletop({ manager: false }));
  expect(screen.queryByRole("button", { name: "Cromo" })).toBeNull();
  rerender(tabletop({ contentPack: "generic" }));
  expect(screen.queryByRole("button", { name: "Cromo" })).toBeNull();
});
