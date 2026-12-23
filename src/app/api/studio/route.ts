import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import {
  PATCH_ADJUSTMENT_JSON_SCHEMA,
  PROPOSALS_JSON_SCHEMA,
} from "@/game-core";
import {
  AVAILABLE_GEMINI_MODELS,
  DEFAULT_GEMINI_MODEL,
  GEMINI_CUSTOM_GAME_TIMEOUT_MS,
  GEMINI_RATE_WINDOW_MS,
  GEMINI_TIMEOUT_MS,
  MAX_GEMINI_CALLS_PER_WINDOW,
} from "@/studio/ai-config";
import { validateCustomGameHtml } from "@/studio/custom-game-guard";
import {
  CUSTOM_GAME_HTML_JSON_SCHEMA,
  CUSTOM_PROPOSALS_JSON_SCHEMA,
} from "@/studio/custom-types";

const callTimestamps: number[] = [];

function checkRateLimit(): boolean {
  const now = Date.now();
  while (callTimestamps.length > 0 && now - callTimestamps[0]! > GEMINI_RATE_WINDOW_MS) {
    callTimestamps.shift();
  }
  if (callTimestamps.length >= MAX_GEMINI_CALLS_PER_WINDOW) {
    return false;
  }
  callTimestamps.push(now);
  return true;
}

/**
 * Strips any potential API key / token substrings before returning errors to client.
 */
function sanitizeError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err ?? "unknown error");
  return raw
    .replace(/AIza[0-9A-Za-z_-]{10,}/g, "[REDACTED]")
    .replace(/AQ\.[0-9A-Za-z_.-]{10,}/g, "[REDACTED]")
    .replace(/[A-Za-z0-9+/=_-]{36,}/g, "[REDACTED]")
    .slice(0, 120);
}

const requestSchema = z.object({
  action: z.enum([
    "proposeConcepts",
    "tuneInitialSpec",
    "improveFailedSpec",
    "applyChatInstruction",
    "proposeCustomConcepts",
    "generateCustomGame",
    "repairCustomGame",
  ]),
  model: z.string().optional(),
  themePrompt: z.string().max(400).optional(),
  instruction: z.string().max(500).optional(),
  proposal: z.record(z.string(), z.unknown()).optional(),
  artStyle: z.record(z.string(), z.unknown()).optional(),
  currentHtml: z.string().max(190_000).optional(),
  errorLog: z.array(z.string().max(300)).max(20).optional(),
  baseSpec: z.record(z.string(), z.unknown()).optional(),
  spec: z.record(z.string(), z.unknown()).optional(),
  specSummary: z.record(z.string(), z.unknown()).optional(),
  selectedEntity: z.record(z.string(), z.unknown()).nullable().optional(),
  reportSummary: z.record(z.string(), z.unknown()).optional(),
});

const TEAM_SYSTEM_INSTRUCTION = `あなたは小さなゲーム制作スタジオ『つくえ製作所』の制作チームです。
6人の職人が短い自然な日本語で実務的に話します（佐伯=ディレクター, 桐生=企画, 瀬戸=プログラマー, 橘=ステージ担当, 鳴海=アート・サウンド, 犬飼=テスター）。
「シームレス」「パワフル」「革新的」などの空疎な宣伝文句は使わず、手触り・数値・面白さの根拠を端的に返してください。
必ず指定されたJSONスキーマのみを出力してください。`;

const CUSTOM_CODE_RULES = `【絶対条件：単体HTML5ゲーム安全規約】
- <!DOCTYPE html> から </html> まで単体ファイルで完結させること。
- <canvas> 描画 + Web Audio 合成音（初回操作で AudioContext.resume()、ミュートボタン付き）を使うこと。
- タイトル画面→プレイ画面→リザルト画面→リトライを必ず実装すること。
- スマホ用タッチボタン（pointerdown / pointerup）とキーボード操作の両方を実装すること。
- 紫〜青グラデーション、発光ネオン、ガラス風カードは禁止。必ず指定された絵柄（palette, lineWidth, texture）を使うこと。
- 禁止事項（静的検査で即却下）：fetch / XMLHttpRequest / WebSocket / EventSource / sendBeacon / 外部URL(http/https) / <script src> / <link href> / @import / import() / localStorage / sessionStorage / indexedDB / document.cookie / window.top / top.location / parent.location / window.open / eval / new Function。`;

