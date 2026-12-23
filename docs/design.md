# つくえ製作所 — 設計メモ (`docs/design.md`)

## 1. サービス名と理由
- **サービス名**：『つくえ製作所 〜ちいさなゲーム開発室〜』
- **理由**：「AIが自動で量産する工場」ではなく、小さな制作室の木机の上で6人の職人が紙の企画書・付箋・進行表・テストモニター・朱肉の合格ハンコを使ってゲームを組み立て、自分で遊んでダメな箇所を直していく手触りを日本人に覚えやすく表すため。

## 2. ユーザー体験の流れ（判断は最大3回以内）
開いてすぐに完成済みの2作品（全5版履歴つき）を即プレイ・テスト比較・編集できる。新規にお題から制作するときも、ユーザーの判断は最大3回で完結する。

1. **判断① 企画案の承認**：お題を入力すると企画担当が3案を作成。1案を選んで承認する。
2. **自動制作＆実測（待ち操作のみ）**：実装・ステージ・絵と音の作成 → ヘッドレスボットによる自動テストプレイ → 不合格時は差し戻し＆数値修正＆再テストまで自動で進む。
3. **判断② 試遊・テスト結果の確認**：実機モニターとテスト結果（クリア率・死亡点マップ・到達距離検査）を見て、このまま仕上げへ進むか、気になる点をチャット/スライダーで手直しする。
4. **判断③ 完成承認（合格ハンコ）**：完成版へ朱肉の「合格」ハンコを押し、IndexedDBに永続保存し、必要に応じてHTML 1ファイルで書き出す。

## 3. AI開発チーム6役割と成果物
ロボットや回路ではなく、名前・顔（描き下ろしSVG似顔絵）・口調のある6人として配置し、画面上の状態・一言コメントはすべて実処理と連動する。

| 役割 | 名前 | 口調の特徴 | 主な成果物 |
| :--- | :--- | :--- | :--- |
| ディレクター | 佐伯 恒一 | 落ち着いて簡潔、段取り重視 | 進行表・承認ゲート管理 |
| 企画 | 桐生 なずな | 明るく的確、遊びの核にこだわる | 企画書（1枚・3案比較） |
| プログラマー | 瀬戸 航平 | 実直で数値志向、無理を止める | ゲーム定義JSON・物理/挙動パッチ |
| ステージ担当 | 橘 まりも | 軽やかで観察眼が鋭い | ステージ／ウェーブ配置データ・難易度曲線 |
| アート・サウンド | 鳴海 颯太 | 職人肌、手触りと色調を語る | 7色パレット色見本・Web Audio効果音リスト（試聴可） |
| テスター | 犬飼 しのぶ | 率直で容赦ない、数字で語る | ヘッドレスボット実測レポート・死亡点マップ |

## 4. アーキテクチャ設計（契約先行・純ロジック隔離・ハイブリッドAI）
- **単一スキーマ (`src/game-core/types.ts`, `src/game-core/schema.ts`)**：UI・iframeゲーム本体・Gemini API出力・自作エンジン・自動テストボットのすべてが `GameSpec`（`schemaVersion: 1`）を共通契約にする。Gemini応答・外部入力はすべて Zod 検証＋数値クランプ＋文字列サニタイズを通す。
- **純ロジック隔離 (`src/game-core/`)**：固定時間ステップ `1/60s` の更新・物理・当たり判定・スコア・3種ボット（放置・ランダム・ジャンル別作戦）・ジャンプ到達距離解析を、`window` / `document` / `Canvas` / `AudioContext` / `fetch` / storage に一切触れない純 TypeScript で実装。単体テストで禁止グローバル不在を機械検証する。
- **ハイブリッドAI (`src/studio/adapter.ts`)**：共通インターフェース `StudioAdapter` を1枚定義し、`GeminiAdapter`（`/api/studio` 経由・`@google/genai` Interactions API・モデル名は `src/studio/ai-config.ts` の定数で一元管理）と `LocalEngineAdapter`（ブラウザ内・日本語キーワード解析・手続き生成・ボット指標連動の数理自動修正）を同じ契約で切り替える。
  - APIキーは `.env.local`（Git無視）から `src/app/api/studio/route.ts` のみで参照し、未設定・タイムアウト（15秒）・回数上限・レート制限・出力破損時はHTTP 200 `{ ok: false, fallback: true }` を返してコンソールエラー0で自作エンジンへ自動切替する。
- **隔離実行と書き出し (`src/runtime/`)**：ゲーム本体は `esbuild` で1本のIIFEに束ね、`<iframe sandbox="allow-scripts">` の `srcDoc` 内で動かす（opaque origin 前提のため storage を呼ばない）。`postMessage` はプロトコル名・種別・数値範囲を厳密検証する。同じバンドルから外部通信ゼロの単体 `.html` ファイルを書き出す。
- **編集履歴の安全 (`src/studio/useStudioStore.ts`)**：スライダー移動中・ドラッグ中は `previewSpec` だけ即時更新し、確定時（`pointerup` / `RUNTIME_ENTITY_DRAG_COMMIT` / チャット送信）に1回だけ版・Undo履歴へ積む。保存は IndexedDB（`tsukue-studio-v1`）で永続化する。

