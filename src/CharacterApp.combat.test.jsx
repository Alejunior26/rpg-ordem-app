import React from 'react';
import { render, screen, fireEvent, waitFor, cleanup, act, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import App from './App';
const fake = vi.hoisted(() => ({ user: {id: '00000000-0000-4000-8000-000000000001', email: 'player@example.test'}, rpc: vi.fn(), channels: [], logs: [], role: 'player', sheet: {}, state: null, logError: null, noCharacters: false, contentPack: 'generic', bestiary: [] }));
const userId = '00000000-0000-4000-8000-000000000001';
const missionId = '00000000-0000-4000-8000-000000000010';
const characterId = '00000000-0000-4000-8000-000000000020';
const scene = { id: 'scene', columns: 24, rows: 18, fog: [], grid_visible: true, allow_player_moves: true };
vi.mock('./auth/AuthProvider', () => ({useAuth: () => ({user: fake.user, role: fake.role, loading: false, signOut: vi.fn()})}));
vi.mock('./hooks/useTabletop', () => ({ useTabletop: () => ({ scenes: [scene], tokens: [], images: {}, assets: [], room: {active_scene_id:'scene'}, loading: false, busy: false }) }));
vi.mock('./lib/supabase', () => ({supabase: {
  rpc: (...args) => fake.rpc(...args),
  channel: (name) => { const ch = {name, handlers: [], on(event, config, handler) {this.handlers.push({event, config, handler}); return this;}, subscribe() {return this;} }; fake.channels.push(ch); return ch; },
  removeChannel: vi.fn(),
  from: (table) => {
    let insert;
    const filters = [];
    const builder = {select(){return this;},eq(k,v){filters.push([k,v]);return this;},gte(){return this;},order(){return this;},limit(){return this;},insert(rows){insert=rows; return this;},then(resolve) {
      const mission={id:missionId,name:'Missão de teste',content_pack:fake.contentPack};
      let data=table==='missions'?[mission]:table==='characters'?(fake.noCharacters?[]:[{id:characterId,owner_id:userId,name:'Agent A',mission_id:missionId,revision:0,sheet_json:{nomePersonagem:'Agent A',pvAtual:11,setupComplete:true,...fake.sheet}}]):table==='asa_combat_log'?fake.logs:table==='asa_mission_bestiary'?fake.bestiary.map(data=>({mission_id:missionId,data})):[];
      if(insert) {data=insert.map((r,i)=>({...r,id:fake.logs.length+i+1,author_id:userId})); fake.logs=[...data,...fake.logs];}
      if(table!=='asa_combat_log') for(const [k,v] of filters) data=data.filter(r=>r[k]===v);
      return Promise.resolve({data,error:insert?fake.logError:null}).then(resolve);
    }}; return builder;
  },
}}));
beforeEach(() => {
  window.localStorage.clear(); fake.role='player'; fake.sheet={}; fake.channels=[]; fake.logs=[]; fake.logError=null; fake.noCharacters=false; fake.contentPack='generic'; fake.bestiary=[];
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
async function openTable() {
  render(<App/>);
  await screen.findByDisplayValue('Agent A');
  fireEvent.click(screen.getByText('Confirmar missão e personagem'));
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
  expect(fake.channels).toHaveLength(1);
});
it('opens the original character controls inside the table without navigating away', async () => {
  await openTable();
  fireEvent.change(screen.getByLabelText('Área de ação'),{target:{value:'status'}});
  expect(await screen.findByText('A.S.A. BIO-MONITOR')).toBeTruthy();
  expect(screen.getByRole('region',{name:'Mesa virtual'})).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Área de ação'),{target:{value:'classe'}});
  expect(screen.getAllByText('ENVIAR PRO LOG').length).toBeGreaterThan(0);
  expect(screen.queryByText('Encerrar turno atual (Mestre)')).toBeNull();
  expect(screen.queryByText('Direção do combate (Mestre)')).toBeNull();
});

it.each(['dm', 'admin'])('lets a %s without a personal character add an NPC and set initiative directly from the table', async (role) => {
  const alert=vi.spyOn(window,'alert').mockImplementation(()=>{});
  fake.role=role; fake.noCharacters=true;
  fake.rpc.mockImplementation(async(name,p)=>{
    if(name!=='asa_combat_action') return {data:[]};
    if(p.p_event==='JOIN') fake.state={...fake.state,version:fake.state.version+1,participants:[...fake.state.participants,p.p_payload]};
    if(p.p_event==='SET_ORDER') fake.state={...fake.state,version:fake.state.version+1,turn_order:p.p_payload.order,turn_index:0,turn_done_by:[]};
    return {data:fake.state,error:null};
  });
  render(<App/>);
  await screen.findByRole('option',{name:'Missão de teste'});
  fireEvent.change(screen.getByLabelText('Missão'),{target:{value:missionId}});
  fireEvent.click(await screen.findByRole('button',{name:'Abrir mesa virtual como mestre'}));
  fireEvent.click(await screen.findByRole('button',{name:'Abrir combate'}));
  const direction=await screen.findByText('Direção do combate (Mestre)');
  expect(direction.closest('details').open).toBe(true);
  expect(screen.queryByText('Ações e ficha na mesa')).toBeNull();
  fireEvent.change(screen.getByPlaceholderText('Nome do monstro/NPC'),{target:{value:'Sentinela de teste'}});
  fireEvent.click(screen.getByRole('button',{name:'+ NPC'}));
  const participant=await screen.findByRole('checkbox',{name:'Sentinela de teste'});
  await waitFor(()=>expect(participant.checked).toBe(true));
  const joined=fake.rpc.mock.calls.find(([n,p])=>n==='asa_combat_action'&&p.p_event==='JOIN')[1];
  expect(joined.p_payload.userId).toMatch(/^npc:/);
  expect(joined.p_payload.characterId).toBeUndefined();
  const define=screen.getByRole('button',{name:'Definir ordem selecionada'});
  await waitFor(()=>expect(define.matches(':disabled')).toBe(false));
  fireEvent.click(define);
  await waitFor(()=>expect(fake.rpc.mock.calls.some(([n,p])=>n==='asa_combat_action'&&p.p_event==='SET_ORDER')).toBe(true));
  const order=fake.rpc.mock.calls.find(([n,p])=>n==='asa_combat_action'&&p.p_event==='SET_ORDER')[1];
  expect(order.p_mission_id).toBe(missionId);
  expect(order.p_payload.order).toEqual([joined.p_payload.userId]);
  await waitFor(()=>expect(screen.getByRole('button',{name:'Encerrar turno atual (Mestre)'}).disabled).toBe(false));
  expect(fake.rpc.mock.calls.some(([name])=>name==='asa_save_character')).toBe(false);
  expect(alert).not.toHaveBeenCalled();
});

it('executes the original ability handler from the table and reports a rejected log without success', async () => {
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

it('shows revised monster actions and their conditions for an old saved encounter and logs the revised text', async () => {
  fake.role = 'dm'; fake.contentPack='asa_tower_2077';
  fake.bestiary=[{id:'maestro',actions:[{name:'Fechar o Palco',type:'Completa',text:'Não causa dano, não atordoa e não convoca Portadores. Tecnologia DT 20.',condition_ids:['cego']}]}];
  const legacy = { id: 'maestro', actions: [{ name: 'Fechar o Palco', type: 'Completa', text: 'Texto antigo: convoca 1 Portador em 1d3 rodadas.' }] };
  fake.state.participants = [{ userId: 'monster:maestro:legacy', nome: 'Maestro em cena', kind: 'monster', monsterId: 'maestro', monster: legacy }];
  const before = JSON.stringify(fake.state.participants);
  await openTable();
  await waitFor(()=>expect(screen.queryByText(/Texto antigo:/)).toBeNull());
  const button = screen.getByRole('button', { name: 'Usar Fechar o Palco de Maestro em cena' });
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
    await screen.findByDisplayValue('Agent A');
    fireEvent.click(screen.getByText('Confirmar missão e personagem'));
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
    await screen.findByDisplayValue('Agent A');
    fireEvent.click(screen.getByText('Confirmar missão e personagem'));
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
  await screen.findByDisplayValue('Agent A');
  fireEvent.click(screen.getByText('Confirmar missão e personagem'));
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
  await screen.findByDisplayValue('Agent A');
  fireEvent.click(screen.getByText('Confirmar missão e personagem'));
  const defense = () => screen.getByRole('region', { name: 'Reações de defesa' }).textContent;
  expect((await screen.findByRole('region', { name: 'Reações de defesa' })).textContent).toContain('17 de Defesa');
  expect(defense()).toContain('2d20 + 5');
  expect(defense()).toContain('use o menor dado');
  expect(defense()).toContain('Quando um ataque corpo a corpo contra você errar');
  fireEvent.click(screen.getByTitle('Inventário'));
  fireEvent.click(screen.getByRole('button', { name: 'Equipar Proteção Leve' }));
  fireEvent.change(screen.getByRole('combobox', { name: 'Perícia de Vestimenta' }), { target: { value: 'Reflexos' } });
  fireEvent.click(screen.getByRole('button', { name: 'Equipar Vestimenta' }));
  fireEvent.click(screen.getByTitle('Bio-Monitor'));
  expect(defense()).toContain('24 de Defesa');
  fireEvent.click(screen.getByTitle('Inventário'));
  fireEvent.click(screen.getByRole('button', { name: 'Desequipar Proteção Leve' }));
  fireEvent.click(screen.getByTitle('Bio-Monitor'));
  expect(defense()).toContain('19 de Defesa');
});

it('recovers the correct resources and limits consecutive actions in an interlude', async () => {
  fake.sheet = { nex: 10, pvAtual: 5, peAtual: 1, sanAtual: 3 };
  render(<App/>);
  await screen.findByDisplayValue('Agent A');
  fireEvent.click(screen.getByText('Confirmar missão e personagem'));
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
  await screen.findByDisplayValue('Agent A');
  fireEvent.click(screen.getByText('Confirmar missão e personagem'));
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
  await screen.findByDisplayValue('Agent A');
  fireEvent.click(screen.getByText('Confirmar missão e personagem'));
  fireEvent.click(await screen.findByRole('button', { name: 'Arquétipo e Rituais' }));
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

it('opens Archetype and Rituals from a single character navigation entry', async () => {
  render(<App/>);
  await screen.findByDisplayValue('Agent A');
  fireEvent.click(screen.getByText('Confirmar missão e personagem'));
  fireEvent.click(await screen.findByRole('button', { name: 'Arquétipo e Rituais' }));
  expect(screen.getByRole('region', { name: 'Arquétipo' })).toBeTruthy();
  expect(screen.getByText('HABILIDADES DESBLOQUEADAS')).toBeTruthy();
  expect(screen.queryByText(/TRILHAS DA CLASSE/)).toBeNull();
  expect(screen.getByRole('region', { name: 'Rituais' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: /explorar biblioteca/i }));
  expect(screen.getByRole('dialog')).toBeTruthy();
});

it('shows one Archetype section at a time on mobile and keeps the Ritual Library usable', async () => {
  const originalWidth = window.innerWidth;
  window.innerWidth = 390;
  try {
    render(<App/>);
    await screen.findByDisplayValue('Agent A');
    fireEvent.click(screen.getByText('Confirmar missão e personagem'));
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

it.each([390, 1440])('chooses inventory items from the library and respects requisition limits at %ipx', async (width) => {
  const originalWidth = window.innerWidth;
  window.innerWidth = width;
  try {
    render(<App/>);
    await screen.findByDisplayValue('Agent A');
    fireEvent.click(screen.getByText('Confirmar missão e personagem'));
    fireEvent.click(await screen.findByRole('button', { name: 'Inventário' }));
    const launcher = screen.getByRole('button', { name: 'Abrir biblioteca de itens' });
    launcher.focus();
    fireEvent.click(launcher);

    const library = within(screen.getByRole('dialog', { name: 'Biblioteca de itens' }));
    const search = library.getByRole('searchbox');
    const filters = within(library.getByRole('group', { name: 'Filtrar por categoria' }));
    expect(filters.getByRole('button', { name: 'Todos', pressed: true })).toBeTruthy();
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
  await screen.findByDisplayValue('Agent A');
  fireEvent.click(screen.getByText('Confirmar missão e personagem'));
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
  await screen.findByDisplayValue('Agent A');
  fireEvent.click(screen.getByText('Confirmar missão e personagem'));
  fireEvent.click(await screen.findByRole('button', { name: 'Arquétipo e Rituais' }));
  fireEvent.click(screen.getByRole('button', { name: 'Escolher Versatilidade' }));
  const versatility = screen.getByRole('dialog', { name: 'Biblioteca de Versatilidade' });
  expect(within(versatility).getByText('Primeira habilidade de Aniquilador')).toBeTruthy();
  expect(within(versatility).queryByRole('button', { name: 'Escolher Casca Grossa' })).toBeNull();
  fireEvent.click(within(versatility).getByRole('button', { name: 'Escolher A Favorita' }));
  expect(screen.getByDisplayValue('Tropa de Choque')).toBeTruthy();
  expect(within(screen.getByRole('region', { name: 'Versatilidade' })).getByText('A Favorita · Aniquilador')).toBeTruthy();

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
  render(<App/>);
  await screen.findByDisplayValue('Agent A');
  fireEvent.click(screen.getByText('Confirmar missão e personagem'));
  await screen.findByText('A.S.A. BIO-MONITOR');
  expect(screen.queryByRole('region', { name: 'Mesa virtual' })).toBeNull();
  expect(screen.getByTitle('Mesa de Combate')).toBeTruthy();

  fireEvent.click(screen.getByTitle('Mesa virtual'));
  const map = await screen.findByRole('region', { name: 'Mesa virtual' });
  expect(map.classList.contains('vt-map-workspace')).toBe(true);
  fireEvent.click(within(map).getByRole('button', { name: 'Ficha' }));
  const sheet = await screen.findByRole('dialog', { name: 'Ficha' });
  expect(within(sheet).getByRole('group', { name: 'Sanidade (SAN)' })).toBeTruthy();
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
    await screen.findByDisplayValue('Agent A');
    fireEvent.click(screen.getByText('Confirmar missão e personagem'));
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
