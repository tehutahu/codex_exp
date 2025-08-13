import Tetris from '../../../src/games/tetris/definition';

describe('Tetris determinism', () => {
  test('same seed produces identical snapshots after N frames', () => {
    const seed = 'determinism-seed-1';
    const s1 = Tetris.init(seed, {});
    const s2 = Tetris.init(seed, {});

    const frames = 120;
    for (let i = 0; i < frames; i++) {
      Tetris.step(s1, s1.frame + 1);
      Tetris.step(s2, s2.frame + 1);
    }

    const snap1 = Tetris.exportSnapshot(s1);
    const snap2 = Tetris.exportSnapshot(s2);
    expect(snap1).toEqual(snap2);
  });

  test('same seed + same inputs -> identical', () => {
    const seed = 'input-seed-1';
    const s1 = Tetris.init(seed, {});
    const s2 = Tetris.init(seed, {});
    const inputs = [
      { f: 1, k: 'Right' },
      { f: 2, k: 'Right' },
      { f: 3, k: 'RotateCW' },
      { f: 10, k: 'SoftDrop' },
      { f: 12, k: 'SoftDrop' },
      { f: 15, k: 'Left' },
      { f: 20, k: 'HardDrop' },
      { f: 25, k: 'Hold' },
      { f: 30, k: 'RotateCCW' },
      { f: 35, k: 'HardDrop' },
    ];
    const maxF = 120;
    for (let f = 1; f <= maxF; f++) {
      for (const i of inputs) {
        if (i.f === f) {
          Tetris.applyInput(s1, 'p1', { key: i.k, isDown: true, frame: f });
          Tetris.applyInput(s2, 'p1', { key: i.k, isDown: true, frame: f });
        }
      }
      Tetris.step(s1, f);
      Tetris.step(s2, f);
    }
    expect(Tetris.exportSnapshot(s1)).toEqual(Tetris.exportSnapshot(s2));
  });
});