## 5. 画面世界観と禁止事項回避方針
- **世界観**：「小さなゲームスタジオの制作机」。生成り紙（`#FAF7F0`）、木机マット（`#EDE6D8`）、墨インク（`#2A241E`）を基調に、意味のある差し色3色だけを使う。
  - **朱肉 `#C83E2B`**：合格ハンコ・差し戻し・死亡点・注目アクション
  - **藍鉄 `#1F5C73`**：選択中の対象枠・操作モード・主要ボタン
  - **検査深緑 `#2E6F4E`**：テスト合格・Gemini連携中・回復/ゴール
- **タイポグラフィ**：`Noto Serif CJK JP`（見出し）、`Noto Sans CJK JP`（本文・UI）、`Noto Sans Mono CJK JP`（数値・JSON）を外部CDN通信ゼロで指定。
- **禁止事項の徹底回避**：紫〜青グラデーション、発光ネオン・オーブ・キラキラ、`backdrop-filter` ガラス風カード、中央寄せ「AIで〇〇を加速」ヒーロー、ロボット顔・回路モチーフ、絵文字だけカード、無意味な3D背景、グレー角丸管理画面、中身のない宣伝文句は一切使わない。

## 6. 事前判断ログ
- フレームワークは Next.js App Router（Route Handler で `GEMINI_API_KEY` をサーバー隔離）＋ Vanilla CSS（CSSカスタムプロパティ中心、Tailwind不使用）。
- Gemini API は最新の `@google/genai` Interactions API（`ai.interactions.create` + `response_format: { type: "text", mime_type: "application/json", schema }`）を採用し、デフォルトモデルは `gemini-4-hydrogen` を `src/studio/ai-config.ts` の1か所に定数定義する。
- 看板2ジャンル（横スクロール・ジャンプアクション『ぜんまい塔の郵便屋』／見下ろし型シューティング『星屑灯台の夜警団』）を各3面／4ウェーブ＋2段階ボス戦・全5版履歴つきで作り込み、質を優先する。

## 7. 自由生成モード（全ジャンル対応・既存モードと共存）
- **モード自動判定と手動切替**：お題がジャンプACT／見下ろしSTG以外の場合に「自由生成モード」を自動選択し、ウィザード上部から `自動判定` / `堅牢モード` / `自由生成モード` をいつでも切り替え可能。
- **絵柄2案の比較選択**：採用した企画に対して、アート・サウンド担当（鳴海）が配色・線幅・背景質感・音色の異なる2案のSVGプレビューを並べて提示し、選択した方を生成コード・編集履歴・HTML書き出しへそのまま反映する。
- **二重の静的検査 (`src/studio/custom-game-guard.ts`)**：`generateCustomGame` / `repairCustomGame` の出力HTMLに対し、サーバー側（`/api/studio`）とクライアント側（`adapter.ts`）の両方で禁止パターン（`fetch` / `XMLHttpRequest` / `WebSocket` / 外部URL・CDN / `localStorage` / `document.cookie` / `window.top` / `eval` / `new Function` / 容量上限超過 / `<canvas>`欠落）を検査し、不合格なら HTTP 200 `{ ok: false, fallback: true }` で安全に差し戻す。
- **隔離iframe自動検証＆修復ループ (`src/studio/custom-verifier.ts`)**：生成HTMLを `<iframe sandbox="allow-scripts">` に実ロードし、`window.onerror`・`unhandledrejection`・Canvas存在/白紙単色チェック・疑似入力・`postMessage` ping/pong を実測する。エラー検出時は最大3回までテスター（犬飼）→プログラマー（瀬戸）の自動修復＆再検証を実行し、各試行をバージョン履歴へ保存する。
- **ローカルフォールバック完成ゲーム（3ジャンル）**：APIキー未設定・タイムアウト時もリズムゲーム／落ち物マッチ3パズル／ミニ探索RPGの単体HTML（Web Audio・タッチ操作・タイトル/プレイ/リザルト/リトライ付き）が即座に動作し、付箋チャットでの改造・絵柄切替・不具合混入→自動修復の実演・Undo/Redo・HTML1ファイル書き出し・IndexedDB保持に対応する。
- **検証済みモデル定数 (`src/studio/ai-config.ts`)**：公式 Gemini API ドキュメント（Interactions API 対応モデル一覧）で確認した `gemini-4-hydrogen` / `gemini-4-neon` / `gemini-3.8-flash` / `gemini-3.5-flash-lite` を使用。

