import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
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
import {
  JAMAICAN_CALLS,
  ONLINE_PAUSE_BUDGET_MS,
  TURN_TIMER_MS,
} from './src/shared/dominoTypes.ts';
import type {
  BoardEnd,
  GameRuleMode,
  MatchState,
  OnlineRoomSummary,
  PauseStateView,
  SeatPlayer,
  SlamIntensity,
  TableEmote,
} from './src/shared/dominoTypes.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Initialize Firebase Admin SDK with projectId only for stateless ID token verification (no IAM needed)
function initFirebaseAdminAuth() {
  const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
  const raw = fs.readFileSync(configPath, 'utf8');
  const parsed = JSON.parse(raw) as { projectId?: string };
  const projectId = parsed.projectId;
  if (!projectId || projectId === 'remixed-project-id') {
    throw new Error('Firebase projectId is missing in firebase-applet-config.json.');
  }
  const adminApp = getApps().length ? getApp() : initializeApp({ projectId });
  return getAuth(adminApp);
}

const adminAuth = initFirebaseAdminAuth();

// --- Sliding-Window Rate Limiter ---
class SlidingWindowLimiter {
  private buckets = new Map<string, number[]>();

  public check(key: string, maxCount: number, windowMs: number): { allowed: boolean; retryAfterSec: number } {
    const now = Date.now();
    const cutoff = now - windowMs;
    const timestamps = (this.buckets.get(key) ?? []).filter((t) => t > cutoff);
    if (timestamps.length >= maxCount) {
      const oldest = timestamps[0] ?? now;
      const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
      this.buckets.set(key, timestamps);
      return { allowed: false, retryAfterSec };
    }
    timestamps.push(now);
    this.buckets.set(key, timestamps);
    return { allowed: true, retryAfterSec: 0 };
  }

  public prune(maxWindowMs: number): void {
    const cutoff = Date.now() - maxWindowMs;
    for (const [key, list] of this.buckets.entries()) {
      const kept = list.filter((t) => t > cutoff);
      if (kept.length === 0) {
        this.buckets.delete(key);
      } else {
        this.buckets.set(key, kept);
      }
    }
  }
}

const httpApiLimiter = new SlidingWindowLimiter();
const wsUpgradeLimiter = new SlidingWindowLimiter();
const wsAuthLimiter = new SlidingWindowLimiter();
const roomCreateLimiter = new SlidingWindowLimiter();

const MAX_ACTIVE_ROOMS = 200;
const MAX_CONCURRENT_WS_PER_IP = 6;
const WS_MAX_PAYLOAD_BYTES = 8 * 1024; // 8 KiB max frame size
const WS_MSG_LIMIT_COUNT = 25;
const WS_MSG_LIMIT_WINDOW_MS = 10_000;
const WS_EMOTE_COOLDOWN_MS = 2_000;
const WS_MAX_STRIKES = 5;

const ipConnectionCounts = new Map<string, number>();

function getClientIp(req: http.IncomingMessage): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim().length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

function isOriginAllowed(req: http.IncomingMessage): boolean {
  const origin = req.headers.origin;
  if (!origin) return true; // Non-browser / same-origin clients without Origin header
  const forwardedHost = req.headers['x-forwarded-host'];
  const hostHeader =
    (typeof forwardedHost === 'string' ? forwardedHost.split(',')[0].trim() : null) ||
    req.headers.host ||
    '';
  if (!hostHeader) return false;
  try {
    const originHost = new URL(origin).host;
    return originHost === hostHeader || originHost.startsWith('localhost:') || originHost.startsWith('127.0.0.1:');
  } catch {
    return false;
  }
}

interface ClientConnection {
  ws: WebSocket;
  ip: string;
  isAlive: boolean;
  authenticatedUid: string | null;
  roomCode: string | null;
  playerName: string;
  msgTimestamps: number[];
  lastEmoteAt: number;
  rateLimitStrikes: number;
}

interface LobbySlot {
  seat: number;
  uid: string | null;
  name: string;
  isBot: boolean;
  botStyle?: 'slammer' | 'counter' | 'strategist';
  connected: boolean;
}

