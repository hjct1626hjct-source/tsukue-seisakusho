"use client";

import type { BotTestReport, GameSpec } from "@/game-core";

interface Props {
  spec: GameSpec;
  report: BotTestReport | null;
  running: boolean;
  fixing: boolean;
  showDeathsOnMonitor: boolean;
  onToggleDeathsOverlay: () => void;
  onRunBot: () => void;
  onAutoFix: () => void;
  onLoadBrokenDemo?: () => void;
}

export function TestReportPanel({
  spec,
  report,
  running,
  fixing,
  showDeathsOnMonitor,
  onToggleDeathsOverlay,
  onRunBot,
  onAutoFix,
  onLoadBrokenDemo,
}: Props) {
  const stage0 = spec.platformer?.stages[0];
  const mapW = spec.genre === "platformer" ? (stage0?.width ?? 1760) : (spec.shooter?.arenaWidth ?? 640);
  const mapH = spec.genre === "platformer" ? (stage0?.height ?? 540) : (spec.shooter?.arenaHeight ?? 540);
  const deathsInMap =
    report?.deathPoints.filter((d) => (spec.genre === "platformer" ? d.stageIndex === 0 : true)) ?? [];

  return (
    <div className="paper-card">
      <div className="card-head">
        <div>
          <span className="card-title">テスター実測レポート（犬飼 しのぶ）</span>
        </div>
        {report && (
          <span className={`badge ${report.passed ? "pass" : "fail"}`}>
            {report.passed ? "基準クリア" : "差し戻し"}
          </span>
        )}
      </div>

      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={onRunBot}
          disabled={running || fixing}
        >
          {running ? "ボット計測中…" : "ボット自動テストを実行"}
        </button>
        <button
          type="button"
          className="btn btn-sm"
          onClick={onToggleDeathsOverlay}
          disabled={!report}
        >
          {showDeathsOnMonitor ? "死亡点×を隠す" : "モニターに死亡点×を表示"}
        </button>
        {onLoadBrokenDemo && (
          <button
            type="button"
            className="btn btn-sm"
            onClick={onLoadBrokenDemo}
            disabled={running || fixing}
          >
            不具合版(v3)を開いて試す
          </button>
        )}
        {report && !report.passed && (
          <button
            type="button"
            className="btn btn-vermilion btn-sm"
            onClick={onAutoFix}
            disabled={fixing || running}
          >
            {fixing ? "差し戻し修正中…" : "差し戻し→自動修正＆再テスト"}
          </button>
        )}
      </div>

      {!report ? (
        <p className="muted" style={{ fontSize: 12 }}>
          まだ実測データがありません。「ボット自動テストを実行」でヘッドレス固定ステップ検証を回します。
        </p>
      ) : (
        <>
          <p style={{ fontSize: 12.5, fontWeight: 700 }}>{report.summary}</p>

          <div className="metrics-grid">
            <div className="metric-box">
              <div className="metric-label">作戦ボット突破率</div>
              <div className={`metric-value ${report.tacticalClearRate >= spec.passCriteria.minClearRate ? "pass" : "fail"}`}>
                {Math.round(report.tacticalClearRate * 100)}%
              </div>
              <div className="muted" style={{ fontSize: 10 }}>
                {report.tacticalClears}/{report.tacticalEpisodes} 回
              </div>
            </div>
            <div className="metric-box">
              <div className="metric-label">平均プレイ時間</div>
              <div className="metric-value">{report.avgPlaySeconds}s</div>
              <div className="muted" style={{ fontSize: 10 }}>
                平均スコア {report.avgScore}
              </div>
            </div>
            <div className="metric-box">
              <div className="metric-label">放置勝ち検査</div>
              <div className={`metric-value ${report.idleWinDetected ? "fail" : "pass"}`}>
                {report.idleWinDetected ? "NG" : "安全"}
              </div>
              <div className="muted" style={{ fontSize: 10 }}>
                無操作クリア検証
              </div>
            </div>
            <div className="metric-box">
              <div className="metric-label">エラー・詰み</div>
              <div className={`metric-value ${report.runtimeErrors.length + report.stuckCount > 0 ? "fail" : "pass"}`}>
                {report.runtimeErrors.length}/{report.stuckCount}
              </div>
              <div className="muted" style={{ fontSize: 10 }}>
                実行時 / 到達不能{report.reachabilityIssues.length}
              </div>
            </div>
          </div>

          {report.failureDiagnosis.length > 0 && (
            <ul className="diagnosis-list">
              {report.failureDiagnosis.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
          )}

          {/* Death point map */}
          <div className="death-map-wrap">
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, marginBottom: 4 }}>
              <strong>
                {spec.genre === "platformer" ? "第1面 死亡点マップ" : "アリーナ 死亡点マップ"}
              </strong>
              <span className="muted">赤い ×印＝やられた地点（{deathsInMap.length}件）</span>
            </div>
            <svg viewBox={`0 0 ${mapW} ${mapH}`} className="death-map-svg" aria-label="死亡点マップ">
              {spec.genre === "platformer" && stage0 ? (
                <>
                  {stage0.platforms.map((p) => (
                    <rect
                      key={p.id}
                      x={p.x}
                      y={p.y}
                      width={p.w}
                      height={p.h}
                      fill={p.kind === "spring" ? "#D9922B" : p.kind === "moving" ? "#8B6F47" : "#4F5D51"}
                      opacity={0.75}
                    />
                  ))}
                  {stage0.hazards.map((h) => (
                    <rect key={h.id} x={h.x} y={h.y} width={h.w} height={h.h} fill="#9E2A2B" />
                  ))}
                  <rect x={stage0.goal.x} y={stage0.goal.y} width={stage0.goal.w} height={stage0.goal.h} fill="#2E6F4E" />
                  <circle cx={stage0.spawn.x} cy={stage0.spawn.y + 12} r={14} fill="#1F5C73" />
                </>
              ) : (
                <>
                  <rect x="4" y="4" width={mapW - 8} height={mapH - 8} fill="#EFE7D8" stroke="#CFC2AA" strokeWidth="3" />
                  {spec.shooter?.obstacles.map((o) => (
                    <rect key={o.id} x={o.x} y={o.y} width={o.w} height={o.h} fill="#3E545B" rx="5" />
                  ))}
                  <circle cx={spec.shooter?.boss.x ?? 320} cy={spec.shooter?.boss.y ?? 118} r={28} fill="#9E4638" opacity="0.55" />
                </>
              )}
              {deathsInMap.map((d, idx) => (
                <g key={idx} transform={`translate(${d.x}, ${d.y})`}>
                  <line x1="-11" y1="-11" x2="11" y2="11" stroke="#C83E2B" strokeWidth="4.5" />
                  <line x1="11" y1="-11" x2="-11" y2="11" stroke="#C83E2B" strokeWidth="4.5" />
                </g>
              ))}
            </svg>
          </div>
        </>
      )}
    </div>
  );
}
