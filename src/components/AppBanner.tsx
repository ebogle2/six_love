import React from 'react';
import { Settings, User } from 'lucide-react';
import type { PlayerProfile } from '../firebase';

interface AppBannerProps {
  profile: PlayerProfile;
  centerLabel?: string;
  activeSection: 'home' | 'menu' | 'online-lobby' | 'game' | 'profile' | 'settings';
  onOpenProfile: () => void;
  onOpenSettings: () => void;
  onTapBrand: () => void;
}

export const AppBanner: React.FC<AppBannerProps> = ({
  profile,
  centerLabel,
  activeSection,
  onOpenProfile,
  onOpenSettings,
  onTapBrand,
}) => {
  const initials = profile.displayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('') || 'YP';

  return (
    <header className="sticky top-0 z-40 h-14 w-full shrink-0 border-b border-amber-100/12 bg-[#17110D]/95 backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-3 px-3 sm:px-6">
        {/* Top Left: Player Profile */}
        <button
          type="button"
          onClick={onOpenProfile}
          aria-label="Open player profile"
          className={`flex min-h-[44px] items-center gap-2.5 rounded-xl px-2 py-1 text-left transition-colors cursor-pointer shrink-0 max-w-[42%] ${
            activeSection === 'profile'
              ? 'bg-amber-500/15 text-amber-200'
              : 'text-amber-50 hover:bg-amber-100/8'
          }`}
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-amber-300/35 bg-[#2A1F17] font-display text-xs font-bold text-amber-300">
            {initials || <User className="h-4 w-4" />}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-xs sm:text-sm font-semibold leading-tight max-w-[105px] sm:max-w-[160px]">
              {profile.displayName}
            </span>
            <span className="block truncate text-[10px] text-amber-100/55 leading-tight max-w-[105px] sm:max-w-[160px]">
              {profile.parish}
            </span>
          </span>
        </button>

        {/* Center: Brand / Screen Title */}
        <button
          type="button"
          onClick={onTapBrand}
          className="min-h-[44px] px-2 font-display text-base sm:text-lg font-extrabold tracking-tight text-amber-50 transition-colors hover:text-amber-300 truncate cursor-pointer"
        >
          {centerLabel || 'Six-Love'}
        </button>

        {/* Top Right: Game Settings Icon */}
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
    </header>
  );
};