interface OnlineRoom {
  code: string;
  hostUid: string;
  ruleMode: GameRuleMode;
  targetScore: 6 | 3;
  isPublic: boolean;
  fillWithBots: boolean;
  slots: LobbySlot[];
  match: MatchState | null;
  botTimer: ReturnType<typeof setTimeout> | null;
  turnTimer: ReturnType<typeof setTimeout> | null;
  turnDeadlineMs: number | null;
  isPaused: boolean;
  pausedBySeat: number | null;
  pausedAtMs: number | null;
  pausedTurnRemainingMs: number | null;
  pauseBudgetsMs: [number, number, number, number];
  pauseTimer: ReturnType<typeof setTimeout> | null;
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
    const humanCount = room.slots.filter((s) => s.uid !== null).length;
    if (humanCount === 0) continue;
    const hostSlot = room.slots.find((s) => s.uid === room.hostUid);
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
    const slot = conn.authenticatedUid
      ? room.slots.find((s) => s.uid === conn.authenticatedUid)
      : undefined;
    const viewerSeat = slot ? slot.seat : -1;
    safeSend(conn.ws, {
      type: 'room_state',
      code: room.code,
      seat: viewerSeat,
      isHost: conn.authenticatedUid !== null && room.hostUid === conn.authenticatedUid,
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
        occupied: s.uid !== null,
        isHost: s.uid !== null && s.uid === room.hostUid,
      })),
      match: room.match ? toPublicMatchView(room.match, viewerSeat) : null,
      turnRemainingMs:
        room.match && room.match.status === 'playing'
          ? room.isPaused
            ? room.pausedTurnRemainingMs
            : room.turnDeadlineMs !== null
            ? Math.max(0, room.turnDeadlineMs - Date.now())
            : null
          : null,
      pauseState: room.match ? buildPauseStateView(room) : null,
      event: eventPayload ?? null,
    });
  }
}

function clearPauseTimer(room: OnlineRoom): void {
  if (room.pauseTimer) {
    clearTimeout(room.pauseTimer);
    room.pauseTimer = null;
  }
}

function getLivePauseBudgetsMs(room: OnlineRoom): [number, number, number, number] {
  const copy: [number, number, number, number] = [...room.pauseBudgetsMs] as [
    number,
    number,
    number,
    number,
  ];
  if (room.isPaused && room.pausedBySeat !== null && room.pausedAtMs !== null) {
    const elapsed = Math.max(0, Date.now() - room.pausedAtMs);
    copy[room.pausedBySeat] = Math.max(0, copy[room.pausedBySeat] - elapsed);
  }
  return copy;
}

function buildPauseStateView(room: OnlineRoom): PauseStateView {
  const budgets = getLivePauseBudgetsMs(room);
  const pauserName =
    room.isPaused && room.pausedBySeat !== null
      ? room.match?.players[room.pausedBySeat]?.name ??
        room.slots[room.pausedBySeat]?.name ??
        'Player'
      : null;

  return {
    isPaused: room.isPaused,
    pausedBySeat: room.isPaused ? room.pausedBySeat : null,
    pausedByName: pauserName,
    pauseBudgetsMs: budgets,
    activePauseRemainingMs:
      room.isPaused && room.pausedBySeat !== null ? budgets[room.pausedBySeat] : null,
  };
}

function resetPauseStateForMatch(room: OnlineRoom): void {
  clearPauseTimer(room);
  room.isPaused = false;
  room.pausedBySeat = null;
  room.pausedAtMs = null;
  room.pausedTurnRemainingMs = null;
  room.pauseBudgetsMs = [
    ONLINE_PAUSE_BUDGET_MS,
    ONLINE_PAUSE_BUDGET_MS,
    ONLINE_PAUSE_BUDGET_MS,
    ONLINE_PAUSE_BUDGET_MS,
  ];
}

