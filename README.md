# Multiplayer Puzzle Platform（開発者向け）

本リポジトリは、サーバ権威・決定的シミュレーションを核にしたリアルタイム対戦パズル基盤です。初期実装としてテトリス（M1コア）と、WebSocketサーバ＋簡易ブラウザUIを提供しています。

## クイックスタート
- 要件: Node.js 18+（推奨: 18/20）
- 初回セットアップ: `make setup`（同等: `npm ci`）
- 開発サーバ起動（自動再起動）: `make dev`（同等: `npm run dev`）
- 単発起動: `make run`（同等: `npm start`）
- アクセス: `http://localhost:3000/`（WS: `ws://localhost:3000/ws`）

トラブル時（ポート占有）: `lsof -nP -iTCP:3000 -sTCP:LISTEN` で確認し、不要プロセスを停止してください。

## スクリプト一覧（Make）
- `make setup` 依存導入
- `make dev` nodemonによるホットリロード開発
- `make run` サーバ単発起動
- `make test` Jest（ts-jest）による単体テスト＋カバレッジ
- `make lint` ESLint + Prettier + Typeチェック

## プロジェクト構成（抜粋）
- `src/server/`: HTTP + WebSocketサーバ（`/ws`）とtickループ
- `src/client/`: UI雛形（本実装は `public/index.html`）
- `src/games/tetris/`: テトリスM1コア（盤面/7Bag/回転/重力/固着/消去/ホールド）
- `packages/shared/`: 共有型・決定的RNG
- `public/`: 簡易UI（Canvas）
- `docs/`: 仕様書（アーキテクチャ/プロトコル/プラグイン/攻撃正規化/テスト/ロードマップ）
- `tests/`: 決定性テスト

## UI操作（簡易版）
- 移動: `←/→`
- ソフトドロップ: `↓`
- ハードドロップ: `↑`（`Space`も可）
- 回転: `X`（右回転）/`Z`（左回転）
- ホールド: `C`
- リセット: `R`（または右パネルのボタン、`/reset?seed=` でも可）

右パネルの最上段にWS接続状態（connected/disconnected等）を表示します。スナップショット未受信時は盤面上部にメッセージが出ます。

## 開発メモ
- サーバtickはauthoritative。クライアントは入力のみ送信。
- 決定性: seeded RNG（xorshift32）＋整数演算主体。テストで同一seed/入力の一致を検証。
- 異種対戦を見据え、`AttackUnit`による攻撃正規化を導入予定（M2以降で本格化）。

## 既知の制限（M1）
- ガーベジ/相殺の適用は未実装（M2予定）。
- T-Spinなど高度判定は未実装。B2Bは簡易（Tetrisのみ維持）。
- ネットコードは最小構成（入力圧縮、遅延最適化は今後）。

## 仕様書
詳細は `docs/` を参照してください。
- アーキテクチャ: `docs/architecture.md`
- 通信プロトコル v1: `docs/protocol_v1.md`
- プラグインSDK: `docs/plugins.md`
- 攻撃正規化/相殺: `docs/attack_normalization.md`
- テトリス仕様（初期）: `docs/tetris_spec.md`
- テスト方針/決定性: `docs/testing.md`
- ロードマップ: `docs/roadmap.md`

## トラブルシュート
- 画面が更新されない/WSが空表示
  - ブラウザのハードリロード（Cmd+Shift+R / Ctrl+F5）
  - 右パネルの「WS:」が `(connected)` になっているか確認
  - サーバログ: `/tmp/tetris_server.log`（開発時）
- 3000番が競合
  - `lsof -nP -iTCP:3000 -sTCP:LISTEN` で確認しプロセス停止

---

このREADMEは開発者向けです。ユーザー向けガイドはM2以降の公開UI実装時に追加します。
