import type {
  BoardEnd,
  GameRuleMode,
  OnlineRoomSummary,
  PublicMatchView,
  SlamIntensity,
  TableEmote,
} from '../shared/dominoTypes';

export interface OnlineSlotView {
  seat: number;
  name: string;
  isBot: boolean;
  botStyle?: 'slammer' | 'counter' | 'strategist';
  connected: boolean;
  occupied: boolean;
  isHost: boolean;
}

export interface OnlineRoomSnapshot {
  code: string;
  seat: number;
  isHost: boolean;
  ruleMode: GameRuleMode;
  targetScore: 6 | 3;
  isPublic: boolean;
  fillWithBots: boolean;
  slots: OnlineSlotView[];
  match: PublicMatchView | null;
  event: {
    eventType: 'play' | 'pass' | 'round-over' | 'match-over' | 'round-start';
    slamIntensity?: SlamIntensity;
    seat?: number;
    isSixLove?: boolean;
  } | null;
}

export interface MultiplayerCallbacks {
  onStatusChange: (status: 'disconnected' | 'connecting' | 'connected') => void;
  onRoomsList: (rooms: OnlineRoomSummary[]) => void;
  onRoomState: (snapshot: OnlineRoomSnapshot) => void;
  onEmote: (emote: TableEmote) => void;
  onLeftRoom: () => void;
  onError: (message: string) => void;
}

function getOrCreateSessionId(): string {
  const key = 'sixlove_session_id';
  try {
    const existing = sessionStorage.getItem(key);
    if (existing) return existing;
    const created = `sl-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    sessionStorage.setItem(key, created);
    return created;
  } catch {
    return `sl-${Math.random().toString(36).slice(2, 10)}`;
  }
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private callbacks: MultiplayerCallbacks;
  private sessionId: string;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private manualClose = false;
  private pendingQueue: Array<Record<string, unknown>> = [];
  private activeRoomCode: string | null = null;
  private activePlayerName = 'Player';

  constructor(callbacks: MultiplayerCallbacks) {
    this.callbacks = callbacks;
    this.sessionId = getOrCreateSessionId();
  }

  public connect(): void {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    this.manualClose = false;
    this.callbacks.onStatusChange('connecting');

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws`;

    const ws = new WebSocket(wsUrl);
    this.ws = ws;

    ws.onopen = () => {
      this.callbacks.onStatusChange('connected');
      // Re-join room automatically on reconnect if we were in one
      if (this.activeRoomCode) {
        this.sendRaw({
          type: 'join_room',
          code: this.activeRoomCode,
          playerName: this.activePlayerName,
        });
      } else {
        this.sendRaw({ type: 'list_rooms' });
      }
      while (this.pendingQueue.length > 0) {
        const msg = this.pendingQueue.shift()!;
        this.sendRaw(msg);
      }
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'rooms_list') {
          this.callbacks.onRoomsList(data.rooms ?? []);
        } else if (data.type === 'room_state') {
          this.activeRoomCode = data.code;
          this.callbacks.onRoomState(data as OnlineRoomSnapshot);
        } else if (data.type === 'emote' && data.emote) {
          this.callbacks.onEmote(data.emote as TableEmote);
        } else if (data.type === 'left_room') {
          this.activeRoomCode = null;
          this.callbacks.onLeftRoom();
        } else if (data.type === 'error') {
          this.callbacks.onError(data.message ?? 'Connection error.');
        }
      } catch {
        // Ignore malformed frame
      }
    };

    ws.onclose = () => {
      this.ws = null;
      this.callbacks.onStatusChange('disconnected');
      if (!this.manualClose) {
        this.reconnectTimer = setTimeout(() => {
          this.connect();
        }, 2000);
      }
    };

    ws.onerror = () => {
      // Handled by onclose reconnect cycle
    };
  }

  public disconnect(): void {
    this.manualClose = true;
    this.activeRoomCode = null;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.callbacks.onStatusChange('disconnected');
  }

  private sendRaw(payload: Record<string, unknown>): void {
    const enriched = { ...payload, sessionId: this.sessionId };
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(enriched));
    } else {
      this.pendingQueue.push(enriched);
      this.connect();
    }
  }

  public listRooms(): void {
    this.sendRaw({ type: 'list_rooms' });
  }

  public createRoom(opts: {
    playerName: string;
    ruleMode: GameRuleMode;
    targetScore: 6 | 3;
    isPublic: boolean;
    fillWithBots: boolean;
  }): void {
    this.activePlayerName = opts.playerName;
    this.sendRaw({ type: 'create_room', ...opts });
  }

  public joinRoom(code: string, playerName: string): void {
    this.activePlayerName = playerName;
    this.sendRaw({ type: 'join_room', code: code.trim().toUpperCase(), playerName });
  }

  public leaveRoom(): void {
    this.activeRoomCode = null;
    this.sendRaw({ type: 'leave_room' });
  }

  public swapSeat(targetSeat: number): void {
    this.sendRaw({ type: 'swap_seat', targetSeat });
  }

  public updateRoomOptions(opts: {
    fillWithBots?: boolean;
    ruleMode?: GameRuleMode;
    targetScore?: 6 | 3;
  }): void {
    this.sendRaw({ type: 'update_room_options', ...opts });
  }

  public startMatch(): void {
    this.sendRaw({ type: 'start_match' });
  }

  public playTile(tileId: string, end: BoardEnd, slamIntensity: SlamIntensity): void {
    this.sendRaw({ type: 'play_tile', tileId, end, slamIntensity });
  }

  public passTurn(): void {
    this.sendRaw({ type: 'pass_turn' });
  }

  public nextRound(): void {
    this.sendRaw({ type: 'next_round' });
  }

  public rematch(): void {
    this.sendRaw({ type: 'rematch' });
  }

  public sendEmote(callId: string): void {
    this.sendRaw({ type: 'send_emote', callId });
  }
}
