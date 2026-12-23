import { z } from "zod";
import type { DeathPoint, EntityPatch, GameSpec } from "@/game-core";

export const STUDIO_PROTOCOL = "tsukue-studio-v1" as const;

export type RuntimeMode = "play" | "edit";

export type StudioToRuntimeMessage =
  | { protocol: typeof STUDIO_PROTOCOL; type: "STUDIO_SET_SPEC"; spec: GameSpec; stageOrWaveIndex?: number; restart?: boolean }
  | { protocol: typeof STUDIO_PROTOCOL; type: "STUDIO_SET_MODE"; mode: RuntimeMode }
  | { protocol: typeof STUDIO_PROTOCOL; type: "STUDIO_SET_STAGE"; stageOrWaveIndex: number }
  | { protocol: typeof STUDIO_PROTOCOL; type: "STUDIO_SELECT_ENTITY"; entityId: string | null }
  | { protocol: typeof STUDIO_PROTOCOL; type: "STUDIO_OVERLAY_DEATHS"; visible: boolean; deaths: DeathPoint[] }
  | { protocol: typeof STUDIO_PROTOCOL; type: "STUDIO_SET_MUTED"; muted: boolean }
  | { protocol: typeof STUDIO_PROTOCOL; type: "STUDIO_RESTART" }
  | { protocol: typeof STUDIO_PROTOCOL; type: "STUDIO_SET_REDUCED_MOTION"; reducedMotion: boolean };

export type RuntimeToStudioMessage =
  | { protocol: typeof STUDIO_PROTOCOL; type: "RUNTIME_READY" }
  | {
      protocol: typeof STUDIO_PROTOCOL;
      type: "RUNTIME_HUD";
      score: number;
      hp: number;
      maxHp: number;
      stageOrWaveIndex: number;
      stageOrWaveTotal: number;
      stageOrWaveName: string;
      elapsedSec: number;
      status: "playing" | "stage_clear" | "cleared" | "gameover";
      combo: number;
      grazeCount: number;
      bossHpRatio?: number;
      bossName?: string;
    }
  | { protocol: typeof STUDIO_PROTOCOL; type: "RUNTIME_ENTITY_SELECTED"; entityId: string | null; label?: string }
  | { protocol: typeof STUDIO_PROTOCOL; type: "RUNTIME_ENTITY_DRAGGING"; entityId: string; x: number; y: number }
  | { protocol: typeof STUDIO_PROTOCOL; type: "RUNTIME_ENTITY_DRAG_COMMIT"; entityId: string; patch: EntityPatch }
  | { protocol: typeof STUDIO_PROTOCOL; type: "RUNTIME_ERROR"; message: string };

const runtimeToStudioSchema = z.discriminatedUnion("type", [
  z.object({
    protocol: z.literal(STUDIO_PROTOCOL),
    type: z.literal("RUNTIME_READY"),
  }),
  z.object({
    protocol: z.literal(STUDIO_PROTOCOL),
    type: z.literal("RUNTIME_HUD"),
    score: z.number().finite().min(0).max(10_000_000),
    hp: z.number().finite().min(0).max(20),
    maxHp: z.number().finite().min(1).max(20),
    stageOrWaveIndex: z.number().int().min(0).max(20),
    stageOrWaveTotal: z.number().int().min(1).max(20),
    stageOrWaveName: z.string().max(80),
    elapsedSec: z.number().finite().min(0).max(9999),
    status: z.enum(["playing", "stage_clear", "cleared", "gameover"]),
    combo: z.number().int().min(0).max(999),
    grazeCount: z.number().int().min(0).max(99999),
    bossHpRatio: z.number().finite().min(0).max(1).optional(),
    bossName: z.string().max(60).optional(),
  }),
  z.object({
    protocol: z.literal(STUDIO_PROTOCOL),
    type: z.literal("RUNTIME_ENTITY_SELECTED"),
    entityId: z.string().max(64).nullable(),
    label: z.string().max(64).optional(),
  }),
  z.object({
    protocol: z.literal(STUDIO_PROTOCOL),
    type: z.literal("RUNTIME_ENTITY_DRAGGING"),
    entityId: z.string().max(64),
    x: z.number().finite().min(-100).max(4000),
    y: z.number().finite().min(-100).max(1200),
  }),
  z.object({
    protocol: z.literal(STUDIO_PROTOCOL),
    type: z.literal("RUNTIME_ENTITY_DRAG_COMMIT"),
    entityId: z.string().max(64),
    patch: z.object({
      x: z.number().finite().min(-100).max(4000).optional(),
      y: z.number().finite().min(-100).max(1200).optional(),
    }),
  }),
  z.object({
    protocol: z.literal(STUDIO_PROTOCOL),
    type: z.literal("RUNTIME_ERROR"),
    message: z.string().max(240),
  }),
]);

export function parseRuntimeToStudioMessage(raw: unknown): RuntimeToStudioMessage | null {
  if (typeof raw !== "object" || raw === null) return null;
  const res = runtimeToStudioSchema.safeParse(raw);
  return res.success ? res.data : null;
}

export function isStudioToRuntimeMessage(raw: unknown): raw is StudioToRuntimeMessage {
  if (typeof raw !== "object" || raw === null) return false;
  const obj = raw as Record<string, unknown>;
  if (obj.protocol !== STUDIO_PROTOCOL || typeof obj.type !== "string") return false;
  return [
    "STUDIO_SET_SPEC",
    "STUDIO_SET_MODE",
    "STUDIO_SET_STAGE",
    "STUDIO_SELECT_ENTITY",
    "STUDIO_OVERLAY_DEATHS",
    "STUDIO_SET_MUTED",
    "STUDIO_RESTART",
    "STUDIO_SET_REDUCED_MOTION",
  ].includes(obj.type);
}
