import {
  cloneSpec,
  validateAndClampGameSpec,
  type BotTestReport,
  type EditableEntitySummary,
  type GameSpec,
  type Genre,
} from "@/game-core";
import { buildZenmaiMasterSpec } from "@/presets/platformer-zenmai";
import { buildHoshikuzuMasterSpec } from "@/presets/shooter-hoshikuzu";
import { applyPatchAdjustment, type StructuredPatchAdjustment } from "./patch-applier";
import type { TeamMemberId } from "./team";

export interface ConceptProposal {
  id: string;
  title: string;
  subtitle: string;
  genre: Genre;
  coreLoop: string;
  heroName: string;
  heroQuote: string;
  visualMood: string;
  plannerNote: string;
}

export interface StudioTeamLine {
  memberId: TeamMemberId;
  text: string;
}

export interface AdapterMeta {
  engine: "gemini" | "local";
  model: string;
  fallbackUsed: boolean;
  fallbackReason?: string;
  tokensUsed?: number;
  latencyMs: number;
}

export interface ProposalsResult {
  proposals: ConceptProposal[];
  teamLines: StudioTeamLine[];
  meta: AdapterMeta;
}

export interface BuildSpecResult {
  spec: GameSpec;
  teamLines: StudioTeamLine[];
  meta: AdapterMeta;
}

export interface ImproveResult {
  spec: GameSpec;
  summary: string;
  changedFields: string[];
  teamLines: StudioTeamLine[];
  meta: AdapterMeta;
}

export interface ChatEditResult {
  spec: GameSpec;
  summary: string;
  changedFields: string[];
  teamLines: StudioTeamLine[];
  meta: AdapterMeta;
}

export interface StudioAdapter {
  proposeConcepts(themePrompt: string): Promise<ProposalsResult>;
  buildInitialSpec(themePrompt: string, proposal: ConceptProposal): Promise<BuildSpecResult>;
  improveFailedSpec(spec: GameSpec, report: BotTestReport): Promise<ImproveResult>;
  applyChatInstruction(
    spec: GameSpec,
    instruction: string,
    selectedEntity: EditableEntitySummary | null
  ): Promise<ChatEditResult>;
}

const PALETTE_PRESETS = {
  onsen: {
    bg: "#F4EDE2",
    terrain: "#59483B",
    player: "#2A241E",
    enemy: "#B34B3A",
    accent: "#D98A2B",
    hazard: "#9E2A2B",
    ink: "#231E19",
  },
  nightSea: {
    bg: "#E6ECEF",
    terrain: "#354F59",
    player: "#C83E2B",
    enemy: "#243746",
    accent: "#CC8A2E",
    hazard: "#A62639",
    ink: "#1E262B",
  },
  forest: {
    bg: "#EFF0E4",
    terrain: "#445C42",
    player: "#C45B2C",
    enemy: "#394854",
    accent: "#D4A028",
    hazard: "#9E2A2B",
    ink: "#242A21",
  },
  sunset: {
    bg: "#F6E7D7",
    terrain: "#63463D",
    player: "#1F5C73",
    enemy: "#8F342A",
    accent: "#D97B29",
    hazard: "#A32222",
    ink: "#2B211C",
  },
  bright: {
    bg: "#FBF8F1",
    terrain: "#5E7262",
    player: "#C83E2B",
    enemy: "#31495E",
    accent: "#DF9A26",
    hazard: "#B3302B",
    ink: "#2A241E",
  },
};

function extractMotif(prompt: string): {
  motif: string;
  hero: string;
  preferShooter: boolean;
  palette: GameSpec["palette"];
  moodLabel: string;
} {
  const text = prompt.trim();
  const preferShooter = /シューティング|STG|弾幕|撃|宇宙|空|防衛|砲|船|灯台|星|ロボット|飛行機|魔法弾/.test(text);

  let motif = "路地裏";
  let hero = "コハク";
  let palette = PALETTE_PRESETS.bright;
  let moodLabel = "生成りと朱色のクラフト調";

  if (/猫|ねこ|黒猫|ニャン/.test(text)) {
    hero = "クロ";
  } else if (/狐|きつね|忍/.test(text)) {
    hero = "コハネ";
  } else if (/郵便|手紙|配達/.test(text)) {
    hero = "フミ";
  } else if (/星|宇宙|灯台|夜/.test(text)) {
    hero = "アカリ";
  } else if (/海|船|港|魚|クジラ/.test(text)) {
    hero = "ミナト";
  } else if (/森|葉|木|山/.test(text)) {
    hero = "シズク";
  }

  if (/温泉|湯|旅館|屋根|和|町/.test(text)) {
    motif = "湯けむり屋根";
    palette = PALETTE_PRESETS.onsen;
    moodLabel = "檜と墨・暖簾の橙";
  } else if (/夜|星|海|港|灯台|月/.test(text)) {
    motif = "星港の夜";
    palette = PALETTE_PRESETS.nightSea;
    moodLabel = "藍鉄と灯りの琥珀";
  } else if (/森|山|苔|草原|竹/.test(text)) {
    motif = "木漏れ日の森";
    palette = PALETTE_PRESETS.forest;
    moodLabel = "苔緑と柿色";
  } else if (/夕|茜|砂漠|祭/.test(text)) {
    motif = "茜色の軒先";
    palette = PALETTE_PRESETS.sunset;
    moodLabel = "夕焼け紙と藍鉄";
  }

  return { motif, hero, preferShooter, palette, moodLabel };
}

