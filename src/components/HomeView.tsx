import React, { useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { soundEngine } from '../audio/dominoSoundEngine';
import type { GameRuleMode, PlayStyleMode } from '../shared/dominoTypes';

const HERO_IMAGE = '/src/assets/images/hero_yard_dominoes_1797380901405.jpg';
const CREST_IMAGE = '/src/assets/images/emblem_domino_crest_1797380902751.jpg';

export interface LocalStats {
  matchesPlayed: number;
  matchesWon: number;
  sixLoves: number;
}

interface HomeViewProps {
  playerName: string;
  onPlayerNameChange: (name: string) => void;
  stats: LocalStats;
  muted: boolean;
  onToggleMute: () => void;
  onStartLocalGame: (opts: {
    playStyle: 'solo' | 'local-pass';
    ruleMode: GameRuleMode;
    targetScore: 6 | 3;
    humanCount: number;
    playerNames: string[];
  }) => void;
  onOpenOnlineLobby: () => void;
  onOpenRules: () => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  playerName,
  onPlayerNameChange,
  stats,
  muted,
  onToggleMute,
  onStartLocalGame,
  onOpenOnlineLobby,
  onOpenRules,
}) => {
  const [selectedPlayStyle, setSelectedPlayStyle] = useState<PlayStyleMode>('solo');
  const [ruleMode, setRuleMode] = useState<GameRuleMode>('partner');
  const [targetScore, setTargetScore] = useState<6 | 3>(6);
  const [humanCount, setHumanCount] = useState<number>(2);
  const [seatNames, setSeatNames] = useState<string[]>([
    playerName || 'You',
    'Player 2',
    'Player 3',
    'Player 4',
  ]);

  const handleLaunch = () => {
    soundEngine.unlock();
    if (selectedPlayStyle === 'online') {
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
      playStyle: selectedPlayStyle,
      ruleMode,
      targetScore,
      humanCount: selectedPlayStyle === 'solo' ? 1 : humanCount,
      playerNames: resolvedNames,
    });
  };

  return (
    <div className="min-h-screen bg-[#130E0B] text-amber-50 flex flex-col">
      {/* Strict 3-Zone Top Bar */}
      <header className="border-b border-amber-100/10 bg-[#17110D]">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-6 lg:px-10">
          <a
            href="#top"
            className="font-display text-xl font-extrabold tracking-tight text-amber-50 whitespace-nowrap shrink-0"
          >
            Six-Love
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-amber-100/75">
            <button
              type="button"
              onClick={() => setSelectedPlayStyle('solo')}
              className="hover:text-amber-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Solo Yard
            </button>
            <button
              type="button"
              onClick={() => setSelectedPlayStyle('local-pass')}
              className="hover:text-amber-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Pass & Play
            </button>
            <button
              type="button"
              onClick={onOpenOnlineLobby}
              className="hover:text-amber-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Online Tables
            </button>
            <button
              type="button"
              onClick={onOpenRules}
              className="hover:text-amber-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Rules
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                onStartLocalGame({
                  playStyle: 'solo',
                  ruleMode: 'partner',
                  targetScore: 6,
                  humanCount: 1,
                  playerNames: [playerName.trim() || 'You', 'Buju', 'Rasta Roy', 'Miss Pat'],
                });
              }}
              className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-[#18100A] transition-colors hover:bg-amber-400 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Quick Deal
            </button>
          </div>
        </div>
      </header>

      {/* Main Split Hero & Table Setup */}
      <main id="top" className="mx-auto w-full max-w-7xl flex-1 px-6 lg:px-10 py-8 lg:py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          {/* Left Column: Editorial Lead & Table Setup */}
          <div className="lg:col-span-6 flex flex-col justify-between space-y-6">
            <div>
              <p className="text-xs font-medium text-amber-400">
                Jamaican Double-Six Dominoes · Local & Live Online
              </p>
              <h1
                className="mt-2.5 font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-amber-50 leading-[1.08]"
                style={{ textWrap: 'balance' }}
              >
                Slam heavy bones on the verandah table.
              </h1>
              <p className="mt-3.5 text-base leading-relaxed text-amber-100/72 max-w-xl">
                Play authentic Partner 2v2 or Cut-Throat Jamaican dominoes with Double-Six poses,
                blocked pip counts, Six-Love glory, and synthesized mahogany table acoustics.
              </p>
            </div>

            {/* Table Configuration Surface */}
            <div className="rounded-2xl border border-amber-100/12 bg-[#1B1410] p-5 sm:p-6 space-y-5">
              {/* Play Mode Segmented Tabs */}
              <div>
                <span className="block text-xs font-medium text-amber-100/65 mb-2">
                  Play Mode
                </span>
                <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-[#130E0B] p-1">
                  {(
                    [
                      { id: 'solo', label: 'Solo vs AI' },
                      { id: 'local-pass', label: 'Pass & Play' },
                      { id: 'online', label: 'Online' },
                    ] as Array<{ id: PlayStyleMode; label: string }>
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedPlayStyle(item.id)}
                      className={`rounded-lg py-2.5 px-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        selectedPlayStyle === item.id
                          ? 'bg-amber-500 text-[#18100A]'
                          : 'text-amber-100/70 hover:text-amber-50'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              {selectedPlayStyle !== 'online' ? (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <span className="block text-xs font-medium text-amber-100/65 mb-2">
                        Ruleset
                      </span>
                      <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#130E0B] p-1">
                        <button
                          type="button"
                          onClick={() => setRuleMode('partner')}
                          className={`rounded-md py-2 text-xs font-semibold transition-colors cursor-pointer ${
                            ruleMode === 'partner'
                              ? 'bg-amber-100/15 text-amber-50'
                              : 'text-amber-100/60 hover:text-amber-100'
                          }`}
                        >
                          Partner 2v2
                        </button>
                        <button
                          type="button"
                          onClick={() => setRuleMode('cutthroat')}
                          className={`rounded-md py-2 text-xs font-semibold transition-colors cursor-pointer ${
                            ruleMode === 'cutthroat'
                              ? 'bg-amber-100/15 text-amber-50'
                              : 'text-amber-100/60 hover:text-amber-100'
                          }`}
                        >
                          Cut-Throat
                        </button>
                      </div>
                    </div>

                    <div>
                      <span className="block text-xs font-medium text-amber-100/65 mb-2">
                        Match Target
                      </span>
                      <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#130E0B] p-1">
                        <button
                          type="button"
                          onClick={() => setTargetScore(6)}
                          className={`rounded-md py-2 text-xs font-semibold transition-colors cursor-pointer ${
                            targetScore === 6
                              ? 'bg-amber-100/15 text-amber-50'
                              : 'text-amber-100/60 hover:text-amber-100'
                          }`}
                        >
                          First to 6
                        </button>
                        <button
                          type="button"
                          onClick={() => setTargetScore(3)}
                          className={`rounded-md py-2 text-xs font-semibold transition-colors cursor-pointer ${
                            targetScore === 3
                              ? 'bg-amber-100/15 text-amber-50'
                              : 'text-amber-100/60 hover:text-amber-100'
                          }`}
                        >
                          Quick 3
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Player Names */}
                  {selectedPlayStyle === 'solo' ? (
                    <div>
                      <label
                        htmlFor="solo-player-name"
                        className="block text-xs font-medium text-amber-100/65 mb-1.5"
                      >
                        Your Name (Partnering with Rasta Roy vs Buju & Miss Pat)
                      </label>
                      <input
                        id="solo-player-name"
                        type="text"
                        maxLength={18}
                        value={playerName}
                        onChange={(e) => onPlayerNameChange(e.target.value)}
                        placeholder="You"
                        className="w-full rounded-xl border border-amber-100/12 bg-[#130E0B] px-3.5 py-2.5 text-sm text-amber-50 placeholder:text-amber-100/35 focus:border-amber-400 focus:outline-none"
                      />
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-amber-100/65">
                          Human Players on This Device
                        </span>
                        <div className="flex items-center gap-1 rounded-lg bg-[#130E0B] p-1">
                          {[2, 3, 4].map((cnt) => (
                            <button
                              key={cnt}
                              type="button"
                              onClick={() => setHumanCount(cnt)}
                              className={`rounded-md px-3 py-1 text-xs font-mono font-semibold cursor-pointer ${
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
                      <div className="grid grid-cols-2 gap-2.5">
                        {Array.from({ length: humanCount }).map((_, idx) => (
                          <input
                            key={idx}
                            type="text"
                            maxLength={16}
                            value={idx === 0 ? playerName : seatNames[idx]}
                            onChange={(e) => {
                              if (idx === 0) {
                                onPlayerNameChange(e.target.value);
                              } else {
                                const next = [...seatNames];
                                next[idx] = e.target.value;
                                setSeatNames(next);
                              }
                            }}
                            placeholder={`Player ${idx + 1}`}
                            className="rounded-lg border border-amber-100/12 bg-[#130E0B] px-3 py-2 text-xs text-amber-50 placeholder:text-amber-100/35 focus:border-amber-400 focus:outline-none"
                          />
                        ))}
                      </div>
                      <p className="text-[11px] text-amber-100/55">
                        Privacy guard hides each player’s bones between turns. Remaining seats fill
                        with Yard AI.
                      </p>
                    </div>
                  )}
                </>
              ) : (
                <div className="rounded-xl bg-[#130E0B] p-4 space-y-2 text-xs leading-relaxed text-amber-100/75">
                  <p className="font-semibold text-amber-200">
                    Real-Time WebSocket Multiplayer Tables
                  </p>
                  <p>
                    Host a private or public table with a 4-character invite code, choose seats with
                    partners, hear every player’s slam intensity live, and send Jamaican table calls.
                  </p>
                </div>
              )}

              {/* Primary Action */}
              <button
                type="button"
                onClick={handleLaunch}
                className="w-full rounded-xl bg-emerald-600 px-6 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-500 cursor-pointer"
              >
                {selectedPlayStyle === 'online'
                  ? 'Enter Online Yard Lounge'
                  : 'Wash & Deal Bones'}
              </button>
            </div>
          </div>

          {/* Right Column: Editorial Verandah Visual & Yard Record */}
          <div className="lg:col-span-6 flex flex-col">
            <div className="relative flex-1 min-h-[340px] overflow-hidden rounded-2xl border border-amber-200/15 bg-[#201610]">
              <img
                src={HERO_IMAGE}
                alt="Ivory Jamaican domino tiles with brass spinners resting on a sunlit mahogany verandah table"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#130E0B] via-[#130E0B]/35 to-transparent"
              />

              {/* Bottom Crest & Personal Yard Record */}
              <div className="absolute inset-x-0 bottom-0 p-6 flex items-end justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <img
                    src={CREST_IMAGE}
                    alt="Six-Love domino crest"
                    referrerPolicy="no-referrer"
                    className="h-14 w-14 rounded-xl border border-amber-300/30 object-cover shadow-lg shrink-0"
                  />
                  <div>
                    <p className="font-display text-base font-bold text-amber-50">
                      Kingston Verandah Rules
                    </p>
                    <p className="text-xs text-amber-100/75">
                      Double-Six pose · Counter-clockwise · Lowest count wins blocks
                    </p>
                  </div>
                </div>

                <div className="hidden sm:flex items-center gap-5 text-right shrink-0">
                  <div>
                    <div className="font-mono text-lg font-bold tabular-nums text-amber-300">
                      {stats.matchesWon}
                    </div>
                    <div className="text-[11px] text-amber-100/65">Wins</div>
                  </div>
                  <div>
                    <div className="font-mono text-lg font-bold tabular-nums text-amber-300">
                      {stats.sixLoves}
                    </div>
                    <div className="text-[11px] text-amber-100/65">Six-Loves</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Full-Width Authentic Sound Acoustics Strip Below Hero */}
        <section className="mt-8 border-t border-amber-100/10 pt-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-100/15 bg-[#1B1410] text-amber-300 transition-colors hover:bg-amber-500/15 cursor-pointer shrink-0"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <div>
              <h2 className="font-display text-sm font-bold text-amber-50">
                Authentic Mahogany & Bakelite Foley Engine
              </h2>
              <p className="text-xs text-amber-100/60">
                Test live synthesized domino slams, knuckle knocks, bone washes, and the Six-Love horn.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => soundEngine.playTileSlam('slam')}
              className="rounded-lg border border-amber-300/25 bg-[#1B1410] px-3.5 py-2 text-xs font-semibold text-amber-200 transition-colors hover:bg-amber-500/20 cursor-pointer whitespace-nowrap"
            >
              Slam Bone
            </button>
            <button
              type="button"
              onClick={() => soundEngine.playTableKnock()}
              className="rounded-lg border border-amber-100/15 bg-[#1B1410] px-3.5 py-2 text-xs font-medium text-amber-100/85 transition-colors hover:bg-amber-100/10 cursor-pointer whitespace-nowrap"
            >
              Knock Table
            </button>
            <button
              type="button"
              onClick={() => soundEngine.playBoneShuffle()}
              className="rounded-lg border border-amber-100/15 bg-[#1B1410] px-3.5 py-2 text-xs font-medium text-amber-100/85 transition-colors hover:bg-amber-100/10 cursor-pointer whitespace-nowrap"
            >
              Wash Bones
            </button>
            <button
              type="button"
              onClick={() => soundEngine.playSixLoveHorn()}
              className="rounded-lg border border-amber-100/15 bg-[#1B1410] px-3.5 py-2 text-xs font-medium text-amber-100/85 transition-colors hover:bg-amber-100/10 cursor-pointer whitespace-nowrap"
            >
              Six-Love Horn
            </button>
          </div>
        </section>
      </main>
    </div>
  );
};
