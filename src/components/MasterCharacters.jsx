import { useState } from "react";
import { useCampaignCharacters } from "../hooks/useCampaignCharacters";
import { ATTR_KEYS, NEX_VALUES, TRAINING_BONUS, TRAINING_LABEL, classBaseAbilities, classInfo, classPowers,
  getPowerSlots, originPowerDesc, originPowerName, paranormalPowers, rituaisCatalog, rulesByClass,
  skillsCatalog, trilhasData } from "../data/gameData";
import { resolvePowerTraining, skillEntitlements, skillProgress, validParanormalChoices } from "../domain/powerChoices";
import { categoryLabels, isExclusiveTrailRitual, trailRitualGrants } from "../domain/sheetLimits";
import { characterResourceCaps, gearBonuses, passiveSkillBonuses } from "../domain/characterPlay";
import ChromePanel from "./ChromePanel";
import { chromeCount, chromeLoad, chromeSanCap, chromeSkillBonuses, normalizeChromeGear } from "../domain/chrome";
import { saveCampaignChrome } from "../services/campaignChrome";

const ritualByName = new Map(rituaisCatalog.map(ritual => [ritual.nome, ritual]));
const paranormalByName = new Map(paranormalPowers.map(power => [power.nome, power]));
const defaultAttrs = { FOR: 1, AGI: 2, INT: 2, VIG: 2, PRE: 2 };

function characterPortrait(value) {
  return /^data:image\/(?:webp|png);base64,[A-Za-z0-9+/=]+$/.test(value || "") ? value : "";
}

