import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer } from 'ws';
import {
  applyBlockHpUpdate,
  applyChatSend,
  applyIslandRemove,
  applyIslandUpsert,
  applyPlaceBlock,
  applyPlayerHit,
  applyPlayerState,
  applyPveDamage,
  applyPveSync,
  applyRemoveBlock,
  applyRoomConfig,
  applyVoyageUpdate,
  createApiApp,
  flushRoomBatches,
  joinPlayerToRoom,
  removePlayerFromRoom,
  rooms,
  sanitizeText,
  type Room,
} from './api/index';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

async function startServer() {
  const app = createApiApp();
  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 128 * 1024 });

  // 10Hz batched room state broadcast (eliminates N² per-packet broadcast storm for 15+ players)
  setInterval(() => {
    flushRoomBatches();
  }, 100);

  wss.on('connection', (ws) => {
    const playerId = `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
    let currentRoom: Room | null = null;
    let lastChatTs = 0;

    const leaveCurrentRoom = () => {
      if (!currentRoom) return;
      removePlayerFromRoom(currentRoom, playerId);
      currentRoom = null;
    };

    ws.on('message', (raw) => {
      let data: Record<string, unknown>;
      try {
        data = JSON.parse(String(raw));
      } catch {
        return;
      }

      const type = String(data.type || '');

      if (type === 'room:join') {
        leaveCurrentRoom();
        const roomId = sanitizeText(data.roomId, 64);
        const room = rooms.get(roomId);
        if (!room) {
          ws.send(JSON.stringify({ type: 'error', message: 'Lobby not found.' }));
          return;
        }
        const joinToken = sanitizeText(data.joinToken, 128) || undefined;
        const password = sanitizeText(data.password, 32) || undefined;
        const res = joinPlayerToRoom(room, playerId, data.name, ws, { joinToken, password });
        if (!res.ok) {
          ws.send(JSON.stringify({ type: 'error', message: res.error }));
          return;
        }
        currentRoom = room;
        ws.send(JSON.stringify(res.initPayload));
        return;
      }

      if (!currentRoom) return;

      if (type === 'player:state') {
        applyPlayerState(currentRoom, playerId, data);
        return;
      }

      if (type === 'raft:voyage') {
        applyVoyageUpdate(currentRoom, playerId, data);
        return;
      }

      if (type === 'player:hit') {
        applyPlayerHit(currentRoom, playerId, data);
        return;
      }

      if (type === 'raft:place') {
        applyPlaceBlock(currentRoom, playerId, data);
        return;
      }

      if (type === 'raft:remove') {
        applyRemoveBlock(currentRoom, playerId, data.key);
        return;
      }

      if (type === 'raft:hp') {
        applyBlockHpUpdate(currentRoom, playerId, data);
        return;
      }

      if (type === 'island:upsert') {
        applyIslandUpsert(currentRoom, playerId, data.island);
        return;
      }

      if (type === 'island:remove') {
        applyIslandRemove(currentRoom, playerId, data.islandId);
        return;
      }

      if (type === 'pve:sync') {
        applyPveSync(currentRoom, playerId, data);
        return;
      }

      if (type === 'pve:damage') {
        applyPveDamage(currentRoom, playerId, data);
        return;
      }

      if (type === 'chat:send') {
        const now = Date.now();
        if (now - lastChatTs < 650) return;
        lastChatTs = now;
        applyChatSend(currentRoom, playerId, data.text, data.channel);
        return;
      }

      if (type === 'room:config') {
        applyRoomConfig(currentRoom, playerId, data);
        return;
      }

      if (type === 'room:kick' && currentRoom.hostId === playerId) {
        const targetId = sanitizeText(data.targetId, 64);
        if (targetId && targetId !== playerId) {
          const targetWs = currentRoom.sockets.get(targetId);
          if (data.ban) currentRoom.bannedIds.add(targetId);
          if (targetWs) {
            targetWs.send(
              JSON.stringify({ type: 'error', message: data.ban ? 'Banned by host.' : 'Kicked by host.' }),
            );
            targetWs.close();
          } else {
            removePlayerFromRoom(currentRoom, targetId);
          }
        }
        return;
      }

      if (type === 'room:leave') {
        leaveCurrentRoom();
      }
    });

    ws.on('close', () => {
      leaveCurrentRoom();
    });
  });

  // Serve bundled MP3 sound effects & music with proper audio/mpeg & byte-range support
  app.use('/sounds', express.static(path.resolve(__dirname, 'public/sounds'), { maxAge: '1h' }));

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`OCEANCRAFT server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start OCEANCRAFT server:', err);
  process.exit(1);
});
