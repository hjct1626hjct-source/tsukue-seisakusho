import {
  injectCustomGameHarness,
  validateCustomGameHtml,
} from "./custom-game-guard";
import {
  CUSTOM_PROTOCOL,
  parseCustomToStudioMessage,
  type CustomVerificationReport,
} from "./custom-types";

/**
 * 単体HTMLゲームを実際に隔離 `<iframe sandbox="allow-scripts">` へ読み込み、
 * - 静的安全性検査（禁止API・外部URL）
 * - window.onerror / unhandledrejection
 * - Canvas存在・白紙/黒画面判定・フレーム進行
 * - postMessage ping/pong 応答
 * - 疑似キー入力（Space / ArrowRight）後も落ちないか
 * を実測してレポートを返す。
 */
export async function verifyCustomGameInSandbox(
  rawHtml: string,
  attempt: number
): Promise<CustomVerificationReport> {
  const startMs = Date.now();
  const staticCheck = validateCustomGameHtml(rawHtml);

  const runtimeErrors: string[] = [];
  const unhandledRejections: string[] = [];
  let hasCanvas = false;
  let canvasWidth = 0;
  let canvasHeight = 0;
  let isBlankCanvas = true;
  let frameCount = 0;
  let pongReceived = false;
  let inputTested = false;

  if (!staticCheck.ok || typeof document === "undefined") {
    const failureReasons = staticCheck.issues.length
      ? staticCheck.issues
      : ["ブラウザ環境外のため実機iframe検査をスキップ"];
    return {
      timestamp: new Date().toISOString(),
      attempt,
      staticOk: staticCheck.ok,
      staticIssues: staticCheck.issues,
      hasCanvas,
      canvasWidth,
      canvasHeight,
      isBlankCanvas,
      frameCount,
      pongReceived,
      runtimeErrors,
      unhandledRejections,
      elapsedMs: Date.now() - startMs,
      inputTested,
      passed: false,
      summary: `静的検査NG（${failureReasons[0]}）`,
      failureReasons,
    };
  }

  const iframe = document.createElement("iframe");
  iframe.setAttribute("sandbox", "allow-scripts");
  iframe.setAttribute("aria-hidden", "true");
  iframe.style.position = "fixed";
  iframe.style.left = "-9999px";
  iframe.style.top = "-9999px";
  iframe.style.width = "640px";
  iframe.style.height = "480px";
  iframe.style.border = "0";
  iframe.style.opacity = "0";
  iframe.style.pointerEvents = "none";

  const onMessage = (event: MessageEvent) => {
    if (!iframe.contentWindow || event.source !== iframe.contentWindow) return;
    const msg = parseCustomToStudioMessage(event.data);
    if (!msg) return;
    if (msg.type === "CUSTOM_ERROR") {
      if (msg.kind === "rejection") {
        unhandledRejections.push(msg.message);
      } else {
        runtimeErrors.push(msg.message);
      }
    } else if (msg.type === "CUSTOM_PONG") {
      pongReceived = true;
    } else if (msg.type === "CUSTOM_PROBE") {
      hasCanvas = msg.hasCanvas;
      canvasWidth = msg.canvasWidth;
      canvasHeight = msg.canvasHeight;
      if (!msg.isBlank) isBlankCanvas = false;
      frameCount = Math.max(frameCount, msg.frameCount);
    }
  };

  window.addEventListener("message", onMessage);
  document.body.appendChild(iframe);
  iframe.srcdoc = injectCustomGameHarness(staticCheck.html);

  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
  try {
    await wait(350);
    iframe.contentWindow?.postMessage({ protocol: CUSTOM_PROTOCOL, type: "CUSTOM_PING" }, "*");
    await wait(300);
    // 疑似キー入力（スタート＆移動）
    iframe.contentWindow?.postMessage(
      { protocol: CUSTOM_PROTOCOL, type: "CUSTOM_SIMULATE_INPUT", key: " " },
      "*"
    );
    await wait(250);
    iframe.contentWindow?.postMessage(
      { protocol: CUSTOM_PROTOCOL, type: "CUSTOM_SIMULATE_INPUT", key: "ArrowRight" },
      "*"
    );
    inputTested = true;
    await wait(450);
    iframe.contentWindow?.postMessage(
      { protocol: CUSTOM_PROTOCOL, type: "CUSTOM_REQUEST_PROBE" },
      "*"
    );
    await wait(250);
  } finally {
    window.removeEventListener("message", onMessage);
    iframe.remove();
  }

  const failureReasons: string[] = [];
  if (runtimeErrors.length > 0) {
    failureReasons.push(`実行時エラー検出: ${runtimeErrors[0]}`);
  }
  if (unhandledRejections.length > 0) {
    failureReasons.push(`未処理Promise拒否: ${unhandledRejections[0]}`);
  }
  if (!hasCanvas) {
    failureReasons.push("Canvas要素が見つかりませんでした");
  } else if (isBlankCanvas) {
    failureReasons.push("Canvasが白紙または単色のまま描画されていません");
  }
  if (!pongReceived) {
    failureReasons.push("隔離iframeの postMessage 応答が確認できませんでした");
  }

  const passed = failureReasons.length === 0;
  const summary = passed
    ? `検証合格（試行#${attempt}・Canvas ${canvasWidth}×${canvasHeight}描画OK・エラー0件・応答OK）`
    : `差し戻し（${failureReasons[0]}）`;

  return {
    timestamp: new Date().toISOString(),
    attempt,
    staticOk: true,
    staticIssues: [],
    hasCanvas,
    canvasWidth,
    canvasHeight,
    isBlankCanvas,
    frameCount,
    pongReceived,
    runtimeErrors,
    unhandledRejections,
    elapsedMs: Date.now() - startMs,
    inputTested,
    passed,
    summary,
    failureReasons,
  };
}
