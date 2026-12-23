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
  GEMINI_RATE_WINDOW_MS,
  GEMINI_TIMEOUT_MS,
  MAX_GEMINI_CALLS_PER_WINDOW,
} from "@/studio/ai-config";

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
  ]),
  model: z.string().optional(),
  themePrompt: z.string().max(400).optional(),
  instruction: z.string().max(400).optional(),
  proposal: z.record(z.string(), z.unknown()).optional(),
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

function pickModel(requested?: string): string {
  if (requested && (AVAILABLE_GEMINI_MODELS as readonly string[]).includes(requested)) {
    return requested;
  }
  return DEFAULT_GEMINI_MODEL;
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

  let inputPrompt = "";
  let schema: Record<string, unknown> = PATCH_ADJUSTMENT_JSON_SCHEMA as unknown as Record<string, unknown>;

  if (body.action === "proposeConcepts") {
    schema = PROPOSALS_JSON_SCHEMA as unknown as Record<string, unknown>;
    inputPrompt = `お題: 「${body.themePrompt ?? "楽しい2Dゲーム"}」
このお題から、明確に方向性が違う3つの2Dゲーム企画案（platformer / shooter の両方を含める）と、企画(planner)・ディレクター(director)の短い一言を作成してください。`;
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
      httpOptions: { timeout: GEMINI_TIMEOUT_MS },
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
        setTimeout(() => reject(new Error("timeout")), GEMINI_TIMEOUT_MS)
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

    if (body.action === "proposeConcepts") {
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
