import React from 'react';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';

const fake=vi.hoisted(()=>({
  user:{id:'00000000-0000-4000-8000-000000000001',email:'admin@example.test'},
  rpc:vi.fn(),queries:[],inserted:[],role:'admin',noCharacters:false,noMissions:false,independent:false,
}));
vi.mock('./components/VirtualTabletop',()=>({default:({missionId})=><div data-testid="virtual-tabletop">Mesa: {missionId}</div>}));
vi.mock('./auth/AuthProvider',()=>({useAuth:()=>({user:fake.user,role:fake.role,loading:false,signOut:vi.fn()})}));
vi.mock('./hooks/useMissionCombat',()=>({useMissionCombat:()=>({state:null,logs:[],error:'',refresh:vi.fn(),action:vi.fn(),appendLogs:vi.fn()})}));
vi.mock('./lib/supabase',()=>({supabase:{
  rpc:(...args)=>fake.rpc(...args),
  from:(table)=>{
    const query={table,filters:[]}; fake.queries.push(query);
    const builder={ select(){return this;},eq(key,value){query.filters.push([key,value]);return this;},order(){return this;},
      insert(rows){fake.inserted.push(...rows);return this;},
      single(){return Promise.resolve({data:{...fake.inserted.at(-1),id:'00000000-0000-4000-8000-000000000099',revision:0}});},
      then(resolve){
      const mission={id:'00000000-0000-4000-8000-000000000010',name:'Missão A'};
      const chars=[
        {id:'00000000-0000-4000-8000-000000000020',owner_id:fake.user.id,name:'Agent A',mission_id:fake.independent?null:mission.id,revision:0,sheet_json:{nomePersonagem:'Agent A',pvAtual:11,setupComplete:true}},
        {id:'00000000-0000-4000-8000-000000000021',owner_id:fake.user.id,name:'Agent B',mission_id:mission.id,revision:0,sheet_json:{nomePersonagem:'Agent B',pvAtual:17,setupComplete:true}},
        {id:'00000000-0000-4000-8000-000000000022',owner_id:'foreign-owner',name:'Foreign Agent',mission_id:mission.id,revision:0,sheet_json:{nomePersonagem:'Foreign Agent',pvAtual:99,setupComplete:true}},
      ];
      let data=table==='missions'?(fake.noMissions?[]:[mission]):table==='characters'?(fake.noCharacters?[]:chars):table==='profiles'?[{id:fake.user.id,email:fake.user.email,role:fake.role}]:[];
      for(const [key,value] of query.filters) data=data.filter(x=>x[key]===value);
      return Promise.resolve({data,error:null}).then(resolve);
    }};return builder;
  },
}}));
beforeEach(()=>{ window.localStorage.clear(); fake.noCharacters=false;fake.noMissions=false;fake.independent=false;fake.role='admin';fake.queries.length=0;fake.inserted.length=0;fake.rpc.mockReset();fake.rpc.mockImplementation(async(name,args)=>({data:name==='asa_save_character'?{revision:args.p_expected_revision+1}:null,error:null}));});
afterEach(()=>{cleanup();vi.restoreAllMocks();});
describe('character switching in the real application',()=>{
  it('creates a player sheet and starts its setup without requiring an accessible mission',async()=>{
    fake.role='player';
    fake.noMissions=true;
    fake.noCharacters=true;
    vi.spyOn(window,'prompt').mockReturnValue('Agente Independente');
    render(<App/>);
    await screen.findByText('Você pode criar e editar sua ficha sem missão.');
    expect(screen.queryByRole('button',{name:'+ Criar missão'})).toBeNull();
    fireEvent.click(screen.getByRole('button',{name:'Novo personagem (ir criar ficha)'}));
    await screen.findByText(/ETAPA 1\/4/);
    expect(fake.inserted).toHaveLength(1);
    expect(fake.inserted[0]).toMatchObject({name:'Agente Independente',owner_id:fake.user.id,mission_id:null});
    expect(fake.rpc.mock.calls.some(([name])=>name==='asa_assign_character_mission')).toBe(false);
  });
  it('opens and saves an independent character with campaign-only tools hidden',async()=>{
    fake.role='player';
    fake.independent=true;
    render(<App/>);
    await screen.findByDisplayValue('Agent A');
    expect(screen.getByLabelText('Missão').value).toBe('');
    fireEvent.click(screen.getByRole('button',{name:'Abrir ficha'}));
    await screen.findByText('A.S.A. BIO-MONITOR');
    expect(screen.queryByTitle('Mesa virtual')).toBeNull();
    expect(screen.queryByTitle('Materiais da missão')).toBeNull();
    fireEvent.click(screen.getByRole('button',{name:'Aumentar 1 de PV'}));
    await waitFor(()=>expect(fake.rpc.mock.calls.some(([name,args])=>name==='asa_save_character'&&args.p_sheet.pvAtual===12)).toBe(true),{timeout:3000});
  });
  it('lets an admin choose a mission for a character through the administrative panel',async()=>{
    fake.independent=true;
    render(<App/>);
    await screen.findByDisplayValue('Agent A');
    fireEvent.click(screen.getByRole('button',{name:'Gerenciar personagens e missões'}));
    const selector=await screen.findByLabelText('Missão de Agent A');
    fireEvent.change(selector,{target:{value:'00000000-0000-4000-8000-000000000010'}});
    await waitFor(()=>expect(fake.rpc).toHaveBeenCalledWith('asa_admin_link_character_mission',{
      p_character_id:'00000000-0000-4000-8000-000000000020',
      p_mission_id:'00000000-0000-4000-8000-000000000010',
      p_previous_mission_id:null,
    }));
  });
  it('lets a master open the selected mission tabletop without creating a personal character',async()=>{
    fake.noCharacters=true;
    render(<App/>);
    const open=await screen.findByRole('button',{name:'Abrir mesa virtual como mestre'});
    await screen.findByRole('option',{name:'Missão A'});
    fireEvent.change(screen.getByRole('combobox'),{target:{value:'00000000-0000-4000-8000-000000000010'}});
    await waitFor(()=>expect(open.disabled).toBe(false));
    fireEvent.click(open);
    expect((await screen.findByTestId('virtual-tabletop')).textContent).toContain('00000000-0000-4000-8000-000000000010');
    expect(fake.rpc.mock.calls.some(([name])=>name==='asa_save_character')).toBe(false);
  });
  it('keeps the administrator personal picker scoped to the owner and saves B then A with their own values',async()=>{
    render(<App/>);
    await screen.findByDisplayValue('Agent A');
    expect(screen.queryByDisplayValue('Foreign Agent')).toBe(null);
    fireEvent.click(screen.getAllByText('Selecionar')[1]);
    fireEvent.click(screen.getByText('Confirmar missão e personagem'));
    await waitFor(()=>expect(fake.rpc.mock.calls.some(([name,args])=>name==='asa_save_character'&&args.p_character_id.endsWith('21'))).toBe(true),{timeout:3000});
    const saveB=fake.rpc.mock.calls.filter(([name])=>name==='asa_save_character').at(-1)[1];
    expect(saveB.p_sheet.nomePersonagem).toBe('Agent B');expect(saveB.p_sheet.pvAtual).toBe(17);
    fireEvent.click(screen.getByText('Missão/Personagem'));
    fireEvent.click(screen.getAllByText('Selecionar')[0]);
    fireEvent.click(screen.getByText('Confirmar missão e personagem'));
    await waitFor(()=>expect(fake.rpc.mock.calls.some(([name,args])=>name==='asa_save_character'&&args.p_character_id.endsWith('20'))).toBe(true),{timeout:3000});
    const saveA=fake.rpc.mock.calls.filter(([name])=>name==='asa_save_character').at(-1)[1];
    expect(saveA.p_sheet.nomePersonagem).toBe('Agent A');expect(saveA.p_sheet.pvAtual).toBe(11);
  });
});
