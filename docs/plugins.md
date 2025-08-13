# プラグインSDK（ゲーム拡張）

各ゲームは共通インターフェース`GameDefinition`を実装してサーバに組み込まれます。

## 目的
- 決定的（deterministic）なゲーム進行。
- 入出力を標準化して異種対戦を可能にする。

## インターフェース（TypeScript概念）
```ts
export type GameInitOptions = { width?: number; height?: number; [k: string]: unknown };
export type Event = { type: string; [k: string]: unknown };
export type Snapshot = unknown; // JSONシリアライズ可能
export type PlayerID = string;
export type Frame = number;
export type AttackUnit = { amount: number; type: 'garbage'; source: PlayerID };

export interface GameDefinition<State> {
  id: string;
  init(seed: string, options: GameInitOptions): State;
  applyInput(state: State, playerId: PlayerID, input: { key: string; isDown: boolean; frame: Frame }): Event[];
  step(state: State, frame: Frame): Event[];
  mapOutbound(event: Event): AttackUnit[]; // 送出（ライン消去等→攻撃）
  applyInbound(state: State, attack: AttackUnit): Event[]; // 受信（攻撃→妨害）
  exportSnapshot(state: State): Snapshot;
  importSnapshot(snapshot: Snapshot): State;
}
```

## 決定性要件
- RNGは`seed`から生成し、tick/入力適用順序でのみ分岐。
- 演算は整数主体（浮動小数は丸めを固定）。
- 同一`seed`+同一入力列→同一`Snapshot`になることをCIで検証。

## 攻撃正規化
- 各ゲーム内イベントを`AttackUnit`に変換（詳細は`attack_normalization.md`）。
- 受信側は`applyInbound`で自ゲームの妨害表現にマッピング。

## スナップショット互換性
- `exportSnapshot`はJSONで安定化。将来の互換のため`version`付与を推奨。

