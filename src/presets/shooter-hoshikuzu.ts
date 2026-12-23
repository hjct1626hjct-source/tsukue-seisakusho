import { cloneSpec, type GameSpec } from "@/game-core";
import type { PresetVersionSeed } from "./platformer-zenmai";

/**
 * 看板ゲーム2: 『星屑灯台の夜警団』
 * 見下ろし型シューティング（4ウェーブ＋2段階ボス戦：大彗星クラゲ・ネビュラ）
 */
export function buildHoshikuzuMasterSpec(): GameSpec {
  return {
    schemaVersion: 1,
    id: "hoshikuzu-lighthouse",
    title: "星屑灯台の夜警団",
    subtitle: "弾をかいくぐり大彗星ボスを撃つ見下ろしSTG",
    genre: "shooter",
    pitch: "8方向移動と無敵ダッシュで弾幕をかすめてスコアを稼ぎ、強化アイテムを拾って4ウェーブと2段階ボスの大彗星を撃破する爽快シューティング。",
    heroName: "アカリ",
    heroQuote: "灯台の光は守ってみせるよ。弾の間、抜けるね！",
    palette: {
      bg: "#EFE7D8",
      terrain: "#3E545B",
      player: "#1F5C73",
      enemy: "#9E4638",
      accent: "#D98A2B",
      hazard: "#C83E2B",
      ink: "#23201C",
    },
    feel: {
      screenShake: 0.72,
      hitStopFrames: 3,
      trailLength: 6,
      particleDensity: 1.05,
    },
    sound: {
      tempoBpm: 138,
      waveType: "square",
      sfxVolume: 0.55,
      bgmVolume: 0.28,
      scale: "yo",
    },
    passCriteria: {
      minClearRate: 0.5,
      maxStuckRate: 0.2,
      forbidIdleWin: true,
      maxRuntimeErrors: 0,
    },
    shooter: {
      arenaWidth: 640,
      arenaHeight: 540,
      playerParams: {
        moveSpeed: 265,
        fireIntervalFrames: 7,
        bulletSpeed: 600,
        bulletDamage: 14,
        maxHp: 6,
        dashCooldownFrames: 56,
        hitboxRadius: 8,
      },
      obstacles: [
        { id: "hk-obs1", label: "西の灯台ブイ", x: 132, y: 274, w: 40, h: 40 },
        { id: "hk-obs2", label: "東の灯台ブイ", x: 468, y: 274, w: 40, h: 40 },
      ],
      waves: [
        {
          id: "hk-w1",
          name: "第1波 斥候ホタル群",
          spawns: [
            { id: "w1-e1", label: "斥候ホタルA", kind: "orbiter", x: 160, y: 98, hp: 32, speed: 60, bulletPattern: "aimed", fireIntervalFrames: 98, bulletSpeed: 155 },
            { id: "w1-e2", label: "斥候ホタルB", kind: "orbiter", x: 320, y: 84, hp: 36, speed: 62, bulletPattern: "aimed", fireIntervalFrames: 92, bulletSpeed: 155, dropPowerUp: "spread" },
            { id: "w1-e3", label: "斥候ホタルC", kind: "orbiter", x: 480, y: 98, hp: 32, speed: 60, bulletPattern: "aimed", fireIntervalFrames: 98, bulletSpeed: 155 },
          ],
        },
        {
          id: "hk-w2",
          name: "第2波 旋回星と狙撃手",
          spawns: [
            { id: "w2-e1", label: "追い星A", kind: "chaser", x: 140, y: 90, hp: 34, speed: 68, bulletPattern: "aimed", fireIntervalFrames: 96, bulletSpeed: 162 },
            { id: "w2-e2", label: "狙撃灯台守", kind: "sniper", x: 320, y: 112, hp: 46, speed: 58, bulletPattern: "spread3", fireIntervalFrames: 102, bulletSpeed: 168, dropPowerUp: "rapid" },
            { id: "w2-e3", label: "追い星B", kind: "chaser", x: 500, y: 90, hp: 34, speed: 68, bulletPattern: "aimed", fireIntervalFrames: 96, bulletSpeed: 162 },
          ],
        },
        {
          id: "hk-w3",
          name: "第3波 渦巻き機雷と分裂群",
          spawns: [
            { id: "w3-e1", label: "渦巻きクラゲ", kind: "spiral", x: 205, y: 115, hp: 56, speed: 50, bulletPattern: "spiral", fireIntervalFrames: 92, bulletSpeed: 148, dropPowerUp: "shield" },
            { id: "w3-e2", label: "分裂星屑", kind: "splitter", x: 435, y: 110, hp: 52, speed: 54, bulletPattern: "aimed", fireIntervalFrames: 98, bulletSpeed: 158, dropPowerUp: "heal" },
            { id: "w3-e3", label: "旋回ホタル", kind: "orbiter", x: 320, y: 78, hp: 38, speed: 64, bulletPattern: "aimed", fireIntervalFrames: 95, bulletSpeed: 160 },
          ],
        },
        {
          id: "hk-w4",
          name: "第4波 灯台防衛総力戦",
          spawns: [
            { id: "w4-e1", label: "狙撃手A", kind: "sniper", x: 145, y: 96, hp: 46, speed: 64, bulletPattern: "spread3", fireIntervalFrames: 96, bulletSpeed: 162 },
            { id: "w4-e2", label: "渦巻き親機", kind: "spiral", x: 320, y: 112, hp: 62, speed: 50, bulletPattern: "ring8", fireIntervalFrames: 112, bulletSpeed: 145, dropPowerUp: "spread" },
            { id: "w4-e3", label: "狙撃手B", kind: "sniper", x: 495, y: 96, hp: 46, speed: 64, bulletPattern: "spread3", fireIntervalFrames: 96, bulletSpeed: 162, dropPowerUp: "heal" },
          ],
        },
      ],
      boss: {
        id: "hk-boss",
        name: "大彗星クラゲ・ネビュラ",
        x: 320,
        y: 118,
        hp: 420,
        speed: 78,
        phase1Pattern: "spread3",
        phase2Pattern: "ring8",
        fireIntervalFrames: 64,
        bulletSpeed: 155,
      },
    },
  };
}

