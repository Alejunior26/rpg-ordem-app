import React, { useState } from 'react';
import { combatHasEnded, participantToken, tabletopCombatView } from '../domain/tabletopCombat';

export function SessionSheet({ renderPanel, locked = false }) {
  const [actionTab, setActionTab] = useState('status');
  return <section className="vt-session" aria-label="Ficha de sessão">
    <label>Área de ação
      <select value={actionTab} onChange={event => setActionTab(event.target.value)}>
        <option value="status">Recursos e atributos</option>
        <option value="armas">Ataques e armas</option>
        <option value="pericias">Perícias</option>
        <option value="classe">Habilidades e poderes</option>
        <option value="rituais">Rituais</option>
        <option value="inventario">Inventário e armas</option>
      </select>
    </label>
    <fieldset disabled={locked} className="vt-action-content">
      {renderPanel(actionTab)}
    </fieldset>
  </section>;
}

export default function TabletopCombatPanel({ combat, manager, preview, userId, character,
  scene, tokens, onFocusToken, onJoinCombat, onFinishOwnTurn, onFinishCurrentTurn,
  onAdvanceRound, onEndCombat, renderCharacterPanel, renderCombatDirection, onExitPreview, healthStatus,
  combatTurnsEnabled = true, turnEffortControls }) {

  const [expanded, setExpanded] = useState(false);
  const privileged = manager && !preview;
  const state = combat.state;
  const view = tabletopCombatView(state, combat.logs, privileged);
  const done = state?.turn_done_by || [];
  const joined = Boolean(character?.id && view.participants.some(p => p.userId === userId &&
    (p.characterId ? p.characterId === character.id : !character.name || p.nome === character.name)));
  const ownTurn = joined && view.currentId === userId && !done.includes(userId);
  const locked = combat.busy || combat.logBusy || !state || preview;
  const canAdvance = state?.turn_order?.length > 0 && state.turn_order.every((id) => done.includes(id));
  const ended = combatHasEnded(state);
  const hasCombat = Boolean(state?.participants?.length || state?.turn_order?.length);
  return <section className="vt-card vt-combat">
    <h3>{combatTurnsEnabled ? ended ? 'Combate encerrado' : `Combate · Rodada ${state?.rodada || '—'}` : 'Combate por voz'}</h3>
    <div className="vt-combat-grid">
    <div className="vt-combat-overview">
    <p className="vt-combat-mode">{preview ? 'Prévia dos jogadores' : privileged ? 'Visão do mestre' : 'Visão do jogador'}</p>
    {!preview && character?.id && healthStatus && <p className="sheet-vital-status" role="status">{healthStatus}</p>}
    {preview && manager && onExitPreview && <button type="button" onClick={onExitPreview}>Voltar à visão do mestre</button>}
    {combat.error && <div role="alert" className="vt-alert">{combat.error}<button type="button" onClick={() => combat.refresh()}>Reconectar combate</button></div>}
    {!combatTurnsEnabled ? <p>A iniciativa e os gastos por turno são conduzidos pelo mestre.</p> :
      !state ? <p role="status">{combat.error ? 'Combate indisponível.' : 'Conectando ao combate…'}</p> : <>
      <p className="vt-combat-turn" aria-live="polite">{ended ? 'Aguardando o próximo combate.' :
        `Turno: ${view.current?.nome || (state.turn_order?.length ? 'Aguardando a mesa' : 'Aguardando início da rodada')}${canAdvance ? ' · Rodada concluída' : ''}`}</p>
      {!view.order.length && <p className="vt-muted">Nenhum participante na ordem visível.</p>}
      <ol className="vt-initiative" aria-label="Ordem de iniciativa">
        {view.order.map((p) => {
          const canLocate = privileged || (!preview && p.userId === userId);
          const token = canLocate ? participantToken(p, scene, tokens, privileged) : null;
          return <li key={p.userId} aria-current={p.userId === view.currentId ? 'step' : undefined}>
            {canLocate ? <button type="button" disabled={!token} onClick={() => token && onFocusToken(token)} aria-label={`Localizar ${p.nome} no mapa`}>{p.nome}</button> : <span>{p.nome}</span>}
            <small>{p.initiative != null && <>{p.initiative} · </>}{done.includes(p.userId) ? 'Já agiu' : p.userId === view.currentId ? ownTurn ? 'Sua vez' : 'Em turno' : 'Aguardando'}</small>
          </li>;
        })}
      </ol>
      {preview ? <p className="vt-muted">Prévia dos jogadores · controles desativados</p> : <div className="vt-combat-controls">
        {!joined && character?.id && <button type="button" disabled={locked} onClick={onJoinCombat}>Entrar no combate</button>}
        {joined && <button type="button" disabled={locked || !ownTurn} onClick={onFinishOwnTurn}>{ownTurn ? 'Finalizar meu turno' : done.includes(userId) ? 'Turno já finalizado' : 'Aguardando sua vez'}</button>}
        {privileged && <>
          <button type="button" disabled={locked || !view.currentId || done.includes(view.currentId)} onClick={onFinishCurrentTurn}>Encerrar turno atual (Mestre)</button>
          <button type="button" disabled={locked || !canAdvance} onClick={onAdvanceRound}>Avançar rodada</button>
          <button type="button" disabled={locked || !hasCombat} onClick={onEndCombat}>Encerrar combate</button>
          {!state.turn_order?.length && <p className="vt-muted">Adicione os participantes e digite os totais rolados em Iniciativa.</p>}
        </>}
      </div>}
    </>}
    {combat.busy && <p role="status">Salvando ação…</p>}
    </div>
    <div className="vt-combat-workspace">
    {combatTurnsEnabled && privileged && renderCombatDirection && <details className="vt-combat-direction" open>
      <summary>Direção do combate (Mestre)</summary>
      <fieldset disabled={locked} className="vt-action-content">
        {renderCombatDirection()}
      </fieldset>
    </details>}
    {combatTurnsEnabled && !preview && character?.id && turnEffortControls}
    {!preview && character?.id && renderCharacterPanel && <details className="vt-action-drawer" open={!manager}>
      <summary>Ações e ficha na mesa</summary>
      <SessionSheet key={character.id} renderPanel={renderCharacterPanel} locked={locked} />
    </details>}
    <details className="vt-combat-history" open>
      <summary>Histórico recente</summary>
      {!view.logs.length && <p className="vt-muted">Nenhuma ação pública disponível.</p>}
      <ol aria-label="Histórico de ações" className="vt-history-list">
        {(expanded ? view.logs : view.logs.slice(0, 4)).map((log) => <li key={log.id}>
          <strong>{log.personagem}</strong>{combatTurnsEnabled && <small>Rodada {log.rodada}</small>}<p>{log.acao}</p>
        </li>)}
      </ol>
      <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>{expanded ? 'Recolher histórico' : 'Expandir histórico'}</button>
      {expanded && combat.hasMoreLogs && <button type="button" disabled={combat.historyBusy} onClick={combat.loadMoreLogs}>Carregar ações anteriores</button>}
    </details>
    </div>
    </div>
  </section>;
}
