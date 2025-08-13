import type { AttackUnit, Event, Frame, PlayerID } from '../../../packages/shared/src';
import { xorshift32 } from '../../../packages/shared/src';

export type GameInitOptions = { width?: number; height?: number };

type Cell = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7; // 0=空, 1-7=I,O,T,S,Z,J,L
type PieceID = 1 | 2 | 3 | 4 | 5 | 6 | 7;
type Rot = 0 | 1 | 2 | 3; // 0:spawn,1:90,2:180,3:270

type ActivePiece = {
  id: PieceID;
  x: number;
  y: number;
  r: Rot;
  locked: boolean;
};

export type TetrisState = {
  version: string;
  width: number;
  height: number;
  seed: string;
  rng: () => number;
  frame: number;

  board: Cell[][]; // [y][x]
  bag: PieceID[]; // 7-bagキュー
  queue: PieceID[]; // ネクスト（数個先まで）
  hold: PieceID | 0;
  holdUsed: boolean;
  active: ActivePiece | null;
  gravity: number; // フレーム/1セル（例: 60なら1秒で1セル）
  gravCounter: number; // 経過フレーム
  lockDelay: number; // 固定遅延フレーム
  lockCounter: number; // 接地中の経過
  linesClearedTotal: number;
  b2b: boolean;
  combo: number;
  over: boolean;
};

