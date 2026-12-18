import React from "react";
import {it, expect, vi, afterEach} from "vitest";
import {itemsCatalog} from "../data/gameData";
import {heldItems, requiredHands, livingBlood} from "../domain/characterPlay";
import {ritualDealsDamage} from "../domain/ritualDamage";
import {renderHook, act, fireEvent, screen, render, waitFor, cleanup} from "@testing-library/react";
import {useTurnActions} from "../hooks/useTurnActions";
import {budget, plan, walk, execution} from "../domain/turnActions";
import TurnDock from "./TurnDock";

afterEach(()=>{ cleanup(); localStorage.removeItem("asa:turn:test"); });

it("converts standard to movement only, consumes full actions and shares distance across drags",()=>{
  const pool = budget(1,[],[],{});
  const first = walk(pool,{},3,9);
  const next = walk(pool,first,6,9);
  expect(next.used).toEqual({move:1});
  expect(plan(pool,next,"completa").error).toBeTruthy();
  expect(walk(pool,next,9,9).used).toEqual({move:1,standard:1});
  expect(walk(pool,next,10,9).error).toBeTruthy();
  expect(plan(pool,{used:{standard:1}},"padrão").error).toBeTruthy();
  expect(plan(pool,{},"completa").used).toEqual({standard:1,move:1});
});

it("keeps haste out of spells and honors opening bonuses and execution changes",()=>{
  const names = ["Sempre Alerta","Iniciativa Aprimorada"];
  expect(budget(1,names,[],{})).toMatchObject({standard:2,move:2});
  const pool = budget(2,names,[{row:{ritual:"Velocidade Mortal",form:"discente"}}],{});
  expect(plan(pool,{},"padrão").used).toEqual({fastStandard:1});
  expect(plan(pool,{used:{standard:1}},"padrão",true).error).toContain("Velocidade Mortal");
  expect(execution({execucao:"padrão",discente:{desc:"muda a execução para reação."}},"discente",{})).toBe("reação");
  expect(execution({execucao:"padrão"},"basico",{quickened:true})).toBe("livre");
});

function Fixture({action,pay,round=1,error="",weapons=[],held=[],stowItem}) {
  const turn = useTurnActions({scene:"test",id:"test",round,own:true,abilities:[],effects:[],speed:9});
  return <TurnDock combat={{state:{turn_order:["me"]},action}} userId="me"
    view={{currentId:"me",participants:[{userId:"me",characterId:"test"}]}}
    character={{id:"test",name:"Teste",weapons,turn:{...turn,held,stowItem,options:[],pay,special:2,errorFor:()=>error}}}
    target={{value:"enemy:abc",label:"Alvo"}} controls={{}} pick={()=>{}}
    renderPanel={()=> <button onClick={()=>turn.cast({nome:"Eletrocussão",desc:"causa dano"},"basico",{}).confirm(3,"enemy:abc")}>Conjurar</button>}/>;
}

it("checks PE before attack and keeps the paid bonus through a failed damage request",async()=>{
  const action = vi.fn().mockResolvedValueOnce(false).mockResolvedValue(true);
  const pay = vi.fn().mockResolvedValue(true);
  const ui = render(<Fixture action={action} pay={pay} error="Sem saldo"/>);
  fireEvent.click(screen.getByText("Atacar"));
  fireEvent.change(screen.getByLabelText("Ataque Especial"),{target:{value:"2"}});
  fireEvent.change(screen.getByLabelText("Soma dos dados físicos"),{target:{value:"7"}});
  const button = screen.getByText("Aplicar dano");
  expect(button.disabled).toBe(true);
  ui.rerender(<Fixture action={action} pay={pay}/>);
  fireEvent.click(button);
  await screen.findByText(/Reaplique/);
  fireEvent.click(button);
  await waitFor(()=>expect(screen.getByText("Padrão 0")).toBeTruthy());
  expect(action).toHaveBeenLastCalledWith("DAMAGE",expect.objectContaining({amount:12}));
  expect(pay).toHaveBeenCalledTimes(1);
  ui.rerender(<Fixture action={action} pay={pay} round={2}/>);
  expect(screen.getByText("Padrão 1")).toBeTruthy();
});

