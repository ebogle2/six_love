import React, { useState } from 'react';
import { ArrowLeft, BookOpen, Cpu, Globe, Users } from 'lucide-react';
import { soundEngine } from '../audio/dominoSoundEngine';
import type { GameRuleMode, PlayStyleMode } from '../shared/dominoTypes';

interface MenuScreenProps {
  playerName: string;
  onStartLocalGame: (opts: {
    playStyle: 'solo' | 'local-pass';
    ruleMode: GameRuleMode;
    targetScore: 6 | 3;
    humanCount: number;
    playerNames: string[];
  }) => void;
  onOpenOnlineLobby: () => void;
  onOpenRules: () => void;
  onBackHome: () => void;
}

const PLAY_MODE_DETAILS: Record<
  PlayStyleMode,
  { title: string; subtitle: string; description: string }
> = {
  solo: {
    title: 'Solo vs Yard AI',
    subtitle: 'Instant Play · 3 Jamaican AI Personas',
    description:
      'Go head-to-head against three distinct yard opponents — Buju (aggressive slammer), Rasta Roy (cool strategist), and Miss Pat (ruthless pip counter) — with crisp turns and authentic table slams.',
  },
  'local-pass': {
    title: 'Pass & Play (Local)',
    subtitle: '2 to 4 Players · One Device',
    description:
      'Share a single phone or tablet around the verandah with 2 to 4 friends. Automatic privacy curtains hide each player’s bones between turns while Yard AI fills any open seats.',
  },
  online: {
    title: 'Online Multiplayer',
    subtitle: 'Real-Time WebSocket Tables',
    description:
      'Host a private or public table with a 4-character invite code, choose seats with partners, hear every player’s slam intensity live, and send authentic Jamaican table calls.',
  },
};

const RULESET_DETAILS: Record<
  GameRuleMode,
  { label: string; shortTag: string; description: string }
> = {
  partner: {
    label: 'Partner 2v2',
    shortTag: 'Teams (1 & 3 vs 2 & 4)',
    description:
      'Classic Jamaican team play. Across-the-table partners combine pips on blocked games and race together to the match target — 6–0 claims Six-Love.',
  },
  cutthroat: {
    label: 'Cut-Throat',
    shortTag: '4-Player Free-For-All',
    description:
      'Every player for themselves. Four individual scores track every domino or lowest blocked count until one player reaches the match target.',
  },
  brukup: {
    label: 'Bruk-up',
    shortTag: 'All-4-Win Session Break',
    description:
      'Four-player individual session with a sharp twist: if every player wins at least one game before anyone reaches the match target, the table breaks up and the session ends immediately.',
  },
};