// 4x4マトリクスの各回転形状
const SHAPES: Record<PieceID, number[][][]> = {
  // I
  1: [
    [
      [0, 0, 0, 0],
      [1, 1, 1, 1],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ],
    [
      [0, 0, 1, 0],
      [0, 0, 1, 0],
      [0, 0, 1, 0],
      [0, 0, 1, 0],
    ],
    [
      [0, 0, 0, 0],
      [1, 1, 1, 1],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ],
    [
      [0, 0, 1, 0],
      [0, 0, 1, 0],
      [0, 0, 1, 0],
      [0, 0, 1, 0],
    ],
  ],
  // O
  2: [
    [
      [0, 2, 2, 0],
      [0, 2, 2, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ],
    [
      [0, 2, 2, 0],
      [0, 2, 2, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ],
    [
      [0, 2, 2, 0],
      [0, 2, 2, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ],
    [
      [0, 2, 2, 0],
      [0, 2, 2, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ],
  ],
  // T
  3: rotFrom([[0, 3, 0], [3, 3, 3], [0, 0, 0]]),
  // S
  4: rotFrom([[0, 4, 4], [4, 4, 0], [0, 0, 0]]),
  // Z
  5: rotFrom([[5, 5, 0], [0, 5, 5], [0, 0, 0]]),
  // J
  6: rotFrom([[6, 0, 0], [6, 6, 6], [0, 0, 0]]),
  // L
  7: rotFrom([[0, 0, 7], [7, 7, 7], [0, 0, 0]]),
};

// SRSキック（簡略）: JLSTZ & I で別テーブル
const KICKS_JLSTZ: Record<string, [number, number][]> = {
  '0>1': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
  '1>0': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
  '1>2': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
  '2>1': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
  '2>3': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
  '3>2': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
  '3>0': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
  '0>3': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
};
const KICKS_I: Record<string, [number, number][]> = {
  '0>1': [[0, 0], [-2, 0], [1, 0], [-2, -1], [1, 2]],
  '1>0': [[0, 0], [2, 0], [-1, 0], [2, 1], [-1, -2]],
  '1>2': [[0, 0], [-1, 0], [2, 0], [-1, 2], [2, -1]],
  '2>1': [[0, 0], [1, 0], [-2, 0], [1, -2], [-2, 1]],
  '2>3': [[0, 0], [2, 0], [-1, 0], [2, 1], [-1, -2]],
  '3>2': [[0, 0], [-2, 0], [1, 0], [-2, -1], [1, 2]],
  '3>0': [[0, 0], [1, 0], [-2, 0], [1, -2], [-2, 1]],
  '0>3': [[0, 0], [-1, 0], [2, 0], [-1, 2], [2, -1]],
};

function rotFrom(base3x3: number[][]): number[][][] {
  const pad4 = (m: number[][], id: number) => {
    const out: number[][] = [
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ];
    for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) out[y][x] = m[y][x] ? id : 0;
    return out;
  };
  const id = base3x3.flat().find((v) => v !== 0) || 0;
  const rot = (m: number[][]) => {
    const r: number[][] = [
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
    ];
    for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) r[x][2 - y] = m[y][x];
    return r;
  };
  const r0 = base3x3;
  const r1 = rot(r0);
  const r2 = rot(r1);
  const r3 = rot(r2);
  return [pad4(r0, id), pad4(r1, id), pad4(r2, id), pad4(r3, id)];
}

function emptyBoard(w: number, h: number): Cell[][] {
  const b: Cell[][] = [];
  for (let y = 0; y < h; y++) b.push(Array(w).fill(0) as Cell[]);
  return b;
}

function cloneBoard(b: Cell[][]): Cell[][] {
  return b.map((row) => row.slice()) as Cell[][];
}

function inBounds(state: TetrisState, x: number, y: number): boolean {
  return x >= 0 && x < state.width && y >= 0 && y < state.height;
}

function collide(state: TetrisState, ap: ActivePiece): boolean {
  const shape = SHAPES[ap.id][ap.r];
  for (let dy = 0; dy < 4; dy++) {
    for (let dx = 0; dx < 4; dx++) {
      const v = shape[dy][dx];
      if (!v) continue;
      const x = ap.x + dx;
      const y = ap.y + dy;
      if (y < 0) continue; // 画面外上は許容
      if (!inBounds(state, x, y)) return true;
      if (state.board[y][x] !== 0) return true;
    }
  }
  return false;
}

function placeable(state: TetrisState, ap: ActivePiece): boolean {
  return !collide(state, ap);
}

function merge(state: TetrisState, ap: ActivePiece) {
  const b = state.board;
  const shape = SHAPES[ap.id][ap.r];
  for (let dy = 0; dy < 4; dy++) {
    for (let dx = 0; dx < 4; dx++) {
      const v = shape[dy][dx] as Cell;
      if (!v) continue;
      const x = ap.x + dx;
      const y = ap.y + dy;
      if (y >= 0 && y < state.height && x >= 0 && x < state.width) b[y][x] = v;
    }
  }
}

function clearLines(state: TetrisState): number {
  const w = state.width;
  const newRows: Cell[][] = [];
  let cleared = 0;
  for (let y = 0; y < state.height; y++) {
    const full = state.board[y].every((c) => c !== 0);
    if (full) cleared++;
    else newRows.push(state.board[y]);
  }
  for (let i = 0; i < cleared; i++) newRows.unshift(Array(w).fill(0) as Cell[]);
  if (cleared > 0) state.board = newRows;
  state.linesClearedTotal += cleared;
  state.combo = cleared > 0 ? state.combo + 1 : -1;
  return cleared;
}

function newBag(rng: () => number): PieceID[] {
  const arr: PieceID[] = [1, 2, 3, 4, 5, 6, 7];
  // Fisher-Yates
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function popNext(state: TetrisState): PieceID {
  if (state.queue.length < 7) state.queue.push(...newBag(state.rng));
  const id = state.queue.shift()!;
  return id;
}

function spawn(state: TetrisState): boolean {
  const id = popNext(state);
  const ap: ActivePiece = {
    id,
    x: Math.floor(state.width / 2) - 2,
    y: 0,
    r: 0,
    locked: false,
  };
  if (collide(state, ap)) {
    return false; // top out
  }
  state.active = ap;
  state.lockCounter = 0;
  state.holdUsed = false;
  return true;
}

function tryRotate(state: TetrisState, dir: 1 | -1) {
  if (!state.active) return;
  const from = state.active.r;
  const to = (((from + (dir === 1 ? 1 : 3)) % 4) as unknown) as Rot;
  const table = state.active.id === 1 ? KICKS_I : KICKS_JLSTZ;
  const key = `${from}>${to}`;
  const kicks = table[key] || [[0, 0]];
  for (const [dx, dy] of kicks) {
    const cand: ActivePiece = { ...state.active, r: to, x: state.active.x + dx, y: state.active.y + dy };
    if (placeable(state, cand)) {
      state.active = cand;
      return;
    }
  }
}

function tryMove(state: TetrisState, dx: number, dy: number): boolean {
  if (!state.active) return false;
  const cand: ActivePiece = { ...state.active, x: state.active.x + dx, y: state.active.y + dy };
  if (placeable(state, cand)) {
    state.active = cand;
    if (dy > 0) state.lockCounter = 0; // 下移動でロック遅延リセット（簡易）
    return true;
  }
  return false;
}

function hardDrop(state: TetrisState) {
  if (!state.active) return;
  while (tryMove(state, 0, 1)) {
    // fall
  }
  lockPiece(state);
}

function lockPiece(state: TetrisState) {
  if (!state.active) return;
  // トップアウト判定: 固着時にブロックの一部が可視領域外（y < 0）ならゲームオーバー
  const shape = SHAPES[state.active.id][state.active.r];
  let topOut = false;
  for (let dy = 0; dy < 4; dy++) {
    for (let dx = 0; dx < 4; dx++) {
      if (!shape[dy][dx]) continue;
      const gy = state.active.y + dy;
      if (gy < 0) topOut = true;
    }
  }
  merge(state, state.active);
  state.active = null;
  const cleared = clearLines(state);
  if (cleared > 0) state.b2b = cleared === 4 ? true : state.b2b; // 簡易: TetrisのみB2B維持
  else state.b2b = false;
  if (topOut) {
    state.over = true;
    return;
  }
  spawn(state);
}

export type TetrisSnapshot = {
  version: string;
  width: number;
  height: number;
  frame: number;
  seed: string;
  board: Cell[][];
  queue: PieceID[];
  hold: 0 | PieceID;
  active: ActivePiece | null;
  linesClearedTotal: number;
  b2b: boolean;
  combo: number;
  over: boolean;
};

export const Tetris = {
  id: 'tetris',

  init(seed: string, options: GameInitOptions = {}): TetrisState {
    const width = options.width ?? 10;
    const height = options.height ?? 20;
    const rng = xorshift32(seed);
    const state: TetrisState = {
      version: '0.1.0',
      width,
      height,
      seed,
      rng,
      frame: 0,
      board: emptyBoard(width, height),
      bag: [],
      queue: newBag(rng).slice(),
      hold: 0,
      holdUsed: false,
      active: null,
      gravity: 30, // 視認性のため初期はやや速め（0.5秒/1マス）
      gravCounter: 0,
      lockDelay: 30, // 0.5秒相当
      lockCounter: 0,
      linesClearedTotal: 0,
      b2b: false,
      combo: -1,
      over: false,
    };
    spawn(state);
    return state;
  },

  applyInput(
    state: TetrisState,
    _playerId: PlayerID,
    input: { key: string; isDown: boolean; frame: Frame }
  ): Event[] {
    if (!input.isDown) return [];
    switch (input.key) {
      case 'Left':
        tryMove(state, -1, 0);
        break;
      case 'Right':
        tryMove(state, 1, 0);
        break;
      case 'SoftDrop':
        tryMove(state, 0, 1);
        break;
      case 'HardDrop':
        hardDrop(state);
        break;
      case 'RotateCW':
        tryRotate(state, 1);
        break;
      case 'RotateCCW':
        tryRotate(state, -1);
        break;
      case 'Hold':
        if (!state.active || state.holdUsed) break;
        {
          const current = state.active.id;
          const next = state.hold || popNext(state);
          state.hold = current;
          state.holdUsed = true;
          // 新しいアクティブ
          state.active = { id: next as PieceID, x: Math.floor(state.width / 2) - 2, y: -2, r: 0, locked: false };
          if (collide(state, state.active)) {
            // トップアウト
            state.active = null;
          }
        }
        break;
    }
    return [];
  },

  step(state: TetrisState, _frame: Frame): Event[] {
    state.frame += 1;
    const events: Event[] = [];
    if (state.over) {
      return events;
    }
    if (!state.active) {
      // すでにトップアウトしている可能性
      const ok = spawn(state);
      if (!ok) {
        events.push({ type: 'TopOut' });
        state.over = true;
        return events;
      }
    }

    // 重力処理
    state.gravCounter += 1;
    if (state.gravCounter >= state.gravity) {
      state.gravCounter = 0;
      const moved = tryMove(state, 0, 1);
      if (!moved) {
        state.lockCounter += state.gravity; // 重力タイミングで接地中加算
        if (state.lockCounter >= state.lockDelay) lockPiece(state);
      }
    } else {
      // 接地判定（足元に衝突していたらロックカウント経過）
      if (state.active && !placeable(state, { ...state.active, y: state.active.y + 1 })) {
        state.lockCounter += 1;
        if (state.lockCounter >= state.lockDelay) lockPiece(state);
      } else {
        state.lockCounter = 0;
      }
    }

    return events;
  },

  mapOutbound(event: Event): AttackUnit[] {
    if (event.type === 'LinesCleared') {
      const n = (event as any).n as number;
      let amount = 0;
      if (n === 1) amount = 0.8;
      else if (n === 2) amount = 1.5;
      else if (n === 3) amount = 2.5;
      else if (n >= 4) amount = 4.0;
      if (amount > 0) {
        return [{ amount, type: 'garbage', source: (event as any).playerId as string } as AttackUnit];
      }
    }
    return [];
  },

  applyInbound(_state: TetrisState, _attack: AttackUnit): Event[] {
    // M2でガーベジ適用を実装予定。M1では未使用。
    return [];
  },

  exportSnapshot(state: TetrisState): TetrisSnapshot {
    return {
      version: state.version,
      width: state.width,
      height: state.height,
      frame: state.frame,
      seed: state.seed,
      board: cloneBoard(state.board),
      queue: state.queue.slice(),
      hold: state.hold,
      active: state.active ? { ...state.active } : null,
      linesClearedTotal: state.linesClearedTotal,
      b2b: state.b2b,
      combo: state.combo,
      over: state.over,
    };
  },

  importSnapshot(snapshot: TetrisSnapshot): TetrisState {
    const s: TetrisState = {
      version: snapshot.version,
      width: snapshot.width,
      height: snapshot.height,
      frame: snapshot.frame,
      seed: snapshot.seed,
      rng: xorshift32(snapshot.seed),
      board: cloneBoard(snapshot.board as Cell[][]),
      bag: [],
      queue: (snapshot.queue as PieceID[]).slice(),
      hold: snapshot.hold as 0 | PieceID,
      holdUsed: false,
      active: snapshot.active as ActivePiece | null,
      gravity: 60,
      gravCounter: 0,
      lockDelay: 30,
      lockCounter: 0,
      linesClearedTotal: snapshot.linesClearedTotal as number,
      b2b: snapshot.b2b as boolean,
      combo: snapshot.combo as number,
      over: snapshot.over as boolean,
    };
    return s;
  },
};

export default Tetris;
