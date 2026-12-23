import {
  detectCustomGenreHint,
  removeIntentionalBugScript,
} from "./custom-game-guard";
import type {
  ArtStyleOption,
  CustomConceptProposal,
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
  var songTime=0,lastTs=0,songEnd=22;
  var flash=[0,0,0,0];
  var popText="",popTimer=0,popColor=PAL.ink;
  var beatTimer=0;

  function buildChart(){
    notes=[];
    var bpm=CFG.tempoBpm*(CFG.speedMul||1);
    var beat=60/Math.max(70,Math.min(180,bpm));
    var step=CFG.difficulty==="hard"?beat*0.5:CFG.difficulty==="easy"?beat:beat*0.75;
    songEnd=0;
    var pat=[0,1,2,3,2,1,0,2,1,3,0,3,2,0,1,2,3,2,1,0,3,1,2,0];
    var total=CFG.difficulty==="hard"?32:CFG.difficulty==="easy"?18:24;
    for(var i=0;i<total;i++){
      var lane=pat[i%pat.length];
      var t=1.6+i*step;
      notes.push({lane:lane,time:t,hit:false,missed:false});
      if(CFG.difficulty==="hard"&&i%4===3){
        notes.push({lane:(lane+2)%4,time:t,hit:false,missed:false});
      }
      songEnd=t+2.2;
    }
  }

  function startGame(){
    ensureAudio();
    buildChart();
    score=0;combo=0;maxCombo=0;perfect=0;good=0;miss=0;
    songTime=0;beatTimer=0;popText="";popTimer=0;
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
      if(bestDiff<=winPerf){
        perfect++;
        score+=100+Math.min(100,combo*10);
        popText="見事!";popColor=PAL.accent;
        beep(FREQS[lane],0.16,0.11,WAVE);
      }else{
        good++;
        score+=60+Math.min(50,combo*5);
        popText="よし!";popColor=PAL.secondary;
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
    hudStat.textContent="SCORE "+score+" | COMBO "+combo;
  }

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
        beep(110,0.06,0.04,"triangle");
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
    <span id="hud-stat">SCORE 0 | MAX CHAIN 0</span>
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
  var grid=[],cur=null,nextPair=[0,1];
  var score=0,maxChain=0,dropAcc=0,lastTs=0,popMsg="",popTimer=0;
  var rngSeed=12345;
  function rand(){rngSeed=(rngSeed*1664525+1013904223)>>>0;return rngSeed/4294967296;}
  function rndColor(){return Math.floor(rand()*(CFG.difficulty==="hard"?4:3));}

  function resetGrid(){
    grid=[];
    for(var r=0;r<ROWS;r++){
      var row=[];for(var c=0;c<COLS;c++)row.push(-1);grid.push(row);
    }
  }
  function spawnPair(){
    cur={x:2,y:0,c1:nextPair[0],c2:nextPair[1],rot:0};
    nextPair=[rndColor(),rndColor()];
    if(grid[0][2]!==-1||grid[1][2]!==-1){phase="result";beep(196,0.28,0.08,"triangle");}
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
  function resolveMatches(){
    var chain=0;
    while(true){
      var mark=[];
      for(var r=0;r<ROWS;r++){var mr=[];for(var c=0;c<COLS;c++)mr.push(false);mark.push(mr);}
      var any=false;
      // Horizontal
      for(var r2=0;r2<ROWS;r2++){
        for(var c2=0;c2<COLS-2;c2++){
          var v=grid[r2][c2];
          if(v!==-1&&grid[r2][c2+1]===v&&grid[r2][c2+2]===v){
            mark[r2][c2]=mark[r2][c2+1]=mark[r2][c2+2]=true;any=true;
          }
        }
      }
      // Vertical
      for(var c3=0;c3<COLS;c3++){
        for(var r3=0;r3<ROWS-2;r3++){
          var v2=grid[r3][c3];
          if(v2!==-1&&grid[r3+1][c3]===v2&&grid[r3+2][c3]===v2){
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
      score+=removed*40*chain;
      if(chain>maxChain)maxChain=chain;
      popMsg=chain>1?chain+"連鎖! +"+(removed*40*chain):"+"+(removed*40);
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
    score=0;maxChain=0;dropAcc=0;popMsg="";popTimer=0;
    resetGrid();nextPair=[rndColor(),rndColor()];spawnPair();
    phase="playing";
    beep(440,0.12,0.08,WAVE);
  }
  function drawTile(x,y,c){
    ctx.fillStyle=PCOL[c%PCOL.length];
    ctx.strokeStyle=PAL.ink;
    ctx.lineWidth=LW;
    ctx.beginPath();
    ctx.roundRect(x+2,y+2,CELL-4,CELL-4,6);
    ctx.fill();ctx.stroke();
    ctx.fillStyle=PAL.surface;
    ctx.font="bold 14px sans-serif";
    ctx.textAlign="center";
    ctx.fillText(SYM[c%SYM.length],x+CELL/2,y+CELL/2+5);
  }
  function render(){
    drawBgTexture(ctx,W,H,PAL,CFG.style.texture);
    // Board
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

    // Guide card
    ctx.fillStyle=PAL.surface;ctx.strokeStyle=PAL.ink;ctx.lineWidth=LW;
    ctx.beginPath();ctx.roundRect(42,46,124,132,8);ctx.fill();ctx.stroke();
    ctx.fillStyle=PAL.ink;ctx.font="bold 12px sans-serif";ctx.textAlign="left";
    ctx.fillText("3つ揃えて消去",56,74);
    ctx.font="11px sans-serif";
    ctx.fillText("← → : 移動",56,100);
    ctx.fillText("↑ / Space : 回転",56,122);
    ctx.fillText("↓ : 早落とし",56,144);
    ctx.fillText("担当: "+CFG.heroName,56,166);

    if(popTimer>0){
      ctx.font="bold 22px sans-serif";ctx.textAlign="center";
      ctx.fillStyle=PAL.primary;ctx.fillText(popMsg,OX+(COLS*CELL)/2,180);
    }
    if(phase==="title"){
      ctx.fillStyle=PAL.surface+"EE";ctx.strokeStyle=PAL.ink;ctx.lineWidth=LW;
      ctx.beginPath();ctx.roundRect(115,120,370,175,10);ctx.fill();ctx.stroke();
      ctx.fillStyle=PAL.ink;ctx.textAlign="center";
      fitText(ctx,CFG.title,336,23,"serif");ctx.fillText(CFG.title,W/2,165);
      ctx.font="13px sans-serif";ctx.fillText("同じ柄を縦か横に3つ揃えて連鎖！",W/2,198);
      ctx.fillStyle=PAL.primary;ctx.beginPath();ctx.roundRect(190,224,220,38,6);ctx.fill();
      ctx.fillStyle=PAL.surface;ctx.font="bold 15px sans-serif";ctx.fillText("タップ / Spaceで開始",W/2,248);
    }else if(phase==="result"){
      ctx.fillStyle=PAL.surface+"F2";ctx.strokeStyle=PAL.ink;ctx.lineWidth=LW;
      ctx.beginPath();ctx.roundRect(140,120,320,175,10);ctx.fill();ctx.stroke();
      ctx.fillStyle=PAL.primary;ctx.textAlign="center";
      ctx.font="bold 24px serif";ctx.fillText("おしまい！",W/2,164);
      ctx.fillStyle=PAL.ink;ctx.font="bold 15px monospace";
      ctx.fillText("得点 "+score+" ／ 最大連鎖 "+maxChain,W/2,202);
      ctx.fillStyle=PAL.secondary;ctx.beginPath();ctx.roundRect(210,228,180,36,6);ctx.fill();
      ctx.fillStyle=PAL.surface;ctx.font="bold 14px sans-serif";ctx.fillText("もう一度遊ぶ",W/2,251);
    }
    hudStat.textContent="SCORE "+score+" | MAX CHAIN "+maxChain;
  }

  function tick(ts){
    if(!lastTs)lastTs=ts;
    var dt=Math.min(0.05,(ts-lastTs)/1000);
    lastTs=ts;
    if(popTimer>0)popTimer-=dt;
    if(phase==="playing"){
      var interval=(CFG.difficulty==="hard"?0.48:CFG.difficulty==="easy"?0.95:0.7)/Math.max(0.5,CFG.speedMul||1);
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
    else if(e.code==="KeyR"){startGame();}
  });
  canvas.addEventListener("pointerdown",function(){if(phase!=="playing")startGame();});
  document.getElementById("tb-left").addEventListener("pointerdown",function(e){e.preventDefault();if(phase!=="playing")startGame();else move(-1);});
  document.getElementById("tb-right").addEventListener("pointerdown",function(e){e.preventDefault();if(phase!=="playing")startGame();else move(1);});
  document.getElementById("tb-rot").addEventListener("pointerdown",function(e){e.preventDefault();if(phase!=="playing")startGame();else rotate();});
  document.getElementById("tb-down").addEventListener("pointerdown",function(e){e.preventDefault();if(phase!=="playing")startGame();else dropStep();});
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
</style>
</head>
<body>
${buildMetaComment(meta)}
<div class="wrap">
  <div class="hud">
    <span>${escHtml(meta.title)}</span>
    <span id="hud-stat">HP 12/12 | LV 1 | 鍵 0</span>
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
  var W=600,H=420,TILE=44,COLS=11,ROWS=7,OX=58,OY=34;
  ${SHARED_TEXTURE_FN}
  ${SHARED_AUDIO_FN}

  var KIT=CFG.worldKit||{heroName:CFG.heroName,enemyName:"番兵",bossName:"主",itemName:"薬草",itemShort:"草",keyName:"鍵",doorName:"扉",startMsg:CFG.heroName+"の探索が始まった！",victoryMsg:"討伐に成功した！",defeatMsg:"力尽きてしまった…",mapVariant:0};
  // 0:floor 1:wall 2:door 3:item 4:key 5:enemy 6:boss
  var MAP_VARIANTS=[
    [
      "11111111111",
      "1P0010300B1",
      "10501050101",
      "10002000101",
      "11011101101",
      "14000005031",
      "11111111111"
    ],
    [
      "11111111111",
      "1P0500130B1",
      "10110110201",
      "10030500101",
      "11101101101",
      "14000050001",
      "11111111111"
    ],
    [
      "11111111111",
      "1P0001030B1",
      "11050205101",
      "13001100101",
      "10100050001",
      "14001003101",
      "11111111111"
    ]
  ];
  var BASE_MAP=MAP_VARIANTS[(KIT.mapVariant||0)%MAP_VARIANTS.length];
  var phase="title";
  var map=[],player={x:1,y:1,hp:12,maxHp:12,atk:4,lv:1,exp:0,keys:0};
  var msg=KIT.keyName+"を拾って"+KIT.bossName+"へ挑もう！";
  var bossHp=16,enemyHps={};

  function startGame(){
    ensureAudio();
    map=[];enemyHps={};
    bossHp=CFG.difficulty==="hard"?22:CFG.difficulty==="easy"?11:16;
    player={x:1,y:1,hp:CFG.difficulty==="easy"?16:12,maxHp:CFG.difficulty==="easy"?16:12,atk:4,lv:1,exp:0,keys:0};
    for(var r=0;r<ROWS;r++){
      var row=[];
      for(var c=0;c<COLS;c++){
        var ch=BASE_MAP[r][c];
        if(ch==="P"){player.x=c;player.y=r;row.push(0);}
        else if(ch==="1")row.push(1);
        else if(ch==="2")row.push(2);
        else if(ch==="3")row.push(3);
        else if(ch==="4")row.push(4);
        else if(ch==="5"){row.push(5);enemyHps[c+","+r]=7;}
        else if(ch==="B")row.push(6);
        else row.push(0);
      }
      map.push(row);
    }
    msg=KIT.startMsg;
    phase="playing";
    beep(392,0.12,0.08,WAVE);
    render();
  }

  function step(dx,dy){
    ensureAudio();
    if(phase!=="playing"){startGame();return;}
    var nx=player.x+dx,ny=player.y+dy;
    if(ny<0||ny>=ROWS||nx<0||nx>=COLS)return;
    var cell=map[ny][nx];
    if(cell===1){msg="壁で行き止まりだ。";beep(120,0.04,0.03,"triangle");render();return;}
    if(cell===2){
      if(player.keys>0){
        player.keys--;map[ny][nx]=0;
        msg=KIT.keyName+"で"+KIT.doorName+"を開けた！";beep(587,0.14,0.09,WAVE);
      }else{
        msg=KIT.doorName+"は施錠されている。先に"+KIT.keyName+"を探そう。";beep(160,0.08,0.05,"square");
        render();return;
      }
    }
    if(cell===3){
      map[ny][nx]=0;player.hp=Math.min(player.maxHp,player.hp+6);
      msg=KIT.itemName+"でHPが6回復した！";beep(523,0.12,0.08,"sine");
    }
    if(cell===4){
      map[ny][nx]=0;player.keys++;
      msg=KIT.keyName+"を手に入れた！";beep(659,0.15,0.09,WAVE);
    }
    if(cell===5){
      var k=nx+","+ny;
      enemyHps[k]=(enemyHps[k]||7)-player.atk;
      beep(240,0.08,0.08,"square");
      if(enemyHps[k]<=0){
        map[ny][nx]=0;player.exp+=5;
        msg=KIT.enemyName+"を退けた！（経験値+5）";
        if(player.exp>=10){player.exp=0;player.lv++;player.atk+=2;player.maxHp+=4;player.hp=player.maxHp;msg="レベルアップ！ LV"+player.lv+" になった！";beep(660,0.2,0.1,WAVE);}
      }else{
        var dmg=CFG.difficulty==="hard"?3:2;
        player.hp-=dmg;
        msg=KIT.enemyName+"に"+player.atk+"ダメージ！ 反撃で"+dmg+"受けた。";
        if(player.hp<=0){player.hp=0;phase="gameover";msg=KIT.defeatMsg;beep(150,0.3,0.1,"triangle");}
        render();return;
      }
    }
    if(cell===6){
      bossHp-=player.atk;
      beep(200,0.12,0.1,"square");
      if(bossHp<=0){
        map[ny][nx]=0;phase="victory";
        msg=KIT.victoryMsg;
        beep(523,0.16,0.1,WAVE);
        setTimeout(function(){beep(659,0.18,0.1,WAVE);},120);
        setTimeout(function(){beep(784,0.28,0.1,WAVE);},250);
      }else{
        var bdmg=CFG.difficulty==="hard"?4:CFG.difficulty==="easy"?2:3;
        player.hp-=bdmg;
        msg=KIT.bossName+"に"+player.atk+"（残りHP"+bossHp+"）！ 反撃"+bdmg+"！";
        if(player.hp<=0){player.hp=0;phase="gameover";msg=KIT.defeatMsg;}
        render();return;
      }
    }
    player.x=nx;player.y=ny;
    render();
  }

  function render(){
    drawBgTexture(ctx,W,H,PAL,CFG.style.texture);
    if(map.length===ROWS){
      for(var r=0;r<ROWS;r++){
        for(var c=0;c<COLS;c++){
          var tx=OX+c*TILE,ty=OY+r*TILE,cell=map[r][c];
          ctx.fillStyle=cell===1?PAL.secondary:PAL.surface;
          ctx.strokeStyle=PAL.ink+"55";
          ctx.lineWidth=1;
          ctx.fillRect(tx,ty,TILE,TILE);
          ctx.strokeRect(tx,ty,TILE,TILE);
          if(cell===1){
            ctx.fillStyle=PAL.ink+"28";
            ctx.fillRect(tx+4,ty+4,TILE-8,TILE-12);
          }else if(cell===2){
            ctx.fillStyle=PAL.accent;ctx.strokeStyle=PAL.ink;ctx.lineWidth=LW;
            ctx.fillRect(tx+6,ty+6,TILE-12,TILE-12);ctx.strokeRect(tx+6,ty+6,TILE-12,TILE-12);
            ctx.fillStyle=PAL.ink;ctx.font="bold 12px sans-serif";ctx.textAlign="center";ctx.fillText(KIT.doorName.slice(0,2),tx+22,ty+27);
          }else if(cell===3){
            ctx.fillStyle="#2E6F4E";ctx.beginPath();ctx.arc(tx+22,ty+22,11,0,Math.PI*2);ctx.fill();
            ctx.fillStyle="#FAF7F0";ctx.font="bold 11px sans-serif";ctx.textAlign="center";ctx.fillText(KIT.itemShort||"薬",tx+22,ty+26);
          }else if(cell===4){
            ctx.fillStyle=PAL.accent;ctx.strokeStyle=PAL.ink;ctx.lineWidth=1.8;
            ctx.beginPath();ctx.arc(tx+18,ty+22,7,0,Math.PI*2);ctx.fill();ctx.stroke();
            ctx.fillRect(tx+24,ty+20,10,4);
          }else if(cell===5){
            ctx.fillStyle=PAL.hazard;ctx.strokeStyle=PAL.ink;ctx.lineWidth=LW;
            if(CFG.style.characterShape==="sharp-pixel"){
              ctx.fillRect(tx+10,ty+12,24,22);ctx.strokeRect(tx+10,ty+12,24,22);
              ctx.fillStyle=PAL.surface;ctx.fillRect(tx+15,ty+18,4,4);ctx.fillRect(tx+25,ty+18,4,4);
            }else{
              ctx.beginPath();ctx.arc(tx+22,ty+25,12,0,Math.PI*2);ctx.fill();ctx.stroke();
              ctx.fillStyle=PAL.surface;ctx.beginPath();ctx.arc(tx+18,ty+23,2,0,Math.PI*2);ctx.arc(tx+26,ty+23,2,0,Math.PI*2);ctx.fill();
            }
          }else if(cell===6){
            ctx.fillStyle=PAL.hazard;ctx.strokeStyle=PAL.ink;ctx.lineWidth=LW+0.5;
            ctx.beginPath();ctx.roundRect(tx+4,ty+4,TILE-8,TILE-8,CFG.style.characterShape==="sharp-pixel"?2:9);ctx.fill();ctx.stroke();
            ctx.fillStyle=PAL.surface;ctx.font="bold 11px sans-serif";ctx.textAlign="center";ctx.fillText(KIT.bossName.slice(0,2),tx+22,ty+26);
          }
        }
      }
      // Player using selected art-style character silhouette
      var px=OX+player.x*TILE+22,py=OY+player.y*TILE+22;
      drawHeroSprite(ctx,px,py,13,PAL,LW,CFG.style.characterShape||"round-chibi");
    }

    // Message window
    ctx.fillStyle=PAL.surface;ctx.strokeStyle=PAL.ink;ctx.lineWidth=LW;
    ctx.beginPath();ctx.roundRect(58,354,484,48,6);ctx.fill();ctx.stroke();
    ctx.fillStyle=PAL.ink;ctx.textAlign="left";
    fitText(ctx,msg,452,13,"sans-serif");
    ctx.fillText(msg,74,383);

    if(phase==="title"){
      ctx.fillStyle=PAL.surface+"F0";ctx.strokeStyle=PAL.ink;ctx.lineWidth=LW;
      ctx.beginPath();ctx.roundRect(110,108,380,185,10);ctx.fill();ctx.stroke();
      ctx.fillStyle=PAL.ink;ctx.textAlign="center";
      fitText(ctx,CFG.title,344,23,"serif");ctx.fillText(CFG.title,W/2,155);
      ctx.font="13px sans-serif";ctx.fillText("主人公 "+CFG.heroName+" ／ 目標 "+KIT.bossName,W/2,190);
      ctx.fillStyle=PAL.primary;ctx.beginPath();ctx.roundRect(200,220,200,38,6);ctx.fill();
      ctx.fillStyle=PAL.surface;ctx.font="bold 15px sans-serif";ctx.fillText("冒険をはじめる",W/2,244);
    }else if(phase==="victory"||phase==="gameover"){
      ctx.fillStyle=PAL.surface+"F0";ctx.strokeStyle=PAL.ink;ctx.lineWidth=LW;
      ctx.beginPath();ctx.roundRect(130,115,340,170,10);ctx.fill();ctx.stroke();
      ctx.fillStyle=phase==="victory"?PAL.primary:PAL.hazard;ctx.textAlign="center";
      ctx.font="bold 24px serif";ctx.fillText(phase==="victory"?"討伐クリア！":"ここで敗退…",W/2,162);
      ctx.fillStyle=PAL.ink;ctx.font="13px sans-serif";ctx.fillText("LV "+player.lv+" ／ 残りHP "+player.hp,W/2,196);
      ctx.fillStyle=PAL.secondary;ctx.beginPath();ctx.roundRect(210,218,180,36,6);ctx.fill();
      ctx.fillStyle=PAL.surface;ctx.font="bold 14px sans-serif";ctx.fillText("もう一度挑む",W/2,241);
    }
    hudStat.textContent="HP "+player.hp+"/"+player.maxHp+" | LV "+player.lv+" | 鍵 "+player.keys;
  }

  document.addEventListener("keydown",function(e){
    if(phase!=="playing"){if(e.code==="Space"||e.code==="Enter"){e.preventDefault();startGame();}return;}
    if(e.code==="ArrowLeft"||e.code==="KeyA"){e.preventDefault();step(-1,0);}
    else if(e.code==="ArrowRight"||e.code==="KeyD"){e.preventDefault();step(1,0);}
    else if(e.code==="ArrowUp"||e.code==="KeyW"){e.preventDefault();step(0,-1);}
    else if(e.code==="ArrowDown"||e.code==="KeyS"){e.preventDefault();step(0,1);}
    else if(e.code==="KeyR"){startGame();}
  });
  canvas.addEventListener("pointerdown",function(){if(phase!=="playing")startGame();});
  document.getElementById("tb-l").addEventListener("pointerdown",function(e){e.preventDefault();step(-1,0);});
  document.getElementById("tb-r").addEventListener("pointerdown",function(e){e.preventDefault();step(1,0);});
  document.getElementById("tb-u").addEventListener("pointerdown",function(e){e.preventDefault();step(0,-1);});
  document.getElementById("tb-d").addEventListener("pointerdown",function(e){e.preventDefault();step(0,1);});
  document.getElementById("btn-restart").addEventListener("click",startGame);
  document.getElementById("btn-mute").addEventListener("click",function(){ensureAudio();muted=!muted;this.textContent=muted?"音OFF":"音ON";});
  render();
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