/**
 * Local offline rule/procedural engine — guarantees 100% functionality
 * even with zero API key, network errors, timeouts, or malformed Gemini outputs.
 */
export class LocalEngineAdapter implements StudioAdapter {
  async proposeConcepts(themePrompt: string): Promise<ProposalsResult> {
    const start = Date.now();
    const { motif, hero, preferShooter, moodLabel } = extractMotif(themePrompt);
    const cleaned = themePrompt.trim().slice(0, 20) || "ひみつの冒険";

    const proposals: ConceptProposal[] = [
      {
        id: "prop-a",
        title: `${motif}の${hero}疾走記`,
        subtitle: `「${cleaned}」を題材にした横スクロール`,
        genre: "platformer",
        coreLoop: "走る→跳ぶ→踏みつけ連続→鐘を鳴らすの30秒ループ。バネ台と動く渡し板で高さを変えて遊ぶ。",
        heroName: hero,
        heroQuote: `よし、${motif}をてっぺんまで駆け上がるぞ！`,
        visualMood: moodLabel,
        plannerNote: preferShooter ? "あえてジャンプアクションで表現した別角度の案。" : "お題の勢いをいちばん素直に活かせる王道案。",
      },
      {
        id: "prop-b",
        title: `${motif}守備隊・弾よけ戦線`,
        subtitle: `「${cleaned}」の見下ろしシューティング`,
        genre: "shooter",
        coreLoop: "弾の隙間を抜けてかすめ得点→強化箱を拾う→大ボスの2形態を撃ち抜く緊張感。",
        heroName: hero,
        heroQuote: `ここは通さない。リズムよく弾を抜けるよ！`,
        visualMood: moodLabel,
        plannerNote: preferShooter ? "お題に一番合う爽快シューティングの本命案。" : "お題を上から見下ろす防衛アクションに変えた意欲案。",
      },
      {
        id: "prop-c",
        title: `からくり${motif}の急ぎ便`,
        subtitle: "少し歯ごたえのある速攻ラン＆ジャンプ",
        genre: "platformer",
        coreLoop: "速い移動と短いコヨーテ時間でリズムよく足場を渡り、星印を集めて高スコアを狙う。",
        heroName: hero,
        heroQuote: "急いでるんだ、一歩も止まらずに行くよ！",
        visualMood: "生成り紙と墨・朱色の版画調",
        plannerNote: "慣れてきた人向けにテンポと達成感を強めた派生案。",
      },
    ];

    if (preferShooter) {
      // Put shooter first when user asks for shooter
      const first = proposals.splice(1, 1)[0]!;
      proposals.unshift(first);
    }

    return {
      proposals,
      teamLines: [
        { memberId: "planner", text: `「${cleaned}」を核に3案書いたよ。まずは1つ選んでね。` },
        { memberId: "director", text: "判断①です。お好みの手触りに近い企画案を選んでください。" },
      ],
      meta: {
        engine: "local",
        model: "local-procedural-v1",
        fallbackUsed: false,
        latencyMs: Date.now() - start,
      },
    };
  }

