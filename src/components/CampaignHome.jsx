import { useEffect, useState } from "react";
import CampaignIntroductions from "./CampaignIntroductions";
import CampaignCoverEditor, { campaignCoverImage } from "./CampaignCoverEditor";
import { supabase } from "../lib/supabase";
import "./CampaignHome.css";

export default function CampaignHome({
  section, setSection, campaigns, characters, sheets, activeCampaign, ready, error, sync,
  isAdmin, canManage, ownedCount, campaignLimit, onSelectCampaign, onOpenCharacter, onCreateCharacter, onCreateCampaign,
  onManage, onMasterTable, onDelete, onDeleteCampaign, onRefresh, onSignOut, administration, onCloseAdministration, children,
  canSwitchCampaignView, playerView, onSwitchCampaignView,
}) {
  const [query, setQuery] = useState("");
  const [covers, setCovers] = useState({});
  const [coverLoading, setCoverLoading] = useState(false);
  const campaignView = section === "campaigns";
  const campaign = campaignView ? activeCampaign : null;
  const coverCampaignIds = campaignView && ready ? campaigns.map(item => item.id).sort().join(",") : "";
  const activeCover = covers[campaign?.id];
  useEffect(() => {
    if (!coverCampaignIds) {
      setCoverLoading(false);
      return;
    }
    let active = true;
    setCoverLoading(true);
    async function loadCovers() {
      try {
        const { data, error: loadError } = await supabase.from("asa_campaign_covers")
          .select("mission_id,image").in("mission_id", coverCampaignIds.split(","));
        if (active && !loadError) setCovers(Object.fromEntries((data || [])
          .map(row => [row.mission_id, campaignCoverImage(row.image)])));
      } finally {
        if (active) setCoverLoading(false);
      }
    }
    void loadCovers().catch(() => {});
    return () => { active = false; };
  }, [coverCampaignIds]);
  const atLimit = ownedCount >= campaignLimit;
  const characterRows = campaign
    ? characters.filter(character => !character.missionId || character.missionId === campaign.id)
    : characters.filter(character => character.nome.toLocaleLowerCase("pt-BR").includes(query.trim().toLocaleLowerCase("pt-BR")));

  function characterCard(character) {
    const sheet = sheets[character.id];
    const portrait = /^data:image\/(?:png|webp);base64,[A-Za-z0-9+/=]+$/.test(sheet?.portrait || "") ? sheet.portrait : "";
    const linked = campaigns.find(item => item.id === character.missionId);
    return <article className="asa-home-character" key={character.id}>
      <div className="asa-home-portrait" aria-hidden="true">
        {portrait ? <img src={portrait} alt="" loading="lazy" /> : character.nome.slice(0, 2).toLocaleUpperCase("pt-BR")}
      </div>
      <div className="asa-home-character-info">
        <h2>{character.nome}</h2>
        <p>{sheet?.classe || "Ficha em criação"}{sheet?.nex ? ` · NEX ${sheet.nex}%` : ""}</p>
        <p>{linked?.name || "Sem campanha"}</p>
        <div className="asa-home-card-actions">
          <button type="button" className="asa-home-primary" onClick={() => onOpenCharacter(character, campaign?.id)}>
            {campaign && !character.missionId ? "Vincular e abrir" : "Abrir ficha"}
          </button>
          {characters.length > 1 && <button type="button" onClick={() => onDelete(character)} aria-label={`Excluir ${character.nome}`}>Excluir</button>}
        </div>
      </div>
    </article>;
  }

  return <div className="asa-home">
    <header className="asa-home-header">
      <a href="#menu" className="asa-home-brand" onClick={event => { event.preventDefault(); setSection("characters"); }}>
        <span aria-hidden="true" className="asa-home-mark">◈</span> A.S.A.
      </a>
      <nav aria-label="Menu principal">
        <button type="button" aria-current={!administration && !campaignView ? "page" : undefined} onClick={() => setSection("characters")}>Personagens</button>
        <button type="button" aria-current={!administration && campaignView ? "page" : undefined}
          onClick={() => { onSelectCampaign(""); setSection("campaigns"); }}>Campanhas</button>
      </nav>
      <button type="button" onClick={onSignOut}>Sair</button>
    </header>
    <main className="asa-home-content" id="menu">
      {sync}
      {children}
      {error && <p role="alert">{error}</p>}
      {administration ? <>
        <button type="button" className="asa-home-back" onClick={onCloseAdministration}>← Voltar ao menu</button>
        {administration}
      </> : <>
      {campaign && <button type="button" className="asa-home-back" onClick={() => onSelectCampaign("")}>← Campanhas</button>}
      <div className={activeCover ? "asa-home-title asa-home-with-cover" : "asa-home-title"}>
        {activeCover && <img className="asa-home-cover" src={activeCover} alt="" />}
        <div>
          <h1>{campaign?.name || (campaignView ? "Campanhas" : "Personagens")}</h1>
          {campaign && <p>{canManage ? "Mestre" : "Jogador"}{campaign.description ? ` · ${campaign.description}` : ""}</p>}
          {campaignView && !campaign && ready && <p>{ownedCount} de {campaignLimit} campanhas criadas por você</p>}
        </div>
        <div className="asa-home-title-actions">
          {campaign && canSwitchCampaignView && <button type="button" onClick={onSwitchCampaignView}>
            {playerView ? "Mostrar opções de mestre" : "Ver como jogador"}
          </button>}
          {campaign && canManage && <button type="button" className="asa-home-primary" onClick={onMasterTable}>Abrir mesa como mestre</button>}
          {campaignView && !campaign && <button type="button" className="asa-home-primary" disabled={!ready || atLimit} onClick={onCreateCampaign}>Nova campanha</button>}
          {!campaignView && <button type="button" className="asa-home-primary" disabled={!ready} onClick={onCreateCharacter}>Novo personagem</button>}
          {((campaign && canManage) || (!campaignView && isAdmin)) &&
            <button type="button" onClick={onManage}>{campaign ? "Gerenciar campanha" : "Administração"}</button>}
          {campaign?.owned && canManage && <button type="button" className="asa-home-danger" disabled={!ready} onClick={() => onDeleteCampaign(campaign)}>Excluir campanha</button>}
        </div>
      </div>
      {campaign && canManage && <CampaignCoverEditor key={campaign.id} missionId={campaign.id}
        cover={activeCover} loading={coverLoading} onChange={(id, image) => setCovers(previous => ({ ...previous, [id]: image }))} />}
      {campaignView && !campaign && ready && atLimit &&
        <p className="asa-home-empty">Exclua uma campanha criada por você para abrir espaço.</p>}
      {!ready && <button type="button" onClick={onRefresh}>Recarregar listas</button>}
      {ready && (campaignView && !campaign ? (
        campaigns.length > 0 ? <div className="asa-home-grid asa-home-campaign-grid">
          {campaigns.map(item => <article key={item.id} className={covers[item.id] ? "asa-home-campaign asa-home-with-cover" : "asa-home-campaign"} data-pack={item.content_pack}>
            {covers[item.id] && <img className="asa-home-cover" src={covers[item.id]} alt="" loading="lazy" />}
            <div>
              <p>{item.manager ? "Mestre" : "Jogador"}</p>
              <h2>{item.name}</h2>
              {item.description && <p>{item.description}</p>}
            </div>
            <button type="button" className="asa-home-primary" onClick={() => onSelectCampaign(item.id)} aria-label={`Acessar ${item.name}`}>Acessar</button>
          </article>)}
        </div> : <p className="asa-home-empty">Você ainda não participa de nenhuma campanha.</p>
      ) : (
        <>
          {campaign && !canManage && <CampaignIntroductions key={campaign.id} missionId={campaign.id} />}
          {!campaign && characters.length > 0 && <label className="asa-home-search">
            <span>Buscar personagem</span>
            <input type="search" value={query} placeholder="Nome do personagem" onChange={event => setQuery(event.target.value)} />
          </label>}
          {characterRows.length > 0 ? <div className="asa-home-grid">{characterRows.map(characterCard)}</div>
            : <p className="asa-home-empty">{campaign ? "Nenhuma ficha disponível para esta campanha." : query ? "Nenhum personagem com esse nome." : "Você ainda não tem personagens."}</p>}
        </>
      ))}
      </>}
    </main>
  </div>;
}
