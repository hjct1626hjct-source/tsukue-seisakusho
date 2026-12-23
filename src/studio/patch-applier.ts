import {
  clamp,
  cloneSpec,
  updateEntityInSpec,
  validateAndClampGameSpec,
  type EntityPatch,
  type GameSpec,
  type SoundWaveType,
} from "@/game-core";

export interface StructuredPatchAdjustment {
  summary: string;
  titleUpdate?: string;
  paletteUpdate?: Partial<GameSpec["palette"]>;
  feelUpdate?: Partial<GameSpec["feel"]>;
  soundUpdate?: {
    tempoBpm?: number;
    sfxVolume?: number;
    bgmVolume?: number;
    waveType?: SoundWaveType;
  };
  platformerParamsDelta?: {
    moveSpeedMul?: number;
    jumpVelocityMul?: number;
    gravityMul?: number;
    coyoteFramesAdd?: number;
    maxHpAdd?: number;
    enemySpeedMul?: number;
    maxGapCapPx?: number;
  };
  shooterParamsDelta?: {
    moveSpeedMul?: number;
    fireIntervalMul?: number;
    bulletDamageMul?: number;
    enemyFireIntervalMul?: number;
    enemyBulletSpeedMul?: number;
    bossHpMul?: number;
    maxHpAdd?: number;
  };
  entityPatch?: EntityPatch;
}

/**
 * Applies a validated structured adjustment patch safely on top of a GameSpec,
 * then runs validateAndClampGameSpec so no AI output can break bounds.
 */
