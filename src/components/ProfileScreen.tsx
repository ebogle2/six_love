import React, { useEffect, useState } from 'react';
import { ArrowLeft, Check, LogOut, Save } from 'lucide-react';
import {
  JAMAICAN_PARISHES,
  fetchRecentMatchHistory,
  type MatchHistoryItem,
  type PlayerProfile,
} from '../firebase';
import { JAMAICAN_CALLS } from '../shared/dominoTypes';
import {
  JAMAICAN_AVATAR_ICONS,
  JamaicanAvatarIcon,
  type JamaicanAvatarIconId,
} from './JamaicanAvatarIcon';

interface ProfileScreenProps {
  profile: PlayerProfile;
  onSaveProfile: (updates: {
    displayName: string;
    parish: string;
    avatarIcon: JamaicanAvatarIconId;
    favoriteCall: string;
  }) => Promise<void>;
  onSignOut: () => Promise<void>;
  onBack: () => void;
}

export const ProfileScreen: React.FC<ProfileScreenProps> = ({
  profile,
  onSaveProfile,
  onSignOut,
  onBack,
}) => {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [parish, setParish] = useState(profile.parish);
  const [avatarIcon, setAvatarIcon] = useState<JamaicanAvatarIconId>(profile.avatarIcon);
  const [favoriteCall, setFavoriteCall] = useState(profile.favoriteCall);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [history, setHistory] = useState<MatchHistoryItem[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  useEffect(() => {
    setDisplayName(profile.displayName);
    setParish(profile.parish);
    setAvatarIcon(profile.avatarIcon);
    setFavoriteCall(profile.favoriteCall);
  }, [profile.displayName, profile.parish, profile.avatarIcon, profile.favoriteCall]);

  useEffect(() => {
    if (profile.isGuest) {
      setHistory([]);
      return;
    }
    let active = true;
    setLoadingHistory(true);
    fetchRecentMatchHistory(profile.uid)
      .then((items) => {
        if (active) setHistory(items);
      })
      .catch(() => {
        if (active) setHistory([]);
      })
      .finally(() => {
        if (active) setLoadingHistory(false);
      });
    return () => {
      active = false;
    };
  }, [profile.uid, profile.isGuest, profile.matchesPlayed]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveProfile({
        displayName: displayName.trim() || 'Yard Player',
        parish,
        avatarIcon,
        favoriteCall,
      });
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 1800);
    } finally {
      setSaving(false);
    }
  };

  const winRate =
    profile.matchesPlayed > 0
      ? Math.round((profile.matchesWon / profile.matchesPlayed) * 100)
      : 0;

  const selectedIconMeta =
    JAMAICAN_AVATAR_ICONS.find((item) => item.id === avatarIcon) ??
    JAMAICAN_AVATAR_ICONS[0];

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
            <JamaicanAvatarIcon iconId={avatarIcon} size="md" />
            <div className="min-w-0">
              <h1 className="font-display text-xl sm:text-2xl font-bold text-amber-50 truncate">
                {profile.displayName}
              </h1>
              <p className="text-xs text-amber-100/60 truncate">
                {profile.parish} ·{' '}
                {profile.isGuest ? 'Guest Session' : 'Cloud Synced Yard Profile'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-red-400/25 bg-red-950/25 px-3.5 text-xs font-semibold text-red-200 transition-colors hover:bg-red-950/50 cursor-pointer whitespace-nowrap shrink-0"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign Out</span>
          </button>
        </div>

        {/* Lifetime Stats Grid */}
        <section className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div className="rounded-2xl border border-amber-100/12 bg-[#1B1410] p-4">
            <div className="text-xs text-amber-100/60">Online Wins</div>
            <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-400">
              {profile.onlineWins}
            </div>
          </div>
          <div className="rounded-2xl border border-amber-100/12 bg-[#1B1410] p-4">
            <div className="text-xs text-amber-100/60">Total Wins ({winRate}%)</div>
            <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-amber-50">
              {profile.matchesWon}
            </div>
          </div>
          <div className="rounded-2xl border border-amber-100/12 bg-[#1B1410] p-4">
            <div className="text-xs text-amber-100/60">Matches</div>
            <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-amber-100/90">
              {profile.matchesPlayed}
            </div>
          </div>
          <div className="rounded-2xl border border-amber-100/12 bg-[#1B1410] p-4">
            <div className="text-xs text-amber-100/60">Six-Loves (6–0)</div>
            <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-amber-400">
              {profile.sixLoves}
            </div>
          </div>
          <div className="col-span-2 sm:col-span-1 rounded-2xl border border-amber-100/12 bg-[#1B1410] p-4">
            <div className="text-xs text-amber-100/60">Bruk-ups</div>
            <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-amber-200">
              {profile.brukUps}
            </div>
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Edit Profile & Jamaican Icon Form */}
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-6 rounded-2xl border border-amber-100/12 bg-[#1B1410] p-5 space-y-5"
          >
            <h2 className="font-display text-base font-bold text-amber-50">
              Yard Identity
            </h2>

            {/* Jamaican Icon Customizer */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-medium text-amber-100/70">
                  Jamaican Player Icon
                </span>
                <span className="text-xs text-amber-300 font-medium">
                  {selectedIconMeta.label} · {selectedIconMeta.subtitle}
                </span>
              </div>

              <div className="grid grid-cols-4 gap-2.5">
                {JAMAICAN_AVATAR_ICONS.map((icon) => {
                  const selected = avatarIcon === icon.id;
                  return (
                    <button
                      key={icon.id}
                      type="button"
                      onClick={() => setAvatarIcon(icon.id)}
                      aria-pressed={selected}
                      className={`flex flex-col items-center justify-center gap-1.5 rounded-xl border p-2.5 text-center transition-colors cursor-pointer min-h-[76px] ${
                        selected
                          ? 'border-amber-400 bg-amber-500/15 text-amber-100'
                          : 'border-amber-100/10 bg-[#130E0B] text-amber-100/70 hover:border-amber-100/25 hover:text-amber-50'
                      }`}
                    >
                      <JamaicanAvatarIcon iconId={icon.id} size="sm" />
                      <span className="text-[10px] font-semibold leading-tight line-clamp-1">
                        {icon.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label
                htmlFor="profile-name"
                className="block text-xs font-medium text-amber-100/70 mb-1.5"
              >
                Display Name
              </label>
              <input
                id="profile-name"
                type="text"
                maxLength={24}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-amber-100/15 bg-[#130E0B] px-3.5 py-2 text-sm text-amber-50 focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="profile-parish"
                className="block text-xs font-medium text-amber-100/70 mb-1.5"
              >
                Home Parish
              </label>
              <select
                id="profile-parish"
                value={parish}
                onChange={(e) => setParish(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-amber-100/15 bg-[#130E0B] px-3.5 py-2 text-sm text-amber-50 focus:border-amber-400 focus:outline-none"
              >
                {JAMAICAN_PARISHES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="profile-call"
                className="block text-xs font-medium text-amber-100/70 mb-1.5"
              >
                Signature Table Call
              </label>
              <select
                id="profile-call"
                value={favoriteCall}
                onChange={(e) => setFavoriteCall(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-amber-100/15 bg-[#130E0B] px-3.5 py-2 text-sm text-amber-50 focus:border-amber-400 focus:outline-none"
              >
                {JAMAICAN_CALLS.map((c) => (
                  <option key={c.id} value={c.label}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-[#18100A] transition-colors hover:bg-amber-400 disabled:opacity-60 cursor-pointer"
            >
              {savedNotice ? <Check className="h-4 w-4" /> : <Save className="h-4 w-4" />}
              <span>
                {saving ? 'Saving...' : savedNotice ? 'Profile Saved' : 'Save Changes'}
              </span>
            </button>
          </form>

          {/* Recent Match History */}
          <section className="lg:col-span-6 rounded-2xl border border-amber-100/12 bg-[#1B1410] p-5 space-y-3.5">
            <h2 className="font-display text-base font-bold text-amber-50">
              Recent Matches
            </h2>

            {profile.isGuest ? (
              <p className="text-xs leading-relaxed text-amber-100/65">
                Sign in with Google on the Login screen to sync your full match log and online
                wins to the leaderboard across devices.
              </p>
            ) : loadingHistory ? (
              <p className="text-xs text-amber-100/60">Loading match history...</p>
            ) : history.length === 0 ? (
              <p className="text-xs text-amber-100/60">
                No completed matches recorded yet. Deal a game to start building your yard
                record.
              </p>
            ) : (
              <div className="divide-y divide-amber-100/8">
                {history.map((item) => {
                  const ruleLabel =
                    item.ruleMode === 'partner'
                      ? 'Partner 2v2'
                      : item.ruleMode === 'brukup'
                      ? 'Bruk-up'
                      : 'Cut-Throat';
                  const modeLabel =
                    item.playStyle === 'online'
                      ? 'Online'
                      : item.playStyle === 'local-pass'
                      ? 'Pass & Play'
                      : 'Solo AI';
                  const outcomeLabel =
                    item.outcome === 'brukup'
                      ? 'Bruk-up'
                      : item.outcome === 'win'
                      ? item.isSixLove
                        ? 'Win · Six-Love'
                        : 'Win'
                      : 'Loss';
                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 py-3 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-amber-50">
                          {ruleLabel} · First to {item.targetScore}
                        </div>
                        <div className="text-amber-100/55">
                          {modeLabel} · {new Date(item.playedAtMs).toLocaleDateString()}
                        </div>
                      </div>
                      <span
                        className={`font-semibold whitespace-nowrap ${
                          item.outcome === 'win'
                            ? 'text-emerald-400'
                            : item.outcome === 'brukup'
                            ? 'text-amber-300'
                            : 'text-amber-100/55'
                        }`}
                      >
                        {outcomeLabel}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  );
};
