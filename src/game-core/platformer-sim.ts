import { clamp, stepRng } from "./rng";
import type {
  GameSpec,
  InputState,
  PlatformEntity,
  PlatformerSimState,
  PlatformerStage,
  ReachabilityIssue,
} from "./types";

export const FIXED_DT = 1 / 60;
const PLAYER_W = 26;
const PLAYER_H = 34;

function rectOverlap(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  bx: number,
  by: number,
  bw: number,
  bh: number
): boolean {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

function getMovingOffset(p: PlatformEntity, frame: number): { ox: number; oy: number } {
  if (p.kind !== "moving") return { ox: 0, oy: 0 };
  const range = p.moveRange ?? 80;
  const speed = p.moveSpeed ?? 1.4;
  const val = Math.sin((frame * FIXED_DT) * speed) * range;
  if (p.moveAxis === "y") return { ox: 0, oy: val };
  return { ox: val, oy: 0 };
}

function getStage(spec: GameSpec, stageIndex: number): PlatformerStage {
  const stages = spec.platformer!.stages;
  return stages[clamp(stageIndex, 0, stages.length - 1)]!;
}

export function createPlatformerState(
  spec: GameSpec,
  stageIndex = 0,
  seed = 12345
): PlatformerSimState {
  const config = spec.platformer;
  if (!config || config.stages.length === 0) {
    throw new Error("platformer設定が存在しません");
  }
  const safeStageIdx = clamp(Math.floor(stageIndex), 0, config.stages.length - 1);
  const stage = config.stages[safeStageIdx]!;
  const maxHp = config.playerParams.maxHp;

  return {
    genre: "platformer",
    status: "playing",
    frame: 0,
    stageIndex: safeStageIdx,
    stageFrame: 0,
    score: 0,
    combo: 0,
    comboTimer: 0,
    coinsCollected: 0,
    starsCollected: 0,
    hitStopTimer: 0,
    shakeTimer: 0,
    shakeMag: 0,
    cameraX: 0,
    blinkTimer: 160,
    player: {
      x: stage.spawn.x,
      y: stage.spawn.y,
      w: PLAYER_W,
      h: PLAYER_H,
      vx: 0,
      vy: 0,
      facing: 1,
      grounded: false,
      hp: maxHp,
      maxHp,
      invulnTimer: 0,
      coyoteTimer: 0,
      jumpBufferTimer: 0,
      scaleX: 1,
      scaleY: 1,
      trail: [],
    },
    platforms: stage.platforms.map((data) => ({
      data,
      x: data.x,
      y: data.y,
      prevX: data.x,
      prevY: data.y,
      phase: 0,
    })),
    enemies: stage.enemies.map((data) => ({
      data,
      x: data.x,
      y: data.y,
      vx: data.kind === "turret" ? 0 : data.speed,
      vy: 0,
      alive: true,
      originX: data.x,
      dir: 1,
      fireTimer: Math.max(25, Math.floor((data.fireIntervalFrames ?? 110) * 0.7)),
      hopTimer: 45,
      hurtTimer: 0,
      squash: 1,
    })),
    collectedIds: {},
    projectiles: [],
    particles: [],
    popups: [],
    deaths: [],
    events: [],
    nextProjId: 1,
    stageClearPause: 0,
    maxReachedX: stage.spawn.x,
    rngState: seed >>> 0,
    runtimeError: null,
  };
}

function loadNextStage(state: PlatformerSimState, spec: GameSpec, nextIndex: number): void {
  const stage = getStage(spec, nextIndex);
  state.stageIndex = nextIndex;
  state.stageFrame = 0;
  state.status = "playing";
  state.stageClearPause = 0;
  state.player.x = stage.spawn.x;
  state.player.y = stage.spawn.y;
  state.player.vx = 0;
  state.player.vy = 0;
  state.player.grounded = false;
  state.player.invulnTimer = 45;
  state.player.coyoteTimer = 0;
  state.player.jumpBufferTimer = 0;
  state.player.trail = [];
  state.cameraX = 0;
  state.maxReachedX = stage.spawn.x;
  state.platforms = stage.platforms.map((data) => ({
    data,
    x: data.x,
    y: data.y,
    prevX: data.x,
    prevY: data.y,
    phase: 0,
  }));
  state.enemies = stage.enemies.map((data) => ({
    data,
    x: data.x,
    y: data.y,
    vx: data.kind === "turret" ? 0 : data.speed,
    vy: 0,
    alive: true,
    originX: data.x,
    dir: 1,
    fireTimer: Math.max(25, Math.floor((data.fireIntervalFrames ?? 110) * 0.7)),
    hopTimer: 45,
    hurtTimer: 0,
    squash: 1,
  }));
  state.collectedIds = {};
  state.projectiles = [];
}

function spawnParticles(
  state: PlatformerSimState,
  x: number,
  y: number,
  count: number,
  color: string,
  density: number,
  speedScale = 1
): void {
  const total = Math.min(28, Math.round(count * clamp(density, 0, 2)));
  for (let i = 0; i < total; i++) {
    const r1 = stepRng(state.rngState);
    state.rngState = r1.nextState;
    const r2 = stepRng(state.rngState);
    state.rngState = r2.nextState;
    const ang = r1.value * Math.PI * 2;
    const spd = (45 + r2.value * 135) * speedScale;
    state.particles.push({
      x,
      y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd - 45,
      life: 16 + Math.floor(r2.value * 18),
      maxLife: 34,
      size: 2.5 + r1.value * 3.5,
      color,
    });
  }
}

function pushPopup(
  state: PlatformerSimState,
  x: number,
  y: number,
  text: string,
  color: string
): void {
  if (state.popups.length > 20) state.popups.shift();
  state.popups.push({ x, y, vy: -48, text, color, life: 44, maxLife: 44 });
}

function applyDamage(
  state: PlatformerSimState,
  spec: GameSpec,
  stage: PlatformerStage,
  cause: string,
  amount = 1
): void {
  if (state.player.invulnTimer > 0 || state.status !== "playing") return;
  state.player.hp -= amount;
  state.player.invulnTimer = 64;
  state.combo = 0;
  state.hitStopTimer = Math.max(state.hitStopTimer, spec.feel.hitStopFrames);
  state.shakeTimer = 14;
  state.shakeMag = 6 * spec.feel.screenShake;
  state.events.push({ type: "hit", x: state.player.x, y: state.player.y });
  spawnParticles(
    state,
    state.player.x + state.player.w / 2,
    state.player.y + state.player.h / 2,
    10,
    spec.palette.hazard,
    spec.feel.particleDensity,
    1.1
  );

  if (state.player.hp <= 0) {
    state.player.hp = 0;
    state.status = "gameover";
    state.deaths.push({
      stageIndex: state.stageIndex,
      x: Math.round(state.player.x + state.player.w / 2),
      y: Math.round(state.player.y + state.player.h / 2),
      cause,
      frame: state.frame,
    });
    state.events.push({ type: "gameOver", x: state.player.x, y: state.player.y });
  } else {
    state.player.vy = -spec.platformer!.playerParams.jumpVelocity * 0.45;
    pushPopup(state, state.player.x + 8, state.player.y - 8, cause === "落下" ? "転落!" : "-1 HP", spec.palette.hazard);
    if (cause === "落下") {
      const fallX = Math.round(state.player.x + state.player.w / 2);
      state.deaths.push({
        stageIndex: state.stageIndex,
        x: fallX,
        y: Math.round(stage.height - 24),
        cause,
        frame: state.frame,
      });
      // Respawn on safe start
      state.player.x = stage.spawn.x;
      state.player.y = stage.spawn.y;
      state.player.vx = 0;
      state.player.vy = 0;
      state.cameraX = 0;
    }
  }
}

export function stepPlatformer(
  state: PlatformerSimState,
  spec: GameSpec,
  input: InputState
): void {
  state.events.length = 0;
  if (state.status === "cleared" || state.status === "gameover") {
    updateEffectsOnly(state);
    return;
  }

  const config = spec.platformer!;
  const pp = config.playerParams;
  const stage = getStage(spec, state.stageIndex);

  if (state.status === "stage_clear") {
    state.stageClearPause -= 1;
    updateEffectsOnly(state);
    if (state.stageClearPause <= 0) {
      loadNextStage(state, spec, state.stageIndex + 1);
    }
    return;
  }

  state.frame += 1;
  state.stageFrame += 1;

  if (state.shakeTimer > 0) state.shakeTimer -= 1;
  if (state.comboTimer > 0) {
    state.comboTimer -= 1;
    if (state.comboTimer <= 0) state.combo = 0;
  }
  state.blinkTimer -= 1;
  if (state.blinkTimer < -8) {
    const r = stepRng(state.rngState);
    state.rngState = r.nextState;
    state.blinkTimer = 110 + Math.floor(r.value * 140);
  }

  if (state.hitStopTimer > 0) {
    state.hitStopTimer -= 1;
    return;
  }

  // Time limit check
  if (state.stageFrame > stage.timeLimitSec * 60) {
    state.deaths.push({
      stageIndex: state.stageIndex,
      x: Math.round(state.player.x + state.player.w / 2),
      y: Math.round(state.player.y + state.player.h / 2),
      cause: "時間切れ",
      frame: state.frame,
    });
    state.status = "gameover";
    state.events.push({ type: "gameOver", x: state.player.x, y: state.player.y });
    return;
  }

  // 1. Update moving platforms first so carry delta is accurate
  for (const plat of state.platforms) {
    plat.prevX = plat.x;
    plat.prevY = plat.y;
    const { ox, oy } = getMovingOffset(plat.data, state.stageFrame);
    plat.x = plat.data.x + ox;
    plat.y = plat.data.y + oy;
  }

  const p = state.player;
  if (p.invulnTimer > 0) p.invulnTimer -= 1;

  // Recover squash & stretch smoothly
  p.scaleX += (1 - p.scaleX) * 0.22;
  p.scaleY += (1 - p.scaleY) * 0.22;

  // Jump buffer & coyote time
  if (input.jumpPressed) {
    p.jumpBufferTimer = pp.jumpBufferFrames;
  } else if (p.jumpBufferTimer > 0) {
    p.jumpBufferTimer -= 1;
  }

  if (p.grounded) {
    p.coyoteTimer = pp.coyoteFrames;
  } else if (p.coyoteTimer > 0) {
    p.coyoteTimer -= 1;
  }

  // Horizontal movement with smooth accel/friction
  const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const accel = p.grounded ? pp.accel : pp.airAccel;
  if (moveDir !== 0) {
    p.facing = moveDir as 1 | -1;
    p.vx += moveDir * accel * FIXED_DT;
    p.vx = clamp(p.vx, -pp.moveSpeed, pp.moveSpeed);
  } else {
    const decel = (p.grounded ? pp.friction : pp.friction * 0.35) * FIXED_DT;
    if (Math.abs(p.vx) <= decel) p.vx = 0;
    else p.vx -= Math.sign(p.vx) * decel;
  }

  // Execute buffered jump if grounded or within coyote window
  if (p.jumpBufferTimer > 0 && p.coyoteTimer > 0) {
    p.vy = -pp.jumpVelocity;
    p.grounded = false;
    p.coyoteTimer = 0;
    p.jumpBufferTimer = 0;
    p.scaleX = 0.78;
    p.scaleY = 1.26;
    state.events.push({ type: "jump", x: p.x, y: p.y });
    spawnParticles(state, p.x + p.w / 2, p.y + p.h, 5, spec.palette.terrain, spec.feel.particleDensity, 0.55);
  }

  // Variable jump height cut
  if (!input.jump && p.vy < -180) {
    p.vy *= 0.82;
  }

  // Gravity
  p.vy = Math.min(820, p.vy + pp.gravity * FIXED_DT);

  // Move X + resolve solid walls
  p.x += p.vx * FIXED_DT;
  p.x = clamp(p.x, 4, stage.width - p.w - 4);
  for (const plat of state.platforms) {
    if (plat.data.kind === "oneway" || plat.data.kind === "spring") continue;
    if (rectOverlap(p.x, p.y, p.w, p.h, plat.x, plat.y, plat.data.w, plat.data.h)) {
      if (p.vx > 0 && p.x + p.w - p.vx * FIXED_DT <= plat.x + 8) {
        p.x = plat.x - p.w;
        p.vx = 0;
      } else if (p.vx < 0 && p.x - p.vx * FIXED_DT >= plat.x + plat.data.w - 8) {
        p.x = plat.x + plat.data.w;
        p.vx = 0;
      }
    }
  }

  // Move Y + resolve platforms
  const wasGrounded = p.grounded;
  const prevBottom = p.y + p.h;
  p.y += p.vy * FIXED_DT;
  p.grounded = false;
  let ridingPlatform: PlatformerSimState["platforms"][number] | null = null;

  for (const plat of state.platforms) {
    const platDy = plat.y - plat.prevY;
    const ridingDownLift =
      wasGrounded &&
      plat.data.kind === "moving" &&
      platDy > 0 &&
      p.vy >= 0 &&
      p.x + p.w > plat.x &&
      p.x < plat.x + plat.data.w &&
      Math.abs(prevBottom - plat.prevY) <= 6;

    if (!ridingDownLift && !rectOverlap(p.x, p.y, p.w, p.h, plat.x, plat.y, plat.data.w, plat.data.h)) {
      continue;
    }

    if (plat.data.kind === "spring" && p.vy >= -40) {
      p.y = plat.y - p.h;
      p.vy = -(plat.data.springPower ?? 760);
      p.grounded = false;
      p.scaleX = 0.7;
      p.scaleY = 1.38;
      state.shakeTimer = 6;
      state.shakeMag = 3 * spec.feel.screenShake;
      state.events.push({ type: "spring", x: p.x, y: p.y });
      spawnParticles(state, p.x + p.w / 2, plat.y, 7, spec.palette.accent, spec.feel.particleDensity, 0.9);
    } else if (ridingDownLift || (p.vy >= 0 && prevBottom <= plat.prevY + 14)) {
      p.y = plat.y - p.h;
      if (!wasGrounded && p.vy > 220) {
        p.scaleX = 1.24;
        p.scaleY = 0.78;
        state.events.push({ type: "land", x: p.x, y: p.y });
        spawnParticles(state, p.x + p.w / 2, plat.y, 4, spec.palette.terrain, spec.feel.particleDensity, 0.4);
      }
      p.vy = 0;
      p.grounded = true;
      ridingPlatform = plat;
    } else if (plat.data.kind !== "oneway" && p.vy < 0 && p.y - p.vy * FIXED_DT >= plat.prevY + plat.data.h - 12) {
      p.y = plat.y + plat.data.h;
      p.vy = 0;
    }
  }

  // Moving platform carry (X only; Y is already snapped cleanly to top surface)
  if (ridingPlatform && ridingPlatform.data.kind === "moving") {
    p.x = clamp(p.x + (ridingPlatform.x - ridingPlatform.prevX), 4, stage.width - p.w - 4);
  }

  if (p.x > state.maxReachedX) state.maxReachedX = p.x;

  // Record afterimage trail
  if (spec.feel.trailLength > 0 && (Math.abs(p.vx) > 90 || Math.abs(p.vy) > 150)) {
    p.trail.unshift({ x: p.x, y: p.y, alpha: 0.45, scaleX: p.scaleX, scaleY: p.scaleY });
    if (p.trail.length > spec.feel.trailLength) p.trail.length = spec.feel.trailLength;
  }
  for (let i = p.trail.length - 1; i >= 0; i--) {
    p.trail[i]!.alpha -= 0.08;
    if (p.trail[i]!.alpha <= 0) p.trail.splice(i, 1);
  }

  // Fall out of stage
  if (p.y > stage.height + 36) {
    applyDamage(state, spec, stage, "落下", 1);
    return;
  }

  // Hazards
  for (const h of stage.hazards) {
    if (rectOverlap(p.x + 3, p.y + 3, p.w - 6, p.h - 4, h.x + 2, h.y + 4, h.w - 4, h.h - 4)) {
      applyDamage(state, spec, stage, h.label || "トゲ床", 1);
      break;
    }
  }

  // Enemies
  for (const e of state.enemies) {
    if (!e.alive) continue;
    e.squash += (1 - e.squash) * 0.2;
    if (e.hurtTimer > 0) e.hurtTimer -= 1;

    if (e.data.kind === "walker") {
      e.x += e.dir * e.data.speed * FIXED_DT;
      if (e.x > e.originX + e.data.patrolRange) {
        e.x = e.originX + e.data.patrolRange;
        e.dir = -1;
      } else if (e.x < e.originX - e.data.patrolRange) {
        e.x = e.originX - e.data.patrolRange;
        e.dir = 1;
      }
    } else if (e.data.kind === "hopper") {
      e.x += e.dir * e.data.speed * 0.7 * FIXED_DT;
      if (e.x > e.originX + e.data.patrolRange) e.dir = -1;
      if (e.x < e.originX - e.data.patrolRange) e.dir = 1;
      e.hopTimer -= 1;
      if (e.hopTimer <= 0 && Math.abs(e.y - e.data.y) < 2) {
        e.vy = -340;
        e.hopTimer = 70;
        e.squash = 1.25;
      }
      e.vy += 980 * FIXED_DT;
      e.y += e.vy * FIXED_DT;
      if (e.y >= e.data.y) {
        e.y = e.data.y;
        e.vy = 0;
      }
    } else if (e.data.kind === "turret") {
      const dist = Math.hypot(p.x - e.x, p.y - e.y);
      e.fireTimer -= 1;
      if (e.fireTimer <= 0 && dist < 440) {
        e.fireTimer = e.data.fireIntervalFrames ?? 110;
        const dir = p.x < e.x ? -1 : 1;
        e.dir = dir;
        e.squash = 0.78;
        const spd = e.data.bulletSpeed ?? 210;
        state.projectiles.push({
          id: state.nextProjId++,
          x: e.x + e.data.w / 2 + dir * 14,
          y: e.y + e.data.h * 0.45,
          vx: dir * spd,
          vy: 0,
          radius: 6,
          fromPlayer: false,
          damage: 1,
          life: 200,
        });
      }
    }

    if (rectOverlap(p.x, p.y, p.w, p.h, e.x, e.y, e.data.w, e.data.h)) {
      const isStomp = p.vy > 0 && p.y + p.h - p.vy * FIXED_DT <= e.y + 18;
      if (isStomp) {
        e.alive = false;
        p.vy = -pp.jumpVelocity * 0.74;
        p.scaleX = 1.22;
        p.scaleY = 0.8;
        state.combo += 1;
        state.comboTimer = 180;
        const gain = 100 * Math.min(5, state.combo);
        state.score += gain;
        state.hitStopTimer = Math.max(state.hitStopTimer, spec.feel.hitStopFrames);
        state.shakeTimer = 8;
        state.shakeMag = 4 * spec.feel.screenShake;
        state.events.push({ type: "stomp", x: e.x, y: e.y, value: gain });
        pushPopup(state, e.x, e.y - 8, state.combo > 1 ? `+${gain} (${state.combo}連鎖)` : `+${gain}`, spec.palette.accent);
        spawnParticles(state, e.x + e.data.w / 2, e.y + e.data.h / 2, 10, spec.palette.enemy, spec.feel.particleDensity, 1.0);
      } else {
        applyDamage(state, spec, stage, e.data.label || "敵接触", 1);
      }
    }
  }

  // Turret projectiles
  for (let i = state.projectiles.length - 1; i >= 0; i--) {
    const pr = state.projectiles[i]!;
    pr.x += pr.vx * FIXED_DT;
    pr.y += pr.vy * FIXED_DT;
    pr.life -= 1;
    if (
      pr.life <= 0 ||
      pr.x < -20 ||
      pr.x > stage.width + 20 ||
      rectOverlap(pr.x - pr.radius, pr.y - pr.radius, pr.radius * 2, pr.radius * 2, p.x, p.y, p.w, p.h)
    ) {
      if (rectOverlap(pr.x - pr.radius, pr.y - pr.radius, pr.radius * 2, pr.radius * 2, p.x, p.y, p.w, p.h)) {
        applyDamage(state, spec, stage, "砲台弾", 1);
      }
      state.projectiles.splice(i, 1);
    }
  }

  // Collectibles
  for (const c of stage.collectibles) {
    if (state.collectedIds[c.id]) continue;
    if (rectOverlap(p.x - 4, p.y - 4, p.w + 8, p.h + 8, c.x - 10, c.y - 10, 20, 20)) {
      state.collectedIds[c.id] = true;
      if (c.kind === "coin") {
        state.coinsCollected += 1;
        state.score += 50;
        state.events.push({ type: "coin", x: c.x, y: c.y });
        pushPopup(state, c.x - 8, c.y - 10, "+50", spec.palette.accent);
        spawnParticles(state, c.x, c.y, 5, spec.palette.accent, spec.feel.particleDensity, 0.7);
      } else if (c.kind === "star") {
        state.starsCollected += 1;
        state.score += 250;
        state.events.push({ type: "star", x: c.x, y: c.y });
        pushPopup(state, c.x - 12, c.y - 10, "+250 ★", spec.palette.accent);
        spawnParticles(state, c.x, c.y, 9, spec.palette.accent, spec.feel.particleDensity, 1.0);
      } else if (c.kind === "heart") {
        p.hp = Math.min(p.maxHp, p.hp + 1);
        state.events.push({ type: "powerup", x: c.x, y: c.y });
        pushPopup(state, c.x - 12, c.y - 10, "+1 HP", "#2E6F4E");
        spawnParticles(state, c.x, c.y, 7, "#2E6F4E", spec.feel.particleDensity, 0.8);
      }
    }
  }

  // Goal check
  const g = stage.goal;
  if (rectOverlap(p.x, p.y, p.w, p.h, g.x, g.y, g.w, g.h)) {
    const timeBonus = Math.max(0, Math.round((stage.timeLimitSec - state.stageFrame / 60) * 10));
    state.score += 300 + timeBonus;
    spawnParticles(state, g.x + g.w / 2, g.y + g.h / 2, 16, spec.palette.accent, spec.feel.particleDensity, 1.2);
    if (state.stageIndex + 1 < config.stages.length) {
      state.status = "stage_clear";
      state.stageClearPause = 52;
      state.events.push({ type: "stageClear", x: g.x, y: g.y });
      pushPopup(state, g.x - 10, g.y - 14, "面クリア!", "#2E6F4E");
    } else {
      state.status = "cleared";
      state.events.push({ type: "gameClear", x: g.x, y: g.y });
      pushPopup(state, g.x - 12, g.y - 14, "完全配達!", "#2E6F4E");
    }
  }

  // Smooth camera tracking
  const targetCam = clamp(p.x - 210, 0, Math.max(0, stage.width - 640));
  state.cameraX += (targetCam - state.cameraX) * 0.14;

  updateEffectsOnly(state);

  // Runtime NaN check
  if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || !Number.isFinite(p.vx) || !Number.isFinite(p.vy)) {
    state.runtimeError = "プレイヤー座標がNaNになりました";
    state.status = "gameover";
  }
}

