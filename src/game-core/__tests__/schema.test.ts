import { describe, expect, it } from "vitest";
import { validateAndClampGameSpec } from "../schema";
import { buildZenmaiMasterSpec } from "@/presets/platformer-zenmai";

describe("validateAndClampGameSpec", () => {
  it("accepts a valid flagship GameSpec", () => {
    const spec = validateAndClampGameSpec(buildZenmaiMasterSpec());
    expect(spec.schemaVersion).toBe(1);
    expect(spec.genre).toBe("platformer");
    expect(spec.platformer?.stages.length).toBe(3);
  });

  it("clamps out-of-range numbers and sanitizes unsafe HTML strings", () => {
    const raw = JSON.parse(JSON.stringify(buildZenmaiMasterSpec()));
    raw.title = "<script>alert(1)</script>テスト作品";
    raw.palette.player = "not-a-color";
    raw.feel.screenShake = 999;
    raw.sound.tempoBpm = 10;
    raw.platformer.playerParams.jumpVelocity = 99999;
    raw.platformer.playerParams.maxHp = -5;

    const clean = validateAndClampGameSpec(raw);
    expect(clean.title).not.toContain("<script>");
    expect(clean.palette.player).toMatch(/^#[0-9A-F]{6}$/);
    expect(clean.feel.screenShake).toBe(1.5);
    expect(clean.sound.tempoBpm).toBe(70);
    expect(clean.platformer?.playerParams.jumpVelocity).toBe(820);
    expect(clean.platformer?.playerParams.maxHp).toBe(1);
  });

  it("rejects malformed root objects", () => {
    expect(() => validateAndClampGameSpec(null)).toThrow();
    expect(() => validateAndClampGameSpec({ genre: "racing" })).toThrow();
  });
});
