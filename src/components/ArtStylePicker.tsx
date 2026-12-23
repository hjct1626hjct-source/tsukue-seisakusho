"use client";

import type { ArtStyleOption, CustomConceptProposal } from "@/studio/custom-types";

interface Props {
  proposal: CustomConceptProposal;
  styles: [ArtStyleOption, ArtStyleOption];
  busy: boolean;
  onSelectStyle: (style: ArtStyleOption) => void;
  onBack: () => void;
}

const TEXTURE_LABELS: Record<ArtStyleOption["texture"], string> = {
  "paper-grain": "和紙・紙目",
  "chalk-dust": "黒板チョーク",
  "woodcut-lines": "木版・古地図",
  "blueprint-grid": "方眼設計図",
  "clean-flat": "フラット面",
};

const SOUND_LABELS: Record<ArtStyleOption["soundMood"], string> = {
  marimba: "木琴・和打",
  chiptune: "矩形チップ",
  kalimba: "カリンバ風",
  "synth-soft": "柔らか正弦波",
};

function StylePreviewSvg({ style }: { style: ArtStyleOption }) {
  const p = style.palette;
  const lw = style.lineWidth;
  return (
    <svg
      viewBox="0 0 240 124"
      className="art-preview-svg"
      aria-label={`${style.name}の絵柄プレビュー`}
    >
      <rect x="0" y="0" width="240" height="124" fill={p.bg} />
      {style.texture === "blueprint-grid" && (
        <g stroke={p.ink} strokeOpacity="0.16" strokeWidth="1">
          {[28, 56, 84, 112, 140, 168, 196, 224].map((x) => (
            <line key={`vx-${x}`} x1={x} y1={0} x2={x} y2={124} />
          ))}
          {[28, 56, 84, 112].map((y) => (
            <line key={`hy-${y}`} x1={0} y1={y} x2={240} y2={y} />
          ))}
        </g>
      )}
      {style.texture === "woodcut-lines" && (
        <g stroke={p.ink} strokeOpacity="0.14" strokeWidth="1">
          {[16, 30, 44, 58, 72, 86, 100, 114].map((y) => (
            <line key={`wy-${y}`} x1={0} y1={y} x2={240} y2={y} />
          ))}
        </g>
      )}
      {style.texture === "chalk-dust" && (
        <rect x="6" y="6" width="228" height="112" fill="none" stroke={p.ink} strokeOpacity="0.28" strokeWidth="1" />
      )}
      {style.texture === "paper-grain" && (
        <g fill={p.ink} fillOpacity="0.1">
          <rect x="24" y="18" width="4" height="2" />
          <rect x="88" y="34" width="3" height="1.5" />
          <rect x="166" y="22" width="4" height="1.5" />
          <rect x="208" y="62" width="3" height="2" />
          <rect x="50" y="92" width="5" height="1.5" />
        </g>
      )}

      {/* Surface stage card */}
      <rect x="18" y="24" width="204" height="78" rx="6" fill={p.surface} stroke={p.ink} strokeWidth={lw} />
      {/* Ground bar / rhythm line */}
      <line x1="28" y1="82" x2="212" y2="82" stroke={p.primary} strokeWidth={lw + 0.5} />
      {/* Character silhouette with eyes */}
      <circle cx="72" cy="64" r="15" fill={p.primary} stroke={p.ink} strokeWidth={lw} />
      <circle cx="67" cy="62" r="2.2" fill={p.surface} />
      <circle cx="77" cy="62" r="2.2" fill={p.surface} />
      {/* Secondary tile / prop */}
      <rect x="116" y="48" width="32" height="28" rx="5" fill={p.secondary} stroke={p.ink} strokeWidth={lw} />
      {/* Accent token */}
      <circle cx="176" cy="54" r="11" fill={p.accent} stroke={p.ink} strokeWidth={lw} />
      {/* Hazard marker */}
      <polygon points="172,94 180,82 188,94" fill={p.hazard} stroke={p.ink} strokeWidth={Math.max(1, lw * 0.7)} />
      {/* Caption bar */}
      <text x="30" y="40" fontSize="10" fontWeight="700" fill={p.ink}>
        線幅 {style.lineWidth}px / {TEXTURE_LABELS[style.texture]}
      </text>
    </svg>
  );
}

export function ArtStylePicker({
  proposal,
  styles,
  busy,
  onSelectStyle,
  onBack,
}: Props) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6, flexWrap: "wrap" }}>
        <div style={{ fontSize: 12.5 }}>
          <strong>鳴海 颯太（アート・サウンド）</strong>：「<strong>{proposal.title}</strong>」向けに絵柄を2案用意したよ。選ぶとコード全体へ反映する。
        </div>
        <button type="button" className="btn btn-sm" onClick={onBack} disabled={busy}>
          ← 企画案に戻る
        </button>
      </div>

      <div className="art-style-grid">
        {styles.map((style) => {
          const swatchList = [
            style.palette.bg,
            style.palette.surface,
            style.palette.primary,
            style.palette.secondary,
            style.palette.accent,
            style.palette.hazard,
            style.palette.ink,
          ];
          return (
            <div key={style.id} className="art-style-card">
              <StylePreviewSvg style={style} />
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 4 }}>
                <strong style={{ fontSize: 13.5, fontFamily: "var(--font-heading)" }}>{style.name}</strong>
                <span className="badge">{SOUND_LABELS[style.soundMood]}</span>
              </div>
              <p style={{ fontSize: 11.5, color: "var(--ink-muted)" }}>{style.description}</p>
              <div className="swatch-row">
                {swatchList.map((hex, i) => (
                  <div
                    key={`${style.id}-sw-${i}`}
                    className="swatch-chip"
                    style={{ backgroundColor: hex, height: 18 }}
                    title={hex}
                  />
                ))}
              </div>
              <button
                type="button"
                id={`pick-${style.id}`}
                className="btn btn-vermilion btn-sm"
                style={{ justifyContent: "center", marginTop: "auto" }}
                onClick={() => onSelectStyle(style)}
                disabled={busy}
              >
                {busy ? "生成・検証中…" : `「${style.name}」で生成＆自動検証`}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
