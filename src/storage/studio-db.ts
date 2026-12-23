import { runHeadlessBotSuite, type BotTestReport, type GameSpec } from "@/game-core";
import { createZenmaiVersionHistory } from "@/presets/platformer-zenmai";
import { createHoshikuzuVersionHistory } from "@/presets/shooter-hoshikuzu";
import { DEFAULT_GEMINI_MODEL, type GeminiModelId } from "@/studio/ai-config";
import type {
  ArtStyleOption,
  CustomVerificationReport,
  StudioMode,
} from "@/studio/custom-types";
import type { TeamLogEntry, TeamMemberId } from "@/studio/team";

export interface ProjectVersion {
  id: string;
  label: string;
  stageTag: "企画試作" | "ステージ構築" | "不具合混入" | "差し戻し修正" | "完成版" | "編集版" | "自動生成" | "検証修復";
  note: string;
  authorId: TeamMemberId;
  createdAt: string;
  spec: GameSpec;
  report?: BotTestReport;
  customHtml?: string;
  customReport?: CustomVerificationReport;
  artStyle?: ArtStyleOption;
}

export interface StudioProject {
  id: string;
  title: string;
  mode?: StudioMode;
  genre: "platformer" | "shooter";
  customGenreLabel?: string;
  isPreset: boolean;
  approved: boolean;
  approvalGate: 0 | 1 | 2 | 3; // 0:企画中, 1:実装/テスト待ち, 2:確認待ち, 3:合格押印済
  themePrompt: string;
  activeSpec: GameSpec;
  activeCustomHtml?: string;
  artStyle?: ArtStyleOption;
  altArtStyle?: ArtStyleOption;
  activeVersionId: string;
  versions: ProjectVersion[];
  teamLog: TeamLogEntry[];
  updatedAt: string;
}

export interface StudioSettings {
  muted: boolean;
  selectedModel: GeminiModelId;
  preferLocal: boolean;
}

const DB_NAME = "tsukue-studio-v1";
const DB_VERSION = 1;
const STORE_PROJECTS = "projects";
const STORE_SETTINGS = "settings";

export const DEFAULT_SETTINGS: StudioSettings = {
  muted: false,
  selectedModel: DEFAULT_GEMINI_MODEL,
  preferLocal: false,
};

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_PROJECTS)) {
        db.createObjectStore(STORE_PROJECTS, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORE_SETTINGS)) {
        db.createObjectStore(STORE_SETTINGS, { keyPath: "key" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("IndexedDB open error"));
  });
}

export function buildInitialSeedProjects(): StudioProject[] {
  const zSeeds = createZenmaiVersionHistory();
  const zVersions: ProjectVersion[] = zSeeds.map((s) => ({
    ...s,
    report:
      s.id === "z-v3" || s.id === "z-v5"
        ? runHeadlessBotSuite(s.spec, { tacticalEpisodes: 8, randomEpisodes: 3, maxFramesPerEpisode: 4200 })
        : undefined,
  }));
  const zFinal = zVersions[zVersions.length - 1]!;

  const hSeeds = createHoshikuzuVersionHistory();
  const hVersions: ProjectVersion[] = hSeeds.map((s) => ({
    ...s,
    report:
      s.id === "h-v3" || s.id === "h-v5"
        ? runHeadlessBotSuite(s.spec, { tacticalEpisodes: 8, randomEpisodes: 3, maxFramesPerEpisode: 4800 })
        : undefined,
  }));
  const hFinal = hVersions[hVersions.length - 1]!;

  return [
    {
      id: "proj-zenmai",
      title: zFinal.spec.title,
      genre: "platformer",
      isPreset: true,
      approved: true,
      approvalGate: 3,
      themePrompt: "時計塔の屋根を駆け上がり、鐘が鳴る前に手紙を届ける郵便屋アクション",
      activeSpec: zFinal.spec,
      activeVersionId: zFinal.id,
      versions: zVersions,
      teamLog: [
        { id: "zl1", memberId: "planner", text: "加速・踏みつけ・鐘のゴールの30秒ループでまとめたよ。", createdAt: "2026-12-22T09:10:00Z", source: "local" },
        { id: "zl2", memberId: "level", text: "3面とも動く足場と上段ルートを混ぜて、遊びの幅を出した。", createdAt: "2026-12-22T09:28:00Z", source: "local" },
        { id: "zl3", memberId: "tester", text: "v3は大穴と跳躍不足で不合格。v4で修正して再実測、v5で合格。", createdAt: "2026-12-22T10:00:00Z", source: "bot" },
        { id: "zl4", memberId: "director", text: "いつでもv3に切り替えて、差し戻し自動修正を試せます。", createdAt: "2026-12-22T10:12:00Z", source: "local" },
      ],
      updatedAt: "2026-12-22T10:12:00Z",
    },
    {
      id: "proj-hoshikuzu",
      title: hFinal.spec.title,
      genre: "shooter",
      isPreset: true,
      approved: true,
      approvalGate: 3,
      themePrompt: "夜の灯台を守る見下ろしシューティング。かすめ得点と2形態のボス戦",
      activeSpec: hFinal.spec,
      activeVersionId: hFinal.id,
      versions: hVersions,
      teamLog: [
        { id: "hl1", memberId: "planner", text: "弾の間を抜けるかすめボーナスと、無敵ダッシュの気持ちよさが核だよ。", createdAt: "2026-12-22T09:15:00Z", source: "local" },
        { id: "hl2", memberId: "artsound", text: "藍鉄と灯りの琥珀に絞った。敵弾は朱色にして一瞬で見えるようにしたよ。", createdAt: "2026-12-22T09:35:00Z", source: "local" },
        { id: "hl3", memberId: "tester", text: "v3は弾幕が詰まりすぎて差し戻し。v5は全4波＋大彗星ボスまで通しで合格。", createdAt: "2026-12-22T10:18:00Z", source: "bot" },
        { id: "hl4", memberId: "director", text: "灯台ブイの位置やボスHPも編集モードから直せます。", createdAt: "2026-12-22T10:20:00Z", source: "local" },
      ],
      updatedAt: "2026-12-22T10:20:00Z",
    },
  ];
}

export async function loadAllProjects(): Promise<StudioProject[]> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_PROJECTS, "readonly");
      const store = tx.objectStore(STORE_PROJECTS);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as StudioProject[]) ?? []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function saveProject(project: StudioProject): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_PROJECTS, "readwrite");
      tx.objectStore(STORE_PROJECTS).put(project);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    /* ignore quota/private-mode errors */
  }
}

export async function deleteProjectById(id: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_PROJECTS, "readwrite");
      tx.objectStore(STORE_PROJECTS).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    /* ignore */
  }
}

export async function loadSettings(): Promise<StudioSettings> {
  try {
    const db = await openDb();
    const row = await new Promise<{ key: string; value: StudioSettings } | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_SETTINGS, "readonly");
      const req = tx.objectStore(STORE_SETTINGS).get("studio");
      req.onsuccess = () => resolve(req.result as { key: string; value: StudioSettings } | undefined);
      req.onerror = () => reject(req.error);
    });
    return row?.value ? { ...DEFAULT_SETTINGS, ...row.value } : DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(settings: StudioSettings): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_SETTINGS, "readwrite");
      tx.objectStore(STORE_SETTINGS).put({ key: "studio", value: settings });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    /* ignore */
  }
}
