export type TeamMemberId =
  | "director"
  | "planner"
  | "programmer"
  | "level"
  | "artsound"
  | "tester";

export interface TeamMemberDef {
  id: TeamMemberId;
  name: string;
  role: string;
  deliverable: string;
  toneHint: string;
  accentColor: string;
  defaultLine: string;
}

export const TEAM_MEMBERS: TeamMemberDef[] = [
  {
    id: "director",
    name: "佐伯 恒一",
    role: "ディレクター",
    deliverable: "進行表・承認ゲート",
    toneHint: "落ち着いて段取りを示す",
    accentColor: "#2A241E",
    defaultLine: "まずは触って確かめてから、直す箇所を決めましょう。",
  },
  {
    id: "planner",
    name: "桐生 なずな",
    role: "企画",
    deliverable: "企画書（1枚）",
    toneHint: "明るく遊びの核を言い当てる",
    accentColor: "#C83E2B",
    defaultLine: "最初の30秒で「気持ちいい！」と思える芯を1本通すよ。",
  },
  {
    id: "programmer",
    name: "瀬戸 航平",
    role: "プログラマー",
    deliverable: "ゲーム定義データ",
    toneHint: "実直で数値に誠実",
    accentColor: "#1F5C73",
    defaultLine: "コヨーテタイムと入力先行は入れておいた。数値はいつでも弄れる。",
  },
  {
    id: "level",
    name: "橘 まりも",
    role: "ステージ担当",
    deliverable: "ステージ・波配置図",
    toneHint: "軽やかで観察眼が鋭い",
    accentColor: "#6E7F4B",
    defaultLine: "1面目で手触りを覚えて、2面目から少しだけ背伸びできる坂にしたよ。",
  },
  {
    id: "artsound",
    name: "鳴海 颯太",
    role: "アート・サウンド",
    deliverable: "色見本・効果音リスト",
    toneHint: "職人肌で質感重視",
    accentColor: "#B87324",
    defaultLine: "色数は絞ったほうが読みやすい。効果音は横の試聴ボタンで聴いてね。",
  },
  {
    id: "tester",
    name: "犬飼 しのぶ",
    role: "テスター",
    deliverable: "ボット実測レポート",
    toneHint: "率直に数字で指摘する",
    accentColor: "#2E6F4E",
    defaultLine: "感情じゃなくて数字で話す。ボットを走らせて詰みがないか見るぞ。",
  },
];

export const TEAM_BY_ID: Record<TeamMemberId, TeamMemberDef> = Object.fromEntries(
  TEAM_MEMBERS.map((m) => [m.id, m])
) as Record<TeamMemberId, TeamMemberDef>;

export interface TeamLogEntry {
  id: string;
  memberId: TeamMemberId;
  text: string;
  createdAt: string;
  source?: "gemini" | "local" | "bot" | "user";
}
