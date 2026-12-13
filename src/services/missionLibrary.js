import { supabase } from '../lib/supabase';

const bucket = 'asa-materials';
export const CHUNK_SIZE = 5 * 1024 * 1024;
export const MAX_MATERIAL_BYTES = 150_000_000;
export const MATERIAL_TYPES = ['application/pdf','image/png','image/jpeg','image/webp'];
const unwrap = ({ data, error }) => { if (error) throw error; return data; };
function validateMaterialFile(file) {
  if (!file?.size || !MATERIAL_TYPES.includes(file.type) || file.size > MAX_MATERIAL_BYTES) {
    throw new Error('Selecione um PDF, PNG, JPEG ou WebP de até 150 MB.');
  }
}
export async function readMaterialFile(file) {
  const chunks = [];
  for (const path of file.parts) chunks.push(unwrap(await supabase.storage.from(bucket).download(path)));
  const blob = new Blob(chunks, { type: file.mime_type });
  if (blob.size !== Number(file.total_size)) throw new Error('Arquivo incompleto.');
  return blob;
}

export async function loadLibrary(missionId, manager) {
  const metadata = supabase.from('asa_mission_materials').select('*').eq('mission_id', missionId);
  const files = supabase.from('asa_mission_material_files').select('*').eq('mission_id', missionId).eq('available', true);
  const [materials, attachments, notes] = manager
    ? await Promise.all([metadata.then(unwrap), files.then(unwrap),
      supabase.from('asa_mission_material_notes').select('*').eq('mission_id', missionId).then(unwrap)])
    : await (async () => {
      const released = unwrap(await supabase.rpc('asa_player_materials', { p_mission_id: missionId })) || [];
      return [released, released.length ? unwrap(await files.in('material_id', released.map(item => item.id))) : [], []];
    })();
  return (materials || []).map(material => ({ ...material,
    files: (attachments || []).filter(f => f.material_id === material.id && f.available),
    notes: (notes || []).find(n => n.material_id === material.id),
  })).sort((a,b) => a.sort_order - b.sort_order || a.code.localeCompare(b.code));
}

export async function loadMaterialRecipients(missionId, materialId, player = false) {
  return unwrap(await supabase.rpc(player ? 'asa_player_document_recipients' : 'asa_material_recipient_options', {
    p_mission_id: missionId, p_material_id: materialId,
  })) || [];
}

export async function setMaterialRecipient(missionId, materialId, userId, delivered, player = false) {
  if (player && delivered) {
    unwrap(await supabase.rpc('asa_player_share_document', { p_mission_id: missionId, p_material_id: materialId, p_user_id: userId }));
    return;
  }
  const recipients = supabase.from('asa_material_recipients');
  if (delivered) {
    unwrap(await recipients.upsert({ mission_id: missionId, material_id: materialId, user_id: userId }, {
      onConflict: 'mission_id,material_id,user_id', ignoreDuplicates: true,
    }));
  } else {
    unwrap(await recipients.delete().eq('mission_id', missionId).eq('material_id', materialId).eq('user_id', userId));
  }
}

export async function createMaterialDocument(missionId, title, file, onlyMaster, onProgress) {
  validateMaterialFile(file);
  const id = crypto.randomUUID();
  const material = { id, mission_id: missionId, code: `DOC-${id}`, title: title.trim(), kind: 'document', gm_only: onlyMaster, released: false };
  unwrap(await supabase.from('asa_mission_materials').insert(material));
  try {
    await uploadMaterialFile(missionId, material, file.type === 'application/pdf' ? 'pdf' : 'image', file, onProgress);
    return id;
  } catch (error) {
    await supabase.from('asa_mission_materials').delete().eq('id', id).eq('mission_id', missionId);
    throw error;
  }
}

export async function uploadMaterialFile(missionId, material, key, file, onProgress = () => {}) {
  validateMaterialFile(file);
  const old = unwrap(await supabase.from('asa_mission_material_files').select('*').eq('mission_id',missionId).eq('material_id',material.id).eq('file_key',key).maybeSingle());
  const id = old?.id || crypto.randomUUID(), version = crypto.randomUUID();
  const count = Math.ceil(file.size / CHUNK_SIZE);
  const parts = Array.from({ length: count }, (_, i) => `${missionId}/${id}/${version}/${i}`);
  const row = { id, mission_id: missionId, material_id: material.id, file_key: key, file_name: file.name, mime_type: file.type, parts, total_size: file.size, available: false };
  unwrap(await supabase.from('asa_mission_material_files').upsert(row));
  const uploaded = [];
  try {
    for (let i = 0; i < count; i++) {
      unwrap(await supabase.storage.from(bucket).upload(parts[i], file.slice(i*CHUNK_SIZE,(i+1)*CHUNK_SIZE,'application/octet-stream'), { contentType: 'application/octet-stream', upsert: false }));
      uploaded.push(parts[i]); onProgress(i+1, count);
    }
    unwrap(await supabase.from('asa_mission_material_files').update({ available:true }).eq('id',id).eq('mission_id',missionId));
  } catch (error) {
    if (uploaded.length) await supabase.storage.from(bucket).remove(uploaded);
    if (old) unwrap(await supabase.from('asa_mission_material_files').upsert(old));
    else unwrap(await supabase.from('asa_mission_material_files').delete().eq('id',id).eq('mission_id',missionId));
    throw error;
  }
  if (old?.parts?.length) await supabase.storage.from(bucket).remove(old.parts);
}

export function validateImport(manifest, files, materials, contentPack) {
  if (manifest.version !== 1 || manifest.content_pack !== contentPack || contentPack !== 'asa_tower_2077' || !Array.isArray(manifest.files)) throw new Error('Este pacote pertence à missão A.S.A. Selecione a missão correta.');
  const byName = new Map(files.map(file => [file.name,file]));
  const seen = new Set();
  return manifest.files.map(entry => {
    const material = materials.find(m => m.code === entry.code), file = byName.get(entry.name);
    const identity = `${entry.code}:${entry.key}`;
    if (!material || !file || !entry.key || seen.has(identity)) throw new Error(`Pacote incompleto ou repetido: ${entry.name}`);
    if (file.size !== entry.size) throw new Error(`Tamanho incorreto: ${entry.name}`);
    seen.add(identity);
    return { material, file, key:entry.key };
  });
}
