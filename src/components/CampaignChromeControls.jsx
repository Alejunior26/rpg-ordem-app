import { useState } from "react";
import { chromeLoad, chromeSceneReset, normalizeChromeGear } from "../domain/chrome";
import { useCampaignCharacters } from "../hooks/useCampaignCharacters";
import { saveCampaignChrome } from "../services/campaignChrome";
import { readSheet } from "./MasterCharacters";

export default function CampaignChromeControls({ missionId, scene }) {
  const { rows, loading, error, updateCharacter } = useCampaignCharacters(missionId);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [failures, setFailures] = useState([]);
  const characters = rows.flatMap(row => {
    const sheet = row.sheet_json || {};
    const gear = normalizeChromeGear(sheet.gear);
    const load = chromeLoad(gear.installed);
    if (!load) return [];
    const { resources } = readSheet(sheet, "asa_tower_2077");
    const [, san, cap] = resources.find(([label]) => label === "SAN");
    return [{ row, gear, load, san, cap }];
  });
  async function startScene() {
    setBusy(true);
    setStatus("");
    setFailures([]);
    const newScene = scene || String(Date.now());
    const results = await Promise.allSettled(characters.map(async ({ row, gear, san }) => {
      const saved = await saveCampaignChrome(row,
        { ...chromeSceneReset(gear, newScene), manualCombatScene: "", note: "Nova cena de cromo." },
        row.sheet_json?.sanAtual ?? san, "");
      updateCharacter(saved);
    }));
    const updated = results.filter(result => result.status === "fulfilled").length;
    setFailures(results.flatMap((result, index) => result.status === "rejected"
      ? [`${characters[index].row.name} · ${result.reason.message}`] : []));
    if (updated) setStatus(`Nova cena registrada em ${updated} ficha(s).`);
    setBusy(false);
  }

  return <fieldset className="vt-chrome-controls" disabled={busy || loading}>
    <legend>Personagens com cromo</legend>
    {loading && <p role="status">Carregando fichas…</p>}
    {error && <p role="alert">{error}</p>}
    {!loading && !error && !characters.length && <p>Nenhuma ficha vinculada tem Carga de cromo.</p>}
    {characters.length > 0 && <>
      <ul className="vt-chrome-characters">{characters.map(({ row, gear, load, san, cap }) =>
        <li key={row.id}>
          <strong>{row.name}</strong>
          <span>Carga {load} · {san}/{cap} SAN{gear.locked ? " · Ruptura" : ""}</span>
        </li>
      )}</ul>
      <div className="vt-chrome-actions">
        <button type="button" onClick={() => void startScene()}>Nova cena para o grupo</button>
      </div>
      <small>Uma nova cena libera os usos por cena, preserva SAN e mantém os módulos travados por ruptura.</small>
    </>}
    {busy && <p role="status">Salvando fichas…</p>}
    {status && <p role="status">{status}</p>}
    {failures.length > 0 && <ul role="alert">{failures.map(message => <li key={message}>{message}</li>)}</ul>}
  </fieldset>;
}
