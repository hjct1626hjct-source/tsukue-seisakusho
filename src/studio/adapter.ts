import type { BotTestReport, EditableEntitySummary, GameSpec } from "@/game-core";
import { DEFAULT_GEMINI_MODEL, GEMINI_CUSTOM_GAME_TIMEOUT_MS, GEMINI_TIMEOUT_MS, type GeminiModelId } from "./ai-config";
import { validateCustomGameHtml } from "./custom-game-guard";
import {
  buildLocalCustomBlueprint,
  buildLocalCustomGameHtml,
  buildLocalCustomProposals,
  repairLocalCustomGameHtml,
} from "./custom-local-generator";
import type { ArtStyleOption, CustomConceptProposal, CustomGameBlueprint } from "./custom-types";
import {
  LocalEngineAdapter,
  type AdapterMeta,
  type BuildSpecResult,
  type ChatEditResult,
  type ConceptProposal,
  type ImproveResult,
  type ProposalsResult,
  type StudioAdapter,
  type StudioTeamLine,
} from "./local-engine";

export interface CustomProposalsResult {
  proposals: CustomConceptProposal[];
  teamLines: StudioTeamLine[];
  meta: AdapterMeta;
}

export interface CustomBlueprintResult {
  blueprint: CustomGameBlueprint;
  teamLines: StudioTeamLine[];
  meta: AdapterMeta;
}

export interface CustomGameResult {
  title: string;
  summary: string;
  html: string;
  teamLines: StudioTeamLine[];
  meta: AdapterMeta;
}

export interface AiUsageLogEntry {
  id: string;
  action: string;
  engine: "gemini" | "local";
  model: string;
  tokensUsed?: number;
  latencyMs: number;
  fallbackUsed: boolean;
  fallbackReason?: string;
  timestamp: string;
}

export interface StudioAdapterStatus {
  geminiConfigured: boolean;
  activeEngine: "gemini" | "local";
  selectedModel: GeminiModelId;
  preferLocal: boolean;
  lastFallbackReason?: string;
}

interface ApiEnvelope<T> {
  ok: boolean;
  fallback?: boolean;
  reason?: string;
  model?: string;
  tokensUsed?: number;
  data?: T;
}

async function postStudioApi<T>(
  payload: Record<string, unknown>,
  signal?: AbortSignal,
  timeoutMs: number = GEMINI_TIMEOUT_MS
): Promise<ApiEnvelope<T>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs + 1200);
  if (signal) {
    signal.addEventListener("abort", () => controller.abort(), { once: true });
  }
  try {
    const res = await fetch("/api/studio", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    if (!res.ok) {
      return { ok: false, fallback: true, reason: `HTTP ${res.status}` };
    }
    return (await res.json()) as ApiEnvelope<T>;
  } catch (err) {
    return {
      ok: false,
      fallback: true,
      reason: err instanceof Error && err.name === "AbortError" ? "タイムアウト" : "通信エラー",
    };
  } finally {
    clearTimeout(timer);
  }
}

export interface HybridClientHooks {
  getModel: () => string;
  isPreferLocal: () => boolean;
  onLog: (entry: AiUsageLogEntry) => void;
  onStatusChange: (engine: "gemini" | "local", reason?: string) => void;
}

/**
 * Hybrid StudioAdapter that tries GeminiAdapter (via server /api/studio) first
 * and seamlessly falls back to LocalEngineAdapter on unset key, error, timeout, or invalid JSON.
 */
export class HybridStudioAdapter implements StudioAdapter {
  private readonly local = new LocalEngineAdapter();
  private readonly hooks: HybridClientHooks;

  constructor(hooks: HybridClientHooks) {
    this.hooks = hooks;
  }

  private record(
    action: string,
    engine: "gemini" | "local",
    model: string,
    latencyMs: number,
    fallbackUsed: boolean,
    fallbackReason?: string,
    tokensUsed?: number
  ): void {
    this.hooks.onStatusChange(engine, fallbackUsed ? fallbackReason : undefined);
    this.hooks.onLog({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      action,
      engine,
      model,
      tokensUsed,
      latencyMs,
      fallbackUsed,
      fallbackReason,
      timestamp: new Date().toISOString(),
    });
  }

