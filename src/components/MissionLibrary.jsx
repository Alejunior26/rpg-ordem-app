import React, { useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import { createMaterialDocument, loadLibrary, MATERIAL_TYPES, readMaterialFile, uploadMaterialFile, validateImport } from '../services/missionLibrary';
import MaterialDelivery from './MaterialDelivery';
import './missionLibrary.css';

export function MaterialImage({ file, title }) {
  const [image,setImage] = useState({ id:'',url:'',error:'' });
  const fileVersion = file ? `${file.id}:${file.parts.join(',')}` : '';
  useEffect(() => {
    if (!file) return;
    let alive = true, url;
    readMaterialFile(file).then(blob => {
      if (alive) { url = URL.createObjectURL(blob); setImage({ id:fileVersion,url,error:'' }); }
    }).catch(() => { if(alive) setImage({ id:fileVersion,url:'',error:'Não foi possível abrir esta imagem.' }); });
    return () => { alive=false; if(url) URL.revokeObjectURL(url); };
  }, [fileVersion]);
  if (!file) return null;
  if (image.id !== fileVersion) return <p role="status">Abrindo imagem…</p>;
  return image.url ? <img className="ml-image" src={image.url} alt={title}/> : <p role="alert">{image.error}</p>;
}

export function BestiaryArtwork({ missionId, code }) {
  const [row,setRow] = useState(null);
  useEffect(() => {
    let alive = true; setRow(null);
    if (!code || !missionId) return;
    supabase.from('asa_mission_materials').select('id,title').eq('mission_id',missionId).eq('code',code).then(async ({data,error}) => {
      const material=data?.[0]; if(error || !material || !alive) return;
      const result=await supabase.from('asa_mission_material_files').select('*').eq('mission_id',missionId).eq('material_id',material.id).eq('file_key','image').eq('available',true);
      if(alive && !result.error) setRow({ ...material,file:result.data?.[0] });
    });
    return () => { alive=false; };
  }, [missionId,code]);
  return row?.file ? <MaterialImage key={`${missionId}:${code}`} file={row.file} title={row.title}/> : null;
}

const labels = { photo:'Fotografias', document:'Documentos', book:'Livros do mestre', threat:'Ameaças', opening:'Artes das missões' };
export default function MissionLibrary({ missionId, missionName, manager, contentPack = 'generic' }) {
  const [materials,setMaterials] = useState([]), [selected,setSelected] = useState(''), [kind,setKind] = useState('all');
  const [error,setError] = useState(''), [notice,setNotice] = useState(''), [loading,setLoading] = useState(true), [busy,setBusy] = useState(false), [back,setBack] = useState(false);
  const [documentTitle, setDocumentTitle] = useState('');
  const [documentFile, setDocumentFile] = useState(null);
  const [onlyMaster, setOnlyMaster] = useState(false);
  const alive=useRef(true), busyRef=useRef(false), input=useRef(null), urls=useRef([]);
  async function refresh() {
    if (!missionId) { setLoading(false); return; }
    try { const rows=await loadLibrary(missionId,manager); if(alive.current) {
      setMaterials(rows);setError('');
    } }
    catch { if(alive.current) setError('Não foi possível carregar os materiais. Tente novamente.'); }
    finally { if(alive.current) setLoading(false); }
  }
  useEffect(() => {
    alive.current=true; void refresh();
    const refreshVisible = () => { if(!document.hidden && !busyRef.current) void refresh(); };
    const timer=setInterval(refreshVisible,15000);
    document.addEventListener('visibilitychange', refreshVisible);
    return () => { alive.current=false; clearInterval(timer); document.removeEventListener('visibilitychange', refreshVisible); urls.current.forEach(url=>URL.revokeObjectURL(url)); };
  }, [missionId,manager]);
  const visible=materials.filter(m=>kind==='all'||m.kind===kind);
  const active=visible.find(m=>m.id===selected)||visible[0];
  async function addDocument(event) {
    event.preventDefault();
    if (!manager || !missionId || !documentTitle.trim() || !documentFile || busyRef.current) return;
    const form = event.currentTarget;
    busyRef.current = true; setBusy(true); setError(''); setNotice('Enviando documento…');
    try {
      const id = await createMaterialDocument(missionId, documentTitle, documentFile, onlyMaster,
        (part, count) => { if (alive.current) setNotice(`Enviando documento · parte ${part}/${count}`); });
      if (!alive.current) return;
      form.reset(); setDocumentTitle(''); setDocumentFile(null); setOnlyMaster(false);
      await refresh(); setKind('all'); setBack(false); setSelected(id); setNotice('Documento enviado. Visível apenas para o mestre.');
    } catch (failure) {
      if (alive.current) { setNotice(''); setError(failure.message || 'Não foi possível enviar o documento.'); }
    } finally {
      if (alive.current) { busyRef.current = false; setBusy(false); }
    }
  }
  async function release(material) {
    if(busyRef.current) return;
    busyRef.current=true;setBusy(true);setError('');
    try {
      const { error:failure }=await supabase.from('asa_mission_materials').update({released:!material.released}).eq('id',material.id).eq('mission_id',missionId);
      if(failure) throw failure;
      await refresh();setNotice(material.released?'Material recolhido da biblioteca dos jogadores.':'Material entregue aos jogadores desta missão.');
    } catch { setError('A entrega não foi salva. Confira a conexão.'); }
    finally {busyRef.current=false;setBusy(false);}
  }
  async function allowDelivery(material) {
    if (busyRef.current) return;
    busyRef.current = true; setBusy(true); setError(''); setNotice('');
    try {
      const { data, error: failure } = await supabase.from('asa_mission_materials').update({ gm_only: false })
        .eq('id', material.id).eq('mission_id', missionId).eq('kind', 'document')
        .eq('code', material.code).eq('gm_only', true).select('id').maybeSingle();
      if (failure || !data) throw failure || new Error('Documento indisponível');
      setMaterials(rows => rows.map(row => row.id === material.id ? { ...row, gm_only: false } : row));
      setNotice('Entrega habilitada. Escolha quem vai receber o documento.');
    } catch {
      setError('Não foi possível habilitar a entrega. Atualize os documentos e tente novamente.');
    } finally {
      busyRef.current = false; setBusy(false);
    }
  }
  async function download(file) {
    busyRef.current=true;setBusy(true);setNotice('Preparando arquivo…');setError('');
    try {
      const blob=await readMaterialFile(file);
      if(!alive.current) return;
      const url=URL.createObjectURL(blob);urls.current.push(url);
      const anchor=document.createElement('a');anchor.href=url;anchor.download=file.file_name;anchor.click();setNotice('Arquivo pronto.');
    } catch { if(alive.current) setError('O arquivo não foi baixado. Tente novamente.'); }
    finally { if(alive.current) {busyRef.current=false;setBusy(false);} }
  }
  async function importFiles(event) {
    const files=Array.from(event.target.files||[]);event.target.value='';
    if(!files.length || busyRef.current) return;
    busyRef.current=true;setBusy(true);setError('');setNotice('Conferindo pacote…');
    try {
      const manifestFile=files.find(f=>f.name==='manifest.json');
      if(!manifestFile) throw new Error('Selecione manifest.json e todos os arquivos da pasta de importação.');
      const items=validateImport(JSON.parse(await manifestFile.text()),files,materials,contentPack);
      for(let i=0;i<items.length;i++) {
        const item=items[i];
        await uploadMaterialFile(missionId,item.material,item.key,item.file,(part,count)=>{
          if(alive.current) setNotice(`Enviando ${i+1}/${items.length}: ${item.material.code} · parte ${part}/${count}`);
        });
      }
      if(alive.current) { await refresh(); setNotice(`${items.length} arquivos importados. Todos continuam com a liberação definida pelo mestre.`); }
    } catch(failure) { if(alive.current) setError(`Importação interrompida: ${failure.message||'falha de conexão'}. Os arquivos concluídos foram preservados; você pode selecionar o pacote novamente.`); }
    finally {if(alive.current) {busyRef.current=false;setBusy(false);}}
  }
  return <section className="ml-shell" aria-label="Materiais da missão">
    <header className="ml-header"><div><span className="ml-eyebrow">ARQUIVO DA MISSÃO</span><h2>Materiais · {missionName||'Selecione uma missão'}</h2><p>{manager?'Organize as descobertas e entregue cada item quando chegar a hora.':'Documentos e fotografias entregues pelo mestre.'}</p></div>
      <button onClick={()=>void refresh()} disabled={busy}>Atualizar</button></header>
    {manager && missionId && <details className="ml-import"><summary>Enviar documento</summary>
      <form className="ml-upload" onSubmit={addDocument}>
        <label>Título <input required maxLength={120} value={documentTitle} onChange={e=>setDocumentTitle(e.target.value)} disabled={busy}/></label>
        <label>Arquivo <input required type="file" accept={MATERIAL_TYPES.join(',')} disabled={busy}
          onChange={e=>setDocumentFile(e.target.files[0] || null)}/></label>
        <small>PDF, PNG, JPEG ou WebP, até 150 MB por arquivo.</small>
        <label><input type="checkbox" checked={onlyMaster} disabled={busy} onChange={e=>setOnlyMaster(e.target.checked)}/> Exclusivo do mestre</label>
        <small>O upload fica privado. Marque “Exclusivo do mestre” para deixar os controles de entrega desabilitados.</small>
        <button type="submit" disabled={busy || loading || !documentTitle.trim() || !documentFile}>Salvar documento</button>
      </form>
    </details>}
    {manager && contentPack==='asa_tower_2077' && <details className="ml-import"><summary>Importar arquivos da campanha</summary><p>Selecione todos os arquivos da pasta, incluindo manifest.json. Livros completos permanecem exclusivos do mestre.</p><input ref={input} aria-label="Arquivos do pacote da campanha" type="file" multiple disabled={busy||loading} onChange={importFiles}/></details>}
    {notice && <p role="status">{notice}</p>}{error && <p role="alert" className="ml-error">{error}</p>}
    {loading?<p role="status">Carregando materiais…</p>:!materials.length?<div className="ml-empty"><h3>Nenhum material nesta missão</h3><p>{manager?'Envie os documentos desta campanha.':'Os itens aparecerão aqui quando o mestre os entregar.'}</p></div>:<>
      <label className="ml-filter">Exibir <select value={kind} onChange={e=>{setKind(e.target.value);setBack(false);}}><option value="all">Todos</option>{Object.entries(labels).filter(([key])=>materials.some(m=>m.kind===key)).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
      <div className="ml-layout"><aside className="ml-list" aria-label="Lista de materiais">{visible.map(m=><button key={m.id} aria-pressed={active?.id===m.id} onClick={()=>{setSelected(m.id);setBack(false);}}><small>{[m.code.startsWith('DOC-')?'':m.code,manager?m.gm_only?'Só mestre':m.released?'Entregue a todos':'Sem entrega geral':''].filter(Boolean).join(' · ')}</small><strong>{m.title}</strong></button>)}</aside>
        {active && <article className="ml-detail" key={active.id}><header><span className="ml-eyebrow">{active.code.startsWith('DOC-')?'':`${active.code} / `}{labels[active.kind]||'Material'}</span><h3>{active.title}</h3></header>
          {manager && active.notes && <div className="ml-notes"><strong>Reservado ao mestre · {active.notes.scene}</strong><p>Onde encontrar: {active.notes.place||'Conforme a cena indicada no livro.'}</p>{active.notes.note && <p>{active.notes.note}</p>}</div>}
          {manager && active.gm_only && active.kind === 'document' && active.code.startsWith('DOC-') &&
            <div className="ml-delivery">
              <p>Este documento é exclusivo do mestre. Habilite a entrega para escolher quem pode recebê-lo.</p>
              <button type="button" disabled={busy} onClick={() => void allowDelivery(active)}>Habilitar entrega</button>
            </div>}
          {manager && !active.gm_only && <button disabled={busy} className="ml-release" onClick={()=>void release(active)}>{active.released?'Recolher dos jogadores':'Entregar aos jogadores'}</button>}
          {manager && !active.gm_only && <MaterialDelivery missionId={missionId} material={active} disabled={busy} />}
          {!manager && !active.gm_only && <MaterialDelivery missionId={missionId} material={active} disabled={busy} player />}
          {active.kind==='photo' && <button disabled={busy} onClick={()=>setBack(!back)}>{back?'Ver frente':'Virar fotografia'}</button>}
          {active.kind==='photo' && back?<div className="ml-verso"><small>{active.code} / VERSO</small><p>{active.body||'A.S.A. · Arquivo institucional · 2077'}</p></div>:<>
            {active.files.filter(f=>f.mime_type.startsWith('image/')).map(f=><MaterialImage key={f.id} file={f} title={active.title}/>)}
            {active.kind!=='photo' && active.body && <div className="ml-paper">{active.body}</div>}
          </>}
          {!active.files.length && active.kind!=='document' && <p className="ml-muted">{manager?'Arquivo visual ainda não enviado. O texto e as notas já estão disponíveis.':'Arquivo visual indisponível no momento.'}</p>}
          <div className="ml-downloads">{active.files.map(f=><button key={f.id} disabled={busy} onClick={()=>void download(f)}>Baixar {f.mime_type==='application/pdf'?'PDF':f.file_key==='image'?'imagem':f.file_key}</button>)}</div>
        </article>}
      </div></>}
  </section>;
}

