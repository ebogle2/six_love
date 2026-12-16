import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  Copy,
  Eye,
  Hand,
  Megaphone,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { soundEngine } from '../audio/dominoSoundEngine';
import { getLegalEndsForTile, getLegalMovesForHand } from '../shared/dominoEngine';
import { JAMAICAN_CALLS } from '../shared/dominoTypes';
import type {
  BoardEnd,
  PlayStyleMode,
  PublicMatchView,
  SlamIntensity,
  TableEmote,
  Tile,
} from '../shared/dominoTypes';
import { DominoBoard } from './DominoBoard';
import { DominoTile } from './DominoTile';
import { RoundModal } from './RoundModal';

interface GameTableViewProps {
  match: PublicMatchView;
  playStyle: PlayStyleMode;
  roomCode?: string | null;
  slamShakeKey: number;
  activeShout: TableEmote | null;
  muted: boolean;
  privacyLockedForSeat: number | null;
  onUnlockPrivacy: () => void;
  onToggleMute: () => void;
  onOpenRules: () => void;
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
  roomCode,
  slamShakeKey,
  activeShout,
  muted,
  privacyLockedForSeat,
  onUnlockPrivacy,
  onToggleMute,
  onOpenRules,
  onPlayTile,
  onPassTurn,
  onNextRound,
  onRematch,
  onSendCall,
  onLeave,
}) => {
  const [slamIntensity, setSlamIntensity] = useState<SlamIntensity>('slam');
  const [selectedTileId, setSelectedTileId] = useState<string | null>(null);
  const [callsOpen, setCallsOpen] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const viewerSeat = match.viewerSeat >= 0 ? match.viewerSeat : 0;
  const isMyTurn =
    match.status === 'playing' &&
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

  // Clear selection whenever turn or board updates
  useEffect(() => {
    setSelectedTileId(null);
  }, [match.currentTurn, match.board.length, match.roundNumber]);

  // Keyboard shortcuts for fast Left / Right end selection & Pass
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

    // Empty board or only one valid end, or both ends show identical pip value
    if (
      match.board.length === 0 ||
      ends.length === 1 ||
      (match.leftEnd !== null && match.leftEnd === match.rightEnd)
    ) {
      onPlayTile(tile.id, ends[0], slamIntensity);
      setSelectedTileId(null);
      return;
    }

    // Both distinct ends are valid — select tile so user picks Left or Right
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
      // Clipboard blocked in some frames
    }
  };

  // Seat positions relative to viewer at South (bottom)
  const eastSeat = (viewerSeat + 1) % 4;
  const northSeat = (viewerSeat + 2) % 4;
  const westSeat = (viewerSeat + 3) % 4;

  const renderOpponentSeat = (
    seatIdx: number,
    position: 'north' | 'west' | 'east'
  ) => {
    const p = match.players[seatIdx];
    const count = match.handCounts[seatIdx] ?? 0;
    const isTurn = match.status === 'playing' && match.currentTurn === seatIdx;
    const isPartner = match.ruleMode === 'partner' && seatIdx === northSeat;
    const score =
      match.ruleMode === 'cutthroat' ? match.playerScores[seatIdx] : null;

    return (
      <div
        className={`flex items-center gap-2.5 rounded-xl px-3 py-2 border backdrop-blur-sm transition-colors ${
          isTurn
            ? 'bg-[#291E15]/95 border-amber-400/75 shadow-[0_0_18px_rgba(245,158,11,0.22)]'
            : 'bg-[#19130F]/88 border-amber-100/12'
        } ${position === 'west' || position === 'east' ? 'flex-col text-center min-w-[96px]' : ''}`}
      >
        <div className="min-w-0">
          <div className="flex items-center justify-center gap-1.5">
            <span className="text-xs font-semibold text-amber-50 truncate max-w-[110px]">
              {p.name}
            </span>
            {isTurn && (
              <span className="text-[11px] font-semibold text-amber-400 whitespace-nowrap">
                · Turn
              </span>
            )}
          </div>
          <div className="mt-0.5 text-[11px] text-amber-100/60 font-mono tabular-nums whitespace-nowrap">
            {isPartner ? 'Partner · ' : ''}
            {count} {count === 1 ? 'bone' : 'bones'}
            {score !== null ? ` · ${score} pts` : ''}
          </div>
        </div>

        {/* Compact miniature face-down bone stack */}
        <div className="flex items-center justify-center gap-0.5" aria-hidden="true">
          {Array.from({ length: Math.min(count, 7) }).map((_, idx) => (
            <div
              key={idx}
              className="h-4 w-2 rounded-[2px] bg-[#E8DAC0] border border-[#9E8B6C] shadow-sm"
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
    <div className="flex h-screen w-full flex-col overflow-hidden bg-[#130E0B] text-amber-50">
      {/* Compact Single-Row Top HUD */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-amber-100/10 bg-[#18120E] px-4 sm:px-6">
        {/* Left: Back & Match Context */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onLeave}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-amber-100/12 px-3 text-xs font-medium text-amber-100/80 transition-colors hover:bg-amber-100/8 hover:text-amber-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Leave
          </button>
          <div className="hidden md:flex items-center gap-2 text-xs text-amber-100/65 truncate">
            <span className="font-semibold text-amber-100">
              {match.ruleMode === 'partner' ? 'Partner 2v2' : 'Cut-Throat'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">Round {match.roundNumber}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">First to {match.targetScore}</span>
          </div>
          {roomCode && (
            <button
              type="button"
              onClick={copyRoomInvite}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-amber-400/25 bg-amber-500/10 px-2.5 font-mono text-xs font-semibold text-amber-300 transition-colors hover:bg-amber-500/20 whitespace-nowrap shrink-0 cursor-pointer"
              title="Copy room invite link"
            >
              <span>Table {roomCode}</span>
              {copiedCode ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            </button>
          )}
        </div>

        {/* Center: Scoreboard */}
        <div className="flex items-center gap-3 text-xs sm:text-sm font-medium shrink-0">
          {match.ruleMode === 'partner' ? (
            <div className="flex items-center gap-3">
              <span className="text-amber-100/75 whitespace-nowrap">
                Your Team{' '}
                <strong className="ml-1 font-mono text-base font-bold tabular-nums text-amber-400">
                  {match.teamScores[viewerTeam]}
                </strong>
              </span>
              <span className="text-amber-100/30" aria-hidden="true">
                —
              </span>
              <span className="text-amber-100/75 whitespace-nowrap">
                <strong className="mr-1 font-mono text-base font-bold tabular-nums text-amber-100">
                  {match.teamScores[rivalTeam]}
                </strong>{' '}
                Rivals
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-xs text-amber-100/75 whitespace-nowrap">
              <span>Your Score</span>
              <strong className="font-mono text-base font-bold tabular-nums text-amber-400">
                {match.playerScores[viewerSeat]} / {match.targetScore}
              </strong>
            </div>
          )}
        </div>

        {/* Right: Audio & Rules */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-amber-100/12 text-amber-100/80 transition-colors hover:bg-amber-100/8 hover:text-amber-50 cursor-pointer"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={onOpenRules}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-amber-100/12 px-3 text-xs font-medium text-amber-100/80 transition-colors hover:bg-amber-100/8 hover:text-amber-50 whitespace-nowrap cursor-pointer"
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Rules</span>
          </button>
        </div>
      </header>

      {/* Main Arena: North, West, Mahogany Board, East */}
      <main className="relative flex flex-1 min-h-0 flex-col px-3 sm:px-5 pt-2.5 pb-2 gap-2">
        {/* North Opponent / Partner */}
        <div className="flex items-center justify-center shrink-0">
          {renderOpponentSeat(northSeat, 'north')}
        </div>

        {/* Middle Row: West — Board — East */}
        <div className="flex flex-1 min-h-0 items-center gap-2.5 sm:gap-3">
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
            <div className="sm:hidden pointer-events-none absolute top-3 right-3 z-10 flex flex-col items-end gap-1 text-[11px] font-medium text-amber-100/85">
              <span>
                {match.players[westSeat].name}: {match.handCounts[westSeat]}
              </span>
              <span>
                {match.players[eastSeat].name}: {match.handCounts[eastSeat]}
              </span>
            </div>

            {/* Quiet last-action status bar along bottom edge of table */}
            {match.lastAction && (
              <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 z-10 max-w-[90%]">
                <div className="rounded-lg bg-[#140E0A]/85 border border-amber-200/15 px-3.5 py-1.5 text-xs text-amber-100/90 backdrop-blur-sm truncate">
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

      {/* Bottom Dock: Player Rack & Tactile Controls */}
      <section className="relative shrink-0 border-t border-amber-100/10 bg-[#18120E] px-3 sm:px-6 pt-3 pb-3.5">
        {/* Dual-End Choice Prompt Banner when selected tile matches both open ends */}
        {isMyTurn && selectedTile && playableEndsForSelected.length === 2 && (
          <div className="mb-2.5 flex flex-wrap items-center justify-center gap-2.5 text-xs">
            <span className="text-amber-200/85">
              Bone [{selectedTile.a}|{selectedTile.b}] matches both ends:
            </span>
            <button
              type="button"
              onClick={() => handleSelectEnd('left')}
              className="rounded-lg bg-amber-500 px-3.5 py-1.5 font-semibold text-[#18100A] transition-colors hover:bg-amber-400 cursor-pointer whitespace-nowrap"
            >
              Play Left ({match.leftEnd})
            </button>
            <button
              type="button"
              onClick={() => handleSelectEnd('right')}
              className="rounded-lg bg-amber-500 px-3.5 py-1.5 font-semibold text-[#18100A] transition-colors hover:bg-amber-400 cursor-pointer whitespace-nowrap"
            >
              Play Right ({match.rightEnd})
            </button>
            <button
              type="button"
              onClick={() => setSelectedTileId(null)}
              className="rounded-lg border border-amber-100/15 px-3 py-1.5 text-amber-100/75 hover:text-amber-50 cursor-pointer whitespace-nowrap"
            >
              Cancel
            </button>
          </div>
        )}

        {/* Local Pass & Play Handover Curtain */}
        {privacyLockedForSeat !== null ? (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 rounded-xl border border-amber-400/30 bg-[#231A14] px-5 py-4 max-w-2xl mx-auto">
            <div>
              <p className="text-xs font-medium text-amber-300">
                Local Pass & Play · Privacy Guard
              </p>
              <p className="mt-0.5 font-display text-lg font-bold text-amber-50">
                Pass the screen to {match.players[privacyLockedForSeat]?.name}
              </p>
            </div>
            <button
              type="button"
              onClick={onUnlockPrivacy}
              className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-semibold text-[#18100A] transition-colors hover:bg-amber-400 cursor-pointer whitespace-nowrap"
            >
              <Eye className="h-4 w-4" />
              Reveal My Bones
            </button>
          </div>
        ) : (
          <div className="mx-auto flex max-w-6xl flex-col lg:flex-row items-center justify-between gap-3">
            {/* Player Identity & Turn Status */}
            <div className="flex w-full lg:w-auto items-center justify-between lg:justify-start gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-display text-sm sm:text-base font-bold text-amber-50">
                    {viewerPlayer.name}
                  </span>
                  <span className="text-xs font-medium text-amber-100/55">
                    · {match.myHand.length} {match.myHand.length === 1 ? 'bone' : 'bones'}
                  </span>
                </div>
                <p className="text-xs font-medium text-amber-300/90 mt-0.5">
                  {isMyTurn
                    ? mustPass
                      ? 'No matching bone — knock the table to pass.'
                      : match.mustPlayDoubleSix && match.board.length === 0
                      ? 'Your pose — play Double-Six [6|6].'
                      : 'Your turn — click a highlighted bone to play.'
                    : match.status === 'playing'
                    ? `Waiting on ${match.players[match.currentTurn]?.name}...`
                    : 'Round complete'}
                </p>
              </div>

              {/* Mobile Knock/Pass CTA */}
              {mustPass && (
                <button
                  type="button"
                  onClick={onPassTurn}
                  className="lg:hidden inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-red-500 cursor-pointer whitespace-nowrap"
                >
                  <Hand className="h-3.5 w-3.5" />
                  Knock & Pass
                </button>
              )}
            </div>

            {/* Player Domino Hand Rack */}
            <div
              className="flex items-end justify-center gap-2 sm:gap-2.5 overflow-x-auto max-w-full py-1 px-1"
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
                    width={46}
                    height={84}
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

            {/* Right Controls: Slam Intensity, Pass, Yard Calls */}
            <div className="flex flex-wrap items-center justify-center lg:justify-end gap-2.5">
              {/* Slam Intensity Segmented Selector */}
              <div
                className="flex items-center rounded-lg bg-[#231A14] p-1 border border-amber-100/10"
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
                      className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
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

              {/* Desktop Knock & Pass Button */}
              {mustPass && (
                <button
                  type="button"
                  onClick={onPassTurn}
                  className="hidden lg:inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-red-500 cursor-pointer whitespace-nowrap"
                >
                  <Hand className="h-4 w-4" />
                  Knock & Pass
                </button>
              )}

              {/* Jamaican Yard Calls / Banter Popover */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setCallsOpen((v) => !v)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-amber-100/15 bg-[#231A14] px-3 text-xs font-medium text-amber-100/85 transition-colors hover:bg-amber-100/10 cursor-pointer whitespace-nowrap"
                >
                  <Megaphone className="h-3.5 w-3.5 text-amber-400" />
                  Calls
                </button>
                {callsOpen && (
                  <div className="absolute right-0 bottom-11 z-40 w-48 rounded-xl border border-amber-200/20 bg-[#1D1510] p-1.5 shadow-2xl">
                    {JAMAICAN_CALLS.map((call) => (
                      <button
                        key={call.id}
                        type="button"
                        onClick={() => {
                          onSendCall(call.id);
                          setCallsOpen(false);
                        }}
                        className="block w-full rounded-lg px-3 py-2 text-left text-xs font-medium text-amber-100/90 transition-colors hover:bg-amber-500/15 hover:text-amber-200 cursor-pointer whitespace-nowrap"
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

      {/* Round Over / Match Over / Six-Love Modal */}
      {match.roundSummary && (match.status === 'round-over' || match.status === 'match-over') && (
        <RoundModal
          summary={match.roundSummary}
          players={match.players}
          ruleMode={match.ruleMode}
          targetScore={match.targetScore}
          teamScores={match.teamScores}
          playerScores={match.playerScores}
          onNextRound={onNextRound}
          onRematch={onRematch}
          onExit={onLeave}
        />
      )}
    </div>
  );
};
