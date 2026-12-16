import React from 'react';
import { Volume2, X } from 'lucide-react';
import { soundEngine } from '../audio/dominoSoundEngine';

interface RulesModalProps {
  onClose: () => void;
}

export const RulesModal: React.FC<RulesModalProps> = ({ onClose }) => {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Jamaican Dominoes Rules & Sound Test"
    >
      <div className="w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-2xl border border-amber-200/20 bg-[#1B1410] p-6 sm:p-7 shadow-2xl">
        <div className="flex items-center justify-between border-b border-amber-100/10 pb-4">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-amber-50">
              Jamaican Dominoes Rules
            </h2>
            <p className="mt-0.5 text-xs text-amber-100/60">
              Double-Six Set · 28 Bones · Counter-Clockwise Play
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close rules"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-amber-100/70 transition-colors hover:bg-amber-100/10 hover:text-amber-50 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-5 text-sm leading-relaxed text-amber-100/80">
          <div>
            <h3 className="font-display text-base font-semibold text-amber-200">
              1. The Opening Pose (Double-Six)
            </h3>
            <p className="mt-1">
              All 28 tiles are washed face-down and dealt evenly — 7 bones to each of the 4 players,
              with no boneyard. On Round 1, whoever holds the Double-Six [6|6] poses first. On
              subsequent rounds, the winner of the previous hand poses any bone they choose.
            </p>
          </div>

          <div>
            <h3 className="font-display text-base font-semibold text-amber-200">
              2. Matching, Slamming & Knocking
            </h3>
            <p className="mt-1">
              Play moves counter-clockwise. Match either open end of the chain, or switch your slam
              intensity between Soft Tap, Firm Pose, and Table-Shaker Slam. If you cannot match
              either end, you must knock the table to pass.
            </p>
          </div>

          <div>
            <h3 className="font-display text-base font-semibold text-amber-200">
              3. Partner (2v2), Cut-Throat & Bruk-up
            </h3>
            <p className="mt-1">
              In Partner mode, players seated across from each other team up (Seats 1 & 3 vs Seats 2
              & 4). In Cut-Throat, every player scores individually. In <strong>Bruk-up</strong>,
              all four players compete individually, and if every player wins at least one game
              before anyone reaches the match target, the table breaks up and the session ends
              immediately.
            </p>
          </div>

          <div>
            <h3 className="font-display text-base font-semibold text-amber-200">
              4. Winning & Six-Love (6–0)
            </h3>
            <p className="mt-1">
              Each hand won scores 1 game point. First to 6 games wins the match (or 3 for Quick
              Matches). Winning 6–0 without conceding a single game is celebrated across Jamaica as
              the legendary Six-Love.
            </p>
          </div>

          {/* Interactive Acoustic Soundboard Test */}
          <div className="border-t border-amber-100/10 pt-5">
            <div className="flex items-center gap-2 text-amber-200">
              <Volume2 className="h-4 w-4" />
              <h3 className="font-display text-base font-semibold">
                Table Acoustics Preview
              </h3>
            </div>
            <p className="mt-1 text-xs text-amber-100/60">
              Preview the synthesized hardwood ply-board and bakelite bone sound effects.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => soundEngine.playTileSlam('soft')}
                className="rounded-lg border border-amber-200/20 bg-[#261D17] px-3.5 py-2 text-xs font-medium text-amber-100 transition-colors hover:bg-amber-500/20 cursor-pointer whitespace-nowrap"
              >
                Soft Tap
              </button>
              <button
                type="button"
                onClick={() => soundEngine.playTileSlam('firm')}
                className="rounded-lg border border-amber-200/20 bg-[#261D17] px-3.5 py-2 text-xs font-medium text-amber-100 transition-colors hover:bg-amber-500/20 cursor-pointer whitespace-nowrap"
              >
                Firm Pose
              </button>
              <button
                type="button"
                onClick={() => soundEngine.playTileSlam('slam')}
                className="rounded-lg border border-amber-400/35 bg-amber-500/15 px-3.5 py-2 text-xs font-semibold text-amber-200 transition-colors hover:bg-amber-500/30 cursor-pointer whitespace-nowrap"
              >
                Table-Shaker Slam
              </button>
              <button
                type="button"
                onClick={() => soundEngine.playTableKnock()}
                className="rounded-lg border border-amber-200/20 bg-[#261D17] px-3.5 py-2 text-xs font-medium text-amber-100 transition-colors hover:bg-amber-500/20 cursor-pointer whitespace-nowrap"
              >
                Table Knock (Pass)
              </button>
              <button
                type="button"
                onClick={() => soundEngine.playBoneShuffle()}
                className="rounded-lg border border-amber-200/20 bg-[#261D17] px-3.5 py-2 text-xs font-medium text-amber-100 transition-colors hover:bg-amber-500/20 cursor-pointer whitespace-nowrap"
              >
                Wash di Bones
              </button>
              <button
                type="button"
                onClick={() => soundEngine.playSixLoveHorn()}
                className="rounded-lg border border-amber-200/20 bg-[#261D17] px-3.5 py-2 text-xs font-medium text-amber-100 transition-colors hover:bg-amber-500/20 cursor-pointer whitespace-nowrap"
              >
                Six-Love Horn
              </button>
            </div>
          </div>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-amber-500 px-5 py-2 text-sm font-semibold text-[#18100A] transition-colors hover:bg-amber-400 cursor-pointer whitespace-nowrap"
          >
            Got It
          </button>
        </div>
      </div>
    </div>
  );
};
