import {
  analyzePlatformerReachability,
  createPlatformerState,
  stepPlatformer,
} from "./platformer-sim";
import { clamp, createRng } from "./rng";
import { createShooterState, stepShooter } from "./shooter-sim";
import type {
  BotTestReport,
  DeathPoint,
  GameSpec,
  InputState,
  PlatformerSimState,
  ShooterSimState,
} from "./types";

const IDLE_INPUT: InputState = {
  left: false,
  right: false,
  up: false,
  down: false,
  jump: false,
  jumpPressed: false,
  fire: false,
  dashPressed: false,
};

function randomInput(rng: () => number, prevJump: boolean): InputState {
  const jump = rng() < 0.25;
  return {
    left: rng() < 0.22,
    right: rng() < 0.52,
    up: rng() < 0.25,
    down: rng() < 0.25,
    jump,
    jumpPressed: jump && !prevJump,
    fire: rng() < 0.6,
    dashPressed: rng() < 0.03,
  };
}

function platformerTacticalInput(
  state: PlatformerSimState,
  spec: GameSpec,
  rng: () => number,
  prevJump: boolean,
  edgeWaitFrames: { v: number }
): InputState {
  const stage = spec.platformer!.stages[state.stageIndex]!;
  const p = state.player;
  const px = p.x + p.w / 2;
  const pBottom = p.y + p.h;
  const moveRight = stage.goal.x >= px - 6;

  let shouldJump = false;
  let shouldMoveRight = moveRight;
  let shouldMoveLeft = !moveRight;

  // Detect current platform under feet
  const currentPlat = state.platforms.find(
    (pl) =>
      p.x + p.w > pl.x + 1 &&
      p.x < pl.x + pl.data.w - 1 &&
      Math.abs(pBottom - pl.y) <= 8
  );

  // Near right edge of platform? Check gap or moving platform timing
  if (p.grounded && currentPlat && shouldMoveRight) {
    const distToEdge = currentPlat.x + currentPlat.data.w - (p.x + p.w);
    if (distToEdge < 32) {
      const nextRightPlat = state.platforms
        .filter((pl) => pl !== currentPlat && pl.x + pl.data.w > currentPlat.x + currentPlat.data.w + 4 && pl.data.kind !== "oneway")
        .sort((a, b) => a.x - b.x)[0];

      if (nextRightPlat) {
        const gap = nextRightPlat.x - (currentPlat.x + currentPlat.data.w);
        if (nextRightPlat.data.kind === "moving" && gap > 105 && edgeWaitFrames.v < 110) {
          shouldMoveRight = false;
          shouldMoveLeft = false;
          edgeWaitFrames.v += 1;
        } else {
          edgeWaitFrames.v = 0;
          if (gap > 8 || nextRightPlat.y < currentPlat.y - 14) {
            shouldJump = true;
          }
        }
      } else if (stage.goal.y < p.y - 10) {
        shouldJump = true;
      }
    }
  } else {
    edgeWaitFrames.v = 0;
  }

  // Jump over hazards ahead
  for (const h of stage.hazards) {
    const dx = h.x - (p.x + p.w);
    if (p.grounded && dx > -8 && dx < 62 && Math.abs(h.y - pBottom) < 36) {
      shouldJump = true;
    }
  }

  // Jump over / stomp approaching enemies or turret shots
  for (const e of state.enemies) {
    if (!e.alive) continue;
    const dx = e.x - (p.x + p.w);
    if (p.grounded && dx > -10 && dx < 64 && Math.abs(e.y + e.data.h - pBottom) < 54) {
      shouldJump = true;
    }
  }
  for (const pr of state.projectiles) {
    if (pr.fromPlayer) continue;
    const dx = pr.x - px;
    if (p.grounded && Math.abs(dx) < 62 && Math.abs(pr.y - (p.y + p.h * 0.5)) < 38) {
      shouldJump = true;
    }
  }

  // Small human-like imperfection (rare, never skipping critical ledge jumps)
  if (rng() < 0.008 && currentPlat && currentPlat.x + currentPlat.data.w - (p.x + p.w) > 40) {
    shouldJump = false;
  }

  // Release jump briefly while falling so the next grounded jump triggers a fresh edge
  const holdJump = shouldJump || (!p.grounded && p.vy < 120);

  return {
    left: shouldMoveLeft,
    right: shouldMoveRight,
    up: false,
    down: false,
    jump: holdJump,
    jumpPressed: shouldJump && (!prevJump || p.grounded),
    fire: false,
    dashPressed: false,
  };
}

