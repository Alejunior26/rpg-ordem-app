import React, { StrictMode } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import App from "../App";
import { AuthProvider } from "./AuthProvider";

const fake = vi.hoisted(() => ({
  auth: {
    getSession: vi.fn(),
    onAuthStateChange: vi.fn(),
    setSession: vi.fn(),
    verifyOtp: vi.fn(),
    exchangeCodeForSession: vi.fn(),
    updateUser: vi.fn(),
  },
  session: null,
  listener: null,
}));

vi.mock("../CharacterApp", () => ({ default: () => <h1>Campanha</h1> }));
vi.mock("../lib/supabase", () => ({
  supabase: {
    auth: fake.auth,
    from: () => ({ select: () => ({ eq: () => ({ single: async () => ({ data: { role: "player" } }) }) }) }),
  },
}));

const recoverySession = { user: { id: "recovery-user" } };

function rememberRecovery(event, session = recoverySession) {
  fake.session = session;
  fake.listener?.(event, session);
  return { data: { session }, error: null };
}

beforeEach(() => {
  vi.resetAllMocks();
  fake.session = null;
  fake.listener = null;
  fake.auth.getSession.mockImplementation(async () => ({ data: { session: fake.session }, error: null }));
  fake.auth.onAuthStateChange.mockImplementation(callback => {
    fake.listener = callback;
    return { data: { subscription: { unsubscribe: () => { if (fake.listener === callback) fake.listener = null; } } } };
  });
  fake.auth.updateUser.mockResolvedValue({ data: { user: recoverySession.user }, error: null });
  vi.spyOn(window, "alert").mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  window.history.replaceState({}, "", "/");
});

function open(href) {
  window.history.replaceState({}, "", href);
  render(<StrictMode><AuthProvider><App /></AuthProvider></StrictMode>);
}

function submitPassword() {
  fireEvent.change(screen.getByPlaceholderText("nova senha"), { target: { value: "NovaSenha123" } });
  fireEvent.change(screen.getByPlaceholderText("repetir nova senha"), { target: { value: "NovaSenha123" } });
  fireEvent.click(screen.getByRole("button", { name: "ATUALIZAR SENHA" }));
}

it("waits for the recovery session before removing the link credentials and accepting a password", async () => {
  let finishRecovery;
  fake.auth.setSession.mockImplementation(() => new Promise(resolve => {
    finishRecovery = () => resolve(rememberRecovery("SIGNED_IN"));
  }));
  open("/?auth=recovery#access_token=test-access&refresh_token=test-refresh&type=recovery");

  expect(fake.auth.setSession).toHaveBeenCalledExactlyOnceWith({ access_token: "test-access", refresh_token: "test-refresh" });
  expect(window.location.hash).toContain("access_token");
  expect(screen.queryByRole("form", { name: "Atualizar senha" })).toBeNull();
  await act(async () => finishRecovery());

  expect(await screen.findByRole("form", { name: "Atualizar senha" })).toBeTruthy();
  expect(window.location.search + window.location.hash).toBe("");
  submitPassword();
  await waitFor(() => expect(fake.auth.updateUser).toHaveBeenCalledExactlyOnceWith({ password: "NovaSenha123" }));
  expect(await screen.findByRole("heading", { name: "Campanha" })).toBeTruthy();
});

it.each([
  ["/?auth=recovery", null],
  ["/?auth=recovery#error=access_denied&error_code=otp_expired", null],
  ["/?auth=recovery#access_token=expired&refresh_token=invalid", "setSession"],
])("shows recovery guidance instead of using an unrelated session for %s", async (href, operation) => {
  fake.session = { user: { id: "other-user" } };
  fake.auth.setSession.mockResolvedValue({ data: { session: null }, error: new Error("Expired link") });
  open(href);

  expect(await screen.findByRole("heading", { name: "Link de recuperação inválido ou expirado" })).toBeTruthy();
  expect(screen.queryByRole("form", { name: "Atualizar senha" })).toBeNull();
  expect(fake.auth.updateUser).not.toHaveBeenCalled();
  expect(fake.auth.setSession).toHaveBeenCalledTimes(operation ? 1 : 0);
  expect(window.location.search + window.location.hash).toBe("");
});

it.each([
  ["/?token_hash=demo&type=recovery", "verifyOtp", { token_hash: "demo", type: "recovery" }, "PASSWORD_RECOVERY"],
  ["/?auth=recovery&code=demo", "exchangeCodeForSession", "demo", "SIGNED_IN"],
])("redeems a supported recovery link once at %s", async (href, method, argument, event) => {
  fake.auth[method].mockImplementation(async () => rememberRecovery(event));
  open(href);
  expect(await screen.findByRole("form", { name: "Atualizar senha" })).toBeTruthy();
  expect(fake.auth[method]).toHaveBeenCalledExactlyOnceWith(argument);
});

it("returns to recovery guidance when the recovery session disappears before saving", async () => {
  fake.auth.setSession.mockImplementation(async () => rememberRecovery("SIGNED_IN"));
  open("/?auth=recovery#access_token=demo&refresh_token=demo");
  await screen.findByRole("form", { name: "Atualizar senha" });
  fake.session = null;
  submitPassword();
  expect(await screen.findByRole("heading", { name: "Link de recuperação inválido ou expirado" })).toBeTruthy();
  expect(fake.auth.updateUser).not.toHaveBeenCalled();
});
