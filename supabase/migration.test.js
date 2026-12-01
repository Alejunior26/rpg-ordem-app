// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { describe,it,expect,beforeAll,afterAll } from 'vitest';

const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const admin=id(1), a=id(2), b=id(3), m1=id(10), m2=id(11), ca=id(20), cb=id(21);
let db;
async function as(user,sql,params=[]) {
  await db.exec(`set role ${user ? 'authenticated' : 'anon'}`);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[user||'']);
  try { return (await db.query(sql,params)).rows; }
  finally { await db.exec('reset role'); }
}
async function action(user,event,payload={},version=null,mission=m1) {
  return (await as(user,'select * from public.asa_combat_action($1,$2,$3,$4)',[mission,event,JSON.stringify(payload),version]))[0];
}
beforeAll(async () => {
  db=new PGlite();
  await db.exec(`create role anon; create role authenticated; create schema auth;
    create table auth.users(id uuid primary key,email text);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    create function auth.role() returns text language sql stable as $$ select current_user::text $$;
    grant usage on schema public,auth to anon,authenticated;
    insert into auth.users values('${admin}','admin@example.test'),('${a}','a@example.test'),('${b}','b@example.test');
    create table public.profiles(id uuid primary key references auth.users(id),email text,role text,nome_personagem text);
    insert into public.profiles select id,email,case when id='${admin}' then 'adm' else 'jogador' end,null from auth.users;`);
  await db.exec(readFileSync(new URL('./fixtures/legacy-schema.sql',import.meta.url),'utf8'));
  await db.query('insert into missions(id,name,created_by) values($1,$2,$3),($4,$5,$3)',[m1,'Campaign A',admin,m2,'Campaign B']);
  await db.query('insert into characters(id,owner_id,mission_id,name,sheet_json) values($1,$2,$3,$4,$5),($6,$7,$8,$9,$5)',[ca,a,m1,'Agent A','{}',cb,b,m2,'Agent B']);
  const migration=readFileSync(new URL('./migrations/202610290001_reliable_campaigns.sql',import.meta.url),'utf8');
  await db.exec(migration);
  // A second application must be safe and preserve existing records.
  await db.exec(migration);
  await db.exec(readFileSync(new URL('./migrations/20261130005823_admin_character_mission_links.sql',import.meta.url),'utf8'));
  await db.exec(readFileSync(new URL('./migrations/20261130193703_campaign_combat_turn_effort.sql',import.meta.url),'utf8'));
  await db.exec(readFileSync(new URL('./migrations/20261130194756_character_power_locks.sql',import.meta.url),'utf8'));
  await db.exec(readFileSync(new URL('./migrations/20261201020651_cast_ritual_from_inventory.sql',import.meta.url),'utf8'));
});
afterAll(async()=>{await db?.close();});
describe('campaign migration and authorization',()=>{
  it('allows a player to read only their campaign, profile and character',async()=>{
    expect((await as(a,'select id from missions')).map(x=>x.id)).toEqual([m1]);
    expect((await as(a,'select id from profiles')).map(x=>x.id)).toEqual([a]);
    expect((await as(a,'select id from characters')).map(x=>x.id)).toEqual([ca]);
    await expect(as(null,'select id from characters')).rejects.toThrow(/permission denied/);
  });
  it('denies anonymous RPCs, self promotion, direct updates and forged membership',async()=>{
    await expect(action(null,'READ')).rejects.toThrow();
    await expect(as(a,'select admin_update_profile_role($1,$2)',[a,'admin'])).rejects.toThrow();
    await expect(as(a,"update profiles set role='admin' where id=$1",[a])).rejects.toThrow();
    await expect(as(a,'select asa_set_mission_member($1,$2,true)',[m2,a])).rejects.toThrow();
  });
  it('preserves the last administrator',async()=>{
    await expect(as(admin,'select admin_update_profile_role($1,$2)',[admin,'player'])).rejects.toThrow(/last admin/);
  });
  it('saves sheets with a version check and rejects stale or foreign writes',async()=>{
    const result=await as(a,'select * from asa_save_character($1,0,$2,$3)',[ca,'Agent A','{"pv":18}']);
    expect(result[0].revision).toBe(1);
    await expect(as(a,'select * from asa_save_character($1,0,$2,$3)',[ca,'Agent A','{"pv":1}'])).rejects.toThrow(/conflict/);
    await expect(as(a,'select * from asa_save_character($1,0,$2,$3)',[cb,'forged','{}'])).rejects.toThrow(/not owned/);
    await expect(as(admin,"update characters set name='forged' where id=$1",[ca])).rejects.toThrow();
  });
  it('joins only an owned character in the correct campaign',async()=>{
    const state=await action(a,'READ'); expect(state.version).toBe(0);
    await expect(action(a,'JOIN',{userId:b,characterId:cb},0)).rejects.toThrow();
    await expect(action(a,'JOIN',{userId:a,characterId:cb},0)).rejects.toThrow();
    const joined=await action(a,'JOIN',{userId:a,characterId:ca},0);
    expect(joined.participants).toEqual([{userId:a,nome:'Agent A',kind:'player',characterId:ca}]);
    await expect(action(a,'SET_ORDER',{order:[a]},1)).rejects.toThrow(/manager/);
    await expect(action(b,'READ')).rejects.toThrow(/access denied/);
  });
  it('keeps state after 100 timeline messages and rejects stale concurrent actions',async()=>{
    const ordered=await action(admin,'SET_ORDER',{order:[a]},1); expect(ordered.version).toBe(2);
    await expect(action(admin,'RESET',{},1)).rejects.toThrow(/changed/);
    for(let i=0;i<100;i++) await as(a,'insert into asa_combat_log(mission_id,personagem,acao,rodada) values($1,$2,$3,1)',[m1,'Agent A','Action '+i]);
    const reloaded=await action(a,'READ'); expect(reloaded.participants).toHaveLength(1); expect(reloaded.turn_order).toEqual([a]);
    await expect(action(admin,'ROUND_RESET',{},2)).rejects.toThrow(/finish all turns/);
    const finished=await action(a,'TURN_DONE',{userId:a,round:1},2); expect(finished.turn_done_by).toEqual([a]);
    const advanced=await action(admin,'ROUND_RESET',{},3); expect(advanced.rodada).toBe(2);
    const other=await action(b,'READ',{},null,m2); expect(other.rodada).toBe(1); expect(other.participants).toEqual([]);
  });
  it('denies cross-campaign timeline reads and writes',async()=>{
    expect(await as(b,'select id from asa_combat_log where mission_id=$1',[m1])).toEqual([]);
    await expect(as(b,'insert into asa_combat_log(mission_id,personagem,acao,rodada) values($1,$2,$3,1)',[m1,'forged','test'])).rejects.toThrow();
  });
  it('scopes the ally roster to the campaign and checks revisions when moving a character',async()=>{
    expect((await as(a,'select * from asa_mission_roster($1)',[m1])).map(x=>x.id).sort()).toEqual([admin,a].sort());
    await expect(as(b,'select * from asa_mission_roster($1)',[m1])).rejects.toThrow(/access denied/);
    await expect(as(a,'select * from asa_assign_character_mission($1,$2,0)',[ca,m1])).rejects.toThrow(/conflict/);
  });
  it('allows independent sheets and limits administrative mission links to admins',async()=>{
    const [draft]=await as(a,"insert into characters(name) values('Independent Agent') returning id,mission_id,revision");
    expect(draft.mission_id).toBeNull();
    await as(a,"select asa_save_character($1,0,'Independent Agent','{}')",[draft.id]);
    await expect(as(a,"insert into missions(name) values('Forged mission')")).rejects.toThrow();
    await expect(as(a,'select asa_admin_link_character_mission($1,$2,null)',[draft.id,m2])).rejects.toThrow(/admin role/);
    await expect(as(null,'select asa_admin_link_character_mission($1,$2,null)',[draft.id,m2])).rejects.toThrow(/permission denied/);
    await expect(as(a,'select asa_assign_character_mission($1,$2,1)',[draft.id,m2])).rejects.toThrow(/mission access denied/);
    expect(await as(b,'select id from characters where id=$1',[draft.id])).toEqual([]);
    await as(admin,'select asa_admin_link_character_mission($1,$2,null)',[draft.id,m2]);
    await as(admin,'select asa_admin_link_character_mission($1,$2,null)',[draft.id,m2]);
    expect(await as(a,'select mission_id,revision from characters where id=$1',[draft.id])).toEqual([{mission_id:m2,revision:1}]);
    expect(await as(a,'select id from missions where id=$1',[m2])).toEqual([{id:m2}]);
    expect(await as(a,'select mission_id from asa_mission_members where user_id=$1 and mission_id=$2',[a,m2])).toEqual([{mission_id:m2}]);
    await expect(as(admin,'select asa_admin_link_character_mission($1,$2,null)',[draft.id,m1])).rejects.toThrow(/link changed/);
    const [saved]=await as(a,"select * from asa_save_character($1,1,'Independent Agent','{}')",[draft.id]);
    expect(saved.mission_id).toBe(m2);
    expect(saved.revision).toBe(2);
  });
});

