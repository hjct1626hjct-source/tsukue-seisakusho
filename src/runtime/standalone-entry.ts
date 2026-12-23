import {
  createPlatformerState,
  createShooterState,
  hitTestEntityAtPoint,
  listEditableEntities,
  stepPlatformer,
  stepShooter,
  validateAndClampGameSpec,
  type DeathPoint,
  type GameSpec,
  type InputState,
  type SimState,
} from "@/game-core";
import { getLogicalCanvasSize, renderGameFrame } from "./canvas-renderer";
import {
  STUDIO_PROTOCOL,
  isStudioToRuntimeMessage,
  type RuntimeMode,
  type RuntimeToStudioMessage,
} from "./protocol";
import { StudioAudioEngine } from "./web-audio";

declare global {
  interface Window {
    __TSUKUE_INITIAL_SPEC__?: GameSpec;
    __TSUKUE_INITIAL_MODE__?: RuntimeMode;
    __TSUKUE_INITIAL_MUTED__?: boolean;
    __TSUKUE_STANDALONE__?: boolean;
  }
}

function sendToParent(msg: RuntimeToStudioMessage): void {
  if (window.parent && window.parent !== window) {
    window.parent.postMessage(msg, "*");
  }
}

function initRuntime(): void {
  const initialRaw = window.__TSUKUE_INITIAL_SPEC__;
  if (!initialRaw) return;

  let spec = validateAndClampGameSpec(initialRaw);
  let mode: RuntimeMode = window.__TSUKUE_INITIAL_MODE__ ?? "play";
  let stageOrWaveIndex = 0;
  let selectedEntityId: string | null = null;
  let hoveredEntityId: string | null = null;
  let showDeaths = false;
  let deaths: DeathPoint[] = [];
  let reducedMotion =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const audio = new StudioAudioEngine();
  audio.configure(spec.sound);
  audio.setMuted(Boolean(window.__TSUKUE_INITIAL_MUTED__));

  const canvas = document.getElementById("game-canvas") as HTMLCanvasElement | null;
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const logical = getLogicalCanvasSize(spec);
  canvas.width = logical.w;
  canvas.height = logical.h;

  let state: SimState =
    spec.genre === "platformer"
      ? createPlatformerState(spec, 0, 12345)
      : createShooterState(spec, 0, 54321);

  const keys = new Set<string>();
  const touch = { left: false, right: false, up: false, down: false, jump: false, fire: false, dash: false };
  let prevJump = false;
  let prevDash = false;
  let autoFire = spec.genre === "shooter";
  let audioUnlocked = false;

  const unlockAudio = () => {
    if (!audioUnlocked) {
      audioUnlocked = true;
      audio.unlock();
      if (mode === "play") audio.startBgm();
    }
  };

  function restart(nextStageIdx?: number): void {
    const idx = nextStageIdx ?? stageOrWaveIndex;
    stageOrWaveIndex = idx;
    const sz = getLogicalCanvasSize(spec);
    canvas!.width = sz.w;
    canvas!.height = sz.h;
    state =
      spec.genre === "platformer"
        ? createPlatformerState(spec, idx, 12345 + idx * 17)
        : createShooterState(spec, idx, 54321 + idx * 19);
    prevJump = false;
    prevDash = false;
    postHud();
  }

  function postHud(): void {
    const total =
      spec.genre === "platformer" ? spec.platformer!.stages.length : spec.shooter!.waves.length + 1;
    let stageName = "";
    let stageIdx = 0;
    let bossHpRatio: number | undefined;
    let bossName: string | undefined;

    if (state.genre === "platformer") {
      stageIdx = state.stageIndex;
      stageName = spec.platformer!.stages[stageIdx]?.name ?? `第${stageIdx + 1}面`;
    } else {
      stageIdx = Math.min(state.waveIndex, spec.shooter!.waves.length);
      if (state.boss.active) {
        stageName = `ボス戦 ${state.boss.name}`;
        bossHpRatio = Math.max(0, state.boss.hp / Math.max(1, state.boss.maxHp));
        bossName = state.boss.name;
      } else {
        stageName = spec.shooter!.waves[stageIdx]?.name ?? `第${stageIdx + 1}波`;
      }
    }

    sendToParent({
      protocol: STUDIO_PROTOCOL,
      type: "RUNTIME_HUD",
      score: Math.max(0, Math.round(state.score)),
      hp: Math.max(0, state.player.hp),
      maxHp: Math.max(1, state.player.maxHp),
      stageOrWaveIndex: stageIdx,
      stageOrWaveTotal: total,
      stageOrWaveName: stageName,
      elapsedSec: Number((state.frame / 60).toFixed(1)),
      status: state.status,
      combo: state.combo,
      grazeCount: state.genre === "shooter" ? state.grazeCount : 0,
      ...(bossHpRatio !== undefined ? { bossHpRatio, bossName } : {}),
    });

    // Standalone header update
    const standaloneScore = document.getElementById("standalone-score");
    if (standaloneScore) {
      standaloneScore.textContent = `SCORE ${state.score}  |  HP ${state.player.hp}/${state.player.maxHp}  |  ${stageName}`;
    }
  }

  // Keyboard listeners
  window.addEventListener("keydown", (e) => {
    unlockAudio();
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space", " "].includes(e.key)) {
      e.preventDefault();
    }
    keys.add(e.code);
    if (e.code === "KeyR" && mode === "play") {
      restart(0);
    }
  });
  window.addEventListener("keyup", (e) => {
    keys.delete(e.code);
  });

  // Wire standalone UI controls if present
  const restartBtn = document.getElementById("standalone-restart");
  if (restartBtn) {
    restartBtn.addEventListener("click", () => {
      unlockAudio();
      restart(0);
    });
  }
  const muteBtn = document.getElementById("standalone-mute");
  let localMuted = Boolean(window.__TSUKUE_INITIAL_MUTED__);
  if (muteBtn) {
    muteBtn.addEventListener("click", () => {
      unlockAudio();
      localMuted = !localMuted;
      audio.setMuted(localMuted);
      muteBtn.textContent = localMuted ? "音OFF" : "音ON";
    });
  }

  // Touch buttons binding (pointer tracking)
  const bindHold = (id: string, field: keyof typeof touch) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      unlockAudio();
      el.setPointerCapture?.(e.pointerId);
      touch[field] = true;
      el.classList.add("active");
    });
    const release = () => {
      touch[field] = false;
      el.classList.remove("active");
    };
    el.addEventListener("pointerup", release);
    el.addEventListener("pointercancel", release);
    el.addEventListener("pointerleave", release);
  };
  bindHold("btn-left", "left");
  bindHold("btn-right", "right");
  bindHold("btn-up", "up");
  bindHold("btn-down", "down");
  bindHold("btn-jump", "jump");
  bindHold("btn-fire", "fire");
  bindHold("btn-dash", "dash");

  // Edit-mode canvas selection & drag
  let draggingId: string | null = null;
  let dragOffsetX = 0;
  let dragOffsetY = 0;
  let dragStartX = 0;
  let dragStartY = 0;
  let dragCurrentX = 0;
  let dragCurrentY = 0;

  const toWorldCoords = (clientX: number, clientY: number): { wx: number; wy: number } => {
    const rect = canvas.getBoundingClientRect();
    const sx = canvas.width / Math.max(1, rect.width);
    const sy = canvas.height / Math.max(1, rect.height);
    const vx = (clientX - rect.left) * sx;
    const vy = (clientY - rect.top) * sy;
    const camX = state.genre === "platformer" ? state.cameraX : 0;
    return { wx: vx + camX, wy: vy };
  };

  canvas.addEventListener("pointerdown", (e) => {
    unlockAudio();
    if (mode !== "edit") {
      // Allow clicking canvas to focus for keyboard input
      canvas.focus?.();
      return;
    }
    const { wx, wy } = toWorldCoords(e.clientX, e.clientY);
    const hit = hitTestEntityAtPoint(spec, stageOrWaveIndex, wx, wy);
    if (hit) {
      selectedEntityId = hit.id;
      draggingId = hit.id;
      dragOffsetX = hit.x - wx;
      dragOffsetY = hit.y - wy;
      dragStartX = hit.x;
      dragStartY = hit.y;
      dragCurrentX = hit.x;
      dragCurrentY = hit.y;
      canvas.setPointerCapture?.(e.pointerId);
      sendToParent({
        protocol: STUDIO_PROTOCOL,
        type: "RUNTIME_ENTITY_SELECTED",
        entityId: hit.id,
        label: hit.label,
      });
    } else {
      selectedEntityId = null;
      sendToParent({
        protocol: STUDIO_PROTOCOL,
        type: "RUNTIME_ENTITY_SELECTED",
        entityId: null,
      });
    }
  });

  canvas.addEventListener("pointermove", (e) => {
    if (mode !== "edit") return;
    const { wx, wy } = toWorldCoords(e.clientX, e.clientY);
    if (draggingId) {
      dragCurrentX = Math.round(wx + dragOffsetX);
      dragCurrentY = Math.round(wy + dragOffsetY);
      sendToParent({
        protocol: STUDIO_PROTOCOL,
        type: "RUNTIME_ENTITY_DRAGGING",
        entityId: draggingId,
        x: dragCurrentX,
        y: dragCurrentY,
      });
      // Immediately reflect position locally for crisp dragging feedback
      applyLiveEntityCoord(spec, state, draggingId, dragCurrentX, dragCurrentY);
    } else {
      const hit = hitTestEntityAtPoint(spec, stageOrWaveIndex, wx, wy);
      hoveredEntityId = hit ? hit.id : null;
      canvas.style.cursor = hit ? "grab" : "crosshair";
    }
  });

  const finishDrag = () => {
    if (!draggingId) return;
    const moved =
      Math.abs(dragCurrentX - dragStartX) >= 2 || Math.abs(dragCurrentY - dragStartY) >= 2;
    if (moved) {
      sendToParent({
        protocol: STUDIO_PROTOCOL,
        type: "RUNTIME_ENTITY_DRAG_COMMIT",
        entityId: draggingId,
        patch: { x: dragCurrentX, y: dragCurrentY },
      });
    }
    draggingId = null;
  };
  canvas.addEventListener("pointerup", finishDrag);
  canvas.addEventListener("pointercancel", finishDrag);

  // Incoming studio commands
  window.addEventListener("message", (event) => {
    if (event.source !== window.parent) return;
    const data = event.data;
    if (!isStudioToRuntimeMessage(data)) return;

    switch (data.type) {
      case "STUDIO_SET_SPEC": {
        try {
          const prevGenre = spec.genre;
          spec = validateAndClampGameSpec(data.spec);
          audio.configure(spec.sound);
          autoFire = spec.genre === "shooter";
          const targetIdx = data.stageOrWaveIndex ?? stageOrWaveIndex;
          if (data.restart || prevGenre !== spec.genre) {
            restart(targetIdx);
          } else {
            // Live parameter preview without wiping position in edit mode
            stageOrWaveIndex = targetIdx;
            if (mode === "edit") {
              state =
                spec.genre === "platformer"
                  ? createPlatformerState(spec, stageOrWaveIndex, 12345)
                  : createShooterState(spec, stageOrWaveIndex, 54321);
            }
          }
        } catch (err) {
          sendToParent({
            protocol: STUDIO_PROTOCOL,
            type: "RUNTIME_ERROR",
            message: err instanceof Error ? err.message : "spec適用エラー",
          });
        }
        break;
      }
      case "STUDIO_SET_MODE":
        mode = data.mode;
        canvas.style.cursor = mode === "edit" ? "crosshair" : "default";
        if (mode === "edit") {
          audio.stopBgm();
          // Reset cleanly so stage geometry aligns with spec coordinates
          restart(stageOrWaveIndex);
        } else if (audioUnlocked) {
          audio.startBgm();
        }
        break;
      case "STUDIO_SET_STAGE":
        restart(data.stageOrWaveIndex);
        break;
      case "STUDIO_SELECT_ENTITY":
        selectedEntityId = data.entityId;
        break;
      case "STUDIO_OVERLAY_DEATHS":
        showDeaths = data.visible;
        deaths = Array.isArray(data.deaths) ? data.deaths.slice(0, 80) : [];
        break;
      case "STUDIO_SET_MUTED":
        audio.setMuted(data.muted);
        break;
      case "STUDIO_SET_REDUCED_MOTION":
        reducedMotion = data.reducedMotion;
        break;
      case "STUDIO_RESTART":
        restart(stageOrWaveIndex);
        break;
    }
  });

  // Update touch button layout visibility by genre
  const syncTouchClass = () => {
    const pad = document.getElementById("touch-controls");
    if (pad) pad.setAttribute("data-genre", spec.genre);
  };
  syncTouchClass();

  // Fixed-timestep loop
  let accumulator = 0;
  let lastTime = performance.now();
  let hudTick = 0;

  const readInput = (): InputState => {
    const left = keys.has("ArrowLeft") || keys.has("KeyA") || touch.left;
    const right = keys.has("ArrowRight") || keys.has("KeyD") || touch.right;
    const up = keys.has("ArrowUp") || keys.has("KeyW") || touch.up;
    const down = keys.has("ArrowDown") || keys.has("KeyS") || touch.down;
    const jump = keys.has("Space") || keys.has("ArrowUp") || keys.has("KeyW") || keys.has("KeyZ") || touch.jump;
    const fire = keys.has("KeyZ") || keys.has("Space") || touch.fire || (spec.genre === "shooter" && autoFire);
    const dash = keys.has("ShiftLeft") || keys.has("ShiftRight") || keys.has("KeyX") || touch.dash;
    const jumpPressed = jump && !prevJump;
    const dashPressed = dash && !prevDash;
    prevJump = jump;
    prevDash = dash;
    return { left, right, up, down, jump, jumpPressed, fire, dashPressed };
  };

  function loop(now: number): void {
    const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;

    if (mode === "play") {
      accumulator += dt;
      while (accumulator >= 1 / 60) {
        accumulator -= 1 / 60;
        const inp = readInput();
        try {
          if (state.genre === "platformer") {
            stepPlatformer(state, spec, inp);
          } else {
            stepShooter(state, spec, inp);
          }
          for (const ev of state.events) {
            audio.playSfx(ev.type);
          }
        } catch (err) {
          sendToParent({
            protocol: STUDIO_PROTOCOL,
            type: "RUNTIME_ERROR",
            message: err instanceof Error ? err.message : "実行エラー",
          });
          break;
        }
      }
    }

    const entities = mode === "edit" ? listEditableEntities(spec, stageOrWaveIndex) : [];
    renderGameFrame(
      ctx!,
      spec,
      state,
      {
        mode,
        stageOrWaveIndex,
        selectedEntityId,
        hoveredEntityId,
        showDeaths,
        deaths,
        reducedMotion,
      },
      entities
    );

    hudTick += 1;
    if (hudTick % 6 === 0) {
      postHud();
    }

    requestAnimationFrame(loop);
  }

  sendToParent({ protocol: STUDIO_PROTOCOL, type: "RUNTIME_READY" });
  postHud();
  requestAnimationFrame(loop);
}

