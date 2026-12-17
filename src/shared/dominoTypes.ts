export type GameRuleMode = 'partner' | 'cutthroat' | 'brukup';

export type PlayStyleMode = 'solo' | 'local-pass' | 'online';

export type SlamIntensity = 'soft' | 'firm' | 'slam';

export type BoardEnd = 'left' | 'right';

export type AiPlayTiming = 'immediate' | 'human';

export const TURN_TIMER_SECONDS = 30;
export const TURN_TIMER_MS = TURN_TIMER_SECONDS * 1000;

export const ONLINE_PAUSE_BUDGET_SECONDS = 5 * 60;
export const ONLINE_PAUSE_BUDGET_MS = ONLINE_PAUSE_BUDGET_SECONDS * 1000;

export interface PauseStateView {
  isPaused: boolean;
  pausedBySeat: number | null;
  pausedByName: string | null;
  /** Per-seat remaining pause budget in ms (null for unlimited local games) */
  pauseBudgetsMs: number[] | null;
  /** Remaining ms on the active pause before automatic resume (null for unlimited local games) */
  activePauseRemainingMs: number | null;
}

export interface Tile {
  id: string;
  a: number;
  b: number;
}

export interface PlacedTile {
  id: string;
  a: number;
  b: number;
  leftPip: number;
  rightPip: number;
  isDouble: boolean;
  playedBy: number;
  slamIntensity: SlamIntensity;
  order: number;
}

export interface SeatPlayer {
  seat: number;
  name: string;
  isBot: boolean;
  botStyle?: 'slammer' | 'counter' | 'strategist';
  connected: boolean;
  team: 0 | 1; // 0 = Seats 0 & 2, 1 = Seats 1 & 3
}

export interface LastAction {
  type: 'pose' | 'play' | 'pass' | 'round-start' | 'round-end';
  seat: number;
  playerName: string;
  tile?: Tile;
  end?: BoardEnd;
  slamIntensity?: SlamIntensity;
  message: string;
  timestamp: number;
}

export interface RoundSummary {
  roundNumber: number;
  reason: 'domino' | 'blocked';
  winnerSeats: number[]; // 1 seat in cutthroat/brukup, 2 seats in partner, [] on draw
  winnerTeam: 0 | 1 | null;
  winnerName: string;
  isDraw: boolean;
  isMatchOver: boolean;
  isSixLove: boolean;
  isBrukUp: boolean;
  revealedHands: Tile[][];
  pipCounts: number[];
  teamPipTotals: [number, number];
  pointsAwarded: number;
}

export interface MatchState {
  id: string;
  ruleMode: GameRuleMode;
  targetScore: 6 | 3;
  roundNumber: number;
  status: 'lobby' | 'playing' | 'round-over' | 'match-over';
  players: SeatPlayer[];
  hands: Tile[][]; // Full hands on server or local game
  handCounts: number[]; // Always populated for all 4 seats
  board: PlacedTile[];
  anchorIndex: number;
  leftEnd: number | null;
  rightEnd: number | null;
  currentTurn: number;
  startingSeat: number;
  mustPlayDoubleSix: boolean;
  consecutivePasses: number;
  passedSuits: number[][]; // Per seat: pip values they have passed on
  teamScores: [number, number];
  playerScores: [number, number, number, number];
  lastAction: LastAction | null;
  roundSummary: RoundSummary | null;
}

/**
 * Sanitized view sent to an online client so opponents' hands stay strictly hidden
 * until a round ends (domino or blocked count).
 */
export interface PublicMatchView extends Omit<MatchState, 'hands'> {
  viewerSeat: number;
  myHand: Tile[];
  revealedHands: Tile[][] | null;
}

export interface OnlineRoomSummary {
  code: string;
  hostName: string;
  ruleMode: GameRuleMode;
  targetScore: 6 | 3;
  humanCount: number;
  maxHumans: number;
  fillWithBots: boolean;
  status: 'lobby' | 'playing' | 'round-over' | 'match-over';
}

export interface TableEmote {
  id: string;
  seat: number;
  playerName: string;
  text: string;
  soundType: 'call' | 'taunt' | 'respect';
  timestamp: number;
}

export const JAMAICAN_CALLS: Array<{
  id: string;
  label: string;
  soundType: 'call' | 'taunt' | 'respect';
}> = [
  { id: 'buss', label: 'Buss a Bone!', soundType: 'taunt' },
  { id: 'hold-dat', label: 'Hold Dat!', soundType: 'taunt' },
  { id: 'six-love', label: 'Six-Love a Come!', soundType: 'taunt' },
  { id: 'knock-it', label: 'Knock di Table!', soundType: 'call' },
  { id: 'pass-dem', label: 'Pass Dem!', soundType: 'call' },
  { id: 'respect', label: 'Big Respect!', soundType: 'respect' },
];
