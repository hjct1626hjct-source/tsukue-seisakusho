import { FIXED_DT } from "./platformer-sim";
import { clamp, stepRng } from "./rng";
import type {
  BulletPattern,
  GameSpec,
  InputState,
  PowerUpKind,
  ShooterSimState,
  ShooterWave,
} from "./types";

const PLAYER_RADIUS = 13;

function spawnWaveEnemies(state: ShooterSimState, wave: ShooterWave): void {
  state.enemies = wave.spawns.map((s) => ({
    id: s.id,
    label: s.label,
    kind: s.kind,
    x: s.x,
    y: s.y,
    vx: 0,
    vy: 0,
    radius: s.kind === "spiral" || s.kind === "splitter" ? 19 : 15,
    hp: s.hp,
    maxHp: s.hp,
    speed: s.speed,
    bulletPattern: s.bulletPattern,
    fireIntervalFrames: s.fireIntervalFrames,
    bulletSpeed: s.bulletSpeed,
    dropPowerUp: s.dropPowerUp,
    fireTimer: Math.max(25, Math.floor(s.fireIntervalFrames * 0.7)),
    angle: 0,
    originX: s.x,
    originY: s.y,
    hurtTimer: 0,
    alive: true,
  }));
  state.waveBannerTimer = 90;
}

export function createShooterState(
  spec: GameSpec,
  waveIndex = 0,
  seed = 54321
): ShooterSimState {
  const cfg = spec.shooter;
  if (!cfg || cfg.waves.length === 0) {
    throw new Error("shooter設定が存在しません");
  }
  const safeWaveIdx = clamp(Math.floor(waveIndex), 0, cfg.waves.length - 1);
  const startBossDirectly = waveIndex >= cfg.waves.length;

  const state: ShooterSimState = {
    genre: "shooter",
    status: "playing",
    frame: 0,
    waveIndex: startBossDirectly ? cfg.waves.length : safeWaveIdx,
    waveBannerTimer: 90,
    score: 0,
    grazeCount: 0,
    combo: 0,
    comboTimer: 0,
    hitStopTimer: 0,
    shakeTimer: 0,
    shakeMag: 0,
    blinkTimer: 150,
    player: {
      x: cfg.arenaWidth / 2,
      y: cfg.arenaHeight - 86,
      vx: 0,
      vy: 0,
      aimX: 0,
      aimY: -1,
      hp: cfg.playerParams.maxHp,
      maxHp: cfg.playerParams.maxHp,
      invulnTimer: 0,
      fireCooldown: 0,
      dashCooldown: 0,
      dashActiveTimer: 0,
      dashDirX: 0,
      dashDirY: -1,
      spreadTimer: 0,
      rapidTimer: 0,
      shield: 0,
      trail: [],
    },
    enemies: [],
    boss: {
      active: startBossDirectly,
      defeated: false,
      name: cfg.boss.name,
      x: cfg.boss.x,
      y: cfg.boss.y,
      radius: 36,
      hp: cfg.boss.hp,
      maxHp: cfg.boss.hp,
      speed: cfg.boss.speed,
      phase: 1,
      fireTimer: 50,
      hurtTimer: 0,
      moveAngle: 0,
      spiralAngle: 0,
      phaseBannerTimer: 0,
    },
    powerUps: [],
    projectiles: [],
    particles: [],
    popups: [],
    deaths: [],
    events: [],
    nextProjId: 1,
    nextPowerUpId: 1,
    rngState: seed >>> 0,
    runtimeError: null,
  };

  if (!startBossDirectly) {
    spawnWaveEnemies(state, cfg.waves[safeWaveIdx]!);
  } else {
    state.boss.phaseBannerTimer = 90;
  }

  return state;
}

function spawnParticles(
  state: ShooterSimState,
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
    const spd = (50 + r2.value * 160) * speedScale;
    state.particles.push({
      x,
      y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      life: 16 + Math.floor(r2.value * 18),
      maxLife: 34,
      size: 2.5 + r1.value * 3.5,
      color,
    });
  }
}

