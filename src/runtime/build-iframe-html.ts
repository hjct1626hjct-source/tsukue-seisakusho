import type { GameSpec } from "@/game-core";
import { STANDALONE_RUNTIME_JS } from "./generated-runtime-bundle";
import type { RuntimeMode } from "./protocol";

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeJsonForScript(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
}

const RUNTIME_CSS = `
  * { box-sizing: border-box; margin: 0; padding: 0; -webkit-tap-highlight-color: transparent; }
  html, body {
    width: 100%; height: 100%;
    background: #2A241E;
    color: #FAF7F0;
    font-family: "Noto Sans JP", "Hiragino Kaku Gothic ProN", sans-serif;
    overflow: hidden;
    user-select: none;
    touch-action: manipulation;
  }
  .shell {
    display: flex; flex-direction: column; width: 100%; height: 100%;
    align-items: center; justify-content: center; gap: 6px; padding: 6px;
  }
  canvas {
    width: 100%;
    max-width: 100%;
    max-height: calc(100% - 58px);
    aspect-ratio: 640 / 540;
    object-fit: contain;
    background: #F4ECE0;
    border: 2px solid #4A4035;
    border-radius: 4px;
    display: block;
    outline: none;
  }
  .standalone-head {
    width: 100%; max-width: 680px;
    display: flex; align-items: center; justify-content: space-between; gap: 8px;
    padding: 6px 10px;
    background: #3A3229; border: 1px solid #594D40; border-radius: 4px;
    font-size: 12px;
  }
  .standalone-title { font-weight: 700; color: #FAF7F0; }
  .standalone-actions { display: flex; gap: 6px; align-items: center; }
  .s-btn {
    border: 1px solid #756555; background: #FAF7F0; color: #2A241E;
    padding: 3px 10px; border-radius: 3px; font-size: 11px; font-weight: 700; cursor: pointer;
  }
  .touch-controls {
    width: 100%; max-width: 640px;
    display: flex; justify-content: space-between; align-items: center; gap: 4px;
    padding: 2px 0;
  }
  .pad-group { display: flex; gap: 4px; align-items: center; }
  .t-btn {
    min-width: 34px; height: 36px; border-radius: 6px;
    border: 1.5px solid #6E6050; background: #FAF7F0; color: #2A241E;
    font-size: 12px; font-weight: 700; cursor: pointer; padding: 0 5px;
    box-shadow: 0 2px 0 #1A1510;
  }
  .t-btn.active, .t-btn:active {
    transform: translateY(2px);
    box-shadow: none;
    background: #D9922B;
    color: #2A241E;
  }
  .t-btn.primary { background: #C83E2B; color: #FAF7F0; border-color: #8A2518; min-width: 48px; }
  .t-btn.secondary { background: #1F5C73; color: #FAF7F0; border-color: #133B4A; min-width: 44px; }
  .touch-controls[data-genre="platformer"] .shooter-only { display: none; }
  .touch-controls[data-genre="shooter"] .plat-only { display: none; }
  @media (min-width: 500px) and (hover: hover) and (pointer: fine) {
    canvas { max-height: 100%; }
    .touch-controls.auto-hide { display: none; }
  }
`;

export function buildIframeSrcDoc(
  spec: GameSpec,
  options: { mode: RuntimeMode; muted: boolean }
): string {
  return `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, user-scalable=no" />
<title>${escapeHtml(spec.title)}</title>
<style>${RUNTIME_CSS}</style>
</head>
<body>
<div class="shell">
  <canvas id="game-canvas" tabindex="0" aria-label="${escapeHtml(spec.title)} ゲーム画面"></canvas>
  <div id="touch-controls" class="touch-controls auto-hide" data-genre="${spec.genre}">
    <div class="pad-group">
      <button type="button" class="t-btn" id="btn-left" aria-label="左">◀</button>
      <button type="button" class="t-btn shooter-only" id="btn-up" aria-label="上">▲</button>
      <button type="button" class="t-btn shooter-only" id="btn-down" aria-label="下">▼</button>
      <button type="button" class="t-btn" id="btn-right" aria-label="右">▶</button>
    </div>
    <div class="pad-group">
      <button type="button" class="t-btn secondary shooter-only" id="btn-dash">回避</button>
      <button type="button" class="t-btn primary plat-only" id="btn-jump">跳ぶ</button>
      <button type="button" class="t-btn primary shooter-only" id="btn-fire">撃つ</button>
    </div>
  </div>
</div>
<script>
window.__TSUKUE_INITIAL_SPEC__ = ${safeJsonForScript(spec)};
window.__TSUKUE_INITIAL_MODE__ = ${safeJsonForScript(options.mode)};
window.__TSUKUE_INITIAL_MUTED__ = ${safeJsonForScript(options.muted)};
window.__TSUKUE_STANDALONE__ = false;
</script>
<script>${STANDALONE_RUNTIME_JS}</script>
</body>
</html>`;
}

export function buildExportableSingleHtml(spec: GameSpec): string {
  const hint =
    spec.genre === "platformer"
      ? "操作：←→ / A・D 移動、スペース / ↑ / W ジャンプ、R やり直し"
      : "操作：矢印 / WASD 移動（自動連射）、Shift / X 無敵ダッシュ、R やり直し";

  return `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, user-scalable=no" />
<title>${escapeHtml(spec.title)} — つくえ製作所</title>
<style>${RUNTIME_CSS}
  body { background: #EDE6D8; color: #2A241E; }
  .shell { max-width: 720px; margin: 0 auto; padding: 12px; gap: 8px; }
  .standalone-foot { font-size: 11px; color: #5C5248; text-align: center; }
  canvas { box-shadow: 0 6px 20px rgba(42, 36, 30, 0.14); max-height: calc(100% - 110px); }
</style>
</head>
<body>
<div class="shell">
  <header class="standalone-head">
    <div>
      <div class="standalone-title">${escapeHtml(spec.title)}</div>
      <div id="standalone-score">SCORE 0</div>
    </div>
    <div class="standalone-actions">
      <button type="button" id="standalone-mute" class="s-btn">音ON</button>
      <button type="button" id="standalone-restart" class="s-btn">やり直し</button>
    </div>
  </header>
  <canvas id="game-canvas" tabindex="0" aria-label="${escapeHtml(spec.title)}"></canvas>
  <div id="touch-controls" class="touch-controls" data-genre="${spec.genre}">
    <div class="pad-group">
      <button type="button" class="t-btn" id="btn-left" aria-label="左">◀</button>
      <button type="button" class="t-btn shooter-only" id="btn-up" aria-label="上">▲</button>
      <button type="button" class="t-btn shooter-only" id="btn-down" aria-label="下">▼</button>
      <button type="button" class="t-btn" id="btn-right" aria-label="右">▶</button>
    </div>
    <div class="pad-group">
      <button type="button" class="t-btn secondary shooter-only" id="btn-dash">回避</button>
      <button type="button" class="t-btn primary plat-only" id="btn-jump">跳ぶ</button>
      <button type="button" class="t-btn primary shooter-only" id="btn-fire">撃つ</button>
    </div>
  </div>
  <p class="standalone-foot">${escapeHtml(hint)} ｜ つくえ製作所 書き出し版</p>
</div>
<script>
window.__TSUKUE_INITIAL_SPEC__ = ${safeJsonForScript(spec)};
window.__TSUKUE_INITIAL_MODE__ = "play";
window.__TSUKUE_INITIAL_MUTED__ = false;
window.__TSUKUE_STANDALONE__ = true;
</script>
<script>${STANDALONE_RUNTIME_JS}</script>
</body>
</html>`;
}
