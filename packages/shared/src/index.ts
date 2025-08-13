// 共有型・ユーティリティ

export type PlayerID = string;
export type Frame = number;

export type AttackUnit = {
  amount: number; // 正規化された攻撃量（固定小数点想定）
  type: 'garbage';
  source: PlayerID;
};

export type Event = { type: string; [k: string]: unknown };

// シンプルなseeded PRNG（Xorshift32）
export function xorshift32(seedStr: string) {
  let h = 2166136261 >>> 0; // FNV-like hash 32bit
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let state = h || 0xdeadbeef;
  return function next() {
    // xorshift32
    let x = state >>> 0;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    state = x >>> 0;
    // [0,1)
    return (state >>> 0) / 0xffffffff;
  };
}

