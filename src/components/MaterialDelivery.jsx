import React, { useEffect, useState } from 'react';
import { loadMaterialRecipients, setMaterialRecipient } from '../services/missionLibrary';

export default function MaterialDelivery({ missionId, material, disabled, player = false }) {
  const [open, setOpen] = useState(false);
  const [players, setPlayers] = useState(null);
  const [selected, setSelected] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!open) return;
    let active = true;
    setPlayers(null);
    setError('');
    setNotice('');
    loadMaterialRecipients(missionId, material.id, ...(player ? [true] : [])).then(rows => {
      if (active) setPlayers(rows);
    }).catch(() => {
      if (active) setError('Não foi possível carregar os jogadores. Feche e reabra a entrega para tentar de novo.');
    });
    return () => { active = false; };
  }, [open, missionId, material.id, player]);

  async function deliver(recipient, delivered) {
    setPending(true);
    setError('');
    setNotice('');
    try {
      await setMaterialRecipient(missionId, material.id, recipient.user_id, delivered, ...(player ? [true] : []));
      setPlayers(previous => previous.map(row => row.user_id === recipient.user_id ? { ...row, delivered } : row));
      setSelected('');
      setNotice(delivered ? `Documento entregue a ${recipient.label}.` : `Entrega individual recolhida de ${recipient.label}.`);
    } catch {
      setError('Não foi possível salvar a entrega. Confira a conexão e tente novamente.');
    } finally {
      setPending(false);
    }
  }

  const available = players?.filter(player => !player.delivered) || [];
  const delivered = players?.filter(player => player.delivered) || [];
  const recipient = available.find(player => player.user_id === selected);
  const locked = disabled || pending;
  return <div className="ml-delivery">
    <button type="button" disabled={locked} aria-expanded={open} onClick={() => setOpen(!open)}>
      {open ? 'Fechar entrega individual' : player ? 'Compartilhar com um jogador' : 'Entregar a um jogador'}
    </button>
    {open && <div className="ml-delivery-options">
      {!player && material.released && <p>Este documento já está disponível para todos. As entregas individuais continuam valendo se você recolher a entrega geral.</p>}
      {!players && !error && <p role="status">Carregando jogadores…</p>}
      {players?.length === 0 && <p>Nenhum outro jogador disponível nesta campanha.</p>}
      {player && !!players?.length && !available.length && <p>Os jogadores disponíveis já receberam este documento.</p>}
      {!!available.length && <form onSubmit={event => { event.preventDefault(); if (recipient) void deliver(recipient, true); }}>
        <label>Jogador da campanha
          <select disabled={locked} value={recipient ? selected : ''} onChange={event => setSelected(event.target.value)}>
            <option value="">Selecione um jogador</option>
            {available.map(player => <option key={player.user_id} value={player.user_id}>{player.label}</option>)}
          </select>
        </label>
        <button type="submit" disabled={locked || !recipient}>Entregar documento</button>
      </form>}
      {!player && !!delivered.length && <ul aria-label="Entregas individuais">
        {delivered.map(player => <li key={player.user_id}><span>{player.label}</span>
          <button type="button" disabled={locked} aria-label={`Recolher de ${player.label}`} onClick={() => void deliver(player, false)}>Recolher</button>
        </li>)}
      </ul>}
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert">{error}</p>}
    </div>}
  </div>;
}
