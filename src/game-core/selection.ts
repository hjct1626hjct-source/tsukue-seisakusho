import { clamp } from "./rng";
import type { EditableEntitySummary, EntityPatch, GameSpec } from "./types";

export function listEditableEntities(
  spec: GameSpec,
  stageOrWaveIndex: number
): EditableEntitySummary[] {
  const out: EditableEntitySummary[] = [];

  if (spec.genre === "platformer" && spec.platformer) {
    const idx = clamp(stageOrWaveIndex, 0, spec.platformer.stages.length - 1);
    const stage = spec.platformer.stages[idx]!;
    out.push({
      id: `spawn-${idx}`,
      label: "スタート地点",
      kind: "spawn",
      stageOrWaveIndex: idx,
      x: Math.round(stage.spawn.x),
      y: Math.round(stage.spawn.y),
      w: 28,
      h: 34,
    });
    out.push({
      id: `goal-${idx}`,
      label: "ゴール地点",
      kind: "goal",
      stageOrWaveIndex: idx,
      x: Math.round(stage.goal.x),
      y: Math.round(stage.goal.y),
      w: Math.round(stage.goal.w),
      h: Math.round(stage.goal.h),
    });
    for (const p of stage.platforms) {
      out.push({
        id: p.id,
        label: p.label,
        kind: "platform",
        stageOrWaveIndex: idx,
        x: Math.round(p.x),
        y: Math.round(p.y),
        w: Math.round(p.w),
        h: Math.round(p.h),
        moveRange: p.moveRange,
        springPower: p.springPower,
      });
    }
    for (const e of stage.enemies) {
      out.push({
        id: e.id,
        label: e.label,
        kind: "enemy",
        stageOrWaveIndex: idx,
        x: Math.round(e.x),
        y: Math.round(e.y),
        w: Math.round(e.w),
        h: Math.round(e.h),
        speed: Math.round(e.speed),
        patrolRange: Math.round(e.patrolRange),
        fireIntervalFrames: e.fireIntervalFrames,
      });
    }
    for (const h of stage.hazards) {
      out.push({
        id: h.id,
        label: h.label,
        kind: "hazard",
        stageOrWaveIndex: idx,
        x: Math.round(h.x),
        y: Math.round(h.y),
        w: Math.round(h.w),
        h: Math.round(h.h),
      });
    }
    for (const c of stage.collectibles) {
      out.push({
        id: c.id,
        label: c.label,
        kind: "collectible",
        stageOrWaveIndex: idx,
        x: Math.round(c.x),
        y: Math.round(c.y),
        w: 22,
        h: 22,
      });
    }
  } else if (spec.genre === "shooter" && spec.shooter) {
    const idx = clamp(stageOrWaveIndex, 0, spec.shooter.waves.length);
    for (const obs of spec.shooter.obstacles) {
      out.push({
        id: obs.id,
        label: obs.label,
        kind: "obstacle",
        stageOrWaveIndex: idx,
        x: Math.round(obs.x),
        y: Math.round(obs.y),
        w: Math.round(obs.w),
        h: Math.round(obs.h),
      });
    }
    if (idx < spec.shooter.waves.length) {
      const wave = spec.shooter.waves[idx]!;
      for (const s of wave.spawns) {
        out.push({
          id: s.id,
          label: s.label,
          kind: "shooterEnemy",
          stageOrWaveIndex: idx,
          x: Math.round(s.x),
          y: Math.round(s.y),
          w: 36,
          h: 36,
          hp: Math.round(s.hp),
          speed: Math.round(s.speed),
          fireIntervalFrames: s.fireIntervalFrames,
        });
      }
    } else {
      const b = spec.shooter.boss;
      out.push({
        id: b.id,
        label: b.name,
        kind: "boss",
        stageOrWaveIndex: idx,
        x: Math.round(b.x),
        y: Math.round(b.y),
        w: 72,
        h: 72,
        hp: Math.round(b.hp),
        speed: Math.round(b.speed),
        fireIntervalFrames: b.fireIntervalFrames,
      });
    }
  }

  return out;
}

export function hitTestEntityAtPoint(
  spec: GameSpec,
  stageOrWaveIndex: number,
  worldX: number,
  worldY: number
): EditableEntitySummary | null {
  const entities = listEditableEntities(spec, stageOrWaveIndex);
  // Reverse order so smaller foreground items (collectibles/enemies) are picked before huge floors
  for (let i = entities.length - 1; i >= 0; i--) {
    const ent = entities[i]!;
    if (ent.kind === "shooterEnemy" || ent.kind === "boss" || ent.kind === "collectible") {
      const rad = ent.kind === "boss" ? 42 : ent.kind === "shooterEnemy" ? 24 : 18;
      if (Math.hypot(worldX - ent.x, worldY - ent.y) <= rad) {
        return ent;
      }
    } else {
      const w = ent.w ?? 32;
      const h = ent.h ?? 32;
      if (worldX >= ent.x - 6 && worldX <= ent.x + w + 6 && worldY >= ent.y - 6 && worldY <= ent.y + h + 6) {
        return ent;
      }
    }
  }
  return null;
}

