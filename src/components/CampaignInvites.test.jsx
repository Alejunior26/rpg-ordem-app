import React from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { RedeemCampaignInvite } from "./CampaignInvites";

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("../lib/supabase", () => ({ supabase: { rpc } }));

afterEach(() => {
  cleanup();
  rpc.mockReset();
});

it("only offers available owned sheets and opens the chosen campaign after redemption", async () => {
  rpc.mockImplementation(async name => name === "asa_campaign_invite_info"
    ? { data: [{ mission_id: "aurora", mission_name: "Operação Aurora", character_id: null }] }
    : { data: "aurora" });
  const onJoined = vi.fn();
  render(<RedeemCampaignInvite token="invite" ready beforeRedeem={async () => true} onJoined={onJoined}
    characters={[
      { id: "free", nome: "Investigadora" },
      { id: "linked", nome: "Outro agente", missionId: "another-mission" },
    ]} />);
  await screen.findByRole("heading", { name: "Entrar em Operação Aurora" });
  expect(screen.queryByRole("option", { name: "Outro agente" })).toBeNull();
  fireEvent.change(screen.getByLabelText("Personagem"), { target: { value: "free" } });
  fireEvent.click(screen.getByRole("button", { name: "Vincular ficha e entrar" }));
  await waitFor(() => expect(onJoined).toHaveBeenCalledWith("aurora"));
  expect(rpc).toHaveBeenCalledWith("asa_redeem_campaign_invite", { p_token: "invite", p_character_id: "free" });
});