  async buildInitialSpec(themePrompt: string, proposal: ConceptProposal): Promise<BuildSpecResult> {
    const start = Date.now();
    const { palette } = extractMotif(themePrompt);
    const idSlug = `custom-${Date.now().toString(36)}`;

    let spec: GameSpec;
    if (proposal.genre === "platformer") {
      spec = cloneSpec(buildZenmaiMasterSpec());
      spec.id = idSlug;
      spec.title = proposal.title;
      spec.subtitle = proposal.subtitle;
      spec.pitch = proposal.coreLoop;
      spec.heroName = proposal.heroName;
      spec.heroQuote = proposal.heroQuote;
      spec.palette = palette;
      // If user chose the faster variant (prop-c), tune speed & tempo slightly
      if (proposal.id === "prop-c" && spec.platformer) {
        spec.platformer.playerParams.moveSpeed = 285;
        spec.sound.tempoBpm = 142;
      }
      // Rename stages slightly based on theme
      const tag = themePrompt.trim().slice(0, 8) || "街";
      spec.platformer!.stages[0]!.name = `第1面 ${tag}の入口`;
      spec.platformer!.stages[1]!.name = `第2面 ${tag}のからくり道`;
      spec.platformer!.stages[2]!.name = `第3面 ${tag}のてっぺん`;
    } else {
      spec = cloneSpec(buildHoshikuzuMasterSpec());
      spec.id = idSlug;
      spec.title = proposal.title;
      spec.subtitle = proposal.subtitle;
      spec.pitch = proposal.coreLoop;
      spec.heroName = proposal.heroName;
      spec.heroQuote = proposal.heroQuote;
      spec.palette = palette;
      const tag = themePrompt.trim().slice(0, 8) || "空";
      spec.shooter!.boss.name = `大主・${tag}の護り神`;
    }

    return {
      spec: validateAndClampGameSpec(spec),
      teamLines: [
        { memberId: "programmer", text: `${proposal.genre === "platformer" ? "3面構成アクション" : "4波＋ボスSTG"}の定義データを組んだよ。` },
        { memberId: "level", text: "最初は掴みやすく、後半は少しずつ手応えが上がる配置にしたよ。" },
        { memberId: "artsound", text: `${proposal.visualMood}の7色見本と効果音レシピを揃えた。` },
      ],
      meta: {
        engine: "local",
        model: "local-procedural-v1",
        fallbackUsed: false,
        latencyMs: Date.now() - start,
      },
    };
  }

  async improveFailedSpec(spec: GameSpec, report: BotTestReport): Promise<ImproveResult> {
    const start = Date.now();
    const patch: StructuredPatchAdjustment = { summary: "ボット計測結果から自動バランス調整" };
    const notes: string[] = [];

    if (spec.genre === "platformer" && spec.platformer) {
      patch.platformerParamsDelta = {};
      if (report.reachabilityIssues.length > 0 || report.tacticalClearRate < spec.passCriteria.minClearRate) {
        const currentJump = spec.platformer.playerParams.jumpVelocity;
        const targetJump = Math.max(575, Math.round(currentJump * 1.15));
        patch.platformerParamsDelta.jumpVelocityMul = targetJump / Math.max(1, currentJump);
        patch.platformerParamsDelta.coyoteFramesAdd = Math.max(0, 9 - spec.platformer.playerParams.coyoteFrames);
        patch.platformerParamsDelta.maxGapCapPx = 90;
        const enemyDeaths = report.deathPoints.filter((d) => !["落下", "進行不能(詰み)", "時間切れ"].includes(d.cause)).length;
        if (enemyDeaths >= 2) {
          patch.platformerParamsDelta.enemySpeedMul = 0.85;
        }
        patch.platformerParamsDelta.maxHpAdd = Math.max(1, 4 - spec.platformer.playerParams.maxHp);
        notes.push("足場の隙間を90px以内に詰め、ジャンプ力575・コヨーテ9F・最大HPを補強しました");
      }
      if (report.idleWinDetected) {
        // Add a modest hazard/enemy speed bump if idle win occurred
        patch.platformerParamsDelta.enemySpeedMul = 1.25;
        notes.push("放置勝ちを防ぐため敵の巡回速度を上げました");
      }
    } else if (spec.genre === "shooter" && spec.shooter) {
      patch.shooterParamsDelta = {};
      if (report.tacticalClearRate < spec.passCriteria.minClearRate) {
        patch.shooterParamsDelta.enemyFireIntervalMul = 2.4;
        patch.shooterParamsDelta.enemyBulletSpeedMul = 0.58;
        patch.shooterParamsDelta.fireIntervalMul = 0.58;
        patch.shooterParamsDelta.bulletDamageMul = 1.45;
        patch.shooterParamsDelta.maxHpAdd = 3;
        patch.shooterParamsDelta.bossHpMul = 0.88;
        notes.push("敵弾の間隔を広げ弾速を抑え、自機の連射・威力・HPを補強しました");
      }
      if (report.idleWinDetected) {
        patch.shooterParamsDelta.enemyFireIntervalMul = 0.8;
        patch.shooterParamsDelta.bossHpMul = 1.25;
        notes.push("放置勝ちを防ぐため敵弾間隔を詰めボスHPを増やしました");
      }
    }

    const { spec: fixed, changedFields } = applyPatchAdjustment(spec, patch);
    const summary = notes.length > 0 ? notes.join("。") : "微小な手触り調整を適用しました。";

    return {
      spec: fixed,
      summary,
      changedFields,
      teamLines: [
        { memberId: "tester", text: `クリア率 ${Math.round(report.tacticalClearRate * 100)}% の原因を洗い出した。瀬戸、修正を頼む。` },
        { memberId: "programmer", text: `了解。${changedFields.slice(0, 4).join("・")} を直して再テストに回すよ。` },
      ],
      meta: {
        engine: "local",
        model: "local-balancer-v1",
        fallbackUsed: false,
        latencyMs: Date.now() - start,
      },
    };
  }

