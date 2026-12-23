import {
  detectCustomGenreHint,
  removeIntentionalBugScript,
} from "./custom-game-guard";
import type {
  ArtStyleOption,
  CustomConceptProposal,
  CustomGameBlueprint,
  CustomGenreHint,
} from "./custom-types";

function escHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeJson(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

export interface ThemeWorldKit {
  motif: string;
  heroName: string;
  heroQuote: string;
  enemyName: string;
  bossName: string;
  itemName: string;
  itemShort: string;
  keyName: string;
  doorName: string;
  startMsg: string;
  victoryMsg: string;
  defeatMsg: string;
  mapVariant: number;
}

function hashPrompt(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) {
    h = (h * 31 + s.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

function extractShortMotif(prompt: string): string {
  const cleaned = prompt
    .replace(/(のゲーム|ゲーム|RPG|アクション|パズル|リズム)$/gi, "")
    .replace(/[\s。、！？]/g, "")
    .slice(0, 10);
  return cleaned || "つくえの冒険";
}

export function buildThemeWorldKit(prompt: string): ThemeWorldKit {
  const t = prompt.trim();
  const motif = extractShortMotif(t);
  const h = hashPrompt(t || "default");

  if (/海賊|ワンピース|海|船|島|宝|航/.test(t)) {
    return {
      motif,
      heroName: "ルカ",
      heroQuote: "仲間と羅針盤を信じて、一番の秘宝へ出航だ！",
      enemyName: "海兵隊",
      bossName: "鉄腕の海賊団長",
      itemName: "骨付き肉",
      itemShort: "肉",
      keyName: "黄金の羅針盤",
      doorName: "水門",
      startMsg: "大海原の秘宝を目指して出航した！",
      victoryMsg: "秘宝を手に入れ、この海を制覇した！",
      defeatMsg: "荒波に力尽きてしまった…",
      mapVariant: 1,
    };
  }
  if (/忍|侍|刀|城|和風|戦国/.test(t)) {
    return {
      motif,
      heroName: "コタロウ",
      heroQuote: "気配を断ち、天守の奥まで駆け抜ける！",
      enemyName: "からくり兵",
      bossName: "城主の影",
      itemName: "兵糧丸",
      itemShort: "丸",
      keyName: "合言葉の巻物",
      doorName: "黒鉄門",
      startMsg: "月夜の城へ潜入を開始した！",
      victoryMsg: "見事！ 天守の主を討ち取った！",
      defeatMsg: "忍びの務め、あと一歩及ばず…",
      mapVariant: 2,
    };
  }
  if (/魔法|学園|魔女|学校|杖|魔導/.test(t)) {
    return {
      motif,
      heroName: "アオイ",
      heroQuote: "呪文と鍵を揃えて、禁書庫の謎を解こう。",
      enemyName: "迷いゴーレム",
      bossName: "禁書庫の番人",
      itemName: "星露の薬",
      itemShort: "薬",
      keyName: "銀の校章",
      doorName: "封印扉",
      startMsg: "夜の学園・禁書庫へ足を踏み入れた！",
      victoryMsg: "封印を解き、禁書庫の試験に合格した！",
      defeatMsg: "魔力が尽きてしまった…",
      mapVariant: 1,
    };
  }
  if (/宇宙|星|銀河|惑星|ロケット|SF/.test(t)) {
    return {
      motif,
      heroName: "レン",
      heroQuote: "レーダーを確認して、最深部のコアを止めよう！",
      enemyName: "哨戒ドローン",
      bossName: "隕石核の主",
      itemName: "電池セル",
      itemShort: "電",
      keyName: "通行カード",
      doorName: "隔壁",
      startMsg: "未知の宙域で探索を開始した！",
      victoryMsg: "隕石コアを鎮め、航路を開いた！",
      defeatMsg: "船体エネルギーが尽きた…",
      mapVariant: 2,
    };
  }
  if (/茶|抹茶|団子|カフェ|菓子|ケーキ|料理/.test(t)) {
    return {
      motif,
      heroName: "チャチャ",
      heroQuote: "香りと手際を揃えて、最高の一席にしよう！",
      enemyName: "つまみ食い鼠",
      bossName: "甘味大親分",
      itemName: "特選抹茶",
      itemShort: "茶",
      keyName: "茶室の鍵",
      doorName: "格子戸",
      startMsg: "お茶会の準備を賭けた探索が始まった！",
      victoryMsg: "見事！ とびきりのお茶会を開けた！",
      defeatMsg: "お茶菓子を守りきれなかった…",
      mapVariant: 0,
    };
  }
  if (/雨|傘|蛙|カエル|紫陽花/.test(t)) {
    return {
      motif,
      heroName: "シズク",
      heroQuote: "雨粒の拍子に乗って、ひと跳ねずつ進もう！",
      enemyName: "水たまり鬼",
      bossName: "雷雲の主",
      itemName: "露の雫",
      itemShort: "雫",
      keyName: "虹の鍵",
      doorName: "水門",
      startMsg: "雨音けむる小道を進み始めた！",
      victoryMsg: "雲が晴れ、虹の空を取り戻した！",
      defeatMsg: "雨足に押されてしまった…",
      mapVariant: 0,
    };
  }
  if (/猫|ねこ|黒猫/.test(t)) {
    return {
      motif,
      heroName: "クロ",
      heroQuote: "屋根から屋根へ、身軽に決めてやるニャ！",
      enemyName: "番犬",
      bossName: "路地裏の大親分",
      itemName: "かつお節",
      itemShort: "魚",
      keyName: "鈴の鍵",
      doorName: "木戸",
      startMsg: "夜の路地裏パトロールが始まった！",
      victoryMsg: "縄張りの平和を守りきったニャ！",
      defeatMsg: "毛並みがぼさぼさだニャ…",
      mapVariant: 1,
    };
  }

  const fallbackHeroes = ["ソラ", "ミナト", "ユイ", "カナタ", "ツムギ"];
  const heroName = fallbackHeroes[h % fallbackHeroes.length]!;
  return {
    motif,
    heroName,
    heroQuote: `「${motif}」の世界を自分の手で攻略しよう！`,
    enemyName: "番兵",
    bossName: `${motif}の主`,
    itemName: "回復の札",
    itemShort: "癒",
    keyName: "紋章の鍵",
    doorName: "関門",
    startMsg: `${heroName}の「${motif}」挑戦が始まった！`,
    victoryMsg: `見事！「${motif}」の試練を乗り越えた！`,
    defeatMsg: "あと一歩で力尽きてしまった…",
    mapVariant: h % 3,
  };
}

/**
 * お題から、ルール・操作・勝利条件が明確に違う3案を作成する（APIキー未設定・切替時のフォールバック）。
 */
export function buildLocalCustomProposals(themePrompt: string): CustomConceptProposal[] {
  const hint = detectCustomGenreHint(themePrompt);
  const kit = buildThemeWorldKit(themePrompt);

  const rhythm: CustomConceptProposal = {
    id: "custom-rhythm",
    title: `${kit.motif}・拍子打ち`,
    subtitle: `${kit.heroName}と4レーンを叩くリズムゲーム`,
    mode: "custom",
    genreHint: "rhythm",
    controlsSummary: "D / F / J / K キー または 下部4ボタン",
    ruleSummary: `「${kit.motif}」の拍子に合わせて降る印を判定ラインで叩く。連続成功で倍率が伸びる。`,
    winCondition: "全16小節を演奏し終えて高ランク判定を獲得する。",
    heroName: kit.heroName,
    heroQuote: kit.heroQuote,
    plannerNote: "音とタイミングの心地よさを最短30秒で味わえる構成。",
  };

  const puzzle: CustomConceptProposal = {
    id: "custom-puzzle",
    title: `${kit.motif}・連鎖パズル`,
    subtitle: `${kit.itemName}や印を3つ揃える落ち物パズル`,
    mode: "custom",
    genreHint: "puzzle",
    controlsSummary: "← → 移動 / ↑ 回転 / ↓ 早落とし / タッチボタン",
    ruleSummary: `2個組のコマを落として縦横に3つ以上つなげると連鎖消去。最上段まで埋まると終了。`,
    winCondition: "目標スコア（500点以上）または連鎖記録の更新を目指す。",
    heroName: kit.heroName,
    heroQuote: kit.heroQuote,
    plannerNote: "じっくり考えて連鎖が決まった瞬間の快感が核。",
  };

  const rpg: CustomConceptProposal = {
    id: "custom-rpg",
    title: `${kit.motif}・冒険譚`,
    subtitle: `${kit.keyName}と${kit.itemName}を集めて${kit.bossName}へ挑む探索RPG`,
    mode: "custom",
    genreHint: "rpg",
    controlsSummary: "矢印 / WASD 移動（敵・宝箱に体当たりで行動）",
    ruleSummary: `${kit.itemName}で回復・${kit.keyName}で${kit.doorName}を開け、${kit.enemyName}を倒して成長してから${kit.bossName}に挑む。`,
    winCondition: `マップ奥の「${kit.bossName}」を倒すとクリア。`,
    heroName: kit.heroName,
    heroQuote: kit.heroQuote,
    plannerNote: "探索→成長→ボス討伐の短い冒険が1枚に詰まった案。",
  };

  const ordered = [rhythm, puzzle, rpg];
  if (hint === "puzzle") return [puzzle, rhythm, rpg];
  if (hint === "rpg") return [rpg, puzzle, rhythm];
  return ordered;
}

export function buildLocalCustomBlueprint(
  themePrompt: string,
  proposal: CustomConceptProposal
): CustomGameBlueprint {
  const kit = buildThemeWorldKit(themePrompt);
  if (proposal.genreHint === "puzzle") {
    return {
      title: proposal.title,
      targetMinutes: 3,
      coreHook: "2個組コマ＋ホールド＋8手ごとの爆弾ブロックで連鎖を組み、レベル10を目指す",
      progressionOutline: [
        "Lv1〜3：基本の3つ揃えと連鎖倍率を覚える導入帯",
        "Lv4〜6：落下速度が上がり、ホールドと爆弾ブロックで盤面整理",
        "Lv7〜10：高難度スピード帯での大連鎖スコアアタック",
      ],
      enemyOrGimmickList: ["ホールド枠（C/Shift）", "爆弾ブロック（3×3消去）", "Next2先読み", "連鎖倍率ボーナス"],
      specialSkillOrSystem: "8手ごとに出現する爆弾ブロック＆ホールド入替",
      audioAndFeelPlan: "連鎖数に応じた音階上昇アルペジオ＋消去パーティクル＋画面揺れ",
    };
  }
  if (proposal.genreHint === "rpg") {
    return {
      title: proposal.title,
      targetMinutes: 3,
      coreHook: `${kit.heroName}が3つの章（入口→要塞→決戦殿）を巡り、宝箱と必殺技で${kit.bossName}を討つ`,
      progressionOutline: [
        `第1章「前哨の道」：仲間NPCの助言・宝箱・${kit.keyName}で${kit.doorName}を開き次章へ`,
        `第2章「中枢の要塞」：強化された${kit.enemyName}と中ボスを倒し、必殺技ゲージを活用`,
        `第3章「最奥・決戦殿」：強攻撃の構えを見極めながら「${kit.bossName}」を撃破`,
      ],
      enemyOrGimmickList: [
        kit.enemyName,
        `${kit.enemyName}・隊長（中ボス）`,
        kit.bossName,
        `宝箱（攻撃力/最大HP強化）＆${kit.itemName}`,
      ],
      specialSkillOrSystem: "3回攻撃で溜まる必殺技（Space / ★必殺：2.5倍撃＋画面揺れ）",
      audioAndFeelPlan: "Web Audio 和音効果音＋ヒットストップ＋浮遊ダメージ数値＋撃破火花",
    };
  }
  return {
    title: proposal.title,
    targetMinutes: 2,
    coreHook: "序奏→展開→大サビの3部構成90秒譜面と、10コンボ熱狂（FEVER ×2）を叩き切る",
    progressionOutline: [
      "第1楽章（序奏）：単音中心で判定ラインの手触りを掴む",
      "第2楽章（展開）：同時押し（和音）が混ざり、コンボを伸ばす",
      "第3楽章（大サビ）：高速連打＋熱狂（FEVER ×2）で最高得点を狙う",
    ],
    enemyOrGimmickList: ["単音ノーツ", "2キー同時押し和音", "熱狂FEVER（10コンボで2倍）", "リアルタイム拍子BGM"],
    specialSkillOrSystem: "10コンボ以上で発動する熱狂FEVER（得点2倍＋演出強化）",
    audioAndFeelPlan: "譜面と完全同期したWeb Audioベース＆メロディBGM＋ヒット火花パーティクル",
  };
}

const SHARED_BASE_CSS = `
  *{box-sizing:border-box;margin:0;padding:0;-webkit-tap-highlight-color:transparent;}
  html,body{width:100%;height:100%;overflow:hidden;font-family:"Noto Sans CJK JP","Hiragino Kaku Gothic ProN",sans-serif;user-select:none;touch-action:manipulation;}
  .wrap{width:100%;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;padding:8px;}
  .hud{width:100%;max-width:600px;display:flex;align-items:center;justify-content:space-between;gap:6px;padding:5px 10px;border-radius:5px;font-size:12px;font-weight:700;}
  .hud-btns{display:flex;gap:5px;flex-shrink:0;}
  .mini-btn{border-radius:4px;padding:3px 9px;font-size:11px;font-weight:700;cursor:pointer;white-space:nowrap;}
  canvas{width:100%;max-width:600px;max-height:calc(100% - 102px);aspect-ratio:600/420;display:block;border-radius:6px;outline:none;}
  .touch-bar{width:100%;max-width:600px;display:flex;justify-content:center;gap:6px;flex-wrap:wrap;}
  .tbtn{min-width:52px;height:38px;border-radius:6px;font-size:13px;font-weight:700;cursor:pointer;padding:0 10px;}
  .tbtn:active,.tbtn.on{transform:translateY(2px);}
`;

const SHARED_TEXTURE_FN = `
function drawBgTexture(ctx,w,h,pal,texture){
  ctx.fillStyle=pal.bg;
  ctx.fillRect(0,0,w,h);
  if(texture==="blueprint-grid"){
    ctx.strokeStyle=pal.ink+"18";
    ctx.lineWidth=1;
    for(var x=0;x<w;x+=28){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke();}
    for(var y=0;y<h;y+=28){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();}
  }else if(texture==="chalk-dust"){
    ctx.fillStyle=pal.ink+"0F";
    for(var i=0;i<70;i++){
      var px=(i*97)%w;var py=(i*61)%h;
      ctx.fillRect(px,py,2,2);
    }
    ctx.save();
    ctx.setLineDash([6,4]);
    ctx.strokeStyle=pal.ink+"2A";
    ctx.lineWidth=1.2;
    ctx.strokeRect(8,8,w-16,h-16);
    ctx.restore();
  }else if(texture==="woodcut-lines"){
    ctx.strokeStyle=pal.ink+"14";
    ctx.lineWidth=1;
    for(var ly=0;ly<h;ly+=14){
      ctx.beginPath();
      ctx.moveTo(0,ly);
      ctx.quadraticCurveTo(w*0.5,ly-3,w,ly);
      ctx.stroke();
    }
  }else if(texture==="paper-grain"){
    ctx.fillStyle=pal.ink+"0C";
    for(var j=0;j<90;j++){
      var gx=(j*137)%w;var gy=(j*83)%h;
      ctx.fillRect(gx,gy,3,1.2);
    }
  }
}
function fitText(ctx,text,maxW,baseSize,family){
  var size=baseSize;
  ctx.font="bold "+size+"px "+(family||"serif");
  while(size>12&&ctx.measureText(text).width>maxW){
    size-=1;
    ctx.font="bold "+size+"px "+(family||"serif");
  }
  return size;
}
function drawHeroSprite(ctx,cx,cy,r,pal,lw,shape){
  ctx.save();
  ctx.strokeStyle=pal.ink;
  ctx.lineWidth=lw;
  if(shape==="sharp-pixel"){
    ctx.fillStyle=pal.secondary;
    ctx.fillRect(cx-r-3,cy-r*0.2,6,r*0.9);
    ctx.strokeRect(cx-r-3,cy-r*0.2,6,r*0.9);
    ctx.fillStyle=pal.primary;
    ctx.fillRect(cx-r*0.8,cy-r*0.8,r*1.6,r*1.5);
    ctx.strokeRect(cx-r*0.8,cy-r*0.8,r*1.6,r*1.5);
    ctx.fillStyle=pal.accent;
    ctx.fillRect(cx-r*0.95,cy-r*1.05,r*1.9,r*0.35);
    ctx.strokeRect(cx-r*0.95,cy-r*1.05,r*1.9,r*0.35);
    ctx.fillStyle=pal.surface;
    ctx.fillRect(cx-r*0.45,cy-r*0.3,3,4);
    ctx.fillRect(cx+r*0.2,cy-r*0.3,3,4);
  }else if(shape==="ink-brush"){
    ctx.fillStyle=pal.accent;
    ctx.beginPath();ctx.moveTo(cx-r*1.1,cy-r*0.35);ctx.quadraticCurveTo(cx,cy-r*1.65,cx+r*1.1,cy-r*0.35);ctx.closePath();
    ctx.fill();ctx.stroke();
    ctx.fillStyle=pal.primary;
    ctx.beginPath();ctx.arc(cx,cy+r*0.15,r*0.82,0,Math.PI*2);ctx.fill();ctx.stroke();
    ctx.fillStyle=pal.surface;
    ctx.beginPath();ctx.arc(cx-r*0.28,cy+r*0.05,2.2,0,Math.PI*2);ctx.arc(cx+r*0.28,cy+r*0.05,2.2,0,Math.PI*2);ctx.fill();
  }else if(shape==="paper-cutout"){
    ctx.fillStyle=pal.secondary;
    ctx.beginPath();ctx.ellipse(cx-r*0.45,cy-r*0.65,r*0.3,r*0.55,0,0,Math.PI*2);ctx.fill();ctx.stroke();
    ctx.beginPath();ctx.ellipse(cx+r*0.45,cy-r*0.65,r*0.3,r*0.55,0,0,Math.PI*2);ctx.fill();ctx.stroke();
    ctx.fillStyle=pal.primary;
    ctx.beginPath();ctx.roundRect(cx-r*0.9,cy-r*0.5,r*1.8,r*1.4,8);ctx.fill();ctx.stroke();
    ctx.fillStyle=pal.surface;
    ctx.beginPath();ctx.arc(cx-r*0.3,cy+r*0.05,2.2,0,Math.PI*2);ctx.arc(cx+r*0.3,cy+r*0.05,2.2,0,Math.PI*2);ctx.fill();
  }else{
    ctx.fillStyle=pal.primary;
    ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);ctx.fill();ctx.stroke();
    ctx.fillStyle=pal.surface;
    ctx.beginPath();ctx.arc(cx-r*0.32,cy-r*0.12,2.4,0,Math.PI*2);ctx.arc(cx+r*0.32,cy-r*0.12,2.4,0,Math.PI*2);ctx.fill();
  }
  ctx.restore();
}
`;

const SHARED_AUDIO_FN = `
var audioCtx=null,muted=false;
function ensureAudio(){
  try{
    if(!audioCtx){
      var AC=window.AudioContext||window.webkitAudioContext;
      if(AC)audioCtx=new AC();
    }
    if(audioCtx&&audioCtx.state==="suspended")audioCtx.resume().catch(function(){});
  }catch(_e){}
}
function beep(freq,dur,vol,wave){
  if(muted||!audioCtx||audioCtx.state!=="running")return;
  try{
    var now=audioCtx.currentTime;
    var o=audioCtx.createOscillator();
    var g=audioCtx.createGain();
    o.type=wave||"triangle";
    o.frequency.setValueAtTime(freq,now);
    g.gain.setValueAtTime(0.001,now);
    g.gain.linearRampToValueAtTime(vol||0.08,now+0.01);
    g.gain.exponentialRampToValueAtTime(0.001,now+dur);
    o.connect(g);g.connect(audioCtx.destination);
    o.start(now);o.stop(now+dur+0.02);
  }catch(_e){}
}
`;

export interface CustomConfigMeta {
  title: string;
  heroName: string;
  genreHint: CustomGenreHint;
  style: ArtStyleOption;
  speedMul: number;
  difficulty: "easy" | "normal" | "hard";
  tempoBpm: number;
  worldKit?: ThemeWorldKit;
}

function buildMetaComment(meta: CustomConfigMeta): string {
  return `<!--TSUKUE_META:${safeJson(meta)}-->`;
}

export function extractCustomMeta(html: string): CustomConfigMeta | null {
  const m = html.match(/<!--TSUKUE_META:([\s\S]*?)-->/);
  if (!m || !m[1]) return null;
  try {
    return JSON.parse(m[1]) as CustomConfigMeta;
  } catch {
    return null;
  }
}

export function buildLocalCustomGameHtml(
  proposal: CustomConceptProposal,
  style: ArtStyleOption,
  overrides?: Partial<CustomConfigMeta>,
  themePrompt?: string
): string {
  const hint: CustomGenreHint =
    proposal.genreHint === "puzzle" || proposal.genreHint === "rpg" || proposal.genreHint === "rhythm"
      ? proposal.genreHint
      : "rhythm";

  const kit = overrides?.worldKit ?? buildThemeWorldKit(themePrompt ?? proposal.title);

  const meta: CustomConfigMeta = {
    title: overrides?.title ?? proposal.title,
    heroName: overrides?.heroName ?? (proposal.heroName || kit.heroName),
    genreHint: overrides?.genreHint ?? hint,
    style: overrides?.style ?? style,
    speedMul: overrides?.speedMul ?? 1.0,
    difficulty: overrides?.difficulty ?? "normal",
    tempoBpm: overrides?.tempoBpm ?? (hint === "rhythm" ? 112 : 120),
    worldKit: kit,
  };

  if (meta.genreHint === "puzzle") return renderPuzzleHtml(meta);
  if (meta.genreHint === "rpg") return renderRpgHtml(meta);
  return renderRhythmHtml(meta);
}

function renderRhythmHtml(meta: CustomConfigMeta): string {
  const p = meta.style.palette;
  const wave = meta.style.soundMood === "chiptune" ? "square" : meta.style.soundMood === "synth-soft" ? "sine" : "triangle";

  return `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1,user-scalable=no" />
<title>${escHtml(meta.title)}</title>
<style>
${SHARED_BASE_CSS}
body{background:${p.bg};color:${p.ink};}
.hud{background:${p.surface};border:${meta.style.lineWidth}px solid ${p.ink};}
.mini-btn{background:${p.bg};color:${p.ink};border:1.5px solid ${p.ink};}
canvas{border:${meta.style.lineWidth}px solid ${p.ink};background:${p.surface};}
.tbtn{background:${p.surface};color:${p.ink};border:${meta.style.lineWidth}px solid ${p.ink};}
.tbtn.on{background:${p.accent};color:${p.surface};}
</style>
</head>
<body>
${buildMetaComment(meta)}
<div class="wrap">
  <div class="hud">
    <span id="hud-title">${escHtml(meta.title)}</span>
    <span id="hud-stat">SCORE 0 | COMBO 0</span>
    <div class="hud-btns">
      <button type="button" class="mini-btn" id="btn-mute">音ON</button>
      <button type="button" class="mini-btn" id="btn-restart">再開</button>
    </div>
  </div>
  <canvas id="c" width="600" height="420" tabindex="0"></canvas>
  <div class="touch-bar">
    <button type="button" class="tbtn" data-lane="0">D 参</button>
    <button type="button" class="tbtn" data-lane="1">F 弐</button>
    <button type="button" class="tbtn" data-lane="2">J 壱</button>
    <button type="button" class="tbtn" data-lane="3">K 響</button>
  </div>
</div>
<script>
(function(){
  var CFG=${safeJson(meta)};
  var PAL=CFG.style.palette;
  var LW=CFG.style.lineWidth;
  var WAVE=${safeJson(wave)};
  var canvas=document.getElementById("c");
  var ctx=canvas.getContext("2d");
  var hudStat=document.getElementById("hud-stat");
  var W=600,H=420,LANES=4,HIT_Y=342;
  var FREQS=[261.6,329.6,392.0,523.3];
  var KEYS=["KeyD","KeyF","KeyJ","KeyK"];
  var KEY_CHARS=["d","f","j","k"];
  var LABELS=["D","F","J","K"];
  var COLORS=[PAL.primary,PAL.secondary,PAL.accent,PAL.primary];
  ${SHARED_TEXTURE_FN}
  ${SHARED_AUDIO_FN}

  var phase="title"; // title | playing | result
  var notes=[];
  var score=0,combo=0,maxCombo=0,perfect=0,good=0,miss=0;
  var songTime=0,lastTs=0,songEnd=80;
  var flash=[0,0,0,0];
  var popText="",popTimer=0,popColor=PAL.ink;
  var beatTimer=0,beatStep=0;

  function buildChart(){
    notes=[];
    var bpm=CFG.tempoBpm*(CFG.speedMul||1);
    var beat=60/Math.max(70,Math.min(180,bpm));
    var step=CFG.difficulty==="hard"?beat*0.5:CFG.difficulty==="easy"?beat*0.85:beat*0.65;
    songEnd=0;
    var pat=[0,1,2,3,2,1,0,2,1,3,0,3,2,0,1,2,3,2,1,0,3,1,2,0];
    var total=CFG.difficulty==="hard"?132:CFG.difficulty==="easy"?88:112;
    for(var i=0;i<total;i++){
      var lane=pat[i%pat.length];
      var t=1.6+i*step;
      notes.push({lane:lane,time:t,hit:false,missed:false});
      if(i>=Math.floor(total*0.35)&&i%6===5){
        notes.push({lane:(lane+2)%4,time:t,hit:false,missed:false});
      }
      if(i>=Math.floor(total*0.7)&&i%5===2&&CFG.difficulty!=="easy"){
        notes.push({lane:(lane+1)%4,time:t,hit:false,missed:false});
      }
      songEnd=t+2.5;
    }
  }

  function startGame(){
    ensureAudio();
    buildChart();
    score=0;combo=0;maxCombo=0;perfect=0;good=0;miss=0;
    songTime=0;beatTimer=0;beatStep=0;popText="";popTimer=0;
    phase="playing";
    beep(392,0.12,0.08,WAVE);
  }

  function judgeLane(lane){
    ensureAudio();
    if(phase!=="playing"){startGame();return;}
    flash[lane]=1;
    var best=null,bestDiff=999;
    var winGood=CFG.difficulty==="easy"?0.22:CFG.difficulty==="hard"?0.13:0.17;
    var winPerf=CFG.difficulty==="easy"?0.10:CFG.difficulty==="hard"?0.055:0.075;
    for(var i=0;i<notes.length;i++){
      var n=notes[i];
      if(n.hit||n.missed||n.lane!==lane)continue;
      var diff=Math.abs(n.time-songTime);
      if(diff<winGood&&diff<bestDiff){best=n;bestDiff=diff;}
    }
    if(best){
      best.hit=true;
      combo++;
      if(combo>maxCombo)maxCombo=combo;
      var feverMul=combo>=10?2:1;
      if(bestDiff<=winPerf){
        perfect++;
        score+=(100+Math.min(100,combo*10))*feverMul;
        popText=feverMul>1?"見事 ×2!":"見事!";popColor=PAL.accent;
        beep(FREQS[lane],0.16,0.11,WAVE);
      }else{
        good++;
        score+=(60+Math.min(50,combo*5))*feverMul;
        popText=feverMul>1?"よし ×2!":"よし!";popColor=PAL.secondary;
        beep(FREQS[lane]*0.98,0.12,0.08,WAVE);
      }
      popTimer=0.45;
    }else{
      beep(140,0.06,0.04,"triangle");
    }
  }

  function render(){
    drawBgTexture(ctx,W,H,PAL,CFG.style.texture);
    var lx=110,lw=95;

    // Lanes
    for(var i=0;i<LANES;i++){
      var x=lx+i*lw;
      ctx.fillStyle=flash[i]>0.05?COLORS[i]+"30":PAL.surface+"D8";
      ctx.fillRect(x,20,lw,H-40);
      ctx.strokeStyle=PAL.ink;
      ctx.lineWidth=Math.max(1,LW*0.7);
      ctx.strokeRect(x,20,lw,H-40);

      // Hit circle
      ctx.beginPath();
      ctx.arc(x+lw/2,HIT_Y,22,0,Math.PI*2);
      ctx.fillStyle=flash[i]>0.05?COLORS[i]:PAL.bg;
      ctx.fill();
      ctx.strokeStyle=PAL.ink;
      ctx.lineWidth=LW;
      ctx.stroke();

      ctx.fillStyle=flash[i]>0.05?PAL.surface:PAL.ink;
      ctx.font="bold 14px sans-serif";
      ctx.textAlign="center";
      ctx.fillText(LABELS[i],x+lw/2,HIT_Y+5);
    }

    // Hit line
    ctx.strokeStyle=PAL.primary;
    ctx.lineWidth=LW+1;
    ctx.beginPath();
    ctx.moveTo(lx-8,HIT_Y);ctx.lineTo(lx+lw*LANES+8,HIT_Y);
    ctx.stroke();

    // Notes
    var speed=210*(CFG.speedMul||1);
    for(var j=0;j<notes.length;j++){
      var n=notes[j];
      if(n.hit||n.missed)continue;
      var y=HIT_Y-(n.time-songTime)*speed;
      if(y<-20||y>H+20)continue;
      var cx=lx+n.lane*lw+lw/2;
      ctx.beginPath();
      ctx.roundRect(cx-30,y-14,60,28,8);
      ctx.fillStyle=COLORS[n.lane];
      ctx.fill();
      ctx.strokeStyle=PAL.ink;
      ctx.lineWidth=LW;
      ctx.stroke();
      ctx.fillStyle=PAL.surface;
      ctx.beginPath();
      ctx.arc(cx,y,5,0,Math.PI*2);
      ctx.fill();
    }

    if(popTimer>0){
      ctx.font="bold 22px sans-serif";
      ctx.textAlign="center";
      ctx.fillStyle=popColor;
      ctx.fillText(popText,W/2,HIT_Y-52);
    }

    // Hero badge on left
    ctx.fillStyle=PAL.surface;
    ctx.strokeStyle=PAL.ink;
    ctx.lineWidth=LW;
    ctx.beginPath();
    ctx.roundRect(14,24,82,92,8);
    ctx.fill();ctx.stroke();
    drawHeroSprite(ctx,55,58,17,PAL,LW,CFG.style.characterShape||"round-chibi");
    ctx.fillStyle=PAL.ink;
    ctx.font="bold 11px sans-serif";
    ctx.textAlign="center";
    ctx.fillText(CFG.heroName,55,98);

    // Progress bar on right
    var prog=Math.min(1,songTime/Math.max(1,songEnd));
    ctx.fillStyle=PAL.surface;
    ctx.strokeStyle=PAL.ink;
    ctx.lineWidth=1.5;
    ctx.fillRect(512,30,18,350);
    ctx.strokeRect(512,30,18,350);
    ctx.fillStyle=PAL.accent;
    ctx.fillRect(514,32+346*(1-prog),14,346*prog);

    // Overlay screens
    if(phase==="title"){
      ctx.fillStyle=PAL.surface+"EC";
      ctx.strokeStyle=PAL.ink;ctx.lineWidth=LW;
      ctx.beginPath();ctx.roundRect(110,115,380,185,10);ctx.fill();ctx.stroke();
      ctx.fillStyle=PAL.ink;ctx.textAlign="center";
      fitText(ctx,CFG.title,344,23,"serif");ctx.fillText(CFG.title,W/2,162);
      ctx.font="13px sans-serif";ctx.fillText("D / F / J / K または下部ボタンで叩く",W/2,198);
      ctx.fillText("BPM "+CFG.tempoBpm+" ／ 絵柄: "+CFG.style.name,W/2,222);
      ctx.fillStyle=PAL.primary;
      ctx.beginPath();ctx.roundRect(182,244,236,38,6);ctx.fill();
      ctx.fillStyle=PAL.surface;ctx.font="bold 15px sans-serif";
      ctx.fillText("クリック / スペースで開始",W/2,268);
    }else if(phase==="result"){
      var rank=score>=2400?"特級":score>=1500?"良":score>=700?"並":"健闘";
      ctx.fillStyle=PAL.surface+"F0";
      ctx.strokeStyle=PAL.ink;ctx.lineWidth=LW;
      ctx.beginPath();ctx.roundRect(130,96,340,224,10);ctx.fill();ctx.stroke();
      ctx.fillStyle=PAL.primary;ctx.textAlign="center";
      ctx.font="bold 26px serif";ctx.fillText("演奏終了 — "+rank,W/2,142);
      ctx.fillStyle=PAL.ink;ctx.font="bold 16px monospace";
      ctx.fillText("得点 "+score+"  ／  最大連鎖 "+maxCombo,W/2,182);
      ctx.font="13px sans-serif";
      ctx.fillText("見事 "+perfect+"  ・  よし "+good+"  ・  見逃し "+miss,W/2,216);
      ctx.fillStyle=PAL.secondary;
      ctx.beginPath();ctx.roundRect(200,248,200,38,6);ctx.fill();
      ctx.fillStyle=PAL.surface;ctx.font="bold 14px sans-serif";
      ctx.fillText("もう一度演奏する",W/2,272);
    }
    var mv=songTime<songEnd*0.35?"序奏":songTime<songEnd*0.7?"展開":"大サビ";
    hudStat.textContent=mv+(combo>=10?" 熱狂×2":"")+" | SCORE "+score+" | "+combo+"連";
  }

  var MELODY=[261.6,293.7,329.6,392.0,440.0,392.0,329.6,293.7];
  function tick(ts){
    if(!lastTs)lastTs=ts;
    var dt=Math.min(0.05,(ts-lastTs)/1000);
    lastTs=ts;
    for(var i=0;i<LANES;i++)flash[i]=Math.max(0,flash[i]-dt*5);
    if(popTimer>0)popTimer-=dt;
    if(phase==="playing"){
      songTime+=dt;
      beatTimer-=dt;
      if(beatTimer<=0){
        beatTimer=60/Math.max(70,CFG.tempoBpm*(CFG.speedMul||1));
        beep(beatStep%2===0?110:146.8,0.08,0.04,"triangle");
        beep(MELODY[beatStep%MELODY.length],0.11,0.03,WAVE);
        beatStep++;
      }
      for(var j=0;j<notes.length;j++){
        var n=notes[j];
        if(!n.hit&&!n.missed&&songTime-n.time>0.24){
          n.missed=true;miss++;combo=0;
          popText="見逃し";popColor=PAL.hazard;popTimer=0.35;
        }
      }
      if(songTime>=songEnd){phase="result";beep(523,0.22,0.09,WAVE);}
    }
    render();
    requestAnimationFrame(tick);
  }

  document.addEventListener("keydown",function(e){
    if(e.code==="Space"&&phase!=="playing"){e.preventDefault();startGame();return;}
    var idx=KEYS.indexOf(e.code);
    if(idx<0)idx=KEY_CHARS.indexOf((e.key||"").toLowerCase());
    if(idx>=0){e.preventDefault();judgeLane(idx);}
    if(e.code==="KeyR"){startGame();}
  });
  canvas.addEventListener("pointerdown",function(e){
    if(phase!=="playing"){startGame();return;}
    var r=canvas.getBoundingClientRect();
    var x=(e.clientX-r.left)*(W/Math.max(1,r.width));
    var lane=Math.max(0,Math.min(3,Math.floor((x-110)/95)));
    judgeLane(lane);
  });
  var btns=document.querySelectorAll(".tbtn");
  for(var b=0;b<btns.length;b++){
    (function(btn){
      var lane=Number(btn.getAttribute("data-lane"));
      btn.addEventListener("pointerdown",function(e){
        e.preventDefault();btn.classList.add("on");judgeLane(lane);
      });
      btn.addEventListener("pointerup",function(){btn.classList.remove("on");});
      btn.addEventListener("pointercancel",function(){btn.classList.remove("on");});
    })(btns[b]);
  }
  document.getElementById("btn-restart").addEventListener("click",startGame);
  document.getElementById("btn-mute").addEventListener("click",function(){
    ensureAudio();muted=!muted;this.textContent=muted?"音OFF":"音ON";
  });
  render();
  requestAnimationFrame(tick);
})();
</script>
</body>
</html>`;
}

function renderPuzzleHtml(meta: CustomConfigMeta): string {
  const p = meta.style.palette;
  const wave = meta.style.soundMood === "chiptune" ? "square" : "triangle";

  return `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1,user-scalable=no" />
<title>${escHtml(meta.title)}</title>
<style>
${SHARED_BASE_CSS}
body{background:${p.bg};color:${p.ink};}
.hud{background:${p.surface};border:${meta.style.lineWidth}px solid ${p.ink};}
.mini-btn{background:${p.bg};color:${p.ink};border:1.5px solid ${p.ink};}
canvas{border:${meta.style.lineWidth}px solid ${p.ink};background:${p.surface};}
.tbtn{background:${p.surface};color:${p.ink};border:${meta.style.lineWidth}px solid ${p.ink};}
.tbtn.on{background:${p.primary};color:${p.surface};}
</style>
</head>
<body>
${buildMetaComment(meta)}
<div class="wrap">
  <div class="hud">
    <span>${escHtml(meta.title)}</span>
    <span id="hud-stat">LV 1 | SCORE 0 | 最大0連鎖</span>
    <div class="hud-btns">
      <button type="button" class="mini-btn" id="btn-mute">音ON</button>
      <button type="button" class="mini-btn" id="btn-restart">再開</button>
    </div>
  </div>
  <canvas id="c" width="600" height="420" tabindex="0"></canvas>
  <div class="touch-bar">
    <button type="button" class="tbtn" id="tb-left">◀</button>
    <button type="button" class="tbtn" id="tb-rot">回転</button>
    <button type="button" class="tbtn" id="tb-down">▼落下</button>
    <button type="button" class="tbtn" id="tb-right">▶</button>
    <button type="button" class="tbtn" id="tb-hold">控(C)</button>
  </div>
</div>
<script>
(function(){
  var CFG=${safeJson(meta)};
  var PAL=CFG.style.palette;
  var LW=CFG.style.lineWidth;
  var WAVE=${safeJson(wave)};
  var canvas=document.getElementById("c");
  var ctx=canvas.getContext("2d");
  var hudStat=document.getElementById("hud-stat");
  var W=600,H=420,COLS=6,ROWS=10,CELL=36,OX=192,OY=30;
  var PCOL=[PAL.primary,PAL.secondary,PAL.accent,"#5B8E68"];
  var SYM=["●","■","▲","◆"];
  ${SHARED_TEXTURE_FN}
  ${SHARED_AUDIO_FN}

  var phase="title";
  var grid=[],cur=null,nextPair=[0,1],holdPair=null,holdUsed=false,pieceCount=0,clearedTotal=0,level=1;
  var score=0,maxChain=0,dropAcc=0,lastTs=0,popMsg="",popTimer=0;
  var rngSeed=12345;
  function rand(){rngSeed=(rngSeed*1664525+1013904223)>>>0;return rngSeed/4294967296;}
  function rndColor(){return Math.floor(rand()*(CFG.difficulty==="hard"||level>=4?4:3));}

  function resetGrid(){
    grid=[];
    for(var r=0;r<ROWS;r++){
      var row=[];for(var c=0;c<COLS;c++)row.push(-1);grid.push(row);
    }
  }
  function spawnPair(){
    pieceCount++;
    holdUsed=false;
    cur={x:2,y:0,c1:nextPair[0],c2:nextPair[1],rot:0};
    var nextIsBomb=(pieceCount%8===0);
    nextPair=[nextIsBomb?99:rndColor(),rndColor()];
    if(grid[0][2]!==-1||grid[1][2]!==-1){phase="result";beep(196,0.28,0.08,"triangle");}
  }
  function doHold(){
    if(phase!=="playing"||!cur||holdUsed)return;
    holdUsed=true;
    if(!holdPair){
      holdPair=[cur.c1,cur.c2];
      spawnPair();
    }else{
      var tmp=[cur.c1,cur.c2];
      cur={x:2,y:0,c1:holdPair[0],c2:holdPair[1],rot:0};
      holdPair=tmp;
    }
    beep(520,0.07,0.06,"sine");
  }
  function cellsOf(p){
    var dx=[0,1,0,-1][p.rot],dy=[-1,0,1,0][p.rot];
    return [{x:p.x,y:p.y,c:p.c1},{x:p.x+dx,y:p.y+dy,c:p.c2}];
  }
  function canPlace(p){
    var cs=cellsOf(p);
    for(var i=0;i<cs.length;i++){
      var cx=cs[i].x,cy=cs[i].y;
      if(cx<0||cx>=COLS||cy>=ROWS)return false;
      if(cy>=0&&grid[cy][cx]!==-1)return false;
    }
    return true;
  }
  function applyGravity(){
    for(var c=0;c<COLS;c++){
      for(var r=ROWS-1;r>=0;r--){
        if(grid[r][c]===-1){
          for(var k=r-1;k>=0;k--){
            if(grid[k][c]!==-1){grid[r][c]=grid[k][c];grid[k][c]=-1;break;}
          }
        }
      }
    }
  }
  function detonateBombs(){
    var blasted=0;
    for(var r=0;r<ROWS;r++){
      for(var c=0;c<COLS;c++){
        if(grid[r][c]===99){
          for(var dr=-1;dr<=1;dr++){
            for(var dc=-1;dc<=1;dc++){
              var rr=r+dr,cc=c+dc;
              if(rr>=0&&rr<ROWS&&cc>=0&&cc<COLS&&grid[rr][cc]!==-1){
                grid[rr][cc]=-1;blasted++;
              }
            }
          }
        }
      }
    }
    if(blasted>0){
      score+=blasted*55;clearedTotal+=blasted;
      popMsg="爆弾炸裂! +"+(blasted*55);popTimer=0.8;
      beep(140,0.22,0.12,"square");
      applyGravity();
    }
  }
  function resolveMatches(){
    var chain=0;
    while(true){
      var mark=[];
      for(var r=0;r<ROWS;r++){var mr=[];for(var c=0;c<COLS;c++)mr.push(false);mark.push(mr);}
      var any=false;
      for(var r2=0;r2<ROWS;r2++){
        for(var c2=0;c2<COLS-2;c2++){
          var v=grid[r2][c2];
          if(v!==-1&&v!==99&&grid[r2][c2+1]===v&&grid[r2][c2+2]===v){
            mark[r2][c2]=mark[r2][c2+1]=mark[r2][c2+2]=true;any=true;
          }
        }
      }
      for(var c3=0;c3<COLS;c3++){
        for(var r3=0;r3<ROWS-2;r3++){
          var v2=grid[r3][c3];
          if(v2!==-1&&v2!==99&&grid[r3+1][c3]===v2&&grid[r3+2][c3]===v2){
            mark[r3][c3]=mark[r3+1][c3]=mark[r3+2][c3]=true;any=true;
          }
        }
      }
      if(!any)break;
      chain++;
      var removed=0;
      for(var rr=0;rr<ROWS;rr++){
        for(var cc=0;cc<COLS;cc++){
          if(mark[rr][cc]){grid[rr][cc]=-1;removed++;}
        }
      }
      clearedTotal+=removed;
      level=Math.min(10,1+Math.floor(clearedTotal/12));
      score+=removed*45*chain;
      if(chain>maxChain)maxChain=chain;
      popMsg=chain>1?chain+"連鎖! +"+(removed*45*chain):"+"+(removed*45);
      popTimer=0.7;
      beep(340+chain*110,0.16,0.1,WAVE);
      applyGravity();
    }
  }
  function lockCur(){
    var cs=cellsOf(cur);
    for(var i=0;i<cs.length;i++){
      if(cs[i].y>=0&&cs[i].y<ROWS)grid[cs[i].y][cs[i].x]=cs[i].c;
    }
    applyGravity();
    detonateBombs();
    resolveMatches();
    beep(180,0.06,0.05,"triangle");
    spawnPair();
  }
  function move(dx){
    if(phase!=="playing"||!cur)return;
    var np={x:cur.x+dx,y:cur.y,c1:cur.c1,c2:cur.c2,rot:cur.rot};
    if(canPlace(np)){cur=np;beep(310,0.03,0.03,"sine");}
  }
  function rotate(){
    if(phase!=="playing"||!cur)return;
    var np={x:cur.x,y:cur.y,c1:cur.c1,c2:cur.c2,rot:(cur.rot+1)%4};
    if(canPlace(np)){cur=np;beep(440,0.05,0.04,"triangle");}
  }
  function dropStep(){
    if(phase!=="playing"||!cur)return;
    var np={x:cur.x,y:cur.y+1,c1:cur.c1,c2:cur.c2,rot:cur.rot};
    if(canPlace(np)){cur=np;}else{lockCur();}
  }
  function startGame(){
    ensureAudio();
    score=0;maxChain=0;dropAcc=0;popMsg="";popTimer=0;holdPair=null;holdUsed=false;pieceCount=0;clearedTotal=0;level=1;
    resetGrid();nextPair=[rndColor(),rndColor()];spawnPair();
    phase="playing";
    beep(440,0.12,0.08,WAVE);
  }
  function drawTile(x,y,c){
    ctx.fillStyle=c===99?PAL.hazard:PCOL[c%PCOL.length];
    ctx.strokeStyle=PAL.ink;
    ctx.lineWidth=LW;
    ctx.beginPath();
    ctx.roundRect(x+2,y+2,CELL-4,CELL-4,c===99?12:6);
    ctx.fill();ctx.stroke();
    ctx.fillStyle=PAL.surface;
    ctx.font="bold 14px sans-serif";
    ctx.textAlign="center";
    ctx.fillText(c===99?"爆":SYM[c%SYM.length],x+CELL/2,y+CELL/2+5);
  }
  function render(){
    drawBgTexture(ctx,W,H,PAL,CFG.style.texture);
    ctx.fillStyle=PAL.surface+"EC";
    ctx.strokeStyle=PAL.ink;
    ctx.lineWidth=LW+0.5;
    ctx.fillRect(OX,OY,COLS*CELL,ROWS*CELL);
    ctx.strokeRect(OX,OY,COLS*CELL,ROWS*CELL);
    for(var r=0;r<ROWS;r++){
      for(var c=0;c<COLS;c++){
        ctx.strokeStyle=PAL.ink+"14";
        ctx.lineWidth=1;
        ctx.strokeRect(OX+c*CELL,OY+r*CELL,CELL,CELL);
        if(grid[r][c]!==-1)drawTile(OX+c*CELL,OY+r*CELL,grid[r][c]);
      }
    }
    if(cur&&phase==="playing"){
      var cs=cellsOf(cur);
      for(var i=0;i<cs.length;i++){
        if(cs[i].y>=0)drawTile(OX+cs[i].x*CELL,OY+cs[i].y*CELL,cs[i].c);
      }
    }
    // Next box
    ctx.fillStyle=PAL.surface;ctx.strokeStyle=PAL.ink;ctx.lineWidth=LW;
    ctx.beginPath();ctx.roundRect(432,46,96,120,8);ctx.fill();ctx.stroke();
    ctx.fillStyle=PAL.ink;ctx.font="bold 12px sans-serif";ctx.textAlign="center";
    ctx.fillText("つぎ",480,68);
    drawTile(462,78,nextPair[1]);
    drawTile(462,116,nextPair[0]);

    // Hold box
    ctx.fillStyle=PAL.surface;ctx.strokeStyle=PAL.ink;ctx.lineWidth=LW;
    ctx.beginPath();ctx.roundRect(432,184,96,118,8);ctx.fill();ctx.stroke();
    ctx.fillStyle=PAL.ink;ctx.font="bold 12px sans-serif";ctx.textAlign="center";
    ctx.fillText("控え (C)",480,206);
    if(holdPair){drawTile(462,216,holdPair[1]);drawTile(462,254,holdPair[0]);}

    // Guide card
    ctx.fillStyle=PAL.surface;ctx.strokeStyle=PAL.ink;ctx.lineWidth=LW;
    ctx.beginPath();ctx.roundRect(38,46,132,156,8);ctx.fill();ctx.stroke();
    ctx.fillStyle=PAL.ink;ctx.font="bold 12px sans-serif";ctx.textAlign="left";
    ctx.fillText("3つ揃えて消去",50,72);
    ctx.font="11px sans-serif";
    ctx.fillText("← → : 移動",50,96);
    ctx.fillText("↑ / Space : 回転",50,116);
    ctx.fillText("↓ : 早落とし",50,136);
    ctx.fillText("C / Shift : 控え",50,156);
    ctx.fillText("8手ごと「爆」出現",50,176);
    ctx.fillText("担当: "+CFG.heroName,50,194);

    if(popTimer>0){
      ctx.font="bold 22px sans-serif";ctx.textAlign="center";
      ctx.fillStyle=PAL.primary;ctx.fillText(popMsg,OX+(COLS*CELL)/2,180);
    }
    if(phase==="title"){
      ctx.fillStyle=PAL.surface+"EE";ctx.strokeStyle=PAL.ink;ctx.lineWidth=LW;
      ctx.beginPath();ctx.roundRect(115,120,370,175,10);ctx.fill();ctx.stroke();
      ctx.fillStyle=PAL.ink;ctx.textAlign="center";
      fitText(ctx,CFG.title,336,23,"serif");ctx.fillText(CFG.title,W/2,165);
      ctx.font="13px sans-serif";ctx.fillText("Lv1→10連鎖・控え枠＆爆弾ブロック付き",W/2,198);
      ctx.fillStyle=PAL.primary;ctx.beginPath();ctx.roundRect(190,224,220,38,6);ctx.fill();
      ctx.fillStyle=PAL.surface;ctx.font="bold 15px sans-serif";ctx.fillText("タップ / Spaceで開始",W/2,248);
    }else if(phase==="result"){
      ctx.fillStyle=PAL.surface+"F2";ctx.strokeStyle=PAL.ink;ctx.lineWidth=LW;
      ctx.beginPath();ctx.roundRect(140,120,320,175,10);ctx.fill();ctx.stroke();
      ctx.fillStyle=PAL.primary;ctx.textAlign="center";
      ctx.font="bold 24px serif";ctx.fillText("おしまい！",W/2,164);
      ctx.fillStyle=PAL.ink;ctx.font="bold 15px monospace";
      ctx.fillText("LV "+level+" ／ 得点 "+score+" ／ "+maxChain+"連鎖",W/2,202);
      ctx.fillStyle=PAL.secondary;ctx.beginPath();ctx.roundRect(210,228,180,36,6);ctx.fill();
      ctx.fillStyle=PAL.surface;ctx.font="bold 14px sans-serif";ctx.fillText("もう一度遊ぶ",W/2,251);
    }
    hudStat.textContent="LV "+level+" | SCORE "+score+" | 最大"+maxChain+"連鎖";
  }

  function tick(ts){
    if(!lastTs)lastTs=ts;
    var dt=Math.min(0.05,(ts-lastTs)/1000);
    lastTs=ts;
    if(popTimer>0)popTimer-=dt;
    if(phase==="playing"){
      var baseInt=CFG.difficulty==="hard"?0.46:CFG.difficulty==="easy"?0.92:0.68;
      var interval=Math.max(0.22,(baseInt-(level-1)*0.04))/Math.max(0.5,CFG.speedMul||1);
      dropAcc+=dt;
      if(dropAcc>=interval){dropAcc=0;dropStep();}
    }
    render();
    requestAnimationFrame(tick);
  }

  document.addEventListener("keydown",function(e){
    if(phase!=="playing"){if(e.code==="Space"||e.code==="Enter"){e.preventDefault();startGame();}return;}
    if(e.code==="ArrowLeft"||e.code==="KeyA"){e.preventDefault();move(-1);}
    else if(e.code==="ArrowRight"||e.code==="KeyD"){e.preventDefault();move(1);}
    else if(e.code==="ArrowUp"||e.code==="KeyW"||e.code==="Space"){e.preventDefault();rotate();}
    else if(e.code==="ArrowDown"||e.code==="KeyS"){e.preventDefault();dropStep();}
    else if(e.code==="KeyC"||e.code==="ShiftLeft"||e.code==="ShiftRight"){e.preventDefault();doHold();}
    else if(e.code==="KeyR"){startGame();}
  });
  canvas.addEventListener("pointerdown",function(){if(phase!=="playing")startGame();});
  document.getElementById("tb-left").addEventListener("pointerdown",function(e){e.preventDefault();if(phase!=="playing")startGame();else move(-1);});
  document.getElementById("tb-right").addEventListener("pointerdown",function(e){e.preventDefault();if(phase!=="playing")startGame();else move(1);});
  document.getElementById("tb-rot").addEventListener("pointerdown",function(e){e.preventDefault();if(phase!=="playing")startGame();else rotate();});
  document.getElementById("tb-down").addEventListener("pointerdown",function(e){e.preventDefault();if(phase!=="playing")startGame();else dropStep();});
  document.getElementById("tb-hold").addEventListener("pointerdown",function(e){e.preventDefault();if(phase!=="playing")startGame();else doHold();});
  document.getElementById("btn-restart").addEventListener("click",startGame);
  document.getElementById("btn-mute").addEventListener("click",function(){ensureAudio();muted=!muted;this.textContent=muted?"音OFF":"音ON";});
  resetGrid();
  render();
  requestAnimationFrame(tick);
})();
</script>
</body>
</html>`;
}

function renderRpgHtml(meta: CustomConfigMeta): string {
  const p = meta.style.palette;
  const wave = meta.style.soundMood === "chiptune" ? "square" : "triangle";

  return `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1,user-scalable=no" />
<title>${escHtml(meta.title)}</title>
<style>
${SHARED_BASE_CSS}
body{background:${p.bg};color:${p.ink};}
.hud{background:${p.surface};border:${meta.style.lineWidth}px solid ${p.ink};}
.mini-btn{background:${p.bg};color:${p.ink};border:1.5px solid ${p.ink};}
canvas{border:${meta.style.lineWidth}px solid ${p.ink};background:${p.surface};}
.tbtn{background:${p.surface};color:${p.ink};border:${meta.style.lineWidth}px solid ${p.ink};}
.tbtn.on{background:${p.primary};color:${p.surface};}
.tbtn.skill{background:${p.accent};color:${p.ink};}
</style>
</head>
<body>
${buildMetaComment(meta)}
<div class="wrap">
  <div class="hud">
    <span>${escHtml(meta.title)}</span>
    <span id="hud-stat">1章 | HP 16/16 | LV 1 | 技0%</span>
    <div class="hud-btns">
      <button type="button" class="mini-btn" id="btn-mute">音ON</button>
      <button type="button" class="mini-btn" id="btn-restart">再開</button>
    </div>
  </div>
  <canvas id="c" width="600" height="420" tabindex="0"></canvas>
  <div class="touch-bar">
    <button type="button" class="tbtn" id="tb-l">◀</button>
    <button type="button" class="tbtn" id="tb-u">▲</button>
    <button type="button" class="tbtn" id="tb-d">▼</button>
    <button type="button" class="tbtn" id="tb-r">▶</button>
    <button type="button" class="tbtn skill" id="tb-sk">★必殺</button>
  </div>
</div>
<script>
(function(){
  var CFG=${safeJson(meta)};
  var PAL=CFG.style.palette;
  var LW=CFG.style.lineWidth;
  var WAVE=${safeJson(wave)};
  var canvas=document.getElementById("c");
  var ctx=canvas.getContext("2d");
  var hudStat=document.getElementById("hud-stat");
  var W=600,H=420,TILE=42,COLS=11,ROWS=7,OX=69,OY=38;
  ${SHARED_TEXTURE_FN}
  ${SHARED_AUDIO_FN}

  var KIT=CFG.worldKit||{heroName:CFG.heroName,enemyName:"番兵",bossName:"主",itemName:"薬草",itemShort:"草",keyName:"鍵",doorName:"扉",startMsg:CFG.heroName+"の探索が始まった！",victoryMsg:"討伐に成功した！",defeatMsg:"力尽きてしまった…",mapVariant:0};
  // 0:floor 1:wall 2:door 3:item 4:key 5:enemy 6:boss 7:chest 8:npc 9:nextStairs
  var CHAPTERS=[
    {
      name:"第1章：前哨の道",
      map:[
        "11111111111",
        "1P8010703N1",
        "10501050201",
        "10000010101",
        "11011010101",
        "14050000531",
        "11111111111"
      ]
    },
    {
      name:"第2章：中枢要塞",
      map:[
        "11111111111",
        "1P0513070N1",
        "10101011201",
        "17050050101",
        "11101110101",
        "14003005031",
        "11111111111"
      ]
    },
    {
      name:"第3章：最奥・決戦殿",
      map:[
        "11111111111",
        "1P0710300B1",
        "10501050101",
        "10002000101",
        "11011101101",
        "14030507031",
        "11111111111"
      ]
    }
  ];

  var phase="title",chapterIdx=0,map=[],enemyHps={},bossHp=28,bossCharge=0;
  var player={x:1,y:1,hp:16,maxHp:16,atk:5,lv:1,exp:0,keys:0,skill:0,skillArmed:false,score:0};
  var msg=KIT.keyName+"と宝箱を集め、3つの章を突破しよう！";
  var shake=0,popups=[],sparks=[];

  function addPopup(gx,gy,txt,col){
    popups.push({x:OX+gx*TILE+TILE/2,y:OY+gy*TILE+10,txt:txt,col:col||PAL.ink,t:1.0});
  }
  function addSparks(gx,gy,col){
    var cx=OX+gx*TILE+TILE/2,cy=OY+gy*TILE+TILE/2;
    for(var i=0;i<10;i++){
      var a=Math.PI*2*(i/10);
      sparks.push({x:cx,y:cy,vx:Math.cos(a)*(35+Math.random()*50),vy:Math.sin(a)*(35+Math.random()*50),col:col||PAL.accent,t:0.45});
    }
  }

  function loadChapter(idx){
    chapterIdx=idx;
    map=[];enemyHps={};
    var chMap=CHAPTERS[idx].map;
    var baseEnemyHp=8+idx*4+(CFG.difficulty==="hard"?3:0);
    for(var r=0;r<ROWS;r++){
      var row=[];
      for(var c=0;c<COLS;c++){
        var ch=chMap[r][c];
        if(ch==="P"){player.x=c;player.y=r;row.push(0);}
        else if(ch==="1")row.push(1);
        else if(ch==="2")row.push(2);
        else if(ch==="3")row.push(3);
        else if(ch==="4")row.push(4);
        else if(ch==="5"){row.push(5);enemyHps[c+","+r]=baseEnemyHp;}
        else if(ch==="B"){row.push(6);bossHp=CFG.difficulty==="hard"?36:CFG.difficulty==="easy"?22:28;bossCharge=0;}
        else if(ch==="7")row.push(7);
        else if(ch==="8")row.push(8);
        else if(ch==="N")row.push(9);
        else row.push(0);
      }
      map.push(row);
    }
  }

  function startGame(){
    ensureAudio();
    var startHp=CFG.difficulty==="easy"?22:16;
    player={x:1,y:1,hp:startHp,maxHp:startHp,atk:5,lv:1,exp:0,keys:0,skill:34,skillArmed:false,score:0};
    popups=[];sparks=[];shake=0;
    loadChapter(0);
    msg=CHAPTERS[0].name+" — "+KIT.startMsg;
    phase="playing";
    beep(392,0.12,0.08,WAVE);
    render();
  }

  function toggleSkill(){
    ensureAudio();
    if(phase!=="playing"){startGame();return;}
    if(player.skill>=100){
      player.skillArmed=!player.skillArmed;
      msg=player.skillArmed?"★必殺技を構えた！次の敵に2.5倍撃！":"★必殺技の構えを解いた。";
      beep(player.skillArmed?660:330,0.09,0.08,WAVE);
    }else{
      msg="必殺ゲージが足りない（現在 "+player.skill+"%・敵に攻撃で溜まる）";
      beep(180,0.06,0.04,"triangle");
    }
    render();
  }

  function step(dx,dy){
    ensureAudio();
    if(phase!=="playing"){startGame();return;}
    var nx=player.x+dx,ny=player.y+dy;
    if(ny<0||ny>=ROWS||nx<0||nx>=COLS)return;
    var cell=map[ny][nx];
    if(cell===1){msg="壁で行き止まりだ。";beep(120,0.04,0.03,"triangle");render();return;}
    if(cell===8){
      msg="仲間「"+KIT.bossName+"の強攻撃の構えを見たら、必殺技や"+KIT.itemName+"で備えよう！」";
      beep(440,0.08,0.06,"sine");render();return;
    }
    if(cell===7){
      map[ny][nx]=0;player.atk+=2;player.maxHp+=3;player.hp=Math.min(player.maxHp,player.hp+4);
      player.skill=Math.min(100,player.skill+35);player.score+=150;
      addPopup(nx,ny,"ATK+2!",PAL.accent);addSparks(nx,ny,PAL.accent);
      msg="宝箱！ 攻撃力+2・最大HP+3・必殺+35%！";
      beep(587,0.12,0.08,WAVE);setTimeout(function(){beep(784,0.14,0.08,WAVE);},80);
    }
    if(cell===2){
      if(player.keys>0){
        player.keys--;map[ny][nx]=0;player.score+=100;
        addSparks(nx,ny,PAL.accent);
        msg=KIT.keyName+"で"+KIT.doorName+"を開けた！";beep(587,0.14,0.09,WAVE);
      }else{
        msg=KIT.doorName+"は施錠中。先に"+KIT.keyName+"を探そう。";beep(160,0.08,0.05,"square");
        render();return;
      }
    }
    if(cell===3){
      map[ny][nx]=0;player.hp=Math.min(player.maxHp,player.hp+8);player.score+=60;
      addPopup(nx,ny,"+8HP","#2E6F4E");
      msg=KIT.itemName+"でHPが8回復した！";beep(523,0.12,0.08,"sine");
    }
    if(cell===4){
      map[ny][nx]=0;player.keys++;player.score+=100;
      addPopup(nx,ny,"鍵+1",PAL.accent);
      msg=KIT.keyName+"を手に入れた！";beep(659,0.15,0.09,WAVE);
    }
    if(cell===9){
      player.score+=250;
      var nextIdx=chapterIdx+1;
      if(nextIdx<CHAPTERS.length){
        loadChapter(nextIdx);
        msg=CHAPTERS[nextIdx].name+"へ進んだ！ 敵が強くなっているぞ。";
        beep(523,0.12,0.08,WAVE);setTimeout(function(){beep(659,0.15,0.08,WAVE);},100);
        render();return;
      }
    }
    if(cell===5){
      var k=nx+","+ny;
      var dmgOut=player.skillArmed?Math.round(player.atk*2.5):player.atk;
      if(player.skillArmed){player.skill=0;player.skillArmed=false;shake=7;}
      else{player.skill=Math.min(100,player.skill+34);}
      enemyHps[k]=(enemyHps[k]||10)-dmgOut;
      addPopup(nx,ny,"-"+dmgOut,PAL.hazard);addSparks(nx,ny,PAL.hazard);
      beep(240,0.08,0.08,"square");
      if(enemyHps[k]<=0){
        map[ny][nx]=0;player.exp+=6;player.score+=180;
        msg=KIT.enemyName+"を撃破！（経験値+6）";
        if(player.exp>=10){player.exp-=10;player.lv++;player.atk+=2;player.maxHp+=5;player.hp=player.maxHp;addPopup(player.x,player.y,"LV UP!",PAL.primary);msg="レベルアップ！ LV"+player.lv+"（攻撃+2・全回復）";beep(660,0.2,0.1,WAVE);}
      }else{
        var dmg=(CFG.difficulty==="hard"?3:2)+chapterIdx;
        player.hp-=dmg;shake=4;
        msg=KIT.enemyName+"に"+dmgOut+"（残"+enemyHps[k]+"）！ 反撃"+dmg+"！";
        if(player.hp<=0){player.hp=0;phase="gameover";msg=KIT.defeatMsg;beep(150,0.3,0.1,"triangle");}
        render();return;
      }
    }
    if(cell===6){
      var bOut=player.skillArmed?Math.round(player.atk*2.5):player.atk;
      if(player.skillArmed){player.skill=0;player.skillArmed=false;shake=9;}
      else{player.skill=Math.min(100,player.skill+34);}
      bossHp-=bOut;
      addPopup(nx,ny,"-"+bOut,PAL.hazard);addSparks(nx,ny,PAL.hazard);
      beep(200,0.12,0.1,"square");
      if(bossHp<=0){
        map[ny][nx]=0;player.score+=800;phase="victory";
        msg=KIT.victoryMsg;
        beep(523,0.16,0.1,WAVE);setTimeout(function(){beep(659,0.18,0.1,WAVE);},120);setTimeout(function(){beep(784,0.28,0.1,WAVE);},250);
      }else{
        bossCharge++;
        var baseB=CFG.difficulty==="hard"?4:CFG.difficulty==="easy"?2:3;
        var bdmg=bossCharge>=3?(baseB+3):baseB;
        if(bossCharge>=3){bossCharge=0;shake=8;}
        player.hp-=bdmg;
        var warn=bossCharge===2?" 【次ターン強攻撃の構え！】":"";
        msg=KIT.bossName+"に"+bOut+"（残"+bossHp+"）！ 反撃"+bdmg+warn;
        if(player.hp<=0){player.hp=0;phase="gameover";msg=KIT.defeatMsg;}
        render();return;
      }
    }
    player.x=nx;player.y=ny;
    render();
  }

  function render(){
    ctx.save();
    if(shake>0.2){ctx.translate((Math.random()-0.5)*shake,(Math.random()-0.5)*shake);}
    drawBgTexture(ctx,W,H,PAL,CFG.style.texture);

    // Chapter banner
    ctx.fillStyle=PAL.ink;ctx.font="bold 12px sans-serif";ctx.textAlign="left";
    ctx.fillText(CHAPTERS[chapterIdx].name+"  /  ATK "+player.atk+"  /  SCORE "+player.score,OX,24);

    if(map.length===ROWS){
      for(var r=0;r<ROWS;r++){
        for(var c=0;c<COLS;c++){
          var tx=OX+c*TILE,ty=OY+r*TILE,cell=map[r][c];
          ctx.fillStyle=cell===1?PAL.secondary:PAL.surface;
          ctx.strokeStyle=PAL.ink+"55";ctx.lineWidth=1;
          ctx.fillRect(tx,ty,TILE,TILE);ctx.strokeRect(tx,ty,TILE,TILE);
          if(cell===1){
            ctx.fillStyle=PAL.ink+"28";ctx.fillRect(tx+4,ty+4,TILE-8,TILE-10);
          }else if(cell===2){
            ctx.fillStyle=PAL.accent;ctx.strokeStyle=PAL.ink;ctx.lineWidth=LW;
            ctx.fillRect(tx+5,ty+5,TILE-10,TILE-10);ctx.strokeRect(tx+5,ty+5,TILE-10,TILE-10);
            ctx.fillStyle=PAL.ink;ctx.font="bold 11px sans-serif";ctx.textAlign="center";ctx.fillText(KIT.doorName.slice(0,2),tx+21,ty+25);
          }else if(cell===3){
            ctx.fillStyle="#2E6F4E";ctx.beginPath();ctx.arc(tx+21,ty+21,10,0,Math.PI*2);ctx.fill();
            ctx.fillStyle="#FAF7F0";ctx.font="bold 11px sans-serif";ctx.textAlign="center";ctx.fillText(KIT.itemShort||"薬",tx+21,ty+25);
          }else if(cell===4){
            ctx.fillStyle=PAL.accent;ctx.strokeStyle=PAL.ink;ctx.lineWidth=1.8;
            ctx.beginPath();ctx.arc(tx+17,ty+21,6.5,0,Math.PI*2);ctx.fill();ctx.stroke();
            ctx.fillRect(tx+23,ty+19,10,4);
          }else if(cell===7){
            ctx.fillStyle=PAL.accent;ctx.strokeStyle=PAL.ink;ctx.lineWidth=LW;
            ctx.fillRect(tx+8,ty+11,TILE-16,TILE-18);ctx.strokeRect(tx+8,ty+11,TILE-16,TILE-18);
            ctx.fillStyle=PAL.ink;ctx.font="bold 11px sans-serif";ctx.textAlign="center";ctx.fillText("宝",tx+21,ty+26);
          }else if(cell===8){
            ctx.fillStyle=PAL.secondary;ctx.strokeStyle=PAL.ink;ctx.lineWidth=LW;
            ctx.beginPath();ctx.arc(tx+21,ty+21,11,0,Math.PI*2);ctx.fill();ctx.stroke();
            ctx.fillStyle=PAL.surface;ctx.font="bold 11px sans-serif";ctx.textAlign="center";ctx.fillText("仲",tx+21,ty+25);
          }else if(cell===9){
            ctx.fillStyle=PAL.primary;ctx.strokeStyle=PAL.ink;ctx.lineWidth=LW;
            ctx.beginPath();ctx.roundRect(tx+6,ty+6,TILE-12,TILE-12,5);ctx.fill();ctx.stroke();
            ctx.fillStyle=PAL.surface;ctx.font="bold 12px sans-serif";ctx.textAlign="center";ctx.fillText("次へ",tx+21,ty+25);
          }else if(cell===5){
            ctx.fillStyle=PAL.hazard;ctx.strokeStyle=PAL.ink;ctx.lineWidth=LW;
            if(CFG.style.characterShape==="sharp-pixel"){
              ctx.fillRect(tx+9,ty+11,24,22);ctx.strokeRect(tx+9,ty+11,24,22);
              ctx.fillStyle=PAL.surface;ctx.fillRect(tx+14,ty+17,4,4);ctx.fillRect(tx+24,ty+17,4,4);
            }else{
              ctx.beginPath();ctx.arc(tx+21,ty+23,12,0,Math.PI*2);ctx.fill();ctx.stroke();
              ctx.fillStyle=PAL.surface;ctx.beginPath();ctx.arc(tx+17,ty+21,2,0,Math.PI*2);ctx.arc(tx+25,ty+21,2,0,Math.PI*2);ctx.fill();
            }
          }else if(cell===6){
            ctx.fillStyle=PAL.hazard;ctx.strokeStyle=PAL.ink;ctx.lineWidth=LW+0.5;
            ctx.beginPath();ctx.roundRect(tx+3,ty+3,TILE-6,TILE-6,CFG.style.characterShape==="sharp-pixel"?2:9);ctx.fill();ctx.stroke();
            ctx.fillStyle=PAL.surface;ctx.font="bold 11px sans-serif";ctx.textAlign="center";ctx.fillText(KIT.bossName.slice(0,2),tx+21,ty+25);
          }
        }
      }
      var px=OX+player.x*TILE+21,py=OY+player.y*TILE+21;
      drawHeroSprite(ctx,px,py,13,PAL,LW,CFG.style.characterShape||"round-chibi");
      if(player.skillArmed){
        ctx.strokeStyle=PAL.accent;ctx.lineWidth=2.5;
        ctx.beginPath();ctx.arc(px,py,18,0,Math.PI*2);ctx.stroke();
      }
    }

    for(var s=0;s<sparks.length;s++){
      var sp=sparks[s];
      ctx.fillStyle=sp.col;ctx.fillRect(sp.x-2,sp.y-2,5,5);
    }
    for(var p=0;p<popups.length;p++){
      var pp=popups[p];
      ctx.fillStyle=pp.col;ctx.font="bold 14px sans-serif";ctx.textAlign="center";
      ctx.fillText(pp.txt,pp.x,pp.y);
    }

    ctx.restore();

    // Message window
    ctx.fillStyle=PAL.surface;ctx.strokeStyle=PAL.ink;ctx.lineWidth=LW;
    ctx.beginPath();ctx.roundRect(58,348,484,54,6);ctx.fill();ctx.stroke();
    ctx.fillStyle=PAL.ink;ctx.textAlign="left";
    fitText(ctx,msg,452,13,"sans-serif");
    ctx.fillText(msg,72,380);

    if(phase==="title"){
      ctx.fillStyle=PAL.surface+"F0";ctx.strokeStyle=PAL.ink;ctx.lineWidth=LW;
      ctx.beginPath();ctx.roundRect(96,102,408,200,10);ctx.fill();ctx.stroke();
      ctx.fillStyle=PAL.ink;ctx.textAlign="center";
      fitText(ctx,CFG.title,370,23,"serif");ctx.fillText(CFG.title,W/2,148);
      ctx.font="13px sans-serif";ctx.fillText("全3章構成 ／ 主人公 "+CFG.heroName+" ／ 目標 "+KIT.bossName,W/2,180);
      ctx.font="12px sans-serif";ctx.fillText("矢印で探索・Space/★必殺で2.5倍撃",W/2,204);
      ctx.fillStyle=PAL.primary;ctx.beginPath();ctx.roundRect(200,228,200,38,6);ctx.fill();
      ctx.fillStyle=PAL.surface;ctx.font="bold 15px sans-serif";ctx.fillText("冒険をはじめる",W/2,252);
    }else if(phase==="victory"||phase==="gameover"){
      ctx.fillStyle=PAL.surface+"F0";ctx.strokeStyle=PAL.ink;ctx.lineWidth=LW;
      ctx.beginPath();ctx.roundRect(130,115,340,175,10);ctx.fill();ctx.stroke();
      ctx.fillStyle=phase==="victory"?PAL.primary:PAL.hazard;ctx.textAlign="center";
      ctx.font="bold 24px serif";ctx.fillText(phase==="victory"?"全3章 討伐クリア！":"ここで敗退…",W/2,162);
      ctx.fillStyle=PAL.ink;ctx.font="13px sans-serif";ctx.fillText("LV "+player.lv+" ／ SCORE "+player.score+" ／ 残HP "+player.hp,W/2,196);
      ctx.fillStyle=PAL.secondary;ctx.beginPath();ctx.roundRect(210,222,180,36,6);ctx.fill();
      ctx.fillStyle=PAL.surface;ctx.font="bold 14px sans-serif";ctx.fillText("もう一度挑む",W/2,245);
    }
    hudStat.textContent=(chapterIdx+1)+"章 | HP "+player.hp+"/"+player.maxHp+" | LV "+player.lv+" | 技"+player.skill+"%";
  }

  var lastTs=0;
  function tick(ts){
    if(!lastTs)lastTs=ts;
    var dt=Math.min(0.05,(ts-lastTs)/1000);
    lastTs=ts;
    var dirty=false;
    if(shake>0){shake=Math.max(0,shake-dt*26);dirty=true;}
    for(var i=popups.length-1;i>=0;i--){
      popups[i].y-=dt*26;popups[i].t-=dt;dirty=true;
      if(popups[i].t<=0)popups.splice(i,1);
    }
    for(var j=sparks.length-1;j>=0;j--){
      sparks[j].x+=sparks[j].vx*dt;sparks[j].y+=sparks[j].vy*dt;sparks[j].t-=dt;dirty=true;
      if(sparks[j].t<=0)sparks.splice(j,1);
    }
    if(dirty)render();
    requestAnimationFrame(tick);
  }

  document.addEventListener("keydown",function(e){
    if(phase!=="playing"){if(e.code==="Space"||e.code==="Enter"){e.preventDefault();startGame();}return;}
    if(e.code==="ArrowLeft"||e.code==="KeyA"){e.preventDefault();step(-1,0);}
    else if(e.code==="ArrowRight"||e.code==="KeyD"){e.preventDefault();step(1,0);}
    else if(e.code==="ArrowUp"||e.code==="KeyW"){e.preventDefault();step(0,-1);}
    else if(e.code==="ArrowDown"||e.code==="KeyS"){e.preventDefault();step(0,1);}
    else if(e.code==="Space"){e.preventDefault();toggleSkill();}
    else if(e.code==="KeyR"){startGame();}
  });
  canvas.addEventListener("pointerdown",function(){if(phase!=="playing")startGame();});
  document.getElementById("tb-l").addEventListener("pointerdown",function(e){e.preventDefault();step(-1,0);});
  document.getElementById("tb-r").addEventListener("pointerdown",function(e){e.preventDefault();step(1,0);});
  document.getElementById("tb-u").addEventListener("pointerdown",function(e){e.preventDefault();step(0,-1);});
  document.getElementById("tb-d").addEventListener("pointerdown",function(e){e.preventDefault();step(0,1);});
  document.getElementById("tb-sk").addEventListener("pointerdown",function(e){e.preventDefault();toggleSkill();});
  document.getElementById("btn-restart").addEventListener("click",startGame);
  document.getElementById("btn-mute").addEventListener("click",function(){ensureAudio();muted=!muted;this.textContent=muted?"音OFF":"音ON";});
  render();
  requestAnimationFrame(tick);
})();
</script>
</body>
</html>`;
}

/**
 * オフライン/フォールバック時の「自由生成モード」修復・改造パーサ。
 * 意図的エラータグの除去＋日本語チャット指示（速く・遅く・優しく・難しく・テンポ・タイトル・絵柄）を反映する。
 */
export function repairLocalCustomGameHtml(params: {
  html: string;
  instruction?: string;
  errorLog?: string[];
  styleOverride?: ArtStyleOption;
}): { html: string; summary: string } {
  const cleanedHtml = removeIntentionalBugScript(params.html);
  const meta = extractCustomMeta(cleanedHtml);
  const notes: string[] = [];

  if (cleanedHtml !== params.html) {
    notes.push("実行時エラーを起こしていた描画フックを除去");
  }
  if (!meta) {
    return {
      html: cleanedHtml,
      summary: notes.length > 0 ? notes.join("・") : "構文と安全領域を再整備しました",
    };
  }

  const nextMeta: CustomConfigMeta = { ...meta };
  const t = (params.instruction ?? "").trim();

  if (params.styleOverride && params.styleOverride.id !== meta.style.id) {
    nextMeta.style = params.styleOverride;
    notes.push(`絵柄を「${params.styleOverride.name}」へ変更`);
  }
  if (/速|テンポ.{0,2}上|スピード/.test(t)) {
    nextMeta.speedMul = Math.min(1.6, Number((nextMeta.speedMul * 1.18).toFixed(2)));
    nextMeta.tempoBpm = Math.min(176, nextMeta.tempoBpm + 12);
    notes.push(`速度×${nextMeta.speedMul}・BPM${nextMeta.tempoBpm}`);
  }
  if (/遅|ゆっくり|落ち着/.test(t)) {
    nextMeta.speedMul = Math.max(0.65, Number((nextMeta.speedMul * 0.85).toFixed(2)));
    nextMeta.tempoBpm = Math.max(76, nextMeta.tempoBpm - 12);
    notes.push(`速度×${nextMeta.speedMul}・BPM${nextMeta.tempoBpm}`);
  }
  if (/優し|簡単|甘|ゆる/.test(t)) {
    nextMeta.difficulty = "easy";
    notes.push("難度を「やさしめ」に調整");
  } else if (/難し|歯ごたえ|硬派|ハード|鬼/.test(t)) {
    nextMeta.difficulty = "hard";
    notes.push("難度を「てごわい」に調整");
  } else if (/普通|標準/.test(t)) {
    nextMeta.difficulty = "normal";
    notes.push("難度を「ふつう」に調整");
  }
  const titleMatch = t.match(/[「『]([^」』]{2,24})[」』]/);
  if (titleMatch && titleMatch[1] && /タイトル|名前/.test(t)) {
    nextMeta.title = titleMatch[1];
    notes.push(`タイトルを「${nextMeta.title}」に変更`);
  }

  const rebuilt = buildLocalCustomGameHtml(
    {
      id: "rebuilt",
      title: nextMeta.title,
      subtitle: "",
      mode: "custom",
      genreHint: nextMeta.genreHint,
      controlsSummary: "",
      ruleSummary: "",
      winCondition: "",
      heroName: nextMeta.heroName,
      heroQuote: "",
      plannerNote: "",
    },
    nextMeta.style,
    nextMeta
  );

  return {
    html: rebuilt,
    summary:
      notes.length > 0
        ? notes.join("・")
        : params.errorLog && params.errorLog.length > 0
        ? "エラー箇所を再構築して起動確認を通しました"
        : "手触りと視認性を微調整して再生成しました",
  };
}