  async proposeConcepts(themePrompt: string): Promise<ProposalsResult> {
    const start = Date.now();
    const model = this.hooks.getModel() || DEFAULT_GEMINI_MODEL;

    if (!this.hooks.isPreferLocal()) {
      const resp = await postStudioApi<{
        proposals: ConceptProposal[];
        teamLines: ProposalsResult["teamLines"];
      }>({ action: "proposeConcepts", model, themePrompt });

      if (resp.ok && resp.data && Array.isArray(resp.data.proposals) && resp.data.proposals.length >= 2) {
        const latencyMs = Date.now() - start;
        this.record("企画案作成", "gemini", resp.model ?? model, latencyMs, false, undefined, resp.tokensUsed);
        return {
          proposals: resp.data.proposals,
          teamLines: resp.data.teamLines ?? [],
          meta: {
            engine: "gemini",
            model: resp.model ?? model,
            fallbackUsed: false,
            tokensUsed: resp.tokensUsed,
            latencyMs,
          },
        };
      }

      const fallback = await this.local.proposeConcepts(themePrompt);
      const latencyMs = Date.now() - start;
      const reason = resp.reason ?? "自作エンジンへ自動切替";
      this.record("企画案作成", "local", "local-procedural-v1", latencyMs, true, reason);
      return {
        ...fallback,
        meta: {
          engine: "local",
          model: "local-procedural-v1",
          fallbackUsed: true,
          fallbackReason: reason,
          latencyMs,
        },
      };
    }

    const res = await this.local.proposeConcepts(themePrompt);
    this.record("企画案作成", "local", res.meta.model, res.meta.latencyMs, false);
    return res;
  }

  async buildInitialSpec(themePrompt: string, proposal: ConceptProposal): Promise<BuildSpecResult> {
    const start = Date.now();
    const base = await this.local.buildInitialSpec(themePrompt, proposal);
    const model = this.hooks.getModel() || DEFAULT_GEMINI_MODEL;

    if (!this.hooks.isPreferLocal()) {
      const resp = await postStudioApi<{
        summary: string;
        patch: Record<string, unknown>;
        teamLines: BuildSpecResult["teamLines"];
      }>({ action: "tuneInitialSpec", model, themePrompt, proposal, baseSpec: base.spec });

      if (resp.ok && resp.data && resp.data.patch) {
        const latencyMs = Date.now() - start;
        const { applyPatchAdjustment } = await import("./patch-applier");
        const applied = applyPatchAdjustment(base.spec, {
          summary: resp.data.summary ?? "Gemini初期調整",
          ...resp.data.patch,
        });
        this.record("初期データ生成", "gemini", resp.model ?? model, latencyMs, false, undefined, resp.tokensUsed);
        return {
          spec: applied.spec,
          teamLines: resp.data.teamLines?.length ? resp.data.teamLines : base.teamLines,
          meta: {
            engine: "gemini",
            model: resp.model ?? model,
            fallbackUsed: false,
            tokensUsed: resp.tokensUsed,
            latencyMs,
          },
        };
      }

      const latencyMs = Date.now() - start;
      const reason = resp.reason ?? "自作エンジンへ自動切替";
      this.record("初期データ生成", "local", base.meta.model, latencyMs, true, reason);
      return {
        ...base,
        meta: { ...base.meta, fallbackUsed: true, fallbackReason: reason, latencyMs },
      };
    }

    this.record("初期データ生成", "local", base.meta.model, base.meta.latencyMs, false);
    return base;
  }