export function createHoshikuzuVersionHistory(): PresetVersionSeed[] {
  const master = buildHoshikuzuMasterSpec();

  const v1 = cloneSpec(master);
  v1.subtitle = "2ウェーブのみの基本射撃試作";
  v1.shooter!.waves = v1.shooter!.waves.slice(0, 2);
  v1.shooter!.boss.hp = 200;
  v1.feel.trailLength = 0;

  const v2 = cloneSpec(master);
  v2.subtitle = "全4ウェーブ・ボス初版";
  v2.shooter!.boss.fireIntervalFrames = 46;

  // v3: 不具合混入版（過剰弾幕・高速弾・自機火力低下でテスト不合格）
  const v3 = cloneSpec(master);
  v3.subtitle = "不具合混入版（弾幕過密・火力不足）";
  v3.shooter!.playerParams.maxHp = 2;
  v3.shooter!.playerParams.fireIntervalFrames = 17;
  v3.shooter!.playerParams.bulletDamage = 8;
  for (const w of v3.shooter!.waves) {
    for (const s of w.spawns) {
      s.fireIntervalFrames = 20;
      s.bulletSpeed = 300;
    }
  }
  v3.shooter!.boss.fireIntervalFrames = 18;
  v3.shooter!.boss.bulletSpeed = 310;

  const v4 = cloneSpec(master);
  v4.subtitle = "差し戻し修正版（弾間隔・威力調整）";
  v4.shooter!.playerParams.maxHp = 5;
  v4.shooter!.playerParams.bulletDamage = 13;

  const v5 = cloneSpec(master);

  return [
    {
      id: "h-v1",
      label: "v1 企画初期試作",
      stageTag: "企画試作",
      note: "自機移動・ショット・ダッシュ・ブイ遮蔽の最小セットを試作。",
      authorId: "planner",
      createdAt: "2026-12-22T09:15:00Z",
      spec: v1,
    },
    {
      id: "h-v2",
      label: "v2 ウェーブ＆ボス構築",
      stageTag: "ステージ構築",
      note: "4ウェーブ構成と2段階ボス『大彗星クラゲ・ネビュラ』を実装。",
      authorId: "level",
      createdAt: "2026-12-22T09:32:00Z",
      spec: v2,
    },
    {
      id: "h-v3",
      label: "v3 不具合混入版",
      stageTag: "不具合混入",
      note: "敵弾の間隔を詰めすぎ弾速も上げたNG版。犬飼テスターの実測から自動修正を実演できます。",
      authorId: "programmer",
      createdAt: "2026-12-22T09:48:00Z",
      spec: v3,
    },
    {
      id: "h-v4",
      label: "v4 差し戻し修正版",
      stageTag: "差し戻し修正",
      note: "弾間隔を緩め、自機の連射・威力・回復ドロップを調整して突破率を回復。",
      authorId: "tester",
      createdAt: "2026-12-22T10:02:00Z",
      spec: v4,
    },
    {
      id: "h-v5",
      label: "v5 完成・合格版",
      stageTag: "完成版",
      note: "かすめボーナス・第2形態演出・残像・音階バランスを仕上げて合格押印。",
      authorId: "director",
      createdAt: "2026-12-22T10:20:00Z",
      spec: v5,
    },
  ];
}
