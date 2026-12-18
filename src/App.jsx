import React, { lazy, Suspense, useEffect, useState } from "react";
import { useAuth } from "./auth/AuthProvider";
import LoginPage from "./LoginPage";
import PasswordResetPage from "./PasswordResetPage";
import { readRecoveryLink } from "./auth/recovery";
import { colors } from "./data/theme";
const inviteKey = "asa:campaign-invite";
const AppContent = lazy(() => import("./CharacterApp"));

export default function App() {
  const { user, loading, passwordRecovery, recoveryFailed, dismissPasswordRecovery } = useAuth();
  const [authFeedback, setAuthFeedback] = useState(null);
  const [invite, setInvite] = useState(() => {
    const candidate = new URLSearchParams(window.location.search).get("convite") ?? sessionStorage.getItem(inviteKey);
    return /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(candidate ?? "") ? candidate : "";
  });

  useEffect(() => {
    if (!invite) return;
    sessionStorage.setItem(inviteKey, invite);
    const url = new URL(window.location.href);
    if (url.searchParams.has("convite")) {
      url.searchParams.delete("convite");
      window.history.replaceState(window.history.state, "", url);
    }
  }, [invite]);

  function closeInvite() {
    sessionStorage.removeItem(inviteKey);
    setInvite("");
  }

  useEffect(() => {
    if (readRecoveryLink(window.location.href)) return;
    const searchParams = new URLSearchParams(window.location.search);
    const hashRaw = window.location.hash.startsWith("#")
      ? window.location.hash.slice(1)
      : window.location.hash;
    const hashParams = new URLSearchParams(hashRaw);

    const authParam = searchParams.get("auth");
    const errorDescription =
      searchParams.get("error_description") ||
      hashParams.get("error_description") ||
      searchParams.get("error") ||
      hashParams.get("error");
    const hashType = hashParams.get("type");
    const hasSessionToken =
      Boolean(hashParams.get("access_token")) ||
      Boolean(hashParams.get("refresh_token"));

    let feedback = null;

    if (errorDescription) {
      feedback = {
        type: "error",
        title: "Falha na confirmação",
        text: errorDescription.replace(/\+/g, " "),
      };
    } else if (authParam === "confirmed" || (hashType === "signup" && hasSessionToken)) {
      feedback = {
        type: "success",
        title: "E-mail confirmado",
        text: "Sua conta foi confirmada com sucesso. Você já pode entrar no sistema.",
      };
    }

    if (feedback) {
      setAuthFeedback(feedback);
    }
    if (feedback) {
      const cleanUrl = `${window.location.origin}${window.location.pathname}`;
      window.history.replaceState({}, document.title, cleanUrl);
    }
  }, []);

  if (loading)
    return (
      <div
        style={{
          color: colors.brand,
          padding: "40px",
          textAlign: "center",
          fontFamily: "monospace",
        }}
      >
        Conectando ao terminal A.S.A...
      </div>
    );

  if (passwordRecovery) return <PasswordResetPage />;

  const feedback = recoveryFailed ? {
    type: "error",
    title: "Link de recuperação inválido ou expirado",
    text: "Volte e use “Esqueci minha senha” para pedir um novo link. Abra o e-mail mais recente para continuar.",
  } : authFeedback;

  if (feedback) {
    const accent =
      feedback.type === "error"
        ? "#ff4d4f"
        : feedback.type === "info"
        ? "#ffd166"
        : colors.brand;

    return (
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "24px",
          background: colors.background,
          color: colors.text,
        }}
      >
        <div
          style={{
            width: "min(560px, 95vw)",
            border: `1px solid ${accent}66`,
            boxShadow: "0 0 24px rgba(0,0,0,0.45)",
            borderRadius: "14px",
            background: "rgba(17, 17, 21, 0.96)",
            padding: "20px",
            fontFamily: "monospace",
          }}
        >
          <h2 style={{ margin: "0 0 10px", color: accent }}>{feedback.title}</h2>
          <p role={recoveryFailed ? "alert" : undefined} style={{ margin: "0 0 16px", lineHeight: 1.55 }}>{feedback.text}</p>
          <button
            type="button"
            onClick={recoveryFailed ? dismissPasswordRecovery : () => setAuthFeedback(null)}
            style={{
              border: `1px solid ${accent}66`,
              background: "transparent",
              color: "#fff",
              borderRadius: "10px",
              padding: "10px 14px",
              cursor: "pointer",
              fontFamily: "inherit",
            }}
          >
            {recoveryFailed ? "Voltar" : "Continuar"}
          </button>
        </div>
      </div>
    );
  }

  if (!user) return <LoginPage />;

  return <Suspense fallback={<p role="status">Carregando sua campanha…</p>}><AppContent key={user.id} campaignInvite={invite} onCloseCampaignInvite={closeInvite} /></Suspense>;
}














