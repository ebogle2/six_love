import React from 'react';
import { Settings, Trophy } from 'lucide-react';
import type { PlayerProfile } from '../firebase';
import { JamaicanAvatarIcon } from './JamaicanAvatarIcon';

interface AppBannerProps {
  profile: PlayerProfile;
  activeSection:
    | 'home'
    | 'menu'
    | 'online-lobby'
    | 'game'
    | 'profile'
    | 'leaderboard'
    | 'settings';
  onOpenProfile: () => void;
  onOpenLeaderboard: () => void;
  onOpenSettings: () => void;
  onTapBrand: () => void;
}

export const AppBanner: React.FC<AppBannerProps> = ({
  profile,
  activeSection,
  onOpenProfile,
  onOpenLeaderboard,
  onOpenSettings,
  onTapBrand,
}) => {
  return (
    <header className="sticky top-0 z-40 h-14 w-full shrink-0 border-b border-amber-100/12 bg-[#17110D]/95 backdrop-blur-md">
      <div className="mx-auto grid h-full max-w-7xl grid-cols-[1fr_auto_1fr] items-center px-3 sm:px-6">
        {/* Top Left: Player Icon Only */}
        <div className="flex items-center justify-start">
          <button
            type="button"
            onClick={onOpenProfile}
            aria-label="Open player profile"
            className={`flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl transition-colors cursor-pointer shrink-0 ${
              activeSection === 'profile'
                ? 'bg-amber-500/20 ring-1 ring-amber-400/50'
                : 'hover:bg-amber-100/8'
            }`}
          >
            <JamaicanAvatarIcon iconId={profile.avatarIcon} size="sm" />
          </button>
        </div>

        {/* Dead Center: Six-Love Brand Name */}
        <button
          type="button"
          onClick={onTapBrand}
          className="justify-self-center min-h-[44px] px-2 font-display text-lg sm:text-xl font-extrabold tracking-tight text-amber-50 transition-colors hover:text-amber-300 whitespace-nowrap shrink-0 cursor-pointer"
        >
          Six-Love
        </button>

        {/* Top Right: Leaderboard + Game Settings Icons */}
        <div className="flex items-center justify-end gap-1">
          <button
            type="button"
            onClick={onOpenLeaderboard}
            aria-label="Open online wins leaderboard"
            className={`flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl transition-colors cursor-pointer shrink-0 ${
              activeSection === 'leaderboard'
                ? 'bg-amber-500/20 text-amber-300'
                : 'text-amber-100/80 hover:bg-amber-100/8 hover:text-amber-50'
            }`}
          >
            <Trophy className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Open game settings"
            className={`flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl transition-colors cursor-pointer shrink-0 ${
              activeSection === 'settings'
                ? 'bg-amber-500/20 text-amber-300'
                : 'text-amber-100/80 hover:bg-amber-100/8 hover:text-amber-50'
            }`}
          >
            <Settings className="h-5 w-5" />
          </button>
        </div>
      </div>
    </header>
  );
};