function updateEffectsOnly(state: PlatformerSimState): void {
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const pt = state.particles[i]!;
    pt.x += pt.vx * FIXED_DT;
    pt.y += pt.vy * FIXED_DT;
    pt.vy += 320 * FIXED_DT;
    pt.life -= 1;
    if (pt.life <= 0) state.particles.splice(i, 1);
  }
  for (let i = state.popups.length - 1; i >= 0; i--) {
    const pop = state.popups[i]!;
    pop.y += pop.vy * FIXED_DT;
    pop.life -= 1;
    if (pop.life <= 0) state.popups.splice(i, 1);
  }
}

/**
 * Computes physics-based maximum jump height & horizontal reach (including coyote frames)
 * and flags unreachable gaps/ledges between platforms along the route from spawn to goal.
 */
export function analyzePlatformerReachability(spec: GameSpec): ReachabilityIssue[] {
  const cfg = spec.platformer;
  if (!cfg) return [];
  const pp = cfg.playerParams;
  const maxJumpHeight = (pp.jumpVelocity * pp.jumpVelocity) / (2 * pp.gravity);
  const flightTime = (2 * pp.jumpVelocity) / pp.gravity;
  const coyoteBonus = (pp.coyoteFrames * FIXED_DT) * pp.moveSpeed;
  const maxReachX = pp.moveSpeed * flightTime + coyoteBonus;

  const issues: ReachabilityIssue[] = [];

  cfg.stages.forEach((stage, stageIndex) => {
    // Exclude tiny floating bonus platforms far above, keep main traversal solids/moving/oneway
    const sorted = [...stage.platforms].sort((a, b) => a.x - b.x);
    if (sorted.length === 0) return;

    // Build connected reachability graph via BFS from platforms near spawn
    const reachable = new Set<string>();
    const queue: PlatformEntity[] = [];
    for (const p of sorted) {
      if (p.x <= stage.spawn.x + 120 && p.x + p.w >= stage.spawn.x - 40) {
        reachable.add(p.id);
        queue.push(p);
      }
    }
    if (queue.length === 0 && sorted[0]) {
      reachable.add(sorted[0].id);
      queue.push(sorted[0]);
    }

    const canJumpBetween = (from: PlatformEntity, to: PlatformEntity): boolean => {
      const fromRight = from.x + from.w + (from.kind === "moving" && from.moveAxis === "x" ? (from.moveRange ?? 0) : 0);
      const fromLeft = from.x - (from.kind === "moving" && from.moveAxis === "x" ? (from.moveRange ?? 0) : 0);
      const toLeft = to.x - (to.kind === "moving" && to.moveAxis === "x" ? (to.moveRange ?? 0) : 0);
      const toRight = to.x + to.w + (to.kind === "moving" && to.moveAxis === "x" ? (to.moveRange ?? 0) : 0);

      const gapX = Math.max(0, Math.max(toLeft - fromRight, fromLeft - toRight));
      const fromTop = from.y - (from.kind === "moving" && from.moveAxis === "y" ? (from.moveRange ?? 0) : 0);
      const toTop = to.y - (to.kind === "moving" && to.moveAxis === "y" ? (to.moveRange ?? 0) : 0);
      const climbY = fromTop - toTop; // positive if jumping UP

      const effectiveJumpV = from.kind === "spring" ? Math.max(pp.jumpVelocity, from.springPower ?? 760) : pp.jumpVelocity;
      const effMaxH = (effectiveJumpV * effectiveJumpV) / (2 * pp.gravity);
      const effFlight = (effectiveJumpV + Math.sqrt(Math.max(0, effectiveJumpV * effectiveJumpV + 2 * pp.gravity * Math.max(-effMaxH + 2, -climbY)))) / pp.gravity;
      const effReachX = pp.moveSpeed * effFlight + coyoteBonus;

      return climbY <= effMaxH * 0.94 && gapX <= effReachX * 0.88;
    };

    while (queue.length > 0) {
      const curr = queue.shift()!;
      for (const next of sorted) {
        if (reachable.has(next.id)) continue;
        if (canJumpBetween(curr, next)) {
          reachable.add(next.id);
          queue.push(next);
        }
      }
    }

    // Check if goal lies on or near any reachable platform
    const goalReachable = sorted.some((p) => {
      if (!reachable.has(p.id)) return false;
      const horizOk =
        stage.goal.x + stage.goal.w >= p.x - maxReachX * 0.65 &&
        stage.goal.x <= p.x + p.w + maxReachX * 0.65;
      const vertOk = p.y - (stage.goal.y + stage.goal.h) <= maxJumpHeight;
      return horizOk && vertOk;
    });

    if (!goalReachable) {
      // Find the widest gap between reachable frontier and nearest unreachable rightward platform
      let bestFrom = sorted[0]!;
      let bestTo = sorted[sorted.length - 1]!;
      let bestDist = Infinity;

      for (const from of sorted) {
        if (!reachable.has(from.id)) continue;
        for (const to of sorted) {
          if (reachable.has(to.id)) continue;
          const gap = to.x - (from.x + from.w);
          if (gap >= 0 && gap < bestDist) {
            bestDist = gap;
            bestFrom = from;
            bestTo = to;
          }
        }
      }

      const gapX = Math.max(0, Math.round(bestTo.x - (bestFrom.x + bestFrom.w)));
      const deltaY = Math.round(bestFrom.y - bestTo.y);
      issues.push({
        stageIndex,
        stageName: stage.name,
        fromPlatformId: bestFrom.id,
        toPlatformId: bestTo.id,
        gapX,
        maxReachX: Math.round(maxReachX),
        deltaY,
        maxJumpHeight: Math.round(maxJumpHeight),
        message:
          gapX > maxReachX * 0.88
            ? `${stage.name}: 「${bestFrom.label}」→「${bestTo.label}」の隙間が ${gapX}px あり、最大跳躍距離（約${Math.round(maxReachX * 0.88)}px）を超えています`
            : `${stage.name}: 「${bestFrom.label}」→「${bestTo.label}」の高低差（${deltaY}px）が最大到達高度（約${Math.round(maxJumpHeight * 0.94)}px）を超えています`,
      });
    }
  });

  return issues;
}
