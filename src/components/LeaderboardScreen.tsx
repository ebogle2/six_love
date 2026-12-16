import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, RefreshCw, Trophy } from 'lucide-react';
import {
  fetchOnlineLeaderboard,
  type LeaderboardEntry,
  type PlayerProfile,
} from '../firebase';
import { JamaicanAvatarIcon } from './JamaicanAvatarIcon';

interface LeaderboardScreenProps {
  profile: PlayerProfile;
  onGoOnline: () => void;
  onBack: () => void;
}

export const LeaderboardScreen: React.FC<LeaderboardScreenProps> = ({
  profile,
  onGoOnline,
  onBack,
}) => {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadStandings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchOnlineLeaderboard(50);
      setEntries(data);
    } catch {
      setError('Unable to load online standings right now. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStandings();
  }, [loadStandings]);

  const myIndex = !profile.isGuest
    ? entries.findIndex((item) => item.uid === profile.uid)
    : -1;
  const myEntry = myIndex >= 0 ? entries[myIndex] : null;
  const topThree = entries.slice(0, 3);

  return (
    <main className="flex-1 w-full overflow-y-auto bg-[#130E0B] text-amber-50">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 py-5 sm:py-8 space-y-6">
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
            <div className="min-w-0">
              <h1 className="font-display text-xl sm:text-2xl font-bold text-amber-50 truncate">
                Online Leaderboard
              </h1>
              <p className="text-xs text-amber-100/60 truncate">
                Top Yard Players Ranked by Online Wins
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void loadStandings()}
            disabled={loading}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-amber-100/12 bg-[#1B1410] px-3.5 text-xs font-semibold text-amber-200 transition-colors hover:bg-amber-100/10 disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        {/* Player Standing Summary */}
        <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-amber-100/12 bg-[#1B1410] p-4 sm:p-5">
          <div className="flex items-center gap-3.5 min-w-0">
            <JamaicanAvatarIcon iconId={profile.avatarIcon} size="md" />
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-amber-100/60">
                <span>Your Standing</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums text-amber-300 font-semibold">
                  {profile.isGuest
                    ? 'Guest'
                    : myIndex >= 0
                    ? `Rank #${myIndex + 1}`
                    : 'Unranked'}
                </span>
              </div>
              <div className="mt-0.5 font-display text-base font-bold text-amber-50 truncate">
                {profile.displayName}
              </div>
              <div className="text-xs text-amber-100/60">
                <span className="font-mono tabular-nums font-semibold text-emerald-400">
                  {myEntry ? myEntry.onlineWins : profile.onlineWins}
                </span>{' '}
                online wins · {profile.parish}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onGoOnline}
            className="min-h-[44px] rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white transition-colors hover:bg-emerald-500 cursor-pointer whitespace-nowrap shrink-0"
          >
            Play Online
          </button>
        </section>

        {error && (
          <div
            role="alert"
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-red-500/35 bg-red-950/35 px-4 py-3 text-sm text-red-200"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={() => void loadStandings()}
              className="min-h-[40px] rounded-lg border border-red-300/30 px-3 text-xs font-semibold text-red-100 hover:bg-red-900/40 cursor-pointer whitespace-nowrap shrink-0"
            >
              Retry
            </button>
          </div>
        )}

        {/* Standings Content */}
        {loading ? (
          <div className="rounded-2xl border border-amber-100/12 bg-[#1B1410] p-8 text-center text-sm text-amber-100/60">
            Loading online standings...
          </div>
        ) : entries.length === 0 ? (
          <div className="rounded-2xl border border-amber-100/12 bg-[#1B1410] p-8 text-center space-y-3">
            <Trophy className="mx-auto h-9 w-9 text-amber-400/80" />
            <h2 className="font-display text-lg font-bold text-amber-50">
              No Online Wins Recorded Yet
            </h2>
            <p className="mx-auto max-w-sm text-xs leading-relaxed text-amber-100/65">
              Host or join a live table in the Online Yard Lounge and win your first match to
              claim the #1 spot on the Six-Love leaderboard.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={onGoOnline}
                className="min-h-[44px] rounded-xl bg-amber-500 px-6 py-2.5 text-xs font-bold text-[#18100A] transition-colors hover:bg-amber-400 cursor-pointer"
              >
                Enter Online Yard Lounge
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Top 3 Podium Spotlight */}
            <section className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              {topThree.map((player, index) => {
                const rank = index + 1;
                const isMe = !profile.isGuest && player.uid === profile.uid;
                const rankAccent =
                  rank === 1
                    ? 'border-amber-400/50 text-amber-300'
                    : rank === 2
                    ? 'border-amber-100/25 text-amber-100/85'
                    : 'border-amber-700/45 text-amber-200/80';

                return (
                  <div
                    key={player.uid}
                    className={`rounded-2xl border bg-[#1B1410] p-4 flex sm:flex-col items-center sm:text-center justify-between sm:justify-center gap-3 ${rankAccent}`}
                  >
                    <div className="flex sm:flex-col items-center gap-3 min-w-0">
                      <span className="font-mono text-xs font-bold tabular-nums">
                        #{rank}
                      </span>
                      <JamaicanAvatarIcon iconId={player.avatarIcon} size="md" />
                      <div className="min-w-0">
                        <div className="font-display text-sm font-bold text-amber-50 truncate max-w-[160px]">
                          {player.displayName}
                          {isMe ? ' (You)' : ''}
                        </div>
                        <div className="text-[11px] text-amber-100/55 truncate">
                          {player.parish}
                        </div>
                      </div>
                    </div>

                    <div className="text-right sm:text-center shrink-0">
                      <div className="font-mono text-2xl font-bold tabular-nums text-emerald-400">
                        {player.onlineWins}
                      </div>
                      <div className="text-[11px] text-amber-100/55">
                        {player.onlineWins === 1 ? 'online win' : 'online wins'}
                      </div>
                    </div>
                  </div>
                );
              })}
            </section>

            {/* Complete Ranked Table */}
            <section className="rounded-2xl border border-amber-100/12 bg-[#1B1410] overflow-hidden">
              <div className="flex items-center justify-between border-b border-amber-100/10 px-4 sm:px-5 py-3 text-xs font-semibold text-amber-100/60">
                <span>Player</span>
                <span>Online Wins</span>
              </div>

              <div className="divide-y divide-amber-100/8">
                {entries.map((entry, idx) => {
                  const rank = idx + 1;
                  const isMe = !profile.isGuest && entry.uid === profile.uid;
                  const winRate =
                    entry.onlineMatches > 0
                      ? Math.round((entry.onlineWins / entry.onlineMatches) * 100)
                      : 0;

                  return (
                    <div
                      key={entry.uid}
                      className={`flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 ${
                        isMe ? 'bg-amber-500/10' : ''
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-7 font-mono text-xs font-bold tabular-nums shrink-0 ${
                            rank === 1
                              ? 'text-amber-300'
                              : rank <= 3
                              ? 'text-amber-100/90'
                              : 'text-amber-100/50'
                          }`}
                        >
                          #{rank}
                        </span>
                        <JamaicanAvatarIcon iconId={entry.avatarIcon} size="sm" />
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-amber-50 truncate">
                            {entry.displayName}
                            {isMe && (
                              <span className="ml-1.5 text-xs font-medium text-amber-300">
                                · You
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-amber-100/55 truncate">
                            {entry.parish} ·{' '}
                            <span className="font-mono tabular-nums">{winRate}%</span> win rate
                            {entry.onlineSixLoves > 0 && (
                              <>
                                {' '}
                                ·{' '}
                                <span className="font-mono tabular-nums text-amber-300/90">
                                  {entry.onlineSixLoves}
                                </span>{' '}
                                Six-Love
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="font-mono text-base sm:text-lg font-bold tabular-nums text-emerald-400">
                          {entry.onlineWins}
                        </div>
                        <div className="font-mono text-[10px] tabular-nums text-amber-100/50">
                          {entry.onlineMatches} played
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        )}
      </div>
    </main>
  );
};
