"use client";

import type { ArtStyleOption, CustomConceptProposal } from "@/studio/custom-types";

interface Props {
  proposal: CustomConceptProposal;
  styles: [ArtStyleOption, ArtStyleOption];
  busy: boolean;
  onSelectStyle: (style: ArtStyleOption) => void;
  onBack: () => void;
}

const SOUND_LABELS: Record<ArtStyleOption["soundMood"], string> = {
  marimba: "木琴・和打",
  chiptune: "矩形チップ",
  kalimba: "カリンバ風",
  "synth-soft": "柔らか正弦波",
};

const SHAPE_LABELS: Record<NonNullable<ArtStyleOption["characterShape"]>, string> = {
  "round-chibi": "丸っこい手描き",
  "sharp-pixel": "角型レトロドット",
  "ink-brush": "羽ペン・筆致",
  "paper-cutout": "切り紙シルエット",
};

function StylePreviewSvg({ style }: { style: ArtStyleOption }) {
  const p = style.palette;
  const lw = style.lineWidth;
  const shape = style.characterShape ?? (style.id === "style-a" ? "round-chibi" : "sharp-pixel");
  const strokeTouch = style.strokeStyle ?? "solid";
  const dashArray = strokeTouch === "dashed-chalk" ? "4 2.5" : undefined;

  return (
    <svg
      viewBox="0 0 240 124"
      className="art-preview-svg"
      aria-label={`${style.name}の絵柄プレビュー`}
    >
      <rect x="0" y="0" width="240" height="124" fill={p.bg} />
      {style.texture === "blueprint-grid" && (
        <g stroke={p.ink} strokeOpacity="0.16" strokeWidth="1">
          {[24, 48, 72, 96, 120, 144, 168, 192, 216].map((x) => (
            <line key={`vx-${x}`} x1={x} y1={0} x2={x} y2={124} />
          ))}
          {[24, 48, 72, 96].map((y) => (
            <line key={`hy-${y}`} x1={0} y1={y} x2={240} y2={y} />
          ))}
        </g>
      )}
      {style.texture === "woodcut-lines" && (
        <g stroke={p.ink} strokeOpacity="0.15" strokeWidth="1">
          {[14, 28, 42, 56, 70, 84, 98, 112].map((y) => (
            <path key={`wy-${y}`} d={`M0 ${y} Q 60 ${y - 3}, 120 ${y} T 240 ${y}`} fill="none" />
          ))}
        </g>
      )}
      {style.texture === "chalk-dust" && (
        <rect
          x="6"
          y="6"
          width="228"
          height="112"
          fill="none"
          stroke={p.ink}
          strokeOpacity="0.35"
          strokeWidth="1.2"
          strokeDasharray="6 4"
        />
      )}
      {style.texture === "paper-grain" && (
        <g fill={p.ink} fillOpacity="0.12">
          <rect x="24" y="18" width="5" height="2" />
          <rect x="88" y="34" width="3" height="1.5" />
          <rect x="166" y="22" width="4" height="1.5" />
          <rect x="208" y="62" width="3" height="2" />
          <rect x="50" y="92" width="6" height="1.5" />
        </g>
      )}

      {/* Stage card */}
      <rect
        x="14"
        y="20"
        width="212"
        height="86"
        rx={shape === "sharp-pixel" ? 0 : 8}
        fill={p.surface}
        stroke={p.ink}
        strokeWidth={lw}
        strokeDasharray={dashArray}
      />

      {/* Background scenery motif */}
      {shape === "sharp-pixel" ? (
        <g fill={p.secondary} fillOpacity="0.18">
          <rect x="26" y="68" width="22" height="22" />
          <rect x="48" y="56" width="18" height="34" />
          <rect x="180" y="62" width="30" height="28" />
        </g>
      ) : (
        <path
          d="M 18 90 Q 64 62, 114 88 T 222 84 L 222 102 L 18 102 Z"
          fill={p.secondary}
          fillOpacity="0.14"
        />
      )}

      {/* Ground bar */}
      <line
        x1="24"
        y1="90"
        x2="216"
        y2="90"
        stroke={p.primary}
        strokeWidth={lw + 0.6}
        strokeDasharray={dashArray}
      />

      {/* Hero character silhouette (distinct per style!) */}
      {shape === "sharp-pixel" ? (
        <g>
          {/* Blocky retro-pixel adventurer with visor & cape */}
          <rect x="44" y="62" width="8" height="18" fill={p.secondary} stroke={p.ink} strokeWidth={lw} />
          <rect x="52" y="50" width="24" height="30" fill={p.primary} stroke={p.ink} strokeWidth={lw} />
          <rect x="49" y="45" width="30" height="6" fill={p.accent} stroke={p.ink} strokeWidth={Math.max(1, lw * 0.8)} />
          <rect x="58" y="57" width="4" height="5" fill={p.surface} />
          <rect x="66" y="57" width="4" height="5" fill={p.surface} />
          <rect x="55" y="80" width="6" height="8" fill={p.ink} />
          <rect x="67" y="80" width="6" height="8" fill={p.ink} />
        </g>
      ) : shape === "ink-brush" ? (
        <g>
          {/* Hat / cloak ink-brush traveler */}
          <path d="M 46 60 Q 64 34, 82 60 Z" fill={p.accent} stroke={p.ink} strokeWidth={lw} />
          <circle cx="64" cy="70" r="14" fill={p.primary} stroke={p.ink} strokeWidth={lw} />
          <circle cx="64" cy="70" r="16.5" fill="none" stroke={p.ink} strokeOpacity="0.25" strokeWidth="1" />
          <circle cx="60" cy="68" r="2.2" fill={p.surface} />
          <circle cx="68" cy="68" r="2.2" fill={p.surface} />
        </g>
      ) : shape === "paper-cutout" ? (
        <g>
          {/* Layered paper-cutout mascot with leaf/ear */}
          <ellipse cx="55" cy="52" rx="6" ry="10" fill={p.secondary} stroke={p.ink} strokeWidth={lw} />
          <ellipse cx="73" cy="52" rx="6" ry="10" fill={p.secondary} stroke={p.ink} strokeWidth={lw} />
          <rect x="48" y="56" width="32" height="28" rx="12" fill={p.primary} stroke={p.ink} strokeWidth={lw} />
          <circle cx="58" cy="68" r="2.3" fill={p.surface} />
          <circle cx="70" cy="68" r="2.3" fill={p.surface} />
        </g>
      ) : (
        <g>
          {/* Round chibi mascot with scarf & double ink ring */}
          <path d="M 50 76 Q 64 84, 78 76 L 83 88 L 45 88 Z" fill={p.secondary} stroke={p.ink} strokeWidth={lw} />
          <circle cx="64" cy="64" r="15" fill={p.primary} stroke={p.ink} strokeWidth={lw} />
          <circle cx="59" cy="62" r="2.4" fill={p.surface} />
          <circle cx="69" cy="62" r="2.4" fill={p.surface} />
        </g>
      )}

      {/* Secondary enemy/prop + collectible */}
      {shape === "sharp-pixel" ? (
        <>
          <rect x="114" y="56" width="26" height="24" fill={p.secondary} stroke={p.ink} strokeWidth={lw} />
          <polygon points="172,44 185,57 172,70 159,57" fill={p.accent} stroke={p.ink} strokeWidth={lw} />
          <polygon points="196,88 205,70 214,88" fill={p.hazard} stroke={p.ink} strokeWidth={lw} />
        </>
      ) : (
        <>
          <rect x="114" y="54" width="28" height="26" rx="9" fill={p.secondary} stroke={p.ink} strokeWidth={lw} />
          <circle cx="172" cy="57" r="11" fill={p.accent} stroke={p.ink} strokeWidth={lw} />
          <path d="M 192 88 Q 202 68, 212 88 Z" fill={p.hazard} stroke={p.ink} strokeWidth={lw} />
        </>
      )}

      {/* Caption bar */}
      <text x="22" y="34" fontSize="9.5" fontWeight="700" fill={p.ink}>
        {SHAPE_LABELS[shape]} / 線幅 {style.lineWidth}px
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