export function readSheet(sheet, contentPack, detailed = false, combatScene = "") {
  const { nex = 5, origin = "", trilha = "", skillStates = {}, powerDetails = {}, affinity,
    versatility, gear, inventario: inventory = [], rituaisSelecionados = [], classSkillChoices = [] } = sheet;
  const classe = rulesByClass[sheet.classe] ? sheet.classe : "Combatente";
  const attrs = { ...defaultAttrs, ...sheet.attrs };
  const level = Math.max(1, NEX_VALUES.indexOf(nex) + 1);
  const slots = (sheet.selectedPowers || []).slice(0, getPowerSlots(nex));
  const activeParanormalAffinity = nex >= 50 && affinity?.active ? affinity.element : "";
  const versatileTrail = nex >= 50 && versatility?.kind === "trail" && versatility.name !== trilha
    ? trilhasData[classe]?.[versatility.name]?.find(entry => entry.nex === 10) : undefined;
  const versatileClass = nex >= 50 && versatility?.kind === "class"
    ? classPowers[classe]?.find(entry => entry.nome === versatility.name) : undefined;
  const selections = slots.flatMap((name, slot) => name ? [{ name, slot }] : []);
  if (versatileClass) selections.push({ name: versatileClass.nome, slot: "versatility" });
  const learned = rituaisSelecionados.filter(name => !isExclusiveTrailRitual(name));
  const paranormal = selections.filter(({ name }) => name === "Transcender").map(({ slot }) => {
    const name = slot === "versatility" ? versatility?.paranormal : sheet.selectedParanormalPowers?.[slot];
    const details = powerDetails[slot];
    const ritual = name === "Aprender Ritual" && learned.includes(details?.learnedRitual) ? details.learnedRitual : "";
    return { slot, name, ritual, element: name === "Resistir a Elemento" ? details?.resistanceElement : ritualByName.get(ritual)?.elemento };
  });
  const valid = validParanormalChoices(paranormal, activeParanormalAffinity);
  const powers = valid.map(entry => entry.name);
  const upgraded = name => powers.filter(power => power === name).length >= 2;
  const tough = (classe === "Combatente" && trilha === "Tropa de Choque" && nex >= 10) || versatileTrail?.nome === "Casca Grossa";
  const caps = characterResourceCaps({
    rule: rulesByClass[classe], attrs, level, origin,
    transcends: slots.filter(name => name === "Transcender").length +
      Number(versatileClass?.nome === "Transcender" && paranormalByName.has(versatility?.paranormal)),
    tough,
    bloodOfIron: powers.includes("Sangue de Ferro"),
    effortPerLevel: Number(powers.includes("Potencial Aprimorado")) +
      Number(activeParanormalAffinity === "Morte" && upgraded("Potencial Aprimorado")),
  });
  const chrome = contentPack === "asa_tower_2077";
  const load = chrome ? chromeLoad(gear?.installed) : 0;
  const sanCap = chrome ? chromeSanCap(caps.san, gear, sheet.sanPermanentLoss || 0) : Math.max(0, caps.san - (sheet.sanPermanentLoss || 0));
  const currentSan = chrome ? Math.min(sheet.sanAtual ?? sanCap, sanCap) : sheet.sanAtual ?? sanCap;
  const tempScene = combatScene || gear?.manualCombatScene;
  const temporaryPV = chrome && tempScene && chromeCount(gear, "coracao")
    ? Math.max(0, 5 - (gear.tempScene === tempScene ? gear.tempSpent || 0 : 0)) : 0;
  const gearEffects = gearBonuses(inventory);
  const strength = attrs.FOR + (classe === "Especialista" && trilha === "Técnico" && nex >= 10 ? attrs.INT : 0);
  const slotsUsed = inventory.reduce((total, item) => total + Number(item.espacos || 0), 0);
  const capacity = (strength <= 0 ? 2 : 5 * strength) + (inventory.some(item => item.nome === "Mochila Militar") ? 2 : 0);
  const overloaded = slotsUsed > capacity;
  const defense = 10 + attrs.AGI + Number(sheet.defArmadura || 0) + gearEffects.defense +
    Number(sheet.defOutros || 0) + (powers.includes("Precognição") ? 2 : 0) +
    (chrome && chromeCount(gear, "proximidade") ? 2 : 0) - (overloaded ? 5 : 0);
  const { automatic } = skillEntitlements(origin, classe, classSkillChoices, attrs.INT);
  const training = resolvePowerTraining(selections.filter(entry => entry.name === "Treinamento em Perícia"),
    powerDetails, { ...Object.fromEntries(skillsCatalog.map(skill => [skill.nome, {}])), ...skillStates }, automatic);
  const { grades } = skillProgress(skillStates, automatic, training.flatMap(entry => entry.choices), nex);
  const describeSkill = skill => {
    const grade = grades.get(skill.nome) || "destreinado";
    const penalized = skill.carga && !(skill.nome === "Furtividade" && gearEffects.ignoreStealthPenalty);
    const passive = passiveSkillBonuses(skill.nome, powers, activeParanormalAffinity === "Sangue" && upgraded("Sangue de Ferro"));
    const bonus = TRAINING_BONUS[grade] + Number(skillStates[skill.nome]?.outros || 0) + (gearEffects.skills[skill.nome] || 0) +
      [...passive, ...(chrome ? chromeSkillBonuses(gear, skill.nome) : [])].reduce((total, effect) => total + effect.value, 0) -
      (penalized ? 5 * (Number(overloaded) + Number(gearEffects.heavyArmor)) : 0);
    return { ...skill, grade, bonus };
  };
  const defenseSkills = ["Reflexos", "Fortitude", "Luta"].map(name =>
    describeSkill(skillsCatalog.find(skill => skill.nome === name)));
  const [reflexes, fortitude, fight] = defenseSkills.map(skill => skill.grade === "destreinado" ? null : skill.bonus);
  const bio = { classe, nex, origin, trilha, attrs, defense,
    limits: { pe: level + Number(origin === "Universitário"), move: Math.max(0, (sheet.deslocamento ?? 9) - (overloaded ? 3 : 0)) },
    reactions: {
      dodge: reflexes === null ? null : defense + reflexes,
      block: fortitude === null ? null : Math.max(0, fortitude + (tough ? attrs.VIG : 0)),
      counter: fight === null ? null : `${attrs.FOR || 2}d20 ${fight < 0 ? "−" : "+"} ${Math.abs(fight)}`,
    },
    resources: [["PV", sheet.pvAtual ?? caps.pv, caps.pv], ["PE", sheet.peAtual ?? caps.pe, caps.pe], ["SAN", currentSan, sanCap]],
    temporaryPV };
  if (!detailed) return bio;
  const skills = skillsCatalog.map(describeSkill);
  const abilities = [
    ...(originPowerName[origin] ? [{ nome: originPowerName[origin], desc: originPowerDesc[origin] }] : []),
    ...(classBaseAbilities[classe] || []).filter(ability => ability.nex <= nex),
    ...(trilhasData[classe]?.[trilha] || []).filter(ability => ability.nex <= nex),
    ...(versatileTrail ? [versatileTrail] : []),
    ...selections.flatMap(({ name, slot }) => {
      const at = slot === "versatility" ? 50 : undefined;
      const power = classPowers[classe]?.find(entry => entry.nome === name);
      const entry = valid.find(entry => entry.slot === slot);
      const paranormalPower = paranormalByName.get(entry?.name);
      const expanded = entry?.name === "Expansão de Conhecimento" && powerDetails[slot]?.expandedPower;
      return [
        { nome: name, desc: power?.desc, nex: at },
        ...(paranormalPower ? [paranormalPower] : []),
        ...(expanded ? [Object.values(classPowers).flat().find(power => power.nome === expanded) || { nome: expanded }] : []),
      ];
    }),
  ];
  const grants = trailRitualGrants({ classe, trilha, nex, versatileTrail });
  const rituals = [...new Set([...learned, ...grants.keys()])];
  return { ...bio, skills, abilities, rituals, inventory, slotsUsed, capacity, chrome, load, baseSan: caps.san, currentSan, sanCap };
}

