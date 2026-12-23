import React from 'react';
import { render, screen, fireEvent, waitFor, cleanup, act, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import App from './App';
const fake = vi.hoisted(() => ({ user: {id: '00000000-0000-4000-8000-000000000001', email: 'player@example.test'}, rpc: vi.fn(), channels: [], logs: [], role: 'player', sheet: {}, state: null, logError: null, noCharacters: false, contentPack: 'generic', bestiary: [], profiles: [], characterOwner: null, missionCreator: null, combatTurns: true, createdMission: null, missingCombatColumn: false }));
const userId = '00000000-0000-4000-8000-000000000001';
const missionId = '00000000-0000-4000-8000-000000000010';
const characterId = '00000000-0000-4000-8000-000000000020';
const scene = { id: 'scene', columns: 24, rows: 18, fog: [], grid_visible: true, allow_player_moves: true };
const ritualKnife = { id: 71, nome: 'Faca', grupo: 'Armas Corpo a Corpo', cat: 0, espacos: 1 };
const component = (elemento, id = 72) => ({ id, nome: 'Componentes Ritualísticos', elemento, cat: 0, espacos: 1 });
vi.mock('./auth/AuthProvider', () => ({useAuth: () => ({user: fake.user, role: fake.role, loading: false, signOut: vi.fn()})}));
vi.mock('./hooks/useTabletop', () => ({ useTabletop: () => ({ scenes: [scene], tokens: fake.tokens, images: {}, assets: [], room: {active_scene_id:'scene'}, loading: false, busy: false }) }));
vi.mock('./lib/supabase', () => ({supabase: {
  rpc: (...args) => args[0] === "asa_turn_budget" ? {data:{ticket:"test",revision:args[1].p_op==="finish"?1:0,state:args[1].p_state || {}}} : fake.rpc(...args),
  channel: (name) => { const ch = {name, handlers: [], on(event, config, handler) {this.handlers.push({event, config, handler}); return this;}, subscribe() {return this;} }; fake.channels.push(ch); return ch; },
  removeChannel: vi.fn(),
  from: (table) => {
    let insert;
    let columns;
    const filters = [];
    const builder = {select(value){columns=value;return this;},eq(k,v){filters.push([k,v]);return this;},gte(){return this;},order(){return this;},limit(){return this;},insert(rows){insert=rows; return this;},single() {
      const row = Array.isArray(insert) ? insert[0] : insert;
      if (table === 'missions') fake.createdMission = row;
      return Promise.resolve({ data: { id: '00000000-0000-4000-8000-000000000021', revision: 0, ...row }, error: null });
    },then(resolve) {
      if (table === 'missions' && fake.missingCombatColumn && columns?.includes('combat_turns_enabled')) {
        return Promise.resolve({ data: null, error: { code: '42703', message: 'column missions.combat_turns_enabled does not exist' } }).then(resolve);
      }
      const mission={id:missionId,name:'Missão de teste',content_pack:fake.contentPack,created_by:fake.missionCreator,
        ...(!fake.missingCombatColumn && {combat_turns_enabled:fake.combatTurns})};
      let data=table==='missions'?[mission]:table==='characters'?(fake.noCharacters?[]:[{id:characterId,owner_id:fake.characterOwner || userId,name:'Agent A',mission_id:fake.independent?null:missionId,revision:0,power_details:fake.sheet.powerDetails,powers:fake.sheet.selectedPowers,sheet_json:{nomePersonagem:'Agent A',pvAtual:11,setupComplete:true,...fake.sheet}}]):table==='profiles'?fake.profiles:table==='asa_combat_log'?fake.logs:table==='asa_mission_bestiary'?fake.bestiary.map(data=>({mission_id:missionId,data})):[];
      if (table === 'asa_mission_members' && fake.characterOwner) {
        data = [{ mission_id: missionId, user_id: fake.characterOwner, role: 'player' }];
      }
      if(insert) {data=insert.map((r,i)=>({...r,id:fake.logs.length+i+1,author_id:userId})); fake.logs=[...data,...fake.logs];}
      if(table!=='asa_combat_log') for(const [k,v] of filters) data=data.filter(r=>r[k]===v);
      return Promise.resolve({data,error:insert?fake.logError:null}).then(resolve);
    }}; return builder;
  },
}}));
beforeEach(() => {
  fake.tokens = [];
  window.localStorage.clear(); fake.role='player'; fake.sheet={}; fake.channels=[]; fake.logs=[]; fake.logError=null; fake.noCharacters=false; fake.independent=false; fake.contentPack='generic'; fake.bestiary=[]; fake.profiles=[]; fake.characterOwner=null; fake.missionCreator=null; fake.combatTurns=true; fake.createdMission=null; fake.missingCombatColumn=false;
  fake.state={mission_id:missionId,version:1,rodada:3,participants:[],turn_order:[],turn_index:0,turn_done_by:[],reset_at:'2026-01-01'};
  fake.rpc.mockReset(); fake.rpc.mockImplementation(async(name,p)=>{
    if(name==='asa_save_character') return {data:{revision:p.p_expected_revision+1}};
    if(name!=='asa_combat_action') return {data:[]};
    if(p.p_event==='JOIN') fake.state={...fake.state,version:2,participants:[{userId,kind:'player',nome:'Agent A'}],turn_order:[userId]};
    if(p.p_event==='TURN_DONE') fake.state={...fake.state,version:3,turn_done_by:[userId]};
    return {data:fake.state,error:null};
  });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });
it('creates a campaign with voice combat when selected', async () => {
  fake.role = 'player';
  render(<App/>);
  await screen.findByRole('heading', { name: 'Agent A' }, { timeout: 5000 });
  fireEvent.click(screen.getByRole('button', { name: 'Campanhas' }));
  fireEvent.click(screen.getByRole('button', { name: 'Nova campanha' }));
  const dialog = within(screen.getByRole('dialog', { name: 'Criar campanha' }));
  expect(dialog.getByRole('radio', { name: /pela mesa virtual/i }).checked).toBe(true);
  fireEvent.change(dialog.getByLabelText('Nome da campanha'), { target: { value: 'Arquivo Fantasma' } });
  fireEvent.click(dialog.getByRole('radio', { name: /por voz/i }));
  fireEvent.click(dialog.getByRole('button', { name: 'Criar campanha' }));
  await screen.findByRole('heading', { name: 'Arquivo Fantasma' });
  expect(screen.getByRole('button', { name: 'Abrir mesa como mestre' })).toBeTruthy();
  expect(fake.createdMission).toMatchObject({ name: 'Arquivo Fantasma', combat_turns_enabled: false });
});

it('keeps the sheet photo separate from the saved PNG token and rejects a JPEG token upload', async () => {
  const image = 'data:image/png;base64,AAAA';
  fake.sheet = { portrait: image, tokenImage: image };
  render(<App />);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  fireEvent.click(await screen.findByRole('button', { name: 'Personagem' }));
  const profile = within(screen.getByRole('region', { name: 'Perfil do personagem' }));
  expect(profile.getByAltText('Token de Agent A').getAttribute('src')).toBe(image);
  const upload = profile.getByLabelText('Imagem do token do personagem');
  expect(upload.accept).toBe('image/png,.png');
  fireEvent.change(upload, { target: { files: [new File(['fake'], 'token.jpeg', { type: 'image/jpeg' })] } });
  expect((await profile.findByRole('alert')).textContent).toContain('PNG com fundo transparente');
  fireEvent.click(profile.getByRole('button', { name: 'Remover token' }));
  expect(profile.getByAltText('Retrato de Agent A').getAttribute('src')).toBe(image);
  await waitFor(() => expect(fake.rpc).toHaveBeenCalledWith('asa_save_character', expect.objectContaining({
    p_sheet: expect.objectContaining({ tokenImage: '', portrait: image }),
  })), { timeout: 2500 });
});

it('loads campaigns and characters when the combat settings column is not available', async () => {
  fake.role = 'admin';
  fake.missingCombatColumn = true;
  render(<App/>);
  await screen.findByRole('heading', { name: 'Agent A' });
  expect(screen.getByText('Missão de teste')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Campanhas' }));
  fireEvent.click(screen.getByRole('button', { name: 'Nova campanha' }));
  const dialog = within(screen.getByRole('dialog', { name: 'Criar campanha' }));
  expect(dialog.queryByRole('radio')).toBeNull();
  fireEvent.change(dialog.getByLabelText('Nome da campanha'), { target: { value: 'Campanha compatível' } });
  fireEvent.click(dialog.getByRole('button', { name: 'Criar campanha' }));
  await screen.findByRole('heading', { name: 'Campanha compatível' });
  expect(fake.createdMission).not.toHaveProperty('combat_turns_enabled');
});

it('blocks conjuration before and between rounds and accumulates PE during an active turn', async () => {
  fake.sheet = { nex: 5, classe: 'Ocultista', peAtual: 6, rituaisSelecionados: ['Arma Atroz'], inventario: [ritualKnife, component('Sangue')] };
  fake.state = { ...fake.state, participants: [{ userId, characterId, nome:'Agent A' }], turn_effort: {} };
  fake.rpc.mockImplementation(async (name,p) => {
    if (name === 'asa_save_character') return { data: { revision: p.p_expected_revision + 1 } };
    if (name === 'asa_spend_turn_pe') {
      fake.state = { ...fake.state, version: 3, turn_effort: { [userId]: { total: 1, ability: 0 } } };
      return { data: { state: fake.state, character: { revision: p.p_expected_revision + 1,
        sheet_json: { ...fake.sheet, peAtual: 5 } } } };
    }
    return { data: name === 'asa_combat_action' ? fake.state : [] };
  });
  render(<App/>);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  fireEvent.click(await screen.findByRole('button', { name: 'Habilidades, Poderes e Rituais' }));
  const cast = screen.getByRole('button', { name: 'Conjurar Arma Atroz' });
  fireEvent.change(screen.getByLabelText('Arma corpo a corpo'), { target: { value: 'item:71' } });
  expect(cast.disabled).toBe(true);
  expect(await screen.findByText(/o mestre precisa iniciar a rodada/i)).toBeTruthy();
  fireEvent.click(cast);
  expect(fake.logs).toHaveLength(0);
  expect(fake.rpc.mock.calls.some(([name]) => name === 'asa_spend_turn_pe')).toBe(false);

  fake.state = { ...fake.state, version: 2, turn_order: [userId] };
  const refresh = () => act(async () => fake.channels.find(channel => channel.name === `combat:${missionId}`).handlers[0].handler());
  await refresh();
  expect(cast.disabled).toBe(false);
  fireEvent.click(cast);
  fireEvent.click(await screen.findByRole('button',{name:/^(Sucesso · conjurar|Confirmar conjuração com perda)/}));
  expect(await screen.findByText('PE gastos neste turno · 1/1')).toBeTruthy();
  expect(cast.disabled).toBe(true);
  expect(fake.rpc).toHaveBeenCalledWith('asa_spend_turn_pe', expect.objectContaining({
    p_character_id: characterId, p_expected_version: 2, p_cost: 1, p_kind: 'ritual',
  }));
  fake.state = { ...fake.state, version: 4, turn_done_by: [userId], turn_effort: {} };
  await refresh();
  expect(cast.disabled).toBe(true);
  expect(screen.getByText(/aguarde o mestre iniciar a próxima rodada/i)).toBeTruthy();

  fake.state = { ...fake.state, version: 5, rodada: fake.state.rodada + 1, turn_done_by: [] };
  await refresh();
  expect(cast.disabled).toBe(false);
});

it('initializes a second sheet at NEX 5 with the selected class resources full', async () => {
  fake.sheet = { nex: 50, pvAtual: 1, peAtual: 1, sanAtual: 1 };
  vi.spyOn(window, 'prompt').mockReturnValue('Agente Novo');
  render(<App/>);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByRole('button', { name: 'Novo personagem' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Próximo' }));
  fireEvent.click(screen.getByRole('button', { name: 'Ocultista' }));
  fireEvent.click(screen.getByRole('button', { name: 'Próximo' }));
  fireEvent.click(screen.getByRole('button', { name: 'Próximo' }));
  fireEvent.click(screen.getByRole('button', { name: 'Iniciar Ficha' }));
  await screen.findByText('A.S.A. BIO-MONITOR');
  await waitFor(() => expect(fake.rpc).toHaveBeenCalledWith('asa_save_character', expect.objectContaining({
    p_name: 'Agente Novo',
    p_sheet: expect.objectContaining({ nex: 5, classe: 'Ocultista', pvAtual: 14, peAtual: 6, sanAtual: 20, setupComplete: true }),
  })));
});

it('allows clearing and typing an attribute on mobile before validating it on blur', async () => {
  const originalWidth = window.innerWidth;
  window.innerWidth = 390;
  try {
    render(<App/>);
    await screen.findByRole('heading', { name: 'Agent A' });
    fireEvent.click(screen.getByText('Abrir ficha'));
    await screen.findByText('A.S.A. BIO-MONITOR');
    const vig = screen.getByText('VIG', { selector: '.asa-attribute-node span' }).closest('.asa-attribute-node');
    fireEvent.click(vig);
    let input = screen.getByLabelText('Editar atributo VIG');
    fireEvent.change(input, { target: { value: '' } });
    expect(input.value).toBe('');
    fireEvent.change(input, { target: { value: '999' } });
    expect(input.value).toBe('99');
    expect(screen.queryByText(/LIMITE ATINGIDO/)).toBeNull();
    fireEvent.blur(input);
    expect(screen.getByText(/LIMITE ATINGIDO/)).toBeTruthy();
    expect(within(vig).getByText('2')).toBeTruthy();
    fireEvent.click(vig);
    input = screen.getByLabelText('Editar atributo VIG');
    fireEvent.change(input, { target: { value: '1' } });
    fireEvent.blur(input);
    expect(within(vig).getByText('1')).toBeTruthy();
  } finally {
    window.innerWidth = originalWidth;
  }
});

it('requires a different recipient before transfer and shows feedback for server errors and success', async () => {
  const nextOwner = '00000000-0000-4000-8000-000000000002';
  fake.role = 'admin';
  fake.profiles = [
    { id: userId, email: 'admin@example.test', role: 'admin' },
    { id: nextOwner, email: 'recipient@example.test', role: 'player' },
  ];
  let transferAttempts = 0;
  fake.rpc.mockImplementation(async (name, args) => {
    if (name !== 'asa_admin_transfer_character') return { data: [] };
    if (++transferAttempts === 1) return { error: { code: '40001' } };
    fake.characterOwner = args.p_new_owner_id;
    return { data: null };
  });
  render(<App />);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByRole('button', { name: 'Administração' }));
  const destination = await screen.findByLabelText('Nova conta para Agent A');
  const submit = screen.getByRole('button', { name: 'Transferir ficha' });
  expect(destination.value).toBe('');
  expect(within(destination).queryByRole('option', { name: 'admin@example.test' })).toBeNull();
  expect(submit.disabled).toBe(true);
  fireEvent.click(submit);
  expect(transferAttempts).toBe(0);
  fireEvent.change(destination, { target: { value: nextOwner } });
  expect(submit.disabled).toBe(false);
  fireEvent.click(submit);
  expect((await screen.findByRole('alert')).textContent).toContain('O dono da ficha mudou em outra sessão.');
  fireEvent.click(submit);
  expect(await screen.findByText('Ficha de Agent A transferida para recipient@example.test.')).toBeTruthy();
  expect(fake.rpc).toHaveBeenCalledWith('asa_admin_transfer_character', {
    p_character_id: characterId, p_previous_owner_id: userId, p_new_owner_id: nextOwner,
  });
  expect((await screen.findByLabelText('Nova conta para Agent A')).value).toBe('');
});

async function openTable() {
  render(<App/>);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  fireEvent.click(await screen.findByTitle('Mesa virtual'));
  // The first visit loads the tabletop chunk; wait for the route to be ready on CI.
  fireEvent.click(await screen.findByRole('button',{name:'Abrir combate'},{timeout:5000}));
  await screen.findByRole('dialog',{name:'Combate'});
  await screen.findByText('Combate · Rodada 3');
}
it('shares the real app combat state between table and combat tab; JOIN forwards the owned character', async () => {
  await openTable();
  fireEvent.click(screen.getByRole('button',{name:'Entrar no combate'}));
  await waitFor(()=>expect(fake.rpc.mock.calls.some(([n,p])=>n==='asa_combat_action'&&p.p_event==='JOIN')).toBe(true));
  const join = fake.rpc.mock.calls.find(([n,p])=>n==='asa_combat_action'&&p.p_event==='JOIN')[1];
  expect(join).toMatchObject({p_mission_id:missionId,p_expected_version:1,p_payload:{userId,characterId}});
  fireEvent.click(await screen.findByRole('button',{name:'Finalizar meu turno'}));
  await screen.findByRole('button',{name:'Turno já finalizado'});
  fireEvent.click(screen.getByRole('button',{name:'Fechar combate'}));
  fireEvent.click(screen.getByRole('button', {name:'Voltar ao site'}));
  fireEvent.click(screen.getByTitle('Mesa de Combate'));
  expect(await screen.findByText('Finalizou o turno.')).toBeTruthy();
  fireEvent.click(screen.getByTitle('Mesa virtual'));
  fireEvent.click(await screen.findByRole('button',{name:'Abrir combate'}));
  await screen.findByRole('button',{name:'Turno já finalizado'});
  expect(fake.channels.filter(ch=>ch.name===`combat:${missionId}`)).toHaveLength(1);
});
it('updates the table after a remote mission Realtime invalidation without another subscription', async () => {
  await openTable();
  fake.state={...fake.state,rodada:4,version:2,participants:[{userId,kind:'player',nome:'Agent A'}],turn_order:[userId]};
  await act(async()=>fake.channels.find(ch=>ch.name===`combat:${missionId}`).handlers[0].handler());
  await screen.findByText('Combate · Rodada 4');
  expect(screen.getByRole('button',{name:'Finalizar meu turno'}).disabled).toBe(false);
  expect(fake.channels.filter(ch => ch.name === `combat:${missionId}`)).toHaveLength(1);
});
it('opens the original character controls inside the table without navigating away', async () => {
  await openTable();
  fireEvent.change(screen.getByLabelText('Área de ação'),{target:{value:'status'}});
  const session = within(screen.getByRole('region', {name:'Ficha de sessão'}));
  expect(session.getByText('Defesa')).toBeTruthy();
  expect(session.getByText('Desloc.')).toBeTruthy();
  expect(session.queryByText('A.S.A. BIO-MONITOR')).toBeNull();
  expect(session.getByRole('button',{name:'Reduzir 1 de PV'})).toBeTruthy();
  expect(screen.getByRole('region',{name:'Mesa virtual'})).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Área de ação'),{target:{value:'classe'}});
  expect(screen.getByRole('button', { name: 'Usar Ataque Especial · 2 PE' })).toBeTruthy();
  expect(screen.queryByText('Encerrar turno atual (Mestre)')).toBeNull();
  expect(screen.queryByText('Direção do combate (Mestre)')).toBeNull();
});

it('offers visible enemy tokens to powers in the table without exposing hidden enemies or private names', async () => {
  fake.sheet = { nex: 15, classe: 'Combatente', peAtual: 6, selectedPowers: ['Tiro de Cobertura'] };
  fake.tokens = [
    { id: 'open-enemy', scene_id: scene.id, kind: 'enemy', name: 'Sentinela secreta', visible: true, x: 2, y: 4, size: 1 },
    { id: 'hidden-enemy', scene_id: scene.id, kind: 'enemy', name: 'Emboscada', visible: false, x: 3, y: 4, size: 1 },
  ];
  await openTable();
  fireEvent.change(screen.getByLabelText('Área de ação'), { target: { value: 'classe' } });
  const panel = within(screen.getByText('Usar Tiro de Cobertura').closest('details'));
  fireEvent.click(panel.getByText('Usar Tiro de Cobertura'));
  const target = panel.getByLabelText('Pessoa ou criatura');
  expect([...target.options].map(option => option.value)).toEqual(['', 'enemy:open-enemy', 'scene:']);
  expect(within(target).getByRole('option', { name: 'Inimigo 1 · coluna 3, linha 5' })).toBeTruthy();
});

it.each(['dm', 'admin'])('lets a %s without a personal character add an NPC and set initiative directly from the table', async (role) => {
  const alert=vi.spyOn(window,'alert').mockImplementation(()=>{});
  fake.role=role; fake.noCharacters=true;
  fake.missionCreator = userId;
  fake.rpc.mockImplementation(async(name,p)=>{
    if(name!=='asa_combat_action') return {data:[]};
    if(p.p_event==='START_SCENE') fake.state={...fake.state,version:fake.state.version+1,participants:[{userId:'npc:token',nome:'Sentinela de teste'}]};
    if(p.p_event==='SET_ORDER') fake.state={...fake.state,version:fake.state.version+1,turn_order:p.p_payload.order,turn_index:0,turn_done_by:[]};
    return {data:fake.state,error:null};
  });
  render(<App/>);
  fireEvent.click(screen.getByRole('button',{name:'Campanhas'}));
  fireEvent.click(await screen.findByRole('button',{name:'Acessar Missão de teste'}));
  fireEvent.click(await screen.findByRole('button',{name:'Abrir mesa como mestre'}));
  fireEvent.click(within(screen.getByRole('navigation',{name:'Abas do mestre'})).getByRole('button',{name:'Mesa virtual'}));
  fireEvent.click(await screen.findByRole('button',{name:'Abrir combate'}));
  const direction=await screen.findByText('Direção do combate (Mestre)');
  expect(direction.closest('details').open).toBe(true);
  expect(screen.queryByText('Ações e ficha na mesa')).toBeNull();
  expect(screen.queryByPlaceholderText('Nome do monstro/NPC')).toBeNull();
  fireEvent.click(screen.getByRole('button',{name:'Iniciar combate'}));
  const initiative=await screen.findByRole('spinbutton',{name:'Iniciativa de Sentinela de teste'});
  fireEvent.change(initiative, { target: { value: '12' } });
  expect(fake.rpc.mock.calls.some(([,p])=>p?.p_event==='START_SCENE' && p.p_payload.sceneId==='scene')).toBe(true);
  const define=screen.getByRole('button',{name:'Iniciar rodada com esta ordem'});
  await waitFor(()=>expect(define.matches(':disabled')).toBe(false));
  fireEvent.click(define);
  await waitFor(()=>expect(fake.rpc.mock.calls.some(([n,p])=>n==='asa_combat_action'&&p.p_event==='SET_ORDER')).toBe(true));
  const order=fake.rpc.mock.calls.find(([n,p])=>n==='asa_combat_action'&&p.p_event==='SET_ORDER')[1];
  expect(order.p_mission_id).toBe(missionId);
  expect(order.p_payload.order).toEqual(['npc:token']);
  expect(order.p_payload.initiative).toEqual({'npc:token':12});
  await waitFor(()=>expect(screen.getByRole('button',{name:'Encerrar turno atual (Mestre)'}).disabled).toBe(false));
  expect(fake.rpc.mock.calls.some(([name])=>name==='asa_save_character')).toBe(false);
  expect(alert).not.toHaveBeenCalled();
});

it('executes the original ability handler from the table and reports a rejected log without success', async () => {
  fake.sheet = { nex: 10 };
  const alert=vi.spyOn(window,'alert').mockImplementation(()=>{});
  await openTable();
  fireEvent.click(screen.getByRole('button',{name:'Entrar no combate'}));
  await screen.findByRole('button',{name:'Finalizar meu turno'});
  fireEvent.change(screen.getByLabelText('Área de ação'),{target:{value:'classe'}});
  fake.logError={code:'42501'};
  fireEvent.click(screen.getAllByText('ENVIAR PRO LOG')[0]);
  await screen.findAllByText('A mensagem não foi salva no histórico. Verifique a conexão.');
  expect(alert).not.toHaveBeenCalled();
  fake.logError=null;
  fireEvent.click(screen.getAllByText('ENVIAR PRO LOG')[0]);
  await waitFor(()=>expect(alert).toHaveBeenCalledOnce());
  expect(fake.logs[0]).toMatchObject({mission_id:missionId,personagem:'Agent A',rodada:3,author_id:userId});
  expect(fake.logs[0].acao).toContain('Usou a habilidade:');
  expect(screen.getByRole('region',{name:'Mesa virtual'})).toBeTruthy();
  alert.mockRestore();
});

it.each([
  ['Universitário', 'PE', 23],
  ['Desgarrado', 'PV', 51],
  ['Vítima', 'Sanidade (SAN)', 29],
])('applies the book resource cap for %s on an existing sheet', async (origin, resource, maximum) => {
  fake.sheet = { nex: 25, origin };
  render(<App/>);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  expect((await screen.findByRole('group', { name: resource })).querySelector('.sheet-resource-value').textContent)
    .toMatch(new RegExp(`/\\s*${maximum}$`));
});

it('includes the full Casca Grossa benefit from Versatilidade', async () => {
  fake.sheet = { nex: 50, trilha: 'Aniquilador', versatility: { kind: 'trail', name: 'Tropa de Choque' } };
  render(<App/>);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  expect((await screen.findByRole('group', { name: 'PV' })).querySelector('.sheet-resource-value').textContent).toMatch(/\/\s*86$/);
});

it('charges Perito and Eclético in voice mode and uses the in-person Perito die', async () => {
  fake.combatTurns = false;
  fake.sheet = { nex: 25, classe: 'Especialista', origin: 'Vítima', peAtual: 9 };
  render(<App/>);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  fireEvent.click(await screen.findByRole('button', { name: 'Habilidades, Poderes e Rituais' }));
  const perito = screen.getByRole('button', { name: 'Usar Perito · 2 PE' }).closest('form');
  const controls = within(perito);
  fireEvent.change(controls.getByLabelText('1ª perícia de Perito'), { target: { value: 'Reflexos' } });
  expect(within(controls.getByLabelText('2ª perícia de Perito')).queryByRole('option', { name: 'Reflexos' })).toBeNull();
  fireEvent.change(controls.getByLabelText('2ª perícia de Perito'), { target: { value: 'Vontade' } });
  fireEvent.change(controls.getByLabelText('Perícia do teste'), { target: { value: 'Vontade' } });
  fireEvent.change(controls.getByLabelText('Custo e bônus'), { target: { value: '3' } });
  const peritoUse = controls.getByRole('button', { name: 'Usar Perito · 3 PE' });
  const die = controls.getByLabelText('Resultado do d8 na mesa');
  expect(peritoUse.disabled).toBe(true);
  fireEvent.change(die, { target: { value: '9' } });
  expect(peritoUse.disabled).toBe(true);
  expect(fake.logs).toHaveLength(0);
  fireEvent.change(die, { target: { value: '5' } });
  fireEvent.click(peritoUse);
  await controls.findByText(/Vontade recebe \+5 \(1d8\) neste teste/);
  expect(fake.logs[0].acao).toContain('[-3 PE]');
  expect(die.value).toBe('');

  const eclectic = screen.getByRole('button', { name: 'Usar Eclético · 2 PE' }).closest('form');
  fireEvent.change(within(eclectic).getByLabelText('Perícia do teste'), { target: { value: 'Acrobacia' } });
  fireEvent.click(within(eclectic).getByRole('button', { name: 'Usar Eclético · 2 PE' }));
  await within(eclectic).findByText(/Acrobacia recebe Treinado neste teste/);
  expect(fake.logs[0].acao).toContain('[-2 PE]');
  fireEvent.click(screen.getByTitle('Bio-Monitor'));
  expect(screen.getByRole('group', { name: 'PE' }).textContent).toMatch(/4\s*\//);
});

it('records a manually entered d20 with the installed chrome bonus', async () => {
  fake.contentPack = 'asa_tower_2077';
  fake.sheet = { nex: 30, gear: { installed: [1] } };
  render(<App/>);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  fireEvent.click(await screen.findByText('Cromo e Véus'));
  fireEvent.change(screen.getByLabelText('Teste de perícia'), { target: { value: 'Atletismo' } });
  const record = screen.getByRole('button', { name: 'Registrar resultado' });
  expect(record.disabled).toBe(true);
  fireEvent.change(screen.getByLabelText(/Resultado do d20 na mesa/), { target: { value: '12' } });
  fireEvent.click(record);
  await screen.findByText(/Atletismo · d20 informado 12 .* \(\+2 Antebraço\)/);
  expect(fake.logs[0].acao).toContain('d20 informado 12');
});

it('counts Segurar o Gatilho from the attacks already made and requires each new hit', async () => {
  fake.combatTurns = false;
  fake.sheet = { nex: 60, peAtual: 12, selectedPowers: ['', '', '', 'Segurar o Gatilho'],
    inventario: [{ id: 1, nome: 'Pistola', grupo: 'Armas de Fogo', cat: 1, espacos: 1 }] };
  render(<App/>);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  fireEvent.click(await screen.findByRole('button', { name: 'Habilidades, Poderes e Rituais' }));
  fireEvent.change(screen.getByLabelText('Arma de fogo'), { target: { value: '1' } });
  fireEvent.change(screen.getByLabelText('Alvo do ataque'), { target: { value: 'Sentinela' } });
  const hit = screen.getByLabelText('O último ataque acertou');
  const first = screen.getByRole('button', { name: 'Registrar ataque adicional · 2 PE' });
  expect(first.disabled).toBe(true);
  fireEvent.click(hit);
  fireEvent.click(first);
  const second = await screen.findByRole('button', { name: 'Registrar ataque adicional · 4 PE' });
  expect(second.disabled).toBe(true);
  expect(screen.getByLabelText('Alvo do ataque').disabled).toBe(true);
  fireEvent.click(hit);
  fireEvent.click(second);
  await screen.findByRole('button', { name: 'Registrar ataque adicional · 6 PE' });
  expect(fake.logs.map(log => log.acao)).toEqual([
    'Usou Segurar o Gatilho. Ataque adicional com Pistola contra Sentinela. [-4 PE]',
    'Usou Segurar o Gatilho. Ataque adicional com Pistola contra Sentinela. [-2 PE]',
  ]);
});

it('shows revised monster actions and their conditions for an old saved encounter and logs the revised text', async () => {
  fake.role = 'dm';
  fake.missionCreator = userId; fake.contentPack='asa_tower_2077';
  fake.bestiary=[{id:'maestro',actions:[{name:'Fechar o Palco',type:'Completa',text:'Não causa dano, não atordoa e não convoca Portadores. Tecnologia DT 20.',condition_ids:['cego']}]}];
  const legacy = { id: 'maestro', actions: [{ name: 'Fechar o Palco', type: 'Completa', text: 'Texto antigo: convoca 1 Portador em 1d3 rodadas.' }] };
  fake.state.participants = [{ userId: 'monster:maestro:legacy', nome: 'Maestro em cena', kind: 'monster', monsterId: 'maestro', monster: legacy }];
  const before = JSON.stringify(fake.state.participants);
  render(<App/>);
  fireEvent.click(screen.getByRole('button',{name:'Campanhas'}));
  fireEvent.click(await screen.findByRole('button',{name:'Acessar Missão de teste'}));
  fireEvent.click(await screen.findByRole('button',{name:'Abrir mesa como mestre'}));
  fireEvent.click(within(screen.getByRole('navigation',{name:'Abas do mestre'})).getByRole('button',{name:'Mesa virtual'}));
  fireEvent.click(await screen.findByRole('button',{name:'Abrir combate'}));
  const button = await screen.findByRole('button', { name: 'Usar Fechar o Palco de Maestro em cena' });
  expect(screen.queryByText(/Texto antigo:/)).toBeNull();
  const card = button.closest('.combat-monster-action');
  expect(card.textContent).toContain('Não causa dano, não atordoa e não convoca Portadores');
  expect(card.textContent).toContain('Tecnologia DT 20');
  expect(card.querySelector('summary').textContent).toContain('Ver condições: Cego');
  expect(card.querySelector('details').textContent).toContain('50% de chance de erro');
  fireEvent.click(button);
  await waitFor(() => expect(fake.logs.some((log) => log.acao.includes('Fechar o Palco') && log.acao.includes('não convoca Portadores'))).toBe(true));
  expect(JSON.stringify(fake.state.participants)).toBe(before);
  expect(fake.rpc.mock.calls.some(([name, args]) => name === 'asa_combat_action' && args.p_event !== 'READ')).toBe(false);
});
it('opens detailed skills from the desktop Bio-Monitor and keeps the skills icon on mobile', async () => {
  const originalWidth = window.innerWidth;
  window.innerWidth = 1440;
  try {
    render(<App/>);
    await screen.findByRole('heading', { name: 'Agent A' });
    fireEvent.click(screen.getByText('Abrir ficha'));
    const skills = await screen.findByRole('region', { name: 'Perícias da ficha' });
    const monitor = screen.getByRole('region', { name: 'Bio-Monitor' });
    expect(skills.parentElement).toBe(monitor.parentElement);
    expect(screen.getByRole('group', { name: 'Sanidade (SAN)' })).toBeTruthy();
    const nav = within(screen.getByRole('navigation', { name: 'Navegação da ficha' }));
    expect(nav.queryByTitle('Perícias')).toBeNull();
    fireEvent.click(within(skills).getByRole('button', { name: 'Ver detalhado' }));
    expect(screen.queryByRole('region', { name: 'Bio-Monitor' })).toBeNull();
    expect(screen.getByRole('table', { name: 'Tabela de perícias' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Voltar ao Bio-Monitor' }));
    expect(screen.getByRole('region', { name: 'Bio-Monitor' })).toBeTruthy();
    window.innerWidth = 1024;
    fireEvent(window, new Event('resize'));
    await waitFor(() => expect(screen.queryByRole('table', { name: 'Tabela de perícias' })).toBeNull());
    expect(nav.queryByTitle('Perícias')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Ver detalhado' }));
    expect(screen.getByRole('table', { name: 'Tabela de perícias' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Voltar ao Bio-Monitor' }));
    expect(screen.getByText('A.S.A. BIO-MONITOR')).toBeTruthy();
    window.innerWidth = 820;
    fireEvent(window, new Event('resize'));
    expect(await nav.findByTitle('Perícias')).toBeTruthy();
    expect(screen.getByText('A.S.A. BIO-MONITOR')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Ver detalhado' })).toBeNull();
    fireEvent.click(nav.getByTitle('Perícias'));
    expect(screen.getByRole('table', { name: 'Tabela de perícias' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Voltar ao Bio-Monitor' })).toBeNull();
  } finally {
    window.innerWidth = originalWidth;
  }
});
it.each([390, 1440])('calculates defense reactions from sheet bonuses at %ipx', async (width) => {
  const originalWidth = window.innerWidth;
  window.innerWidth = width;
  fake.sheet = {
    nex: 35,
    trilha: 'Tropa de Choque',
    classSkillChoices: ['Luta', 'Fortitude'],
    defArmadura: 5,
    defOutros: 1,
  };
  try {
    render(<App/>);
    await screen.findByRole('heading', { name: 'Agent A' });
    fireEvent.click(screen.getByText('Abrir ficha'));
    const firstView = await screen.findByRole('region', { name: 'Reações de defesa' });
    expect(firstView.textContent).toContain('Requer Reflexos treinado');
    expect(firstView.textContent).toContain('7 de RD corpo a corpo');
    expect(firstView.textContent).toContain('1d20 + 5');

    fireEvent.click(width <= 900 ? screen.getByTitle('Perícias') : screen.getByRole('button', { name: 'Ver detalhado' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Grau de Reflexos' }), { target: { value: 'veterano' } });
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Outros bônus de Reflexos' }), { target: { value: '2' } });
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Outros bônus de Fortitude' }), { target: { value: '3' } });
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Outros bônus de Luta' }), { target: { value: '2' } });
    fireEvent.click(screen.getByTitle('Bio-Monitor'));
    const reactions = await screen.findByRole('region', { name: 'Reações de defesa' });
    expect(reactions.textContent).toContain('30 de Defesa');
    expect(reactions.textContent).toContain('10 de RD corpo a corpo');
    expect(reactions.textContent).toContain('1d20 + 7');
  } finally {
    window.innerWidth = originalWidth;
  }
});

it('enforces the class and Intellect quota for skill promotions', async () => {
  fake.sheet = {
    nex: 35,
    origin: 'Desgarrado',
    originLocked: true,
    classSkillChoices: ['Luta', 'Reflexos'],
    skillStates: { Atletismo: { treino: 'treinado', outros: 0 } },
  };
  render(<App/>);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  fireEvent.click(await screen.findByRole('button', { name: 'Ver detalhado' }));
  const grade = name => screen.getByRole('combobox', { name: `Grau de ${name}` });
  for (const name of ['Fortitude', 'Sobrevivência', 'Luta', 'Reflexos']) {
    fireEvent.change(grade(name), { target: { value: 'veterano' } });
    expect(grade(name).value).toBe('veterano');
  }
  fireEvent.change(grade('Atletismo'), { target: { value: 'veterano' } });
  expect(grade('Atletismo').value).toBe('treinado');
  expect(screen.getByText(/limite de aumentos de Grau/)).toBeTruthy();
  fireEvent.change(grade('Reflexos'), { target: { value: 'treinado' } });
  fireEvent.change(grade('Atletismo'), { target: { value: 'veterano' } });
  expect(grade('Atletismo').value).toBe('veterano');
});

it('shows the shared NEX 70 promotion limit and allows reallocating a Veteran increase to Expert', async () => {
  fake.sheet = {
    nex: 70,
    origin: 'Militar',
    classSkillChoices: ['Luta', 'Fortitude'],
    attrs: { FOR: 4, AGI: 4, INT: 0, VIG: 2, PRE: 0 },
    skillStates: {
      Pontaria: { treino: 'expert', outros: 0 },
      Luta: { treino: 'veterano', outros: 0, trainingSteps: ['veterano'] },
      Reflexos: { treino: 'veterano', outros: 0, trainingSteps: ['treinado', 'veterano'] },
    },
  };
  render(<App />);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  fireEvent.click(await screen.findByRole('button', { name: 'Ver detalhado' }));
  const grade = name => screen.getByRole('combobox', { name: `Grau de ${name}` });
  const budget = screen.getByText('Aumentos de grau da classe').parentElement;

  expect(budget.textContent).toContain('Veterano 3/3 · Expert 1/1 · 0 vagas');
  fireEvent.change(grade('Luta'), { target: { value: 'expert' } });
  expect(grade('Luta').value).toBe('veterano');
  expect(screen.getByText(/Veterano e Expert compartilham as vagas do NEX 70%/)).toBeTruthy();

  fireEvent.change(grade('Reflexos'), { target: { value: 'treinado' } });
  expect(budget.textContent).toContain('Veterano 2/3 · Expert 1/2 · 1 vaga');
  fireEvent.change(grade('Luta'), { target: { value: 'expert' } });
  expect(grade('Luta').value).toBe('expert');
  expect(budget.textContent).toContain('Veterano 2/2 · Expert 2/2 · 0 vagas');
});

it('offers a replacement training slot when class and origin both grant Pontaria', async () => {
  fake.sheet = {
    origin: 'Militar', originLocked: true, classSkillChoices: ['Pontaria', 'Reflexos'],
    attrs: { FOR: 2, AGI: 2, INT: 0, VIG: 2, PRE: 2 },
    skillStates: { Atletismo: { treino: 'treinado', outros: 0 } },
  };
  render(<App/>);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  fireEvent.click(await screen.findByRole('button', { name: 'Ver detalhado' }));
  expect(screen.getByText(/4\s*\/\s*5/)).toBeTruthy();
  const grade = screen.getByRole('combobox', { name: 'Grau de Acrobacia' });
  fireEvent.change(grade, { target: { value: 'treinado' } });
  expect(grade.value).toBe('treinado');
  expect(screen.getByText(/5\s*\/\s*5/)).toBeTruthy();
  const extra = screen.getByRole('combobox', { name: 'Grau de Investigação' });
  fireEvent.change(extra, { target: { value: 'treinado' } });
  expect(extra.value).toBe('destreinado');
});

it('links two training choices to their power and restores the underlying grades on removal', async () => {
  fake.sheet = {
    nex: 45, origin: 'Militar', originLocked: true, classSkillChoices: ['Pontaria', 'Reflexos'],
    selectedPowers: ['', '', 'Treinamento em Perícia'],
  };
  render(<App/>);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  const powers = await screen.findByRole('button', { name: 'Habilidades, Poderes e Rituais' });
  fireEvent.click(powers);
  fireEvent.change(screen.getByLabelText('1ª perícia de Treinamento em Perícia'), { target: { value: 'Pontaria:veterano' } });
  const second = screen.getByLabelText('2ª perícia de Treinamento em Perícia');
  expect(within(second).queryByRole('option', { name: /Pontaria/ })).toBeNull();
  fireEvent.change(second, { target: { value: 'Atletismo:treinado' } });
  fireEvent.click(screen.getByTitle('Bio-Monitor'));
  fireEvent.click(screen.getByRole('button', { name: 'Ver detalhado' }));
  const grade = name => screen.getByRole('combobox', { name: `Grau de ${name}` }).value;
  expect(grade('Pontaria')).toBe('veterano');
  expect(grade('Atletismo')).toBe('treinado');
  fireEvent.click(powers);
  fireEvent.click(screen.getByRole('button', { name: 'Trocar Treinamento em Perícia' }));
  fireEvent.click(screen.getByRole('button', { name: 'Remover escolha atual' }));
  fireEvent.click(screen.getByTitle('Bio-Monitor'));
  fireEvent.click(screen.getByRole('button', { name: 'Ver detalhado' }));
  expect(grade('Pontaria')).toBe('treinado');
  expect(grade('Atletismo')).toBe('destreinado');
});

it('requires a Knowledge power and validates other-class choices in Expansão de Conhecimento', async () => {
  fake.sheet = { nex: 30, selectedPowers: ['Transcender'], selectedParanormalPowers: ['Sensitivo'] };
  render(<App/>);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  fireEvent.click(await screen.findByRole('button', { name: 'Habilidades, Poderes e Rituais' }));
  fireEvent.click(screen.getByRole('button', { name: 'Trocar Sensitivo' }));
  expect(screen.getByRole('button', { name: 'Escolher Expansão de Conhecimento' }).disabled).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Fechar' }));
  fireEvent.click(screen.getByRole('button', { name: 'Abrir biblioteca de poderes' }));
  fireEvent.click(screen.getByRole('button', { name: 'Escolher Transcender' }));
  fireEvent.click(screen.getByRole('button', { name: 'Escolher Expansão de Conhecimento' }));
  fireEvent.click(screen.getByRole('button', { name: 'Escolher poder de outra classe' }));
  const library = within(screen.getByRole('dialog', { name: 'Poderes de outras classes' }));
  expect(library.queryByRole('button', { name: 'Escolher Armamento Pesado' })).toBeNull();
  expect(library.getByRole('button', { name: 'Escolher Hacker' }).disabled).toBe(true);
  fireEvent.click(library.getByRole('button', { name: 'Escolher Balística Avançada' }));
  expect(screen.getByText('Balística Avançada · Especialista')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Trocar Sensitivo' }));
  fireEvent.click(screen.getByRole('button', { name: 'Escolher Afortunado' }));
  expect(screen.queryByText('Balística Avançada · Especialista')).toBeNull();
});

it.each([[0, 15, false], [3, 60, false], [4, 75, true]])('validates training in slot %i acquired at NEX %i', async (slot, milestone, expertAllowed) => {
  fake.sheet = {
    nex: 90, origin: 'Militar', classSkillChoices: ['Pontaria', 'Reflexos'],
    selectedPowers: Array.from({ length: slot + 1 }, (_, index) => index === slot ? 'Treinamento em Perícia' : ''),
    skillStates: { Pontaria: { treino: 'veterano', outros: 0 } },
  };
  render(<App/>);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  fireEvent.click(await screen.findByRole('button', { name: 'Habilidades, Poderes e Rituais' }));
  expect(screen.getByText(`PODER ${slot + 1} · NEX ${milestone}%`)).toBeTruthy();
  const choices = within(screen.getByLabelText('1ª perícia de Treinamento em Perícia'));
  expect(Boolean(choices.queryByRole('option', { name: /Pontaria.*Expert/ }))).toBe(expertAllowed);
});

it('blocks future powers or prerequisites in earlier slots', async () => {
  fake.sheet = { nex: 60, selectedPowers: ['', 'Transcender'], selectedParanormalPowers: ['', 'Sensitivo'] };
  render(<App/>);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  fireEvent.click(await screen.findByRole('button', { name: 'Habilidades, Poderes e Rituais' }));
  const buttons = screen.getAllByRole('button', { name: 'Abrir biblioteca de poderes' });
  fireEvent.click(buttons[0]);
  expect(screen.getByRole('button', { name: 'Escolher Segurar o Gatilho' }).disabled).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Escolher Transcender' }));
  expect(screen.getByRole('button', { name: 'Escolher Expansão de Conhecimento' }).disabled).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Fechar' }));
  fireEvent.click(buttons.at(-1));
  expect(screen.getByRole('button', { name: 'Escolher Segurar o Gatilho' }).disabled).toBe(false);
});

it('explains when Afortunado is too late for a slot and accepts it for Golpe de Sorte in a later slot', async () => {
  fake.sheet = { nex: 45, selectedPowers: ['', 'Transcender'], selectedParanormalPowers: ['', 'Afortunado'] };
  render(<App />);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  fireEvent.click(await screen.findByRole('button', { name: 'Habilidades, Poderes e Rituais' }));
  const [first, third] = screen.getAllByRole('button', { name: 'Abrir biblioteca de poderes' });
  const openParanormal = button => {
    fireEvent.click(button);
    fireEvent.click(screen.getByRole('button', { name: 'Escolher Transcender' }));
  };
  openParanormal(first);
  expect(screen.getByRole('button', { name: 'Escolher Golpe de Sorte' }).disabled).toBe(true);
  expect(screen.getAllByText(/Afortunado foi adquirido no NEX 30%, depois desta vaga de NEX 15%/).length).toBeGreaterThan(0);
  fireEvent.click(screen.getByRole('button', { name: 'Fechar' }));
  fireEvent.click(screen.getByRole('button', { name: 'Trocar Afortunado' }));
  expect(screen.getByRole('button', { name: 'Escolher Golpe de Sorte' }).disabled).toBe(true);
  expect(screen.getAllByText(/Afortunado já ocupa esta vaga de NEX 30%/).length).toBeGreaterThan(0);
  fireEvent.click(screen.getByRole('button', { name: 'Fechar' }));
  openParanormal(third);
  const luckyStrike = screen.getByRole('button', { name: 'Escolher Golpe de Sorte' });
  expect(luckyStrike.disabled).toBe(false);
  fireEvent.click(luckyStrike);
  const power = within(screen.getByText('PODER 3 · NEX 45%').parentElement);
  expect(power.getByRole('button', { name: 'Confirmar escolha' }).disabled).toBe(false);
  fireEvent.click(power.getByRole('button', { name: 'Confirmar escolha' }));
  expect(power.getByText('Escolha confirmada')).toBeTruthy();
});

it('confirms both training choices and hides unlock from the ordinary owner', async () => {
  fake.sheet = {
    nex: 30, selectedPowers: ['Treinamento em Perícia'],
    powerDetails: { 0: { training: [{ skill: 'Pontaria', grade: 'veterano' }] } },
  };
  render(<App/>);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  fireEvent.click(await screen.findByRole('button', { name: 'Habilidades, Poderes e Rituais' }));
  const power = within(screen.getByText('PODER 1 · NEX 15%').parentElement);
  const confirm = power.getByRole('button', { name: 'Confirmar escolha' });
  expect(confirm.disabled).toBe(true);
  const first = power.getByLabelText('1ª perícia de Treinamento em Perícia');
  const second = power.getByLabelText('2ª perícia de Treinamento em Perícia');
  expect(within(first).getByRole('option', { name: /Veterano indisponível/ }).disabled).toBe(true);
  fireEvent.change(first, { target: { value: 'Atletismo:treinado' } });
  fireEvent.change(second, { target: { value: 'Acrobacia:treinado' } });
  expect(confirm.disabled).toBe(false);
  fireEvent.click(confirm);
  expect(power.getByText('Escolha confirmada')).toBeTruthy();
  expect(power.getByRole('button', { name: 'Trocar Treinamento em Perícia' }).disabled).toBe(true);
  expect(first.disabled && second.disabled).toBe(true);
  expect(power.queryByRole('button', { name: 'Desbloquear escolha' })).toBeNull();
});

it.each([true, false])('only the DM of the linked mission can unlock another player’s choice (matching: %s)', async linked => {
  const player = '00000000-0000-4000-8000-000000000042';
  fake.role = 'dm';
  fake.missionCreator = userId;
  fake.characterOwner = player;
  fake.missionCreator = linked ? userId : player;
  fake.profiles = [{id:player, email:'owner@example.test', role:'player'}];
  fake.sheet = { selectedPowers: ['Artista Marcial'], powerDetails: {0: {locked:true}} };
  fake.rpc.mockImplementation(async(name) => name === 'asa_unlock_character_power'
    ? {data:{revision:1,sheet_json:{powerDetails:{0:{}}}}}
    : {data:[]});
  render(<App/>);
  fireEvent.click(screen.getByRole('button',{name:'Campanhas'}));
  fireEvent.click(await screen.findByRole('button',{name:'Acessar Missão de teste'}));
  if (!linked) {
    expect(screen.queryByRole('button', { name: 'Gerenciar campanha' })).toBeNull();
    return;
  }
  fireEvent.click(screen.getByRole('button', { name: 'Gerenciar campanha' }));
  await screen.findByText('Agent A');
  fireEvent.click(screen.getByRole('button', { name: 'Desbloquear Artista Marcial' }));
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Desbloquear Artista Marcial' })).toBeNull());
  expect(fake.rpc).toHaveBeenCalledWith('asa_unlock_character_power', {
    p_character_id:characterId, p_slot:'0', p_expected_revision:0,
  });
});

it('grants a separate other-class power when Expansão de Conhecimento is chosen again with affinity', async () => {
  fake.sheet = {
    nex: 60,
    affinity: { element: 'Conhecimento', active: true },
    selectedPowers: ['Transcender', 'Transcender'],
    selectedParanormalPowers: ['Sensitivo', 'Expansão de Conhecimento'],
    powerDetails: { 1: { expandedPower: 'Balística Avançada' } },
  };
  render(<App/>);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  fireEvent.click(await screen.findByRole('button', { name: 'Habilidades, Poderes e Rituais' }));
  fireEvent.click(screen.getAllByRole('button', { name: 'Abrir biblioteca de poderes' }).at(-1));
  fireEvent.click(screen.getByRole('button', { name: 'Escolher Transcender' }));
  fireEvent.click(screen.getByRole('button', { name: 'Escolher Expansão de Conhecimento' }));
  const [base, upgrade] = screen.getAllByRole('region', { name: 'Expansão de Conhecimento' });
  expect(within(base).getByText('Balística Avançada · Especialista')).toBeTruthy();
  expect(within(upgrade).getByText('Expansão de Conhecimento · Afinidade')).toBeTruthy();
  fireEvent.click(within(upgrade).getByRole('button', { name: 'Escolher poder de outra classe' }));
  const library = within(screen.getByRole('dialog', { name: 'Poderes de outras classes' }));
  expect(library.queryByRole('button', { name: 'Escolher Balística Avançada' })).toBeNull();
  fireEvent.click(library.getByRole('button', { name: 'Escolher Nerd' }));
  expect(within(upgrade).getByText('Nerd · Especialista')).toBeTruthy();
});

it('applies and removes Defense and skill bonuses from equipment in use', async () => {
  fake.sheet = {
    attrs: { FOR: 0, AGI: 2, INT: 2, VIG: 2, PRE: 2 },
    classSkillChoices: ['Luta', 'Reflexos'],
    inventario: [
      { id: 1, nome: 'Proteção Leve', cat: 1, espacos: 2 },
      { id: 2, nome: 'Vestimenta', cat: 1, espacos: 1 },
    ],
  };
  render(<App/>);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  const defense = () => screen.getByRole('region', { name: 'Reações de defesa' }).textContent;
  // FOR 0 permite dois espaços. Os três espaços carregados reduzem a Defesa em 5.
  expect((await screen.findByRole('region', { name: 'Reações de defesa' })).textContent).toContain('12 de Defesa');
  expect(screen.getByText(/Efetivo 6 m/)).toBeTruthy();
  expect(defense()).toContain('2d20 + 5');
  expect(defense()).toContain('use o menor dado');
  expect(defense()).toContain('Quando um ataque corpo a corpo contra você errar');
  fireEvent.click(screen.getByTitle('Inventário'));
  fireEvent.click(screen.getByRole('button', { name: 'Equipar Proteção Leve' }));
  fireEvent.change(screen.getByRole('combobox', { name: 'Perícia de Vestimenta' }), { target: { value: 'Reflexos' } });
  fireEvent.click(screen.getByRole('button', { name: 'Equipar Vestimenta' }));
  fireEvent.click(screen.getByTitle('Bio-Monitor'));
  expect(defense()).toContain('19 de Defesa');
  fireEvent.click(screen.getByTitle('Inventário'));
  fireEvent.click(screen.getByRole('button', { name: 'Desequipar Proteção Leve' }));
  fireEvent.click(screen.getByTitle('Bio-Monitor'));
  expect(defense()).toContain('14 de Defesa');
});

it('recovers the correct resources and limits consecutive actions in an interlude', async () => {
  fake.sheet = { nex: 10, pvAtual: 5, peAtual: 1, sanAtual: 3 };
  render(<App/>);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  (await screen.findByText(/Interlúdio · 0\/2/)).closest('details').open = true;
  fireEvent.change(screen.getByLabelText('Condição do descanso'), { target: { value: 'comfortable' } });
  fireEvent.change(screen.getByLabelText('Outros participantes que relaxaram'), { target: { value: '2' } });
  fireEvent.click(screen.getByRole('button', { name: 'Dormir · +4 PV e PE' }));
  expect(screen.getByRole('button', { name: 'Já dormiu' }).disabled).toBe(true);
  expect(screen.getByRole('group', { name: 'PV' }).textContent).toMatch(/9\s*\//);
  expect(screen.getByRole('group', { name: 'PE' }).textContent).toMatch(/5\s*\//);
  fireEvent.click(screen.getByRole('button', { name: 'Relaxar · +7 SAN' }));
  expect(screen.getByRole('group', { name: 'Sanidade (SAN)' }).textContent).toMatch(/10\s*\//);
  expect(screen.getByText(/Interlúdio · 2\/2/)).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Registrar outra ação' }).disabled).toBe(true);
});

it('counts distinct turn starts while dying in the current combat scene', async () => {
  fake.sheet = { pvAtual: 1 };
  fake.state = {
    ...fake.state,
    participants: [{ userId, nome: 'Agent A' }, { userId: 'npc:1', nome: 'NPC' }],
    turn_order: ['npc:1', userId],
  };
  render(<App/>);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  fireEvent.click(await screen.findByRole('button', { name: 'Reduzir 1 de PV' }));
  await screen.findByText(/Morrendo · 0\/3/);
  const refresh = async patch => {
    fake.state = { ...fake.state, version: fake.state.version + 1, ...patch };
    await act(async () => fake.channels.find(channel => channel.name === `combat:${missionId}`).handlers[0].handler());
  };
  await refresh({ turn_index: 1 });
  await screen.findByText(/Morrendo · 1\/3/);
  await refresh({ turn_done_by: [userId] });
  expect(screen.getByText(/Morrendo · 1\/3/)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Confirmar estabilização' }));
  expect(screen.getByText(/Estabilizado/)).toBeTruthy();
  await refresh({ rodada: 4, turn_index: 0, turn_done_by: [] });
  fireEvent.click(screen.getByRole('button', { name: 'Aumentar 1 de PV' }));
  fireEvent.click(screen.getByRole('button', { name: 'Reduzir 1 de PV' }));
  await refresh({ turn_index: 1 });
  await screen.findByText(/Morrendo · 2\/3/);
  await refresh({ rodada: 5, turn_index: 1, turn_done_by: [] });
  expect(await screen.findByText(/Morto · 3 turnos/)).toBeTruthy();
});

it('locks the elemental connection and activates affinity when Transcender grants a later power', async () => {
  fake.sheet = { nex: 60, selectedPowers: ['Transcender'], selectedParanormalPowers: ['Sangue de Ferro'] };
  render(<App/>);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  fireEvent.click(await screen.findByRole('button', { name: 'Habilidades, Poderes e Rituais' }));
  const affinity = within(screen.getByRole('region', { name: 'Afinidade elemental' }));
  fireEvent.change(affinity.getByRole('combobox'), { target: { value: 'Sangue' } });
  fireEvent.click(affinity.getByRole('button', { name: 'Confirmar conexão permanente' }));
  expect(affinity.getByText(/Conexão com Sangue registrada/)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Escolher Versatilidade' }));
  fireEvent.click(screen.getByRole('button', { name: 'Escolher Transcender' }));
  fireEvent.click(screen.getByRole('button', { name: 'Escolher Afortunado' }));
  expect(affinity.getByText(/Afinidade ativa com Sangue/)).toBeTruthy();
  fireEvent.click(screen.getAllByRole('button', { name: 'Abrir biblioteca de poderes' }).at(-1));
  fireEvent.click(screen.getByRole('button', { name: 'Escolher Transcender' }));
  const upgrade = screen.getByRole('heading', { name: 'Sangue de Ferro', exact: true }).closest('article');
  expect(within(upgrade).getByText('Sangue · Afinidade')).toBeTruthy();
  fireEvent.click(within(upgrade).getByRole('button', { name: 'Escolher Sangue de Ferro' }));
  fireEvent.click(screen.getByTitle('Bio-Monitor'));
  fireEvent.click(screen.getByRole('button', { name: 'Ver detalhado' }));
  const fortitude = screen.getByRole('combobox', { name: 'Grau de Fortitude' }).closest('tr');
  expect(within(fortitude).getByText('5', { selector: 'td' })).toBeTruthy();
});

it('opens an independent character profile and saves its description in the current sheet', async () => {
  fake.sheet = { description: 'Descrição original' };
  render(<App/>);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  await screen.findByText('A.S.A. BIO-MONITOR');
  const navigation = within(await screen.findByRole('navigation'));
  fireEvent.click(navigation.getByRole('button', { name: 'Personagem' }));
  expect(screen.queryByRole('group', { name: 'Seções do Arquétipo' })).toBeNull();
  expect(navigation.queryByRole('button', { name: 'Arquétipo e Rituais' })).toBeNull();
  const profile = within(screen.getByRole('region', { name: 'Perfil do personagem' }));
  expect(profile.getByLabelText('Foto do personagem').accept).toContain('image/png');
  expect(profile.getByLabelText('Descrição do personagem').value).toBe('Descrição original');
  fireEvent.change(profile.getByLabelText('Descrição do personagem'), { target: { value: 'Motorista em Santa Íris.' } });
  expect(screen.queryByText('HABILIDADES DESBLOQUEADAS')).toBeNull();
  expect(navigation.queryByRole('button', { name: 'Rituais', exact: true })).toBeNull();
  fireEvent.click(navigation.getByRole('button', { name: 'Habilidades, Poderes e Rituais' }));
  expect(screen.getByRole('region', { name: 'Habilidades e Poderes' })).toBeTruthy();
  expect(screen.queryByRole('region', { name: 'Perfil do personagem' })).toBeNull();
  expect(screen.getByRole('region', { name: 'Rituais' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: /explorar biblioteca/i }));
  expect(screen.getByRole('dialog')).toBeTruthy();
  await waitFor(() => expect(fake.rpc).toHaveBeenCalledWith('asa_save_character', expect.objectContaining({
    p_character_id: characterId, p_sheet: expect.objectContaining({ description: 'Motorista em Santa Íris.' }),
  })));
});

it('shows one Archetype section at a time on mobile and keeps the Ritual Library usable', async () => {
  const originalWidth = window.innerWidth;
  window.innerWidth = 390;
  try {
    render(<App/>);
    await screen.findByRole('heading', { name: 'Agent A' });
    fireEvent.click(screen.getByText('Abrir ficha'));
    fireEvent.click(await screen.findByRole('button', { name: 'Arquétipo e Rituais' }));

    const tabs = within(screen.getByRole('group', { name: 'Seções do Arquétipo' }));
    expect(tabs.getByRole('button', { name: 'Personagem', pressed: true })).toBeTruthy();
    expect(screen.getByText('PROFILER_ARQUÉTIPO')).toBeTruthy();
    expect(screen.queryByText('HABILIDADES DESBLOQUEADAS')).toBeNull();
    expect(screen.queryByText('MÓDULO_DE_RITUAIS')).toBeNull();

    fireEvent.click(tabs.getByRole('button', { name: 'Habilidades e Poderes' }));
    expect(screen.getByText('HABILIDADES DESBLOQUEADAS')).toBeTruthy();
    expect(screen.getByText('PODERES DA CLASSE')).toBeTruthy();
    expect(screen.queryByText('PROFILER_ARQUÉTIPO')).toBeNull();
    expect(screen.queryByText('MÓDULO_DE_RITUAIS')).toBeNull();

    fireEvent.click(tabs.getByRole('button', { name: 'Rituais' }));
    expect(screen.getByText('MÓDULO_DE_RITUAIS')).toBeTruthy();
    expect(screen.queryByText('HABILIDADES DESBLOQUEADAS')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /explorar biblioteca/i }));
    expect(screen.getByRole('dialog')).toBeTruthy();
  } finally {
    window.innerWidth = originalWidth;
  }
});

it.each([0, 100])('adds item upgrades from their details with prestige %i', async (prestigio) => {
  fake.sheet = { prestigio };
  render(<App/>);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  fireEvent.click(await screen.findByRole('button', { name: 'Inventário' }));
  fireEvent.click(screen.getByRole('button', { name: 'Abrir biblioteca de itens' }));
  const library = within(screen.getByRole('dialog', { name: 'Biblioteca de itens' }));
  fireEvent.change(library.getByRole('searchbox'), { target: { value: 'Faca' } });
  fireEvent.click(library.getByRole('button', { name: 'Escolher Faca', exact: true }));
  for (const upgrade of ['Certeira', 'Lancinante']) {
    fireEvent.click(screen.getByRole('button', { name: `Detalhes de ${upgrade}` }));
    const dialog = within(screen.getByRole('dialog', { name: 'Detalhes do item' }));
    const add = dialog.getByRole('button', { name: 'Adicionar', exact: true });
    if (upgrade === 'Lancinante' && prestigio === 0) {
      expect(add.disabled).toBe(true);
      expect(dialog.getByText(/Disponível a partir da patente/)).toBeTruthy();
    } else {
      fireEvent.click(add);
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(screen.getByRole('checkbox', { name: new RegExp(upgrade) }).checked).toBe(true);
    }
  }
});

it('offers armor and accessory upgrades according to the core rulebook', async () => {
  fake.sheet = { prestigio: 100 };
  render(<App />);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  fireEvent.click(await screen.findByRole('button', { name: 'Inventário' }));
  function chooseItem(name) {
    fireEvent.click(screen.getByRole('button', { name: /abrir biblioteca de itens|trocar item na biblioteca/i }));
    const library = within(screen.getByRole('dialog', { name: 'Biblioteca de itens' }));
    fireEvent.change(library.getByRole('searchbox'), { target: { value: name } });
    fireEvent.click(library.getByRole('button', { name: `Escolher ${name}`, exact: true }));
  }
  function addUpgrade(name) {
    fireEvent.click(screen.getByRole('button', { name: `Detalhes de ${name}`, exact: true }));
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar', exact: true }));
  }
  chooseItem('Proteção Leve');
  expect(screen.queryByRole('button', { name: 'Detalhes de Blindada' })).toBeNull();
  addUpgrade('Discreta');
  fireEvent.click(screen.getByRole('button', { name: 'Detalhes de Reforçada' }));
  expect(screen.getByRole('button', { name: 'Adicionar', exact: true }).disabled).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Fechar', exact: true }));
  chooseItem('Proteção Pesada');
  expect(screen.queryByRole('button', { name: 'Detalhes de Discreta' })).toBeNull();
  addUpgrade('Blindada');
  addUpgrade('Reforçada');
  addUpgrade('Cinética');
  fireEvent.click(screen.getByRole('button', { name: 'Detalhes de Letárgica' }));
  expect(screen.getByRole('button', { name: 'Adicionar', exact: true }).disabled).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Fechar', exact: true }));
  fireEvent.change(screen.getByRole('combobox', { name: 'Origem do item' }), { target: { value: 'campo' } });
  fireEvent.click(screen.getByRole('button', { name: /Adicionar à mochila/i }));
  fireEvent.click(screen.getByRole('button', { name: 'Equipar Proteção Pesada' }));
  chooseItem('Kit de Perícia');
  expect(screen.getByRole('button', { name: 'Detalhes de Discreto' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Detalhes de Conjuração' })).toBeNull();
  chooseItem('Vestimenta');
  addUpgrade('Função Adicional');
  addUpgrade('Aprimorado (função adicional)');
  addUpgrade('Conjuração');
  const ritual = screen.getByLabelText('Ritual de Conjuração');
  expect(ritual.options.length).toBeGreaterThan(1);
  expect(screen.getByText('Escolha o ritual de 1º círculo do acessório.')).toBeTruthy();
  fireEvent.change(ritual, { target: { value: "Armadura de Sangue" } });
  fireEvent.change(screen.getByRole('combobox', { name: 'Origem do item' }), { target: { value: 'campo' } });
  fireEvent.click(screen.getByRole('button', { name: /Adicionar à mochila/i }));
  fireEvent.change(screen.getByLabelText('Perícia de Vestimenta'), { target: { value: 'Artes' } });
  fireEvent.change(screen.getByLabelText('Perícia da Função Adicional'), { target: { value: 'Tecnologia' } });
  fireEvent.click(screen.getByRole('button', { name: 'Equipar Vestimenta' }));
  fireEvent.click(screen.getByTitle('Bio-Monitor'));
  const defense = within(screen.getByRole('region', { name: 'Reações de defesa' }));
  expect(defense.getByText(/RD 5 a balístico/)).toBeTruthy();
  expect(defense.getByText('Cinética · RD 5.')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Ver detalhado' }));
  const technology = screen.getByRole('combobox', { name: 'Grau de Tecnologia' }).closest('tr');
  expect(within(technology).getByText('5', { selector: 'td' })).toBeTruthy();
});

it('lists coronhada under saved firearms and applies a chosen clothing bonus directly to Perícias', async () => {
  fake.sheet = { inventario: [
    { id: 1, nome: 'Coronhada', cat: 0, espacos: 0 },
    { id: 2, nome: 'Pistola', cat: 2, espacos: 2 },
    { id: 3, nome: 'Fuzil de Caça', cat: 2, espacos: 1 },
  ] };
  render(<App />);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  fireEvent.click(await screen.findByRole('button', { name: 'Inventário' }));
  const actions = screen.getAllByText('Coronhada', { selector: 'summary' });
  expect(actions).toHaveLength(2);
  expect(actions[0].closest('details').textContent).toContain('1d4 + FOR');
  expect(actions[1].closest('details').textContent).toContain('1d6 + FOR');
  fireEvent.click(screen.getByRole('button', { name: 'Abrir biblioteca de itens' }));
  const library = within(screen.getByRole('dialog', { name: 'Biblioteca de itens' }));
  fireEvent.change(library.getByRole('searchbox'), { target: { value: 'Coronhada' } });
  expect(library.getByText('Nenhum item encontrado.')).toBeTruthy();
  fireEvent.change(library.getByRole('searchbox'), { target: { value: 'Vestimenta' } });
  fireEvent.click(library.getByRole('button', { name: 'Escolher Vestimenta' }));
  fireEvent.change(screen.getByLabelText('Perícia de Vestimenta'), { target: { value: 'Tecnologia' } });
  fireEvent.click(screen.getByRole('button', { name: /Adicionar à mochila/i }));
  expect(screen.getByRole('button', { name: 'Desequipar Vestimenta' })).toBeTruthy();
  fireEvent.click(screen.getByTitle('Bio-Monitor'));
  fireEvent.click(screen.getByRole('button', { name: 'Ver detalhado' }));
  const technology = screen.getByRole('combobox', { name: 'Grau de Tecnologia' }).closest('tr');
  expect(within(technology).getByTitle('Equipamento +2').textContent).toBe('2');
  expect(within(technology).getByLabelText('Outros bônus de Tecnologia').value).toBe('0');
});

it('creates and edits custom inventory items and saves the chosen skill of a catalog kit', async () => {
  render(<App />);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  fireEvent.click(await screen.findByRole('button', { name: 'Inventário' }));
  fireEvent.click(screen.getByRole('button', { name: 'Criar item personalizado' }));

  const add = screen.getByRole('button', { name: /Adicionar à mochila/i });
  expect(add.disabled).toBe(true);
  fireEvent.change(screen.getByLabelText('Nome do item'), { target: { value: 'mochila militar' } });
  expect(add.disabled).toBe(true);
  const name = 'Crachá A.S.A. nível 1';
  fireEvent.change(screen.getByLabelText('Nome do item'), { target: { value: name } });
  fireEvent.click(add);

  const badge = screen.getByRole('article', { name });
  fireEvent.click(within(badge).getByRole('button', { name: `Editar item ${name}` }));
  const desc = 'Acesso às áreas autorizadas de nível 1.';
  fireEvent.change(screen.getByLabelText('Descrição do item'), { target: { value: desc } });
  fireEvent.click(screen.getByRole('button', { name: 'Salvar item' }));
  expect(within(screen.getByRole('article', { name })).getByText(desc)).toBeTruthy();

  fireEvent.click(screen.getByRole('button', { name: 'Abrir biblioteca de itens' }));
  const library = within(screen.getByRole('dialog', { name: 'Biblioteca de itens' }));
  fireEvent.change(library.getByRole('searchbox'), { target: { value: 'Kit de Perícia' } });
  fireEvent.click(library.getByRole('button', { name: 'Escolher Kit de Perícia' }));
  const kitPreview = within(screen.getByRole('region', { name: 'Item selecionado' }));
  expect(screen.getByRole('button', { name: /Adicionar à mochila/i }).disabled).toBe(true);
  expect(screen.getByText('Escolha a perícia do kit antes de salvar.')).toBeTruthy();
  expect(Array.from(kitPreview.getByLabelText('Perícia do kit').options, o => o.value).sort())
    .toEqual(['', 'Crime', 'Enganação', 'Medicina', 'Tecnologia']);
  fireEvent.change(kitPreview.getByLabelText('Perícia do kit'), { target: { value: 'Tecnologia' } });
  fireEvent.click(screen.getByRole('button', { name: /Adicionar à mochila/i }));
  expect(within(screen.getByRole('article', { name: 'Kit de Perícia' })).getByLabelText('Perícia do kit').value).toBe('Tecnologia');
  await waitFor(() => expect(fake.rpc).toHaveBeenCalledWith('asa_save_character', expect.objectContaining({
    p_sheet: expect.objectContaining({ inventario: expect.arrayContaining([
      expect.objectContaining({ nome: name, custom: true, cat: 0, espacos: 0, desc }),
      expect.objectContaining({ nome: 'Kit de Perícia', kitSkill: 'Tecnologia', cat: 0, espacos: 1 }),
    ]) }),
  })), { timeout: 2500 });
});

it('allows assigning Tecnologia to a kit previously saved without a skill', async () => {
  const kitName = 'Kit de Perícia';
  fake.sheet = { inventario: [{ id: 1, nome: kitName, cat: 0, espacos: 1 }] };
  render(<App />);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  fireEvent.click(await screen.findByRole('button', { name: 'Inventário' }));

  const kit = within(screen.getByRole('article', { name: kitName }));
  const skill = kit.getByLabelText('Perícia do kit');
  expect(Array.from(skill.options, o => o.value).sort()).toEqual(['', 'Crime', 'Enganação', 'Medicina', 'Tecnologia']);
  expect(skill.value).toBe('');
  fireEvent.change(skill, { target: { value: 'Tecnologia' } });
  expect(kit.getByText('KIT DE PERÍCIA · TECNOLOGIA')).toBeTruthy();
  await waitFor(() => expect(fake.rpc).toHaveBeenCalledWith('asa_save_character', expect.objectContaining({
    p_sheet: expect.objectContaining({ inventario: [expect.objectContaining({ id: 1, nome: kitName, kitSkill: 'Tecnologia' })] }),
  })), { timeout: 2500 });
});

it('keeps affinity situational and totals the active passive powers in skills', async () => {
  fake.sheet = {
    nex: 50, affinity: { element: 'Conhecimento', active: true },
    selectedPowers: ['Transcender', 'Transcender', 'Transcender'],
    selectedParanormalPowers: ['Sensitivo', 'Visão do Oculto', 'Precognição'],
  };
  render(<App />);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  fireEvent.click(await screen.findByRole('button', { name: 'Ver detalhado' }));
  const perception = screen.getByRole('combobox', { name: 'Grau de Percepção' }).closest('tr');
  const fortitude = screen.getByRole('combobox', { name: 'Grau de Fortitude' }).closest('tr');
  const diplomacy = screen.getByRole('combobox', { name: 'Grau de Diplomacia' }).closest('tr');
  expect(within(perception).getByTitle('Visão do Oculto +5').textContent).toBe('5');
  expect(within(fortitude).getByTitle('Precognição +2').textContent).toBe('2');
  expect(within(diplomacy).getByTitle('Sensitivo +5').textContent).toBe('5');
  const effect = screen.getByLabelText('Elemento do efeito neste teste');
  fireEvent.change(effect, { target: { value: 'Conhecimento' } });
  expect(within(fortitude).getByTitle('Afinidade em teste contra Conhecimento').textContent).toContain('+2d20');
  fireEvent.change(effect, { target: { value: 'Sangue' } });
  expect(within(fortitude).getByTitle('Afinidade em teste contra Sangue').textContent).toContain('−2d20');
  fireEvent.change(effect, { target: { value: '' } });
  expect(within(fortitude).queryByTitle(/Afinidade em teste/)).toBeNull();
});

it('requisitions a weapon through A Favorita using the reduced category and preserves the base category in storage', async () => {
  fake.sheet = { nex: 10, trilha: 'Aniquilador' };
  render(<App />);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  fireEvent.click(await screen.findByRole('button', { name: 'Inventário' }));
  fireEvent.click(screen.getByRole('button', { name: 'Abrir biblioteca de itens' }));
  const library = within(screen.getByRole('dialog', { name: 'Biblioteca de itens' }));
  fireEvent.change(library.getByRole('searchbox'), { target: { value: 'Fuzil de Assalto' } });
  fireEvent.click(library.getByRole('button', { name: 'Escolher Fuzil de Assalto' }));
  const add = screen.getByRole('button', { name: /Adicionar à mochila/i });
  expect(add.disabled).toBe(true);
  fireEvent.click(screen.getByRole('checkbox', { name: 'Definir como favorita ao adicionar' }));
  expect(add.disabled).toBe(false);
  fireEvent.click(add);
  const rifle = within(screen.getByRole('article', { name: 'Fuzil de Assalto' }));
  expect(rifle.getByText('CAT I')).toBeTruthy();
  expect(rifle.getByText('A Favorita')).toBeTruthy();
  await waitFor(() => {
    const saved = fake.rpc.mock.calls.find(([name, args]) => name === 'asa_save_character' && args.p_sheet.favoriteWeaponId)?.[1].p_sheet;
    expect(saved?.inventario[0].cat).toBe(2);
    expect(saved.favoriteWeaponId).toBe(String(saved.inventario[0].id));
  });
});

it.each([
  ['poder de classe', { selectedPowers: ['Mochila de Utilidades'] }],
  ['Versatilidade', { versatility: { kind: 'class', name: 'Mochila de Utilidades' } }],
])('aplica Mochila de Utilidades por %s na requisição e na carga', async (_, choice) => {
  fake.sheet = { nex: 50, classe: 'Especialista', inventario: [ritualKnife], ...choice };
  render(<App />);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  fireEvent.click(await screen.findByRole('button', { name: 'Inventário' }));
  const select = screen.getByLabelText('Item de Mochila de Utilidades');
  expect(within(select).queryByRole('option', { name: /Faca/ })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Abrir biblioteca de itens' }));
  const library = within(screen.getByRole('dialog', { name: 'Biblioteca de itens' }));
  fireEvent.change(library.getByRole('searchbox'), { target: { value: 'Proteção Pesada' } });
  fireEvent.click(library.getByRole('button', { name: 'Escolher Proteção Pesada' }));
  const add = screen.getByRole('button', { name: /Adicionar à mochila/i });
  expect(add.disabled).toBe(true);
  fireEvent.click(screen.getByRole('checkbox', { name: 'Aplicar Mochila de Utilidades ao adicionar' }));
  expect(add.disabled).toBe(false);
  fireEvent.click(add);
  const armor = within(screen.getByRole('article', { name: 'Proteção Pesada' }));
  expect(armor.getByText('CAT I')).toBeTruthy();
  expect(armor.getByText('4 ESPAÇOS')).toBeTruthy();
  await waitFor(() => {
    const snapshot = fake.rpc.mock.calls.find(([name, args]) =>
      name === 'asa_save_character' && args.p_sheet.itemDiscountChoices?.['Mochila de Utilidades'])?.[1].p_sheet;
    expect(snapshot?.inventario[0]).toMatchObject({ cat: 2, espacos: 5 });
    expect(snapshot.itemDiscountChoices['Mochila de Utilidades']).toBe(String(snapshot.inventario[0].id));
  });
  fireEvent.change(select, { target: { value: '' } });
  expect(armor.getByText('CAT II')).toBeTruthy();
  expect(armor.getByText('5 ESPAÇOS')).toBeTruthy();
});

it('retira apenas o item escolhido da contagem de patente em O Crime Compensa', async () => {
  fake.sheet = { origin: 'Criminoso', inventario: [
    { id: 21, nome: 'Proteção Pesada', grupo: 'Proteção', cat: 2, espacos: 5 },
  ] };
  render(<App />);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  fireEvent.click(await screen.findByRole('button', { name: 'Inventário' }));
  expect(screen.getByText(/acima dos limites de requisição/)).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Item de O Crime Compensa'), { target: { value: '21' } });
  expect(screen.queryByText(/acima dos limites de requisição/)).toBeNull();
  const armor = within(screen.getByRole('article', { name: 'Proteção Pesada' }));
  expect(armor.getByText('CAT II')).toBeTruthy();
  expect(armor.getByText('5 ESPAÇOS')).toBeTruthy();
});

it('requisita o equipamento escolhido em Preparado para Tudo e debita o custo em PE', async () => {
  fake.combatTurns = false;
  fake.sheet = { nex: 99, classe: 'Especialista', trilha: 'Técnico', peAtual: 12 };
  render(<App />);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  fireEvent.click(await screen.findByRole('button', { name: 'Habilidades, Poderes e Rituais' }));
  fireEvent.click(screen.getByRole('button', { name: 'Escolher item no inventário' }));
  const library = within(screen.getByRole('dialog', { name: 'Biblioteca de itens' }));
  fireEvent.change(library.getByRole('searchbox'), { target: { value: 'Escudo' } });
  fireEvent.click(library.getByRole('button', { name: 'Escolher Escudo' }));
  fireEvent.click(screen.getByRole('checkbox', { name: 'Usar Preparado para Tudo ao adicionar · 3 PE' }));
  fireEvent.click(screen.getByRole('button', { name: /Adicionar à mochila/i }));
  expect(await screen.findByRole('article', { name: 'Escudo' })).toBeTruthy();
  expect(fake.logs.some(log => log.acao.includes('Encontrou Escudo') && log.acao.includes('[-3 PE]'))).toBe(true);
});

it.each([
  ['poder de classe', { selectedPowers: ['Ferramentas Paranormais'] }],
  ['Versatilidade', { versatility: { kind: 'class', name: 'Ferramentas Paranormais' } }],
])('escolhe um item para Ferramentas Paranormais por %s', async (_source, choice) => {
  fake.sheet = { nex: 50, classe: 'Ocultista', ...choice, inventario: [
    { id: 1, nome: 'Câmera de Aura Paranormal', cat: 2, espacos: 1, acquisition: 'campo' },
    { id: 2, nome: 'Escuta de Ruídos Paranormais', cat: 2, espacos: 1, acquisition: 'campo' },
    { id: 3, nome: 'Bateria Reversa', cat: 2, espacos: 1, acquisition: 'campo' },
  ] };
  render(<App />);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  fireEvent.click(await screen.findByRole('button', { name: 'Habilidades, Poderes e Rituais' }));
  const selector = screen.getByLabelText('Item de Ferramentas Paranormais');
  expect(within(selector).getByRole('option', { name: /Bateria Reversa/ })).toBeTruthy();
  fireEvent.change(selector, { target: { value: '1' } });
  fireEvent.click(screen.getByRole('button', { name: 'Inventário' }));
  expect(within(screen.getByRole('article', { name: 'Câmera de Aura Paranormal' })).getByText('CAT I')).toBeTruthy();
  expect(within(screen.getByRole('article', { name: 'Escuta de Ruídos Paranormais' })).getByText('CAT II')).toBeTruthy();
  await waitFor(() => {
    const saved = fake.rpc.mock.calls.find(([name, args]) => name === 'asa_save_character' && args.p_sheet.paranormalToolItemId === '1')?.[1].p_sheet;
    expect(saved?.inventario[0].cat).toBe(2);
  });
});

it('aplica Ferramentas Paranormais à requisição de um item novo', async () => {
  fake.sheet = { nex: 15, classe: 'Ocultista', selectedPowers: ['Ferramentas Paranormais'] };
  render(<App />);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  fireEvent.click(await screen.findByRole('button', { name: 'Inventário' }));
  fireEvent.click(screen.getByRole('button', { name: 'Abrir biblioteca de itens' }));
  const library = within(screen.getByRole('dialog', { name: 'Biblioteca de itens' }));
  fireEvent.change(library.getByRole('searchbox'), { target: { value: 'Câmera de Aura Paranormal' } });
  fireEvent.click(library.getByRole('button', { name: 'Escolher Câmera de Aura Paranormal' }));
  const add = screen.getByRole('button', { name: /Adicionar à mochila/i });
  expect(add.disabled).toBe(true);
  fireEvent.click(screen.getByRole('checkbox', { name: 'Aplicar Ferramentas Paranormais ao adicionar' }));
  expect(add.disabled).toBe(false);
  fireEvent.click(add);
  const camera = within(screen.getByRole('article', { name: 'Câmera de Aura Paranormal' }));
  expect(camera.getByText('CAT I')).toBeTruthy();
  expect(camera.getByText('Ferramentas Paranormais')).toBeTruthy();
});

it('requisita a Jaqueta de Veríssimo como categoria III usando Ferramentas Paranormais', async () => {
  fake.sheet = { nex: 50, classe: 'Ocultista', prestigio: 50,
    versatility: { kind: 'class', name: 'Ferramentas Paranormais' } };
  render(<App />);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  fireEvent.click(await screen.findByRole('button', { name: 'Inventário' }));
  fireEvent.click(screen.getByRole('button', { name: 'Abrir biblioteca de itens' }));
  const library = within(screen.getByRole('dialog', { name: 'Biblioteca de itens' }));
  fireEvent.change(library.getByRole('searchbox'), { target: { value: 'Jaqueta de Veríssimo' } });
  fireEvent.click(library.getByRole('button', { name: 'Escolher Jaqueta de Veríssimo' }));
  const add = screen.getByRole('button', { name: /Adicionar à mochila/i });
  expect(add.disabled).toBe(true);
  fireEvent.click(screen.getByRole('checkbox', { name: 'Aplicar Ferramentas Paranormais ao adicionar' }));
  expect(add.disabled).toBe(false);
  fireEvent.click(add);
  const jacket = within(screen.getByRole('article', { name: 'Jaqueta de Veríssimo' }));
  expect(jacket.getByText('CAT III')).toBeTruthy();
  await waitFor(() => {
    const saved = fake.rpc.mock.calls.find(([name, args]) => name === 'asa_save_character' && args.p_sheet.paranormalToolItemId)?.[1].p_sheet;
    expect(saved?.inventario[0].cat).toBe(4);
  });
});

it.each([
  [40, 'Aniquilador', null, 'II', '2d10', '19/x3'],
  [99, 'Aniquilador', null, 'I', '3d10', '17/x3'],
  [99, 'Guerreiro', { kind: 'trail', name: 'Aniquilador' }, 'III', '2d10', '19/x3'],
])('applies only the unlocked favorite weapon effects at %i%% NEX', async (nex, trilha, versatility, category, damage, crit) => {
  const rifle = { nome: 'Fuzil de Assalto', cat: 4, espacos: 2, dano: '2d10', critico: '19/x3', acquisition: 'campo' };
  fake.sheet = { nex, trilha, versatility, inventario: [{ ...rifle, id: 1 }, { ...rifle, id: 2 }] };
  render(<App />);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  fireEvent.click(await screen.findByRole('button', { name: 'Habilidades, Poderes e Rituais' }));
  fireEvent.change(screen.getByLabelText('Arma favorita'), { target: { value: '2' } });
  fireEvent.click(screen.getByRole('button', { name: 'Inventário' }));
  const [normal, favorite] = screen.getAllByRole('article', { name: 'Fuzil de Assalto' }).map(card => within(card));
  expect(normal.getByText('CAT IV')).toBeTruthy();
  expect(normal.queryByText('A Favorita')).toBeNull();
  expect(favorite.getByText(`CAT ${category}`)).toBeTruthy();
  expect(favorite.getByText(damage, { exact: false })).toBeTruthy();
  expect(favorite.getByText(crit, { exact: false })).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Arma favorita'), { target: { value: '' } });
  expect(favorite.getByText('CAT IV')).toBeTruthy();
});

it('edits a saved weapon in place, using its base stats and the current A Favorita discount', async () => {
  fake.sheet = {
    nex: 40, trilha: 'Aniquilador', favoriteWeaponId: '5',
    inventario: [{ id: 5, nome: 'Pistola', cat: 2, espacos: 1, dano: '2d12', critico: '18',
      modificacoes: ['Calibre Grosso'], acquisition: 'ordem', note: 'Equipamento da missão' }],
  };
  render(<App />);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  fireEvent.click(await screen.findByRole('button', { name: 'Inventário' }));
  const edit = () => fireEvent.click(screen.getByRole('button', { name: 'Editar melhorias de Pistola' }));
  edit();
  expect(screen.getByRole('heading', { name: 'Melhorias de Pistola' })).toBeTruthy();
  expect(screen.getByRole('checkbox', { name: /Calibre Grosso/ }).checked).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Detalhes de Mira Laser' }));
  fireEvent.click(screen.getByRole('button', { name: 'Adicionar', exact: true }));
  const save = screen.getByRole('button', { name: 'Salvar melhorias' });
  expect(save.disabled).toBe(false);
  fireEvent.click(save);
  const weapon = within(screen.getByRole('article', { name: 'Pistola' }));
  expect(weapon.getByText('CAT I')).toBeTruthy();
  expect(weapon.getByText('A Favorita')).toBeTruthy();
  expect(weapon.getByText('2d12', { exact: false })).toBeTruthy();
  expect(weapon.getByText('16/x2', { exact: false })).toBeTruthy();
  await waitFor(() => {
    const sheet = fake.rpc.mock.calls.find(([name, args]) => name === 'asa_save_character' &&
      args.p_sheet.inventario[0].modificacoes.includes('Mira Laser'))?.[1].p_sheet;
    expect(sheet?.favoriteWeaponId).toBe('5');
    expect(sheet.inventario).toMatchObject([{ id: 5, cat: 3, note: 'Equipamento da missão', acquisition: 'ordem' }]);
  });
  edit();
  fireEvent.click(screen.getByRole('checkbox', { name: /Calibre Grosso/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Cancelar edição' }));
  expect(weapon.getByText('MOD: Calibre Grosso')).toBeTruthy();
  edit();
  fireEvent.click(screen.getByRole('checkbox', { name: /Calibre Grosso/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Salvar melhorias' }));
  expect(weapon.queryByText('MOD: Calibre Grosso')).toBeNull();
  expect(weapon.getByText('1d12', { exact: false })).toBeTruthy();
});

it('shows both critical values on unmodified weapons', async () => {
  fake.sheet = { inventario: [
    { ...ritualKnife, dano: '1d4', critico: '19', acquisition: 'campo' },
    { id: 72, nome: 'Bastão', cat: 0, espacos: 1, dano: '1d6', critico: 'x2', acquisition: 'campo' },
  ] };
  render(<App />);
  await screen.findByRole('heading', { name: 'Agent A' }, { timeout: 5000 });
  fireEvent.click(screen.getByText('Abrir ficha'));
  fireEvent.click(await screen.findByRole('button', { name: 'Inventário' }));
  for (const [name, crit] of [['Faca', '19/x2'], ['Bastão', '20/x2']]) {
    const card = within(screen.getByRole('article', { name }));
    expect(card.getByText('CRÍTICO:').parentElement.textContent).toContain(crit);
  }
});

it('links an edited ammo pack to one compatible weapon and keeps its bonuses out of the saved weapon stats', async () => {
  const shortAmmo = 'Balas Curtas (Pacote)';
  fake.sheet = {
    inventario: [
      { id: 1, nome: 'Pistola', cat: 1, espacos: 1, dano: '1d12', critico: '18', acquisition: 'campo' },
      { id: 2, nome: 'Revólver', cat: 1, espacos: 1, dano: '2d6', critico: '19/x3', acquisition: 'campo' },
      { id: 3, nome: shortAmmo, cat: 0, espacos: 1, acquisition: 'campo' },
      { id: 4, nome: 'Balas Longas (Pacote)', cat: 1, espacos: 1, acquisition: 'campo' },
      { id: 5, nome: shortAmmo, cat: 0, espacos: 1, heavyCaliber: true, acquisition: 'campo' },
    ],
  };
  render(<App />);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  fireEvent.click(await screen.findByRole('button', { name: 'Inventário' }));
  const pistol = within(screen.getByRole('article', { name: 'Pistola' }));
  const revolver = within(screen.getByRole('article', { name: 'Revólver' }));
  const ammoPack = within(screen.getAllByRole('article', { name: shortAmmo })[0]);
  const ammoSelect = pistol.getByLabelText('Munição vinculada');
  expect([...ammoSelect.options].map(option => option.value)).toEqual(['', '3']);

  fireEvent.click(ammoPack.getByRole('button', { name: `Editar melhorias de ${shortAmmo}` }));
  fireEvent.click(screen.getByRole('checkbox', { name: /Dum Dum/ }));
  fireEvent.click(screen.getByRole('checkbox', { name: /Explosiva/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Salvar melhorias' }));
  fireEvent.change(ammoSelect, { target: { value: '3' } });

  expect(pistol.getByText('DANO:').parentElement.textContent).toMatch(/1d12\+2d6$/);
  expect(pistol.getByText('CRÍTICO:').parentElement.textContent).toMatch(/18\/x3$/);
  expect(pistol.getByText('CAT I')).toBeTruthy();
  expect(ammoPack.getByText('CAT II')).toBeTruthy();
  expect(ammoPack.getByText('Vinculada a Pistola')).toBeTruthy();
  expect(revolver.getByText('DANO:').parentElement.textContent).toMatch(/2d6$/);
  expect(within(revolver.getByLabelText('Munição vinculada')).getByRole('option', { name: /em uso/ }).disabled).toBe(true);
  await waitFor(() => {
    const saved = fake.rpc.mock.calls.find(([name, args]) => name === 'asa_save_character' &&
      args.p_sheet.inventario[0].ammoId === '3')?.[1].p_sheet;
    expect(saved?.inventario[0]).toMatchObject({ ammoId: '3', dano: '1d12', critico: '18' });
    expect(saved.inventario[2].modificacoes).toEqual(['Dum Dum', 'Explosiva']);
  });

  fireEvent.click(ammoPack.getByRole('button', { name: `Editar melhorias de ${shortAmmo}` }));
  fireEvent.click(screen.getByRole('checkbox', { name: /Explosiva/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Salvar melhorias' }));
  expect(ammoSelect.value).toBe('3');
  expect(pistol.getByText('DANO:').parentElement.textContent).toMatch(/1d12$/);
  expect(pistol.getByText('CRÍTICO:').parentElement.textContent).toMatch(/18\/x3$/);

  fireEvent.click(ammoPack.getByTitle('Descartar Item'));
  expect(ammoSelect.value).toBe('');
  expect(pistol.getByText('DANO:').parentElement.textContent).toMatch(/1d12$/);
  expect(pistol.getByText('CRÍTICO:').parentElement.textContent).toMatch(/18\/x2$/);
});

it('shows the sworn round as a conditional attack with a separate damage and critical preview', async () => {
  fake.sheet = {
    inventario: [
      { id: 1, nome: 'Pistola', cat: 1, espacos: 1, dano: '1d12', critico: '18', ammoId: '2' },
      { id: 2, nome: 'Munição Jurada', cat: 2, espacos: 1, acquisition: 'campo' },
    ],
  };
  render(<App />);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  fireEvent.click(await screen.findByRole('button', { name: 'Inventário' }));
  const pistol = within(screen.getByRole('article', { name: 'Pistola' }));
  expect(pistol.getByLabelText('Munição vinculada').value).toBe('2');
  expect(pistol.getByText('DANO:').parentElement.textContent).toMatch(/1d12$/);
  fireEvent.click(pistol.getByText('Disparo contra o alvo jurado'));
  expect(pistol.getByText('Ataque +10 · Crítico 15/x2 · Dano 1d12+6d12 de Conhecimento')).toBeTruthy();
});

it('edits saved protection and accessory upgrades without losing equipped skill choices', async () => {
  fake.sheet = {
    prestigio: 100,
    inventario: [
      { id: 1, nome: 'Proteção Leve', cat: 1, espacos: 2, equipped: true, acquisition: 'campo' },
      { id: 2, nome: 'Vestimenta', cat: 1, espacos: 1, equipped: true, skillBonusSkill: 'Investigação', acquisition: 'campo' },
    ],
  };
  render(<App />);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  fireEvent.click(await screen.findByRole('button', { name: 'Inventário' }));
  const armor = within(screen.getByRole('article', { name: 'Proteção Leve' }));
  const clothing = within(screen.getByRole('article', { name: 'Vestimenta' }));

  fireEvent.click(armor.getByRole('button', { name: 'Editar melhorias de Proteção Leve' }));
  fireEvent.click(screen.getByRole('checkbox', { name: /Reforçada/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Salvar melhorias' }));
  expect(armor.getByText('MOD: Reforçada')).toBeTruthy();
  expect(armor.getByText('3 ESPAÇOS')).toBeTruthy();
  expect(armor.getByRole('button', { name: 'Desequipar Proteção Leve' })).toBeTruthy();

  fireEvent.click(clothing.getByRole('button', { name: 'Editar melhorias de Vestimenta' }));
  fireEvent.click(screen.getByRole('checkbox', { name: /Função Adicional/ }));
  fireEvent.change(screen.getByLabelText('Perícia da Função Adicional'), { target: { value: 'Medicina' } });
  fireEvent.click(screen.getByRole('checkbox', { name: /^Defesa/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Salvar melhorias' }));
  expect(clothing.getByLabelText('Perícia de Vestimenta').value).toBe('Investigação');
  expect(clothing.getByLabelText('Perícia da Função Adicional').value).toBe('Medicina');
  expect(clothing.getByText(/MALDIÇÃO: Defesa/)).toBeTruthy();
  expect(clothing.getByRole('button', { name: 'Desequipar Vestimenta' })).toBeTruthy();
});

it('removes obsolete weapon damage from Vibrante and Senciente while keeping Lancinante', async () => {
  fake.sheet = {
    prestigio: 100,
    inventario: [
      { id: 5, nome: 'Pistola', cat: 5, espacos: 1, acquisition: 'campo', dano: '2d12+1d8+1d8', tipo: 'Balístico + Energia + Sangue',
        modificacoes: ['Calibre Grosso'], maldicoes: ['Vibrante', 'Lancinante'] },
      { id: 6, nome: 'Pistola', cat: 3, espacos: 1, dano: '1d12+1d8', tipo: 'Balístico + Conhecimento', maldicoes: ['Senciente'] },
      { id: 7, nome: 'Pistola', cat: 3, espacos: 1, dano: '2d6', tipo: 'Impacto', maldicoes: ['Senciente'] },
    ],
  };
  render(<App />);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  fireEvent.click(await screen.findByRole('button', { name: 'Inventário' }));
  const [vibrant, sentient, custom] = screen.getAllByRole('article', { name: 'Pistola' }).map(card => within(card));
  expect(vibrant.getByText('DANO:').parentElement.textContent).toMatch(/2d12\+1d8$/);
  expect(sentient.getByText('DANO:').parentElement.textContent).toMatch(/1d12$/);
  expect(custom.getByText('DANO:').parentElement.textContent).toMatch(/2d6$/);
  await waitFor(() => {
    const saved = fake.rpc.mock.calls.find(([name, args]) => name === 'asa_save_character' &&
      args.p_sheet.inventario[0].dano === '2d12+1d8')?.[1].p_sheet;
    expect(saved?.inventario.map(({ tipo }) => tipo)).toEqual(['Balístico + Sangue', 'Balístico', 'Impacto']);
  });
});

it('refreshes saved descriptions of curses and modifications and uses the same text in the editor', async () => {
  fake.sheet = {
    prestigio: 100,
    inventario: [{ id: 5, nome: 'Pistola', cat: 4, espacos: 1, modificacoes: ['Silenciador'], maldicoes: ['Sanguinária'],
      desc: 'Pistola da missão.\n\nModificações aplicadas:\nSilenciador. Reduz em -10 a penalidade.\n\nMaldições aplicadas:\nSanguinária (Sangue). Causa sangramento cumulativo e gera PV temporários em crítico.\n\nAnotação da mesa.' }],
  };
  render(<App />);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  fireEvent.click(await screen.findByRole('button', { name: 'Inventário' }));
  const weapon = within(screen.getByRole('article', { name: 'Pistola' }));
  const rules = /2d6 pontos de dano de sangramento por rodada.*deixa o alvo fraco e concede a você 2d10 pontos de vida temporários/;
  expect(weapon.getByText(rules)).toBeTruthy();
  expect(weapon.getByText(/Pistola da missão/)).toBeTruthy();
  expect(weapon.getByText(/Anotação da mesa/)).toBeTruthy();
  expect(weapon.getByText(/reduza em 2d20 a penalidade/)).toBeTruthy();
  expect(weapon.queryByText(/Reduz em -10/)).toBeNull();
  expect(weapon.queryByText(/gera PV temporários em crítico/)).toBeNull();
  fireEvent.click(weapon.getByRole('button', { name: 'Editar melhorias de Pistola' }));
  fireEvent.click(screen.getByRole('button', { name: 'Detalhes de Sanguinária' }));
  expect(within(screen.getByRole('dialog', { name: 'Detalhes do item' })).getByText(rules)).toBeTruthy();
});

it.each([['Conduíte', 2], ['Graduado', 3]])('limits second-circle rituals at NEX 30 for %s', async (trilha, limit) => {
  fake.sheet = { nex: 30, classe: 'Ocultista', trilha };
  render(<App />);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  fireEvent.click(await screen.findByRole('button', { name: 'Habilidades, Poderes e Rituais' }));
  const counts = screen.getByRole('region', { name: 'Limites de rituais por círculo' });
  expect(counts.textContent).toContain(`2º círculo · 0/${limit}`);
  fireEvent.click(screen.getByRole('button', { name: /explorar biblioteca/i }));
  const library = within(screen.getByRole('dialog'));
  fireEvent.change(library.getByRole('option', { name: '2º Círculo' }).closest('select'), { target: { value: '2' } });
  for (let learned = 0; learned < limit; learned++) {
    const next = library.getAllByRole('button', { name: /aprender/i })[0];
    expect(next.disabled).toBe(false);
    fireEvent.click(next);
  }
  expect(library.getAllByRole('button', { name: /aprender/i }).every(button => button.disabled)).toBe(true);
  expect(counts.textContent).toContain(`2º círculo · ${limit}/${limit}`);
  fireEvent.change(library.getByRole('option', { name: '1º Círculo' }).closest('select'), { target: { value: '1' } });
  expect(library.getAllByRole('button', { name: /aprender/i })[0].disabled).toBe(false);
});

it('uses and consumes an unknown basic seal only after the successful Occultism check', async () => {
  fake.combatTurns = false;
  fake.sheet = { nex: 5, peAtual: 0, inventario: [
    { id: 18, nome: 'Selos Paranormais · 1º círculo', cat: 1, espacos: 1, curseRitual: 'Arma Atroz', acquisition: 'campo' },
    ritualKnife,
  ] };
  const previousRpc = fake.rpc.getMockImplementation();
  fake.rpc.mockImplementation(async (name, params) => name === 'asa_cast_item_ritual'
    ? { data: { character: { revision: params.p_revision + 1, sheet_json: { ...fake.sheet, inventario: [] } } } }
    : previousRpc(name, params));
  render(<App />);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  fireEvent.click(await screen.findByTitle('Inventário'));
  const item = within(screen.getByRole('region', { name: 'Uso de Arma Atroz no inventário' }));
  const button = item.getByRole('button', { name: 'Ativar selo · 0 PE' });
  const check = item.getByLabelText('Resultado de Ocultismo (DT 21)');
  fireEvent.change(item.getByLabelText('Arma corpo a corpo'), { target: { value: 'item:71' } });
  expect(item.getAllByRole('option').some(option => option.value === 'discente')).toBe(false);
  fireEvent.change(check, { target: { value: '20' } });
  expect(button.disabled).toBe(true);
  fireEvent.change(check, { target: { value: '21' } });
  expect(button.disabled).toBe(false);
  fireEvent.click(button);
  expect(screen.getByRole('dialog', { name: 'Arma Atroz · Ocultismo DT 21' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Falha por até 4 · −1 SAN' })).toBeTruthy();
  fireEvent.click(await screen.findByRole('button',{name:/^(Sucesso · conjurar|Confirmar conjuração com perda)/}));
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Uso de Arma Atroz no inventário' })).toBeNull(),{timeout:3000});
  expect(fake.rpc).toHaveBeenCalledWith('asa_cast_item_ritual', expect.objectContaining({
    p_inventory_id: '18', p_cost: 0, p_roll: 21, p_form: 'basico',
  }));


});

it('casts without a selected mission and saves the cost on the character alone', async () => {
  fake.independent = true;
  fake.sheet = { nex: 25, classe: 'Ocultista', peAtual: 12, rituaisSelecionados: ['Aprimorar Mente'], inventario: [component('Conhecimento')] };
  render(<App />);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByRole('button', { name: 'Abrir ficha' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Habilidades, Poderes e Rituais' }));
  fireEvent.click(screen.getByRole('button', { name: 'Conjurar Aprimorar Mente' }));
  expect(await screen.findByRole('dialog', { name: 'Aprimorar Mente · Ocultismo DT 23' })).toBeTruthy();
  fireEvent.click(await screen.findByRole('button',{name:/^(Sucesso · conjurar|Confirmar conjuração com perda)/}));
  await waitFor(() => expect(fake.rpc).toHaveBeenCalledWith('asa_save_character', expect.objectContaining({
    p_sheet: expect.objectContaining({ peAtual: 9 }),
  })));
  expect(fake.logs).toHaveLength(0);
});

it('records success and both grades of paranormal failure after a confirmed ritual', async () => {
  fake.combatTurns = false;
  fake.sheet = { nex: 25, classe: 'Ocultista', sanAtual: 40, peAtual: 12, rituaisSelecionados: ['Aprimorar Mente'], inventario: [component('Conhecimento')] };
  render(<App />);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  fireEvent.click(await screen.findByRole('button', { name: 'Habilidades, Poderes e Rituais' }));
  const cast = screen.getByRole('button', { name: 'Conjurar Aprimorar Mente' });
  const sanity = () => screen.getByRole('group', { name: 'Sanidade (SAN)' }).querySelector('.sheet-resource-value').textContent;
  const result = async name => {
    await waitFor(()=>expect(cast.disabled).toBe(false));
    fireEvent.click(cast);
    const check = await screen.findByRole('dialog', { name: 'Aprimorar Mente · Ocultismo DT 23' });
    fireEvent.click(within(check).getByRole('button', { name }));
    expect(screen.queryByRole('dialog', { name: 'Aprimorar Mente · Ocultismo DT 23' })).toBeNull();
  };
  await result(/^Sucesso/);
  expect(sanity()).toMatch(/40\s*\/\s*40/);
  await result(/^Falha por até 4/);
  expect(sanity()).toMatch(/37\s*\/\s*40/);
  await result(/^Falha extrema/);
  expect(sanity()).toMatch(/33\s*\/\s*39/);
  await waitFor(() => expect(fake.rpc).toHaveBeenCalledWith('asa_save_character', expect.objectContaining({
    p_sheet: expect.objectContaining({ sanAtual: 33, sanPermanentLoss: 1, paranormalChecks: [] }),
  })));
});

it('requires a matching component, then burns only that component when the player registers a failure', async () => {
  fake.independent = true;
  const wrongElement = component('Sangue');
  fake.sheet = { nex: 25, classe: 'Ocultista', sanAtual: 40, peAtual: 12,
    rituaisSelecionados: ['Aprimorar Mente'], inventario: [wrongElement] };
  render(<App />);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  const abilities = await screen.findByRole('button', { name: 'Habilidades, Poderes e Rituais' });
  fireEvent.click(abilities);
  const cast = () => screen.getByRole('button', { name: 'Conjurar Aprimorar Mente' });
  expect(cast().disabled).toBe(true);
  expect(screen.getByText(/componente ritualístico de Conhecimento na mochila/)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Inventário' }));
  fireEvent.click(screen.getByRole('button', { name: 'Abrir biblioteca de itens' }));
  const library = within(screen.getByRole('dialog', { name: 'Biblioteca de itens' }));
  fireEvent.change(library.getByRole('searchbox'), { target: { value: 'Componentes Ritualísticos' } });
  fireEvent.click(library.getByRole('button', { name: 'Escolher Componentes Ritualísticos' }));
  const element = screen.getByLabelText('Elemento do componente ritualístico');
  expect(within(element).queryByRole('option', { name: 'Medo' })).toBeNull();
  const add = screen.getByRole('button', { name: /Adicionar à mochila/i });
  expect(add.disabled).toBe(true);
  fireEvent.change(element, { target: { value: 'Conhecimento' } });
  expect(add.disabled).toBe(false);
  fireEvent.click(add);
  fireEvent.click(abilities);
  expect(cast().disabled).toBe(false);
  fireEvent.click(cast());
  const roll = await screen.findByRole('dialog', { name: 'Aprimorar Mente · Ocultismo DT 23' });
  const burn = within(roll).getByRole('button', { name: 'Queimar componente de Conhecimento · conjurar' });
  fireEvent.click(burn);
  expect(screen.getByText(/componente queimado · sem perda de SAN/)).toBeTruthy();
  expect(cast().disabled).toBe(true);
  await waitFor(() => expect(fake.rpc).toHaveBeenCalledWith('asa_save_character', expect.objectContaining({
    p_sheet: expect.objectContaining({
      sanAtual: 40, sanPermanentLoss: 0, peAtual: 9, paranormalChecks: [],
      inventario: [expect.objectContaining({ id: 72, elemento: 'Sangue' })],
    }),
  })));
});

it('allows Camuflar Ocultismo to replace a missing component for 2 extra PE', async () => {
  fake.independent = true;
  fake.sheet = { nex: 25, classe: 'Ocultista', peAtual: 12,
    rituaisSelecionados: ['Aprimorar Mente'], selectedPowers: ['Camuflar Ocultismo'] };
  render(<App />);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  fireEvent.click(await screen.findByRole('button', { name: 'Habilidades, Poderes e Rituais' }));
  const cast = screen.getByRole('button', { name: 'Conjurar Aprimorar Mente' });
  expect(cast.disabled).toBe(true);
  fireEvent.click(screen.getByLabelText('Camuflar Ocultismo (+2 PE)'));
  expect(cast.disabled).toBe(false);
  fireEvent.click(cast);
  const roll = await screen.findByRole('dialog', { name: 'Aprimorar Mente · Ocultismo DT 25' });
  expect(within(roll).queryByRole('button', { name: /queimar/i })).toBeNull();
  fireEvent.click(await screen.findByRole('button',{name:/^(Sucesso · conjurar|Confirmar conjuração com perda)/}));
  await waitFor(() => expect(fake.rpc).toHaveBeenCalledWith('asa_save_character', expect.objectContaining({
    p_sheet: expect.objectContaining({ peAtual: 7 }),
  })));
});

it('applies the sanity cost of a fear ritual without asking for an Occultism test', async () => {
  fake.combatTurns = false;
  fake.sheet = { nex: 99, classe: 'Ocultista', trilha: 'Conduíte', sanAtual: 30, peAtual: 10 };
  render(<App />);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  fireEvent.click(await screen.findByRole('button', { name: 'Habilidades, Poderes e Rituais' }));
  fireEvent.change(screen.getByLabelText('Aliado que recebe o ritual'), { target: { value: 'scene:' } });
  fireEvent.change(screen.getByLabelText('Nome do alvo na cena'), { target: { value: 'Aliado da mesa' } });
  fireEvent.click(screen.getByRole('button', { name: 'Conjurar Canalizar o Medo' }));
  fireEvent.click(await screen.findByRole('button',{name:/^(Sucesso · conjurar|Confirmar conjuração com perda)/}));
  expect(await screen.findByText(/Medo · −10 SAN e −1 SAN permanente/)).toBeTruthy();
  expect(screen.queryByRole('group', { name: /Ocultismo DT/ })).toBeNull();
  expect(screen.getByRole('group', { name: 'Sanidade (SAN)' }).querySelector('.sheet-resource-value').textContent)
    .toMatch(/19\s*\/\s*114/);
});

it('applies the known accessory cost only while held, including in the grimoire', async () => {
  fake.combatTurns = false;
  fake.sheet = { nex: 30, classe: 'Ocultista', trilha: 'Conduíte', peAtual: 12, rituaisSelecionados: ['Arma Atroz'], inventario: [
    { id: 19, nome: 'Vestimenta', cat: 2, espacos: 1, curseRitual: 'Arma Atroz', maldicoes: ['Conjuração'], acquisition: 'campo' },
    ritualKnife,
  ] };
  render(<App />);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  fireEvent.click(await screen.findByTitle('Inventário'));
  const item = within(screen.getByRole('region', { name: 'Uso de Arma Atroz no inventário' }));
  fireEvent.change(item.getByLabelText('Forma do ritual do item'), { target: { value: 'discente' } });
  fireEvent.change(item.getByLabelText('Arma corpo a corpo'), { target: { value: 'item:71' } });
  expect(item.getByRole('button', { name: 'Conjurar pelo acessório · 2 PE' }).disabled).toBe(true);
  fireEvent.click(item.getByRole('button', { name: 'Empunhar acessório' }));
  expect(item.getByRole('button', { name: 'Conjurar pelo acessório · 2 PE' }).disabled).toBe(false);
  fireEvent.click(screen.getByRole('button', { name: 'Habilidades, Poderes e Rituais' }));
  const form = screen.getByLabelText('Forma de Arma Atroz');
  fireEvent.change(form, { target: { value: 'discente' } });
  expect(screen.getByText('CUSTO: 2 PE')).toBeTruthy();
  expect(screen.getByText('Conjuração · Vestimenta empunhado.')).toBeTruthy();
});

it('adds Amaldiçoar Arma at NEX 10 without consuming a slot and lets the player choose its element', async () => {
  fake.combatTurns = false;
  fake.sheet = { nex: 10, classe: 'Ocultista', trilha: 'Lâmina Paranormal', peAtual: 6, inventario: [ritualKnife, component('Sangue')] };
  vi.spyOn(window, 'alert').mockImplementation(() => {});
  render(<App />);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  fireEvent.click(await screen.findByRole('button', { name: 'Habilidades, Poderes e Rituais' }));
  expect(screen.getByText('Concedido por Lâmina Maldita · NEX 10%')).toBeTruthy();
  expect(screen.getByText(/vagas de ritual preenchidas/i).textContent).toContain('0 / 4');
  expect(screen.queryByRole('button', { name: /esquecer amaldiçoar arma/i })).toBeNull();
  const cast = screen.getByRole('button', { name: 'Conjurar Amaldiçoar Arma' });
  expect(cast.disabled).toBe(true);
  fireEvent.change(screen.getByLabelText('Elemento de Amaldiçoar Arma'), { target: { value: 'Sangue' } });
  expect(cast.disabled).toBe(true);
  fireEvent.change(screen.getByLabelText('Arma corpo a corpo ou munição'), { target: { value: 'item:71' } });
  expect(cast.disabled).toBe(false);
  fireEvent.click(cast);
  fireEvent.click(await screen.findByRole('button',{name:/^(Sucesso · conjurar|Confirmar conjuração com perda)/}));
  await waitFor(() => expect(fake.logs.some(log => log.acao.includes('Amaldiçoar Arma') && log.acao.includes('em Faca') && log.acao.includes('[-1 PE]'))).toBe(true));
});

it('preserves a previously learned Amaldiçoar Arma and can release its ordinary slot without losing the trail grant', async () => {
  fake.sheet = {
    nex: 10, classe: 'Ocultista', trilha: 'Lâmina Paranormal',
    rituaisSelecionados: ['Amaldiçoar Arma'], ritualElements: { 'Amaldiçoar Arma': 'Sangue' },
  };
  render(<App />);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  fireEvent.click(await screen.findByRole('button', { name: 'Habilidades, Poderes e Rituais' }));
  expect(screen.getAllByRole('heading', { name: /amaldiçoar arma/i })).toHaveLength(1);
  expect(screen.getByText(/vagas de ritual preenchidas/i).textContent).toContain('1 / 4');
  fireEvent.click(screen.getByRole('button', { name: 'Liberar a vaga de aprendizado de Amaldiçoar Arma' }));
  expect(screen.getByText(/vagas de ritual preenchidas/i).textContent).toContain('0 / 4');
  expect(screen.getByRole('heading', { name: /amaldiçoar arma/i })).toBeTruthy();
  expect(screen.queryByLabelText('Elemento de Amaldiçoar Arma')).toBeNull();
});

it('grants only the matching fear ritual and excludes every exclusive from the learning library', async () => {
  fake.sheet = { nex: 99, classe: 'Ocultista', trilha: 'Conduíte', rituaisSelecionados: ['Lâmina do Medo'] };
  render(<App />);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  fireEvent.click(await screen.findByRole('button', { name: 'Habilidades, Poderes e Rituais' }));
  expect(screen.getByRole('heading', { name: /canalizar o medo/i })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Conjurar Lâmina do Medo' })).toBeNull();
  expect(screen.getByText(/vagas de ritual preenchidas/i).textContent).toMatch(/0\s*\//);
  fireEvent.click(screen.getByRole('button', { name: /explorar biblioteca/i }));
  const library = within(screen.getByRole('dialog', { name: 'Biblioteca arcana' }));
  fireEvent.change(library.getByRole('option', { name: 'Medo', exact: true }).closest('select'), { target: { value: 'Medo' } });
  expect(library.getByText('CINERÁRIA')).toBeTruthy();
  for (const name of ['Canalizar o Medo', 'Lâmina do Medo', 'Conhecendo o Medo', 'Medo Tangível', 'Presença do Medo']) {
    expect(library.queryByText(name.toUpperCase())).toBeNull();
  }
});

it.each([
  [20, "", false, false, false],
  [30, "", false, true, false],
  [55, "Sangue", false, true, false],
  [55, "Energia", true, true, false],
  [55, "Sangue", true, true, true],
])('checks the advanced forms of Arma Atroz at NEX %i in voice mode without initiative', async (nex, element, active, discente, verdadeira) => {
  fake.combatTurns = false;
  fake.sheet = { nex, classe: 'Ocultista', trilha: 'Conduíte', peAtual: 30,
    affinity: { element, active }, rituaisSelecionados: ['Arma Atroz'], inventario: [ritualKnife] };
  render(<App />);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  fireEvent.click(await screen.findByRole('button', { name: 'Habilidades, Poderes e Rituais' }));
  const form = screen.getByLabelText('Forma de Arma Atroz');
  expect(within(form).getByRole('option', { name: /discente/i }).disabled).toBe(!discente);
  expect(within(form).getByRole('option', { name: /verdadeira/i }).disabled).toBe(!verdadeira);
  const discenteText = screen.getByText(/^Discente \(\+2 PE\): muda o bônus para \+5 em testes de ataque/);
  const verdadeiroText = screen.getByText(/^Verdadeiro \(\+5 PE\): muda o bônus para \+5 em testes de ataque/);
  expect(discenteText.getAttribute('aria-current')).toBeNull();
  expect(verdadeiroText.getAttribute('aria-current')).toBeNull();
  if (discente) {
    fireEvent.change(form, { target: { value: 'discente' } });
    expect(discenteText.getAttribute('aria-current')).toBe('true');
    expect(verdadeiroText.getAttribute('aria-current')).toBeNull();
  }
  if (!verdadeira) {
    expect(within(form).getByRole('option', { name: /verdadeira/i }).title).toMatch(/afinidade ativa com Sangue/);
  } else {
    vi.spyOn(window, 'alert').mockImplementation(() => {});
    fireEvent.change(form, { target: { value: 'verdadeiro' } });
    expect(verdadeiroText.getAttribute('aria-current')).toBe('true');
    expect(discenteText.getAttribute('aria-current')).toBeNull();
    fireEvent.change(screen.getByLabelText('Arma corpo a corpo'), { target: { value: 'item:71' } });
    fireEvent.click(screen.getByRole('button', { name: /conjurar/i }));
  fireEvent.click(await screen.findByRole('button',{name:/^(Sucesso · conjurar|Confirmar conjuração com perda)/}));
    await waitFor(() => expect(fake.logs.some(entry => entry.acao.includes('(VERDADEIRO)') && entry.acao.includes('[-6 PE]'))).toBe(true));
  }
});

it('blocks Discente at NEX 30 even when there is enough PE to pay for it', async () => {
  const spells = ['Aprimorar Mente', 'Detecção de Ameaças', 'Esconder dos Olhos'];
  fake.sheet = { nex: 30, classe: 'Ocultista', trilha: 'Graduado',
    peAtual: 30, rituaisSelecionados: spells };
  render(<App />);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  fireEvent.click(await screen.findByRole('button', { name: 'Habilidades, Poderes e Rituais' }));
  for (const spell of spells) {
    const form = screen.getByLabelText(`Forma de ${spell}`);
    expect(within(form).getByRole('option', { name: /discente/i }).disabled).toBe(true);
    expect(within(form).getByRole('option', { name: /discente/i }).title).toBe('Requer acesso ao 3º círculo.');
    fireEvent.change(form, { target: { value: 'discente' } });
    expect(form.value).toBe('basico');
  }
  expect(fake.logs).toHaveLength(0);
});

it('requires the table roll for Cicatrização and clears it after applying the healing', async () => {
  fake.combatTurns = false;
  fake.sheet = { nex: 5, classe: 'Ocultista', pvAtual: 2, peAtual: 10,
    rituaisSelecionados: ['Cicatrização'], inventario: [component('Morte')] };
  render(<App />);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  fireEvent.click(await screen.findByRole('button', { name: 'Habilidades, Poderes e Rituais' }));
  const cast = screen.getByRole('button', { name: 'Conjurar Cicatrização' });
  const roll = screen.getByRole('spinbutton', { name: /Resultado de 3d8 rolados na mesa/ });
  expect(cast.disabled).toBe(true);
  fireEvent.change(roll, { target: { value: '25' } });
  expect(cast.disabled).toBe(true);
  fireEvent.change(roll, { target: { value: '3' } });
  expect(screen.getByText('Recupera 6 PV')).toBeTruthy();
  fireEvent.click(cast);
  fireEvent.click(await screen.findByRole('button',{name:/^(Sucesso · conjurar|Confirmar conjuração com perda)/}));
  await waitFor(() => expect(roll.value).toBe(''));
  await waitFor(() => expect(fake.rpc.mock.calls.some(([name,args]) =>
    name === 'asa_save_character' && args.p_sheet.pvAtual === 8)).toBe(true), { timeout: 3000 });
});

it('sends the selected ally with a confirmed supportive ritual without revealing their name', async () => {
  const ally = '00000000-0000-4000-8000-000000000099';
  const rpc = fake.rpc.getMockImplementation();
  fake.rpc.mockImplementation((name, args) => name === 'asa_ritual_buff_targets'
    ? Promise.resolve({data:[{id:ally,name:'Aliado 2'}],error:null}) : rpc(name, args));
  fake.combatTurns = false;
  fake.sheet = { nex: 5, classe: 'Ocultista', peAtual: 10,
    rituaisSelecionados: ['Coincidência Forçada'], inventario: [component('Energia')] };
  render(<App />);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  fireEvent.click(await screen.findByRole('button', { name: 'Habilidades, Poderes e Rituais' }));
  await screen.findByRole('option', { name: 'Aliado 2' });
  fireEvent.change(screen.getByLabelText('Alvo do ritual'), { target: { value: ally } });
  fireEvent.click(screen.getByRole('button', { name: 'Conjurar Coincidência Forçada' }));
  fireEvent.click(await screen.findByRole('button',{name:/^(Sucesso · conjurar|Confirmar conjuração com perda)/}));
  await waitFor(() => expect(fake.logs.some(entry => entry.acao.includes(`[buff:${characterId}:${ally}:]`))).toBe(true));
  expect(fake.logs[0].acao).toContain('em Aliado 2');
});

it('configures a paranormal item and persists the sworn ammunition target by item id', async () => {
  fake.sheet = { inventario: [
    { id: 8, nome: 'Amarras Paranormais', cat: 2, espacos: 1, acquisition: 'campo' },
    { id: 9, nome: 'Munição Jurada', cat: 2, espacos: 1, acquisition: 'campo' },
  ] };
  render(<App />);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  fireEvent.click(await screen.findByRole('button', { name: 'Inventário' }));
  const restraint = within(screen.getByRole('article', { name: 'Amarras Paranormais' }));
  fireEvent.click(restraint.getByRole('button', { name: 'Definir elemento' }));
  fireEvent.change(screen.getByLabelText('Elemento do item'), { target: { value: 'Sangue' } });
  fireEvent.click(screen.getByRole('button', { name: 'Salvar melhorias' }));
  const ammo = within(screen.getByRole('article', { name: 'Munição Jurada' }));
  fireEvent.click(ammo.getByText('Configurar Munição Jurada'));
  fireEvent.change(ammo.getByLabelText('Alvo da munição'), { target: { value: 'scene:' } });
  fireEvent.change(ammo.getByLabelText('Identificação na cena'), { target: { value: 'Sentinela' } });
  fireEvent.click(ammo.getByRole('button', { name: 'Salvar escolha' }));
  await waitFor(() => expect(fake.rpc).toHaveBeenCalledWith('asa_save_character', expect.objectContaining({
    p_sheet: expect.objectContaining({ inventario: expect.arrayContaining([
      expect.objectContaining({ id: 8, elemento: 'Sangue' }),
      expect.objectContaining({ id: 9, actionBinding: 'Alvo da munição: Sentinela' }),
    ]) }),
  })), { timeout: 2500 });
});

it('uses a chosen weapon and scene target for Tiro de Cobertura and excludes non-firearms', async () => {
  fake.combatTurns = false;
  fake.sheet = { nex: 15, classe: 'Combatente', peAtual: 6, selectedPowers: ['Tiro de Cobertura'],
    inventario: [{ id: 7, nome: 'Pistola', cat: 1, espacos: 1 }, ritualKnife] };
  render(<App />);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  fireEvent.click(await screen.findByRole('button', { name: 'Habilidades, Poderes e Rituais' }));
  const panel = within(screen.getByText('Usar Tiro de Cobertura').closest('details'));
  fireEvent.click(panel.getByText('Usar Tiro de Cobertura'));
  const gun = panel.getByLabelText('Arma de fogo');
  expect(within(gun).queryByRole('option', { name: 'Faca' })).toBeNull();
  fireEvent.change(gun, { target: { value: 'item:7' } });
  const register = panel.getByRole('button', { name: /Registrar Tiro de Cobertura/ });
  expect(register.disabled).toBe(true);
  fireEvent.change(panel.getByLabelText('Pessoa ou criatura'), { target: { value: 'scene:' } });
  fireEvent.change(panel.getByLabelText('Identificação na cena'), { target: { value: 'Sentinela' } });
  fireEvent.click(register);
  await waitFor(() => expect(fake.logs.some(entry => entry.acao.includes('Arma de fogo: Pistola') &&
    entry.acao.includes('Pessoa ou criatura: Sentinela'))).toBe(true));
});

it('requires a mode for Chamas do Caos and offers melee weapons only for Chamejar', async () => {
  fake.combatTurns = false;
  fake.sheet = { nex: 30, classe: 'Ocultista', peAtual: 10, rituaisSelecionados: ['Chamas do Caos'],
    inventario: [ritualKnife, { id: 7, nome: 'Pistola', cat: 1, espacos: 1 }, component('Energia')] };
  render(<App />);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  fireEvent.click(await screen.findByRole('button', { name: 'Habilidades, Poderes e Rituais' }));
  const cast = screen.getByRole('button', { name: 'Conjurar Chamas do Caos' });
  expect(cast.disabled).toBe(true);
  const mode = screen.getByLabelText('Efeito do ritual');
  fireEvent.change(mode, { target: { value: 'Chamejar' } });
  const weapon = screen.getByLabelText('Arma corpo a corpo');
  expect(within(weapon).queryByRole('option', { name: /Pistola/ })).toBeNull();
  fireEvent.change(weapon, { target: { value: 'item:71' } });
  expect(cast.disabled).toBe(false);
  fireEvent.change(mode, { target: { value: 'Extinguir' } });
  expect(cast.disabled).toBe(true);
  fireEvent.change(screen.getByLabelText('Chama na cena'), { target: { value: 'Incêndio no balcão' } });
  fireEvent.click(cast);
  fireEvent.click(await screen.findByRole('button',{name:/^(Sucesso · conjurar|Confirmar conjuração com perda)/}));
  await waitFor(() => expect(fake.logs.some(entry => entry.acao.includes('Incêndio no balcão (Extinguir)'))).toBe(true));
});

it('persists the chosen known ritual and applies the Ritual Predileto discount to a cast', async () => {
  fake.combatTurns = false;
  fake.sheet = { nex: 30, classe: 'Ocultista', peAtual: 9, selectedPowers: ['Ritual Predileto'],
    rituaisSelecionados: ['Arma Atroz'], inventario: [ritualKnife, component('Sangue')] };
  render(<App />);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  fireEvent.click(await screen.findByRole('button', { name: 'Habilidades, Poderes e Rituais' }));
  fireEvent.change(screen.getByLabelText('Ritual escolhido para Ritual Predileto'), { target: { value: 'Arma Atroz' } });
  expect(screen.getByText('Ritual Predileto · −1 PE.')).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Forma de Arma Atroz'), { target: { value: 'discente' } });
  fireEvent.change(screen.getByLabelText('Arma corpo a corpo'), { target: { value: 'item:71' } });
  fireEvent.click(screen.getByRole('button', { name: 'Conjurar Arma Atroz' }));
  fireEvent.click(await screen.findByRole('button',{name:/^(Sucesso · conjurar|Confirmar conjuração com perda)/}));
  await waitFor(() => expect(fake.logs.some(entry => entry.acao.includes('Arma Atroz (DISCENTE)') &&
    entry.acao.includes('[-2 PE]'))).toBe(true));
});

it('creates a seal for the selected learned ritual and uses an interlude action', async () => {
  fake.combatTurns = false;
  fake.sheet = { nex: 15, classe: 'Ocultista', peAtual: 9, selectedPowers: ['Criar Selo'],
    rituaisSelecionados: ['Arma Atroz'] };
  render(<App />);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  fireEvent.click(await screen.findByRole('button', { name: 'Habilidades, Poderes e Rituais' }));
  fireEvent.click(screen.getByText('Usar Criar Selo'));
  fireEvent.change(screen.getByLabelText('Ritual para gravar no selo'), { target: { value: 'Arma Atroz' } });
  fireEvent.click(screen.getByRole('button', { name: 'Registrar Criar Selo · 1 PE' }));
  await waitFor(() => expect(fake.rpc).toHaveBeenCalledWith('asa_save_character', expect.objectContaining({
    p_sheet: expect.objectContaining({ peAtual: 8, rest: expect.objectContaining({ other: 1 }), inventario: [
      expect.objectContaining({ nome: 'Selos Paranormais · 1º círculo', curseRitual: 'Arma Atroz' }),
    ] }),
  })), { timeout: 2500 });
});

it('queues a single manually rolled Cicatrização for each selected ally in the true form', async () => {
  const first = '00000000-0000-4000-8000-000000000097';
  const second = '00000000-0000-4000-8000-000000000098';
  const rpc = fake.rpc.getMockImplementation();
  fake.rpc.mockImplementation((name, args) => name === 'asa_campaign_spell_targets'
    ? Promise.resolve({ data: [{ id: first, name: 'Dani' }, { id: second, name: 'Valdo' }], error: null }) : rpc(name, args));
  fake.combatTurns = false;
  fake.sheet = { nex: 85, classe: 'Ocultista', peAtual: 25, rituaisSelecionados: ['Cicatrização'],
    affinity: { element: 'Morte', active: true } };
  render(<App />);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  fireEvent.click(await screen.findByRole('button', { name: 'Habilidades, Poderes e Rituais' }));
  await screen.findByRole('option', { name: 'Dani' });
  fireEvent.change(screen.getByLabelText('Forma de Cicatrização'), { target: { value: 'verdadeiro' } });
  fireEvent.change(screen.getByLabelText('Alvo do ritual'), { target: { value: first } });
  fireEvent.click(screen.getByRole('checkbox', { name: 'Valdo' }));
  fireEvent.change(screen.getByLabelText('Resultado de 7d8 rolados na mesa'), { target: { value: '21' } });
  fireEvent.click(screen.getByRole('button', { name: 'Conjurar Cicatrização' }));
  fireEvent.click(await screen.findByRole('button',{name:/^(Sucesso · conjurar|Confirmar conjuração com perda)/}));
  await waitFor(() => expect(fake.rpc.mock.calls.filter(([name]) => name === 'asa_queue_ritual_heal')
    .map(([, args]) => [args.p_target_id, args.p_dice])).toEqual([[first, 21], [second, 21]]));
});

it.each([390, 1440])('chooses inventory items from the library and respects requisition limits at %ipx', async (width) => {
  const originalWidth = window.innerWidth;
  window.innerWidth = width;
  try {
    render(<App/>);
    await screen.findByRole('heading', { name: 'Agent A' });
    fireEvent.click(screen.getByText('Abrir ficha'));
    fireEvent.click(await screen.findByRole('button', { name: 'Inventário' }));
    const launcher = screen.getByRole('button', { name: 'Abrir biblioteca de itens' });
    launcher.focus();
    fireEvent.click(launcher);

    const library = within(screen.getByRole('dialog', { name: 'Biblioteca de itens' }));
    const search = library.getByRole('searchbox');
    const filters = within(library.getByRole('group', { name: 'Tipos de item' }));
    expect(filters.getByRole('button', { name: 'Todos', pressed: true })).toBeTruthy();
    const categories = within(library.getByRole('group', { name: 'Categorias do tipo de item' }));
    fireEvent.click(filters.getByRole('button', { name: 'Armas' }));
    fireEvent.click(categories.getByRole('button', { name: 'Categoria III', exact: true }));
    expect(library.getByRole('heading', { name: 'Fuzil de Precisão' })).toBeTruthy();
    expect(library.queryByRole('heading', { name: 'Faca' })).toBeNull();
    fireEvent.click(filters.getByRole('button', { name: 'Munições' }));
    expect(categories.getByRole('button', { name: 'Todas as categorias', pressed: true })).toBeTruthy();
    expect(categories.queryByRole('button', { name: 'Categoria III', exact: true })).toBeNull();
    for (const [filter, item] of [
      ['Munições', 'Balas Curtas (Pacote)'],
      ['Proteções', 'Proteção Leve'],
      ['Geral', 'Kit de Perícia'],
    ]) {
      fireEvent.click(filters.getByRole('button', { name: filter }));
      expect(library.getByRole('heading', { name: item, exact: true })).toBeTruthy();
      expect(library.queryByRole('heading', { name: 'Faca' })).toBeNull();
    }
    fireEvent.click(filters.getByRole('button', { name: 'Itens Amaldiçoados' }));
    expect(library.getAllByRole('article')).toHaveLength(32);
    expect(library.getByRole('heading', { name: 'Faixas da Vidência' })).toBeTruthy();
    expect(library.getByRole('heading', { name: 'Vislumbre do Fim' })).toBeTruthy();
    expect(library.queryByRole('heading', { name: 'Faca' })).toBeNull();

    fireEvent.click(filters.getByRole('button', { name: 'Munições' }));
    fireEvent.change(search, { target: { value: 'precisao' } });
    expect(library.getByText('Nenhum item encontrado.')).toBeTruthy();
    fireEvent.click(filters.getByRole('button', { name: 'Armas' }));
    expect(library.queryByRole('heading', { name: 'Faca' })).toBeNull();
    expect(library.getByText(/Categoria III · \d+ espaços/)).toBeTruthy();
    expect(library.getByText(/Dano .* Crítico/)).toBeTruthy();
    fireEvent.click(library.getByRole('button', { name: 'Escolher Fuzil de Precisão' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(launcher);
    const panel = within(screen.getByRole('region', { name: 'Item selecionado' }));
    expect(panel.getByRole('heading', { name: 'Fuzil de Precisão' })).toBeTruthy();
    const add = screen.getByRole('button', { name: /Adicionar à mochila/i });
    expect(add.disabled).toBe(true);
    expect(screen.getByText(/A patente não tem vaga de requisição/)).toBeTruthy();

    fireEvent.change(screen.getByRole('combobox', { name: 'Origem do item' }), { target: { value: 'campo' } });
    expect(add.disabled).toBe(false);
    fireEvent.click(add);
    expect(screen.queryByRole('region', { name: 'Item selecionado' })).toBeNull();
    expect(screen.getByText('FUZIL DE PRECISÃO')).toBeTruthy();
    expect(screen.getByRole('combobox', { name: 'Origem do item' }).value).toBe('ordem');
  } finally {
    window.innerWidth = originalWidth;
  }
});

it('adds cursed gear through the inventory with circle-specific categories and unique-item checks', async () => {
  render(<App/>);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  fireEvent.click(await screen.findByRole('button', { name: 'Inventário' }));

  function openCursedCatalog() {
    fireEvent.click(screen.getByRole('button', { name: /biblioteca de itens|trocar item/i }));
    const library = within(screen.getByRole('dialog', { name: 'Biblioteca de itens' }));
    fireEvent.click(library.getByRole('button', { name: 'Itens Amaldiçoados' }));
    return library;
  }

  const library = openCursedCatalog();
  fireEvent.change(library.getByRole('searchbox'), { target: { value: 'selos paranormais' } });
  expect(library.getAllByRole('article')).toHaveLength(4);
  ['I', 'II', 'III', 'IV'].forEach((category, index) => {
    const entry = library.getByRole('heading', { name: `Selos Paranormais · ${index + 1}º círculo` }).closest('article');
    expect(within(entry).getByText(new RegExp(`Categoria ${category} · 1 espaço$`))).toBeTruthy();
  });
  fireEvent.click(library.getByRole('button', { name: 'Escolher Selos Paranormais · 1º círculo' }));
  const add = screen.getByRole('button', { name: /Adicionar à mochila/i });
  const origin = screen.getByRole('combobox', { name: 'Origem do item' });
  expect(add.disabled).toBe(true);
  expect(screen.getByText(/Agente Especial ou superior/)).toBeTruthy();
  fireEvent.change(origin, { target: { value: 'campo' } });
  fireEvent.click(add);
  expect(screen.getByText('SELOS PARANORMAIS · 1º CÍRCULO')).toBeTruthy();

  fireEvent.click(openCursedCatalog().getByRole('button', { name: 'Escolher Jaqueta de Veríssimo' }));
  expect(screen.getByText('Medo · Categoria IV · 1 espaço')).toBeTruthy();
  fireEvent.change(origin, { target: { value: 'campo' } });
  fireEvent.click(add);
  fireEvent.click(openCursedCatalog().getByRole('button', { name: 'Escolher Jaqueta de Veríssimo' }));
  expect(screen.getByText('Esta ficha já carrega esse item único.')).toBeTruthy();
  expect(add.disabled).toBe(true);
});

it('chooses Versatilidade without replacing the current trail and opens the paranormal library after Transcender', async () => {
  fake.sheet = { nex: 50, trilha: 'Tropa de Choque' };
  render(<App/>);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  fireEvent.click(await screen.findByRole('button', { name: 'Habilidades, Poderes e Rituais' }));
  fireEvent.click(screen.getByRole('button', { name: 'Escolher Versatilidade' }));
  const versatility = screen.getByRole('dialog', { name: 'Biblioteca de Versatilidade' });
  const choices = within(versatility);
  expect(choices.getAllByRole('heading', { level: 3 })[0].textContent).toBe('A Favorita');
  fireEvent.click(choices.getByRole('button', { name: 'Poderes de classe' }));
  expect(choices.queryByRole('button', { name: 'Escolher A Favorita' })).toBeNull();
  expect(choices.getByRole('button', { name: 'Escolher Armamento Pesado' })).toBeTruthy();
  fireEvent.click(choices.getByRole('button', { name: 'Outras trilhas' }));
  expect(choices.getByText('Primeira habilidade de Aniquilador')).toBeTruthy();
  expect(choices.queryByRole('button', { name: 'Escolher Casca Grossa' })).toBeNull();
  expect(choices.queryByRole('button', { name: 'Escolher Armamento Pesado' })).toBeNull();
  fireEvent.click(choices.getByRole('button', { name: 'Escolher A Favorita' }));
  expect(within(screen.getByRole('region', { name: 'Versatilidade' })).getByText('A Favorita · Aniquilador')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Personagem' }));
  expect(screen.getByDisplayValue('Tropa de Choque')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Habilidades, Poderes e Rituais' }));

  fireEvent.click(screen.getAllByRole('button', { name: 'Abrir biblioteca de poderes' })[0]);
  const classLibrary = screen.getByRole('dialog', { name: 'Biblioteca de poderes da classe' });
  expect(within(classLibrary).getByRole('heading', { name: 'Armamento Pesado' })).toBeTruthy();
  fireEvent.click(within(classLibrary).getByRole('button', { name: 'Escolher Transcender' }));
  const paranormal = screen.getByRole('dialog', { name: 'Biblioteca de poderes paranormais' });
  expect(within(paranormal).getByRole('heading', { name: 'Aprender Ritual' })).toBeTruthy();
  fireEvent.keyDown(within(paranormal).getByRole('searchbox'), { key: 'Escape' });
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.getAllByRole('button', { name: 'Abrir biblioteca de poderes' })).toHaveLength(3);

  fireEvent.click(screen.getAllByRole('button', { name: 'Abrir biblioteca de poderes' })[0]);
  fireEvent.click(screen.getByRole('button', { name: 'Escolher Transcender' }));
  fireEvent.click(screen.getByRole('button', { name: 'Escolher Aprender Ritual' }));
  await waitFor(() => {
    expect(fake.rpc.mock.calls.some(([name, args]) => name === 'asa_save_character'
      && args.p_sheet.versatility?.name === 'Aniquilador'
      && args.p_sheet.selectedPowers[0] === 'Transcender'
      && args.p_sheet.selectedParanormalPowers[0] === 'Aprender Ritual')).toBe(true);
  });
});

it('keeps the standard sheet until the user enters the full-screen virtual tabletop', async () => {
  fake.sheet = { nex: 5, pvAtual: 10, inventario: [ritualKnife, component('Sangue')] };
  render(<App/>);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  await screen.findByText('A.S.A. BIO-MONITOR');
  expect(screen.queryByRole('region', { name: 'Mesa virtual' })).toBeNull();
  expect(screen.getByTitle('Mesa de Combate')).toBeTruthy();

  fireEvent.click(screen.getByTitle('Mesa virtual'));
  const map = await screen.findByRole('region', { name: 'Mesa virtual' });
  expect(map.classList.contains('vt-map-workspace')).toBe(true);
  fireEvent.click(within(map).getByRole('button', { name: 'Ficha' }));
  const sheet = await screen.findByRole('dialog', { name: 'Ficha' });
  expect(within(sheet).getByRole('group', { name: 'Sanidade (SAN)' })).toBeTruthy();
  const area = within(sheet).getByLabelText('Área de ação');
  expect(area.value).toBe('status');
  fireEvent.click(within(sheet).getByRole('button',{name:'Reduzir 1 de PV'}));
  for (const value of ['classe','pericias','rituais','armas','inventario']) {
    fireEvent.change(area,{target:{value}});
    expect(within(sheet).getByRole('group',{name:'PV'}).textContent).toContain('9');
    if (value === 'armas') {
      expect(within(sheet).getByRole('article',{name:'Faca'})).toBeTruthy();
      expect(within(sheet).getAllByRole('article')).toHaveLength(1);
    }
    expect(within(sheet).queryByText(/PROFILER_ARQUÉTIPO|Resetar perícias|ADICIONAR À MOCHILA|APRENDER RITUAL/)).toBeNull();
    expect(within(sheet).queryByLabelText(/Outros bônus de/)).toBeNull();
  }
  fireEvent.click(within(sheet).getByRole('button', { name: 'Fechar ficha' }));
  expect(screen.getByRole('region', { name: 'Mesa virtual' })).toBe(map);
  fireEvent.click(within(map).getByRole('button', { name: 'Voltar ao site' }));
  expect(screen.getByText('A.S.A. BIO-MONITOR')).toBeTruthy();
  expect(screen.queryByRole('region', { name: 'Mesa virtual' })).toBeNull();
});
it('keeps the skill controls editable in the mobile sheet', async () => {
  const desktopWidth = window.innerWidth;
  window.innerWidth = 390;
  try {
    render(<App/>);
    await screen.findByRole('heading', { name: 'Agent A' });
    fireEvent.click(screen.getByText('Abrir ficha'));
    fireEvent.click(await screen.findByTitle('Perícias'));

    const table = screen.getByRole('table', { name: 'Tabela de perícias' });
    const bonus = within(table).getByRole('spinbutton', { name: 'Outros bônus de Acrobacia' });
    const grade = within(table).getByRole('combobox', { name: 'Grau de Acrobacia' });
    fireEvent.change(bonus, { target: { value: '2' } });
    fireEvent.change(grade, { target: { value: 'treinado' } });

    expect(bonus.value).toBe('2');
    expect(grade.value).toBe('treinado');
    expect(within(table).getByRole('row', { name: /Acrobacia/ }).cells[2].textContent).toBe('7');
    expect(screen.getByRole('navigation', { name: 'Navegação da ficha' }).querySelector('[aria-current=page]').title).toBe('Perícias');
  } finally {
    window.innerWidth = desktopWidth;
  }
});

it('restores 1 PV after successful first aid and increases DT on the next fall', async () => {
  fake.sheet = { pvAtual: 1 };
  render(<App/>);
  await screen.findByRole('heading', { name: 'Agent A' });
  fireEvent.click(screen.getByText('Abrir ficha'));
  fireEvent.click(await screen.findByRole('button', { name: 'Reduzir 1 de PV' }));
  await screen.findByText(/Primeiros Socorros · Medicina DT 20/);
  fireEvent.click(screen.getByRole('button', {name: /Confirmar sucesso em Primeiros Socorros/}));
  expect(screen.getByRole('group', {name: 'PV'}).textContent).toMatch(/1\s*\//);
  expect(screen.queryByText(/Inconsciente a 0 PV/)).toBeNull();
  fireEvent.click(screen.getByRole('button', {name: 'Reduzir 1 de PV'}));
  await screen.findByText(/Primeiros Socorros · Medicina DT 25/);
});

it('transfers only available PV to another sheet after a successful cast',async()=>{
  const target='00000000-0000-4000-8000-000000000097';
  const rpc=fake.rpc.getMockImplementation();
  fake.rpc.mockImplementation((name,args)=>name==='asa_campaign_spell_targets'?Promise.resolve({data:[{id:target,name:'Dani'}]}):rpc(name,args));
  fake.combatTurns=false;
  fake.sheet={nex:30,classe:'Ocultista',pvAtual:7,peAtual:10,rituaisSelecionados:['Transfusão Vital'],inventario:[component('Sangue')]};
  render(<App/>);
  await screen.findByRole('heading',{name:'Agent A'});
  fireEvent.click(screen.getByText('Abrir ficha'));
  fireEvent.click(await screen.findByRole('button',{name:'Habilidades, Poderes e Rituais'}));
  await screen.findByRole('option',{name:'Dani'});
  fireEvent.change(screen.getByLabelText('Alvo do ritual'),{target:{value:target}});
  const cast=screen.getByRole('button',{name:'Conjurar Transfusão Vital'});
  const input=screen.getByLabelText(/PV a transferir/);
  fireEvent.change(input,{target:{value:'7'}});
  expect(cast.disabled).toBe(true);
  fireEvent.change(input,{target:{value:'6'}});
  expect(cast.disabled).toBe(false);
  fireEvent.click(cast);
  fireEvent.click(await screen.findByRole('button',{name:/^(Sucesso · conjurar|Confirmar conjuração com perda)/}));
  await waitFor(()=>expect(fake.logs[0]?.acao).toContain(':'+target+':6]'));
  await waitFor(()=>expect(fake.rpc.mock.calls.some(([name,args])=>name==='asa_save_character'&&args.p_sheet.pvAtual===1)).toBe(true),{timeout:3000});
});
it('consumes a spray once and adds the fixed two PV',async()=>{
  fake.combatTurns=false;
  fake.sheet={nex:30,classe:'Combatente',pvAtual:2,inventario:[{nome:'Cicatrizante',id:88,grupo:'Equipamento Geral',espacos:1,cat:1}]};
  render(<App/>);
  await screen.findByRole('heading',{name:'Agent A'});
  fireEvent.click(screen.getByText('Abrir ficha'));
  fireEvent.click(await screen.findByRole('button',{name:'Inventário'}));
  fireEvent.click(await screen.findByText('Usar Cicatrizante'));
  fireEvent.change(screen.getByLabelText('Quem recebe o cicatrizante'),{target:{value:'self'}});
  fireEvent.change(screen.getByLabelText('Resultado de 2d8'),{target:{value:'7'}});
  fireEvent.click(screen.getByText('Registrar Cicatrizante'));
  await waitFor(()=>expect(fake.rpc.mock.calls.some(([name,args])=>name==='asa_save_character'&&args.p_sheet.pvAtual===11&&!args.p_sheet.inventario.length)).toBe(true),{timeout:3000});
});

it.each([true,false])('sends first aid with the correct Medicine kit modifier (kit %s)',async kit=>{
  const target='00000000-0000-4000-8000-000000000097';
  const rpc=fake.rpc.getMockImplementation();
  fake.rpc.mockImplementation((name,args)=>name==='asa_campaign_spell_targets'?Promise.resolve({data:[{id:target,name:'Dani'}]}):rpc(name,args));
  fake.combatTurns=false;
  fake.sheet={nex:30,classe:'Combatente',inventario:kit?[{id:92,nome:'Kit de Perícia',kitSkill:'Medicina',cat:0,espacos:1}]:[]};
  render(<App/>);
  await screen.findByRole('heading',{name:'Agent A'});
  fireEvent.click(screen.getByText('Abrir ficha'));
  await screen.findByTitle('Inventário');
  const skills=screen.queryByTitle('Perícias');
  fireEvent.click(skills || screen.getByRole('button',{name:'Ver detalhado'}));
  const panel=await screen.findByText('Usar Primeiros Socorros');
  fireEvent.click(panel);
  const form=within(panel.parentElement);
  await form.findByRole('option',{name:'Dani'});
  fireEvent.change(form.getByLabelText('Aliado'),{target:{value:target}});
  fireEvent.change(form.getByLabelText('Total de Medicina'),{target:{value:'24'}});
  fireEvent.click(form.getByText('Registrar Primeiros Socorros'));
  await waitFor(()=>expect(fake.logs[0]?.acao).toContain(':'+target+':'+(kit?24:19)+']'));
});

it('Paramédico queues a 3d10 ally heal for 3 PE without consuming the kit',async()=>{
  const target='00000000-0000-4000-8000-000000000097';
  const rpc=fake.rpc.getMockImplementation();
  fake.rpc.mockImplementation((name,args)=>name==='asa_campaign_spell_targets'?Promise.resolve({data:[{id:target,name:'Dani'}]}):rpc(name,args));
  fake.combatTurns=false;
  fake.sheet={nex:40,classe:'Especialista',trilha:'Médico de Campo',peAtual:10,inventario:[{id:92,nome:'Kit de Perícia',kitSkill:'Medicina',cat:0,espacos:1}]};
  render(<App/>);
  await screen.findByRole('heading',{name:'Agent A'});
  fireEvent.click(screen.getByText('Abrir ficha'));
  fireEvent.click(await screen.findByRole('button',{name:'Habilidades, Poderes e Rituais'}));
  const panel=await screen.findByText('Usar Paramédico');
  fireEvent.click(panel);
  const form=within(panel.parentElement);
  await form.findByRole('option',{name:'Dani'});
  fireEvent.change(form.getByLabelText('Quem recebe a cura'),{target:{value:target}});
  fireEvent.change(form.getByLabelText('Dados de cura (d10)'),{target:{value:'3'}});
  fireEvent.change(form.getByLabelText('Resultado de cura rolado na mesa'),{target:{value:'17'}});
  fireEvent.click(form.getByText('Registrar Paramédico · 3 PE'));
  await waitFor(()=>expect(fake.logs[0]?.acao).toContain(':'+target+':17]'));
  await waitFor(()=>expect(fake.rpc.mock.calls.some(([name,args])=>name==='asa_save_character'&&args.p_sheet.peAtual===7&&args.p_sheet.inventario[0]?.kitSkill==='Medicina')).toBe(true),{timeout:3000});
});

it('shows Motor de Busca as an available power of the T.I. origin', async () => {
  fake.sheet = { origin: 'T.I.', classe: 'Ocultista', trilha: 'Intuitivo', nex: 10 };
  render(<App />);
  await screen.findByRole('heading', { name: 'Agent A' }, { timeout: 3500 });
  fireEvent.click(screen.getByText('Abrir ficha'));
  fireEvent.click(await screen.findByRole('button', { name: 'Habilidades, Poderes e Rituais' }));
  const origin = screen.getByRole('article', { name: 'Motor de Busca' });
  expect(within(origin).getByText('ORIGEM · T.I.')).toBeTruthy();
  expect(screen.getByRole('article', { name: 'Mente Sã' }).parentElement).toBe(origin.parentElement);
  expect(within(origin).getByRole('combobox', { name: 'Perícia que será substituída' })).toBeTruthy();
});
