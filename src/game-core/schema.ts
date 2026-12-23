import { z } from "zod";
import { clamp } from "./rng";
import type {
  GameSpec,
  PaletteSpec,
  PlatformerConfig,
  ShooterConfig,
} from "./types";

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

function sanitizeText(raw: unknown, fallback: string, maxLen = 120): string {
  if (typeof raw !== "string") return fallback;
  const stripped = Array.from(raw)
    .map((ch) => {
      const code = ch.charCodeAt(0);
      return code < 32 || code === 127 ? " " : ch;
    })
    .join("")
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return stripped.length > 0 ? stripped.slice(0, maxLen) : fallback;
}

function sanitizeHex(raw: unknown, fallback: string): string {
  if (typeof raw !== "string") return fallback;
  const trimmed = raw.trim();
  return HEX_COLOR_RE.test(trimmed) ? trimmed.toUpperCase() : fallback;
}

function clampNum(raw: unknown, fallback: number, min: number, max: number): number {
  const n = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(n)) return clamp(fallback, min, max);
  return clamp(n, min, max);
}

function clampInt(raw: unknown, fallback: number, min: number, max: number): number {
  return Math.round(clampNum(raw, fallback, min, max));
}

function safeId(raw: unknown, fallback: string): string {
  if (typeof raw !== "string") return fallback;
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 48);
  return cleaned.length > 0 ? cleaned : fallback;
}

export const defaultPalette: PaletteSpec = {
  bg: "#F4EDE1",
  terrain: "#4A5A4D",
  player: "#C83E2B",
  enemy: "#2C4257",
  accent: "#D48A28",
  hazard: "#9E2A2B",
  ink: "#2A241E",
};

const paletteSchema = z.object({
  bg: z.string(),
  terrain: z.string(),
  player: z.string(),
  enemy: z.string(),
  accent: z.string(),
  hazard: z.string(),
  ink: z.string(),
});

const gameSpecBaseSchema = z.object({
  schemaVersion: z.number().optional(),
  id: z.string(),
  title: z.string(),
  subtitle: z.string().optional(),
  genre: z.enum(["platformer", "shooter"]),
  pitch: z.string().optional(),
  heroName: z.string().optional(),
  heroQuote: z.string().optional(),
  palette: paletteSchema.optional(),
  feel: z
    .object({
      screenShake: z.number().optional(),
      hitStopFrames: z.number().optional(),
      trailLength: z.number().optional(),
      particleDensity: z.number().optional(),
    })
    .optional(),
  sound: z
    .object({
      tempoBpm: z.number().optional(),
      waveType: z.enum(["triangle", "square", "sine", "sawtooth"]).optional(),
      sfxVolume: z.number().optional(),
      bgmVolume: z.number().optional(),
      scale: z.enum(["major", "minor", "pentatonic", "yo"]).optional(),
    })
    .optional(),
  passCriteria: z
    .object({
      minClearRate: z.number().optional(),
      maxStuckRate: z.number().optional(),
      forbidIdleWin: z.boolean().optional(),
      maxRuntimeErrors: z.number().optional(),
    })
    .optional(),
  platformer: z.unknown().optional(),
  shooter: z.unknown().optional(),
});

