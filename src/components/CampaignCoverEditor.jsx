import { useRef, useState } from "react";
import { supabase } from "../lib/supabase";
import { preparePortrait } from "./CharacterProfile";

const coverTypes = ["image/png", "image/jpeg", "image/webp"];

export function campaignCoverImage(image) {
  return typeof image === "string" && image.length <= 120_000 &&
    /^data:image\/(?:webp|png);base64,[A-Za-z0-9+/=]+$/.test(image) ? image : "";
}

export default function CampaignCoverEditor({ missionId, cover, loading, onChange }) {
  const working = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save(file) {
    if (working.current || loading) return;
    working.current = true;
    setBusy(true);
    setError("");
    try {
      if (file && (!coverTypes.includes(file.type) || !file.size || file.size > 12 * 1024 * 1024)) {
        setError("Escolha uma imagem PNG, JPEG ou WebP de até 12 MB.");
        return;
      }
      let image = "";
      if (file) {
        try {
          image = await preparePortrait(file, { sizes: [960, 720, 540, 360], maxLength: 120_000 });
          if (!campaignCoverImage(image)) throw new Error();
        } catch {
          setError("Não foi possível preparar a imagem. Tente outro arquivo.");
          return;
        }
      }
      const covers = supabase.from("asa_campaign_covers");
      const { data, error: saveError } = image
        ? await covers.upsert({ mission_id: missionId, image }, { onConflict: "mission_id" }).select("mission_id").single()
        : await covers.delete().eq("mission_id", missionId).select("mission_id").maybeSingle();
      if (saveError || !data) throw saveError || new Error();
      onChange(missionId, image);
    } catch {
      setError("Não foi possível salvar a capa da campanha. Confira a conexão e tente novamente.");
    } finally {
      working.current = false;
      setBusy(false);
    }
  }

  return <div className="asa-home-cover-editor">
    <details>
      <summary>{cover ? "Trocar capa da campanha" : "Adicionar capa da campanha"}</summary>
      <label>Imagem da capa
        <input type="file" accept={coverTypes.join(",")} disabled={busy || loading} onChange={event => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) void save(file);
        }} />
      </label>
      <small>PNG, JPEG ou WebP de até 12 MB. O cartão usa um recorte horizontal.</small>
      {cover && <button type="button" disabled={busy || loading} onClick={() => void save(null)}>Remover capa personalizada</button>}
      {(busy || loading) && <p role="status">{busy ? "Salvando capa…" : "Carregando capa…"}</p>}
      {error && <p role="alert">{error}</p>}
    </details>
  </div>;
}
