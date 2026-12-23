import { describe, expect, it } from "vitest";
import { STUDIO_PROTOCOL, parseRuntimeToStudioMessage } from "@/runtime/protocol";
import { buildExportableSingleHtml } from "@/runtime/build-iframe-html";
import {
  commitSpecChange,
  createHistoryState,
  previewSpecChange,
  redoSpec,
  undoSpec,
} from "../history";
import { buildZenmaiMasterSpec } from "@/presets/platformer-zenmai";
import { cloneSpec } from "@/game-core";

describe("postMessage protocol, history commits, and HTML export", () => {
  it("validates RuntimeToStudioMessage strictly and rejects invalid shapes", () => {
    expect(
      parseRuntimeToStudioMessage({
        protocol: STUDIO_PROTOCOL,
        type: "RUNTIME_HUD",
        score: 120,
        hp: 3,
        maxHp: 4,
        stageOrWaveIndex: 0,
        stageOrWaveTotal: 3,
        stageOrWaveName: "第1面",
        elapsedSec: 5.2,
        status: "playing",
        combo: 1,
        grazeCount: 0,
      })
    ).not.toBeNull();

    expect(
      parseRuntimeToStudioMessage({
        protocol: "wrong-proto",
        type: "RUNTIME_READY",
      })
    ).toBeNull();

    expect(
      parseRuntimeToStudioMessage({
        protocol: STUDIO_PROTOCOL,
        type: "RUNTIME_HUD",
        score: Number.NaN,
      })
    ).toBeNull();
  });

  it("commits only ONE history entry after multiple live preview ticks", () => {
    const base = buildZenmaiMasterSpec();
    let hist = createHistoryState(base);

    // Simulate dragging slider 3 times (live preview only)
    for (const v of [580, 600, 620]) {
      const next = cloneSpec(hist.preview);
      next.platformer!.playerParams.jumpVelocity = v;
      hist = previewSpecChange(hist, next);
    }
    expect(hist.undoStack).toHaveLength(0);
    expect(hist.preview.platformer!.playerParams.jumpVelocity).toBe(620);

    // Commit on pointerup
    const finalSpec = cloneSpec(hist.committed);
    finalSpec.platformer!.playerParams.jumpVelocity = 620;
    hist = commitSpecChange(hist, finalSpec);
    expect(hist.undoStack).toHaveLength(1);

    // Undo and Redo
    hist = undoSpec(hist);
    expect(hist.committed.platformer!.playerParams.jumpVelocity).toBe(base.platformer!.playerParams.jumpVelocity);
    hist = redoSpec(hist);
    expect(hist.committed.platformer!.playerParams.jumpVelocity).toBe(620);
  });

  it("exports a self-contained single HTML file with embedded spec and zero external CDN links", () => {
    const html = buildExportableSingleHtml(buildZenmaiMasterSpec());
    expect(html).toContain("<!DOCTYPE html>");
    expect(html).toContain("window.__TSUKUE_INITIAL_SPEC__");
    expect(html).toContain("ぜんまい塔の郵便屋");
    expect(html).not.toMatch(/https?:\/\/fonts\.googleapis\.com/);
    expect(html).not.toMatch(/<script[^>]+src=/);
  });
});