it('protects confirmed powers and scopes unlocking to the linked mission master and admins', async()=>{
  const master = id(4), otherMaster = id(5), campaign = id(12), otherCampaign = id(13), sheetId = id(22), independent = id(23);
  await db.query('insert into auth.users values ($1,$2),($3,$4)', [master,'master@example.test',otherMaster,'other@example.test']);
  await db.query("insert into profiles(id,role) values ($1,'dm'),($2,'dm') on conflict(id) do update set role='dm'", [master,otherMaster]);
  await db.query("insert into missions(id,name,created_by) values ($1,'First master',$2),($3,'Second master',$4)", [campaign,master,otherCampaign,otherMaster]);
  await db.query('insert into asa_mission_members values ($1,$2),($3,$2)', [campaign,a,otherCampaign]);
  await db.query("insert into characters(id,owner_id,mission_id,name) values ($1,$2,$3,'Locked'),($4,$2,null,'Independent')", [sheetId,a,campaign,independent]);
  const saved = {
    classe:'Combatente', selectedPowers:['Treinamento em Perícia'],
    powerDetails: { 0:{locked:true,training:[{skill:'Pontaria',grade:'treinado'},{skill:'Luta',grade:'treinado'}]} },
  };
  const save = (owner, target, revision, sheet) =>
    as(owner, "select * from asa_save_character($1,$2,'Locked',$3)", [target,revision,JSON.stringify(sheet)]);
  const unlock = (owner, target, revision) =>
    as(owner, "select * from asa_unlock_character_power($1,'0',$2)", [target,revision]);
  await save(a,sheetId,0,saved);
  await save(a,independent,0,saved);
  await save(a,sheetId,1,{...saved,pvAtual:16});
  await expect(save(a,sheetId,2,{...saved,powerDetails:{}})).rejects.toThrow(/must be unlocked/);
  await expect(save(a,sheetId,2,{...saved,selectedPowers:['Transcender']})).rejects.toThrow(/must be unlocked/);
  await expect(save(a,sheetId,2,{...saved,classe:'Ocultista'})).rejects.toThrow(/must be unlocked/);
  await expect(unlock(a,sheetId,2)).rejects.toThrow(/unlock denied/);
  await expect(unlock(otherMaster,sheetId,2)).rejects.toThrow(/unlock denied/);
  await expect(unlock(master,independent,1)).rejects.toThrow(/unlock denied/);
  await expect(unlock(null,sheetId,2)).rejects.toThrow(/permission denied/);
  await expect(as(a,'select asa_assign_character_mission($1,$2,2)', [sheetId,otherCampaign])).rejects.toThrow(/managed by an administrator/);
  await expect(unlock(master,sheetId,1)).rejects.toThrow(/conflict/);
  const [result] = await unlock(master,sheetId,2);
  expect(result.revision).toBe(3);
  expect(result.sheet_json.powerDetails[0]).toEqual({ training:saved.powerDetails[0].training });
  await expect(save(a,sheetId,2,saved)).rejects.toThrow(/conflict/);
  await save(a,sheetId,3,{...saved,powerDetails:{},selectedPowers:['Transcender']});
  expect((await unlock(admin,independent,1))[0].sheet_json.powerDetails[0].locked).toBeUndefined();
});