function shooterTacticalInput(
  state: ShooterSimState,
  spec: GameSpec,
  rng: () => number
): InputState {
  const cfg = spec.shooter!;
  const p = state.player;

  // Repulsive potential field from enemy bullets and enemies
  let fx = 0;
  let fy = 0;
  let danger = 0;

  for (const pr of state.projectiles) {
    if (pr.fromPlayer) continue;
    const dx = p.x - pr.x;
    const dy = p.y - pr.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 105 && dist > 1) {
      // Also account for bullet velocity direction
      const w = Math.pow((105 - dist) / 105, 2) * 3.8;
      fx += (dx / dist) * w;
      fy += (dy / dist) * w;
      if (dist < 42) danger += 1;
    }
  }

  for (const e of state.enemies) {
    if (!e.alive) continue;
    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 110 && dist > 1) {
      const w = Math.pow((110 - dist) / 110, 2) * 2.4;
      fx += (dx / dist) * w;
      fy += (dy / dist) * w;
      if (dist < 56) danger += 1;
    }
  }

  // Attract weakly toward power-ups if safe
  if (danger === 0 && state.powerUps.length > 0) {
    const item = state.powerUps[0]!;
    const dx = item.x - p.x;
    const dy = item.y - p.y;
    const d = Math.max(1, Math.hypot(dx, dy));
    if (d < 190) {
      fx += (dx / d) * 0.9;
      fy += (dy / d) * 0.9;
    }
  }

  // Align X to primary target (boss or nearest alive enemy) to shoot it
  let targetX = cfg.arenaWidth / 2;
  if (state.boss.active && !state.boss.defeated) {
    targetX = state.boss.x;
  } else {
    const alive = state.enemies.filter((e) => e.alive);
    if (alive.length > 0) {
      alive.sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x));
      targetX = alive[0]!.x;
    }
  }

  const alignDx = targetX - p.x;
  if (Math.abs(alignDx) > 12) {
    fx += Math.sign(alignDx) * 1.1;
  }

  // Prefer lower-middle vertical zone
  const preferredY = cfg.arenaHeight - 96;
  fy += clamp((preferredY - p.y) / 90, -1, 1) * 0.85;

  // Sidestep out from behind arena buoys blocking upward line of fire
  for (const obs of cfg.obstacles) {
    if (p.x >= obs.x - 10 && p.x <= obs.x + obs.w + 10 && obs.y < p.y) {
      fx += p.x < cfg.arenaWidth / 2 ? 2.4 : -2.4;
    }
  }

  // Keep off arena walls
  if (p.x < 56) fx += 1.8;
  if (p.x > cfg.arenaWidth - 56) fx -= 1.8;
  if (p.y < cfg.arenaHeight * 0.45) fy += 1.4;
  if (p.y > cfg.arenaHeight - 44) fy -= 1.8;

  // Slight wobble to avoid getting trapped on a straight pillar
  fx += (rng() - 0.5) * 0.25;

  return {
    left: fx < -0.22,
    right: fx > 0.22,
    up: fy < -0.22,
    down: fy > 0.22,
    jump: false,
    jumpPressed: false,
    fire: true,
    dashPressed: danger >= 1 && p.dashCooldown <= 0,
  };
}

export interface BotRunOptions {
  tacticalEpisodes?: number;
  randomEpisodes?: number;
  maxFramesPerEpisode?: number;
}

/**
 * Pure headless automated playtest suite.
 * Runs Idle, Random, and Genre-Specific Tactical bots plus platformer reachability analysis.
 */
