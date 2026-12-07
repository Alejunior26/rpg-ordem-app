import { useEffect, useRef, useState } from "react";

const portraitTypes = ["image/png", "image/jpeg", "image/webp", "image/gif", "image/avif"];
const maxUploadBytes = 12 * 1024 * 1024;
const maxPortraitLength = 360_000;

export async function preparePortrait(file, { sizes = [768, 512, 320, 240], maxLength = maxPortraitLength } = {}) {
  if (!portraitTypes.includes(file.type) || !file.size || file.size > maxUploadBytes) {
    throw new Error("Escolha uma imagem PNG, JPEG, WebP, GIF ou AVIF de até 12 MB.");
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    for (const limit of sizes) {
      const scale = Math.min(1, limit / Math.max(image.naturalWidth, image.naturalHeight));
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const portrait = canvas.toDataURL("image/webp", 0.84);
      if (portrait.length <= maxLength) return portrait;
    }
    throw new Error();
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function CharacterProfile({ name, portrait, description, onPortrait, onDescription }) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const uploadRequest = useRef(null);
  useEffect(() => () => { uploadRequest.current = null; }, []);

  async function upload(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const request = Symbol();
    uploadRequest.current = request;
    setUploading(true);
    setError("");
    try {
      const next = await preparePortrait(file);
      if (uploadRequest.current === request) onPortrait(next);
    } catch (failure) {
      if (uploadRequest.current === request) {
        setError(failure.message || "Não foi possível abrir essa imagem. Tente outro arquivo.");
      }
    } finally {
      if (uploadRequest.current === request) setUploading(false);
    }
  }

  return (
    <section className="sheet-character-profile" aria-label="Perfil do personagem">
      <div className="sheet-profile-portrait">
        <div className="sheet-portrait-frame">
          {portrait ? <img src={portrait} alt={`Retrato de ${name}`} /> : <span>Sem retrato</span>}
        </div>
        <label className="sheet-portrait-upload">
          <span>{uploading ? "Preparando foto…" : portrait ? "Trocar foto" : "Enviar foto"}</span>
          <input type="file" aria-label="Foto do personagem" accept={portraitTypes.join(",")} onChange={upload} disabled={uploading} />
        </label>
        {portrait && <button type="button" disabled={uploading} onClick={() => { setError(""); onPortrait(""); }}>Remover foto</button>}
        {error && <p role="alert">{error}</p>}
      </div>
      <div className="sheet-profile-details">
        <h3>{name}</h3>
        <label htmlFor="sheet-character-description">Descrição do personagem</label>
        <textarea id="sheet-character-description" value={description} maxLength={4000} onChange={event => onDescription(event.target.value)} />
      </div>
    </section>
  );
}
