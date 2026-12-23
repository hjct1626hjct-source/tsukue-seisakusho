import { cloneSpec, type BotTestReport, type GameSpec } from "@/game-core";

export interface PresetVersionSeed {
  id: string;
  label: string;
  stageTag: "企画試作" | "ステージ構築" | "不具合混入" | "差し戻し修正" | "完成版";
  note: string;
  authorId: "director" | "planner" | "programmer" | "level" | "artsound" | "tester";
  createdAt: string;
  spec: GameSpec;
  cachedReport?: BotTestReport;
}

/**
 * 看板ゲーム1: 『ぜんまい塔の郵便屋』
 * 横スクロール・ジャンプアクション（3面構成：風見鶏の軒先 / 振り子と歯車回廊 / 大時計のてっぺん）
 */
export function buildZenmaiMasterSpec(): GameSpec {
  return {
    schemaVersion: 1,
    id: "zenmai-postman",
    title: "ぜんまい塔の郵便屋",
    subtitle: "3つの塔を越えて手紙を届ける横スクロール",
    genre: "platformer",
    pitch: "加速と踏みつけの勢いをつなぎ、動く渡し板とバネ台を越えて時計塔の鐘まで手紙を届ける30秒〜3分ループのアクション。",
    heroName: "コハク",
    heroQuote: "よし、今日も鐘が鳴る前に届けきるぞ！",
    palette: {
      bg: "#F4ECE0",
      terrain: "#4F5D51",
      player: "#C83E2B",
      enemy: "#2C4257",
      accent: "#D9922B",
      hazard: "#9E2A2B",
      ink: "#2A241E",
    },
    feel: {
      screenShake: 0.75,
      hitStopFrames: 4,
      trailLength: 5,
      particleDensity: 1.0,
    },
    sound: {
      tempoBpm: 128,
      waveType: "triangle",
      sfxVolume: 0.65,
      bgmVolume: 0.35,
      scale: "major",
    },
    passCriteria: {
      minClearRate: 0.55,
      maxStuckRate: 0.25,
      forbidIdleWin: true,
      maxRuntimeErrors: 0,
    },
    platformer: {
      playerParams: {
        moveSpeed: 260,
        accel: 1850,
        airAccel: 1320,
        friction: 1650,
        gravity: 1260,
        jumpVelocity: 575,
        coyoteFrames: 9,
        jumpBufferFrames: 9,
        maxHp: 4,
      },
      stages: [
        {
          id: "zenmai-s1",
          name: "第1面 風見鶏の軒先",
          width: 1760,
          height: 540,
          timeLimitSec: 90,
          spawn: { x: 64, y: 390 },
          goal: { x: 1625, y: 344, w: 48, h: 82 },
          platforms: [
            { id: "z1-p1", label: "郵便局の軒先", kind: "solid", x: 0, y: 468, w: 430, h: 72 },
            { id: "z1-p2", label: "瓦屋根の渡し", kind: "solid", x: 498, y: 446, w: 230, h: 94 },
            { id: "z1-p3", label: "上段ひさし", kind: "oneway", x: 560, y: 344, w: 120, h: 18 },
            { id: "z1-p4", label: "動く木板", kind: "moving", x: 808, y: 416, w: 136, h: 24, moveAxis: "x", moveRange: 52, moveSpeed: 1.3 },
            { id: "z1-p5", label: "中庭の石畳", kind: "solid", x: 1020, y: 434, w: 290, h: 106 },
            { id: "z1-p6", label: "跳ね台", kind: "spring", x: 1230, y: 412, w: 56, h: 22, springPower: 730 },
            { id: "z1-p7", label: "鐘楼まえの橋", kind: "solid", x: 1372, y: 426, w: 388, h: 114 },
          ],
          enemies: [
            { id: "z1-e1", label: "巡回ぜんまい兵", kind: "walker", x: 575, y: 414, w: 30, h: 32, patrolRange: 64, speed: 58 },
            { id: "z1-e2", label: "庭番ぜんまい兵", kind: "walker", x: 1125, y: 402, w: 30, h: 32, patrolRange: 68, speed: 62 },
          ],
          hazards: [
            { id: "z1-h1", label: "錆び鋲トゲ", kind: "spikes", x: 196, y: 450, w: 46, h: 18 },
          ],
          collectibles: [
            { id: "z1-c1", label: "切手コイン", kind: "coin", x: 220, y: 422 },
            { id: "z1-c2", label: "切手コイン", kind: "coin", x: 462, y: 392 },
            { id: "z1-c3", label: "星印", kind: "star", x: 620, y: 298 },
            { id: "z1-c4", label: "切手コイン", kind: "coin", x: 876, y: 360 },
            { id: "z1-c5", label: "回復ハート", kind: "heart", x: 1082, y: 386 },
            { id: "z1-c6", label: "切手コイン", kind: "coin", x: 1470, y: 376 },
          ],
        },
        {
          id: "zenmai-s2",
          name: "第2面 振り子と歯車回廊",
          width: 2120,
          height: 540,
          timeLimitSec: 110,
          spawn: { x: 64, y: 380 },
          goal: { x: 1990, y: 306, w: 48, h: 82 },
          platforms: [
            { id: "z2-p1", label: "回廊入口", kind: "solid", x: 0, y: 464, w: 340, h: 76 },
            { id: "z2-p2", label: "跳ね歯車", kind: "spring", x: 274, y: 442, w: 56, h: 22, springPower: 760 },
            { id: "z2-p3", label: "高架通路", kind: "solid", x: 416, y: 386, w: 280, h: 154 },
            { id: "z2-p4", label: "昇降リフト", kind: "moving", x: 748, y: 376, w: 152, h: 24, moveAxis: "y", moveRange: 34, moveSpeed: 1.15 },
            { id: "z2-p5", label: "砲台テラス", kind: "solid", x: 952, y: 414, w: 324, h: 126 },
            { id: "z2-p6", label: "横滑り足場", kind: "moving", x: 1328, y: 398, w: 162, h: 24, moveAxis: "x", moveRange: 32, moveSpeed: 1.25 },
            { id: "z2-p7", label: "歯車踊り場", kind: "solid", x: 1540, y: 408, w: 244, h: 132 },
            { id: "z2-p8", label: "最上段の縁", kind: "solid", x: 1838, y: 398, w: 282, h: 142 },
          ],
          enemies: [
            { id: "z2-e1", label: "跳ねカエル兵", kind: "hopper", x: 548, y: 356, w: 28, h: 30, patrolRange: 64, speed: 68 },
            { id: "z2-e2", label: "木製砲台", kind: "turret", x: 1188, y: 382, w: 32, h: 32, patrolRange: 0, speed: 0, fireIntervalFrames: 132, bulletSpeed: 185 },
            { id: "z2-e3", label: "巡回兵", kind: "walker", x: 1660, y: 376, w: 30, h: 32, patrolRange: 62, speed: 68 },
          ],
          hazards: [
            { id: "z2-h1", label: "棘の歯", kind: "spikes", x: 1052, y: 396, w: 48, h: 18 },
            { id: "z2-h2", label: "棘の歯", kind: "spikes", x: 1608, y: 390, w: 44, h: 18 },
          ],
          collectibles: [
            { id: "z2-c1", label: "切手コイン", kind: "coin", x: 372, y: 290 },
            { id: "z2-c2", label: "切手コイン", kind: "coin", x: 825, y: 286 },
            { id: "z2-c3", label: "星印", kind: "star", x: 1126, y: 304 },
            { id: "z2-c4", label: "回復ハート", kind: "heart", x: 1412, y: 326 },
            { id: "z2-c5", label: "切手コイン", kind: "coin", x: 1920, y: 336 },
          ],
        },
        {
          id: "zenmai-s3",
          name: "第3面 大時計のてっぺん",
          width: 2380,
          height: 540,
          timeLimitSec: 120,
          spawn: { x: 64, y: 390 },
          goal: { x: 2236, y: 292, w: 50, h: 86 },
          platforms: [
            { id: "z3-p1", label: "文字盤の下縁", kind: "solid", x: 0, y: 468, w: 320, h: 72 },
            { id: "z3-p2", label: "短針の足場", kind: "solid", x: 392, y: 432, w: 226, h: 108 },
            { id: "z3-p3", label: "跳ね台", kind: "spring", x: 544, y: 410, w: 54, h: 22, springPower: 770 },
            { id: "z3-p4", label: "長針の桟橋", kind: "oneway", x: 684, y: 356, w: 196, h: 20 },
            { id: "z3-p5", label: "風向き板", kind: "moving", x: 936, y: 378, w: 158, h: 24, moveAxis: "x", moveRange: 38, moveSpeed: 1.35 },
            { id: "z3-p6", label: "中央の鐘座", kind: "solid", x: 1152, y: 400, w: 306, h: 140 },
            { id: "z3-p7", label: "昇降ゴンドラ", kind: "moving", x: 1520, y: 384, w: 150, h: 24, moveAxis: "y", moveRange: 36, moveSpeed: 1.25 },
            { id: "z3-p8", label: "見張り台", kind: "solid", x: 1728, y: 394, w: 254, h: 146 },
            { id: "z3-p9", label: "大鐘のテラス", kind: "solid", x: 2046, y: 378, w: 334, h: 162 },
          ],
          enemies: [
            { id: "z3-e1", label: "巡回兵", kind: "walker", x: 472, y: 400, w: 30, h: 32, patrolRange: 48, speed: 66 },
            { id: "z3-e2", label: "跳ねカエル兵", kind: "hopper", x: 1295, y: 370, w: 28, h: 30, patrolRange: 72, speed: 70 },
            { id: "z3-e3", label: "木製砲台", kind: "turret", x: 1916, y: 362, w: 32, h: 32, patrolRange: 0, speed: 0, fireIntervalFrames: 128, bulletSpeed: 190 },
          ],
          hazards: [
            { id: "z3-h1", label: "棘の歯", kind: "spikes", x: 1205, y: 382, w: 46, h: 18 },
            { id: "z3-h2", label: "棘の歯", kind: "spikes", x: 1790, y: 376, w: 46, h: 18 },
          ],
          collectibles: [
            { id: "z3-c1", label: "切手コイン", kind: "coin", x: 785, y: 308 },
            { id: "z3-c2", label: "切手コイン", kind: "coin", x: 1012, y: 326 },
            { id: "z3-c3", label: "回復ハート", kind: "heart", x: 1368, y: 344 },
            { id: "z3-c4", label: "星印", kind: "star", x: 1592, y: 294 },
            { id: "z3-c5", label: "星印", kind: "star", x: 2145, y: 322 },
          ],
        },
      ],
    },
  };
}

