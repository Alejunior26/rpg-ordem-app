import React from "react";
import {it, expect, vi, afterEach} from "vitest";
import {fireEvent, screen, render, waitFor, cleanup} from "@testing-library/react";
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

function Fixture({action,pay,round=1,error=""}) {
  const turn = useTurnActions({scene:"test",id:"test",round,own:true,abilities:[],effects:[],speed:9});
  return <TurnDock combat={{state:{turn_order:["me"]},action}} userId="me"
    view={{currentId:"me",participants:[{userId:"me",characterId:"test"}]}}
    character={{id:"test",name:"Teste",turn:{...turn,options:[],pay,special:2,errorFor:()=>error}}}
    target={{value:"enemy:abc",label:"Alvo"}} controls={{}} pick={()=>{}}
    renderPanel={()=> <button onClick={()=>turn.cast({nome:"Teste",desc:"causa dano"},"basico",{}).confirm(3,"enemy:abc")}>Conjurar</button>}/>;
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
