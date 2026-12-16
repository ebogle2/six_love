import React from 'react';
import { LayoutGrid, Play } from 'lucide-react';
import type { PlayerProfile } from '../firebase';

const HERO_IMAGE = '/src/assets/images/hero_yard_dominoes_1797380901405.jpg';
const CREST_IMAGE = '/src/assets/images/emblem_domino_crest_1797380902751.jpg';

interface HomeScreenProps {
  profile: PlayerProfile;
  onQuickDeal: () => void;
  onOpenMenu: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  profile,
  onQuickDeal,
  onOpenMenu,
}) => {
  return (
    <main className="relative flex flex-1 w-full flex-col items-center justify-center overflow-hidden bg-[#130E0B] px-5 py-8 text-amber-50">
      {/* Perfectly fitted mobile & desktop verandah hero image */}
      <img
        src={HERO_IMAGE}
        alt="Ivory Jamaican domino tiles resting on a sunlit mahogany verandah table"
        referrerPolicy="no-referrer"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center select-none"
      />
      {/* Balanced warm scrim ensuring crisp legibility across portrait & landscape */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#130E0B]/70 via-[#130E0B]/55 to-[#130E0B]/92"
      />

      {/* Center Focal Anchor: Crest, Six-Love Title, and Two Primary Options */}
      <div className="relative z-10 flex w-full max-w-sm flex-col items-center text-center">
        <img
          src={CREST_IMAGE}
          alt="Six-Love medallion crest"
          referrerPolicy="no-referrer"
          className="h-24 w-24 sm:h-28 sm:w-28 rounded-3xl border border-amber-300/40 object-cover shadow-2xl"
        />

        <h1
          className="mt-5 font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-amber-50 drop-shadow-md"
          style={{ textWrap: 'balance' }}
        >
          Six-Love
        </h1>
        <p className="mt-1.5 text-sm font-medium text-amber-100/80">
          Jamaican Double-Six Dominoes
        </p>

        {/* Two Centered Options: Quick Deal & Menu */}
        <div className="mt-8 w-full space-y-3.5">
          <button
            type="button"
            onClick={onQuickDeal}
            className="flex min-h-[54px] w-full items-center justify-center gap-2.5 rounded-2xl bg-emerald-600 px-6 py-3.5 text-base font-bold text-white shadow-xl transition-transform duration-150 hover:bg-emerald-500 active:scale-[0.98] cursor-pointer"
          >
            <Play className="h-5 w-5 fill-current" />
            <span>Quick Deal</span>
          </button>

          <button
            type="button"
            onClick={onOpenMenu}
            className="flex min-h-[54px] w-full items-center justify-center gap-2.5 rounded-2xl border border-amber-300/35 bg-[#1B1410]/90 px-6 py-3.5 text-base font-bold text-amber-100 shadow-xl backdrop-blur-md transition-transform duration-150 hover:bg-[#271D17] active:scale-[0.98] cursor-pointer"
          >
            <LayoutGrid className="h-5 w-5 text-amber-400" />
            <span>Menu</span>
          </button>
        </div>

        {/* Clean Unboxed Yard Record Line */}
        <div className="mt-8 flex items-center justify-center gap-2.5 text-xs font-medium text-amber-100/75 font-mono tabular-nums">
          <span>{profile.matchesWon} Wins</span>
          <span aria-hidden="true" className="text-amber-300/40">·</span>
          <span>{profile.sixLoves} Six-Loves</span>
          <span aria-hidden="true" className="text-amber-300/40">·</span>
          <span>{profile.brukUps} Bruk-ups</span>
        </div>
      </div>
    </main>
  );
};
