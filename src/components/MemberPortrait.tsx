"use client";

import type { TeamMemberId } from "@/studio/team";

interface Props {
  memberId: TeamMemberId;
  size?: number;
}

/**
 * Hand-crafted human SVG portraits for the 6 studio members.
 * No robots, circuits, or generic emojis.
 */
export function MemberPortrait({ memberId, size = 38 }: Props) {
  const skin = "#F2D5BC";
  const ink = "#2A241E";

  switch (memberId) {
    case "director":
      // 佐伯 恒一: 落ち着いた短髪・細縁眼鏡・紺ベスト
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" style={{ flexShrink: 0 }}>
          <rect x="1" y="1" width="46" height="46" rx="8" fill="#E8E1D3" stroke="#CFC2AA" strokeWidth="1.5" />
          <path d="M10 46c1-8 7-12 14-12s13 4 14 12" fill="#32383D" stroke={ink} strokeWidth="1.6" />
          <path d="M21 34l3 6 3-6" fill="#FAF7F0" stroke={ink} strokeWidth="1.2" />
          <circle cx="24" cy="22" r="10.5" fill={skin} stroke={ink} strokeWidth="1.6" />
          <path d="M13 21c0-8 5-13 11-13s11 5 11 12c-3-4-7-5-11-5s-8 1-11 6z" fill="#3C3732" stroke={ink} strokeWidth="1.4" />
          <rect x="16" y="20" width="6.5" height="4.8" rx="1.2" fill="none" stroke={ink} strokeWidth="1.4" />
          <rect x="25.5" y="20" width="6.5" height="4.8" rx="1.2" fill="none" stroke={ink} strokeWidth="1.4" />
          <line x1="22.5" y1="22.2" x2="25.5" y2="22.2" stroke={ink} strokeWidth="1.4" />
          <circle cx="19.3" cy="22.4" r="1.2" fill={ink} />
          <circle cx="28.7" cy="22.4" r="1.2" fill={ink} />
          <path d="M21 28c1.5 1.2 4.5 1.2 6 0" fill="none" stroke={ink} strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    case "planner":
      // 桐生 なずな: ボブカット・朱色スカーフ・明るい表情
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" style={{ flexShrink: 0 }}>
          <rect x="1" y="1" width="46" height="46" rx="8" fill="#F5E5DF" stroke="#D9B7AD" strokeWidth="1.5" />
          <path d="M10 46c1-8 7-12 14-12s13 4 14 12" fill="#FAF7F0" stroke={ink} strokeWidth="1.6" />
          <path d="M17 34l7 5 7-5" fill="#C83E2B" stroke={ink} strokeWidth="1.3" />
          <path d="M11 24c0-10 5-16 13-16s13 6 13 16v9h-5v-5H16v5h-5v-9z" fill="#5A3E32" stroke={ink} strokeWidth="1.5" />
          <circle cx="24" cy="22.5" r="9.8" fill={skin} stroke={ink} strokeWidth="1.6" />
          <path d="M14 19c3-4 7-5 10-5 4 0 7 2 10 6-3-1-6-3-10-3s-6 2-10 2z" fill="#5A3E32" />
          <circle cx="20.2" cy="22.8" r="1.35" fill={ink} />
          <circle cx="27.8" cy="22.8" r="1.35" fill={ink} />
          <circle cx="17.8" cy="25.2" r="1.8" fill="#E39D8E" opacity="0.7" />
          <circle cx="30.2" cy="25.2" r="1.8" fill="#E39D8E" opacity="0.7" />
          <path d="M21 27.2c1.8 1.9 4.2 1.9 6 0" fill="none" stroke={ink} strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case "programmer":
      // 瀬戸 航平: くせ毛・藍鉄パーカー・真剣な目
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" style={{ flexShrink: 0 }}>
          <rect x="1" y="1" width="46" height="46" rx="8" fill="#DCE8EC" stroke="#B2C9D2" strokeWidth="1.5" />
          <path d="M10 46c1-8 7-12 14-12s13 4 14 12" fill="#1F5C73" stroke={ink} strokeWidth="1.6" />
          <path d="M20 34v8M28 34v8" stroke="#FAF7F0" strokeWidth="1.4" />
          <circle cx="24" cy="22.5" r="10.2" fill={skin} stroke={ink} strokeWidth="1.6" />
          <path d="M13 21c0-8 4-13 11-12 5 0 11 4 11 11-2-2-4-5-8-5-3 0-4 2-7 2s-5-1-7 4z" fill="#2F3338" stroke={ink} strokeWidth="1.4" />
          <line x1="17.8" y1="19.5" x2="21.5" y2="20" stroke={ink} strokeWidth="1.4" strokeLinecap="round" />
          <line x1="26.5" y1="20" x2="30.2" y2="19.5" stroke={ink} strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="19.8" cy="23" r="1.3" fill={ink} />
          <circle cx="28.2" cy="23" r="1.3" fill={ink} />
          <path d="M21.5 28h5" stroke={ink} strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case "level":
      // 橘 まりも: ポニーテール・オリーブ色エプロン・丸耳
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" style={{ flexShrink: 0 }}>
          <rect x="1" y="1" width="46" height="46" rx="8" fill="#E8ECDD" stroke="#C5CEB0" strokeWidth="1.5" />
          <circle cx="35.5" cy="18" r="5" fill="#6E4E34" stroke={ink} strokeWidth="1.4" />
          <path d="M10 46c1-8 7-12 14-12s13 4 14 12" fill="#6E7F4B" stroke={ink} strokeWidth="1.6" />
          <circle cx="24" cy="22.5" r="10" fill={skin} stroke={ink} strokeWidth="1.6" />
          <path d="M13.5 21.5c0-7.5 4.8-12.5 10.8-12.5s10.5 4.8 10.5 12c-3-4-7-5.5-11.5-5-3.5.4-6.5 2-9.8 5.5z" fill="#6E4E34" stroke={ink} strokeWidth="1.4" />
          <circle cx="20.2" cy="23" r="1.3" fill={ink} />
          <circle cx="27.8" cy="23" r="1.3" fill={ink} />
          <path d="M21.2 27.6c1.6 1.5 4 1.5 5.6 0" fill="none" stroke={ink} strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case "artsound":
      // 鳴海 颯太: ベレー帽・琥珀マフラー
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" style={{ flexShrink: 0 }}>
          <rect x="1" y="1" width="46" height="46" rx="8" fill="#F4E9D7" stroke="#DAC39E" strokeWidth="1.5" />
          <path d="M10 46c1-8 7-12 14-12s13 4 14 12" fill="#4B433B" stroke={ink} strokeWidth="1.6" />
          <rect x="17" y="32" width="14" height="5.5" rx="2.5" fill="#D98A2B" stroke={ink} strokeWidth="1.3" />
          <circle cx="24" cy="23" r="9.8" fill={skin} stroke={ink} strokeWidth="1.6" />
          <path d="M11.5 16c2-5.5 9-7.8 16.5-6.5 5 .8 8.5 3.6 7.5 6.8-4-.8-8.5-1.5-13-1.5-4.5 0-8.2.5-11 1.2z" fill="#6F4C36" stroke={ink} strokeWidth="1.5" />
          <circle cx="20.2" cy="23.2" r="1.3" fill={ink} />
          <circle cx="27.8" cy="23.2" r="1.3" fill={ink} />
          <path d="M21.2 28c1.4 1.1 4.2 1.1 5.6 0" fill="none" stroke={ink} strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    case "tester":
      // 犬飼 しのぶ: 赤はちまき/クリップ・検査ジャケット
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" style={{ flexShrink: 0 }}>
          <rect x="1" y="1" width="46" height="46" rx="8" fill="#DCEBE3" stroke="#B0CDBE" strokeWidth="1.5" />
          <path d="M10 46c1-8 7-12 14-12s13 4 14 12" fill="#2E6F4E" stroke={ink} strokeWidth="1.6" />
          <circle cx="24" cy="22.5" r="10.2" fill={skin} stroke={ink} strokeWidth="1.6" />
          <path d="M13 21c0-8 5-13 11-13s11 5 11 13c-3-3-6.5-4.5-11-4.5S16 18 13 21z" fill="#322C27" stroke={ink} strokeWidth="1.4" />
          <rect x="13.5" y="15.5" width="21" height="3.6" rx="1.6" fill="#C83E2B" stroke={ink} strokeWidth="1.2" />
          <circle cx="19.8" cy="23.2" r="1.3" fill={ink} />
          <circle cx="28.2" cy="23.2" r="1.3" fill={ink} />
          <path d="M20.8 27.6c2-.8 4.4-.8 6.4 0" fill="none" stroke={ink} strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
  }
}
