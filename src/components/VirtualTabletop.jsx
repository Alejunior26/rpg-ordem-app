import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { supabase } from "../lib/supabase";
import { useTabletop } from "../hooks/useTabletop";
import {
  campaignFolderImages,
  canMoveToken,
  canSelectToken,
  characterSpawn,
  safeImageUrl,
  snapPosition,
  tokenIsVisible,
} from "../domain/tabletop";
import TurnDock, { InitiativeRail } from "./TurnDock";
import TabletopCombatPanel, { SessionSheet } from "./TabletopCombatPanel";
import TabletopCombatDialog from "./TabletopCombatDialog";
import MonsterTokenSheet from "./MonsterTokenSheet";
import { prepareTokenImage } from "./CharacterProfile";
import CampaignChromeControls from "./CampaignChromeControls";
import { combatEncounterTime, combatHasEnded, participantToken, tabletopCombatView } from "../domain/tabletopCombat";
import TabletopBoard from "./TabletopBoard";
import TabletopViewport from "./TabletopViewport";
import TabletopAssetThumbnail from "./TabletopAssetThumbnail";
import "./tabletop.css";
import "./turnDock.css";

const initialScene = {
  name: "",
  map_path: "",
  map_url: "",
  columns: 24,
  rows: 18,
};
const initialToken = {
  name: "",
  kind: "enemy",
  image_path: "",
  size: 1,
  color: "#bb8bff",
  visible: false,
  owner_id: "",
};
export default function VirtualTabletop(props) {
  const manager = props.manager && !props.playerView;
  const table = useTabletop(props.missionId, props.userId, manager, props.playerView);
  const [roster, setRoster] = useState([]);
  useEffect(() => {
    if (!manager || !props.missionId) return;
    let alive = true;
    supabase
      .rpc("asa_mission_roster", { p_mission_id: props.missionId })
      .then(({ data }) => {
        if (alive) setRoster(data || []);
      });
    return () => {
      alive = false;
    };
  }, [props.missionId, manager]);
  return <TabletopView {...props} table={table} roster={roster} />;
}
export function TabletopView({
  table,
  roster = [],
  missionId,
  missionName,
  contentPack,
  userId,
  manager: canManage,
  playerView = false,
  character,
  round = 1,
  currentTurn = "",
  combat,
  workspace = false,
  workspaceActions,
  showSessionSheet = false,
  onExitWorkspace,
  exitLabel = "Voltar ao site",
  bestiaryEntries = [],
  onLogMonsterAction,
  ...combatControls
}) {
  const manager = canManage && !playerView;
  const [selectedScene, setSelectedScene] = useState(""),
    [selectedId, setSelectedId] = useState(null),
    [combatOpen, setCombatOpen] = useState(false);
  const [aim, setAim] = useState({});
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [chromeOpen, setChromeOpen] = useState(false);
  const [monsterTokenId, setMonsterTokenId] = useState(null);
  const [ownSheetOpen, setOwnSheetOpen] = useState(false);
  const [endingRitualScene, setEndingRitualScene] = useState(false);
  const [artPending, setArtPending] = useState(false);
  const [preview, setPreview] = useState(false),
    [zoom, setZoom] = useState(100),
    [tokenArtScale, setTokenArtScale] = useState(2.5),
    [pan, setPan] = useState({ x: 0, y: 0 }),
    [tool, setTool] = useState("move");
  const [sceneDraft, setSceneDraft] = useState(initialScene),
    [tokenDraft, setTokenDraft] = useState(initialToken);
  const [importProgress, setImportProgress] = useState(null),
    [localError, setLocalError] = useState("");
  const [notice, setNotice] = useState("");
  const importCancel = useRef(false);
  const stage = useRef(null),
    masterView = useRef(null),
    restoreView = useRef(false);
  useLayoutEffect(() => {
    if (preview || !restoreView.current || !masterView.current) return;
    restoreView.current = false;
    const saved = masterView.current;
    if (stage.current) {
      stage.current.scrollLeft = saved.left;
      stage.current.scrollTop = saved.top;
    }
    if (window.scrollX !== saved.windowX || window.scrollY !== saved.windowY)
      window.scrollTo({
        left: saved.windowX,
        top: saved.windowY,
        behavior: "instant",
      });
  }, [preview]);
  useEffect(
    () => () => {
      importCancel.current = true;
    },
    [],
  );
  const active = table.scenes.find((s) => s.id === table.room?.active_scene_id);
  const scene =
    manager && !preview
      ? table.scenes.find((s) => s.id === selectedScene) ||
        active ||
        table.scenes[0]
      : active;
  const tokens = useMemo(() => table.tokens.filter((t) => t.scene_id === scene?.id), [table.tokens, scene?.id]);
  const master = manager && !preview;
  const selectableTokens = tokens.filter(token =>
    canSelectToken(token, userId, manager, preview) && (master || tokenIsVisible(token, scene, tokens)));
  const visibleEnemies = tokens.filter(token => token.kind === "enemy" && tokenIsVisible(token, scene, tokens))
    .sort((left, right) => left.y - right.y || left.x - right.x || left.id.localeCompare(right.id));
  const [targets,setTargets]=useState(null);
  const battle=combat?.state;
  const targetKey=JSON.stringify([missionId,scene?.id,battle?.reset_at,battle?.version,master,visibleEnemies.map(t=>t.id)]);
  useEffect(()=>{
    if(!battle?.initiative_session || master || !missionId || !supabase.rpc)return;
    let active=true;
    supabase.rpc("asa_visible_combat_targets",{p_mission_id:missionId}).then(({data,error})=>{if(active&&!error&&Array.isArray(data))setTargets({key:targetKey,ids:data})}).catch(()=>{});
    return ()=>{active=false};
  },[targetKey,battle?.initiative_session]);
  const ritualTargets = visibleEnemies.map((token, index) => ({
    value: `enemy:${token.id}`,
    label: master ? token.name : `Inimigo ${index + 1} · coluna ${token.x + 1}, linha ${token.y + 1}`,
  })).filter(t=>!battle?.initiative_session || (master ? battle.participants.some(p=>p.tokenId===t.value.slice(6)) : targets?.key===targetKey && targets.ids.includes(t.value.slice(6))));
  const renderSession = combatControls.renderCharacterPanel && (tab => ritualTargets.length
    ? combatControls.renderCharacterPanel(tab, ritualTargets) : combatControls.renderCharacterPanel(tab));
  const enemyMarkers = master ? {} : Object.fromEntries(visibleEnemies.map((token, index) => [token.id, index + 1]));
  const monsterToken = manager && !preview && tokens.find(token => token.id === monsterTokenId && !token.deleted && token.kind === "enemy");
  function inspectToken(token) {
    if (preview) return;
    if (manager && token.kind === "enemy") setMonsterTokenId(token.id);
    if (token.kind === "player" && token.owner_id === userId && token.character_id === character?.id &&
      combatControls.renderCharacterPanel) setOwnSheetOpen(true);
  }
  const combatView = combat ? tabletopCombatView(combat.state, combat.logs, manager && !preview) : null;
  const activeToken = participantToken(combat?.state?.turn_done_by?.includes(combatView?.currentId) ? null : combatView?.current, scene, tokens, manager && !preview);
  const turnState = combat?.state;
  const restrictMoves = !master && combatControls.combatTurnsEnabled !== false &&
    Boolean(turnState?.initiative_session || turnState?.turn_order?.length);
  const moveTokenId = !restrictMoves ? undefined :
    combatView?.currentId === userId && character?.id && activeToken?.character_id === character.id &&
    (!turnState.combat_scene || turnState.combat_scene === scene?.id) ? activeToken.id : null;
  const canMove = token => canMoveToken(token, scene, userId, manager, preview, moveTokenId);
  const [initiativeRoll, setInitiativeRoll] = useState("");
  useEffect(() => setInitiativeRoll(""), [turnState?.initiative_session, character?.id]);
  const invited = !preview && turnState?.initiative_session && !turnState.turn_order.length &&
    turnState.participants.some(p => p.userId === userId && p.characterId === character?.id && p.initiative == null);
  const [excluded, setExcluded] = useState([]);
  useEffect(() => setExcluded([]), [scene?.id]);
  const [commandRequest,setCommandRequest] = useState(0);
  const showDock = workspace && !preview && combatControls.combatTurnsEnabled !== false && !!turnState?.turn_order?.length;
  const turnKey = [missionId, scene?.id, character?.id, combatEncounterTime(turnState), turnState?.rodada, combatView?.currentId, master, preview].join("/");
  const aiming = showDock && aim.key === turnKey && aim.picking && combatView.currentId === userId && !turnState.turn_done_by?.includes(userId);
  const target = aim.key === turnKey && ritualTargets.find(t => t.value === aim.value);
  function focusToken(token) {
    if (!selectableTokens.includes(token)) return;
    setCombatOpen(false);
    setSelectedId(token.id);
    const rect = stage.current?.getBoundingClientRect();
    if (!rect?.width || !rect.height || !scene) return;
    const width = Math.min(rect.width, rect.height * scene.columns / scene.rows) * zoom / 100;
    setPan({ x: (0.5 - (token.x + token.size / 2) / scene.columns) * width,
      y: (0.5 - (token.y + token.size / 2) / scene.rows) * width * scene.rows / scene.columns });
  }
  const selected = selectableTokens.find(token => token.id === selectedId);
  const ownToken = !manager && selectableTokens.find(token => token.character_id === character?.id);
  const maps = table.assets.filter((a) => a.kind === "map"),
    art = table.assets.filter((a) => a.kind === "token");
  const disabled = table.busy || Boolean(importProgress);
  const imageKey = [scene?.map_path, ...tokens.map((t) => t.image_path)]
    .filter(Boolean)
    .sort()
    .join("|");
  useEffect(() => {
    void table.ensureImages?.(imageKey.split("|"));
  }, [imageKey, table.ensureImages]);
  function togglePreview(checked) {
    if (checked) {
      masterView.current = {
        sceneId: scene?.id || "",
        selectedId,
        zoom,
        tokenArtScale,
        pan,
        tool,
        left: stage.current?.scrollLeft || 0,
        top: stage.current?.scrollTop || 0,
        windowX: window.scrollX,
        windowY: window.scrollY,
      };
      // Pin the actual GM scene even if the active scene changes during preview.
      setSelectedScene(scene?.id || "");
      setTool("move");
      setSelectedId(null);
      setPan({ x: 0, y: 0 });
    } else if (masterView.current) {
      const saved = masterView.current;
      setSelectedScene(saved.sceneId);
      setSelectedId(saved.selectedId);
      setZoom(saved.zoom);
      setTokenArtScale(saved.tokenArtScale);
      setPan(saved.pan);
      setTool(saved.tool);
      restoreView.current = true;
    }
    setPreview(checked);
  }
  async function saveOwnTokenArt(event) {
    const file = event.target.files[0];
    event.target.value = "";
    if (!file || !ownToken || artPending) return;
    setArtPending(true);
    setLocalError("");
    try {
      const art = await prepareTokenImage(file);
      await table.setOwnTokenArt(ownToken.id, art);
    } catch (error) {
      setLocalError(error.message || "Não foi possível preparar a imagem do token.");
    } finally {
      setArtPending(false);
    }
  }
  async function applySheetTokenImage(tokenId, image) {
    setLocalError("");
    if (!await table.setOwnTokenArt(tokenId, image)) {
      setLocalError("A imagem ficou salva na ficha. Use “Aplicar token da ficha” para tentar novamente.");
    }
  }
  async function createScene(event) {
    event.preventDefault();
    setLocalError("");
    if (sceneDraft.map_url && !safeImageUrl(sceneDraft.map_url)) {
      setLocalError("Use um endereço HTTPS de imagem.");
      return;
    }
    const result = await table.createScene({
      ...sceneDraft,
      map_path: sceneDraft.map_path || null,
      map_url: sceneDraft.map_path
        ? null
        : safeImageUrl(sceneDraft.map_url) || null,
      columns: Number(sceneDraft.columns),
      rows: Number(sceneDraft.rows),
    });
    if (result?.id) {
      setSelectedScene(result.id);
      setSceneDraft(initialScene);
      setPreview(false);
    }
  }
  async function sendImage(event, kind) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const result = await table.upload(
      file,
      kind,
      file.name.replace(/\.[^.]+$/, "").replaceAll("_", " "),
    );
    if (result?.path) {
      if (kind === "map")
        setSceneDraft((d) => ({
          ...d,
          map_path: result.path,
          name: d.name || result.name,
        }));
      else
        setTokenDraft((d) => ({
          ...d,
          image_path: result.path,
          name: d.name || result.name,
        }));
    }
  }
  async function importFolder(event) {
    const queue = campaignFolderImages(event.target.files || []);
    event.target.value = "";
    if (!queue.length) {
      setLocalError("Escolha a pasta ASA_Tower_2077 descompactada.");
      return;
    }
    importCancel.current = false;
    setLocalError("");
    setImportProgress({ done: 0, total: queue.length });
    let failures = 0;
    for (let i = 0; i < queue.length && !importCancel.current; i++) {
      const { file, kind, name } = queue[i];
      if (
        !table.assets.some((a) => a.name === name && a.kind === kind) &&
        !(await table.upload(file, kind, name))
      )
        failures++;
      if (!importCancel.current)
        setImportProgress({ done: i + 1, total: queue.length });
    }
    if (failures)
      setLocalError(
        `${failures} imagem(ns) não foram importadas. Você pode tentar novamente; as imagens já enviadas serão preservadas.`,
      );
    setImportProgress(null);
  }
  async function addToken(event) {
    event.preventDefault();
    if (!scene) return;
    const result = await table.addToken({
      ...tokenDraft,
      scene_id: scene.id,
      owner_id: tokenDraft.owner_id || null,
      size: Number(tokenDraft.size),
      image_path: tokenDraft.image_path || null,
      ...snapPosition(
        scene.spawn_x || 0,
        scene.spawn_y || 0,
        scene,
        Number(tokenDraft.size),
      ),
    });
    if (result?.id) {
      setSelectedId(result.id);
      inspectToken(result);
      setTokenDraft(initialToken);
    }
  }
  async function addMyCharacter() {
    if (!scene?.allow_player_moves || !character?.id || disabled || artPending) return;
    const spawn = characterSpawn(scene, tokens);
    if (!spawn) {
      setLocalError("Aguarde o mestre liberar uma área para seu personagem.");
      return;
    }
    setArtPending(true);
    setLocalError("");
    try {
      const result = await table.addToken({
        scene_id: scene.id,
        character_id: character.id,
        owner_id: userId,
        name: character.name || "Agente",
        kind: "player",
        visible: true,
        ...spawn,
      });
      if (!result?.id) return;
      setSelectedId(result.id);
      if (character.tokenImage) await applySheetTokenImage(result.id, character.tokenImage);
    } finally {
      setArtPending(false);
    }
  }
  if (!missionId)
    return (
      <section className="vt-shell">
        <div className="vt-empty">
          <h2>Escolha uma missão</h2>
          <p>A mesa virtual acompanha a missão e o personagem selecionados.</p>
          {onExitWorkspace && <button type="button" onClick={onExitWorkspace}>{exitLabel}</button>}
        </div>
      </section>
    );
  const heading = <header className="vt-header">
        <div>
          <h2>{missionName || "Sua campanha"}</h2>
        </div>
        <span className={`vt-live ${table.loading ? "pending" : ""}`}>
          <i />
          {table.loading
            ? "Conectando"
            : manager
              ? "Mestre conectado"
              : "Jogador conectado"}
        </span>
      </header>;
  const movementLock = master && scene && <label className="vt-check">
                <input type="checkbox" checked={!scene.allow_player_moves} disabled={disabled}
                  onChange={event => table.updateScene(scene, { allow_player_moves: !event.target.checked })} />
                Só o mestre move os tokens
              </label>;
  const tools = <div className="vt-tools vt-map-tools" role="toolbar" aria-label="Ferramentas do mapa">
                <button
                  type="button"
                  aria-pressed={tool === "move"}
                  onClick={() => { setTool("move"); setOptionsOpen(false); }}
                >
                  Mover
                </button>
                <button
                  type="button"
                  aria-pressed={tool === "ruler"}
                  onClick={() => { setTool("ruler"); setOptionsOpen(false); }}
                >
                  Régua
                </button>
                {manager && !preview && (
                  <button
                    type="button"
                    aria-pressed={tool === "spawn"}
                    onClick={() => { setTool("spawn"); setOptionsOpen(false); }}
                  >
                    Marcar entrada
                  </button>
                )}
                {manager && !preview && (
                  <button
                    type="button"
                    aria-pressed={tool === "room"}
                    onClick={() => { setTool("room"); setOptionsOpen(false); }}
                  >
                    Marcar sala
                  </button>
                )}
                {manager && !preview && (
                  <button
                    type="button"
                    aria-pressed={tool === "fog"}
                    onClick={() => { setTool("fog"); setOptionsOpen(false); }}
                  >
                    Cobrir área
                  </button>
                )}
                <label className="vt-zoom">
                  Zoom
                  <select
                    aria-label="Zoom do mapa"
                    value={zoom}
                    onChange={(e) => setZoom(Number(e.target.value))}
                  >
                    {[50, 75, 100, 125, 150, 200, 300, 400, zoom]
                      .filter((n, i, all) => all.indexOf(n) === i)
                      .sort((a, b) => a - b)
                      .map((n) => (
                        <option key={n} value={n}>
                          {n}%
                        </option>
                      ))}
                  </select>
                </label>
                <label className="vt-zoom vt-miniature-scale">
                  Miniaturas
                  <select
                    aria-label="Escala visual das miniaturas"
                    value={tokenArtScale}
                    onChange={(event) => setTokenArtScale(Number(event.target.value))}
                    title="Ajusta a arte; os pés e o espaço ocupado continuam na mesma célula."
                  >
                    {[1, 1.5, 2, 2.5, 3, 4].map((scale) => (
                      <option key={scale} value={scale}>{scale.toLocaleString("pt-BR")}×</option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setZoom(100);
                    setPan({ x: 0, y: 0 });
                  }}
                >
                  Centralizar
                </button>
              </div>;
  const MapOptionsPanel = workspace ? TabletopCombatDialog : React.Fragment;
  return (
    <section className={workspace ? "vt-shell vt-map-workspace" : "vt-shell"} aria-label="Mesa virtual">
      {!workspace && heading}
      {(table.error || localError) && (
        <div role="alert" className="vt-alert">
          {localError || table.error}
          <button
            type="button"
            onClick={() => {
              setLocalError("");
              void table.refresh();
            }}
          >
            Tentar novamente
          </button>
        </div>
      )}
      <div className="vt-layout">
        <div className="vt-map-column">
          <div className="vt-map-panel">
            <div className="vt-toolbar">
              <div className="vt-scene-title">
                <span className="vt-dot" />
                {scene?.name || "Nenhuma cena liberada"}
                {scene && (
                  <small>
                    {scene.id === active?.id ? "EM JOGO" : "PREPARAÇÃO"}
                  </small>
                )}
              </div>
              <div className="vt-workspace-actions">
              {workspace && tool !== "move" && <button type="button" className="vt-tool-exit" onClick={()=>setTool("move")}>{({ruler:"Régua",spawn:"Entrada",room:"Sala",fog:"Névoa"})[tool]} ×</button>}
              {onExitWorkspace && <button type="button" onClick={onExitWorkspace} aria-label={exitLabel} title={exitLabel}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M20 12H4m7-7-7 7 7 7"/></svg></button>}
              {workspace && <button type="button" onClick={() => setOptionsOpen(true)} aria-haspopup="dialog" aria-expanded={optionsOpen} aria-label="Opções do mapa" title="Opções do mapa"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M2 7h4m6 0h10M2 17h10m6 0h4"/><circle cx="9" cy="7" r="3"/><circle cx="15" cy="17" r="3"/></svg></button>}
              {!workspace && movementLock}
              {combat && <button className="vt-combat-launch" type="button" aria-label="Abrir combate" aria-haspopup="dialog" aria-expanded={combatOpen} onClick={() => setCombatOpen(true)}>
                <span>{workspace ? "Combate" : "Abrir combate"}</span> <small>{combatControls.combatTurnsEnabled === false ? "Por voz" :
                  combatHasEnded(combat.state) ? "Encerrado" : `Rodada ${combat.state?.rodada || round}`}</small>
              </button>}
              {manager && !preview && contentPack === "asa_tower_2077" && <button type="button" aria-haspopup="dialog"
                aria-expanded={chromeOpen} onClick={() => setChromeOpen(true)}>Cromo</button>}
              {preview && workspace && <button type="button" onClick={() => togglePreview(false)}>Sair da prévia</button>}
              {!preview && showSessionSheet && renderSession && <button type="button" aria-haspopup="dialog"
                onClick={() => setOwnSheetOpen("toolbar")}>Ficha</button>}
              {!preview && workspaceActions}
              </div>
            </div>
            {invited && <form className="turn-invite" onSubmit={async event => {
              event.preventDefault();
              if (initiativeRoll.trim()) await combat.action("ROLL_INITIATIVE", {session:turnState.initiative_session, characterId:character.id, total:Number(initiativeRoll)});
            }}>
              <strong role="status">Combate iniciado · {character.name}</strong>
              <label> Sua iniciativa <input required type="number" min="-2147483647" max="2147483647" value={initiativeRoll}
                onChange={e=>setInitiativeRoll(e.target.value)} /></label>
              <button disabled={combat.busy}>Enviar total</button>
              {combat.error && <span role="alert">{combat.error}</span>}
            </form>}
            {showDock && <InitiativeRail view={combatView} scene={scene} tokens={tokens} manager={master}
              round={turnState.rodada} done={turnState.turn_done_by || []} focus={focusToken} />}
            <TabletopViewport
              stageRef={stage}
              scene={scene}
              zoom={zoom}
              onZoom={setZoom}
              pan={pan}
              onPan={setPan}
              tool={tool}
              preview={preview}
              onBackgroundClick={() => setSelectedId(null)}
            >
              <TabletopBoard
                key={scene?.id || "empty"}
                scene={scene}
                tokens={tokens}
                images={table.images}
                userId={userId}
                manager={manager}
                preview={preview}
                busy={disabled}
                tokenArtScale={tokenArtScale}
                activeTokenId={activeToken?.id}
                moveTokenId={moveTokenId}
                enemyMarkers={enemyMarkers}
                aimTargets={aiming ? ritualTargets : null}
                onAim={value => setAim({ key: turnKey, value })}
                selectedId={selectedId}
                tool={tool}
                onSelect={id => {
                  setSelectedId(id);
                  if (id && id === activeToken?.id && showDock && !aiming) setCommandRequest(n=>n+1);
                }}
                onInspect={inspectToken}
                onMove={(token, pos) => {
                  const current = tokens.find(row => row.id === token.id);
                  if (current && canMove(current)) {
                    const save = () => table.updateToken(token, pos);
                    return character?.turn && current.character_id === character.id && current.owner_id === userId
                      ? character.turn.move(current, pos, save) : save();
                  }
                }}
                onFog={(rect) =>
                  table.updateScene(scene, {
                    fog: [...(scene.fog || []), rect],
                  })
                }
                onRoom={(rect) =>
                  table.updateScene(scene, {
                    vision_mode: "rooms",
                    vision_areas: [...(scene.vision_areas || []), rect],
                  })
                }
                onSpawn={(pos) =>
                  table.updateScene(scene, { spawn_x: pos.x, spawn_y: pos.y })
                }
              />
              {table.loading && (
                <div className="vt-loading" role="status">
                  Sincronizando a mesa…
                </div>
              )}
            </TabletopViewport>
            {showDock && <TurnDock commandRequest={commandRequest} key={turnKey} combat={combat} view={combatView} manager={master}
              userId={userId} character={character} activeToken={activeToken} inspect={inspectToken}
              controls={{...combatControls, manage: () => setCombatOpen(true)}} renderPanel={renderSession && (tab => combatControls.renderCharacterPanel(tab, ritualTargets, "turn"))}
              target={target} picking={aiming} pick={picking => setAim({ key: turnKey, picking })}
              canMove={!!activeToken && canMove(activeToken)}
              move={() => { setTool("move"); focusToken(activeToken); }} />}
              {!workspace && tools}
            <div className="vt-map-footer">
              <span>▦ 1 quadrado = 1,5 m</span>
              <span>
                {tool === "spawn"
                  ? "Clique no ponto por onde os personagens entram na cena."
                  : tool === "room"
                    ? "Arraste sobre uma sala. Ela só aparece ao grupo enquanto houver um personagem dentro."
                    : tool === "fog"
                      ? "Arraste para cobrir uma área."
                      : tool === "ruler"
                        ? "Arraste entre dois pontos para medir."
                        : !master && scene?.allow_player_moves === false
                          ? "Movimentação dos tokens reservada ao mestre."
                          : moveTokenId === null ? "Aguarde seu turno para mover o token."
                          : "Roda: zoom · Arraste o fundo para mover o mapa. Arraste um token permitido para movê-lo."}
              </span>
              <span>
                {table.busy
                  ? "Salvando…"
                  : `Rodada ${combat?.state?.rodada || round}${combatView ? (combatView.current ? " · " + combatView.current.nome : "") : currentTurn ? " · " + currentTurn : ""}`}
              </span>
            </div>
          </div>
          <MapOptionsPanel {...(workspace ? { open: optionsOpen, onClose: () => setOptionsOpen(false), title: "Opções do mapa" } : {})}>
          <section className="vt-map-options" aria-label="Opções do mapa">
            {workspace && <div className="vt-card vt-toolbox">
              {heading}
              <strong>{scene?.name}</strong>
              {tools}
              <small>Use dois dedos ou a roda do mouse para ajustar o zoom. Cada quadrado mede 1,5 m.</small>
              {movementLock}
            </div>}
            {master && (
              <div className="vt-card">
                <h3>Direção da cena</h3>
                <button type="button" disabled={disabled || endingRitualScene} onClick={async () => {
                  setEndingRitualScene(true);
                  setLocalError("");
                  try {
                    const { error } = await supabase.rpc("asa_end_scene_ritual_effects", { p_mission_id: missionId });
                    if (error) throw error;
                    setNotice("Efeitos de rituais da cena encerrados.");
                  } catch { setLocalError("Não foi possível encerrar os efeitos da cena."); }
                  finally { setEndingRitualScene(false); }
                }}>Encerrar efeitos de rituais da cena</button>
                <label>
                  Cenário
                  <select
                    aria-label="Selecionar cenário"
                    value={scene?.id || ""}
                    disabled={disabled}
                    onChange={(e) => {
                      setSelectedScene(e.target.value);
                      setSelectedId(null);
                      setPan({ x: 0, y: 0 });
                      setZoom(100);
                    }}
                  >
                    <option value="" disabled>
                      Escolha uma cena
                    </option>
                    {table.scenes.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                        {s.id === active?.id ? " · em jogo" : ""}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  className="vt-primary"
                  type="button"
                  disabled={!scene || disabled}
                  onClick={() => table.activate(scene)}
                >
                  Exibir para os jogadores
                </button>
                {scene && (
                  <>
                    <label className="vt-check">
                      <input
                        type="checkbox"
                        checked={scene.vision_mode === "rooms"}
                        disabled={disabled}
                        onChange={(e) =>
                          table.updateScene(scene, {
                            vision_mode: e.target.checked ? "rooms" : "manual",
                          })
                        }
                      />
                      Visão automática por salas
                    </label>
                    {scene.vision_mode === "rooms" && (
                      <div className="vt-room-list">
                        <p className="vt-muted">
                          Marque os limites de cada sala com “Marcar sala”.
                          Corredores sem marcação permanecem visíveis. Um token de
                          Personagem, inclusive controlado pelo mestre, abre a
                          sala; o último a sair a cobre novamente.
                        </p>
                        {(scene.vision_areas || []).map((area, index) => (
                          <div className="vt-room-row" key={index}>
                            <span>
                              Sala {index + 1} · {area.w} × {area.h}
                            </span>
                            <button
                              type="button"
                              disabled={disabled}
                              aria-label={`Remover sala ${index + 1}`}
                              onClick={() =>
                                table.updateScene(scene, {
                                  vision_areas: scene.vision_areas.filter(
                                    (_, i) => i !== index,
                                  ),
                                })
                              }
                            >
                              Remover
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                    <label className="vt-check">
                      <input
                        type="checkbox"
                        checked={scene.grid_visible}
                        disabled={disabled}
                        onChange={(e) =>
                          table.updateScene(scene, {
                            grid_visible: e.target.checked,
                          })
                        }
                      />
                      Mostrar grade
                    </label>
                    <div className="vt-button-row">
                      <button
                        type="button"
                        disabled={disabled || !scene.fog?.length}
                        onClick={() =>
                          table.updateScene(scene, {
                            fog: scene.fog.slice(0, -1),
                          })
                        }
                      >
                        Revelar última área
                      </button>
                      <button
                        type="button"
                        disabled={disabled || !scene.fog?.length}
                        onClick={() => table.updateScene(scene, { fog: [] })}
                      >
                        Revelar tudo
                      </button>
                    </div>
                  </>
                )}
                {active && (
                  <button
                    className="vt-text-button"
                    type="button"
                    disabled={disabled}
                    onClick={table.hideScene}
                  >
                    Encerrar exibição
                  </button>
                )}
              </div>
            )}
            {manager && <label className="vt-check">
              <input type="checkbox" checked={preview}
                onChange={event => { togglePreview(event.target.checked); if (workspace) setOptionsOpen(false); }} />
              Prévia dos jogadores
            </label>}
            {!manager && (
              <div className="vt-card">
                <h3>Seu personagem</h3>
                <p>{character?.name || "Agente"}</p>
                <button
                  className="vt-primary"
                  type="button"
                  disabled={
                    !scene ||
                    disabled ||
                    artPending ||
                    !scene.allow_player_moves ||
                    tokens.some((t) => t.character_id === character?.id)
                  }
                  onClick={addMyCharacter}
                >
                  Colocar meu personagem
                </button>
                {scene && !scene.allow_player_moves && (
                  <p className="vt-muted">O mestre pausou a movimentação.</p>
                )}
                {ownToken && character?.tokenImage && ownToken.asa_tabletop_player_art?.portrait !== character.tokenImage && (
                  <button type="button" disabled={disabled || artPending}
                    onClick={() => void applySheetTokenImage(ownToken.id, character.tokenImage)}>Aplicar token da ficha</button>
                )}
                {ownToken && <label>Imagem do meu token
                  <input type="file" accept="image/png,.png"
                    disabled={disabled || artPending} onChange={saveOwnTokenArt} />
                  <small>Use um PNG com fundo transparente.</small>
                </label>}
                {ownToken?.asa_tabletop_player_art && <button type="button" disabled={disabled || artPending}
                  onClick={() => void table.setOwnTokenArt(ownToken.id, null)}>Remover imagem do meu token</button>}
              </div>
            )}
            {!preview && <div className="vt-card">
              <h3>
                {master ? "Na cena" : "Seus tokens"}{" "}
                <span className="vt-count">
                  {selectableTokens.length}
                </span>
              </h3>
              <div className="vt-token-list">
                {selectableTokens.map((t) => (
                    <button
                      key={t.id}
                      className={selectedId === t.id ? "is-selected" : ""}
                      type="button"
                      onClick={() => {
                        setSelectedId(t.id);
                        if (selectedId === t.id) inspectToken(t);
                      }}
                    >
                      <span
                        className="vt-avatar"
                        style={{ borderColor: t.color }}
                      >
                        {table.images[t.image_path] || t.image_url ? (
                          <img
                            alt=""
                            src={table.images[t.image_path] || t.image_url}
                          />
                        ) : (
                          t.name[0]
                        )}
                      </span>
                      <span>
                        {t.name}
                        <small>
                          {t.visible ? "" : "Oculto · "}
                          {t.kind === "player"
                            ? "Personagem"
                            : t.kind === "enemy"
                              ? "Ameaça"
                              : "NPC"}
                        </small>
                      </span>
                    </button>
                  ))}
                {!selectableTokens.length && (
                  <p className="vt-muted">{master ? "Nenhum token nesta cena." : "Seu personagem ainda não tem um token visível nesta cena."}</p>
                )}
              </div>
            </div>}
            {selected && manager && !preview && (
              <div className="vt-card">
                <h3>{selected.name}</h3>
                <label>
                  Tipo do token
                  <select
                    value={selected.kind}
                    disabled={disabled}
                    onChange={(e) =>
                      table.updateToken(selected, { kind: e.target.value })
                    }
                  >
                    <option value="player">Personagem</option>
                    <option value="npc">NPC</option>
                    <option value="enemy">Ameaça</option>
                  </select>
                </label>
                <label className="vt-check">
                  <input
                    type="checkbox"
                    disabled={disabled}
                    checked={selected.visible}
                    onChange={(e) =>
                      table.updateToken(selected, { visible: e.target.checked })
                    }
                  />
                  Visível para jogadores
                </label>
                <label>
                  Arte
                  <select
                    aria-label="Arte do token selecionado"
                    value={selected.image_path || ""}
                    disabled={disabled}
                    onChange={(e) =>
                      table.updateToken(selected, {
                        image_path: e.target.value || null,
                        image_url: null,
                      })
                    }
                  >
                    <option value="">Marcador com inicial</option>
                    {art.map((a) => (
                      <option key={a.id} value={a.path}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Controlado por
                  <select
                    disabled={disabled}
                    value={selected.owner_id || ""}
                    onChange={(e) =>
                      table.updateToken(selected, {
                        owner_id: e.target.value || null,
                      })
                    }
                  >
                    <option value="">Apenas mestre</option>
                    {roster.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nome_personagem || "Participante"}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Tamanho
                  <select
                    disabled={disabled}
                    value={selected.size}
                    onChange={(e) => {
                      const size = Number(e.target.value);
                      table.updateToken(selected, {
                        size,
                        ...snapPosition(selected.x, selected.y, scene, size),
                      });
                    }}
                  >
                    {[1, 2, 3, 4].map((n) => (
                      <option key={n} value={n}>
                        {n} × {n} quadrado(s)
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  className="vt-danger"
                  disabled={disabled}
                  onClick={() => table.updateToken(selected, { deleted: true })}
                >
                  Retirar da cena
                </button>
              </div>
            )}
          </section>
          {manager && (
            <div className="vt-preparation" hidden={preview}>
              <details className="vt-card">
                <summary>+ Novo cenário</summary>
                <form onSubmit={createScene} className="vt-form">
                  <label>
                    Nome da cena
                    <input
                      required
                      maxLength={120}
                      value={sceneDraft.name}
                      onChange={(e) =>
                        setSceneDraft((d) => ({ ...d, name: e.target.value }))
                      }
                      placeholder="Ex.: Cozinha Comunitária"
                    />
                  </label>
                  <label>
                    Mapa da biblioteca
                    <select
                      value={sceneDraft.map_path}
                      onChange={(e) =>
                        setSceneDraft((d) => ({ ...d, map_path: e.target.value }))
                      }
                    >
                      <option value="">Sem mapa / usar URL</option>
                      {maps.map((a) => (
                        <option key={a.id} value={a.path}>
                          {a.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Enviar mapa
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      disabled={disabled}
                      onChange={(e) => sendImage(e, "map")}
                    />
                  </label>
                  <label>
                    Ou endereço HTTPS da imagem
                    <input
                      type="url"
                      value={sceneDraft.map_url}
                      disabled={Boolean(sceneDraft.map_path)}
                      onChange={(e) =>
                        setSceneDraft((d) => ({ ...d, map_url: e.target.value }))
                      }
                      placeholder="https://…"
                    />
                  </label>
                  <div className="vt-button-row">
                    <label>
                      Colunas
                      <input
                        required
                        type="number"
                        min={6}
                        max={80}
                        value={sceneDraft.columns}
                        onChange={(e) =>
                          setSceneDraft((d) => ({ ...d, columns: e.target.value }))
                        }
                      />
                    </label>
                    <label>
                      Linhas
                      <input
                        required
                        type="number"
                        min={6}
                        max={80}
                        value={sceneDraft.rows}
                        onChange={(e) =>
                          setSceneDraft((d) => ({ ...d, rows: e.target.value }))
                        }
                      />
                    </label>
                  </div>
                  <button className="vt-primary" disabled={disabled}>
                    Criar cena em preparação
                  </button>
                </form>
              </details>
              <details className="vt-card">
                <summary>+ Token de personagem, NPC ou ameaça</summary>
                <form onSubmit={addToken} className="vt-form">
                  <label>
                    Nome
                    <input
                      required
                      maxLength={120}
                      value={tokenDraft.name}
                      onChange={(e) =>
                        setTokenDraft((d) => ({ ...d, name: e.target.value }))
                      }
                    />
                  </label>
                  <label>
                    Tipo
                    <select
                      value={tokenDraft.kind}
                      onChange={(e) =>
                        setTokenDraft((d) => ({ ...d, kind: e.target.value }))
                      }
                    >
                      <option value="enemy">Ameaça</option>
                      <option value="npc">NPC</option>
                      <option value="player">Personagem</option>
                    </select>
                  </label>
                  <label>
                    Arte da biblioteca
                    <select
                      value={tokenDraft.image_path}
                      onChange={(e) => {
                        const asset = art.find((a) => a.path === e.target.value);
                        setTokenDraft((d) => ({
                          ...d,
                          image_path: e.target.value,
                          name: d.name || asset?.name || "",
                        }));
                      }}
                    >
                      <option value="">Marcador com inicial</option>
                      {art.map((a) => (
                        <option key={a.id} value={a.path}>
                          {a.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Enviar arte
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      disabled={disabled}
                      onChange={(e) => sendImage(e, "token")}
                    />
                  </label>
                  <div className="vt-button-row">
                    <label>
                      Tamanho
                      <select
                        value={tokenDraft.size}
                        onChange={(e) =>
                          setTokenDraft((d) => ({ ...d, size: e.target.value }))
                        }
                      >
                        {[1, 2, 3, 4].map((n) => (
                          <option key={n} value={n}>
                            {n} × {n}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Cor
                      <input
                        type="color"
                        value={tokenDraft.color}
                        onChange={(e) =>
                          setTokenDraft((d) => ({ ...d, color: e.target.value }))
                        }
                      />
                    </label>
                  </div>
                  <label className="vt-check">
                    <input
                      type="checkbox"
                      checked={tokenDraft.visible}
                      onChange={(e) =>
                        setTokenDraft((d) => ({ ...d, visible: e.target.checked }))
                      }
                    />
                    Já revelar aos jogadores
                  </label>
                  <button className="vt-primary" disabled={!scene || disabled}>
                    Adicionar à cena
                  </button>
                </form>
              </details>
              <details className="vt-card">
                <summary>
                  Biblioteca da campanha{" "}
                  <span className="vt-count">{table.assets.length}</span>
                </summary>
                {contentPack === "asa_tower_2077" && <>
                <p className="vt-muted">
                  A.S.A. Tower 2077: artes revisadas e cenários preparados para
                  explorar.
                </p>
                <button
                  type="button"
                  className="vt-primary"
                  disabled={disabled}
                  onClick={async () => {
                    setNotice("");
                    const result = await table.installCampaignPack?.();
                    if (result)
                      setNotice(
                        `${result.scenes} cenário(s) e ${result.assets} arte(s) adicionados; ${result.tokens} token(s) atualizado(s). Escolha uma cena em Direção da cena.`,
                      );
                  }}
                >
                  Adicionar mapas e tokens v6
                </button>
                </>}
                {notice && (
                  <p className="vt-muted" role="status">
                    {notice}
                  </p>
                )}
                <p className="vt-muted">
                  Importe uma pasta com os mapas e as artes da missão selecionada.
                </p>
                <label className="vt-upload-label">
                  Importar pasta da campanha
                  <input
                    type="file"
                    webkitdirectory=""
                    directory=""
                    multiple
                    disabled={disabled}
                    onChange={importFolder}
                  />
                </label>
                {importProgress && (
                  <div role="status">
                    <p>
                      Importando {importProgress.done} de {importProgress.total}{" "}
                      imagens…
                    </p>
                    <progress
                      max={importProgress.total}
                      value={importProgress.done}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        importCancel.current = true;
                      }}
                    >
                      Parar após esta imagem
                    </button>
                  </div>
                )}
                <div className="vt-library">
                  {table.assets.map((a) => (
                    <TabletopAssetThumbnail
                      key={a.id}
                      asset={a}
                      url={table.images[a.path]}
                      ensureImages={table.ensureImages}
                    />
                  ))}
                </div>
              </details>
            </div>
          )}
          </MapOptionsPanel>
        </div>
        {combat && (
          <TabletopCombatDialog open={combatOpen} onClose={() => setCombatOpen(false)} description="Rodadas, iniciativa e ações da missão.">
            {master && combatControls.combatTurnsEnabled !== false && turnState && !turnState.turn_order?.length &&
              <section className="vt-card">
                {scene && scene.id===active?.id ? <>
                  <h3>Participantes da cena</h3>
                  {tokens.filter(t=>!t.deleted).map(t=><div key={t.id} className="turn-roster">
                    <strong>{t.name}</strong>
                    <label><input type="checkbox" checked={excluded.includes(t.id)}
                      onChange={e=>setExcluded(e.target.checked ? [...excluded,t.id] : excluded.filter(id=>id!==t.id))}/> Não combatente</label>
                    {t.kind!=="player" && <label><input type="checkbox" disabled={table.busy} checked={!t.visible}
                      onChange={e=>table.updateToken(t,{visible:!e.target.checked})}/> Oculto dos jogadores</label>}
                  </div>)}
                  <button className="vt-primary" disabled={combat.busy || table.busy}
                    onClick={()=>combat.action("START_SCENE",{sceneId:scene.id,excluded})}>
                    {turnState.initiative_session ? "Atualizar participantes" : "Iniciar combate"}</button>
                </> : <p>Ative a cena na mesa para iniciar o combate.</p>}
              </section>}
            <TabletopCombatPanel key={missionId} combat={combat} manager={manager} preview={preview} userId={userId} character={character} scene={scene} tokens={tokens} onFocusToken={focusToken} onExitPreview={() => togglePreview(false)} {...combatControls}
              renderCharacterPanel={renderSession} />
          </TabletopCombatDialog>
        )}
        {ownSheetOpen && !preview && (character?.id || showSessionSheet) && renderSession &&
          <TabletopCombatDialog open onClose={() => setOwnSheetOpen(false)} title={ownSheetOpen === "toolbar" ? "Ficha" : `Ficha · ${character.name}`}>
            <SessionSheet key={character?.id} renderPanel={renderSession} />
          </TabletopCombatDialog>}
        {monsterToken && <TabletopCombatDialog open onClose={() => setMonsterTokenId(null)} title={`Ficha da ameaça · ${monsterToken.name}`}>
          <MonsterTokenSheet key={monsterToken.id} token={monsterToken} entries={bestiaryEntries}
            combat={combatControls.combatTurnsEnabled !== false ? combat : null} onLogAction={onLogMonsterAction}
            onRemove={async token => {
              const actor = `monster:${token.id}`;
              if (combatControls.combatTurnsEnabled !== false && combat?.state?.participants?.some(entry => entry.userId === actor) &&
                !(await combat.action("LEAVE", { userId: actor }))) return false;
              const removed = await table.updateToken(token, { deleted: true });
              if (removed) setMonsterTokenId(null);
              return removed;
            }} />
        </TabletopCombatDialog>}
        {manager && !preview && contentPack === "asa_tower_2077" && <TabletopCombatDialog open={chromeOpen}
          onClose={() => setChromeOpen(false)} title="Cromo">
          {chromeOpen && <CampaignChromeControls key={missionId} missionId={missionId}
            scene={combatControls.combatTurnsEnabled ? combatEncounterTime(combat?.state) : ""} />}
        </TabletopCombatDialog>}
      </div>
    </section>
  );
}
