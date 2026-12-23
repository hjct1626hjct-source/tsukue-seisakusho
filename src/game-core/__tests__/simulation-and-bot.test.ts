import { describe, expect, it } from "vitest";
import {
  analyzePlatformerReachability,
  createPlatformerState,
  runHeadlessBotSuite,
  stepPlatformer,
} from "../index";
import {
  buildZenmaiMasterSpec,
  createZenmaiVersionHistory,
} from "@/presets/platformer-zenmai";
import {
  buildHoshikuzuMasterSpec,
  createHoshikuzuVersionHistory,
} from "@/presets/shooter-hoshikuzu";
import { LocalEngineAdapter } from "@/studio/local-engine";

describe("platformer & shooter headless bot loop", () => {
  it("supports coyote time jumping just after leaving a ledge", () => {
    const spec = buildZenmaiMasterSpec();
    const state = createPlatformerState(spec, 0, 1);
    state.player.grounded = false;
    state.player.coyoteTimer = 5;
    stepPlatformer(state, spec, {
      left: false,
      right: true,
      up: false,
      down: false,
      jump: true,
      jumpPressed: true,
      fire: false,
      dashPressed: false,
    });
    expect(state.player.vy).toBeLessThan(-400);
  });

  it("detects idle-win when goal is placed right on spawn", () => {
    const spec = buildZenmaiMasterSpec();
    spec.platformer!.stages = [spec.platformer!.stages[0]!];
    spec.platformer!.stages[0]!.goal.x = spec.platformer!.stages[0]!.spawn.x;
    spec.platformer!.stages[0]!.goal.y = spec.platformer!.stages[0]!.spawn.y;
    const report = runHeadlessBotSuite(spec, { tacticalEpisodes: 2, randomEpisodes: 1, maxFramesPerEpisode: 300 });
    expect(report.idleWinDetected).toBe(true);
    expect(report.passed).toBe(false);
  });

  it("platformer v3 fails reachability + bot test, and LocalEngine auto-repair improves it to pass", async () => {
    const versions = createZenmaiVersionHistory();
    const v3 = versions.find((v) => v.stageTag === "不具合混入")!;
    expect(analyzePlatformerReachability(v3.spec).length).toBeGreaterThanOrEqual(1);

    const before = runHeadlessBotSuite(v3.spec, { tacticalEpisodes: 8, randomEpisodes: 3, maxFramesPerEpisode: 4200 });
    expect(before.passed).toBe(false);
    expect(before.deathPoints.length).toBeGreaterThan(0);

    const engine = new LocalEngineAdapter();
    const fixed = await engine.improveFailedSpec(v3.spec, before);
    const after = runHeadlessBotSuite(fixed.spec, { tacticalEpisodes: 8, randomEpisodes: 3, maxFramesPerEpisode: 4200 });
    expect(after.tacticalClearRate).toBeGreaterThan(before.tacticalClearRate);
    expect(after.reachabilityIssues.length).toBe(0);
    expect(after.passed).toBe(true);
  });

  it("shooter v3 fails bot test, and LocalEngine auto-repair improves it cleanly", async () => {
    const versions = createHoshikuzuVersionHistory();
    const v3 = versions.find((v) => v.stageTag === "不具合混入")!;
    const before = runHeadlessBotSuite(v3.spec, { tacticalEpisodes: 8, randomEpisodes: 3, maxFramesPerEpisode: 4800 });
    expect(before.passed).toBe(false);

    const engine = new LocalEngineAdapter();
    const fixed = await engine.improveFailedSpec(v3.spec, before);
    const after = runHeadlessBotSuite(fixed.spec, { tacticalEpisodes: 8, randomEpisodes: 3, maxFramesPerEpisode: 4800 });
    expect(after.tacticalClearRate).toBeGreaterThan(before.tacticalClearRate);
    expect(after.runtimeErrors.length).toBe(0);
  });

  it("master flagship presets pass headless verification", () => {
    const zReport = runHeadlessBotSuite(buildZenmaiMasterSpec(), {
      tacticalEpisodes: 8,
      randomEpisodes: 3,
      maxFramesPerEpisode: 4200,
    });
    expect(zReport.passed).toBe(true);
    expect(zReport.runtimeErrors).toHaveLength(0);

    const hReport = runHeadlessBotSuite(buildHoshikuzuMasterSpec(), {
      tacticalEpisodes: 8,
      randomEpisodes: 3,
      maxFramesPerEpisode: 4800,
    });
    expect(hReport.passed).toBe(true);
    expect(hReport.runtimeErrors).toHaveLength(0);
  });
});
