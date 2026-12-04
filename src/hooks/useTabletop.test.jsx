import { afterEach, expect, it, vi } from "vitest";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { useTabletop } from "./useTabletop";

const data = vi.hoisted(() => ({
  rows: {},
  images: vi.fn(),
}));
vi.mock("../services/tabletopAssets", () => ({
  resolveTabletopImages: data.images,
  catalogImage: () => null,
}));
vi.mock("../lib/supabase", () => ({
  supabase: {
    from: table => {
      const read = () => Promise.resolve({ data: data.rows[table] });
      return {
        select() { return this; },
        eq() { return this; },
        order() { return this; },
        maybeSingle: read,
        then: resolve => read().then(resolve),
      };
    },
    channel: () => ({ on() { return this; }, subscribe() { return this; } }),
    removeChannel: vi.fn(),
  },
}));
afterEach(cleanup);

it("applies a hidden token and a player movement lock while artwork is still loading", async () => {
  const scene = { id: "scene", published: true, allow_player_moves: true };
  const enemy = { id: "enemy", scene_id: scene.id, kind: "enemy", visible: true };
  data.rows = {
    asa_tabletop_rooms: { active_scene_id: scene.id },
    asa_tabletop_scenes: [scene],
    asa_tabletop_tokens: [enemy],
  };
  let finishSigning;
  const signing = new Promise(resolve => { finishSigning = resolve; });
  data.images.mockReset().mockResolvedValueOnce({}).mockReturnValueOnce(signing);
  const { result } = renderHook(() => useTabletop("campaign", "player", false, true));
  await waitFor(() => expect(result.current.tokens).toEqual([enemy]));
  data.rows.asa_tabletop_scenes = [{ ...scene, allow_player_moves: false }];
  data.rows.asa_tabletop_tokens = [{ ...enemy, visible: false }];
  act(() => { void result.current.refresh(); });
  await waitFor(() => {
    expect(result.current.tokens).toEqual([]);
    expect(result.current.scenes[0].allow_player_moves).toBe(false);
  });
  await act(async () => { finishSigning({}); });
});
