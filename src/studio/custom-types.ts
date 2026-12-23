import { z } from "zod";
import type { Genre } from "@/game-core";

export type StudioMode = "robust" | "custom";
export type WizardModeChoice = "auto" | StudioMode;
export type CustomGenreHint = "rhythm" | "puzzle" | "rpg" | "arcade" | "other";

export type ArtTextureKind =
  | "paper-grain"
  | "chalk-dust"
  | "woodcut-lines"
  | "blueprint-grid"
  | "clean-flat";

export type SoundMoodKind = "marimba" | "chiptune" | "kalimba" | "synth-soft";
export type CharacterShapeKind = "round-chibi" | "sharp-pixel" | "ink-brush" | "paper-cutout";
export type StrokeTouchKind = "solid" | "double-ink" | "dashed-chalk" | "pixel-step";

export interface ArtStylePalette {
  bg: string;
  surface: string;
  primary: string;
  secondary: string;
  accent: string;
  hazard: string;
  ink: string;
}

export interface ArtStyleOption {
  id: "style-a" | "style-b";
  name: string;
  description: string;
  lineWidth: number;
  texture: ArtTextureKind;
  soundMood: SoundMoodKind;
  characterShape?: CharacterShapeKind;
  strokeStyle?: StrokeTouchKind;
  palette: ArtStylePalette;
}

export interface CustomConceptProposal {
  id: string;
  title: string;
  subtitle: string;
  mode: StudioMode;
  genreHint: CustomGenreHint | Genre;
  controlsSummary: string;
  ruleSummary: string;
  winCondition: string;
  heroName: string;
  heroQuote: string;
  plannerNote: string;
}

export interface CustomStaticCheckResult {
  ok: boolean;
  html: string;
  issues: string[];
  bytes: number;
}

export interface CustomVerificationReport {
  timestamp: string;
  attempt: number;
  staticOk: boolean;
  staticIssues: string[];
  hasCanvas: boolean;
  canvasWidth: number;
  canvasHeight: number;
  isBlankCanvas: boolean;
  frameCount: number;
  pongReceived: boolean;
  runtimeErrors: string[];
  unhandledRejections: string[];
  elapsedMs: number;
  inputTested: boolean;
  passed: boolean;
  summary: string;
  failureReasons: string[];
}

export const CUSTOM_PROTOCOL = "tsukue-custom-v1" as const;

export type CustomToStudioMessage =
  | {
      protocol: typeof CUSTOM_PROTOCOL;
      type: "CUSTOM_PROBE";
      hasCanvas: boolean;
      canvasWidth: number;
      canvasHeight: number;
      isBlank: boolean;
      frameCount: number;
      elapsedMs: number;
    }
  | {
      protocol: typeof CUSTOM_PROTOCOL;
      type: "CUSTOM_ERROR";
      kind: "error" | "rejection";
      message: string;
    }
  | {
      protocol: typeof CUSTOM_PROTOCOL;
      type: "CUSTOM_PONG";
      elapsedMs: number;
    };

export type StudioToCustomMessage =
  | { protocol: typeof CUSTOM_PROTOCOL; type: "CUSTOM_PING" }
  | { protocol: typeof CUSTOM_PROTOCOL; type: "CUSTOM_SIMULATE_INPUT"; key: string }
  | { protocol: typeof CUSTOM_PROTOCOL; type: "CUSTOM_REQUEST_PROBE" };

const customToStudioSchema = z.discriminatedUnion("type", [
  z.object({
    protocol: z.literal(CUSTOM_PROTOCOL),
    type: z.literal("CUSTOM_PROBE"),
    hasCanvas: z.boolean(),
    canvasWidth: z.number().finite().min(0).max(4000),
    canvasHeight: z.number().finite().min(0).max(4000),
    isBlank: z.boolean(),
    frameCount: z.number().finite().min(0).max(1_000_000),
    elapsedMs: z.number().finite().min(0).max(600_000),
  }),
  z.object({
    protocol: z.literal(CUSTOM_PROTOCOL),
    type: z.literal("CUSTOM_ERROR"),
    kind: z.enum(["error", "rejection"]),
    message: z.string().max(400),
  }),
  z.object({
    protocol: z.literal(CUSTOM_PROTOCOL),
    type: z.literal("CUSTOM_PONG"),
    elapsedMs: z.number().finite().min(0).max(600_000),
  }),
]);

export function parseCustomToStudioMessage(raw: unknown): CustomToStudioMessage | null {
  if (typeof raw !== "object" || raw === null) return null;
  const res = customToStudioSchema.safeParse(raw);
  return res.success ? res.data : null;
}

export const CUSTOM_PROPOSALS_JSON_SCHEMA = {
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
          genreHint: {
            type: "string",
            enum: ["rhythm", "puzzle", "rpg", "arcade", "other"],
          },
          controlsSummary: { type: "string" },
          ruleSummary: { type: "string" },
          winCondition: { type: "string" },
          heroName: { type: "string" },
          heroQuote: { type: "string" },
          plannerNote: { type: "string" },
        },
        required: [
          "id",
          "title",
          "subtitle",
          "genreHint",
          "controlsSummary",
          "ruleSummary",
          "winCondition",
          "heroName",
          "heroQuote",
          "plannerNote",
        ],
      },
    },
    teamLines: {
      type: "array",
      items: {
        type: "object",
        properties: {
          memberId: {
            type: "string",
            enum: ["director", "planner", "programmer", "level", "artsound", "tester"],
          },
          text: { type: "string" },
        },
        required: ["memberId", "text"],
      },
    },
  },
  required: ["proposals", "teamLines"],
} as const;

export interface CustomGameBlueprint {
  title: string;
  targetMinutes: number;
  coreHook: string;
  progressionOutline: string[];
  enemyOrGimmickList: string[];
  specialSkillOrSystem: string;
  audioAndFeelPlan: string;
}

export const CUSTOM_BLUEPRINT_JSON_SCHEMA = {
  type: "object",
  properties: {
    blueprint: {
      type: "object",
      properties: {
        title: { type: "string" },
        targetMinutes: { type: "number" },
        coreHook: { type: "string" },
        progressionOutline: {
          type: "array",
          minItems: 3,
          maxItems: 5,
          items: { type: "string" },
        },
        enemyOrGimmickList: {
          type: "array",
          minItems: 3,
          maxItems: 6,
          items: { type: "string" },
        },
        specialSkillOrSystem: { type: "string" },
        audioAndFeelPlan: { type: "string" },
      },
      required: [
        "title",
        "targetMinutes",
        "coreHook",
        "progressionOutline",
        "enemyOrGimmickList",
        "specialSkillOrSystem",
        "audioAndFeelPlan",
      ],
    },
    teamLines: {
      type: "array",
      items: {
        type: "object",
        properties: {
          memberId: {
            type: "string",
            enum: ["director", "planner", "programmer", "level", "artsound", "tester"],
          },
          text: { type: "string" },
        },
        required: ["memberId", "text"],
      },
    },
  },
  required: ["blueprint", "teamLines"],
} as const;

export const CUSTOM_GAME_HTML_JSON_SCHEMA = {
  type: "object",
  properties: {
    title: { type: "string" },
    summary: { type: "string" },
    html: { type: "string" },
    teamLines: {
      type: "array",
      items: {
        type: "object",
        properties: {
          memberId: {
            type: "string",
            enum: ["director", "planner", "programmer", "level", "artsound", "tester"],
          },
          text: { type: "string" },
        },
        required: ["memberId", "text"],
      },
    },
  },
  required: ["title", "summary", "html", "teamLines"],
} as const;
