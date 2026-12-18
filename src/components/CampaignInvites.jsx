import React, { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

const newCharacter = "new";

export function CampaignInvites({ missionId }) {
  const [invites, setInvites] = useState([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function manage(action, token = null) {
    setBusy(true);
    setMessage("");
    try {
      const { data, error } = await supabase.rpc("asa_manage_campaign_invites", {
        p_mission_id: missionId,
        p_action: action,
        p_token: token,
      });
      if (error) throw error;
      setInvites(data ?? []);
    } catch {
      setMessage("Não foi possível atualizar os convites. Tente novamente.");
    } finally {
      setBusy(false);
    }
  }

  async function copy(link) {
    try {
      await navigator.clipboard.writeText(link);
      setMessage("Link copiado.");
    } catch {
      setMessage("Selecione o link no campo para copiá-lo.");
    }
  }

  return <details className="master-content campaign-invites" onToggle={event => {
    if (event.currentTarget.open) void manage("list");
  }}>
    <summary>Convidar jogador</summary>
    <p>O convite vale por 24 horas e aceita uma ficha de uma conta.</p>
    <button type="button" className="master-button" disabled={busy} onClick={() => void manage("create")}>
      Gerar link
    </button>
    {message && <p role="status">{message}</p>}
    {invites.map(invite => {
      const url = new URL(window.location.pathname, window.location.origin);
      url.searchParams.set("convite", invite.token);
      return <div className="campaign-invite-row" key={invite.token}>
        <label>Link de convite <input readOnly value={url.href} onFocus={event => event.currentTarget.select()} /></label>
        <small> Expira em {new Date(invite.expires_at).toLocaleString("pt-BR")}</small>
        <button type="button" className="master-button" onClick={() => void copy(url.href)}>Copiar link</button>
        <button type="button" className="master-button" disabled={busy}
          onClick={() => void manage("revoke", invite.token)}>Revogar</button>
      </div>;
    })}
  </details>;
}

export function RedeemCampaignInvite({ token, characters, ready, createCharacter, beforeRedeem, onJoined, onClose }) {
  const [invite, setInvite] = useState(undefined);
  const [choice, setChoice] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [request, setRequest] = useState(0);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const { data, error } = await supabase.rpc("asa_campaign_invite_info", { p_token: token });
        if (error) throw error;
        if (active) setInvite(data?.[0] ?? null);
      } catch {
        if (active) setInvite(false);
      }
    }
    void load();
    return () => { active = false; };
  }, [token, request]);

  const eligible = characters.filter(character => !character.missionId || character.missionId === invite?.mission_id);
  const selected = invite?.character_id || choice;

  async function submit(event) {
    event.preventDefault();
    if (busy || !invite || !selected || !ready) return;
    setBusy(true);
    setMessage("");
    try {
      if (!(await beforeRedeem())) {
        setMessage("Aguarde a sincronização das fichas e tente novamente.");
        return;
      }
      let characterId = selected;
      if (selected === newCharacter) {
        const created = await createCharacter(name);
        if (!created) {
          setMessage("Não foi possível criar a ficha. Tente novamente.");
          return;
        }
        characterId = created.id;
        setChoice(characterId);
      }
      const { data, error } = await supabase.rpc("asa_redeem_campaign_invite", {
        p_token: token,
        p_character_id: characterId,
      });
      if (error || !data) {
        setMessage(error?.code === "P0002"
          ? "Este convite expirou, foi revogado ou já foi usado."
          : "Não foi possível vincular a ficha. Confira se ela está disponível e tente novamente.");
        return;
      }
      await onJoined(data);
    } catch {
      setMessage("Não foi possível concluir a entrada. Tente novamente.");
    } finally {
      setBusy(false);
    }
  }

  return <main className="master-workspace" aria-label="Convite de campanha">
    <section className="master-content campaign-invites">
      <h1>{invite ? `Entrar em ${invite.mission_name}` : "Convite de campanha"}</h1>
      {invite === undefined && <p role="status">Conferindo convite…</p>}
      {invite === null && <p role="alert">Este convite expirou, foi revogado ou já foi usado.</p>}
      {invite === false && <>
        <p role="alert">Não foi possível carregar o convite.</p>
        <button type="button" className="master-button" onClick={() => { setInvite(undefined); setRequest(value => value + 1); }}>
          Tentar novamente
        </button>
      </>}
      {invite && !ready && <p role="status">Carregando suas fichas…</p>}
      {invite && ready && <form onSubmit={submit}>
        {invite.character_id ? <p>Este convite já vinculou sua ficha.</p> : <>
          <label>Personagem <select value={choice} disabled={busy} onChange={event => setChoice(event.target.value)}>
            <option value="">Escolher ficha</option>
            {eligible.map(character => <option key={character.id} value={character.id}>{character.nome}</option>)}
            <option value={newCharacter}>Criar personagem</option>
          </select></label>
          {choice === newCharacter && <label>Nome do personagem <input required maxLength={100}
            value={name} disabled={busy} onChange={event => setName(event.target.value)} /></label>}
        </>}
        <button type="submit" className="master-button" disabled={busy || !selected || (selected === newCharacter && !name.trim())}>
          {invite.character_id ? "Ir para a campanha" : "Vincular ficha e entrar"}
        </button>
      </form>}
      {message && <p role="alert">{message}</p>}
      <button type="button" className="master-button" disabled={busy} onClick={onClose}>Voltar ao site</button>
    </section>
  </main>;
}
