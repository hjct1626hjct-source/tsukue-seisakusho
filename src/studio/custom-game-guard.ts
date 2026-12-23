import { CUSTOM_GAME_MAX_HTML_BYTES } from "./ai-config";
import {
  CUSTOM_PROTOCOL,
  type ArtStyleOption,
  type CustomGenreHint,
  type CustomStaticCheckResult,
} from "./custom-types";

/**
 * お題から「自由生成モード」を推奨するかどうか判定する。
 * 横スクロールアクション / 見下ろしシューティング以外のジャンル（リズム・パズル・落ち物・ミニRPG等）は
 * 自動的に自由生成モードへ誘導する。
 */
export function detectCustomGenreHint(themePrompt: string): CustomGenreHint | null {
  const t = themePrompt.trim();
  if (/リズム|音ゲー|ビート|拍|演奏|太鼓|ノーツ|音楽ゲーム/.test(t)) return "rhythm";
  if (/パズル|落ち物|テトリス|ぷよ|マッチ|揃え|消す|マージ|スイカ|スライド|ナンプレ|ブロック/.test(t)) return "puzzle";
  if (/RPG|ロールプレイング|ダンジョン|探索|勇者|宿屋|冒険|宝|スライム|ターン制|剣|魔法|クエスト/.test(t)) return "rpg";
  if (/育成|経営|料理|釣り|レース|カード|クイズ|タワー|防衛|ピンボール|蛇|スネーク|タイピング|迷路|ボード|すごろく|将棋|オセロ|独自/.test(t)) return "arcade";
  return null;
}

export function shouldRecommendCustomMode(themePrompt: string): boolean {
  const t = themePrompt.trim();
  if (!t) return false;
  if (detectCustomGenreHint(t) !== null) return true;
  const isRobustExplicit = /横スクロール|ジャンプアクション|プラットフォーマー|ランアクション|アクション|見下ろし.*(シューティング|STG)|シューティング|弾幕|STG/.test(t);
  return !isRobustExplicit;
}

/**
 * アート・サウンド担当（鳴海 颯太）が提示する、配色・線幅・背景質感の異なる絵柄2案。
 * 紫〜青グラデ・ネオン・ガラス風は一切使わない。
 */
