import React from 'react';
import { render,screen,fireEvent,waitFor,cleanup } from '@testing-library/react';
import { beforeEach,afterEach,it,expect,vi } from 'vitest';
const mock=vi.hoisted(()=>({load:vi.fn(),update:vi.fn(),download:vi.fn(),create:vi.fn(),recipients:vi.fn(),delivery:vi.fn()}));
vi.mock('../services/missionLibrary',()=>({loadLibrary:(...args)=>mock.load(...args),createMaterialDocument:(...args)=>mock.create(...args),MATERIAL_TYPES:["application/pdf","image/png","image/jpeg","image/webp"],readMaterialFile:(...args)=>mock.download(...args),uploadMaterialFile:vi.fn(),validateImport:vi.fn(),loadMaterialRecipients:mock.recipients,setMaterialRecipient:mock.delivery}));
vi.mock('../lib/supabase',()=>({supabase:{from:()=>({update:value=>{mock.update(value);return{eq(){return this;},select(){return this;},maybeSingle:async()=>({data:{id:'upload'}}),then(resolve){return Promise.resolve({error:null}).then(resolve);}};}})}}));
import MissionLibrary from './MissionLibrary';
const clue={id:'clue',code:'D01',title:'Foto encontrada',kind:'photo',body:'Eu queria guardar um dia bom.',gm_only:false,released:false,sort_order:1,files:[],notes:{scene:'C10',place:'Gaveta fechada',note:'Explicação reservada'}};
beforeEach(()=>{vi.resetAllMocks();mock.load.mockResolvedValue([clue]);});
afterEach(cleanup);
it('shows GM locations, flips the photo and explicitly delivers the individual item',async()=>{
  render(<MissionLibrary missionId="a" missionName="Story" manager contentPack="asa_tower_2077"/>);
  await screen.findByText('Onde encontrar: Gaveta fechada');
  fireEvent.click(screen.getByRole('button',{name:'Virar fotografia'}));
  expect(screen.getByText(clue.body)).toBeTruthy();
  mock.load.mockResolvedValue([{...clue,released:true}]);
  fireEvent.click(screen.getByRole('button',{name:'Entregar aos jogadores'}));
  await screen.findByRole('button',{name:'Recolher dos jogadores'});
  expect(mock.update).toHaveBeenCalledWith({released:true});
});
it('shows no hidden titles or import controls in a new neutral mission',async()=>{
  mock.load.mockResolvedValue([]);
  render(<MissionLibrary missionId="new" missionName="Test" manager/>);
  await screen.findByText('Nenhum material nesta missão');
  expect(screen.queryByText('Foto encontrada')).toBeNull();
  expect(screen.queryByLabelText('Arquivos do pacote da campanha')).toBeNull();
});
it('shows an individually delivered item in the player library without GM controls',async()=>{
  mock.load.mockResolvedValue([{...clue,notes:undefined}]);
  render(<MissionLibrary missionId="a" missionName="Story" manager={false}/>);
  await screen.findByRole('button',{name:'Virar fotografia'});
  expect(mock.load).toHaveBeenCalledWith('a',false);
  expect(screen.queryByText(/Gaveta fechada/)).toBeNull();
  expect(screen.getByRole('heading',{name:clue.title})).toBeTruthy();
  expect(screen.queryByText('Enviar documento')).toBeNull();
  expect(screen.queryByRole('button',{name:'Recolher dos jogadores'})).toBeNull();
  expect(screen.queryByRole('button',{name:'Entregar a um jogador'})).toBeNull();
  expect(screen.queryByRole('button',{name:'Habilitar entrega'})).toBeNull();
});

it('enables delivery for an uploaded GM-only document while keeping it private', async () => {
  mock.load.mockResolvedValue([{...clue,id:'upload',code:'DOC-upload',kind:'document',gm_only:true}]);
  render(<MissionLibrary missionId="a" manager />);
  fireEvent.click(await screen.findByRole('button',{name:'Habilitar entrega'}));
  await screen.findByRole('button',{name:'Entregar a um jogador'});
  expect(screen.getByRole('button',{name:'Entregar aos jogadores'})).toBeTruthy();
  expect(mock.update).toHaveBeenCalledExactlyOnceWith({gm_only:false});
  expect(mock.delivery).not.toHaveBeenCalled();
});
it('keeps complete GM books without a delivery button',async()=>{
  mock.load.mockResolvedValue([{...clue,kind:'book',gm_only:true}]);
  render(<MissionLibrary missionId="a" manager/>);
  await screen.findByText(clue.body);
  expect(screen.queryByRole('button',{name:'Entregar aos jogadores'})).toBeNull();
  expect(screen.queryByRole('button',{name:'Entregar a um jogador'})).toBeNull();
});

it('gives and withdraws a document for a single selected player', async () => {
  mock.recipients.mockResolvedValue([{ user_id: 'a1', label: 'Luciana', delivered: false }, { user_id: 'b1', label: 'Dani', delivered: false }]);
  mock.delivery.mockResolvedValue(undefined);
  render(<MissionLibrary missionId="a" manager />);
  fireEvent.click(await screen.findByRole('button', { name:'Entregar a um jogador' }));
  fireEvent.change(await screen.findByLabelText('Jogador da campanha'), { target: { value: 'b1' } });
  fireEvent.click(screen.getByRole('button', { name:'Entregar documento' }));
  await screen.findByText('Documento entregue a Dani.');
  expect(mock.delivery).toHaveBeenLastCalledWith('a', 'clue', 'b1', true);
  expect(mock.update).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name:'Recolher de Dani' }));
  await screen.findByText('Entrega individual recolhida de Dani.');
  expect(mock.delivery).toHaveBeenLastCalledWith('a', 'clue', 'b1', false);
});

it('uploads a private PDF in a campaign without the Aurora pack',async()=>{
  mock.load.mockResolvedValue([]);
  render(<MissionLibrary missionId="other-campaign" missionName="Outra campanha" manager/>);
  await screen.findByText('Nenhum material nesta missão');
  fireEvent.click(screen.getByText('Enviar documento'));
  const file=new File(['%PDF'],'pista.pdf',{type:'application/pdf'});
  fireEvent.change(screen.getByLabelText('Título'),{target:{value:'Pista em PDF'}});
  fireEvent.change(screen.getByLabelText('Arquivo'),{target:{files:[file]}});
  const document={...clue,id:'new',code:'DOC-new',title:'Pista em PDF',kind:'document'};
  mock.create.mockImplementation(async()=>{
    mock.load.mockResolvedValue([document]);
    return document.id;
  });
  fireEvent.click(screen.getByRole('button',{name:'Salvar documento'}));
  expect(mock.create).toHaveBeenCalledWith('other-campaign','Pista em PDF',file,false,expect.any(Function));
  await screen.findByText('Documento enviado. Visível apenas para o mestre.');
  expect(screen.getByRole('button',{name:'Entregar aos jogadores'})).toBeTruthy();
  expect(screen.queryByText('Importar arquivos da campanha')).toBeNull();
});