  async applyChatInstruction(
    spec: GameSpec,
    instruction: string,
    selectedEntity: EditableEntitySummary | null
  ): Promise<ChatEditResult> {
    const start = Date.now();
    const t = instruction.trim();
    const patch: StructuredPatchAdjustment = { summary: `指示「${t.slice(0, 24)}」を反映` };
    const summaryParts: string[] = [];

    // Palette / mood parsing
    if (/明る|爽やか|昼|ポップ/.test(t)) {
      patch.paletteUpdate = PALETTE_PRESETS.bright;
      summaryParts.push("配色を明るい昼調に変更");
    } else if (/夜|暗|静か|海/.test(t)) {
      patch.paletteUpdate = PALETTE_PRESETS.nightSea;
      summaryParts.push("配色を夜の藍鉄調に変更");
    } else if (/夕|暖|秋|温泉|オレンジ/.test(t)) {
      patch.paletteUpdate = PALETTE_PRESETS.sunset;
      summaryParts.push("配色を暖色の夕暮れ調に変更");
    } else if (/森|緑|自然|苔/.test(t)) {
      patch.paletteUpdate = PALETTE_PRESETS.forest;
      summaryParts.push("配色を森と苔緑調に変更");
    }

    // Feel & sound parsing
    if (/揺れ.{0,3}(強|大き|増)/.test(t) || /迫力/.test(t)) {
      patch.feelUpdate = { screenShake: 1.25, hitStopFrames: 6 };
      summaryParts.push("画面揺れとヒットストップを強化");
    } else if (/揺れ.{0,3}(弱|抑|少|な)/.test(t) || /酔わな/.test(t)) {
      patch.feelUpdate = { screenShake: 0.25, hitStopFrames: 2 };
      summaryParts.push("画面揺れを控えめに調整");
    }
    if (/テンポ.{0,2}速|BGM.{0,2}速|盛り上/.test(t)) {
      patch.soundUpdate = { tempoBpm: Math.min(176, spec.sound.tempoBpm + 18) };
      summaryParts.push("BGMテンポを速く調整");
    } else if (/テンポ.{0,2}遅|落ち着/.test(t)) {
      patch.soundUpdate = { tempoBpm: Math.max(76, spec.sound.tempoBpm - 18) };
      summaryParts.push("BGMテンポをゆったり調整");
    }

    // Scoped entity patch when user has an object selected
    if (selectedEntity) {
      const ep: NonNullable<StructuredPatchAdjustment["entityPatch"]> = {};
      if (/右/.test(t)) { ep.x = selectedEntity.x + 48; summaryParts.push(`${selectedEntity.label}を右へ移動`); }
      if (/左/.test(t)) { ep.x = selectedEntity.x - 48; summaryParts.push(`${selectedEntity.label}を左へ移動`); }
      if (/上|高/.test(t) && selectedEntity.kind !== "boss") { ep.y = selectedEntity.y - 32; summaryParts.push(`${selectedEntity.label}を上へ移動`); }
      if (/下|低/.test(t)) { ep.y = selectedEntity.y + 32; summaryParts.push(`${selectedEntity.label}を下へ移動`); }
      if (/広|大き|長/.test(t) && selectedEntity.w) { ep.w = selectedEntity.w + 48; summaryParts.push(`${selectedEntity.label}の幅を拡大`); }
      if (/狭|小さ|短/.test(t) && selectedEntity.w) { ep.w = Math.max(40, selectedEntity.w - 36); summaryParts.push(`${selectedEntity.label}の幅を縮小`); }
      if (/速/.test(t) && selectedEntity.speed !== undefined) { ep.speed = selectedEntity.speed + 24; summaryParts.push(`${selectedEntity.label}を速く`); }
      if (/遅|優し/.test(t) && selectedEntity.speed !== undefined) { ep.speed = Math.max(20, selectedEntity.speed - 20); summaryParts.push(`${selectedEntity.label}を遅く`); }
      if (Object.keys(ep).length > 0) patch.entityPatch = ep;
    }

    // Global gameplay parameter parsing
    if (spec.genre === "platformer") {
      const d: NonNullable<StructuredPatchAdjustment["platformerParamsDelta"]> = {};
      if (/ジャンプ.{0,4}高|跳.{0,4}高|高く/.test(t)) { d.jumpVelocityMul = 1.16; summaryParts.push("ジャンプ力を16%アップ"); }
      if (/ジャンプ.{0,4}低|跳.{0,4}低|低く/.test(t)) { d.jumpVelocityMul = 0.88; summaryParts.push("ジャンプ力を12%ダウン"); }
      if (/速く|スピード.{0,3}上/.test(t) && !selectedEntity) { d.moveSpeedMul = 1.18; summaryParts.push("移動速度を18%アップ"); }
      if (/遅く|ゆっくり/.test(t) && !selectedEntity) { d.moveSpeedMul = 0.84; summaryParts.push("移動速度を16%ダウン"); }
      if (/優し|簡単|クリア|ゆる|甘/.test(t)) {
        d.coyoteFramesAdd = 3;
        d.maxHpAdd = 1;
        d.enemySpeedMul = 0.82;
        d.jumpVelocityMul = (d.jumpVelocityMul ?? 1) * 1.08;
        summaryParts.push("全体をやわらかめ（HP+1・敵遅め・跳躍やや増）に調整");
      }
      if (/難し|歯ごたえ|硬派|スリル|鬼/.test(t)) {
        d.enemySpeedMul = 1.24;
        d.maxHpAdd = -1;
        summaryParts.push("敵を速めにしてHPを-1（手応えアップ）");
      }
      if (Object.keys(d).length > 0) patch.platformerParamsDelta = d;
    } else {
      const d: NonNullable<StructuredPatchAdjustment["shooterParamsDelta"]> = {};
      if (/連射|弾.{0,3}速|強|爽快/.test(t)) { d.fireIntervalMul = 0.78; d.bulletDamageMul = 1.2; summaryParts.push("自機の連射・威力を強化"); }
      if (/優し|簡単|弾.{0,3}少|避けやす|遅/.test(t)) {
        d.enemyFireIntervalMul = 1.3;
        d.enemyBulletSpeedMul = 0.84;
        d.maxHpAdd = 1;
        summaryParts.push("敵弾を減らして遅くし、HP+1");
      }
      if (/難し|弾幕|激し|スリル/.test(t)) {
        d.enemyFireIntervalMul = 0.78;
        d.enemyBulletSpeedMul = 1.18;
        d.bossHpMul = 1.2;
        summaryParts.push("敵弾密度とボスHPを強化");
      }
      if (/速く|スピード/.test(t)) { d.moveSpeedMul = 1.16; summaryParts.push("自機スピードを16%アップ"); }
      if (Object.keys(d).length > 0) patch.shooterParamsDelta = d;
    }

    // Friendly default nudge if wording wasn't matched directly
    if (summaryParts.length === 0) {
      if (spec.genre === "platformer") {
        patch.feelUpdate = { trailLength: Math.min(10, spec.feel.trailLength + 2) };
        patch.platformerParamsDelta = { coyoteFramesAdd: 2 };
      } else {
        patch.feelUpdate = { trailLength: Math.min(10, spec.feel.trailLength + 2) };
        patch.shooterParamsDelta = { moveSpeedMul: 1.06 };
      }
      summaryParts.push("残像と操作レスポンスを少し気持ちよく微調整");
    }

    const { spec: nextSpec, changedFields } = applyPatchAdjustment(
      spec,
      patch,
      selectedEntity?.id ?? null
    );
    const summary = summaryParts.join("・");

    return {
      spec: nextSpec,
      summary,
      changedFields,
      teamLines: [
        { memberId: "programmer", text: `指示を反映したよ：${summary}。` },
        { memberId: "tester", text: "さっそくボットを再実行して、数値が良くなったか比べておく。" },
      ],
      meta: {
        engine: "local",
        model: "local-parser-v1",
        fallbackUsed: false,
        latencyMs: Date.now() - start,
      },
    };
  }
}
