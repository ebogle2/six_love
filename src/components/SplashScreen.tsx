import React from 'react';
import { DominoTile } from './DominoTile';

const HERO_IMAGE = '/src/assets/images/hero_yard_dominoes_1797380901405.jpg';
const CREST_IMAGE = '/src/assets/images/emblem_domino_crest_1797380902751.jpg';

interface SplashScreenProps {
  fadingOut: boolean;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ fadingOut }) => {
  return (
    <div
      role="status"
      aria-label="Launching Six-Love Jamaican Dominoes"
      className={`fixed inset-0 z-50 flex min-h-[100dvh] w-full flex-col items-center justify-center overflow-hidden bg-[#130E0B] px-6 text-amber-50 transition-all duration-300 ease-out ${
        fadingOut ? 'opacity-0 scale-[1.015] pointer-events-none' : 'opacity-100 scale-100'
      }`}
    >
      {/* Verandah mahogany backdrop matching Home & Login aesthetic */}
      <img
        src={HERO_IMAGE}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-40 select-none"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#130E0B]/82 via-[#130E0B]/70 to-[#130E0B]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 h-80 w-80 -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-500/12 blur-3xl"
      />

      {/* Center Medallion & Domino Pair */}
      <div className="animate-splash-reveal relative z-10 flex w-full max-w-sm flex-col items-center text-center">
        <div className="relative flex items-center justify-center">
          {/* Flanking Double-Six and Double-Blank bones representing Six-Love (6-0) */}
          <div
            aria-hidden="true"
            className="pointer-events-none -mr-4 -rotate-12 opacity-90 drop-shadow-2xl"
          >
            <DominoTile firstPip={6} secondPip={6} width={38} height={72} />
          </div>

          <img
            src={CREST_IMAGE}
            alt="Six-Love Jamaican Dominoes crest"
            referrerPolicy="no-referrer"
            className="relative z-10 h-28 w-28 sm:h-32 sm:w-32 rounded-3xl border border-amber-300/45 object-cover shadow-[0_12px_40px_rgba(0,0,0,0.75)]"
          />

          <div
            aria-hidden="true"
            className="pointer-events-none -ml-4 rotate-12 opacity-90 drop-shadow-2xl"
          >
            <DominoTile firstPip={0} secondPip={0} width={38} height={72} />
          </div>
        </div>

        <h1 className="mt-6 font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-amber-50 drop-shadow-md">
          Six-Love
        </h1>
        <p className="mt-1.5 text-sm font-medium tracking-wide text-amber-200/80">
          Jamaican Double-Six Dominoes
        </p>

        {/* Subtle Jamaican Gold & Emerald Accent Bar + 3s Launch Progress Rail */}
        <div className="mt-7 w-48 space-y-2.5">
          <div
            aria-hidden="true"
            className="h-1.5 w-full overflow-hidden rounded-full bg-amber-100/12 ring-1 ring-amber-200/15"
          >
            <div className="animate-splash-progress h-full w-full rounded-full bg-gradient-to-r from-emerald-500 via-amber-400 to-emerald-400" />
          </div>
          <p className="text-[11px] font-medium tracking-wider uppercase text-amber-100/50">
            Shuffling the Bones
          </p>
        </div>
      </div>
    </div>
  );
};