it('keeps voice campaigns playable while enforcing and resetting PE in automated combat', async()=>{
  const tracked = id(60), voice = id(61), agent = id(62);
  await db.query("insert into missions(id,name,created_by,combat_turns_enabled) values ($1,'Initiative',$3,true),($2,'Voice',$3,false)", [tracked,voice,admin]);
  await db.query('insert into asa_mission_members values ($1,$2),($3,$2)', [tracked,a,voice]);
  await db.query("insert into characters(id,owner_id,mission_id,name,sheet_json) values ($1,$2,$3,'Combat Agent',$4)",
    [agent,a,tracked,JSON.stringify({nex:10,peAtual:9,classe:'Combatente'})]);
  expect((await action(a,'READ',{},null,voice)).turn_effort).toEqual({});
  await expect(action(admin,'SET_ORDER',{order:[a]},0,voice)).rejects.toThrow(/turns disabled/);
  await as(a,"insert into asa_combat_log(mission_id,personagem,acao,rodada) values($1,'Voice Agent','Recorded manually',1)",[voice]);
  expect(await as(a,'select acao from asa_combat_log where mission_id=$1',[voice])).toEqual([{ acao:'Recorded manually' }]);

  await action(a,'READ',{},null,tracked);
  await action(a,'JOIN',{userId:a,characterId:agent},0,tracked);
  await action(admin,'JOIN',{userId:'npc:switch',nome:'Adversary'},1,tracked);
  await action(admin,'SET_ORDER',{order:[a,'npc:switch']},2,tracked);
  const spend = (cost,kind,version,revision,minimum=false,reaction=false,mission=tracked) =>
    as(a,"select asa_spend_turn_pe($1,$2,$3,$4,$5,$6,$7,$8,'Usou ação') as result",
      [mission,agent,version,revision,cost,kind,minimum,reaction]);
  await expect(spend(1,'ability',3,0,false,false,voice)).rejects.toThrow(/unavailable/);
  const [ritual] = await spend(1,'ritual',3,0);
  expect(ritual.result.character.sheet_json.peAtual).toBe(8);
  expect(ritual.result.state.turn_effort[a]).toEqual({ total:1, ability:0 });
  await expect(spend(1,'ritual',3,0)).rejects.toThrow(/combat changed/);
  await expect(spend(2,'ability',4,1,true)).rejects.toThrow(/turn effort limit exceeded/);
  const [ability] = await spend(1,'ability',4,1);
  expect(ability.result.state.turn_effort[a]).toEqual({ total:2, ability:1 });
  expect((await action(a,'TURN_DONE',{userId:a,round:1},5,tracked)).turn_effort).toEqual({});
  await expect(spend(1,'ability',6,2)).rejects.toThrow(/eligible turn/);
  const [reaction] = await spend(3,'ability',6,2,true,true);
  expect(reaction.result.character.sheet_json.peAtual).toBe(4);
  expect(reaction.result.state.turn_effort[a].total).toBe(3);
  expect((await action(admin,'TURN_DONE',{userId:'npc:switch',round:1},7,tracked)).turn_effort).toEqual({});
  await action(admin,'ROUND_RESET',{round:2},8,tracked);
  expect((await spend(2,'ability',9,3))[0].result.character.sheet_json.peAtual).toBe(2);
  expect((await as(a,'select acao from asa_combat_log where mission_id=$1',[tracked])).map(row=>row.acao))
    .toEqual(['Usou ação [-1 PE]','Usou ação [-1 PE]','Usou ação [-3 PE]','Usou ação [-2 PE]']);
});

