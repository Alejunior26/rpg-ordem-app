// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';
import { beforeAll, afterAll, it, expect } from 'vitest';
const id=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const gm=id(1),a=id(2),b=id(3),m1=id(10),m2=id(11),hidden=id(20),book=id(21),file=id(30);
const path=`${m1}/${file}/${id(40)}/0`;
let db;
async function as(user,sql,args=[]) {
  await db.exec(`set role ${user?'authenticated':'anon'}`);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[user||'']);
  try{return (await db.query(sql,args)).rows;}finally{await db.exec('reset role');}
}
beforeAll(async()=>{
  db=new PGlite();
  await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key,email text);
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    grant usage on schema auth,public to authenticated,anon;
    create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
    create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text);
    alter table storage.objects enable row level security;grant usage on schema storage to authenticated,anon;grant select,insert,delete on storage.objects to authenticated;
    create publication supabase_realtime;`);
  const names=readdirSync(new URL('./migrations/',import.meta.url)).sort();
  for(const name of names) await db.exec(readFileSync(new URL(`./migrations/${name}`,import.meta.url),'utf8'));
  if(!names.some(n=>n.endsWith('_mission_library.sql'))) await db.exec(readFileSync(new URL('./mission-library.pending.sql',import.meta.url),'utf8'));
  await db.exec(`insert into auth.users values('${gm}','gm@test.invalid'),('${a}','a@test.invalid'),('${b}','b@test.invalid');
    update profiles set role='admin' where id='${gm}';
    insert into missions(id,name,created_by,content_pack) values('${m1}','Story','${gm}','asa_tower_2077'),('${m2}','Test','${gm}','generic');
    insert into asa_mission_members values('${m1}','${a}'),('${m2}','${b}');
    insert into asa_mission_materials(id,mission_id,code,title,gm_only) values('${hidden}','${m1}','D01','Hidden clue',false),('${book}','${m1}','L01','Full GM book',true);
    insert into asa_mission_material_notes values('${hidden}','${m1}','Final scene','Secret room','Secret explanation');
    insert into asa_mission_bestiary values('${m1}','boss','{"id":"boss","name":"Hidden boss"}');
    insert into asa_mission_material_files(id,material_id,mission_id,file_key,file_name,mime_type,parts,available) values('${file}','${hidden}','${m1}','image','clue.png','image/png',array['${path}'],true);
    insert into storage.objects(bucket_id,name) values('asa-materials','${path}');`);
},30000);
afterAll(async()=>{await db?.close();});
it('starts new missions without a story pack or inherited materials',async()=>{
  const row=(await as(gm,"insert into missions(name) values('New neutral test') returning id,content_pack"))[0];
  expect(row.content_pack).toBe('generic');
  expect(await as(gm,'select * from asa_mission_materials where mission_id=$1',[row.id])).toEqual([]);
  await expect(as(gm,"select asa_tabletop_install_catalog($1,'[]','[]')",[m2])).rejects.toThrow(/pack not enabled/);
});
it('lets campaign masters set a single cover, members read it, and removes it with the campaign', async () => {
  const [campaign] = await as(a, "insert into missions(name) values('Cover test') returning id");
  const first = 'data:image/webp;base64,AAAA';
  const second = 'data:image/webp;base64,BBBB';
  const save = (actor, image) => as(actor, `insert into asa_campaign_covers(mission_id,image) values ($1,$2)
    on conflict(mission_id) do update set mission_id=excluded.mission_id,image=excluded.image returning mission_id,image`,
    [campaign.id, image]);
  await db.query('insert into asa_mission_members(mission_id,user_id) values($1,$2)', [campaign.id, b]);
  await expect(save(b, first)).rejects.toThrow(/row-level security/);
  await expect(save(a, 'data:image/svg+xml;base64,AAAA')).rejects.toThrow(/check constraint/);
  await expect(save(a, `data:image/webp;base64,${'A'.repeat(120_000)}`)).rejects.toThrow(/check constraint/);
  expect(await save(a, first)).toEqual([{ mission_id: campaign.id, image: first }]);
  await as(gm, 'insert into asa_campaign_covers(mission_id,image) values($1,$2)', [m2, second]);
  expect(await as(a, 'select image from asa_campaign_covers where mission_id=$1', [m2])).toEqual([]);
  await as(gm, 'delete from asa_campaign_covers where mission_id=$1', [m2]);
  expect(await as(b, 'select image from asa_campaign_covers where mission_id=$1', [campaign.id])).toEqual([{ image: first }]);
  await expect(save(b, second)).rejects.toThrow(/row-level security/);
  expect(await as(b, 'delete from asa_campaign_covers where mission_id=$1 returning mission_id', [campaign.id])).toEqual([]);
  await expect(as(null, 'select image from asa_campaign_covers')).rejects.toThrow(/permission denied/);
  await db.query("update asa_mission_members set role='dm' where mission_id=$1 and user_id=$2", [campaign.id, b]);
  expect(await save(b, second)).toEqual([{ mission_id: campaign.id, image: second }]);
  expect(await as(b, 'delete from asa_campaign_covers where mission_id=$1 returning mission_id', [campaign.id])).toEqual([{ mission_id: campaign.id }]);
  await save(a, first);
  await as(a, 'select asa_delete_campaign($1)', [campaign.id]);
  expect((await db.query('select mission_id from asa_campaign_covers where mission_id=$1', [campaign.id])).rows).toEqual([]);
});

it('hides titles, bestiary, GM notes and file paths from players',async()=>{
  for(const table of ['asa_mission_materials','asa_mission_bestiary','asa_mission_material_notes','asa_mission_material_files']) expect(await as(a,`select * from ${table}`)).toEqual([]);
  expect(await as(a,"select name from storage.objects where bucket_id='asa-materials'")).toEqual([]);
  expect(await as(gm,'select * from asa_mission_material_notes')).toHaveLength(1);
  await expect(as(null,'select * from asa_mission_materials')).rejects.toThrow();
});
it('delivers only the chosen item to that mission, never notes or GM books',async()=>{
  await as(gm,'update asa_mission_materials set released=true where id=$1',[hidden]);
  expect((await as(a,'select code from asa_mission_materials')).map(r=>r.code)).toEqual(['D01']);
  expect(await as(a,'select * from asa_mission_material_notes')).toEqual([]);
  expect(await as(b,'select * from asa_mission_materials')).toEqual([]);
  expect(await as(a,'select * from asa_mission_material_files')).toHaveLength(1);
  expect((await as(a,"select name from storage.objects where bucket_id='asa-materials'")).map(r=>r.name)).toEqual([path]);
  expect(await as(b,"select name from storage.objects where bucket_id='asa-materials'")).toEqual([]);
  await expect(as(gm,'update asa_mission_materials set released=true where id=$1',[book])).rejects.toThrow(/check constraint/);
  expect(await as(a,'update asa_mission_materials set released=false returning id')).toEqual([]);
});
it('revokes new file reads and rejects forged upload paths',async()=>{
  await as(gm,'update asa_mission_materials set released=false where id=$1',[hidden]);
  expect(await as(a,'select * from asa_mission_material_files')).toEqual([]);
  expect(await as(a,"select * from storage.objects where bucket_id='asa-materials'")).toEqual([]);
  await expect(as(gm,'update asa_mission_material_files set parts=$1 where id=$2',[[`${m2}/${file}/${id(40)}/0`],file])).rejects.toThrow(/invalid material path/);
  await expect(as(a,"insert into storage.objects(bucket_id,name) values('asa-materials',$1)",[path])).rejects.toThrow(/row-level security/);
});

it('scopes chrome edits to the campaign manager and records SAN with its log', async () => {
  const [sheet] = await as(a, "insert into characters(name,mission_id,sheet_json) values ('Chrome test',$1,'{\"pvAtual\":27}') returning id, revision", [m1]);
  const [generic] = await as(b, "insert into characters(name,mission_id) values ('Generic test',$1) returning id, revision", [m2]);
  const gear = { installed: [{ module: "antebraco", original: true }] };
  const edit = (user, campaign, id, revision) => as(user, 'select * from asa_manage_character_chrome($1,$2,$3,$4,$5,$6)',
    [id, campaign, revision, JSON.stringify(gear), 15, "Cromo registrado"]);
  await expect(edit(a, m1, sheet.id, sheet.revision)).rejects.toThrow(/denied/);
  await expect(edit(gm, m1, generic.id, generic.revision)).rejects.toThrow(/denied/);
  await expect(edit(gm, m2, generic.id, generic.revision)).rejects.toThrow(/denied/);
  const [saved] = await edit(gm, m1, sheet.id, sheet.revision);
  expect(saved.sheet_json).toEqual({ pvAtual: 27, sanAtual: 15, gear });
  await expect(edit(gm, m1, sheet.id, sheet.revision)).rejects.toThrow(/conflict/);
  expect(await as(a, 'select acao from asa_combat_log where mission_id=$1 and personagem=$2', [m1, "Chrome test"]))
    .toEqual([{ acao: "Cromo registrado" }]);
  await db.query("delete from characters where id = any($1::uuid[])", [[sheet.id, generic.id]]);
});

it('isolates a Test campaign master who plays in Story, including files and unpublished scenes', async () => {
  const secretScene = id(70), testScene = id(71);
  await as(gm, "select asa_set_mission_role($1,$2,'dm')", [m2, a]);
  await as(gm, "insert into asa_mission_materials(mission_id,code,title) values($1,'T01','Test private')", [m2]);
  await as(gm, "insert into asa_tabletop_scenes(id,mission_id,name) values($1,$2,'Story secret'),($3,$4,'Test secret')",
    [secretScene, m1, testScene, m2]);
  await as(gm, "insert into characters(name,mission_id) values('Story sheet',$1),('Test sheet',$2)", [m1,m2]);

  expect((await as(a, 'select name from missions order by name')).map(row => row.name)).toEqual(['Story', 'Test']);
  expect((await db.query("select tablename from pg_publication_tables where pubname='supabase_realtime' and tablename='characters'")).rows).toHaveLength(1);
  expect((await as(a, 'select name from characters')).map(row => row.name)).toEqual(['Test sheet']);
  expect((await as(a, 'select code from asa_mission_materials')).map(row => row.code)).toEqual(['T01']);
  expect(await as(a, 'select * from asa_mission_bestiary')).toEqual([]);
  expect(await as(a, 'select * from asa_mission_material_notes')).toEqual([]);
  expect(await as(a, "select name from storage.objects where bucket_id='asa-materials'")).toEqual([]);
  expect((await as(a, 'select name from asa_tabletop_scenes')).map(row => row.name)).toEqual(['Test secret']);
  await expect(as(a, 'select asa_tabletop_activate($1)', [secretScene])).rejects.toThrow(/access denied/);
  await expect(as(a, 'select asa_tabletop_activate($1)', [testScene])).resolves.toHaveLength(1);
  await expect(as(a, "select asa_combat_action($1,'SET_ORDER','{\"order\":[]}'::jsonb,0)", [m1])).rejects.toThrow(/manager/);
  await expect(as(a, "select asa_set_mission_role($1,$2,'dm')", [m1, a])).rejects.toThrow(/admin role required/);

  await as(gm, "select asa_set_mission_role($1,$2,'player')", [m2, a]);
  expect(await as(a, 'select * from asa_mission_materials')).toEqual([]);
  expect(await as(a, 'select name from characters')).toEqual([]);
});

it('caps campaigns owned by a player at ten and frees a slot without deleting linked sheets', async () => {
  await expect(as(a, "insert into missions(name, content_pack) values('Story copy','asa_tower_2077')"))
    .rejects.toThrow(/row-level security/);
  const created = await as(a,
    "insert into missions(name) select 'My campaign ' || n from generate_series(1, 9) n returning id, created_by, content_pack");
  const campaignId = created[0].id;
  expect(created).toHaveLength(9);
  expect(created[0]).toMatchObject({ created_by: a, content_pack: 'generic' });
  expect(await as(a, "select asa_can_manage_mission($1) as manager", [campaignId])).toEqual([{ manager: true }]);
  await expect(as(a, "insert into missions(name) values('10'),('11')")).rejects.toThrow(/campaign limit reached/);
  expect(await as(a, "insert into missions(name) values('10') returning id")).toHaveLength(1);
  await expect(as(a, "insert into missions(name) values('11')")).rejects.toThrow(/campaign limit reached/);

  await as(gm, "select asa_set_mission_role($1,$2,'dm')", [campaignId, b]);
  await expect(as(b, 'select asa_delete_campaign($1)', [campaignId])).rejects.toThrow(/campaign owner required/);
  const [character] = await as(b, "insert into characters (name, mission_id) values ('Keep me', $1) returning id, revision", [campaignId]);
  const upload = `${campaignId}/map.webp`;
  await as(a, "insert into storage.objects(bucket_id,name) values('asa-tabletop',$1)", [upload]);
  await as(a, 'select asa_delete_campaign($1)', [campaignId]);

  expect(await as(b, 'select name, mission_id, revision from characters where id=$1', [character.id]))
    .toEqual([{ name: 'Keep me', mission_id: null, revision: Number(character.revision) + 1 }]);
  expect(await as(b, 'select * from asa_deleted_campaign_uploads()')).toEqual([]);
  expect(await as(a, 'select * from asa_deleted_campaign_uploads()')).toEqual([{ bucket_id: 'asa-tabletop', name: upload }]);
  expect(await as(a, "delete from storage.objects where bucket_id='asa-tabletop' and name=$1 returning name", [upload])).toEqual([{ name: upload }]);
  expect(await as(a, 'select * from asa_deleted_campaign_uploads()')).toEqual([]);
  await expect(as(b, "insert into missions(id,name) values($1,'Reuse ID')", [campaignId]))
    .rejects.toThrow(/deleted campaign id is reserved/);
  expect(await as(a, "insert into missions(name) values('Replacement') returning id")).toHaveLength(1);
});

it('lets the owner upload a private PDF in a generic campaign and release it to its members',async()=>{
  const campaign=id(800), document=id(801), attachment=id(802);
  const part=campaign+'/'+attachment+'/'+id(803)+'/0';
  await as(b,"insert into missions(id,name,created_by) values($1,'Documentos avulsos',$2)",[campaign,b]);
  await db.query('insert into asa_mission_members(mission_id,user_id) values($1,$2)',[campaign,a]);
  await as(b,"insert into asa_mission_materials(id,mission_id,code,title,gm_only) values($1,$2,$3,'Pista em PDF',false)",[document,campaign,'DOC-'+document]);
  await as(b,"insert into asa_mission_material_files(id,mission_id,material_id,file_key,file_name,mime_type,parts) values($1,$2,$3,'pdf','pista.pdf','application/pdf',array[$4]::text[])",[attachment,campaign,document,part]);
  await as(b,"insert into storage.objects(bucket_id,name) values('asa-materials',$1)",[part]);
  await as(b,'update asa_mission_material_files set available=true where id=$1',[attachment]);
  const readDocument=user=>as(user,'select id from asa_mission_materials where id=$1',[document]);
  const readFile=user=>as(user,"select name from storage.objects where bucket_id='asa-materials' and name=$1",[part]);
  expect(await readDocument(a)).toEqual([]);
  expect(await readFile(a)).toEqual([]);
  await as(b,'update asa_mission_materials set released=true where id=$1',[document]);
  expect(await readDocument(a)).toEqual([{id:document}]);
  expect(await readFile(a)).toEqual([{name:part}]);
  expect(await as(a,'select id from asa_mission_materials where mission_id=$1',[m2])).toEqual([]);
});

it('keeps linked monster sheets private and accepts GM initiative for registered players and tokens', async () => {
  const scene = id(200), token = id(201), copy = id(202), player = id(203), outsider = id(204);
  const combatToken = `monster:${token}`;
  await as(gm, 'insert into asa_tabletop_scenes(id,mission_id,name) values($1,$2,$3)', [scene,m1,'Combat scene']);
  await as(gm, "insert into asa_tabletop_tokens(id,mission_id,scene_id,name,kind) values($1,$3,$4,'Sentinel','enemy'),($2,$3,$4,'Second sentinel','enemy')", [token,copy,m1,scene]);
  await db.query("insert into characters(id,owner_id,mission_id,name) values($1,$2,$3,'Agent'),($4,$5,$6,'Other agent')", [player,a,m1,outsider,b,m2]);
  const sheet = { id:'sentinel', name:'Sentinel', attributes:{ FOR:4 }, disturbingPresence:'Private' };
  const link = 'insert into asa_tabletop_monsters(token_id,sheet,hp,movement) values($1,$2,24,9)';
  await expect(as(a,link,[token,sheet])).rejects.toThrow(/row-level security/);
  await as(gm,link,[token,sheet]);
  await as(gm,link,[copy,sheet]);
  await as(gm,'update asa_tabletop_monsters set hp=12,movement=4.5,revision=revision+1 where token_id=$1 and revision=0',[token]);
  expect(await as(gm,'select hp,movement from asa_tabletop_monsters where token_id in ($1,$2) order by token_id',[token,copy]))
    .toEqual([{hp:12,movement:'4.5'},{hp:24,movement:'9'}]);
  expect(await as(a,'select * from asa_tabletop_monsters')).toEqual([]);
  expect(await as(b,'select * from asa_tabletop_monsters')).toEqual([]);
  const action = async (user,event,payload={},version=null) =>
    (await as(user,'select * from asa_combat_action($1,$2,$3,$4)',[m1,event,payload,version]))[0];
  let state = await action(gm,'READ');
  await expect(action(gm,'JOIN',{ userId:b,kind:'player',characterId:outsider },state.version)).rejects.toThrow(/select your character/);
  state = await action(gm,'JOIN',{ userId:a,kind:'player',characterId:player },state.version);
  state = await action(gm,'JOIN',{ userId:combatToken,kind:'monster',tokenId:token },state.version);
  const initiative = { [a]:18, [combatToken]:0 };
  await expect(action(gm,'SET_ORDER',{ order:[combatToken,a],initiative },state.version)).rejects.toThrow(/descending/);
  state = await action(gm,'SET_ORDER',{ order:[a,combatToken],initiative },state.version);
  const read = await action(a,'READ');
  expect(read.turn_order).toEqual([a,combatToken]);
  expect(read.participants).toEqual([
    {userId:a,kind:'player',nome:'Agent',characterId:player,initiative:18},
    {userId:combatToken,kind:'monster',nome:'Sentinel',tokenId:token,initiative:0},
  ]);
  state = await action(a,'TURN_DONE',{ userId:a,round:state.rodada },state.version);
  await expect(action(gm,'SET_ORDER',{ order:[a,combatToken],initiative },state.version)).rejects.toThrow(/finish all turns/);
  state = await action(gm,'TURN_DONE',{ userId:combatToken,round:state.rodada },state.version);
  const next = await action(gm,'SET_ORDER',{ order:[a,combatToken],initiative },state.version);
  expect(next.rodada).toBe(state.rodada + 1);
  expect(next.turn_done_by).toEqual([]);
});

it('delivers a private document and its file only to the chosen member', async () => {
  const document = id(300), attachment = id(301), ownPart = `${m1}/${attachment}/${id(302)}/0`;
  const grant = (manager, mission, material, user) => as(manager,
    'insert into asa_material_recipients values($1,$2,$3) on conflict do nothing', [mission, material, user]);
  const options = user => as(user, 'select user_id,delivered from asa_material_recipient_options($1,$2) order by user_id', [m1, document]);
  const playerDocuments = user => as(user, 'select id from asa_player_materials($1) where id=$2', [m1, document]);
  const files = user => as(user, 'select id from asa_mission_material_files where id=$1', [attachment]);
  const storage = user => as(user, "select name from storage.objects where bucket_id='asa-materials' and name=$1", [ownPart]);
  const reclaim = () => as(gm, 'delete from asa_material_recipients where mission_id=$1 and material_id=$2 and user_id=$3', [m1, document, a]);
  await as(gm, "insert into asa_mission_materials(id,mission_id,code,title,gm_only) values($1,$2,'D300','Individual clue',false)", [document, m1]);
  await as(gm, "insert into asa_mission_material_files(id,material_id,mission_id,file_key,file_name,mime_type,parts,available) values($1,$2,$3,'pdf','clue.pdf','application/pdf',array[$4]::text[],true)", [attachment, document, m1, ownPart]);
  await as(gm, "insert into storage.objects(bucket_id,name) values('asa-materials',$1)", [ownPart]);
  await expect(grant(gm, m1, document, b)).rejects.toThrow(/row-level security/);
  await db.query('insert into asa_mission_members(mission_id,user_id) values($1,$2)', [m1, b]);
  await expect(grant(a, m1, document, a)).rejects.toThrow(/row-level security/);
  await expect(grant(gm, m1, book, a)).rejects.toThrow(/row-level security/);
  expect(await options(a)).toEqual([]);
  await grant(gm, m1, document, a);
  await grant(gm, m1, document, a);
  expect(await options(gm)).toEqual([{user_id:gm,delivered:false},{user_id:a,delivered:true},{user_id:b,delivered:false}]);
  expect(await playerDocuments(gm)).toEqual([]);
  expect(await playerDocuments(a)).toEqual([{id:document}]);
  expect(await as(a,'select id from asa_mission_materials where id=$1',[document])).toEqual([{id:document}]);
  expect(await files(a)).toEqual([{id:attachment}]);
  expect(await storage(a)).toEqual([{name:ownPart}]);
  expect(await playerDocuments(b)).toEqual([]);
  expect(await as(b,'select id from asa_mission_materials where id=$1',[document])).toEqual([]);
  expect(await files(b)).toEqual([]);
  expect(await storage(b)).toEqual([]);
  await as(gm,'update asa_mission_materials set released=true where id=$1',[document]);
  expect(await playerDocuments(b)).toEqual([{id:document}]);
  await as(gm,'update asa_mission_materials set released=false where id=$1',[document]);
  expect(await playerDocuments(a)).toEqual([{id:document}]);
  await reclaim();
  expect(await playerDocuments(a)).toEqual([]);
  expect(await storage(a)).toEqual([]);
  await grant(gm,m1,document,a);
  await db.query('delete from asa_mission_members where mission_id=$1 and user_id=$2',[m1,a]);
  expect(await as(a,'select * from asa_material_recipients where material_id=$1',[document])).toEqual([]);
  expect(await storage(a)).toEqual([]);
});

it('lets a campaign owner deliver material to a linked site admin without adding membership', async () => {
  const campaign=id(840), document=id(841), linked=id(842), unrelated=id(843);
  await as(b, 'insert into missions(id,name) values($1,$2)', [campaign,'Linked roster']);
  await db.query("insert into characters(id,owner_id,mission_id,name) values($1,$2,$3,'Agente da campanha'),($4,$5,$3,'Ficha residual')",
    [linked,gm,campaign,unrelated,a]);
  await as(b, "insert into asa_mission_materials(id,mission_id,code,title,gm_only) values($1,$2,'D840','Linked recipient',false)", [document,campaign]);
  const read = user => as(user, 'select id from asa_player_materials($1)', [campaign]);
  const roster = () => as(b,'select * from asa_material_recipient_options($1,$2)',[campaign,document]);
  expect(await roster()).toEqual([{user_id:gm,label:'Agente da campanha',delivered:false}]);
  expect(await read(gm)).toEqual([]);
  const deliver = user => as(b,'insert into asa_material_recipients values($1,$2,$3)',[campaign, document, user]);
  await expect(deliver(a)).rejects.toThrow(/row-level security/);
  await deliver(gm);
  expect(await roster()).toEqual([{user_id:gm,label:'Agente da campanha',delivered:true}]);
  expect(await read(gm)).toEqual([{id:document}]);
  expect(await as(b,'select role from asa_mission_members where mission_id=$1 and user_id=$2',[campaign,gm])).toEqual([]);
  await db.query('update characters set mission_id=null where id=$1',[linked]);
  expect(await read(gm)).toEqual([]);
});

it('allows only the master to move an assigned enemy and to move player tokens while paused', async () => {
  const scene = id(380), enemy = id(381), owned = id(382);
  await as(gm,'insert into asa_tabletop_scenes(id,mission_id,name,published) values($1,$2,$3,true)',[scene,m2,'Movement']);
  await as(gm,'select asa_tabletop_activate($1)',[scene]);
  await as(gm,"insert into asa_tabletop_tokens(id,mission_id,scene_id,name,kind,owner_id,visible) values($1,$3,$4,'Enemy','enemy',$5,true),($2,$3,$4,'Owned','player',$5,true)", [enemy,owned,m2,scene,b]);
  const move = (user,token,x) => as(user, 'update asa_tabletop_tokens set x=$2 where id=$1 returning x', [token,x]);
  expect(await move(b,enemy,3)).toEqual([]);
  expect(await move(b,owned,3)).toEqual([{x:3}]);
  await as(gm,'update asa_tabletop_scenes set allow_player_moves=false where id=$1',[scene]);
  await expect(move(b,owned,4)).rejects.toThrow(/paused/);
  expect(await move(gm,owned,4)).toEqual([{x:4}]);
});
