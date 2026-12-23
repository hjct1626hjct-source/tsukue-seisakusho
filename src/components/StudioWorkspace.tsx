"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  cloneSpec,
  listEditableEntities,
  runHeadlessBotSuite,
  updateEntityInSpec,
  type BotTestReport,
  type EntityPatch,
  type GameSpec,
  type SimEventType,
} from "@/game-core";
import {
  buildExportableSingleHtml,
  buildIframeSrcDoc,
} from "@/runtime/build-iframe-html";
import {
  STUDIO_PROTOCOL,
  parseRuntimeToStudioMessage,
  type RuntimeToStudioMessage,
  type StudioToRuntimeMessage,
} from "@/runtime/protocol";
import { StudioAudioEngine } from "@/runtime/web-audio";
import {
  DEFAULT_SETTINGS,
  buildInitialSeedProjects,
  loadAllProjects,
  loadSettings,
  saveProject,
  saveSettings,
  type ProjectVersion,
  type StudioProject,
  type StudioSettings,
} from "@/storage/studio-db";
import {
  HybridStudioAdapter,
  fetchServerAiStatus,
  type AiUsageLogEntry,
} from "@/studio/adapter";
import { AVAILABLE_GEMINI_MODELS, DEFAULT_GEMINI_MODEL } from "@/studio/ai-config";
import {
  commitSpecChange,
  createHistoryState,
  previewSpecChange,
  redoSpec,
  undoSpec,
  type SpecHistoryState,
} from "@/studio/history";
import type { ConceptProposal } from "@/studio/local-engine";
import { TEAM_MEMBERS, type TeamLogEntry, type TeamMemberId } from "@/studio/team";
import {
  buildArtStyleOptions,
  injectCustomGameHarness,
  injectIntentionalBugIntoHtml,
  shouldRecommendCustomMode,
} from "@/studio/custom-game-guard";
import type {
  ArtStyleOption,
  CustomConceptProposal,
  CustomVerificationReport,
  WizardModeChoice,
} from "@/studio/custom-types";
import { verifyCustomGameInSandbox } from "@/studio/custom-verifier";
import { buildZenmaiMasterSpec } from "@/presets/platformer-zenmai";
import { ArtStylePicker } from "./ArtStylePicker";
import {
  CustomEditPanel,
  type CustomCompareSnapshot,
} from "./CustomEditPanel";
import { CustomVerificationPanel } from "./CustomVerificationPanel";
import {
  EditInspectorPanel,
  type CompareSnapshot,
} from "./EditInspectorPanel";
import { MemberDeliverableCard } from "./MemberDeliverableCard";
import { MemberPortrait } from "./MemberPortrait";
import { TestReportPanel } from "./TestReportPanel";

type DeskTab = "play" | "edit" | "test" | "plan";
type MobilePane = "left" | "center" | "right";

interface HudState {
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

const EMPTY_HUD: HudState = {
  score: 0,
  hp: 4,
  maxHp: 4,
  stageOrWaveIndex: 0,
  stageOrWaveTotal: 3,
  stageOrWaveName: "準備中",
  elapsedSec: 0,
  status: "playing",
  combo: 0,
  grazeCount: 0,
};

function makeLogId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export function StudioWorkspace() {
  const [projects, setProjects] = useState<StudioProject[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string>("");
  const [history, setHistory] = useState<SpecHistoryState | null>(null);
  const [settings, setSettings] = useState<StudioSettings>(DEFAULT_SETTINGS);
  const [hydrated, setHydrated] = useState(false);

  const [deskTab, setDeskTab] = useState<DeskTab>("play");
  const [mobilePane, setMobilePane] = useState<MobilePane>("center");
  const [selectedMemberId, setSelectedMemberId] = useState<TeamMemberId>("planner");
  const [stageOrWaveIndex, setStageOrWaveIndex] = useState(0);
  const [selectedEntityId, setSelectedEntityId] = useState<string | null>(null);
  const [showDeathsOnMonitor, setShowDeathsOnMonitor] = useState(false);

  const [hud, setHud] = useState<HudState>(EMPTY_HUD);
  const [chatText, setChatText] = useState("");
  const [chatBusy, setChatBusy] = useState(false);
  const [compareResult, setCompareResult] = useState<CompareSnapshot | null>(null);
  const [botRunning, setBotRunning] = useState(false);
  const [fixingBusy, setFixingBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [compareVersionId, setCompareVersionId] = useState<string | null>(null);

  // Hybrid AI status & usage log
  const [geminiConfigured, setGeminiConfigured] = useState(false);
  const [activeEngine, setActiveEngine] = useState<"gemini" | "local">("local");
  const [lastFallbackReason, setLastFallbackReason] = useState<string | undefined>();
  const [enginePopoverOpen, setEnginePopoverOpen] = useState(false);
  const [usageLogs, setUsageLogs] = useState<AiUsageLogEntry[]>([]);

  // New project wizard (max 3 decisions + optional art style step for custom mode)
  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardModeChoice, setWizardModeChoice] = useState<WizardModeChoice>("auto");
  const [wizardTheme, setWizardTheme] = useState("雨音の和風リズムゲーム");
  const [wizardBusy, setWizardBusy] = useState(false);
  const [wizardProposals, setWizardProposals] = useState<ConceptProposal[]>([]);
  const [wizardCustomProposals, setWizardCustomProposals] = useState<CustomConceptProposal[]>([]);
  const [wizardSelectedCustomProposal, setWizardSelectedCustomProposal] = useState<CustomConceptProposal | null>(null);
  const [wizardArtStyles, setWizardArtStyles] = useState<[ArtStyleOption, ArtStyleOption] | null>(null);
  const [wizardStatusText, setWizardStatusText] = useState("");
  const [wizardResolvedMode, setWizardResolvedMode] = useState<"robust" | "custom">("custom");

  // Custom game live verification, modification & Undo/Redo state
  const [customHtmlHistory, setCustomHtmlHistory] = useState<{ undo: string[]; redo: string[] }>({ undo: [], redo: [] });
  const [customVerifying, setCustomVerifying] = useState(false);
  const [customRepairing, setCustomRepairing] = useState(false);
  const [customChatText, setCustomChatText] = useState("");
  const [customCompare, setCustomCompare] = useState<CustomCompareSnapshot | null>(null);
  const [customLoopLog, setCustomLoopLog] = useState<string[]>([]);

  // Iframe lifecycle
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [iframeKey, setIframeKey] = useState("init");
  const [iframeSrcDoc, setIframeSrcDoc] = useState<string>("");
  const iframeReadyRef = useRef(false);

  // Preview audio engine for Art & Sound SFX audition
  const previewAudioRef = useRef<StudioAudioEngine | null>(null);

  // Refs for adapter hooks
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const adapter = useMemo(
    () =>
      new HybridStudioAdapter({
        getModel: () => settingsRef.current.selectedModel || DEFAULT_GEMINI_MODEL,
        isPreferLocal: () => settingsRef.current.preferLocal,
        onLog: (entry) => setUsageLogs((prev) => [entry, ...prev].slice(0, 20)),
        onStatusChange: (engine, reason) => {
          setActiveEngine(engine);
          if (reason) {
            setLastFallbackReason(reason);
          } else if (engine === "gemini") {
            setLastFallbackReason(undefined);
          }
        },
      }),
    []
  );

  const makeUniqueProjectTitle = useCallback(
    (rawTitle: string) => {
      const base = rawTitle.trim() || "新規ゲーム";
      const existing = new Set(projects.map((p) => p.title));
      if (!existing.has(base)) return base;
      let idx = 2;
      while (existing.has(`${base} (${idx})`)) idx++;
      return `${base} (${idx})`;
    },
    [projects]
  );

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) ?? projects[0] ?? null,
    [projects, activeProjectId]
  );

  const isCustomProject = activeProject?.mode === "custom" && Boolean(activeProject?.activeCustomHtml);
  const currentSpec = history?.preview ?? activeProject?.activeSpec ?? null;
  const activeVersion = useMemo(
    () =>
      activeProject?.versions.find((v) => v.id === activeProject.activeVersionId) ??
      activeProject?.versions[activeProject.versions.length - 1] ??
      null,
    [activeProject]
  );
  const currentReport: BotTestReport | null = activeVersion?.report ?? null;
  const currentCustomReport: CustomVerificationReport | null = activeVersion?.customReport ?? null;

  const postToRuntime = useCallback((msg: StudioToRuntimeMessage) => {
    const win = iframeRef.current?.contentWindow;
    if (!win || !iframeReadyRef.current) return;
    win.postMessage(msg, "*");
  }, []);

  const mountProjectInIframe = useCallback(
    (spec: GameSpec, mode: "play" | "edit", muted: boolean) => {
      iframeReadyRef.current = false;
      setIframeKey(`${spec.id}-${spec.genre}-${Date.now()}`);
      setIframeSrcDoc(buildIframeSrcDoc(spec, { mode, muted }));
    },
    []
  );

  const mountCustomHtmlInIframe = useCallback((html: string, idPrefix = "custom") => {
    iframeReadyRef.current = false;
    setIframeKey(`${idPrefix}-${Date.now()}`);
    setIframeSrcDoc(injectCustomGameHarness(html));
  }, []);

  // Initial load: IndexedDB + server AI config check
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [loadedSettings, aiStatus, storedProjects] = await Promise.all([
        loadSettings(),
        fetchServerAiStatus(),
        loadAllProjects(),
      ]);
      if (cancelled) return;

      setSettings(loadedSettings);
      setGeminiConfigured(aiStatus.configured);
      setActiveEngine(aiStatus.configured && !loadedSettings.preferLocal ? "gemini" : "local");

      let list = storedProjects;
      if (list.length === 0) {
        list = buildInitialSeedProjects();
        for (const p of list) {
          await saveProject(p);
        }
      }
      if (cancelled) return;

