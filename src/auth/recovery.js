export function readRecoveryLink(href) {
  const url = new URL(href);
  const fragment = new URLSearchParams(url.hash.slice(1));
  const query = url.searchParams;
  if (query.get("auth") !== "recovery" && query.get("type") !== "recovery" && fragment.get("type") !== "recovery") {
    return null;
  }

  const get = key => fragment.get(key) || query.get(key);
  if (get("error") || get("error_code") || get("error_description")) return { kind: "invalid" };

  const tokenHash = get("token_hash");
  if (tokenHash) return { kind: "otp", tokenHash };
  const code = get("code");
  if (code) return { kind: "code", code };
  const accessToken = get("access_token");
  const refreshToken = get("refresh_token");
  if (accessToken && refreshToken) return { kind: "session", accessToken, refreshToken };
  return { kind: "invalid" };
}

export async function redeemRecoveryLink(auth, link) {
  switch (link.kind) {
    case "otp":
      return auth.verifyOtp({ token_hash: link.tokenHash, type: "recovery" });
    case "code":
      return auth.exchangeCodeForSession(link.code);
    case "session":
      return auth.setSession({ access_token: link.accessToken, refresh_token: link.refreshToken });
    default:
      return { data: null };
  }
}