function normalizePlatformer(raw: unknown): PlatformerConfig {
  const obj = typeof raw === "object" && raw !== null ? (raw as Record<string, unknown>) : {};
  const pp =
    typeof obj.playerParams === "object" && obj.playerParams !== null
      ? (obj.playerParams as Record<string, unknown>)
      : {};

  const playerParams = {
    moveSpeed: clampNum(pp.moveSpeed, 245, 110, 420),
    accel: clampNum(pp.accel, 1650, 400, 3600),
    airAccel: clampNum(pp.airAccel, 1180, 300, 2800),
    friction: clampNum(pp.friction, 1500, 300, 3600),
    gravity: clampNum(pp.gravity, 1280, 600, 2200),
    jumpVelocity: clampNum(pp.jumpVelocity, 540, 280, 820),
    coyoteFrames: clampInt(pp.coyoteFrames, 8, 0, 18),
    jumpBufferFrames: clampInt(pp.jumpBufferFrames, 8, 0, 18),
    maxHp: clampInt(pp.maxHp, 3, 1, 9),
  };

  const rawStages = Array.isArray(obj.stages) ? obj.stages.slice(0, 5) : [];
  const stages = rawStages.map((stRaw, sIdx) => {
    const st = typeof stRaw === "object" && stRaw !== null ? (stRaw as Record<string, unknown>) : {};
    const width = clampNum(st.width, 1800, 900, 3800);
    const height = clampNum(st.height, 540, 420, 680);

    const rawPlatforms = Array.isArray(st.platforms) ? st.platforms.slice(0, 48) : [];
    const platforms = rawPlatforms.map((pRaw, i) => {
      const p = typeof pRaw === "object" && pRaw !== null ? (pRaw as Record<string, unknown>) : {};
      const kind =
        p.kind === "moving" || p.kind === "oneway" || p.kind === "spring" ? p.kind : "solid";
      return {
        id: safeId(p.id, `s${sIdx}-p${i}`),
        label: sanitizeText(p.label, `足場 ${i + 1}`, 32),
        kind: kind as "solid" | "moving" | "oneway" | "spring",
        x: clampNum(p.x, 0, -40, width - 40),
        y: clampNum(p.y, height - 60, 80, height - 20),
        w: clampNum(p.w, 180, 32, 1200),
        h: clampNum(p.h, 28, 12, 220),
        ...(kind === "moving"
          ? {
              moveAxis: (p.moveAxis === "y" ? "y" : "x") as "x" | "y",
              moveRange: clampNum(p.moveRange, 80, 20, 260),
              moveSpeed: clampNum(p.moveSpeed, 1.4, 0.3, 4.5),
            }
          : {}),
        ...(kind === "spring"
          ? {
              springPower: clampNum(p.springPower, 740, 480, 1080),
            }
          : {}),
      };
    });

    if (platforms.length === 0) {
      platforms.push({
        id: `s${sIdx}-p0`,
        label: "スタート床",
        kind: "solid",
        x: 0,
        y: height - 64,
        w: 640,
        h: 64,
      });
    }

    const rawEnemies = Array.isArray(st.enemies) ? st.enemies.slice(0, 24) : [];
    const enemies = rawEnemies.map((eRaw, i) => {
      const e = typeof eRaw === "object" && eRaw !== null ? (eRaw as Record<string, unknown>) : {};
      const kind = e.kind === "hopper" || e.kind === "turret" ? e.kind : "walker";
      return {
        id: safeId(e.id, `s${sIdx}-e${i}`),
        label: sanitizeText(e.label, `敵 ${i + 1}`, 32),
        kind: kind as "walker" | "hopper" | "turret",
        x: clampNum(e.x, 380, 60, width - 60),
        y: clampNum(e.y, height - 96, 60, height - 30),
        w: clampNum(e.w, 30, 18, 64),
        h: clampNum(e.h, 30, 18, 64),
        patrolRange: clampNum(e.patrolRange, 80, 0, 320),
        speed: clampNum(e.speed, 68, 0, 240),
        ...(kind === "turret"
          ? {
              fireIntervalFrames: clampInt(e.fireIntervalFrames, 110, 35, 300),
              bulletSpeed: clampNum(e.bulletSpeed, 210, 80, 440),
            }
          : {}),
      };
    });

    const rawHazards = Array.isArray(st.hazards) ? st.hazards.slice(0, 24) : [];
    const hazards = rawHazards.map((hRaw, i) => {
      const h = typeof hRaw === "object" && hRaw !== null ? (hRaw as Record<string, unknown>) : {};
      return {
        id: safeId(h.id, `s${sIdx}-h${i}`),
        label: sanitizeText(h.label, `トゲ床 ${i + 1}`, 32),
        kind: "spikes" as const,
        x: clampNum(h.x, 320, 40, width - 40),
        y: clampNum(h.y, height - 80, 60, height - 16),
        w: clampNum(h.w, 48, 20, 280),
        h: clampNum(h.h, 18, 10, 40),
      };
    });

    const rawCollectibles = Array.isArray(st.collectibles) ? st.collectibles.slice(0, 40) : [];
    const collectibles = rawCollectibles.map((cRaw, i) => {
      const c = typeof cRaw === "object" && cRaw !== null ? (cRaw as Record<string, unknown>) : {};
      const kind = c.kind === "heart" || c.kind === "star" ? c.kind : "coin";
      return {
        id: safeId(c.id, `s${sIdx}-c${i}`),
        label: sanitizeText(c.label, kind === "heart" ? "回復ハート" : kind === "star" ? "星印" : "切手コイン", 32),
        kind: kind as "coin" | "heart" | "star",
        x: clampNum(c.x, 240, 20, width - 20),
        y: clampNum(c.y, height - 130, 40, height - 30),
      };
    });

    const spawnRaw = typeof st.spawn === "object" && st.spawn !== null ? (st.spawn as Record<string, unknown>) : {};
    const goalRaw = typeof st.goal === "object" && st.goal !== null ? (st.goal as Record<string, unknown>) : {};

    return {
      id: safeId(st.id, `stage-${sIdx + 1}`),
      name: sanitizeText(st.name, `第${sIdx + 1}面`, 40),
      width,
      height,
      timeLimitSec: clampInt(st.timeLimitSec, 90, 30, 240),
      spawn: {
        x: clampNum(spawnRaw.x, 72, 24, Math.min(300, width - 100)),
        y: clampNum(spawnRaw.y, height - 140, 40, height - 80),
      },
      goal: {
        x: clampNum(goalRaw.x, width - 120, 200, width - 56),
        y: clampNum(goalRaw.y, height - 144, 60, height - 70),
        w: clampNum(goalRaw.w, 46, 30, 90),
        h: clampNum(goalRaw.h, 80, 40, 140),
      },
      platforms,
      enemies,
      hazards,
      collectibles,
    };
  });

  if (stages.length === 0) {
    stages.push({
      id: "stage-1",
      name: "第1面 試作コース",
      width: 1200,
      height: 540,
      timeLimitSec: 90,
      spawn: { x: 64, y: 400 },
      goal: { x: 1080, y: 396, w: 46, h: 80 },
      platforms: [
        { id: "s0-p0", label: "スタート床", kind: "solid", x: 0, y: 476, w: 1200, h: 64 },
      ],
      enemies: [],
      hazards: [],
      collectibles: [],
    });
  }

  return { playerParams, stages };
}