      setProjects(list);
      const first = list[0]!;
      setActiveProjectId(first.id);
      setHistory(createHistoryState(first.activeSpec));
      setStageOrWaveIndex(0);
      if (first.mode === "custom" && first.activeCustomHtml) {
        mountCustomHtmlInIframe(first.activeCustomHtml, first.id);
      } else {
        mountProjectInIframe(first.activeSpec, "play", loadedSettings.muted);
      }
      setHydrated(true);
    })();
    return () => {
      cancelled = true;
      previewAudioRef.current?.dispose();
    };
  }, [mountProjectInIframe, mountCustomHtmlInIframe]);

  // Listen to validated messages from sandboxed iframe
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (!iframeRef.current || event.source !== iframeRef.current.contentWindow) return;
      const msg: RuntimeToStudioMessage | null = parseRuntimeToStudioMessage(event.data);
      if (!msg) return;

      if (msg.type === "RUNTIME_READY") {
        iframeReadyRef.current = true;
        postToRuntime({
          protocol: STUDIO_PROTOCOL,
          type: "STUDIO_SET_MODE",
          mode: deskTab === "edit" ? "edit" : "play",
        });
        postToRuntime({
          protocol: STUDIO_PROTOCOL,
          type: "STUDIO_SET_MUTED",
          muted: settingsRef.current.muted,
        });
        if (currentSpec) {
          postToRuntime({
            protocol: STUDIO_PROTOCOL,
            type: "STUDIO_SET_SPEC",
            spec: currentSpec,
            stageOrWaveIndex,
            restart: false,
          });
        }
        if (currentReport) {
          postToRuntime({
            protocol: STUDIO_PROTOCOL,
            type: "STUDIO_OVERLAY_DEATHS",
            visible: showDeathsOnMonitor,
            deaths: currentReport.deathPoints,
          });
        }
      } else if (msg.type === "RUNTIME_HUD") {
        setHud({
          score: msg.score,
          hp: msg.hp,
          maxHp: msg.maxHp,
          stageOrWaveIndex: msg.stageOrWaveIndex,
          stageOrWaveTotal: msg.stageOrWaveTotal,
          stageOrWaveName: msg.stageOrWaveName,
          elapsedSec: msg.elapsedSec,
          status: msg.status,
          combo: msg.combo,
          grazeCount: msg.grazeCount,
          bossHpRatio: msg.bossHpRatio,
          bossName: msg.bossName,
        });
      } else if (msg.type === "RUNTIME_ENTITY_SELECTED") {
        setSelectedEntityId(msg.entityId);
      } else if (msg.type === "RUNTIME_ENTITY_DRAGGING") {
        setHistory((prev) => {
          if (!prev) return prev;
          return previewSpecChange(
            prev,
            updateEntityInSpec(prev.preview, msg.entityId, { x: msg.x, y: msg.y })
          );
        });
      } else if (msg.type === "RUNTIME_ENTITY_DRAG_COMMIT") {
        setHistory((prev) => {
          if (!prev) return prev;
          const nextSpec = updateEntityInSpec(prev.preview, msg.entityId, msg.patch);
          const committed = commitSpecChange(prev, nextSpec);
          persistActiveSpec(nextSpec, `ドラッグ移動 (${msg.entityId})`);
          return committed;
        });
        showToast("配置を更新しました（Undoで元に戻せます）");
      } else if (msg.type === "RUNTIME_ERROR") {
        showToast(`ゲーム実行通知: ${msg.message}`);
      }
    };

    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [deskTab, stageOrWaveIndex, showDeathsOnMonitor, postToRuntime, currentReport, currentSpec]);

  // Sync mode, muted, and death markers to iframe whenever changed
  useEffect(() => {
    postToRuntime({
      protocol: STUDIO_PROTOCOL,
      type: "STUDIO_SET_MODE",
      mode: deskTab === "edit" ? "edit" : "play",
    });
  }, [deskTab, postToRuntime]);

  useEffect(() => {
    postToRuntime({
      protocol: STUDIO_PROTOCOL,
      type: "STUDIO_SET_MUTED",
      muted: settings.muted,
    });
    previewAudioRef.current?.setMuted(settings.muted);
  }, [settings.muted, postToRuntime]);

  useEffect(() => {
    postToRuntime({
      protocol: STUDIO_PROTOCOL,
      type: "STUDIO_OVERLAY_DEATHS",
      visible: showDeathsOnMonitor,
      deaths: currentReport?.deathPoints ?? [],
    });
  }, [showDeathsOnMonitor, currentReport, postToRuntime]);

  useEffect(() => {
    postToRuntime({
      protocol: STUDIO_PROTOCOL,
      type: "STUDIO_SELECT_ENTITY",
      entityId: selectedEntityId,
    });
  }, [selectedEntityId, postToRuntime]);

  const updateProjectState = useCallback(
    (projectId: string, updater: (p: StudioProject) => StudioProject) => {
      setProjects((prev) =>
        prev.map((p) => {
          if (p.id !== projectId) return p;
          const updated = updater(p);
          saveProject(updated).catch(() => {});
          return updated;
        })
      );
    },
    []
  );

  const persistActiveSpec = useCallback(
    (nextSpec: GameSpec, note: string, extraReport?: BotTestReport, authorId: TeamMemberId = "programmer") => {
      if (!activeProject) return;
      const newVerId = `v-${Date.now().toString(36)}`;
      updateProjectState(activeProject.id, (p) => {
        const nextVersion: ProjectVersion = {
          id: newVerId,
          label: `v${p.versions.length + 1} 編集版`,
          stageTag: "編集版",
          note,
          authorId,
          createdAt: new Date().toISOString(),
          spec: cloneSpec(nextSpec),
          report: extraReport,
        };
        return {
          ...p,
          title: nextSpec.title,
          activeSpec: cloneSpec(nextSpec),
          activeVersionId: newVerId,
          versions: [...p.versions, nextVersion],
          updatedAt: new Date().toISOString(),
        };
      });
    },
    [activeProject, updateProjectState]
  );

  const handleSelectProject = (projectId: string) => {
    const target = projects.find((p) => p.id === projectId);
    if (!target) return;
    setWizardOpen(false);
    setActiveProjectId(target.id);
    setHistory(createHistoryState(target.activeSpec));
    setCustomHtmlHistory({ undo: [], redo: [] });
    setCustomCompare(null);
    setCustomLoopLog([]);
    setStageOrWaveIndex(0);
    setSelectedEntityId(null);
    setCompareResult(null);
    setCompareVersionId(null);
    setShowDeathsOnMonitor(false);
    if (target.mode === "custom" && target.activeCustomHtml) {
      mountCustomHtmlInIframe(target.activeCustomHtml, target.id);
    } else {
      mountProjectInIframe(target.activeSpec, deskTab === "edit" ? "edit" : "play", settings.muted);
    }
  };

  const handleSwitchVersion = (version: ProjectVersion) => {
    if (!activeProject) return;
    if (activeProject.mode === "custom" && version.customHtml) {
      setCustomHtmlHistory((prev) => ({
        undo: activeProject.activeCustomHtml ? [...prev.undo.slice(-19), activeProject.activeCustomHtml] : prev.undo,
        redo: [],
      }));
      updateProjectState(activeProject.id, (p) => ({
        ...p,
        activeCustomHtml: version.customHtml,
        artStyle: version.artStyle ?? p.artStyle,
        activeVersionId: version.id,
        updatedAt: new Date().toISOString(),
      }));
      mountCustomHtmlInIframe(version.customHtml, `${activeProject.id}-${version.id}`);
      showToast(`${version.label} を読み込みました`);
      return;
    }

    setHistory(createHistoryState(version.spec));
    setSelectedEntityId(null);
    setStageOrWaveIndex(0);
    updateProjectState(activeProject.id, (p) => ({
      ...p,
      activeSpec: cloneSpec(version.spec),
      activeVersionId: version.id,
      updatedAt: new Date().toISOString(),
    }));
    postToRuntime({
      protocol: STUDIO_PROTOCOL,
      type: "STUDIO_SET_SPEC",
      spec: version.spec,
      stageOrWaveIndex: 0,
      restart: true,
    });
    showToast(`${version.label} を読み込みました`);
  };

  const handleLoadBrokenDemo = () => {
    if (!activeProject) return;
    const ng = activeProject.versions.find((v) => v.stageTag === "不具合混入");
    if (!ng) return;
    handleSwitchVersion(ng);
    setDeskTab("test");
    setShowDeathsOnMonitor(true);
    setMobilePane("center");
  };

  const handlePreviewGlobalParam = (updater: (draft: GameSpec) => void) => {
    setHistory((prev) => {
      if (!prev) return prev;
      const next = cloneSpec(prev.preview);
      updater(next);
      postToRuntime({
        protocol: STUDIO_PROTOCOL,
        type: "STUDIO_SET_SPEC",
        spec: next,
        stageOrWaveIndex,
        restart: false,
      });
      return previewSpecChange(prev, next);
    });
  };

  const handleCommitGlobalParam = (updater: (draft: GameSpec) => void, label: string) => {
    setHistory((prev) => {
      if (!prev) return prev;
      const next = cloneSpec(prev.committed);
      updater(next);
      const updated = commitSpecChange(prev, next);
      if (JSON.stringify(prev.committed) !== JSON.stringify(updated.committed)) {
        persistActiveSpec(updated.committed, `スライダー調整: ${label}`);
      }
      postToRuntime({
        protocol: STUDIO_PROTOCOL,
        type: "STUDIO_SET_SPEC",
        spec: updated.committed,
        stageOrWaveIndex,
        restart: false,
      });
      return updated;
    });
  };

  const handlePreviewEntityPatch = (entityId: string, patch: EntityPatch) => {
    setHistory((prev) => {
      if (!prev) return prev;
      const next = updateEntityInSpec(prev.preview, entityId, patch);
      postToRuntime({
        protocol: STUDIO_PROTOCOL,
        type: "STUDIO_SET_SPEC",
        spec: next,
        stageOrWaveIndex,
        restart: false,
      });
      return previewSpecChange(prev, next);
    });
  };

  const handleCommitEntityPatch = (entityId: string, patch: EntityPatch, label: string) => {
    setHistory((prev) => {
      if (!prev) return prev;
      const next = updateEntityInSpec(prev.committed, entityId, patch);
      const updated = commitSpecChange(prev, next);
      if (JSON.stringify(prev.committed) !== JSON.stringify(updated.committed)) {
        persistActiveSpec(updated.committed, `配置調整: ${label}`, undefined, "level");
      }
      postToRuntime({
        protocol: STUDIO_PROTOCOL,
        type: "STUDIO_SET_SPEC",
        spec: updated.committed,
        stageOrWaveIndex,
        restart: false,
      });
      return updated;
    });
  };

  const handleUndo = () => {
    if (isCustomProject && activeProject?.activeCustomHtml) {
      if (customHtmlHistory.undo.length === 0) return;
      const prevHtml = customHtmlHistory.undo[customHtmlHistory.undo.length - 1]!;
      const curHtml = activeProject.activeCustomHtml;
      setCustomHtmlHistory((h) => ({
        undo: h.undo.slice(0, -1),
        redo: [...h.redo, curHtml],
      }));
      updateProjectState(activeProject.id, (p) => ({
        ...p,
        activeCustomHtml: prevHtml,
        updatedAt: new Date().toISOString(),
      }));
      mountCustomHtmlInIframe(prevHtml, `${activeProject.id}-undo`);
      showToast("1つ前のコードに戻しました");
      return;
    }

    setHistory((prev) => {
      if (!prev || prev.undoStack.length === 0) return prev;
      const next = undoSpec(prev);
      postToRuntime({
        protocol: STUDIO_PROTOCOL,
        type: "STUDIO_SET_SPEC",
        spec: next.committed,
        stageOrWaveIndex,
        restart: false,
      });
      if (activeProject) {
        updateProjectState(activeProject.id, (p) => ({
          ...p,
          activeSpec: cloneSpec(next.committed),
        }));
      }
      showToast("1つ前の状態に戻しました");
      return next;
    });
  };

  const handleRedo = () => {
    if (isCustomProject && activeProject?.activeCustomHtml) {
      if (customHtmlHistory.redo.length === 0) return;
      const nextHtml = customHtmlHistory.redo[customHtmlHistory.redo.length - 1]!;
      const curHtml = activeProject.activeCustomHtml;
      setCustomHtmlHistory((h) => ({
        undo: [...h.undo, curHtml],
        redo: h.redo.slice(0, -1),
      }));
      updateProjectState(activeProject.id, (p) => ({
        ...p,
        activeCustomHtml: nextHtml,
        updatedAt: new Date().toISOString(),
      }));
      mountCustomHtmlInIframe(nextHtml, `${activeProject.id}-redo`);
      showToast("やり直しました");
      return;
    }

    setHistory((prev) => {
      if (!prev || prev.redoStack.length === 0) return prev;
      const next = redoSpec(prev);
      postToRuntime({
        protocol: STUDIO_PROTOCOL,
        type: "STUDIO_SET_SPEC",
        spec: next.committed,
        stageOrWaveIndex,
        restart: false,
      });
      if (activeProject) {
        updateProjectState(activeProject.id, (p) => ({
          ...p,
          activeSpec: cloneSpec(next.committed),
        }));
      }
      showToast("やり直しました");
      return next;
    });
  };

  const handleRunBot = () => {
    if (!activeProject || !currentSpec) return;
    setBotRunning(true);
    setTimeout(() => {
      const report = runHeadlessBotSuite(currentSpec, {
        tacticalEpisodes: 10,
        randomEpisodes: 4,
        maxFramesPerEpisode: 4600,
      });
      updateProjectState(activeProject.id, (p) => {
        const versions = p.versions.map((v) =>
          v.id === p.activeVersionId ? { ...v, report } : v
        );
        const logEntry: TeamLogEntry = {
          id: makeLogId(),
          memberId: "tester",
          text: report.summary,
          createdAt: new Date().toISOString(),
          source: "bot",
        };
        return {
          ...p,
          versions,
          teamLog: [...p.teamLog.slice(-18), logEntry],
        };
      });
      postToRuntime({
        protocol: STUDIO_PROTOCOL,
        type: "STUDIO_OVERLAY_DEATHS",
        visible: showDeathsOnMonitor,
        deaths: report.deathPoints,
      });
      setBotRunning(false);
      showToast(report.passed ? "ボット検査：基準クリア！" : "ボット検査：差し戻し箇所が見つかりました");
    }, 30);
  };

  const handleAutoFix = async () => {
    if (!activeProject || !currentSpec || !currentReport) return;
    setFixingBusy(true);
    try {
      const before = currentReport;
      const res = await adapter.improveFailedSpec(currentSpec, before);
      const after = runHeadlessBotSuite(res.spec, {
        tacticalEpisodes: 10,
        randomEpisodes: 4,
        maxFramesPerEpisode: 4600,
      });

      const newVerId = `v-fix-${Date.now().toString(36)}`;
      setHistory((prev) => (prev ? commitSpecChange(prev, res.spec) : createHistoryState(res.spec)));
      updateProjectState(activeProject.id, (p) => ({
        ...p,
        activeSpec: cloneSpec(res.spec),
        activeVersionId: newVerId,
        versions: [
          ...p.versions,
          {
            id: newVerId,
            label: `v${p.versions.length + 1} 差し戻し修正版`,
            stageTag: "差し戻し修正",
            note: res.summary,
            authorId: "programmer",
            createdAt: new Date().toISOString(),
            spec: cloneSpec(res.spec),
            report: after,
          },
        ],
        teamLog: [
          ...p.teamLog.slice(-16),
          ...res.teamLines.map((l) => ({
            id: makeLogId(),
            memberId: l.memberId,
            text: l.text,
            createdAt: new Date().toISOString(),
            source: res.meta.engine,
          })),
          {
            id: makeLogId(),
            memberId: "tester",
            text: `再テスト完了：${Math.round(before.tacticalClearRate * 100)}% → ${Math.round(after.tacticalClearRate * 100)}%`,
            createdAt: new Date().toISOString(),
            source: "bot",
          },
        ],
      }));
      setCompareResult({
        instruction: "テスター差し戻し自動修正",
        summary: res.summary,
        before,
        after,
        changedFields: res.changedFields,
      });
      postToRuntime({
        protocol: STUDIO_PROTOCOL,
        type: "STUDIO_SET_SPEC",
        spec: res.spec,
        stageOrWaveIndex: 0,
        restart: true,
      });
      showToast(
        `修正・再テスト完了（${Math.round(before.tacticalClearRate * 100)}% → ${Math.round(after.tacticalClearRate * 100)}%）`
      );
    } finally {
      setFixingBusy(false);
    }
  };

  const selectedEntity = useMemo(() => {
    if (!currentSpec || !selectedEntityId) return null;
    return listEditableEntities(currentSpec, stageOrWaveIndex).find((e) => e.id === selectedEntityId) ?? null;
  }, [currentSpec, selectedEntityId, stageOrWaveIndex]);

  const handleSubmitChat = async () => {
    if (!activeProject || !currentSpec || !chatText.trim()) return;
    setChatBusy(true);
    const instruction = chatText.trim();
    try {
      const before =
        currentReport ??
        runHeadlessBotSuite(currentSpec, { tacticalEpisodes: 8, randomEpisodes: 3, maxFramesPerEpisode: 4200 });
      const res = await adapter.applyChatInstruction(currentSpec, instruction, selectedEntity);
      const after = runHeadlessBotSuite(res.spec, {
        tacticalEpisodes: 8,
        randomEpisodes: 3,
        maxFramesPerEpisode: 4200,
      });

      const newVerId = `v-chat-${Date.now().toString(36)}`;
      setHistory((prev) => (prev ? commitSpecChange(prev, res.spec) : createHistoryState(res.spec)));
      updateProjectState(activeProject.id, (p) => ({
        ...p,
        activeSpec: cloneSpec(res.spec),
        activeVersionId: newVerId,
        versions: [
          ...p.versions,
          {
            id: newVerId,
            label: `v${p.versions.length + 1} 編集版`,
            stageTag: "編集版",
            note: `指示「${instruction}」→ ${res.summary}`,
            authorId: "programmer",
            createdAt: new Date().toISOString(),
            spec: cloneSpec(res.spec),
            report: after,
          },
        ],
        teamLog: [
          ...p.teamLog.slice(-16),
          { id: makeLogId(), memberId: "director", text: `指示受付：「${instruction}」`, createdAt: new Date().toISOString(), source: "user" },
          ...res.teamLines.map((l) => ({
            id: makeLogId(),
            memberId: l.memberId,
            text: l.text,
            createdAt: new Date().toISOString(),
            source: res.meta.engine,
          })),
        ],
      }));
      setCompareResult({
        instruction,
        summary: res.summary,
        before,
        after,
        changedFields: res.changedFields,
      });
      postToRuntime({
        protocol: STUDIO_PROTOCOL,
        type: "STUDIO_SET_SPEC",
        spec: res.spec,
        stageOrWaveIndex,
        restart: false,
      });
      setChatText("");
      showToast(`「${res.summary}」を反映し再テストしました`);
    } finally {
      setChatBusy(false);
    }
  };

  const resolveWizardMode = (choice: WizardModeChoice, theme: string): "robust" | "custom" => {
    if (choice === "robust" || choice === "custom") return choice;
    return shouldRecommendCustomMode(theme) ? "custom" : "robust";
  };

  // Decision 1/3: Generate 3 proposals from theme prompt (Robust or Custom mode)
  const handlePropose = async () => {
    if (!wizardTheme.trim()) return;
    const mode = resolveWizardMode(wizardModeChoice, wizardTheme.trim());
    setWizardResolvedMode(mode);
    setWizardProposals([]);
    setWizardCustomProposals([]);
    setWizardSelectedCustomProposal(null);
    setWizardArtStyles(null);
    setWizardBusy(true);
    setWizardStatusText(
      mode === "custom"
        ? "桐生が自由生成モードで企画書（3案）を書いています…"
        : "桐生が堅牢モードで企画書（3案）を書いています…"
    );
    try {
      if (mode === "custom") {
        const res = await adapter.proposeCustomConcepts(wizardTheme.trim());
        setWizardCustomProposals(res.proposals);
        setWizardStatusText(
          `自由生成モード：ルールの違う3案ができました（${res.meta.engine === "gemini" ? "Gemini連携中" : "自作エンジンで作成"}）`
        );
      } else {
        const res = await adapter.proposeConcepts(wizardTheme.trim());
        setWizardProposals(res.proposals);
        setWizardStatusText(
          `堅牢モード：3案ができました（${res.meta.engine === "gemini" ? "Gemini連携中" : "自作エンジンで作成"}）`
        );
      }
    } finally {
      setWizardBusy(false);
    }
  };

  // Custom mode Step 2: Select proposal → present 2 distinct art styles from Narumi
  const handlePickCustomProposal = (proposal: CustomConceptProposal) => {
    setWizardSelectedCustomProposal(proposal);
    setWizardArtStyles(buildArtStyleOptions(wizardTheme.trim()));
    setWizardStatusText("鳴海が絵柄を2案用意しました。好きな方を選ぶとコード生成と自動検証へ進みます。");
  };

  // Custom mode Step 3: Generate standalone HTML → real sandbox verification & auto-repair loop (max 3 attempts)
  const handleGenerateCustomGame = async (style: ArtStyleOption) => {
    if (!wizardSelectedCustomProposal || !wizardArtStyles) return;
    const proposal = wizardSelectedCustomProposal;
    const altStyle = wizardArtStyles.find((s) => s.id !== style.id);
    setWizardBusy(true);
    const logs: string[] = [];
    const pushLog = (line: string) => {
      logs.push(line);
      setCustomLoopLog([...logs]);
      setWizardStatusText(line);
    };

    try {
      pushLog(`橘・瀬戸が「${proposal.title}」の3段階構成（目標2〜3分）と仕掛けを設計中…`);
      const planRes = await adapter.planCustomArchitecture(wizardTheme.trim(), proposal, style);
      pushLog(`設計完了：${planRes.blueprint.progressionOutline.join(" → ")}`);
      pushLog(`瀬戸・鳴海が設計図に沿って「${proposal.title}」（${style.name}）を実装中…`);
      const gen = await adapter.generateCustomGame(wizardTheme.trim(), proposal, style, planRes.blueprint);
      let curHtml = gen.html;
      const curTitle = gen.title || proposal.title;

      const versions: ProjectVersion[] = [];
      const placeholderSpec = cloneSpec(buildZenmaiMasterSpec());
      placeholderSpec.id = `custom-${Date.now().toString(36)}`;
      placeholderSpec.title = curTitle;
      placeholderSpec.subtitle = proposal.subtitle;
      placeholderSpec.pitch = `${proposal.ruleSummary}（${planRes.blueprint.specialSkillOrSystem}）`;
      placeholderSpec.heroName = proposal.heroName;
      placeholderSpec.heroQuote = proposal.heroQuote;
      placeholderSpec.palette = {
        bg: style.palette.bg,
        terrain: style.palette.surface,
        player: style.palette.primary,
        enemy: style.palette.secondary,
        accent: style.palette.accent,
        hazard: style.palette.hazard,
        ink: style.palette.ink,
      };

      const teamLog: TeamLogEntry[] = [
        ...planRes.teamLines.map((l) => ({
          id: makeLogId(),
          memberId: l.memberId,
          text: l.text,
          createdAt: new Date().toISOString(),
          source: planRes.meta.engine,
        })),
        ...gen.teamLines.map((l) => ({
          id: makeLogId(),
          memberId: l.memberId,
          text: l.text,
          createdAt: new Date().toISOString(),
          source: gen.meta.engine,
        })),
      ];

      // Real sandbox verification + repair loop (up to 3 attempts)
      let latestReport: CustomVerificationReport | null = null;
      for (let attempt = 1; attempt <= 3; attempt++) {
        pushLog(`試行 ${attempt}/3：隔離iframeに読み込み、描画・エラー・応答を実測中…`);
        const report = await verifyCustomGameInSandbox(curHtml, attempt);
        latestReport = report;

        versions.push({
          id: `cv-${attempt}-${Date.now().toString(36)}`,
          label: attempt === 1 ? `v1 自動生成版` : `v${attempt} 検証修復版`,
          stageTag: attempt === 1 ? "自動生成" : "検証修復",
          note: attempt === 1 ? gen.summary : report.passed ? "エラー修正・再検証で合格" : report.summary,
          authorId: attempt === 1 ? "programmer" : "tester",
          createdAt: new Date().toISOString(),
          spec: cloneSpec(placeholderSpec),
          customHtml: curHtml,
          customReport: report,
          artStyle: style,
        });

        if (report.passed) {
          pushLog(`試行 ${attempt}/3：検証合格！（Canvas描画OK・エラー0件・postMessage OK）`);
          teamLog.push({
            id: makeLogId(),
            memberId: "tester",
            text: report.summary,
            createdAt: new Date().toISOString(),
            source: "bot",
          });
          break;
        }

        if (attempt < 3) {
          pushLog(`試行 ${attempt}/3：差し戻し（${report.failureReasons[0]}）→ 瀬戸が修復中…`);
          const repaired = await adapter.repairCustomGame({
            currentHtml: curHtml,
            errorLog: report.failureReasons,
            artStyle: style,
          });
          curHtml = repaired.html;
          teamLog.push({
            id: makeLogId(),
            memberId: "tester",
            text: `差し戻し#${attempt}：${report.failureReasons[0]}`,
            createdAt: new Date().toISOString(),
            source: "bot",
          });
          teamLog.push(
            ...repaired.teamLines.map((l) => ({
              id: makeLogId(),
              memberId: l.memberId,
              text: l.text,
              createdAt: new Date().toISOString(),
              source: repaired.meta.engine,
            }))
          );
        }
      }

      const genreLabelMap: Record<string, string> = {
        rhythm: "リズムゲーム",
        puzzle: "落ち物パズル",
        rpg: "ミニ探索RPG",
        arcade: "アーケード",
        other: "自由ルール",
      };

      const uniqueTitle = makeUniqueProjectTitle(curTitle);
      placeholderSpec.title = uniqueTitle;

      const newProj: StudioProject = {
        id: `cproj-${Date.now().toString(36)}`,
        title: uniqueTitle,
        mode: "custom",
        genre: "platformer",
        customGenreLabel: genreLabelMap[String(proposal.genreHint)] ?? "自由ルール",
        isPreset: false,
        approved: false,
        approvalGate: 2,
        themePrompt: wizardTheme.trim(),
        activeSpec: placeholderSpec,
        activeCustomHtml: curHtml,
        artStyle: style,
        altArtStyle: altStyle,
        activeVersionId: versions[versions.length - 1]!.id,
        versions,
        teamLog: [
          ...teamLog,
          {
            id: makeLogId(),
            memberId: "director",
            text: "判断②：試遊と検証レポートを確認し、改造または合格ハンコへ進みましょう。",
            createdAt: new Date().toISOString(),
            source: "local",
          },
        ],
        updatedAt: new Date().toISOString(),
      };

      await saveProject(newProj);
      setProjects((prev) => [newProj, ...prev]);
      setActiveProjectId(newProj.id);
      setHistory(createHistoryState(placeholderSpec));
      setCustomHtmlHistory({ undo: [], redo: [] });
      setCustomCompare(null);
      setWizardOpen(false);
      setWizardProposals([]);
      setWizardCustomProposals([]);
      setWizardSelectedCustomProposal(null);
      setWizardArtStyles(null);
      setDeskTab("play");
      setMobilePane("center");
      mountCustomHtmlInIframe(curHtml, newProj.id);
      showToast(
        latestReport?.passed
          ? `『${curTitle}』が完成！隔離iframe検証に合格しました`
          : `『${curTitle}』を読み込みました（テストタブで詳細を確認できます）`
      );
    } finally {
      setWizardBusy(false);
    }
  };

  // Custom mode: Re-verify current HTML in sandboxed iframe
  const handleCustomReverify = async () => {
    if (!activeProject || !activeProject.activeCustomHtml) return;
    setCustomVerifying(true);
    try {
      const nextAttempt = (currentCustomReport?.attempt ?? 0) + 1;
      const report = await verifyCustomGameInSandbox(activeProject.activeCustomHtml, nextAttempt);
      setCustomLoopLog((prev) => [...prev.slice(-8), `再検証 #${nextAttempt}：${report.summary}`]);
      updateProjectState(activeProject.id, (p) => ({
        ...p,
        versions: p.versions.map((v) =>
          v.id === p.activeVersionId ? { ...v, customReport: report } : v
        ),
        teamLog: [
          ...p.teamLog.slice(-16),
          {
            id: makeLogId(),
            memberId: "tester",
            text: report.summary,
            createdAt: new Date().toISOString(),
            source: "bot",
          },
        ],
      }));
      showToast(report.passed ? "隔離iframe検証：合格！" : "エラー／問題が検出されました");
    } finally {
      setCustomVerifying(false);
    }
  };

  // Custom mode: Inject intentional runtime error to demonstrate real detection -> auto-repair loop
  const handleCustomInjectBugDemo = async () => {
    if (!activeProject || !activeProject.activeCustomHtml) return;
    setCustomVerifying(true);
    try {
      const brokenHtml = injectIntentionalBugIntoHtml(activeProject.activeCustomHtml);
      const beforeReport = await verifyCustomGameInSandbox(brokenHtml, 1);
      const bugVerId = `cv-bug-${Date.now().toString(36)}`;
      setCustomHtmlHistory((h) => ({
        undo: [...h.undo.slice(-19), activeProject.activeCustomHtml!],
        redo: [],
      }));
      updateProjectState(activeProject.id, (p) => ({
        ...p,
        activeCustomHtml: brokenHtml,
        activeVersionId: bugVerId,
        versions: [
          ...p.versions,
          {
            id: bugVerId,
            label: `v${p.versions.length + 1} 不具合混入版`,
            stageTag: "不具合混入",
            note: "実演用：描画フックに null 参照エラーを混入し、隔離iframeで検知済み",
            authorId: "tester",
            createdAt: new Date().toISOString(),
            spec: cloneSpec(p.activeSpec),
            customHtml: brokenHtml,
            customReport: beforeReport,
            artStyle: p.artStyle,
          },
        ],
        teamLog: [
          ...p.teamLog.slice(-16),
          {
            id: makeLogId(),
            memberId: "tester",
            text: `実測検知：${beforeReport.failureReasons[0] ?? "エラー検出"}`,
            createdAt: new Date().toISOString(),
            source: "bot",
          },
        ],
      }));
      setCustomLoopLog((prev) => [
        ...prev.slice(-6),
        `実演：不具合版を実測 → ${beforeReport.summary}`,
      ]);
      mountCustomHtmlInIframe(brokenHtml, `${activeProject.id}-bug`);
      setDeskTab("test");
      showToast("不具合を実測検知しました！「差し戻し→自動修復＆再検証」を押してください");
    } finally {
      setCustomVerifying(false);
    }
  };

  // Custom mode: Repair failed HTML & re-verify in sandbox
  const handleCustomRepairNow = async () => {
    if (!activeProject || !activeProject.activeCustomHtml) return;
    setCustomRepairing(true);
    try {
      const before = currentCustomReport;
      const repaired = await adapter.repairCustomGame({
        currentHtml: activeProject.activeCustomHtml,
        errorLog: before?.failureReasons ?? ["描画・実行エラーの修復"],
        artStyle: activeProject.artStyle,
      });
      const after = await verifyCustomGameInSandbox(repaired.html, (before?.attempt ?? 1) + 1);
      const fixVerId = `cv-fix-${Date.now().toString(36)}`;
      setCustomHtmlHistory((h) => ({
        undo: [...h.undo.slice(-19), activeProject.activeCustomHtml!],
        redo: [],
      }));
      updateProjectState(activeProject.id, (p) => ({
        ...p,
        activeCustomHtml: repaired.html,
        activeVersionId: fixVerId,
        versions: [
          ...p.versions,
          {
            id: fixVerId,
            label: `v${p.versions.length + 1} 検証修復版`,
            stageTag: "検証修復",
            note: repaired.summary,
            authorId: "programmer",
            createdAt: new Date().toISOString(),
            spec: cloneSpec(p.activeSpec),
            customHtml: repaired.html,
            customReport: after,
            artStyle: p.artStyle,
          },
        ],
        teamLog: [
          ...p.teamLog.slice(-15),
          ...repaired.teamLines.map((l) => ({
            id: makeLogId(),
            memberId: l.memberId,
            text: l.text,
            createdAt: new Date().toISOString(),
            source: repaired.meta.engine,
          })),
          {
            id: makeLogId(),
            memberId: "tester",
            text: after.summary,
            createdAt: new Date().toISOString(),
            source: "bot",
          },
        ],
      }));
      setCustomCompare({
        instruction: "エラー修復",
        summary: repaired.summary,
        before,
        after,
      });
      setCustomLoopLog((prev) => [
        ...prev.slice(-6),
        `修復完了：${repaired.summary} → ${after.summary}`,
      ]);
      mountCustomHtmlInIframe(repaired.html, `${activeProject.id}-fix`);
      showToast(after.passed ? "修復・再検証に合格しました！" : "修復を試みました（再確認してください）");
    } finally {
      setCustomRepairing(false);
    }
  };

  // Custom mode: Chat modification or art-style swap
  const handleCustomModify = async (instructionOverride?: string, styleOverride?: ArtStyleOption) => {
    if (!activeProject || !activeProject.activeCustomHtml) return;
    const instruction = (instructionOverride ?? customChatText).trim();
    if (!instruction && !styleOverride) return;
    setCustomRepairing(true);
    try {
      const before = currentCustomReport;
      const res = await adapter.repairCustomGame({
        currentHtml: activeProject.activeCustomHtml,
        instruction: instruction || `絵柄を「${styleOverride?.name}」へ変更`,
        artStyle: styleOverride ?? activeProject.artStyle,
      });
      const after = await verifyCustomGameInSandbox(res.html, (before?.attempt ?? 0) + 1);
      const editVerId = `cv-edit-${Date.now().toString(36)}`;
      setCustomHtmlHistory((h) => ({
        undo: [...h.undo.slice(-19), activeProject.activeCustomHtml!],
        redo: [],
      }));
      const nextStyle = styleOverride ?? activeProject.artStyle;
      const nextAltStyle = styleOverride ? activeProject.artStyle : activeProject.altArtStyle;
      updateProjectState(activeProject.id, (p) => ({
        ...p,
        activeCustomHtml: res.html,
        artStyle: nextStyle,
        altArtStyle: nextAltStyle,
        activeVersionId: editVerId,
        versions: [
          ...p.versions,
          {
            id: editVerId,
            label: `v${p.versions.length + 1} 編集版`,
            stageTag: "編集版",
            note: `改造「${instruction || styleOverride?.name}」→ ${res.summary}`,
            authorId: styleOverride ? "artsound" : "programmer",
            createdAt: new Date().toISOString(),
            spec: cloneSpec(p.activeSpec),
            customHtml: res.html,
            customReport: after,
            artStyle: nextStyle,
          },
        ],
        teamLog: [
          ...p.teamLog.slice(-16),
          {
            id: makeLogId(),
            memberId: styleOverride ? "artsound" : "programmer",
            text: `反映完了：${res.summary}`,
            createdAt: new Date().toISOString(),
            source: res.meta.engine,
          },
        ],
      }));
      setCustomCompare({
        instruction: instruction || `絵柄切替：${styleOverride?.name}`,
        summary: res.summary,
        before,
        after,
      });
      mountCustomHtmlInIframe(res.html, `${activeProject.id}-edit`);
      if (!instructionOverride) setCustomChatText("");
      showToast(`改造を反映し再検証しました：${res.summary}`);
    } finally {
      setCustomRepairing(false);
    }
  };

  // Decision 1 approved → Build → Auto Bot Test → Auto Repair if failed → Decision 2 ready
  const handleApproveProposal = async (proposal: ConceptProposal) => {
    setWizardBusy(true);
    setWizardStatusText("瀬戸・橘・鳴海が初期版を組み上げています…");
    try {
      const built = await adapter.buildInitialSpec(wizardTheme.trim(), proposal);
      setWizardStatusText("犬飼がヘッドレスボットで自動テスト中…");
      let finalSpec = built.spec;
      let report = runHeadlessBotSuite(finalSpec, {
        tacticalEpisodes: 8,
        randomEpisodes: 3,
        maxFramesPerEpisode: 4400,
      });

      const versions: ProjectVersion[] = [
        {
          id: "nv-1",
          label: "v1 企画初期試作",
          stageTag: "企画試作",
          note: `採用案：${proposal.title}`,
          authorId: "planner",
          createdAt: new Date().toISOString(),
          spec: cloneSpec(finalSpec),
          report,
        },
      ];

      const teamLog: TeamLogEntry[] = built.teamLines.map((l) => ({
        id: makeLogId(),
        memberId: l.memberId,
        text: l.text,
        createdAt: new Date().toISOString(),
        source: built.meta.engine,
      }));

      if (!report.passed) {
        setWizardStatusText("テスト不合格のため自動差し戻し＆修正中…");
        const fixed = await adapter.improveFailedSpec(finalSpec, report);
        finalSpec = fixed.spec;
        report = runHeadlessBotSuite(finalSpec, {
          tacticalEpisodes: 8,
          randomEpisodes: 3,
          maxFramesPerEpisode: 4400,
        });
        versions.push({
          id: "nv-2",
          label: "v2 差し戻し修正版",
          stageTag: "差し戻し修正",
          note: fixed.summary,
          authorId: "programmer",
          createdAt: new Date().toISOString(),
          spec: cloneSpec(finalSpec),
          report,
        });
        teamLog.push(
          ...fixed.teamLines.map((l) => ({
            id: makeLogId(),
            memberId: l.memberId,
            text: l.text,
            createdAt: new Date().toISOString(),
            source: fixed.meta.engine,
          }))
        );
      }

      const uniqueTitle = makeUniqueProjectTitle(finalSpec.title);
      finalSpec = { ...finalSpec, title: uniqueTitle };

      const newProj: StudioProject = {
        id: `proj-${Date.now().toString(36)}`,
        title: uniqueTitle,
        mode: "robust",
        genre: finalSpec.genre,
        isPreset: false,
        approved: false,
        approvalGate: 2, // Waiting for Decision ②
        themePrompt: wizardTheme.trim(),
        activeSpec: cloneSpec(finalSpec),
        activeVersionId: versions[versions.length - 1]!.id,
        versions,
        teamLog: [
          ...teamLog,
          { id: makeLogId(), memberId: "director", text: "判断②：試遊とテスト結果を見て、仕上げへ進むか決めてください。", createdAt: new Date().toISOString(), source: "local" },
        ],
        updatedAt: new Date().toISOString(),
      };

      await saveProject(newProj);
      setProjects((prev) => [newProj, ...prev]);
      setActiveProjectId(newProj.id);
      setHistory(createHistoryState(finalSpec));
      setStageOrWaveIndex(0);
      setWizardOpen(false);
      setWizardProposals([]);
      setDeskTab("play");
      setMobilePane("center");
      mountProjectInIframe(finalSpec, "play", settings.muted);
      showToast(`『${finalSpec.title}』が机に届きました！試遊して確認してください`);
    } finally {
      setWizardBusy(false);
    }
  };

  // Decision 3/3: Stamp final approval
  const handleApproveFinal = () => {
    if (!activeProject || !currentSpec) return;
    const newVerId = `v-final-${Date.now().toString(36)}`;
    updateProjectState(activeProject.id, (p) => ({
      ...p,
      approved: true,
      approvalGate: 3,
      activeVersionId: newVerId,
      versions: [
        ...p.versions,
        {
          id: newVerId,
          label: `v${p.versions.length + 1} 完成版`,
          stageTag: "完成版",
          note: "合格ハンコ押印・IndexedDB永続保存完了",
          authorId: "director",
          createdAt: new Date().toISOString(),
          spec: cloneSpec(currentSpec),
          report: currentReport ?? undefined,
          customHtml: p.mode === "custom" ? p.activeCustomHtml : undefined,
          customReport: p.mode === "custom" ? currentCustomReport ?? undefined : undefined,
          artStyle: p.artStyle,
        },
      ],
      teamLog: [
        ...p.teamLog.slice(-16),
        { id: makeLogId(), memberId: "director", text: "お疲れさまでした。合格ハンコを押して完成保存しました。", createdAt: new Date().toISOString(), source: "user" },
      ],
    }));
    showToast("合格ハンコを押印し、完成版として保存しました！");
  };

  const handleExportHtml = () => {
    if (!activeProject || !currentSpec) return;
    const html =
      isCustomProject && activeProject.activeCustomHtml
        ? activeProject.activeCustomHtml
        : buildExportableSingleHtml(currentSpec);
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${activeProject.title.replace(/[\\/:*?"<>|]/g, "_")}.html`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast("単体HTMLファイルを書き出しました");
  };

  const handlePlayPreviewSfx = (ev: SimEventType) => {
    if (!currentSpec) return;
    if (!previewAudioRef.current) {
      previewAudioRef.current = new StudioAudioEngine();
    }
    previewAudioRef.current.unlock();
    previewAudioRef.current.setMuted(false);
    previewAudioRef.current.configure(currentSpec.sound);
    previewAudioRef.current.playSfx(ev);
  };

  const handleUpdateSettings = (patch: Partial<StudioSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next).catch(() => {});
      if (patch.preferLocal !== undefined) {
        setActiveEngine(geminiConfigured && !patch.preferLocal ? "gemini" : "local");
      }
      return next;
    });
  };

  const handleResetSamples = async () => {
    const seeds = buildInitialSeedProjects();
    for (const s of seeds) await saveProject(s);
    setProjects(seeds);
    setActiveProjectId(seeds[0]!.id);
    setHistory(createHistoryState(seeds[0]!.activeSpec));
    mountProjectInIframe(seeds[0]!.activeSpec, "play", settings.muted);
    showToast("初期サンプル2作品を復元しました");
  };

  const latestLineByMember = useMemo(() => {
    const map: Partial<Record<TeamMemberId, string>> = {};
    for (const entry of activeProject?.teamLog ?? []) {
      map[entry.memberId] = entry.text;
    }
    return map;
  }, [activeProject]);

  const compareVersion = useMemo(
    () => activeProject?.versions.find((v) => v.id === compareVersionId) ?? null,
    [activeProject, compareVersionId]
  );

  const stageNames = useMemo(() => {
    if (!currentSpec) return [];
    if (currentSpec.genre === "platformer" && currentSpec.platformer) {
      return currentSpec.platformer.stages.map((s, i) => ({ index: i, label: `第${i + 1}面` }));
    }
    if (currentSpec.shooter) {
      return [
        ...currentSpec.shooter.waves.map((_, i) => ({ index: i, label: `第${i + 1}波` })),
        { index: currentSpec.shooter.waves.length, label: "ボス戦" },
      ];
    }
    return [];
  }, [currentSpec]);

  if (!hydrated || !activeProject || !currentSpec || !history) {
    return (
      <div className="studio-shell" style={{ justifyContent: "center", alignItems: "center" }}>
        <div className="paper-card" style={{ padding: "24px 32px", textAlign: "center" }}>
          <div className="hanko-mark" style={{ margin: "0 auto 10px" }}>
            <span>つく</span>
            <span>え製</span>
          </div>
          <p style={{ fontWeight: 700 }}>制作机を準備しています…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="studio-shell">
      {/* Top Studio Desk Header */}
      <header className="topbar">
        <div className="brand-group">
          <div className="hanko-mark" aria-hidden="true">
            <span>つく</span>
            <span>え製</span>
          </div>
          <div>
            <h1 className="brand-title">つくえ製作所</h1>
            <div className="brand-sub">ちいさなゲーム開発室</div>
          </div>
          <div className="project-select-wrap">
            <select
              id="project-switcher"
              aria-label="作品切替"
              className="project-select"
              value={activeProject.id}
              onChange={(e) => handleSelectProject(e.target.value)}
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.mode === "custom" ? `[自由] ${p.title}` : p.title}
                </option>
              ))}
            </select>
            <button
              type="button"
              id="btn-new-project"
              className="btn btn-vermilion btn-sm"
              onClick={() => {
                setWizardOpen(true);
                setWizardProposals([]);
                setWizardCustomProposals([]);
                setWizardSelectedCustomProposal(null);
                setWizardArtStyles(null);
                setWizardStatusText("");
                setMobilePane("center");
              }}
            >
              ＋ 新しく企画
            </button>
          </div>
        </div>

        <nav className="mode-tabs" aria-label="作業切替">
          {(
            [
              ["play", "遊ぶ"],
              ["edit", "編集"],
              ["test", "テスト結果"],
              ["plan", "企画・進行"],
            ] as [DeskTab, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              id={`tab-${id}`}
              className={`mode-tab ${deskTab === id ? "active" : ""}`}
              onClick={() => {
                setDeskTab(id);
                setMobilePane("center");
              }}
            >
              {label}
            </button>
          ))}
        </nav>

        <div className="topbar-actions">
          <button
            type="button"
            id="btn-undo"
            className="btn btn-sm"
            onClick={handleUndo}
            disabled={isCustomProject ? customHtmlHistory.undo.length === 0 : history.undoStack.length === 0}
            title="元に戻す"
          >
            ↩ 戻す
          </button>
          <button
            type="button"
            id="btn-redo"
            className="btn btn-sm"
            onClick={handleRedo}
            disabled={isCustomProject ? customHtmlHistory.redo.length === 0 : history.redoStack.length === 0}
            title="やり直す"
          >
            ↪ 進む
          </button>
          <button
            type="button"
            id="btn-mute"
            className="btn btn-sm"
            onClick={() => handleUpdateSettings({ muted: !settings.muted })}
          >
            {settings.muted ? "音OFF" : "音ON"}
          </button>
          <button
            type="button"
            id="btn-export-html"
            className="btn btn-primary btn-sm"
            onClick={handleExportHtml}
          >
            HTML書き出し
          </button>

          <div className="engine-badge-wrap">
            <button
              type="button"
              id="engine-status-badge"
              className={`engine-badge ${activeEngine === "gemini" && geminiConfigured && !settings.preferLocal ? "gemini" : ""}`}
              onClick={() => setEnginePopoverOpen((o) => !o)}
            >
              <span className="engine-dot" />
              {activeEngine === "gemini" && geminiConfigured && !settings.preferLocal
                ? "Gemini連携中"
                : "自作エンジンで動作中"}
            </button>

            {enginePopoverOpen && (
              <div className="engine-popover">
                <div className="card-head">
                  <span className="card-title">AI接続・呼び出し記録</span>
                  <button type="button" className="btn btn-sm" onClick={() => setEnginePopoverOpen(false)}>
                    閉じる
                  </button>
                </div>
                <div className="popover-row">
                  <span>サーバーAPIキー</span>
                  <span className={`badge ${geminiConfigured ? "pass" : ""}`}>
                    {geminiConfigured ? "設定済み" : "未設定（自動切替中）"}
                  </span>
                </div>
                <div className="popover-row">
                  <label htmlFor="model-select">Geminiモデル</label>
                  <select
                    id="model-select"
                    className="project-select"
                    value={settings.selectedModel}
                    onChange={(e) =>
                      handleUpdateSettings({
                        selectedModel: e.target.value as StudioSettings["selectedModel"],
                      })
                    }
                  >
                    {AVAILABLE_GEMINI_MODELS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <label className="popover-row" style={{ cursor: "pointer" }}>
                  <span>自作エンジンを優先（オフライン固定）</span>
                  <input
                    type="checkbox"
                    checked={settings.preferLocal}
                    onChange={(e) => handleUpdateSettings({ preferLocal: e.target.checked })}
                  />
                </label>
                {lastFallbackReason ? (
                  <div
                    id="fallback-reason-box"
                    style={{
                      fontSize: 11,
                      padding: "6px 8px",
                      borderRadius: 4,
                      background: "var(--vermilion-soft)",
                      border: "1px solid var(--vermilion)",
                      color: "var(--ink)",
                    }}
                  >
                    <strong>切替理由：</strong>
                    {lastFallbackReason}
                  </div>
                ) : (
                  <div className="muted" style={{ fontSize: 11 }}>
                    {geminiConfigured
                      ? "Gemini連携の準備ができています（失敗時は自動で自作エンジンへ切り替わります）。"
                      : "サーバー側 GEMINI_API_KEY が未設定のため自作エンジンで動作しています。"}
                  </div>
                )}
                <div className="log-list">
                  {usageLogs.length === 0 ? (
                    <div className="muted">まだ呼び出し履歴はありません。</div>
                  ) : (
                    usageLogs.slice(0, 6).map((l) => (
                      <div key={l.id} className="log-item" style={{ flexDirection: "column", gap: 2 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", gap: 6 }}>
                          <span>
                            {l.action} ({l.engine === "gemini" ? "Gemini" : "自作"})
                          </span>
                          <span className="mono">{l.latencyMs}ms</span>
                        </div>
                        {l.fallbackUsed && l.fallbackReason && (
                          <div style={{ fontSize: 10, color: "var(--vermilion)" }}>
                            ↳ {l.fallbackReason}
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
                <button type="button" className="btn btn-sm" onClick={handleResetSamples}>
                  初期サンプル2作品を再復元
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main 3-Column Studio Desk */}
      <main className="desk-grid">
        {/* Left Column: Progress Gate & 6 Team Members */}
        <aside className={`panel-col col-left ${mobilePane !== "left" ? "mobile-hidden" : ""}`}>
          <section className="paper-card">
            <div className="card-head">
              <span className="card-title">進行表（判断は最大3回）</span>
              <span className="badge">{activeProject.approved ? "完成" : "制作中"}</span>
            </div>
            <div className="gate-list">
              <div className={`gate-item ${activeProject.approvalGate >= 1 ? "done" : "current"}`}>
                <span>① 企画案の承認</span>
                <span>{activeProject.approvalGate >= 1 ? "済" : "選択"}</span>
              </div>
              <div className={`gate-item ${activeProject.approvalGate >= 3 ? "done" : activeProject.approvalGate === 2 ? "current" : ""}`}>
                <span>② 試遊・テスト確認</span>
                <span>{activeProject.approvalGate >= 3 ? "済" : "確認"}</span>
              </div>
              <div className={`gate-item ${activeProject.approvalGate >= 3 ? "done" : ""}`}>
                <span>③ 完成ハンコ押印</span>
                <span>{activeProject.approvalGate >= 3 ? "合格" : "待ち"}</span>
              </div>
            </div>
            <div className="stamp-box">
              {activeProject.approved ? (
                <>
                  <div className="approved-stamp" aria-label="合格ハンコ">
                    合格
                  </div>
                  <div style={{ fontSize: 11.5, flex: 1 }}>
                    <strong>完成版を保存済み</strong>
                    <div className="muted">HTML書き出しや再編集もいつでも可能です。</div>
                  </div>
                </>
              ) : (
                <button
                  type="button"
                  id="btn-approve-final"
                  className="btn btn-vermilion"
                  style={{ width: "100%", justifyContent: "center" }}
                  onClick={handleApproveFinal}
                >
                  合格ハンコを押して完成保存（判断③）
                </button>
              )}
            </div>
          </section>

          <section className="paper-card">
            <div className="card-head">
              <span className="card-title">制作チーム（6人）</span>
              <span className="muted" style={{ fontSize: 10.5 }}>押すと成果物</span>
            </div>
            <div className="team-list">
              {TEAM_MEMBERS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={`team-seat ${selectedMemberId === m.id ? "selected" : ""}`}
                  onClick={() => {
                    setSelectedMemberId(m.id);
                    if (m.id === "tester") {
                      setDeskTab("test");
                      setMobilePane("center");
                    }
                  }}
                >
                  <MemberPortrait memberId={m.id} size={38} />
                  <div className="seat-body">
                    <div className="seat-top">
                      <span className="seat-name">{m.name}</span>
                      <span className="seat-role">{m.role}</span>
                    </div>
                    <div className="seat-line">
                      {latestLineByMember[m.id] ?? m.defaultLine}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </section>
        </aside>

        {/* Center Column: Wizard OR Monitor + Contextual Sheet */}
        <section className={`panel-col col-center ${mobilePane !== "center" ? "mobile-hidden" : ""}`}>
          {wizardOpen && (
            <div className="paper-card ruled" style={{ borderColor: "#C83E2B" }}>
              <div className="card-head">
                <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                  <span className="card-title">新しいゲームを企画する（お題 → 判断①）</span>
                  <span className={`badge ${wizardResolvedMode === "custom" ? "custom" : ""}`}>
                    {wizardResolvedMode === "custom" ? "自由生成" : "堅牢"}
                  </span>
                </div>
                <button type="button" className="btn btn-sm" onClick={() => setWizardOpen(false)}>
                  閉じる
                </button>
              </div>

              <div className="wizard-mode-bar" role="group" aria-label="制作モード選択">
                {(
                  [
                    ["auto", "自動判定"],
                    ["robust", "堅牢モード（ACT/STG）"],
                    ["custom", "自由生成モード（全ジャンル）"],
                  ] as [WizardModeChoice, string][]
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    id={`wizard-mode-${id}`}
                    className={`mode-chip ${wizardModeChoice === id ? "active" : ""}`}
                    onClick={() => {
                      setWizardModeChoice(id);
                      setWizardResolvedMode(resolveWizardMode(id, wizardTheme.trim()));
                      setWizardProposals([]);
                      setWizardCustomProposals([]);
                      setWizardSelectedCustomProposal(null);
                      setWizardArtStyles(null);
                    }}
                    disabled={wizardBusy}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                <input
                  id="wizard-theme-input"
                  type="text"
                  className="text-input"
                  style={{ flex: 1, minWidth: 200 }}
                  value={wizardTheme}
                  onChange={(e) => {
                    const next = e.target.value;
                    setWizardTheme(next);
                    if (wizardModeChoice === "auto") {
                      setWizardResolvedMode(resolveWizardMode("auto", next.trim()));
                    }
                  }}
                  placeholder="例：雨音の和風リズムゲーム／お茶会パズル／迷い森のミニRPG"
                />
                <button
                  type="button"
                  id="wizard-propose-btn"
                  className="btn btn-primary"
                  onClick={handlePropose}
                  disabled={wizardBusy || !wizardTheme.trim()}
                >
                  {wizardBusy ? "作成中…" : "企画3案を作る"}
                </button>
              </div>

              <div style={{ display: "flex", gap: 5, flexWrap: "wrap", alignItems: "center" }}>
                <span className="muted" style={{ fontSize: 10.5 }}>お題例：</span>
                {[
                  "雨音の和風リズムゲーム",
                  "お茶会落ち物パズル",
                  "迷い森のミニRPG",
                  "湯けむり温泉街の屋根を駆ける黒猫アクション",
                ].map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    className="btn btn-sm"
                    style={{ fontSize: 10.5, padding: "2px 7px" }}
                    disabled={wizardBusy}
                    onClick={() => {
                      setWizardTheme(sample);
                      setWizardResolvedMode(resolveWizardMode(wizardModeChoice, sample));
                    }}
                  >
                    {sample}
                  </button>
                ))}
              </div>

              {wizardStatusText && (
                <div style={{ fontSize: 12, fontWeight: 700, color: "#1F5C73" }}>
                  {wizardStatusText}
                </div>
              )}

              {/* Robust mode proposals */}
              {wizardProposals.length > 0 && (
                <div className="proposal-grid">
                  {wizardProposals.map((prop) => (
                    <div key={prop.id} className="proposal-card">
                      <div style={{ display: "flex", justifyContent: "space-between", gap: 4 }}>
                        <span className="badge">{prop.genre === "platformer" ? "ジャンプACT" : "見下ろしSTG"}</span>
                        <span className="muted" style={{ fontSize: 10 }}>{prop.heroName}</span>
                      </div>
                      <div className="proposal-title">{prop.title}</div>
                      <p style={{ fontSize: 11.5 }}>{prop.coreLoop}</p>
                      <div className="muted" style={{ fontSize: 10.5 }}>「{prop.heroQuote}」</div>
                      <div className="muted" style={{ fontSize: 10.5 }}>{prop.plannerNote}</div>
                      <button
                        type="button"
                        className="btn btn-vermilion btn-sm"
                        style={{ marginTop: "auto", justifyContent: "center" }}
                        onClick={() => handleApproveProposal(prop)}
                        disabled={wizardBusy}
                      >
                        この案を採用して制作（判断①）
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Custom mode Step 1: 3 distinct genre/rule proposals */}
              {wizardCustomProposals.length > 0 && !wizardSelectedCustomProposal && (
                <div className="proposal-grid">
                  {wizardCustomProposals.map((prop) => (
                    <div key={prop.id} className="proposal-card">
                      <div style={{ display: "flex", justifyContent: "space-between", gap: 4 }}>
                        <span className="badge custom">
                          {prop.genreHint === "rhythm"
                            ? "リズム"
                            : prop.genreHint === "puzzle"
                            ? "落ち物パズル"
                            : prop.genreHint === "rpg"
                            ? "ミニRPG"
                            : prop.genreHint === "arcade"
                            ? "アーケード"
                            : "自由ルール"}
                        </span>
                        <span className="muted" style={{ fontSize: 10 }}>{prop.heroName}</span>
                      </div>
                      <div className="proposal-title">{prop.title}</div>
                      <p style={{ fontSize: 11.5 }}>{prop.ruleSummary}</p>
                      <div style={{ fontSize: 10.5, color: "#1F5C73" }}>操作：{prop.controlsSummary}</div>
                      <div className="muted" style={{ fontSize: 10.5 }}>勝利：{prop.winCondition}</div>
                      <div className="muted" style={{ fontSize: 10.5 }}>「{prop.heroQuote}」</div>
                      <button
                        type="button"
                        className="btn btn-vermilion btn-sm"
                        style={{ marginTop: "auto", justifyContent: "center" }}
                        onClick={() => handlePickCustomProposal(prop)}
                        disabled={wizardBusy}
                      >
                        この案を選んで絵柄へ（判断①）
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Custom mode Step 2: 2 side-by-side art styles */}
              {wizardSelectedCustomProposal && wizardArtStyles && (
                <ArtStylePicker
                  proposal={wizardSelectedCustomProposal}
                  styles={wizardArtStyles}
                  busy={wizardBusy}
                  onSelectStyle={handleGenerateCustomGame}
                  onBack={() => {
                    setWizardSelectedCustomProposal(null);
                    setWizardArtStyles(null);
                    setWizardStatusText("別の企画案を選び直せます。");
                  }}
                />
              )}
            </div>
          )}

          {/* Game Monitor (always mounted in Play/Edit/Test/Plan so switching tabs never drops state) */}
          <div className="monitor-card">
            <div className="monitor-head">
              <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                <strong style={{ fontFamily: "var(--font-heading)", fontSize: 14 }}>
                  {isCustomProject ? activeProject.title : currentSpec.title}
                </strong>
                {isCustomProject && (
                  <span className="badge custom" style={{ fontSize: 10 }}>
                    自由生成
                  </span>
                )}
                <span style={{ fontSize: 11, color: "#CFC2AA" }}>
                  {activeVersion?.label}
                </span>
              </div>
              {isCustomProject ? (
                <div className="hud-pills">
                  <span className="hud-pill">{activeProject.customGenreLabel ?? "自由ルール"}</span>
                  <span className="hud-pill">
                    {((activeProject.activeCustomHtml?.length ?? 0) / 1024).toFixed(1)}KB
                  </span>
                  <span className="hud-pill">
                    {currentCustomReport
                      ? currentCustomReport.passed
                        ? "検証合格"
                        : "差し戻し"
                      : "未検証"}
                  </span>
                  <span className="hud-pill">
                    {currentCustomReport?.hasCanvas && !currentCustomReport.isBlankCanvas
                      ? "Canvas描画OK"
                      : "描画確認中"}
                  </span>
                </div>
              ) : (
                <div className="hud-pills">
                  <span className="hud-pill">得点 {hud.score}</span>
                  <span className="hud-pill">
                    HP {hud.hp}/{hud.maxHp}
                  </span>
                  <span className="hud-pill">{hud.stageOrWaveName}</span>
                  <span className="hud-pill">{hud.elapsedSec.toFixed(1)}s</span>
                </div>
              )}
            </div>

            <div className="monitor-frame">
              {iframeSrcDoc && (
                <iframe
                  key={iframeKey}
                  ref={iframeRef}
                  sandbox="allow-scripts"
                  srcDoc={iframeSrcDoc}
                  title={`${isCustomProject ? activeProject.title : currentSpec.title} テストモニター`}
                  className="monitor-iframe"
                />
              )}
            </div>

            {isCustomProject ? (
              <div className="monitor-foot">
                <span style={{ fontSize: 11 }}>
                  単体HTML（外部通信ゼロ）を sandbox iframe で実行中
                  {activeProject.artStyle ? ` ／ 絵柄：${activeProject.artStyle.name}` : ""}
                </span>
                <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      if (activeProject.activeCustomHtml) {
                        mountCustomHtmlInIframe(activeProject.activeCustomHtml, activeProject.id);
                      }
                    }}
                  >
                    再読み込み
                  </button>
                </div>
              </div>
            ) : (
              <div className="monitor-foot">
                <div className="stage-chips">
                  {stageNames.map((s) => (
                    <button
                      key={s.index}
                      type="button"
                      className={`stage-chip ${stageOrWaveIndex === s.index ? "active" : ""}`}
                      onClick={() => {
                        setStageOrWaveIndex(s.index);
                        setSelectedEntityId(null);
                        postToRuntime({
                          protocol: STUDIO_PROTOCOL,
                          type: "STUDIO_SET_STAGE",
                          stageOrWaveIndex: s.index,
                        });
                      }}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
                <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
                  <span style={{ fontSize: 11 }}>
                    {deskTab === "edit"
                      ? "編集モード：対象をクリック選択＆ドラッグ移動"
                      : currentSpec.genre === "platformer"
                      ? "←→移動 / スペース跳ぶ / R再開"
                      : "矢印・WASD移動(自動連射) / Shift回避 / R再開"}
                  </span>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => postToRuntime({ protocol: STUDIO_PROTOCOL, type: "STUDIO_RESTART" })}
                  >
                    やり直し
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Contextual lower sheet in Center Column */}
          {deskTab === "test" && (
            isCustomProject ? (
              <CustomVerificationPanel
                report={currentCustomReport}
                verifying={customVerifying}
                repairing={customRepairing}
                loopLog={customLoopLog}
                onReverify={handleCustomReverify}
                onRepairNow={handleCustomRepairNow}
                onInjectBugDemo={handleCustomInjectBugDemo}
              />
            ) : (
              <TestReportPanel
                spec={currentSpec}
                report={currentReport}
                running={botRunning}
                fixing={fixingBusy}
                showDeathsOnMonitor={showDeathsOnMonitor}
                onToggleDeathsOverlay={() => setShowDeathsOnMonitor((v) => !v)}
                onRunBot={handleRunBot}
                onAutoFix={handleAutoFix}
                onLoadBrokenDemo={
                  activeProject.versions.some((v) => v.stageTag === "不具合混入")
                    ? handleLoadBrokenDemo
                    : undefined
                }
              />
            )
          )}

          {(deskTab === "plan" || deskTab === "play") && (
            isCustomProject ? (
              <div className="paper-card ruled">
                <div className="card-head">
                  <span className="card-title">自由生成ゲーム 企画メモ・仕様書</span>
                  <span className="badge custom">{activeProject.customGenreLabel ?? "自由ルール"}</span>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 12 }}>
                  <div>
                    <strong>お題：</strong>
                    <span>{activeProject.themePrompt}</span>
                  </div>
                  <div>
                    <strong>遊びの核：</strong>
                    <span>{currentSpec.pitch}</span>
                  </div>
                  <div>
                    <strong>主人公・セリフ：</strong>
                    <span>
                      {currentSpec.heroName}「{currentSpec.heroQuote}」
                    </span>
                  </div>
                  {activeProject.artStyle && (
                    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                      <div>
                        <strong>採用した絵柄：</strong>
                        <span>
                          {activeProject.artStyle.name}（線幅 {activeProject.artStyle.lineWidth}px）
                        </span>
                      </div>
                      <div className="swatch-row">
                        {[
                          activeProject.artStyle.palette.bg,
                          activeProject.artStyle.palette.surface,
                          activeProject.artStyle.palette.primary,
                          activeProject.artStyle.palette.secondary,
                          activeProject.artStyle.palette.accent,
                          activeProject.artStyle.palette.hazard,
                          activeProject.artStyle.palette.ink,
                        ].map((hex, i) => (
                          <div
                            key={`memo-sw-${i}`}
                            className="swatch-chip"
                            style={{ backgroundColor: hex, height: 18 }}
                            title={hex}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 4 }}>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => {
                        setDeskTab("test");
                        setMobilePane("center");
                      }}
                    >
                      検証・修復レポートを見る
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => {
                        setDeskTab("edit");
                        setMobilePane("right");
                      }}
                    >
                      付箋で改造する
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <MemberDeliverableCard
                memberId={selectedMemberId}
                spec={currentSpec}
                report={currentReport}
                themePrompt={activeProject.themePrompt}
                onPlaySfx={handlePlayPreviewSfx}
                onOpenTab={(tab) => {
                  setDeskTab(tab);
                  setMobilePane("center");
                }}
              />
            )
          )}
        </section>

        {/* Right Column: Inspector / Chat / Version History */}
        <aside className={`panel-col col-right ${mobilePane !== "right" ? "mobile-hidden" : ""}`}>
          {isCustomProject ? (
            <CustomEditPanel
              title={activeProject.title}
              activeStyle={activeProject.artStyle}
              altStyle={activeProject.altArtStyle}
              chatText={customChatText}
              busy={customRepairing || customVerifying}
              compare={customCompare}
              onChatTextChange={setCustomChatText}
              onSubmitModify={(override) => handleCustomModify(override)}
              onSwapArtStyle={() => {
                if (activeProject.altArtStyle) {
                  handleCustomModify(undefined, activeProject.altArtStyle);
                }
              }}
            />
          ) : (
            <EditInspectorPanel
              spec={currentSpec}
              selectedEntity={selectedEntity}
              chatText={chatText}
              chatBusy={chatBusy}
              compareResult={compareResult}
              onChatTextChange={setChatText}
              onSubmitChat={handleSubmitChat}
              onPreviewGlobalParam={handlePreviewGlobalParam}
              onCommitGlobalParam={handleCommitGlobalParam}
              onPreviewEntityPatch={handlePreviewEntityPatch}
              onCommitEntityPatch={handleCommitEntityPatch}
              onClearSelection={() => setSelectedEntityId(null)}
            />
          )}

          {/* Version History & Compare */}
          <section className="paper-card">
            <div className="card-head">
              <span className="card-title">版（バージョン）履歴・比較</span>
              <span className="badge">{activeProject.versions.length}版</span>
            </div>
            <div className="version-list">
              {[...activeProject.versions].reverse().map((ver) => {
                const isActive = ver.id === activeProject.activeVersionId;
                return (
                  <div key={ver.id} className={`version-item ${isActive ? "active" : ""}`}>
                    <div className="version-top">
                      <strong style={{ fontSize: 12 }}>{ver.label}</strong>
                      <span
                        className={`badge ${
                          ver.stageTag === "不具合混入"
                            ? "fail"
                            : ver.stageTag === "完成版"
                            ? "pass"
                            : ver.stageTag === "自動生成" || ver.stageTag === "検証修復"
                            ? "custom"
                            : ""
                        }`}
                      >
                        {ver.stageTag}
                      </span>
                    </div>
                    <div className="muted" style={{ fontSize: 11 }}>{ver.note}</div>
                    {!isCustomProject && ver.report && (
                      <div className="mono" style={{ fontSize: 10.5, color: ver.report.passed ? "#2E6F4E" : "#C83E2B" }}>
                        突破率 {Math.round(ver.report.tacticalClearRate * 100)}% / 死亡 {ver.report.deathPoints.length} / {ver.report.avgPlaySeconds}s
                      </div>
                    )}
                    {isCustomProject && ver.customReport && (
                      <div
                        className="mono"
                        style={{ fontSize: 10.5, color: ver.customReport.passed ? "#2E6F4E" : "#C83E2B" }}
                      >
                        {ver.customReport.passed ? "検証合格" : "差し戻し"} / 試行#{ver.customReport.attempt} / エラー{ver.customReport.runtimeErrors.length} / {ver.customReport.hasCanvas && !ver.customReport.isBlankCanvas ? "描画OK" : "描画NG"}
                      </div>
                    )}
                    <div className="version-actions">
                      {!isActive && (
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => handleSwitchVersion(ver)}
                        >
                          この版を復元
                        </button>
                      )}
                      {!isActive && (
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => setCompareVersionId(compareVersionId === ver.id ? null : ver.id)}
                        >
                          {compareVersionId === ver.id ? "比較を閉じる" : "比較"}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            {compareVersion && activeVersion && (
              <div className="compare-box" style={{ background: "#E2EDF1", borderColor: "#1F5C73" }}>
                <div style={{ fontWeight: 700 }}>
                  比較：{compareVersion.label} ↔ {activeVersion.label}
                </div>
                {isCustomProject ? (
                  <>
                    <div style={{ fontSize: 11 }}>
                      検証：
                      {compareVersion.customReport
                        ? compareVersion.customReport.passed
                          ? "合格"
                          : `差し戻し(エラー${compareVersion.customReport.runtimeErrors.length})`
                        : "未計測"}
                      {" → "}
                      {activeVersion.customReport
                        ? activeVersion.customReport.passed
                          ? "合格"
                          : `差し戻し(エラー${activeVersion.customReport.runtimeErrors.length})`
                        : "未計測"}
                    </div>
                    <div style={{ fontSize: 11 }}>
                      絵柄：{compareVersion.artStyle?.name ?? "標準"} → {activeVersion.artStyle?.name ?? "標準"} ／ サイズ：
                      {((compareVersion.customHtml?.length ?? 0) / 1024).toFixed(1)}KB →{" "}
                      {((activeVersion.customHtml?.length ?? 0) / 1024).toFixed(1)}KB
                    </div>
                  </>
                ) : (
                  <>
                    <div style={{ fontSize: 11 }}>
                      突破率：
                      {compareVersion.report ? `${Math.round(compareVersion.report.tacticalClearRate * 100)}%` : "未計測"}
                      {" → "}
                      {activeVersion.report ? `${Math.round(activeVersion.report.tacticalClearRate * 100)}%` : "未計測"}
                    </div>
                    <div style={{ fontSize: 11 }}>
                      操作感：揺れ {compareVersion.spec.feel.screenShake}→{activeVersion.spec.feel.screenShake} ／ 残像 {compareVersion.spec.feel.trailLength}→{activeVersion.spec.feel.trailLength}
                    </div>
                  </>
                )}
              </div>
            )}
          </section>
        </aside>
      </main>

      {/* Mobile Bottom Tab Navigation (390px) */}
      <nav className="mobile-nav" aria-label="スマホ表示切替">
        <button
          type="button"
          className={`mobile-nav-btn ${mobilePane === "left" ? "active" : ""}`}
          onClick={() => setMobilePane("left")}
        >
          チーム・進行
        </button>
        <button
          type="button"
          className={`mobile-nav-btn ${mobilePane === "center" ? "active" : ""}`}
          onClick={() => setMobilePane("center")}
        >
          モニター・結果
        </button>
        <button
          type="button"
          className={`mobile-nav-btn ${mobilePane === "right" ? "active" : ""}`}
          onClick={() => setMobilePane("right")}
        >
          手直し・版
        </button>
      </nav>

      {toast && (
        <div className="toast-banner" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
}
