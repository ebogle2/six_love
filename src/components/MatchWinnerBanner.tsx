import React from 'react';
import { Trophy } from 'lucide-react';
import type { RoundSummary } from '../shared/dominoTypes';

interface MatchWinnerBannerProps {
  summary: RoundSummary;
}

export const MatchWinnerBanner: React.FC<MatchWinnerBannerProps> = ({ summary }) => {
  const title = summary.isDraw ? 'DRAW!' : 'WINNER!';
  const winnerText = summary.isDraw ? 'Blocked Table' : summary.winnerName;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={`${title} ${winnerText}`}
      className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
    >
      <div className="animate-tile-slam relative w-full max-w-md overflow-hidden rounded-2xl border-2 border-amber-400/60 bg-[#1B1410]/96 px-6 py-7 text-center shadow-[0_24px_64px_rgba(0,0,0,0.88)]">
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-emerald-500 via-amber-400 to-emerald-500"
        />

        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-400/40 bg-amber-500/20 text-amber-300">
          <Trophy className="h-6 w-6" />
        </div>

        <p className="mt-3 font-display text-2xl sm:text-3xl font-extrabold tracking-wide text-amber-400">
          {title}
        </p>

        <h2
          className="mt-1.5 font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-amber-50 break-words leading-tight"
          style={{ textWrap: 'balance' }}
        >
          {winnerText}
        </h2>
      </div>
    </div>
  );
};
