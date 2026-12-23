"use client";

import type { CustomVerificationReport } from "@/studio/custom-types";

interface Props {
  report: CustomVerificationReport | null;
  verifying: boolean;
  repairing: boolean;
  loopLog: string[];
  onReverify: () => void;
  onRepairNow: () => void;
  onInjectBugDemo: () => void;
}

export function CustomVerificationPanel({
  report,
  verifying,
  repairing,
  loopLog,
  onReverify,
  onRepairNow,
  onInjectBugDemo,
}: Props) {
  return (
    <div className="paper-card">
      <div className="card-head">
        <span className="card-title">隔離iframe 実測・修復レポート（犬飼 しのぶ）</span>
        {report && (
          <span className={`badge ${report.passed ? "pass" : "fail"}`}>
            {report.passed ? "検証合格" : "差し戻し"}
          </span>
        )}
      </div>

      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        <button
          type="button"
          id="btn-custom-reverify"
          className="btn btn-primary btn-sm"
          onClick={onReverify}
          disabled={verifying || repairing}
        >
          {verifying ? "実測中…" : "再検証を実行"}
        </button>
        <button
          type="button"
          id="btn-custom-bug-demo"
          className="btn btn-sm"
          onClick={onInjectBugDemo}
          disabled={verifying || repairing}
        >
          不具合を混入して自動修復を実演
        </button>
        {report && !report.passed && (
          <button
            type="button"
            id="btn-custom-repair"
            className="btn btn-vermilion btn-sm"
            onClick={onRepairNow}
            disabled={verifying || repairing}
          >
            {repairing ? "瀬戸が修復中…" : "差し戻し→自動修復＆再検証"}
          </button>
        )}
      </div>

      {!report ? (
        <p className="muted" style={{ fontSize: 12 }}>
          まだ検証結果がありません。「再検証を実行」で隔離iframe内の実行時エラー・Canvas描画・postMessage応答を測ります。
        </p>
      ) : (
        <>
          <p style={{ fontSize: 12.5, fontWeight: 700 }}>{report.summary}</p>
          <div className="metrics-grid">
            <div className="metric-box">
              <div className="metric-label">静的検査</div>
              <div className={`metric-value ${report.staticOk ? "pass" : "fail"}`}>
                {report.staticOk ? "安全" : "NG"}
              </div>
              <div className="muted" style={{ fontSize: 10 }}>
                禁止API {report.staticIssues.length}件
              </div>
            </div>
            <div className="metric-box">
              <div className="metric-label">エラー / 拒否</div>
              <div
                className={`metric-value ${
                  report.runtimeErrors.length + report.unhandledRejections.length === 0 ? "pass" : "fail"
                }`}
              >
                {report.runtimeErrors.length}/{report.unhandledRejections.length}
              </div>
              <div className="muted" style={{ fontSize: 10 }}>
                onerror / rejection
              </div>
            </div>
            <div className="metric-box">
              <div className="metric-label">Canvas描画</div>
              <div className={`metric-value ${report.hasCanvas && !report.isBlankCanvas ? "pass" : "fail"}`}>
                {report.hasCanvas ? (report.isBlankCanvas ? "白紙" : "描画OK") : "なし"}
              </div>
              <div className="muted" style={{ fontSize: 10 }}>
                {report.canvasWidth}×{report.canvasHeight} / {report.frameCount}F
              </div>
            </div>
            <div className="metric-box">
              <div className="metric-label">通信応答</div>
              <div className={`metric-value ${report.pongReceived ? "pass" : "fail"}`}>
                {report.pongReceived ? "OK" : "無応答"}
              </div>
              <div className="muted" style={{ fontSize: 10 }}>
                試行 #{report.attempt} / {report.elapsedMs}ms
              </div>
            </div>
          </div>

          {report.failureReasons.length > 0 && (
            <ul className="diagnosis-list">
              {report.failureReasons.map((r, i) => (
                <li key={i}>{r}</li>
              ))}
            </ul>
          )}
        </>
      )}

      {loopLog.length > 0 && (
        <div className="custom-log-box">
          <div style={{ fontWeight: 700, fontSize: 11, marginBottom: 3 }}>検証・修復ログ</div>
          {loopLog.slice(-6).map((line, i) => (
            <div key={i} className="muted" style={{ fontSize: 11 }}>
              {line}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
