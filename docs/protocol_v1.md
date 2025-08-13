# 通信プロトコル v1（WebSocket）

初期バージョンのWSメッセージ仕様。序盤はJSON、負荷増でバイナリ（Protobuf等）へ移行可。

## 共通
- `version`: クライアント/サーバのプロトコル互換性確認。
- `matchId`, `roomId`, `playerId`, `frame`（サーバtickの単調増加）
- すべてのメッセージは`type`フィールドを持つ（例: `"type":"join_room"`）。

## メッセージ一覧
- `join_room` クライアント→サーバ
  - req: `{ type: "join_room", roomId, preferredGameId? }`
  - res: `{ type: "room_joined", roomId, players, options }`
- `match_ready` サーバ→クライアント
  - `{ type: "match_ready", players, gameIdsPerPlayer }`
- `start_match` サーバ→クライアント
  - `{ type: "start_match", seed, tickRate, startFrame }`
- `input` クライアント→サーバ
  - `{ type: "input", seq, frame, key, isDown }`（長押しは圧縮）
- `events` サーバ→クライアント
  - `{ type: "events", frame, events: [...] }`（TopOut, LinesCleared等）
- `attack` 双方向
  - `{ type: "attack", frame, to: TargetSpec, units: AttackUnit[] }`
- `state_delta` サーバ→クライアント
  - `{ type: "state_delta", frame, patch }`（クライアントは適用/補正）
- `snapshot` サーバ→クライアント
  - `{ type: "snapshot", frame, full }`（再接続/観戦/ドリフト補正）
- `ping`/`pong` 双方向
  - RTT計測/接続維持
- `error` サーバ→クライアント
  - `{ type: "error", code, message }`

## 型（抜粋・概念）
```ts
type PlayerID = string;
type Frame = number;
type AttackUnit = { amount: number; type: 'garbage'; source: PlayerID };
type TargetSpec = { mode: 'all'|'random'|'focus'; playerId?: PlayerID };
```

## 入力の順序保証と再送
- 各`input`に`seq`を付与、サーバは欠番を検出してバッファリング/補正。
- 再送は冪等。重複は`seq`で破棄。

## スナップショット/デルタ
- 定期的/必要時に`snapshot`、通常は`state_delta`で帯域最適化。
- クライアントは`frame`を比較し、先祖関係を満たさない場合は`full`で置換。

## 変更履歴
- v1.0.0: 初版。入力/イベント/攻撃/スナップショットを定義。