export const MenuScreen: React.FC<MenuScreenProps> = ({
  playerName,
  onStartLocalGame,
  onOpenOnlineLobby,
  onOpenRules,
  onBackHome,
}) => {
  const [playStyle, setPlayStyle] = useState<PlayStyleMode>('solo');
  const [ruleMode, setRuleMode] = useState<GameRuleMode>('partner');
  const [targetScore, setTargetScore] = useState<6 | 3>(6);
  const [humanCount, setHumanCount] = useState<number>(2);
  const [seatNames, setSeatNames] = useState<string[]>([
    playerName || 'You',
    'Player 2',
    'Player 3',
    'Player 4',
  ]);

  const activeModeDetail = PLAY_MODE_DETAILS[playStyle];
  const activeRuleDetail = RULESET_DETAILS[ruleMode];

  const handleLaunch = () => {
    soundEngine.unlock();
    if (playStyle === 'online') {
      onOpenOnlineLobby();
      return;
    }
    const resolvedNames = [
      playerName.trim() || 'You',
      seatNames[1]?.trim() || 'Player 2',
      seatNames[2]?.trim() || 'Player 3',
      seatNames[3]?.trim() || 'Player 4',
    ];
    onStartLocalGame({
      playStyle,
      ruleMode,
      targetScore,
      humanCount: playStyle === 'solo' ? 1 : humanCount,
      playerNames: resolvedNames,
    });
  };

  return (
    <main className="flex-1 w-full overflow-y-auto bg-[#130E0B] text-amber-50">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-5 sm:py-8 pb-28 sm:pb-12">
        {/* Back & Header */}
        <div className="flex items-center justify-between gap-4 pb-5 border-b border-amber-100/10">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBackHome}
              aria-label="Back to home"
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-amber-100/12 bg-[#1B1410] text-amber-100/85 transition-colors hover:bg-amber-100/10 cursor-pointer shrink-0"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-amber-50 truncate">
                Game Menu
              </h1>
              <p className="text-xs text-amber-100/60">
                Choose your play mode, ruleset, and match target
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenRules}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-amber-100/15 bg-[#1B1410] px-3.5 text-xs font-semibold text-amber-100/85 transition-colors hover:bg-amber-100/10 cursor-pointer whitespace-nowrap shrink-0"
          >
            <BookOpen className="h-4 w-4 text-amber-400" />
            <span>Rules</span>
          </button>
        </div>

        {/* Two-column desktop / stacked mobile layout */}
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Play Mode & Full Description */}
          <section className="lg:col-span-6 rounded-2xl border border-amber-100/12 bg-[#1B1410] p-5 space-y-4">
            <h2 className="font-display text-base font-bold text-amber-50">
              1. Play Mode
            </h2>

            <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-[#130E0B] p-1">
              {(
                [
                  { id: 'solo', label: 'Solo vs AI', Icon: Cpu },
                  { id: 'local-pass', label: 'Pass & Play', Icon: Users },
                  { id: 'online', label: 'Online', Icon: Globe },
                ] as Array<{ id: PlayStyleMode; label: string; Icon: typeof Cpu }>
              ).map(({ id, label, Icon }) => {
                const active = playStyle === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setPlayStyle(id)}
                    className={`flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-lg px-2 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-amber-500 text-[#18100A]'
                        : 'text-amber-100/70 hover:text-amber-50'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span className="whitespace-nowrap">{label}</span>
                  </button>
                );
              })}
            </div>

            {/* Dedicated Play Mode Description Card (present for ALL 3 modes!) */}
            <div className="rounded-xl bg-[#130E0B] p-4 space-y-1.5 border border-amber-100/8">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold text-amber-200">
                  {activeModeDetail.title}
                </span>
                <span className="text-[11px] font-medium text-amber-100/55">
                  {activeModeDetail.subtitle}
                </span>
              </div>
              <p className="text-xs leading-relaxed text-amber-100/78">
                {activeModeDetail.description}
              </p>
            </div>

            {/* Pass & Play extra player setup */}
            {playStyle === 'local-pass' && (
              <div className="space-y-3 pt-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-amber-100/75">
                    Human Players on This Device
                  </span>
                  <div className="flex items-center gap-1 rounded-lg bg-[#130E0B] p-1">
                    {[2, 3, 4].map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => setHumanCount(cnt)}
                        className={`min-h-[36px] min-w-[40px] rounded-md px-2.5 text-xs font-mono font-semibold cursor-pointer ${
                          humanCount === cnt
                            ? 'bg-amber-500 text-[#18100A]'
                            : 'text-amber-100/65 hover:text-amber-100'
                        }`}
                      >
                        {cnt}P
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {Array.from({ length: humanCount }).map((_, idx) => (
                    <input
                      key={idx}
                      type="text"
                      maxLength={18}
                      value={idx === 0 ? playerName : seatNames[idx]}
                      readOnly={idx === 0}
                      onChange={(e) => {
                        if (idx === 0) return;
                        const next = [...seatNames];
                        next[idx] = e.target.value;
                        setSeatNames(next);
                      }}
                      placeholder={`Player ${idx + 1}`}
                      className={`min-h-[44px] rounded-xl border border-amber-100/12 px-3.5 py-2 text-xs text-amber-50 placeholder:text-amber-100/35 focus:border-amber-400 focus:outline-none ${
                        idx === 0 ? 'bg-[#17110D] text-amber-200/85' : 'bg-[#130E0B]'
                      }`}
                    />
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Right Column: Ruleset (Partner, Cut-Throat, Bruk-up) & Target */}
          <section className="lg:col-span-6 rounded-2xl border border-amber-100/12 bg-[#1B1410] p-5 space-y-5">
            {playStyle !== 'online' ? (
              <>
                <div className="space-y-3">
                  <h2 className="font-display text-base font-bold text-amber-50">
                    2. Ruleset
                  </h2>

                  <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-[#130E0B] p-1">
                    {(['partner', 'cutthroat', 'brukup'] as GameRuleMode[]).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setRuleMode(mode)}
                        className={`min-h-[44px] rounded-lg px-2 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                          ruleMode === mode
                            ? 'bg-amber-500 text-[#18100A]'
                            : 'text-amber-100/70 hover:text-amber-50'
                        }`}
                      >
                        {RULESET_DETAILS[mode].label}
                      </button>
                    ))}
                  </div>

                  {/* Active Ruleset Description */}
                  <div className="rounded-xl bg-[#130E0B] p-4 space-y-1 border border-amber-100/8">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-amber-200">
                        {activeRuleDetail.label}
                      </span>
                      <span className="text-[11px] font-medium text-amber-100/55">
                        {activeRuleDetail.shortTag}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed text-amber-100/78">
                      {activeRuleDetail.description}
                    </p>
                  </div>
                </div>

                {/* Match Target */}
                <div className="space-y-2.5">
                  <h2 className="font-display text-base font-bold text-amber-50">
                    3. Match Target
                  </h2>
                  <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#130E0B] p-1">
                    <button
                      type="button"
                      onClick={() => setTargetScore(6)}
                      className={`min-h-[44px] rounded-lg px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                        targetScore === 6
                          ? 'bg-amber-100/18 text-amber-50'
                          : 'text-amber-100/65 hover:text-amber-100'
                      }`}
                    >
                      First to 6 (Six-Love)
                    </button>
                    <button
                      type="button"
                      onClick={() => setTargetScore(3)}
                      className={`min-h-[44px] rounded-lg px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                        targetScore === 3
                          ? 'bg-amber-100/18 text-amber-50'
                          : 'text-amber-100/65 hover:text-amber-100'
                      }`}
                    >
                      Quick 3
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <div className="space-y-3">
                <h2 className="font-display text-base font-bold text-amber-50">
                  Online Table Options
                </h2>
                <p className="text-xs leading-relaxed text-amber-100/75">
                  Configure Partner 2v2, Cut-Throat, or Bruk-up rulesets and public/private table
                  visibility inside the Online Yard Lounge. You can also join a friend’s table using
                  their 4-character invite code.
                </p>
              </div>
            )}

            {/* Desktop Primary CTA */}
            <div className="hidden sm:block pt-2">
              <button
                type="button"
                onClick={handleLaunch}
                className="flex min-h-[50px] w-full items-center justify-center rounded-xl bg-emerald-600 px-6 py-3 text-sm font-bold text-white transition-colors hover:bg-emerald-500 cursor-pointer"
              >
                {playStyle === 'online'
                  ? 'Enter Online Yard Lounge'
                  : 'Wash & Deal Bones'}
              </button>
            </div>
          </section>
        </div>
      </div>

      {/* Mobile Sticky Bottom CTA */}
      <div className="sm:hidden fixed bottom-0 left-0 right-0 z-30 border-t border-amber-100/10 bg-[#17110D]/95 p-3.5 backdrop-blur-md">
        <button
          type="button"
          onClick={handleLaunch}
          className="flex min-h-[48px] w-full items-center justify-center rounded-xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white shadow-lg active:scale-[0.98] transition-transform cursor-pointer"
        >
          {playStyle === 'online'
            ? 'Enter Online Yard Lounge'
            : 'Wash & Deal Bones'}
        </button>
      </div>
    </main>
  );
};