function pushPopup(
  state: ShooterSimState,
  x: number,
  y: number,
  text: string,
  color: string
): void {
  if (state.popups.length > 22) state.popups.shift();
  state.popups.push({ x, y, vy: -42, text, color, life: 44, maxLife: 44 });
}

function emitEnemyPattern(
  state: ShooterSimState,
  pattern: BulletPattern,
  sx: number,
  sy: number,
  speed: number,
  spiralOffset = 0
): void {
  const dx = state.player.x - sx;
  const dy = state.player.y - sy;
  const baseAngle = Math.atan2(dy, dx);

  const pushBullet = (angle: number, spdMul = 1, radius = 5.5) => {
    if (state.projectiles.length > 160) return;
    state.projectiles.push({
      id: state.nextProjId++,
      x: sx,
      y: sy,
      vx: Math.cos(angle) * speed * spdMul,
      vy: Math.sin(angle) * speed * spdMul,
      radius,
      fromPlayer: false,
      damage: 1,
      grazed: false,
      life: 280,
    });
  };

  if (pattern === "aimed") {
    pushBullet(baseAngle, 1, 6);
  } else if (pattern === "spread3") {
    for (const off of [-0.26, 0, 0.26]) {
      pushBullet(baseAngle + off, 1, 5.5);
    }
  } else if (pattern === "ring8") {
    for (let i = 0; i < 8; i++) {
      pushBullet(spiralOffset + (Math.PI * 2 * i) / 8, 0.85, 5.5);
    }
  } else if (pattern === "spiral") {
    for (let i = 0; i < 5; i++) {
      pushBullet(spiralOffset + (Math.PI * 2 * i) / 5, 0.9, 5.5);
    }
  }
}

function damagePlayer(state: ShooterSimState, spec: GameSpec, cause: string): void {
  const p = state.player;
  if (p.invulnTimer > 0 || p.dashActiveTimer > 0 || state.status !== "playing") return;

  if (p.shield > 0) {
    p.shield -= 1;
    p.invulnTimer = 50;
    state.shakeTimer = 8;
    state.shakeMag = 4 * spec.feel.screenShake;
    pushPopup(state, p.x - 16, p.y - 20, "障壁ガード", "#1F5C73");
    spawnParticles(state, p.x, p.y, 10, "#1F5C73", spec.feel.particleDensity, 1.0);
    return;
  }

  p.hp -= 1;
  p.invulnTimer = 64;
  state.combo = 0;
  state.hitStopTimer = Math.max(state.hitStopTimer, spec.feel.hitStopFrames);
  state.shakeTimer = 14;
  state.shakeMag = 6 * spec.feel.screenShake;
  state.events.push({ type: "hit", x: p.x, y: p.y });
  pushPopup(state, p.x - 12, p.y - 18, "-1 HP", spec.palette.hazard);
  spawnParticles(state, p.x, p.y, 12, spec.palette.hazard, spec.feel.particleDensity, 1.15);

  if (p.hp <= 0) {
    p.hp = 0;
    state.status = "gameover";
    state.deaths.push({
      stageIndex: state.waveIndex,
      x: Math.round(p.x),
      y: Math.round(p.y),
      cause,
      frame: state.frame,
    });
    state.events.push({ type: "gameOver", x: p.x, y: p.y });
  }
}

function dropItem(state: ShooterSimState, kind: PowerUpKind, x: number, y: number): void {
  state.powerUps.push({
    id: state.nextPowerUpId++,
    kind,
    x,
    y,
    vy: 56,
    life: 600,
  });
}