it("resolves a cast once on the same enemy without another standard action or payment",async()=>{
  const action=vi.fn().mockResolvedValue(true), pay=vi.fn();
  render(<Fixture action={action} pay={pay}/>);
  fireEvent.click(screen.getByText("Rituais"));
  fireEvent.click(screen.getByText("Conjurar"));
  fireEvent.change(screen.getByLabelText("Soma dos dados físicos"),{target:{value:"8"}});
  fireEvent.click(screen.getByText("Aplicar dano"));
  await screen.findByText(/Conjure um ritual para este alvo/);
  expect(action).toHaveBeenCalledTimes(1);
  expect(pay).not.toHaveBeenCalled();
});

it("keeps the agent portrait and resources visible in action menus and while waiting",()=>{
  const character={id:"test",name:"Delegado",portrait:"data:image/png;base64,AAAA",stats:{
    bars:[["PV",17,23],["PE",5,10],["SAN",16,20]],defense:11,dodge:16,block:null,move:9,spent:1,limit:2,
  }};
  const dock=currentId=><TurnDock key={currentId} combat={{state:{turn_order:["me","other"]}}}
    userId="me" view={{currentId,participants:[{userId:"me",characterId:"test"}]}} character={character}
    controls={{}} pick={()=>{}} renderPanel={tab=><span>Conteúdo de {tab}</span>}/>;
  const ui=render(dock("me"));
  fireEvent.click(screen.getByText("Rituais"));
  expect(screen.getByText("Conteúdo de rituais")).toBeTruthy();
  expect(screen.getByText("17/23")).toBeTruthy();
  expect(screen.getByRole("button",{name:"Ajustar recursos de Delegado"}).querySelector("img")).toBeTruthy();
  ui.rerender(dock("other"));
  expect(screen.getByText("5/10")).toBeTruthy();
  expect(screen.queryByText("Atacar")).toBeNull();
  fireEvent.click(screen.getByRole("button",{name:"Ajustar recursos de Delegado"}));
  expect(screen.getByText("Conteúdo de status")).toBeTruthy();
});

it("uses explicit hand requirements and lists each held object only once",()=>{
  expect(requiredHands({nome:"Katana",espacos:1},"treinado")).toBe(2);
  expect(requiredHands({nome:"Katana",espacos:2},"veterano")).toBe(1);
  expect(requiredHands({...itemsCatalog.find(x=>x.nome==="Fuzil de Assalto"),espacos:1})).toBe(2);
  expect(requiredHands(itemsCatalog.find(x=>x.nome==="Arcabuz dos Moretti"))).toBe(1);
  expect(requiredHands({nome:"Faca",espacos:2})).toBe(1);
  const held = [{nome:"Escudo",equipped:true},{nome:"Utensílio",ritualHeld:true,equipped:true}];
  expect(heldItems([...held,{nome:"Escudo"},{nome:"Proteção Leve",equipped:true}])).toEqual(held);
});

it("only enables ritual damage for the selected effect",()=>{
  for (const name of ["Tela de Ruído","Amaldiçoar Arma","Forma Monstruosa","Ódio Incontrolável","Dissipar Ritual","Proteção contra Rituais"])
    expect(ritualDealsDamage(name,"verdadeiro")).toBe(false);
  expect(ritualDealsDamage("Invadir Mente","basico","Ligação Telepática")).toBe(false);
  expect(ritualDealsDamage("Invadir Mente","basico","Rajada Mental")).toBe(true);
  expect(ritualDealsDamage("Perturbação","basico","Sofra")).toBe(false);
  expect(ritualDealsDamage("Perturbação","discente","Sofra")).toBe(true);
  expect(ritualDealsDamage("Tecer Ilusão","discente")).toBe(false);
  expect(ritualDealsDamage("Tecer Ilusão","verdadeiro")).toBe(true);
});

it("refuses stale actions before side effects and restores remaining movement",async()=>{
  let state={}, revision=0;
  const client={rpc:async(_,p)=>{
    if(p.p_op==="finish"){state=p.p_state;revision++;}
    return {data:{revision,state,ticket:p.p_op==="acquire" && p.p_revision===revision ? "ok":null}};
  }};
  const open=()=>renderHook(()=>useTurnActions({client,missionId:"m",resetAt:"t",scene:"m:t",id:"test",round:1,own:true,abilities:[],effects:[],speed:9})).result;
  const a=open(), b=open();
  await waitFor(()=>expect(b.current.state.remote).toBe(true));
  const save=vi.fn().mockResolvedValue(true);
  const move=tab=>tab.current.move({x:0,y:0},{x:2,y:0},save);
  await act(async()=>{await move(a);});
  await act(async()=>{await move(b);});
  expect(save).toHaveBeenCalledTimes(1);
  expect(b.current.state.remaining).toBe(6);
  await act(async()=>{await b.current.commit({used:b.current.check("padrão").used},"ok");});
  const hit=vi.fn();
  await act(async()=>{await a.current.run(hit);});
  expect(hit).not.toHaveBeenCalled();
  expect(a.current.available.standard).toBe(0);
});