function normalizeShooter(raw: unknown): ShooterConfig {
  const obj = typeof raw === "object" && raw !== null ? (raw as Record<string, unknown>) : {};
  const arenaWidth = clampNum(obj.arenaWidth, 640, 480, 800);
  const arenaHeight = clampNum(obj.arenaHeight, 540, 400, 660);
  const pp =
    typeof obj.playerParams === "object" && obj.playerParams !== null
      ? (obj.playerParams as Record<string, unknown>)
      : {};

  const playerParams = {
    moveSpeed: clampNum(pp.moveSpeed, 250, 120, 420),
    fireIntervalFrames: clampInt(pp.fireIntervalFrames, 7, 3, 24),
    bulletSpeed: clampNum(pp.bulletSpeed, 560, 260, 900),
    bulletDamage: clampNum(pp.bulletDamage, 12, 4, 40),
    maxHp: clampInt(pp.maxHp, 5, 1, 10),
    dashCooldownFrames: clampInt(pp.dashCooldownFrames, 68, 25, 180),
    hitboxRadius: clampNum(pp.hitboxRadius, 9, 4, 18),
  };

  const validPattern = (p: unknown) =>
    p === "aimed" || p === "spread3" || p === "ring8" || p === "spiral" ? p : "aimed";
  const validPower = (p: unknown): "spread" | "rapid" | "shield" | "heal" | undefined =>
    p === "spread" || p === "rapid" || p === "shield" || p === "heal" ? p : undefined;

  const rawWaves = Array.isArray(obj.waves) ? obj.waves.slice(0, 8) : [];
  const waves = rawWaves.map((wRaw, wIdx) => {
    const w = typeof wRaw === "object" && wRaw !== null ? (wRaw as Record<string, unknown>) : {};
    const rawSpawns = Array.isArray(w.spawns) ? w.spawns.slice(0, 18) : [];
    const spawns = rawSpawns.map((sRaw, i) => {
      const s = typeof sRaw === "object" && sRaw !== null ? (sRaw as Record<string, unknown>) : {};
      const kind =
        s.kind === "chaser" ||
        s.kind === "orbiter" ||
        s.kind === "sniper" ||
        s.kind === "spiral" ||
        s.kind === "splitter"
          ? s.kind
          : "chaser";
      const dropPowerUp = validPower(s.dropPowerUp);
      return {
        id: safeId(s.id, `w${wIdx}-e${i}`),
        label: sanitizeText(s.label, `敵 ${i + 1}`, 32),
        kind: kind as "chaser" | "orbiter" | "sniper" | "spiral" | "splitter",
        x: clampNum(s.x, 120 + (i % 5) * 90, 40, arenaWidth - 40),
        y: clampNum(s.y, 85 + Math.floor(i / 5) * 60, 40, arenaHeight * 0.6),
        hp: clampNum(s.hp, 32, 8, 220),
        speed: clampNum(s.speed, 65, 10, 220),
        bulletPattern: validPattern(s.bulletPattern) as "aimed" | "spread3" | "ring8" | "spiral",
        fireIntervalFrames: clampInt(s.fireIntervalFrames, 75, 18, 240),
        bulletSpeed: clampNum(s.bulletSpeed, 185, 70, 380),
        ...(dropPowerUp ? { dropPowerUp } : {}),
      };
    });
    return {
      id: safeId(w.id, `wave-${wIdx + 1}`),
      name: sanitizeText(w.name, `ウェーブ ${wIdx + 1}`, 40),
      spawns,
    };
  });

  if (waves.length === 0) {
    waves.push({
      id: "wave-1",
      name: "ウェーブ 1",
      spawns: [
        {
          id: "w0-e0",
          label: "斥候ホタル",
          kind: "chaser",
          x: 200,
          y: 100,
          hp: 28,
          speed: 70,
          bulletPattern: "aimed",
          fireIntervalFrames: 85,
          bulletSpeed: 175,
        },
      ],
    });
  }

  const rawObs = Array.isArray(obj.obstacles) ? obj.obstacles.slice(0, 12) : [];
  const obstacles = rawObs.map((oRaw, i) => {
    const o = typeof oRaw === "object" && oRaw !== null ? (oRaw as Record<string, unknown>) : {};
    return {
      id: safeId(o.id, `obs-${i}`),
      label: sanitizeText(o.label, `障害物 ${i + 1}`, 32),
      x: clampNum(o.x, 150, 36, arenaWidth - 72),
      y: clampNum(o.y, 260, 80, arenaHeight - 130),
      w: clampNum(o.w, 42, 24, 120),
      h: clampNum(o.h, 42, 24, 120),
    };
  });

  const bossRaw = typeof obj.boss === "object" && obj.boss !== null ? (obj.boss as Record<string, unknown>) : {};
  const boss = {
    id: safeId(bossRaw.id, "boss-1"),
    name: sanitizeText(bossRaw.name, "大ボス", 40),
    x: clampNum(bossRaw.x, arenaWidth / 2, 100, arenaWidth - 100),
    y: clampNum(bossRaw.y, 118, 70, 200),
    hp: clampNum(bossRaw.hp, 360, 120, 1600),
    speed: clampNum(bossRaw.speed, 75, 25, 200),
    phase1Pattern: validPattern(bossRaw.phase1Pattern) as "aimed" | "spread3" | "ring8" | "spiral",
    phase2Pattern: validPattern(bossRaw.phase2Pattern) as "aimed" | "spread3" | "ring8" | "spiral",
    fireIntervalFrames: clampInt(bossRaw.fireIntervalFrames, 54, 18, 160),
    bulletSpeed: clampNum(bossRaw.bulletSpeed, 185, 90, 360),
  };

  return { arenaWidth, arenaHeight, playerParams, waves, obstacles, boss };
}