function pauseOnlineRoom(
  room: OnlineRoom,
  seat: number
): { ok: true } | { ok: false; error: string } {
  if (!room.match || room.match.status !== 'playing') {
    return { ok: false, error: 'You can only pause during active play.' };
  }
  if (room.isPaused) {
    return { ok: false, error: 'The game is already paused.' };
  }
  const budgetLeft = room.pauseBudgetsMs[seat] ?? 0;
  if (budgetLeft <= 0) {
    return {
      ok: false,
      error: 'You have used all 5 minutes of your pause time for this match.',
    };
  }

  const remainingTurn =
    room.turnDeadlineMs !== null ? Math.max(1000, room.turnDeadlineMs - Date.now()) : null;
  clearTurnTimers(room);
  clearPauseTimer(room);

  room.isPaused = true;
  room.pausedBySeat = seat;
  room.pausedAtMs = Date.now();
  room.pausedTurnRemainingMs = remainingTurn;

  room.pauseTimer = setTimeout(() => {
    room.pauseTimer = null;
    resumeOnlineRoom(room, true);
  }, budgetLeft);

  broadcastRoomState(room);
  return { ok: true };
}

function resumeOnlineRoom(room: OnlineRoom, autoExpired: boolean): void {
  if (!room.isPaused) return;
  clearPauseTimer(room);

  const seat = room.pausedBySeat;
  const startedAt = room.pausedAtMs;
  if (seat !== null && startedAt !== null) {
    const elapsed = Math.max(0, Date.now() - startedAt);
    room.pauseBudgetsMs[seat] = autoExpired
      ? 0
      : Math.max(0, room.pauseBudgetsMs[seat] - elapsed);
  }

  const savedTurnMs = room.pausedTurnRemainingMs;
  room.isPaused = false;
  room.pausedBySeat = null;
  room.pausedAtMs = null;
  room.pausedTurnRemainingMs = null;

  if (room.match && room.match.status === 'playing') {
    if (autoExpired && seat !== null && room.match.lastAction) {
      const pauserName = room.match.players[seat]?.name ?? 'Player';
      room.match.lastAction = {
        ...room.match.lastAction,
        message: `${pauserName}'s pause timer ran out — game resumed`,
      };
    }
    const activePlayer = room.match.players[room.match.currentTurn];
    if (activePlayer && !activePlayer.isBot) {
      room.turnDeadlineMs = Date.now() + (savedTurnMs ?? TURN_TIMER_MS);
    } else {
      room.turnDeadlineMs = null;
    }
    broadcastRoomState(room);
    scheduleNextTurnTimer(room);
  } else {
    broadcastRoomState(room);
  }
}

function clearTurnTimers(room: OnlineRoom): void {
  if (room.botTimer) {
    clearTimeout(room.botTimer);
    room.botTimer = null;
  }
  if (room.turnTimer) {
    clearTimeout(room.turnTimer);
    room.turnTimer = null;
  }
  room.turnDeadlineMs = null;
}

function prepareTurnDeadline(room: OnlineRoom): void {
  if (!room.match || room.match.status !== 'playing') {
    room.turnDeadlineMs = null;
    return;
  }
  const activePlayer = room.match.players[room.match.currentTurn];
  if (activePlayer && !activePlayer.isBot) {
    room.turnDeadlineMs = Date.now() + TURN_TIMER_MS;
  } else {
    room.turnDeadlineMs = null;
  }
}

