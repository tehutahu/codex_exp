# 攻撃正規化と相殺

異種対戦でも公平性を保つため、各ゲームの攻撃は共通単位`AttackUnit`へ正規化します。

## AttackUnit
```ts
type AttackUnit = { amount: number; type: 'garbage'; source: PlayerID };
```

## 送出側（例: テトリス）
- Single: 0.8u
- Double: 1.5u
- Triple: 2.5u
- Tetris: 4.0u
- T-Spin Mini: 1.5u
- T-Spin: 2.5u
- Back-to-Back: +0.5u（直近攻撃に加算）
- Combo: +0.2u/段（継続加算）

実装指針:
- 直近イベントの合算後に`units`として送出。小数は内部で固定小数点化して誤差を抑制。

## 受信側（例: ぷよ風）
- `1.0u ≒ おじゃまN個`をゲーム毎に定義して`applyInbound`で変換。
- 受信キューで相殺（自分の送出分を優先的に打ち消し）。

## 相殺と配信ルール
- 相殺: 受信待ちキューの累積`amount`から打ち消し、残差のみ適用。
- ターゲティング: `TargetSpec`により全体/ランダム/フォーカスを切替。