export function stepShooter(
  state: ShooterSimState,
  spec: GameSpec,
  input: InputState
): void {
  state.events.length = 0;
  if (state.status === "cleared" || state.status === "gameover") {
    updateEffects(state);
    return;
  }

  const cfg = spec.shooter!;
  const pp = cfg.playerParams;

  state.frame += 1;
  if (state.waveBannerTimer > 0) state.waveBannerTimer -= 1;
  if (state.boss.phaseBannerTimer > 0) state.boss.phaseBannerTimer -= 1;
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

  const p = state.player;
  if (p.invulnTimer > 0) p.invulnTimer -= 1;
  if (p.fireCooldown > 0) p.fireCooldown -= 1;
  if (p.dashCooldown > 0) p.dashCooldown -= 1;
  if (p.spreadTimer > 0) p.spreadTimer -= 1;
  if (p.rapidTimer > 0) p.rapidTimer -= 1;

  // Player movement
  let ix = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  let iy = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  const ilen = Math.hypot(ix, iy);
  if (ilen > 0) {
    ix /= ilen;
    iy /= ilen;
    p.aimX = ix;
    p.aimY = iy;
  }

  if (input.dashPressed && p.dashCooldown <= 0 && p.dashActiveTimer <= 0) {
    p.dashActiveTimer = 12;
    p.dashCooldown = pp.dashCooldownFrames;
    p.dashDirX = ilen > 0 ? ix : 0;
    p.dashDirY = ilen > 0 ? iy : -1;
    state.events.push({ type: "dash", x: p.x, y: p.y });
    spawnParticles(state, p.x, p.y, 7, spec.palette.accent, spec.feel.particleDensity, 0.85);
  }

  if (p.dashActiveTimer > 0) {
    p.dashActiveTimer -= 1;
    p.vx = p.dashDirX * pp.moveSpeed * 2.5;
    p.vy = p.dashDirY * pp.moveSpeed * 2.5;
  } else {
    p.vx = ix * pp.moveSpeed;
    p.vy = iy * pp.moveSpeed;
  }

  p.x = clamp(p.x + p.vx * FIXED_DT, 24, cfg.arenaWidth - 24);
  p.y = clamp(p.y + p.vy * FIXED_DT, 28, cfg.arenaHeight - 24);

  // Resolve obstacle collisions for player
  for (const obs of cfg.obstacles) {
    const cx = clamp(p.x, obs.x, obs.x + obs.w);
    const cy = clamp(p.y, obs.y, obs.y + obs.h);
    const dx = p.x - cx;
    const dy = p.y - cy;
    const dist = Math.hypot(dx, dy);
    if (dist < PLAYER_RADIUS) {
      if (dist > 0.001) {
        const push = PLAYER_RADIUS - dist;
        p.x = clamp(p.x + (dx / dist) * push, 24, cfg.arenaWidth - 24);
        p.y = clamp(p.y + (dy / dist) * push, 28, cfg.arenaHeight - 24);
      } else {
        p.y = obs.y + obs.h + PLAYER_RADIUS;
      }
    }
  }

  // Trail
  if (spec.feel.trailLength > 0 && (Math.hypot(p.vx, p.vy) > 100 || p.dashActiveTimer > 0)) {
    p.trail.unshift({ x: p.x, y: p.y, alpha: p.dashActiveTimer > 0 ? 0.65 : 0.35 });
    if (p.trail.length > spec.feel.trailLength) p.trail.length = spec.feel.trailLength;
  }
  for (let i = p.trail.length - 1; i >= 0; i--) {
    p.trail[i]!.alpha -= 0.09;
    if (p.trail[i]!.alpha <= 0) p.trail.splice(i, 1);
  }

  // Shooting (manual fire OR auto fire when holding jump/fire)
  if ((input.fire || input.jump) && p.fireCooldown <= 0) {
    const cooldown = p.rapidTimer > 0 ? Math.max(3, Math.floor(pp.fireIntervalFrames * 0.58)) : pp.fireIntervalFrames;
    p.fireCooldown = cooldown;
    const angles = p.spreadTimer > 0 ? [-Math.PI / 2 - 0.18, -Math.PI / 2, -Math.PI / 2 + 0.18] : [-Math.PI / 2];
    for (const ang of angles) {
      state.projectiles.push({
        id: state.nextProjId++,
        x: p.x,
        y: p.y - 12,
        vx: Math.cos(ang) * pp.bulletSpeed,
        vy: Math.sin(ang) * pp.bulletSpeed,
        radius: 5,
        fromPlayer: true,
        damage: pp.bulletDamage,
        life: 110,
      });
    }
    state.events.push({ type: "shoot", x: p.x, y: p.y });
  }

  // Update Enemies
  for (const e of state.enemies) {
    if (!e.alive) continue;
    if (e.hurtTimer > 0) e.hurtTimer -= 1;
    e.angle += FIXED_DT * 2.2;

    if (e.kind === "chaser") {
      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const d = Math.max(1, Math.hypot(dx, dy));
      e.vx = (dx / d) * e.speed;
      e.vy = (dy / d) * e.speed;
    } else if (e.kind === "orbiter") {
      e.vx = Math.cos(e.angle) * e.speed * 1.15;
      e.vy = Math.sin(e.angle * 0.8) * e.speed * 0.5;
    } else if (e.kind === "sniper") {
      const targetX = clamp(p.x + Math.sin(e.angle * 0.7) * 140, 48, cfg.arenaWidth - 48);
      e.vx = clamp((targetX - e.x) * 1.4, -e.speed, e.speed);
      e.vy = Math.sin(e.angle * 0.5) * 18;
    } else if (e.kind === "spiral") {
      e.vx = Math.cos(e.angle * 0.65) * e.speed * 0.8;
      e.vy = Math.sin(e.angle * 0.9) * e.speed * 0.65;
    } else {
      // splitter drifts downward slowly toward mid arena
      e.vx = Math.sin(e.angle) * e.speed;
      e.vy = e.y < 210 ? e.speed * 0.45 : Math.cos(e.angle) * 20;
    }

    e.x = clamp(e.x + e.vx * FIXED_DT, 28, cfg.arenaWidth - 28);
    e.y = clamp(e.y + e.vy * FIXED_DT, 36, cfg.arenaHeight - 80);

    e.fireTimer -= 1;
    if (e.fireTimer <= 0) {
      e.fireTimer = e.fireIntervalFrames;
      emitEnemyPattern(state, e.bulletPattern, e.x, e.y, e.bulletSpeed, e.angle);
    }

    if (Math.hypot(p.x - e.x, p.y - e.y) < e.radius + pp.hitboxRadius) {
      damagePlayer(state, spec, e.label || "敵体当たり");
    }
  }

  // Update Boss
  if (state.boss.active && !state.boss.defeated) {
    const b = state.boss;
    if (b.hurtTimer > 0) b.hurtTimer -= 1;
    b.moveAngle += FIXED_DT * (b.phase === 2 ? 1.5 : 0.95);
    b.spiralAngle += FIXED_DT * (b.phase === 2 ? 1.9 : 1.0);
    const targetX = cfg.arenaWidth / 2 + Math.sin(b.moveAngle) * (cfg.arenaWidth * 0.3);
    const targetY = 112 + Math.sin(b.moveAngle * 2) * 32;
    b.x += (targetX - b.x) * 0.06;
    b.y += (targetY - b.y) * 0.06;

    // Phase 2 shift at 50% HP
    if (b.phase === 1 && b.hp <= b.maxHp * 0.5) {
      b.phase = 2;
      b.phaseBannerTimer = 95;
      state.hitStopTimer = 8;
      state.shakeTimer = 18;
      state.shakeMag = 7 * spec.feel.screenShake;
      state.events.push({ type: "bossPhase2", x: b.x, y: b.y });
      pushPopup(state, b.x - 42, b.y - 40, "第2形態!", spec.palette.hazard);
      spawnParticles(state, b.x, b.y, 18, spec.palette.accent, spec.feel.particleDensity, 1.3);
    }

    b.fireTimer -= 1;
    if (b.fireTimer <= 0) {
      b.fireTimer = Math.max(
        18,
        Math.round(cfg.boss.fireIntervalFrames * (b.phase === 2 ? 0.78 : 1))
      );
      emitEnemyPattern(
        state,
        b.phase === 2 ? cfg.boss.phase2Pattern : cfg.boss.phase1Pattern,
        b.x,
        b.y + 12,
        cfg.boss.bulletSpeed * (b.phase === 2 ? 1.12 : 1),
        b.spiralAngle
      );
    }

    if (Math.hypot(p.x - b.x, p.y - b.y) < b.radius + pp.hitboxRadius) {
      damagePlayer(state, spec, b.name);
    }
  }

  // Update projectiles
  for (let i = state.projectiles.length - 1; i >= 0; i--) {
    const pr = state.projectiles[i]!;
    pr.x += pr.vx * FIXED_DT;
    pr.y += pr.vy * FIXED_DT;
    pr.life -= 1;

    if (
      pr.life <= 0 ||
      pr.x < -20 ||
      pr.x > cfg.arenaWidth + 20 ||
      pr.y < -20 ||
      pr.y > cfg.arenaHeight + 20
    ) {
      state.projectiles.splice(i, 1);
      continue;
    }

    // Obstacles absorb bullets
    let hitObs = false;
    for (const obs of cfg.obstacles) {
      if (pr.x >= obs.x && pr.x <= obs.x + obs.w && pr.y >= obs.y && pr.y <= obs.y + obs.h) {
        hitObs = true;
        break;
      }
    }
    if (hitObs) {
      spawnParticles(state, pr.x, pr.y, 2, spec.palette.terrain, spec.feel.particleDensity, 0.45);
      state.projectiles.splice(i, 1);
      continue;
    }

    if (pr.fromPlayer) {
      let consumed = false;
      for (const e of state.enemies) {
        if (!e.alive) continue;
        if (Math.hypot(pr.x - e.x, pr.y - e.y) <= e.radius + pr.radius) {
          e.hp -= pr.damage;
          e.hurtTimer = 5;
          consumed = true;
          if (e.hp <= 0) {
            e.alive = false;
            state.combo += 1;
            state.comboTimer = 150;
            const gain = (e.isMini ? 80 : 180) * Math.min(5, state.combo);
            state.score += gain;
            state.hitStopTimer = Math.max(state.hitStopTimer, Math.min(4, spec.feel.hitStopFrames));
            state.shakeTimer = 6;
            state.shakeMag = 3 * spec.feel.screenShake;
            state.events.push({ type: "enemyDown", x: e.x, y: e.y, value: gain });
            pushPopup(state, e.x - 10, e.y - 10, `+${gain}`, spec.palette.accent);
            spawnParticles(state, e.x, e.y, 10, spec.palette.enemy, spec.feel.particleDensity, 1.0);

            if (e.dropPowerUp) {
              dropItem(state, e.dropPowerUp, e.x, e.y);
            }
            // Splitter spawns 2 mini chasers
            if (e.kind === "splitter" && !e.isMini && state.enemies.length < 22) {
              for (const side of [-1, 1]) {
                state.enemies.push({
                  id: `${e.id}-m${side}`,
                  label: "子星屑",
                  kind: "chaser",
                  x: clamp(e.x + side * 22, 30, cfg.arenaWidth - 30),
                  y: e.y,
                  vx: 0,
                  vy: 0,
                  radius: 10,
                  hp: 18,
                  maxHp: 18,
                  speed: e.speed * 1.15,
                  bulletPattern: "aimed",
                  fireIntervalFrames: 110,
                  bulletSpeed: e.bulletSpeed * 0.9,
                  fireTimer: 70,
                  angle: 0,
                  originX: e.x,
                  originY: e.y,
                  hurtTimer: 0,
                  alive: true,
                  isMini: true,
                });
              }
            }
          }
          break;
        }
      }

      if (!consumed && state.boss.active && !state.boss.defeated) {
        const b = state.boss;
        if (Math.hypot(pr.x - b.x, pr.y - b.y) <= b.radius + pr.radius) {
          b.hp -= pr.damage;
          b.hurtTimer = 4;
          consumed = true;
          state.score += 10;
          if (b.hp <= 0) {
            b.hp = 0;
            b.defeated = true;
            state.score += 1500;
            state.hitStopTimer = 10;
            state.shakeTimer = 24;
            state.shakeMag = 8 * spec.feel.screenShake;
            state.status = "cleared";
            state.projectiles = state.projectiles.filter((x) => x.fromPlayer);
            spawnParticles(state, b.x, b.y, 26, spec.palette.accent, spec.feel.particleDensity, 1.5);
            pushPopup(state, b.x - 28, b.y - 20, "撃破 +1500", "#2E6F4E");
            state.events.push({ type: "gameClear", x: b.x, y: b.y });
            break;
          }
        }
      }

      if (consumed) {
        state.projectiles.splice(i, 1);
      }
    } else {
      const dist = Math.hypot(pr.x - p.x, pr.y - p.y);
      if (dist <= pp.hitboxRadius + pr.radius) {
        damagePlayer(state, spec, "敵弾");
        state.projectiles.splice(i, 1);
      } else if (!pr.grazed && dist <= pp.hitboxRadius + pr.radius + 16 && p.invulnTimer <= 0) {
        pr.grazed = true;
        state.grazeCount += 1;
        state.score += 20;
        state.events.push({ type: "graze", x: p.x, y: p.y });
      }
    }
  }

  // Update PowerUps
  for (let i = state.powerUps.length - 1; i >= 0; i--) {
    const item = state.powerUps[i]!;
    item.y += item.vy * FIXED_DT;
    item.life -= 1;
    if (Math.hypot(item.x - p.x, item.y - p.y) < 26) {
      if (item.kind === "spread") {
        p.spreadTimer = 600;
        pushPopup(state, p.x - 20, p.y - 20, "3方向弾!", spec.palette.accent);
      } else if (item.kind === "rapid") {
        p.rapidTimer = 540;
        pushPopup(state, p.x - 20, p.y - 20, "連射強化!", spec.palette.accent);
      } else if (item.kind === "shield") {
        p.shield = Math.min(2, p.shield + 1);
        pushPopup(state, p.x - 16, p.y - 20, "障壁+1", "#1F5C73");
      } else {
        p.hp = Math.min(p.maxHp, p.hp + 1);
        pushPopup(state, p.x - 16, p.y - 20, "HP+1", "#2E6F4E");
      }
      state.events.push({ type: "powerup", x: item.x, y: item.y });
      spawnParticles(state, item.x, item.y, 8, spec.palette.accent, spec.feel.particleDensity, 0.85);
      state.powerUps.splice(i, 1);
      continue;
    }
    if (item.y > cfg.arenaHeight + 24 || item.life <= 0) {
      state.powerUps.splice(i, 1);
    }
  }

  // Wave progression
  if (!state.boss.active && state.enemies.every((e) => !e.alive)) {
    state.waveIndex += 1;
    if (state.waveIndex < cfg.waves.length) {
      state.score += 200;
      state.events.push({ type: "stageClear", x: cfg.arenaWidth / 2, y: cfg.arenaHeight / 2 });
      spawnWaveEnemies(state, cfg.waves[state.waveIndex]!);
    } else {
      state.boss.active = true;
      state.boss.phaseBannerTimer = 110;
      state.projectiles = state.projectiles.filter((x) => x.fromPlayer);
      pushPopup(state, cfg.arenaWidth / 2 - 40, 120, "大ボス出現!", spec.palette.hazard);
      state.events.push({ type: "bossPhase2", x: state.boss.x, y: state.boss.y });
    }
  }

  updateEffects(state);

  if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) {
    state.runtimeError = "プレイヤー座標がNaNになりました";
    state.status = "gameover";
  }
}

function updateEffects(state: ShooterSimState): void {
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const pt = state.particles[i]!;
    pt.x += pt.vx * FIXED_DT;
    pt.y += pt.vy * FIXED_DT;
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