function executeAutoMoveForSeat(
  room: OnlineRoom,
  activeSeat: number,
  isTimeoutAutoPlay: boolean
): void {
  if (!room.match || room.match.status !== 'playing') return;
  if (room.match.currentTurn !== activeSeat) return;

  const activePlayer = room.match.players[activeSeat];
  const decision = chooseAiMove(room.match, activeSeat);

  if (decision.action === 'pass') {
    const res = applyPassTurn(room.match, activeSeat);
    if (!res.ok) return;
    room.match = res.nextState;
    if (isTimeoutAutoPlay && room.match.lastAction) {
      room.match.lastAction = {
        ...room.match.lastAction,
        message: `Time up — ${activePlayer.name} auto-knocked (Pass)`,
      };
    }
    const isOver = room.match.status === 'round-over' || room.match.status === 'match-over';
    if (!isOver) {
      prepareTurnDeadline(room);
    } else {
      room.turnDeadlineMs = null;
    }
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
      scheduleNextTurnTimer(room);
    } else {
      clearTurnTimers(room);
    }
  } else {
    const intensity: SlamIntensity = isTimeoutAutoPlay ? 'firm' : decision.slamIntensity;
    const res = applyPlayTile(
      room.match,
      activeSeat,
      decision.tileId,
      decision.end,
      intensity
    );
    if (!res.ok) return;
    room.match = res.nextState;
    if (isTimeoutAutoPlay && room.match.lastAction) {
      const played = room.match.lastAction.tile;
      room.match.lastAction = {
        ...room.match.lastAction,
        message: played
          ? `Time up — ${activePlayer.name} auto-played [${played.a}|${played.b}]`
          : `Time up — ${activePlayer.name} auto-played`,
      };
    }
    const isOver = room.match.status === 'round-over' || room.match.status === 'match-over';
    if (!isOver) {
      prepareTurnDeadline(room);
    } else {
      room.turnDeadlineMs = null;
    }
    broadcastRoomState(room, {
      eventType:
        room.match.status === 'match-over'
          ? 'match-over'
          : room.match.status === 'round-over'
          ? 'round-over'
          : 'play',
      slamIntensity: intensity,
      seat: activeSeat,
      isSixLove: room.match.roundSummary?.isSixLove ?? false,
    });
    if (!isOver) {
      scheduleNextTurnTimer(room);
    } else {
      clearTurnTimers(room);
    }
  }
}

function scheduleNextTurnTimer(room: OnlineRoom): void {
  if (room.botTimer) {
    clearTimeout(room.botTimer);
    room.botTimer = null;
  }
  if (room.turnTimer) {
    clearTimeout(room.turnTimer);
    room.turnTimer = null;
  }

  if (!room.match || room.match.status !== 'playing' || room.isPaused) {
    if (!room.isPaused) room.turnDeadlineMs = null;
    return;
  }

  const activeSeat = room.match.currentTurn;
  const activePlayer = room.match.players[activeSeat];
  if (!activePlayer) return;

  if (activePlayer.isBot) {
    room.turnDeadlineMs = null;
    const delay = 720 + Math.floor(Math.random() * 420);
    room.botTimer = setTimeout(() => {
      room.botTimer = null;
      executeAutoMoveForSeat(room, activeSeat, false);
    }, delay);
  } else {
    const remainingMs =
      room.turnDeadlineMs !== null
        ? Math.max(0, room.turnDeadlineMs - Date.now())
        : TURN_TIMER_MS;
    if (room.turnDeadlineMs === null) {
      room.turnDeadlineMs = Date.now() + remainingMs;
    }
    room.turnTimer = setTimeout(() => {
      room.turnTimer = null;
      executeAutoMoveForSeat(room, activeSeat, true);
    }, remainingMs);
  }
}

function buildInitialSlots(hostUid: string, hostName: string): LobbySlot[] {
  return [
    {
      seat: 0,
      uid: hostUid,
      name: hostName,
      isBot: false,
      connected: true,
    },
    { seat: 1, uid: null, name: 'Open Seat', isBot: false, connected: false },
    { seat: 2, uid: null, name: 'Open Seat', isBot: false, connected: false },
    { seat: 3, uid: null, name: 'Open Seat', isBot: false, connected: false },
  ];
}