export function applyPatchAdjustment(
  baseSpec: GameSpec,
  patch: StructuredPatchAdjustment,
  selectedEntityId?: string | null
): { spec: GameSpec; changedFields: string[] } {
  let next = cloneSpec(baseSpec);
  const changed: string[] = [];

  if (patch.titleUpdate && patch.titleUpdate.trim().length > 0 && patch.titleUpdate !== next.title) {
    next.title = patch.titleUpdate.trim().slice(0, 40);
    changed.push("タイトル");
  }

  if (patch.paletteUpdate) {
    const p = patch.paletteUpdate;
    if (p.bg) { next.palette.bg = p.bg; changed.push("背景色"); }
    if (p.terrain) { next.palette.terrain = p.terrain; changed.push("地形色"); }
    if (p.player) { next.palette.player = p.player; changed.push("自機色"); }
    if (p.enemy) { next.palette.enemy = p.enemy; changed.push("敵色"); }
    if (p.accent) { next.palette.accent = p.accent; changed.push("差し色"); }
    if (p.hazard) { next.palette.hazard = p.hazard; changed.push("危険色"); }
    if (p.ink) { next.palette.ink = p.ink; changed.push("線色"); }
  }

  if (patch.feelUpdate) {
    if (typeof patch.feelUpdate.screenShake === "number") {
      next.feel.screenShake = patch.feelUpdate.screenShake;
      changed.push("画面揺れ");
    }
    if (typeof patch.feelUpdate.hitStopFrames === "number") {
      next.feel.hitStopFrames = patch.feelUpdate.hitStopFrames;
      changed.push("ヒットストップ");
    }
    if (typeof patch.feelUpdate.trailLength === "number") {
      next.feel.trailLength = patch.feelUpdate.trailLength;
      changed.push("残像の長さ");
    }
  }

  if (patch.soundUpdate) {
    if (typeof patch.soundUpdate.tempoBpm === "number") {
      next.sound.tempoBpm = patch.soundUpdate.tempoBpm;
      changed.push("BGMテンポ");
    }
    if (typeof patch.soundUpdate.sfxVolume === "number") {
      next.sound.sfxVolume = patch.soundUpdate.sfxVolume;
      changed.push("効果音音量");
    }
    if (typeof patch.soundUpdate.bgmVolume === "number") {
      next.sound.bgmVolume = patch.soundUpdate.bgmVolume;
      changed.push("BGM音量");
    }
    if (patch.soundUpdate.waveType) {
      next.sound.waveType = patch.soundUpdate.waveType;
      changed.push("音色");
    }
  }

  if (next.genre === "platformer" && next.platformer && patch.platformerParamsDelta) {
    const d = patch.platformerParamsDelta;
    const pp = next.platformer.playerParams;
    if (typeof d.moveSpeedMul === "number" && d.moveSpeedMul !== 1) {
      pp.moveSpeed = Math.round(pp.moveSpeed * clamp(d.moveSpeedMul, 0.5, 1.6));
      changed.push(`移動速度(${pp.moveSpeed})`);
    }
    if (typeof d.jumpVelocityMul === "number" && d.jumpVelocityMul !== 1) {
      pp.jumpVelocity = Math.round(pp.jumpVelocity * clamp(d.jumpVelocityMul, 0.65, 2.0));
      changed.push(`ジャンプ力(${pp.jumpVelocity})`);
    }
    if (typeof d.gravityMul === "number" && d.gravityMul !== 1) {
      pp.gravity = Math.round(pp.gravity * clamp(d.gravityMul, 0.65, 1.5));
      changed.push(`重力(${pp.gravity})`);
    }
    if (typeof d.coyoteFramesAdd === "number" && d.coyoteFramesAdd !== 0) {
      pp.coyoteFrames = Math.round(pp.coyoteFrames + d.coyoteFramesAdd);
      changed.push(`コヨーテ(${pp.coyoteFrames}F)`);
    }
    if (typeof d.maxHpAdd === "number" && d.maxHpAdd !== 0) {
      pp.maxHp = Math.round(pp.maxHp + d.maxHpAdd);
      changed.push(`最大HP(${pp.maxHp})`);
    }
    if (typeof d.enemySpeedMul === "number" && d.enemySpeedMul !== 1) {
      const mul = clamp(d.enemySpeedMul, 0.4, 1.7);
      for (const st of next.platformer.stages) {
        for (const e of st.enemies) {
          e.speed = Math.round(e.speed * mul);
        }
      }
      changed.push("敵速度");
    }
    if (typeof d.maxGapCapPx === "number" && d.maxGapCapPx > 40) {
      const cap = clamp(d.maxGapCapPx, 50, 220);
      let adjustedGaps = 0;
      for (const st of next.platformer.stages) {
        const traversal = st.platforms
          .filter((pl) => pl.kind !== "spring")
          .sort((a, b) => a.x - b.x);
        let frontierRight = traversal[0] ? traversal[0].x + traversal[0].w : 0;
        for (let i = 1; i < traversal.length; i++) {
          const curr = traversal[i]!;
          const gap = curr.x - frontierRight;
          if (gap > cap) {
            const shift = gap - cap;
            const thresholdX = curr.x;
            for (const pl of st.platforms) {
              if (pl.x >= thresholdX) pl.x -= shift;
            }
            for (const e of st.enemies) {
              if (e.x >= thresholdX) e.x -= shift;
            }
            for (const h of st.hazards) {
              if (h.x >= thresholdX) h.x -= shift;
            }
            for (const c of st.collectibles) {
              if (c.x >= thresholdX) c.x -= shift;
            }
            st.goal.x = Math.max(frontierRight + 80, st.goal.x - shift);
            adjustedGaps += 1;
          }
          frontierRight = Math.max(frontierRight, curr.x + curr.w);
        }
      }
      if (adjustedGaps > 0) changed.push(`足場間隔を短縮(${adjustedGaps}か所)`);
    }
  }

  if (next.genre === "shooter" && next.shooter && patch.shooterParamsDelta) {
    const d = patch.shooterParamsDelta;
    const pp = next.shooter.playerParams;
    if (typeof d.moveSpeedMul === "number" && d.moveSpeedMul !== 1) {
      pp.moveSpeed = Math.round(pp.moveSpeed * clamp(d.moveSpeedMul, 0.6, 1.5));
      changed.push(`移動速度(${pp.moveSpeed})`);
    }
    if (typeof d.fireIntervalMul === "number" && d.fireIntervalMul !== 1) {
      pp.fireIntervalFrames = Math.max(3, Math.round(pp.fireIntervalFrames * clamp(d.fireIntervalMul, 0.45, 1.7)));
      changed.push(`連射間隔(${pp.fireIntervalFrames}F)`);
    }
    if (typeof d.bulletDamageMul === "number" && d.bulletDamageMul !== 1) {
      pp.bulletDamage = Math.round(pp.bulletDamage * clamp(d.bulletDamageMul, 0.5, 2.0));
      changed.push(`弾威力(${pp.bulletDamage})`);
    }
    if (typeof d.maxHpAdd === "number" && d.maxHpAdd !== 0) {
      pp.maxHp = Math.round(pp.maxHp + d.maxHpAdd);
      changed.push(`最大HP(${pp.maxHp})`);
    }
    if (typeof d.enemyFireIntervalMul === "number" && d.enemyFireIntervalMul !== 1) {
      const mul = clamp(d.enemyFireIntervalMul, 0.5, 2.8);
      for (const w of next.shooter.waves) {
        for (const s of w.spawns) {
          s.fireIntervalFrames = Math.round(s.fireIntervalFrames * mul);
        }
      }
      next.shooter.boss.fireIntervalFrames = Math.round(next.shooter.boss.fireIntervalFrames * mul);
      changed.push("敵弾の発射間隔");
    }
    if (typeof d.enemyBulletSpeedMul === "number" && d.enemyBulletSpeedMul !== 1) {
      const mul = clamp(d.enemyBulletSpeedMul, 0.45, 1.7);
      for (const w of next.shooter.waves) {
        for (const s of w.spawns) {
          s.bulletSpeed = Math.round(s.bulletSpeed * mul);
        }
      }
      next.shooter.boss.bulletSpeed = Math.round(next.shooter.boss.bulletSpeed * mul);
      changed.push("敵弾速度");
    }
    if (typeof d.bossHpMul === "number" && d.bossHpMul !== 1) {
      next.shooter.boss.hp = Math.round(next.shooter.boss.hp * clamp(d.bossHpMul, 0.5, 1.8));
      changed.push(`ボスHP(${next.shooter.boss.hp})`);
    }
  }

  if (selectedEntityId && patch.entityPatch && Object.keys(patch.entityPatch).length > 0) {
    next = updateEntityInSpec(next, selectedEntityId, patch.entityPatch);
    changed.push(`選択対象(${selectedEntityId})`);
  }

  return {
    spec: validateAndClampGameSpec(next),
    changedFields: changed,
  };
}
