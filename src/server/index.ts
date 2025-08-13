import express from 'express';
import http from 'http';
import { WebSocketServer } from 'ws';
import Tetris from '../games/tetris/definition';

type InputMsg = { type: 'input'; key: string; isDown: boolean };
type ServerMsg = { type: 'snapshot'; data: ReturnType<typeof Tetris.exportSnapshot> };

type Room = {
  id: string;
  tickRate: number; // Hz
  frame: number;
};

function createRoom(id: string, tickRate = 60): Room {
  return { id, tickRate, frame: 0 };
}

function startServer() {
  const app = express();
  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  // 静的ファイル配信（public/index.html）
  app.use(express.static('public'));

  const room = createRoom('local', 60);
  let state = Tetris.init('local-seed', {});

  function reset(seed?: string) {
    const newSeed = seed && seed.length > 0 ? seed : `seed-${Date.now()}`;
    state = Tetris.init(newSeed, {});
    room.frame = 0; // フレームも初期化
  }

  function broadcastSnapshot() {
    const data = Tetris.exportSnapshot(state);
    const msg = JSON.stringify({ type: 'snapshot', data } satisfies ServerMsg);
    wss.clients.forEach((c) => {
      if (c.readyState === 1) c.send(msg);
    });
  }

  wss.on('connection', (ws) => {
    // 接続直後にスナップショット送信
    const snap = Tetris.exportSnapshot(state);
    ws.send(JSON.stringify({ type: 'snapshot', data: snap } satisfies ServerMsg));

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(String(raw));
        if (msg.type === 'input') {
          const m = msg as InputMsg;
          Tetris.applyInput(state, 'p1', { key: m.key, isDown: m.isDown, frame: state.frame });
        } else if (msg.type === 'reset') {
          reset(typeof msg.seed === 'string' ? msg.seed : undefined);
          broadcastSnapshot();
        }
      } catch (e) {
        // eslint-disable-next-line no-console
        console.error('invalid message', e);
      }
    });
  });

  const intervalMs = Math.floor(1000 / room.tickRate);
  setInterval(() => {
    room.frame += 1;
    Tetris.step(state, room.frame);
    broadcastSnapshot();
    if (room.frame % room.tickRate === 0) {
      // eslint-disable-next-line no-console
      console.log(`[tick] room=${room.id} frame=${room.frame}`);
    }
  }, intervalMs);

  const port = process.env.PORT ? Number(process.env.PORT) : 3000;
  // HTTPでの簡易リセット: /reset?seed=xxx
  app.get('/reset', (req, res) => {
    const seedParam = (req.query?.seed as string) || undefined;
    reset(seedParam);
    broadcastSnapshot();
    res.json({ ok: true, seed: Tetris.exportSnapshot(state).seed });
  });
  server.listen(port, () => {
    // eslint-disable-next-line no-console
    console.log(`HTTP http://localhost:${port}  WS ws://localhost:${port}/ws`);
  });
}

if (require.main === module) {
  startServer();
}

export { startServer };