function applyLiveEntityCoord(
  spec: GameSpec,
  state: SimState,
  entityId: string,
  x: number,
  y: number
): void {
  if (state.genre === "platformer" && spec.platformer) {
    const p = state.platforms.find((it) => it.data.id === entityId);
    if (p) {
      p.x = x;
      p.y = y;
      p.data.x = x;
      p.data.y = y;
      return;
    }
    const e = state.enemies.find((it) => it.data.id === entityId);
    if (e) {
      e.x = x;
      e.y = y;
      e.originX = x;
      return;
    }
    const st = spec.platformer.stages[state.stageIndex];
    if (!st) return;
    if (entityId === `goal-${state.stageIndex}`) {
      st.goal.x = x;
      st.goal.y = y;
    } else if (entityId === `spawn-${state.stageIndex}`) {
      st.spawn.x = x;
      st.spawn.y = y;
      state.player.x = x;
      state.player.y = y;
    } else {
      const hz = st.hazards.find((it) => it.id === entityId);
      if (hz) {
        hz.x = x;
        hz.y = y;
      }
      const c = st.collectibles.find((it) => it.id === entityId);
      if (c) {
        c.x = x;
        c.y = y;
      }
    }
  } else if (state.genre === "shooter" && spec.shooter) {
    const obs = spec.shooter.obstacles.find((it) => it.id === entityId);
    if (obs) {
      obs.x = x;
      obs.y = y;
      return;
    }
    if (spec.shooter.boss.id === entityId) {
      state.boss.x = x;
      state.boss.y = y;
      return;
    }
    const e = state.enemies.find((it) => it.id === entityId);
    if (e) {
      e.x = x;
      e.y = y;
    }
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initRuntime);
} else {
  initRuntime();
}