function BioMonitor({ character, data }) {
  const condition = { dying: "Morrendo", stable: "Estabilizado", dead: "Morto" }[character.sheet_json?.health?.condition];
  return <div className="master-bio">
    <p className="master-bio-class">{data.classe}{condition ? ` · ${condition}` : ""}</p>
    {data.temporaryPV > 0 && <p>Coração reforçado · {data.temporaryPV} PV temporários</p>}
    <section className="master-bio-resources" aria-label="Recursos">
      {data.resources.map(([label, current, max]) => <div className="master-resource" key={label} data-resource={label}>
        <span>{label}</span>
        <progress aria-label={label} value={Math.max(0, Math.min(current, max))} max={Math.max(1, max)} />
        <strong>{current}<span> / {max}</span></strong>
      </div>)}
    </section>
    <dl className="master-attribute-wheel" aria-label="Atributos">
      {ATTR_KEYS.map(attr => <div className="master-attribute-node" key={attr} data-attribute={attr}>
        <dt>{attr}</dt><dd>{data.attrs[attr]}</dd>
      </div>)}
    </dl>
    <section className="master-bio-stats" aria-label="Defesa e limites">
      <dl className="master-metrics">
        <div><dt>NEX</dt><dd>{data.nex}%</dd></div>
        <div><dt>Limite PE</dt><dd>{data.limits.pe}</dd></div>
        <div><dt>Deslocamento</dt><dd>{data.limits.move} m</dd></div>
      </dl>
      <div className="master-bio-defense"><span>Defesa total</span><strong>{data.defense}</strong></div>
      <dl className="master-reactions" aria-label="Reações de defesa">
        <div><dt>Esquiva</dt><dd>{data.reactions.dodge ?? "—"}</dd></div>
        <div><dt>Bloqueio</dt><dd>{data.reactions.block === null ? "—" : `${data.reactions.block} RD`}</dd></div>
        <div><dt>Contra-ataque</dt><dd>{data.reactions.counter ?? "—"}</dd></div>
      </dl>
    </section>
  </div>;
}

function CharacterCard({ character, contentPack, combatScene, onOpen }) {
  const portrait = characterPortrait(character.sheet_json?.portrait);
  const initials = character.name.trim().split(/\s+/).slice(0, 2).map(name => name[0]).join("").toLocaleUpperCase("pt-BR");
  return <article className="master-card master-character-card">
    <div className="master-card-portrait">
      {portrait
        ? <img src={portrait} alt={`Retrato de ${character.name}`} loading="lazy" decoding="async" />
        : <span aria-hidden="true">{initials}</span>}
    </div>
    <div className="master-card-body">
      <h2>{character.name}</h2>
      <BioMonitor character={character} data={readSheet(character.sheet_json || {}, contentPack, false, combatScene)} />
      <button className="master-button" type="button" onClick={onOpen} aria-label={`Ver ficha de ${character.name}`}>Ver ficha</button>
    </div>
  </article>;
}

