import type {
  DeathPoint,
  EditableEntitySummary,
  GameSpec,
  PlatformerSimState,
  ShooterSimState,
  SimState,
} from "@/game-core";

export interface RenderOptions {
  mode: "play" | "edit";
  stageOrWaveIndex: number;
  selectedEntityId: string | null;
  hoveredEntityId: string | null;
  showDeaths: boolean;
  deaths: DeathPoint[];
  reducedMotion: boolean;
}

export function getLogicalCanvasSize(spec: GameSpec): { w: number; h: number } {
  if (spec.genre === "shooter" && spec.shooter) {
    return { w: spec.shooter.arenaWidth, h: spec.shooter.arenaHeight };
  }
  return { w: 640, h: 540 };
}

function drawFace(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  dir: number,
  blink: boolean,
  hurt: boolean,
  inkColor: string
): void {
  const eyeOffX = dir * r * 0.24;
  const eyeY = cy - r * 0.12;
  ctx.fillStyle = inkColor;
  ctx.strokeStyle = inkColor;
  ctx.lineWidth = 1.8;

  if (hurt) {
    // >< hurt eyes
    for (const side of [-1, 1]) {
      const ex = cx + eyeOffX + side * r * 0.28;
      ctx.beginPath();
      ctx.moveTo(ex - 2.5, eyeY - 2.5);
      ctx.lineTo(ex + 2.5, eyeY + 2.5);
      ctx.moveTo(ex + 2.5, eyeY - 2.5);
      ctx.lineTo(ex - 2.5, eyeY + 2.5);
      ctx.stroke();
    }
    return;
  }

  for (const side of [-1, 1]) {
    const ex = cx + eyeOffX + side * r * 0.26;
    if (blink) {
      ctx.beginPath();
      ctx.moveTo(ex - 2.5, eyeY);
      ctx.lineTo(ex + 2.5, eyeY);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(ex, eyeY, Math.max(1.6, r * 0.13), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#FAF7F0";
      ctx.beginPath();
      ctx.arc(ex - 0.6, eyeY - 0.8, Math.max(0.7, r * 0.05), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = inkColor;
    }
  }
  // Tiny determined mouth
  ctx.beginPath();
  ctx.arc(cx + eyeOffX, cy + r * 0.2, Math.max(2, r * 0.14), 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
}

export function renderGameFrame(
  ctx: CanvasRenderingContext2D,
  spec: GameSpec,
  state: SimState,
  opts: RenderOptions,
  editEntities: EditableEntitySummary[]
): void {
  const { w, h } = getLogicalCanvasSize(spec);
  ctx.save();

  // Subtle camera shake (respects prefers-reduced-motion)
  if (!opts.reducedMotion && state.shakeTimer > 0 && state.shakeMag > 0.1) {
    const sx = Math.sin(state.frame * 2.1) * state.shakeMag;
    const sy = Math.cos(state.frame * 2.7) * state.shakeMag * 0.7;
    ctx.translate(sx, sy);
  }

  if (spec.genre === "platformer" && state.genre === "platformer") {
    renderPlatformer(ctx, spec, state, opts, editEntities, w, h);
  } else if (spec.genre === "shooter" && state.genre === "shooter") {
    renderShooter(ctx, spec, state, opts, editEntities, w, h);
  }

  ctx.restore();
}

function renderPlatformer(
  ctx: CanvasRenderingContext2D,
  spec: GameSpec,
  state: PlatformerSimState,
  opts: RenderOptions,
  editEntities: EditableEntitySummary[],
  viewW: number,
  viewH: number
): void {
  const pal = spec.palette;
  const stage = spec.platformer!.stages[Math.min(state.stageIndex, spec.platformer!.stages.length - 1)]!;
  const camX = state.cameraX;

  // Warm illustrated paper sky backdrop with gentle strata hills (no neon/purple gradients)
  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, viewW, viewH);

  // Subtle paper grain horizontal drafting lines in edit mode
  if (opts.mode === "edit") {
    ctx.strokeStyle = "rgba(31, 92, 115, 0.12)";
    ctx.lineWidth = 1;
    const gxStart = -(camX % 40);
    for (let x = gxStart; x < viewW; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, viewH);
      ctx.stroke();
    }
    for (let y = 0; y < viewH; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(viewW, y);
      ctx.stroke();
    }
  } else {
    // Soft sun disc & distant storybook hills
    ctx.fillStyle = "rgba(217, 146, 43, 0.22)";
    ctx.beginPath();
    ctx.arc(viewW - 110, 96, 48, 0, Math.PI * 2);
    ctx.fill();

    // Parallax paper clouds
    ctx.fillStyle = "rgba(255, 252, 245, 0.78)";
    for (let i = 0; i < 5; i++) {
      const cx = ((i * 220 - camX * 0.2) % (viewW + 160) + (viewW + 160)) % (viewW + 160) - 80;
      const cy = 72 + (i % 3) * 38;
      ctx.beginPath();
      ctx.roundRect(cx, cy, 86, 22, 11);
      ctx.roundRect(cx + 16, cy - 12, 46, 24, 12);
      ctx.fill();
    }

    // Parallax hills / silhouettes
    ctx.fillStyle = "rgba(79, 93, 81, 0.13)";
    ctx.beginPath();
    ctx.moveTo(0, viewH);
    for (let x = 0; x <= viewW + 40; x += 40) {
      const wx = x + camX * 0.3;
      const y = 390 + Math.sin(wx * 0.0045) * 36 + Math.cos(wx * 0.009) * 18;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(viewW, viewH);
    ctx.closePath();
    ctx.fill();
  }

  ctx.save();
  ctx.translate(-camX, 0);

  // Platforms
  for (const plat of state.platforms) {
    const d = plat.data;
    // Moving track hint
    if (d.kind === "moving") {
      ctx.strokeStyle = "rgba(42, 36, 30, 0.25)";
      ctx.setLineDash([5, 5]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      if (d.moveAxis === "y") {
        ctx.moveTo(d.x + d.w / 2, d.y - (d.moveRange ?? 60));
        ctx.lineTo(d.x + d.w / 2, d.y + (d.moveRange ?? 60) + d.h);
      } else {
        ctx.moveTo(d.x - (d.moveRange ?? 60), d.y + d.h / 2);
        ctx.lineTo(d.x + d.w + (d.moveRange ?? 60), d.y + d.h / 2);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.fillStyle =
      d.kind === "spring"
        ? pal.accent
        : d.kind === "moving"
        ? "#8B6F47"
        : d.kind === "oneway"
        ? "#6E7F72"
        : pal.terrain;
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(plat.x, plat.y, d.w, d.h, d.kind === "oneway" ? 4 : 6);
    ctx.fill();
    ctx.stroke();

    // Top turf / cap strip
    ctx.fillStyle = d.kind === "spring" ? "#F4ECE0" : "rgba(255, 250, 240, 0.26)";
    ctx.fillRect(plat.x + 3, plat.y + 3, d.w - 6, Math.min(7, d.h * 0.3));

    if (d.kind === "spring") {
      // Coil zigzag mark
      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(plat.x + 12, plat.y + d.h - 4);
      ctx.lineTo(plat.x + d.w / 2, plat.y + 6);
      ctx.lineTo(plat.x + d.w - 12, plat.y + d.h - 4);
      ctx.stroke();
    }
  }

  // Hazards (spikes)
  for (const hz of stage.hazards) {
    const count = Math.max(2, Math.floor(hz.w / 14));
    const sw = hz.w / count;
    ctx.fillStyle = pal.hazard;
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 1.6;
    for (let i = 0; i < count; i++) {
      ctx.beginPath();
      ctx.moveTo(hz.x + i * sw, hz.y + hz.h);
      ctx.lineTo(hz.x + i * sw + sw / 2, hz.y);
      ctx.lineTo(hz.x + (i + 1) * sw, hz.y + hz.h);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  // Goal (Bell Post / Mailbox Tower)
  const g = stage.goal;
  ctx.fillStyle = "#5B4A3A";
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 2;
  ctx.fillRect(g.x + g.w * 0.38, g.y + 12, 10, g.h - 12);
  ctx.strokeRect(g.x + g.w * 0.38, g.y + 12, 10, g.h - 12);
  // Pennant flag
  const wave = opts.reducedMotion ? 0 : Math.sin(state.frame * 0.1) * 4;
  ctx.fillStyle = pal.accent;
  ctx.beginPath();
  ctx.moveTo(g.x + g.w * 0.5, g.y + 8);
  ctx.lineTo(g.x + g.w + 18, g.y + 20 + wave);
  ctx.lineTo(g.x + g.w * 0.5, g.y + 34);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Base postbox sign
  ctx.fillStyle = "#2E6F4E";
  ctx.beginPath();
  ctx.roundRect(g.x + 2, g.y + g.h - 32, g.w - 4, 32, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#FAF7F0";
  ctx.font = "bold 11px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("着", g.x + g.w / 2, g.y + g.h - 12);

  // Collectibles
  for (const c of stage.collectibles) {
    if (state.collectedIds[c.id]) continue;
    const bob = opts.reducedMotion ? 0 : Math.sin(state.frame * 0.08 + c.x * 0.02) * 3.5;
    const cy = c.y + bob;
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 1.8;
    if (c.kind === "coin") {
      ctx.fillStyle = pal.accent;
      ctx.beginPath();
      ctx.arc(c.x, cy, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#FAF7F0";
      ctx.fillRect(c.x - 1.5, cy - 4, 3, 8);
    } else if (c.kind === "star") {
      ctx.fillStyle = "#E8B030";
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const rad = i % 2 === 0 ? 12 : 5.5;
        const ang = (Math.PI / 5) * i - Math.PI / 2;
        const px = c.x + Math.cos(ang) * rad;
        const py = cy + Math.sin(ang) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = "#2E6F4E";
      ctx.beginPath();
      ctx.arc(c.x - 4, cy - 2, 5.5, 0, Math.PI * 2);
      ctx.arc(c.x + 4, cy - 2, 5.5, 0, Math.PI * 2);
      ctx.moveTo(c.x - 9, cy + 0);
      ctx.lineTo(c.x, cy + 10);
      ctx.lineTo(c.x + 9, cy + 0);
      ctx.fill();
    }
  }

  // Enemies
  for (const e of state.enemies) {
    if (!e.alive) continue;
    ctx.save();
    const ecx = e.x + e.data.w / 2;
    const ecy = e.y + e.data.h;
    ctx.translate(ecx, ecy);
    ctx.scale(1 / Math.max(0.7, e.squash), e.squash);
    ctx.translate(-ecx, -ecy);

    ctx.fillStyle = e.data.kind === "turret" ? "#6C4A3A" : pal.enemy;
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 2;
    if (e.data.kind === "hopper") {
      ctx.beginPath();
      ctx.roundRect(e.x, e.y, e.data.w, e.data.h, 12);
      ctx.fill();
      ctx.stroke();
    } else if (e.data.kind === "turret") {
      ctx.beginPath();
      ctx.roundRect(e.x, e.y + 4, e.data.w, e.data.h - 4, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = pal.ink;
      ctx.fillRect(e.x + (e.dir < 0 ? -8 : e.data.w - 2), e.y + 11, 10, 8);
    } else {
      ctx.beginPath();
      ctx.roundRect(e.x, e.y, e.data.w, e.data.h, 8);
      ctx.fill();
      ctx.stroke();
      // Wind-up key on back
      ctx.strokeStyle = pal.accent;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(e.x + (e.dir > 0 ? -4 : e.data.w + 4), e.y + 14, 5, 0, Math.PI * 2);
      ctx.stroke();
    }
    drawFace(ctx, e.x + e.data.w / 2, e.y + e.data.h * 0.48, 10, e.dir, false, false, "#FAF7F0");
    ctx.restore();
  }

  // Player afterimage trail
  const p = state.player;
  if (!opts.reducedMotion) {
    for (const tr of p.trail) {
      ctx.save();
      ctx.globalAlpha = tr.alpha * 0.36;
      ctx.fillStyle = pal.player;
      ctx.beginPath();
      ctx.roundRect(tr.x, tr.y, p.w, p.h, 8);
      ctx.fill();
      ctx.restore();
    }
  }

  // Player character (postman with satchel & cap)
  if (!(p.invulnTimer > 0 && Math.floor(p.invulnTimer / 4) % 2 === 1)) {
    ctx.save();
    const pcx = p.x + p.w / 2;
    const pby = p.y + p.h;
    ctx.translate(pcx, pby);
    ctx.scale(p.scaleX, p.scaleY);
    ctx.translate(-pcx, -pby);

    // Body
    ctx.fillStyle = pal.player;
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(p.x, p.y + 4, p.w, p.h - 4, 8);
    ctx.fill();
    ctx.stroke();

    // Satchel strap
    ctx.fillStyle = pal.accent;
    ctx.fillRect(p.x + (p.facing > 0 ? 2 : p.w - 10), p.y + 20, 8, 9);
    ctx.strokeRect(p.x + (p.facing > 0 ? 2 : p.w - 10), p.y + 20, 8, 9);

    // Cap brim
    ctx.fillStyle = pal.ink;
    ctx.beginPath();
    ctx.roundRect(p.x + (p.facing > 0 ? 2 : -4), p.y, p.w + 2, 7, 3);
    ctx.fill();

    // Face
    drawFace(
      ctx,
      p.x + p.w / 2,
      p.y + 16,
      9.5,
      p.facing,
      state.blinkTimer < 0,
      p.invulnTimer > 36,
      "#FAF7F0"
    );
    ctx.restore();
  }

  // Projectiles
  for (const pr of state.projectiles) {
    ctx.fillStyle = pal.hazard;
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(pr.x, pr.y, pr.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Particles
  for (const pt of state.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;

  // Floating popups
  ctx.font = "bold 13px sans-serif";
  ctx.textAlign = "center";
  for (const pop of state.popups) {
    ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, pop.x, pop.y);
  }
  ctx.globalAlpha = 1;

  // Death points overlay from Tester bot report
  if (opts.showDeaths) {
    for (const d of opts.deaths) {
      if (d.stageIndex !== state.stageIndex) continue;
      ctx.strokeStyle = "#C83E2B";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(d.x - 8, d.y - 8);
      ctx.lineTo(d.x + 8, d.y + 8);
      ctx.moveTo(d.x + 8, d.y - 8);
      ctx.lineTo(d.x - 8, d.y + 8);
      ctx.stroke();
    }
  }

  // Edit mode selection highlights
  if (opts.mode === "edit") {
    for (const ent of editEntities) {
      const isSelected = ent.id === opts.selectedEntityId;
      const isHovered = ent.id === opts.hoveredEntityId;
      if (!isSelected && !isHovered) continue;
      ctx.save();
      const bx = ent.kind === "collectible" ? ent.x - 14 : ent.x - 3;
      const by = ent.kind === "collectible" ? ent.y - 14 : ent.y - 3;
      const bw = ent.kind === "collectible" ? 28 : (ent.w ?? 30) + 6;
      const bh = ent.kind === "collectible" ? 28 : (ent.h ?? 30) + 6;
      ctx.strokeStyle = isSelected ? "#1F5C73" : "rgba(31, 92, 115, 0.65)";
      ctx.lineWidth = isSelected ? 3 : 2;
      ctx.setLineDash(isSelected ? [] : [4, 4]);
      ctx.strokeRect(bx, by, bw, bh);
      ctx.setLineDash([]);
      if (isSelected) {
        ctx.fillStyle = "#1F5C73";
        ctx.font = "bold 11px sans-serif";
        ctx.textAlign = "left";
        const tw = ctx.measureText(ent.label).width + 10;
        ctx.fillRect(bx, Math.max(2, by - 18), tw, 16);
        ctx.fillStyle = "#FAF7F0";
        ctx.fillText(ent.label, bx + 5, Math.max(14, by - 6));
      }
      ctx.restore();
    }
  }

  ctx.restore();

  // Status banner (Stage Clear / Cleared / Game Over)
  if (state.status !== "playing") {
    ctx.fillStyle = "rgba(42, 36, 30, 0.72)";
    ctx.fillRect(viewW / 2 - 150, viewH / 2 - 48, 300, 96);
    ctx.strokeStyle = "#FAF7F0";
    ctx.lineWidth = 2;
    ctx.strokeRect(viewW / 2 - 144, viewH / 2 - 42, 288, 84);
    ctx.fillStyle = "#FAF7F0";
    ctx.textAlign = "center";
    ctx.font = "bold 22px sans-serif";
    const msg =
      state.status === "cleared"
        ? "全ステージ配達完了！"
        : state.status === "stage_clear"
        ? "面クリア！次の塔へ"
        : "ゲームオーバー";
    ctx.fillText(msg, viewW / 2, viewH / 2 - 4);
    ctx.font = "13px sans-serif";
    ctx.fillText(
      state.status === "stage_clear" ? `スコア ${state.score}` : `スコア ${state.score} ／ Rキーで再開`,
      viewW / 2,
      viewH / 2 + 24
    );
  }
}

function renderShooter(
  ctx: CanvasRenderingContext2D,
  spec: GameSpec,
  state: ShooterSimState,
  opts: RenderOptions,
  editEntities: EditableEntitySummary[],
  w: number,
  h: number
): void {
  const pal = spec.palette;
  const cfg = spec.shooter!;

  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, w, h);

  // Drafting grid or calm sea chart rings (no neon/particle mesh)
  if (opts.mode === "edit") {
    ctx.strokeStyle = "rgba(31, 92, 115, 0.14)";
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y < h; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  } else {
    // Lighthouse nautical chart rings
    ctx.strokeStyle = "rgba(62, 84, 91, 0.12)";
    ctx.lineWidth = 1.5;
    for (let r = 80; r <= 340; r += 85) {
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Gentle scrolling latitude marks
    ctx.fillStyle = "rgba(62, 84, 91, 0.14)";
    const off = (state.frame * 0.7) % 60;
    for (let y = off - 60; y < h; y += 60) {
      ctx.fillRect(14, y, 8, 2);
      ctx.fillRect(w - 22, y, 8, 2);
    }
  }

  // Obstacles (Lighthouse buoys)
  for (const obs of cfg.obstacles) {
    ctx.fillStyle = pal.terrain;
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(obs.x, obs.y, obs.w, obs.h, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.22)";
    ctx.fillRect(obs.x + 6, obs.y + 6, obs.w - 12, 8);
  }

  // Power-ups
  for (const item of state.powerUps) {
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 1.8;
    ctx.fillStyle =
      item.kind === "heal"
        ? "#2E6F4E"
        : item.kind === "shield"
        ? "#1F5C73"
        : pal.accent;
    ctx.beginPath();
    ctx.roundRect(item.x - 11, item.y - 11, 22, 22, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#FAF7F0";
    ctx.font = "bold 12px sans-serif";
    ctx.textAlign = "center";
    const ch =
      item.kind === "spread" ? "3" : item.kind === "rapid" ? "速" : item.kind === "shield" ? "盾" : "癒";
    ctx.fillText(ch, item.x, item.y + 4);
  }

  // Enemies
  for (const e of state.enemies) {
    if (!e.alive) continue;
    ctx.fillStyle = e.hurtTimer > 0 ? "#FAF7F0" : pal.enemy;
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (e.kind === "sniper") {
      ctx.moveTo(e.x, e.y + e.radius);
      ctx.lineTo(e.x - e.radius, e.y - e.radius * 0.7);
      ctx.lineTo(e.x + e.radius, e.y - e.radius * 0.7);
      ctx.closePath();
    } else if (e.kind === "spiral" || e.kind === "splitter") {
      for (let i = 0; i < 6; i++) {
        const ang = (Math.PI / 3) * i + e.angle * 0.5;
        const px = e.x + Math.cos(ang) * e.radius;
        const py = e.y + Math.sin(ang) * e.radius;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    } else {
      ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.stroke();
    drawFace(ctx, e.x, e.y + 2, e.radius * 0.65, 0, false, e.hurtTimer > 0, "#FAF7F0");
    // HP bar if damaged
    if (e.hp < e.maxHp) {
      ctx.fillStyle = "rgba(42,36,30,0.4)";
      ctx.fillRect(e.x - 14, e.y - e.radius - 9, 28, 4);
      ctx.fillStyle = pal.hazard;
      ctx.fillRect(e.x - 14, e.y - e.radius - 9, 28 * Math.max(0, e.hp / e.maxHp), 4);
    }
  }

  // Boss
  if (state.boss.active && !state.boss.defeated) {
    const b = state.boss;
    ctx.fillStyle = b.hurtTimer > 0 ? "#FAF7F0" : b.phase === 2 ? pal.hazard : pal.enemy;
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Tail ribbons
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 3;
    for (const off of [-20, 0, 20]) {
      const sway = opts.reducedMotion ? 0 : Math.sin(state.frame * 0.12 + off) * 7;
      ctx.beginPath();
      ctx.moveTo(b.x + off, b.y + b.radius - 6);
      ctx.quadraticCurveTo(b.x + off + sway, b.y + b.radius + 14, b.x + off - sway * 0.5, b.y + b.radius + 26);
      ctx.stroke();
    }
    drawFace(ctx, b.x, b.y, 18, 0, false, b.hurtTimer > 0, "#FAF7F0");

    // Boss HP bar
    ctx.fillStyle = "rgba(42,36,30,0.75)";
    ctx.fillRect(72, 16, w - 144, 14);
    ctx.fillStyle = b.phase === 2 ? "#C83E2B" : pal.accent;
    ctx.fillRect(74, 18, (w - 148) * Math.max(0, b.hp / b.maxHp), 10);
    ctx.fillStyle = "#FAF7F0";
    ctx.font = "bold 11px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`${b.name} ${b.phase === 2 ? "(第2形態)" : ""}`, w / 2, 27);
  }

  // Player trail
  const p = state.player;
  if (!opts.reducedMotion) {
    for (const tr of p.trail) {
      ctx.save();
      ctx.globalAlpha = tr.alpha * 0.38;
      ctx.fillStyle = pal.player;
      ctx.beginPath();
      ctx.arc(tr.x, tr.y, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // Player ship / lighthouse keeper
  if (!(p.invulnTimer > 0 && Math.floor(p.invulnTimer / 4) % 2 === 1)) {
    ctx.save();
    if (p.shield > 0) {
      ctx.strokeStyle = "#1F5C73";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 20, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = pal.player;
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 16);
    ctx.lineTo(p.x + 14, p.y + 12);
    ctx.lineTo(p.x, p.y + 6);
    ctx.lineTo(p.x - 14, p.y + 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Hitbox core indicator
    ctx.fillStyle = "#FAF7F0";
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(3.5, cfg.playerParams.hitboxRadius * 0.48), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Projectiles
  for (const pr of state.projectiles) {
    ctx.fillStyle = pr.fromPlayer ? pal.accent : pal.hazard;
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    if (pr.fromPlayer) {
      ctx.roundRect(pr.x - 3, pr.y - 8, 6, 16, 3);
    } else {
      ctx.arc(pr.x, pr.y, pr.radius, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.stroke();
  }

  // Particles
  for (const pt of state.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;

  // Floating popups
  ctx.font = "bold 13px sans-serif";
  ctx.textAlign = "center";
  for (const pop of state.popups) {
    ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, pop.x, pop.y);
  }
  ctx.globalAlpha = 1;

  // Death points overlay
  if (opts.showDeaths) {
    for (const d of opts.deaths) {
      ctx.strokeStyle = "#C83E2B";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(d.x - 8, d.y - 8);
      ctx.lineTo(d.x + 8, d.y + 8);
      ctx.moveTo(d.x + 8, d.y - 8);
      ctx.lineTo(d.x - 8, d.y + 8);
      ctx.stroke();
    }
  }

  // Edit highlights
  if (opts.mode === "edit") {
    for (const ent of editEntities) {
      const isSelected = ent.id === opts.selectedEntityId;
      const isHovered = ent.id === opts.hoveredEntityId;
      if (!isSelected && !isHovered) continue;
      ctx.save();
      ctx.strokeStyle = isSelected ? "#1F5C73" : "rgba(31, 92, 115, 0.65)";
      ctx.lineWidth = isSelected ? 3 : 2;
      ctx.setLineDash(isSelected ? [] : [4, 4]);
      if (ent.kind === "obstacle") {
        ctx.strokeRect(ent.x - 4, ent.y - 4, (ent.w ?? 40) + 8, (ent.h ?? 40) + 8);
      } else {
        const rad = ent.kind === "boss" ? 44 : 24;
        ctx.beginPath();
        ctx.arc(ent.x, ent.y, rad, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      if (isSelected) {
        ctx.fillStyle = "#1F5C73";
        ctx.font = "bold 11px sans-serif";
        ctx.textAlign = "center";
        ctx.fillRect(ent.x - 46, Math.max(4, ent.y - 42), 92, 16);
        ctx.fillStyle = "#FAF7F0";
        ctx.fillText(ent.label, ent.x, Math.max(16, ent.y - 30));
      }
      ctx.restore();
    }
  }

  // Wave banner
  if (state.status === "playing" && state.waveBannerTimer > 0 && !state.boss.active) {
    const wave = cfg.waves[state.waveIndex];
    if (wave) {
      ctx.fillStyle = "rgba(42,36,30,0.72)";
      ctx.fillRect(w / 2 - 140, h / 2 - 22, 280, 40);
      ctx.fillStyle = "#FAF7F0";
      ctx.font = "bold 16px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(wave.name, w / 2, h / 2 + 4);
    }
  }

  // End banner
  if (state.status !== "playing") {
    ctx.fillStyle = "rgba(42, 36, 30, 0.78)";
    ctx.fillRect(w / 2 - 150, h / 2 - 48, 300, 96);
    ctx.strokeStyle = "#FAF7F0";
    ctx.lineWidth = 2;
    ctx.strokeRect(w / 2 - 144, h / 2 - 42, 288, 84);
    ctx.fillStyle = "#FAF7F0";
    ctx.textAlign = "center";
    ctx.font = "bold 22px sans-serif";
    ctx.fillText(state.status === "cleared" ? "大彗星撃破！防衛成功" : "ゲームオーバー", w / 2, h / 2 - 4);
    ctx.font = "13px sans-serif";
    ctx.fillText(`スコア ${state.score} ／ かすめ ${state.grazeCount} ／ Rで再開`, w / 2, h / 2 + 24);
  }
}