/**
 * Validates and clamps any external or AI-generated GameSpec candidate.
 * Throws only if the root object is structurally unusable (not an object or missing genre/title).
 */
export function validateAndClampGameSpec(input: unknown): GameSpec {
  const parsed = gameSpecBaseSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error(`ゲーム定義スキーマ検証に失敗しました: ${parsed.error.issues[0]?.message ?? "invalid format"}`);
  }
  const d = parsed.data;
  const pal = d.palette ?? defaultPalette;

  const spec: GameSpec = {
    schemaVersion: 1,
    id: safeId(d.id, "custom-game"),
    title: sanitizeText(d.title, "無題のゲーム", 40),
    subtitle: sanitizeText(d.subtitle, "試作版", 48),
    genre: d.genre,
    pitch: sanitizeText(d.pitch, "短い手触りの試作ゲーム。", 240),
    heroName: sanitizeText(d.heroName, "主人公", 24),
    heroQuote: sanitizeText(d.heroQuote, "よし、行ってみよう！", 80),
    palette: {
      bg: sanitizeHex(pal.bg, defaultPalette.bg),
      terrain: sanitizeHex(pal.terrain, defaultPalette.terrain),
      player: sanitizeHex(pal.player, defaultPalette.player),
      enemy: sanitizeHex(pal.enemy, defaultPalette.enemy),
      accent: sanitizeHex(pal.accent, defaultPalette.accent),
      hazard: sanitizeHex(pal.hazard, defaultPalette.hazard),
      ink: sanitizeHex(pal.ink, defaultPalette.ink),
    },
    feel: {
      screenShake: clampNum(d.feel?.screenShake, 0.7, 0, 1.5),
      hitStopFrames: clampInt(d.feel?.hitStopFrames, 4, 0, 10),
      trailLength: clampInt(d.feel?.trailLength, 5, 0, 12),
      particleDensity: clampNum(d.feel?.particleDensity, 1.0, 0, 2),
    },
    sound: {
      tempoBpm: clampInt(d.sound?.tempoBpm, 120, 70, 180),
      waveType: d.sound?.waveType ?? "triangle",
      sfxVolume: clampNum(d.sound?.sfxVolume, 0.65, 0, 1),
      bgmVolume: clampNum(d.sound?.bgmVolume, 0.4, 0, 1),
      scale: d.sound?.scale ?? "pentatonic",
    },
    passCriteria: {
      minClearRate: clampNum(d.passCriteria?.minClearRate, 0.5, 0.1, 1),
      maxStuckRate: clampNum(d.passCriteria?.maxStuckRate, 0.25, 0, 0.5),
      forbidIdleWin: d.passCriteria?.forbidIdleWin ?? true,
      maxRuntimeErrors: clampInt(d.passCriteria?.maxRuntimeErrors, 0, 0, 0),
    },
  };

  if (spec.genre === "platformer") {
    spec.platformer = normalizePlatformer(d.platformer);
  } else {
    spec.shooter = normalizeShooter(d.shooter);
  }

  return spec;
}

