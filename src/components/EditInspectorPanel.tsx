"use client";

import type { BotTestReport, EditableEntitySummary, EntityPatch, GameSpec } from "@/game-core";

export interface CompareSnapshot {
  instruction: string;
  summary: string;
  before: BotTestReport;
  after: BotTestReport;
  changedFields: string[];
}

interface Props {
  spec: GameSpec;
  selectedEntity: EditableEntitySummary | null;
  chatText: string;
  chatBusy: boolean;
  compareResult: CompareSnapshot | null;
  onChatTextChange: (val: string) => void;
  onSubmitChat: () => void;
  onPreviewGlobalParam: (updater: (draft: GameSpec) => void) => void;
  onCommitGlobalParam: (updater: (draft: GameSpec) => void, label: string) => void;
  onPreviewEntityPatch: (entityId: string, patch: EntityPatch) => void;
  onCommitEntityPatch: (entityId: string, patch: EntityPatch, label: string) => void;
  onClearSelection: () => void;
}

export function EditInspectorPanel({
  spec,
  selectedEntity,
  chatText,
  chatBusy,
  compareResult,
  onChatTextChange,
  onSubmitChat,
  onPreviewGlobalParam,
  onCommitGlobalParam,
  onPreviewEntityPatch,
  onCommitEntityPatch,
  onClearSelection,
}: Props) {
  const isPlat = spec.genre === "platformer" && spec.platformer;
  const pp = isPlat ? spec.platformer!.playerParams : spec.shooter!.playerParams;

  return (
    <div className="panel-col">
      {/* Sticky note chat instruction */}
      <div className="sticky-note">
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
          <strong style={{ fontSize: 12.5 }}>付箋で手直し指示</strong>
          <span className={`badge ${selectedEntity ? "edit" : ""}`}>
            対象: {selectedEntity ? selectedEntity.label : "ゲーム全体"}
          </span>
        </div>
        <textarea
          id="chat-instruction-input"
          className="textarea-input"
          rows={2}
          placeholder={
            spec.genre === "platformer"
              ? "例：ジャンプを少し高くして／もっと優しくして／夜っぽくして"
              : "例：敵の弾を優しくして／連射を強化して／夕暮れ色にして"
          }
          value={chatText}
          onChange={(e) => onChatTextChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              onSubmitChat();
            }
          }}
        />
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
          <button
            type="button"
            id="chat-submit-btn"
            className="btn btn-primary btn-sm"
            onClick={onSubmitChat}
            disabled={chatBusy || !chatText.trim()}
          >
            {chatBusy ? "反映＆再テスト中…" : "指示を反映して自動再テスト"}
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() =>
              onChatTextChange(
                spec.genre === "platformer" ? "ジャンプを少し高くして" : "敵の弾を少し優しくして"
              )
            }
          >
            例文
          </button>
        </div>
        {compareResult && (
          <div className="compare-box">
            <div style={{ fontWeight: 700 }}>前後比較：{compareResult.summary}</div>
            <div className="compare-grid">
              <span>
                前 {Math.round(compareResult.before.tacticalClearRate * 100)}% ({compareResult.before.avgPlaySeconds}s)
              </span>
              <span>→</span>
              <span style={{ color: compareResult.after.passed ? "#2E6F4E" : "#C83E2B", fontWeight: 700 }}>
                後 {Math.round(compareResult.after.tacticalClearRate * 100)}% ({compareResult.after.avgPlaySeconds}s)
              </span>
            </div>
            <div className="muted" style={{ fontSize: 10.5 }}>
              死亡数 {compareResult.before.deathPoints.length} → {compareResult.after.deathPoints.length}
              {compareResult.changedFields.length > 0 ? ` ｜ ${compareResult.changedFields.slice(0, 3).join("・")}` : ""}
            </div>
          </div>
        )}
      </div>

      {/* Selected entity inspector */}
      {selectedEntity && (
        <div className="paper-card" style={{ borderColor: "#1F5C73" }}>
          <div className="card-head">
            <span className="card-title" style={{ color: "#1F5C73" }}>
              選択中：{selectedEntity.label}
            </span>
            <button type="button" className="btn btn-sm" onClick={onClearSelection}>
              解除
            </button>
          </div>
          <p className="muted" style={{ fontSize: 11 }}>
            モニター上で直接ドラッグ移動できます。確定時に1回だけUndo履歴に積まれます。
          </p>
          <div className="field-group">
            <div className="field-label">
              <span>X 座標</span>
              <span className="mono">{selectedEntity.x}px</span>
            </div>
            <input
              type="range"
              className="range-input"
              min={0}
              max={spec.genre === "platformer" ? 2200 : 600}
              value={selectedEntity.x}
              onChange={(e) =>
                onPreviewEntityPatch(selectedEntity.id, { x: Number(e.target.value) })
              }
              onPointerUp={(e) =>
                onCommitEntityPatch(
                  selectedEntity.id,
                  { x: Number((e.target as HTMLInputElement).value) },
                  `${selectedEntity.label} X位置`
                )
              }
            />
          </div>
          <div className="field-group">
            <div className="field-label">
              <span>Y 座標</span>
              <span className="mono">{selectedEntity.y}px</span>
            </div>
            <input
              type="range"
              className="range-input"
              min={50}
              max={500}
              value={selectedEntity.y}
              onChange={(e) =>
                onPreviewEntityPatch(selectedEntity.id, { y: Number(e.target.value) })
              }
              onPointerUp={(e) =>
                onCommitEntityPatch(
                  selectedEntity.id,
                  { y: Number((e.target as HTMLInputElement).value) },
                  `${selectedEntity.label} Y位置`
                )
              }
            />
          </div>
          {selectedEntity.speed !== undefined && (
            <div className="field-group">
              <div className="field-label">
                <span>速度</span>
                <span className="mono">{selectedEntity.speed}</span>
              </div>
              <input
                type="range"
                className="range-input"
                min={10}
                max={220}
                value={selectedEntity.speed}
                onChange={(e) =>
                  onPreviewEntityPatch(selectedEntity.id, { speed: Number(e.target.value) })
                }
                onPointerUp={(e) =>
                  onCommitEntityPatch(
                    selectedEntity.id,
                    { speed: Number((e.target as HTMLInputElement).value) },
                    `${selectedEntity.label} 速度`
                  )
                }
              />
            </div>
          )}
        </div>
      )}

      {/* Global tuning sliders */}
      <div className="paper-card">
        <div className="card-head">
          <span className="card-title">手触り・基本性能スライダー</span>
          <span className="badge edit">即時反映</span>
        </div>

        <div className="field-group">
          <div className="field-label">
            <span>移動速度</span>
            <span className="mono">{Math.round(pp.moveSpeed)}</span>
          </div>
          <input
            type="range"
            className="range-input"
            min={140}
            max={400}
            value={Math.round(pp.moveSpeed)}
            onChange={(e) => {
              const v = Number(e.target.value);
              onPreviewGlobalParam((draft) => {
                if (draft.genre === "platformer" && draft.platformer) draft.platformer.playerParams.moveSpeed = v;
                else if (draft.shooter) draft.shooter.playerParams.moveSpeed = v;
              });
            }}
            onPointerUp={(e) => {
              const v = Number((e.target as HTMLInputElement).value);
              onCommitGlobalParam((draft) => {
                if (draft.genre === "platformer" && draft.platformer) draft.platformer.playerParams.moveSpeed = v;
                else if (draft.shooter) draft.shooter.playerParams.moveSpeed = v;
              }, `移動速度 ${v}`);
            }}
          />
        </div>

        {isPlat ? (
          <div className="field-group">
            <div className="field-label">
              <span>ジャンプ力</span>
              <span className="mono">{Math.round(spec.platformer!.playerParams.jumpVelocity)}</span>
            </div>
            <input
              type="range"
              id="slider-jump"
              className="range-input"
              min={320}
              max={760}
              value={Math.round(spec.platformer!.playerParams.jumpVelocity)}
              onChange={(e) => {
                const v = Number(e.target.value);
                onPreviewGlobalParam((draft) => {
                  if (draft.platformer) draft.platformer.playerParams.jumpVelocity = v;
                });
              }}
              onPointerUp={(e) => {
                const v = Number((e.target as HTMLInputElement).value);
                onCommitGlobalParam((draft) => {
                  if (draft.platformer) draft.platformer.playerParams.jumpVelocity = v;
                }, `ジャンプ力 ${v}`);
              }}
            />
          </div>
        ) : (
          <div className="field-group">
            <div className="field-label">
              <span>連射間隔（小さいほど速い）</span>
              <span className="mono">{spec.shooter!.playerParams.fireIntervalFrames}F</span>
            </div>
            <input
              type="range"
              className="range-input"
              min={3}
              max={20}
              value={spec.shooter!.playerParams.fireIntervalFrames}
              onChange={(e) => {
                const v = Number(e.target.value);
                onPreviewGlobalParam((draft) => {
                  if (draft.shooter) draft.shooter.playerParams.fireIntervalFrames = v;
                });
              }}
              onPointerUp={(e) => {
                const v = Number((e.target as HTMLInputElement).value);
                onCommitGlobalParam((draft) => {
                  if (draft.shooter) draft.shooter.playerParams.fireIntervalFrames = v;
                }, `連射間隔 ${v}F`);
              }}
            />
          </div>
        )}

        <div className="field-group">
          <div className="field-label">
            <span>画面揺れ</span>
            <span className="mono">{spec.feel.screenShake.toFixed(2)}</span>
          </div>
          <input
            type="range"
            className="range-input"
            min={0}
            max={1.5}
            step={0.05}
            value={spec.feel.screenShake}
            onChange={(e) => {
              const v = Number(e.target.value);
              onPreviewGlobalParam((draft) => {
                draft.feel.screenShake = v;
              });
            }}
            onPointerUp={(e) => {
              const v = Number((e.target as HTMLInputElement).value);
              onCommitGlobalParam((draft) => {
                draft.feel.screenShake = v;
              }, `画面揺れ ${v.toFixed(2)}`);
            }}
          />
        </div>

        <div className="field-group">
          <div className="field-label">
            <span>BGMテンポ</span>
            <span className="mono">{spec.sound.tempoBpm} BPM</span>
          </div>
          <input
            type="range"
            className="range-input"
            min={76}
            max={176}
            value={spec.sound.tempoBpm}
            onChange={(e) => {
              const v = Number(e.target.value);
              onPreviewGlobalParam((draft) => {
                draft.sound.tempoBpm = v;
              });
            }}
            onPointerUp={(e) => {
              const v = Number((e.target as HTMLInputElement).value);
              onCommitGlobalParam((draft) => {
                draft.sound.tempoBpm = v;
              }, `BGMテンポ ${v}`);
            }}
          />
        </div>
      </div>
    </div>
  );
}
