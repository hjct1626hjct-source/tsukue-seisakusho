import type { BotTestReport, EditableEntitySummary, GameSpec } from "@/game-core";
import { DEFAULT_GEMINI_MODEL, GEMINI_TIMEOUT_MS, type GeminiModelId } from "./ai-config";
import {
  LocalEngineAdapter,
  type BuildSpecResult,
  type ChatEditResult,
  type ConceptProposal,
  type ImproveResult,
  type ProposalsResult,
  type StudioAdapter,
} from "./local-engine";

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
  signal?: AbortSignal
): Promise<ApiEnvelope<T>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS + 1000);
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
