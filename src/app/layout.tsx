import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "つくえ製作所 — ちいさなゲーム開発室",
  description:
    "6人のAI開発チームと企画から自動テストプレイ・修正・書き出しまで進める、ハイブリッドAIゲーム開発スタジオ。",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ja">
      <body>{children}</body>
    </html>
  );
}