export function buildArtStyleOptions(themePrompt: string): [ArtStyleOption, ArtStyleOption] {
  const t = themePrompt.trim();

  if (/海|船|海賊|ワンピース|島|宝/.test(t)) {
    return [
      {
        id: "style-a",
        name: "航海日誌の墨彩調",
        description: "砂浜色の古紙に太めの二重墨線（2.6px）、丸っこい手描きキャラと波模様の冒険絵柄。",
        lineWidth: 2.6,
        texture: "woodcut-lines",
        soundMood: "marimba",
        characterShape: "ink-brush",
        strokeStyle: "double-ink",
        palette: {
          bg: "#F2E6CE",
          surface: "#FAF4E6",
          primary: "#C83E2B",
          secondary: "#1F5C73",
          accent: "#D9922B",
          hazard: "#8E2820",
          ink: "#2A2118",
        },
      },
      {
        id: "style-b",
        name: "夜潮のドット図案調",
        description: "深い紺碧の海図に角張ったレトロドット風の線（1.8px）、破線チョークと黄金アクセント。",
        lineWidth: 1.8,
        texture: "blueprint-grid",
        soundMood: "chiptune",
        characterShape: "sharp-pixel",
        strokeStyle: "pixel-step",
        palette: {
          bg: "#163342",
          surface: "#1F4457",
          primary: "#F2C14E",
          secondary: "#5AA3B8",
          accent: "#E06D53",
          hazard: "#D94E3B",
          ink: "#F4EFE2",
        },
      },
    ];
  }

  if (/リズム|音ゲー|ビート|音楽|夜|星|祭り/.test(t)) {
    return [
      {
        id: "style-a",
        name: "和紙と朱印の版画調",
        description: "生成り和紙に太めの二重墨線（2.5px）と丸みのある張り子風キャラ。昼の縁日に合う温かみ。",
        lineWidth: 2.5,
        texture: "paper-grain",
        soundMood: "marimba",
        characterShape: "round-chibi",
        strokeStyle: "double-ink",
        palette: {
          bg: "#F4EDE0",
          surface: "#FAF7F0",
          primary: "#C83E2B",
          secondary: "#1F5C73",
          accent: "#D98A2B",
          hazard: "#9E2A2B",
          ink: "#2A241E",
        },
      },
      {
        id: "style-b",
        name: "黒板とチョーク調",
        description: "濃緑の黒板地に細めの破線チョーク（1.8px）と切り絵風の角張りシルエット。明暗差がくっきり。",
        lineWidth: 1.8,
        texture: "chalk-dust",
        soundMood: "chiptune",
        characterShape: "sharp-pixel",
        strokeStyle: "dashed-chalk",
        palette: {
          bg: "#263632",
          surface: "#314540",
          primary: "#F2C14E",
          secondary: "#87B6C4",
          accent: "#E06D53",
          hazard: "#D94E3B",
          ink: "#F4EFE2",
        },
      },
    ];
  }

  if (/パズル|落ち物|お茶|菓子|料理|森|カフェ/.test(t)) {
    return [
      {
        id: "style-a",
        name: "陽だまりクラフト紙",
        description: "明るい生成り紙に優しい太線（2.5px）と丸みのある切り紙キャラ。落ち着いた和菓子色。",
        lineWidth: 2.5,
        texture: "paper-grain",
        soundMood: "kalimba",
        characterShape: "paper-cutout",
        strokeStyle: "solid",
        palette: {
          bg: "#F6F0E3",
          surface: "#FFFDF7",
          primary: "#2E6F4E",
          secondary: "#C4623D",
          accent: "#D99A2B",
          hazard: "#A63429",
          ink: "#2B251F",
        },
      },
      {
        id: "style-b",
        name: "青写真ノート調",
        description: "藍鉄の方眼シートに均一なドット製図線（1.6px）と角型ブロックキャラ。連鎖が一目で分かる整然さ。",
        lineWidth: 1.6,
        texture: "blueprint-grid",
        soundMood: "synth-soft",
        characterShape: "sharp-pixel",
        strokeStyle: "pixel-step",
        palette: {
          bg: "#1E4252",
          surface: "#265063",
          primary: "#F2E9D8",
          secondary: "#E09B3D",
          accent: "#D95D43",
          hazard: "#C83E2B",
          ink: "#F7F3EA",
        },
      },
    ];
  }

  if (/RPG|ダンジョン|探索|洞窟|冒険|森|城/.test(t)) {
    return [
      {
        id: "style-a",
        name: "古地図と羽ペン調",
        description: "羊皮紙に太めの二重墨線（2.5px）と丸頭巾の冒険者シルエット。手描き地図を歩く温かみ。",
        lineWidth: 2.5,
        texture: "woodcut-lines",
        soundMood: "kalimba",
        characterShape: "ink-brush",
        strokeStyle: "double-ink",
        palette: {
          bg: "#EFE4CC",
          surface: "#F9F3E5",
          primary: "#2E6F4E",
          secondary: "#8C4A32",
          accent: "#C98B27",
          hazard: "#A82E25",
          ink: "#2B2218",
        },
      },
      {
        id: "style-b",
        name: "石板と灯火ドット調",
        description: "炭灰の石板に角張ったレトロドット造形と破線チョーク（2px）。松明の琥珀が映える探索感。",
        lineWidth: 2.0,
        texture: "chalk-dust",
        soundMood: "chiptune",
        characterShape: "sharp-pixel",
        strokeStyle: "pixel-step",
        palette: {
          bg: "#2D2A26",
          surface: "#3D3832",
          primary: "#E09F3E",
          secondary: "#5B8E9B",
          accent: "#6FA17B",
          hazard: "#D4523E",
          ink: "#F5EEE0",
        },
      },
    ];
  }

  return [
    {
      id: "style-a",
      name: "制作机の紙と墨",
      description: "生成り紙にしっかりした二重墨線（2.5px）と丸みのある手描きキャラ。目が疲れにくい定番絵柄。",
      lineWidth: 2.5,
      texture: "paper-grain",
      soundMood: "marimba",
      characterShape: "round-chibi",
      strokeStyle: "double-ink",
      palette: {
        bg: "#F5EFE2",
        surface: "#FAF7F0",
        primary: "#C83E2B",
        secondary: "#1F5C73",
        accent: "#D9922B",
        hazard: "#9E2A2B",
        ink: "#2A241E",
      },
    },
    {
      id: "style-b",
      name: "方眼設計図ドット調",
      description: "薄い藍灰の方眼紙に細めの製図線（1.6px）と角張ったドット風キャラ。輪郭と判定がくっきり。",
      lineWidth: 1.6,
      texture: "blueprint-grid",
      soundMood: "chiptune",
      characterShape: "sharp-pixel",
      strokeStyle: "pixel-step",
      palette: {
        bg: "#E4ECEF",
        surface: "#F4F8F9",
        primary: "#1F5C73",
        secondary: "#B84735",
        accent: "#C98924",
        hazard: "#A62626",
        ink: "#1E282D",
      },
    },
  ];
}