  async improveFailedSpec(spec: GameSpec, report: BotTestReport): Promise<ImproveResult> {
    const start = Date.now();
    const model = this.hooks.getModel() || DEFAULT_GEMINI_MODEL;

    if (!this.hooks.isPreferLocal()) {
      const resp = await postStudioApi<{
        summary: string;
        patch: Record<string, unknown>;
        teamLines: ImproveResult["teamLines"];
      }>({
        action: "improveFailedSpec",
        model,
        spec,
        reportSummary: {
          tacticalClearRate: report.tacticalClearRate,
          avgPlaySeconds: report.avgPlaySeconds,
          stuckCount: report.stuckCount,
          idleWinDetected: report.idleWinDetected,
          reachabilityIssues: report.reachabilityIssues.map((r) => r.message),
          failureDiagnosis: report.failureDiagnosis,
          deathPointCount: report.deathPoints.length,
        },
      });

      if (resp.ok && resp.data && resp.data.patch) {
        const latencyMs = Date.now() - start;
        const { applyPatchAdjustment } = await import("./patch-applier");
        const applied = applyPatchAdjustment(spec, {
          summary: resp.data.summary ?? "Gemini修正パッチ",
          ...resp.data.patch,
        });
        this.record("テスト差し戻し修正", "gemini", resp.model ?? model, latencyMs, false, undefined, resp.tokensUsed);
        return {
          spec: applied.spec,
          summary: resp.data.summary ?? "ボット結果に基づき修正しました",
          changedFields: applied.changedFields,
          teamLines: resp.data.teamLines ?? [],
          meta: {
            engine: "gemini",
            model: resp.model ?? model,
            fallbackUsed: false,
            tokensUsed: resp.tokensUsed,
            latencyMs,
          },
        };
      }

      const fallback = await this.local.improveFailedSpec(spec, report);
      const latencyMs = Date.now() - start;
      const reason = resp.reason ?? "自作エンジンへ自動切替";
      this.record("テスト差し戻し修正", "local", fallback.meta.model, latencyMs, true, reason);
      return {
        ...fallback,
        meta: { ...fallback.meta, fallbackUsed: true, fallbackReason: reason, latencyMs },
      };
    }

    const res = await this.local.improveFailedSpec(spec, report);
    this.record("テスト差し戻し修正", "local", res.meta.model, res.meta.latencyMs, false);
    return res;
  }

  async applyChatInstruction(
    spec: GameSpec,
    instruction: string,
    selectedEntity: EditableEntitySummary | null
  ): Promise<ChatEditResult> {
    const start = Date.now();
    const model = this.hooks.getModel() || DEFAULT_GEMINI_MODEL;

    if (!this.hooks.isPreferLocal()) {
      const resp = await postStudioApi<{
        summary: string;
        patch: Record<string, unknown>;
        teamLines: ChatEditResult["teamLines"];
      }>({
        action: "applyChatInstruction",
        model,
        instruction,
        selectedEntity,
        specSummary: {
          title: spec.title,
          genre: spec.genre,
          palette: spec.palette,
          feel: spec.feel,
          sound: spec.sound,
          playerParams: spec.genre === "platformer" ? spec.platformer?.playerParams : spec.shooter?.playerParams,
        },
      });

      if (resp.ok && resp.data && resp.data.patch) {
        const latencyMs = Date.now() - start;
        const { applyPatchAdjustment } = await import("./patch-applier");
        const applied = applyPatchAdjustment(
          spec,
          { summary: resp.data.summary ?? "Gemini編集パッチ", ...resp.data.patch },
          selectedEntity?.id ?? null
        );
        this.record("編集チャット反映", "gemini", resp.model ?? model, latencyMs, false, undefined, resp.tokensUsed);
        return {
          spec: applied.spec,
          summary: resp.data.summary ?? "指示を反映しました",
          changedFields: applied.changedFields,
          teamLines: resp.data.teamLines ?? [],
          meta: {
            engine: "gemini",
            model: resp.model ?? model,
            fallbackUsed: false,
            tokensUsed: resp.tokensUsed,
            latencyMs,
          },
        };
      }

      const fallback = await this.local.applyChatInstruction(spec, instruction, selectedEntity);
      const latencyMs = Date.now() - start;
      const reason = resp.reason ?? "自作エンジンへ自動切替";
      this.record("編集チャット反映", "local", fallback.meta.model, latencyMs, true, reason);
      return {
        ...fallback,
        meta: { ...fallback.meta, fallbackUsed: true, fallbackReason: reason, latencyMs },
      };
    }

    const res = await this.local.applyChatInstruction(spec, instruction, selectedEntity);
    this.record("編集チャット反映", "local", res.meta.model, res.meta.latencyMs, false);
    return res;
  }

