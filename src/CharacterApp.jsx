import TabletopCombatDialog from "./components/TabletopCombatDialog";
import CampaignHome from "./components/CampaignHome";
import { CampaignInvites, RedeemCampaignInvite } from "./components/CampaignInvites";
import MasterCharacters from "./components/MasterCharacters";
import "./components/MasterWorkspace.css";
import { cleanupDeletedCampaignUploads } from "./services/campaignUploads";
import ChoiceLibrary from "./components/ChoiceLibrary";
import ClassAbilityUse from "./components/ClassAbilityUse";
import EquipmentAbilityUse from "./components/EquipmentAbilityUse";
import ActionChoices from "./components/ActionChoices";
import { abilityChoices, elementalInventoryItems, inventoryActionChoices } from "./domain/actionChoices";
import FollowUpAttack from "./components/FollowUpAttack";
import {
  classPowerRequirement, maxTrainingRank, paranormalSlotRequirement, powerAcquisitionNex,
  powersFromOtherClasses, rankSteps, resolvePowerTraining, skillEntitlements, skillProgress, trainingGrades, validParanormalChoices,
} from "./domain/powerChoices";
import { useTurnActions } from "./hooks/useTurnActions";
import { abilityActions } from "./domain/turnActions";
import { categoryLabels, isExclusiveTrailRitual, requisitionError, ritualCanReact, ritualCastingRules, ritualChoosesElement, ritualLearningError, ritualLearningSlots, sealRitualCircle, trailRitualGrants, turnEffortError } from "./domain/sheetLimits";
import { ritualParameters, ritualResistance } from "./data/ritualResistance";
import { effectPool, effectiveRituals, physicalDamageTypes, ritualBonuses, ritualEffect } from "./domain/ritualEffects";
import { useRitualEffects } from "./hooks/useRitualEffects";
import RitualEffects from "./components/RitualEffects";
import { configuredRitualTarget, defaultRitualTarget, ritualAttackWeapon, ritualChoiceDetail, ritualItemTarget, ritualModes } from "./domain/ritualTargets";
import ChromePanel from "./components/ChromePanel";
import { chromeCount, chromeLoad, chromeSanCap, chromeSkillBonuses, chromeSkillDice, normalizeChromeGear } from "./domain/chrome";
import { useAuth } from "./auth/AuthProvider";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "./lib/supabase";
import { useMissionBestiary } from "./hooks/useMissionBestiary";
import MissionLibrary, { BestiaryArtwork } from "./components/MissionLibrary";
import ActionConditions from "./components/ActionConditions";
import CombatInitiative from "./components/CombatInitiative";
import MonsterSheet, { monsterAttributes } from "./components/MonsterSheet";
import { resolveCombatMonster } from "./lib/combatBestiary";
import { CURSED_ITEM_GROUP } from "./data/cursedItems";
import {
  AFFINITY_ELEMENTS, KIT_SKILLS, equipmentSkillFields, equipmentSlot, handsUsed, requiredHands, heldItems, passiveSkillBonuses, STARTING_AFFINITY, STARTING_HEALTH, STARTING_REST,
  applyParanormalSanityLoss, characterResourceCaps, gearBonuses, livingBlood, firstAidDT, observeDyingTurn, recordDyingTurn, resetHealthScene, stabilize, recoverResource, restRecovery, trainingProgress,
} from "./domain/characterPlay";

import {
  ATTR_KEYS,
  NEX_VALUES,
  TRAINING_BONUS,
  TRAINING_LABEL,
  TRAINING_THEME,
  classBaseAbilities,
  classInfo,
  classPowers,
  colors,
  createDefaultSkillState,
  getPowerSlots,
  getUnlocksForNexRange,
  itemsCatalog,
  originDescription,
  originPowerDesc,
  originPowerName,
  originsData,
  paranormalPowers,
  powerMilestones,
  rituaisCatalog,
  rulesByClass,
  skillsCatalog,
  trilhasData,
} from "./data/gameData";
import {
  CURSE_ELEMENT,
  CURSE_FULL_DESC,
  ELEMENT_COLORS,
  MOD_FULL_DESC,
  OPPRESSOR_ELEMENTS,
  ammoFitsWeapon,
  applyAmmoEffects,
  applyFavoriteWeapon,
  applyItemCurses,
  applyItemModifications,
  applyWorkWeapon,
  formatCrit,
  parseCrit,
  canChooseAmmoCaliber,
  getAllowedCursesForItem,
  getAllowedModsForItem,
  inventoryItemDescription,
  removeInvalidAmmoLinks,
  repairLegacyCurseDamage,
  swornAmmoAttack,
  weaponAmmoName,
} from "./domain/itemRules";
import { useDialogFocus } from "./hooks/useDialogFocus";
import { useMissionCombat } from "./hooks/useMissionCombat";
import { combatEncounterTime, combatHasEnded } from "./domain/tabletopCombat";
import { createCharacterSaveQueue } from "./services/characterStore";
import SyncStatus from "./components/SyncStatus";
import { CharacterProfile } from "./components/CharacterProfile";
import { isUuid, normalizeRole } from "./domain/roles";
import { MapTargetButton } from "./components/TurnDock";
const VirtualTabletop = React.lazy(() => import('./components/VirtualTabletop'));

const EMPTY_COMBAT_LIST = [];
const STARTING_ATTRIBUTES = { FOR: 1, AGI: 2, INT: 2, VIG: 2, PRE: 2 };

function startingResources(classe, attrs) {
  const rule = rulesByClass[classe];
  return { pvAtual: rule.pvBase + attrs.VIG, peAtual: rule.peBase + attrs.PRE, sanAtual: rule.sanBase };
}

const STARTING_RESOURCES = startingResources("Combatente", STARTING_ATTRIBUTES);
const guidedClassAbilities = new Set(["Ataque Especial", "Eclético", "Perito"]);

const emptyMonsterDraft = {
  id: "",
  name: "",
  vd: "",
  type: "",
  defense: "",
  hp: "",
  senses: "",
  resistances: "",
  vulnerabilities: "",
  traitsText: "",
  actionsText: "",
  attributes: {},
  movement: "",
  initiative: "",
  disturbingPresence: "",
  fortitude: "",
  reflexes: "",
  will: "",
  immunities: "",
  skills: "",
  size: "",
  element: "",
};

function slugifyMonsterName(value) {
  return String(value || "monstro")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function parseLines(value) {
  return String(value || "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

function parseMonsterActions(value) {
  return parseLines(value).map((line) => {
    const [rawName, ...rest] = line.split(":");
    const name = rawName?.trim() || "Acao";
    return {
      name,
      type: "Custom",
      text: rest.join(":").trim() || line,
    };
  });
}

function monsterFromDraft(draft) {
  return {
    id: draft.id || `custom-${slugifyMonsterName(draft.name)}-${Date.now()}`,
    custom: true,
    name: draft.name.trim(),
    vd: Number(draft.vd) || 0,
    type: draft.type.trim() || "Ameaca customizada",
    defense: draft.defense.trim(),
    hp: draft.hp.trim(),
    senses: draft.senses.trim(),
    resistances: draft.resistances.trim(),
    vulnerabilities: draft.vulnerabilities.trim(),
    attributes: draft.attributes,
    ...Object.fromEntries(monsterFields.map(([field]) => [field, draft[field].trim()])),
    traits: parseLines(draft.traitsText),
    actions: parseMonsterActions(draft.actionsText),
  };
}

const monsterFields = [
  ["movement", "Deslocamento (m)"], ["initiative", "Iniciativa"],
  ["size", "Tamanho"], ["element", "Elemento"], ["fortitude", "Fortitude"],
  ["reflexes", "Reflexos"], ["will", "Vontade"], ["immunities", "Imunidades"], ["skills", "Perícias"],
  ["disturbingPresence", "Presença Perturbadora"],
];

function itemCategoryAndSpace(item) {
  const category = categoryLabels[item.cat] ?? item.cat;
  return `Categoria ${category} · ${item.espacos} ${item.espacos === 1 ? "espaço" : "espaços"}`;
}

function itemCombatDetails(item) {
  return [
    item.dano && `Dano ${item.dano}`,
    item.critico && `Crítico ${item.critico}`,
    item.alcance && `Alcance ${item.alcance}`,
    item.tipo && `Tipo ${item.tipo}`,
  ].filter(Boolean).join(" · ");
}

const itemLibraryFilters = [
  { id: "", label: "Todos" },
  { id: "weapons", label: "Armas" },
  { id: "ammo", label: "Munições" },
  { id: "armor", label: "Proteções" },
  { id: "general", label: "Geral" },
  { id: "cursed", label: CURSED_ITEM_GROUP },
];

function itemLibraryGroup(group) {
  if (group.startsWith("Armas ")) return "weapons";
  if (group === "Munição") return "ammo";
  if (group === "Proteção") return "armor";
  if (group === CURSED_ITEM_GROUP) return "cursed";
  return "general";
}

const itemsByName = new Map(itemsCatalog.map(item => [item.nome, item]));
const searchText = value => value.toLocaleLowerCase("pt-BR").normalize("NFD").replace(/\p{Diacritic}/gu, "");
const catalogItemNames = new Set(itemsCatalog.map(item => searchText(item.nome)));
const isRitualComponent = item => item?.nome === "Componentes Ritualísticos";

function canEditItemUpgrades(item) {
  const base = itemsByName.get(item.nome);
  return getAllowedModsForItem(base).length > 0 || getAllowedCursesForItem(base).length > 0 || canChooseAmmoCaliber(base);
}

const favoriteWeaponNames = new Set(itemsCatalog.filter(item =>
  item.grupo.startsWith("Armas ") || ["Arcabuz dos Moretti", "Coletora"].includes(item.nome)
).map(item => item.nome));
const paranormalToolNames = new Set(itemsCatalog.filter(item =>
  ["Itens Paranormais", CURSED_ITEM_GROUP].includes(item.grupo) && Number(item.cat) > 0
).map(item => item.nome));
const workWeapons = itemsCatalog.filter(item => item.grupo.startsWith("Armas ") && item.grupo !== "Armas Pesadas");
const generalEquipment = item => {
  const group = item.grupo || itemsByName.get(item.nome)?.grupo;
  return group && itemLibraryGroup(group) === "general";
};

const trainingGradeNames = { destreinado: "Destreinado", treinado: "Treinado", veterano: "Veterano", expert: "Expert" };
const CAMPAIGN_LIMIT = 10;
const campaignFields = "id, name, description, content_pack, created_by";
const campaignFieldsWithCombat = `${campaignFields}, combat_turns_enabled`;
const ritualsByName = new Map(rituaisCatalog.map(ritual => [ritual.nome, ritual]));
const ritualCirclesByName = new Map(rituaisCatalog.map(ritual => [ritual.nome, ritual.circulo]));
const getRitualCircles = names => names.map(name => ritualCirclesByName.get(name)).filter(Number.isInteger);

const firearmsByName = new Map(itemsCatalog.filter(item => item.firearmHands).map(item => [item.nome, item.firearmHands]));

function coronhadaDamage(item) {
  const hands = firearmsByName.get(item.nome);
  return hands === 1 ? "1d4" : hands === 2 ? "1d6" : "";
}

const itemLibraryOptions = itemsCatalog.map(item => ({
  id: item.nome,
  nome: item.nome,
  subtitle: [item.grupo, item.elemento, itemCategoryAndSpace(item)].filter(Boolean).join(" · "),
  details: itemCombatDetails(item),
  desc: item.desc,
  filter: itemLibraryGroup(item.grupo),
  item,
}));

const styles = {
  selectField: {
    width: "100%",
  },
  popupOverlay: {
    position: "fixed",
    inset: 0,
    background: "rgba(0, 0, 0, 0.72)",
    backdropFilter: "blur(6px)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 10010,
    padding: "20px",
  },
  popupBox: {
    width: "100%",
    maxWidth: "720px",
    background: "rgba(10, 10, 16, 0.94)",
    border: `1px solid ${colors.brand}33`,
    borderRadius: "16px",
    padding: "24px",
    boxShadow: "0 0 24px rgba(0, 229, 255, 0.18)",
  },
  popupItem: {
    background: "rgba(0,0,0,0.35)",
    borderLeft: `3px solid ${colors.brand}`,
    padding: "12px",
    borderRadius: "0 8px 8px 0",
    marginBottom: "10px",
  },
  body: {
    color: colors.text,
    fontFamily: "'Share Tech Mono', monospace",
    minHeight: "100vh",
    display: "flex",
    backgroundColor: colors.background,
  },
  sidebar: {
    width: "74px",
    background: "rgba(0, 0, 0, 0.88)",
    borderRight: `1px solid ${colors.brand}33`,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    padding: "18px 0",
    gap: "24px",
    zIndex: 100,
    backdropFilter: "blur(10px)",
    position: "fixed",
    height: "100vh",
    overflowY: "auto",
    overflowX: "hidden",
  },
  navBtn: {
    background: "none",
    border: "none",
    color: "#444",
    cursor: "pointer",
    fontSize: "28px",
    transition: "0.2s ease",
    outline: "none",
  },
  mainContent: {
    flex: 1,
    marginLeft: "74px",
    padding: "20px",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    zIndex: 2,
    width: "calc(100% - 74px)",
  },
  container: {
    maxWidth: "980px",
    width: "100%",
    display: "flex",
    flexDirection: "column",
    gap: "24px",
  },
  statusBox: {
    width: "100%",
    background: colors.surface,
    padding: "24px",
    border: `1px solid ${colors.border}`,
    boxShadow: "0 10px 50px rgba(0,0,0,0.9)",
    margin: "0 auto",
    backdropFilter: "blur(5px)",
    borderRadius: "16px",
  },
  sectionTitle: {
    color: colors.brand,
    borderBottom: `1px solid ${colors.brand}33`,
    paddingBottom: "10px",
    margin: "0 0 20px 0",
    letterSpacing: "2px",
    fontSize: "18px",
  },
  infoRow: {
    display: "flex",
    justifyContent: "space-between",
    gap: "15px",
    marginBottom: "20px",
    borderBottom: `1px solid ${colors.border}`,
    paddingBottom: "15px",
    flexWrap: "wrap",
  },
  dataBlock: {
    flex: 1,
    minWidth: "140px",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: "5px",
  },
  btnStep: {
    background: "none",
    border: "1px solid #333",
    color: "#fff",
    cursor: "pointer",
    padding: "4px 8px",
    fontSize: "12px",
    fontFamily: "inherit",
    borderRadius: "6px",
  },
  inputField: {
    padding: 0,
    background: "none",
    border: "none",
    color: colors.brand,
    fontFamily: "inherit",
    fontSize: "20px",
    fontWeight: "bold",
    width: "50px",
    textAlign: "center",
    outline: "none",
  },
  inputSmall: {
    padding: 0,
    background: "none",
    border: "none",
    color: "#d5d5d5",
    fontFamily: "inherit",
    fontSize: "12px",
    width: "42px",
    textAlign: "center",
    borderBottom: "1px dashed #333",
    outline: "none",
  },
  attrLabel: { color: "#666", fontSize: "11px", textTransform: "uppercase" },
  attrValue: {
    color: colors.brand,
    fontSize: "26px",
    fontWeight: "bold",
    textShadow: colors.glow,
  },
  mandalaContainer: {
    position: "relative",
    width: "520px",
    height: "520px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    margin: "0 auto",
    boxShadow: "0 20px 60px rgba(0,0,0,0.9)",
    borderRadius: "50%",
    maxWidth: "100%",
  },
  centralSymbol: {
    position: "absolute",
    width: "530px",
    height: "520px",
    zIndex: 1,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    mixBlendMode: "screen",
    maxWidth: "100%",
  },
  attributeNode: {
    position: "absolute",
    width: "76px",
    height: "76px",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(5, 5, 7, 0.98)",
    borderRadius: "50%",
    border: `1px solid ${colors.border}`,
    zIndex: 10,
    cursor: "pointer",
    boxShadow: "0 0 15px rgba(0,0,0,0.8)",
  },
  habCard: {
    background: "rgba(0, 0, 0, 0.4)",
    padding: "15px",
    marginBottom: "10px",
    borderLeft: `3px solid ${colors.brand}`,
    borderRadius: "0 8px 8px 0",
  },
  tabGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
    gap: "14px",
  },
  summaryCard: {
    background: "rgba(0,0,0,0.42)",
    border: `1px solid ${colors.border}`,
    borderRadius: "12px",
    padding: "14px",
  },
};

function StatusControl({ label, current, max, setCurrent, color }) {
  const visualPercentage = max <= 0 ? 0 : Math.min((current / max) * 100, 100);
  const updateCur = (val) => setCurrent((prev) => Math.max(0, prev + val)); // 👈 Agora não barra mais no limite máximo!

  return (
    <div
      role="group"
      aria-label={label}
      className="sheet-resource"
      style={{ color }}
    >
      <div
        className="sheet-resource-label"
      >
        {label}
      </div>
      <button style={styles.btnStep} aria-label={`Reduzir 5 de ${label}`} onClick={() => updateCur(-5)}>
        {"<<"}
      </button>
      <button style={styles.btnStep} aria-label={`Reduzir 1 de ${label}`} onClick={() => updateCur(-1)}>
        {"<"}
      </button>
      <div
        style={{
          flex: 1,
          height: "14px",
          background: "#000",
          border: "1px solid #222",
          position: "relative",
          overflow: "hidden",
          borderRadius: "6px",
        }}
      >
        <div
          style={{
            height: "100%",
            width: `${visualPercentage}%`,
            backgroundColor: color,
            boxShadow: `0 0 10px ${color}`,
            transition: "width 0.3s ease",
          }}
        />
      </div>
      <button style={styles.btnStep} aria-label={`Aumentar 1 de ${label}`} onClick={() => updateCur(1)}>
        {">"}
      </button>
      <button style={styles.btnStep} aria-label={`Aumentar 5 de ${label}`} onClick={() => updateCur(5)}>
        {">>"}
      </button>
      <div className="sheet-resource-value">
        <span>{current}</span> <span style={{ color: "#444" }}>/</span>{" "}
        <span style={{ color: "#fff", fontWeight: "bold" }}>{max}</span>
      </div>
    </div>
  );
}

function TabGlyph({ tab, active }) {
  const stroke = active ? "#00e5ff" : "#3a3f46";
  const glow = active ? "drop-shadow(0 0 6px rgba(0,229,255,0.55))" : "none";
  const common = {
    width: 24,
    height: 24,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke,
    strokeWidth: 1.8,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    style: { filter: glow, transition: "all .2s ease" },
  };

  if (tab === "status") {
    return (
      <svg {...common}>
        <polygon points="12 2.5 21.5 12 12 21.5 2.5 12 12 2.5" />
        <line x1="12" y1="7.5" x2="12" y2="16.5" />
        <line x1="7.5" y1="12" x2="16.5" y2="12" />
      </svg>
    );
  }
  if (tab === "classe") {
    return (
      <svg {...common}>
        <path d="M12 3.5 20 8v8l-8 4.5L4 16V8L12 3.5Z" />
        <path d="M8.5 10.5h7M8.5 13.5h7" />
      </svg>
    );
  }
  if (tab === "poderes") {
    return <svg {...common}><path d="m13 2-8 12h6l-1 8 9-12h-6z" /></svg>;
  }
  if (tab === "perfil") {
    return <svg {...common}><circle cx="12" cy="8" r="3" /><path d="M5 20v-2a7 5 0 0 1 14 0v2z" /></svg>;
  }
  if (tab === "pericias") {
    return (
      <svg {...common}>
        <rect x="4" y="4" width="6" height="6" />
        <rect x="14" y="4" width="6" height="6" />
        <rect x="4" y="14" width="6" height="6" />
        <rect x="14" y="14" width="6" height="6" />
      </svg>
    );
  }
  if (tab === "inventario") {
    return (
      <svg {...common}>
        <rect x="5" y="7" width="14" height="14" rx="2.5" />
        <path d="M9 7V5.8A2.2 2.2 0 0 1 11.2 3.6h1.6A2.2 2.2 0 0 1 15 5.8V7" />
        <line x1="9" y1="12.5" x2="15" y2="12.5" />
      </svg>
    );
  }
  if (tab === "bestiario") {
    return (
      <svg {...common}>
        <path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3V4Z" />
        <path d="M8 8h7M8 12h8M8 16h5" />
        <path d="M18 7h1.5A1.5 1.5 0 0 1 21 8.5V20" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <path d="M4 6h8l-2 4H2l2-4Zm8 8h8l-2 4h-8l2-4Z" />
      <path d="M9 10 7 14M17 10l2-4" />
    </svg>
  );
}

export default function AppContent({ campaignInvite = "", onCloseCampaignInvite } = {}) {
  const { signOut, role, user } = useAuth();
  const normalizedRole = normalizeRole(role);
  const isAdmin = normalizedRole === "admin";
  const storageKey = useMemo(() => `asa-sheet-v2:${user.id}`, [user.id]);


  // ==========================================
  // 1. TODOS OS ESTADOS (useState) PRIMEIRO!
  // ==========================================
  const [nex, setNex] = useState(5);
  const [deslocamento, setDeslocamento] = useState(9);
  const [defArmadura, setDefArmadura] = useState(0);
  const [defOutros, setDefOutros] = useState(0);
  const [origin, setOrigin] = useState("Acadêmico");
  const [originLocked, setOriginLocked] = useState(false);
  const [setupStep, setSetupStep] = useState(1);
  const [setupComplete, setSetupComplete] = useState(false);
  const [initialResourcesPending, setInitialResourcesPending] = useState(false);
  const [portrait, setPortrait] = useState("");
  const [tokenImage, setTokenImage] = useState("");
  const [description, setDescription] = useState("");

  const [attrs, setAttrs] = useState(STARTING_ATTRIBUTES);
  const [pvAtual, setPvAtual] = useState(STARTING_RESOURCES.pvAtual);
  const [peAtual, setPeAtual] = useState(STARTING_RESOURCES.peAtual);
  const [gear,setGear] = useState({installed:[], origin:"", chips:0});
  const [swimming, setSwimming] = useState(false);
  const [chromeSkillContext, setChromeSkillContext] = useState({});
  const [chromeCheck, setChromeCheck] = useState({ skill: "", result: "" });
  const [{ current: sanAtual, permanentLoss: sanPermanentLoss, checks: paranormalChecks }, setSanity] =
    useState({ current: STARTING_RESOURCES.sanAtual, permanentLoss: 0, checks: [] });
  const [paranormalNotice, setParanormalNotice] = useState("");
  const paranormalResultsRef = useRef(null);
  const revealParanormalResult = useRef(false);
  const setSanAtual = useCallback(next => {
    setSanity(previous => ({ ...previous, current: typeof next === "function" ? next(previous.current) : next }));
  }, []);
  useEffect(() => {
    if (!revealParanormalResult.current || !paranormalResultsRef.current) return;
    revealParanormalResult.current = false;
    paranormalResultsRef.current.scrollIntoView?.({ block: "nearest" });
  }, [paranormalChecks, paranormalNotice]);
  const [health, setHealth] = useState(STARTING_HEALTH);
  const [rest, setRest] = useState(STARTING_REST);
  const [affinity, setAffinity] = useState(STARTING_AFFINITY);
  const [affinityDraft, setAffinityDraft] = useState("");
  const [testElement, setTestElement] = useState("");

  const [classe, setClasse] = useState("Combatente");
  const [trilha, setTrilha] = useState(rulesByClass.Combatente.defaultTrilha);
  const [favoriteWeaponId, setFavoriteWeaponId] = useState("");
  const [favoriteOnAdd, setFavoriteOnAdd] = useState(false);
  const [paranormalToolItemId, setParanormalToolItemId] = useState("");
  const [paranormalToolOnAdd, setParanormalToolOnAdd] = useState(false);
  const [itemDiscountChoices, setItemDiscountChoices] = useState({});
  const [itemDiscountsOnAdd, setItemDiscountsOnAdd] = useState({});
  const [workWeaponName, setWorkWeaponName] = useState("");
  const [crimeCompensaItemId, setCrimeCompensaItemId] = useState("");
  const [preparedOnAdd, setPreparedOnAdd] = useState(false);
  const [classSkillChoices, setClassSkillChoices] = useState(["", ""]);
  const [skillStates, setSkillStates] = useState(createDefaultSkillState);

  const [selectedPowers, setSelectedPowers] = useState([]);
  const [versatility, setVersatility] = useState(null);
  const [powerPicker, setPowerPicker] = useState(null);
  const [powerDetails, setPowerDetails] = useState({});
  const hasLockedPowers = Object.values(powerDetails).some(details => details?.locked === true);
  const [selectedParanormalPowers, setSelectedParanormalPowers] = useState([]);
  const [nexPopup, setNexPopup] = useState(null);

  const [campaignAllies, setAliadosCampanha] = useState([]);

  const [customBestiary, setCustomBestiary] = useState([]);
  const [customBestiaryReady, setCustomBestiaryReady] = useState("");
  const [monsterDraft, setMonsterDraft] = useState(emptyMonsterDraft);
  const [selectedBestiaryId, setSelectedBestiaryId] = useState("");
  const [selectedMission, setSelectedMission] = useState("");
  const campaignModeKey = `asa-campaign-player-view:${user.id}`;
  const [playerViewCampaigns, setPlayerViewCampaigns] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(campaignModeKey)) || {};
    } catch {
      return {};
    }
  });
  useEffect(() => {
    try { localStorage.setItem(campaignModeKey, JSON.stringify(playerViewCampaigns)); }
    catch { /* The mode still applies in this session if browser storage is unavailable. */ }
  }, [campaignModeKey, playerViewCampaigns]);
  const [missions, setMissions] = useState([]);
  const [ownCampaignRoles, setOwnCampaignRoles] = useState({});
  const [homeSection, setHomeSection] = useState("characters");
  const [homeAdminOpen, setHomeAdminOpen] = useState(false);
  const [masterWorkspace, setMasterWorkspace] = useState(false);
  const [masterTab, setMasterTab] = useState("characters");
  const [deleteCampaignDraft, setDeleteCampaignDraft] = useState(null);
  const [deletingCampaign, setDeletingCampaign] = useState(false);
  const deleteInProgress = useRef(false);
  const ownedCampaignCount = missions.filter(mission => mission.created_by === user.id).length;
  const selectedCampaign = missions.find(mission => mission.id === selectedMission);
  function canManageCampaign(mission) {
    return Boolean(mission && (isAdmin || mission.created_by === user.id || ownCampaignRoles[mission.id] === "dm"));
  }
  const canManageSelectedCampaign = canManageCampaign(selectedCampaign);
  const [preMissionReady, setPreMissionReady] = useState(false);
  // Opening a personal sheet never grants the master console, even for admins.
  const personalSheet = preMissionReady && !masterWorkspace;
  const playerView = Boolean(playerViewCampaigns[selectedMission]) || (personalSheet && canManageSelectedCampaign);
  const isDM = canManageSelectedCampaign && !playerView;
  const canUseAdminPanel = !playerView && (isAdmin || isDM);
  const inMasterWorkspace = masterWorkspace && isDM;
  useEffect(() => {
    if (masterWorkspace && !isDM) setMasterWorkspace(false);
  }, [masterWorkspace, isDM]);
  const contentPack = selectedCampaign?.content_pack || "generic";
  const combatTurnsEnabled = selectedCampaign?.combat_turns_enabled !== false;
  const [combatSettingsAvailable, setCombatSettingsAvailable] = useState(false);
  const [missionDraft, setMissionDraft] = useState(null);
  const [creatingMission, setCreatingMission] = useState(false);
  const [effortDraft, setEffortDraft] = useState({ name: "", cost: "", reaction: false, minimum: false });
  const [effortError, setEffortError] = useState("");
  const missionBestiary = useMissionBestiary(selectedMission, isDM, contentPack);
  const bestiaryStorageKey = `asa-bestiary-v2:${user.id}:${selectedMission}`;
  const [remoteCharactersReady, setRemoteCharactersReady] = useState(false);
  const [hydratedCharacterId, setHydratedCharacterId] = useState("");
  const [syncStatus, setSyncStatus] = useState({ state: "loading", message: "Carregando suas fichas…" });
  const [campaignError, setCampaignError] = useState("");
  const [missionMembers, setMissionMembers] = useState([]);
  const [playerCharacters, setPlayerCharacters] = useState([]);
  const [selectedCharacterId, setSelectedCharacterId] = useState("");
  const [characterSheets, setCharacterSheets] = useState({});
  const [adminProfiles, setAdminProfiles] = useState([]);
  const [adminCharacters, setAdminCharacters] = useState([]);
  const [adminLoading, setAdminLoading] = useState(false);
  const [linkingCharacterId, setLinkingCharacterId] = useState("");
  const [unlockingCharacterPower, setUnlockingCharacterPower] = useState("");
  const [transferringCharacterId, setTransferringCharacterId] = useState("");
  const [transferDestinations, setTransferDestinations] = useState({});
  const [transferError, setTransferError] = useState(null);
  const [adminNotice, setAdminNotice] = useState("");
  const adminNoticeRef = useRef(null);
  const actionIdentity = useRef(null);
  actionIdentity.current = `${selectedMission}:${selectedCharacterId}`;
  const missionCombat = useMissionCombat(isUuid(selectedMission) ? selectedMission : null);
  const rodadaAtual = missionCombat.state?.rodada || 1;
  const combatParticipants = missionCombat.state?.participants || EMPTY_COMBAT_LIST;
  const [attempt,setAttempt]=useState(null);
  const confirmedCast=useRef(null);
  const castKey=[selectedMission,selectedCharacterId,missionCombat.state?.reset_at,rodadaAtual,missionCombat.state?.turn_index].join("/");
  useEffect(()=>setAttempt(null),[castKey]);
  const turnOrder = missionCombat.state?.turn_order || EMPTY_COMBAT_LIST;
  const endedCombat = combatHasEnded(missionCombat.state);
  const turnIndex = missionCombat.state?.turn_index || 0;
  const turnDoneBy = missionCombat.state?.turn_done_by || EMPTY_COMBAT_LIST;
  const visibleCombatLogs = missionCombat.logs;
  const appendCombatLog = missionCombat.appendLogs;
  const saveQueue = useMemo(() => createCharacterSaveQueue({
    ownerId: user.id, storage: window.localStorage, onStatus: setSyncStatus,
    save: async (id, revision, snapshot) => {
      const { data, error } = await supabase.rpc("asa_save_character", {
        p_character_id: id, p_expected_revision: revision, p_name: snapshot.nomePersonagem,
        p_sheet: { ...snapshot, schemaVersion: 1 },
      });
      if (error) throw error;
      return data;
    },
  }), [user.id]);

  function exportDrafts() {
    const blob = new Blob([JSON.stringify({ pending: saveQueue.exportPending(), legacy: localStorage.getItem(storageKey), archived: localStorage.getItem(`asa-conflicts-v1:${user.id}`), characterSheets }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a"); link.href = url; link.download = "asa-fichas-backup.json"; link.click();
    URL.revokeObjectURL(url);
  }
  const syncIndicator = <SyncStatus status={syncStatus} error={campaignError || missionCombat.error}
    onRetry={() => { void saveQueue.flush(); void missionCombat.refresh(); if (!remoteCharactersReady) void loadRemoteCampaignData(); }} onExport={exportDrafts} onReload={() => {
      try {
        saveQueue.archivePending();
        window.location.reload();
      } catch {
        setCampaignError("O navegador não conseguiu arquivar a cópia. Exporte o backup antes de sair da tela.");
      }
    }} />;

  const [rituaisSelecionados, setRituaisSelecionados] = useState([]);
  const [ritualElements, setRitualElements] = useState({});
  const [ritualElementDraft, setRitualElementDraft] = useState("");
  const castingRitual = useRef(false);
  const [ritualCastPending, setRitualCastPending] = useState(false);
  const [alvosRituais, setAlvosRituais] = useState({});
  const [camouflagedRituals, setCamouflagedRituals] = useState({});
  const [versoesRituais, setVersoesRituais] = useState({});
  const [isRitualModalOpen, setIsRitualModalOpen] = useState(false);
  const [filtroElemento, setFiltroElemento] = useState("Todos");
  const [filtroCirculo, setFiltroCirculo] = useState("Todos");
  const [ritualSearch, setRitualSearch] = useState("");
  const [ritualHealingRolls, setRitualHealingRolls] = useState({});
  const [ritualEffectDrafts, setRitualEffectDrafts] = useState({});
  const [quickenedRitualRound, setQuickenedRitualRound] = useState("");
  const [allRitualAllies, setRitualAllies] = useState([]);
  const [localRitualEffects, setLocalRitualEffects] = useState([]);
  const [ritualDamageType, setRitualDamageType] = useState("balístico");
  const [applyingRitualDamage, setApplyingRitualDamage] = useState(false);
  const [ritualTestContext, setRitualTestContext] = useState("");

  const [nomePersonagem, setNomePersonagem] = useState("");
  const [efeitoRitual, setEfeitoRitual] = useState(null);

  const [prestigio, setPrestigio] = useState(0);
  const [inventario, setInventario] = useState([]);
  const [itemAcquisition, setItemAcquisition] = useState("ordem");
  const [itemLibraryOpen, setItemLibraryOpen] = useState(false);

  const [itemBaseSelecionado, setItemBaseSelecionado] = useState(null);
  const [editingItemId, setEditingItemId] = useState(null);
  const inventoryEditorHeading = useRef(null);
  const [itemRitual, setItemRitual] = useState("");
  const [itemRitualElement, setItemRitualElement] = useState("");
  const [componentElementDraft, setComponentElementDraft] = useState("");
  const [itemCastDrafts, setItemCastDrafts] = useState({});
  const [draftItemSkills, setDraftItemSkills] = useState({});
  const [draftHeavyCaliber, setDraftHeavyCaliber] = useState(false);
  const [modsSelecionadas, setModsSelecionadas] = useState([]);
  const [maldicoesSelecionadas, setMaldicoesSelecionadas] = useState([]);
  const [infoModal, setInfoModal] = useState(null);

  function openInfoModal(kind, keys, startIndex = 0) {
    setInfoModal({
      kind,
      keys,
      index: startIndex,
    });
  }

  function getInfoEntry(modal) {
    if (!modal || !modal.keys?.length) return null;
    const key = modal.keys[modal.index];
    if (modal.kind === "mod") {
      return {
        title: `Modificação: ${key}`,
        text: MOD_FULL_DESC[key] || key,
      };
    }
    return {
      title: `Maldição: ${key}`,
      text: CURSE_FULL_DESC[key] || key,
    };
  }

  function restartCharacterSetup() {
    if (
      !window.confirm(
        "Recomeçar seleção inicial? Origem e Classe serão desbloqueadas."
      )
    ) {
      return;
    }
    if (tabletopMode) setActiveTab("status");
    setSetupComplete(false);
    setSetupStep(1);
    setOriginLocked(false);
  }

  const [expandedDesc, setExpandedDesc] = useState({});
  const [viewportWidth, setViewportWidth] = useState(
    typeof window !== "undefined" ? window.innerWidth : 1280
  );

  const closeDialogs = useCallback(() => { setInfoModal(null); setIsRitualModalOpen(false); setNexPopup(null); setPowerPicker(null); setItemLibraryOpen(false); setMissionDraft(null); if (!deleteInProgress.current) setDeleteCampaignDraft(null); }, []);
  useDialogFocus(powerPicker ? "power-library" : itemLibraryOpen ? "item-library" : infoModal ? "info" : isRitualModalOpen ? "ritual" : nexPopup ? "nex" : missionDraft ? "mission-create" : deleteCampaignDraft ? "campaign-delete" : null, closeDialogs);
  const [activeTab, setActiveTab] = useState("status");
  const [archetypeSection, setArchetypeSection] = useState("profile");
  const [tabletopPanel, setTabletopPanel] = useState("");
  const tabletopReturnTab = useRef("status");
  const tabletopMode = activeTab === "mesa";
  const [editingAttr, setEditingAttr] = useState(null);
  const [attrDraft, setAttrDraft] = useState("");
  const [attrError, setAttrError] = useState("");
  const [skillsError, setSkillsError] = useState("");
  const [profileError, setProfileError] = useState("");

  const errorTimerRef = useRef(null);
  const skillsTimerRef = useRef(null);
  const profileTimerRef = useRef(null);
  const prevNexRef = useRef(5);
  const prevCharacterIdRef = useRef("");
  const isMobile = viewportWidth <= 900;
  const isSmallMobile = viewportWidth <= 520;
  const showDesktopWorkspace = (tabletopMode ? tabletopPanel : activeTab) === "status" && viewportWidth >= 1200;
  const bestiaryEntries = useMemo(
    () => [...missionBestiary.entries, ...(customBestiaryReady === bestiaryStorageKey ? customBestiary : [])],
    [missionBestiary.entries, customBestiary, customBestiaryReady, bestiaryStorageKey]
  );
  const selectedBestiary = useMemo(
    () =>
      bestiaryEntries.find((monster) => monster.id === selectedBestiaryId) ||
      bestiaryEntries[0],
    [bestiaryEntries, selectedBestiaryId]
  );
  const alreadyJoinedCombat = combatParticipants.some(p => p.userId === user.id &&
    (p.characterId ? p.characterId === selectedCharacterId : p.nome === getActiveCharacterName()));

  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    if (!user) return;
    loadRemoteCampaignData();
    void cleanupDeletedCampaignUploads().catch(() => {});
  }, [user]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(bestiaryStorageKey);
      const parsed = saved ? JSON.parse(saved) : [];
      setCustomBestiary(Array.isArray(parsed) ? parsed : []);
    } catch {
      setCustomBestiary([]);
    } finally {
      setCustomBestiaryReady(bestiaryStorageKey);
    }
  }, [bestiaryStorageKey]);

  useEffect(() => {
    if (customBestiaryReady !== bestiaryStorageKey || !selectedMission) return;
    try {
      localStorage.setItem(bestiaryStorageKey, JSON.stringify(customBestiary));
    } catch {
      // Se o navegador bloquear armazenamento local, o bestiario customizado fica so nesta sessao.
    }
  }, [bestiaryStorageKey, customBestiary, customBestiaryReady]);

  useEffect(() => {
    if (homeAdminOpen) loadAdminPanelData();
  }, [homeAdminOpen, canUseAdminPanel, selectedMission]);

  useEffect(() => {
    if (adminNotice) adminNoticeRef.current?.focus();
  }, [adminNotice]);

  function getActiveCharacterName() {
    const selected = playerCharacters.find((c) => c.id === selectedCharacterId);
    if (selected?.nome?.trim()) return selected.nome.trim();
    if (nomePersonagem?.trim()) return nomePersonagem.trim();
    return user.email.split("@")[0];
  }

  function createInitialCharacterSnapshot(characterName = "") {
    return {
      nomePersonagem: characterName,
      nex: 5,
      deslocamento: 9,
      defArmadura: 0,
      defOutros: 0,
      origin: "Acadêmico",
      originLocked: false,
      setupComplete: false,
      initialResourcesPending: true,
      attrs: STARTING_ATTRIBUTES,
      ...STARTING_RESOURCES,
      sanPermanentLoss: 0,
      paranormalChecks: [],
      portrait: "",
      tokenImage: "",
      description: "",
      gear: {installed:[], origin:"", chips:0},
      health: STARTING_HEALTH,
      rest: STARTING_REST,
      affinity: STARTING_AFFINITY,
      classe: "Combatente",
      trilha: rulesByClass.Combatente.defaultTrilha,
      favoriteWeaponId: "",
      paranormalToolItemId: "",
      itemDiscountChoices: {},
      workWeaponName: "",
      crimeCompensaItemId: "",
      classSkillChoices: ["", ""],
      skillStates: createDefaultSkillState(),
      selectedPowers: [],
      versatility: null,
      selectedParanormalPowers: [],
      powerDetails: {},
      rituaisSelecionados: [],
      ritualElements: {},
      localRitualEffects: [],
      prestigio: 0,
      inventario: [],
    };
  }

  function buildCharacterSnapshot() {
    return {
      nomePersonagem,
      nex,
      deslocamento,
      defArmadura,
      defOutros,
      origin,
      originLocked,
      setupComplete,
      initialResourcesPending,
      portrait,
      tokenImage,
      description,
      attrs,
      pvAtual,
      peAtual,
      sanAtual,
      sanPermanentLoss,
      paranormalChecks,
      health,
      rest,
      affinity,
      gear,
      classe,
      trilha,
      favoriteWeaponId,
      paranormalToolItemId,
      itemDiscountChoices,
      workWeaponName,
      crimeCompensaItemId,
      classSkillChoices,
      skillStates,
      selectedPowers,
      selectedParanormalPowers,
      powerDetails,
      versatility,
      rituaisSelecionados,
      ritualElements,
      localRitualEffects,
      prestigio,
      inventario,
    };
  }

  function applyCharacterSnapshot(data) {
    if (!data) return;
    const initial = data.initialResourcesPending === true;
    data = { ...createInitialCharacterSnapshot(""), ...data };
    setSetupStep(1);
    setInitialResourcesPending(initial && !data.setupComplete);
    setPortrait(typeof data.portrait === "string" && /^data:image\/(?:webp|png);base64,[A-Za-z0-9+/=]+$/.test(data.portrait) ? data.portrait : "");
    setTokenImage(typeof data.tokenImage === "string" && data.tokenImage.length <= 360_000 &&
      /^data:image\/(?:webp|png);base64,[A-Za-z0-9+/=]+$/.test(data.tokenImage) ? data.tokenImage : "");
    setDescription(typeof data.description === "string" ? data.description : "");
    setEditingAttr(null);
    setAttrError("");
    setArchetypeSection("profile");
    setNomePersonagem(data.nomePersonagem || "");
    setVersatility(data.versatility);
    setPowerPicker(null);
    setItemLibraryOpen(false);
    resetInventoryDraft();
    setInfoModal(null);
    if (data.nex) {
      prevNexRef.current = data.nex;
      setNex(data.nex);
    }
    if (typeof data.deslocamento === "number") setDeslocamento(data.deslocamento);
    if (typeof data.defArmadura === "number") setDefArmadura(data.defArmadura);
    if (typeof data.defOutros === "number") setDefOutros(data.defOutros);
    if (data.origin) setOrigin(data.origin);
    if (typeof data.originLocked === "boolean") setOriginLocked(data.originLocked);
    if (typeof data.setupComplete === "boolean") setSetupComplete(data.setupComplete);
    if (data.attrs) setAttrs(data.attrs);
    setLocalRitualEffects(Array.isArray(data.localRitualEffects) ? data.localRitualEffects : []);
    setRitualEffectDrafts({});
    setRitualTestContext("");
    if (typeof data.pvAtual === "number") setPvAtual(data.pvAtual);
    if (typeof data.peAtual === "number") setPeAtual(data.peAtual);
    setGear(normalizeChromeGear(data.gear));
    setSwimming(false);
    setChromeSkillContext({});
    setChromeCheck({ skill: "", result: "" });
    setSanity({
      current: typeof data.sanAtual === "number" ? data.sanAtual : STARTING_RESOURCES.sanAtual,
      permanentLoss: Number.isSafeInteger(data.sanPermanentLoss) ? Math.max(0, data.sanPermanentLoss) : 0,
      checks: Array.isArray(data.paranormalChecks) ? data.paranormalChecks.filter(check =>
        check && typeof check.id === "string" && typeof check.name === "string" &&
        Number.isSafeInteger(check.cost) && check.cost > 0).map(check => ({
          ...check,
          element: check.element ?? ritualsByName.get(check.name)?.elemento,
        })) : [],
    });
    revealParanormalResult.current = false;
    setParanormalNotice("");
    setCamouflagedRituals({});
    setHealth({ ...STARTING_HEALTH, ...data.health });
    setRest({ ...STARTING_REST, ...data.rest });
    setAffinity({ ...STARTING_AFFINITY, ...data.affinity });
    setAffinityDraft("");
    setTestElement("");
    if (data.classe) setClasse(data.classe);
    if (data.trilha) setTrilha(data.trilha);
    setFavoriteWeaponId(data.favoriteWeaponId == null ? "" : String(data.favoriteWeaponId));
    setFavoriteOnAdd(false);
    setParanormalToolItemId(data.paranormalToolItemId == null ? "" : String(data.paranormalToolItemId));
    setParanormalToolOnAdd(false);
    setItemDiscountChoices(data.itemDiscountChoices || {});
    setItemDiscountsOnAdd({});
    setWorkWeaponName(data.workWeaponName || "");
    setCrimeCompensaItemId(String(data.crimeCompensaItemId || ""));
    if (Array.isArray(data.classSkillChoices)) setClassSkillChoices(data.classSkillChoices);
    const loadedSkills = { ...createDefaultSkillState(), ...data.skillStates };
    const { automatic } = skillEntitlements(data.origin, data.classe || "Combatente", data.classSkillChoices || [], data.attrs?.INT || 0);
    for (const name of automatic) {
      loadedSkills[name] = { ...loadedSkills[name], trainingSteps: rankSteps(loadedSkills, name, automatic) };
    }
    setSkillStates(loadedSkills);
    setPowerDetails(data.powerDetails || {});
    if (Array.isArray(data.selectedPowers)) setSelectedPowers(data.selectedPowers);
    if (Array.isArray(data.selectedParanormalPowers))
      setSelectedParanormalPowers(data.selectedParanormalPowers);
    if (Array.isArray(data.rituaisSelecionados)) setRituaisSelecionados(data.rituaisSelecionados);
    setRitualElements(data.ritualElements || {});
    setRitualElementDraft("");
    setVersoesRituais({});
    setAlvosRituais({});
    setItemCastDrafts({});
    if (typeof data.prestigio === "number") setPrestigio(data.prestigio);
    if (Array.isArray(data.inventario)) {
      setInventario(removeInvalidAmmoLinks(data.inventario.filter(item => item.nome !== "Coronhada")
        .map(item => repairLegacyCurseDamage(item, itemsByName.get(item.nome)))));
    }
  }

  async function createRemoteCharacter(characterName) {
    const cleanName = characterName?.trim();
    if (!cleanName) return null;
    const { data, error } = await supabase
      .from("characters")
      .insert([
        {
          owner_id: user.id,
          mission_id: null,
          name: cleanName,
          sheet_json: createInitialCharacterSnapshot(cleanName),
        },
      ])
      .select("id, name, mission_id, sheet_json, owner_id, revision")
      .single();

    if (error) {
      setCampaignError("Não foi possível criar o personagem. Nenhuma ficha local substituiu a gravação no servidor.");
      return null;
    }

    saveQueue.seed(data.id, data.revision, data.sheet_json);
    setCampaignError("");
    setPlayerCharacters((prev) => [
      ...prev.filter((item) => item.id !== data.id),
      { id: data.id, nome: data.name, missionId: data.mission_id, remote: true },
    ]);
    setCharacterSheets((prev) => ({ ...prev, [data.id]: data.sheet_json || {} }));
    return data;
  }

  async function loadRemoteCampaignData({ keepCurrent = false } = {}) {
    if (!keepCurrent) setRemoteCharactersReady(false);
    try {
      const [campaignResult, characterResult, roleResult] = await Promise.all([
        supabase.from("missions").select(campaignFieldsWithCombat).order("created_at", { ascending: true }),
        supabase.from("characters").select("id, name, mission_id, sheet_json, owner_id, revision").eq("owner_id", user.id).order("updated_at", { ascending: false }),
        supabase.from("asa_mission_members").select("mission_id, role").eq("user_id", user.id),
      ]);
      const missingCombatColumn = ["42703", "PGRST204"].includes(campaignResult.error?.code) &&
        campaignResult.error?.message?.includes("combat_turns_enabled");
      const missionResult = missingCombatColumn
        ? await supabase.from("missions").select(campaignFields).order("created_at", { ascending: true })
        : campaignResult;
      if (missionResult.error || characterResult.error) throw missionResult.error || characterResult.error;
      const missingRoleColumn = ["42703", "PGRST204"].includes(roleResult.error?.code) && roleResult.error?.message?.includes("role");
      if (roleResult.error && !missingRoleColumn) throw roleResult.error;
      setOwnCampaignRoles(Object.fromEntries((roleResult.data || []).map(row => [row.mission_id, row.role])));
      setCombatSettingsAvailable(!missingCombatColumn);
      const missionRows = missionResult.data || [];
      const rows = characterResult.data || [];
      setMissions(missionRows);
      setSelectedMission(previous => missionRows.some(mission => mission.id === previous) ? previous : "");
      setPlayerCharacters(rows.map((item) => ({ id: item.id, nome: item.name, missionId: item.mission_id, remote: true })));
      setCharacterSheets(Object.fromEntries(rows.map((item) => [item.id, saveQueue.seed(item.id, item.revision, item.sheet_json || {})])));
      setSelectedCharacterId((prev) => rows.some((c) => c.id === prev) ? prev : rows[0]?.id || "");
      setRemoteCharactersReady(true);
      setCampaignError("");
      if (!saveQueue.hasPending()) setSyncStatus({ state: "saved", message: "Suas fichas estão sincronizadas." });
      return true;
    } catch {
      setCampaignError("Não foi possível carregar suas campanhas e fichas. Confira a conexão e tente novamente.");
      setSyncStatus({ state: "error", message: "Carregamento não concluído." });
      return false;
    }
  }

  async function createMission(event) {
    event.preventDefault();
    const name = missionDraft?.name.trim();
    if (!name || creatingMission || ownedCampaignCount >= CAMPAIGN_LIMIT) return;
    setCampaignError("");
    setCreatingMission(true);
    try {
      const { data, error } = await supabase.from("missions").insert({
        name, created_by: user.id, content_pack: "generic",
        ...(combatSettingsAvailable && { combat_turns_enabled: missionDraft.turns }),
      }).select(combatSettingsAvailable ? campaignFieldsWithCombat : campaignFields).single();
      if (error) throw error;
      setMissions(previous => [...previous, data]);
      setSelectedMission(data.id);
      setMissionDraft(null);
    } catch (error) {
      if (error?.message?.includes("campaign limit reached")) {
        await loadRemoteCampaignData();
        setMissionDraft(null);
        setCampaignError("Você já atingiu o limite de 10 campanhas. Exclua uma para criar outra.");
      } else {
        setCampaignError("Não foi possível criar a campanha.");
      }
    } finally {
      setCreatingMission(false);
    }
  }

  async function deleteOwnedCampaign(event) {
    event.preventDefault();
    const campaign = missions.find(mission => mission.id === deleteCampaignDraft?.id);
    if (deleteInProgress.current || campaign?.created_by !== user.id || deleteCampaignDraft?.name !== campaign.name) return;
    deleteInProgress.current = true;
    setDeletingCampaign(true);
    setCampaignError("");
    try {
      const pending = await Promise.all(playerCharacters
        .filter(character => character.missionId === campaign.id)
        .map(character => saveQueue.flush(character.id)));
      if (pending.includes(false)) {
        setCampaignError("Resolva as alterações pendentes das suas fichas antes de excluir a campanha.");
        return;
      }
      const { error } = await supabase.rpc("asa_delete_campaign", { p_mission_id: campaign.id });
      if (error) throw error;

      setMissions(previous => previous.filter(mission => mission.id !== campaign.id));
      setPlayerCharacters(previous => previous.map(character =>
        character.missionId === campaign.id ? { ...character, missionId: null } : character));
      setSelectedMission("");
      setDeleteCampaignDraft(null);
      await loadRemoteCampaignData();
      try {
        await cleanupDeletedCampaignUploads();
      } catch {
        setCampaignError("Campanha excluída. O site tentará limpar os arquivos restantes no próximo login.");
      }
    } catch {
      setCampaignError("Não foi possível confirmar a exclusão da campanha. Verifique a conexão e tente novamente.");
    } finally {
      deleteInProgress.current = false;
      setDeletingCampaign(false);
    }
  }

  async function linkCharacterToMission(character, missionId) {
    if (!isAdmin || !canUseAdminPanel || !missionId || linkingCharacterId) return;
    setLinkingCharacterId(character.id);
    setCampaignError("");
    try {
      const { error } = await supabase.rpc("asa_admin_link_character_mission", {
        p_character_id: character.id,
        p_mission_id: missionId,
        p_previous_mission_id: character.mission_id ?? null,
      });
      if (error) {
        setCampaignError(error.code === "40001"
          ? "O vínculo mudou em outra sessão. Atualize o painel e tente novamente."
          : "Não foi possível vincular o personagem à missão.");
        return;
      }
      setPlayerCharacters(previous => previous.map(item => item.id === character.id ? { ...item, missionId } : item));
      await loadAdminPanelData();
    } catch {
      setCampaignError("Não foi possível confirmar o vínculo à missão. Atualize o painel antes de tentar novamente.");
    } finally {
      setLinkingCharacterId("");
    }
  }

  async function transferCharacter(character, nextOwnerId) {
    if (!isAdmin || !canUseAdminPanel || transferringCharacterId || !nextOwnerId || nextOwnerId === character.owner_id) return;
    const destination = adminProfiles.find(profile => profile.id === nextOwnerId);
    if (!destination) return;
    const report = message => setTransferError({ id: character.id, message });
    setTransferringCharacterId(character.id);
    setTransferError(null);
    setCampaignError("");
    setAdminNotice("");
    try {
      if (character.owner_id === user.id && !(await saveQueue.flush(character.id))) {
        report("Salve as alterações pendentes da ficha antes de transferir.");
        return;
      }
      const { error } = await supabase.rpc("asa_admin_transfer_character", {
        p_character_id: character.id,
        p_previous_owner_id: character.owner_id,
        p_new_owner_id: nextOwnerId,
      });
      if (error) {
        report({
          "40001": "O dono da ficha mudou em outra sessão. Atualize o painel e tente novamente.",
          "42501": "A transferência exige uma sessão de administrador ativa.",
          P0002: "A ficha ou a conta de destino não está mais disponível. Atualize o painel.",
        }[error.code] || "O servidor recusou a transferência. Atualize o painel e tente novamente.");
        return;
      }
    } catch {
      report("A conexão caiu durante a transferência. Atualize o painel para conferir o dono atual.");
      return;
    } finally {
      setTransferringCharacterId("");
    }

    setAdminCharacters(previous => previous.map(item => item.id === character.id ? { ...item, owner_id: nextOwnerId } : item));
    setTransferDestinations(previous => ({ ...previous, [character.id]: "" }));
    setAdminNotice(`Ficha de ${character.name} transferida para ${destination.email || "a conta selecionada"}.`);
    await loadAdminPanelData();
    if (character.owner_id === user.id || nextOwnerId === user.id) await loadRemoteCampaignData();
  }

  async function setMissionAccess(profileId, allowed) {
    const { error } = await supabase.rpc("asa_set_mission_member", { p_mission_id: selectedMission, p_user_id: profileId, p_allowed: allowed });
    if (error) { setCampaignError("Não foi possível atualizar o acesso à missão."); return; }
    await loadAdminPanelData();
  }

  async function setCampaignRole(profileId, nextRole) {
    if (!isAdmin || !selectedCampaign) return;
    if (!nextRole) return setMissionAccess(profileId, false);
    const { error } = await supabase.rpc("asa_set_mission_role", {
      p_mission_id: selectedCampaign.id,
      p_user_id: profileId,
      p_role: nextRole,
    });
    if (error) {
      setCampaignError("Não foi possível atualizar o papel na campanha.");
      return;
    }
    await loadAdminPanelData();
  }

  function canUnlockCharacterPowers(missionId) {
    return !personalSheet && !playerViewCampaigns[missionId] && (isAdmin || canManageCampaign(missions.find(mission => mission.id === missionId)));
  }

  async function unlockCharacterPower(characterId, missionId, slot, revision) {
    if (!canUnlockCharacterPowers(missionId) || unlockingCharacterPower) return;
    setUnlockingCharacterPower(`${characterId}:${slot}`);
    setCampaignError("");
    const ownCharacter = playerCharacters.some(character => character.id === characterId);
    try {
      if (ownCharacter && !(await saveQueue.flush(characterId))) return;
      const { data, error } = await supabase.rpc("asa_unlock_character_power", {
        p_character_id: characterId,
        p_slot: String(slot),
        p_expected_revision: ownCharacter ? saveQueue.revisionFor(characterId) : revision,
      });
      if (error) throw error;
      const details = data.sheet_json?.powerDetails || {};
      setAdminCharacters(previous => previous.map(character => character.id === characterId
        ? { ...character, power_details: details, revision: data.revision } : character));
      if (ownCharacter) {
        const snapshot = saveQueue.seed(characterId, data.revision, data.sheet_json);
        setCharacterSheets(previous => ({ ...previous, [characterId]: snapshot }));
        if (actionIdentity.current.endsWith(`:${characterId}`)) setPowerDetails(snapshot.powerDetails || {});
      }
    } catch (error) {
      setCampaignError(error?.code === "40001" ? "A ficha foi atualizada. Confira o estado da escolha e tente novamente."
        : "Não foi possível desbloquear esse poder.");
      if (error?.code === "40001" && !ownCharacter) await loadAdminPanelData();
    } finally {
      setUnlockingCharacterPower("");
    }
  }

  async function loadAdminPanelData() {
    if (!canUseAdminPanel) return;
    setAdminLoading(true);
    try {
      const [profiles, characters, members] = await Promise.all([
        supabase.from("profiles").select("id, email, role").order("email"),
        supabase.from("characters")
          .select("id, owner_id, name, mission_id, revision, nex:sheet_json->nex, classe:sheet_json->>classe, trilha:sheet_json->>trilha, power_details:sheet_json->powerDetails, powers:sheet_json->selectedPowers, paranormal_powers:sheet_json->selectedParanormalPowers, versatility:sheet_json->versatility")
          .order("updated_at", { ascending: false }),
        supabase.from("asa_mission_members").select("mission_id, user_id, role"),
      ]);
      const currentMembers = (members.data || []).filter(member => member.mission_id === selectedMission);
      if (!profiles.error) setAdminProfiles((profiles.data || []).filter(profile =>
        isAdmin || currentMembers.some(member => member.user_id === profile.id)));
      if (!characters.error) setAdminCharacters((characters.data || []).filter(character =>
        isAdmin || character.mission_id === selectedMission));
      if (!members.error) setMissionMembers(currentMembers);
      if (profiles.error || characters.error || members.error) setCampaignError("Falha ao carregar parte do painel administrativo.");
    } catch {
      setCampaignError("Não foi possível atualizar o painel administrativo.");
    } finally {
      setAdminLoading(false);
    }
  }

  async function updateProfileRole(profileId, nextRole) {
    if (!isAdmin) {
      alert("Apenas administradores podem trocar roles.");
      return;
    }
    const { error } = await supabase.rpc("admin_update_profile_role", {
      target_profile_id: profileId,
      next_role: nextRole,
    });
    if (error) {
      alert(`Falha ao atualizar role: ${error.message}`);
      return;
    }
    loadAdminPanelData();
  }

  async function emitCombatFlow(event, payload) {
    return missionCombat.action(event, {
      ...payload,
      ...(event === "JOIN" && payload.userId === user.id ? { characterId: selectedCharacterId } : {}),
    });
  }

  async function sendMonsterActionToLog(participant, action) {
    if (!isDM || !participant || !action) return;
    await appendCombatLog([
      {
        master_only: true,
        personagem: participant.nome,
        acao: `${action.type ? `${action.type} - ` : ""}${action.name}: ${action.text}`,
        rodada: rodadaAtual,
      },
    ]);
  }

  function updateMonsterDraft(field, value) {
    setMonsterDraft((prev) => ({ ...prev, [field]: value }));
  }

  function saveCustomMonster() {
    if (!monsterDraft.name.trim()) {
      alert("Informe o nome do monstro.");
      return;
    }
    const monster = monsterFromDraft(monsterDraft);
    setCustomBestiary(prev => monsterDraft.id ? prev.map(item => item.id === monster.id ? monster : item) : [...prev, monster]);
    setSelectedBestiaryId(monster.id);
    setMonsterDraft(emptyMonsterDraft);
  }

  function editCustomMonster(monster) {
    setMonsterDraft({ ...emptyMonsterDraft, ...monster, traitsText: (monster.traits || []).join("\n"),
      actionsText: (monster.actions || []).map(action => action.name + ": " + action.text).join("\n") });
  }

  function removeCustomMonster(monsterId) {
    setCustomBestiary((prev) => prev.filter((monster) => monster.id !== monsterId));
    setMonsterDraft(prev => prev.id === monsterId ? emptyMonsterDraft : prev);
    if (selectedBestiaryId === monsterId) setSelectedBestiaryId("");
  }

  async function resetCombatTable() {
    if (!isDM) return;
    if (!window.confirm("Resetar combate? A rodada, ordem, participantes e timeline visivel voltam ao zero.")) {
      return;
    }
    if (!(await emitCombatFlow("RESET", { round: 1 }))) return;
    await appendCombatLog([
      {
        personagem: "SISTEMA A.S.A.",
        acao: "Combate resetado pelo mestre. Mesa limpa e rodada reiniciada.",
        rodada: 1,
      },
    ]);
  }

  async function endCombat() {
    if (!isDM || !combatTurnsEnabled || (!combatParticipants.length && !turnOrder.length)) return;
    if (!window.confirm("Encerrar o combate e liberar a iniciativa? O histórico fica salvo.")) return;
    await emitCombatFlow("END", {});
  }

  // ==========================================
  // 2. CÁLCULOS E DERIVAÇÕES (Agora é seguro usar as variáveis!)
  // ==========================================
  const patenteInfo = useMemo(() => {
    if (prestigio >= 200)
      return {
        nome: "Agente de Elite",
        credito: "Ilimitado",
        limite: { I: 3, II: 3, III: 3, IV: 2 },
      };
    if (prestigio >= 100)
      return {
        nome: "Oficial de Operações",
        credito: "Alto",
        limite: { I: 3, II: 3, III: 2, IV: 1 },
      };
    if (prestigio >= 50)
      return {
        nome: "Agente Especial",
        credito: "Médio",
        limite: { I: 3, II: 2, III: 1, IV: 0 },
      };
    if (prestigio >= 20)
      return {
        nome: "Operador",
        credito: "Médio",
        limite: { I: 3, II: 1, III: 0, IV: 0 },
      };
    return {
      nome: "Recruta",
      credito: "Baixo",
      limite: { I: 2, II: 0, III: 0, IV: 0 },
    };
  }, [prestigio]);

  const hasMission = isUuid(selectedMission);
  const characterInMission = hasMission &&
    playerCharacters.some(character => character.id === selectedCharacterId && character.missionId === selectedMission);
  const remoteRituals = useRitualEffects(characterInMission ? selectedMission : "",
    preMissionReady && selectedCharacterId === hydratedCharacterId ? selectedCharacterId : "", missionCombat.logs[0]?.id);
  const activeRitualEffects = effectiveRituals(characterInMission ? remoteRituals.rows : localRitualEffects, {
    scene: missionCombat.state?.reset_at, round: rodadaAtual,
  });
  const ritualBuffs = ritualBonuses(activeRitualEffects);
  const effectiveAttrs = Object.fromEntries(ATTR_KEYS.map(key => [key, attrs[key] + (ritualBuffs.attributes[key] || 0)]));

  const isTecnico =
    classe === "Especialista" && trilha === "Técnico" && nex >= 10;
  const forEfetiva = effectiveAttrs.FOR + (isTecnico ? effectiveAttrs.INT : 0);
  const capacidadeBase = forEfetiva <= 0 ? 2 : forEfetiva * 5;
  const temMochilaMilitar = inventario.some(item => item.nome === "Mochila Militar");
  const cargaMaxima = capacidadeBase + (temMochilaMilitar ? 2 : 0);
  const modsDisponiveis = getAllowedModsForItem(itemBaseSelecionado, modsSelecionadas);
  const maldicoesDisponiveis = getAllowedCursesForItem(itemBaseSelecionado);
  const canUseCursedItems = [
    "Agente Especial",
    "Oficial de Operações",
    "Agente de Elite",
  ].includes(patenteInfo.nome);
  function modificationSelectionError(mod) {
    const opposed = { Discreta: "Reforçada", Reforçada: "Discreta" }[mod];
    return itemBaseSelecionado?.grupo === "Proteção" && modsSelecionadas.includes(opposed)
      ? "Discreta e Reforçada são incompatíveis na mesma proteção." : "";
  }

  function curseSelectionError(curse) {
    if (!canUseCursedItems) return "Disponível a partir da patente Agente Especial.";
    if (!maldicoesDisponiveis.includes(curse)) return "Esta maldição não é compatível com o item selecionado.";
    if (curse.startsWith("Proteção Elemental (") &&
      maldicoesSelecionadas.some(selected => selected !== curse && selected.startsWith("Proteção Elemental ("))) {
      return "Escolha um único elemento para Proteção Elemental.";
    }
    const element = CURSE_ELEMENT[curse];
    const conflicts = maldicoesSelecionadas.some(selected => {
      const other = CURSE_ELEMENT[selected];
      return OPPRESSOR_ELEMENTS[other] === element || OPPRESSOR_ELEMENTS[element] === other;
    });
    return conflicts ? "Não é permitido combinar maldições de elementos opressores." : "";
  }

  function selectItemUpgrade(kind, key, selected) {
    const modification = kind === "mod";
    if (!(modification ? modsDisponiveis : maldicoesDisponiveis).includes(key)) return false;
    const error = selected && (modification ? modificationSelectionError(key) : curseSelectionError(key));
    if (error) {
      alert(error);
      return false;
    }
    const update = modification ? setModsSelecionadas : setMaldicoesSelecionadas;
    update(previous => selected
      ? previous.includes(key) ? previous : [...previous, key]
      : previous.filter(value => value !== key && (key !== "Função Adicional" || value !== "Aprimorado (função adicional)")));
    return true;
  }

  const customItemName = itemBaseSelecionado?.custom ? itemBaseSelecionado.nome.trim().replace(/\s+/g, " ") : "";
  const customItemNameReserved = Boolean(itemBaseSelecionado?.custom &&
    (catalogItemNames.has(searchText(customItemName)) || sealRitualCircle({ nome: customItemName })));
  const upgradeBase = useMemo(() => {
    if (!itemBaseSelecionado) return null;
    if (itemBaseSelecionado.custom) {
      if (!customItemName || customItemNameReserved) return null;
      return {
        custom: true,
        nome: customItemName,
        grupo: "Itens Operacionais",
        cat: itemBaseSelecionado.cat,
        espacos: Number(itemBaseSelecionado.espacos),
        desc: itemBaseSelecionado.desc.trim(),
      };
    }
    return {
      nome: itemBaseSelecionado.nome,
      cat: itemBaseSelecionado.cat,
      espacos: itemBaseSelecionado.espacos,
      dano: itemBaseSelecionado.dano || "",
      critico: itemBaseSelecionado.critico || "",
      alcance: itemBaseSelecionado.alcance || "",
      tipo: itemBaseSelecionado.tipo || "",
      desc: itemBaseSelecionado.desc || "",
      ...(itemBaseSelecionado.elemento && { elemento: itemBaseSelecionado.elemento }),
    };
  }, [itemBaseSelecionado, customItemName, customItemNameReserved]);
  const previewItem = useMemo(() => {
    if (!upgradeBase) return null;
    let next = upgradeBase;
    if (elementalInventoryItems.has(next.nome)) next = { ...next, elemento: componentElementDraft };
    if (modsSelecionadas.length > 0) {
      next = applyItemModifications(next, modsSelecionadas);
    }
    if (maldicoesSelecionadas.length > 0) {
      next = applyItemCurses(next, maldicoesSelecionadas);
    }
    const seal = sealRitualCircle(next);
    if ((seal || maldicoesSelecionadas.includes("Conjuração")) && itemRitual) {
      const elementLabel = itemRitualElement ? ` (${itemRitualElement})` : "";
      const label = seal ? "Ritual do selo" : "Ritual de Conjuração";
      next = { ...next, desc: `${next.desc}\n\n${label}: ${itemRitual}${elementLabel}.`,
        curseRitual: itemRitual, curseRitualElement: itemRitualElement };
    }
    return next;
  }, [upgradeBase, modsSelecionadas, maldicoesSelecionadas, itemRitual, itemRitualElement, componentElementDraft]);
  const draftSkillFields = previewItem ? equipmentSkillFields({ ...previewItem, ...draftItemSkills }) : [];
  const draftKitSkill = previewItem?.nome === "Kit de Perícia" ? draftSkillFields.find(choice => choice.field === "kitSkill") : null;
  const otherDraftSkillFields = draftSkillFields.filter(choice => choice !== draftKitSkill);
  const draftSkillBonus = draftSkillFields.some(choice => choice.requiredForEquip);
  const canEquipDraft = editingItemId === null && draftSkillBonus && !equipmentSlotFull(previewItem) &&
    draftSkillFields.every(choice => !choice.requiredForEquip || draftItemSkills[choice.field]);

  useEffect(() => {
    if (canUseCursedItems || editingItemId !== null) return;
    if (maldicoesSelecionadas.length > 0) setMaldicoesSelecionadas([]);
  }, [canUseCursedItems, editingItemId, maldicoesSelecionadas]);

  useEffect(() => {
    if (editingItemId !== null) inventoryEditorHeading.current?.focus();
  }, [editingItemId]);

  useEffect(() => {
    if (!selectedCharacterId && playerCharacters.length > 0) {
      setSelectedCharacterId(playerCharacters[0].id);
    }
  }, [selectedCharacterId, playerCharacters]);

  useEffect(() => {
    const administrativeView = isDM && activeTab === "mesa" && isUuid(selectedMission);
    if (!selectedCharacterId && !administrativeView) {
      setPreMissionReady(false);
    }
  }, [selectedMission, selectedCharacterId, isDM, activeTab]);

  useEffect(() => {
    if (!selectedCharacterId || !remoteCharactersReady || prevCharacterIdRef.current === selectedCharacterId) return;
    const snapshot = characterSheets[selectedCharacterId];
    if (!snapshot) return;
    applyCharacterSnapshot(snapshot);
    prevCharacterIdRef.current = selectedCharacterId;
    setHydratedCharacterId(selectedCharacterId);
  }, [selectedCharacterId, remoteCharactersReady, characterSheets]);

  useEffect(() => {
    if (!selectedCharacterId || !preMissionReady || !remoteCharactersReady || hydratedCharacterId !== selectedCharacterId) return;
    const snapshot = buildCharacterSnapshot();
    setCharacterSheets((prev) => ({ ...prev, [selectedCharacterId]: snapshot }));
    saveQueue.enqueue(selectedCharacterId, snapshot);
    const timer = setTimeout(() => { void saveQueue.flush(); }, 700);
    return () => clearTimeout(timer);
  }, [hydratedCharacterId, saveQueue, 
    selectedCharacterId,
    preMissionReady,
    nomePersonagem,
    nex,
    deslocamento,
    defArmadura,
    defOutros,
    origin,
    originLocked,
    setupComplete,
    initialResourcesPending,
    portrait,
    tokenImage,
    description,
    attrs,
    pvAtual,
    peAtual,
    sanAtual,
    sanPermanentLoss,
    paranormalChecks,
    health,
    rest,
    affinity,
    gear,
    classe,
    trilha,
    favoriteWeaponId,
    paranormalToolItemId,
    itemDiscountChoices,
    workWeaponName,
    crimeCompensaItemId,
    classSkillChoices,
    skillStates,
    selectedPowers,
    selectedParanormalPowers,
    powerDetails,
    versatility,
    rituaisSelecionados,
    ritualElements,
    localRitualEffects,
    prestigio,
    inventario,
    remoteCharactersReady,
  ]);

  useEffect(() => {
    const warn = (event) => { if (saveQueue.hasPending()) { event.preventDefault(); event.returnValue = ""; } };
    const retry = () => { void saveQueue.flush(); };
    window.addEventListener("beforeunload", warn); window.addEventListener("online", retry);
    return () => { window.removeEventListener("beforeunload", warn); window.removeEventListener("online", retry); };
  }, [saveQueue]);

  const inventoryWithRituals = inventario.map(item => {
    const modification = activeRitualEffects.find(({ row, rule }) => rule.modifications &&
      row.choice.split("|")[0] === `item:${item.id}`);
    if (!modification) return item;
    const mods = modification.rule.modifications.filter(name => !item.modificacoes?.includes(name));
    const modified = applyItemModifications(item, mods);
    return { ...modified, cat: item.cat, modificacoes: [...(item.modificacoes || []), ...mods] };
  });
  const equipment = gearBonuses(inventoryWithRituals);
  const occultist = classe === "Ocultista";
  const powerSlots = getPowerSlots(nex);
  const classPowerList = classPowers[classe] || [];
  const classTrails = trilhasData[classe] || {};
  const versatilePower = nex >= 50 && versatility?.kind === "class"
    ? classPowerList.find(power => power.nome === versatility.name)
    : undefined;
  const versatileTrail = nex >= 50 && versatility?.kind === "trail" && versatility.name !== trilha
    ? classTrails[versatility.name]?.find(ability => ability.nex === 10)
    : undefined;
  const versatileParanormal = versatilePower?.nome === "Transcender"
    ? paranormalPowers.find(power => power.nome === versatility.paranormal)
    : undefined;
  const isAniquilador = classe === "Combatente" && trilha === "Aniquilador" && nex >= 10;
  const killingMachine = isAniquilador && nex >= 99;
  const favoriteDiscount = isAniquilador ? (killingMachine ? 3 : nex >= 40 ? 2 : 1)
    : versatileTrail?.nome === "A Favorita" ? 1 : 0;
  const favoriteOptions = inventario.filter(item => favoriteWeaponNames.has(item.nome));
  const favorite = favoriteOptions.find(item => String(item.id) === favoriteWeaponId);
  const grantedRituals = trailRitualGrants({ classe, trilha, nex, versatileTrail });
  const learnedRituals = rituaisSelecionados.filter(name => !isExclusiveTrailRitual(name));
  const nativeRituals = [...new Set([...learnedRituals, ...grantedRituals.keys()])];
  const transferredRituals = new Map(activeRitualEffects.filter(({ row }) => row.ritual === "Canalizar o Medo" && row.choice)
    .map(({ row }) => [row.choice.split("|")[0], row]));
  const knownRituals = [...new Set([...nativeRituals, ...transferredRituals.keys()])];
  const filteredRitualLibrary = isRitualModalOpen ? rituaisCatalog.filter(ritual =>
    !isExclusiveTrailRitual(ritual.nome) && !knownRituals.includes(ritual.nome) &&
    (filtroElemento === "Todos" || ritual.elemento === filtroElemento) &&
    (filtroCirculo === "Todos" || String(ritual.circulo) === filtroCirculo) &&
    searchText(ritual.nome).includes(searchText(ritualSearch.trim())))
    .sort((a, b) => a.circulo - b.circulo || a.elemento.localeCompare(b.elemento)) : [];

  const activeClassPowerNames = selectedPowers.slice(0, powerSlots);
  const classEntries = activeClassPowerNames.flatMap((name, slot) => name ? [{ name, slot }] : []);
  if (versatilePower) classEntries.push({ name: versatilePower.nome, slot: "versatility" });
  const paranormalEntries = classEntries.filter(entry => entry.name === "Transcender").map(({ slot }) => {
    const name = slot === "versatility" ? versatileParanormal?.nome : selectedParanormalPowers[slot];
    const details = powerDetails[slot];
    const ritual = name === "Aprender Ritual" && learnedRituals.includes(details?.learnedRitual)
      ? details.learnedRitual : "";
    const element = name === "Resistir a Elemento" ? details?.resistanceElement : ritualsByName.get(ritual)?.elemento;
    return { slot, name, ritual, element };
  });
  if (origin === "Cultista Arrependido" && powerDetails.origin?.name) {
    const { name, learnedRitual, resistanceElement } = powerDetails.origin;
    const ritual = name === "Aprender Ritual" && learnedRituals.includes(learnedRitual) ? learnedRitual : "";
    const element = name === "Resistir a Elemento" ? resistanceElement : ritualsByName.get(ritual)?.elemento;
    paranormalEntries.push({ slot: "origin", name, ritual, element });
  }
  const activeAffinity = nex >= 50 && affinity.active ? affinity.element : "";
  const validParanormalEntries = validParanormalChoices(paranormalEntries, activeAffinity);
  const activeParanormalNames = validParanormalEntries.map(entry => entry.name);
  const expansions = validParanormalEntries.filter(entry => entry.name === "Expansão de Conhecimento")
    .slice(0, activeAffinity === "Conhecimento" ? 2 : 1);
  const otherClassPowers = powersFromOtherClasses(classe);
  const { automatic, fromOrigin: originSkills, fromClass: fixedClassSkills, free: freeChoicesAllowed } =
    skillEntitlements(origin, classe, classSkillChoices, attrs.INT);
  const trainingSources = classEntries.filter(entry => entry.name === "Treinamento em Perícia");
  const resolvedTrainingGrants = resolvePowerTraining(trainingSources, powerDetails, skillStates, automatic);
  const trainingSelections = resolvedTrainingGrants.flatMap(entry => entry.choices);
  const { grades: effectiveSkillGrades, grants: trainingGrants } = skillProgress(skillStates, automatic, trainingSelections, nex);
  const expandedCandidates = expansions.flatMap(({ slot }) => {
    const power = otherClassPowers.get(powerDetails[slot]?.expandedPower);
    return power ? [{ name: power.nome, slot, power }] : [];
  });
  const candidates = [...classEntries.map(entry => ({ ...entry, power: classPowerList.find(power => power.nome === entry.name) })),
    ...expandedCandidates].filter(entry => entry.power);
  const validClassEntries = eligibleClassChoices(candidates);
  const favoriteRitualEntries = validClassEntries.filter(entry => entry.name === "Ritual Predileto");
  const favoriteRituals = new Set(favoriteRitualEntries.map(entry => powerDetails[entry.slot]?.favoriteRitual).filter(name => nativeRituals.includes(name)));
  const masteredElements = new Set(validClassEntries.filter(entry => entry.name === "Mestre em Elemento")
    .map(entry => powerDetails[entry.slot]?.element).filter(Boolean));
  const hasParanormalTools = validClassEntries.some(entry => entry.name === "Ferramentas Paranormais");
  const canCamouflageRitual = validClassEntries.some(entry => entry.name === "Camuflar Ocultismo");
  const paranormalTools = inventario.filter(item => paranormalToolNames.has(item.nome));
  const discountedTool = hasParanormalTools ? paranormalTools.find(item => String(item.id) === paranormalToolItemId) : undefined;
  const itemDiscounts = [
    { name: "Mochila de Utilidades", spaces: 1, active: validClassEntries.some(entry => entry.name === "Mochila de Utilidades") },
    { name: "Ferramenta Favorita", spaces: 0, active: origin === "Engenheiro" },
  ].filter(discount => discount.active);
  const acceptsItemDiscount = item => !favoriteWeaponNames.has(item.nome) && !item.grupo?.startsWith("Armas ");
  const hasRemendao = classe === "Especialista" && trilha === "Técnico" && nex >= 40;
  const hasPrepared = hasRemendao && nex >= 99;

  function inventoryBenefits(item, useFavorite = true, useTool = true, discountNames = []) {
    let effective = useFavorite && favoriteDiscount && item === favorite ? applyFavoriteWeapon(item, favoriteDiscount, killingMachine) : item;
    if (useTool && item === discountedTool) effective = { ...effective, cat: Math.max(0, Number(effective.cat || 0) - 1) };
    if (hasRemendao && generalEquipment(item)) effective = { ...effective, cat: Math.max(0, Number(effective.cat || 0) - 1) };
    for (const discount of itemDiscounts) {
      if (!discountNames.includes(discount.name)) continue;
      effective = {
        ...effective,
        cat: Math.max(0, Number(effective.cat || 0) - 1),
        espacos: Math.max(0, Number(effective.espacos || 0) - discount.spaces),
      };
    }
    return origin === "Operário" && workWeaponName === item.nome && workWeapons.some(weapon => weapon.nome === item.nome)
      ? applyWorkWeapon(effective) : effective;
  }

  const discountsFor = item => acceptsItemDiscount(item)
    ? itemDiscounts.filter(discount => itemDiscountChoices[discount.name] === String(item.id)).map(discount => discount.name)
    : [];
  const effectiveInventory = inventoryWithRituals.map(item => inventoryBenefits(item, true, true, discountsFor(item)));
  const sumInventorySpaces = items => items.reduce((total, item) => total + Number(item.espacos || 0), 0);
  const cargaAtual = sumInventorySpaces(effectiveInventory);
  const sobrecarregado = cargaAtual > cargaMaxima;
  const editingItem = editingItemId === null ? null : inventario.find(item => item.id === editingItemId);
  const canFavoritePreview = Boolean(!editingItem && favoriteDiscount && previewItem && favoriteWeaponNames.has(previewItem.nome));
  const willFavoritePreview = canFavoritePreview && favoriteOnAdd;
  const canToolPreview = Boolean(!editingItem && hasParanormalTools && previewItem && paranormalToolNames.has(previewItem.nome));
  const willToolPreview = canToolPreview && paranormalToolOnAdd;
  const previewIsFavorite = willFavoritePreview || Boolean(editingItem && editingItem === favorite);
  const previewIsTool = willToolPreview || Boolean(editingItem && editingItem === discountedTool);
  const discountPreviewOptions = !editingItem && previewItem && acceptsItemDiscount(previewItem) ? itemDiscounts : [];
  const discountsOnPreview = discountPreviewOptions.filter(discount => itemDiscountsOnAdd[discount.name]).map(discount => discount.name);
  let effectivePreview = previewItem;
  if (previewIsFavorite) effectivePreview = applyFavoriteWeapon(effectivePreview, favoriteDiscount, killingMachine);
  if (previewIsTool) effectivePreview = { ...effectivePreview, cat: Math.max(0, Number(effectivePreview.cat || 0) - 1) };
  if (effectivePreview) effectivePreview = inventoryBenefits(effectivePreview, false, false,
    editingItem ? discountsFor(editingItem) : discountsOnPreview);

  const exemptFromRequisition = item => item.acquisition === "campo" ||
    (origin === "Criminoso" && String(item.id) === crimeCompensaItemId);

  function countRequisitions(items) {
    const counts = { I: 0, II: 0, III: 0, IV: 0 };
    for (const item of items) {
      if (exemptFromRequisition(item)) continue;
      const category = categoryLabels[item.cat];
      if (category && category !== "0") counts[category]++;
    }
    return counts;
  }
  const categoriasUsadas = countRequisitions(effectiveInventory);
  const otherPreviewItems = inventario.filter(item => item.id !== editingItemId)
    .map(item => inventoryBenefits(item, !willFavoritePreview, !willToolPreview,
      discountsFor(item).filter(name => !discountsOnPreview.includes(name))));
  const requisitionCounts = countRequisitions(otherPreviewItems);
  const canPreparePreview = Boolean(hasPrepared && !editingItem && previewItem && acceptsItemDiscount(previewItem));
  const preparingPreview = canPreparePreview && preparedOnAdd;
  const preparedCost = preparingPreview ? 3 * Number(effectivePreview.cat || 0) : 0;
  const inventoryOverLimit = Object.keys(categoriasUsadas).some(category => categoriasUsadas[category] > patenteInfo.limite[category])
    || effectiveInventory.some(item => !exemptFromRequisition(item) && Number(item.cat) > 4);
  let itemLimitError = "";
  if (itemBaseSelecionado?.custom && !customItemName) {
    itemLimitError = "Digite o nome do item personalizado.";
  } else if (customItemNameReserved) {
    itemLimitError = "Esse nome já está na biblioteca. Escolha o item por lá ou use outro nome.";
  } else if (itemBaseSelecionado?.custom && (itemBaseSelecionado.espacos === "" ||
      !Number.isSafeInteger(previewItem.espacos) || previewItem.espacos < 0)) {
    itemLimitError = "Informe um número inteiro de espaços a partir de 0.";
  } else if (elementalInventoryItems.has(previewItem?.nome) && !AFFINITY_ELEMENTS.includes(componentElementDraft) &&
      (!editingItem || isRitualComponent(previewItem))) {
    itemLimitError = isRitualComponent(previewItem) ? "Escolha o elemento do componente ritualístico." : "Escolha o elemento do item.";
  } else if (draftSkillFields.some(choice => choice.allowed && !choice.allowed.includes(draftItemSkills[choice.field]))) {
    itemLimitError = "Escolha a perícia do kit antes de salvar.";
  } else if (previewItem && maldicoesSelecionadas.includes("Conjuração") && !itemRitual) {
    itemLimitError = "Escolha o ritual de 1º círculo do acessório.";
  } else if (previewItem?.curseRitual && ritualChoosesElement(ritualsByName.get(previewItem.curseRitual)) && !itemRitualElement) {
    itemLimitError = "Escolha o elemento gravado no item.";
  } else if (previewItem && itemBaseSelecionado.unico && inventario.some(item => item.nome === previewItem.nome && item.id !== editingItemId)) {
    itemLimitError = "Esta ficha já carrega esse item único.";
  } else if (effectivePreview && (itemAcquisition === "ordem" || preparingPreview)) {
    const currentCategory = effectiveInventory.find(item => item.id === editingItemId)?.cat;
    if (!editingItem && itemBaseSelecionado.grupo === CURSED_ITEM_GROUP && !canUseCursedItems) {
      itemLimitError = "A requisição de itens amaldiçoados exige a patente de Agente Especial ou superior.";
    } else if (!editingItem || (!exemptFromRequisition(editingItem) && effectivePreview.cat !== currentCategory)) {
      itemLimitError = requisitionError(effectivePreview.cat, requisitionCounts, patenteInfo.limite);
    }
  }
  if (!itemLimitError && (willFavoritePreview || willToolPreview || discountsOnPreview.length)) {
    const addingRequisition = itemAcquisition === "ordem" || preparingPreview;
    const displacedLimit = Object.keys(requisitionCounts).find(category => {
      const prospective = requisitionCounts[category] + Number(addingRequisition && categoryLabels[effectivePreview.cat] === category);
      return prospective > Math.max(categoriasUsadas[category], patenteInfo.limite[category]);
    });
    if (displacedLimit) itemLimitError = `Transferir esse benefício excederia o limite da categoria ${displacedLimit}.`;
  }

  if (!itemLimitError && previewItem) {
    const novaCarga = sumInventorySpaces(otherPreviewItems) + Number(effectivePreview.espacos || 0);
    const limite = 2 * (capacidadeBase + (temMochilaMilitar || previewItem.nome === "Mochila Militar" ? 2 : 0));
    if (novaCarga > limite && novaCarga > cargaAtual) {
      itemLimitError = `O item elevaria a carga a ${novaCarga} espaços. O máximo é ${limite}.`;
    }
  }
  const trainingCap = trainingGrades[maxTrainingRank(nex)];
  const affinityUpgraded = name => activeAffinity && activeParanormalNames.filter(power => power === name).length >= 2;
  const oppressor = OPPRESSOR_ELEMENTS[activeAffinity];
  const affinityDice = activeAffinity && testElement
    ? testElement === activeAffinity ? 2 : testElement === oppressor ? -2 : 0
    : 0;
  const hasHeavyProtection = validClassEntries.some(entry => entry.name === "Proteção Pesada");
  const withoutProtectionProficiency = inventario.some(item => item.equipped && (
    (item.nome === "Proteção Leve" && occultist) ||
    (["Proteção Pesada", "Escudo"].includes(item.nome) && !hasHeavyProtection)
  ));
  const transcendCount = activeClassPowerNames.filter(power => power === "Transcender").length
    + Number(Boolean(versatileParanormal));
  const learnRitualNex = validParanormalEntries.filter(entry => entry.name === "Aprender Ritual")
    .map(entry => powerAcquisitionNex(entry.slot));
  const graduated = occultist && trilha === "Graduado";
  const ritualSlots = ritualLearningSlots({
    nex, occultist, graduated, intellect: attrs.INT, learnRitualNex,
    extendedKnowledgeNex: graduated ? 10 : versatileTrail?.nome === "Saber Ampliado" ? 50 : 0,
  });
  const currentRitualCircles = getRitualCircles(learnedRituals);
  const currentRitualError = ritualLearningError(currentRitualCircles, ritualSlots);
  const ritualLimit = Math.max(0, ...ritualSlots.map(slot => slot.max));
  const ritualCircleCounts = Array.from({ length: ritualLimit }, (_, index) => {
    const circle = index + 1;
    return {
      circle,
      known: currentRitualCircles.filter(known => known === circle).length,
      max: ritualSlots.filter(slot => slot.min <= circle && slot.max >= circle).length,
      extended: ritualSlots.some(slot => slot.source === "extended" && slot.min === circle),
    };
  });

  // Função exclusiva do Mestre
  const avancarRodada = async () => {
    if (!isDM || !combatTurnsEnabled) return;
    if (!turnOrder.length) {
      alert("Defina a ordem do turno antes de avançar rodada.");
      return;
    }
    const pendentes = turnOrder.filter((id) => !turnDoneBy.includes(id));
    if (pendentes.length > 0) {
      const nomesPendentes = pendentes
        .map((id) => combatParticipants.find((p) => p.userId === id)?.nome || id)
        .join(", ");
      alert(`Ainda faltam agir nesta rodada: ${nomesPendentes}`);
      return;
    }
    const prox = rodadaAtual + 1;
    if (!(await emitCombatFlow("ROUND_RESET", { round: prox }))) return;
    await appendCombatLog([
      {
        personagem: "SISTEMA A.S.A.",
        acao: `A Rodada ${prox} começou!`,
        rodada: prox,
      },
    ]);
  };

  useEffect(() => {
    let disposed = false;
    async function fetchProfiles() {
      if (!isUuid(selectedMission)) { setAliadosCampanha([]); return; }
      const [{ data, error }, buffs] = await Promise.all([
        supabase.rpc("asa_campaign_spell_targets", { p_mission_id: selectedMission }),
        supabase.rpc("asa_ritual_buff_targets", { p_mission_id: selectedMission }),
      ]);
      if (!disposed && !buffs.error && Array.isArray(buffs.data)) setRitualAllies(buffs.data);

      if (!disposed && !error && data) {
        const players = data
          .filter((p) => p.id !== user.id)
          .map((p) => ({
            id: p.id,
            nome: p.name || "Agente",
          }));
        setAliadosCampanha(players);

      }
    }
    setAliadosCampanha([]);
    setRitualAllies([]);
    void fetchProfiles();
    window.addEventListener("focus", fetchProfiles);
    const interval = isUuid(selectedMission) ? setInterval(fetchProfiles, 15000) : null;
    return () => { disposed = true; clearInterval(interval); window.removeEventListener("focus", fetchProfiles); };
  }, [user.id, selectedMission]);

  const handleSalvarNome = async () => {
    if (!user) return;
    const { error } = await supabase.rpc("update_my_profile_name", {
      next_name: nomePersonagem,
    });
    if (error) setCampaignError("Não foi possível salvar o nome do perfil. Confira a conexão e tente novamente.");
  };

  useEffect(() => {
    const oldNex = prevNexRef.current;
    if (nex > oldNex) {
      const unlocks = getUnlocksForNexRange(oldNex, nex, classe, trilha);
      if (unlocks.length > 0) setNexPopup({ from: oldNex, to: nex, unlocks });
    }
    prevNexRef.current = nex;
  }, [nex, classe, trilha]);

  const regra = rulesByClass[classe];
  const nexIndex = NEX_VALUES.indexOf(nex);
  const nivel = Math.max(1, nexIndex + 1);
  const limitePE = nivel + Number(origin === "Universitário");
  const limitePERitual =
    classe === "Ocultista" && trilha === "Intuitivo" && nex >= 40
      ? limitePE + attrs.PRE
      : limitePE;
  const defenseFromPowers = activeParanormalNames.includes("Precognição") ? 2 : 0;

  const temSangueDeFerro = activeParanormalNames.includes("Sangue de Ferro");
  const temCascaGrossa = (classe === "Combatente" && trilha === "Tropa de Choque" && nex >= 10) ||
    versatileTrail?.nome === "Casca Grossa";
  const temPotencialAprimorado = activeParanormalNames.includes(
    "Potencial Aprimorado"
  );

  const peByPower = Number(temPotencialAprimorado)
    + Number(activeAffinity === "Morte" && affinityUpgraded("Potencial Aprimorado"));
  const resourceRules = {
    rule: regra, attrs, level: nivel, origin, transcends: transcendCount,
    tough: temCascaGrossa, bloodOfIron: temSangueDeFerro, effortPerLevel: peByPower,
  };
  const { pv: maxPVCalculado, pe: normalMaxPE, san: rawBaseSAN } = characterResourceCaps(resourceRules);
  const reservedPE = remoteRituals.outgoing.reduce((sum, row) => sum + (Number(row.choice.split("|")[1]) || 0), 0);
  const maxPECalculado = Math.max(0, normalMaxPE - reservedPE);
  const availablePE = reservedPE ? Math.min(peAtual, maxPECalculado) : peAtual;
  const currentPv = useRef(pvAtual);
  currentPv.current = pvAtual;

  const asaSheet = contentPack === "asa_tower_2077" && characterInMission;
  const reactionDefense = ritualTestContext === "reaction" ? Math.max(0, ...activeRitualEffects.map(({ row }) =>
    row.ritual === "Alterar Destino" ? 15 : row.ritual === "Salto Fantasma" ? 10 : 0)) : 0;
  const defesaTotal = 10 + effectiveAttrs.AGI + Math.max(defArmadura + equipment.defense, ritualBuffs.armor) +
    Math.max(ritualBuffs.defense, reactionDefense) + defenseFromPowers + defOutros +
    (asaSheet && chromeCount(gear, "proximidade") ? 2 : 0) - (sobrecarregado ? 5 : 0);
  const movementLocked = activeRitualEffects.some(({ rule }) => rule.movementLocked);
  const effectiveMovement = movementLocked ? 0 : Math.max(0, deslocamento + equipment.movement - (sobrecarregado ? 3 : 0));
  const usesCombatTurns = combatSettingsAvailable && Boolean(selectedCampaign) && combatTurnsEnabled;
  const inBattle = ally => !missionCombat.state?.initiative_session && !turnOrder.length || combatParticipants.some(p=>String(p.characterId)===String(ally.id) && (!turnOrder.length || turnOrder.includes(p.userId)));
  const aliadosCampanha = campaignAllies.filter(inBattle);
  const ritualAllies = allRitualAllies.filter(inBattle);
  const tracksTurnEffort = usesCombatTurns && characterInMission && turnOrder.length > 0;
  const currentActor = turnOrder[turnIndex];
  const effortTurn = !currentActor || turnDoneBy.includes(currentActor) ? "waiting"
    : !alreadyJoinedCombat || !turnOrder.includes(user.id) ? "not-joined" : currentActor === user.id ? "own" : "other";
  const turnEffort = missionCombat.state?.turn_effort?.[user.id];
  const spentPE = turnEffort?.total ?? 0;
  let ritualTurnBlock = "";
  if (usesCombatTurns) {
    if (!characterInMission) ritualTurnBlock = "Vincule a ficha à campanha para conjurar.";
    else if (!missionCombat.state) ritualTurnBlock = "Aguarde a sincronização do combate.";
    else if (!turnOrder.length) ritualTurnBlock = "O mestre precisa iniciar a rodada para liberar a conjuração.";
    else if (effortTurn === "waiting") ritualTurnBlock = "Aguarde o mestre iniciar a próxima rodada.";
  }
  if (ritualBuffs.noRituals) ritualTurnBlock = "Um efeito ativo impede este personagem de conjurar rituais.";
  useEffect(() => {
    setEffortError("");
  }, [selectedMission, selectedCharacterId, rodadaAtual, turnIndex, currentActor, effortTurn, missionCombat.state?.reset_at]);
  const unscarredSanCap = asaSheet ? chromeSanCap(rawBaseSAN, gear) : rawBaseSAN;
  const maxSANCalculado = Math.max(0, unscarredSanCap - sanPermanentLoss);
  useEffect(() => {
    if (asaSheet && Math.min(sanAtual, maxSANCalculado) > 0 && gear.crisis === "aviso") {
      setGear(previous => previous.crisis === "aviso" ? { ...previous, crisis: "", anchored: false } : previous);
    }
  }, [asaSheet, gear.crisis, maxSANCalculado, sanAtual]);
  const encounterTime = combatEncounterTime(missionCombat.state);
  const combatScene = alreadyJoinedCombat && encounterTime ? `${selectedMission}:${encounterTime}` : "";
  const healthScene = isUuid(selectedMission) && !missionCombat.state ? null : combatScene;
  const startedRound = combatScene && (turnOrder[turnIndex] === user.id || turnDoneBy.includes(user.id)) ? rodadaAtual : 0;
  const chromeScene = usesCombatTurns ? encounterTime : "";
  const chromeCombatScene = usesCombatTurns ? (turnOrder.length ? chromeScene : "") : gear.manualCombatScene;
  const chromeTemporaryPV = asaSheet && chromeCombatScene && chromeCount(gear, "coracao")
    ? Math.max(0, 5 - (gear.tempScene === chromeCombatScene ? gear.tempSpent || 0 : 0)) : 0;
  const chromePlateActive = asaSheet && chromeCount(gear, "placa") > 0 &&
    (!chromeScene || gear.scene === chromeScene) && gear.active?.includes("placa");
  const [physicalDamage, setPhysicalDamage] = useState("");

  useEffect(() => {
    if (!preMissionReady || !isUuid(selectedCharacterId) || !isUuid(selectedMission)) return;
    const id = selectedCharacterId;
    const channel = supabase.channel(`owned-sheet:${id}`).on("postgres_changes", {
      event: "UPDATE", schema: "public", table: "characters", filter: `id=eq.${id}`,
    }, ({ new: row }) => {
      if (!row?.sheet_json || row.revision <= saveQueue.revisionFor(id) || saveQueue.isSyncing(id) ||
        prevCharacterIdRef.current !== id) return;
      const snapshot = saveQueue.seed(id, row.revision, row.sheet_json);
      applyCharacterSnapshot(snapshot);
      setCharacterSheets(previous => ({ ...previous, [id]: snapshot }));
    }).subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [preMissionReady, selectedMission, selectedCharacterId, saveQueue]);

  useEffect(() => {
    const id = selectedCharacterId;
    if (!preMissionReady || !isUuid(selectedMission) || !isUuid(id) || hydratedCharacterId !== id) return;
    let disposed = false;
    let checking = false;
    async function applyPendingHealing() {
      if (checking || saveQueue.isSyncing(id) || document.hidden) return;
      checking = true;
      try {
        const pending = await supabase.rpc("asa_pending_ritual_heal", { p_character_id: id });
        if (disposed || pending.data !== true || saveQueue.isSyncing(id)) return;
        let restored = 0, recoveredHealth;
        const applyRecovery = current => Math.max(0,Math.min(maxPVCalculado, current + restored));
        const row = await saveQueue.transact(id, async revision => {
          const { data, error } = await supabase.rpc("asa_apply_ritual_heals", {
            p_character_id: id, p_revision: revision, p_max_pv: maxPVCalculado,
          });
          if (error || !data?.sheet_json) throw error || new Error("Cura processada em outra sessão.");
          recoveredHealth = data.sheet_json.health;
          restored = data.sheet_json.pvAtual - currentPv.current;
          return data;
        }, snapshot => ({ ...snapshot, health: recoveredHealth || snapshot.health, pvAtual: applyRecovery(snapshot.pvAtual) }));
        if (row && !disposed && prevCharacterIdRef.current === id && (restored || recoveredHealth)) {
          if (recoveredHealth) setHealth(previous => ({...previous,...recoveredHealth}));
          setPvAtual(applyRecovery);
          setCharacterSheets(previous => ({ ...previous, [id]: row.sheet_json }));
        }
      } catch {
        // A próxima consulta usa a revisão mais recente.
      } finally {
        checking = false;
      }
    }
    void applyPendingHealing();
    const interval = setInterval(applyPendingHealing, 10000);
    window.addEventListener("focus", applyPendingHealing);
    return () => { disposed = true; clearInterval(interval); window.removeEventListener("focus", applyPendingHealing); };
  }, [selectedCharacterId, selectedMission, hydratedCharacterId, maxPVCalculado, preMissionReady, saveQueue]);

  function adjustPV(update) {
    const next = update(pvAtual + chromeTemporaryPV);
    const absorbed = Math.min(chromeTemporaryPV, Math.max(0, pvAtual + chromeTemporaryPV - next));
    if (absorbed) setGear(previous => ({ ...previous, tempScene: chromeCombatScene,
      tempSpent: (previous.tempScene === chromeCombatScene ? previous.tempSpent || 0 : 0) + absorbed }));
    setPvAtual(Math.max(0, next - chromeTemporaryPV + absorbed));
  }

  const hasDamageOptions = equipment.physicalResistance > 0 || equipment.generalResistance > 0 ||
    Boolean(equipment.resistances["químico"]) || activeRitualEffects.some(({ rule, row }) =>
    rule.temporaryPV || row.ritual === "Consumir Manancial" || rule.halfPhysical || rule.physicalFloor ||
    Object.values(rule.resistance || {}).some(Boolean));

  async function applyReportedDamage(amount) {
    if (applyingRitualDamage || !Number.isSafeInteger(amount) || amount < 1) return;
    setApplyingRitualDamage(true);
    const damageType = hasDamageOptions ? ritualDamageType : "balístico";
    const physical = physicalDamageTypes.includes(damageType);
    const rd = (ritualBuffs.resistance[damageType] || 0) + Math.max(equipment.generalResistance,
      equipment.resistances[damageType] || 0, physical ? equipment.physicalResistance : 0, physical && chromePlateActive ? 2 : 0);
    let damage = Math.max(0, amount - rd);
    if (physical && ritualBuffs.halfPhysical) damage = Math.floor(damage / 2);
    const shields = activeRitualEffects.filter(({ rule, row }) =>
      (rule.temporaryPV || row.ritual === "Consumir Manancial") && (!rule.physicalOnly || physical));
    const strongest = shields.sort((a, b) => effectPool(b.row, b.rule) - effectPool(a.row, a.rule))[0];
    try {
      if (damage && strongest) {
        const { row, rule } = strongest;
        const absorbed = Math.min(effectPool(row, rule), damage);
        if (!(await updateBuff(row, rule.duration === "once" ? "end" : "spend", absorbed))) {
          setEffortError("O escudo não foi atualizado. O dano não foi aplicado.");
          return;
        }
        damage -= absorbed;
      }
      const minimum = physical && pvAtual > 0 ? ritualBuffs.physicalFloor : 0;
      adjustPV(current => Math.max(minimum, current - damage));
      setPhysicalDamage("");
    } finally {
      setApplyingRitualDamage(false);
    }
  }
  const healthStatus = {
    dying: `Morrendo · ${health.turns}/3 turnos iniciados nesta cena.`,
    stable: "Estabilizado · inconsciente enquanto estiver a 0 PV.",
    dead: "Morto · 3 turnos iniciados morrendo nesta cena.",
  }[health.condition];
  useEffect(() => {
    if (!preMissionReady || !selectedCharacterId || hydratedCharacterId !== selectedCharacterId) return;
    setHealth(previous => observeDyingTurn(previous, pvAtual, healthScene, startedRound));
  }, [preMissionReady, hydratedCharacterId, selectedCharacterId, pvAtual, healthScene, startedRound]);

  const bloodEnabled = activeParanormalNames.includes("Sangue Vivo");
  const bloodAffinity = affinityUpgraded("Sangue Vivo");
  const bloodTick = useRef("");
  useEffect(() => {
    if (!bloodEnabled || !preMissionReady || !combatScene || hydratedCharacterId !== selectedCharacterId || health.condition === "dead") return;
    const {state,amount} = livingBlood(health.blood,combatScene,startedRound,pvAtual,maxPVCalculado,bloodAffinity);
    if (state !== health.blood) setHealth(previous=>({...previous,blood:state}));
    const tick = selectedCharacterId + ":" + combatScene + ":" + startedRound;
    if (amount && effortTurn === "own" && bloodTick.current !== tick) {
      bloodTick.current=tick;
      setPvAtual(current=>Math.max(current,Math.min(Math.floor(maxPVCalculado/2), current+amount)));
    }
  },[bloodEnabled,bloodAffinity,preMissionReady,combatScene,hydratedCharacterId,selectedCharacterId,health.blood,
    health.condition,startedRound,effortTurn,pvAtual,maxPVCalculado]);

  const secondChance = inventario.find(entry=>!entry.custom && entry.nome==="Peitoral da Segunda Chance" && entry.equipped);
  const lastVital = useRef(null);
  useEffect(()=>{
    if (!preMissionReady || !selectedCharacterId || selectedCharacterId!==hydratedCharacterId) return;
    const previous = lastVital.current;
    lastVital.current={id:selectedCharacterId,hp:pvAtual};
    if (!secondChance || previous?.id!==selectedCharacterId || !(previous.hp>0) || pvAtual>0 ||
        health.condition==="dead" || health.discharge || availablePE<5) return;
    setPeAtual(value=>Math.max(0,value-5));
    setHealth(old=>({...old,discharge:true}));
  },[selectedCharacterId,hydratedCharacterId,preMissionReady,secondChance,pvAtual,availablePE,health.condition,health.discharge]);

  const recovery = restRecovery(limitePE, rest);
  const sleepHealing = recovery.base * (rest.medicalCare ? 2 : 1);
  const restActionsUsed = Number(rest.slept) + Number(rest.relaxed) + Number(rest.favoriteMeal) + rest.other;
  const restAvailable = health.condition !== "dead" && health.condition !== "dying" && restActionsUsed < 2;

  function applyRest(action) {
    if (!restAvailable || rest[action]) return;
    if (action === "slept") {
      setPvAtual(current => recoverResource(current, maxPVCalculado, sleepHealing));
      setPeAtual(current => recoverResource(current, maxPECalculado, recovery.base));
    } else {
      setSanAtual(current => recoverResource(current, maxSANCalculado, recovery.sanity));
    }
    setRest(previous => ({ ...previous, [action]: true }));
  }

  function advanceWithVeil(nextNex) {
    const nextLevel = NEX_VALUES.indexOf(nextNex) + 1;
    if (nextLevel <= nivel) return;
    const next = characterResourceCaps({
      ...resourceRules, level: nextLevel,
      tough: temCascaGrossa || (classe === "Combatente" && trilha === "Tropa de Choque" && nextNex >= 10),
    });
    setPvAtual(current => current + next.pv - maxPVCalculado);
    setPeAtual(current => current + next.pe - normalMaxPE);
    const newSanCap = chromeSanCap(next.san, gear, sanPermanentLoss);
    setSanAtual(current => Math.min(current,maxSANCalculado) + newSanCap - maxSANCalculado);
    setNex(nextNex);
  }

  let maxSingleAttr = 3;
  if (nex >= 50) maxSingleAttr = 5;
  else if (nex >= 20) maxSingleAttr = 4;

  let maxTotalPoints = 9;
  if (nex >= 20) maxTotalPoints += 1;
  if (nex >= 50) maxTotalPoints += 1;
  if (nex >= 80) maxTotalPoints += 1;
  if (nex >= 95) maxTotalPoints += 1;

  const currentTotalPoints = useMemo(
    () => Object.values(attrs).reduce((a, b) => a + b, 0),
    [attrs]
  );
  const trilhasDisponiveis = Object.keys(trilhasData[classe]);

  const habilidadesBaseAtuais = classBaseAbilities[classe].filter(
    (h) => nex >= h.nex
  );
  const habilidadesTrilhaAtuais = (trilhasData[classe][trilha] || []).filter(
    (h) => nex >= h.nex
  );
  const versatilityAbility = versatileTrail || versatileParanormal || (versatilePower?.nome !== "Transcender" ? versatilePower : undefined);
  const habilidadesAtuais = [
    ...habilidadesBaseAtuais,
    ...(versatilityAbility ? [{ ...versatilityAbility, nex: 50, tipo: "versatilidade" }] : []),
    ...habilidadesTrilhaAtuais.map((h) => ({ ...h, tipo: "trilha" })),
  ].sort((a, b) => a.nex - b.nex);
  const turn = useTurnActions({
    client:supabase, missionId:selectedMission, resetAt:missionCombat.state?.reset_at,
    scene: combatScene || selectedMission, id: selectedCharacterId, round: rodadaAtual,
    own: tracksTurnEffort && effortTurn === "own", pending: ritualCastPending || missionCombat.busy,
    abilities: habilidadesAtuais.map(h => h.nome), effects: activeRitualEffects, speed: effectiveMovement,
  });
  function extraActions() {
    const options = [];
    if (origin === "Mercenário" && rodadaAtual === 1 && !turn.state.position)
      options.push(["Posição de Combate", 2, "movimento", {position:true, moveBonus:(turn.state.moveBonus || 0)+1}]);
    if (activeParanormalNames.includes("Surto Temporal") && (!turn.state.temporalRound ||
      (affinityUpgraded("Surto Temporal") && turn.state.temporalRound !== rodadaAtual)))
      options.push(["Surto Temporal", 3, "padrão", {temporalRound:rodadaAtual, standardBonus:(turn.state.standardBonus || 0)+1}]);
    if (habilidadesAtuais.some(h=>h.nome === "Conjuração Marcial") && !turn.state.martial &&
      turn.state.casts?.some(c=>c.kind === "padrão") && !turn.state.extra)
      options.push(["Conjuração Marcial", 2, "ataque corpo a corpo", {martial:true,extra:true,meleeOnly:true}]);
    return options.map(([name,cost,label,patch]) => ({
      name, cost, label, error:combatEffortError(cost,{minimum:true}),
      use:()=>turn.run(async()=>{
        if (await spendCombatEffort(cost, "Usou " + name + ".", {minimum:true}))
          turn.commit(patch, name + " · " + cost + " PE gastos · +1 " + label);
      }),
    }));
  }
  function stowItem(item) {
    const action = turn.check("movimento");
    if (!turn.own || action.error || !heldItems(inventario).some(entry => entry.id === item.id)) return;
    return turn.run(() => {
      const equippedSlot = ["shield", "tool"].includes(equipmentSlot(item)?.slot);
      setInventario(previous => previous.map(entry => entry.id === item.id
        ? {...entry, ritualHeld:false, equipped:equippedSlot ? false : entry.equipped} : entry));
      turn.commit({used:action.used}, item.nome + " guardado · movimento");
    });
  }
  function turnWeapons() {
    const powers = new Set([...validClassEntries.map(entry => entry.name), ...habilidadesAtuais.map(h => h.nome)]);
    const weapons = effectiveInventory.filter(item => item.dano && favoriteWeaponNames.has(item.nome)).map(item => {
      const melee = item.grupo === "Armas Corpo a Corpo" || item.nome === "Coletora";
      const gun = item.grupo === "Armas de Fogo" || item.nome === "Arcabuz dos Moretti" ||
        ["Balas Longas (Pacote)", "Balas Curtas (Pacote)", "Cartuchos (Pacote)"].includes(weaponAmmoName(item));
      const extras = [];
      if (gun && origin === "Militar") extras.push(["Para Bellum", 2]);
      if (gun && powers.has("Balística Avançada")) extras.push(["Balística Avançada", 2]);
      if (weaponAmmoName(item) === "Balas Longas (Pacote)" && powers.has("Mira de Elite")) extras.push(["Mira de Elite", effectiveAttrs.INT]);
      if (melee && origin === "Lutador") extras.push(["Mão Pesada", 2]);
      if (melee && ritualBuffs.melee) extras.push(["Rituais ativos", ritualBuffs.melee]);
      if ((melee || item.grupo === "Armas de Disparo") && powers.has("Ninja Urbano")) extras.push(["Ninja Urbano", 2]);
      const hands = requiredHands(itemsByName.get(item.nome) || item, luta.currentTraining);
      const handError = handsUsed(inventario.filter(entry=>entry.id!==item.id)) + hands > 2 ? `${item.nome} precisa de ${hands} mão(s). Guarde o que ocupa suas mãos: ${heldItems(inventario).filter(entry=>entry.id!==item.id).map(entry=>entry.nome).join(", ")}.` : "";
      return { id: String(item.id), name: item.nome, formula: item.dano, melee, gun, extras, handError,
        extraDie: melee && powers.has("Golpe Pesado") };
    });
    const martial = powers.has("Artista Marcial");
    const die = !martial ? 3 : nex >= 70 ? 10 : nex >= 35 ? 8 : 6;
    const extras = [];
    if (origin === "Lutador") extras.push(["Mão Pesada", 2]);
    if (ritualBuffs.melee) extras.push(["Rituais ativos", ritualBuffs.melee]);
    return [...weapons, {
      id:"unarmed", name:"Ataque desarmado", formula:"1d" + die, melee:true, extras,
      unarmed:{ martial, strength:effectiveAttrs.FOR, agility:effectiveAttrs.AGI,
        knuckles:effectiveInventory.some(item => item.nome === "Soqueira") && handsUsed(inventario) < 2 },
    }];
  }
  const reflexos = getSkillModifiers("Reflexos");
  const fortitude = getSkillModifiers("Fortitude");
  const luta = getSkillModifiers("Luta");
  const canCounter = luta.currentTraining !== "destreinado";
  const counterDice = (effectiveAttrs.FOR || 2) + (ritualBuffs.skillDice.Luta || 0);
  const counterBonus = luta.bonus < 0 ? `− ${Math.abs(luta.bonus)}` : `+ ${luta.bonus}`;
  const defesaEsquiva = reflexos.currentTraining === "destreinado" ? null : defesaTotal + reflexos.bonus;
  const bonusCascaGrossa = temCascaGrossa ? attrs.VIG : 0;
  const rdBloqueio = fortitude.currentTraining === "destreinado" ? null : Math.max(0, fortitude.bonus + bonusCascaGrossa);

  const training = regularTrainingBudget(skillStates);
  const freeChoicesUsed = training.free;
  const totalChosenTrained = [...effectiveSkillGrades.values()].filter(grade => grade !== "destreinado").length;
  const extraTrained = [...trainingGrants].filter(([skill, grades]) =>
    grades.includes("treinado") && !automatic.has(skill) && !rankSteps(skillStates, skill, automatic).includes("treinado")).length;
  const expectedTrainedCount = automatic.size + freeChoicesAllowed + extraTrained;

  function flashAttrError(message) {
    setAttrError(message);
    if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
    errorTimerRef.current = setTimeout(() => setAttrError(""), 4000);
  }
  function flashSkillsError(message) {
    setSkillsError(message);
    if (skillsTimerRef.current) clearTimeout(skillsTimerRef.current);
    skillsTimerRef.current = setTimeout(() => setSkillsError(""), 4000);
  }
  function flashProfileError(message) {
    setProfileError(message);
    if (profileTimerRef.current) clearTimeout(profileTimerRef.current);
    profileTimerRef.current = setTimeout(() => setProfileError(""), 4000);
  }

  function commitAttribute(key, rawValue) {
    setEditingAttr(null);
    if (!rawValue) return;
    const parsed = Number(rawValue);
    if (!Number.isInteger(parsed) || parsed < 0 || parsed === attrs[key]) return;
    const updatedAttrs = { ...attrs, [key]: parsed };
    const newTotal = Object.values(updatedAttrs).reduce((a, b) => a + b, 0);
    const zeroCount = Object.values(updatedAttrs).filter((v) => v === 0).length;

    if (parsed > maxSingleAttr) {
      flashAttrError(
        `LIMITE ATINGIDO: o teto de atributo no NEX ${nex}% é ${maxSingleAttr}.`
      );
      return;
    }
    if (newTotal > maxTotalPoints) {
      flashAttrError(
        `CARGA EXCEDIDA: você só pode ter ${maxTotalPoints} pontos totais no NEX ${nex}%.`
      );
      return;
    }
    if (nex === 5 && zeroCount > 1) {
      flashAttrError(
        "Na criação, apenas um atributo pode ser reduzido para 0."
      );
      return;
    }

    setAttrError("");
    if (key === "VIG") {
      const nextMax = maxPVCalculado + (parsed - attrs.VIG) * nivel;
      setPvAtual(current => current === maxPVCalculado ? nextMax : Math.min(current, nextMax));
    }
    if (key === "PRE") {
      const nextMax = normalMaxPE + (parsed - attrs.PRE) * nivel;
      setPeAtual(current => current === normalMaxPE ? nextMax : Math.min(current, nextMax));
    }
    setAttrs(updatedAttrs);
  }

  function handleClasseChange(novaClasse) {
    if (hasLockedPowers) return;
    setClasse(novaClasse);
    setTrilha(rulesByClass[novaClasse].defaultTrilha);
    setProfileError("");

    // 👇 Limpa os poderes antigos para não bugar a ficha 👇
    setSelectedPowers([]);
    setPowerDetails({});
    setVersatility(null);
    setOriginLocked(false);
    setSelectedParanormalPowers([]);

    if (novaClasse === "Combatente") {
      setClassSkillChoices(["", ""]);
    } else if (novaClasse === "Ocultista") {
      setClassSkillChoices(["Ocultismo", "Vontade"]);
    } else {
      setClassSkillChoices([]);
    }
  }

  function isAutoTrained(skillName) {
    return automatic.has(skillName);
  }

  function getSkillModifiers(skillName) {
    const auto = isAutoTrained(skillName);
    const skill = skillStates[skillName];
    const currentTraining = effectiveSkillGrades.get(skillName) || "destreinado";
    const outros = skill?.outros || 0;
    const fromEquipment = equipment.skills[skillName] || 0;
    const ignorePenalty = skillName === "Furtividade" && equipment.ignoreStealthPenalty;
    const sofreCarga = skillName === "Atletismo" ? swimming : !ignorePenalty && skillsCatalog.find(known => known.nome === skillName)?.carga;
    const armorPenalty = equipment.heavyArmor && sofreCarga ? 5 : 0;
    const loadPenalty = sobrecarregado && sofreCarga ? 5 : 0;
    const powerBonuses = passiveSkillBonuses(skillName, activeParanormalNames,
      activeAffinity === "Sangue" && affinityUpgraded("Sangue de Ferro"));
    if (asaSheet) powerBonuses.push(...chromeSkillBonuses(gear, skillName, chromeSkillContext[skillName])
      .map(effect => ({ ...effect, source: effect.name })));
    const isResistance = ["Fortitude", "Reflexos", "Vontade"].includes(skillName);
    const conditional = activeRitualEffects.reduce((best, { row, rule }) => {
      if (ritualTestContext === "disguise" && skillName === "Enganação" && row.ritual === "Distorcer Aparência") return Math.max(best, 10);
      if (ritualTestContext === "charm" && skillName === "Diplomacia" && row.ritual === "Enfeitiçar") return Math.max(best, 10);
      if (ritualTestContext === "trap" && isResistance && row.ritual === "Detecção de Ameaças" && row.form !== "basico") return Math.max(best, 5);
      if (ritualTestContext === "paranormal" && isResistance && row.ritual === "Proteção contra Rituais") return Math.max(best, rule.resistance.paranormal);
      if (ritualTestContext === "reaction" && skillName === "Reflexos" && row.ritual === "Salto Fantasma") return Math.max(best, 10);
      if (ritualTestContext === "reaction" && isResistance && row.ritual === "Alterar Destino") return Math.max(best, 15);
      return best;
    }, 0);
    const fromRitual = Math.max(ritualBuffs.allSkills, ritualBuffs.skills[skillName] || 0, conditional);
    if (fromRitual) powerBonuses.push({ source: "Rituais ativos", value: fromRitual });
    const fromPowers = powerBonuses.reduce((total, power) => total + power.value, 0);
    return { auto, currentTraining, outros, fromEquipment, armorPenalty, loadPenalty, powerBonuses,
      bonus: TRAINING_BONUS[currentTraining] + outros + fromEquipment + fromPowers - armorPenalty - loadPenalty };
  }

  function renderChromeCheck() {
    const available = skillsCatalog.filter(skill => chromeSkillBonuses(gear, skill.nome, true).length);
    if (!available.length) return null;
    const skill = available.find(entry => entry.nome === chromeCheck.skill);
    const context = skill && chromeSkillBonuses(gear, skill.nome, true).find(effect => effect.context);
    const stats = skill && getSkillModifiers(skill.nome);
    const penalty = skill && withoutProtectionProficiency && ["AGI", "FOR"].includes(skill.attr) ? 2 : 0;
    const dice = skill && chromeSkillDice(effectiveAttrs[skill.attr], affinityDice - penalty + (ritualBuffs.skillDice[skill.nome] || 0));
    const chosen = Number(chromeCheck.roll);
    const validRoll = Number.isInteger(chosen) && chosen >= 1 && chosen <= 20;
    return <div className="chrome-module">
      <label>Teste de perícia <select value={skill?.nome || ""} onChange={event => setChromeCheck({ skill: event.target.value, result: "" })}>
        <option value="">Selecione a perícia</option>
        {available.map(entry => <option key={entry.nome}>{entry.nome}</option>)}
      </select></label>
      {skill?.nome === "Atletismo" && <label><input type="checkbox" checked={swimming}
        onChange={event => setSwimming(event.target.checked)} /> Natação (aplica carga)</label>}
      {context && <label><input type="checkbox" checked={Boolean(chromeSkillContext[skill.nome])}
        onChange={event => setChromeSkillContext(previous => ({ ...previous, [skill.nome]: event.target.checked }))} /> {context.context}</label>}
      {dice && <label>Resultado do d20 na mesa
        <small>Role {dice.count}d20 e informe {dice.count === 1 ? "o resultado" : dice.takeHighest ? "o maior dado" : "o menor dado"} antes dos bônus.</small>
        <input type="number" min="1" max="20" step="1" value={chromeCheck.roll ?? ""}
          onChange={event => setChromeCheck(previous => ({ ...previous, roll: event.target.value }))} />
      </label>}
      <button type="button" disabled={!skill || !validRoll || missionCombat.logBusy || (skill.trainedOnly && stats.currentTraining === "destreinado")} onClick={async () => {
        if (!validRoll) return;
        const effects = chromeSkillBonuses(gear, skill.nome, chromeSkillContext[skill.nome]);
        const detail = effects.map(effect => `+${effect.value} ${effect.name}`).join(", ");
        const result = `${skill.nome === "Atletismo" && swimming ? "Atletismo (Natação)" : skill.nome} · d20 informado ${chosen} ${stats.bonus < 0 ? "−" : "+"} ${Math.abs(stats.bonus)} = ${chosen + stats.bonus}${detail ? ` (${detail})` : ""}.`;
        const logged = await appendCombatLog([{ personagem: getActiveCharacterName(), acao: result, rodada: rodadaAtual }]);
        if (!logged.error) setChromeCheck(previous => previous.skill === skill.nome ? { skill: skill.nome, result } : previous);
      }}>Registrar resultado</button>
      {chromeCheck.result && <p role="status">{chromeCheck.result}</p>}
    </div>;
  }

  function equipmentSlotFull(item) {
    const config = equipmentSlot(item);
    if (["shield", "tool"].includes(config?.slot) && !item.ritualHeld && handsUsed(inventario) >= 2) return true;
    return config && inventario.filter(gear =>
      gear.equipped && equipmentSlot(gear)?.slot === config.slot
    ).length >= config.limit;
  }

  function renderEquipmentSkillChoice(choice, values, onChange) {
    const { field, label, excluded } = choice;
    return <label key={field}>{label}
      <select value={choice.allowed && !choice.allowed.includes(values[field]) ? "" : values[field] || ""}
        required={Boolean(choice.allowed)} onChange={event => onChange(field, event.target.value)}>
        <option value="" disabled={Boolean(choice.allowed)}>Selecione a perícia</option>
        {skillsCatalog.filter(skill => skill.nome !== excluded &&
          (choice.allowed ? choice.allowed.includes(skill.nome) : !["Luta", "Pontaria"].includes(skill.nome))).map(skill =>
          <option key={skill.nome} value={skill.nome}>{skill.nome}</option>)}
      </select>
    </label>;
  }

  function resetInventoryDraft() {
    setEditingItemId(null);
    setFavoriteOnAdd(false);
    setParanormalToolOnAdd(false);
    setItemDiscountsOnAdd({});
    setPreparedOnAdd(false);
    setItemAcquisition("ordem");
    setItemBaseSelecionado(null);
    setItemRitual("");
    setItemRitualElement("");
    setComponentElementDraft("");
    setDraftItemSkills({});
    setDraftHeavyCaliber(false);
    setModsSelecionadas([]);
    setMaldicoesSelecionadas([]);
  }

  function editItemUpgrades(itemId) {
    const item = inventario.find(candidate => candidate.id === itemId);
    const catalogItem = item?.custom ? item : item && itemsByName.get(item.nome);
    if (!catalogItem) return;
    setItemBaseSelecionado({ ...catalogItem, ...item.upgradeBase });
    setEditingItemId(item.id);
    setFavoriteOnAdd(false);
    setParanormalToolOnAdd(false);
    setItemAcquisition(item.acquisition === "campo" ? "campo" : "ordem");
    setModsSelecionadas(item.modificacoes || []);
    setMaldicoesSelecionadas(item.maldicoes || []);
    setItemRitual(item.curseRitual || "");
    setItemRitualElement(item.curseRitualElement || "");
    setComponentElementDraft(elementalInventoryItems.has(item.nome) && AFFINITY_ELEMENTS.includes(item.elemento) ? item.elemento : "");
    setDraftItemSkills(Object.fromEntries(equipmentSkillFields(item).map(({ field }) => [field, item[field] || ""])));
    setDraftHeavyCaliber(Boolean(item.heavyCaliber));
  }

  async function saveInventoryDraft() {
    if (!previewItem || itemLimitError || (preparingPreview && (castingRitual.current || missionCombat.busy))) return;
    if (preparingPreview) {
      const identity = actionIdentity.current;
      if (!await useGuidedAbility("Preparado para Tudo", preparedCost, `Encontrou ${previewItem.nome} na mochila`, false) ||
          actionIdentity.current !== identity) return;
    }
    const upgrades = {
      ...previewItem,
      ...(canEditItemUpgrades(previewItem) && { upgradeBase }),
      ...(canChooseAmmoCaliber(previewItem) && { heavyCaliber: draftHeavyCaliber }),
      ...Object.fromEntries(draftSkillFields.map(({ field }) => [field, draftItemSkills[field] || ""])),
      modificacoes: modsSelecionadas,
      maldicoes: maldicoesSelecionadas,
      curseRitual: previewItem.curseRitual || "",
      curseRitualElement: previewItem.curseRitualElement || "",
    };
    if (editingItem) {
      const needsSkill = draftSkillFields.some(choice => choice.requiredForEquip && !draftItemSkills[choice.field]);
      setInventario(previous => removeInvalidAmmoLinks(previous.map(item => item.id === editingItem.id
        ? { ...item, ...upgrades, ...(item.equipped && needsSkill && { equipped: false }) } : item)));
      if (editingItem.curseRitual !== upgrades.curseRitual || editingItem.curseRitualElement !== upgrades.curseRitualElement) {
        setItemCastDrafts(previous => ({ ...previous, [editingItem.id]: {} }));
      }
    } else {
      const item = {
        id: Date.now(),
        ...upgrades,
        ...(canEquipDraft && { equipped: true }),
        acquisition: preparingPreview ? "ordem" : itemAcquisition,
      };
      setInventario(previous => [item, ...previous]);
      if (willFavoritePreview) setFavoriteWeaponId(String(item.id));
      if (willToolPreview) setParanormalToolItemId(String(item.id));
      if (discountsOnPreview.length) setItemDiscountChoices(previous => ({
        ...previous,
        ...Object.fromEntries(discountsOnPreview.map(name => [name, String(item.id)])),
      }));
    }
    resetInventoryDraft();
  }

  function setWeaponAmmo(weaponId, ammoId) {
    setInventario(previous => {
      const weapon = previous.find(item => item.id === weaponId);
      if (!weapon) return previous;
      if (ammoId) {
        const ammo = previous.find(item => String(item.id) === ammoId);
        if (!ammoFitsWeapon(weapon, ammo) || previous.some(item => item !== weapon && String(item.ammoId) === ammoId)) {
          return previous;
        }
      }
      return previous.map(item => item === weapon ? { ...item, ammoId } : item);
    });
  }

  function renderAmmoControl(weapon, linkedAmmo) {
    const expected = weaponAmmoName(weapon);
    if (!expected) return null;
    const options = inventario.filter(item => ammoFitsWeapon(weapon, item));
    const swornAttack = swornAmmoAttack(weapon, linkedAmmo);
    return (
      <div className="sheet-rule-fields sheet-item-skill-choices">
        <label>Munição vinculada
          <select value={linkedAmmo ? String(linkedAmmo.id) : ""} onChange={event => setWeaponAmmo(weapon.id, event.target.value)}>
            <option value="">Sem vínculo</option>
            {options.map((ammo, index) => {
              const inUse = inventario.some(item => item.id !== weapon.id && String(item.ammoId) === String(ammo.id));
              const label = [ammo.nome, ...(ammo.modificacoes || []), ammo.heavyCaliber && "Calibre grosso"].filter(Boolean).join(" · ");
              return <option key={ammo.id} value={String(ammo.id)} disabled={inUse}>
                {label}{options.filter(other => other.nome === ammo.nome).length > 1 ? ` · item ${index + 1}` : ""}{inUse ? " · em uso" : ""}
              </option>;
            })}
          </select>
        </label>
        {!options.length && <small>Na mochila, adicione {expected}{canChooseAmmoCaliber({ nome: expected }) &&
          weapon.modificacoes?.includes("Calibre Grosso") ? " de calibre grosso" : ""}.</small>}
        {swornAttack && <details className="sheet-weapon-attack">
          <summary>Disparo contra o alvo jurado</summary>
          <p>{["Ataque +10", swornAttack.critico && `Crítico ${swornAttack.critico}`, swornAttack.dano && `Dano ${swornAttack.dano}`].filter(Boolean).join(" · ")}</p>
          <small>{itemsByName.get(linkedAmmo.nome).desc} Os dados extras não são multiplicados no crítico.</small>
        </details>}
        {linkedAmmo?.modificacoes?.includes("Explosiva") && <small>Os +2d6 extras da munição Explosiva não são multiplicados no crítico.</small>}
      </div>
    );
  }

  function renderFavoriteWeaponControl() {
    if (!favoriteDiscount) return null;
    return (
      <div className="sheet-rule-fields sheet-item-skill-choices">
        <label>Arma favorita
          <select value={favorite ? favoriteWeaponId : ""} onChange={event => {
            setFavoriteWeaponId(event.target.value);
            setFavoriteOnAdd(false);
          }}>
            <option value="">Selecione uma arma</option>
            {favoriteOptions.map((item, index) =>
              <option key={item.id} value={String(item.id)}>
                {item.nome} · {itemCategoryAndSpace(item)}{favoriteOptions.some(other => other !== item && other.nome === item.nome) ? ` · item ${index + 1}` : ""}
              </option>)}
          </select>
        </label>
        <small>Redução de {categoryLabels[favoriteDiscount]} na categoria. {favoriteOptions.length ? "" : "Escolha uma arma na biblioteca do Inventário."}</small>
      </div>
    );
  }

  function renderParanormalToolControl() {
    if (!hasParanormalTools) return null;
    return <div className="sheet-rule-fields sheet-item-skill-choices">
      <label>Item de Ferramentas Paranormais
        <select value={discountedTool ? paranormalToolItemId : ""} onChange={event => {
          setParanormalToolItemId(event.target.value);
          setParanormalToolOnAdd(false);
        }}>
          <option value="">Selecione um item paranormal ou amaldiçoado</option>
          {paranormalTools.map((item, index) => <option key={item.id} value={String(item.id)}>
            {item.nome} · {itemCategoryAndSpace(item)}{paranormalTools.some(other => other !== item && other.nome === item.nome) ? ` · item ${index + 1}` : ""}
          </option>)}
        </select>
      </label>
      <small>Categoria −I para o item escolhido. Ativação dos itens paranormais por 0 PE.</small>
      {!paranormalTools.length && <small>Escolha um item na biblioteca do Inventário.</small>}
    </div>;
  }

  function renderItemDiscountControl(name) {
    const discount = itemDiscounts.find(option => option.name === name);
    if (!discount) return null;
    const options = inventario.filter(acceptsItemDiscount);
    const current = options.find(item => String(item.id) === itemDiscountChoices[name]);
    return <div className="sheet-rule-fields sheet-item-skill-choices" key={name}>
      <label>Item de {name}
        <select value={current ? String(current.id) : ""} onChange={event => {
          const value = event.target.value;
          setItemDiscountChoices(previous => ({ ...previous, [name]: value }));
          setItemDiscountsOnAdd(previous => ({ ...previous, [name]: false }));
        }}>
          <option value="">Selecione um item que não seja arma</option>
          {options.map((item, index) => <option key={item.id} value={String(item.id)}>
            {item.nome} · {itemCategoryAndSpace(item)}{options.some(other => other !== item && other.nome === item.nome) ? ` · item ${index + 1}` : ""}
          </option>)}
        </select>
      </label>
      <small>Categoria −I{discount.spaces > 0 && " e −1 espaço"}. {!options.length && "Escolha um item na biblioteca do Inventário."}</small>
    </div>;
  }

  function renderWorkWeaponControl() {
    if (origin !== "Operário") return null;
    return <div className="sheet-rule-fields sheet-item-skill-choices">
      <label>Arma de Ferramenta de Trabalho
        <select value={workWeaponName} onChange={event => setWorkWeaponName(event.target.value)}>
          <option value="">Selecione uma arma simples ou tática</option>
          {workWeapons.map(weapon => <option key={weapon.nome}>{weapon.nome}</option>)}
        </select>
      </label>
      <small>Escolha uma arma adequada à profissão. Ela recebe +1 no ataque, no dano e na margem de ameaça.</small>
    </div>;
  }

  function renderCrimeCompensaControl() {
    if (origin !== "Criminoso") return null;
    const accountedItems = inventario.filter(item => item.acquisition !== "campo");
    return <div className="sheet-rule-fields sheet-item-skill-choices">
      <label>Item de O Crime Compensa
        <select value={accountedItems.some(item => String(item.id) === crimeCompensaItemId) ? crimeCompensaItemId : ""}
          onChange={event => setCrimeCompensaItemId(event.target.value)}>
          <option value="">Selecione um item</option>
          {accountedItems.map((item, index) => <option key={item.id} value={String(item.id)}>
            {item.nome} · {itemCategoryAndSpace(item)}{accountedItems.some(other => other !== item && other.nome === item.nome) ? ` · item ${index + 1}` : ""}
          </option>)}
        </select>
      </label>
      <small>Escolha um item encontrado na missão anterior. Ele ocupa espaço normalmente e fica fora da contagem por patente.</small>
    </div>;
  }

  function renderEquipmentControl(item, session = false) {
    const config = equipmentSlot(item);
    const choices = equipmentSkillFields(item);
    if (!config && !choices.length) return null;
    const slotFull = !item.equipped && equipmentSlotFull(item);
    const stowing = turn.own && item.equipped && ["tool", "shield"].includes(config?.slot);
    const missingSkill = choices.some(choice => choice.requiredForEquip && !item[choice.field]);

    return (
      <div className="sheet-rule-fields">
        {!session && choices.map(choice => renderEquipmentSkillChoice(choice, item, (field, skill) => {
          setInventario(previous => previous.map(gear => gear.id === item.id
            ? { ...gear, [field]: skill, equipped: (!choice.requiredForEquip || Boolean(skill)) && gear.equipped }
            : gear));
        }))}
        {config && (
        <button type="button" style={styles.btnStep}
          aria-label={`${item.equipped ? "Desequipar" : "Equipar"} ${item.nome}`}
          disabled={slotFull || missingSkill || (stowing && (turn.busy || !!turn.check("movimento").error))}
          onClick={() => stowing ? stowItem(item) : setInventario(previous => previous.map(gear => gear.id === item.id
            ? { ...gear, equipped: !gear.equipped }
            : gear))}>
          {stowing ? "Guardar · 1 movimento" : item.equipped ? "Desequipar" : "Equipar"}
        </button>
        )}
        {slotFull && <small>Limite em uso atingido. Guarde ou desequipe outro item.</small>}
        {["tool", "shield"].includes(config?.slot) && <small>Mãos ocupadas · {handsUsed(inventario)}/2</small>}
      </div>
    );
  }

  function resetSkills() {
    setSkillStates(createDefaultSkillState());
    setSkillsError("");
  }

  function lockOriginAndClassSkills() {
    const requiredChoices = regra.fixedChoices.length;
    if (!origin) {
      flashProfileError("Selecione uma origem antes de confirmar o arquétipo.");
      return;
    }
    if (
      requiredChoices > 0 &&
      classSkillChoices.filter(Boolean).length !== requiredChoices
    ) {
      flashProfileError(
        "Preencha todas as perícias obrigatórias da classe antes de confirmar."
      );
      return;
    }
    if (
      new Set(classSkillChoices.filter(Boolean)).size !==
      classSkillChoices.filter(Boolean).length
    ) {
      flashProfileError("As escolhas fixas da classe não podem se repetir.");
      return;
    }

    setOriginLocked(true);
    setProfileError("");
  }

  function regularTrainingBudget(states) {
    const steps = skillsCatalog.map(({ nome }) => rankSteps(states, nome, automatic)
      .filter(grade => grade !== "treinado" || !automatic.has(nome)));
    return trainingProgress(steps, classe, attrs.INT, nex);
  }

  function setSkillTraining(skillName, nextTraining) {
    const rank = trainingGrades.indexOf(nextTraining);
    if (rank > trainingGrades.indexOf(trainingCap)) {
      flashSkillsError(`No NEX ${nex}%, o grau máximo permitido é ${trainingCap}.`);
      return;
    }
    const grants = trainingGrants.get(skillName) || [];
    if ((!rank && isAutoTrained(skillName)) || grants.some(grade => trainingGrades.indexOf(grade) > rank)) {
      flashSkillsError("Altere a origem, a classe ou a escolha no poder para remover esse grau.");
      return;
    }

    const trainingSteps = trainingGrades.slice(1, rank + 1).filter(grade =>
      !grants.includes(grade) && !(grade === "treinado" && isAutoTrained(skillName)));
    const nextStates = {
      ...skillStates,
      [skillName]: { ...skillStates[skillName], treino: nextTraining, trainingSteps },
    };
    const proposed = regularTrainingBudget(nextStates);
    if (proposed.free > training.free && proposed.free > freeChoicesAllowed) {
      flashSkillsError(`Você excedeu as perícias livres. Limite atual: ${freeChoicesAllowed}.`);
      return;
    }
    if ((proposed.expert > training.expert && proposed.expert > proposed.maxExpert) ||
        (proposed.veteran > training.veteran && proposed.veteran > proposed.maxVeteran)) {
      const sharedLimit = nex >= 70
        ? " Veterano e Expert compartilham as vagas do NEX 70%. Para redistribuir, reduza outro aumento primeiro."
        : "";
      flashSkillsError(`A ficha atingiu o limite de aumentos de Grau de Treinamento.${sharedLimit}`);
      return;
    }
    setSkillsError("");
    setSkillStates(nextStates);
  }

  function setSkillOtherBonus(skillName, value) {
    const parsed = value === "" ? 0 : Number(value);
    if (Number.isNaN(parsed)) return;
    setSkillStates((prev) => ({
      ...prev,
      [skillName]: { ...prev[skillName], outros: parsed },
    }));
  }

  function updatePowerDetails(slot, details) {
    setPowerDetails(previous => ({ ...previous, [slot]: details }));
  }

  function trainingGrantsBefore(milestone) {
    return resolvedTrainingGrants.filter(entry => powerAcquisitionNex(entry.slot) < milestone)
      .flatMap(entry => entry.choices);
  }

  function eligibleClassChoices(entries) {
    const valid = [];
    for (const entry of [...entries].sort((a, b) => powerAcquisitionNex(a.slot) - powerAcquisitionNex(b.slot))) {
      if (!classRequirement(entry.power, entry.slot, valid)) valid.push(entry);
    }
    return valid;
  }

  function classRequirement(power, slot, entries = validClassEntries) {
    const milestone = powerAcquisitionNex(slot);
    const otherEntries = entries.filter(entry => powerAcquisitionNex(entry.slot) < milestone);
    const { grades } = skillProgress(skillStates, automatic, trainingGrantsBefore(milestone), milestone);
    return classPowerRequirement(power, {
      attrs,
      nex: milestone,
      grades,
      names: otherEntries.map(entry => entry.name),
      elements: otherEntries.filter(entry => entry.name === "Especialista em Elemento")
        .map(entry => powerDetails[entry.slot]?.element).filter(Boolean),
      element: (powerDetails[slot]?.expandedPower || classEntries.find(entry => entry.slot === slot)?.name) === power.nome
        ? powerDetails[slot]?.element
        : "",
    });
  }

  function renderTrainingChoices(slot) {
    const choices = powerDetails[slot]?.training || [];
    const milestone = powerAcquisitionNex(slot);
    const cap = maxTrainingRank(milestone);
    const configured = resolvedTrainingGrants.find(entry => entry.slot === slot)?.choices.length || 0;
    const baseline = skillProgress(skillStates, automatic, trainingGrantsBefore(milestone), milestone).grades;
    return (
      <section className="sheet-rule-panel">
        <h4>Treinamento em Perícia</h4>
        <p>Escolha duas perícias diferentes ({configured}/2). Grau máximo desta vaga no NEX {milestone}%: {trainingGradeNames[trainingGrades[cap]]}.</p>
        <div className="sheet-rule-fields">
          {[0, 1].map(index => {
            const options = skillsCatalog.flatMap(({ nome }) => {
              if (choices[1 - index]?.skill === nome) return [];
              const current = trainingGrades.indexOf(baseline.get(nome));
              return current < cap ? [{ skill: nome, grade: trainingGrades[current + 1] }] : [];
            });
            const value = choices[index] ? `${choices[index].skill}:${choices[index].grade}` : "";
            const available = options.some(option => `${option.skill}:${option.grade}` === value);
            return (
              <label key={index}>{index + 1}ª perícia de Treinamento em Perícia
                <select value={value} disabled={powerDetails[slot]?.locked} onChange={event => {
                  const next = [...choices];
                  next[index] = options.find(option => `${option.skill}:${option.grade}` === event.target.value) || null;
                  updatePowerDetails(slot, { ...powerDetails[slot], training: next });
                }}>
                  <option value="">Selecione uma perícia</option>
                  {value && !available && <option value={value} disabled>{choices[index].skill} · {trainingGradeNames[choices[index].grade]} indisponível nesta vaga</option>}
                  {options.map(({ skill, grade }) => (
                    <option key={skill} value={`${skill}:${grade}`}>{skill} · {trainingGradeNames[grade]} (+{TRAINING_BONUS[grade]})</option>
                  ))}
                </select>
              </label>
            );
          })}
        </div>
      </section>
    );
  }

  function renderPowerLock(slot, isTrail = false) {
    const details = powerDetails[slot] || {};
    const entry = validClassEntries.find(choice => choice.slot === slot);
    const paranormal = validParanormalEntries.find(choice => choice.slot === slot);
    let complete = Boolean(isTrail || entry);
    if (entry?.name === "Treinamento em Perícia") {
      complete = resolvedTrainingGrants.find(choice => choice.slot === slot)?.choices.length === 2;
    } else if (entry?.name === "Transcender") {
      complete = Boolean(paranormal);
      if (paranormal?.name === "Expansão de Conhecimento") {
        complete = validClassEntries.some(choice => choice.slot === slot && choice.name !== "Transcender");
      } else if (paranormal?.name === "Aprender Ritual") {
        complete = Boolean(paranormal.ritual);
      } else if (paranormal?.name === "Resistir a Elemento") {
        complete = Boolean(paranormal.element);
      }
    }
    if (validClassEntries.some(choice => choice.slot === slot && ["Mestre em Elemento", "Especialista em Elemento"].includes(choice.name))) {
      complete = complete && Boolean(details.element);
    }
    if (favoriteRitualEntries.some(entry => entry.slot === slot)) {
      complete = complete && nativeRituals.includes(details.favoriteRitual);
    }
    const linkedMissionId = playerCharacters.find(character => character.id === selectedCharacterId)?.missionId;
    return (
      <div className="sheet-rule-actions">
        {details.locked ? (
          <>
            <small>Escolha confirmada</small>
            {canUnlockCharacterPowers(linkedMissionId) ? (
              <button type="button" style={styles.btnStep} disabled={Boolean(unlockingCharacterPower)}
                onClick={() => void unlockCharacterPower(selectedCharacterId, linkedMissionId, slot)}>
                Desbloquear escolha
              </button>
            ) : <small>{linkedMissionId ? "Desbloqueio pelo mestre da campanha ou administrador." : "Desbloqueio pelo administrador."}</small>}
          </>
        ) : (
          <button type="button" style={styles.btnStep} disabled={!complete}
            onClick={() => updatePowerDetails(slot, { ...details, locked: true })}>
            Confirmar escolha
          </button>
        )}
      </div>
    );
  }

  function renderPowerConfiguration(slot) {
    const selected = classEntries.find(entry => entry.slot === slot);
    const expansionIndex = expansions.findIndex(entry => entry.slot === slot);
    const expanded = expandedCandidates.find(entry => entry.slot === slot);
    const details = powerDetails[slot] || {};
    const effective = validClassEntries.find(entry => entry.slot === slot && entry.name !== "Transcender");
    const elementalPower = expanded?.name || selected?.name;
    const isMaster = elementalPower === "Mestre em Elemento";
    const isSpecialist = elementalPower === "Especialista em Elemento";
    const milestone = powerAcquisitionNex(slot);
    const elements = validClassEntries.filter(entry =>
      powerAcquisitionNex(entry.slot) < milestone && entry.name === "Especialista em Elemento")
      .map(entry => powerDetails[entry.slot]?.element).filter(Boolean);
    const classPower = classPowerList.find(power => power.nome === selected?.name);
    const paranormal = paranormalPowers.find(power => power.nome === paranormalEntries.find(entry => entry.slot === slot)?.name);
    const requirement = classPower && classRequirement(classPower, slot);
    const paranormalError = paranormal && !validParanormalEntries.some(entry => entry.slot === slot)
      ? paranormalSlotRequirement(paranormal, slot, validParanormalEntries, activeAffinity) : "";
    const maxLearnedCircle = milestone >= 75 ? 3 : milestone >= 45 ? 2 : 1;
    const otherLearned = paranormalEntries.filter(entry => entry.slot !== slot).map(entry => entry.ritual);
    const availableRituals = learnedRituals.filter(name =>
      !otherLearned.includes(name) && ritualCirclesByName.get(name) <= maxLearnedCircle);
    const eligibleResistanceElements = AFFINITY_ELEMENTS.filter(element => {
      const count = paranormalEntries.filter(entry =>
        entry.slot !== slot && entry.name === "Resistir a Elemento" && entry.element === element).length;
      return count === 0 || (count === 1 && activeAffinity === element);
    });
    return (
      <>
        {requirement && <p role="status">{requirement}</p>}
        {paranormalError && <p role="status">{paranormalError}</p>}
        {selected?.name === "Treinamento em Perícia" && renderTrainingChoices(slot)}
        {effective?.name === "Ferramentas Paranormais" && renderParanormalToolControl()}
        {effective?.name === "Mochila de Utilidades" && renderItemDiscountControl(effective.name)}
        {effective?.name === "Ritual Predileto" && <label className="sheet-rule-fields">Ritual escolhido para Ritual Predileto
          <select value={nativeRituals.includes(details.favoriteRitual) ? details.favoriteRitual : ""} disabled={details.locked}
            onChange={event => updatePowerDetails(slot, { ...details, favoriteRitual: event.target.value })}>
            <option value="">Escolha um ritual conhecido</option>
            {nativeRituals.filter(name => !favoriteRituals.has(name) || name === details.favoriteRitual)
              .map(name => <option key={name}>{name}</option>)}
          </select>
        </label>}
        {paranormal?.nome === "Aprender Ritual" && (
          <label className="sheet-rule-fields">Ritual de Aprender Ritual
            <select disabled={details.locked} value={availableRituals.includes(details.learnedRitual) ? details.learnedRitual : ""}
              onChange={event => updatePowerDetails(slot, { ...details, learnedRitual: event.target.value })}>
              <option value="">Associe um ritual do grimório</option>
              {availableRituals.map(name => <option key={name}>{name}</option>)}
            </select>
          </label>
        )}
        {paranormal?.nome === "Resistir a Elemento" && (
          <label className="sheet-rule-fields">Elemento de Resistir a Elemento
            <select disabled={details.locked} value={details.resistanceElement || ""}
              onChange={event => updatePowerDetails(slot, { ...details, resistanceElement: event.target.value })}>
              <option value="">Selecione um elemento</option>
              {eligibleResistanceElements.map(element => <option key={element}>{element}</option>)}
            </select>
          </label>
        )}
        {expansionIndex >= 0 && (
          <section className="sheet-rule-panel" aria-label="Expansão de Conhecimento">
            <h4>{expansionIndex === 0 ? "Expansão de Conhecimento" : "Expansão de Conhecimento · Afinidade"}</h4>
            {expanded && <p>{expanded.name} · {expanded.power.source}</p>}
            {expanded && <p>{expanded.power.desc}</p>}
            {expanded && !effective && <p role="status">{classRequirement(expanded.power, slot)}</p>}
            <button type="button" style={styles.btnStep} disabled={details.locked} onClick={() => setPowerPicker({ slot, expansion: true })}>
              {expanded ? "Trocar poder de outra classe" : "Escolher poder de outra classe"}
            </button>
          </section>
        )}
        {(isSpecialist || isMaster) && (
          <label className="sheet-rule-fields">Elemento de {elementalPower}
            <select disabled={details.locked} value={details.element || ""} onChange={event => updatePowerDetails(slot, { ...details, element: event.target.value })}>
              <option value="">Selecione um elemento</option>
              {(isMaster ? [...new Set(elements)] : AFFINITY_ELEMENTS).map(element => <option key={element}>{element}</option>)}
            </select>
          </label>
        )}
      </>
    );
  }

  function updatePowerChoice(slot, powerName, paranormalName = "") {
    if (selectedPowers[slot] !== powerName || (selectedParanormalPowers[slot] || "") !== paranormalName) {
      updatePowerDetails(slot, {});
    }
    setSelectedPowers(previous => {
      const updated = [...previous];
      updated[slot] = powerName;
      return updated;
    });
    setSelectedParanormalPowers(previous => {
      const updated = [...previous];
      updated[slot] = paranormalName;
      return updated;
    });
  }

  function choosePower(option) {
    const { slot, paranormal, expansion } = powerPicker;
    if (option.disabledReason || powerDetails[slot]?.locked) return;
    if (expansion) {
      if (powerDetails[slot]?.expandedPower !== option.nome) updatePowerDetails(slot, { expandedPower: option.nome });
      setPowerPicker(null);
      return;
    }
    if (!paranormal && option.kind === "class" && option.nome === "Transcender") {
      setPowerPicker({ slot, paranormal: true });
      return;
    }
    if (paranormal && affinity.element && powerAcquisitionNex(slot) >= 50) {
      setAffinity(previous => previous.active ? previous : { ...previous, active: true });
    }
    if (slot === "versatility") {
      if (versatility?.name !== (paranormal ? "Transcender" : option.trail || option.nome) ||
          (versatility?.paranormal || "") !== (paranormal ? option.nome : "")) {
        updatePowerDetails(slot, {});
      }
      setVersatility(paranormal
        ? { kind: "class", name: "Transcender", paranormal: option.nome }
        : { kind: option.kind, name: option.trail || option.nome });
    } else {
      updatePowerChoice(slot, paranormal ? "Transcender" : option.nome, paranormal ? option.nome : "");
    }
    setPowerPicker(null);
  }

  function powerOptions({ slot, paranormal, expansion }) {
    const milestone = powerAcquisitionNex(slot);
    const otherClassEntries = validClassEntries.filter(entry => powerAcquisitionNex(entry.slot) < milestone);
    if (expansion) {
      const selectedElsewhere = expandedCandidates.filter(entry => entry.slot !== slot).map(entry => entry.name);
      return [...otherClassPowers.values()].filter(power => !selectedElsewhere.includes(power.nome)).map(power => ({
        ...power,
        id: power.nome,
        subtitle: power.source,
        disabledReason: classRequirement(power, slot, otherClassEntries),
      }));
    }
    if (paranormal) {
      const selectedElsewhere = paranormalEntries.filter(entry => entry.slot !== slot).map(entry => entry.name);
      const eligiblePrerequisites = validParanormalEntries.filter(entry => powerAcquisitionNex(entry.slot) < milestone);
      const selectedAffinity = milestone >= 50 ? affinity.element : "";
      const repeatable = ["Aprender Ritual", "Resistir a Elemento"];
      return paranormalPowers.flatMap(power => {
        const copies = selectedElsewhere.filter(name => name === power.nome).length;
        const earlierCopies = eligiblePrerequisites.filter(entry => entry.name === power.nome).length;
        const canUpgrade = copies === 1 && earlierCopies === 1 && selectedAffinity === power.elemento && power.desc.includes("Afinidade:");
        if (copies && !canUpgrade && !repeatable.includes(power.nome)) return [];
        return [{
          ...power,
          id: power.nome,
          disabledReason: paranormalSlotRequirement(power, slot, validParanormalEntries, selectedAffinity),
          ...(canUpgrade && { subtitle: `${power.elemento} · Afinidade`, desc: power.desc.split("Afinidade:")[1].trim() }),
        }];
      });
    }
    const selectedElsewhere = activeClassPowerNames.filter((_, index) => index !== slot);
    if (slot !== "versatility" && versatilePower) selectedElsewhere.push(versatilePower.nome);
    const repeatable = ["Transcender", "Treinamento em Perícia", "Especialista em Elemento", "Mestre em Elemento", "Ritual Predileto"];
    const options = classPowerList
      .filter(power => !selectedElsewhere.includes(power.nome) || repeatable.includes(power.nome))
      .map(power => ({
        ...power,
        kind: "class",
        filter: "class",
        id: power.nome,
        subtitle: "Poder de classe",
        disabledReason: classRequirement(power, slot, otherClassEntries),
      }));
    if (slot !== "versatility") return options;
    const otherTrails = Object.entries(classTrails).flatMap(([trail, abilities]) => {
      if (trail === trilha) return [];
      const first = abilities.find(ability => ability.nex === 10);
      return first ? [{ ...first, kind: "trail", filter: "trail", id: `trail:${trail}`, trail, subtitle: `Primeira habilidade de ${trail}` }] : [];
    });
    return [...otherTrails, ...options];
  }

  useEffect(() => {
    if (!trilhasDisponiveis.includes(trilha)) {
      setTrilha(trilhasDisponiveis[0]);
    }
  }, [classe, trilha, trilhasDisponiveis]);

  async function checkPreviousCombatCharacter(characterId) {
    const { error } = await supabase.rpc("asa_withdraw_other_combat_characters", { p_character_id: characterId });
    // Local previews can run ahead of the combat migration. Keep turn ownership checks intact.
    if (import.meta.env.DEV && error?.code === "PGRST202") {
      console.warn("Banco sem retirada automática da ficha anterior. A participação no combate foi mantida.");
      return true;
    }
    return !error;
  }

  async function openHomeCharacter(character, campaignId) {
    if (!character?.nome?.trim() || !(await saveQueue.flush())) return;
    const target = campaignId || missions.find(mission => mission.id === character.missionId)?.id || "";
    if (target && target !== character.missionId) {
      const { data, error } = await supabase.rpc("asa_assign_character_mission", {
        p_character_id: character.id,
        p_mission_id: target,
        p_expected_revision: saveQueue.revisionFor(character.id),
      });
      if (error || !data) {
        setCampaignError(error?.message?.includes("while powers are confirmed")
          ? "Esta ficha tem poderes confirmados. A troca de campanha deve ser feita por um administrador."
          : "Não foi possível vincular o personagem à campanha.");
        return;
      }
      const snapshot = saveQueue.seed(data.id, data.revision, data.sheet_json || {});
      setCharacterSheets(prev => ({ ...prev, [data.id]: snapshot }));
      setPlayerCharacters(prev => prev.map(item => item.id === data.id ? { ...item, missionId: target } : item));
    }
    const { error } = await supabase.rpc("update_my_profile_name", { next_name: character.nome.trim() });
    if (error) { setCampaignError("Não foi possível salvar o nome do perfil."); return; }
    if (!(await checkPreviousCombatCharacter(character.id))) {
      setCampaignError("Não foi possível conferir a ficha anterior no combate. Tente novamente.");
      return;
    }
    void missionCombat.refresh();
    setCampaignError("");
    setSelectedCharacterId(character.id);
    setSelectedMission(target);
    setNomePersonagem(character.nome.trim());
    setActiveTab("status");
    setPreMissionReady(true);
  }

  async function createHomeCharacter() {
    const name = window.prompt("Nome do personagem:")?.trim();
    if (!name || !(await saveQueue.flush())) return;
    const created = await createRemoteCharacter(name);
    if (!created) return;
    if (!(await checkPreviousCombatCharacter(created.id))) {
      setCampaignError("A ficha foi criada. Abra-a na lista para tentar retirar a ficha anterior do combate.");
      return;
    }
    setCampaignError("");
    setSelectedCharacterId(created.id);
    setSelectedMission("");
    setActiveTab("status");
    setPreMissionReady(true);
  }

  async function deleteHomeCharacter(character) {
    if (playerCharacters.length <= 1 || !window.confirm(`Excluir o personagem "${character.nome}"?`)) return;
    if (!(await saveQueue.flush())) return;
    const { error } = await supabase.from("characters").delete().eq("id", character.id);
    if (error) { setCampaignError("Não foi possível excluir o personagem."); return; }
    setPlayerCharacters(previous => previous.filter(item => item.id !== character.id));
    setCharacterSheets(previous => {
      const next = { ...previous };
      delete next[character.id];
      return next;
    });
    if (selectedCharacterId === character.id) setSelectedCharacterId("");
  }

  function openHomeAdministration() {
    if (!canUseAdminPanel) return;
    if (homeSection === "characters") setSelectedMission("");
    setHomeAdminOpen(true);
  }

  function openMasterTable() {
    if (!isDM) return;
    setMasterTab("characters");
    setTabletopPanel("");
    setMasterWorkspace(true);
  }

  if (campaignInvite) {
    return <RedeemCampaignInvite key={campaignInvite} token={campaignInvite}
      characters={playerCharacters} ready={remoteCharactersReady} createCharacter={createRemoteCharacter}
      beforeRedeem={() => saveQueue.flush()} onClose={onCloseCampaignInvite}
      onJoined={async missionId => {
        if (!(await loadRemoteCampaignData({ keepCurrent: true }))) throw new Error("Falha ao consultar a campanha");
        setSelectedMission(missionId);
        setHomeSection("campaigns");
        onCloseCampaignInvite();
      }} />;
  }

  if (!preMissionReady && !inMasterWorkspace) {
    const administration = homeAdminOpen && canUseAdminPanel ? (
          <div style={styles.container}>
            <div style={styles.statusBox}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: "12px",
                  flexWrap: "wrap",
                  marginBottom: "18px",
                }}
              >
                <h1 style={styles.sectionTitle}>{selectedCampaign ? `Gerenciar ${selectedCampaign.name}` : "Administração"}</h1>
                <button
                  onClick={loadAdminPanelData}
                  style={{ ...styles.btnStep, borderColor: colors.brand, color: colors.brand }}
                >
                  Atualizar
                </button>
              </div>

              {adminNotice && <p role="status" tabIndex={-1} ref={adminNoticeRef}>{adminNotice}</p>}
              {adminLoading && (
                <div style={{ color: colors.muted, marginBottom: "14px" }}>
                  Carregando dados administrativos...
                </div>
              )}

              <div style={{ ...styles.tabGrid, marginBottom: "18px" }}>
                {adminProfiles.map((profile) => {
                  const chars = adminCharacters.filter((c) => c.owner_id === profile.id);
                  return (
                    <div key={profile.id} style={styles.summaryCard}>
                      <div style={{ color: "#fff", fontWeight: "bold", marginBottom: "6px" }}>
                        {profile.email || profile.id}
                      </div>
                      {isAdmin && <label style={{ display: "grid", gap: "6px", marginBottom: "12px" }}>
                        <span style={styles.attrLabel}>Papel no site</span>
                        <select value={normalizeRole(profile.role) === "admin" ? "admin" : "player"}
                          onChange={event => updateProfileRole(profile.id, event.target.value)} style={styles.selectField}>
                          <option value="player">Conta comum</option>
                          <option value="admin">Administrador</option>
                        </select>
                      </label>}
                      {isAdmin && selectedCampaign && <label style={{ display: "grid", gap: "6px", marginBottom: "12px" }}>
                        <span style={styles.attrLabel}>Papel em {selectedCampaign.name}</span>
                        <select
                          value={selectedCampaign.created_by === profile.id ? "dm" : missionMembers.find(
                            member => member.user_id === profile.id && member.mission_id === selectedCampaign.id)?.role || ""}
                          disabled={selectedCampaign.created_by === profile.id}
                          onChange={event => setCampaignRole(profile.id, event.target.value)}
                          style={styles.selectField}
                        >
                          <option value="">Sem acesso</option>
                          <option value="player">Jogador</option>
                          <option value="dm">Mestre</option>
                        </select>
                      </label>}
                      <div style={{ ...styles.attrLabel, marginBottom: "8px" }}>
                        PERSONAGENS ({chars.length})
                      </div>
                      <div style={{ display: "grid", gap: "8px" }}>
                        {chars.length === 0 && (
                          <div style={{ color: "#666", fontSize: "12px" }}>
                            Nenhum personagem salvo no Supabase.
                          </div>
                        )}
                        {chars.map(char => {
                          const destinations = adminProfiles.filter(owner => owner.id !== char.owner_id);
                          const destination = destinations.find(owner => owner.id === transferDestinations[char.id]);
                          const transferring = transferringCharacterId === char.id;
                          const busy = adminLoading || Boolean(linkingCharacterId || transferringCharacterId || unlockingCharacterPower);
                          return (
                            <div
                              key={char.id}
                              style={{
                                border: "1px solid rgba(255,255,255,0.08)",
                                borderRadius: "8px",
                                padding: "10px",
                                background: "rgba(0,0,0,0.28)",
                              }}
                            >
                              <div style={{ color: colors.brand, fontWeight: "bold" }}>
                                {char.name}
                              </div>
                              <div style={{ color: "#aaa", fontSize: "12px", lineHeight: 1.6 }}>
                                NEX {char.nex || 5}% | {char.classe || "Classe indefinida"} | {char.trilha || "Trilha indefinida"}
                              </div>
                              {isAdmin && (
                                <label style={{ display: "grid", gap: 6, marginTop: 8 }}>
                                  <span style={styles.attrLabel}>Missão de {char.name}</span>
                                  <select
                                    style={styles.selectField}
                                    value={char.mission_id || ""}
                                    disabled={busy}
                                    onChange={event => { void linkCharacterToMission(char, event.target.value); }}
                                  >
                                    <option value="" disabled>Sem missão</option>
                                    {missions.map(mission => <option key={mission.id} value={mission.id}>{mission.name}</option>)}
                                  </select>
                                </label>
                              )}
                              {canUnlockCharacterPowers(char.mission_id) && Object.entries(char.power_details || {})
                                .filter(([, details]) => details?.locked === true)
                                .map(([slot]) => {
                                  const name = slot === "versatility"
                                    ? char.versatility?.paranormal || char.versatility?.name
                                    : char.paranormal_powers?.[slot] || char.powers?.[slot];
                                  return (
                                    <div key={slot} className="sheet-rule-actions">
                                      <span>{name || "Poder"} · NEX {powerAcquisitionNex(slot)}%</span>
                                      <button type="button" style={styles.btnStep}
                                        disabled={busy || Boolean(unlockingCharacterPower)}
                                        onClick={() => void unlockCharacterPower(char.id, char.mission_id, slot, char.revision)}>
                                        Desbloquear {name || "escolha"}
                                      </button>
                                    </div>
                                  );
                                })}
                              {isAdmin && (
                                <form className="sheet-transfer-owner" aria-busy={transferring} onSubmit={event => {
                                  event.preventDefault();
                                  if (destination) void transferCharacter(char, destination.id);
                                }}>
                                  <label>
                                    <span style={styles.attrLabel}>Nova conta para {char.name}</span>
                                    <select value={destination?.id || ""} style={styles.selectField}
                                      disabled={busy || !destinations.length}
                                      onChange={event => {
                                        const nextOwnerId = event.target.value;
                                        setTransferDestinations(previous => ({ ...previous, [char.id]: nextOwnerId }));
                                        if (transferError?.id === char.id) setTransferError(null);
                                      }}>
                                      <option value="">Selecione a conta de destino</option>
                                      {destinations.map(owner => (
                                        <option key={owner.id} value={owner.id}>{owner.email || owner.id}</option>
                                      ))}
                                    </select>
                                  </label>
                                  <button type="submit" style={styles.btnStep} disabled={busy || !destination}>
                                    {transferring ? "Transferindo…" : "Transferir ficha"}
                                  </button>
                                  {!destinations.length && <small>Nenhuma outra conta cadastrada está disponível para receber a ficha.</small>}
                                  {transferError?.id === char.id && <p className="sheet-transfer-error" role="alert">{transferError.message}</p>}
                                </form>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
    ) : null;
    return <CampaignHome
      section={homeSection} setSection={section => { setHomeAdminOpen(false); setHomeSection(section); }}
      campaigns={missions.map(mission => ({ ...mission, manager: canManageCampaign(mission) }))}
      characters={playerCharacters} sheets={characterSheets}
      activeCampaign={selectedCampaign ? { ...selectedCampaign, owned: selectedCampaign.created_by === user.id } : null}
      ownedCount={ownedCampaignCount} campaignLimit={CAMPAIGN_LIMIT}
      administration={administration} onCloseAdministration={() => setHomeAdminOpen(false)}
      ready={remoteCharactersReady} error={missionDraft || deleteCampaignDraft ? "" : campaignError} sync={syncIndicator}
      isAdmin={isAdmin && canUseAdminPanel} canManage={isDM} onSelectCampaign={setSelectedMission}
      canSwitchCampaignView={canManageSelectedCampaign} playerView={playerView}
      onSwitchCampaignView={() => {
        setHomeAdminOpen(false);
        setPlayerViewCampaigns(previous => ({ ...previous, [selectedMission]: !previous[selectedMission] }));
      }}
      onOpenCharacter={openHomeCharacter} onCreateCharacter={createHomeCharacter}
      onDelete={deleteHomeCharacter} onRefresh={loadRemoteCampaignData} onSignOut={signOut}
      onCreateCampaign={() => { setCampaignError(""); setMissionDraft({ name: "", turns: true }); }}
      onManage={openHomeAdministration} onMasterTable={openMasterTable}
      onDeleteCampaign={campaign => { setCampaignError(""); setDeleteCampaignDraft({ id: campaign.id, name: "" }); }}
    >
            {missionDraft && (
              <div style={styles.popupOverlay}>
                <form style={styles.popupBox} role="dialog" aria-modal="true" aria-label="Criar campanha"
                  data-asa-dialog="mission-create" tabIndex={-1} onSubmit={createMission}>
                  <h2 style={styles.sectionTitle}>Criar campanha</h2>
                  <div className="sheet-rule-fields">
                    <label>Nome da campanha
                      <input required maxLength={120} value={missionDraft.name}
                        onChange={event => setMissionDraft(previous => ({ ...previous, name: event.target.value }))} />
                    </label>
                  </div>
                  {combatSettingsAvailable ? <fieldset disabled={creatingMission}>
                    <legend>Como o mestre vai conduzir o combate?</legend>
                    <label><input type="radio" name="combat-mode" checked={missionDraft.turns}
                      onChange={() => setMissionDraft(previous => ({ ...previous, turns: true }))} /> Pela mesa virtual, com iniciativa, turnos e limite de PE</label>
                    <br />
                    <label><input type="radio" name="combat-mode" checked={!missionDraft.turns}
                      onChange={() => setMissionDraft(previous => ({ ...previous, turns: false }))} /> Por voz, com controle manual</label>
                  </fieldset> : <p>A escolha do modo de combate ficará disponível após a atualização do banco.</p>}
                  {campaignError && <p role="alert">{campaignError}</p>}
                  <div className="sheet-rule-actions">
                    <button type="button" style={styles.btnStep} disabled={creatingMission} onClick={() => setMissionDraft(null)}>Cancelar</button>
                    <button type="submit" style={styles.btnStep} disabled={creatingMission || !missionDraft.name.trim()}>
                      {creatingMission ? "Criando…" : "Criar campanha"}
                    </button>
                  </div>
                </form>
              </div>
            )}
      {deleteCampaignDraft && selectedCampaign?.id === deleteCampaignDraft.id && (
        <div style={styles.popupOverlay}>
          <form style={styles.popupBox} role="dialog" aria-modal="true" aria-label="Excluir campanha"
            data-asa-dialog="campaign-delete" tabIndex={-1} onSubmit={deleteOwnedCampaign}>
            <h2>Excluir {selectedCampaign.name}</h2>
            <p>A mesa, os materiais e o histórico da campanha serão apagados. Os personagens serão mantidos sem campanha.</p>
            <div className="sheet-rule-fields">
              <label>Digite o nome da campanha para confirmar
                <input required value={deleteCampaignDraft.name} disabled={deletingCampaign}
                  onChange={event => setDeleteCampaignDraft({ ...deleteCampaignDraft, name: event.target.value })} />
              </label>
            </div>
            {campaignError && <p role="alert">{campaignError}</p>}
            <div className="sheet-rule-actions">
              <button type="button" disabled={deletingCampaign} onClick={() => { setDeleteCampaignDraft(null); setCampaignError(""); }}>Cancelar</button>
              <button type="submit" className="asa-home-danger" disabled={deletingCampaign || deleteCampaignDraft.name !== selectedCampaign.name}>
                {deletingCampaign ? "Excluindo…" : "Confirmar exclusão"}
              </button>
            </div>
          </form>
        </div>
      )}
    </CampaignHome>;
  }

  if (selectedCharacterId && hydratedCharacterId !== selectedCharacterId && !inMasterWorkspace && !(isDM && activeTab === "mesa")) {
    return <main className="campaign-background" style={styles.body}><p role="status">Carregando ficha…</p></main>;
  }

  if (!setupComplete && !inMasterWorkspace && !(isDM && activeTab === "mesa")) {
    return (
      <div className="with-sync campaign-background" style={styles.body}>
        <button
          onClick={signOut}
          style={{
            position: "fixed",
            top: isMobile ? "10px" : "20px",
            right: isMobile ? "10px" : "20px",
            zIndex: 9999,
            background: "#ff1744",
            color: "#fff",
            border: "none",
            padding: isMobile ? "8px 12px" : "10px 14px",
            borderRadius: "8px",
            cursor: "pointer",
            fontFamily: "inherit",
            fontWeight: "bold",
            fontSize: isMobile ? "12px" : "14px",
            boxShadow: "0 0 10px rgba(255, 23, 68, 0.4)",
          }}
        >
          Sair
        </button>
        <main
          style={{
            width: "100%",
            maxWidth: "900px",
            margin: "0 auto",
            padding: isMobile ? "72px 12px 20px" : "40px 20px",
          }}
        >
          {syncIndicator}
          <div style={{ ...styles.summaryCard, marginBottom: "14px" }}>
            <h2
              style={{
                margin: 0,
                color: colors.brand,
                letterSpacing: "3px",
                textShadow: colors.glow,
              }}
            >
              INICIALIZAÇÃO DE AGENTE
            </h2>
            <p style={{ color: "#9fb7c2", marginTop: "8px", marginBottom: 0 }}>
              Selecione Origem e Classe para iniciar a ficha.
            </p>
          </div>

          {setupStep === 1 && (
            <div style={styles.summaryCard}>
              <div style={{ ...styles.attrLabel, marginBottom: "10px" }}>
                ETAPA 1/4 · ORIGEM
              </div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: isMobile ? "1fr" : "1.1fr 1fr",
                  gap: "12px",
                }}
              >
                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignContent: "flex-start" }}>
                  {Object.keys(originsData).map((item) => (
                    <button
                      key={item}
                      onClick={() => { setOrigin(item); setOriginLocked(false); }}
                      style={{
                        ...styles.btnStep,
                        borderColor: origin === item ? colors.brand : "#333",
                        color: origin === item ? colors.brand : "#999",
                        background: origin === item ? `${colors.brand}11` : "#0b0b0f",
                      }}
                    >
                      {item}
                    </button>
                  ))}
                </div>
                <div
                  style={{
                    border: "1px solid #2a2a2a",
                    borderRadius: "10px",
                    padding: "12px",
                    background: "rgba(0,0,0,0.2)",
                  }}
                >
                  <div style={{ color: colors.brand, fontSize: "12px", marginBottom: "8px" }}>
                    {origin}
                  </div>
                  <div style={{ color: "#b6c7d0", fontSize: "12px", lineHeight: 1.5 }}>
                    {originDescription[origin]}
                  </div>
                  <div style={{ marginTop: "10px", fontSize: "12px", color: "#ddd" }}>
                    <strong>Perícias treinadas:</strong>{" "}
                    {originsData[origin]?.length
                      ? originsData[origin].join(" • ")
                      : "Duas à escolha do mestre"}
                  </div>
                  <div style={{ marginTop: "8px", fontSize: "12px", color: "#ddd" }}>
                    <strong>Poder da origem:</strong> {originPowerName[origin]}
                  </div>
                  <div
                    style={{
                      marginTop: "6px",
                      fontSize: "12px",
                      color: "#cfd8dc",
                      lineHeight: 1.5,
                      whiteSpace: "pre-line",
                    }}
                  >
                    {originPowerDesc[origin]}
                  </div>
                </div>
              </div>
              <div style={{ marginTop: "16px", textAlign: "right" }}>
                <button
                  onClick={() => setSetupStep(2)}
                  style={{ ...styles.btnStep, borderColor: colors.brand, color: colors.brand }}
                >
                  Próximo
                </button>
              </div>
            </div>
          )}

          {setupStep === 2 && (
            <div style={styles.summaryCard}>
              <div style={{ ...styles.attrLabel, marginBottom: "10px" }}>
                ETAPA 2/4 · CLASSE
              </div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: isMobile ? "1fr" : "1fr 1fr",
                  gap: "12px",
                }}
              >
                <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignContent: "flex-start" }}>
                  {["Combatente", "Especialista", "Ocultista"].map((c) => (
                    <button
                      key={c}
                      onClick={() => handleClasseChange(c)}
                      disabled={hasLockedPowers}
                      style={{
                        ...styles.btnStep,
                        borderColor: classe === c ? colors.brand : "#333",
                        color: classe === c ? colors.brand : "#999",
                        background: classe === c ? `${colors.brand}11` : "#0b0b0f",
                      }}
                    >
                      {c}
                    </button>
                  ))}
                </div>
                <div
                  style={{
                    border: "1px solid #2a2a2a",
                    borderRadius: "10px",
                    padding: "12px",
                    background: "rgba(0,0,0,0.2)",
                    fontSize: "12px",
                    color: "#ddd",
                    lineHeight: 1.55,
                  }}
                >
                  <div style={{ color: colors.brand, marginBottom: "8px" }}>
                    {classe}
                  </div>
                  <div style={{ color: "#b6c7d0", marginBottom: "8px" }}>
                    {classInfo[classe]?.role}
                  </div>
                  <div
                    style={{
                      color: "#cfd8dc",
                      marginBottom: "8px",
                      lineHeight: 1.5,
                    }}
                  >
                    {classInfo[classe]?.full}
                  </div>
                  <div>
                    <strong>PV iniciais:</strong> {classInfo[classe]?.pv}
                  </div>
                  <div>
                    <strong>PE iniciais:</strong> {classInfo[classe]?.pe}
                  </div>
                  <div>
                    <strong>SAN inicial:</strong> {classInfo[classe]?.san}
                  </div>
                  <div style={{ marginTop: "6px" }}>
                    <strong>Perícias:</strong> {classInfo[classe]?.pericias}
                  </div>
                  <div style={{ marginTop: "6px" }}>
                    <strong>Proficiências:</strong> {classInfo[classe]?.prof}
                  </div>
                  <div
                    style={{
                      marginTop: "8px",
                      color: "#cfd8dc",
                      lineHeight: 1.5,
                      whiteSpace: "pre-line",
                    }}
                  >
                    <strong>Núcleo de habilidades:</strong>
                    {"\n"}
                    {classInfo[classe]?.corePowers}
                  </div>
                </div>
              </div>
              <div
                style={{
                  marginTop: "16px",
                  display: "flex",
                  justifyContent: "space-between",
                }}
              >
                <button onClick={() => setSetupStep(1)} style={styles.btnStep}>
                  Voltar
                </button>
                <button
                  onClick={() => setSetupStep(3)}
                  style={{ ...styles.btnStep, borderColor: colors.brand, color: colors.brand }}
                >
                  Próximo
                </button>
              </div>
            </div>
          )}

          {setupStep === 3 && (
            <div style={styles.summaryCard}>
              <div style={{ ...styles.attrLabel, marginBottom: "10px" }}>
                ETAPA 3/4 · TRILHA
              </div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: isMobile ? "1fr" : "1fr 1fr",
                  gap: "12px",
                }}
              >
                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignContent: "flex-start" }}>
                  {trilhasDisponiveis.map((t) => (
                    <button
                      key={t}
                      onClick={() => setTrilha(t)}
                      disabled={powerDetails.versatility?.locked && versatility?.kind === "trail" && versatility.name === t}
                      style={{
                        ...styles.btnStep,
                        borderColor: trilha === t ? colors.brand : "#333",
                        color: trilha === t ? colors.brand : "#999",
                        background: trilha === t ? `${colors.brand}11` : "#0b0b0f",
                      }}
                    >
                      {t}
                    </button>
                  ))}
                </div>
                <div style={{ border: "1px solid #2a2a2a", borderRadius: "10px", padding: "12px", background: "rgba(0,0,0,0.2)" }}>
                  <div style={{ color: colors.brand, marginBottom: "8px", fontSize: "12px" }}>
                    {trilha}
                  </div>
                  <div style={{ fontSize: "12px", color: "#cfd8dc", lineHeight: 1.5, whiteSpace: "pre-line" }}>
                    {(trilhasData[classe]?.[trilha] || [])
                      .map((h) => `NEX ${h.nex}% - ${h.nome}\n${h.desc}`)
                      .join("\n\n")}
                  </div>
                </div>
              </div>
              <div
                style={{
                  marginTop: "16px",
                  display: "flex",
                  justifyContent: "space-between",
                }}
              >
                <button onClick={() => setSetupStep(2)} style={styles.btnStep}>
                  Voltar
                </button>
                <button
                  onClick={() => setSetupStep(4)}
                  style={{
                    ...styles.btnStep,
                    borderColor: colors.brand,
                    color: colors.brand,
                    fontWeight: "bold",
                  }}
                >
                  Próximo
                </button>
              </div>
            </div>
          )}

          {setupStep === 4 && (
            <div style={styles.summaryCard}>
              <div style={{ ...styles.attrLabel, marginBottom: "10px" }}>
                ETAPA 4/4 · CONFIRMAÇÃO
              </div>
              <div style={{ color: "#ddd", lineHeight: 1.7 }}>
                <div>
                  <strong>Origem:</strong> {origin}
                </div>
                <div>
                  <strong>Classe:</strong> {classe}
                </div>
                <div>
                  <strong>Trilha Inicial:</strong> {trilha}
                </div>
              </div>
              <div
                style={{
                  marginTop: "16px",
                  display: "flex",
                  justifyContent: "space-between",
                }}
              >
                <button onClick={() => setSetupStep(3)} style={styles.btnStep}>
                  Voltar
                </button>
                <button
                  onClick={() => {
                    if (!nomePersonagem?.trim()) {
                      alert("Defina o nome do personagem antes de iniciar a ficha.");
                      return;
                    }
                    if (initialResourcesPending) {
                      setPvAtual(maxPVCalculado);
                      setPeAtual(maxPECalculado);
                      setSanAtual(maxSANCalculado);
                      setInitialResourcesPending(false);
                    }
                    setOriginLocked(true);
                    setSetupComplete(true);
                    setActiveTab("status");
                  }}
                  style={{
                    ...styles.btnStep,
                    borderColor: colors.brand,
                    color: colors.brand,
                    fontWeight: "bold",
                  }}
                >
                  Iniciar Ficha
                </button>
              </div>
            </div>
          )}
        </main>
      </div>
    );
  }

  async function joinCombat() {
    if (!combatTurnsEnabled || alreadyJoinedCombat) return;
    if (combatParticipants.some(participant => participant.userId === user.id) &&
      !(await emitCombatFlow("LEAVE", { userId: user.id }))) return;
    const activeName = getActiveCharacterName();
    if (!(await emitCombatFlow("JOIN", { userId: user.id, nome: activeName }))) return;
    await appendCombatLog([{ personagem: activeName, acao: "Entrou no combate.", rodada: rodadaAtual }]);
  }

  async function finishOwnTurn() {
    if (!combatTurnsEnabled || !alreadyJoinedCombat || turnDoneBy.includes(user.id) || turnOrder[turnIndex] !== user.id) return;
    if (!(await emitCombatFlow("TURN_DONE", { userId: user.id, round: rodadaAtual, characterId: selectedCharacterId }))) return;
    await appendCombatLog([{ personagem: getActiveCharacterName(), acao: "Finalizou o turno.", rodada: rodadaAtual }]);
  }

  async function finishCurrentTurn() {
    if (!inMasterWorkspace || !combatTurnsEnabled) return;
    const currentId = turnOrder[turnIndex];
    if (!currentId || turnDoneBy.includes(currentId)) return;
    if (!(await emitCombatFlow("TURN_DONE", { userId: currentId, round: rodadaAtual }))) return;
    const currentName = combatParticipants.find((p) => p.userId === currentId)?.nome || "Inimigo";
    await appendCombatLog([{
      personagem: "SISTEMA A.S.A.",
      master_only: true,
      acao: `Mestre encerrou o turno de ${currentName}.`,
      rodada: rodadaAtual,
    }]);
  }

  function renderCombatDirection() {
    if (!isDM) return null;
    return <div className="combat-direction-controls">
  {isDM && (
    <div
      style={{
        marginBottom: "20px",
        border: `1px solid ${colors.border}`,
        borderRadius: "10px",
        padding: "10px",
        textAlign: "left",
      }}
    >
      <div style={{ fontSize: "11px", color: "#9ca3af", marginBottom: "8px" }}>
        ORDEM DE TURNO (MESTRE)
      </div>
      <p>Para incluir NPCs e ameaças, coloque os tokens na cena ativa e abra o combate na mesa virtual.</p>
      <CombatInitiative key={selectedMission} missionId={selectedMission} combat={missionCombat} />
      <button
        onClick={resetCombatTable}
        style={{
          ...styles.btnStep,
          width: "100%",
          marginTop: "8px",
          borderColor: colors.pv,
          color: colors.pv,
        }}
      >
        Resetar combate
      </button>
    </div>
  )}

  {isDM && combatParticipants.some((p) => p.kind === "monster" && !p.tokenId) && (
    <div
      style={{
        marginBottom: "20px",
        border: `1px solid ${colors.border}`,
        borderRadius: "10px",
        padding: "10px",
        textAlign: "left",
      }}
    >
      <div style={{ fontSize: "11px", color: "#9ca3af", marginBottom: "8px" }}>
        ACOES DE MONSTROS
      </div>
      <div style={{ display: "grid", gap: "10px" }}>
        {combatParticipants
          .filter((participant) => participant.kind === "monster" && !participant.tokenId)
          .map((participant) => {
            const monster = resolveCombatMonster(participant, bestiaryEntries);
            return (
              <div
                key={participant.userId}
                style={{
                  border: `1px solid ${colors.border}`,
                  borderRadius: "8px",
                  padding: "10px",
                }}
              >
                <div
                  style={{
                    color: "#fff",
                    fontWeight: "bold",
                    fontSize: "12px",
                    marginBottom: "8px",
                  }}
                >
                  {participant.nome}
                  {monster?.rulesVersion === 6 && <span style={{ display: "block", color: "#9ca3af", fontSize: "11px", fontWeight: "normal", marginTop: "4px" }}>Ficha v6 · Condições de Ordem 1.3</span>}
                </div>
                <div style={{ display: "grid", gap: "6px" }}>
                  {(monster?.actions || []).map((action, index) => (
                    <div
                      key={`${participant.userId}-${action.name}-${index}`}
                      className="combat-monster-action"
                      style={{
                        border: `1px solid ${colors.brand}44`,
                        borderRadius: "8px",
                        padding: "12px",
                        background: "rgba(0,0,0,0.2)",
                      }}
                    >
                      <strong style={{ color: colors.brand, fontSize: "13px" }}>
                        {action.type} - {action.name}
                      </strong>
                      <p style={{ color: "#d1d5db", fontSize: "13px", lineHeight: 1.6, whiteSpace: "pre-wrap", overflowWrap: "anywhere", margin: "8px 0 12px" }}>
                        {typeof action.text === "string" && action.text.trim()
                          ? action.text
                          : "Descrição não cadastrada para esta ação."}
                      </p>
                      <ActionConditions ids={action.condition_ids} />
                      <button
                        type="button"
                        aria-label={`Usar ${action.name} de ${participant.nome}`}
                        onClick={() => sendMonsterActionToLog(participant, action)}
                        style={{ ...styles.btnStep, borderColor: colors.brand, color: "#d1d5db" }}
                      >
                        Usar ação
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
      </div>
    </div>
  )}

    </div>;
  }

  function renderSanity() {
    const value = Math.max(0, Math.min(sanAtual, maxSANCalculado));
    const chromeCondition = asaSheet && chromeLoad(gear.installed) > 0
      ? value === 0 ? "Enlouquecendo" : value * 2 < maxSANCalculado ? "Perturbado" : "" : "";
    return (
      <>
      <StatusControl
        label="Sanidade (SAN)"
        current={asaSheet || sanPermanentLoss > 0 ? Math.min(sanAtual, maxSANCalculado) : sanAtual}
        max={maxSANCalculado}
        setCurrent={asaSheet || sanPermanentLoss > 0
          ? fn => setSanAtual(prev => Math.min(maxSANCalculado, fn(Math.min(prev, maxSANCalculado)))) : setSanAtual}
        color={colors.san}
      />
      {chromeCondition && <small>{chromeCondition}</small>}
      </>
    );
  }

  function prepareCast(ritual,form,context,execute) {
    const {cost,element}=context;
    const risk=context.source?.kind==="seal" ? ritual.custoBase+(ritual[form]?.custoExtra||0) : cost||ritual.custoBase;
    setAttempt({key:castKey,name:ritual.nome,cost:risk,element,execute});
  }
  async function decideCast(result) {
    if(!attempt||attempt.key!==castKey||confirmedCast.current)return;
    const {cost,element,name,execute}=attempt;
    const burn=result==="burn" ? findRitualComponent(element) : null;
    if(result==="burn"&&!burn)return;
    setAttempt(null);
    if(result==="failure"||result==="extreme"){
      setSanity(prev=>applyParanormalSanityLoss(prev,cost,Number(result==="extreme"),unscarredSanCap));
      setParanormalNotice(name+" · falha, sem conjuração. −"+cost+" SAN"+(result==="extreme"?" e −1 SAN permanente":""));
      return;
    }
    confirmedCast.current={burn};
    try{await execute()}finally{confirmedCast.current=null}
  }
  function registerParanormalCost(ritual, form, element, paidCost, source) {
    // A seal pays for the basic casting in PE, while still carrying the ritual's risk.
    const cost = source?.kind === "seal" ? ritual.custoBase + (ritual[form]?.custoExtra || 0) : paidCost;
    revealParanormalResult.current = true;
    if (element === "Medo") {
      const permanentLoss = form === "verdadeiro" ? 3 : form === "discente" ? 2 : 1;
      setSanity(previous => applyParanormalSanityLoss(previous, cost, permanentLoss, unscarredSanCap));
      setParanormalNotice(`${ritual.nome} · Medo · −${cost} SAN e −${permanentLoss} SAN permanente.`);
      return;
    }
    if(confirmedCast.current){
      const {burn}=confirmedCast.current;
      if(burn)setInventario(prev=>prev.filter(item=>item.id!==burn.id));
      setParanormalNotice(ritual.nome+(burn?" · componente queimado":" · sucesso")+" · sem perda de SAN.");
      return;
    }
    const check = { id: crypto.randomUUID(), name: ritual.nome, cost, element };
    setSanity(previous => ({ ...previous, checks: [...previous.checks, check] }));
    setParanormalNotice("");
  }

  function findRitualComponent(element) {
    if (!AFFINITY_ELEMENTS.includes(element)) return undefined;
    return inventario.find(item => isRitualComponent(item) && item.elemento === element);
  }

  function ritualComponentError(element, context) {
    if (!AFFINITY_ELEMENTS.includes(element) || element === activeAffinity || context.source || context.camouflaged) return "";
    return findRitualComponent(element) ? "" : `É preciso ter um componente ritualístico de ${element} na mochila.`;
  }

  function resolveParanormalCheck(check, result) {
    if (ritualCastPending || !paranormalChecks.some(entry => entry.id === check.id)) return;
    const burned = result === "burn" ? findRitualComponent(check.element) : null;
    if (result === "burn" && !burned) return;
    if (burned) {
      setInventario(previous => previous.filter(item => item.id !== burned.id));
      if (editingItemId === burned.id) resetInventoryDraft();
    }
    const loss = result === "success" || burned ? 0 : check.cost;
    const permanentLoss = Number(result === "extreme");
    setSanity(previous => {
      if (!previous.checks.some(entry => entry.id === check.id)) return previous;
      const adjusted = loss ? applyParanormalSanityLoss(previous, loss, permanentLoss, unscarredSanCap) : previous;
      return { ...adjusted, checks: previous.checks.filter(entry => entry.id !== check.id) };
    });
    const outcome = burned ? `Componente de ${check.element} queimado · sucesso, sem perda de SAN.`
      : result === "success" ? "Sucesso · sem perda de SAN."
      : `−${loss} SAN${permanentLoss ? " e −1 SAN permanente" : ""}.`;
    setParanormalNotice(`${check.name} · ${outcome}`);
  }

  function renderParanormalChecks() {
    if (!paranormalChecks.length && !paranormalNotice) return null;
    return (
      <section ref={paranormalResultsRef} className="sheet-rule-panel" aria-label="Custo do Paranormal">
        <h4>Custo do Paranormal</h4>
        {paranormalChecks.map(check => (
          <fieldset key={check.id} className="sheet-rule-panel">
            <legend>{check.name} · Ocultismo DT {20 + check.cost}</legend>
            <div className="sheet-rule-actions">
              <button type="button" style={styles.btnStep} disabled={ritualCastPending}
                onClick={() => resolveParanormalCheck(check, "success")}>Sucesso · sem perda</button>
              <button type="button" style={styles.btnStep} disabled={ritualCastPending}
                onClick={() => resolveParanormalCheck(check, "failure")}>Falha por até 4 · −{check.cost} SAN</button>
              <button type="button" style={styles.btnStep} disabled={ritualCastPending}
                onClick={() => resolveParanormalCheck(check, "extreme")}>Falha extrema por 5 ou mais · −{check.cost} SAN e −1 SAN permanente</button>
              {findRitualComponent(check.element) && <button type="button" style={styles.btnStep} disabled={ritualCastPending}
                onClick={() => resolveParanormalCheck(check, "burn")}>Falhei · queimar componente de {check.element}</button>}
            </div>
          </fieldset>
        ))}
        {paranormalNotice && <p role="status">{paranormalNotice} SAN {Math.min(sanAtual, maxSANCalculado)}/{maxSANCalculado}.</p>}
      </section>
    );
  }

  function renderRestPanel() {
    return (
      <details className="sheet-rule-panel">
        <summary>Interlúdio · {restActionsUsed}/2 ações</summary>
        <p>Use durante um interlúdio autorizado pelo mestre.</p>
        <div className="sheet-rule-fields">
          <label>Condição do descanso
            <select value={rest.quality} onChange={event => setRest({ ...rest, quality: event.target.value })}>
              <option value="precarious">Precária</option>
              <option value="normal">Normal</option>
              <option value="comfortable">Confortável</option>
              <option value="luxury">Luxuosa</option>
            </select>
          </label>
          <label>Outros participantes que relaxaram
            <input type="number" min="0" max="100" value={rest.companions} disabled={rest.relaxed}
              onChange={event => setRest({ ...rest, companions: Math.max(0, Math.min(100, Math.trunc(Number(event.target.value) || 0))) })} />
          </label>
        </div>
        <div className="sheet-rule-actions">
          <label><input type="checkbox" checked={!!rest.medicalCare} disabled={!restAvailable || rest.slept}
            onChange={event=>setRest({...rest,medicalCare:event.target.checked})}/> Recebi Cuidados Prolongados (Medicina veterano, DT 20) · dobro de PV ao dormir</label>
          <button type="button" style={styles.btnStep} disabled={!restAvailable || rest.slept} onClick={() => applyRest("slept")}>
            {rest.slept ? "Já dormiu" : rest.medicalCare ? "Dormir · +" + sleepHealing + " PV e +" + recovery.base + " PE" : `Dormir · +${recovery.base} PV e PE`}
          </button>
          <button type="button" style={styles.btnStep} disabled={!restAvailable || rest.relaxed} onClick={() => applyRest("relaxed")}>
            {rest.relaxed ? "Já relaxou" : `Relaxar · +${recovery.sanity} SAN`}
          </button>
          <button type="button" style={styles.btnStep} disabled={!restAvailable || rest.favoriteMeal || rest.relaxed}
            onClick={() => setRest({ ...rest, favoriteMeal: true })}>
            {rest.favoriteMeal ? "Prato favorito registrado" : "Prato favorito · +2 SAN ao relaxar"}
          </button>
          <button type="button" style={styles.btnStep} disabled={!restAvailable}
            onClick={() => setRest({ ...rest, other: rest.other + 1 })}>Registrar outra ação</button>
          <button type="button" style={styles.btnStep} disabled={restActionsUsed === 0}
            onClick={() => setRest(STARTING_REST)}>Novo interlúdio</button>
        </div>
      </details>
    );
  }

  function combatEffortError(cost, { ritual = false, minimum = false, reaction = false } = {}) {
    return turnEffortError({
      cost, ritual, minimum, reaction, turn: effortTurn, balance: availablePE,
      spent: spentPE, abilitySpent: turnEffort?.ability, baseLimit: limitePE, ritualLimit: limitePERitual,
    });
  }

  async function spendCombatEffort(cost, action, { ritual = false, minimum = false, reaction = false } = {}) {
    if (!tracksTurnEffort || castingRitual.current || missionCombat.busy) return false;
    const invalid = combatEffortError(cost, { ritual, minimum, reaction });
    setEffortError(invalid);
    if (invalid) return false;
    const characterId = selectedCharacterId;
    const identity = actionIdentity.current;
    const expected = missionCombat.state;
    castingRitual.current = true;
    setRitualCastPending(true);
    try {
      const applyCost = current => Math.max(0, current - cost);
      const committed = await saveQueue.transact(characterId, revision => missionCombat.spendEffort({
        p_character_id: characterId, p_expected_revision: revision, p_cost: cost,
        p_kind: ritual ? "ritual" : "ability", p_minimum: minimum, p_reaction: reaction, p_action: action,
      }, expected), snapshot => ({ ...snapshot, peAtual: applyCost(snapshot.peAtual) }));
      if (!committed) return false;
      setCharacterSheets(previous => ({ ...previous, [characterId]: committed.sheet_json }));
      if (actionIdentity.current !== identity) return false;
      setPeAtual(applyCost);
      return true;
    } catch (error) {
      if (actionIdentity.current === identity) setEffortError(error?.message === "turn effort limit exceeded"
        ? "Esse gasto ultrapassa o limite de PE do turno."
        : "O gasto não foi confirmado. Confira o turno e o saldo de PE antes de tentar novamente.");
      return false;
    } finally {
      castingRitual.current = false;
      setRitualCastPending(false);
    }
  }

  function guidedAbilityError(cost, minimum = cost === 2, reaction = false) {
    if (tracksTurnEffort && effortTurn !== "waiting" && cost > 0) return combatEffortError(cost, { minimum, reaction });
    return cost > availablePE ? `Você precisa de ${cost} PE disponíveis.` : "";
  }

  function useGuidedAbility(...args) {
    return turn.own ? turn.run(() => performGuidedAbility(...args)) : performGuidedAbility(...args);
  }
  async function performGuidedAbility(name, cost, effect, minimum = cost === 2, reaction = false, marker = "") {
    if ((!turn.own && turn.locked()) || guidedAbilityError(cost, minimum, reaction) || castingRitual.current) return false;
    const plan = turn.check(abilityActions[name] || "livre");
    const extra = name === "Ataque Extra";
    const surge = name === "Surto de Adrenalina";
    const special = name === "Ataque Especial";
    const followUp = name === "Segurar o Gatilho";
    const blocked = plan.error || (followUp && (!turn.state.lastGun || turn.state.extra || cost !== 2 * turn.state.attacks) &&
      "Confira a arma, o ataque anterior e o número de ataques do turno.")
      || (extra && (!turn.state.attacked || turn.state.boughtAttack || turn.state.extra) && "Ataque Extra exige um ataque anterior e só pode ser usado uma vez na rodada.")
      || (surge && turn.state.surge && "Surto de Adrenalina já usado nesta rodada.")
      || (special && turn.state.paid && "Já existe um Ataque Especial pago para aplicar.")
      || (special && !turn.state.extra && turn.check("padrão").error);
    if (turn.own && blocked) { setEffortError(blocked); turn.commit({}, blocked); return false; }
    function confirm() {
      const patch = {used:plan.used};
      if (followUp) Object.assign(patch, {extra:true, repeatGun:true});
      if (extra) Object.assign(patch, {extra:true, boughtAttack:true});
      if (surge) {
        patch.surge = true;
        const key = effect.includes("Movimento") ? "moveBonus" : "standardBonus";
        patch[key] = (turn.state[key] || 0) + 1;
      }
      if (special) patch.paid = {cost, bonus:Number(effect.match(/\+(\d+) no dano/)?.[1] || 0)};
      turn.commit(patch, name + " · " + cost + " PE gastos" + (abilityActions[name] ? " · " + abilityActions[name] : ""));
    }
    const action = `Usou ${name}. ${effect.replace(/[\[\]]/g, "")}.${marker ? " " + marker : ""}`;
    if (tracksTurnEffort && effortTurn !== "waiting" && cost > 0) {
      const ok = await spendCombatEffort(cost, action, { minimum, reaction });
      if (ok) confirm();
      return ok;
    }

    const identity = actionIdentity.current;
    setEffortError("");
    castingRitual.current = true;
    setRitualCastPending(true);
    try {
      if (characterInMission) {
        const result = await appendCombatLog([{
          personagem: getActiveCharacterName(), acao: `${action} [-${cost} PE]`, rodada: rodadaAtual,
        }]);
        if (result.error || actionIdentity.current !== identity) {
          if (actionIdentity.current === identity) setEffortError("O uso da habilidade não foi confirmado pela mesa.");
          return false;
        }
      }
      setPeAtual(previous => Math.max(0, previous - cost));
      confirm();
      return true;
    } finally {
      castingRitual.current = false;
      setRitualCastPending(false);
    }
  }

  const medicalKit = inventario.some(entry => entry.kitSkill === "Medicina" &&
    (entry.nome === "Kit de Perícia" || entry.modificacoes?.includes("Instrumental")));
  const medicalBonus = origin === "Agente de Saúde" ? effectiveAttrs.INT : 0;
  const ritualHealBonus = medicalBonus + (validClassEntries.some(e => e.name === "Ritual Potente") ? effectiveAttrs.INT : 0);
  function aidMarker(target, amount) {
    return "[aid:" + globalThis.crypto.randomUUID() + ":" + selectedCharacterId + ":" + target + ":" + amount + "]";
  }
  function renderActionChoices(name, rule, enemies, item) {
    if (!rule) return null;
    const allies = [...new Map([
      ...aliadosCampanha.map(ally => [String(ally.id), { value: String(ally.id), label: ally.nome }]),
      ...ritualAllies.filter(ally => ally.id !== selectedCharacterId).map(ally => [ally.id, { value: ally.id, label: ally.name }]),
    ]).values()];
    const self = { value: "self", label: "Você mesmo" };
    const inventoryOptions = kind => effectiveInventory.filter(entry => {
      const base = itemsByName.get(entry.nome);
      if (kind === "melee") return base?.grupo === "Armas Corpo a Corpo" || entry.nome === "Coletora";
      if (kind === "weapon") return base?.grupo?.startsWith("Armas ") || ["Coletora", "Arcabuz dos Moretti"].includes(entry.nome);
      if (kind === "firearm") return firearmsByName.has(entry.nome);
      if (kind === "explosive") return base?.grupo === "Explosivos";
      return true;
    }).map((entry, index) => ({ value: `item:${entry.id}`, label: effectiveInventory.some(other => other.id !== entry.id && other.nome === entry.nome)
      ? `${entry.nome} (${index + 1})` : entry.nome }));
    const optionsFor = kind => {
      if (kind === "element") return AFFINITY_ELEMENTS.map(value => ({ value, label: value }));
      if (kind === "skill" || kind === "allSkills") return skillsCatalog.filter(skill => kind === "allSkills" || !["Luta", "Pontaria"].includes(skill.nome))
        .map(({ nome }) => ({ value: nome, label: nome }));
      if (kind === "ritual") return nativeRituals.map(value => ({ value, label: value }));
      if (kind === "anyRitual") return rituaisCatalog.map(({ nome }) => ({ value: nome, label: nome }));
      if (kind === "paranormal") return paranormalPowers.map(({ nome }) => ({ value: nome, label: nome }));
      if (kind === "favorite") return favorite ? [{ value: `item:${favorite.id}`, label: favorite.nome }] : [];
      if (kind === "enemy") return enemies;
      if (kind === "ally") return allies;
      if (kind === "selfOrAlly") return [self, ...allies];
      if (kind === "person") return [...allies, ...enemies];
      if (kind === "personOrItem") return [self, ...allies, ...enemies, ...inventoryOptions("item")];
      return kind === "weapon" || kind === "melee"
        ? [{ value: "unarmed", label: "Ataque desarmado" }, ...inventoryOptions(kind)] : inventoryOptions(kind);
    };
    const minimumCost = cost => typeof rule.cost === "number" || (name === "Paramédico" && cost === 2) ||
      (name === "Discurso Motivador" && cost === 4) || (["Estrategista","Eloquência"].includes(name) && cost === 1);
    let actionRule = item && hasParanormalTools && ["Itens Paranormais", CURSED_ITEM_GROUP].includes(itemsByName.get(item.nome)?.grupo)
      ? { ...rule, cost: 0 } : rule;
    const flask = name === "Frasco de Vitalidade";
    if (flask) actionRule = item.storedBlood
      ? {sheetOnly:true,note:"Beber recupera " + item.storedBlood + " PV. Fortitude DT 20 ou enjoado por uma rodada.", fields:[{label:"Total de Fortitude",kind:"number",minimum:-50,maximum:150}]}
      : {sheetOnly:true,note:"Encher leva um minuto. Você perde os PV armazenados.",fields:[{label:"PV a armazenar",kind:"number",minimum:1,maximum:Math.min(20,pvAtual)}]};
    const recovery = ["Primeiros Socorros","Cicatrizante","Paramédico","Frasco de Lodo","Regenerativa"].includes(name);
    if (recovery) actionRule = {...actionRule, sheetOnly:true, note:[rule.note,
      name === "Primeiros Socorros" ? (medicalKit ? "Kit de Medicina disponível." : "Sem kit, o site desconta 5 do teste.") :
      medicalBonus ? "Técnica Medicinal +" + medicalBonus + " PV." : "",
      ["Cicatrizante","Frasco de Lodo"].includes(name) ? "A aplicação consome o item." : ""].filter(Boolean).join(" ")};
    const recoveryError = (flask || recovery) && health.condition === "dead" ? "Personagem morto." : flask && !item.storedBlood && tracksTurnEffort ? "Encher o frasco exige um minuto fora do turno." :
      (recovery || flask) && tracksTurnEffort && !turn.own ? "Aguarde seu turno." :
      ["Paramédico","Equipe de Trauma","Resgate","Reanimação"].includes(name) && !medicalKit ? "Leve um kit de Medicina na mochila." : "";
    if (name === "Criar Selo") actionRule = { ...rule, validate: choices => {
      const ritual = ritualsByName.get(choices[0][0]);
      return ritual && ritualChoosesElement(ritual) && !AFFINITY_ELEMENTS.includes(ritualElements[ritual.nome])
        ? "Escolha primeiro o elemento do ritual no grimório." : "";
    } };
    const craftingError = name !== "Criar Selo" ? "" : !restAvailable ? "É necessária uma ação de interlúdio disponível."
      : inventario.filter(entry => entry.craftedSeal && sealRitualCircle(entry)).length >= effectiveAttrs.PRE
        ? "Você já carrega o máximo de selos criados pela sua Presença."
        : cargaAtual + 1 > 2 * cargaMaxima ? "A mochila não tem espaço para o selo." : "";
    return <ActionChoices key={`${selectedCharacterId}:${combatScene}:${item?.id ?? name}`}
      name={name} initial={item?.actionChoices} rule={actionRule}
      context={{ nex, intellect: effectiveAttrs.INT, rituals: nativeRituals.map(ritualName => ritualsByName.get(ritualName)).filter(Boolean) }} optionsFor={optionsFor}
      errorFor={(cost, reaction) => recoveryError || craftingError || (turn.own && turn.check(abilityActions[name] || "livre").error) || guidedAbilityError(cost, minimumCost(cost), reaction)}
      onUse={async (action, cost, effect, reaction, choices) => {
        if (rule.binding && item) {
          setInventario(previous => previous.map(entry => entry.id === item.id
            ? { ...entry, actionChoices: choices, actionBinding: effect } : entry));
          return true;
        }
        const sealRitual = name === "Criar Selo" ? ritualsByName.get(choices["Ritual para gravar no selo"]?.[0]) : null;
        const sealElement = sealRitual && ritualChoosesElement(sealRitual) ? ritualElements[sealRitual.nome] : "";
        const identity = actionIdentity.current;
        let recipient, amount, adverse;
        if (flask) {
          const stored = Number(item.storedBlood || 0);
          const total = Number(Object.values(choices)[0][0]);
          if (health.condition==="dead" || recoveryError || !await useGuidedAbility(stored ? name : "Encher frasco",0,effect) || actionIdentity.current!==identity) return false;
          setPvAtual(current=>stored ? Math.min(maxPVCalculado,current+stored) : Math.max(0,current-total));
          setInventario(list=>list.map(entry=>entry.id===item.id ? {...entry,storedBlood:stored?0:total} : entry));
          if (stored && total<20) setEffortError("Fortitude falhou. Enjoado por uma rodada.");
          return true;
        }
        if (recovery) {
          const values = Object.values(choices).map(field=>field[0]);
          recipient = name === "Regenerativa" ? "self" : values[0];
          const roll = Number(values.at(-1));
          adverse = name === "Frasco de Lodo" && values[1] === "Antigo · ímpar";
          const fixed = name === "Cicatrizante" ? 2 : name === "Frasco de Lodo" ? (values[1] === "Até uma rodada" ? 20 : 10) : 0;
          amount = name === "Primeiros Socorros" ? roll - (medicalKit ? 0 : 5) : roll + fixed + (adverse ? 0 : medicalBonus);
          if (recoveryError || !Number.isInteger(amount) || (recipient !== "self" && (!isUuid(recipient) || !characterInMission))) return false;
          effect += name === "Primeiros Socorros" ? " · Teste final " + amount : adverse ? " · " + amount + " de Morte (aplique na ficha)" : " · Cura " + amount + " PV";
        }
        const marker = recovery && recipient !== "self" && !adverse ? aidMarker(recipient,amount) : "";
        if (craftingError || !await useGuidedAbility(action, cost, effect, minimumCost(cost), reaction, marker) || actionIdentity.current !== identity) return false;
        if (recovery) {
          if (recipient === "self" && !adverse && health.condition !== "dead") setPvAtual(previous => Math.min(maxPVCalculado, previous + amount));
          if (item && ["Cicatrizante","Frasco de Lodo"].includes(name)) setInventario(previous => previous.filter(entry => entry.id !== item.id));
          if (adverse) setEffortError("Frasco de Lodo · aplique " + amount + " de dano de Morte após resistências.");
        }
        if (sealRitual) {
          const seal = itemsByName.get(`Selos Paranormais · ${sealRitual.circulo}º círculo`);
          setRest(previous => ({ ...previous, other: previous.other + 1 }));
          setInventario(previous => [{
            ...seal, id: Date.now(), acquisition: "campo", craftedSeal: true,
            curseRitual: sealRitual.nome, curseRitualElement: sealElement || "",
          }, ...previous]);
        }
        return true;
      }}
      busy={ritualCastPending || missionCombat.busy} />;
  }

  function renderFollowUpAttack(enemies = []) {
    return <FollowUpAttack
      key={`${selectedCharacterId}:${combatScene}:${rodadaAtual}`}
      firearms={effectiveInventory.filter(item => firearmsByName.has(item.nome))}
      targets={enemies}
      busy={ritualCastPending || missionCombat.busy}
      error={effortError}
      voiceMode={!tracksTurnEffort || effortTurn === "waiting"}
      useAbility={useGuidedAbility}
      errorFor={guidedAbilityError}
    />;
  }

  function renderTurnEffortControls() {
    const inTurn = tracksTurnEffort && effortTurn !== "waiting";
    if (!preMissionReady || !selectedCharacterId || isDM) return null;
    const cost = Number(effortDraft.cost);
    const validCost = Number.isInteger(cost) && cost > 0 && cost <= 999;
    const invalid = validCost ? (inTurn ? combatEffortError(cost, effortDraft) : guidedAbilityError(cost, false)) : "";
    return (
      <details className="sheet-rule-panel">
        <summary>{inTurn ? `PE gastos neste turno · ${spentPE}/${limitePE}${limitePERitual > limitePE ? ` (até ${limitePERitual} com rituais)` : ""}` : "Usar habilidade fora de rodada"}</summary>
        <form onSubmit={async event => {
          event.preventDefault();
          if (!validCost || invalid) return;
          const name = effortDraft.name.trim();
          const action = name ? `Usou ${name}${inTurn && effortDraft.reaction ? " como reação" : ""}.`
            : effortDraft.reaction ? "Gastou PE em uma reação." : "Gastou PE em uma habilidade.";
          if (await (inTurn ? spendCombatEffort(cost, action, effortDraft)
            : useGuidedAbility(name || "uma habilidade", cost, "Fora de rodada", false))) {
            setEffortDraft({ name: "", cost: "", reaction: false, minimum: false });
          }
        }}>
          <div className="sheet-rule-fields">
            <label>Habilidade ou reação
              <input value={effortDraft.name} maxLength={120}
                onChange={event => setEffortDraft(previous => ({ ...previous, name: event.target.value }))} />
            </label>
            <label>Custo em PE
              <input type="number" inputMode="numeric" min="1" max="999" required value={effortDraft.cost}
                onChange={event => setEffortDraft(previous => ({ ...previous, cost: event.target.value }))} />
            </label>
          </div>
          {inTurn && <label><input type="checkbox" checked={effortDraft.reaction}
            onChange={event => setEffortDraft(previous => ({ ...previous, reaction: event.target.checked }))} /> Reação</label>}
          {inTurn && spentPE === 0 && <label><input type="checkbox" checked={effortDraft.minimum}
            onChange={event => setEffortDraft(previous => ({ ...previous, minimum: event.target.checked }))} /> Usar a habilidade pelo custo mínimo</label>}
          {(effortError || invalid) && <p role="status">{effortError || invalid}</p>}
          <div className="sheet-rule-actions">
            <button type="submit" style={styles.btnStep} disabled={!validCost || Boolean(invalid) || missionCombat.busy || ritualCastPending}>Registrar gasto de PE</button>
          </div>
        </form>
      </details>
    );
  }

  function itemRitualContext(ritual, item) {
    const chosenElement = ritualChoosesElement(ritual) ? item.curseRitualElement || "" : "";
    const known = knownRituals.includes(ritual.nome) &&
      (!ritualChoosesElement(ritual) || Boolean(chosenElement && ritualElements[ritual.nome] === chosenElement));
    return {
      maxCircle: ritualLimit, activeAffinity, chosenElement,
      peLimit: combatTurnsEnabled ? limitePERitual : Infinity,
      discount: ritualBuffs.ritualDiscount,
      source: { kind: sealRitualCircle(item) ? "seal" : "accessory", known },
    };
  }

  function itemRitualAvailability(item, ritual, form, context, roll) {
    const { source } = context;
    const seal = source.kind === "seal";
    const cast = ritualCastingRules(ritual, form, context);
    const reaction = !seal && ritualCanReact(ritual, form);
    const check = seal && !source.known ? 20 + ritual.custoBase : null;
    const block = ritualTurnBlock || (!seal && !item.ritualHeld ? "Empunhe o acessório para conjurar." : "") || cast.reason ||
      (check && (!Number.isInteger(roll) || roll < check) ? `O selo exige sucesso em Ocultismo (DT ${check}).` : "") ||
      (tracksTurnEffort ? combatEffortError(cast.cost, { ritual: true, minimum: form === "basico", reaction })
        : cast.cost > availablePE ? `Você precisa de ${cast.cost} PE disponíveis.` : "");
    return { ...cast, block, check, reaction };
  }

  function ritualTargetOptions(rule, enemies = []) {
    const allies = rule?.buffAllies ? [...new Map([
      ...aliadosCampanha.map(ally => [String(ally.id), ally]),
      ...ritualAllies.filter(ally => ally.id !== selectedCharacterId).map(ally => [ally.id, { id: ally.id, nome: ally.name }]),
    ]).values()] : aliadosCampanha;
    const creatures = !rule || rule.creatures ? [
      ...(rule?.personOnly === "ally" ? [] : [{ value: "self", label: "Você mesmo", name: "a si mesmo" }]),
      ...(rule?.personOnly === "self" ? [] : [
      ...allies.map(ally => ({ value: String(ally.id), label: ally.nome, name: ally.nome })),
      ...(rule?.personOnly === "ally" || rule?.companion ? [] : enemies.map(enemy => ({ ...enemy, name: enemy.label }))),
      ]),
    ] : [];
    const items = rule && !rule.sceneOnly ? effectiveInventory.filter(item =>
      !rule.accepts || rule.accepts({ ...itemsByName.get(item.nome), ...item })) : [];
    return [...creatures, ...items.map((item, index) => {
      const name = items.some(other => other.id !== item.id && other.nome === item.nome)
        ? `${item.nome} (item ${index + 1})` : item.nome;
      return { value: `item:${item.id}`, name, label: `${name} · ${itemCategoryAndSpace(item)}`, spaces: Number(item.espacos) || 0 };
    })];
  }

  function ritualHealing(ritual, form, selection, input) {
    if (ritual.nome === "Transfusão Vital") {
      const max = Math.max(0,Math.min(({basico:30,discente:50,verdadeiro:100})[form],pvAtual-1));
      const roll = Number(input);
      return {transfer:true, label:max ? "PV a transferir (até " + max + ")" : "Você precisa manter pelo menos 1 PV",
        min:1,max,roll,amount:roll+ritualHealBonus,targets:[selection.target],
        valid:characterInMission && isUuid(selection.target) && selection.target !== selectedCharacterId &&
          Number.isInteger(roll) && roll>0 && roll<=max};
    }
    if (ritual.nome === "Hemofagia" && form !== "verdadeiro") {
      const roll = Number(input);
      const max = form === "basico" ? 36 : 999;
      return {
        label: "Dano final após a resistência e o ataque",
        min: 0, max, amount: roll ? Math.floor(roll / 2) + ritualHealBonus : 0, casterOnly: true,
        valid: input !== undefined && input !== "" && Number.isInteger(roll) && roll >= 0 && roll <= max,
      };
    }
    if (ritual.nome !== "Cicatrização") return null;
    const targets = [selection.target, ...selection.extraTargets].filter(target => target === "self" || isUuid(target));
    if (!targets.length) return null;
    const dice = { basico: 3, discente: 5, verdadeiro: 7 }[form];
    const roll = Number(input);
    return {
      label: `Resultado de ${dice}d8 rolados na mesa`,
      min: dice, max: dice * 8, roll, amount: roll + dice + ritualHealBonus, targets,
      valid: Number.isInteger(roll) && roll >= dice && roll <= dice * 8,
    };
  }

  function renderRitualHealing(healing, value, onChange) {
    return healing && <label className="ritual-result">{healing.label}
      <input type="number" step="1" min={healing.min} max={healing.max}
        value={value ?? ""} onChange={event => onChange(event.target.value)} />
      {healing.valid && <small>Recupera {healing.amount} PV</small>}
    </label>;
  }

  async function applyCastHealing(healing, receipts, form, characterId) {
    if (!healing || prevCharacterIdRef.current !== characterId) return;
    if (healing.transfer) {
      setPvAtual(current => Math.max(1,current-healing.roll));
      return;
    }
    if (healing.casterOnly || healing.targets?.includes("self")) {
      if (health.condition !== "dead") setPvAtual(current => Math.min(maxPVCalculado, current + healing.amount));
    }
    const results = await Promise.all(receipts.map(({ id, target }) => supabase.rpc("asa_queue_ritual_heal", {
      p_id: id, p_mission_id: selectedMission, p_caster_id: characterId,
      p_target_id: target, p_form: form, p_dice: healing.roll,
    })));
    if (results.some(result => result.error)) setEffortError("O ritual foi conjurado, mas pelo menos um alvo não recebeu a cura. Confira os PV pela mesa.");
  }

  function healingReceipts(healing) {
    if (healing?.transfer) return {receipts:[],marker:" · doa " + healing.roll + " PV " + aidMarker(healing.targets[0],healing.amount)};
    const targets = [...new Set((healing?.targets || []).filter(isUuid))];
    if (targets.length && (ritualHealBonus || targets.length>2 || targets.some(id=>!aliadosCampanha.some(ally=>ally.id===id)))) {
      return {receipts:[],marker:" [group:"+globalThis.crypto.randomUUID()+":"+selectedCharacterId+":"+healing.amount+":"+targets.join(",")+"]"};
    }
    const receipts = targets.map(target => ({ id: globalThis.crypto.randomUUID(), target }));
    return { receipts, marker: receipts.map(({ id, target }) => ` [cura:${id}:${target}:${healing.roll}]`).join("") };
  }

  function ritualTargetName(rule, target, enemies) {
    if (target?.startsWith("scene:")) return target.slice(6).trim();
    return ritualTargetOptions(rule, enemies).find(option => option.value === target)?.name ||
      ((!rule || rule.defaultSelf) && !target ? "a si mesmo" : "");
  }

  function renderRitualTarget(rule, target, onChange, defaultLabel = "Alvo do ritual", enemies) {
    if (rule?.personOnly === "self" || rule?.companion) return <small>Alvo · Você mesmo</small>;
    if (rule?.sceneTarget) return <label>{rule.label}
      <input value={target?.startsWith("scene:") ? target.slice(6) : ""} maxLength={120}
        onChange={event => onChange(`scene:${event.target.value}`)} />
    </label>;
    const options = ritualTargetOptions(rule, enemies);
    const external = Boolean(target?.startsWith("scene:"));
    const value = rule?.personOnly === "self" ? "self"
      : external ? "scene:" : options.some(option => option.value === target) ? target : rule && !rule.defaultSelf ? "" : "self";
    return <div className="sheet-rule-fields" style={{ flex: 2, minWidth: 120 }}>
      <label>{rule?.label || defaultLabel}
        <select value={value} onChange={event => onChange(event.target.value)}>
          {rule && rule.personOnly !== "self" && <option value="">Selecione o alvo</option>}
          {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
          {rule?.personOnly !== "self" && <option value="scene:">Outro alvo na cena</option>}
        </select>
      </label>
      <MapTargetButton options={options} onChoose={onChange} />
      {external && <label>Nome do alvo na cena
        <input value={target.slice(6)} maxLength={120} onChange={event => onChange(`scene:${event.target.value}`)} />
      </label>}
    </div>;
  }

  function ritualSelection(ritual, form, target, weapon, enemies, draft = {}) {
    const modes = ritualModes(ritual, form);
    const mode = modes.includes(draft.mode) ? draft.mode : "";
    const detailLabel = ritualChoiceDetail(ritual);
    const detail = detailLabel ? (draft.detail || "").trim() : "";
    const effect = ritualEffect(ritual.nome, form, target || "");
    const itemRule = ritualItemTarget(ritual, form);
    const effectTarget = effect?.target;
    const rule = configuredRitualTarget(ritual, form, mode) || (effectTarget === "self" || effectTarget === "ally"
      ? { label: effectTarget === "ally" ? "Aliado que recebe o ritual" : "Alvo do ritual", creatures: true,
          sceneOnly: true, personOnly: effectTarget, buffAllies: true }
      : ritual.nome === "Localização" && form === "discente"
        ? { label: "Pessoa que recebe a orientação", creatures: true, sceneOnly: true, buffAllies: true }
        : effect && effectTarget !== "item"
          ? { ...(itemRule || { label: "Alvo do ritual", creatures: true, sceneOnly: true, defaultSelf: effectTarget !== "area" }), buffAllies: true }
          : itemRule || defaultRitualTarget(ritual));
    const attackRule = ritualAttackWeapon(ritual, form);
    const ruleSelf = rule?.personOnly === "self" || rule?.companion;
    const targetName = ruleSelf ? "a si mesmo" : ritualTargetName(rule, target, enemies);
    const weaponName = attackRule ? ritualTargetName(attackRule, weapon) : "";
    const secondRule = mode === "Ataque" ? { ...rule, label: "Alvo que deve ser atacado", max: 1 } : null;
    const secondName = secondRule ? ritualTargetName(secondRule, draft.secondaryTarget, enemies) : "";
    const max = rule?.max || (effectTarget === "group" || effectTarget === "area" ?
      (ritual.nome === "Proteção contra Rituais" ? 5 : 8) : 1);
    const targetOptions = ritualTargetOptions(rule, enemies);
    const multiOptions = ["group", "area"].includes(effectTarget)
      ? [...new Map([...targetOptions, ...ritualTargetOptions({ creatures: true, sceneOnly: true, buffAllies: true }, enemies)]
          .map(option => [option.value, option])).values()]
      : targetOptions;
    const options = max > 1 ? multiOptions
      .filter(option => option.value !== (ruleSelf ? "self" : target || (rule?.defaultSelf ? "self" : ""))) : [];
    const sceneTargets = (draft.sceneTargets || []).map(name => `scene:${name}`);
    const extraTargets = [...new Set([...(draft.targets || []), ...sceneTargets])].filter(key =>
      options.some(option => option.value === key) || (max > 1 && key.startsWith("scene:") && key.slice(6).trim()));
    const extraNames = extraTargets.map(key => options.find(option => option.value === key)?.name || ritualTargetName(rule, key, enemies));
    const allTargets = [target, ...extraTargets].filter(Boolean);
    const usedSpaces = allTargets.reduce((total, key) => total + (targetOptions.find(option => option.value === key)?.spaces || 0), 0);
    const mixesTargets = rule?.onlyItemsTogether && allTargets.length > 1 &&
      allTargets.some(key => key === "self" || isUuid(key) || key.startsWith("enemy:"));
    const error = modes.length > 0 && !mode ? "Escolha o efeito do ritual." :
      detailLabel && !detail ? `Preencha: ${detailLabel}.` :
      !targetName || (rule?.sceneTarget && !target?.startsWith("scene:")) ? `Escolha o alvo: ${rule?.label || "Alvo do ritual"}.` :
      extraTargets.length >= max || extraTargets.length + 1 < (rule?.min || 1) ? `Escolha entre ${rule?.min || 1} e ${max} alvos.` :
      rule?.itemSpaces && usedSpaces > rule.itemSpaces ? `Os objetos juntos podem ocupar até ${rule.itemSpaces} espaços.` :
      mixesTargets ? "Escolha um ser ou um conjunto de objetos em queda." :
      secondRule && (!secondName || draft.secondaryTarget === target) ? "Escolha quem o alvo deverá atacar." :
      attackRule && !weaponName ? "Escolha a arma do ataque corpo a corpo." : "";
    const selectedNames = [targetName, ...extraNames].filter(Boolean).join(", ");
    const targetText = [selectedNames, weaponName && `com ${weaponName}`, mode && `(${mode})`,
      secondName && `contra ${secondName}`, detail && `· ${detail}`].filter(Boolean).join(" ").replace(/[\[\]]/g, "");
    return { rule, attackRule, secondRule, modes, mode, detailLabel, max, options, extraTargets, error, targetText,
      target: ruleSelf ? "self" : target || "self" };
  }

  function renderRitualSelectionFields(selection, draft, update, enemies) {
    const { modes, mode, detailLabel, secondRule, max, options, extraTargets } = selection;
    const sceneTargets = draft.sceneTargets || [];
    const selectedOptions = extraTargets.filter(key => !key.startsWith("scene:"));
    return <>
      {modes.length > 0 && <label>Efeito do ritual
        <select value={mode} onChange={event => update({ mode: event.target.value, target: "", targets: [], sceneTargets: [], secondaryTarget: "" })}>
          <option value="">Escolha o efeito</option>
          {modes.map(option => <option key={option}>{option}</option>)}
        </select>
      </label>}
      {detailLabel && <label>{detailLabel}
        <input value={draft.detail || ""} maxLength={120} onChange={event => update({ detail: event.target.value })} />
      </label>}
      {secondRule && renderRitualTarget(secondRule, draft.secondaryTarget,
        secondaryTarget => update({ secondaryTarget }), undefined, enemies)}
      {max > 1 && <fieldset className="sheet-rule-fields">
        <legend>Outros alvos do efeito · até {max - 1}</legend>
        {options.map(option => <label key={option.value}>
          <input type="checkbox" checked={extraTargets.includes(option.value)}
            disabled={!extraTargets.includes(option.value) && selectedOptions.length + sceneTargets.length >= max - 1}
            onChange={event => update({ targets: event.target.checked ? [...selectedOptions, option.value]
              : selectedOptions.filter(value => value !== option.value) })} /> {option.label}
        </label>)}
        {sceneTargets.map((name, index) => <div key={index}>
          <label>Outro alvo na cena {index + 1}
            <input value={name} maxLength={120} onChange={event => update({
              sceneTargets: sceneTargets.map((value, position) => position === index ? event.target.value : value),
            })} />
          </label>
          <button type="button" aria-label={`Remover alvo na cena ${index + 1}`} onClick={() => update({
            sceneTargets: sceneTargets.filter((_, position) => position !== index),
          })}>Remover</button>
        </div>)}
        <button type="button" disabled={selectedOptions.length + sceneTargets.length >= max - 1}
          onClick={() => update({ sceneTargets: [...sceneTargets, ""] })}>Adicionar alvo na cena</button>
      </fieldset>}
    </>;
  }

  function buffForCast(ritual, form, target, draft, element) {
    const selectedItem = target.startsWith("item:") ? inventario.find(item => `item:${item.id}` === target) : null;
    const techMods = ritual.nome === "Amaldiçoar Tecnologia" && selectedItem ? getAllowedModsForItem(selectedItem, selectedItem.modificacoes)
      .filter(name => !selectedItem.modificacoes?.includes(name)) : null;
    const mods = (draft.mods || []).filter(mod => techMods?.includes(mod));
    const argument = ritual.nome === "Amaldiçoar Arma" ? element : techMods ? mods.join(";") : "";
    const choice = target.startsWith("item:") ? `${target}${argument ? `|${argument}` : ""}` : draft.choice || "";
    const rules = ritualEffect(ritual.nome, form, choice);
    if (ritual.nome === "Invadir Mente" && draft.mode !== "Ligação Telepática") return null;
    if (!rules) return null;
    const multi = ["group", "area"].includes(rules.target);
    const sceneEntity = target.startsWith("scene:") || target.startsWith("enemy:");
    const appliesOnCaster = ["self", "caster", "item"].includes(rules.target);
    const requested = appliesOnCaster ? ["self"] : multi && draft.targets?.length
      ? [...(sceneEntity ? [] : [target]), ...draft.targets] : sceneEntity ? [] : [target];
    if (rules.includeCaster && !sceneEntity) requested.push("self");
    const recipients = [...new Set(requested.map(key => key === "self" ? selectedCharacterId : key))].filter(isUuid);
    const validRoll = !rules.roll || (choice !== "" && Number.isInteger(Number(choice)) &&
      Number(choice) >= rules.roll.min && Number(choice) <= rules.roll.max);
    const error = !validRoll ? "Informe o resultado obtido na mesa." :
      ritual.nome === "Canalizar o Medo" && isUuid(target) && !choice ? "Escolha o ritual que será transferido." :
      techMods && mods.length !== Math.min(rules.modificationLimit, techMods.length) ? "Escolha as modificações temporárias do item." :
      techMods && !mods.length ? "Esse item não tem modificações temporárias disponíveis." :
      recipients.length > (ritual.nome === "Proteção contra Rituais" || ritual.nome === "Invadir Mente" ? 5 : 8)
        ? "Reduza a quantidade de alvos selecionados." : "";
    const conditional = ritual.nome === "Enfeitiçar" || (ritual.nome === "Invadir Mente" && form === "discente");
    const applies = (!conditional || draft.confirmed) && (rules.target !== "item" || target.startsWith("item:")) &&
      (rules.target !== "ally" || target !== "self");
    const marker = characterInMission && applies && recipients.length && !error
      ? ` [buff:${selectedCharacterId}:${recipients.join(",")}:${choice.replace(/[\[\]]/g, "")}]` : "";
    const targetNames = recipients.map(id => id === selectedCharacterId ? "a si mesmo" :
      ritualAllies.find(ally => ally.id === id)?.name).filter(Boolean);
    return { rules, choice, multi, conditional, applies, marker, error, recipients, targetNames, techMods, mods };
  }

  function renderBuffCastFields(buff, draft, update, target) {
    if (!buff) return null;
    const { rules, conditional } = buff;
    return <>
      {rules.roll && <label className="ritual-result">{rules.roll.label}
        <input type="number" min={rules.roll.min} max={rules.roll.max} step="1"
          value={draft.choice || ""} onChange={event => update({ choice: event.target.value })} />
      </label>}
      {rules.choices && target === "self" && <label>Atributo do efeito
        <select value={draft.choice || ""} onChange={event => update({ choice: event.target.value })}>
          <option value="">Escolher na ficha após conjurar</option>
          {rules.choices.map(attribute => <option key={attribute}>{attribute}</option>)}
        </select>
      </label>}
      {rules.duration === "ongoing" && isUuid(target) && <label>Ritual a transferir
        <select value={draft.choice || ""} onChange={event => update({ choice: event.target.value })}>
          <option value="">Escolha um ritual conhecido</option>
          {nativeRituals.map(name => ritualsByName.get(name)).filter(ritual => ritual && ritual.circulo <= 3)
            .map(ritual => <option key={ritual.nome}
              value={`${ritual.nome}|${ritual.custoBase}|${ritualElements[ritual.nome] || ritual.elemento}`}>{ritual.nome}</option>)}
        </select>
      </label>}
      {!!buff.techMods?.length && <fieldset className="sheet-rule-fields">
        <legend>Modificações temporárias</legend>
        {buff.techMods.map(name => <label key={name}>
          <input type="checkbox" checked={buff.mods.includes(name)}
            disabled={!buff.mods.includes(name) && buff.mods.length >= rules.modificationLimit}
            onChange={event => update({ mods: event.target.checked ? [...buff.mods, name] : buff.mods.filter(mod => mod !== name) })} /> {name}
        </label>)}
      </fieldset>}
      {conditional && <label><input type="checkbox" checked={Boolean(draft.confirmed)}
        onChange={event => update({ confirmed: event.target.checked })} />
        {rules.mode || (rules.target === "item" ? "Usar Chamejar na arma escolhida" : "O alvo falhou na resistência")}</label>}
      {rules.mode === "Tela de Ruído" && <label>Uso de Tela de Ruído
        <select value={draft.choice || "protection"} onChange={event => update({ choice: event.target.value })}>
          <option value="protection">Proteção durante a cena</option>
          <option value="reaction">Reação a um dano</option>
        </select>
      </label>}
      {buff.error && <small role="status">{buff.error}</small>}
    </>;
  }

  function completeBuffCast(ritual, form, buff) {
    if (!buff?.applies || !buff.recipients.length) return;
    if (characterInMission) {
      void remoteRituals.refresh();
      return;
    }
    const duration = buff.rules.duration;
    const expires = duration === "day" ? 86400000 : duration === "hour" ? 3600000 : 0;
    setLocalRitualEffects(previous => [...previous, {
      log_id: globalThis.crypto.randomUUID(), ritual: ritual.nome, form, choice: buff.choice,
      expires_at: expires ? new Date(Date.now() + expires).toISOString() : null,
    }]);
  }

  async function updateBuff(row, action, value) {
    if (characterInMission) return remoteRituals.update(row, action, value);
    setLocalRitualEffects(previous => previous.map(effect => effect.log_id !== row.log_id ? effect :
      { ...effect, ...(action === "end" ? { ended: true } : action === "attribute" ? { choice: value }
        : { spent: (effect.spent || 0) + Number(value) }) }));
    return true;
  }

  function renderActiveBuffs() {
    return <RitualEffects key={selectedCharacterId} effects={activeRitualEffects} update={updateBuff}
      canClearScene={!characterInMission} onClearScene={() => setLocalRitualEffects(previous => previous.filter(row =>
        ["day", "hour", "ongoing"].includes(ritualEffect(row.ritual, row.form, row.choice)?.duration)))}
      onContactRoll={async (row, rules, roll) => {
        if (!sanAtual || !(await updateBuff(row, "spend", 1))) return false;
        if (roll === rules.rollFaces) setSanAtual(current => Math.max(0, current - rules.sanityLoss));
        return `Some +${roll} ao teste de perícia.`;
      }}
      onHemofagia={async damage => {
        if (health.condition === "dead" || (tracksTurnEffort && !turn.own)) return false;
        if (!await useGuidedAbility("Toque de Hemofagia",0,"Dano final " + damage)) return false;
        const amount = damage ? Math.floor(damage / 2) + ritualHealBonus : 0;
        setPvAtual(current => Math.min(maxPVCalculado, current + amount));
        return `Cura de ${amount} PV, respeitando o máximo da ficha.`;
      }} />;
  }

  function castItemRitual(...args) {
    const [item,ritual,form,,roll]=args;
    const context=itemRitualContext(ritual,item);
    return prepareCast(ritual,form,{...context,...itemRitualAvailability(item,ritual,form,context,roll)},()=>turn.own ? turn.run(() => performItemRitual(...args)) : performItemRitual(...args));
  }
  async function performItemRitual(item, ritual, form, target, roll = null, weapon = "", enemies, healing, clearHealingRoll, buff, draft) {
    if (castingRitual.current || missionCombat.busy || item.curseRitual !== ritual.nome) return;
    const context = itemRitualContext(ritual, item);
    const { block, element, cost, reaction } = itemRitualAvailability(item, ritual, form, context, roll);
    const selection = ritualSelection(ritual, form, target, weapon, enemies, draft);
    const actionPlan = turn.cast(ritual, form, context, buff?.choice);
    if ((!turn.own && turn.locked()) || actionPlan.error || block || selection.error || buff?.error || (healing && !healing.valid)) return;
    const seal = context.source.kind === "seal";
    const identity = actionIdentity.current;
    const characterId = selectedCharacterId;
    const { receipts, marker } = healingReceipts(healing);
    const buffMarker = buff?.marker || "";
    const targets = selection.targetText;
    const action = `Conjurou ${ritual.nome} (${form.toUpperCase()}) em ${targets.slice(0, marker.includes("[group:") ? 22 : buffMarker ? 55 : 120)} com ${seal ? "um Selo Paranormal" : item.nome.slice(0, marker.includes("[group:") ? 15 : buffMarker ? 30 : 120)}.${marker}${buffMarker}`;
    const removeUsedSeal = inventory => inventory.filter(entry => entry.id !== item.id);
    castingRitual.current = true;
    setRitualCastPending(true);
    setEffortError("");
    try {
      const version = tracksTurnEffort ? missionCombat.state?.version : null;
      const committed = await saveQueue.transact(characterId, async revision => {
        const { data, error } = await supabase.rpc("asa_cast_item_ritual", {
          p_character_id: characterId, p_inventory_id: String(item.id), p_revision: revision, p_version: version,
          p_ritual: ritual.nome, p_form: form, p_cost: cost, p_reaction: reaction && (ritual.nome !== "Tela de Ruído" || buff?.choice === "reaction"), p_roll: roll, p_action: action,
        });
        if (error || !data?.character) throw error || new Error("O uso do item não foi confirmado.");
        missionCombat.acceptState(data.state);
        return data.character;
      }, snapshot => ({
        ...snapshot, peAtual: Math.max(0, snapshot.peAtual - cost),
        inventario: seal ? removeUsedSeal(snapshot.inventario) : snapshot.inventario,
      }));
      if (!committed) return;
      setCharacterSheets(previous => ({ ...previous, [characterId]: committed.sheet_json }));
      if (actionIdentity.current !== identity) return;
      setPeAtual(previous => Math.max(0, previous - cost));
      actionPlan.confirm(cost, target, draft);
      if (seal) {
        setInventario(removeUsedSeal);
        if (editingItemId === item.id) resetInventoryDraft();
      }
      registerParanormalCost(ritual, form, element, cost, context.source);
      completeBuffCast(ritual, form, buff);
      if (healing) clearHealingRoll();
      await applyCastHealing(healing, receipts, form, characterId);
      setEfeitoRitual(element);
      setTimeout(() => setEfeitoRitual(null), 1500);
      void missionCombat.refresh();
    } catch (error) {
      if (actionIdentity.current !== identity) return;
      if (error?.code === "40001") void missionCombat.refresh();
      setEffortError(error?.code === "PGRST202" ? "O uso de rituais por itens exige a atualização do banco."
        : "O uso do item não foi confirmado. Confira o turno, o inventário e o saldo de PE.");
    } finally {
      castingRitual.current = false;
      setRitualCastPending(false);
    }
  }

  function renderItemRitual(item, enemies) {
    const seal = sealRitualCircle(item);
    if (!seal && !item.maldicoes?.includes("Conjuração")) return null;
    const ritual = ritualsByName.get(item.curseRitual);
    const ready = ritual?.circulo === (seal || 1) &&
      (!ritualChoosesElement(ritual) || AFFINITY_ELEMENTS.includes(item.curseRitualElement));
    const editLabel = seal ? "Configurar ritual do selo" : "Editar ritual de Conjuração";
    if (!ready) return <button type="button" style={styles.btnStep} onClick={() => editItemUpgrades(item.id)}>{editLabel}</button>;

    const draft = itemCastDrafts[item.id] || {};
    const update = fields => setItemCastDrafts(previous => ({ ...previous, [item.id]: { ...previous[item.id], ...fields } }));
    const context = itemRitualContext(ritual, item);
    const forms = [["basico", "Básico"], ["discente", "Discente"], ["verdadeiro", "Verdadeira"]]
      .filter(([form]) => form === "basico" || (ritual[form] && (!seal || context.source.known)))
      .map(([form, label]) => ({ form, label, ...ritualCastingRules(ritual, form, context) }));
    const current = forms.find(option => option.form === draft.form && !option.reason) || forms[0];
    const roll = draft.roll === undefined || draft.roll === "" ? null : Number(draft.roll);
    const availability = itemRitualAvailability(item, ritual, current.form, context, roll);
    const check = availability.check;
    const selection = ritualSelection(ritual, current.form, draft.target, draft.weapon, enemies, draft);
    const healing = ritualHealing(ritual, current.form, selection, draft.healing);
    const buff = buffForCast(ritual, current.form, selection.target, { ...draft, targets: selection.extraTargets }, context.chosenElement);
    const block = availability.block || turn.cast(ritual, current.form, context, buff?.choice).error;
    return (
      <section className="sheet-rule-panel" aria-label={`Uso de ${ritual.nome} no inventário`}>
        <h4>{ritual.nome}{context.chosenElement && ` · ${context.chosenElement}`}</h4>
        <div className="sheet-rule-actions">
          <button type="button" style={styles.btnStep} disabled={ritualCastPending} onClick={() => editItemUpgrades(item.id)}>{editLabel}</button>
          {!seal && (
            <button type="button" style={styles.btnStep} disabled={ritualCastPending ||
              (item.ritualHeld && turn.own && (turn.busy || !!turn.check("movimento").error)) ||
              (!item.ritualHeld && !(item.equipped && equipmentSlot(item)?.slot === "tool") && handsUsed(inventario) >= 2)}
              onClick={() => item.ritualHeld && turn.own ? stowItem(item) : setInventario(previous => previous.map(entry => entry.id === item.id ? { ...entry, ritualHeld: !entry.ritualHeld } : entry))}>
              {item.ritualHeld && turn.own ? "Guardar acessório · 1 movimento" : item.ritualHeld ? "Guardar acessório" : "Empunhar acessório"}
            </button>
          )}
        </div>
        <p>{seal ? "Empunhe e leia em voz alta. A ação é padrão ou a execução do ritual, se for mais longa. O selo é consumido ao funcionar."
          : context.source.known ? "Ritual conhecido · desconto de 1 PE, com mínimo de 1 PE." : "O acessório permite conjurar este ritual enquanto estiver empunhado."}</p>
        <div className="sheet-rule-fields">
          <label>Forma do ritual do item
            <select value={current.form} onChange={event => update({ form: event.target.value, target: "", targets: [], sceneTargets: [], mode: "", secondaryTarget: "", healing: "" })}>
              {forms.map(({ form, label, cost, reason }) => <option key={form} value={form} disabled={Boolean(reason)}>
                {label} · {cost} PE{reason && ` · ${reason}`}
              </option>)}
            </select>
          </label>
          {renderRitualSelectionFields(selection, draft, update, enemies)}
          {renderRitualTarget(selection.rule, draft.target, target => update({ target }), "Alvo do ritual do item", enemies)}
          <small>Resistência do alvo · {ritualResistance(ritual, current.form)}</small>
          {renderRitualHealing(healing, draft.healing, value => update({ healing: value }))}
          {renderBuffCastFields(buff, draft, update, selection.target)}
          {selection.attackRule && renderRitualTarget(selection.attackRule, draft.weapon, weapon => update({ weapon }))}
          {check && <label>Resultado de Ocultismo (DT {check})
            <input type="number" step="1" value={draft.roll ?? ""} onChange={event => update({ roll: event.target.value })} />
          </label>}
        </div>
        <details>
          <summary>Efeito de {ritual.nome}</summary>
          <small>{ritualParameters(ritual)}</small>
          <p>{ritual.desc}</p>
          {ritual[current.form] && <p>{ritual[current.form].desc}</p>}
        </details>
        {(block || selection.error) && <small>{block || selection.error}</small>}
        {effortError && <p role="status">{effortError}</p>}
        <button type="button" style={styles.btnStep} disabled={Boolean(block || selection.error || buff?.error || (healing && !healing.valid)) || ritualCastPending || missionCombat.busy}
          onClick={() => void castItemRitual(item, ritual, current.form, draft.target, roll, draft.weapon, enemies, healing,
            () => update({ healing: "" }), buff, draft)}>
          {seal ? "Ativar selo" : "Conjurar pelo acessório"} · {current.cost} PE
        </button>
      </section>
    );
  }

  function castRitual(...args) {
    const [ritual,form,context]=args;
    return prepareCast(ritual,form,{...context,...ritualCastingRules(ritual,form,context)},()=>turn.own ? turn.run(() => performRitual(...args)) : performRitual(...args));
  }
  async function performRitual(ritual, form, context, target, weapon, enemies, healing, clearHealingRoll, buff, draft) {
    if (context.item) return performItemRitual(context.item, ritual, form, target, null, weapon, enemies, healing, clearHealingRoll, buff, draft);
    const { element, cost, reason } = ritualCastingRules(ritual, form, context);
    const selection = ritualSelection(ritual, form, target, weapon, enemies, draft);
    const actionPlan = turn.cast(ritual, form, context, buff?.choice);
    if ((!turn.own && turn.locked()) || actionPlan.error || reason || ritualComponentError(element, context) || selection.error || buff?.error || (healing && !healing.valid) ||
      castingRitual.current || ritualTurnBlock || !knownRituals.includes(ritual.nome)) return;
    if (availablePE < cost) {
      alert(`Você precisa de ${cost} PE para conjurar essa forma de ${ritual.nome}.`);
      return;
    }
    const identity = actionIdentity.current;
    const { receipts, marker } = healingReceipts(healing);
    const buffMarker = buff?.marker || "";
    const borrowedMarker = context.borrowed ? ` [borrow:${context.borrowed.log_id}:${selectedCharacterId}]` : "";
    const targets = selection.targetText;
    const modifiers = [context.enlarged && `Ampliar Ritual (${context.enlarged})`, context.quickened && "Acelerar Ritual"].filter(Boolean);
    const action = `Conjurou ${ritual.nome} (${form.toUpperCase()}) em ${targets.slice(0, marker.includes("[group:") ? 22 : buffMarker ? 55 : 120)}.${modifiers.length ? ` ${modifiers.join(", ")}.` : ""}${marker}${buffMarker}${borrowedMarker}`;
    if (tracksTurnEffort && cost > 0) {
      const reaction = effortTurn === "other" && ritualCanReact(ritual, form) &&
        (ritual.nome !== "Tela de Ruído" || buff?.choice === "reaction");
      const spent = await spendCombatEffort(cost, reaction ? `${action} Como reação.` : action,
        { ritual: true, minimum: form === "basico" && !context.camouflaged && !context.enlarged && !context.quickened, reaction });
      if (!spent) return;
      actionPlan.confirm(cost, target, draft);
      if (context.quickened) setQuickenedRitualRound(`${selectedCharacterId}:${combatScene}:${rodadaAtual}`);
      registerParanormalCost(ritual, form, element, cost);
      completeBuffCast(ritual, form, buff);
      if (context.borrowed) void remoteRituals.refresh();
      if (healing) clearHealingRoll();
      await applyCastHealing(healing, receipts, form, selectedCharacterId);
      setEfeitoRitual(element);
      setTimeout(() => setEfeitoRitual(null), 1500);
      return;
    }
    const logAction = `${action} [-${cost} PE]`;
    setEffortError("");
    castingRitual.current = true;
    setRitualCastPending(true);
    try {
      if (hasMission) {
        const result = await appendCombatLog([{ personagem: nomePersonagem || user.email.split("@")[0],
          acao: logAction, rodada: rodadaAtual }]);
        if (result.error || actionIdentity.current !== identity) return;
      }
      setPeAtual(previous => previous - cost);
      actionPlan.confirm(cost, target, draft);
      registerParanormalCost(ritual, form, element, cost || ritual.custoBase);
      completeBuffCast(ritual, form, buff);
      if (context.borrowed) void remoteRituals.refresh();
      if (healing) clearHealingRoll();
      await applyCastHealing(healing, receipts, form, selectedCharacterId);
      setEfeitoRitual(element);
      setTimeout(() => setEfeitoRitual(null), 1500);
    } finally {
      castingRitual.current = false;
      setRitualCastPending(false);
    }
  }

  function renderCharacterPanel(actionTab, compact = false, section = "all", enemies = []) {
    function renderResources() {
      return <>
            <section aria-label="Recursos da ficha" style={styles.statusBox}>
              <StatusControl
                label="PV"
                current={pvAtual}
                max={maxPVCalculado}
                setCurrent={adjustPV}
                color={colors.pv}
              />
              {health.discharge && <form className="sheet-rule-fields" onSubmit={event=>{
                event.preventDefault();
                const form=new FormData(event.currentTarget);
                const fatal=Number(form.get("risk"))===1;
                if (fatal && !window.confirm("Resultado 1 no d10. Confirmar a morte por descarga do peitoral?")) return;
                setHealth(old=>({...old,discharge:false,condition:fatal?"dead":"normal"}));
                const recovered=Number(form.get("heal"));
                setPvAtual(current=>fatal ? 0 : Math.min(maxPVCalculado,current+recovered));
              }}>
                <strong>Peitoral da Segunda Chance · 5 PE gastos</strong>
                <label>Descarga (1d10, 1 é fatal)<input type="number" required name="risk" min="1" max="10"/></label>
                <label>Cura (4d10)<input type="number" required name="heal" min="4" max="40"/></label>
                <button type="submit">Resolver descarga</button>
              </form>}
              {chromeTemporaryPV > 0 && <small>Coração reforçado · {chromeTemporaryPV} PV temporários</small>}
              {(chromePlateActive || hasDamageOptions) && <form onSubmit={event => {
                event.preventDefault();
                void applyReportedDamage(Number(physicalDamage));
              }}>
                {hasDamageOptions && <label>Tipo de dano <select value={ritualDamageType} onChange={event => setRitualDamageType(event.target.value)}>
                  {[...physicalDamageTypes, "químico", "paranormal", "outro"].map(type => <option key={type}>{type}</option>)}
                </select></label>}
                <label> {hasDamageOptions ? "Dano da mesa" : "Dano físico (RD 2)"} <input type="number" min="1" step="1" required value={physicalDamage}
                  onChange={event => setPhysicalDamage(event.target.value)} style={{ width: "5ch" }} /></label>
                <button type="submit" style={styles.btnStep} disabled={applyingRitualDamage}>Aplicar dano</button>
                {effortError && <small role="status">{effortError}</small>}
              </form>}
              <StatusControl
                label="PE"
                current={availablePE}
                max={maxPECalculado}
                setCurrent={setPeAtual}
                color={colors.pe}
              />
              {reservedPE > 0 && <small>Canalizar o Medo · {reservedPE} PE máximos reservados.</small>}
              {renderSanity()}
              {health.condition !== "normal" && (
                <div className="sheet-vital-status" role="status">
                  <strong>{healthStatus}</strong>
                  {health.condition === "dying" && (
                    <>
                      {pvAtual <= 0 && <span>Inconsciente a 0 PV.</span>}
                      {!combatScene && (
                        <button type="button" style={styles.btnStep} onClick={() => setHealth(recordDyingTurn)}>
                          Registrar início de turno
                        </button>
                      )}
                      {pvAtual <= 0 && <>
                        <small>Primeiros Socorros · Medicina DT {firstAidDT(health)} · Ação padrão de alguém adjacente. Sem kit, −5 no teste.</small>
                        <button type="button" style={styles.btnStep} onClick={() => {
                          setHealth(previous => stabilize(previous, pvAtual, true));
                          setPvAtual(1);
                        }}>
                          Confirmar sucesso em Primeiros Socorros · 1 PV
                        </button>
                      </>}
                      <button type="button" style={styles.btnStep}
                        onClick={() => setHealth(previous => stabilize(previous, pvAtual))}>
                        Confirmar estabilização
                      </button>
                      <small>Use esta opção para outro efeito que encerre Morrendo. Os PV não mudam.</small>
                    </>
                  )}
                </div>
              )}
            </section>
            {healthScene === "" && health.condition !== "dead" && (health.turns > 0 || health.stabilizations > 0) && (
              <button type="button" style={styles.btnStep} onClick={() => setHealth(previous => resetHealthScene(previous))}>
                Nova cena · Reiniciar contadores de socorro e turnos morrendo
              </button>
            )}
            {renderActiveBuffs()}
      </>;
    }
    function renderReactions() {
      return <>
              <section className="sheet-defense-reactions" aria-label="Reações de defesa">
                <dl>
                  <div>
                    <dt>Esquiva</dt>
                    <dd>
                      {defesaEsquiva === null
                        ? <><strong aria-hidden="true">—</strong><span className="reaction-detail">Requer Reflexos treinado</span></>
                        : <><strong>{defesaEsquiva}</strong> de Defesa<span className="reaction-detail">Defesa total + bônus de Reflexos</span></>}
                    </dd>
                  </div>
                  <div>
                    <dt>Bloqueio</dt>
                    <dd>
                      {rdBloqueio === null
                        ? <><strong aria-hidden="true">—</strong><span className="reaction-detail">Requer Fortitude treinada</span></>
                        : <><strong>{rdBloqueio}</strong> de RD corpo a corpo<span className="reaction-detail">{bonusCascaGrossa ? "Fortitude + Vigor (Casca Grossa)" : "Bônus de Fortitude"}</span></>}
                    </dd>
                  </div>
                  <div>
                    <dt>Contra-ataque</dt>
                    <dd>
                      {canCounter ? (
                        <>
                          <strong>{counterDice}d20 {counterBonus}</strong>
                          <span className="reaction-detail">Luta com FOR{attrs.FOR === 0 ? " · use o menor dado" : ""}</span>
                          <span className="reaction-detail">Quando um ataque corpo a corpo contra você errar</span>
                        </>
                      ) : <><strong aria-hidden="true">—</strong><span className="reaction-detail">Requer Luta treinada</span></>}
                    </dd>
                  </div>
                </dl>
                <p>Uma reação especial de defesa por rodada. Declare Esquiva ou Bloqueio antes da rolagem de ataque.</p>
                {canCounter && <p>No contra-ataque, ajuste a rolagem conforme a arma e os efeitos da cena.</p>}
                {equipment.physicalResistance > 0 && <p>Proteção pesada · RD {equipment.physicalResistance} a balístico, corte, impacto e perfuração.</p>}
                {equipment.generalResistance > 0 && <p>Cinética · RD {equipment.generalResistance}.</p>}
                {equipment.resistances["químico"] && <p>Hazmat · some +5 na mesa contra efeitos ambientais.</p>}
                {inventario.some(item => item.equipped && item.modificacoes?.includes("Antibombas")) &&
                  <p>Antibombas · some +5 na mesa em testes de resistência contra efeitos de área.</p>}
                {Object.entries(equipment.resistances).map(([type, value]) => <p key={type}>RD {value} · {type}</p>)}
                {withoutProtectionProficiency && <p>Proteção sem proficiência · −2d20 em testes de Força e Agilidade.</p>}
              </section>
      </>;
    }
    function renderChrome() {
      return <>
              {asaSheet && <ChromePanel session={session} key={selectedCharacterId} gear={gear} base={rawBaseSAN} permanentLoss={sanPermanentLoss}
                effectiveCap={maxSANCalculado} san={Math.min(sanAtual, maxSANCalculado)}
                scene={chromeScene} combatScene={chromeCombatScene} ownTurn={!usesCombatTurns || effortTurn === "own"} nex={nex} setNex={session ? undefined : advanceWithVeil}
                onChange={async (next, current, note) => {
                  setGear(next);
                  setSanAtual(current);
                  if (note) await appendCombatLog([{ personagem: getActiveCharacterName(), acao: note, rodada: rodadaAtual }]);
                }}>{renderChromeCheck()}</ChromePanel>}
      </>;
    }
    const session = section === "session" || section === "turn";
    const displayedItems = actionTab === "armas"
      ? effectiveInventory.filter(item => item.grupo?.startsWith("Armas ") || favoriteWeaponNames.has(item.nome) || item.dano)
      : effectiveInventory;
    const inventoryDraftError = itemLimitError || (preparingPreview ? guidedAbilityError(preparedCost, false) : "");
    const detailedSkillsButton = !isMobile && !tabletopMode && (
      <button
        type="button"
        title="Ver perícias em detalhes"
        style={{ ...styles.btnStep, color: colors.brand, borderColor: colors.border }}
        onClick={() => setActiveTab("pericias")}
      >
        Ver detalhado
      </button>
    );
    const mandalaSize = compact
      ? Math.min(520, Math.floor((viewportWidth - 150) / 2))
      : isSmallMobile ? 320 : isMobile ? 390 : 520;
    const nodeSize = compact ? Math.round(mandalaSize * 76 / 520) : isSmallMobile ? 58 : isMobile ? 66 : 76;
    const attrRadius = compact ? mandalaSize * 200 / 520 : isSmallMobile ? 120 : isMobile ? 150 : 200;
    const offsetScale = compact ? mandalaSize / 520 : 1;
    return <fieldset disabled={missionCombat.busy || missionCombat.logBusy} style={{border: 0, padding: 0, margin: 0, minWidth: 0}}>
        {session && (section !== "turn" || actionTab === "status") && <div className="vt-session-summary">
          <header><strong>{nomePersonagem}</strong><span>{classe} · NEX {nex}%</span></header>
          {renderResources()}
          <dl>
            <div><dt>Defesa</dt><dd>{defesaTotal}</dd></div>
            <div><dt>Esquiva</dt><dd>{defesaEsquiva ?? "—"}</dd></div>
            <div><dt>Bloqueio</dt><dd>{rdBloqueio === null ? "—" : rdBloqueio + " RD"}</dd></div>
            <div><dt>Desloc.</dt><dd>{effectiveMovement} m</dd></div>
            <div><dt>Limite PE</dt><dd>{limitePE}</dd></div>
          </dl>
          {sobrecarregado && <small>Sobrecarga · penalidades já aplicadas</small>}
          {renderActiveBuffs()}
          {actionTab === "status" && <>
            <dl>{Object.entries(effectiveAttrs).map(([key, value]) =>
              <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl>
            <details><summary>Reações e resistências</summary>{renderReactions()}</details>
            {renderChrome()}
          </>}
        </div>}
        {!session && actionTab === "status" && (
          <div style={styles.container}>
            <div style={{ textAlign: "center", marginBottom: "10px" }}>
              <h2
                style={{
                  color: colors.brand,
                  letterSpacing: isMobile ? "2px" : "5px",
                  fontSize: isMobile ? "24px" : "30px",
                  margin: 0,
                  textShadow: colors.glow,
                }}
              >
                A.S.A. BIO-MONITOR
              </h2>
              <small style={{ color: "#4a4a4a" }}>
                SYSTEM_VERSION: v6.0 [RULES_PATCHED]
              </small>
              {!compact && detailedSkillsButton && (
                <div className="sheet-bio-skills-link">{detailedSkillsButton}</div>
              )}
            </div>

            {/* NOME DO PERSONAGEM - INPUT COM SUPABASE */}
            <div
              style={{
                display: "flex",
                justifyContent: "center",
                marginBottom: "10px",
              }}
            >
              <input
                type="text"
                value={nomePersonagem}
                onChange={(e) => setNomePersonagem(e.target.value)}
                onBlur={handleSalvarNome}
                placeholder="[ INSIRA O NOME DE IDENTIFICAÇÃO ]"
                style={{
                  ...styles.inputField,
                  width: "100%",
                  maxWidth: "400px",
                  fontSize: "14px",
                  borderBottom: `1px solid ${colors.brand}`,
                  letterSpacing: "2px",
                  textTransform: "uppercase",
                }}
              />
            </div>

            {attrError && (
              <div
                style={{
                  color: colors.pv,
                  fontSize: "12px",
                  fontWeight: "bold",
                  textAlign: "center",
                  marginBottom: "10px",
                  padding: "8px",
                  border: `1px solid ${colors.pv}`,
                  background: "rgba(255, 23, 68, 0.1)",
                  letterSpacing: "1px",
                  borderRadius: "10px",
                }}
              >
                [ ALERTA DE SISTEMA: {attrError} ]
              </div>
            )}

            <div
              style={{
                textAlign: "center",
                color: "#666",
                fontSize: "11px",
                marginBottom: "5px",
              }}
            >
              CARGA DE ATRIBUTOS (NEX {nex}%):{" "}
              <span
                style={{
                  color:
                    currentTotalPoints === maxTotalPoints
                      ? colors.brand
                      : "#fff",
                }}
              >
                {currentTotalPoints} / {maxTotalPoints}
              </span>
            </div>

            {renderResources()}

            <div
              className="asa-attributes"
              style={{
                ...styles.mandalaContainer,
                width: `${mandalaSize}px`,
                height: `${mandalaSize}px`,
              }}
            >
              <div
                className="asa-attribute-symbol"
                style={{
                  ...styles.centralSymbol,
                  width: `${mandalaSize}px`,
                  height: `${mandalaSize}px`,
                }}
              >
                <img
                  src="/backgrounds/simbolo-atributos.png"
                  alt="Símbolo de atributos"
                  style={{
                    width: "100%",
                    maxWidth: `${mandalaSize}px`,
                    mixBlendMode: "screen",
                  }}
                />
              </div>
              {ATTR_KEYS.map((key, index) => {
                const angle = (index * 72 - 90) * (Math.PI / 180);
                const radius = attrRadius;
                const individualOffsets = {
                  FOR: { x: 0, y: 20 },
                  AGI: { x: 0, y: 15 },
                  INT: { x: 2, y: 10 },
                  VIG: { x: -7, y: 10 },
                  PRE: { x: 5, y: 15 },
                };
                const offset = individualOffsets[key] || { x: 0, y: 0 };
                const x = Math.cos(angle) * radius + offset.x * offsetScale;
                const y = Math.sin(angle) * radius + offset.y * offsetScale;
                return (
                  <div
                    key={key}
                    className="asa-attribute-node"
                    style={{
                      ...styles.attributeNode,
                      width: `${nodeSize}px`,
                      height: `${nodeSize}px`,
                      transform: `translate(${x}px, ${y}px)`,
                    }}
                    onClick={() => {
                      setAttrDraft(String(attrs[key]));
                      setEditingAttr(key);
                    }}
                  >
                    <span style={styles.attrLabel}>{key}</span>
                    {editingAttr === key ? (
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={2}
                        aria-label={`Editar atributo ${key}`}
                        value={attrDraft}
                        autoFocus
                        onClick={event => event.stopPropagation()}
                        onChange={event => setAttrDraft(event.target.value.replace(/\D/g, "").slice(0, 2))}
                        onBlur={event => commitAttribute(key, event.currentTarget.value)}
                        onKeyDown={event => {
                          if (event.key === "Enter") event.currentTarget.blur();
                          if (event.key === "Escape") setEditingAttr(null);
                        }}
                        style={styles.inputField}
                      />
                    ) : (
                      <span style={styles.attrValue} title={effectiveAttrs[key] !== attrs[key] ? `Base ${attrs[key]} · ajuste de ritual` : undefined}>
                        {effectiveAttrs[key]}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            <div style={styles.statusBox}>
              <div style={styles.infoRow}>
                <div style={styles.dataBlock}>
                  <label style={styles.attrLabel}>NEX %</label>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                    }}
                  >
                    <button
                      style={styles.btnStep}
                      onClick={() =>
                        setNex(NEX_VALUES[Math.max(0, nexIndex - 1)])
                      }
                    >
                      -
                    </button>
                    <span
                      style={{
                        color: colors.brand,
                        fontSize: "20px",
                        fontWeight: "bold",
                      }}
                    >
                      {nex}%
                    </span>
                    <button
                      style={styles.btnStep}
                      onClick={() =>
                        setNex(
                          NEX_VALUES[
                            Math.min(NEX_VALUES.length - 1, nexIndex + 1)
                          ]
                        )
                      }
                    >
                      +
                    </button>
                  </div>
                </div>
                <div
                  style={{
                    ...styles.dataBlock,
                    borderLeft: "1px solid #222",
                    borderRight: "1px solid #222",
                  }}
                >
                  <label style={styles.attrLabel}>LIMITE PE</label>
                  <div
                    style={{
                      color: colors.pe,
                      fontSize: "28px",
                      fontWeight: "bold",
                    }}
                  >
                    {limitePE}
                  </div>
                  {limitePERitual !== limitePE && (
                    <small style={{ color: "#b89700" }}>
                      Rituais: {limitePERitual}
                    </small>
                  )}
                </div>
                <div style={styles.dataBlock}>
                  <label style={styles.attrLabel}>DESLOCAMENTO</label>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "baseline",
                      gap: "4px",
                    }}
                  >
                    <input
                      type="number"
                      aria-label="Deslocamento base em metros"
                      value={deslocamento}
                      onChange={(e) =>
                        setDeslocamento(Number(e.target.value) || 0)
                      }
                      style={{ ...styles.inputField, width: "35px" }}
                    />
                    <span style={{ fontSize: "12px", color: "#777" }}>m</span>
                  </div>
                  {(movementLocked || equipment.movement > 0 || sobrecarregado) && <small>Efetivo {effectiveMovement} m{movementLocked && " · Distorção Temporal"}{equipment.movement > 0 && " · Lépida"}{sobrecarregado && " · Sobrecarga −3 m"}</small>}
                </div>
              </div>

              <div
                style={{
                  ...styles.infoRow,
                  borderBottom: "none",
                  marginBottom: "10px",
                }}
              >
                <div
                  style={{
                    ...styles.dataBlock,
                    flexDirection: "row",
                    justifyContent: "center",
                    gap: "30px",
                    width: "100%",
                  }}
                >
                  <div style={{ textAlign: "center" }}>
                    <label style={styles.attrLabel}>DEFESA TOTAL</label>
                    <div
                      style={{
                        color: "#fff",
                        fontSize: "32px",
                        fontWeight: "bold",
                        textShadow: "0 0 15px rgba(255,255,255,0.2)",
                      }}
                    >
                      {defesaTotal}
                    </div>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      gap: "15px",
                      alignItems: "center",
                      background: "#000",
                      padding: "8px 15px",
                      borderRadius: "8px",
                    }}
                  >
                    <div style={{ textAlign: "center" }}>
                      <label style={{ ...styles.attrLabel, fontSize: "9px" }}>
                        EQUIP. EXTRA
                      </label>
                      <input
                        aria-label="Bônus manual de equipamento"
                        type="number"
                        value={defArmadura}
                        onChange={(e) =>
                          setDefArmadura(Number(e.target.value) || 0)
                        }
                        style={styles.inputSmall}
                      />
                      {equipment.defense > 0 && <div style={styles.attrLabel}>EM USO +{equipment.defense}</div>}
                    </div>
                    <div style={{ textAlign: "center" }}>
                      <label style={{ ...styles.attrLabel, fontSize: "9px" }}>
                        OUTROS
                      </label>
                      <input
                        type="number"
                        value={defOutros}
                        onChange={(e) =>
                          setDefOutros(Number(e.target.value) || 0)
                        }
                        style={styles.inputSmall}
                      />
                    </div>
                    <div style={{ textAlign: "center", opacity: 0.7 }}>
                      <label style={{ ...styles.attrLabel, fontSize: "9px" }}>
                        BASE+AGI
                      </label>
                      <div style={{ fontSize: "12px", color: colors.brand }}>
                        {10 + attrs.AGI}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

            {renderReactions()}

              {renderRestPanel()}
            {renderChrome()}
            </div>
          </div>
        )}

        {/* ABA 2: ARQUÉTIPO (CLASSE E ORIGEM) */}
        {actionTab === "classe" && (
          <div style={styles.container}>
            <div style={isMobile ? { ...styles.statusBox, padding: "14px" } : styles.statusBox}>
              {!session && section !== "powers" && (<>
              <h2 style={styles.sectionTitle}>PROFILER_ARQUÉTIPO</h2>
              {section === "profile" && (
                <CharacterProfile key={selectedCharacterId} name={nomePersonagem}
                  portrait={portrait} tokenImage={tokenImage} description={description} movement={effectiveMovement}
                  onPortrait={setPortrait} onTokenImage={setTokenImage} onDescription={setDescription} />
              )}
              {profileError && (
                <div
                  style={{
                    color: colors.pv,
                    fontSize: "12px",
                    fontWeight: "bold",
                    textAlign: "center",
                    marginBottom: "14px",
                    padding: "8px",
                    border: `1px solid ${colors.pv}`,
                    background: "rgba(255, 23, 68, 0.1)",
                    borderRadius: "10px",
                  }}
                >
                  [ ALERTA DE PERFIL: {profileError} ]
                </div>
              )}
              <div
                style={{
                  display: "flex",
                  gap: "10px",
                  marginBottom: "20px",
                  flexWrap: "wrap",
                }}
              >
                {["Combatente", "Especialista", "Ocultista"].map((c) => (
                  <button
                    key={c}
                    onClick={() => handleClasseChange(c)}
                    disabled={setupComplete || hasLockedPowers}
                    style={{
                      flex: 1,
                      minWidth: "180px",
                      padding: "15px",
                      background: classe === c ? `${colors.brand}22` : "#000",
                      border: `1px solid ${
                        classe === c ? colors.brand : "#333"
                      }`,
                      color: classe === c ? colors.brand : "#666",
                      cursor: setupComplete ? "not-allowed" : "pointer",
                      opacity: setupComplete ? 0.75 : 1,
                      fontFamily: "inherit",
                      borderRadius: "10px",
                    }}
                  >
                    {c.toUpperCase()}
                  </button>
                ))}
              </div>
              <div style={styles.tabGrid}>
                <div style={styles.summaryCard}>
                  <div style={{ ...styles.attrLabel, marginBottom: "6px" }}>
                    ORIGEM
                  </div>
                  <select
                    value={origin}
                    onChange={(e) => { setOrigin(e.target.value); setOriginLocked(false); setProfileError(""); }}
                    disabled={setupComplete}
                    style={styles.selectField}
                  >
                    {Object.keys(originsData).map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                  <div
                    style={{
                      color: originLocked
                        ? TRAINING_THEME.auto.text
                        : colors.muted,
                      fontSize: "12px",
                      marginTop: "8px",
                    }}
                  >
                    {originLocked
                      ? `Origem confirmada: ${
                          originSkills.join(" • ") || "sem treino automático"
                        }`
                      : "Confirme a origem para liberar os treinos automáticos."}
                  </div>
                </div>
                <div style={styles.summaryCard}>
                  <div style={{ ...styles.attrLabel, marginBottom: "6px" }}>
                    TRILHA
                  </div>
                  <select
                    value={trilha}
                    onChange={(e) => setTrilha(e.target.value)}
                    disabled={setupComplete}
                    style={styles.selectField}
                  >
                    {trilhasDisponiveis.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div style={styles.summaryCard}>
                  <div style={{ ...styles.attrLabel, marginBottom: "6px" }}>
                    SÍNTESE
                  </div>
                  <div style={{ fontSize: "14px", lineHeight: 1.6 }}>
                    <div>
                      <strong>Classe:</strong> {classe}
                    </div>
                    <div>
                      <strong>Origem:</strong> {origin}
                    </div>
                    <div>
                      <strong>NEX:</strong> {nex}%
                    </div>
                    <div>
                      <strong>Poderes:</strong> {powerSlots}
                    </div>
                    <div>
                      <strong>Transcender:</strong>{" "}
                      {transcendCount}
                    </div>
                  </div>
                </div>
              </div>
              <div
                style={{
                  marginTop: "18px",
                  marginBottom: "20px",
                  background: "rgba(0,0,0,0.35)",
                  border: `1px solid ${colors.border}`,
                  borderRadius: "12px",
                  padding: "14px",
                }}
              >
                <div style={{ ...styles.attrLabel, marginBottom: "10px" }}>
                  SELEÇÃO DE PERÍCIAS AUTOMÁTICAS
                </div>
                {regra.fixedChoices.length === 0 ? (
                  <div style={{ color: colors.muted, fontSize: "12px" }}>
                    Esta classe não exige escolhas fixas. Basta confirmar a
                    origem para travar os treinos automáticos.
                  </div>
                ) : (
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns:
                        "repeat(auto-fit, minmax(220px, 1fr))",
                      gap: "12px",
                    }}
                  >
                    {regra.fixedChoices.map((choice, idx) => (
                      <label
                        key={choice.label}
                        style={{ display: "grid", gap: "6px" }}
                      >
                        <span style={{ color: "#bdbdbd", fontSize: "11px" }}>
                          {choice.label}
                        </span>
                        <select
                          value={classSkillChoices[idx] ?? ""}
                          onChange={(e) => {
                            const next = [...classSkillChoices];
                            next[idx] = e.target.value;
                            if (
                              new Set(next.filter(Boolean)).size !==
                              next.filter(Boolean).length
                            ) {
                              flashProfileError(
                                "As escolhas fixas da classe não podem se repetir."
                              );
                              return;
                            }
                            setClassSkillChoices(next);
                            setOriginLocked(false);
                            setProfileError("");
                          }}
                          style={styles.selectField}
                        >
                          <option value="">Selecione</option>
                          {choice.options.map((option) => (
                            <option key={option} value={option}>
                              {option}
                            </option>
                          ))}
                        </select>
                      </label>
                    ))}
                  </div>
                )}
                <div
                  style={{
                    display: "flex",
                    gap: "10px",
                    flexWrap: "wrap",
                    marginTop: "14px",
                  }}
                >
                  <button
                    onClick={lockOriginAndClassSkills}
                    style={{
                      ...styles.btnStep,
                      padding: "10px 14px",
                      borderColor: TRAINING_THEME.auto.border,
                      color: TRAINING_THEME.auto.text,
                      boxShadow: TRAINING_THEME.auto.glow,
                    }}
                  >
                    Confirmar origem e classe
                  </button>
                  <button
                    onClick={() => {
                      setOriginLocked(false);
                      setProfileError("");
                    }}
                    style={{ ...styles.btnStep, padding: "10px 14px" }}
                  >
                    Liberar edição
                  </button>
                </div>
              </div>
              {origin === "Cultista Arrependido" && <section className="sheet-rule-panel" aria-label="Traços do Outro Lado">
                <h3>Traços do Outro Lado</h3>
                <label className="sheet-rule-fields">Poder paranormal da origem
                  <select value={powerDetails.origin?.name || ""} onChange={event => updatePowerDetails("origin", { name: event.target.value })}>
                    <option value="">Escolha um poder paranormal</option>
                    {paranormalPowers.map(power => {
                      const reason = paranormalSlotRequirement(power, "origin", validParanormalEntries, activeAffinity);
                      return <option key={power.nome} value={power.nome} disabled={Boolean(reason)}>
                        {power.nome}{reason && ` · ${reason}`}
                      </option>;
                    })}
                  </select>
                </label>
                {renderPowerConfiguration("origin")}
                {renderActionChoices(powerDetails.origin?.name, abilityChoices[powerDetails.origin?.name], enemies)}
              </section>}
              {renderActionChoices(originPowerName[origin], abilityChoices[originPowerName[origin]], enemies)}
              </>)}

              {section !== "profile" && (<>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "baseline",
                  gap: section === "powers" ? "8px" : undefined,
                  margin: section === "powers" ? "0 0 15px" : "22px 0 15px",
                }}
              >
                <h3
                  style={{ fontSize: "14px", color: colors.brand, margin: 0 }}
                >
                  HABILIDADES DESBLOQUEADAS
                </h3>
                <span style={{ fontSize: "12px", color: "#666" }}>
                  NEX ATUAL:{" "}
                  <strong style={{ color: colors.brand }}>{nex}%</strong>
                </span>
              </div>

              {habilidadesAtuais.length > 0 ? (
                habilidadesAtuais.map((h, idx) => (
                  <div key={`${h.nome}-${h.nex}-${idx}`} style={styles.habCard}>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        marginBottom: "5px",
                        gap: "12px",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          gap: "8px",
                          alignItems: "center",
                          flexWrap: "wrap",
                        }}
                      >
                        <strong style={{ color: "#fff", letterSpacing: "1px" }}>
                          {h.nome.toUpperCase()}
                        </strong>
                        <span
                          style={{
                            fontSize: "10px",
                            color:
                              h.tipo === "classe"
                                ? "#00e5ff"
                                : h.tipo === "progressão"
                                ? "#ffd166"
                                : "#ff4fd8",
                            border: "1px solid rgba(255,255,255,0.12)",
                            padding: "2px 6px",
                            borderRadius: "4px",
                          }}
                        >
                          {(h.tipo || "trilha").toUpperCase()}
                        </span>

                        {!guidedClassAbilities.has(h.nome) && h.nome !== "Segurar o Gatilho" && <button
                          onClick={async () => {
                            const pNome =
                              nomePersonagem || user.email.split("@")[0];
                            const textoAcao = `Usou a habilidade: ${h.nome.toUpperCase()}`;
                            const result = await appendCombatLog([
                              {
                                personagem: pNome,
                                acao: textoAcao,
                                rodada: rodadaAtual,
                              },
                            ]);
                            if (!result.error) alert(textoAcao);
                          }}
                          style={{
                            background: "none",
                            border: `1px solid ${colors.brand}55`,
                            color: colors.brand,
                            borderRadius: "4px",
                            padding: "2px 8px",
                            fontSize: "9px",
                            cursor: "pointer",
                            marginLeft: "10px",
                          }}
                        >
                          ENVIAR PRO LOG
                        </button>}
                      </div>
                      <span
                        style={{
                          fontSize: "10px",
                          color: colors.pe,
                          background: "rgba(197, 160, 0, 0.1)",
                          padding: "2px 6px",
                          borderRadius: "4px",
                          whiteSpace: "nowrap",
                        }}
                      >
                        NEX {h.nex}%
                      </span>
                    </div>
                    <p
                      style={{
                        margin: 0,
                        fontSize: "13px",
                        color: "#aaa",
                        lineHeight: "1.5",
                        whiteSpace: "pre-line",
                      }}
                    >
                      {h.desc}
                    </p>
                    {h.nome === "A Favorita" && renderFavoriteWeaponControl()}
                    {h.nome === "Segurar o Gatilho" && renderFollowUpAttack(enemies)}
                    {habilidadesAtuais.findLast(ability => ability.nome === h.nome) === h &&
                      renderActionChoices(h.nome, abilityChoices[h.nome], enemies)}
                    {(h.nome === "Improvisar" || h.nome === "Remendão") && <EquipmentAbilityUse
                      key={`${selectedCharacterId}:${h.nome}`}
                      name={h.nome}
                      items={h.nome === "Improvisar"
                        ? itemsCatalog.filter(generalEquipment).map(item => inventoryBenefits(item, false, false))
                        : effectiveInventory}
                      useAbility={useGuidedAbility}
                      errorFor={guidedAbilityError}
                      busy={ritualCastPending || missionCombat.busy}
                    />}
                    {!session && h.nome === "Preparado para Tudo" && <button type="button" style={styles.btnStep}
                      onClick={() => {
                        setActiveTab("inventario");
                        setItemLibraryOpen(true);
                      }}>Escolher item no inventário</button>}
                    {guidedClassAbilities.has(h.nome) && habilidadesAtuais.findLast(ability => ability.nome === h.nome) === h &&
                      <ClassAbilityUse
                        key={`${selectedCharacterId}:${h.nome}`}
                        name={h.nome}
                        nex={nex}
                        skills={h.nome === "Perito"
                          ? skillsCatalog.filter(skill => !["Luta", "Pontaria"].includes(skill.nome) &&
                            getSkillModifiers(skill.nome).currentTraining !== "destreinado").map(skill => skill.nome)
                          : skillsCatalog.filter(skill => getSkillModifiers(skill.nome).currentTraining === "destreinado").map(skill => skill.nome)}
                        peritoSkills={powerDetails.perito?.skills || []}
                        savePeritoSkills={skills => updatePowerDetails("perito", { skills })}
                        skillBonus={skill => getSkillModifiers(skill).bonus}
                        useAbility={useGuidedAbility}
                        errorFor={guidedAbilityError}
                        busy={ritualCastPending || missionCombat.busy}
                        error={effortError}
                        doubleMelee={classe === "Combatente" && trilha === "Guerreiro" && nex >= 99}
                        weapons={h.nome === "Ataque Especial" ? [
                          { id: "unarmed", nome: "Ataque desarmado", melee: true },
                          ...effectiveInventory.filter(item => favoriteWeaponNames.has(item.nome)).map(item => ({
                            id: String(item.id), nome: item.nome,
                            melee: itemsByName.get(item.nome)?.grupo === "Armas Corpo a Corpo" || item.nome === "Coletora",
                          })),
                        ] : undefined}
                        targets={enemies}
                      />}
                  </div>
                ))
              ) : (
                <div
                  style={{
                    padding: "20px",
                    textAlign: "center",
                    border: "1px dashed #333",
                    borderRadius: "10px",
                  }}
                >
                  <p style={{ color: "#444", fontSize: "12px", margin: 0 }}>
                    Aumente seu NEX na tela de Bio-Monitor para desbloquear
                    habilidades.
                  </p>
                </div>
              )}

              <div style={{ marginTop: "26px" }}>
                <h3
                  style={{
                    fontSize: "14px",
                    color: colors.brand,
                    margin: "0 0 12px 0",
                  }}
                >
                  PODERES DA CLASSE
                </h3>
              {!session && <>
                {nex >= 50 && (
                  <section className="sheet-rule-panel" aria-label="Afinidade elemental">
                    <h4>Afinidade elemental</h4>
                    {affinity.element ? (
                      <p>{activeAffinity ? `Afinidade ativa com ${activeAffinity}. Dispensa componentes desse elemento. +2d20 em testes contra seus efeitos e −2d20 contra efeitos de ${oppressor}.`
                        : `Conexão com ${affinity.element} registrada. A afinidade se ativa ao adquirir um poder paranormal por Transcender a partir de NEX 50%.`}</p>
                    ) : (
                      <div className="sheet-rule-fields">
                        <label>Elemento de conexão
                          <select value={affinityDraft} onChange={event => setAffinityDraft(event.target.value)}>
                            <option value="">Selecione</option>
                            {AFFINITY_ELEMENTS.map(element => <option key={element}>{element}</option>)}
                          </select>
                        </label>
                        <button type="button" style={styles.btnStep} disabled={!affinityDraft}
                          onClick={() => {
                            const acquired = Boolean(versatileParanormal) || selectedParanormalPowers.some((name, index) =>
                              name && activeClassPowerNames[index] === "Transcender" && powerMilestones[index] >= 50);
                            setAffinity({ element: affinityDraft, active: acquired });
                          }}>Confirmar conexão permanente</button>
                      </div>
                    )}
                  </section>
                )}
                {nex >= 50 && (
                  <section aria-label="Versatilidade" style={{ ...styles.summaryCard, marginBottom: 12 }}>
                    <h4 style={{ margin: "0 0 6px" }}>Versatilidade · NEX 50%</h4>
                    <p style={{ fontSize: 12 }}>
                      {versatilityAbility
                        ? `${versatilityAbility.nome}${versatileTrail ? ` · ${versatility.name}` : ""}`
                        : "Escolha um poder da classe ou a primeira habilidade de outra trilha."}
                    </p>
                    <button type="button" style={styles.btnStep} disabled={powerDetails.versatility?.locked} onClick={() => setPowerPicker({ slot: "versatility", paranormal: false })}>
                      {versatilityAbility ? "Trocar Versatilidade" : "Escolher Versatilidade"}
                    </button>
                    {renderPowerConfiguration("versatility")}
                    {renderPowerLock("versatility", Boolean(versatileTrail))}
                  </section>
                )}
              </>}
                <div style={styles.tabGrid}>
                  {Array.from({ length: powerSlots }).map((_, index) => {
                    const selectedPowerName = selectedPowers[index] || "";
                    const selectedPowerData = classPowers[classe].find(
                      (p) => p.nome === selectedPowerName
                    );
                    const selectedParanormalName =
                      selectedParanormalPowers[index] || "";
                    const selectedParanormalData = paranormalPowers.find(
                      (p) => p.nome === selectedParanormalName
                    );
                    if (session && !selectedPowerName) return null;
                    return (
                      <div key={index} style={styles.summaryCard}>
                        <div
                          style={{ ...styles.attrLabel, marginBottom: "8px" }}
                        >
                          PODER {index + 1} · NEX {powerAcquisitionNex(index)}%
                        </div>
                        {session ? <strong>{selectedPowerName}</strong> : <button type="button" style={styles.btnStep} disabled={powerDetails[index]?.locked} onClick={() => setPowerPicker({ slot: index, paranormal: false })}>
                          {selectedPowerName ? `Trocar ${selectedPowerName}` : "Abrir biblioteca de poderes"}
                        </button>}
                        {selectedPowerData && (
                          <p
                            style={{
                              marginTop: "10px",
                              fontSize: "12px",
                              color: "#aaa",
                              lineHeight: 1.5,
                            }}
                          >
                            {selectedPowerData.desc}
                          </p>
                        )}

                        {selectedPowerName === "Transcender" && (
                          <>
                            <div
                              style={{
                                ...styles.attrLabel,
                                marginTop: "12px",
                                marginBottom: "8px",
                              }}
                            >
                              PODER PARANORMAL
                            </div>
                        {session ? <strong>{selectedParanormalName}</strong> : <button type="button" style={styles.btnStep} disabled={powerDetails[index]?.locked} onClick={() => setPowerPicker({ slot: index, paranormal: true })}>
                              {selectedParanormalName ? `Trocar ${selectedParanormalName}` : "Escolher poder paranormal"}
                            </button>}
                            {selectedParanormalData && (
                              <p
                                style={{
                                  marginTop: "10px",
                                  fontSize: "12px",
                                  color: "#caa3ff",
                                  lineHeight: 1.5,
                                }}
                              >
                                {selectedParanormalData.desc}
                              </p>
                            )}
                          </>
                        )}
                        {!session && renderPowerConfiguration(index)}
                        {[validClassEntries.find(entry => entry.slot === index && entry.name !== "Transcender")?.name, validParanormalEntries.find(entry => entry.slot === index)?.name]
                          .filter(name => name && abilityChoices[name])
                          .map(name => <React.Fragment key={name}>{renderActionChoices(name, abilityChoices[name], enemies)}</React.Fragment>)}
                        {!session && renderPowerLock(index)}
                        {validClassEntries.find(entry => entry.slot === index && entry.name === "Segurar o Gatilho") && renderFollowUpAttack(enemies)}
                        {selectedPowerName && !validClassEntries.some(entry => entry.slot === index && entry.name === "Segurar o Gatilho") && (
                          <button
                            disabled={!validClassEntries.some(entry => entry.slot === index) ||
                              (selectedPowerName === "Transcender" && !validParanormalEntries.some(entry => entry.slot === index)) ||
                              (selectedPowerName === "Treinamento em Perícia" && resolvedTrainingGrants.find(entry => entry.slot === index)?.choices.length !== 2)}
                            onClick={async () => {
                              const pNome =
                                nomePersonagem || user.email.split("@")[0];
                              const poderReal =
                                selectedPowerName === "Transcender"
                                  ? selectedParanormalName
                                  : selectedPowerName;

                              if (!poderReal) return;

                              const textoAcao = `Usou o poder: ${poderReal.toUpperCase()}`;
                              const result = await appendCombatLog([
                                {
                                  personagem: pNome,
                                  acao: textoAcao,
                                  rodada: rodadaAtual,
                                },
                              ]);
                              if (!result.error) alert(textoAcao);
                            }}
                            style={{
                              ...styles.btnStep,
                              width: "100%",
                              marginTop: "12px",
                              borderColor: colors.brand,
                              color: colors.brand,
                              background: "rgba(0, 229, 255, 0.05)",
                            }}
                          >
                            ENVIAR PRO LOG DA MESA
                          </button>
                        )}
                        {/* 👆 FIM DO BOTÃO 👆 */}
                      </div>
                    );
                  })}
                </div>
              </div>
              </>)}
            </div>
          </div>
        )}

        {actionTab === "pericias" && (
          <div className="sheet-skills-panel" style={styles.container}>
            <div className="sheet-skills" style={styles.statusBox}>
              {characterInMission && renderActionChoices("Primeiros Socorros", abilityChoices["Primeiros Socorros"], enemies)}
              {!compact && !isMobile && !tabletopMode && (
                <button
                  type="button"
                  style={{ ...styles.btnStep, marginBottom: 12, color: colors.brand, borderColor: colors.border }}
                  onClick={() => setActiveTab("status")}
                >
                  <span aria-hidden="true">← </span>Voltar ao Bio-Monitor
                </button>
              )}
              {!session && <>
              {compact ? (
                <header className="sheet-skills-header">
                  <div className="sheet-skills-heading-row">
                    <h2>Perícias</h2>
                    <div className="sheet-skills-heading-actions">
                      {detailedSkillsButton}
                      <button
                        type="button"
                        onClick={resetSkills}
                        style={{ ...styles.btnStep, borderColor: colors.pv, color: colors.pv }}
                      >
                        Resetar perícias
                      </button>
                    </div>
                  </div>
                  <p className="sheet-skills-metrics">
                    <span><strong>Grau máximo</strong> {trainingGradeNames[trainingCap]}</span>
                    <span><strong>Livres</strong> {freeChoicesUsed}/{freeChoicesAllowed}</span>
                    <span><strong>Treinadas</strong> {totalChosenTrained}/{expectedTrainedCount}</span>
                  </p>
                  <dl className="sheet-skills-sources">
                    <div>
                      <dt>Origem</dt>
                      <dd>{origin || "Não definida"}{originLocked && originSkills.length > 0 && ` · ${originSkills.join(", ")}`}{!originLocked && " · A confirmar"}</dd>
                    </div>
                    <div>
                      <dt>Treinos automáticos da classe</dt>
                      <dd>{fixedClassSkills.length ? fixedClassSkills.join(", ") : "Nenhum definido"}</dd>
                    </div>
                  </dl>
                </header>
              ) : <h2 style={styles.sectionTitle}>MÓDULO_DE_PERÍCIAS</h2>}
              </>}
              {!compact && (activeAffinity || activeRitualEffects.length > 0) && (
                <div className="sheet-rule-fields sheet-affinity-test">
                  {activeAffinity && <label>Elemento do efeito neste teste
                    <select value={testElement} onChange={event => setTestElement(event.target.value)}>
                      <option value="">Nenhum efeito elemental</option>
                      {AFFINITY_ELEMENTS.map(element => <option key={element}>{element}</option>)}
                    </select>
                  </label>}
                  {activeRitualEffects.length > 0 && <label>Contexto do teste para rituais
                    <select value={ritualTestContext} onChange={event => setRitualTestContext(event.target.value)}>
                      <option value="">Teste comum</option>
                      <option value="disguise">Disfarce</option>
                      <option value="charm">Diplomacia com alvo enfeitiçado</option>
                      <option value="trap">Resistência contra armadilha</option>
                      <option value="paranormal">Resistência contra ritual ou criatura paranormal</option>
                      <option value="reaction">Ataque ou efeito que disparou a reação</option>
                    </select>
                  </label>}
                </div>
              )}
              {skillsError && (
                <div
                  style={{
                    color: colors.pv,
                    fontSize: "12px",
                    fontWeight: "bold",
                    textAlign: "center",
                    marginBottom: "14px",
                    padding: "8px",
                    border: `1px solid ${colors.pv}`,
                    background: "rgba(255, 23, 68, 0.1)",
                    borderRadius: "10px",
                  }}
                >
                  [ ALERTA DE TREINAMENTO: {skillsError} ]
                </div>
              )}
              {!session && !compact && (
                <div className="sheet-skills-summary" style={{ ...styles.tabGrid, marginBottom: "18px" }}>
                  <div style={styles.summaryCard}>
                    <div style={{ ...styles.attrLabel, marginBottom: "8px" }}>
                      Origem
                    </div>
                    <div style={{ fontSize: "14px" }}>{origin}</div>
                    <div
                      style={{
                        color: originLocked
                          ? TRAINING_THEME.auto.text
                          : colors.muted,
                        fontSize: "12px",
                        marginTop: "8px",
                      }}
                    >
                      {originLocked
                        ? originSkills.length
                          ? originSkills.join(" • ")
                          : "sem treino automático"
                        : "Origem ainda não confirmada no profiler."}
                    </div>
                  </div>
                  <div style={styles.summaryCard}>
                    <div style={{ ...styles.attrLabel, marginBottom: "8px" }}>
                      Treinos automáticos da classe
                    </div>
                    <div
                      style={{
                        color: fixedClassSkills.length
                          ? TRAINING_THEME.auto.text
                          : colors.muted,
                        fontSize: "12px",
                        lineHeight: 1.7,
                      }}
                    >
                      {fixedClassSkills.length
                        ? fixedClassSkills.join(" • ")
                        : "Nenhum definido ainda."}
                    </div>
                    <div
                      style={{
                        color: colors.muted,
                        fontSize: "11px",
                        marginTop: "8px",
                      }}
                    >
                      {originLocked
                        ? "Essas perícias recebem destaque especial e não podem ser removidas por engano."
                        : "Confirme origem e classe na aba PROFILER_ARQUÉTIPO."}
                    </div>
                  </div>
                  <div style={styles.summaryCard}>
                    <div style={{ ...styles.attrLabel, marginBottom: "8px" }}>
                      Controle
                    </div>
                    <div style={{ fontSize: "14px", lineHeight: 1.7 }}>
                      <div>
                        <strong>Grau máximo:</strong> {trainingGradeNames[trainingCap]}
                      </div>
                      <div>
                        <strong>Perícias livres:</strong> {freeChoicesUsed} /{" "}
                        {freeChoicesAllowed}
                      </div>
                      <div>
                        <strong>Total treinadas:</strong> {totalChosenTrained} /{" "}
                        {expectedTrainedCount}
                      </div>
                    </div>
                    <button
                      onClick={resetSkills}
                      style={{
                        ...styles.btnStep,
                        marginTop: "10px",
                        padding: "10px 14px",
                        borderColor: colors.pv,
                        color: colors.pv,
                        width: "100%",
                        display: "block",
                        fontWeight: "bold",
                      }}
                    >
                      Resetar perícias
                    </button>
                  </div>
                </div>
              )}
              {!session && nex >= 35 && (
                <p className="sheet-training-budget">
                  <strong>Aumentos de grau da classe</strong> · Veterano {training.veteran}/{training.maxVeteran}
                  {nex >= 70 && ` · Expert ${training.expert}/${training.maxExpert} · ${training.remaining} ${training.remaining === 1 ? "vaga" : "vagas"}`}
                </p>
              )}
              <div
                className="sheet-skills-table-frame"
                style={{
                  overflowX: compact ? undefined : "auto",
                  background: "rgba(0,0,0,0.4)",
                  borderRadius: "12px",
                  border: `1px solid ${colors.border}`,
                }}
              >
                <table
                  role="table"
                  aria-label="Tabela de perícias"
                  className="sheet-skills-table"
                  style={{
                    width: "100%",
                    borderCollapse: "collapse",
                    minWidth: session ? 0 : compact ? "475px" : "760px",
                  }}
                >
                  <thead role="rowgroup">
                    <tr role="row">
                      {[
                        "PERÍCIA",
                        "DADOS",
                        "BÔNUS",
                        "TREINO",
                        "OUTROS",
                        "GRAU",
                      ].slice(0, session ? 4 : 6).map((header) => (
                        <th
                          scope="col"
                          key={header}
                          style={{
                            textAlign: "left",
                            fontSize: "12px",
                            color: "#bdbdbd",
                            padding: "14px 12px",
                            borderBottom: "1px solid rgba(255,255,255,0.08)",
                          }}
                        >
                          {header}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody role="rowgroup">
                    {skillsCatalog.map((skill) => {
                      const { auto, currentTraining, outros, fromEquipment, armorPenalty, loadPenalty, powerBonuses, bonus } = getSkillModifiers(skill.nome);
                      const contexts = asaSheet ? chromeSkillBonuses(gear, skill.nome, true).filter(effect => effect.context) : [];
                      const dicePenalty = withoutProtectionProficiency && ["AGI", "FOR"].includes(skill.attr);
                      const attrValue = effectiveAttrs[skill.attr];
                      const theme = auto
                        ? TRAINING_THEME.auto
                        : currentTraining === "destreinado"
                        ? TRAINING_THEME.normal
                        : TRAINING_THEME[currentTraining];

                      return (
                        <tr
                          role="row"
                          key={skill.nome}
                          style={{
                            borderBottom: "1px solid rgba(255,255,255,0.05)",
                            boxShadow: auto ? TRAINING_THEME.auto.glow : "none",
                          }}
                        >
                          <td role="cell" className="sheet-skill-name" style={{ padding: "12px" }}>
                            <div
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "8px",
                                color: theme.text,
                                fontWeight:
                                  currentTraining !== "destreinado" || auto
                                    ? "bold"
                                    : "normal",
                              }}
                            >
                              <span
                                className="sheet-skill-mark"
                                style={{
                                  color: theme.text,
                                  textShadow: theme.glow,
                                }}
                              >
                                {auto ? "⬢" : "◈"}
                              </span>
                              <span>
                                {skill.nome}
                                {skill.carga || (skill.nome === "Atletismo" && swimming) ? "+" : ""}
                                {skill.trainedOnly ? "*" : ""}
                                {skill.nome === "Atletismo" && <label style={{ display: "block" }}>
                                  <input type="checkbox" checked={swimming} onChange={event => setSwimming(event.target.checked)} />
                                  <small>Natação (aplica carga)</small>
                                </label>}
                                {contexts.map(effect => <label key={effect.name} title={effect.context} style={{ display: "block" }}>
                                  <input type="checkbox" checked={Boolean(chromeSkillContext[skill.nome])}
                                    onChange={event => setChromeSkillContext({ ...chromeSkillContext, [skill.nome]: event.target.checked })} />
                                  <small>{effect.context}</small>
                                </label>)}
                              </span>
                            </div>
                          </td>
                          <td role="cell"
                            style={{
                              padding: "12px",
                              color: auto
                                ? TRAINING_THEME.auto.text
                                : "#d8d8d8",
                            }}
                          >
                            <span className="sheet-skill-dice-wide">
                              ( {skill.attr} ){" "}
                              <span style={{ color: "#8f8f8f" }}>({attrValue})</span>
                            </span>
                            <span className="sheet-skill-dice-inline">({skill.attr}) ({attrValue})</span>
                            {dicePenalty && <small title="Proteção sem proficiência"> −2d20</small>}
                            {ritualBuffs.skillDice[skill.nome] > 0 && <small title="Rituais ativos"> +{ritualBuffs.skillDice[skill.nome]}d20</small>}
                            {affinityDice !== 0 && <small title={`Afinidade em teste contra ${testElement}`}> {affinityDice > 0 ? "+2d20" : "−2d20"}</small>}
                          </td>
                          <td role="cell"
                            title={[fromEquipment ? `Equipamento +${fromEquipment}` : "", ...powerBonuses.map(power => `${power.source} +${power.value}`), armorPenalty ? "Proteção pesada −5" : "", loadPenalty ? "Sobrecarga −5" : ""].filter(Boolean).join(" · ") || undefined}
                            style={{
                              padding: "12px",
                              color: bonus > 0 ? theme.text : "#a0a0a0",
                              textShadow:
                                currentTraining !== "destreinado" || auto
                                  ? theme.glow
                                  : "none",
                            }}
                          >
                            {bonus}
                          </td>
                          <td role="cell" style={{ padding: "12px" }}>
                            <span
                              style={{
                                color:
                                  TRAINING_BONUS[currentTraining] > 0 || auto
                                    ? theme.text
                                    : "#8f8f8f",
                                textShadow:
                                  currentTraining !== "destreinado" || auto
                                    ? theme.glow
                                    : "none",
                              }}
                            >
                              {TRAINING_LABEL[currentTraining]}
                            </span>
                          </td>
              {!session && <>
                          <td role="cell" className="sheet-skill-other" style={{ padding: "12px" }}>
                            <input
                              aria-label={`Outros bônus de ${skill.nome}`}
                              type="number"
                              value={outros}
                              onChange={(e) =>
                                setSkillOtherBonus(skill.nome, e.target.value)
                              }
                              style={{
                                ...styles.inputSmall,
                                color: auto
                                  ? TRAINING_THEME.auto.text
                                  : "#d8d8d8",
                                width: "56px",
                                borderBottom: `1px dashed ${
                                  auto ? TRAINING_THEME.auto.border : "#444"
                                }`,
                              }}
                            />
                          </td>
                          <td role="cell" className="sheet-skill-grade" style={{ padding: "12px" }}>
                            <select
                              aria-label={`Grau de ${skill.nome}`}
                              value={currentTraining}
                              onChange={(e) =>
                                setSkillTraining(skill.nome, e.target.value)
                              }
                              style={{
                                background: "#000",
                                color: theme.text,
                                padding: "7px",
                                border: `1px solid ${theme.border}`,
                                borderRadius: "8px",
                                fontFamily: "inherit",
                                boxShadow:
                                  currentTraining !== "destreinado" || auto
                                    ? theme.glow
                                    : "none",
                              }}
                            >
                              <option value="destreinado">{isSmallMobile ? "Sem treino" : "Destreinado"}</option>
                              <option value="treinado">Treinado</option>
                              <option value="veterano">Veterano</option>
                              <option value="expert">Expert</option>
                            </select>
                          </td>
              </>}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: "14px",
                  marginTop: "14px",
                  flexWrap: "wrap",
                  color: "#c5c5c5",
                  fontSize: "12px",
                }}
              >
                <span>+ Penalidade de carga.</span>
                <span>* Somente treinada.</span>
                <span>Medicina · Primeiros Socorros dispensa treino. Necropsia e Tratamento exigem treino. Cuidados Prolongados exige veterano.</span>
                <span>
                  <strong style={{ color: TRAINING_THEME.treinado.text }}>
                    Treinado
                  </strong>{" "}
                  •{" "}
                  <strong style={{ color: TRAINING_THEME.veterano.text }}>
                    Veterano
                  </strong>{" "}
                  •{" "}
                  <strong style={{ color: TRAINING_THEME.expert.text }}>
                    Expert
                  </strong>{" "}
                  •{" "}
                  <strong style={{ color: TRAINING_THEME.auto.text }}>
                    Auto
                  </strong>
                </span>
              </div>
            </div>
          </div>
        )}

        {/* ABA 4: RITUAIS */}
        {actionTab === "rituais" && (
          <div style={styles.container}>
            <div style={isMobile ? { ...styles.statusBox, padding: "14px" } : styles.statusBox}>
              {!session && <>
              <h2 style={styles.sectionTitle}>MÓDULO_DE_RITUAIS</h2>
              {renderSanity()}
              </>}
              {renderParanormalChecks()}
              {!session && <>
              <p>{ritualLimit ? `Círculo disponível até o ${ritualLimit}º` : "A ficha ainda não pode aprender rituais."}</p>
              </>}
              {tracksTurnEffort && !ritualTurnBlock && <p>PE gastos neste turno · {spentPE}/{limitePERitual}</p>}
              {tracksTurnEffort && effortError && <p role="status">{effortError}</p>}

              {!session && <>
              {/* BARRA DE APRENDER NOVO RITUAL & LIMITE */}
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: "25px",
                  flexWrap: "wrap",
                  gap: "15px",
                  borderBottom: `1px solid ${colors.border}`,
                  paddingBottom: "15px",
                }}
              >
                <div>
                  <h3
                    style={{
                      fontSize: "14px",
                      color: colors.brand,
                      margin: "0 0 5px 0",
                    }}
                  >
                    SEU GRIMÓRIO
                  </h3>
                  <span
                    style={{
                      fontSize: "12px",
                      color:
                        currentRitualError
                          ? colors.pv
                          : "#aaa",
                    }}
                  >
                    VAGAS DE RITUAL PREENCHIDAS:{" "}
                    <strong
                      style={{
                        color:
                          currentRitualError
                            ? colors.pv
                            : colors.brand,
                      }}
                    >
                      {currentRitualCircles.length} / {ritualSlots.length}
                    </strong>
                  </span>
                </div>
                <button
                  onClick={() => setIsRitualModalOpen(true)}
                  style={{
                    ...styles.btnStep,
                    padding: "10px 20px",
                    borderColor: colors.brand,
                    color: colors.brand,
                    fontWeight: "bold",
                    background: "rgba(0, 229, 255, 0.1)",
                  }}
                >
                  + EXPLORAR BIBLIOTECA
                </button>
              </div>

              {ritualCircleCounts.length > 0 && (
                <section className="sheet-ritual-limits" aria-label="Limites de rituais por círculo">
                  <ul>
                    {ritualCircleCounts.map(({ circle, known, max, extended }) => (
                      <li key={circle}><strong>{circle}º círculo</strong> · {known}/{max}
                        {extended && <small> · inclui +1 de Saber Ampliado</small>}
                      </li>
                    ))}
                  </ul>
                  {ritualLimit > 1 && <small>Uma vaga flexível pode ser usada em apenas um círculo.</small>}
                </section>
              )}
              {currentRitualError && <p role="status">Revise os rituais já aprendidos antes de adicionar outro. {currentRitualError}</p>}
              </>}

              {knownRituals.length === 0 && (
                <div
                  style={{
                    padding: "20px",
                    textAlign: "center",
                    border: "1px dashed #333",
                    borderRadius: "10px",
                  }}
                >
                  <p>{session ? "Nenhum ritual conhecido." : "Seu grimório está vazio. Aprenda rituais acima para poder conjurá-los."}</p>
                </div>
              )}

              <div style={styles.tabGrid}>
                {knownRituals.map((nomeRitual) => {
                  const ritual = ritualsByName.get(nomeRitual);
                  if (!ritual) return null;
                  const grant = grantedRituals.get(nomeRitual);
                  const borrowed = transferredRituals.get(nomeRitual);
                  const borrowedOnly = borrowed && !nativeRituals.includes(nomeRitual);
                  const grantedOnly = grant && !learnedRituals.includes(nomeRitual);
                  const lockedRitual = Object.values(powerDetails).some(details => details?.locked && details.learnedRitual === nomeRitual);
                  const alvoSelecionado = alvosRituais[ritual.nome];
                  const weaponTargetKey = `${ritual.nome}:arma`;
                  const armaSelecionada = alvosRituais[weaponTargetKey];
                  const requestedForm = versoesRituais[ritual.nome] || "basico";
                  const borrowedElement = borrowed?.choice.split("|")[2];
                  const chosenElement = AFFINITY_ELEMENTS.includes(borrowedElement) ? borrowedElement :
                    AFFINITY_ELEMENTS.includes(ritualElements[ritual.nome]) ? ritualElements[ritual.nome] : "";
                  const heldAccessory = !borrowed && effectiveInventory.find(item => item.ritualHeld && item.maldicoes?.includes("Conjuração") &&
                    item.curseRitual === ritual.nome && itemRitualContext(ritual, item).source.known);
                  const castChoicesKey = `${ritual.nome}:conjuração`;
                  const castChoices = ritualEffectDrafts[castChoicesKey] || {};
                  const updateCastChoices = fields => setRitualEffectDrafts(previous =>
                    ({ ...previous, [castChoicesKey]: { ...previous[castChoicesKey], ...fields } }));
                  const canEnlarge = !heldAccessory && habilidadesAtuais.some(ability => ability.nome === "Ampliar Ritual");
                  const canQuicken = !heldAccessory && habilidadesAtuais.some(ability => ability.nome === "Acelerar Ritual");
                  const usedQuicken = tracksTurnEffort && (turn.state.quickened || quickenedRitualRound === `${selectedCharacterId}:${combatScene}:${rodadaAtual}`);
                  const castContext = { maxCircle: grant || borrowed ? Math.max(ritualLimit, ritual.circulo) : ritualLimit, activeAffinity, chosenElement, borrowed,
                    peLimit: combatTurnsEnabled ? limitePERitual : Infinity,
                    discount: ritualBuffs.ritualDiscount + (heldAccessory ? 0 :
                      Number(favoriteRituals.has(ritual.nome)) + Number(masteredElements.has(chosenElement || ritual.elemento))),
                    camouflaged: canCamouflageRitual && !heldAccessory && Boolean(camouflagedRituals[ritual.nome]),
                    enlarged: canEnlarge ? castChoices.enlarged : "",
                    quickened: canQuicken && !usedQuicken && Boolean(castChoices.quickened),
                    ...(heldAccessory && { source: { kind: "accessory", known: true }, item: heldAccessory }) };
                  const availableForms = [["basico", "Básico"], ["discente", "Discente"], ["verdadeiro", "Verdadeira"]]
                    .filter(([form]) => form === "basico" || ritual[form])
                    .map(([form, label]) => ({
                      form, label, extra: ritual[form]?.custoExtra || 0,
                      error: ritualCastingRules(ritual, form, castContext).reason,
                    }));
                  const versaoSelecionada = availableForms.some(option => option.form === requestedForm && !option.error)
                    ? requestedForm : "basico";
                  const { element: ritualElement, cost: custoFinal, reason } =
                    ritualCastingRules(ritual, versaoSelecionada, castContext);
                  const buffKey = `${ritual.nome}:${versaoSelecionada}`;
                  const buffDraft = ritualEffectDrafts[buffKey] || {};
                  const updateRitualDraft = fields => {
                    if (Object.hasOwn(fields, "target")) {
                      setAlvosRituais(previous => ({ ...previous, [ritual.nome]: fields.target }));
                    }
                    setRitualEffectDrafts(previous => ({ ...previous, [buffKey]: { ...previous[buffKey], ...fields } }));
                  };
                  const selection = ritualSelection(ritual, versaoSelecionada, alvoSelecionado, armaSelecionada, enemies, buffDraft);
                  const healingKey = `${selectedCharacterId}:${ritual.nome}:${versaoSelecionada}:${alvoSelecionado || "self"}`;
                  const healingInput = ritualHealingRolls[healingKey];
                  const healing = ritualHealing(ritual, versaoSelecionada, selection, healingInput);
                  const buff = buffForCast(ritual, versaoSelecionada, selection.target,
                    { ...buffDraft, targets: selection.extraTargets }, ritualElement);
                  const castBlock = heldAccessory
                    ? itemRitualAvailability(heldAccessory, ritual, versaoSelecionada, castContext, null).block
                    : ritualTurnBlock || reason || ritualComponentError(ritualElement, castContext) ||
                    (tracksTurnEffort ? combatEffortError(custoFinal, {
                      ritual: true, minimum: versaoSelecionada === "basico" && !castContext.camouflaged && !castContext.enlarged && !castContext.quickened,
                      reaction: ritualCanReact(ritual, versaoSelecionada) && (ritual.nome !== "Tela de Ruído" || buff?.choice === "reaction"),
                    }) : "");
                  const castError = castBlock || turn.cast(ritual, versaoSelecionada, castContext, buff?.choice).error || selection.error || buff?.error;
                  const corRitual = ({ Conhecimento: "#ffd166", Sangue: "#ff1744", Energia: "#00e5ff",
                    Medo: "#ffffff", Morte: "#9e9e9e" })[ritualElement] || colors.pe;

                  return (
                    <div
                      key={ritual.nome}
                      style={{
                        ...styles.summaryCard,
                        borderTop: `3px solid ${corRitual}`,
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "flex-start",
                          borderBottom: `1px solid ${colors.border}`,
                          paddingBottom: "10px",
                          marginBottom: "10px",
                        }}
                      >
                        <div>
                          <h3
                            style={{
                              color: "#fff",
                              margin: "0 0 5px 0",
                              letterSpacing: "1px",
                              fontSize: "14px",
                            }}
                          >
                            {ritual.nome.toUpperCase()}
                          </h3>
                          {grantedOnly && <p className="sheet-ritual-prerequisite">Concedido por {grant.ability} · NEX {grant.nex}%</p>}
                          {borrowed && <p className="sheet-ritual-prerequisite">Transferido por Canalizar o Medo · um uso</p>}
                          <div style={{ display: "flex", gap: "5px" }}>
                            <span
                              style={{
                                fontSize: "9px",
                                color: corRitual,
                                border: `1px solid ${corRitual}44`,
                                padding: "2px 6px",
                                borderRadius: "4px",
                              }}
                            >
                              {(ritualElement || "ESCOLHA O ELEMENTO").toUpperCase()}
                            </span>
                            <span
                              style={{
                                fontSize: "9px",
                                color: "#aaa",
                                background: "rgba(255,255,255,0.1)",
                                padding: "2px 6px",
                                borderRadius: "4px",
                              }}
                            >
                              CUSTO: {custoFinal} PE
                            </span>
                          </div>
                        </div>
                        {!session && !grantedOnly && !borrowedOnly && <button
                          disabled={lockedRitual}
                          aria-label={grant ? `Liberar a vaga de aprendizado de ${ritual.nome}` : `Esquecer ${ritual.nome}`}
                          title={lockedRitual ? "Ritual vinculado a um poder confirmado" : grant ? "Liberar vaga de aprendizado" : "Esquecer ritual"}
                          onClick={() => {
                            setRituaisSelecionados(previous => previous.filter(name => name !== ritual.nome));
                            if (grant) return;
                            setRitualElements(previous => {
                              const next = { ...previous };
                              delete next[ritual.nome];
                              return next;
                            });
                            setVersoesRituais(previous => ({ ...previous, [ritual.nome]: "basico" }));
                          }}
                          style={{
                            background: "none",
                            border: "none",
                            color: "#666",
                            cursor: "pointer",
                            fontSize: "14px",
                          }}
                        >
                          ✖
                        </button>}
                      </div>

                      {ritualChoosesElement(ritual) && !chosenElement && (
                        <label className="sheet-ritual-element">
                          Elemento de {ritual.nome}
                          <select value="" style={styles.selectField} onChange={event => {
                            const element = event.target.value;
                            if (AFFINITY_ELEMENTS.includes(element)) {
                              setRitualElements(previous => ({ ...previous, [ritual.nome]: element }));
                            }
                          }}>
                            <option value="">Escolha um elemento</option>
                            {AFFINITY_ELEMENTS.map(element => <option key={element}>{element}</option>)}
                          </select>
                        </label>
                      )}
                      <div style={{ marginBottom: "10px" }}>
                        <select
                          aria-label={`Forma de ${ritual.nome}`}
                          value={versaoSelecionada}
                          onChange={event => {
                            const form = event.target.value;
                            if (availableForms.some(option => option.form === form && !option.error)) {
                              setVersoesRituais(previous => ({ ...previous, [ritual.nome]: form }));
                            }
                          }}
                          style={{
                            ...styles.selectField,
                            padding: "6px",
                            fontSize: "11px",
                            borderColor: "#333",
                            color: "#ddd",
                          }}
                        >
                          {availableForms.map(({ form, label, extra, error }) => (
                            <option key={form} value={form} title={error} disabled={Boolean(error)}>{label} (+{extra} PE)</option>
                          ))}
                        </select>
                      </div>

                      <div className="sheet-ritual-description">
                        <p style={{ color: "#d3dfe6" }}>{ritualParameters(ritual)}</p>
                        <p>{ritual.desc}</p>
                        {["discente", "verdadeiro"].map(form => ritual[form]?.desc && (
                          <p key={form} aria-current={form === versaoSelecionada || undefined}>
                            {ritual[form].desc}
                          </p>
                        ))}
                      </div>

                      <div
                        className="ritual-cast"
                        style={{
                          display: "flex",
                          gap: "8px",
                          alignItems: "center",
                          flexWrap: "wrap",
                          borderTop: "1px dashed #333",
                          paddingTop: "12px",
                        }}
                      >
                        {renderRitualSelectionFields(selection, buffDraft, updateRitualDraft, enemies)}
                        {renderRitualTarget(selection.rule, alvoSelecionado,
                          target => setAlvosRituais(previous => ({ ...previous, [ritual.nome]: target })), "Alvo do ritual", enemies)}
                        <small>Resistência do alvo · {ritualResistance(ritual, versaoSelecionada)}</small>
                        {renderRitualHealing(healing, healingInput, value =>
                          setRitualHealingRolls(previous => ({ ...previous, [healingKey]: value })))}
                        {renderBuffCastFields(buff, buffDraft, updateRitualDraft, selection.target)}
                        {ritualBuffs.ritualDifficulty > 0 && <small>Cinerária · +{ritualBuffs.ritualDifficulty} na DT.</small>}
                        {!heldAccessory && favoriteRituals.has(ritual.nome) && <small>Ritual Predileto · −1 PE.</small>}
                        {selection.attackRule && renderRitualTarget(selection.attackRule, armaSelecionada,
                          weapon => setAlvosRituais(previous => ({ ...previous, [weaponTargetKey]: weapon })))}

                        {activeAffinity && activeAffinity === ritualElement && <small>Afinidade · dispensa componentes.</small>}
                        {canEnlarge && <label>Ampliar Ritual (+2 PE)
                          <select value={castChoices.enlarged || ""} onChange={event => updateCastChoices({ enlarged: event.target.value })}>
                            <option value="">Forma normal</option>
                            <option value="alcance" disabled={["Pessoal", "Toque", "Extremo", "Ilimitado"].includes(ritual.alcance)}>Aumentar alcance</option>
                            <option value="área">Dobrar área do efeito</option>
                          </select>
                        </label>}
                        {canQuicken && <label>
                          <input type="checkbox" checked={Boolean(castContext.quickened)} disabled={usedQuicken}
                            onChange={event => updateCastChoices({ quickened: event.target.checked })} />
                          {usedQuicken ? "Acelerar Ritual já usado nesta rodada" : "Acelerar Ritual (+4 PE)"}
                        </label>}
                        {heldAccessory && <small>Conjuração · {heldAccessory.nome} empunhado.</small>}
                        {canCamouflageRitual && !heldAccessory && <label>
                          <input type="checkbox" checked={castContext.camouflaged}
                            onChange={event => setCamouflagedRituals(previous => ({ ...previous, [ritual.nome]: event.target.checked }))} />
                          Camuflar Ocultismo (+2 PE)
                        </label>}
                        {castError && <small className="sheet-ritual-prerequisite" role="status">{castError}</small>}
                        <button
                          aria-label={`Conjurar ${ritual.nome}`}
                          disabled={Boolean(castError || (healing && !healing.valid)) || ritualCastPending || (tracksTurnEffort && missionCombat.busy)}
                          onClick={() => void castRitual(ritual, versaoSelecionada, castContext, alvoSelecionado, armaSelecionada, enemies, healing,
                            () => setRitualHealingRolls(previous => ({ ...previous, [healingKey]: "" })), buff, buffDraft)}
                          style={{
                            ...styles.btnStep,
                            flex: 1,
                            minWidth: "80px",
                            padding: "8px",
                            background: "rgba(197, 160, 0, 0.15)",
                            borderColor: colors.pe,
                            color: colors.pe,
                            fontWeight: "bold",
                          }}
                        >
                          CONJURAR
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
        {actionTab === "combate" && (
          <div style={styles.container}>
            {healthStatus && <p className="sheet-vital-status" role="status">{healthStatus}</p>}
            <div style={{ display: "flex", gap: "20px", flexWrap: "wrap" }}>
              {/* PAINEL DE RODADA (ESQUERDA) */}
              <div
                style={{
                  ...styles.statusBox,
                  flex: 1,
                  minWidth: isMobile ? "0" : "300px",
                  textAlign: "center",
                  padding: isMobile ? "20px" : "40px",
                }}
              >
                <h2
                  style={{
                    color: colors.brand,
                    margin: "0 0 10px 0",
                    letterSpacing: "3px",
                  }}
                >
                  MESA DE COMBATE
                </h2>
                <p
                  style={{
                    color: "#666",
                    fontSize: "12px",
                    marginBottom: "30px",
                  }}
                >
                  Sincronização em tempo real
                </p>

                <div
                  style={{
                    marginBottom: "16px",
                    border: `1px solid ${colors.border}`,
                    borderRadius: "10px",
                    padding: "10px",
                    textAlign: "left",
                  }}
                >
                  <div style={{ fontSize: "11px", color: "#9ca3af", marginBottom: "8px" }}>
                    MISSÃO ATIVA
                  </div>
                  <div style={{ color: "#fff", fontWeight: "bold", marginBottom: "10px" }}>
                    {missions.find((m) => m.id === selectedMission)?.name || "Sem missão selecionada"}
                  </div>
                  <button
                    onClick={joinCombat}
                    style={{
                      ...styles.btnStep,
                      width: "100%",
                      borderColor: colors.brand,
                      color: colors.brand,
                      opacity: alreadyJoinedCombat ? 0.5 : 1,
                      cursor: alreadyJoinedCombat ? "not-allowed" : "pointer",
                    }}
                    disabled={alreadyJoinedCombat || missionCombat.busy || !missionCombat.state}
                  >
                    {alreadyJoinedCombat ? "Você já entrou no combate" : "Entrar no combate"}
                  </button>
                </div>

                {!!turnOrder.length && (
                  <div
                    style={{
                      marginBottom: "16px",
                      border: `1px solid ${colors.border}`,
                      borderRadius: "10px",
                      padding: "10px",
                    }}
                  >
                    <div style={{ fontSize: "11px", color: "#9ca3af", marginBottom: "8px" }}>
                      TURNO ATUAL
                    </div>
                    <div style={{ color: colors.brand, fontWeight: "bold", marginBottom: "8px" }}>
                      {(!isDM && (turnOrder[turnIndex] === "master" || /^(npc|monster):/.test(turnOrder[turnIndex])) ? "Turno do mestre" : combatParticipants.find((p) => p.userId === turnOrder[turnIndex])?.nome) ||
                        "Aguardando ordem"}
                    </div>
                    {alreadyJoinedCombat && turnOrder.includes(user.id) && (
                      <button
                        onClick={finishOwnTurn}
                        disabled={missionCombat.busy || turnOrder[turnIndex] !== user.id || turnDoneBy.includes(user.id)}
                        style={{
                          ...styles.btnStep,
                          width: "100%",
                          borderColor: "#22c55e",
                          color: "#22c55e",
                          opacity:
                            turnOrder[turnIndex] !== user.id || turnDoneBy.includes(user.id)
                              ? 0.5
                              : 1,
                          cursor:
                            turnOrder[turnIndex] !== user.id || turnDoneBy.includes(user.id)
                              ? "not-allowed"
                              : "pointer",
                        }}
                      >
                        {turnDoneBy.includes(user.id)
                          ? "Turno já finalizado"
                          : turnOrder[turnIndex] === user.id
                          ? "Finalizar meu turno"
                          : "Aguardando sua vez"}
                      </button>
                    )}
                    {isDM && turnOrder.length > 0 && turnOrder[turnIndex] !== user.id && (
                      <button
                        onClick={finishCurrentTurn}
                        disabled={missionCombat.busy || turnDoneBy.includes(turnOrder[turnIndex])}
                        style={{
                          ...styles.btnStep,
                          width: "100%",
                          marginTop: "8px",
                          borderColor: colors.pe,
                          color: colors.pe,
                        }}
                      >
                        Encerrar turno atual (Mestre)
                      </button>
                    )}
                  </div>
                )}

                {isDM && <button type="button" style={styles.btnStep}
                  disabled={missionCombat.busy || (!combatParticipants.length && !turnOrder.length)}
                  onClick={() => void endCombat()}>Encerrar combate</button>}
                {renderCombatDirection()}

                <div
                  style={{
                    display: "inline-block",
                    background: "rgba(0,0,0,0.5)",
                    border: `1px solid ${colors.brand}44`,
                    padding: "30px 50px",
                    borderRadius: "20px",
                    boxShadow: "0 0 40px rgba(0,0,0,0.8)",
                    width: "100%",
                    maxWidth: "250px",
                  }}
                >
                  <div
                    style={{
                      color: "#fff",
                      fontWeight: "bold",
                      letterSpacing: "2px",
                      fontSize: "16px",
                      marginBottom: "10px",
                    }}
                  >
                    {endedCombat ? "COMBATE ENCERRADO" : "RODADA ATUAL"}
                  </div>
                  <div
                    style={{
                      color: colors.brand,
                      fontSize: "64px",
                      fontWeight: "bold",
                      textShadow: colors.glow,
                    }}
                  >
                    {endedCombat ? "—" : rodadaAtual}
                  </div>

                  {isDM ? (
                    <button
                      onClick={avancarRodada}
                      disabled={missionCombat.busy || !turnOrder.length || turnOrder.some(actor => !turnDoneBy.includes(actor))}
                      style={{
                        ...styles.btnStep,
                        marginTop: "20px",
                        width: "100%",
                        padding: "12px",
                        borderColor: colors.brand,
                        background: `${colors.brand}22`,
                        color: colors.brand,
                        fontWeight: "bold",
                        fontSize: "14px",
                      }}
                    >
                      AVANÇAR RODADA ❯
                    </button>
                  ) : (
                    <div
                      style={{
                        marginTop: "20px",
                        color: colors.pe,
                        fontSize: "12px",
                        background: "rgba(197, 160, 0, 0.1)",
                        border: `1px solid ${colors.pe}`,
                        padding: "8px 12px",
                        borderRadius: "8px",
                      }}
                    >
                      Aguardando o Mestre avançar...
                    </div>
                  )}
                </div>
              </div>

              {/* LINHA DO TEMPO (DIREITA) */}
              <div
                style={{
                  ...styles.statusBox,
                  flex: 2,
                  minWidth: isMobile ? "0" : "300px",
                  padding: "24px",
                }}
              >
                <h3
                  style={{
                    color: colors.brand,
                    marginTop: 0,
                    letterSpacing: "2px",
                    borderBottom: `1px solid ${colors.brand}33`,
                    paddingBottom: "10px",
                  }}
                >
                  LINHA DO TEMPO
                </h3>
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "12px",
                    maxHeight: "400px",
                    overflowY: "auto",
                    paddingRight: "10px",
                  }}
                >
                  {visibleCombatLogs.length === 0 && (
                    <p
                      style={{
                        color: "#666",
                        fontSize: "12px",
                        textAlign: "center",
                        marginTop: "20px",
                      }}
                    >
                      O combate ainda não começou.
                    </p>
                  )}
                  {visibleCombatLogs.map((log) => (
                    <div
                      key={log.id}
                      style={{
                        background: "rgba(0,0,0,0.4)",
                        padding: "12px",
                        borderRadius: "8px",
                        borderLeft: log.personagem?.includes("SISTEMA")
                          ? `3px solid ${colors.pe}`
                          : `3px solid ${colors.brand}`,
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          marginBottom: "4px",
                        }}
                      >
                        <strong
                          style={{
                            color: log.personagem?.includes("SISTEMA")
                              ? colors.pe
                              : "#fff",
                            fontSize: "13px",
                          }}
                        >
                          {/* 👇 AQUI ESTÁ A CORREÇÃO DO ERRO 👇 */}
                          {(log.personagem || "Desconhecido").toUpperCase()}
                        </strong>
                        <span style={{ fontSize: "10px", color: "#666" }}>
                          RODADA {log.rodada}
                        </span>
                      </div>
                      <div
                        style={{
                          color: "#aaa",
                          fontSize: "12px",
                          lineHeight: 1.5,
                        }}
                      >
                        {log.acao}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
        {(actionTab === "inventario" || actionTab === "armas") && (
          <div style={styles.container}>
            <div style={styles.statusBox}>
              {!session && <>
              <h2 style={styles.sectionTitle}>MÓDULO_DE_INVENTÁRIO</h2>
              </>}
              {renderParanormalChecks()}

              {!session && <>
              {/* CARD DE PRESTÍGIO E PATENTE */}
              <div
                style={{
                  display: "flex",
                  gap: "15px",
                  marginBottom: "20px",
                  flexWrap: "wrap",
                }}
              >
                <div
                  style={{
                    ...styles.summaryCard,
                    flex: 1,
                    textAlign: "center",
                  }}
                >
                  <div style={{ ...styles.attrLabel, marginBottom: "10px" }}>
                    PONTOS DE PRESTÍGIO
                  </div>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "center",
                      alignItems: "center",
                      gap: "10px",
                    }}
                  >
                    <button
                      style={styles.btnStep}
                      onClick={() => setPrestigio((p) => Math.max(0, p - 5))}
                    >
                      -
                    </button>
                    <input
                      type="number"
                      value={prestigio}
                      onChange={(e) =>
                        setPrestigio(Number(e.target.value) || 0)
                      }
                      style={{ ...styles.inputField, width: "60px" }}
                    />
                    <button
                      style={styles.btnStep}
                      onClick={() => setPrestigio((p) => p + 5)}
                    >
                      +
                    </button>
                  </div>
                </div>

                <div
                  style={{
                    ...styles.summaryCard,
                    flex: 2,
                    display: "flex",
                    justifyContent: "space-around",
                    alignItems: "center",
                  }}
                >
                  <div style={{ textAlign: "center" }}>
                    <div style={styles.attrLabel}>PATENTE</div>
                    <div
                      style={{
                        color: colors.brand,
                        fontSize: "18px",
                        fontWeight: "bold",
                      }}
                    >
                      {patenteInfo.nome.toUpperCase()}
                    </div>
                  </div>
                  <div
                    style={{
                      textAlign: "center",
                      borderLeft: "1px solid #333",
                      paddingLeft: "20px",
                    }}
                  >
                    <div style={styles.attrLabel}>CRÉDITO</div>
                    <div style={{ color: "#fff", fontSize: "16px" }}>
                      {patenteInfo.credito.toUpperCase()}
                    </div>
                  </div>
                </div>
              </div>

              {/* CARD DE CARGA E LIMITES */}
              <div className="sheet-inventory-summary">
                <div style={styles.summaryCard}>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      marginBottom: "5px",
                    }}
                  >
                    <span style={styles.attrLabel}>CARGA ATUAL</span>
                    <span
                      style={{
                        color: cargaAtual > cargaMaxima ? colors.pv : "#fff",
                        fontWeight: "bold",
                      }}
                    >
                      {cargaAtual} / {cargaMaxima}
                    </span>
                  </div>
                  <div
                    style={{
                      height: "10px",
                      background: "#000",
                      border: "1px solid #222",
                      borderRadius: "5px",
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        height: "100%",
                        width: `${Math.min(
                          (cargaAtual / Math.max(cargaMaxima, 1)) * 100,
                          100
                        )}%`,
                        background:
                          cargaAtual > cargaMaxima ? colors.pv : colors.brand,
                        transition: "0.3s",
                      }}
                    />
                  </div>
                  <small>Máximo absoluto {2 * cargaMaxima} espaços{temMochilaMilitar && " · Mochila Militar +2"}</small>
                  {sobrecarregado && <p role="status">Sobrecarga · −5 na Defesa e nas perícias de carga, −3 m no deslocamento. A penalidade também vale para nadar com Atletismo.</p>}
                  {isTecnico && (
                    <div
                      style={{
                        fontSize: "10px",
                        color: colors.pe,
                        marginTop: "8px",
                      }}
                    >
                      *Habilidade Inventário Otimizado (Técnico) ativa.
                    </div>
                  )}
                </div>

                <section aria-label="Limites da patente" style={styles.summaryCard}>
                  <h3
                    style={{
                      ...styles.attrLabel,
                      margin: "0 0 8px",
                      textAlign: "center",
                    }}
                  >
                    LIMITES DA PATENTE
                  </h3>
                  <dl className="sheet-inventory-rank-limits">
                    {["I", "II", "III", "IV"].map((cat) => {
                      const limite = patenteInfo.limite[cat];
                      const usado = categoriasUsadas[cat];
                      const estourou = usado > limite;
                      return (
                        <div key={cat}>
                          <dt>CAT {cat}</dt>
                          <dd style={{ color: estourou ? colors.pv : undefined }}>
                            {usado} / {limite}
                          </dd>
                        </div>
                      );
                    })}
                  </dl>
                </section>
              </div>

              {/* 👇 CARD DE ADICIONAR ITEM (AUTOMÁTICO + MANUAL) 👇 */}
              <div style={{ ...styles.summaryCard, marginBottom: "20px" }}>
                <div
                  style={{
                    ...styles.attrLabel,
                    marginBottom: "10px",
                    color: colors.brand,
                  }}
                >
                  <h3 tabIndex={-1} ref={inventoryEditorHeading} className="sheet-inventory-editor-title">
                    {editingItem ? `${editingItem.custom ? "Editar" : "Melhorias de"} ${editingItem.nome}` : "ARSENAL DA ORDEM (ADICIONAR ITEM)"}
                  </h3>
                </div>

                {editingItem ? (
                  <button type="button" style={styles.btnStep} onClick={resetInventoryDraft}>Cancelar edição</button>
                ) : <button
                  type="button"
                  className="sheet-inventory-library-trigger"
                  aria-haspopup="dialog"
                  onClick={() => setItemLibraryOpen(true)}
                >
                  {previewItem ? "Trocar item na biblioteca" : "Abrir biblioteca de itens"}
                </button>}
                {!editingItem && !itemBaseSelecionado?.custom && <button
                  type="button"
                  className="sheet-inventory-library-trigger"
                  onClick={() => {
                    resetInventoryDraft();
                    setItemBaseSelecionado({ custom: true, nome: "", cat: 0, espacos: 0, desc: "" });
                  }}
                >
                  Criar item personalizado
                </button>}

                {itemBaseSelecionado?.custom && (
                  <section className="sheet-inventory-preview" aria-label="Item personalizado">
                    <div className="sheet-rule-fields sheet-item-skill-choices">
                      <label>Nome do item
                        <input type="text" value={itemBaseSelecionado.nome} maxLength={100}
                          onChange={event => setItemBaseSelecionado({ ...itemBaseSelecionado, nome: event.target.value })} />
                      </label>
                      <label>Categoria do item
                        <select value={itemBaseSelecionado.cat}
                          onChange={event => setItemBaseSelecionado({ ...itemBaseSelecionado, cat: Number(event.target.value) })}>
                          {categoryLabels.map((label, index) => <option key={label} value={index}>{label}</option>)}
                        </select>
                      </label>
                      <label>Espaços do item
                        <input type="number" min="0" step="1" value={itemBaseSelecionado.espacos}
                          onChange={event => setItemBaseSelecionado({ ...itemBaseSelecionado, espacos: event.target.value })} />
                      </label>
                      <label>Descrição do item
                        <textarea rows={3} maxLength={1000} value={itemBaseSelecionado.desc}
                          onChange={event => setItemBaseSelecionado({ ...itemBaseSelecionado, desc: event.target.value })} />
                      </label>
                    </div>
                    {!editingItem && <button type="button" style={styles.btnStep} onClick={resetInventoryDraft}>Cancelar criação</button>}
                  </section>
                )}

                {renderFavoriteWeaponControl()}
                {renderParanormalToolControl()}
                {itemDiscounts.map(discount => renderItemDiscountControl(discount.name))}
                {renderWorkWeaponControl()}
                {renderCrimeCompensaControl()}
                {inventoryOverLimit && <p role="status">A mochila está acima dos limites de requisição da patente.</p>}
                {effectivePreview && (
                  <section className="sheet-inventory-preview" aria-label="Item selecionado">
                    <h3>{effectivePreview.custom ? "Resumo do item" : effectivePreview.nome}
                      {effectivePreview.nome === "Kit de Perícia" && draftItemSkills.kitSkill && ` · ${draftItemSkills.kitSkill}`}
                    </h3>
                    <p>{[effectivePreview.elemento, itemCategoryAndSpace(effectivePreview)].filter(Boolean).join(" · ")}</p>
                    {itemCombatDetails(effectivePreview) && <p>{itemCombatDetails(effectivePreview)}</p>}
                    {coronhadaDamage(effectivePreview) && <p>Coronhada · {coronhadaDamage(effectivePreview)} de impacto · crítico ×2</p>}
                    {!effectivePreview.custom && effectivePreview.desc && <p>{effectivePreview.desc}</p>}
                    {draftKitSkill && (
                      <div className="sheet-rule-fields sheet-item-skill-choices">
                        {renderEquipmentSkillChoice(draftKitSkill, draftItemSkills,
                          (field, value) => setDraftItemSkills(previous => ({ ...previous, [field]: value })))}
                      </div>
                    )}
                    {canFavoritePreview && <label className="sheet-favorite-choice">
                      <input type="checkbox" checked={willFavoritePreview} onChange={event => setFavoriteOnAdd(event.target.checked)} />
                      Definir como favorita ao adicionar
                    </label>}
                    {canToolPreview && <label className="sheet-favorite-choice">
                      <input type="checkbox" checked={willToolPreview} onChange={event => setParanormalToolOnAdd(event.target.checked)} />
                      Aplicar Ferramentas Paranormais ao adicionar
                    </label>}
                    {discountPreviewOptions.map(({ name }) => <label className="sheet-favorite-choice" key={name}>
                      <input type="checkbox" checked={Boolean(itemDiscountsOnAdd[name])} onChange={event => {
                        const checked = event.target.checked;
                        setItemDiscountsOnAdd(previous => ({ ...previous, [name]: checked }));
                      }} />
                      Aplicar {name} ao adicionar
                    </label>)}
                    {canPreparePreview && <label className="sheet-favorite-choice">
                      <input type="checkbox" checked={preparingPreview} onChange={event => setPreparedOnAdd(event.target.checked)} />
                      Usar Preparado para Tudo ao adicionar · {3 * Number(effectivePreview.cat || 0)} PE
                    </label>}
                  </section>
                )}

                {modsDisponiveis.length > 0 && (
                  <div
                    style={{
                      border: "1px solid #2a2a2a",
                      borderRadius: "10px",
                      padding: "12px",
                      marginBottom: "15px",
                      background: "rgba(0,0,0,0.25)",
                    }}
                  >
                    <div
                      style={{
                        fontSize: "11px",
                        color: colors.brand,
                        marginBottom: "8px",
                        letterSpacing: "1px",
                      }}
                    >
                      MODIFICAÇÕES DISPONÍVEIS (CADA UMA +1 CATEGORIA)
                    </div>
                    <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                      {modsDisponiveis.map((mod) => {
                        const checked = modsSelecionadas.includes(mod);
                        return (
                          <label
                            key={mod}
                            style={{
                              border: `1px solid ${checked ? colors.brand : "#333"}`,
                              background: checked
                                ? "rgba(0,229,255,0.1)"
                                : "rgba(0,0,0,0.2)",
                              borderRadius: "999px",
                              padding: "6px 10px",
                              fontSize: "11px",
                              cursor: "pointer",
                              userSelect: "none",
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={event => selectItemUpgrade("mod", mod, event.target.checked)}
                              style={{ marginRight: "6px" }}
                            />
                            {mod}
                            <button
                              type="button"
                              aria-label={`Detalhes de ${mod}`}
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                openInfoModal(
                                  "mod",
                                  modsDisponiveis,
                                  modsDisponiveis.indexOf(mod)
                                );
                              }}
                              style={{
                                marginLeft: "8px",
                                background: "none",
                                border: `1px solid ${colors.brand}88`,
                                color: colors.brand,
                                borderRadius: "999px",
                                fontSize: "10px",
                                padding: "1px 6px",
                                cursor: "pointer",
                              }}
                            >
                              i
                            </button>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}
                {maldicoesDisponiveis.length > 0 && (
                  <div
                    style={{
                      border: "1px solid #3a233f",
                      borderRadius: "10px",
                      padding: "12px",
                      marginBottom: "15px",
                      background: "rgba(54,20,66,0.2)",
                    }}
                  >
                    <div
                      style={{
                        fontSize: "11px",
                        color: "#d593ff",
                        marginBottom: "8px",
                        letterSpacing: "1px",
                      }}
                    >
                      MALDIÇÕES (1ª +II, DEMAIS +I)
                    </div>
                    {!canUseCursedItems && (
                      <div
                        style={{
                          fontSize: "11px",
                          color: "#ff9aa2",
                          marginBottom: "8px",
                        }}
                      >
                        Itens amaldiçoados só são liberados para Agente
                        Especial, Oficial de Operações e Agente de Elite.
                      </div>
                    )}
                    {canUseCursedItems && (
                      <div
                        style={{
                          fontSize: "11px",
                          color: "#c9b4d6",
                          marginBottom: "8px",
                          lineHeight: 1.4,
                          whiteSpace: "pre-line",
                        }}
                      >
                        {"Regra: 1ª maldição aumenta categoria em +II, demais em +I.\nNão é permitido combinar elementos opressores.\nCusto de Sanidade: Conhecimento (falhas em Intelecto), Energia (Agilidade), Morte (Presença), Sangue (Força/Vigor): -2 SAN por maldição do elemento."}
                      </div>
                    )}
                    <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                      {maldicoesDisponiveis.map((curse) => {
                        const checked = maldicoesSelecionadas.includes(curse);
                        const element = CURSE_ELEMENT[curse];
                        return (
                          <label
                            key={curse}
                            style={{
                              border: `1px solid ${checked ? "#d593ff" : "#4a3554"}`,
                              background: checked
                                ? "rgba(213,147,255,0.15)"
                                : "rgba(0,0,0,0.2)",
                              borderRadius: "999px",
                              padding: "6px 10px",
                              fontSize: "11px",
                              cursor: "pointer",
                              userSelect: "none",
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              disabled={!canUseCursedItems && !checked}
                              onChange={event => selectItemUpgrade("curse", curse, event.target.checked)}
                              style={{ marginRight: "6px" }}
                            />
                            {curse}
                            <button
                              type="button"
                              aria-label={`Detalhes de ${curse}`}
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                openInfoModal(
                                  "curse",
                                  maldicoesDisponiveis,
                                  maldicoesDisponiveis.indexOf(curse)
                                );
                              }}
                              style={{
                                marginLeft: "8px",
                                background: "none",
                                border: "1px solid #d593ff88",
                                color: "#d593ff",
                                borderRadius: "999px",
                                fontSize: "10px",
                                padding: "1px 6px",
                                cursor: "pointer",
                              }}
                            >
                              i
                            </button>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}

                {canChooseAmmoCaliber(previewItem) && (
                  <label className="sheet-favorite-choice">
                    <input type="checkbox" checked={draftHeavyCaliber} onChange={event => setDraftHeavyCaliber(event.target.checked)} />
                    Munição de calibre grosso
                  </label>
                )}

                {otherDraftSkillFields.length > 0 && (
                  <div className="sheet-rule-fields sheet-item-skill-choices">
                    {otherDraftSkillFields.map(choice => renderEquipmentSkillChoice(choice, draftItemSkills,
                      (field, value) => setDraftItemSkills(previous => ({ ...previous, [field]: value }))))}
                    {canEquipDraft && <small>O item será equipado ao adicionar e o bônus entra em Perícias.</small>}
                    {draftSkillBonus && !canEquipDraft && <small>O bônus entra em Perícias quando o item estiver equipado.</small>}
                  </div>
                )}

                {(maldicoesSelecionadas.includes("Conjuração") || Boolean(sealRitualCircle(previewItem))) && (
                  <div className="sheet-rule-fields">
                    <label>{sealRitualCircle(previewItem) ? "Ritual do selo" : "Ritual de Conjuração"}
                      <select value={itemRitual} onChange={event => {
                        setItemRitual(event.target.value);
                        setItemRitualElement("");
                      }} style={styles.selectField}>
                        <option value="">Selecione um ritual de {sealRitualCircle(previewItem) || 1}º círculo</option>
                        {rituaisCatalog.filter(ritual => ritual.circulo === (sealRitualCircle(previewItem) || 1)).map(ritual =>
                          <option key={ritual.nome} value={ritual.nome}>{ritual.nome}</option>)}
                      </select>
                    </label>
                    {itemRitual && ritualChoosesElement(ritualsByName.get(itemRitual)) && (
                      <label>Elemento gravado no item
                        <select value={itemRitualElement} onChange={event => setItemRitualElement(event.target.value)}>
                          <option value="">Selecione um elemento</option>
                          {AFFINITY_ELEMENTS.map(element => <option key={element}>{element}</option>)}
                        </select>
                      </label>
                    )}
                  </div>
                )}

                {!editingItem && <label>Origem do item{" "}
                  <select style={styles.selectField} value={preparingPreview ? "ordem" : itemAcquisition} disabled={preparingPreview}
                    onChange={event => setItemAcquisition(event.target.value)}>
                    <option value="ordem">Requisição da Ordem</option>
                    <option value="campo">Achado ou autorizado pelo mestre</option>
                  </select>
                </label>}
                {elementalInventoryItems.has(previewItem?.nome) && <label className="sheet-ritual-element">
                  {isRitualComponent(previewItem) ? "Elemento do componente ritualístico" : "Elemento do item"}
                  <select value={componentElementDraft} style={styles.selectField} onChange={event => setComponentElementDraft(event.target.value)}>
                    <option value="">Escolha um elemento</option>
                    {AFFINITY_ELEMENTS.map(element => <option key={element}>{element}</option>)}
                  </select>
                </label>}
                {inventoryDraftError && <p role="status">{inventoryDraftError}</p>}
                <button
                  disabled={!previewItem || Boolean(inventoryDraftError) || (preparingPreview && (ritualCastPending || missionCombat.busy))}
                  onClick={saveInventoryDraft}
                  style={{
                    ...styles.btnStep,
                    width: "100%",
                    background: "rgba(0, 229, 255, 0.1)",
                    borderColor: colors.brand,
                    color: colors.brand,
                    fontWeight: "bold",
                    padding: "12px",
                    opacity: itemBaseSelecionado ? 1 : 0.5,
                    cursor: itemBaseSelecionado ? "pointer" : "not-allowed",
                  }}
                >
                  {editingItem ? (editingItem.custom ? "Salvar item" : "Salvar melhorias") : "+ ADICIONAR À MOCHILA"}
                </button>
              </div>
              </>}

              {/* 👇 LISTA DE ITENS COM DETALHES 👇 */}
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "12px",
                }}
              >
                {actionTab === "armas" ? (!displayedItems.length && <p>Nenhuma arma na mochila.</p>) : inventario.length === 0 && (
                  <div
                    style={{
                      textAlign: "center",
                      color: "#666",
                      padding: "30px",
                      border: "1px dashed #333",
                      borderRadius: "10px",
                    }}
                  >
                    A mochila está vazia. Solicite equipamentos para a Ordem.
                  </div>
                )}
                {displayedItems.map((entry) => {
                  const linkedAmmo = entry.ammoId ? inventario.find(ammo =>
                    String(ammo.id) === String(entry.ammoId) && ammoFitsWeapon(entry, ammo)) : undefined;
                  const item = applyAmmoEffects(entry, linkedAmmo);
                  const itemEffects = activeRitualEffects.filter(({ row, rule }) => rule.target === "item" &&
                    row.choice.split("|")[0] === `item:${item.id}`);
                  const atroz = itemEffects.find(({ rule }) => rule.attack)?.rule;
                  const itemCrit = parseCrit(item.critico);
                  const shownCrit = atroz && itemCrit.margin ? formatCrit({
                    margin: itemCrit.margin - atroz.margin, mult: itemCrit.mult + atroz.multiplier,
                  }, item.critico) : item.critico;
                  const ritualDamage = activeRitualEffects.filter(({ row, rule }) => rule.damageDice &&
                    [item.id, linkedAmmo?.id].some(id => row.choice.split("|")[0] === `item:${id}`));
                  const linkedWeapon = inventario.find(weapon => String(weapon.ammoId) === String(item.id) && ammoFitsWeapon(weapon, item));
                  const description = inventoryItemDescription(item, itemsByName.get(item.nome));
                  return (
                  <article
                    aria-label={item.nome}
                    key={item.id}
                    style={{
                      ...styles.summaryCard,
                      borderLeft: `4px solid ${
                        item.cat > 0 ? colors.pe : "#444"
                      }`,
                      display: "flex",
                      flexDirection: "column",
                      gap: "8px",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "flex-start",
                      }}
                    >
                      <strong
                        style={{
                          color: "#fff",
                          fontSize: "15px",
                          letterSpacing: "1px",
                        }}
                      >
                        {item.nome.toUpperCase()}
                        {item.nome === "Kit de Perícia" && KIT_SKILLS.includes(item.kitSkill) && ` · ${item.kitSkill.toUpperCase()}`}
                        {favoriteDiscount > 0 && String(item.id) === favoriteWeaponId && favoriteWeaponNames.has(item.nome) && (
                          <small className="sheet-favorite-tag">A Favorita</small>
                        )}
                        {discountedTool && String(item.id) === paranormalToolItemId && (
                          <small className="sheet-favorite-tag">Ferramentas Paranormais</small>
                        )}
                        {discountsFor(item).map(name => <small className="sheet-favorite-tag" key={name}>{name}</small>)}
                        {item.workWeapon && <small className="sheet-favorite-tag">Ferramenta de Trabalho · Ataque +1</small>}
                        {origin === "Criminoso" && String(item.id) === crimeCompensaItemId &&
                          <small className="sheet-favorite-tag">O Crime Compensa</small>}
                        {item.elemento && item.nome !== "Emissor de Pulsos Paranormais" && <small style={{ display: "block", color: "#aaa" }}>{item.elemento}</small>}
                        {item.acquisition === "campo" && <small style={{ display: "block", color: "#aaa" }}>Achado ou autorizado pelo mestre</small>}
                      </strong>
                      <div
                        style={{
                          display: "flex",
                          gap: "10px",
                          alignItems: "center",
                        }}
                      >
                        <span style={{ fontSize: "11px", color: "#aaa" }}>
                          CAT{" "}
                          {categoryLabels[item.cat] ?? item.cat}
                        </span>
                        <span
                          style={{
                            fontSize: "11px",
                            color: "#aaa",
                            background: "#111",
                            padding: "2px 6px",
                            borderRadius: "4px",
                          }}
                        >
                          {item.espacos} ESPAÇO{item.espacos !== 1 ? "S" : ""}
                        </span>
              {!session && <>
                        <button
                          onClick={() => {
                            setInventario(previous => removeInvalidAmmoLinks(previous.filter(existing => existing.id !== item.id)));
                            if (String(item.id) === favoriteWeaponId) setFavoriteWeaponId("");
                            if (String(item.id) === paranormalToolItemId) setParanormalToolItemId("");
                            if (item.id === editingItemId) resetInventoryDraft();
                          }}
                          style={{
                            background: "none",
                            border: "none",
                            color: colors.pv,
                            cursor: "pointer",
                            fontSize: "14px",
                          }}
                          title="Descartar Item"
                        >
                          ✖
                        </button>
              </>}
                      </div>
                    </div>
                    {renderItemRitual(item, enemies)}
                    {item.actionBinding && <small>{item.actionBinding}</small>}
                    {!item.custom && item.nome==="Peitoral da Segunda Chance" && <button type="button" style={styles.btnStep}
                      disabled={!!health.discharge} onClick={()=>setInventario(list=>list.map(entry=>entry.id===item.id ? {...entry,equipped:!entry.equipped} : entry))}>
                      {item.equipped?"Retirar peitoral":"Vestir peitoral"} · 5 PE automáticos ao cair a 0 PV
                    </button>}
                    {!item.custom && renderActionChoices(item.nome, inventoryActionChoices[item.nome], enemies, item)}
              {!session && <>
                    {elementalInventoryItems.has(item.nome) && (!isRitualComponent(item) || !AFFINITY_ELEMENTS.includes(item.elemento)) && (
                      <button type="button" style={styles.btnStep} onClick={() => editItemUpgrades(item.id)}>Definir elemento</button>
                    )}
                    {item.custom && (
                      <button type="button" className="sheet-edit-upgrades" style={styles.btnStep}
                        aria-label={`Editar item ${item.nome}`} onClick={() => editItemUpgrades(item.id)}>
                        Editar item
                      </button>
                    )}
                    {canEditItemUpgrades(item) && (
                      <button type="button" className="sheet-edit-upgrades" style={styles.btnStep}
                        aria-label={`Editar melhorias de ${item.nome}`} onClick={() => editItemUpgrades(item.id)}>
                        Editar melhorias
                      </button>
                    )}
              </>}
                    {(item.heavyCaliber || linkedWeapon) && (
                      <small>{[item.heavyCaliber && "Calibre grosso", linkedWeapon && `Vinculada a ${linkedWeapon.nome}`].filter(Boolean).join(" · ")}</small>
                    )}
                    {renderAmmoControl(item, linkedAmmo)}
                    {Array.isArray(item.modificacoes) &&
                      item.modificacoes.length > 0 && (
                        <div
                          style={{
                            display: "flex",
                            gap: "6px",
                            flexWrap: "wrap",
                            marginTop: "8px",
                          }}
                        >
                          {item.modificacoes.map((mod) => (
                            <span
                              key={`${item.id}-mod-${mod}`}
                              style={{
                                fontSize: "10px",
                                border: `1px solid ${colors.brand}66`,
                                color: colors.brand,
                                borderRadius: "999px",
                                padding: "2px 8px",
                                background: "rgba(0,229,255,0.08)",
                              }}
                            >
                              MOD: {mod}
                            </span>
                          ))}
                        </div>
                      )}
                    {Array.isArray(item.maldicoes) &&
                      item.maldicoes.length > 0 && (
                        <div
                          style={{
                            display: "flex",
                            gap: "6px",
                            flexWrap: "wrap",
                            marginTop: "6px",
                          }}
                        >
                          {item.maldicoes.map((curse) => {
                            const element = CURSE_ELEMENT[curse];
                            const elementColor = ELEMENT_COLORS[element] || "#d593ff";
                            return (
                              <span
                                key={`${item.id}-curse-${curse}`}
                                style={{
                                  fontSize: "10px",
                                  border: `1px solid ${elementColor}99`,
                                  color: elementColor,
                                  borderRadius: "999px",
                                  padding: "2px 8px",
                                  background: "rgba(255,255,255,0.03)",
                                }}
                              >
                                MALDIÇÃO: {curse}
                                {element ? ` (${element})` : ""}
                              </span>
                            );
                          })}
                        </div>
                      )}

                    {item.equipped && item.maldicoes?.includes("Regenerativa") && renderActionChoices("Regenerativa",abilityChoices.Regenerativa,enemies,item)}
                    {renderEquipmentControl(item, session)}
                    {itemEffects.map(({ row, rule }) =>
                      <p key={row.log_id}><strong>{row.ritual}</strong> · {rule.summary}</p>)}
                    {item.grupo === "Armas Corpo a Corpo" && ritualBuffs.melee > 0 &&
                      <p>Rituais ativos · +{ritualBuffs.melee} no ataque e no dano corpo a corpo.</p>}
                    {item.grupo === "Armas Corpo a Corpo" && activeRitualEffects.some(({ rule }) => rule.meleeExtra) &&
                      <p>Descarnar · +4d8 de Sangue e hemorragia.</p>}
                    {coronhadaDamage(item) && (
                      <details className="sheet-weapon-attack">
                        <summary>Coronhada</summary>
                        <p>Corpo a corpo · Luta (Força) · {coronhadaDamage(item)} + FOR de impacto · crítico ×2</p>
                      </details>
                    )}
                    {/* Exibe o Painel de Detalhes de Combate/Uso se a arma/item tiver informações preenchidas */}
                    {(item.dano ||
                      item.critico ||
                      item.alcance ||
                      description) && (
                      <div
                        style={{
                          background: "rgba(0,0,0,0.3)",
                          padding: "10px",
                          borderRadius: "6px",
                        }}
                      >
                        {(item.dano || item.critico || item.alcance) && (
                          <div
                            style={{
                              display: "flex",
                              gap: "15px",
                              flexWrap: "wrap",
                              marginBottom: description ? "8px" : "0",
                              fontSize: "12px",
                            }}
                          >
                            {item.dano && (
                              <span style={{ color: colors.pv }}>
                                ⚔️ <strong>DANO:</strong> {item.dano}
                                {ritualDamage.map(({ row, rule }) => <span key={row.log_id}> + {rule.damageDice} de {rule.element}</span>)}
                              </span>
                            )}
                            {item.critico && (
                              <span style={{ color: "#ffd166" }}>
                                🎯 <strong>CRÍTICO:</strong> {shownCrit}
                              </span>
                            )}
                            {item.alcance && (
                              <span style={{ color: "#00e5ff" }}>
                                📍 <strong>ALCANCE/TIPO:</strong> {item.alcance}
                              </span>
                            )}
                          </div>
                        )}
                        {description && (
                          <div
                            style={{
                              fontSize: "11px",
                              color: "#aaa",
                              lineHeight: 1.5,
                              whiteSpace: "pre-line",
                              borderTop:
                                item.dano || item.critico
                                  ? "1px dashed #333"
                                  : "none",
                              paddingTop:
                                item.dano || item.critico ? "6px" : "0",
                            }}
                          >
                            {description}
                          </div>
                        )}
                      </div>
                    )}
                  </article>
                  );
                })}
              </div>
            </div>
          </div>
        )}
    </fieldset>;
  }

  function renderMissionBestiary() {
    return (
          <div style={styles.container}>
            <div style={styles.statusBox}>
              <h2 style={styles.sectionTitle}>BESTIÁRIO DA MISSÃO</h2>
              {missionBestiary.error && <p role="alert">{missionBestiary.error}</p>}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: isMobile ? "1fr" : "minmax(260px, 0.9fr) 1.4fr",
                  gap: "16px",
                }}
              >
                <div style={{ display: "grid", gap: "10px", alignContent: "start" }}>
                  <select
                    value={selectedBestiary?.id || ""}
                    onChange={(e) => setSelectedBestiaryId(e.target.value)}
                    style={styles.selectField}
                  >
                    {bestiaryEntries.map((monster) => (
                      <option key={monster.id} value={monster.id}>
                        VD {monster.vd || "?"} - {monster.name}
                      </option>
                    ))}
                  </select>
                  <p>Coloque a ameaça na mesa virtual para entrar no combate.</p>
                  {selectedBestiary?.custom && <button type="button" style={styles.btnStep} onClick={() => editCustomMonster(selectedBestiary)}>
                    Editar ficha customizada</button>}
                  {selectedBestiary?.custom && (
                    <button
                      onClick={() => removeCustomMonster(selectedBestiary.id)}
                      style={{
                        ...styles.btnStep,
                        width: "100%",
                        borderColor: colors.pv,
                        color: colors.pv,
                        padding: "10px",
                      }}
                    >
                      Remover monstro customizado
                    </button>
                  )}

                  <div
                    style={{
                      ...styles.summaryCard,
                      borderColor: `${colors.brand}33`,
                    }}
                  >
                    <div style={{ color: colors.brand, fontSize: "12px", marginBottom: "8px" }}>
                      AMEACAS CADASTRADAS
                    </div>
                    <div style={{ color: "#d1d5db", fontSize: "12px", lineHeight: 1.6 }}>
                      {missionBestiary.entries.length} fichas desta missão
                      <br />
                      {customBestiary.length} customizadas nesta missão e navegador
                    </div>
                  </div>
                </div>

                {selectedBestiary && (
                  <div style={styles.summaryCard}>
                    <BestiaryArtwork key={`${selectedMission}:${selectedBestiary.code}`} missionId={selectedMission} code={selectedBestiary.code}/>
                    <MonsterSheet monster={selectedBestiary} />
                  </div>
                )}
              </div>
            </div>

            <div style={styles.statusBox}>
              <h2 style={styles.sectionTitle}>{monsterDraft.id ? "EDITAR AMEAÇA" : "ADICIONAR AMEAÇA"}</h2>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: isMobile ? "1fr" : "repeat(2, 1fr)",
                  gap: "10px",
                }}
              >
                <input
                  value={monsterDraft.name}
                  onChange={(e) => updateMonsterDraft("name", e.target.value)}
                  placeholder="Nome"
                  style={styles.selectField}
                />
                <input
                  value={monsterDraft.vd}
                  onChange={(e) => updateMonsterDraft("vd", e.target.value)}
                  placeholder="VD"
                  style={styles.selectField}
                />
                <input
                  value={monsterDraft.type}
                  onChange={(e) => updateMonsterDraft("type", e.target.value)}
                  placeholder="Tipo / papel"
                  style={styles.selectField}
                />
                <input
                  value={monsterDraft.defense}
                  onChange={(e) => updateMonsterDraft("defense", e.target.value)}
                  placeholder="Defesa"
                  style={styles.selectField}
                />
                <input
                  value={monsterDraft.hp}
                  onChange={(e) => updateMonsterDraft("hp", e.target.value)}
                  placeholder="PV"
                  style={styles.selectField}
                />
                <input
                  value={monsterDraft.senses}
                  onChange={(e) => updateMonsterDraft("senses", e.target.value)}
                  placeholder="Sentidos"
                  style={styles.selectField}
                />
                <input
                  value={monsterDraft.resistances}
                  onChange={(e) => updateMonsterDraft("resistances", e.target.value)}
                  placeholder="Resistencias"
                  style={styles.selectField}
                />
                <input
                  value={monsterDraft.vulnerabilities}
                  onChange={(e) => updateMonsterDraft("vulnerabilities", e.target.value)}
                  placeholder="Vulnerabilidades"
                  style={styles.selectField}
                />
                {monsterAttributes.map(attribute => <label key={attribute}>{attribute}
                  <input style={styles.selectField} type="number" min="0" step="1" value={monsterDraft.attributes[attribute] ?? ""}
                    onChange={event => updateMonsterDraft("attributes", { ...monsterDraft.attributes, [attribute]: event.target.value })} />
                </label>)}
                {monsterFields.map(([field, label]) => <label key={field}>{label}
                  <input style={styles.selectField} value={monsterDraft[field]} onChange={event => updateMonsterDraft(field, event.target.value)} />
                </label>)}
                <textarea
                  value={monsterDraft.traitsText}
                  onChange={(e) => updateMonsterDraft("traitsText", e.target.value)}
                  placeholder="Traços, um por linha"
                  rows={5}
                  style={{ ...styles.selectField, resize: "vertical" }}
                />
                <textarea
                  value={monsterDraft.actionsText}
                  onChange={(e) => updateMonsterDraft("actionsText", e.target.value)}
                  placeholder={"Habilidades, uma por linha\nEx: Garra: Teste 3d20+10 | Dano 2d8"}
                  rows={5}
                  style={{ ...styles.selectField, resize: "vertical" }}
                />
              </div>
              <button
                onClick={saveCustomMonster}
                style={{
                  ...styles.btnStep,
                  marginTop: "12px",
                  width: "100%",
                  padding: "12px",
                  borderColor: colors.brand,
                  color: colors.brand,
                }}
              >
                Salvar monstro no bestiario
              </button>
            </div>
          </div>
    );
  }

  if (inMasterWorkspace) {
    const leave = () => {
      setMasterWorkspace(false);
      setPreMissionReady(false);
      setHomeSection("campaigns");
      setActiveTab("status");
    };
    const showMap = masterTab === "table";
    const tabs = [["characters", "Personagens"], ["materials", "Documentos"], ["bestiary", "Bestiário"], ["table", "Mesa virtual"]];
    return <section className={`master-workspace${showMap ? " is-map" : ""}`} aria-label="Área do mestre">
      <header className="master-nav">
        {!showMap && <button type="button" className="master-button" onClick={leave}>Voltar à campanha</button>}
        <strong>{selectedCampaign.name}</strong>
        <nav aria-label="Abas do mestre">
          {tabs.map(([id, label]) => <button type="button" className="master-button" key={id}
            aria-current={id === masterTab ? "page" : undefined} onClick={() => setMasterTab(id)}>{label}</button>)}
        </nav>
      </header>
      {showMap ? <main className="master-map">
        <React.Suspense fallback={<p role="status">Abrindo a mesa virtual…</p>}>
          <VirtualTabletop key={selectedMission} missionId={selectedMission} missionName={selectedCampaign.name}
            contentPack={contentPack} userId={user.id} manager character={null}
            combat={missionCombat} combatTurnsEnabled={combatTurnsEnabled}
            bestiaryEntries={bestiaryEntries} onLogMonsterAction={sendMonsterActionToLog}
            onFinishCurrentTurn={finishCurrentTurn} onAdvanceRound={avancarRodada} onEndCombat={endCombat}
            renderCombatDirection={renderCombatDirection} workspace exitLabel="Voltar à campanha" onExitWorkspace={leave} />
        </React.Suspense>
      </main> : <main>
        {masterTab === "characters" && <>
          <CampaignInvites key={selectedMission} missionId={selectedMission} />
          <MasterCharacters key={selectedMission} missionId={selectedMission}
          contentPack={contentPack} chromeScene={chromeScene}
          ritualScene={missionCombat.state?.reset_at} round={rodadaAtual} recentLogId={missionCombat.logs[0]?.id}
          combatScene={usesCombatTurns && turnOrder.length > 0 ? chromeScene : ""}
          ownTurn={usesCombatTurns ? (currentActor && !turnDoneBy.includes(currentActor) ? currentActor : "") : undefined} />
        </>}
        {masterTab === "materials" && <div className="master-content"><MissionLibrary key={selectedMission} missionId={selectedMission}
          missionName={selectedCampaign.name} manager contentPack={contentPack} /></div>}
        {masterTab === "bestiary" && <div className="master-content">{renderMissionBestiary()}</div>}
      </main>}
    </section>;
  }

  const workspacePanels = {
    status: "Ficha",
    classe: "Arquétipo e Rituais",
    pericias: "Perícias",
    inventario: "Inventário",
    materiais: "Documentos",
    ...(isDM ? { bestiario: "Bestiário" } : {}),
  };
  const isArchetypeTab = activeTab === "classe" || activeTab === "poderes";
  const workspaceTab = tabletopMode ? tabletopPanel : isMobile && isArchetypeTab ? "classe" : activeTab;
  const showArchetypeSwitcher = workspaceTab === "classe" && (isMobile || tabletopMode);
  const WorkspacePanel = tabletopMode ? TabletopCombatDialog : React.Fragment;

  return (
    <div className={`with-sync campaign-background${tabletopMode ? " asa-tabletop-active" : ""}`} style={styles.body}>
      {attempt && attempt.key===castKey && <dialog aria-labelledby="cast-confirm-title" ref={node=>{if(node&&!node.open){if(node.showModal)node.showModal();else node.open=true}}} onCancel={()=>setAttempt(null)}
        style={{background:"#101520",color:"#eefaff",border:"1px solid #56819b",borderRadius:12,padding:20,maxWidth:"min(420px,90vw)"}}>
        <strong id="cast-confirm-title">{attempt.name} · {attempt.element==="Medo"?"Custo de Medo":"Ocultismo DT "+(20+attempt.cost)}</strong>
        <div style={{display:"grid",gap:10,marginTop:14}}>
        <button type="button" style={styles.btnStep} onClick={()=>decideCast("success")}>{attempt.element==="Medo"?"Confirmar conjuração com perda de SAN":"Sucesso · conjurar"}</button>
        {attempt.element!=="Medo"&&<>
        <button type="button" style={styles.btnStep} onClick={()=>decideCast("failure")}>Falha por até 4 · −{attempt.cost} SAN</button>
        <button type="button" style={styles.btnStep} onClick={()=>decideCast("extreme")}>Falha extrema · −{attempt.cost} SAN e −1 SAN permanente</button>
        {findRitualComponent(attempt.element)&&<button type="button" style={styles.btnStep} onClick={()=>decideCast("burn")}>Queimar componente de {attempt.element} · conjurar</button>}
        </>}
        <button type="button" style={styles.btnStep} onClick={()=>setAttempt(null)}>Cancelar</button>
        </div>
      </dialog>}
      {!tabletopMode && <>
      <button
        onClick={signOut}
        style={{
          position: "fixed",
          top: isMobile ? "10px" : "20px",
          right: isMobile ? "10px" : "20px",
          zIndex: 9999,
          background: "#ff1744",
          color: "#fff",
          border: "none",
          padding: isMobile ? "8px 12px" : "10px 14px",
          borderRadius: "8px",
          cursor: "pointer",
          fontFamily: "inherit",
          fontWeight: "bold",
          fontSize: isMobile ? "12px" : "14px",
          boxShadow: "0 0 10px rgba(255, 23, 68, 0.4)",
        }}
      >
        Sair
      </button>
      <button
        onClick={() => setPreMissionReady(false)}
        style={{
          position: "fixed",
          top: isMobile ? "10px" : "20px",
          right: isMobile ? "164px" : "208px",
          zIndex: 9999,
          background: "#10131a",
          color: "#d1d5db",
          border: "1px solid #3a3f4b",
          padding: isMobile ? "8px 10px" : "10px 12px",
          borderRadius: "8px",
          cursor: "pointer",
          fontFamily: "inherit",
          fontWeight: "bold",
          fontSize: isMobile ? "11px" : "13px",
        }}
      >
        Menu principal
      </button>
      <button
        onClick={restartCharacterSetup}
        style={{
          position: "fixed",
          top: isMobile ? "10px" : "20px",
          right: isMobile ? "90px" : "96px",
          zIndex: 9999,
          background: "#1a1b22",
          color: colors.brand,
          border: `1px solid ${colors.brand}66`,
          padding: isMobile ? "8px 10px" : "10px 12px",
          borderRadius: "8px",
          cursor: "pointer",
          fontFamily: "inherit",
          fontWeight: "bold",
          fontSize: isMobile ? "12px" : "14px",
        }}
      >
        Recomeçar
      </button>
      </>}
      {/* 👇 ANIMAÇÃO DE RITUAIS 👇 */}
      <style>
        {`
          @keyframes ritualCast {
            0% { opacity: 0; filter: contrast(1); }
            15% { opacity: 1; filter: contrast(1.3); }
            100% { opacity: 0; filter: contrast(1); }
          }
        `}
      </style>

      {efeitoRitual && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            width: "100vw",
            height: "100vh",
            pointerEvents: "none", // 👈 MUITO IMPORTANTE: permite clicar "através" do efeito
            zIndex: 10000,
            background:
              efeitoRitual === "Sangue"
                ? "radial-gradient(circle, transparent 30%, rgba(255, 23, 68, 0.45) 100%)"
                : efeitoRitual === "Morte"
                ? "radial-gradient(circle, transparent 30%, rgba(10, 10, 15, 0.9) 100%)"
                : efeitoRitual === "Conhecimento"
                ? "radial-gradient(circle, transparent 30%, rgba(255, 209, 102, 0.45) 100%)"
                : efeitoRitual === "Energia"
                ? "radial-gradient(circle, transparent 30%, rgba(0, 229, 255, 0.45) 100%)"
                : "radial-gradient(circle, transparent 30%, rgba(255, 255, 255, 0.6) 100%)", // Medo
            boxShadow: `inset 0 0 150px ${
              efeitoRitual === "Sangue"
                ? "#ff1744"
                : efeitoRitual === "Morte"
                ? "#000000"
                : efeitoRitual === "Conhecimento"
                ? "#ffd166"
                : efeitoRitual === "Energia"
                ? "#00e5ff"
                : "#ffffff"
            }`,
            animation: "ritualCast 1.5s ease-out forwards",
          }}
        />
      )}
      {/* 👆 FIM DA ANIMAÇÃO 👆 */}
      {powerPicker && (
        <ChoiceLibrary
          title={powerPicker.expansion ? "Poderes de outras classes" : powerPicker.paranormal ? "Biblioteca de poderes paranormais" : powerPicker.slot === "versatility" ? "Biblioteca de Versatilidade" : "Biblioteca de poderes da classe"}
          options={powerOptions(powerPicker)}
          filters={powerPicker.slot === "versatility" && !powerPicker.paranormal && !powerPicker.expansion ? [
            { id: "", label: "Todas" }, { id: "trail", label: "Outras trilhas" }, { id: "class", label: "Poderes de classe" },
          ] : []}
          onSelect={choosePower}
          onClose={() => setPowerPicker(null)}
          onBack={powerPicker.paranormal ? () => setPowerPicker({ ...powerPicker, paranormal: false }) : undefined}
          onRemove={!powerPicker.paranormal && (powerPicker.expansion ? powerDetails[powerPicker.slot]?.expandedPower
            : powerPicker.slot === "versatility" ? versatility : selectedPowers[powerPicker.slot]) ? () => {
            if (powerPicker.expansion) updatePowerDetails(powerPicker.slot, {});
            else if (powerPicker.slot === "versatility") {
              setVersatility(null);
              updatePowerDetails("versatility", {});
            } else updatePowerChoice(powerPicker.slot, "");
            setPowerPicker(null);
          } : undefined}
          overlayStyle={styles.popupOverlay}
          panelStyle={styles.popupBox}
        />
      )}
      {itemLibraryOpen && (
        <ChoiceLibrary
          title="Biblioteca de itens"
          dialogName="item-library"
          searchLabel="Buscar por nome, grupo ou categoria"
          emptyMessage="Nenhum item encontrado."
          filters={itemLibraryFilters}
          categories={categoryLabels}
          options={itemLibraryOptions}
          onSelect={option => {
            resetInventoryDraft();
            setItemBaseSelecionado(option.item);
            setItemLibraryOpen(false);
          }}
          onClose={() => setItemLibraryOpen(false)}
          overlayStyle={styles.popupOverlay}
          panelStyle={isMobile ? { ...styles.popupBox, padding: "14px" } : styles.popupBox}
        />
      )}
      {nexPopup && (
        <div style={styles.popupOverlay}>
          <div role="dialog" aria-modal="true" aria-label="Progressão de NEX" data-asa-dialog="nex" tabIndex={-1} style={styles.popupBox}>
            <h3
              style={{
                marginTop: 0,
                color: colors.brand,
                letterSpacing: "2px",
              }}
            >
              NEX {nexPopup.to}% DESBLOQUEADO
            </h3>
            <p
              style={{
                color: "#8fb7c4",
                fontSize: "12px",
                marginBottom: "18px",
              }}
            >
              Novos acessos liberados na progressão.
            </p>
            {nexPopup.unlocks.map((item, i) => (
              <div key={`${item.nome}-${i}`} style={styles.popupItem}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: "10px",
                    marginBottom: "6px",
                  }}
                >
                  <strong style={{ color: "#fff" }}>{item.nome}</strong>
                  <span
                    style={{
                      fontSize: "10px",
                      color: colors.pe,
                      background: "rgba(197, 160, 0, 0.1)",
                      padding: "2px 6px",
                      borderRadius: "4px",
                      whiteSpace: "nowrap",
                    }}
                  >
                    NEX {item.nex}%
                  </span>
                </div>
                <p
                  style={{
                    margin: 0,
                    color: "#aaa",
                    fontSize: "12px",
                    lineHeight: 1.5,
                  }}
                >
                  {item.desc}
                </p>
              </div>
            ))}
            <button
              onClick={() => setNexPopup(null)}
              style={{
                ...styles.btnStep,
                marginTop: "10px",
                padding: "10px 14px",
                borderColor: colors.brand,
                color: colors.brand,
                width: "100%",
              }}
            >
              Fechar
            </button>
          </div>
        </div>
      )}

      {/* 👇 MODAL DA BIBLIOTECA DE RITUAIS (EM TELA CHEIA) 👇 */}
      {isRitualModalOpen && (
        <div
          style={{
            ...styles.popupOverlay,
            width: "100vw",
            height: "100vh",
            top: 0,
            left: 0,
          }}
          onClick={() => setIsRitualModalOpen(false)}
        >
          <div role="dialog" aria-modal="true" aria-label="Biblioteca arcana" data-asa-dialog="ritual" tabIndex={-1}
            style={{
              ...styles.popupBox,
              width: "100%",
              maxWidth: "850px",
              maxHeight: "85vh",
              display: "flex",
              flexDirection: "column",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* CABEÇALHO DO MODAL */}
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "20px",
                borderBottom: `1px solid ${colors.brand}44`,
                paddingBottom: "15px",
              }}
            >
              <h2
                style={{
                  color: colors.brand,
                  margin: 0,
                  letterSpacing: "2px",
                  fontSize: "18px",
                }}
              >
                BIBLIOTECA ARCANA
              </h2>
              <button
                onClick={() => setIsRitualModalOpen(false)}
                style={{
                  ...styles.btnStep,
                  borderColor: colors.pv,
                  color: colors.pv,
                }}
              >
                FECHAR ✖
              </button>
            </div>

            {/* FILTROS */}
            <label className="choice-library-search">Buscar ritual por nome
              <input type="search" value={ritualSearch} onChange={event => setRitualSearch(event.target.value)} />
            </label>
            <div style={{ display: "flex", gap: "10px", marginBottom: "20px" }}>
              <select
                value={filtroElemento}
                onChange={(e) => setFiltroElemento(e.target.value)}
                style={styles.selectField}
              >
                <option value="Todos">Todos os Elementos</option>
                <option value="Conhecimento">Conhecimento</option>
                <option value="Energia">Energia</option>
                <option value="Medo">Medo</option>
                <option value="Morte">Morte</option>
                <option value="Sangue">Sangue</option>
              </select>

              <select
                value={filtroCirculo}
                onChange={(e) => setFiltroCirculo(e.target.value)}
                style={styles.selectField}
              >
                <option value="Todos">Todos os Círculos</option>
                <option value="1">1º Círculo</option>
                <option value="2">2º Círculo</option>
                <option value="3">3º Círculo</option>
                <option value="4">4º Círculo</option>
              </select>
            </div>

            {/* GRID DE RITUAIS FILTRADOS */}
            <div
              style={{
                ...styles.tabGrid,
                overflowY: "auto",
                paddingRight: "10px",
                flex: 1,
              }}
            >
              {filteredRitualLibrary.map((r) => {
                  const learningError = ritualLearningError([...currentRitualCircles, r.circulo], ritualSlots);
                  const choosesElement = ritualChoosesElement(r);
                  const needsElement = choosesElement && !AFFINITY_ELEMENTS.includes(ritualElementDraft);
                  let corRitual = colors.pe;
                  if (r.elemento === "Morte") corRitual = "#9e9e9e";
                  if (r.elemento === "Sangue") corRitual = "#ff1744";
                  if (r.elemento === "Energia") corRitual = "#00e5ff";
                  if (r.elemento === "Conhecimento") corRitual = "#ffd166";
                  if (r.elemento === "Medo") corRitual = "#ffffff";

                  return (
                    <div
                      key={r.nome}
                      style={{
                        ...styles.summaryCard,
                        borderLeft: `3px solid ${corRitual}`,
                        display: "flex",
                        flexDirection: "column",
                        justifyContent: "space-between",
                      }}
                    >
                      <div>
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "flex-start",
                            marginBottom: "8px",
                          }}
                        >
                          <strong
                            style={{
                              color: "#fff",
                              fontSize: "14px",
                              letterSpacing: "1px",
                            }}
                          >
                            {r.nome.toUpperCase()}
                          </strong>
                          <span
                            style={{
                              fontSize: "10px",
                              color: corRitual,
                              background: `${corRitual}11`,
                              padding: "2px 6px",
                              borderRadius: "4px",
                            }}
                          >
                            {r.circulo}º CÍRCULO
                          </span>
                        </div>
                        <p
                          style={{
                            fontSize: "11px",
                            color: "#aaa",
                            lineHeight: 1.6,
                            margin: "0 0 15px 0",
                            whiteSpace: "pre-line",
                          }}
                        >
                          <strong>{ritualParameters(r)}</strong><br />
                          Resistência do alvo · {ritualResistance(r)}<br /><br />
                          {r.desc}
                          {r.discente && (
                            <>
                              <br />
                              <br />
                              <span style={{ color: "#00e5ff" }}>
                                {r.discente.desc}
                              </span>
                            </>
                          )}
                          {r.verdadeiro && (
                            <>
                              <br />
                              <br />
                              <span style={{ color: "#ffd166" }}>
                                {r.verdadeiro.desc}
                              </span>
                            </>
                          )}
                        </p>
                      </div>

                      {choosesElement && <label className="sheet-ritual-element">Elemento de {r.nome}
                        <select style={styles.selectField} value={ritualElementDraft}
                          onChange={event => setRitualElementDraft(event.target.value)}>
                          <option value="">Escolha um elemento</option>
                          {AFFINITY_ELEMENTS.map(element => <option key={element}>{element}</option>)}
                        </select>
                      </label>}
                      {learningError && <p>{learningError}</p>}
                      <button
                        disabled={Boolean(learningError || needsElement)}
                        onClick={() => {
                          if (learningError || needsElement) return;
                          if (choosesElement) {
                            setRitualElements(previous => ({ ...previous, [r.nome]: ritualElementDraft }));
                            setRitualElementDraft("");
                          }
                          setRituaisSelecionados(previous => {
                            const ordinaryRituals = previous.filter(name => !isExclusiveTrailRitual(name));
                            if (knownRituals.includes(r.nome) || previous.includes(r.nome) ||
                                ritualLearningError([...getRitualCircles(ordinaryRituals), r.circulo], ritualSlots)) return previous;
                            return [...previous, r.nome];
                          });
                        }}
                        style={{
                          ...styles.btnStep,
                          width: "100%",
                          borderColor: corRitual,
                          color: corRitual,
                          fontWeight: "bold",
                        }}
                      >
                        + APRENDER
                      </button>
                    </div>
                  );
                })}
            </div>
            {/* MENSAGEM SE NÃO ACHAR NADA */}
            {filteredRitualLibrary.length === 0 && (
              <div
                style={{
                  textAlign: "center",
                  color: "#666",
                  padding: "40px 0",
                }}
              >
                Nenhum ritual novo encontrado com esses filtros.
              </div>
            )}
          </div>
        </div>
      )}
      {/* 👆 FIM DO MODAL DE RITUAIS 👆 */}

      {!tabletopMode && <nav
        aria-label="Navegação da ficha"
        className="asa-sheet-nav"
        style={{
          ...styles.sidebar,
          width: isMobile ? "58px" : "74px",
          gap: isMobile ? "14px" : "24px",
          padding: isMobile ? "12px 0" : "18px 0",
        }}
      >
        <div
          className="asa-nav-brand"
          style={{
            color: colors.brand,
            fontWeight: "bold",
            fontSize: "12px",
            marginBottom: "20px",
            letterSpacing: "2px",
          }}
        >
          A.S.A
        </div>
        <button
          onClick={() => setActiveTab("status")}
          style={{
            ...styles.navBtn,
            fontSize: isMobile ? "22px" : styles.navBtn.fontSize,
            color: activeTab === "status" ? colors.brand : "#333",
          }}
          title="Bio-Monitor" aria-current={activeTab === "status" ? "page" : undefined}
        >
          <TabGlyph tab="status" active={activeTab === "status"} />
        </button>
        {(isMobile
          ? [["classe", "Arquétipo e Rituais", "classe", archetypeSection]]
          : [["classe", "Personagem", "perfil", "profile"], ["poderes", "Habilidades, Poderes e Rituais", "poderes", "powers"]]
        ).map(([tab, label, glyph, section]) => {
          const active = isMobile ? isArchetypeTab : activeTab === tab;
          return <button key={tab} type="button" title={label} aria-label={label}
            aria-current={active ? "page" : undefined} style={styles.navBtn}
            onClick={() => { setArchetypeSection(section); setActiveTab(tab); }}>
            <TabGlyph tab={glyph} active={active} />
          </button>;
        })}
        {isMobile && (
          <button
            onClick={() => setActiveTab("pericias")}
            style={{
              ...styles.navBtn,
              fontSize: "22px",
              color: activeTab === "pericias" ? colors.brand : "#333",
            }}
            title="Perícias" aria-current={activeTab === "pericias" ? "page" : undefined}
          >
            <TabGlyph tab="pericias" active={activeTab === "pericias"} />
          </button>
        )}
        <button
          onClick={() => setActiveTab("inventario")}
          style={{
            ...styles.navBtn,
            fontSize: isMobile ? "22px" : styles.navBtn.fontSize,
            color: activeTab === "inventario" ? colors.brand : "#333",
          }}
          title="Inventário" aria-current={activeTab === "inventario" ? "page" : undefined}
        >
          <TabGlyph tab="inventario" active={activeTab === "inventario"} />
        </button>
        {hasMission && <>
        {isDM && (
          <button
            onClick={() => setActiveTab("bestiario")}
            style={{
              ...styles.navBtn,
              fontSize: isMobile ? "22px" : styles.navBtn.fontSize,
              color: activeTab === "bestiario" ? colors.brand : "#333",
            }}
            title="Bestiario" aria-current={activeTab === "bestiario" ? "page" : undefined}
          >
            <TabGlyph tab="bestiario" active={activeTab === "bestiario"} />
          </button>
        )}
        {combatTurnsEnabled && <button
          onClick={() => setActiveTab("combate")}
          style={{
            ...styles.navBtn,
            fontSize: isMobile ? "22px" : styles.navBtn.fontSize,
            color: activeTab === "combate" ? colors.brand : "#333",
          }}
          title="Mesa de Combate" aria-current={activeTab === "combate" ? "page" : undefined}
        >
          <TabGlyph tab="combate" active={activeTab === "combate"} />
        </button>}
        <button type="button" onClick={()=>setActiveTab("materiais")} title="Documentos da missão" aria-label="Documentos da missão" aria-current={activeTab === "materiais" ? "page" : undefined} style={{...styles.navBtn,color:activeTab==="materiais"?colors.brand:"#777",fontSize:"22px"}}>▤</button>
        <button type="button" onClick={() => { tabletopReturnTab.current = activeTab; setActiveTab("mesa"); }} title="Mesa virtual" aria-label="Mesa virtual" aria-current={activeTab==='mesa'?'page':undefined} style={{...styles.navBtn,color:activeTab==='mesa'?'#c6a2f5':'#777'}}>
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2V5Z"/><path d="M9 3v16M15 5v16"/><circle cx="12" cy="11" r="2"/></svg>
        </button>
        </>}
      </nav>}

      <main className={tabletopMode ? "asa-tabletop-main" : "asa-sheet-main"}
        style={{
          ...styles.mainContent,
          marginLeft: tabletopMode || isMobile ? 0 : "74px",
          width: tabletopMode || isMobile ? "100%" : "calc(100% - 74px)",
          padding: tabletopMode ? 0 : isArchetypeTab || showDesktopWorkspace
            ? (isMobile ? "62px 12px 12px" : "70px 20px 20px")
            : (isMobile ? "12px" : "20px"),
        }}
      >
        {syncIndicator}
        {/* ABA 1: STATUS (BIO-MONITOR) */}
        {activeTab==='mesa' && <React.Suspense fallback={<p role="status">Abrindo a mesa virtual…</p>}><VirtualTabletop key={selectedMission} missionId={isUuid(selectedMission)?selectedMission:null} missionName={missions.find(m=>m.id===selectedMission)?.name} contentPack={contentPack} userId={user.id} manager={isDM} playerView={playerView} bestiaryEntries={bestiaryEntries} onLogMonsterAction={isDM ? sendMonsterActionToLog : undefined} character={characterInMission ? {id:selectedCharacterId,name:nomePersonagem,portrait,weapons:turnWeapons(),turn:turn.own ? {
          ...turn, held:heldItems(inventario), stowItem, options:extraActions(), special: classe === "Combatente" ? (nex >= 85 ? 5 : nex >= 55 ? 4 : nex >= 25 ? 3 : 2) : 0,
          double: trilha === "Guerreiro" && nex >= 99,
          errorFor: cost => combatEffortError(cost, {minimum:cost === 2}),
          pay: cost => spendCombatEffort(cost, "Usou Ataque Especial no dano.", {minimum:cost === 2}),
        } : null,stats:{defense:defesaTotal,dodge:defesaEsquiva,block:rdBloqueio,role:classe+" · NEX "+nex+"%",bars:[["PV",pvAtual + chromeTemporaryPV,maxPVCalculado],["PE",availablePE,maxPECalculado],["SAN",sanAtual,maxSANCalculado]],move:effectiveMovement,spent:spentPE,limit:limitePE},tokenImage:hydratedCharacterId===selectedCharacterId ? tokenImage : ""} : null} combat={missionCombat} combatTurnsEnabled={combatTurnsEnabled} turnEffortControls={renderTurnEffortControls()} healthStatus={healthStatus} onJoinCombat={joinCombat} onFinishOwnTurn={finishOwnTurn} onFinishCurrentTurn={finishCurrentTurn} onAdvanceRound={avancarRodada} onEndCombat={endCombat} renderCharacterPanel={(tab, enemies, mode = "session") => renderCharacterPanel(tab, false, mode, enemies)} renderCombatDirection={renderCombatDirection} workspace onExitWorkspace={() => {
          setTabletopPanel("");
          if (!setupComplete || !selectedCharacterId) setPreMissionReady(false);
          setActiveTab(tabletopReturnTab.current);
        }} showSessionSheet={setupComplete} workspaceActions={
          <>
            <details className="vt-workspace-menu">
              <summary>Painéis</summary>
              <div className="vt-workspace-menu-items">
                {Object.entries(workspacePanels).filter(([key]) => ["materiais", "bestiario"].includes(key)).map(([key, label]) => (
                  <button key={key} type="button" aria-haspopup="dialog" onClick={() => setTabletopPanel(key)}>{label}</button>
                ))}
                <button type="button" onClick={() => { setTabletopPanel(""); setPreMissionReady(false); }}>Menu principal</button>
                <button type="button" onClick={signOut}>Sair</button>
              </div>
            </details>
          </>
        }/></React.Suspense>}
        {(!tabletopMode || tabletopPanel) && (
          <WorkspacePanel {...(tabletopMode ? { open: true, title: workspacePanels[tabletopPanel], onClose: () => setTabletopPanel("") } : {})}>
        {workspaceTab === "materiais" && <MissionLibrary key={`${selectedMission}:${isDM}`} missionId={selectedMission} missionName={missions.find(m=>m.id===selectedMission)?.name} manager={isDM} contentPack={contentPack}/>}
        {workspaceTab === "status" && (showDesktopWorkspace ? (
          <div className="sheet-workspace">
            <section aria-label="Bio-Monitor">{renderCharacterPanel("status", true)}</section>
            <section className="sheet-workspace-skills" aria-label="Perícias da ficha">{renderCharacterPanel("pericias", true)}</section>
          </div>
        ) : renderCharacterPanel("status"))}
        {workspaceTab === "classe" && !showArchetypeSwitcher && renderCharacterPanel("classe", false, "profile")}
        {workspaceTab === "poderes" && (
          <div className="sheet-workspace sheet-powers-rituals">
            <a className="sheet-rituals-jump" href="#ficha-rituais">Ir para Rituais</a>
            <section aria-label="Habilidades e Poderes">{renderCharacterPanel("classe", false, "powers")}</section>
            <section id="ficha-rituais" aria-label="Rituais">{renderCharacterPanel("rituais")}</section>
          </div>
        )}
        {showArchetypeSwitcher && (
          <div className="sheet-archetype">
            <div className="sheet-archetype-switcher" role="group" aria-label="Seções do Arquétipo">
              {[
                ["profile", "Personagem"],
                ["powers", "Habilidades e Poderes"],
                ["rituals", "Rituais"],
              ].map(([section, label]) => (
                <button
                  key={section}
                  type="button"
                  aria-pressed={archetypeSection === section}
                  onClick={() => setArchetypeSection(section)}
                >
                  {label}
                </button>
              ))}
            </div>
            {archetypeSection === "rituals"
              ? <section aria-label="Rituais">{renderCharacterPanel("rituais")}</section>
              : renderCharacterPanel("classe", false, archetypeSection)}
          </div>
        )}
        {workspaceTab === "pericias" && renderCharacterPanel("pericias")}
        {workspaceTab === "bestiario" && isDM && renderMissionBestiary()}

        {/* ABA 6: INVENTÁRIO */}
        {workspaceTab === "combate" && combatTurnsEnabled && renderCharacterPanel("combate")}
        {workspaceTab === "inventario" && renderCharacterPanel("inventario")}
          </WorkspacePanel>
        )}
      </main>
        {infoModal && (
          <div
            onClick={() => setInfoModal(null)}
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(0,0,0,0.68)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              zIndex: tabletopMode ? 10030 : 9999,
              padding: "16px",
            }}
          >
            <div role="dialog" aria-modal="true" aria-label="Detalhes do item" data-asa-dialog="info" tabIndex={-1}
              onClick={(e) => e.stopPropagation()}
              style={{
                width: "min(760px, 95vw)",
                maxHeight: "80vh",
                overflowY: "auto",
                background: "#0f1016",
                border: `1px solid ${colors.brand}55`,
                borderRadius: "12px",
                padding: "16px",
                boxShadow: colors.glow,
              }}
            >
              {(() => {
                const entry = getInfoEntry(infoModal);
                if (!entry) return null;
                const key = infoModal.keys[infoModal.index];
                const isMod = infoModal.kind === "mod";
                const added = (isMod ? modsSelecionadas : maldicoesSelecionadas).includes(key);
                const selectionError = added ? "" : isMod ? modificationSelectionError(key) : curseSelectionError(key);
                return (
                  <>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: "10px",
                }}
              >
                <strong style={{ color: colors.brand }}>{entry.title}</strong>
                <div style={{ display: "flex", gap: "8px" }}>
                  <button
                    type="button"
                    onClick={() =>
                      setInfoModal((prev) => ({
                        ...prev,
                        index:
                          (prev.index - 1 + prev.keys.length) % prev.keys.length,
                      }))
                    }
                    style={{
                      background: "none",
                      border: "1px solid #444",
                      color: "#ddd",
                      borderRadius: "8px",
                      padding: "4px 8px",
                      cursor: "pointer",
                    }}
                  >
                    Anterior
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setInfoModal((prev) => ({
                        ...prev,
                        index: (prev.index + 1) % prev.keys.length,
                      }))
                    }
                    style={{
                      background: "none",
                      border: "1px solid #444",
                      color: "#ddd",
                      borderRadius: "8px",
                      padding: "4px 8px",
                      cursor: "pointer",
                    }}
                  >
                    Próxima
                  </button>
                  <button
                    type="button"
                    onClick={() => setInfoModal(null)}
                    style={{
                      background: "none",
                      border: "1px solid #444",
                      color: "#ddd",
                      borderRadius: "8px",
                      padding: "4px 8px",
                      cursor: "pointer",
                    }}
                  >
                    Fechar
                  </button>
                </div>
              </div>
              <div
                style={{
                  color: "#ddd",
                  fontSize: "13px",
                  lineHeight: 1.6,
                  whiteSpace: "pre-line",
                }}
              >
                {entry.text}
              </div>
              <div className="sheet-upgrade-action">
                {selectionError && <p>{selectionError}</p>}
                <button type="button" style={styles.btnStep} disabled={added || Boolean(selectionError)}
                  onClick={() => {
                    if (selectItemUpgrade(infoModal.kind, key, true)) setInfoModal(null);
                  }}>
                  {added ? "Já adicionada" : "Adicionar"}
                </button>
              </div>
              </>
                );
              })()}
            </div>
          </div>
        )}
    </div>
  );
}

