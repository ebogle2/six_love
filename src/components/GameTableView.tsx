import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Check, Clock, Copy, Eye, Hand, Megaphone, Pause, Play } from 'lucide-react';
import { soundEngine } from '../audio/dominoSoundEngine';
import { getLegalEndsForTile, getLegalMovesForHand } from '../shared/dominoEngine';
import {
  JAMAICAN_CALLS,
  ONLINE_PAUSE_BUDGET_MS,
  TURN_TIMER_MS,
} from '../shared/dominoTypes';
import type {
  BoardEnd,
  PauseStateView,
  PlayStyleMode,
  PublicMatchView,
  SlamIntensity,
  TableEmote,
  Tile,
} from '../shared/dominoTypes';
import { DominoBoard } from './DominoBoard';
import { DominoTile } from './DominoTile';
import { MatchWinnerBanner } from './MatchWinnerBanner';
import { RoundModal } from './RoundModal';

function formatPauseClock(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

interface GameTableViewProps {
  match: PublicMatchView;
  playStyle: PlayStyleMode;
  defaultSlamIntensity: SlamIntensity;
  roomCode?: string | null;
  turnDeadlineMs: number | null;
  pauseState: PauseStateView | null;
  pauseDeadlineMs: number | null;
  canResume: boolean;
  tableError?: string | null;
  onPauseGame: () => void;
  onResumeGame: () => void;
  slamShakeKey: number;
  activeShout: TableEmote | null;
  privacyLockedForSeat: number | null;
  onUnlockPrivacy: () => void;
  onPlayTile: (tileId: string, end: BoardEnd, slamIntensity: SlamIntensity) => void;
  onPassTurn: () => void;
  onNextRound: () => void;
  onRematch: () => void;
  onSendCall: (callId: string) => void;
  onLeave: () => void;
}

export const GameTableView: React.FC<GameTableViewProps> = ({
  match,
  playStyle,
  defaultSlamIntensity,
  roomCode,
  turnDeadlineMs,
  pauseState,
  pauseDeadlineMs,
  canResume,
  tableError,
  onPauseGame,
  onResumeGame,
  slamShakeKey,
  activeShout,
  privacyLockedForSeat,
  onUnlockPrivacy,
  onPlayTile,
  onPassTurn,
  onNextRound,
  onRematch,
  onSendCall,
  onLeave,
}) => {
  const [slamIntensity, setSlamIntensity] = useState<SlamIntensity>(defaultSlamIntensity);
  const [selectedTileId, setSelectedTileId] = useState<string | null>(null);
  const [callsOpen, setCallsOpen] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [remainingMs, setRemainingMs] = useState<number | null>(null);
  const [pauseRemainingMs, setPauseRemainingMs] = useState<number | null>(null);
  const [bannerCompletedKey, setBannerCompletedKey] = useState<string | null>(null);
  const lastWarnSecRef = useRef<number | null>(null);
  const [isCompactMobile, setIsCompactMobile] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );

  useEffect(() => {
    setSlamIntensity(defaultSlamIntensity);
  }, [defaultSlamIntensity]);

  useEffect(() => {
    const onResize = () => setIsCompactMobile(window.innerWidth < 640);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const viewerSeat = match.viewerSeat >= 0 ? match.viewerSeat : 0;
  const isPaused = Boolean(pauseState?.isPaused);
  const isOnline = playStyle === 'online';
  const myOnlinePauseBudgetMs =
    isOnline && pauseState?.pauseBudgetsMs
      ? (pauseState.pauseBudgetsMs[viewerSeat] ?? ONLINE_PAUSE_BUDGET_MS)
      : null;
  const isMyPauseExhausted =
    myOnlinePauseBudgetMs !== null && myOnlinePauseBudgetMs <= 0;

  const isMyTurn =
    match.status === 'playing' &&
    !isPaused &&
    match.currentTurn === viewerSeat &&
    privacyLockedForSeat === null;

  const legalMoves = useMemo(
    () => (isMyTurn ? getLegalMovesForHand(match, match.myHand) : []),
    [isMyTurn, match]
  );

  const playableIds = useMemo(
    () => new Set(legalMoves.map((m) => m.tile.id)),
    [legalMoves]
  );

  const selectedTile: Tile | null = useMemo(
    () => match.myHand.find((t) => t.id === selectedTileId) ?? null,
    [match.myHand, selectedTileId]
  );

  const playableEndsForSelected: BoardEnd[] = useMemo(() => {
    if (!isMyTurn || !selectedTile) return [];
    return getLegalEndsForTile(match, selectedTile);
  }, [isMyTurn, selectedTile, match]);

  const mustPass = isMyTurn && legalMoves.length === 0;

  useEffect(() => {
    setSelectedTileId(null);
  }, [match.currentTurn, match.board.length, match.roundNumber, isPaused]);

  // Smooth 30-second turn countdown display + subtle final-3s warning tick on your turn
  useEffect(() => {
    if (turnDeadlineMs === null || match.status !== 'playing' || isPaused) {
      setRemainingMs(null);
      lastWarnSecRef.current = null;
      return;
    }

    lastWarnSecRef.current = null;

    const tick = () => {
      const left = Math.max(0, turnDeadlineMs - Date.now());
      setRemainingMs(left);
      const sec = Math.ceil(left / 1000);
      if (isMyTurn && sec >= 1 && sec <= 3 && lastWarnSecRef.current !== sec) {
        lastWarnSecRef.current = sec;
        soundEngine.playTileTick();
      }
    };

    tick();
    const interval = setInterval(tick, 100);
    return () => clearInterval(interval);
  }, [turnDeadlineMs, match.status, isMyTurn, isPaused]);

  // Smooth online 5-minute pause countdown display
  useEffect(() => {
    if (!isPaused || pauseDeadlineMs === null) {
      setPauseRemainingMs(null);
      return;
    }

    const tick = () => {
      setPauseRemainingMs(Math.max(0, pauseDeadlineMs - Date.now()));
    };
    tick();
    const interval = setInterval(tick, 200);
    return () => clearInterval(interval);
  }, [isPaused, pauseDeadlineMs]);

  // Hold the WINNER! pop-up banner in front of the domino table for 3 seconds when a game/match ends before cutting to the summary
  const roundEndKey =
    (match.status === 'round-over' || match.status === 'match-over') && match.roundSummary
      ? `${match.id}-${match.roundNumber}-${match.status}`
      : null;

  useEffect(() => {
    if (!roundEndKey) {
      setBannerCompletedKey(null);
      return;
    }
    if (bannerCompletedKey === roundEndKey) return;

    const timer = setTimeout(() => {
      setBannerCompletedKey(roundEndKey);
    }, 3000);
    return () => clearTimeout(timer);
  }, [roundEndKey, bannerCompletedKey]);

  const timerSeconds = remainingMs !== null ? Math.ceil(remainingMs / 1000) : null;
  const timerProgressPct =
    remainingMs !== null ? Math.max(0, Math.min(100, (remainingMs / TURN_TIMER_MS) * 100)) : 0;
  const isTimerUrgent = timerSeconds !== null && timerSeconds <= 5;
  const pauseProgressPct =
    pauseRemainingMs !== null
      ? Math.max(0, Math.min(100, (pauseRemainingMs / ONLINE_PAUSE_BUDGET_MS) * 100))
      : 0;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!isMyTurn) return;
      const key = e.key.toLowerCase();
      if (selectedTile && playableEndsForSelected.length > 0) {
        if ((key === 'l' || key === 'arrowleft') && playableEndsForSelected.includes('left')) {
          e.preventDefault();
          onPlayTile(selectedTile.id, 'left', slamIntensity);
          setSelectedTileId(null);
        } else if (
          (key === 'r' || key === 'arrowright') &&
          playableEndsForSelected.includes('right')
        ) {
          e.preventDefault();
          onPlayTile(selectedTile.id, 'right', slamIntensity);
          setSelectedTileId(null);
        } else if (key === 'escape') {
          setSelectedTileId(null);
        }
      } else if (mustPass && key === 'p') {
        e.preventDefault();
        onPassTurn();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isMyTurn, selectedTile, playableEndsForSelected, mustPass, slamIntensity, onPlayTile, onPassTurn]);

  const handleTileClick = (tile: Tile) => {
    if (!isMyTurn) return;
    soundEngine.unlock();
    const ends = getLegalEndsForTile(match, tile);
    if (ends.length === 0) return;

    if (
      match.board.length === 0 ||
      ends.length === 1 ||
      (match.leftEnd !== null && match.leftEnd === match.rightEnd)
    ) {
      onPlayTile(tile.id, ends[0], slamIntensity);
      setSelectedTileId(null);
      return;
    }

    soundEngine.playTileTick();
    setSelectedTileId((prev) => (prev === tile.id ? null : tile.id));
  };

  const handleTileDoubleClick = (tile: Tile) => {
    if (!isMyTurn) return;
    const ends = getLegalEndsForTile(match, tile);
    if (ends.length === 0) return;
    onPlayTile(tile.id, ends[0], 'slam');
    setSelectedTileId(null);
  };

  const handleSelectEnd = (end: BoardEnd) => {
    if (!isMyTurn || !selectedTile) return;
    onPlayTile(selectedTile.id, end, slamIntensity);
    setSelectedTileId(null);
  };

  const copyRoomInvite = async () => {
    if (!roomCode) return;
    try {
      const url = `${window.location.origin}${window.location.pathname}?room=${roomCode}`;
      await navigator.clipboard.writeText(url);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const eastSeat = (viewerSeat + 1) % 4;
  const northSeat = (viewerSeat + 2) % 4;
  const westSeat = (viewerSeat + 3) % 4;

  const playersWithWin = match.playerScores.filter((s) => s >= 1).length;
  const ruleLabel =
    match.ruleMode === 'partner'
      ? 'Partner 2v2'
      : match.ruleMode === 'brukup'
      ? 'Bruk-up'
      : 'Cut-Throat';

  const renderOpponentSeat = (
    seatIdx: number,
    position: 'north' | 'west' | 'east'
  ) => {
    const p = match.players[seatIdx];
    const count = match.handCounts[seatIdx] ?? 0;
    const isTurn = match.status === 'playing' && match.currentTurn === seatIdx;
    const isPartner = match.ruleMode === 'partner' && seatIdx === northSeat;
    const score = match.ruleMode !== 'partner' ? match.playerScores[seatIdx] : null;

    return (
      <div
        className={`flex items-center gap-2 rounded-xl px-2.5 py-1.5 border backdrop-blur-sm transition-colors max-w-full min-w-0 ${
          isTurn
            ? 'bg-[#291E15]/95 border-amber-400/75 shadow-[0_0_16px_rgba(245,158,11,0.22)]'
            : 'bg-[#19130F]/88 border-amber-100/12'
        } ${position === 'west' || position === 'east' ? 'flex-col text-center min-w-[92px] max-w-[120px]' : ''}`}
      >
        <div className="min-w-0">
          <div className="flex items-center justify-center gap-1 min-w-0">
            <span className="text-xs font-semibold text-amber-50 truncate max-w-[96px]">
              {p.name}
            </span>
            {isTurn && (
              <span className="text-[10px] font-semibold text-amber-400 whitespace-nowrap">
                · Turn
              </span>
            )}
          </div>
          <div className="text-[10px] text-amber-100/60 font-mono tabular-nums whitespace-nowrap">
            {isPartner ? 'Partner · ' : ''}
            {count} {count === 1 ? 'bone' : 'bones'}
            {score !== null ? ` · ${score} pts` : ''}
          </div>
        </div>

        <div className="flex items-center justify-center gap-0.5" aria-hidden="true">
          {Array.from({ length: Math.min(count, 7) }).map((_, idx) => (
            <div
              key={idx}
              className="h-3.5 w-1.5 rounded-[2px] bg-[#E8DAC0] border border-[#9E8B6C]"
            />
          ))}
        </div>
      </div>
    );
  };

  const viewerPlayer = match.players[viewerSeat];
  const viewerTeam = viewerPlayer.team;
  const rivalTeam = viewerTeam === 0 ? 1 : 0;

  return (
    <div className="relative flex flex-1 min-h-0 w-full flex-col overflow-hidden bg-[#130E0B] text-amber-50">
      {/* Compact Match Sub-Bar (fits neatly below persistent AppBanner) */}
      <div className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-amber-100/8 bg-[#18120E] px-2.5 sm:px-5">
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <button
            type="button"
            onClick={onLeave}
            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-amber-100/12 px-2 sm:px-2.5 text-xs font-medium text-amber-100/85 hover:bg-amber-100/8 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Leave</span>
          </button>

          {match.status === 'playing' && (
            <button
              type="button"
              disabled={!isPaused && isMyPauseExhausted}
              onClick={() => {
                if (isPaused) {
                  if (canResume) onResumeGame();
                } else {
                  onPauseGame();
                }
              }}
              title={
                isMyPauseExhausted
                  ? 'You have used all 5 minutes of your pause time'
                  : isOnline && myOnlinePauseBudgetMs !== null
                  ? `Pause game (${formatPauseClock(myOnlinePauseBudgetMs)} remaining)`
                  : 'Pause game'
              }
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-2 sm:px-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                isPaused
                  ? 'border-amber-400/50 bg-amber-500/20 text-amber-200'
                  : 'border-amber-100/12 text-amber-100/85 hover:bg-amber-100/8'
              }`}
            >
              {isPaused ? (
                <Play className="h-3.5 w-3.5" />
              ) : (
                <Pause className="h-3.5 w-3.5" />
              )}
              <span>{isPaused ? 'Paused' : 'Pause'}</span>
              {isOnline && myOnlinePauseBudgetMs !== null && !isPaused && (
                <span className="hidden xs:inline sm:inline font-mono text-[11px] tabular-nums text-amber-300/90">
                  {formatPauseClock(myOnlinePauseBudgetMs)}
                </span>
              )}
            </button>
          )}

          <span className="hidden md:inline text-xs text-amber-100/65 whitespace-nowrap">
            {ruleLabel} · R{match.roundNumber} · To {match.targetScore}
          </span>

          {roomCode && (
            <button
              type="button"
              onClick={copyRoomInvite}
              className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-amber-400/25 bg-amber-500/10 px-2 font-mono text-[11px] font-semibold text-amber-300 hover:bg-amber-500/20 whitespace-nowrap shrink-0 cursor-pointer"
              title="Copy room invite link"
            >
              <span>{roomCode}</span>
              {copiedCode ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
            </button>
          )}
        </div>

        {/* Center / Right Live Score */}
        <div className="flex items-center gap-2.5 text-xs font-medium shrink-0">
          {match.ruleMode === 'partner' ? (
            <div className="flex items-center gap-2 whitespace-nowrap">
              <span className="text-amber-100/75">
                Team{' '}
                <strong className="font-mono text-sm font-bold tabular-nums text-amber-400">
                  {match.teamScores[viewerTeam]}
                </strong>
              </span>
              <span className="text-amber-100/30" aria-hidden="true">
                —
              </span>
              <span className="text-amber-100/75">
                <strong className="font-mono text-sm font-bold tabular-nums text-amber-100">
                  {match.teamScores[rivalTeam]}
                </strong>{' '}
                Rivals
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-2 whitespace-nowrap">
              <span className="text-amber-100/75">
                Score{' '}
                <strong className="font-mono text-sm font-bold tabular-nums text-amber-400">
                  {match.playerScores[viewerSeat]}/{match.targetScore}
                </strong>
              </span>
              {match.ruleMode === 'brukup' && (
                <>
                  <span className="text-amber-100/30" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-mono text-[11px] font-semibold tabular-nums text-amber-200/85">
                    Bruk-up {playersWithWin}/4
                  </span>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Main Arena: North, West, Mahogany Board, East */}
      <main className="relative flex flex-1 min-h-0 flex-col px-2.5 sm:px-5 pt-2 pb-1.5 gap-1.5">
        {/* North Opponent / Partner */}
        <div className="flex items-center justify-center shrink-0">
          {renderOpponentSeat(northSeat, 'north')}
        </div>

        {/* Middle Row: West — Board — East */}
        <div className="flex flex-1 min-h-0 items-center gap-2 sm:gap-3">
          <div className="hidden sm:flex shrink-0 items-center">
            {renderOpponentSeat(westSeat, 'west')}
          </div>

          <div className="relative flex-1 h-full min-w-0">
            <DominoBoard
              board={match.board}
              anchorIndex={match.anchorIndex}
              leftEnd={match.leftEnd}
              rightEnd={match.rightEnd}
              isMyTurn={isMyTurn}
              mustPlayDoubleSix={match.mustPlayDoubleSix}
              roundNumber={match.roundNumber}
              selectedTileId={selectedTileId}
              playableEndsForSelected={playableEndsForSelected}
              slamShakeKey={slamShakeKey}
              activeShout={activeShout}
              onSelectEnd={handleSelectEnd}
            />

            {/* Compact mobile side seat indicators */}
            <div className="sm:hidden pointer-events-none absolute top-3 right-3 z-10 flex flex-col items-end gap-1 rounded-lg bg-[#140E0A]/75 px-2.5 py-1 text-[10px] font-medium text-amber-100/90 backdrop-blur-xs max-w-[150px]">
              <span
                className={`max-w-full truncate ${
                  match.currentTurn === westSeat ? 'text-amber-300 font-bold' : ''
                }`}
              >
                {match.players[westSeat].name}: {match.handCounts[westSeat]}
                {match.ruleMode !== 'partner' ? ` (${match.playerScores[westSeat]})` : ''}
              </span>
              <span
                className={`max-w-full truncate ${
                  match.currentTurn === eastSeat ? 'text-amber-300 font-bold' : ''
                }`}
              >
                {match.players[eastSeat].name}: {match.handCounts[eastSeat]}
                {match.ruleMode !== 'partner' ? ` (${match.playerScores[eastSeat]})` : ''}
              </span>
            </div>

            {/* Quiet last-action status bar along bottom edge of table */}
            {match.lastAction && (
              <div className="pointer-events-none absolute bottom-2.5 left-1/2 -translate-x-1/2 z-10 max-w-[92%]">
                <div className="rounded-lg bg-[#140E0A]/85 border border-amber-200/15 px-3 py-1 text-[11px] sm:text-xs text-amber-100/90 backdrop-blur-sm truncate">
                  {match.lastAction.message}
                </div>
              </div>
            )}
          </div>

          <div className="hidden sm:flex shrink-0 items-center">
            {renderOpponentSeat(eastSeat, 'east')}
          </div>
        </div>
      </main>

      {/* Bottom Dock: Player Rack & Mobile-First Thumb Controls */}
      <section className="relative shrink-0 border-t border-amber-100/10 bg-[#18120E] px-2.5 sm:px-6 pt-2.5 pb-3">
        {/* Live 30-Second Turn Countdown Bar */}
        {timerSeconds !== null && match.status === 'playing' && privacyLockedForSeat === null && (
          <div
            className="absolute top-0 left-0 right-0 h-[3px] bg-amber-100/8 overflow-hidden"
            aria-hidden="true"
          >
            <svg
              viewBox="0 0 100 3"
              preserveAspectRatio="none"
              className="block h-full w-full"
            >
              <rect
                x="0"
                y="0"
                width={timerProgressPct}
                height="3"
                className={
                  isTimerUrgent
                    ? 'fill-red-500'
                    : timerSeconds <= 10
                    ? 'fill-amber-400'
                    : 'fill-emerald-500'
                }
              />
            </svg>
          </div>
        )}

        {/* Dual-End Choice Prompt Banner */}
        {isMyTurn && selectedTile && playableEndsForSelected.length === 2 && (
          <div className="mb-2 flex flex-wrap items-center justify-center gap-2 text-xs">
            <span className="text-amber-200/85">
              [{selectedTile.a}|{selectedTile.b}] matches both ends:
            </span>
            <button
              type="button"
              onClick={() => handleSelectEnd('left')}
              className="min-h-[36px] rounded-lg bg-amber-500 px-3 font-semibold text-[#18100A] hover:bg-amber-400 cursor-pointer whitespace-nowrap"
            >
              Left ({match.leftEnd})
            </button>
            <button
              type="button"
              onClick={() => handleSelectEnd('right')}
              className="min-h-[36px] rounded-lg bg-amber-500 px-3 font-semibold text-[#18100A] hover:bg-amber-400 cursor-pointer whitespace-nowrap"
            >
              Right ({match.rightEnd})
            </button>
            <button
              type="button"
              onClick={() => setSelectedTileId(null)}
              className="min-h-[36px] rounded-lg border border-amber-100/15 px-2.5 text-amber-100/75 hover:text-amber-50 cursor-pointer whitespace-nowrap"
            >
              Cancel
            </button>
          </div>
        )}

        {/* Local Pass & Play Handover Curtain */}
        {privacyLockedForSeat !== null ? (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 rounded-xl border border-amber-400/30 bg-[#231A14] px-4 py-3.5 max-w-2xl mx-auto">
            <div className="text-center sm:text-left">
              <p className="text-[11px] font-medium text-amber-300">
                Pass & Play · Privacy Guard
              </p>
              <p className="mt-0.5 font-display text-base font-bold text-amber-50">
                Hand device to {match.players[privacyLockedForSeat]?.name}
              </p>
            </div>
            <button
              type="button"
              onClick={onUnlockPrivacy}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-amber-500 px-5 text-sm font-bold text-[#18100A] hover:bg-amber-400 cursor-pointer whitespace-nowrap"
            >
              <Eye className="h-4 w-4" />
              Reveal My Bones
            </button>
          </div>
        ) : (
          <div className="mx-auto flex max-w-6xl flex-col lg:flex-row items-center justify-between gap-2.5">
            {/* Turn Prompt + 30s Timer + Mobile Pass CTA */}
            <div className="flex w-full lg:w-auto items-center justify-between lg:justify-start gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-display text-xs sm:text-sm font-bold text-amber-50 truncate">
                    {viewerPlayer.name}
                  </span>
                  <span className="text-[11px] text-amber-100/55 whitespace-nowrap">
                    · {match.myHand.length} {match.myHand.length === 1 ? 'bone' : 'bones'}
                  </span>
                </div>
                <p className="text-[11px] sm:text-xs font-medium text-amber-300/90 truncate">
                  {isMyTurn
                    ? mustPass
                      ? 'No match — knock the table to pass.'
                      : match.mustPlayDoubleSix && match.board.length === 0
                      ? 'Your pose — play Double-Six [6|6].'
                      : 'Your turn — tap a highlighted bone.'
                    : match.status === 'playing'
                    ? `Waiting on ${match.players[match.currentTurn]?.name}...`
                    : 'Round complete'}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {timerSeconds !== null && match.status === 'playing' && (
                  <div
                    role="timer"
                    aria-live="off"
                    aria-label={`${timerSeconds} seconds remaining to play`}
                    className={`inline-flex items-center gap-1.5 font-mono text-xs sm:text-sm font-bold tabular-nums whitespace-nowrap ${
                      isTimerUrgent
                        ? 'text-red-400'
                        : isMyTurn
                        ? 'text-amber-300'
                        : 'text-amber-100/70'
                    }`}
                  >
                    <Clock className="h-3.5 w-3.5 shrink-0" />
                    <span>{timerSeconds}s</span>
                  </div>
                )}

                {mustPass && (
                  <button
                    type="button"
                    onClick={onPassTurn}
                    className="lg:hidden inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-red-600 px-3.5 text-xs font-bold text-white hover:bg-red-500 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Hand className="h-3.5 w-3.5" />
                    Knock & Pass
                  </button>
                )}
              </div>
            </div>

            {/* Responsive Domino Hand Rack — fits 7 bones cleanly on 375px mobile */}
            <div
              className="flex items-end justify-center gap-1.5 sm:gap-2.5 overflow-x-auto max-w-full py-1 px-0.5"
              aria-label="Your domino hand"
            >
              {match.myHand.map((tile) => {
                const isPlayable = isMyTurn && playableIds.has(tile.id);
                const isSelected = selectedTileId === tile.id;
                const dimmed = isMyTurn && !isPlayable;
                return (
                  <DominoTile
                    key={tile.id}
                    firstPip={tile.a}
                    secondPip={tile.b}
                    orientation="vertical"
                    width={isCompactMobile ? 40 : 46}
                    height={isCompactMobile ? 74 : 84}
                    playable={isPlayable}
                    selected={isSelected}
                    dimmed={dimmed}
                    onClick={() => handleTileClick(tile)}
                    onDoubleClick={() => handleTileDoubleClick(tile)}
                    ariaLabel={`Bone ${tile.a} and ${tile.b}${isPlayable ? ', playable' : ''}`}
                  />
                );
              })}
            </div>

            {/* Controls: Slam Intensity, Desktop Pass, Table Calls */}
            <div className="flex w-full lg:w-auto items-center justify-between lg:justify-end gap-2">
              <div
                className="flex items-center rounded-xl bg-[#231A14] p-1 border border-amber-100/10"
                role="group"
                aria-label="Slam intensity"
              >
                {(['soft', 'firm', 'slam'] as SlamIntensity[]).map((level) => {
                  const active = slamIntensity === level;
                  const label =
                    level === 'soft' ? 'Soft' : level === 'firm' ? 'Firm' : 'Slam!';
                  return (
                    <button
                      key={level}
                      type="button"
                      onClick={() => {
                        setSlamIntensity(level);
                        soundEngine.playTileSlam(level);
                      }}
                      className={`min-h-[36px] rounded-lg px-2.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? level === 'slam'
                            ? 'bg-amber-500 text-[#18100A]'
                            : 'bg-amber-100/15 text-amber-50'
                          : 'text-amber-100/60 hover:text-amber-100'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>

              {mustPass && (
                <button
                  type="button"
                  onClick={onPassTurn}
                  className="hidden lg:inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-red-600 px-4 text-xs font-bold text-white hover:bg-red-500 cursor-pointer whitespace-nowrap"
                >
                  <Hand className="h-4 w-4" />
                  Knock & Pass
                </button>
              )}

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setCallsOpen((v) => !v)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-amber-100/15 bg-[#231A14] px-3 text-xs font-semibold text-amber-100/85 hover:bg-amber-100/10 cursor-pointer whitespace-nowrap"
                >
                  <Megaphone className="h-3.5 w-3.5 text-amber-400" />
                  <span>Calls</span>
                </button>
                {callsOpen && (
                  <div className="absolute right-0 bottom-12 z-40 w-48 rounded-xl border border-amber-200/20 bg-[#1D1510] p-1.5 shadow-2xl">
                    {JAMAICAN_CALLS.map((call) => (
                      <button
                        key={call.id}
                        type="button"
                        onClick={() => {
                          onSendCall(call.id);
                          setCallsOpen(false);
                        }}
                        className="block min-h-[40px] w-full rounded-lg px-3 py-2 text-left text-xs font-medium text-amber-100/90 hover:bg-amber-500/15 hover:text-amber-200 cursor-pointer whitespace-nowrap"
                      >
                        {call.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Quiet table error toast (e.g., online pause budget exhausted) */}
      {tableError && !isPaused && (
        <div
          role="alert"
          className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 z-30 max-w-[92%] rounded-xl border border-red-500/35 bg-red-950/90 px-4 py-2 text-xs font-medium text-red-100 shadow-xl backdrop-blur-sm"
        >
          {tableError}
        </div>
      )}

      {/* Pause Overlay (Indefinite for Solo/Pass & Play; 5-Minute Per-Player Countdown for Online) */}
      {isPaused && match.status === 'playing' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Game paused"
          className="absolute inset-0 z-40 flex items-center justify-center bg-[#0E0A08]/82 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-sm rounded-2xl border border-amber-300/25 bg-[#1B1410] p-6 text-center shadow-2xl space-y-4">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-400/30 bg-amber-500/15 text-amber-300">
              <Pause className="h-6 w-6" />
            </div>

            <div>
              <h2 className="font-display text-2xl font-bold text-amber-50">
                Game Paused
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-amber-100/70">
                {isOnline
                  ? `Paused by ${pauseState?.pausedByName ?? 'Player'}`
                  : 'Paused indefinitely — take your time and resume whenever you are ready.'}
              </p>
            </div>

            {isOnline && pauseRemainingMs !== null && (
              <div className="rounded-xl border border-amber-100/10 bg-[#130E0B] p-4 space-y-2.5">
                <div className="text-[11px] font-medium text-amber-100/60">
                  {pauseState?.pausedByName ?? 'Player'}’s Pause Time Remaining
                </div>
                <div
                  role="timer"
                  aria-live="off"
                  className={`font-mono text-3xl font-bold tabular-nums ${
                    pauseRemainingMs <= 30_000 ? 'text-red-400' : 'text-amber-300'
                  }`}
                >
                  {formatPauseClock(pauseRemainingMs)}
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-amber-100/10">
                  <svg
                    viewBox="0 0 100 6"
                    preserveAspectRatio="none"
                    className="block h-full w-full"
                  >
                    <rect
                      x="0"
                      y="0"
                      width={pauseProgressPct}
                      height="6"
                      className={
                        pauseRemainingMs <= 30_000 ? 'fill-red-500' : 'fill-amber-400'
                      }
                    />
                  </svg>
                </div>
                <p className="text-[11px] text-amber-100/55">
                  Game automatically resumes when the pause timer runs out.
                </p>
                {myOnlinePauseBudgetMs !== null &&
                  pauseState?.pausedBySeat !== viewerSeat && (
                    <p className="pt-1 border-t border-amber-100/8 text-[11px] text-amber-100/65">
                      Your pause time left:{' '}
                      <span className="font-mono font-semibold tabular-nums text-amber-200">
                        {formatPauseClock(myOnlinePauseBudgetMs)}
                      </span>
                    </p>
                  )}
              </div>
            )}

            <div className="space-y-2.5 pt-1">
              {canResume ? (
                <button
                  type="button"
                  onClick={onResumeGame}
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-emerald-500 cursor-pointer"
                >
                  <Play className="h-4 w-4" />
                  <span>Resume Game</span>
                </button>
              ) : (
                <p className="py-2 text-xs font-medium text-amber-300/85">
                  Waiting for {pauseState?.pausedByName ?? 'player'} to resume...
                </p>
              )}

              <button
                type="button"
                onClick={onLeave}
                className="min-h-[44px] w-full rounded-xl border border-amber-100/15 px-4 py-2.5 text-xs font-semibold text-amber-100/80 transition-colors hover:bg-amber-100/8 hover:text-amber-50 cursor-pointer"
              >
                Leave Table
              </button>
            </div>
          </div>
        </div>
      )}

      {/* End-of-Game/Match: 3-second WINNER! Pop-Up Banner in front of domino table, then cut to Summary */}
      {roundEndKey !== null && match.roundSummary && bannerCompletedKey !== roundEndKey ? (
        <MatchWinnerBanner summary={match.roundSummary} />
      ) : (
        roundEndKey !== null &&
        match.roundSummary && (
          <RoundModal
            summary={match.roundSummary}
            players={match.players}
            ruleMode={match.ruleMode}
            targetScore={match.targetScore}
            teamScores={match.teamScores}
            playerScores={match.playerScores}
            onNextRound={() => {
              setBannerCompletedKey(null);
              onNextRound();
            }}
            onRematch={() => {
              setBannerCompletedKey(null);
              onRematch();
            }}
            onExit={() => {
              setBannerCompletedKey(null);
              onLeave();
            }}
          />
        )
      )}
    </div>
  );
};