function leaveCurrentRoom(conn: ClientConnection, explicitLeave: boolean): void {
  if (!conn.roomCode || !conn.authenticatedUid) {
    conn.roomCode = null;
    return;
  }
  const room = rooms.get(conn.roomCode);
  conn.roomCode = null;
  if (!room) return;

  const slot = room.slots.find((s) => s.uid === conn.authenticatedUid);
  if (slot) {
    if (!room.match || explicitLeave) {
      slot.uid = null;
      slot.connected = false;
      if (room.match) {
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
      slot.connected = false;
      if (room.match.players[slot.seat]) {
        room.match.players[slot.seat].connected = false;
      }
    }
  }

  const remainingHumans = room.slots.filter((s) => s.uid !== null);
  if (remainingHumans.length === 0) {
    clearTurnTimers(room);
    clearPauseTimer(room);
    rooms.delete(room.code);
    broadcastRoomList();
    return;
  }

  if (room.hostUid === conn.authenticatedUid) {
    room.hostUid = remainingHumans[0].uid!;
  }

  // If the player who paused leaves or disconnects, auto-resume so the table cannot hang
  if (room.isPaused && slot && room.pausedBySeat === slot.seat) {
    resumeOnlineRoom(room, false);
    broadcastRoomList();
    return;
  }

  if (room.match && room.match.status === 'playing' && room.match.players[room.match.currentTurn]?.isBot) {
    room.turnDeadlineMs = null;
  }
  broadcastRoomState(room);
  scheduleNextTurnTimer(room);
  broadcastRoomList();
}

function sanitizeName(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.trim().replace(/\s+/g, ' ').slice(0, 24);
  return cleaned.length > 0 ? cleaned : fallback;
}

function checkWsMessageRateLimit(conn: ClientConnection): boolean {
  const now = Date.now();
  const cutoff = now - WS_MSG_LIMIT_WINDOW_MS;
  conn.msgTimestamps = conn.msgTimestamps.filter((t) => t > cutoff);
  if (conn.msgTimestamps.length >= WS_MSG_LIMIT_COUNT) {
    conn.rateLimitStrikes++;
    if (conn.rateLimitStrikes >= WS_MAX_STRIKES) {
      safeSend(conn.ws, {
        type: 'error',
        message: 'Disconnected due to repeated rate limit violations.',
      });
      conn.ws.close(1008, 'Rate limit exceeded');
    } else {
      safeSend(conn.ws, {
        type: 'error',
        message: 'Too many requests. Please slow down briefly.',
      });
    }
    return false;
  }
  conn.msgTimestamps.push(now);
  return true;
}

async function bootstrap(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '16kb' }));

  // HTTP API Rate Limiting (60 requests / minute / IP)
  app.use('/api', (req, res, next) => {
    const ip = getClientIp(req);
    const check = httpApiLimiter.check(ip, 60, 60_000);
    if (!check.allowed) {
      res.setHeader('Retry-After', String(check.retryAfterSec));
      res.status(429).json({ error: 'Too many requests. Please try again shortly.' });
      return;
    }
    next();
  });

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

  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: WS_MAX_PAYLOAD_BYTES,
  });

  server.on('upgrade', (request, socket, head) => {
    const pathname = new URL(request.url ?? '/', 'http://localhost').pathname;
    if (pathname !== '/ws') {
      return;
    }

    // Cross-Site WebSocket Hijacking protection
    if (!isOriginAllowed(request)) {
      socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
      socket.destroy();
      return;
    }

    const ip = getClientIp(request);

    // Handshake rate limit (20 upgrades / minute / IP)
    const upgradeCheck = wsUpgradeLimiter.check(ip, 20, 60_000);
    if (!upgradeCheck.allowed) {
      socket.write(
        `HTTP/1.1 429 Too Many Requests\r\nRetry-After: ${upgradeCheck.retryAfterSec}\r\nConnection: close\r\n\r\n`
      );
      socket.destroy();
      return;
    }

    // Per-IP concurrent connection cap
    const currentCount = ipConnectionCounts.get(ip) ?? 0;
    if (currentCount >= MAX_CONCURRENT_WS_PER_IP) {
      socket.write('HTTP/1.1 429 Too Many Requests\r\nConnection: close\r\n\r\n');
      socket.destroy();
      return;
    }

    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit('connection', ws, request);
    });
  });

  wss.on('connection', (ws, req) => {
    const ip = getClientIp(req);
    ipConnectionCounts.set(ip, (ipConnectionCounts.get(ip) ?? 0) + 1);

    const conn: ClientConnection = {
      ws,
      ip,
      isAlive: true,
      authenticatedUid: null,
      roomCode: null,
      playerName: 'Yard Player',
      msgTimestamps: [],
      lastEmoteAt: 0,
      rateLimitStrikes: 0,
    };
    connections.add(conn);

    ws.on('pong', () => {
      conn.isAlive = true;
    });

    // Public room list can be browsed immediately
    safeSend(ws, { type: 'rooms_list', rooms: getPublicRoomSummaries() });

    ws.on('message', async (rawData) => {
      if (!checkWsMessageRateLimit(conn)) {
        return;
      }

      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(rawData));
      } catch {
        safeSend(ws, { type: 'error', message: 'Invalid message payload.' });
        return;
      }

      if (!msg || typeof msg !== 'object' || Array.isArray(msg)) {
        safeSend(ws, { type: 'error', message: 'Invalid message structure.' });
        return;
      }

      const type = msg.type;

      // Authenticate connection using Firebase ID token (verified cryptographically via Admin SDK)
      if (type === 'auth') {
        const authRate = wsAuthLimiter.check(conn.ip, 10, 60_000);
        if (!authRate.allowed) {
          safeSend(ws, {
            type: 'auth_error',
            message: 'Too many authentication attempts. Please wait a moment.',
          });
          return;
        }

        const idToken = typeof msg.idToken === 'string' ? msg.idToken.trim() : '';
        if (!idToken || idToken.length > 4096) {
          conn.authenticatedUid = null;
          safeSend(ws, {
            type: 'auth_error',
            message: 'A valid Google sign-in token is required for online multiplayer.',
          });
          return;
        }

        try {
          const decoded = await adminAuth.verifyIdToken(idToken);
          if (!decoded.email_verified) {
            conn.authenticatedUid = null;
            safeSend(ws, {
              type: 'auth_error',
              message: 'Please verify your email address before joining online tables.',
            });
            return;
          }
          conn.authenticatedUid = decoded.uid;
          safeSend(ws, { type: 'auth_ok', uid: decoded.uid });
        } catch {
          conn.authenticatedUid = null;
          safeSend(ws, {
            type: 'auth_error',
            message: 'Session verification failed. Please sign in again.',
          });
        }
        return;
      }

      if (type === 'list_rooms') {
        safeSend(ws, { type: 'rooms_list', rooms: getPublicRoomSummaries() });
        return;
      }

      if (type === 'leave_room') {
        leaveCurrentRoom(conn, true);
        safeSend(ws, { type: 'left_room' });
        safeSend(ws, { type: 'rooms_list', rooms: getPublicRoomSummaries() });
        return;
      }

      // All room creation, joining, and gameplay actions require a verified Firebase ID token
      if (!conn.authenticatedUid) {
        safeSend(ws, {
          type: 'error',
          message: 'Sign in with Google to create or join online multiplayer tables.',
        });
        return;
      }

      const uid = conn.authenticatedUid;

      if (type === 'create_room') {
        if (rooms.size >= MAX_ACTIVE_ROOMS) {
          safeSend(ws, {
            type: 'error',
            message: 'The online lounge is currently full. Please join an open table or try again shortly.',
          });
          return;
        }

        const createCheck = roomCreateLimiter.check(uid, 3, 5 * 60_000);
        if (!createCheck.allowed) {
          safeSend(ws, {
            type: 'error',
            message: `Room creation limit reached. Try again in ${createCheck.retryAfterSec}s.`,
          });
          return;
        }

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
          hostUid: uid,
          ruleMode,
          targetScore,
          isPublic,
          fillWithBots,
          slots: buildInitialSlots(uid, playerName),
          match: null,
          botTimer: null,
          turnTimer: null,
          turnDeadlineMs: null,
          isPaused: false,
          pausedBySeat: null,
          pausedAtMs: null,
          pausedTurnRemainingMs: null,
          pauseBudgetsMs: [
            ONLINE_PAUSE_BUDGET_MS,
            ONLINE_PAUSE_BUDGET_MS,
            ONLINE_PAUSE_BUDGET_MS,
            ONLINE_PAUSE_BUDGET_MS,
          ],
          pauseTimer: null,
          lastActivity: Date.now(),
        };
        rooms.set(code, room);
        conn.roomCode = code;
        broadcastRoomState(room);
        broadcastRoomList();
        return;
      }

      if (type === 'join_room') {
        const rawCode = typeof msg.code === 'string' ? msg.code.trim().toUpperCase().slice(0, 8) : '';
        const room = rooms.get(rawCode);
        if (!room) {
          safeSend(ws, { type: 'error', message: `Table "${rawCode}" was not found.` });
          return;
        }

        const playerName = sanitizeName(msg.playerName, 'Yard Guest');
        conn.playerName = playerName;

        // Reconnect to existing seat cryptographically bound to verified UID
        const existingSlot = room.slots.find((s) => s.uid === uid);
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

        const openSlot = room.slots.find((s) => s.uid === null);
        if (!openSlot) {
          safeSend(ws, { type: 'error', message: 'That table already has 4 players.' });
          return;
        }

        leaveCurrentRoom(conn, true);
        openSlot.uid = uid;
        openSlot.name = playerName;
        openSlot.isBot = false;
        openSlot.connected = true;
        conn.roomCode = room.code;

        broadcastRoomState(room);
        broadcastRoomList();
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

      const mySlot = room.slots.find((s) => s.uid === uid);
      if (!mySlot) {
        safeSend(ws, { type: 'error', message: 'You are not seated at this table.' });
        return;
      }

      if (type === 'swap_seat') {
        if (room.match) return;
        const targetSeat = Number(msg.targetSeat);
        if (!Number.isInteger(targetSeat) || targetSeat < 0 || targetSeat > 3) return;
        const targetSlot = room.slots[targetSeat];
        if (targetSlot.uid !== null) return;

        targetSlot.uid = mySlot.uid;
        targetSlot.name = mySlot.name;
        targetSlot.connected = true;
        targetSlot.isBot = false;

        mySlot.uid = null;
        mySlot.name = 'Open Seat';
        mySlot.connected = false;
        mySlot.isBot = false;

        broadcastRoomState(room);
        return;
      }

      if (type === 'update_room_options') {
        if (room.match || room.hostUid !== uid) return;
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
        if (room.hostUid !== uid) {
          safeSend(ws, { type: 'error', message: 'Only the table host can deal the match.' });
          return;
        }
        const humanCount = room.slots.filter((s) => s.uid !== null).length;
        if (!room.fillWithBots && humanCount < 4) {
          safeSend(ws, {
            type: 'error',
            message: 'Wait for 4 players or enable "Fill Empty Seats with AI".',
          });
          return;
        }

        let botCursor = 0;
        const players: SeatPlayer[] = room.slots.map((slot, idx) => {
          if (slot.uid !== null) {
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

        clearTurnTimers(room);
        resetPauseStateForMatch(room);
        prepareTurnDeadline(room);
        broadcastRoomState(room, { eventType: 'round-start' });
        broadcastRoomList();
        scheduleNextTurnTimer(room);
        return;
      }

      if (type === 'pause_game' && room.match) {
        const res = pauseOnlineRoom(room, mySlot.seat);
        if (!res.ok) {
          safeSend(ws, { type: 'error', message: res.error });
        }
        return;
      }

      if (type === 'resume_game' && room.match) {
        if (!room.isPaused) return;
        if (room.pausedBySeat !== mySlot.seat && room.hostUid !== uid) {
          safeSend(ws, {
            type: 'error',
            message: 'Only the player who paused or the table host can resume the game.',
          });
          return;
        }
        resumeOnlineRoom(room, false);
        return;
      }

      if (type === 'play_tile' && room.match) {
        if (room.isPaused) {
          safeSend(ws, { type: 'error', message: 'Game is paused. Resume to continue playing.' });
          return;
        }
        const tileId = typeof msg.tileId === 'string' ? msg.tileId.slice(0, 8) : '';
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

        clearTurnTimers(room);
        room.match = result.nextState;
        const eventType =
          room.match.status === 'match-over'
            ? 'match-over'
            : room.match.status === 'round-over'
            ? 'round-over'
            : 'play';

        if (room.match.status === 'playing') {
          prepareTurnDeadline(room);
        }
        broadcastRoomState(room, {
          eventType,
          slamIntensity,
          seat: mySlot.seat,
          isSixLove: room.match.roundSummary?.isSixLove ?? false,
        });
        if (room.match.status === 'playing') {
          scheduleNextTurnTimer(room);
        }
        return;
      }

      if (type === 'pass_turn' && room.match) {
        if (room.isPaused) {
          safeSend(ws, { type: 'error', message: 'Game is paused. Resume to continue playing.' });
          return;
        }
        const result = applyPassTurn(room.match, mySlot.seat);
        if (!result.ok) {
          safeSend(ws, { type: 'error', message: result.error });
          return;
        }

        clearTurnTimers(room);
        room.match = result.nextState;
        const eventType =
          room.match.status === 'match-over'
            ? 'match-over'
            : room.match.status === 'round-over'
            ? 'round-over'
            : 'pass';

        if (room.match.status === 'playing') {
          prepareTurnDeadline(room);
        }
        broadcastRoomState(room, {
          eventType,
          seat: mySlot.seat,
          isSixLove: room.match.roundSummary?.isSixLove ?? false,
        });
        if (room.match.status === 'playing') {
          scheduleNextTurnTimer(room);
        }
        return;
      }

      if (type === 'next_round' && room.match && room.match.status === 'round-over') {
        clearTurnTimers(room);
        clearPauseTimer(room);
        room.isPaused = false;
        room.pausedBySeat = null;
        room.pausedAtMs = null;
        room.pausedTurnRemainingMs = null;
        const starter = getNextRoundStarterSeat(room.match);
        room.match = startNewRound(room.match, starter);
        prepareTurnDeadline(room);
        broadcastRoomState(room, { eventType: 'round-start' });
        scheduleNextTurnTimer(room);
        return;
      }

      if (type === 'rematch' && room.match && room.match.status === 'match-over') {
        clearTurnTimers(room);
        resetPauseStateForMatch(room);
        room.match = createMatchState({
          id: room.code,
          ruleMode: room.ruleMode,
          targetScore: room.targetScore,
          players: room.match.players,
        });
        prepareTurnDeadline(room);
        broadcastRoomState(room, { eventType: 'round-start' });
        scheduleNextTurnTimer(room);
        return;
      }

      if (type === 'send_emote') {
        const now = Date.now();
        if (now - conn.lastEmoteAt < WS_EMOTE_COOLDOWN_MS) {
          safeSend(ws, { type: 'error', message: 'Wait a moment before sending another table call.' });
          return;
        }
        conn.lastEmoteAt = now;

        const call = JAMAICAN_CALLS.find((c) => c.id === msg.callId);
        if (!call) return;
        const emote: TableEmote = {
          id: `${now}-${Math.random().toString(36).slice(2, 6)}`,
          seat: mySlot.seat,
          playerName: mySlot.name,
          text: call.label,
          soundType: call.soundType,
          timestamp: now,
        };
        for (const c of getRoomSockets(room.code)) {
          safeSend(c.ws, { type: 'emote', emote });
        }
        return;
      }
    });

    ws.on('close', () => {
      connections.delete(conn);
      const nextCount = Math.max(0, (ipConnectionCounts.get(ip) ?? 1) - 1);
      if (nextCount === 0) {
        ipConnectionCounts.delete(ip);
      } else {
        ipConnectionCounts.set(ip, nextCount);
      }
      leaveCurrentRoom(conn, false);
    });
  });

  // Periodic heartbeat to terminate zombie connections cleanly
  setInterval(() => {
    for (const conn of connections) {
      if (!conn.isAlive) {
        conn.ws.terminate();
        continue;
      }
      conn.isAlive = false;
      if (conn.ws.readyState === WebSocket.OPEN) {
        conn.ws.ping();
      }
    }
  }, 30_000);

  // Periodic cleanup of stale rooms & expired rate-limit buckets
  setInterval(() => {
    const cutoff = Date.now() - 15 * 60 * 1000;
    let removed = false;
    for (const [code, room] of rooms.entries()) {
      if (room.lastActivity < cutoff && getRoomSockets(code).length === 0) {
        clearTurnTimers(room);
        clearPauseTimer(room);
        rooms.delete(code);
        removed = true;
      }
    }
    if (removed) broadcastRoomList();

    httpApiLimiter.prune(60_000);
    wsUpgradeLimiter.prune(60_000);
    wsAuthLimiter.prune(60_000);
    roomCreateLimiter.prune(5 * 60_000);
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