export function cloneSpec(spec: GameSpec): GameSpec {
  return JSON.parse(JSON.stringify(spec)) as GameSpec;
}

export function updateEntityInSpec(
  spec: GameSpec,
  entityId: string,
  patch: EntityPatch
): GameSpec {
  const next = cloneSpec(spec);

  if (next.genre === "platformer" && next.platformer) {
    for (let sIdx = 0; sIdx < next.platformer.stages.length; sIdx++) {
      const st = next.platformer.stages[sIdx]!;
      if (entityId === `spawn-${sIdx}`) {
        if (patch.x !== undefined) st.spawn.x = clamp(patch.x, 24, st.width - 80);
        if (patch.y !== undefined) st.spawn.y = clamp(patch.y, 40, st.height - 60);
        return next;
      }
      if (entityId === `goal-${sIdx}`) {
        if (patch.x !== undefined) st.goal.x = clamp(patch.x, 160, st.width - 52);
        if (patch.y !== undefined) st.goal.y = clamp(patch.y, 40, st.height - 60);
        return next;
      }
      const p = st.platforms.find((it) => it.id === entityId);
      if (p) {
        if (patch.x !== undefined) p.x = clamp(patch.x, 0, st.width - 40);
        if (patch.y !== undefined) p.y = clamp(patch.y, 80, st.height - 20);
        if (patch.w !== undefined) p.w = clamp(patch.w, 32, 1200);
        if (patch.h !== undefined) p.h = clamp(patch.h, 14, 220);
        if (patch.moveRange !== undefined && p.kind === "moving") p.moveRange = clamp(patch.moveRange, 20, 260);
        if (patch.springPower !== undefined && p.kind === "spring") p.springPower = clamp(patch.springPower, 480, 1080);
        if (patch.label !== undefined) p.label = patch.label.slice(0, 32);
        return next;
      }
      const e = st.enemies.find((it) => it.id === entityId);
      if (e) {
        if (patch.x !== undefined) e.x = clamp(patch.x, 40, st.width - 40);
        if (patch.y !== undefined) e.y = clamp(patch.y, 50, st.height - 28);
        if (patch.speed !== undefined) e.speed = clamp(patch.speed, 0, 240);
        if (patch.patrolRange !== undefined) e.patrolRange = clamp(patch.patrolRange, 0, 320);
        if (patch.fireIntervalFrames !== undefined && e.kind === "turret") {
          e.fireIntervalFrames = clamp(Math.round(patch.fireIntervalFrames), 35, 300);
        }
        return next;
      }
      const h = st.hazards.find((it) => it.id === entityId);
      if (h) {
        if (patch.x !== undefined) h.x = clamp(patch.x, 20, st.width - 40);
        if (patch.y !== undefined) h.y = clamp(patch.y, 50, st.height - 16);
        if (patch.w !== undefined) h.w = clamp(patch.w, 20, 280);
        return next;
      }
      const c = st.collectibles.find((it) => it.id === entityId);
      if (c) {
        if (patch.x !== undefined) c.x = clamp(patch.x, 20, st.width - 20);
        if (patch.y !== undefined) c.y = clamp(patch.y, 30, st.height - 30);
        return next;
      }
    }
  } else if (next.genre === "shooter" && next.shooter) {
    const cfg = next.shooter;
    const obs = cfg.obstacles.find((it) => it.id === entityId);
    if (obs) {
      if (patch.x !== undefined) obs.x = clamp(patch.x, 24, cfg.arenaWidth - obs.w - 24);
      if (patch.y !== undefined) obs.y = clamp(patch.y, 60, cfg.arenaHeight - obs.h - 80);
      if (patch.w !== undefined) obs.w = clamp(patch.w, 24, 120);
      if (patch.h !== undefined) obs.h = clamp(patch.h, 24, 120);
      return next;
    }
    if (cfg.boss.id === entityId) {
      if (patch.x !== undefined) cfg.boss.x = clamp(patch.x, 90, cfg.arenaWidth - 90);
      if (patch.y !== undefined) cfg.boss.y = clamp(patch.y, 70, 200);
      if (patch.hp !== undefined) cfg.boss.hp = clamp(Math.round(patch.hp), 120, 1600);
      if (patch.speed !== undefined) cfg.boss.speed = clamp(patch.speed, 25, 200);
      if (patch.fireIntervalFrames !== undefined) {
        cfg.boss.fireIntervalFrames = clamp(Math.round(patch.fireIntervalFrames), 18, 160);
      }
      return next;
    }
    for (const w of cfg.waves) {
      const s = w.spawns.find((it) => it.id === entityId);
      if (s) {
        if (patch.x !== undefined) s.x = clamp(patch.x, 36, cfg.arenaWidth - 36);
        if (patch.y !== undefined) s.y = clamp(patch.y, 40, cfg.arenaHeight * 0.65);
        if (patch.hp !== undefined) s.hp = clamp(Math.round(patch.hp), 8, 220);
        if (patch.speed !== undefined) s.speed = clamp(patch.speed, 10, 220);
        if (patch.fireIntervalFrames !== undefined) {
          s.fireIntervalFrames = clamp(Math.round(patch.fireIntervalFrames), 18, 240);
        }
        return next;
      }
    }
  }

  return next;
}
