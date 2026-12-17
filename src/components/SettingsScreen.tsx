import React from 'react';
import { ArrowLeft, BookOpen, Cpu, Volume2, VolumeX } from 'lucide-react';
import { soundEngine } from '../audio/dominoSoundEngine';
import type { AiPlayTiming, SlamIntensity } from '../shared/dominoTypes';

interface SettingsScreenProps {
  muted: boolean;
  volume: number;
  defaultSlamIntensity: SlamIntensity;
  aiPlayTiming: AiPlayTiming;
  onToggleMute: () => void;
  onVolumeChange: (vol: number) => void;
  onDefaultSlamChange: (intensity: SlamIntensity) => void;
  onAiPlayTimingChange: (timing: AiPlayTiming) => void;
  onOpenRules: () => void;
  onBack: () => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  muted,
  volume,
  defaultSlamIntensity,
  aiPlayTiming,
  onToggleMute,
  onVolumeChange,
  onDefaultSlamChange,
  onAiPlayTimingChange,
  onOpenRules,
  onBack,
}) => {
  return (
    <main className="flex-1 w-full overflow-y-auto bg-[#130E0B] text-amber-50">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 py-5 sm:py-8 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-amber-100/10 pb-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              aria-label="Go back"
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-amber-100/12 bg-[#1B1410] text-amber-100/85 hover:bg-amber-100/10 cursor-pointer shrink-0"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div>
              <h1 className="font-display text-xl sm:text-2xl font-bold text-amber-50">
                Game Settings
              </h1>
              <p className="text-xs text-amber-100/60">
                Audio levels, slam defaults, and table rules
              </p>
            </div>
          </div>
        </div>

        {/* Audio Controls */}
        <section className="rounded-2xl border border-amber-100/12 bg-[#1B1410] p-5 space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-bold text-amber-50">
                Table Sound Effects
              </h2>
              <p className="text-xs text-amber-100/60">
                Hardwood slams, table knocks, bone shuffling, and Six-Love horn
              </p>
            </div>
            <button
              type="button"
              onClick={onToggleMute}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                muted
                  ? 'border border-amber-100/15 bg-[#130E0B] text-amber-100/65'
                  : 'bg-emerald-600 text-white hover:bg-emerald-500'
              }`}
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              <span>{muted ? 'Muted' : 'Sound On'}</span>
            </button>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-2">
              <label htmlFor="master-volume" className="font-medium text-amber-100/75">
                Master Volume
              </label>
              <span className="font-mono tabular-nums text-amber-300">
                {Math.round(volume * 100)}%
              </span>
            </div>
            <input
              id="master-volume"
              type="range"
              min={0}
              max={100}
              value={Math.round(volume * 100)}
              onChange={(e) => onVolumeChange(Number(e.target.value) / 100)}
              className="w-full h-2 accent-amber-500 cursor-pointer"
            />
          </div>

          <div className="border-t border-amber-100/10 pt-4">
            <span className="block text-xs font-medium text-amber-100/75 mb-2.5">
              Default Slam Intensity
            </span>
            <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-[#130E0B] p-1">
              {(
                [
                  { id: 'soft', label: 'Soft Tap' },
                  { id: 'firm', label: 'Firm Pose' },
                  { id: 'slam', label: 'Slam!' },
                ] as Array<{ id: SlamIntensity; label: string }>
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onDefaultSlamChange(item.id);
                    soundEngine.playTileSlam(item.id);
                  }}
                  className={`min-h-[44px] rounded-lg px-2 text-xs font-semibold transition-colors cursor-pointer ${
                    defaultSlamIntensity === item.id
                      ? 'bg-amber-500 text-[#18100A]'
                      : 'text-amber-100/70 hover:text-amber-50'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* AI Play Timing */}
        <section className="rounded-2xl border border-amber-100/12 bg-[#1B1410] p-5 space-y-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-300/20 bg-[#130E0B] text-amber-400">
              <Cpu className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-amber-50">
                AI Play Timing
              </h2>
              <p className="text-xs text-amber-100/60">
                Choose whether yard AI opponents play immediately or take varied, inconsistent pauses like real players.
              </p>
            </div>
          </div>

          <div
            role="radiogroup"
            aria-label="AI play timing"
            className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#130E0B] p-1"
          >
            <button
              type="button"
              role="radio"
              aria-checked={aiPlayTiming === 'human'}
              onClick={() => onAiPlayTimingChange('human')}
              className={`min-h-[44px] rounded-lg px-3 text-xs font-semibold transition-colors cursor-pointer ${
                aiPlayTiming === 'human'
                  ? 'bg-amber-500 text-[#18100A]'
                  : 'text-amber-100/70 hover:text-amber-50'
              }`}
            >
              Human-like Delay
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={aiPlayTiming === 'immediate'}
              onClick={() => onAiPlayTimingChange('immediate')}
              className={`min-h-[44px] rounded-lg px-3 text-xs font-semibold transition-colors cursor-pointer ${
                aiPlayTiming === 'immediate'
                  ? 'bg-amber-500 text-[#18100A]'
                  : 'text-amber-100/70 hover:text-amber-50'
              }`}
            >
              Immediate
            </button>
          </div>

          <p className="text-xs text-amber-100/65">
            {aiPlayTiming === 'human'
              ? 'AI opponents vary their thinking time unpredictably from turn to turn — snapping fast on obvious bones or pausing longer to read the table.'
              : 'AI opponents play promptly at the original game pace without extra human-like pauses.'}
          </p>
        </section>

        {/* Live Soundboard Preview */}
        <section className="rounded-2xl border border-amber-100/12 bg-[#1B1410] p-5 space-y-3.5">
          <div>
            <h2 className="font-display text-base font-bold text-amber-50">
              Acoustics Sound Check
            </h2>
            <p className="text-xs text-amber-100/60">
              Tap any effect to preview the synthesized mahogany & bakelite foley engine.
            </p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={() => soundEngine.playTileSlam('soft')}
              className="min-h-[44px] rounded-xl border border-amber-100/15 bg-[#130E0B] px-3 text-xs font-semibold text-amber-100 hover:bg-amber-500/15 cursor-pointer"
            >
              Soft Tap
            </button>
            <button
              type="button"
              onClick={() => soundEngine.playTileSlam('firm')}
              className="min-h-[44px] rounded-xl border border-amber-100/15 bg-[#130E0B] px-3 text-xs font-semibold text-amber-100 hover:bg-amber-500/15 cursor-pointer"
            >
              Firm Pose
            </button>
            <button
              type="button"
              onClick={() => soundEngine.playTileSlam('slam')}
              className="min-h-[44px] rounded-xl border border-amber-400/35 bg-amber-500/15 px-3 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 cursor-pointer"
            >
              Table-Shaker Slam
            </button>
            <button
              type="button"
              onClick={() => soundEngine.playTableKnock()}
              className="min-h-[44px] rounded-xl border border-amber-100/15 bg-[#130E0B] px-3 text-xs font-semibold text-amber-100 hover:bg-amber-500/15 cursor-pointer"
            >
              Knock Table (Pass)
            </button>
            <button
              type="button"
              onClick={() => soundEngine.playBoneShuffle()}
              className="min-h-[44px] rounded-xl border border-amber-100/15 bg-[#130E0B] px-3 text-xs font-semibold text-amber-100 hover:bg-amber-500/15 cursor-pointer"
            >
              Wash di Bones
            </button>
            <button
              type="button"
              onClick={() => soundEngine.playSixLoveHorn()}
              className="min-h-[44px] rounded-xl border border-amber-100/15 bg-[#130E0B] px-3 text-xs font-semibold text-amber-100 hover:bg-amber-500/15 cursor-pointer"
            >
              Six-Love Horn
            </button>
          </div>
        </section>

        {/* Rulebook Shortcut */}
        <section className="rounded-2xl border border-amber-100/12 bg-[#1B1410] p-5 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-bold text-amber-50">
              Jamaican Dominoes Rulebook
            </h2>
            <p className="text-xs text-amber-100/60">
              Review Partner 2v2, Cut-Throat, Bruk-up, and Six-Love rules.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenRules}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-amber-300/25 bg-amber-500/15 px-4 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 cursor-pointer whitespace-nowrap shrink-0"
          >
            <BookOpen className="h-4 w-4" />
            <span>Open Rules</span>
          </button>
        </section>
      </div>
    </main>
  );
};
