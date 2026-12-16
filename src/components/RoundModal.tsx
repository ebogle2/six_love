import React from 'react';
import { RotateCcw, Trophy } from 'lucide-react';
import type { GameRuleMode, RoundSummary, SeatPlayer } from '../shared/dominoTypes';
import { DominoTile } from './DominoTile';

interface RoundModalProps {
  summary: RoundSummary;
  players: SeatPlayer[];
  ruleMode: GameRuleMode;
  targetScore: 6 | 3;
  teamScores: [number, number];
  playerScores: [number, number, number, number];
  onNextRound: () => void;
  onRematch: () => void;
  onExit: () => void;
}

export const RoundModal: React.FC<RoundModalProps> = ({
  summary,
  players,
  ruleMode,
  targetScore,
  teamScores,
  playerScores,
  onNextRound,
  onRematch,
  onExit,
}) => {
  const ruleLabel =
    ruleMode === 'partner'
      ? 'Partner 2v2'
      : ruleMode === 'brukup'
      ? 'Bruk-up'
      : 'Cut-Throat';

  const headline = summary.isBrukUp
    ? 'BRUK-UP! Session Broken Up'
    : summary.isSixLove
    ? 'SIX-LOVE! 6–0 Clean Sweep'
    : summary.isMatchOver
    ? `${summary.winnerName} Wins the Match`
    : summary.isDraw
    ? 'Blocked Table — Draw'
    : summary.reason === 'domino'
    ? `Domino! ${summary.winnerName}`
    : `Blocked Count — ${summary.winnerName}`;

  const subline = summary.isBrukUp
    ? `All 4 players won at least one game before anyone reached ${targetScore} — the session ends in a Bruk-up.`
    : summary.isSixLove
    ? 'Total yard dominance — not a single game conceded.'
    : summary.reason === 'domino'
    ? `Round ${summary.roundNumber} cleared with an empty hand.`
    : summary.isDraw
    ? `Round ${summary.roundNumber} locked with tied pip counts. No point awarded.`
    : `Round ${summary.roundNumber} locked — lowest pip count takes the game point.`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={headline}
    >
      <div className="w-full max-w-2xl max-h-[90dvh] overflow-y-auto rounded-2xl border border-amber-300/20 bg-[#1B1410] p-5 sm:p-7 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-amber-100/10 pb-5">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-amber-400">
              {ruleLabel} · First to {targetScore}
            </p>
            <h2 className="mt-1 font-display text-xl sm:text-3xl font-bold tracking-tight text-amber-50 break-words leading-tight">
              {headline}
            </h2>
            <p className="mt-1.5 text-sm text-amber-100/70">{subline}</p>
          </div>
          {summary.isMatchOver && (
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400 border border-amber-400/30">
              <Trophy className="h-6 w-6" />
            </div>
          )}
        </div>

        {/* Scoreboard Bar */}
        <div
          className={`mt-5 grid gap-3 border-b border-amber-100/10 pb-5 ${
            ruleMode === 'partner' ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-2'
          }`}
        >
          {ruleMode === 'partner' ? (
            <>
              <div className="flex items-center justify-between gap-3 rounded-xl bg-[#251C16] px-4 py-3 border border-amber-100/10 min-w-0">
                <div className="min-w-0 flex-1">
                  <div className="text-xs text-amber-100/60">Team 1</div>
                  <div className="mt-0.5 text-sm font-semibold text-amber-50 leading-snug break-words">
                    {players[0].name} &amp; {players[2].name}
                  </div>
                </div>
                <div className="shrink-0 font-mono text-2xl font-bold tabular-nums text-amber-400">
                  {teamScores[0]}
                </div>
              </div>
              <div className="flex items-center justify-between gap-3 rounded-xl bg-[#251C16] px-4 py-3 border border-amber-100/10 min-w-0">
                <div className="min-w-0 flex-1">
                  <div className="text-xs text-amber-100/60">Team 2</div>
                  <div className="mt-0.5 text-sm font-semibold text-amber-50 leading-snug break-words">
                    {players[1].name} &amp; {players[3].name}
                  </div>
                </div>
                <div className="shrink-0 font-mono text-2xl font-bold tabular-nums text-amber-400">
                  {teamScores[1]}
                </div>
              </div>
            </>
          ) : (
            players.map((p) => (
              <div
                key={p.seat}
                className="flex items-center justify-between gap-2 rounded-xl bg-[#251C16] px-3.5 py-2.5 border border-amber-100/10 min-w-0"
              >
                <span className="min-w-0 flex-1 text-sm font-medium text-amber-50 truncate">
                  {p.name}
                </span>
                <span className="shrink-0 font-mono text-lg font-bold tabular-nums text-amber-400">
                  {playerScores[p.seat]}
                </span>
              </div>
            ))
          )}
        </div>

        {/* Revealed Remaining Hands & Pip Counts */}
        <div className="mt-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-amber-100/60">
            <span>Remaining Bones &amp; Pip Count</span>
            {ruleMode === 'partner' && (
              <span className="font-mono tabular-nums whitespace-nowrap">
                Team 1: {summary.teamPipTotals[0]} pts · Team 2: {summary.teamPipTotals[1]} pts
              </span>
            )}
          </div>
          <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
            {players.map((p) => {
              const tiles = summary.revealedHands[p.seat] ?? [];
              const pips = summary.pipCounts[p.seat] ?? 0;
              const isWinner = summary.winnerSeats.includes(p.seat);
              return (
                <div
                  key={p.seat}
                  className={`flex flex-wrap items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 border ${
                    isWinner
                      ? 'bg-emerald-950/35 border-emerald-500/35'
                      : 'bg-[#231A15] border-amber-100/8'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0 max-w-full">
                    <span className="text-sm font-semibold text-amber-50 truncate max-w-[160px] sm:max-w-[200px]">
                      {p.name}
                    </span>
                    {isWinner && (
                      <span className="text-xs font-medium text-emerald-400 shrink-0">
                        Winner
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {tiles.length === 0 ? (
                      <span className="text-xs font-medium text-emerald-300">
                        Empty hand (Domino!)
                      </span>
                    ) : (
                      tiles.map((t) => (
                        <DominoTile
                          key={t.id}
                          firstPip={t.a}
                          secondPip={t.b}
                          orientation="horizontal"
                          width={46}
                          height={24}
                        />
                      ))
                    )}
                  </div>

                  <span className="font-mono text-xs font-semibold tabular-nums text-amber-200/85">
                    {pips} pips
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Actions */}
        <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            onClick={onExit}
            className="rounded-lg border border-amber-100/15 px-4 py-2.5 text-sm font-medium text-amber-100/80 transition-colors hover:bg-amber-100/5 hover:text-amber-50 whitespace-nowrap cursor-pointer"
          >
            Leave Table
          </button>

          {summary.isMatchOver ? (
            <button
              type="button"
              onClick={onRematch}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-500 whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              Play Again
            </button>
          ) : (
            <button
              type="button"
              onClick={onNextRound}
              className="rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-semibold text-[#18100A] transition-colors hover:bg-amber-400 whitespace-nowrap cursor-pointer"
            >
              Deal Next Round
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