it("identifies a blocking item and offers to stow it in the attack panel",()=>{
  const item = {id:2,nome:"Escudo"};
  const stow = vi.fn();
  render(<Fixture held={[item]} stowItem={stow} weapons={[{id:"1",name:"Cajado",handError:"Mãos insuficientes"}]}/>);
  fireEvent.click(screen.getByText("Atacar"));
  fireEvent.change(screen.getByLabelText("Ataque"),{target:{value:"1"}});
  fireEvent.change(screen.getByLabelText("Soma dos dados físicos"),{target:{value:"7"}});
  expect(screen.getByText("Aplicar dano").disabled).toBe(true);
  fireEvent.click(screen.getByText("Guardar Escudo · 1 movimento"));
  expect(stow).toHaveBeenCalledWith(item);
});

it("applies unarmed attribute and knuckles once, without subtracting the attack penalty from damage",async()=>{
  const action=vi.fn().mockResolvedValue(true);
  render(<Fixture action={action} weapons={[{id:"unarmed",name:"Ataque desarmado",melee:true,formula:"1d6",
    unarmed:{strength:1,agility:3,martial:true,knuckles:true},extras:[["Mão Pesada",2]]}]}/>);
  fireEvent.click(screen.getByText("Atacar"));
  fireEvent.change(screen.getByLabelText("Ataque"),{target:{value:"unarmed"}});
  fireEvent.change(screen.getByLabelText("Soma dos dados físicos"),{target:{value:"4"}});
  expect(screen.getByText("7 de dano")).toBeTruthy();
  fireEvent.click(screen.getByLabelText(/usar AGI/));
  fireEvent.click(screen.getByLabelText(/Usar soqueira/));
  fireEvent.click(screen.getByText("Aplicar dano"));
  await waitFor(()=>expect(action).toHaveBeenCalledWith("DAMAGE",expect.objectContaining({amount:10,source:"Ataque desarmado · letal"})));
});

it("Sangue Vivo heals only at turn start, stops above half and resets in a new scene",()=>{
  const first=livingBlood(null,"a",1,3,21,false);
  expect(first.amount).toBe(0);
  const second=livingBlood(first.state,"a",2,3,21,false);
  expect(second.amount).toBe(2);
  expect(livingBlood(second.state,"a",2,3,21,false).amount).toBe(0);
  expect(livingBlood(second.state,"a",3,8,21,true).amount).toBe(2);
  const end=livingBlood(second.state,"a",2,12,21,true);
  expect(livingBlood(end.state,"a",3,4,21,true).amount).toBe(0);
  const next=livingBlood(end.state,"b",0,4,21,true);
  expect(livingBlood(next.state,"b",1,4,21,true).amount).toBe(5);
});
it("limits NPC damage to players in initiative",async()=>{
 const action=vi.fn(async()=>true);
 render(<TurnDock manager pick={vi.fn()} controls={{}} combat={{state:{turn_order:["npc","p"]},action}} activeToken={{id:"t",kind:"enemy",name:"Drone"}} view={{currentId:"npc",participants:[{userId:"p",characterId:"c",nome:"AMD"},{userId:"absent",characterId:"x",nome:"Ausente"}]}}/>);
 fireEvent.click(screen.getByText("Atacar"));
 expect(screen.queryByText("Ausente")).toBeNull();
 fireEvent.change(screen.getByRole("combobox"),{target:{value:"c"}});
 fireEvent.change(screen.getByRole("spinbutton"),{target:{value:"7"}});
 fireEvent.click(screen.getByText("Aplicar dano"));
 await waitFor(()=>expect(action).toHaveBeenCalledWith("NPC_DAMAGE",{tokenId:"t",characterId:"c",amount:7}));
});
