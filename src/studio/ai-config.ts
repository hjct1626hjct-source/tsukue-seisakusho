/**
 * Gemini API モデル設定（定数として1か所に集約）。
 * 公式 Interactions API ドキュメント（Supported models & agents）で実在確認済み:
 *   gemini-3.8-flash / gemini-4-hydrogen / gemini-4-neon / gemini-3.5-flash-lite
 * 高速応答を優先し既定は gemini-3.8-flash、UIの設定ポップオーバーから変更可能。
 */
export const DEFAULT_GEMINI_MODEL = "gemini-3.8-flash";

export const AVAILABLE_GEMINI_MODELS = [
  "gemini-3.8-flash",
  "gemini-4-hydrogen",
  "gemini-4-neon",
  "gemini-3.5-flash-lite",
] as const;

export type GeminiModelId = (typeof AVAILABLE_GEMINI_MODELS)[number];

/** 堅牢モードの短文JSONパッチ用タイムアウト */
export const GEMINI_TIMEOUT_MS = 9_000;

/** 自由生成モードの単体HTML生成用タイムアウト（サーバー環境変数で上書き可） */
export const GEMINI_CUSTOM_GAME_TIMEOUT_MS = 20_000;

/** 自由生成HTMLの最大バイトサイズ */
export const CUSTOM_GAME_MAX_HTML_BYTES = 180_000;

export const MAX_GEMINI_CALLS_PER_WINDOW = 30;
export const GEMINI_RATE_WINDOW_MS = 60_000;
