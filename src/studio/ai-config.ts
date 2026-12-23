/**
 * Gemini API モデル設定（定数として1か所に集約）。
 * UIの設定ポップオーバーから選択モデルを変更可能。
 */
export const DEFAULT_GEMINI_MODEL = "gemini-4-hydrogen";

export const AVAILABLE_GEMINI_MODELS = [
  "gemini-4-hydrogen",
  "gemini-3.5-flash-lite",
  "gemini-4-neon",
] as const;

export type GeminiModelId = (typeof AVAILABLE_GEMINI_MODELS)[number];

export const GEMINI_TIMEOUT_MS = 8_500;
export const MAX_GEMINI_CALLS_PER_WINDOW = 30;
export const GEMINI_RATE_WINDOW_MS = 60_000;
