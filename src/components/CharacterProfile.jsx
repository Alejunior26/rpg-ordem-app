import { useEffect, useRef, useState } from "react";

const portraitTypes = ["image/png", "image/jpeg", "image/webp", "image/gif", "image/avif"];
const maxUploadBytes = 12 * 1024 * 1024;
const maxPortraitLength = 360_000;
const pngSignature = [137, 80, 78, 71, 13, 10, 26, 10];

export async function prepareTokenImage(file) {
  const pngError = "Escolha um arquivo PNG com fundo transparente de até 12 MB.";
  if (file.type !== "image/png" || file.size < pngSignature.length || file.size > maxUploadBytes) {
    throw new Error(pngError);
  }
  const header = new Uint8Array(await file.slice(0, pngSignature.length).arrayBuffer());
  if (!pngSignature.every((byte, index) => header[index] === byte)) throw new Error(pngError);
  return preparePortrait(file);
}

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

function ProfileImage({ value, name, onChange, token = false }) {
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
      const next = await (token ? prepareTokenImage(file) : preparePortrait(file));
      if (uploadRequest.current === request) onChange(next);
    } catch (failure) {
      if (uploadRequest.current === request) {
        setError(failure.message || "Não foi possível abrir essa imagem. Tente outro arquivo.");
      }
    } finally {
      if (uploadRequest.current === request) setUploading(false);
    }
  }

  return (
    <div className="sheet-profile-portrait">
      <div className="sheet-portrait-frame">
        {value ? <img src={value} alt={`${token ? "Token" : "Retrato"} de ${name}`} />
          : <span>{token ? "Sem imagem de token" : "Sem retrato"}</span>}
      </div>
      <label className="sheet-portrait-upload">
        <span>{uploading ? "Preparando imagem…" : `${value ? "Trocar" : "Enviar"} ${token ? "token" : "foto"}`}</span>
        <input type="file" aria-label={token ? "Imagem do token do personagem" : "Foto do personagem"}
          aria-describedby={token ? "sheet-token-image-hint" : undefined}
          accept={token ? "image/png,.png" : portraitTypes.join(",")} onChange={upload} disabled={uploading} />
      </label>
      {token && <small id="sheet-token-image-hint">Use um PNG com fundo transparente (até 12 MB).</small>}
      {value && <button type="button" disabled={uploading} onClick={() => { setError(""); onChange(""); }}>
        {token ? "Remover token" : "Remover foto"}
      </button>}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

export function CharacterProfile({ name, portrait, tokenImage, description, movement, onPortrait, onTokenImage, onDescription }) {
  return (
    <section className="sheet-character-profile" aria-label="Perfil do personagem">
      <div className="sheet-profile-images">
        <ProfileImage value={portrait} name={name} onChange={onPortrait} />
        <ProfileImage value={tokenImage} name={name} onChange={onTokenImage} token />
      </div>
      <div className="sheet-profile-details">
        <h3>{name}</h3>
        {Number.isFinite(movement) && <p>Deslocamento · {movement} m</p>}
        <label htmlFor="sheet-character-description">Descrição do personagem</label>
        <textarea id="sheet-character-description" value={description} maxLength={4000} onChange={event => onDescription(event.target.value)} />
      </div>
    </section>
  );
}