function pickModel(requested?: string): string {
  if (requested && (AVAILABLE_GEMINI_MODELS as readonly string[]).includes(requested)) {
    return requested;
  }
  return DEFAULT_GEMINI_MODEL;
}

function resolveCustomTimeoutMs(): number {
  const fromEnv = Number(process.env.GEMINI_CUSTOM_TIMEOUT_MS);
  if (Number.isFinite(fromEnv) && fromEnv >= 3_000 && fromEnv <= 55_000) {
    return Math.round(fromEnv);
  }
  return GEMINI_CUSTOM_GAME_TIMEOUT_MS;
}

export async function GET() {
  const configured = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0);
  return NextResponse.json({
    configured,
    defaultModel: DEFAULT_GEMINI_MODEL,
    availableModels: AVAILABLE_GEMINI_MODELS,
  });
}

export async function POST(req: Request) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    // Graceful HTTP 200 fallback so the browser logs ZERO console errors
    return NextResponse.json({
      ok: false,
      fallback: true,
      reason: "GEMINI_API_KEY未設定",
    });
  }

  let bodyRaw: unknown;
  try {
    bodyRaw = await req.json();
  } catch {
    return NextResponse.json({
      ok: false,
      fallback: true,
      reason: "リクエストJSON不正",
    });
  }

  const parsed = requestSchema.safeParse(bodyRaw);
  if (!parsed.success) {
    return NextResponse.json({
      ok: false,
      fallback: true,
      reason: "入力スキーマ不正",
    });
  }

  if (!checkRateLimit()) {
    return NextResponse.json({
      ok: false,
      fallback: true,
      reason: "呼び出し上限（レート制限）",
    });
  }

  const body = parsed.data;
  const model = pickModel(body.model);
  const isCodeAction = body.action === "generateCustomGame" || body.action === "repairCustomGame";
  const timeoutMs = isCodeAction ? resolveCustomTimeoutMs() : GEMINI_TIMEOUT_MS;

  let inputPrompt = "";
  let schema: Record<string, unknown> = PATCH_ADJUSTMENT_JSON_SCHEMA as unknown as Record<string, unknown>;

  if (body.action === "proposeConcepts") {
    schema = PROPOSALS_JSON_SCHEMA as unknown as Record<string, unknown>;
    inputPrompt = `お題: 「${body.themePrompt ?? "楽しい2Dゲーム"}」
このお題から、明確に方向性が違う3つの2Dゲーム企画案（platformer / shooter の両方を含める）と、企画(planner)・ディレクター(director)の短い一言を作成してください。`;
  } else if (body.action === "proposeCustomConcepts") {
    schema = CUSTOM_PROPOSALS_JSON_SCHEMA as unknown as Record<string, unknown>;
    inputPrompt = `お題: 「${body.themePrompt ?? "ひと工夫あるミニゲーム"}」
これは「自由生成モード（コードごと新規作成）」です。リズム・落ち物・パズル・ミニRPG・独自ルールなど、ルール・操作・勝利条件が明確に違う3案を作成してください。
各案には controlsSummary / ruleSummary / winCondition / heroName / heroQuote / plannerNote を簡潔な日本語で入れてください。`;
  } else if (body.action === "generateCustomGame") {
    schema = CUSTOM_GAME_HTML_JSON_SCHEMA as unknown as Record<string, unknown>;
    inputPrompt = `お題: 「${body.themePrompt ?? ""}」
採用企画: ${JSON.stringify(body.proposal ?? {})}
採用絵柄: ${JSON.stringify(body.artStyle ?? {})}
この企画と絵柄をそのまま反映した、本当に遊べて面白い単体HTML5 Canvasゲームを \`html\` フィールドに出力してください。
${CUSTOM_CODE_RULES}`;
  } else if (body.action === "repairCustomGame") {
    schema = CUSTOM_GAME_HTML_JSON_SCHEMA as unknown as Record<string, unknown>;
    inputPrompt = `既存の単体HTMLゲームを修正・改造してください。
改造指示: ${body.instruction ? `「${body.instruction}」` : "エラー修正と描画・起動の安定化"}
検知エラーログ: ${JSON.stringify(body.errorLog ?? [])}
指定絵柄（変更指示があれば優先）: ${JSON.stringify(body.artStyle ?? null)}
現在のHTML:
${(body.currentHtml ?? "").slice(0, 60_000)}
修正後の完全な単体HTMLを \`html\` フィールドに出力し、\`summary\` と teamLines（tester / programmer）を返してください。
${CUSTOM_CODE_RULES}`;
  } else if (body.action === "tuneInitialSpec") {
    inputPrompt = `お題: 「${body.themePrompt ?? ""}」
採用案: ${JSON.stringify(body.proposal ?? {})}
基本配色・手触り・音・パラメータの初期チューニングパッチ（paletteUpdate, feelUpdate, soundUpdate, platformerParamsDelta または shooterParamsDelta）を返してください。紫〜青グラデやネオン原色は避け、紙とインクに馴染む落ち着いたHex色を選んでください。`;
  } else if (body.action === "improveFailedSpec") {
    inputPrompt = `以下のボット自動テスト結果の失敗原因を読み、クリア率が上がる修正パッチを作成してください。
計測結果: ${JSON.stringify(body.reportSummary ?? {})}
ジャンル: ${(body.spec as Record<string, unknown> | undefined)?.genre ?? "platformer"}
必ず数値（jumpVelocityMul, maxGapCapPx, enemySpeedMul, enemyFireIntervalMul, enemyBulletSpeedMul など）と、tester / programmer の短い一言を返してください。`;
  } else {
    inputPrompt = `ユーザーの編集指示: 「${body.instruction ?? ""}」
選択中の対象: ${JSON.stringify(body.selectedEntity ?? null)}
現在のゲーム要約: ${JSON.stringify(body.specSummary ?? {})}
この指示を反映する最小限の修正パッチと、programmer / tester の短い一言を返してください。`;
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { timeout: timeoutMs },
    });

    const interaction = await Promise.race([
      ai.interactions.create({
        model,
        system_instruction: TEAM_SYSTEM_INSTRUCTION,
        input: inputPrompt,
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema,
        },
      }),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("timeout")), timeoutMs)
      ),
    ]);

    const text = interaction.output_text;
    if (!text) {
      return NextResponse.json({
        ok: false,
        fallback: true,
        reason: "Gemini応答が空",
      });
    }

    const parsedJson = JSON.parse(text) as Record<string, unknown>;
    const tokensUsed = interaction.usage?.total_tokens;

    if (body.action === "proposeConcepts" || body.action === "proposeCustomConcepts") {
      if (!Array.isArray(parsedJson.proposals) || parsedJson.proposals.length < 2) {
        return NextResponse.json({
          ok: false,
          fallback: true,
          reason: "企画案スキーマ不正",
        });
      }
      return NextResponse.json({
        ok: true,
        model,
        tokensUsed,
        data: parsedJson,
      });
    }

    if (isCodeAction) {
      const rawHtml = typeof parsedJson.html === "string" ? parsedJson.html : "";
      const check = validateCustomGameHtml(rawHtml);
      if (!check.ok) {
        return NextResponse.json({
          ok: false,
          fallback: true,
          reason: `静的検査NG: ${check.issues[0] ?? "禁止パターン検出"}`,
          issues: check.issues,
        });
      }
      return NextResponse.json({
        ok: true,
        model,
        tokensUsed,
        data: {
          title: typeof parsedJson.title === "string" ? parsedJson.title.slice(0, 40) : "新規ゲーム",
          summary: typeof parsedJson.summary === "string" ? parsedJson.summary.slice(0, 140) : "単体HTMLを生成",
          html: check.html,
          teamLines: Array.isArray(parsedJson.teamLines) ? parsedJson.teamLines.slice(0, 6) : [],
        },
      });
    }

    const { summary, teamLines, ...patch } = parsedJson;
    return NextResponse.json({
      ok: true,
      model,
      tokensUsed,
      data: {
        summary: typeof summary === "string" ? summary.slice(0, 120) : "調整パッチを適用",
        patch,
        teamLines: Array.isArray(teamLines) ? teamLines.slice(0, 6) : [],
      },
    });
  } catch (err) {
    return NextResponse.json({
      ok: false,
      fallback: true,
      reason: `Gemini切替: ${sanitizeError(err)}`,
    });
  }
}
