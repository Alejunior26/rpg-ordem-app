import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { TabletopView } from "./VirtualTabletop";

const monsterRows = new Map();
vi.mock("../lib/supabase", () => ({ supabase: { from: () => {
  let tokenId, changes;
  const query = {
    eq(key, value) { if (key === "token_id") tokenId = value; return this; },
    select() { return this; },
    insert(values) { tokenId = values.token_id; changes = { revision: 0, ...values }; return this; },
    update(values) { changes = values; return this; },
    async maybeSingle() {
      if (changes) monsterRows.set(tokenId, { ...monsterRows.get(tokenId), ...changes });
      return { data: monsterRows.get(tokenId) || null };
    },
  };
  return query;
} } }));
afterEach(() => { cleanup(); monsterRows.clear(); });

const live = {
  id: "live",
  name: "Em jogo",
  columns: 24,
  rows: 18,
  fog: [],
  grid_visible: true,
  allow_player_moves: true,
};
const prepared = { ...live, id: "prepared", name: "Bastidores" };
const secret = {
  id: "secret",
  scene_id: prepared.id,
  name: "Portador oculto",
  size: 1,
  x: 2,
  y: 2,
  visible: false,
  kind: "enemy",
  color: "#bb8bff",
};
function view(table) {
  return <TabletopView missionId="mission" userId="gm" manager table={table} />;
}
function fixture(overrides = {}) {
  return {
    scenes: [prepared, live],
    tokens: [secret],
    assets: [],
    images: {},
    room: { active_scene_id: live.id },
    loading: false,
    busy: false,
    updateToken: vi.fn(),
    updateScene: vi.fn(),
    ...overrides,
  };
}

it("uses the character-sheet art when the player places a token", async () => {
  const tokenImage = "data:image/png;base64,AAAA";
  const table = fixture({
    addToken: vi.fn().mockResolvedValue({ id: "new-player-token" }),
    setOwnTokenArt: vi.fn().mockResolvedValue(true),
  });
  render(<TabletopView missionId="mission" userId="player" table={table}
    character={{ id: "character", name: "Agente", tokenImage }} />);
  fireEvent.click(screen.getByRole("button", { name: "Colocar meu personagem" }));
  await waitFor(() => expect(table.setOwnTokenArt).toHaveBeenCalledWith("new-player-token", tokenImage));
  expect(table.addToken).toHaveBeenCalledWith(expect.objectContaining({
    scene_id: live.id, character_id: "character", owner_id: "player", kind: "player",
  }));
});

it("can apply sheet artwork to a token already on the map without adding it again", async () => {
  const tokenImage = "data:image/png;base64,AAAA";
  const table = fixture({
    tokens: [{ id: "owned-token", name: "Agente", scene_id: live.id, character_id: "character",
      owner_id: "player", kind: "player", visible: true, x: 1, y: 1, size: 1 }],
    addToken: vi.fn(),
    setOwnTokenArt: vi.fn().mockResolvedValue(true),
  });
  render(<TabletopView missionId="mission" userId="player" table={table}
    character={{ id: "character", name: "Agente", tokenImage }} />);
  fireEvent.click(screen.getByRole("button", { name: "Aplicar token da ficha" }));
  await waitFor(() => expect(table.setOwnTokenArt).toHaveBeenCalledWith("owned-token", tokenImage));
  expect(table.addToken).not.toHaveBeenCalled();
});

it("zooms around the midpoint of two touches without moving tokens and keeps tools in options", async () => {
  const table = fixture();
  const {container} = render(<TabletopView workspace missionId="mission" userId="player" table={table}/>);
  expect(screen.queryByRole("combobox",{name:"Zoom do mapa"})).toBeNull();
  const stage = container.querySelector(".vt-stage");
  stage.getBoundingClientRect = () => ({width:800,height:400,left:0,top:0});
  stage.setPointerCapture = vi.fn();
  function touch(type,id,x){
    const e = new MouseEvent(type,{bubbles:true,cancelable:true,clientX:x,clientY:200});
    Object.assign(e,{pointerType:"touch",pointerId:id,isPrimary:id===1});
    fireEvent(stage,e);
  }
  touch("pointerdown",1,400);
  touch("pointerdown",2,500);
  touch("pointermove",2,600);
  expect(stage.querySelector(".vt-map-size").style.width).toBe("200%");
  touch("pointermove",1,350);
  touch("pointermove",2,550);
  expect(stage.querySelector(".vt-map-size").style.transform).toContain("-50px");
  touch("pointerup",2,550);
  touch("pointerup",1,350);
  expect(table.updateToken).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button",{name:"Opções do mapa"}));
  expect((await screen.findByLabelText("Zoom do mapa")).value).toBe("200");
  fireEvent.click(screen.getByRole("button",{name:"Centralizar"}));
  expect(screen.getByLabelText("Zoom do mapa").value).toBe("100");
});

