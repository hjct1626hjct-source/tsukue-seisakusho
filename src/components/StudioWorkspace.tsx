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

  // New project wizard (max 3 decisions)
  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardTheme, setWizardTheme] = useState("湯けむり温泉街の屋根を駆ける黒猫アクション");
  const [wizardBusy, setWizardBusy] = useState(false);
  const [wizardProposals, setWizardProposals] = useState<ConceptProposal[]>([]);
  const [wizardStatusText, setWizardStatusText] = useState("");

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
          setLastFallbackReason(reason);
        },
      }),
    []
  );

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) ?? projects[0] ?? null,
    [projects, activeProjectId]
  );

  const currentSpec = history?.preview ?? activeProject?.activeSpec ?? null;
  const activeVersion = useMemo(
    () =>
      activeProject?.versions.find((v) => v.id === activeProject.activeVersionId) ??
      activeProject?.versions[activeProject.versions.length - 1] ??
      null,
    [activeProject]
  );
  const currentReport: BotTestReport | null = activeVersion?.report ?? null;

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
      mountProjectInIframe(first.activeSpec, "play", loadedSettings.muted);
      setHydrated(true);
    })();
    return () => {
      cancelled = true;
      previewAudioRef.current?.dispose();
    };
  }, [mountProjectInIframe]);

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
    setStageOrWaveIndex(0);
    setSelectedEntityId(null);
    setCompareResult(null);
    setCompareVersionId(null);
    setShowDeathsOnMonitor(false);
    mountProjectInIframe(target.activeSpec, deskTab === "edit" ? "edit" : "play", settings.muted);
  };

  const handleSwitchVersion = (version: ProjectVersion) => {
    if (!activeProject) return;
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

  // Decision 1/3: Generate 3 proposals from theme prompt
  const handlePropose = async () => {
    if (!wizardTheme.trim()) return;
    setWizardBusy(true);
    setWizardStatusText("桐生が企画書（3案）を書いています…");
    try {
      const res = await adapter.proposeConcepts(wizardTheme.trim());
      setWizardProposals(res.proposals);
      setWizardStatusText(`3案ができました（${res.meta.engine === "gemini" ? "Gemini連携中" : "自作エンジンで作成"}）`);
    } finally {
      setWizardBusy(false);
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

      const newProj: StudioProject = {
        id: `proj-${Date.now().toString(36)}`,
        title: finalSpec.title,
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
    if (!currentSpec) return;
    const html = buildExportableSingleHtml(currentSpec);
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${currentSpec.title.replace(/[\\/:*?"<>|]/g, "_")}.html`;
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
                  {p.title}
                </option>
              ))}
            </select>
            <button
              type="button"
              id="btn-new-project"
              className="btn btn-vermilion btn-sm"
              onClick={() => {
                setWizardOpen(true);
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
            disabled={history.undoStack.length === 0}
            title="元に戻す"
          >
            ↩ 戻す
          </button>
          <button
            type="button"
            id="btn-redo"
            className="btn btn-sm"
            onClick={handleRedo}
            disabled={history.redoStack.length === 0}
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
                {lastFallbackReason && (
                  <div className="muted" style={{ fontSize: 11 }}>
                    直近の切替理由：{lastFallbackReason}
                  </div>
                )}
                <div className="log-list">
                  {usageLogs.length === 0 ? (
                    <div className="muted">まだ呼び出し履歴はありません。</div>
                  ) : (
                    usageLogs.slice(0, 6).map((l) => (
                      <div key={l.id} className="log-item">
                        <span>
                          {l.action} ({l.engine === "gemini" ? "Gemini" : "自作"})
                        </span>
                        <span className="mono">{l.latencyMs}ms</span>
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
                <span className="card-title">新しいゲームを企画する（お題 → 判断①）</span>
                <button type="button" className="btn btn-sm" onClick={() => setWizardOpen(false)}>
                  閉じる
                </button>
              </div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                <input
                  id="wizard-theme-input"
                  type="text"
                  className="text-input"
                  style={{ flex: 1, minWidth: 200 }}
                  value={wizardTheme}
                  onChange={(e) => setWizardTheme(e.target.value)}
                  placeholder="例：湯けむり温泉街の屋根を駆ける黒猫アクション"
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
              {wizardStatusText && (
                <div style={{ fontSize: 12, fontWeight: 700, color: "#1F5C73" }}>
                  {wizardStatusText}
                </div>
              )}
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
            </div>
          )}

          {/* Game Monitor (always mounted in Play/Edit/Test/Plan so switching tabs never drops state) */}
          <div className="monitor-card">
            <div className="monitor-head">
              <div>
                <strong style={{ fontFamily: "var(--font-heading)", fontSize: 14 }}>
                  {currentSpec.title}
                </strong>
                <span style={{ marginLeft: 8, fontSize: 11, color: "#CFC2AA" }}>
                  {activeVersion?.label}
                </span>
              </div>
              <div className="hud-pills">
                <span className="hud-pill">得点 {hud.score}</span>
                <span className="hud-pill">
                  HP {hud.hp}/{hud.maxHp}
                </span>
                <span className="hud-pill">{hud.stageOrWaveName}</span>
                <span className="hud-pill">{hud.elapsedSec.toFixed(1)}s</span>
              </div>
            </div>

            <div className="monitor-frame">
              {iframeSrcDoc && (
                <iframe
                  key={iframeKey}
                  ref={iframeRef}
                  sandbox="allow-scripts"
                  srcDoc={iframeSrcDoc}
                  title={`${currentSpec.title} テストモニター`}
                  className="monitor-iframe"
                />
              )}
            </div>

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
          </div>

          {/* Contextual lower sheet in Center Column */}
          {deskTab === "test" && (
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
          )}

          {(deskTab === "plan" || deskTab === "play") && (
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
          )}
        </section>

        {/* Right Column: Inspector / Chat / Version History */}
        <aside className={`panel-col col-right ${mobilePane !== "right" ? "mobile-hidden" : ""}`}>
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
                            : ""
                        }`}
                      >
                        {ver.stageTag}
                      </span>
                    </div>
                    <div className="muted" style={{ fontSize: 11 }}>{ver.note}</div>
                    {ver.report && (
                      <div className="mono" style={{ fontSize: 10.5, color: ver.report.passed ? "#2E6F4E" : "#C83E2B" }}>
                        突破率 {Math.round(ver.report.tacticalClearRate * 100)}% / 死亡 {ver.report.deathPoints.length} / {ver.report.avgPlaySeconds}s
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
                <div style={{ fontSize: 11 }}>
                  突破率：
                  {compareVersion.report ? `${Math.round(compareVersion.report.tacticalClearRate * 100)}%` : "未計測"}
                  {" → "}
                  {activeVersion.report ? `${Math.round(activeVersion.report.tacticalClearRate * 100)}%` : "未計測"}
                </div>
                <div style={{ fontSize: 11 }}>
                  操作感：揺れ {compareVersion.spec.feel.screenShake}→{activeVersion.spec.feel.screenShake} ／ 残像 {compareVersion.spec.feel.trailLength}→{activeVersion.spec.feel.trailLength}
                </div>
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
