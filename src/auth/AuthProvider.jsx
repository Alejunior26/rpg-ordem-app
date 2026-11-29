import { createContext, useContext, useEffect, useRef, useState } from "react";
import { supabase } from "../lib/supabase";
import { readRecoveryLink, redeemRecoveryLink } from "./recovery";

const AuthContext = createContext();
const AUTH_BYPASS_ENABLED = import.meta.env.DEV && process.env.REACT_APP_BYPASS_AUTH === "true";
const DEV_ADMIN_USER = {
  id: "local-dev-admin",
  email: "admin@local.dev",
};
const AUTH_REDIRECT_URL =
  process.env.REACT_APP_AUTH_REDIRECT_URL || window.location.origin;
function authRedirect(action) {
  const url = new URL(AUTH_REDIRECT_URL, window.location.origin);
  url.searchParams.set("auth", action);
  return url.href;
}
const SIGNUP_CONFIRM_REDIRECT = authRedirect("confirmed");
const PASSWORD_RECOVERY_REDIRECT = authRedirect("recovery");

function normalizeRole(value) {
  if (value === "adm") return "admin";
  if (value === "jogador") return "player";
  if (value === "dm" || value === "admin" || value === "player") return value;
  return "player";
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [role, setRole] = useState("player"); // Ja comeca com fallback seguro
  const [loading, setLoading] = useState(true);
  const [recoveryLink] = useState(() => readRecoveryLink(window.location.href));
  const [recovery, setRecovery] = useState(() => ({ status: recoveryLink ? "pending" : "idle" }));
  const recoveryAttempt = useRef(null);

  useEffect(() => {
    if (AUTH_BYPASS_ENABLED) {
      setUser(DEV_ADMIN_USER);
      setRole("admin");
      setLoading(false);
      setRecovery({ status: "idle" });
      console.warn("AUTH BYPASS ativo: login remoto desabilitado em desenvolvimento.");
      return;
    }

    let disposed = false;
    let requestVersion = 0;
    let authEventSeen = false;
    const fetchProfileAndStopLoading = async (currentUser) => {
      const version = ++requestVersion;
      if (!currentUser) {
        setRole("player");
        setLoading(false);
        return;
      }

      try {
        const { data, error } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", currentUser.id)
          .single();

        if (error) {
          console.warn("Aviso ao buscar perfil (pode ignorar):", error.message);
        }

        if (!disposed && version === requestVersion) setRole(normalizeRole(data?.role));
      } catch (err) {
        console.error("Erro inesperado:", err);
      } finally {
        // 🔥 A MÁGICA AQUI: Não importa o que aconteça, o loading é desligado!
        if (!disposed && version === requestVersion) setLoading(false);
      }
    };

    // 1. Pega a sessão inicial assim que abre o app
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (disposed || authEventSeen) return;
      const currentUser = session?.user ?? null;
      setUser((previous) => previous?.id === currentUser?.id ? previous : currentUser);
      fetchProfileAndStopLoading(currentUser);
    }).catch(() => { if (!disposed && !authEventSeen) { setRole("player"); setLoading(false); } });

    // 2. Fica escutando se o cara fez login/logout depois
    const { data: listener } = supabase.auth.onAuthStateChange(
      (event, session) => {
        if (disposed) return;
        authEventSeen = true;
        if (event === "PASSWORD_RECOVERY" && session?.user && !recoveryLink) {
          setRecovery({ status: "ready", userId: session.user.id });
        } else if (event === "SIGNED_OUT" || event === "SIGNED_IN") {
          setRecovery(previous => previous.status === "ready" && previous.userId !== session?.user?.id
            ? { status: "invalid" }
            : previous);
        }
        const currentUser = session?.user ?? null;
        setUser((previous) => previous?.id === currentUser?.id ? previous : currentUser);
        fetchProfileAndStopLoading(currentUser);
      }
    );

    if (recoveryLink) {
      recoveryAttempt.current ??= redeemRecoveryLink(supabase.auth, recoveryLink).catch(() => ({ data: null }));
      recoveryAttempt.current.then(({ data, error }) => {
        if (disposed) return;
        window.history.replaceState(window.history.state, "", window.location.pathname);
        const recoveryUser = !error && data?.session?.user;
        setRecovery(recoveryUser ? { status: "ready", userId: recoveryUser.id } : { status: "invalid" });
      });
    }

    return () => {
      disposed = true;
      requestVersion += 1;
      if (listener?.subscription) {
        listener.subscription.unsubscribe();
      }
    };
  }, [recoveryLink]);

  // 🔐 login
  async function signIn(email, password) {
    if (AUTH_BYPASS_ENABLED) {
      setUser(DEV_ADMIN_USER);
      setRole("admin");
      setLoading(false);
      return { data: { user: DEV_ADMIN_USER }, error: null };
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) setLoading(false);
    return { data, error };
  }

  // 🆕 cadastro
  async function signUp(email, password) {
    if (AUTH_BYPASS_ENABLED) {
      setUser(DEV_ADMIN_USER);
      setRole("admin");
      setLoading(false);
      return { data: { user: DEV_ADMIN_USER, session: null }, error: null };
    }

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: SIGNUP_CONFIRM_REDIRECT,
      },
    });
    // Se não houver sessão imediata (ex.: confirmação por e-mail),
    // evitamos travar a UI em loading.
    if (error || !data?.session) setLoading(false);
    return { data, error };
  }

  // 🚪 logout
  async function signOut() {
    if (AUTH_BYPASS_ENABLED) {
      setUser(DEV_ADMIN_USER);
      setRole("admin");
      setLoading(false);
      return { error: null };
    }

    const { error } = await supabase.auth.signOut();
    if (!error) {
      setUser(null);
      setRole("player");
    }
    setLoading(false);
    return { error };
  }

  // 🔑 recuperação de senha
  async function resetPassword(email) {
    if (AUTH_BYPASS_ENABLED) {
      return {
        error: {
          message:
            "Recuperação de senha indisponível com AUTH BYPASS ativo. Desative REACT_APP_BYPASS_AUTH para usar esse fluxo.",
        },
      };
    }

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: PASSWORD_RECOVERY_REDIRECT,
      });
      return { error };
    } catch (error) {
      return { error };
    }
  }

  async function updatePassword(newPassword) {
    if (AUTH_BYPASS_ENABLED) {
      return {
        error: {
          message:
            "Atualizacao de senha indisponivel com AUTH BYPASS ativo. Desative REACT_APP_BYPASS_AUTH para usar esse fluxo.",
        },
      };
    }

    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (recovery.status !== "ready" || sessionError || sessionData?.session?.user?.id !== recovery.userId) {
        setRecovery({ status: "invalid" });
        return { error: { message: "A sessão de recuperação expirou. Solicite um novo link." } };
      }
      const { data, error } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (!error) {
        setRecovery({ status: "idle" });
      } else if (error.name === "AuthSessionMissingError" || error.code === "session_not_found") {
        setRecovery({ status: "invalid" });
        return { data, error: { message: "A sessão de recuperação expirou. Solicite um novo link." } };
      }
      return { data, error };
    } catch (error) {
      return { data: null, error };
    }
  }

  function dismissPasswordRecovery() {
    setRecovery({ status: "idle" });
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        role,
        loading: loading || recovery.status === "pending",
        passwordRecovery: recovery.status === "ready",
        recoveryFailed: recovery.status === "invalid",
        signIn,
        signUp,
        signOut,
        resetPassword,
        updatePassword,
        dismissPasswordRecovery,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// hook pra usar em qualquer lugar
export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth precisa estar dentro do AuthProvider");
  }

  return context;
}
