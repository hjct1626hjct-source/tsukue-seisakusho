"use client";

import type { BotTestReport, GameSpec, SimEventType } from "@/game-core";
import { SFX_CATALOG } from "@/runtime/web-audio";
import { TEAM_BY_ID, type TeamMemberId } from "@/studio/team";

interface Props {
  memberId: TeamMemberId;
  spec: GameSpec;
  report: BotTestReport | null;
  themePrompt: string;
  onPlaySfx: (event: SimEventType) => void;
  onOpenTab: (tab: "play" | "edit" | "test" | "plan") => void;
}

const PALETTE_LABELS: { key: keyof GameSpec["palette"]; label: string }[] = [
  { key: "bg", label: "背景" },
  { key: "terrain", label: "地形" },
  { key: "player", label: "主役" },
  { key: "enemy", label: "敵" },
  { key: "accent", label: "差し" },
  { key: "hazard", label: "危険" },
  { key: "ink", label: "墨線" },
];

export function MemberDeliverableCard({
  memberId,
  spec,
  report,
  themePrompt,
  onPlaySfx,
  onOpenTab,
}: Props) {
  const member = TEAM_BY_ID[memberId];

  return (
    <div className="paper-card ruled">
      <div className="card-head">
        <span className="card-title">
          {member.name}の成果物：{member.deliverable}
        </span>
        <span className="badge">{member.role}</span>
      </div>

      {memberId === "planner" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 12.5 }}>
          <div><strong>タイトル：</strong>{spec.title}</div>
          <div><strong>サブ題：</strong>{spec.subtitle}</div>
          <div><strong>お題：</strong>{themePrompt}</div>
          <div><strong>遊びの核：</strong>{spec.pitch}</div>
          <div className="sticky-note" style={{ padding: "6px 8px", fontSize: 12 }}>
            主人公 <strong>{spec.heroName}</strong>：「{spec.heroQuote}」
          </div>
        </div>
      )}

      {memberId === "director" && (
        <div style={{ fontSize: 12.5, display: "flex", flexDirection: "column", gap: 6 }}>
          <p>判断ポイントは最大3回に絞っています。①企画選定 → ②試遊とテスト確認 → ③完成ハンコ押印。</p>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            <button type="button" className="btn btn-sm" onClick={() => onOpenTab("plan")}>企画書を開く</button>
            <button type="button" className="btn btn-sm" onClick={() => onOpenTab("test")}>テスト結果へ</button>
          </div>
        </div>
      )}

      {memberId === "programmer" && (
        <pre className="json-preview">
          {JSON.stringify(
            {
              schemaVersion: spec.schemaVersion,
              genre: spec.genre,
              feel: spec.feel,
              sound: spec.sound,
              playerParams:
                spec.genre === "platformer" ? spec.platformer?.playerParams : spec.shooter?.playerParams,
            },
            null,
            2
          )}
        </pre>
      )}

      {memberId === "level" && (
        <div style={{ fontSize: 12, display: "flex", flexDirection: "column", gap: 5 }}>
          {spec.genre === "platformer" && spec.platformer ? (
            spec.platformer.stages.map((st, i) => (
              <div key={st.id} style={{ background: "#F3EDE0", padding: "5px 8px", borderRadius: 4 }}>
                <strong>{st.name}</strong>（幅 {st.width}px）
                <div className="muted" style={{ fontSize: 11 }}>
                  足場 {st.platforms.length} ／ 敵 {st.enemies.length} ／ トゲ {st.hazards.length} ／ 収集物 {st.collectibles.length}
                </div>
                {i === 0 && <span className="badge edit" style={{ marginTop: 3 }}>編集タブで移動可</span>}
              </div>
            ))
          ) : (
            <>
              {spec.shooter?.waves.map((w) => (
                <div key={w.id} style={{ background: "#F3EDE0", padding: "5px 8px", borderRadius: 4 }}>
                  <strong>{w.name}</strong>（敵 {w.spawns.length}体）
                </div>
              ))}
              {spec.shooter?.boss && (
                <div style={{ background: "#F7E4DF", padding: "5px 8px", borderRadius: 4 }}>
                  <strong>ボス：{spec.shooter.boss.name}</strong>（HP {spec.shooter.boss.hp}）
                </div>
              )}
            </>
          )}
        </div>
      )}

      {memberId === "artsound" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div>
            <div style={{ fontSize: 11.5, fontWeight: 700, marginBottom: 4 }}>7色パレット色見本</div>
            <div className="swatch-row">
              {PALETTE_LABELS.map((item) => (
                <div key={item.key} className="swatch-item">
                  <div className="swatch-chip" style={{ backgroundColor: spec.palette[item.key] }} title={spec.palette[item.key]} />
                  <span>{item.label}</span>
                </div>
              ))}
            </div>
          </div>
          <div>
            <div style={{ fontSize: 11.5, fontWeight: 700, marginBottom: 4 }}>
              効果音試聴（Web Audio合成・波形: {spec.sound.waveType} / {spec.sound.tempoBpm}BPM）
            </div>
            <div className="sfx-grid">
              {SFX_CATALOG.map((sfx) => (
                <button
                  key={sfx.id}
                  type="button"
                  className="btn btn-sm"
                  onClick={() => onPlaySfx(sfx.id)}
                  style={{ justifyContent: "space-between" }}
                >
                  <span>▶ {sfx.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {memberId === "tester" && (
        <div style={{ fontSize: 12, display: "flex", flexDirection: "column", gap: 6 }}>
          {report ? (
            <>
              <p><strong>{report.summary}</strong></p>
              <p className="muted">死亡点 {report.deathPoints.length}件 ／ 詰み {report.stuckCount}回 ／ 到達不能 {report.reachabilityIssues.length}件</p>
            </>
          ) : (
            <p className="muted">まだレポートがありません。テストタブでボットを実行してください。</p>
          )}
          <button type="button" className="btn btn-primary btn-sm" onClick={() => onOpenTab("test")}>
            詳しいテスト結果と死亡点マップを開く
          </button>
        </div>
      )}
    </div>
  );
}