  async proposeCustomConcepts(themePrompt: string): Promise<CustomProposalsResult> {
    const start = Date.now();
    const model = this.hooks.getModel() || DEFAULT_GEMINI_MODEL;

    if (!this.hooks.isPreferLocal()) {
      const resp = await postStudioApi<{
        proposals: CustomConceptProposal[];
        teamLines: StudioTeamLine[];
      }>({ action: "proposeCustomConcepts", model, themePrompt });

      if (resp.ok && resp.data && Array.isArray(resp.data.proposals) && resp.data.proposals.length >= 2) {
        const latencyMs = Date.now() - start;
        this.record("自由企画案作成", "gemini", resp.model ?? model, latencyMs, false, undefined, resp.tokensUsed);
        return {
          proposals: resp.data.proposals.map((p, i) => ({
            ...p,
            id: p.id || `custom-prop-${i + 1}`,
            mode: "custom" as const,
          })),
          teamLines: resp.data.teamLines ?? [],
          meta: {
            engine: "gemini",
            model: resp.model ?? model,
            fallbackUsed: false,
            tokensUsed: resp.tokensUsed,
            latencyMs,
          },
        };
      }

      const proposals = buildLocalCustomProposals(themePrompt);
      const latencyMs = Date.now() - start;
      const reason = resp.reason ?? "自作エンジンへ自動切替";
      this.record("自由企画案作成", "local", "local-custom-planner-v1", latencyMs, true, reason);
      return {
        proposals,
        teamLines: [
          { memberId: "planner", text: `「${themePrompt.slice(0, 16)}」で操作とルールの違う3案を出したよ。` },
          { memberId: "artsound", text: "企画が決まったら、絵柄も2案から選べるようにしておくね。" },
        ],
        meta: {
          engine: "local",
          model: "local-custom-planner-v1",
          fallbackUsed: true,
          fallbackReason: reason,
          latencyMs,
        },
      };
    }

    const proposals = buildLocalCustomProposals(themePrompt);
    const latencyMs = Date.now() - start;
    this.record("自由企画案作成", "local", "local-custom-planner-v1", latencyMs, false);
    return {
      proposals,
      teamLines: [
        { memberId: "planner", text: `「${themePrompt.slice(0, 16)}」で操作とルールの違う3案を出したよ。` },
        { memberId: "artsound", text: "企画が決まったら、絵柄も2案から選べるようにしておくね。" },
      ],
      meta: {
        engine: "local",
        model: "local-custom-planner-v1",
        fallbackUsed: false,
        latencyMs,
      },
    };
  }

  async planCustomArchitecture(
    themePrompt: string,
    proposal: CustomConceptProposal,
    artStyle: ArtStyleOption
  ): Promise<CustomBlueprintResult> {
    const start = Date.now();
    const model = this.hooks.getModel() || DEFAULT_GEMINI_MODEL;

    if (!this.hooks.isPreferLocal()) {
      const resp = await postStudioApi<{
        blueprint: CustomGameBlueprint;
        teamLines: StudioTeamLine[];
      }>({ action: "planCustomArchitecture", model, themePrompt, proposal, artStyle });

      if (resp.ok && resp.data && resp.data.blueprint) {
        const latencyMs = Date.now() - start;
        this.record("制作計画設計", "gemini", resp.model ?? model, latencyMs, false, undefined, resp.tokensUsed);
        return {
          blueprint: resp.data.blueprint,
          teamLines: resp.data.teamLines ?? [],
          meta: {
            engine: "gemini",
            model: resp.model ?? model,
            fallbackUsed: false,
            tokensUsed: resp.tokensUsed,
            latencyMs,
          },
        };
      }

      const blueprint = buildLocalCustomBlueprint(themePrompt, proposal);
      const latencyMs = Date.now() - start;
      const reason = resp.reason ?? "自作エンジンへ自動切替";
      this.record("制作計画設計", "local", "local-custom-architect-v1", latencyMs, true, reason);
      return {
        blueprint,
        teamLines: [
          { memberId: "level", text: `3段階構成（${blueprint.progressionOutline.join(" → ")}）で設計したよ。` },
          { memberId: "programmer", text: `特殊システム「${blueprint.specialSkillOrSystem}」を実装に組み込む。` },
        ],
        meta: {
          engine: "local",
          model: "local-custom-architect-v1",
          fallbackUsed: true,
          fallbackReason: reason,
          latencyMs,
        },
      };
    }

    const blueprint = buildLocalCustomBlueprint(themePrompt, proposal);
    const latencyMs = Date.now() - start;
    this.record("制作計画設計", "local", "local-custom-architect-v1", latencyMs, false);
    return {
      blueprint,
      teamLines: [
        { memberId: "level", text: `3段階構成（${blueprint.progressionOutline.join(" → ")}）で設計したよ。` },
        { memberId: "programmer", text: `特殊システム「${blueprint.specialSkillOrSystem}」を実装に組み込む。` },
      ],
      meta: {
        engine: "local",
        model: "local-custom-architect-v1",
        fallbackUsed: false,
        latencyMs,
      },
    };
  }

