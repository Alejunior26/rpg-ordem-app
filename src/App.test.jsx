import React from 'react';
import { render, screen, fireEvent, waitFor, cleanup, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';

const fake=vi.hoisted(()=>({
  user:{id:'00000000-0000-4000-8000-000000000001',email:'admin@example.test'},
  rpc:vi.fn(),queries:[],inserted:[],role:'admin',noCharacters:false,noMissions:false,independent:false,twoCampaigns:false,ownedCampaigns:0,
  foreignPV: 12, characterEvents: [],
  covers: new Map(),
}));
const campaignCover = 'data:image/webp;base64,AAAA';
vi.mock('./components/CharacterProfile', async importOriginal => ({
  ...await importOriginal(),
  preparePortrait: vi.fn().mockImplementation(async () => 'data:image/webp;base64,AAAA'),
}));
vi.mock('./components/VirtualTabletop',()=>({default:({missionId,onExitWorkspace,exitLabel,manager,playerView})=><div data-testid="virtual-tabletop" data-mode={manager?'master':playerView?'player':'default'}>
  Mesa: {missionId}<button onClick={onExitWorkspace}>{exitLabel || 'Voltar ao site'}</button>
</div>}));
vi.mock('./auth/AuthProvider',()=>({useAuth:()=>({user:fake.user,role:fake.role,loading:false,signOut:vi.fn()})}));
vi.mock('./hooks/useMissionCombat',()=>({useMissionCombat:()=>({state:null,logs:[],error:'',refresh:vi.fn(),action:vi.fn(),appendLogs:vi.fn()})}));
vi.mock('./lib/supabase',()=>({supabase:{
  rpc:(...args)=>fake.rpc(...args),
  channel:()=>({
    on(_type, spec, callback) { fake.characterEvents.push({spec,callback}); return this; },
    subscribe(callback) { callback?.('SUBSCRIBED'); return this; },
  }),
  removeChannel:vi.fn(),
  from:(table)=>{
    const query={table,filters:[]}; fake.queries.push(query);
    let coverWrite;
    const builder={ select(){return this;},eq(key,value){query.filters.push([key,value]);return this;},order(){return this;},
      in(key, value){query.filters.push([key,value]);return this;},
      upsert(row){coverWrite=row;return this;},
      delete(){return this;},
      maybeSingle(){
        const id=query.filters.find(([key])=>key==='mission_id')?.[1];
        return Promise.resolve({data:fake.covers.delete(id)?{mission_id:id}:null});
      },
      insert(rows){fake.inserted.push(...rows);return this;},
      single(){
        if (coverWrite) {
          fake.covers.set(coverWrite.mission_id,coverWrite.image);
          return Promise.resolve({data:{mission_id:coverWrite.mission_id}});
        }
        return Promise.resolve({data:{...fake.inserted.at(-1),id:'00000000-0000-4000-8000-000000000099',revision:0}});
      },
      then(resolve){
      const mission={id:'00000000-0000-4000-8000-000000000010',name:fake.twoCampaigns?'Operação Aurora':'Missão A'};
      const sandbox={id:'00000000-0000-4000-8000-000000000011',name:'Campanha de teste'};
      const chars=[
        {id:'00000000-0000-4000-8000-000000000020',owner_id:fake.user.id,name:'Agent A',mission_id:fake.independent?null:mission.id,revision:0,sheet_json:{nomePersonagem:'Agent A',pvAtual:11,setupComplete:true}},
        {id:'00000000-0000-4000-8000-000000000021',owner_id:fake.user.id,name:'Agent B',mission_id:mission.id,revision:0,sheet_json:{nomePersonagem:'Agent B',pvAtual:17,setupComplete:true}},
        {id:'00000000-0000-4000-8000-000000000022',owner_id:'foreign-owner',name:'Foreign Agent',mission_id:mission.id,revision:0,sheet_json:{nomePersonagem:'Foreign Agent',pvAtual:fake.foreignPV,setupComplete:true,portrait:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQImWNgYGD4DwABBAEAHnOcQAAAAABJRU5ErkJggg=='}},
      ];
      const owned = Array.from({length:fake.ownedCampaigns}, (_, i) => ({
        id:`00000000-0000-4000-8000-${String(100+i).padStart(12,"0")}`,
        name:`Minha campanha ${i+1}`,
        created_by:fake.user.id,
      }));
      let data=table==='missions'?(fake.noMissions?[]:fake.twoCampaigns?[mission,sandbox]:[mission,...owned]):table==='characters'?(fake.noCharacters?[]:chars):table==='profiles'?[{id:fake.user.id,email:fake.user.email,role:fake.role}]:
        table==='asa_mission_members' && fake.twoCampaigns ? [
          {user_id:fake.user.id, mission_id:mission.id, role:'player'},
          {user_id:fake.user.id, mission_id:sandbox.id, role:'dm'},
        ] : table==='asa_campaign_covers' ? [...fake.covers].map(([mission_id,image])=>({mission_id,image})) : [];
      for(const [key,value] of query.filters) data=data.filter(x=>Array.isArray(value)?value.includes(x[key]):x[key]===value);
      return Promise.resolve({data,error:null}).then(resolve);
    }};return builder;
  },
}}));
beforeEach(()=>{ window.localStorage.clear(); fake.noCharacters=false;fake.noMissions=false;fake.independent=false;fake.twoCampaigns=false;fake.ownedCampaigns=0;fake.role='admin';fake.foreignPV=12;fake.characterEvents=[];fake.queries.length=0;fake.inserted.length=0;fake.covers.clear();fake.rpc.mockReset();fake.rpc.mockImplementation(async(name,args)=>({data:name==='asa_save_character'?{revision:args.p_expected_revision+1}:null,error:null}));});
afterEach(()=>{cleanup();vi.restoreAllMocks();});
describe('character switching in the real application',()=>{
  it.each(['PGRST202','42501','network'])('handles combat check failure %s when opening a sheet locally',async code=>{
    fake.rpc.mockImplementation(async name=>name==='asa_withdraw_other_combat_characters'
      ? {error:{code}} : {data:null,error:null});
    render(<App/>);
    // The first render loads the campaign bundle lazily on a cold CI worker.
    fireEvent.click((await screen.findAllByRole('button',{name:'Abrir ficha'},{timeout:10000}))[0]);
    if(code==='PGRST202'){
      expect(await screen.findByText('A.S.A. BIO-MONITOR')).toBeTruthy();
    } else {
      await screen.findAllByText(/Não foi possível conferir a ficha anterior/);
      expect(screen.queryByText('A.S.A. BIO-MONITOR')).toBeNull();
    }
  });
  it('lets a player free a campaign slot after an explicit confirmation',async()=>{
    fake.role='player';
    fake.ownedCampaigns=10;
    fake.rpc.mockImplementation(async name => {
      if (name === 'asa_delete_campaign') fake.ownedCampaigns--;
      return {data:null,error:null};
    });
    render(<App/>);
    fireEvent.click(await screen.findByRole('button',{name:'Campanhas'}));
    await screen.findByText('10 de 10 campanhas criadas por você');
    expect(screen.getByRole('button',{name:'Nova campanha'}).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button',{name:'Acessar Minha campanha 10'}));
    fireEvent.click(screen.getByRole('button',{name:'Excluir campanha'}));
    expect(screen.getByRole('button',{name:'Confirmar exclusão'}).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('Digite o nome da campanha para confirmar'),{target:{value:'Minha campanha 10'}});
    fireEvent.click(screen.getByRole('button',{name:'Confirmar exclusão'}));
    await screen.findByText('9 de 10 campanhas criadas por você');
    expect(screen.getByRole('button',{name:'Nova campanha'}).disabled).toBe(false);
    expect(fake.rpc).toHaveBeenCalledWith('asa_delete_campaign',{p_mission_id:'00000000-0000-4000-8000-000000000109'});
  });
  it('shows both menus and exposes master tools only when the selected membership is master',async()=>{
    fake.role='player';
    fake.twoCampaigns=true;
    render(<App/>);
    expect(await screen.findByRole('heading',{name:'Personagens'})).toBeTruthy();
    await screen.findByRole('heading',{name:'Agent A'});
    fireEvent.click(screen.getByRole('button',{name:'Campanhas'}));
    fireEvent.click(screen.getByRole('button',{name:'Acessar Operação Aurora'}));
    expect(screen.getByText('Jogador')).toBeTruthy();
    expect(screen.queryByRole('button',{name:'Abrir mesa como mestre'})).toBeNull();
    fireEvent.click(screen.getByRole('button',{name:'Campanhas'}));
    fireEvent.click(screen.getByRole('button',{name:'Acessar Campanha de teste'}));
    expect(screen.getByText('Mestre')).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{name:'Abrir mesa como mestre'}));
    fireEvent.click(within(screen.getByRole('navigation',{name:'Abas do mestre'})).getByRole('button',{name:'Mesa virtual'}));
    expect((await screen.findByTestId('virtual-tabletop')).textContent).toContain('00000000-0000-4000-8000-000000000011');
  });
  it('previews a campaign as a player without changing management in another campaign',async()=>{
    fake.twoCampaigns=true;
    const {unmount} = render(<App/>);
    fireEvent.click(await screen.findByRole('button',{name:'Campanhas'}));
    fireEvent.click(screen.getByRole('button',{name:'Acessar Operação Aurora'}));
    fireEvent.click(screen.getByRole('button',{name:'Ver como jogador'}));
    expect(screen.getByText('Jogador')).toBeTruthy();
    expect(screen.queryByRole('button',{name:'Gerenciar campanha'})).toBeNull();
    expect(screen.queryByRole('button',{name:'Abrir mesa como mestre'})).toBeNull();
    expect(screen.getAllByRole('button',{name:'Abrir ficha'})).toHaveLength(2);
    unmount();
    render(<App/>);
    fireEvent.click(await screen.findByRole('button',{name:'Campanhas'}));
    fireEvent.click(await screen.findByRole('button',{name:'Acessar Operação Aurora'}));
    expect(screen.getByText('Jogador')).toBeTruthy();
    expect(screen.queryByRole('button',{name:'Abrir mesa como mestre'})).toBeNull();
    fireEvent.click(screen.getByRole('button',{name:'Campanhas'}));
    fireEvent.click(screen.getByRole('button',{name:'Acessar Campanha de teste'}));
    expect(screen.getByRole('button',{name:'Abrir mesa como mestre'})).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{name:'Campanhas'}));
    fireEvent.click(screen.getByRole('button',{name:'Acessar Operação Aurora'}));
    fireEvent.click(screen.getByRole('button',{name:'Mostrar opções de mestre'}));
    expect(screen.getByRole('button',{name:'Abrir mesa como mestre'})).toBeTruthy();
  });

  it('shows a saved cover on the campaign page and card, and keeps editing in master mode', async () => {
    fake.twoCampaigns=true;
    const {container}=render(<App/>);
    fireEvent.click(await screen.findByRole('button',{name:'Campanhas'}));
    fireEvent.click(await screen.findByRole('button',{name:'Acessar Campanha de teste'}));
    fireEvent.click(screen.getByText('Adicionar capa da campanha'));
    const upload=screen.getByLabelText('Imagem da capa');
    await waitFor(()=>expect(upload.disabled).toBe(false));
    fireEvent.change(upload,{target:{files:[new File(['photo'],'cover.jpg',{type:'image/jpeg'})]}});
    await screen.findByText('Trocar capa da campanha');
    expect(container.querySelector('.asa-home-title .asa-home-cover').getAttribute('src')).toBe(campaignCover);
    fireEvent.click(screen.getByRole('button',{name:'Ver como jogador'}));
    expect(screen.queryByText('Trocar capa da campanha')).toBeNull();
    expect(container.querySelector('.asa-home-title .asa-home-cover')).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{name:'Campanhas'}));
    const card=screen.getByRole('button',{name:'Acessar Campanha de teste'}).closest('article');
    expect(card.querySelector('.asa-home-cover').getAttribute('src')).toBe(campaignCover);
    fireEvent.click(within(card).getByRole('button',{name:'Acessar Campanha de teste'}));
    fireEvent.click(screen.getByRole('button',{name:'Mostrar opções de mestre'}));
    fireEvent.click(screen.getByText('Trocar capa da campanha'));
    fireEvent.click(screen.getByRole('button',{name:'Remover capa personalizada'}));
    await screen.findByText('Adicionar capa da campanha');
    expect(container.querySelector('.asa-home-title .asa-home-cover')).toBeNull();
  });

  it('creates a player sheet and starts its setup without requiring an accessible mission',async()=>{
    fake.role='player';
    fake.noMissions=true;
    fake.noCharacters=true;
    vi.spyOn(window,'prompt').mockReturnValue('Agente Independente');
    render(<App/>);
    await screen.findByText('Você ainda não tem personagens.');
    expect(screen.queryByRole('button',{name:'Nova campanha'})).toBeNull();
    fireEvent.click(screen.getByRole('button',{name:'Novo personagem'}));
    await screen.findByText(/ETAPA 1\/4/);
    expect(fake.inserted).toHaveLength(1);
    expect(fake.inserted[0]).toMatchObject({name:'Agente Independente',owner_id:fake.user.id,mission_id:null});
    expect(fake.rpc.mock.calls.some(([name])=>name==='asa_assign_character_mission')).toBe(false);
  });
  it('opens and saves an independent character with campaign-only tools hidden',async()=>{
    fake.role='player';
    fake.independent=true;
    render(<App/>);
    await screen.findByText('Agent A');
    fireEvent.click(screen.getAllByRole('button',{name:'Abrir ficha'})[0]);
    await screen.findByText('A.S.A. BIO-MONITOR');
    expect(screen.queryByTitle('Mesa virtual')).toBeNull();
    expect(screen.queryByTitle('Documentos da missão')).toBeNull();
    fireEvent.click(screen.getByRole('button',{name:'Aumentar 1 de PV'}));
    await waitFor(()=>expect(fake.rpc.mock.calls.some(([name,args])=>name==='asa_save_character'&&args.p_sheet.pvAtual===12)).toBe(true),{timeout:3000});
  });
  it('lets an admin choose a mission for a character through the administrative panel',async()=>{
    fake.independent=true;
    render(<App/>);
    await screen.findByText('Agent A');
    fireEvent.click(screen.getByRole('button',{name:'Administração'}));
    expect(screen.getByRole('navigation',{name:'Menu principal'})).toBeTruthy();
    expect(screen.queryByRole('navigation',{name:'Navegação da ficha'})).toBeNull();
    expect(screen.queryByRole('button',{name:'Abrir ficha'})).toBeNull();
    const selector=await screen.findByLabelText('Missão de Agent A');
    fireEvent.change(selector,{target:{value:'00000000-0000-4000-8000-000000000010'}});
    await waitFor(()=>expect(fake.rpc).toHaveBeenCalledWith('asa_admin_link_character_mission',{
      p_character_id:'00000000-0000-4000-8000-000000000020',
      p_mission_id:'00000000-0000-4000-8000-000000000010',
      p_previous_mission_id:null,
    }));
    fireEvent.click(screen.getByRole('button',{name:/Voltar ao menu/}));
    fireEvent.click(screen.getAllByRole('button',{name:'Abrir ficha'})[0]);
    await screen.findByRole('navigation',{name:'Navegação da ficha'});
    expect(screen.queryByTitle('Admin')).toBeNull();
  });
  it('opens a personal sheet as player even for the campaign administrator',async()=>{
    render(<App/>);
    fireEvent.click((await screen.findAllByRole('button',{name:'Abrir ficha'}))[0]);
    fireEvent.click(await screen.findByRole('button',{name:'Mesa virtual'}));
    expect((await screen.findByTestId('virtual-tabletop')).dataset.mode).toBe('player');
  });
  it('lets a master open the selected mission tabletop without creating a personal character',async()=>{
    fake.noCharacters=true;
    render(<App/>);
    fireEvent.click(screen.getByRole('button',{name:'Campanhas'}));
    fireEvent.click(await screen.findByRole('button',{name:'Acessar Missão A'}));
    const open=screen.getByRole('button',{name:'Abrir mesa como mestre'});
    fireEvent.click(open);
    fireEvent.click(within(screen.getByRole('navigation',{name:'Abas do mestre'})).getByRole('button',{name:'Mesa virtual'}));
    expect((await screen.findByTestId('virtual-tabletop')).textContent).toContain('00000000-0000-4000-8000-000000000010');
    expect(screen.getByTestId('virtual-tabletop').dataset.mode).toBe('master');
    expect(fake.rpc.mock.calls.some(([name])=>name==='asa_save_character')).toBe(false);
  });
  it('shows saved character changes in the master area and returns to the campaign instead of the personal sheet',async()=>{
    render(<App/>);
    fireEvent.click(await screen.findByRole('button',{name:'Campanhas'}));
    fireEvent.click(await screen.findByRole('button',{name:'Acessar Missão A'}));
    fireEvent.click(screen.getByRole('button',{name:'Abrir mesa como mestre'}));
    const card = (await screen.findByRole('heading',{name:'Foreign Agent'})).closest('article');
    expect(within(card).getByRole('progressbar',{name:'PV'}).value).toBe(12);
    expect(within(card).getByRole('img',{name:'Retrato de Foreign Agent'}).getAttribute('src')).toMatch(/^data:image\/png;base64,/);
    expect(card.querySelectorAll('.master-attribute-node')).toHaveLength(5);
    expect(screen.queryByRole('heading',{name:'Perícias'})).toBeNull();
    fireEvent.click(within(card).getByRole('button',{name:'Ver ficha de Foreign Agent'}));
    expect(screen.getByRole('heading',{name:'Perícias'})).toBeTruthy();
    fake.foreignPV=4;
    const update = fake.characterEvents.find(entry => entry.spec.event === 'UPDATE');
    expect(update.spec.filter).toBe('mission_id=eq.00000000-0000-4000-8000-000000000010');
    await update.callback();
    await waitFor(()=>expect(screen.getByRole('progressbar',{name:'PV'}).value).toBe(4));

    const tabs = within(screen.getByRole('navigation',{name:'Abas do mestre'}));
    fireEvent.click(tabs.getByRole('button',{name:'Documentos'}));
    expect(screen.queryByRole('heading',{name:'Perícias'})).toBeNull();
    fireEvent.click(tabs.getByRole('button',{name:'Bestiário'}));
    expect(screen.getByRole('heading',{name:'BESTIÁRIO DA MISSÃO'})).toBeTruthy();
    fireEvent.click(tabs.getByRole('button',{name:'Mesa virtual'}));
    fireEvent.click(await screen.findByRole('button',{name:'Voltar à campanha'}));
    expect(screen.getByRole('heading',{name:'Missão A'})).toBeTruthy();
    expect(screen.queryByRole('navigation',{name:'Navegação da ficha'})).toBeNull();
    expect(screen.queryByText('A.S.A. BIO-MONITOR')).toBeNull();
    expect(fake.rpc.mock.calls.some(([name])=>name==='asa_save_character')).toBe(false);
  });
  it('keeps the administrator personal picker scoped to the owner and saves B then A with their own values',async()=>{
    render(<App/>);
    await screen.findByText('Agent A');
    expect(screen.queryByText('Foreign Agent')).toBe(null);
    fireEvent.click(screen.getAllByRole('button',{name:'Abrir ficha'})[1]);
    await waitFor(() => expect(fake.rpc).toHaveBeenCalledWith('asa_withdraw_other_combat_characters',
      {p_character_id:'00000000-0000-4000-8000-000000000021'}));
    await waitFor(()=>expect(fake.rpc.mock.calls.some(([name,args])=>name==='asa_save_character'&&args.p_character_id.endsWith('21'))).toBe(true),{timeout:3000});
    const saveB=fake.rpc.mock.calls.filter(([name])=>name==='asa_save_character').at(-1)[1];
    expect(saveB.p_sheet.nomePersonagem).toBe('Agent B');expect(saveB.p_sheet.pvAtual).toBe(17);
    fireEvent.click(screen.getByText('Menu principal'));
    fireEvent.click(screen.getAllByRole('button',{name:'Abrir ficha'})[0]);
    await waitFor(()=>expect(fake.rpc.mock.calls.some(([name,args])=>name==='asa_save_character'&&args.p_character_id.endsWith('20'))).toBe(true),{timeout:3000});
    const saveA=fake.rpc.mock.calls.filter(([name])=>name==='asa_save_character').at(-1)[1];
    expect(saveA.p_sheet.nomePersonagem).toBe('Agent A');expect(saveA.p_sheet.pvAtual).toBe(11);
  });
});
