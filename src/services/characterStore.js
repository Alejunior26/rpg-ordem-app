export function createCharacterSaveQueue({ save, storage, ownerId, onStatus = () => {}, onSaved = () => {} }) {
  const revisions = new Map();
  const pending = new Map();
  const confirmed = new Map();
  let running = null;
  const conflicts = new Set();
  const reportConflict = () => onStatus({
    state: 'conflict',
    message: 'Uma ficha mudou no servidor ou saiu da sua conta. Você pode abrir outra ficha ou arquivar a cópia local para recarregar.',
  });
  const key = (id) => `asa-pending-v1:${ownerId}:${id}`;
  const stash = (id, job) => {
    try { storage?.setItem(key(id), JSON.stringify({ ownerId, ...job })); }
    catch { onStatus({ state: 'error', message: 'Não foi possível guardar a cópia local. Mantenha esta página aberta.' }); }
  };
  return {
    seed(id, revision, snapshot) {
      if (!pending.has(id)) revisions.set(id, revision);
      confirmed.set(id, JSON.stringify(snapshot));
      try {
        const cached = JSON.parse(storage?.getItem(key(id)) || 'null');
        if (cached?.ownerId === ownerId && cached.snapshot) {
          pending.set(id, cached);
          // Never silently overwrite a newer server revision after a reload.
          if (cached.revision !== revision) {
            conflicts.add(id);
            reportConflict();
            return snapshot;
          }
          if (!conflicts.size) onStatus({ state: 'pending', message: 'Alterações locais recuperadas; aguardando sincronização.' });
          return cached.snapshot;
        }
      } catch { onStatus({ state: 'error', message: 'Não foi possível ler a cópia local.' }); }
      return snapshot;
    },
    enqueue(id, snapshot) {
      if (conflicts.has(id)) return;
      const serialized = JSON.stringify(snapshot);
      if (confirmed.get(id) === serialized && !pending.has(id)) return;
      const job = { revision: revisions.get(id), snapshot };
      pending.set(id, job);
      stash(id, job);
      if (!conflicts.size) onStatus({ state: 'pending', message: 'Alterações pendentes.' });
    },
    async flush(characterId) {
      while (running) {
        const settled = await running;
        if (characterId === undefined) return settled && pending.size === 0;
      }
      if (conflicts.has(characterId)) return false;
      const nextJob = () => characterId === undefined
        ? [...pending].find(([id]) => !conflicts.has(id))
        : pending.has(characterId) ? [characterId, pending.get(characterId)] : undefined;
      if (!nextJob()) return characterId !== undefined || conflicts.size === 0;
      running = (async () => {
        let entry;
        while ((entry = nextJob())) {
          const [id, job] = entry;
          if (!conflicts.size) onStatus({ state: 'saving', message: 'Salvando ficha…' });
          try {
            const result = await save(id, revisions.get(id), job.snapshot);
            revisions.set(id, result.revision);
            confirmed.set(id, JSON.stringify(job.snapshot));
            onSaved(id, result);
            if (pending.get(id) === job) {
              pending.delete(id);
              try { storage?.removeItem(key(id)); } catch { /* server save succeeded */ }
            } else {
              const next = pending.get(id);
              next.revision = result.revision;
              stash(id, next);
            }
          } catch (error) {
            if (error.code === '40001' || (error.code === '42501' && error.message === 'character not owned by current user')) {
              conflicts.add(id);
            }
            if (conflicts.size) reportConflict();
            else onStatus({ state: 'error', message: 'Falha ao salvar. Sua cópia local foi preservada. Tente novamente.' });
            return false;
          }
        }
        if (conflicts.size) reportConflict();
        else onStatus({ state: pending.size ? 'pending' : 'saved', message: pending.size ? 'Alterações pendentes.' : 'Ficha salva.' });
        return characterId !== undefined || conflicts.size === 0;
      })();
      try { return await running; } finally { running = null; }
    },
    async transact(id, operation, rebase) {
      while (running || pending.has(id)) {
        if (!(await this.flush(id))) return null;
      }
      if (conflicts.has(id)) return null;

      const task = (async () => {
        const result = await operation(revisions.get(id));
        revisions.set(id, result.revision);
        confirmed.set(id, JSON.stringify(result.sheet_json));
        const next = pending.get(id);
        if (next) {
          next.revision = result.revision;
          next.snapshot = rebase(next.snapshot);
          stash(id, next);
        }
        return result;
      })();
      running = task.then(() => true, () => false);
      try {
        return await task;
      } catch (error) {
        if (error?.code === "40001" && error.message?.startsWith("sheet conflict")) {
          conflicts.add(id);
          reportConflict();
        }
        throw error;
      } finally {
        running = null;
        if (pending.size) void this.flush();
      }
    },
    hasPending() { return pending.size > 0; },
    isSyncing(id) { return Boolean(running || pending.has(id)); },
    revisionFor(id) { return revisions.get(id); },
    exportPending() { return Object.fromEntries(pending); },
    archivePending() {
      // Keep an exportable copy before choosing the server version after a conflict.
      const archiveKey = `asa-conflicts-v1:${ownerId}`;
      const previous = JSON.parse(storage?.getItem(archiveKey) || '[]');
      if (!storage || !conflicts.size) return;
      const drafts = Object.fromEntries([...pending].filter(([id]) => conflicts.has(id)));
      storage.setItem(archiveKey, JSON.stringify([...previous, { at: new Date().toISOString(), drafts }]));
      for (const id of Object.keys(drafts)) {
        storage.removeItem(key(id));
        pending.delete(id);
        conflicts.delete(id);
      }
    },
  };
}