  async generateCustomGame(
    themePrompt: string,
    proposal: CustomConceptProposal,
    artStyle: ArtStyleOption,
    blueprint?: CustomGameBlueprint
  ): Promise<CustomGameResult> {
    const start = Date.now();
    const model = this.hooks.getModel() || DEFAULT_GEMINI_MODEL;

    if (!this.hooks.isPreferLocal()) {
      const resp = await postStudioApi<{
        title: string;
        summary: string;
        html: string;
        teamLines: StudioTeamLine[];
      }>(
        { action: "generateCustomGame", model, themePrompt, proposal, blueprint, artStyle },
        undefined,
        GEMINI_CUSTOM_GAME_TIMEOUT_MS
      );

      if (resp.ok && resp.data && typeof resp.data.html === "string") {
        // クライアント側でも必ず静的安全性検査を通す（二重防御）
        const check = validateCustomGameHtml(resp.data.html);
        if (check.ok) {
          const latencyMs = Date.now() - start;
          this.record("自由ゲーム生成", "gemini", resp.model ?? model, latencyMs, false, undefined, resp.tokensUsed);
          return {
            title: resp.data.title || proposal.title,
            summary: resp.data.summary || `「${artStyle.name}」で単体HTMLを生成`,
            html: check.html,
            teamLines: resp.data.teamLines ?? [],
            meta: {
              engine: "gemini",
              model: resp.model ?? model,
              fallbackUsed: false,
              tokensUsed: resp.tokensUsed,
              latencyMs,
            },
          };
        }
      }

      const fallbackHtml = buildLocalCustomGameHtml(proposal, artStyle, undefined, themePrompt);
      const latencyMs = Date.now() - start;
      const reason = resp.reason ?? "自作テンプレートへ自動切替";
      this.record("自由ゲーム生成", "local", "local-custom-template-v1", latencyMs, true, reason);
      return {
        title: proposal.title,
        summary: `「${artStyle.name}」の単体HTMLゲームを組み上げました（自作エンジン生成）`,
        html: fallbackHtml,
        teamLines: [
          { memberId: "programmer", text: `「${proposal.title}」の単体HTMLを組んだよ。` },
          { memberId: "artsound", text: `絵柄は「${artStyle.name}」・線幅${artStyle.lineWidth}pxで揃えたよ。` },
        ],
        meta: {
          engine: "local",
          model: "local-custom-template-v1",
          fallbackUsed: true,
          fallbackReason: reason,
          latencyMs,
        },
      };
    }

    const html = buildLocalCustomGameHtml(proposal, artStyle, undefined, themePrompt);
    const latencyMs = Date.now() - start;
    this.record("自由ゲーム生成", "local", "local-custom-template-v1", latencyMs, false);
    return {
      title: proposal.title,
      summary: `「${artStyle.name}」の単体HTMLゲームを組み上げました`,
      html,
      teamLines: [
        { memberId: "programmer", text: `「${proposal.title}」の単体HTMLを組んだよ。` },
        { memberId: "artsound", text: `絵柄は「${artStyle.name}」・線幅${artStyle.lineWidth}pxで揃えたよ。` },
      ],
      meta: {
        engine: "local",
        model: "local-custom-template-v1",
        fallbackUsed: false,
        latencyMs,
      },
    };
  }

