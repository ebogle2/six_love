import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import {
  DEFAULT_BOT_PERSONAS,
  applyPassTurn,
  applyPlayTile,
  chooseAiMove,
  createMatchState,
  getNextRoundStarterSeat,
  startNewRound,
  toPublicMatchView,
} from './src/shared/dominoEngine.ts';
import { JAMAICAN_CALLS } from './src/shared/dominoTypes.ts';
import type {
  BoardEnd,
  GameRuleMode,
  MatchState,
  OnlineRoomSummary,
  SeatPlayer,
  SlamIntensity,
  TableEmote,
} from './src/shared/dominoTypes.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface ClientConnection {
  ws: WebSocket;
  sessionId: string;
  roomCode: string | null;
  playerName: string;
}

interface LobbySlot {
  seat: number;
  sessionId: string | null;
  name: string;
  isBot: boolean;
  botStyle?: 'slammer' | 'counter' | 'strategist';
  connected: boolean;
}

interface OnlineRoom {
  code: string;
  hostSessionId: string;
  ruleMode: GameRuleMode;
  targetScore: 6 | 3;
  isPublic: boolean;
  fillWithBots: boolean;
  slots: LobbySlot[];
  match: MatchState | null;
  botTimer: ReturnType<typeof setTimeout> | null;
  lastActivity: number;
}