export function runHeadlessBotSuite(
  spec: GameSpec,
  options: BotRunOptions = {}
): BotTestReport {
  const tacticalEpisodes = options.tacticalEpisodes ?? 12;
  const randomEpisodes = options.randomEpisodes ?? 6;
  const maxFrames = options.maxFramesPerEpisode ?? (spec.genre === "platformer" ? 4800 : 5400);

  const runtimeErrors: string[] = [];
  const deathPoints: DeathPoint[] = [];
  const stageClearCounts =
    spec.genre === "platformer"
      ? new Array(spec.platformer!.stages.length).fill(0)
      : new Array(spec.shooter!.waves.length + 1).fill(0);

  // 1. Reachability check (platformer)
  const reachabilityIssues =
    spec.genre === "platformer" ? analyzePlatformerReachability(spec) : [];

  // 2. Idle-win check (2 episodes with zero input)
  let idleWinDetected = false;
  for (let i = 0; i < 2; i++) {
    if (spec.genre === "platformer") {
      const st = createPlatformerState(spec, 0, 100 + i);
      for (let f = 0; f < 1800; f++) {
        stepPlatformer(st, spec, IDLE_INPUT);
        if (st.runtimeError) runtimeErrors.push(st.runtimeError);
        if (st.status === "cleared") {
          idleWinDetected = true;
          break;
        }
        if (st.status === "gameover") break;
      }
    } else {
      const st = createShooterState(spec, 0, 200 + i);
      for (let f = 0; f < 1800; f++) {
        stepShooter(st, spec, IDLE_INPUT);
        if (st.runtimeError) runtimeErrors.push(st.runtimeError);
        if (st.status === "cleared") {
          idleWinDetected = true;
          break;
        }
        if (st.status === "gameover") break;
      }
    }
  }

  // 3. Random policy check
  let randomClears = 0;
  for (let i = 0; i < randomEpisodes; i++) {
    const rng = createRng(9001 + i * 73);
    let prevJump = false;
    if (spec.genre === "platformer") {
      const st = createPlatformerState(spec, 0, 500 + i);
      for (let f = 0; f < 1600; f++) {
        const inp = randomInput(rng, prevJump);
        prevJump = inp.jump;
        stepPlatformer(st, spec, inp);
        if (st.runtimeError && !runtimeErrors.includes(st.runtimeError)) {
          runtimeErrors.push(st.runtimeError);
        }
        if (st.status === "cleared") {
          randomClears += 1;
          break;
        }
        if (st.status === "gameover") break;
      }
    } else {
      const st = createShooterState(spec, 0, 600 + i);
      for (let f = 0; f < 1600; f++) {
        const inp = randomInput(rng, prevJump);
        prevJump = inp.jump;
        stepShooter(st, spec, inp);
        if (st.runtimeError && !runtimeErrors.includes(st.runtimeError)) {
          runtimeErrors.push(st.runtimeError);
        }
        if (st.status === "cleared") {
          randomClears += 1;
          break;
        }
        if (st.status === "gameover") break;
      }
    }
  }

  // 4. Tactical bot suite
  let tacticalClears = 0;
  let totalFrames = 0;
  let totalScore = 0;
  let stuckCount = 0;

  for (let i = 0; i < tacticalEpisodes; i++) {
    const rng = createRng(3000 + i * 197);
    let prevJump = false;
    const edgeWaitFrames = { v: 0 };

    if (spec.genre === "platformer") {
      const st = createPlatformerState(spec, 0, 1000 + i * 13);
      let lastMaxX = st.maxReachedX;
      let lastStage = st.stageIndex;
      let stallFrames = 0;

      for (let f = 0; f < maxFrames; f++) {
        const inp = platformerTacticalInput(st, spec, rng, prevJump, edgeWaitFrames);
        prevJump = inp.jump;
        stepPlatformer(st, spec, inp);

        if (st.stageIndex > lastStage) {
          for (let s = lastStage; s < st.stageIndex; s++) {
            stageClearCounts[s] = (stageClearCounts[s] ?? 0) + 1;
          }
          lastStage = st.stageIndex;
          lastMaxX = st.maxReachedX;
          stallFrames = 0;
        }

        if (st.maxReachedX > lastMaxX + 8) {
          lastMaxX = st.maxReachedX;
          stallFrames = 0;
        } else {
          stallFrames += 1;
        }

        if (st.runtimeError && !runtimeErrors.includes(st.runtimeError)) {
          runtimeErrors.push(st.runtimeError);
        }

        if (st.status === "cleared") {
          tacticalClears += 1;
          stageClearCounts[stageClearCounts.length - 1] += 1;
          break;
        }
        if (st.status === "gameover") {
          break;
        }
        if (stallFrames > 420) {
          stuckCount += 1;
          st.deaths.push({
            stageIndex: st.stageIndex,
            x: Math.round(st.player.x + st.player.w / 2),
            y: Math.round(st.player.y + st.player.h / 2),
            cause: "進行不能(詰み)",
            frame: st.frame,
          });
          break;
        }
      }

      totalFrames += st.frame;
      totalScore += st.score;
      for (const d of st.deaths) deathPoints.push(d);
    } else {
      const st = createShooterState(spec, 0, 2000 + i * 17);
      let lastWave = st.waveIndex;
      let lastTotalHp = st.enemies.reduce((sum, e) => sum + (e.alive ? e.hp : 0), 0) + st.boss.hp;
      let stallFrames = 0;

      for (let f = 0; f < maxFrames; f++) {
        const inp = shooterTacticalInput(st, spec, rng);
        stepShooter(st, spec, inp);

        if (st.waveIndex > lastWave) {
          for (let w = lastWave; w < st.waveIndex; w++) {
            if (w < stageClearCounts.length) stageClearCounts[w] += 1;
          }
          lastWave = st.waveIndex;
          stallFrames = 0;
        }

        const curHp = st.enemies.reduce((sum, e) => sum + (e.alive ? e.hp : 0), 0) + st.boss.hp;
        if (curHp < lastTotalHp - 4) {
          lastTotalHp = curHp;
          stallFrames = 0;
        } else {
          stallFrames += 1;
        }

        if (st.runtimeError && !runtimeErrors.includes(st.runtimeError)) {
          runtimeErrors.push(st.runtimeError);
        }
        if (st.status === "cleared") {
          tacticalClears += 1;
          stageClearCounts[stageClearCounts.length - 1] += 1;
          break;
        }
        if (st.status === "gameover") break;
        if (stallFrames > 600) {
          stuckCount += 1;
          st.deaths.push({
            stageIndex: st.waveIndex,
            x: Math.round(st.player.x),
            y: Math.round(st.player.y),
            cause: "進行不能(膠着)",
            frame: st.frame,
          });
          break;
        }
      }

      totalFrames += st.frame;
      totalScore += st.score;
      for (const d of st.deaths) deathPoints.push(d);
    }
  }

  const tacticalClearRate = tacticalEpisodes > 0 ? tacticalClears / tacticalEpisodes : 0;
  const randomClearRate = randomEpisodes > 0 ? randomClears / randomEpisodes : 0;
  const avgPlayFrames = tacticalEpisodes > 0 ? Math.round(totalFrames / tacticalEpisodes) : 0;
  const avgPlaySeconds = Number((avgPlayFrames / 60).toFixed(1));
  const avgScore = tacticalEpisodes > 0 ? Math.round(totalScore / tacticalEpisodes) : 0;
  const stuckRate = tacticalEpisodes > 0 ? stuckCount / tacticalEpisodes : 0;

  const failureDiagnosis: string[] = [];
  if (runtimeErrors.length > spec.passCriteria.maxRuntimeErrors) {
    failureDiagnosis.push(`実行時エラーが ${runtimeErrors.length} 件発生しました（${runtimeErrors[0]}）`);
  }
  if (spec.passCriteria.forbidIdleWin && idleWinDetected) {
    failureDiagnosis.push("無操作（放置）のままクリアできてしまいました。障害物や敵配置が必要です");
  }
  if (reachabilityIssues.length > 0) {
    for (const issue of reachabilityIssues) {
      failureDiagnosis.push(issue.message);
    }
  }
  if (tacticalClearRate < spec.passCriteria.minClearRate) {
    failureDiagnosis.push(
      `クリア率が ${Math.round(tacticalClearRate * 100)}% で、合格基準（${Math.round(spec.passCriteria.minClearRate * 100)}%以上）を下回っています`
    );
  }
  if (stuckRate > spec.passCriteria.maxStuckRate) {
    failureDiagnosis.push(
      `進行不能（詰み・膠着）が ${stuckCount}/${tacticalEpisodes} 回発生しました`
    );
  }

  const passed = failureDiagnosis.length === 0;
  const summary = passed
    ? `合格（作戦ボット ${tacticalClears}/${tacticalEpisodes} クリア・${Math.round(tacticalClearRate * 100)}%／平均 ${avgPlaySeconds}秒）`
    : `差し戻し（${failureDiagnosis[0]}）`;

  return {
    timestamp: new Date().toISOString(),
    specId: spec.id,
    specTitle: spec.title,
    genre: spec.genre,
    tacticalEpisodes,
    tacticalClears,
    tacticalClearRate,
    randomEpisodes,
    randomClears,
    randomClearRate,
    avgPlayFrames,
    avgPlaySeconds,
    avgScore,
    stuckCount,
    idleWinDetected,
    runtimeErrors,
    deathPoints: deathPoints.slice(0, 60),
    reachabilityIssues,
    stageClearCounts,
    passed,
    summary,
    failureDiagnosis,
  };
}