  async repairCustomGame(params: {
    currentHtml: string;
    instruction?: string;
    errorLog?: string[];
    artStyle?: ArtStyleOption;
  }): Promise<CustomGameResult> {
    const start = Date.now();
    const model = this.hooks.getModel() || DEFAULT_GEMINI_MODEL;

    if (!this.hooks.isPreferLocal()) {
      const resp = await postStudioApi<{
        title: string;
        summary: string;
        html: string;
        teamLines: StudioTeamLine[];
      }>(
        {
          action: "repairCustomGame",
          model,
          currentHtml: params.currentHtml,
          instruction: params.instruction,
          errorLog: params.errorLog,
          artStyle: params.artStyle,
        },
        undefined,
        GEMINI_CUSTOM_GAME_TIMEOUT_MS
      );

      if (resp.ok && resp.data && typeof resp.data.html === "string") {
        const check = validateCustomGameHtml(resp.data.html);
        if (check.ok) {
          const latencyMs = Date.now() - start;
          this.record("自由ゲーム修復/改造", "gemini", resp.model ?? model, latencyMs, false, undefined, resp.tokensUsed);
          return {
            title: resp.data.title || "修正版",
            summary: resp.data.summary || "コードを更新しました",
            html: check.html,
            teamLines: resp.data.teamLines ?? [],
            meta: {
              engine: "gemini",
              model: resp.model ?? model,
              fallbackUsed: false,
              tokensUsed: resp.tokensUsed,
              latencyMs,
            },
          };
        }
      }

      const localFix = repairLocalCustomGameHtml({
        html: params.currentHtml,
        instruction: params.instruction,
        errorLog: params.errorLog,
        styleOverride: params.artStyle,
      });
      const latencyMs = Date.now() - start;
      const reason = resp.reason ?? "自作エンジンで修復・改造";
      this.record("自由ゲーム修復/改造", "local", "local-custom-repair-v1", latencyMs, true, reason);
      return {
        title: "修正版",
        summary: localFix.summary,
        html: localFix.html,
        teamLines: [
          { memberId: "programmer", text: `直したよ：${localFix.summary}。` },
          { memberId: "tester", text: "隔離iframeに再読み込みして描画とエラーを測り直す。" },
        ],
        meta: {
          engine: "local",
          model: "local-custom-repair-v1",
          fallbackUsed: true,
          fallbackReason: reason,
          latencyMs,
        },
      };
    }

    const localFix = repairLocalCustomGameHtml({
      html: params.currentHtml,
      instruction: params.instruction,
      errorLog: params.errorLog,
      styleOverride: params.artStyle,
    });
    const latencyMs = Date.now() - start;
    this.record("自由ゲーム修復/改造", "local", "local-custom-repair-v1", latencyMs, false);
    return {
      title: "修正版",
      summary: localFix.summary,
      html: localFix.html,
      teamLines: [
        { memberId: "programmer", text: `直したよ：${localFix.summary}。` },
        { memberId: "tester", text: "隔離iframeに再読み込みして描画とエラーを測り直す。" },
      ],
      meta: {
        engine: "local",
        model: "local-custom-repair-v1",
        fallbackUsed: false,
        latencyMs,
      },
    };
  }
}

export async function fetchServerAiStatus(): Promise<{ configured: boolean; defaultModel: string }> {
  try {
    const res = await fetch("/api/studio", { method: "GET", cache: "no-store" });
    if (!res.ok) return { configured: false, defaultModel: DEFAULT_GEMINI_MODEL };
    return (await res.json()) as { configured: boolean; defaultModel: string };
  } catch {
    return { configured: false, defaultModel: DEFAULT_GEMINI_MODEL };
  }
}