it('charges only the extra PE of an advanced seal in combat and consumes a seal exactly once', async()=>{
  const campaign = id(70), sheetId = id(71), independent = id(72);
  const item = { id: 12, nome: 'Selos Paranormais · 1º círculo', curseRitual: 'Arma Atroz' };
  await db.query("insert into missions(id,name,created_by) values($1,'Seals',$2)", [campaign,admin]);
  await db.query('insert into asa_mission_members values ($1,$2)', [campaign,a]);
  await db.query("insert into characters(id,owner_id,mission_id,name,sheet_json) values ($1,$2,$3,'Ritual Agent',$4),($5,$2,null,'Independent Seal',$6)", [
    sheetId,a,campaign,JSON.stringify({nex:30,peAtual:8,rituaisSelecionados:['Arma Atroz'],inventario:[item]}),
    independent,JSON.stringify({nex:5,peAtual:0,inventario:[item]}),
  ]);
  const use = (user, character, revision, version, form, cost, roll) =>
    as(user,"select asa_cast_item_ritual($1,'12',$2,$3,'Arma Atroz',$4,$5,false,$6,'Ativou selo') as result",
      [character,revision,version,form,cost,roll]);
  await expect(use(b,independent,0,null,'basico',0,21)).rejects.toThrow(/not owned/);
  await expect(use(a,independent,0,null,'basico',0,20)).rejects.toThrow(/occultism/);
  await expect(use(a,independent,0,null,'discente',2,25)).rejects.toThrow(/occultism/);
  const [basic] = await use(a,independent,0,null,'basico',0,21);
  expect(basic.result.character.sheet_json).toMatchObject({peAtual:0,inventario:[]});
  await expect(use(a,independent,1,null,'basico',0,21)).rejects.toThrow(/item unavailable/);

  await action(a,'READ',{},null,campaign);
  await action(a,'JOIN',{userId:a,characterId:sheetId},0,campaign);
  await expect(use(a,sheetId,0,1,'discente',2,null)).rejects.toThrow(/eligible turn/);
  await action(admin,'SET_ORDER',{order:[a]},1,campaign);
  const [advanced] = await use(a,sheetId,0,2,'discente',2,null);
  expect(advanced.result.character.sheet_json).toMatchObject({peAtual:6,inventario:[]});
  expect(advanced.result.state.turn_effort[a]).toEqual({ total:2, ability:0 });
  expect((await as(a,'select acao from asa_combat_log where mission_id=$1',[campaign]))).toEqual([{ acao:'Ativou selo [-2 PE]' }]);
});
