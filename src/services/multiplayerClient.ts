import type {
  BoardEnd,
  GameRuleMode,
  OnlineRoomSummary,
  PauseStateView,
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
  turnRemainingMs?: number | null;
  pauseState?: PauseStateView | null;
  event: {
    eventType: 'play' | 'pass' | 'round-over' | 'match-over' | 'round-start';
    slamIntensity?: SlamIntensity;
    seat?: number;
    isSixLove?: boolean;
  } | null;
}

export type WsAuthStatus = 'unauthenticated' | 'verifying' | 'verified';

export interface MultiplayerCallbacks {
  getIdToken: () => Promise<string | null>;
  onStatusChange: (status: 'disconnected' | 'connecting' | 'connected') => void;
  onAuthStatusChange: (status: WsAuthStatus) => void;
  onRoomsList: (rooms: OnlineRoomSummary[]) => void;
  onRoomState: (snapshot: OnlineRoomSnapshot) => void;
  onEmote: (emote: TableEmote) => void;
  onLeftRoom: () => void;
  onError: (message: string) => void;
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private callbacks: MultiplayerCallbacks;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private manualClose = false;
  private authenticated = false;
  private pendingQueue: Array<Record<string, unknown>> = [];
  private activeRoomCode: string | null = null;
  private activePlayerName = 'Player';

  constructor(callbacks: MultiplayerCallbacks) {
    this.callbacks = callbacks;
  }

  public connect(): void {
    if (
      this.ws &&
      (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }
    this.manualClose = false;
    this.authenticated = false;
    this.callbacks.onStatusChange('connecting');

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws`;

    const ws = new WebSocket(wsUrl);
    this.ws = ws;

    ws.onopen = () => {
      this.callbacks.onStatusChange('connected');
      this.authenticateSocket();
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'auth_ok') {
          this.authenticated = true;
          this.callbacks.onAuthStatusChange('verified');
          if (this.activeRoomCode) {
            this.sendImmediate({
              type: 'join_room',
              code: this.activeRoomCode,
              playerName: this.activePlayerName,
            });
          } else {
            this.sendImmediate({ type: 'list_rooms' });
          }
          while (this.pendingQueue.length > 0) {
            const msg = this.pendingQueue.shift()!;
            this.sendImmediate(msg);
          }
        } else if (data.type === 'auth_error') {
          this.authenticated = false;
          this.callbacks.onAuthStatusChange('unauthenticated');
          this.pendingQueue = [];
          this.callbacks.onError(data.message ?? 'Sign in required for online play.');
        } else if (data.type === 'rooms_list') {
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
      this.authenticated = false;
      this.callbacks.onStatusChange('disconnected');
      this.callbacks.onAuthStatusChange('unauthenticated');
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

  public async authenticateSocket(): Promise<void> {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.callbacks.onAuthStatusChange('verifying');
    const idToken = await this.callbacks.getIdToken();
    if (!idToken) {
      this.authenticated = false;
      this.callbacks.onAuthStatusChange('unauthenticated');
      if (this.pendingQueue.length > 0) {
        this.pendingQueue = [];
        this.callbacks.onError('Sign in with Google to host or join online tables.');
      }
      this.sendImmediate({ type: 'list_rooms' });
      return;
    }
    this.sendImmediate({ type: 'auth', idToken });
  }

  public disconnect(): void {
    this.manualClose = true;
    this.authenticated = false;
    this.activeRoomCode = null;
    this.pendingQueue = [];
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.callbacks.onStatusChange('disconnected');
    this.callbacks.onAuthStatusChange('unauthenticated');
  }

  private sendImmediate(payload: Record<string, unknown>): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  private sendAuthed(payload: Record<string, unknown>): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN && this.authenticated) {
      this.ws.send(JSON.stringify(payload));
    } else {
      this.pendingQueue.push(payload);
      if (!this.ws || this.ws.readyState === WebSocket.CLOSED) {
        this.connect();
      } else if (this.ws.readyState === WebSocket.OPEN) {
        this.authenticateSocket();
      }
    }
  }

  public listRooms(): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.sendImmediate({ type: 'list_rooms' });
    } else {
      this.connect();
    }
  }

  public createRoom(opts: {
    playerName: string;
    ruleMode: GameRuleMode;
    targetScore: 6 | 3;
    isPublic: boolean;
    fillWithBots: boolean;
  }): void {
    this.activePlayerName = opts.playerName;
    this.sendAuthed({ type: 'create_room', ...opts });
  }

  public joinRoom(code: string, playerName: string): void {
    this.activePlayerName = playerName;
    this.sendAuthed({
      type: 'join_room',
      code: code.trim().toUpperCase(),
      playerName,
    });
  }

  public leaveRoom(): void {
    this.activeRoomCode = null;
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.sendImmediate({ type: 'leave_room' });
    }
  }

  public swapSeat(targetSeat: number): void {
    this.sendAuthed({ type: 'swap_seat', targetSeat });
  }

  public updateRoomOptions(opts: {
    fillWithBots?: boolean;
    ruleMode?: GameRuleMode;
    targetScore?: 6 | 3;
  }): void {
    this.sendAuthed({ type: 'update_room_options', ...opts });
  }

  public startMatch(): void {
    this.sendAuthed({ type: 'start_match' });
  }

  public playTile(tileId: string, end: BoardEnd, slamIntensity: SlamIntensity): void {
    this.sendAuthed({ type: 'play_tile', tileId, end, slamIntensity });
  }

  public passTurn(): void {
    this.sendAuthed({ type: 'pass_turn' });
  }

  public nextRound(): void {
    this.sendAuthed({ type: 'next_round' });
  }

  public rematch(): void {
    this.sendAuthed({ type: 'rematch' });
  }

  public sendEmote(callId: string): void {
    this.sendAuthed({ type: 'send_emote', callId });
  }

  public pauseGame(): void {
    this.sendAuthed({ type: 'pause_game' });
  }

  public resumeGame(): void {
    this.sendAuthed({ type: 'resume_game' });
  }
}