export function stripMarkdownCodeFence(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:html|htm)?\s*\n([\s\S]*?)\n```$/i);
  if (fenced && fenced[1]) return fenced[1].trim();
  return trimmed;
}

const FORBIDDEN_RULES: { label: string; regex: RegExp }[] = [
  { label: "fetch()通信", regex: /\bfetch\s*\(/i },
  { label: "XMLHttpRequest通信", regex: /\bXMLHttpRequest\b/i },
  { label: "WebSocket通信", regex: /\bWebSocket\b/i },
  { label: "EventSource通信", regex: /\bEventSource\b/i },
  { label: "sendBeacon通信", regex: /\bsendBeacon\s*\(/i },
  { label: "外部script読み込み", regex: /<script\b[^>]*\bsrc\s*=/i },
  { label: "外部link読み込み", regex: /<link\b[^>]*\bhref\s*=/i },
  { label: "外部import()", regex: /\bimport\s*\(/i },
  { label: "localStorage参照", regex: /\blocalStorage\b/ },
  { label: "sessionStorage参照", regex: /\bsessionStorage\b/ },
  { label: "indexedDB参照", regex: /\bindexedDB\b/i },
  { label: "document.cookie参照", regex: /\bdocument\.cookie\b/ },
  { label: "window.top参照", regex: /\bwindow\.top\b/ },
  { label: "top.location参照", regex: /\btop\.location\b/ },
  { label: "parent.location参照", regex: /\bparent\.location\b/ },
  { label: "window.open呼び出し", regex: /\bwindow\.open\s*\(/ },
  { label: "eval実行", regex: /\beval\s*\(/ },
  { label: "new Function実行", regex: /\bnew\s+Function\b/ },
  { label: "CSS @import外部読込", regex: /@import\s+(?:url\s*\(|["'])/i },
];

/**
 * サーバー側・クライアント側共通の静的安全性検査。
 * 外部通信・外部CDN・ストレージ・サンドボックス脱出・eval等を弾く。
 */
export function validateCustomGameHtml(rawHtml: string): CustomStaticCheckResult {
  const html = stripMarkdownCodeFence(rawHtml);
  const bytes = new TextEncoder().encode(html).byteLength;
  const issues: string[] = [];

  if (!html || html.length < 120) {
    issues.push("HTML本文が短すぎます");
  }
  if (bytes > CUSTOM_GAME_MAX_HTML_BYTES) {
    issues.push(`HTMLサイズが上限（${Math.round(CUSTOM_GAME_MAX_HTML_BYTES / 1000)}KB）を超えています`);
  }
  if (!/<canvas\b/i.test(html)) {
    issues.push("<canvas> 要素が含まれていません");
  }
  if (!/<script\b/i.test(html)) {
    issues.push("<script> 要素が含まれていません");
  }

  // Strip harmless SVG namespace URI before checking external URLs
  const sanitizedForUrlCheck = html.replace(/http:\/\/www\.w3\.org\/2000\/svg/gi, "");
  if (/https?:\/\//i.test(sanitizedForUrlCheck)) {
    issues.push("外部URL（http:// または https://）が含まれています");
  }

  // Strip HTML comments before pattern checks
  const withoutHtmlComments = html.replace(/<!--[\s\S]*?-->/g, "");
  for (const rule of FORBIDDEN_RULES) {
    if (rule.regex.test(withoutHtmlComments)) {
      issues.push(`禁止パターンを検出: ${rule.label}`);
    }
  }

  return {
    ok: issues.length === 0,
    html,
    issues,
    bytes,
  };
}

/**
 * 隔離 iframe でのプレビュー・自動検証時にのみ注入する軽量プローブスクリプト。
 * window.onerror / unhandledrejection / Canvas白紙・黒画面判定 / postMessage ping応答 / 疑似キー入力を行う。
 * 単体HTML書き出し時には注入しない（またはそのまま安全なスタンドアロンHTMLを書き出す）。
 */
export function injectCustomGameHarness(cleanHtml: string): string {
  const harnessScript = `<script data-tsukue-harness="1">