describe("player preview round trip", () => {
  it("restores the GM scene, token, tool, zoom, scroll and open preparation forms", () => {
    const table = fixture();
    const { container, rerender } = render(view(table));
    fireEvent.change(screen.getByLabelText("Selecionar cenário"), {
      target: { value: prepared.id },
    });
    fireEvent.click(
      within(screen.getByRole("application")).getByRole("button", {
        name: /Portador oculto/,
      }),
    );
    expect(screen.queryByRole("dialog", { name: /Ficha da ameaça/i })).toBeNull();
    fireEvent.change(screen.getByLabelText("Zoom do mapa"), {
      target: { value: "200" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Cobrir área" }));
    const details = screen.getByText("+ Novo cenário").closest("details");
    details.open = true;
    fireEvent.change(screen.getByLabelText("Nome da cena"), {
      target: { value: "Próximo andar" },
    });
    const stage = container.querySelector(".vt-stage");
    stage.scrollLeft = 190;
    stage.scrollTop = 260;
    stage.getBoundingClientRect = () => ({
      left: 0,
      top: 0,
      width: 1000,
      height: 600,
    });
    fireEvent.wheel(stage, { deltaY: -100, clientX: 100, clientY: 100 });
    fireEvent.change(screen.getByLabelText("Zoom do mapa"), {
      target: { value: "200" },
    });
    const camera = container.querySelector(".vt-map-size").style.transform;

    fireEvent.click(screen.getByLabelText("Prévia dos jogadores"));
    expect(
      screen.getByRole("application").getAttribute("aria-label"),
    ).toContain(live.name);
    expect(
      screen.queryByRole("button", { name: /Portador oculto/ }),
    ).toBeNull();
    expect(screen.queryByRole("button", { name: "Cobrir área" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Encerrar exibição" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Revelar última área" })).toBeNull();
    expect(screen.queryByRole("checkbox", { name: "Só o mestre move os tokens" })).toBeNull();
    expect(screen.queryByLabelText("Selecionar cenário")).toBeNull();
    expect(container.querySelector(".vt-preparation").hidden).toBe(true);
    fireEvent.change(screen.getByLabelText("Zoom do mapa"), {
      target: { value: "75" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Régua" }));
    stage.scrollLeft = 0;
    stage.scrollTop = 0;
    rerender(view({ ...table, scenes: [live, prepared] }));
    fireEvent.click(screen.getByLabelText("Prévia dos jogadores"));

    expect(screen.getByLabelText("Selecionar cenário").value).toBe(prepared.id);
    expect(screen.getByLabelText("Zoom do mapa").value).toBe("200");
    expect(
      screen
        .getByRole("button", { name: "Cobrir área" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
    expect(
      within(screen.getByRole("application"))
        .getByRole("button", { name: /Portador oculto/ })
        .classList.contains("selected"),
    ).toBe(true);
    expect(screen.getByLabelText("Arte do token selecionado")).toBeTruthy();
    expect(stage.scrollLeft).toBe(190);
    expect(stage.scrollTop).toBe(260);
    expect(container.querySelector(".vt-map-size").style.transform).toBe(
      camera,
    );
    expect(screen.getByText("+ Novo cenário").closest("details")).toBe(details);
    expect(details.open).toBe(true);
    expect(screen.getByLabelText("Nome da cena").value).toBe("Próximo andar");
    expect(table.updateScene).not.toHaveBeenCalled();
    expect(table.updateToken).not.toHaveBeenCalled();
  });

  it("keeps the implicit GM scene when preview has no scene and a different scene becomes active", () => {
    const table = fixture({ room: null });
    const { rerender } = render(view(table));
    expect(screen.getByLabelText("Selecionar cenário").value).toBe(prepared.id);
    fireEvent.click(screen.getByLabelText("Prévia dos jogadores"));
    expect(
      screen.getByRole("heading", { name: "Aguardando o mestre" }),
    ).toBeTruthy();
    rerender(
      view({
        ...table,
        scenes: [live, prepared],
        room: { active_scene_id: live.id },
      }),
    );
    expect(
      screen.getByRole("application").getAttribute("aria-label"),
    ).toContain(live.name);
    fireEvent.click(screen.getByLabelText("Prévia dos jogadores"));
    expect(screen.getByLabelText("Selecionar cenário").value).toBe(prepared.id);
  });
});

it("links a map enemy to its sheet and keeps live values after reopening", async () => {
  const token = { ...secret, scene_id: live.id, visible: true };
  const monster = {
    id: "portador", name: "Portador", hp: "24 | 12 machucado", movement: "9 m",
    attributes: { FOR: 4 }, traits: ["Presença Perturbadora: Vontade DT 15"],
  };
  const combat = { state: { participants: [] }, action: vi.fn() };
  render(<TabletopView missionId="mission" userId="gm" manager table={fixture({ tokens: [token] })}
    bestiaryEntries={[monster]} combat={combat} />);
  const board = within(screen.getByRole("application"));
  fireEvent.click(board.getByRole("button", { name: /Portador oculto/ }));
  expect(screen.queryByRole("dialog", { name: /Ficha da ameaça/ })).toBeNull();
  fireEvent.click(board.getByRole("button", { name: /Portador oculto/ }));
  const dialog = within(screen.getByRole("dialog", { name: /Ficha da ameaça/ }));
  fireEvent.change(await dialog.findByLabelText("Ficha do bestiário"), { target: { value: monster.id } });
  fireEvent.click(dialog.getByRole("button", { name: "Vincular ao token" }));
  await dialog.findByText("Vontade DT 15");
  expect(dialog.getByText("4")).toBeTruthy();
  fireEvent.click(dialog.getByRole("button", { name: "Reduzir PV atual" }));
  await waitFor(() => expect(dialog.getByLabelText("PV atual").value).toBe("23"));
  fireEvent.click(dialog.getByRole("button", { name: "Reduzir Deslocamento atual (m)" }));
  await waitFor(() => expect(dialog.getByLabelText("Deslocamento atual (m)").value).toBe("7.5"));
  fireEvent.click(dialog.getByRole("button", { name: "Adicionar token ao combate" }));
  expect(combat.action).toHaveBeenCalledWith("JOIN", { userId: `monster:${token.id}`, tokenId: token.id, kind: "monster" });
  fireEvent.click(dialog.getByRole("button", { name: /Fechar ficha da ameaça/i }));
  fireEvent.keyDown(board.getByRole("button", { name: /Portador oculto/ }), { key: "Enter" });
  expect((await screen.findByLabelText("PV atual")).value).toBe("23");
});

it("hides master map controls when a privileged account enters as a player", () => {
  render(<TabletopView missionId="mission" userId="gm" manager playerView table={fixture()} />);
  expect(screen.getByText("Jogador conectado")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Encerrar exibição" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Revelar última área" })).toBeNull();
  expect(screen.queryByRole("checkbox", { name: "Só o mestre move os tokens" })).toBeNull();
  expect(screen.queryByLabelText("Selecionar cenário")).toBeNull();
});

it("uses the master-only movement flag for the displayed scene while keeping the master in control", () => {
  const enemy = { ...secret, scene_id: live.id, visible: true };
  const table = fixture({ tokens: [enemy] });
  const { rerender } = render(view(table));
  const lock = screen.getByRole("checkbox", { name: "Só o mestre move os tokens" });
  expect(lock.checked).toBe(false);
  fireEvent.click(lock);
  expect(table.updateScene).toHaveBeenCalledWith(live, { allow_player_moves: false });
  const locked = { ...live, allow_player_moves: false };
  rerender(view({ ...table, scenes: [locked] }));
  expect(lock.checked).toBe(true);
  fireEvent.keyDown(within(screen.getByRole("application")).getByRole("button", { name: /Portador oculto/ }), { key: "ArrowRight" });
  expect(table.updateToken).toHaveBeenCalledWith(enemy, { x: 3, y: 2 });
  const own = { ...enemy, id: "own", name: "Agente", kind: "player", owner_id: "player" };
  rerender(<TabletopView missionId="mission" userId="player" table={{ ...table, scenes: [locked], tokens: [enemy, own] }} />);
  expect(screen.queryByRole("checkbox", { name: "Só o mestre move os tokens" })).toBeNull();
  fireEvent.keyDown(within(screen.getByRole("application")).getByRole("button", { name: "Agente" }), { key: "ArrowRight" });
  expect(table.updateToken).toHaveBeenCalledTimes(1);
  expect(within(screen.getByRole("application")).queryByRole("button", { name: /Portador oculto/ })).toBeNull();
});

it("locks movement during initiative, other turns and after finishing, then releases exploration", () => {
  const token = {...secret, scene_id:live.id, name:"Agente", kind:"player", owner_id:"p", character_id:"c", visible:true};
  const table = fixture({tokens:[token]});
  const state = {rodada:1,turn_index:0,turn_order:["p","master"],turn_done_by:[],
    participants:[{kind:"player",userId:"p",characterId:"c",nome:"Agente"}]};
  const show = patch => <TabletopView userId="p" missionId="mission" table={table} character={{id:"c"}}
    combat={{state:{...state,...patch},logs:[]}} />;
  const {rerender} = render(show({turn_index:1}));
  const move = () => fireEvent.keyDown(within(screen.getByRole("application")).getByRole("button",{name:/^Agente/}),{key:"ArrowRight"});
  move();
  rerender(show({turn_order:[],initiative_session:"new"})); move();
  expect(screen.getByText(/Aguardando o mestre definir a iniciativa/)).toBeTruthy();
  expect(screen.queryByLabelText(/Sua iniciativa/)).toBeNull();
  expect(screen.queryByRole("button", {name:"Enviar total"})).toBeNull();
  rerender(show({turn_done_by:["p"]})); move();
  expect(screen.queryByText(/Aguardando o mestre definir a iniciativa/)).toBeNull();
  expect(table.updateToken).not.toHaveBeenCalled();
  rerender(show({})); move();
  rerender(show({turn_order:[],participants:[]})); move();
  expect(table.updateToken).toHaveBeenCalledTimes(2);
});

it("opens turn commands only for the active sheet and targets visible enemies without inspecting them", async () => {
  const action = vi.fn().mockResolvedValue(true);
  const finish = vi.fn();
  const state = { rodada: 2, turn_index: 0, turn_order: ["p","monster:m"], turn_done_by: [],
    participants: [{kind:"player",userId:"p", characterId:"c", nome:"Isa"},
      {kind:"monster",userId:"monster:m", tokenId:"m",nome:"Nome secreto"}] };
  const table = fixture({tokens: [{ ...secret, scene_id:live.id, size:1 },
    {...secret, id:"m", name:"Nome secreto", scene_id:live.id, size:1, visible:true, x:5}]});
  const show = (index, id = "c") => <TabletopView workspace userId="p" missionId="mission" table={table}
    character={{ id, name:"Isa", weapons:[{id:"a",name:"Teste",formula:"1d8+1",extras:[["Mão Pesada",2]]}] }} combat={{action,state:{...state, turn_index:index},logs:[]}}
    renderCharacterPanel={tab => <div>Menu de {tab}</div>} onFinishOwnTurn={finish} />;
  const {rerender} = render(show(0));
  fireEvent.click(screen.getByRole("button",{name:"Atacar"}));
  fireEvent.change(screen.getByLabelText("Ataque"),{target:{value:"a"}});
  fireEvent.change(screen.getByLabelText("Soma dos dados físicos"),{target:{value:"11"}});
  expect(screen.getByText("14 de dano")).toBeTruthy();
  expect(screen.getByRole("button",{name:"Aplicar dano"}).disabled).toBe(true);
  fireEvent.click(screen.getByRole("button",{name:"Escolher alvo no mapa"}));
  const aim = screen.getByRole("button",{name:/Mirar em/});
  const stage = aim.closest(".vt-stage");
  stage.setPointerCapture = vi.fn();
  const mouseDown = () => new MouseEvent("pointerdown",{bubbles:true,cancelable:true,button:0});
  fireEvent(aim, mouseDown());
  expect(stage.setPointerCapture).not.toHaveBeenCalled();
  fireEvent(aim, new MouseEvent("pointerup",{bubbles:true,button:0}));
  fireEvent.click(aim);
  fireEvent.click(screen.getByRole("button",{name:"Aplicar dano"}));
  await screen.findByText(/14 de dano aplicado/);
  expect(action).toHaveBeenCalledWith("DAMAGE",{characterId:"c",tokenId:"m",amount:14,source:"Teste"});
  expect(finish).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button",{name:"Rituais"}));
  fireEvent.click(screen.getByRole("button",{name:"Escolher alvo no mapa"}));
  const targets = screen.getAllByRole("button",{name:/Mirar em/});
  expect(targets).toHaveLength(1);
  fireEvent.click(targets[0]);
  expect(screen.getByRole("button",{name:/Inimigo 1/})).toBeTruthy();
  expect(screen.queryByText(/Nome secreto/)).toBeNull();
  fireEvent.click(screen.getByRole("button",{name:"Encerrar turno"}));
  expect(finish).toHaveBeenCalledTimes(1);
  rerender(show(1));
  expect(screen.queryByRole("button",{name:"Encerrar turno"})).toBeNull();
  expect(screen.getByRole("button",{name:"Reações"})).toBeTruthy();
  rerender(show(0,"other"));
  expect(screen.queryByLabelText("Comandos de turno")).toBeNull();
});

it("links the GM turn menu to the active threat", async () => {
  const table = fixture({tokens:[{...secret,id:"m",scene_id:live.id,name:"Eco",size:1}]});
  const state = {rodada:1,turn_index:0,turn_order:["monster:m"],turn_done_by:[],
    participants:[{kind:"monster",tokenId:"m",userId:"monster:m",nome:"Eco"}]};
  render(<TabletopView workspace manager missionId="mission" userId="gm" table={table} combat={{state,logs:[]}} />);
  fireEvent.click(screen.getByRole("button",{name:"Ações e ficha da ameaça"}));
  expect(await screen.findByText("Ficha da ameaça · Eco")).toBeTruthy();
});
