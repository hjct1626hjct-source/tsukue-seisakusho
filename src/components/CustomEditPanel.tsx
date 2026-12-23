"use client";

import type { ArtStyleOption, CustomVerificationReport } from "@/studio/custom-types";

export interface CustomCompareSnapshot {
  instruction: string;
  summary: string;
  before: CustomVerificationReport | null;
  after: CustomVerificationReport;
}

interface Props {
  title: string;
  activeStyle?: ArtStyleOption;
  altStyle?: ArtStyleOption;
  chatText: string;
  busy: boolean;
  compare: CustomCompareSnapshot | null;
  onChatTextChange: (val: string) => void;
  onSubmitModify: (instructionOverride?: string) => void;
  onSwapArtStyle: () => void;
}

export function CustomEditPanel({
  title,
  activeStyle,
  altStyle,
  chatText,
  busy,
  compare,
  onChatTextChange,
  onSubmitModify,
  onSwapArtStyle,
}: Props) {
  return (
    <div className="panel-col">
      <div className="sticky-note">
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6, flexWrap: "wrap" }}>
          <strong style={{ fontSize: 12.5 }}>付箋で改造指示（自由生成）</strong>
          <span
            className="badge edit"
            style={{ maxWidth: 165, overflow: "hidden", textOverflow: "ellipsis" }}
            title={title}
          >
            {title}
          </span>
        </div>
        <textarea
          id="custom-chat-input"
          className="textarea-input"
          rows={2}
          placeholder="例：スピードを速くして／難度をやさしめにして／タイトルを「雨音の太鼓」にして"
          value={chatText}
          onChange={(e) => onChatTextChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              onSubmitModify();
            }
          }}
        />
        <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
          <button
            type="button"
            id="custom-chat-submit"
            className="btn btn-primary btn-sm"
            onClick={() => onSubmitModify()}
            disabled={busy || !chatText.trim()}
          >
            {busy ? "改造＆再検証中…" : "改造を反映して再検証"}
          </button>
          <button
            type="button"
            className="btn btn-sm"
            disabled={busy}
            onClick={() => onSubmitModify("スピードを速くして")}
          >
            速く
          </button>
          <button
            type="button"
            className="btn btn-sm"
            disabled={busy}
            onClick={() => onSubmitModify("もっと優しくして")}
          >
            やさしく
          </button>
          <button
            type="button"
            className="btn btn-sm"
            disabled={busy}
            onClick={() => onSubmitModify("もっと難しくして")}
          >
            てごわく
          </button>
        </div>

        {compare && (
          <div className="compare-box">
            <div style={{ fontWeight: 700 }}>改造結果：{compare.summary}</div>
            <div className="muted" style={{ fontSize: 11 }}>
              エラー：{compare.before ? compare.before.runtimeErrors.length : 0} →{" "}
              {compare.after.runtimeErrors.length} ／ 描画：
              {compare.after.hasCanvas && !compare.after.isBlankCanvas ? "OK" : "要修正"} ／ 応答：
              {compare.after.pongReceived ? "OK" : "無応答"}
            </div>
          </div>
        )}
      </div>

      {activeStyle && (
        <div className="paper-card">
          <div className="card-head">
            <span className="card-title">採用中の絵柄</span>
            <span className="badge">{activeStyle.name}</span>
          </div>
          <p className="muted" style={{ fontSize: 11.5 }}>{activeStyle.description}</p>
          <div className="swatch-row">
            {[
              activeStyle.palette.bg,
              activeStyle.palette.surface,
              activeStyle.palette.primary,
              activeStyle.palette.secondary,
              activeStyle.palette.accent,
              activeStyle.palette.hazard,
              activeStyle.palette.ink,
            ].map((hex, i) => (
              <div
                key={`cur-sw-${i}`}
                className="swatch-chip"
                style={{ backgroundColor: hex, height: 18 }}
                title={hex}
              />
            ))}
          </div>
          {altStyle && (
            <button
              type="button"
              id="btn-swap-art-style"
              className="btn btn-sm"
              style={{ justifyContent: "center" }}
              onClick={onSwapArtStyle}
              disabled={busy}
            >
              絵柄を「{altStyle.name}」に切り替える
            </button>
          )}
        </div>
      )}
    </div>
  );
}