export function createZenmaiVersionHistory(): PresetVersionSeed[] {
  const master = buildZenmaiMasterSpec();

  // v1: 企画初期試作（1面のみの素朴な足場）
  const v1 = cloneSpec(master);
  v1.subtitle = "第1面のみの基本操作試作";
  v1.platformer!.stages = [v1.platformer!.stages[0]!];
  v1.platformer!.stages[0]!.enemies = [];
  v1.platformer!.stages[0]!.hazards = [];
  v1.feel.trailLength = 0;

  // v2: ステージ構築（3面揃ったが微調整前）
  const v2 = cloneSpec(master);
  v2.subtitle = "3面通し配置・初版";
  v2.feel.trailLength = 2;
  v2.platformer!.playerParams.coyoteFrames = 4;

  // v3: 不具合混入版（第1面に飛び越え不能な258pxの大穴＋低いジャンプ力＋速すぎる敵）
  const v3 = cloneSpec(master);
  v3.subtitle = "不具合混入版（大穴と跳躍不足）";
  v3.platformer!.playerParams.jumpVelocity = 370;
  v3.platformer!.playerParams.coyoteFrames = 0;
  v3.platformer!.playerParams.maxHp = 2;
  const s1 = v3.platformer!.stages[0]!;
  const shiftX = 190;
  for (const pl of s1.platforms) {
    if (pl.x >= 450) pl.x += shiftX;
  }
  for (const en of s1.enemies) {
    if (en.x >= 450) en.x += shiftX;
  }
  for (const hz of s1.hazards) {
    if (hz.x >= 450) hz.x += shiftX;
  }
  for (const col of s1.collectibles) {
    if (col.x >= 450) col.x += shiftX;
  }
  s1.goal.x += shiftX;
  s1.width += shiftX;
  s1.enemies[0]!.speed = 155;

  // v4: 差し戻し修正版（テスターの指摘を受けて隙間とジャンプ力を自動修正）
  const v4 = cloneSpec(master);
  v4.subtitle = "差し戻し修正版（隙間と跳躍調整）";
  v4.platformer!.playerParams.jumpVelocity = 555;
  v4.platformer!.playerParams.coyoteFrames = 8;

  // v5: 完成・合格版（手触り・残像・色・音を最終調整）
  const v5 = cloneSpec(master);

  return [
    {
      id: "z-v1",
      label: "v1 企画初期試作",
      stageTag: "企画試作",
      note: "まずは第1面の走り・ジャンプの気持ちよさだけを確認する白箱版。",
      authorId: "planner",
      createdAt: "2026-12-22T09:10:00Z",
      spec: v1,
    },
    {
      id: "z-v2",
      label: "v2 ステージ構築",
      stageTag: "ステージ構築",
      note: "3面すべての足場・動く渡し板・砲台・収集物を配置。",
      authorId: "level",
      createdAt: "2026-12-22T09:28:00Z",
      spec: v2,
    },
    {
      id: "z-v3",
      label: "v3 不具合混入版",
      stageTag: "不具合混入",
      note: "第1面の足場間隔を広げすぎ、ジャンプ力も下げてしまった検証用NG版。テスト結果から差し戻しを実演できます。",
      authorId: "programmer",
      createdAt: "2026-12-22T09:42:00Z",
      spec: v3,
    },
    {
      id: "z-v4",
      label: "v4 差し戻し修正版",
      stageTag: "差し戻し修正",
      note: "犬飼の到達距離検査を受け、隙間を詰めコヨーテタイム8フレーム・跳躍555へ修正。",
      authorId: "tester",
      createdAt: "2026-12-22T09:56:00Z",
      spec: v4,
    },
    {
      id: "z-v5",
      label: "v5 完成・合格版",
      stageTag: "完成版",
      note: "残像・ヒットストップ・効果音バランス・全3面の難度曲線を仕上げて合格押印。",
      authorId: "director",
      createdAt: "2026-12-22T10:12:00Z",
      spec: v5,
    },
  ];
}