const rooms = new Map<string, OnlineRoom>();
const connections = new Set<ClientConnection>();

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateRoomCode(): string {
  for (let attempt = 0; attempt < 40; attempt++) {
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return `Y${Math.floor(100 + Math.random() * 899)}`;
}

function safeSend(ws: WebSocket, payload: unknown): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function getRoomSockets(code: string): ClientConnection[] {
  const list: ClientConnection[] = [];
  for (const conn of connections) {
    if (conn.roomCode === code && conn.ws.readyState === WebSocket.OPEN) {
      list.push(conn);
    }
  }
  return list;
}

function getPublicRoomSummaries(): OnlineRoomSummary[] {
  const summaries: OnlineRoomSummary[] = [];
  for (const room of rooms.values()) {
    if (!room.isPublic) continue;
    const humanCount = room.slots.filter((s) => s.sessionId !== null).length;
    if (humanCount === 0) continue;
    const hostSlot = room.slots.find((s) => s.sessionId === room.hostSessionId);
    summaries.push({
      code: room.code,
      hostName: hostSlot?.name ?? 'Yard Host',
      ruleMode: room.ruleMode,
      targetScore: room.targetScore,
      humanCount,
      maxHumans: 4,
      fillWithBots: room.fillWithBots,
      status: room.match ? room.match.status : 'lobby',
    });
  }
  return summaries.slice(0, 20);
}

function broadcastRoomList(): void {
  const roomsList = getPublicRoomSummaries();
  for (const conn of connections) {
    if (!conn.roomCode && conn.ws.readyState === WebSocket.OPEN) {
      safeSend(conn.ws, { type: 'rooms_list', rooms: roomsList });
    }
  }
}

function broadcastRoomState(
  room: OnlineRoom,
  eventPayload?: {
    eventType: 'play' | 'pass' | 'round-over' | 'match-over' | 'round-start';
    slamIntensity?: SlamIntensity;
    seat?: number;
    isSixLove?: boolean;
  }
): void {
  room.lastActivity = Date.now();
  const roomConns = getRoomSockets(room.code);
  for (const conn of roomConns) {
    const slot = room.slots.find((s) => s.sessionId === conn.sessionId);
    const viewerSeat = slot ? slot.seat : -1;
    safeSend(conn.ws, {
      type: 'room_state',
      code: room.code,
      seat: viewerSeat,
      isHost: room.hostSessionId === conn.sessionId,
      ruleMode: room.ruleMode,
      targetScore: room.targetScore,
      isPublic: room.isPublic,
      fillWithBots: room.fillWithBots,
      slots: room.slots.map((s) => ({
        seat: s.seat,
        name: s.name,
        isBot: s.isBot,
        botStyle: s.botStyle,
        connected: s.connected,
        occupied: s.sessionId !== null,
        isHost: s.sessionId !== null && s.sessionId === room.hostSessionId,
      })),
      match: room.match ? toPublicMatchView(room.match, viewerSeat) : null,
      event: eventPayload ?? null,
    });
  }
}

function clearBotTimer(room: OnlineRoom): void {
  if (room.botTimer) {
    clearTimeout(room.botTimer);
    room.botTimer = null;
  }
}

function scheduleBotTurnIfNeeded(room: OnlineRoom): void {
  clearBotTimer(room);
  if (!room.match || room.match.status !== 'playing') return;

  const activeSeat = room.match.currentTurn;
  const activePlayer = room.match.players[activeSeat];
  if (!activePlayer || !activePlayer.isBot) return;

  const delay = 720 + Math.floor(Math.random() * 420);
  room.botTimer = setTimeout(() => {
    room.botTimer = null;
    if (!room.match || room.match.status !== 'playing') return;
    if (room.match.currentTurn !== activeSeat) return;

    const decision = chooseAiMove(room.match, activeSeat);
    if (decision.action === 'pass') {
      const res = applyPassTurn(room.match, activeSeat);
      if (res.ok) {
        room.match = res.nextState;
        const isOver = room.match.status === 'round-over' || room.match.status === 'match-over';
        broadcastRoomState(room, {
          eventType:
            room.match.status === 'match-over'
              ? 'match-over'
              : room.match.status === 'round-over'
              ? 'round-over'
              : 'pass',
          seat: activeSeat,
          isSixLove: room.match.roundSummary?.isSixLove ?? false,
        });
        if (!isOver) {
          scheduleBotTurnIfNeeded(room);
        }
      }
    } else {
      const res = applyPlayTile(
        room.match,
        activeSeat,
        decision.tileId,
        decision.end,
        decision.slamIntensity
      );
      if (res.ok) {
        room.match = res.nextState;
        const isOver = room.match.status === 'round-over' || room.match.status === 'match-over';
        broadcastRoomState(room, {
          eventType:
            room.match.status === 'match-over'
              ? 'match-over'
              : room.match.status === 'round-over'
              ? 'round-over'
              : 'play',
          slamIntensity: decision.slamIntensity,
          seat: activeSeat,
          isSixLove: room.match.roundSummary?.isSixLove ?? false,
        });
        if (!isOver) {
          scheduleBotTurnIfNeeded(room);
        }
      }
    }
  }, delay);
}

function buildInitialSlots(hostSessionId: string, hostName: string): LobbySlot[] {
  return [
    {
      seat: 0,
      sessionId: hostSessionId,
      name: hostName,
      isBot: false,
      connected: true,
    },
    { seat: 1, sessionId: null, name: 'Open Seat', isBot: false, connected: false },
    { seat: 2, sessionId: null, name: 'Open Seat', isBot: false, connected: false },
    { seat: 3, sessionId: null, name: 'Open Seat', isBot: false, connected: false },
  ];
}

function leaveCurrentRoom(conn: ClientConnection, explicitLeave: boolean): void {
  if (!conn.roomCode) return;
  const room = rooms.get(conn.roomCode);
  conn.roomCode = null;
  if (!room) return;

  const slot = room.slots.find((s) => s.sessionId === conn.sessionId);
  if (slot) {
    if (!room.match || explicitLeave) {
      slot.sessionId = null;
      slot.connected = false;
      if (room.match) {
        // Convert departed seat into an AI bot mid-match so others can keep playing
        const fallbackBot = DEFAULT_BOT_PERSONAS[slot.seat % DEFAULT_BOT_PERSONAS.length];
        slot.isBot = true;
        slot.name = `${slot.name} (AI)`;
        slot.botStyle = fallbackBot.botStyle;
        const mp = room.match.players[slot.seat];
        if (mp) {
          mp.isBot = true;
          mp.botStyle = fallbackBot.botStyle;
          mp.connected = true;
          mp.name = slot.name;
        }
      } else {
        slot.name = 'Open Seat';
        slot.isBot = false;
      }
    } else {
      // Transient disconnect during match — keep seat reserved for reconnect
      slot.connected = false;
      if (room.match.players[slot.seat]) {
        room.match.players[slot.seat].connected = false;
      }
    }
  }

  // Reassign host if host left
  const remainingHumans = room.slots.filter((s) => s.sessionId !== null);
  if (remainingHumans.length === 0) {
    clearBotTimer(room);
    rooms.delete(room.code);
    broadcastRoomList();
    return;
  }

  if (room.hostSessionId === conn.sessionId) {
    room.hostSessionId = remainingHumans[0].sessionId!;
  }

  broadcastRoomState(room);
  scheduleBotTurnIfNeeded(room);
  broadcastRoomList();
}

function sanitizeName(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.trim().replace(/\s+/g, ' ').slice(0, 18);
  return cleaned.length > 0 ? cleaned : fallback;
}

async function bootstrap(): Promise<void> {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, activeRooms: rooms.size });
  });

  app.get('/api/rooms', (_req, res) => {
    res.json({ rooms: getPublicRoomSummaries() });
  });

  const server = http.createServer(app);
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        ws: { server },
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    const pathname = new URL(request.url ?? '/', 'http://localhost').pathname;
    if (pathname === '/ws') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    }
  });

  wss.on('connection', (ws) => {
    const conn: ClientConnection = {
      ws,
      sessionId: `anon-${Math.random().toString(36).slice(2, 10)}`,
      roomCode: null,
      playerName: 'Yard Player',
    };
    connections.add(conn);

    // Send initial public rooms list
    safeSend(ws, { type: 'rooms_list', rooms: getPublicRoomSummaries() });

    ws.on('message', (rawData) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(rawData));
      } catch {
        safeSend(ws, { type: 'error', message: 'Invalid message payload.' });
        return;
      }

      const type = msg.type;
      if (typeof msg.sessionId === 'string' && msg.sessionId.trim().length > 0) {
        conn.sessionId = msg.sessionId.trim().slice(0, 48);
      }

      if (type === 'list_rooms') {
        safeSend(ws, { type: 'rooms_list', rooms: getPublicRoomSummaries() });
        return;
      }

      if (type === 'create_room') {
        leaveCurrentRoom(conn, true);
        const playerName = sanitizeName(msg.playerName, 'Player 1');
        conn.playerName = playerName;
        const ruleMode: GameRuleMode =
          msg.ruleMode === 'cutthroat' || msg.ruleMode === 'brukup'
            ? msg.ruleMode
            : 'partner';
        const targetScore: 6 | 3 = msg.targetScore === 3 ? 3 : 6;
        const isPublic = msg.isPublic !== false;
        const fillWithBots = msg.fillWithBots !== false;

        const code = generateRoomCode();
        const room: OnlineRoom = {
          code,
          hostSessionId: conn.sessionId,
          ruleMode,
          targetScore,
          isPublic,
          fillWithBots,
          slots: buildInitialSlots(conn.sessionId, playerName),
          match: null,
          botTimer: null,
          lastActivity: Date.now(),
        };
        rooms.set(code, room);
        conn.roomCode = code;
        broadcastRoomState(room);
        broadcastRoomList();
        return;
      }

      if (type === 'join_room') {
        const rawCode = typeof msg.code === 'string' ? msg.code.trim().toUpperCase() : '';
        const room = rooms.get(rawCode);
        if (!room) {
          safeSend(ws, { type: 'error', message: `Table "${rawCode}" was not found.` });
          return;
        }

        const playerName = sanitizeName(msg.playerName, 'Yard Guest');
        conn.playerName = playerName;

        // Check if reconnecting to existing seat
        const existingSlot = room.slots.find((s) => s.sessionId === conn.sessionId);
        if (existingSlot) {
          if (conn.roomCode && conn.roomCode !== room.code) {
            leaveCurrentRoom(conn, true);
          }
          conn.roomCode = room.code;
          existingSlot.connected = true;
          if (room.match && room.match.players[existingSlot.seat]) {
            room.match.players[existingSlot.seat].connected = true;
          }
          broadcastRoomState(room);
          return;
        }

        if (room.match) {
          safeSend(ws, {
            type: 'error',
            message: 'That table is already mid-match. Join an open table or start a new one.',
          });
          return;
        }

        const openSlot = room.slots.find((s) => s.sessionId === null);
        if (!openSlot) {
          safeSend(ws, { type: 'error', message: 'That table already has 4 players.' });
          return;
        }

        leaveCurrentRoom(conn, true);
        openSlot.sessionId = conn.sessionId;
        openSlot.name = playerName;
        openSlot.isBot = false;
        openSlot.connected = true;
        conn.roomCode = room.code;

        broadcastRoomState(room);
        broadcastRoomList();
        return;
      }

      if (type === 'leave_room') {
        leaveCurrentRoom(conn, true);
        safeSend(ws, { type: 'left_room' });
        safeSend(ws, { type: 'rooms_list', rooms: getPublicRoomSummaries() });
        return;
      }

      if (!conn.roomCode) {
        safeSend(ws, { type: 'error', message: 'Not currently seated at a table.' });
        return;
      }

      const room = rooms.get(conn.roomCode);
      if (!room) {
        conn.roomCode = null;
        safeSend(ws, { type: 'error', message: 'Table no longer exists.' });
        return;
      }

      const mySlot = room.slots.find((s) => s.sessionId === conn.sessionId);
      if (!mySlot) {
        safeSend(ws, { type: 'error', message: 'You are not seated at this table.' });
        return;
      }

      if (type === 'swap_seat') {
        if (room.match) return;
        const targetSeat = Number(msg.targetSeat);
        if (!Number.isInteger(targetSeat) || targetSeat < 0 || targetSeat > 3) return;
        const targetSlot = room.slots[targetSeat];
        if (targetSlot.sessionId !== null) return;

        targetSlot.sessionId = mySlot.sessionId;
        targetSlot.name = mySlot.name;
        targetSlot.connected = true;
        targetSlot.isBot = false;

        mySlot.sessionId = null;
        mySlot.name = 'Open Seat';
        mySlot.connected = false;
        mySlot.isBot = false;

        broadcastRoomState(room);
        return;
      }

      if (type === 'update_room_options') {
        if (room.match || room.hostSessionId !== conn.sessionId) return;
        if (typeof msg.fillWithBots === 'boolean') room.fillWithBots = msg.fillWithBots;
        if (
          msg.ruleMode === 'partner' ||
          msg.ruleMode === 'cutthroat' ||
          msg.ruleMode === 'brukup'
        ) {
          room.ruleMode = msg.ruleMode;
        }
        if (msg.targetScore === 6 || msg.targetScore === 3) {
          room.targetScore = msg.targetScore;
        }
        broadcastRoomState(room);
        broadcastRoomList();
        return;
      }

      if (type === 'start_match') {
        if (room.hostSessionId !== conn.sessionId) {
          safeSend(ws, { type: 'error', message: 'Only the table host can deal the match.' });
          return;
        }
        const humanCount = room.slots.filter((s) => s.sessionId !== null).length;
        if (!room.fillWithBots && humanCount < 4) {
          safeSend(ws, {
            type: 'error',
            message: 'Wait for 4 players or enable "Fill Empty Seats with AI".',
          });
          return;
        }

        let botCursor = 0;
        const players: SeatPlayer[] = room.slots.map((slot, idx) => {
          if (slot.sessionId !== null) {
            return {
              seat: idx,
              name: slot.name,
              isBot: false,
              connected: slot.connected,
              team: (idx % 2) as 0 | 1,
            };
          }
          const persona = DEFAULT_BOT_PERSONAS[botCursor % DEFAULT_BOT_PERSONAS.length];
          botCursor++;
          slot.isBot = true;
          slot.name = persona.name;
          slot.botStyle = persona.botStyle;
          slot.connected = true;
          return {
            seat: idx,
            name: persona.name,
            isBot: true,
            botStyle: persona.botStyle,
            connected: true,
            team: (idx % 2) as 0 | 1,
          };
        });

        room.match = createMatchState({
          id: room.code,
          ruleMode: room.ruleMode,
          targetScore: room.targetScore,
          players,
        });

        broadcastRoomState(room, { eventType: 'round-start' });
        broadcastRoomList();
        scheduleBotTurnIfNeeded(room);
        return;
      }

      if (type === 'play_tile' && room.match) {
        const tileId = typeof msg.tileId === 'string' ? msg.tileId : '';
        const end: BoardEnd = msg.end === 'left' ? 'left' : 'right';
        const slamIntensity: SlamIntensity =
          msg.slamIntensity === 'slam' || msg.slamIntensity === 'soft'
            ? msg.slamIntensity
            : 'firm';

        const result = applyPlayTile(room.match, mySlot.seat, tileId, end, slamIntensity);
        if (!result.ok) {
          safeSend(ws, { type: 'error', message: result.error });
          return;
        }

        room.match = result.nextState;
        const eventType =
          room.match.status === 'match-over'
            ? 'match-over'
            : room.match.status === 'round-over'
            ? 'round-over'
            : 'play';

        broadcastRoomState(room, {
          eventType,
          slamIntensity,
          seat: mySlot.seat,
          isSixLove: room.match.roundSummary?.isSixLove ?? false,
        });
        if (room.match.status === 'playing') {
          scheduleBotTurnIfNeeded(room);
        }
        return;
      }

      if (type === 'pass_turn' && room.match) {
        const result = applyPassTurn(room.match, mySlot.seat);
        if (!result.ok) {
          safeSend(ws, { type: 'error', message: result.error });
          return;
        }

        room.match = result.nextState;
        const eventType =
          room.match.status === 'match-over'
            ? 'match-over'
            : room.match.status === 'round-over'
            ? 'round-over'
            : 'pass';

        broadcastRoomState(room, {
          eventType,
          seat: mySlot.seat,
          isSixLove: room.match.roundSummary?.isSixLove ?? false,
        });
        if (room.match.status === 'playing') {
          scheduleBotTurnIfNeeded(room);
        }
        return;
      }

      if (type === 'next_round' && room.match && room.match.status === 'round-over') {
        const starter = getNextRoundStarterSeat(room.match);
        room.match = startNewRound(room.match, starter);
        broadcastRoomState(room, { eventType: 'round-start' });
        scheduleBotTurnIfNeeded(room);
        return;
      }

      if (type === 'rematch' && room.match && room.match.status === 'match-over') {
        room.match = createMatchState({
          id: room.code,
          ruleMode: room.ruleMode,
          targetScore: room.targetScore,
          players: room.match.players,
        });
        broadcastRoomState(room, { eventType: 'round-start' });
        scheduleBotTurnIfNeeded(room);
        return;
      }

      if (type === 'send_emote') {
        const call = JAMAICAN_CALLS.find((c) => c.id === msg.callId);
        if (!call) return;
        const emote: TableEmote = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          seat: mySlot.seat,
          playerName: mySlot.name,
          text: call.label,
          soundType: call.soundType,
          timestamp: Date.now(),
        };
        for (const c of getRoomSockets(room.code)) {
          safeSend(c.ws, { type: 'emote', emote });
        }
        return;
      }
    });

    ws.on('close', () => {
      connections.delete(conn);
      leaveCurrentRoom(conn, false);
    });
  });

  // Periodic cleanup of stale rooms (15 minutes inactive)
  setInterval(() => {
    const cutoff = Date.now() - 15 * 60 * 1000;
    let removed = false;
    for (const [code, room] of rooms.entries()) {
      if (room.lastActivity < cutoff && getRoomSockets(code).length === 0) {
        clearBotTimer(room);
        rooms.delete(code);
        removed = true;
      }
    }
    if (removed) broadcastRoomList();
  }, 60_000);

  const PORT = Number(process.env.PORT || 3000);
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Six-Love Jamaican Dominoes server running on http://0.0.0.0:${PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