(function(){
  var PROTO=${JSON.stringify(CUSTOM_PROTOCOL)};
  var startMs=Date.now();
  var frameCount=0;
  var origRaf=window.requestAnimationFrame;
  if(typeof origRaf==="function"){
    window.requestAnimationFrame=function(cb){
      return origRaf.call(window,function(ts){
        frameCount++;
        return cb(ts);
      });
    };
  }
  function send(msg){
    try{
      if(window.parent&&window.parent!==window){
        window.parent.postMessage(msg,"*");
      }
    }catch(_e){}
  }
  window.addEventListener("error",function(ev){
    var m=(ev&&ev.message)||"実行時エラー";
    send({protocol:PROTO,type:"CUSTOM_ERROR",kind:"error",message:String(m).slice(0,300)});
  });
  window.addEventListener("unhandledrejection",function(ev){
    var r=ev&&ev.reason;
    var m=(r&&r.message)?r.message:String(r||"未処理Promise拒否");
    send({protocol:PROTO,type:"CUSTOM_ERROR",kind:"rejection",message:String(m).slice(0,300)});
  });
  function checkBlank(canvas){
    try{
      if(!canvas||canvas.width<=0||canvas.height<=0)return true;
      var off=document.createElement("canvas");
      off.width=16;off.height=16;
      var oc=off.getContext("2d");
      if(!oc)return false;
      oc.drawImage(canvas,0,0,16,16);
      var data=oc.getImageData(0,0,16,16).data;
      var r0=data[0],g0=data[1],b0=data[2],a0=data[3];
      var diffCount=0;
      for(var i=4;i<data.length;i+=4){
        if(Math.abs(data[i]-r0)+Math.abs(data[i+1]-g0)+Math.abs(data[i+2]-b0)+Math.abs(data[i+3]-a0)>18){
          diffCount++;
          if(diffCount>=4)return false;
        }
      }
      return true;
    }catch(_e){
      return false;
    }
  }
  function emitProbe(){
    var c=document.querySelector("canvas");
    var has=!!c;
    var cw=has?Math.round(c.width||c.clientWidth||0):0;
    var ch=has?Math.round(c.height||c.clientHeight||0):0;
    send({
      protocol:PROTO,
      type:"CUSTOM_PROBE",
      hasCanvas:has,
      canvasWidth:cw,
      canvasHeight:ch,
      isBlank:has?checkBlank(c):true,
      frameCount:frameCount,
      elapsedMs:Date.now()-startMs
    });
  }
  window.addEventListener("message",function(ev){
    if(ev.source!==window.parent)return;
    var d=ev.data;
    if(!d||d.protocol!==PROTO)return;
    if(d.type==="CUSTOM_PING"){
      send({protocol:PROTO,type:"CUSTOM_PONG",elapsedMs:Date.now()-startMs});
      emitProbe();
    }else if(d.type==="CUSTOM_REQUEST_PROBE"){
      emitProbe();
    }else if(d.type==="CUSTOM_SIMULATE_INPUT"&&typeof d.key==="string"){
      try{
        var down=new KeyboardEvent("keydown",{key:d.key,code:d.key===" "?"Space":d.key,bubbles:true});
        var up=new KeyboardEvent("keyup",{key:d.key,code:d.key===" "?"Space":d.key,bubbles:true});
        document.dispatchEvent(down);
        window.dispatchEvent(down);
        setTimeout(function(){document.dispatchEvent(up);window.dispatchEvent(up);},60);
      }catch(_e){}
    }
  });
  var probes=0;
  var timer=setInterval(function(){
    emitProbe();
    probes++;
    if(probes>=8)clearInterval(timer);
  },550);
  if(document.readyState==="loading"){
    document.addEventListener("DOMContentLoaded",function(){setTimeout(emitProbe,150);});
  }else{
    setTimeout(emitProbe,150);
  }
})();
</script>`;

  if (/<head\b[^>]*>/i.test(cleanHtml)) {
    return cleanHtml.replace(/<head\b[^>]*>/i, (m) => `${m}\n${harnessScript}`);
  }
  if (/<body\b[^>]*>/i.test(cleanHtml)) {
    return cleanHtml.replace(/<body\b[^>]*>/i, (m) => `${m}\n${harnessScript}`);
  }
  return `${harnessScript}\n${cleanHtml}`;
}

/**
 * 意図的に実行時エラーを含むHTMLを作って「自動検証→犬飼差し戻し→瀬戸修復→合格」を実演するためのヘルパー。
 */
export function injectIntentionalBugIntoHtml(cleanHtml: string): string {
  const bugScript = `<script data-tsukue-demo-bug="1">
setTimeout(function(){
  var brokenRef = null;
  brokenRef.drawMissingLayer();
}, 220);
</script>`;
  if (/<\/body>/i.test(cleanHtml)) {
    return cleanHtml.replace(/<\/body>/i, `${bugScript}\n</body>`);
  }
  return `${cleanHtml}\n${bugScript}`;
}

export function removeIntentionalBugScript(html: string): string {
  return html.replace(/<script\s+data-tsukue-demo-bug="1">[\s\S]*?<\/script>\s*/gi, "");
}