function CharacterDetails({ row, data, chromeScene, combatScene, ownTurn, saveChrome }) {
  const sheet = row.sheet_json || {};
  const portrait = characterPortrait(sheet.portrait);
  return <article className="master-card master-full-sheet">
    <h2>{row.name}</h2>
    <BioMonitor character={row} data={data} />
    <section className="master-sheet-section" aria-label="Perfil">
      {portrait && <img className="master-portrait" src={portrait} alt={`Retrato de ${row.name}`} />}
      <h3>Perfil</h3>
      <p>{[data.origin, data.trilha].filter(Boolean).join(" · ") || "Arquétipo em criação"}</p>
      <p>{classInfo[data.classe].prof}</p>
      {sheet.description && <p className="master-description">{sheet.description}</p>}
      <p>Prestígio {sheet.prestigio || 0}{sheet.affinity?.element ? ` · Afinidade ${sheet.affinity.element} (${sheet.affinity.active ? "ativa" : "inativa"})` : ""}</p>
      {data.chrome && <ChromePanel key={row.id} gear={normalizeChromeGear(sheet.gear)} base={data.baseSan}
        effectiveCap={data.sanCap} permanentLoss={sheet.sanPermanentLoss || 0} san={data.currentSan}
        manager scene={chromeScene} combatScene={combatScene || sheet.gear?.manualCombatScene}
        ownTurn={ownTurn === undefined || ownTurn === row.owner_id}
        onChange={(gear, san, note) => saveChrome(row, gear, san, note)} />}
    </section>
    <section className="master-sheet-section">
      <h3>Perícias</h3>
      <table><thead><tr><th>Perícia</th><th>Grau</th><th>Bônus</th></tr></thead>
        <tbody>{data.skills.map(skill => <tr key={skill.nome}>
          <th scope="row">{skill.nome} <small>({skill.attr})</small></th>
          <td>{TRAINING_LABEL[skill.grade]}</td><td>{skill.bonus >= 0 ? "+" : ""}{skill.bonus}</td>
        </tr>)}</tbody>
      </table>
    </section>
    <section className="master-sheet-section">
      <h3>Habilidades e poderes</h3>
      {data.abilities.map((ability, i) => <details key={`${ability.nome}:${i}`}>
        <summary>{ability.nome}{ability.nex ? ` · NEX ${ability.nex}%` : ""}</summary>
        {ability.desc && <p>{ability.desc}</p>}
      </details>)}
    </section>
    <section className="master-sheet-section">
      <h3>Rituais</h3>
      {!data.rituals.length && <p>Sem rituais aprendidos.</p>}
      {data.rituals.map(name => {
        const ritual = ritualByName.get(name);
        return <details key={name}><summary>{name}{ritual ? ` · ${ritual.circulo}º círculo` : ""}</summary>
          {ritual && <><p>{ritual.elemento} · {ritual.custoBase} PE · {ritual.alcance}</p>
            <p>{ritual.desc}</p>
            {ritual.discente?.desc && <p>{ritual.discente.desc}</p>}
            {ritual.verdadeiro?.desc && <p>{ritual.verdadeiro.desc}</p>}</>}
        </details>;
      })}
    </section>
    <section className="master-sheet-section">
      <h3>Inventário</h3><p>{data.slotsUsed} / {data.capacity} espaços</p>
      {data.inventory.map((item, index) => <details key={item.id ?? index}>
        <summary>{item.nome} · categoria {categoryLabels[item.cat] || item.cat || "0"}{item.equipped ? " · Equipado" : ""}</summary>
        <p>{item.espacos ?? 0} espaços{item.dano ? ` · Dano ${item.dano}` : ""}</p>
        {item.modificacoes?.length > 0 && <p>Modificações: {item.modificacoes.join(", ")}</p>}
        {item.maldicoes?.length > 0 && <p>Maldições: {item.maldicoes.join(", ")}</p>}
      </details>)}
    </section>
  </article>;
}

export default function MasterCharacters({ missionId, contentPack, chromeScene = "", combatScene = "", ownTurn }) {
  const { rows, loading, error, connected, updateCharacter } = useCampaignCharacters(missionId);
  const [openId, setOpenId] = useState("");
  const selected = rows.find(row => row.id === openId);
  async function saveChrome(row, gear, san, note) {
    updateCharacter(await saveCampaignChrome(row, gear, san, note));
  }
  return <section className="master-content" aria-label="Personagens da campanha">
    <div className="master-heading">
      <h1>Personagens</h1>
      <p role="status">{loading ? "Carregando fichas…" : connected ? "Atualização em tempo real" : "Atualização periódica"}</p>
    </div>
    {error && <p role="alert">{error}</p>}
    {selected ? <>
      <button className="master-button" type="button" onClick={() => setOpenId("")}>← Voltar aos personagens</button>
      <CharacterDetails row={selected} data={readSheet(selected.sheet_json || {}, contentPack, true, combatScene)}
        chromeScene={chromeScene} combatScene={combatScene} ownTurn={ownTurn} saveChrome={saveChrome} />
    </> : <>
      {!loading && !rows.length && !error && <p>Nenhuma ficha vinculada à campanha.</p>}
      <div className="master-character-grid">{rows.map(character => <CharacterCard key={character.id}
        character={character} contentPack={contentPack} combatScene={combatScene} onOpen={() => setOpenId(character.id)} />)}</div>
    </>}
  </section>;
}