// ============================================================
// JSON Schemas for Gemini Interactions API structured output
// ============================================================

export const PROPOSALS_JSON_SCHEMA = {
  type: "object",
  properties: {
    proposals: {
      type: "array",
      minItems: 3,
      maxItems: 3,
      items: {
        type: "object",
        properties: {
          id: { type: "string" },
          title: { type: "string" },
          subtitle: { type: "string" },
          genre: { type: "string", enum: ["platformer", "shooter"] },
          coreLoop: { type: "string" },
          heroName: { type: "string" },
          heroQuote: { type: "string" },
          visualMood: { type: "string" },
          plannerNote: { type: "string" },
        },
        required: ["id", "title", "subtitle", "genre", "coreLoop", "heroName", "heroQuote", "visualMood", "plannerNote"],
      },
    },
    teamLines: {
      type: "array",
      items: {
        type: "object",
        properties: {
          memberId: { type: "string", enum: ["director", "planner", "programmer", "level", "artsound", "tester"] },
          text: { type: "string" },
        },
        required: ["memberId", "text"],
      },
    },
  },
  required: ["proposals", "teamLines"],
} as const;

export const PATCH_ADJUSTMENT_JSON_SCHEMA = {
  type: "object",
  properties: {
    summary: { type: "string" },
    titleUpdate: { type: "string" },
    paletteUpdate: {
      type: "object",
      properties: {
        bg: { type: "string" },
        terrain: { type: "string" },
        player: { type: "string" },
        enemy: { type: "string" },
        accent: { type: "string" },
        hazard: { type: "string" },
        ink: { type: "string" },
      },
    },
    feelUpdate: {
      type: "object",
      properties: {
        screenShake: { type: "number" },
        hitStopFrames: { type: "number" },
        trailLength: { type: "number" },
      },
    },
    soundUpdate: {
      type: "object",
      properties: {
        tempoBpm: { type: "number" },
        sfxVolume: { type: "number" },
        bgmVolume: { type: "number" },
        waveType: { type: "string", enum: ["triangle", "square", "sine", "sawtooth"] },
      },
    },
    platformerParamsDelta: {
      type: "object",
      properties: {
        moveSpeedMul: { type: "number" },
        jumpVelocityMul: { type: "number" },
        gravityMul: { type: "number" },
        coyoteFramesAdd: { type: "number" },
        maxHpAdd: { type: "number" },
        enemySpeedMul: { type: "number" },
        maxGapCapPx: { type: "number" },
      },
    },
    shooterParamsDelta: {
      type: "object",
      properties: {
        moveSpeedMul: { type: "number" },
        fireIntervalMul: { type: "number" },
        bulletDamageMul: { type: "number" },
        enemyFireIntervalMul: { type: "number" },
        enemyBulletSpeedMul: { type: "number" },
        bossHpMul: { type: "number" },
        maxHpAdd: { type: "number" },
      },
    },
    entityPatch: {
      type: "object",
      properties: {
        x: { type: "number" },
        y: { type: "number" },
        w: { type: "number" },
        h: { type: "number" },
        speed: { type: "number" },
        hp: { type: "number" },
        fireIntervalFrames: { type: "number" },
        patrolRange: { type: "number" },
        moveRange: { type: "number" },
        springPower: { type: "number" },
      },
    },
    teamLines: {
      type: "array",
      items: {
        type: "object",
        properties: {
          memberId: { type: "string", enum: ["director", "planner", "programmer", "level", "artsound", "tester"] },
          text: { type: "string" },
        },
        required: ["memberId", "text"],
      },
    },
  },
  required: ["summary", "teamLines"],
} as const;
