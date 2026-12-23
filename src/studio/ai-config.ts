/**
 * Gemini API モデル設定（定数として1か所に集約）。
 * 公式 Interactions API ドキュメント（Supported models & agents）で実在確認済み:
 *   gemini-4-hydrogen / gemini-4-neon / gemini-3.8-flash / gemini-3.5-flash-lite
 * UIの設定ポップオーバーから選択モデルを変更可能。
 */
export const DEFAULT_GEMINI_MODEL = "gemini-4-hydrogen";

export const AVAILABLE_GEMINI_MODELS = [
  "gemini-4-hydrogen",
  "gemini-4-neon",
  "gemini-3.8-flash",
  "gemini-3.5-flash-lite",
] as const;

export type GeminiModelId = (typeof AVAILABLE_GEMINI_MODELS)[number];

/** 堅牢モードの短文JSONパッチ用タイムアウト（Netlify無料枠10秒制限の手前） */
export const GEMINI_TIMEOUT_MS = 8_500;

/** 自由生成モードのコード生成用タイムアウト（デフォルト9.2秒、サーバー環境変数で延長可） */
export const GEMINI_CUSTOM_GAME_TIMEOUT_MS = 9_200;

/** 自由生成HTMLの最大バイトサイズ */
export const CUSTOM_GAME_MAX_HTML_BYTES = 180_000;

export const MAX_GEMINI_CALLS_PER_WINDOW = 30;
export const GEMINI_RATE_WINDOW_MS = 60_000;
