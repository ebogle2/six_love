import React from 'react';

export const JAMAICAN_AVATAR_ICON_IDS = [
  'double-six',
  'doctor-bird',
  'lion',
  'palm-sun',
  'ackee',
  'jamaica-flag',
  'sound-system',
  'blue-mountain',
] as const;

export type JamaicanAvatarIconId = (typeof JAMAICAN_AVATAR_ICON_IDS)[number];

export interface JamaicanAvatarMeta {
  id: JamaicanAvatarIconId;
  label: string;
  subtitle: string;
  bgClass: string;
  ringClass: string;
}

export const JAMAICAN_AVATAR_ICONS: readonly JamaicanAvatarMeta[] = [
  {
    id: 'double-six',
    label: 'Double-Six',
    subtitle: 'Boss Bone',
    bgClass: 'bg-[#2B1F16]',
    ringClass: 'border-amber-400/50',
  },
  {
    id: 'doctor-bird',
    label: 'Doctor Bird',
    subtitle: 'National Bird',
    bgClass: 'bg-[#0F2A1E]',
    ringClass: 'border-emerald-400/50',
  },
  {
    id: 'lion',
    label: 'Yard Lion',
    subtitle: 'Crowned King',
    bgClass: 'bg-[#2E1E10]',
    ringClass: 'border-amber-400/60',
  },
  {
    id: 'palm-sun',
    label: 'Island Sun',
    subtitle: 'Coastal Breeze',
    bgClass: 'bg-[#172822]',
    ringClass: 'border-amber-300/50',
  },
  {
    id: 'ackee',
    label: 'Ackee Pod',
    subtitle: 'Yard Classic',
    bgClass: 'bg-[#2D1512]',
    ringClass: 'border-red-400/45',
  },
  {
    id: 'jamaica-flag',
    label: 'Black, Green & Gold',
    subtitle: 'Island Crest',
    bgClass: 'bg-[#121914]',
    ringClass: 'border-amber-400/55',
  },
  {
    id: 'sound-system',
    label: 'Sound System',
    subtitle: 'Kingston Bass',
    bgClass: 'bg-[#1F1815]',
    ringClass: 'border-amber-300/45',
  },
  {
    id: 'blue-mountain',
    label: 'Blue Mountain',
    subtitle: 'High Peak',
    bgClass: 'bg-[#122229]',
    ringClass: 'border-emerald-300/45',
  },
] as const;

export function isValidJamaicanAvatarIcon(value: unknown): value is JamaicanAvatarIconId {
  return (
    typeof value === 'string' &&
    (JAMAICAN_AVATAR_ICON_IDS as readonly string[]).includes(value)
  );
}

export function normalizeAvatarIcon(value: unknown): JamaicanAvatarIconId {
  return isValidJamaicanAvatarIcon(value) ? value : 'double-six';
}

interface JamaicanAvatarIconProps {
  iconId?: string | null;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', { box: string; svg: string }> = {
  sm: { box: 'h-9 w-9', svg: 'h-6 w-6' },
  md: { box: 'h-11 w-11', svg: 'h-7 w-7' },
  lg: { box: 'h-14 w-14', svg: 'h-9 w-9' },
};

function renderIconArtwork(id: JamaicanAvatarIconId, svgClass: string) {
  switch (id) {
    case 'double-six':
      return (
        <svg viewBox="0 0 36 36" className={svgClass} aria-hidden="true">
          <rect
            x="9"
            y="3.5"
            width="18"
            height="29"
            rx="3.5"
            fill="#F7EBD5"
            stroke="#D49B35"
            strokeWidth="1.5"
          />
          <line x1="11.5" y1="18" x2="24.5" y2="18" stroke="#9B6B24" strokeWidth="1.4" />
          <circle cx="18" cy="18" r="1.4" fill="#E6AE3A" />
          {/* Top 6 pips */}
          <circle cx="14" cy="8" r="1.35" fill="#18100A" />
          <circle cx="14" cy="11.3" r="1.35" fill="#18100A" />
          <circle cx="14" cy="14.6" r="1.35" fill="#18100A" />
          <circle cx="22" cy="8" r="1.35" fill="#18100A" />
          <circle cx="22" cy="11.3" r="1.35" fill="#18100A" />
          <circle cx="22" cy="14.6" r="1.35" fill="#18100A" />
          {/* Bottom 6 pips */}
          <circle cx="14" cy="21.4" r="1.35" fill="#18100A" />
          <circle cx="14" cy="24.7" r="1.35" fill="#18100A" />
          <circle cx="14" cy="28" r="1.35" fill="#18100A" />
          <circle cx="22" cy="21.4" r="1.35" fill="#18100A" />
          <circle cx="22" cy="24.7" r="1.35" fill="#18100A" />
          <circle cx="22" cy="28" r="1.35" fill="#18100A" />
        </svg>
      );

    case 'doctor-bird':
      return (
        <svg viewBox="0 0 36 36" className={svgClass} aria-hidden="true">
          {/* Streamer tails */}
          <path
            d="M17 22 C13 26, 9 29, 6 31 M19 22 C17 27, 16 30, 14 32"
            stroke="#0D1712"
            strokeWidth="2.2"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M17 22 C13 26, 9 29, 6 31"
            stroke="#34D399"
            strokeWidth="0.9"
            strokeLinecap="round"
            fill="none"
          />
          {/* Wing */}
          <path d="M16 15 C11 8, 6 7, 5 11 C8 13, 12 16, 15 18 Z" fill="#10B981" />
          <path d="M17 15 C14 9, 10 6, 9 9 C11 12, 14 15, 16 17 Z" fill="#059669" />
          {/* Body */}
          <path
            d="M14 21 C16 16, 20 13, 25 13 C26 16, 23 21, 18 23 Z"
            fill="#22C55E"
            stroke="#FBBF24"
            strokeWidth="0.9"
          />
          {/* Head & Red Beak */}
          <circle cx="24.5" cy="13.5" r="3" fill="#111827" />
          <circle cx="25.2" cy="13" r="0.85" fill="#FDE68A" />
          <path d="M27 13.5 L33 14.3 L26.8 15.2 Z" fill="#EF4444" />
        </svg>
      );

    case 'lion':
      return (
        <svg viewBox="0 0 36 36" className={svgClass} aria-hidden="true">
          {/* Crown */}
          <path
            d="M12 11 L13.5 6.5 L18 9.2 L22.5 6.5 L24 11 Z"
            fill="#FBBF24"
            stroke="#92400E"
            strokeWidth="0.8"
          />
          {/* Mane */}
          <path
            d="M18 10 C24 10, 29 14, 29 20 C29 26, 24.5 31, 18 31 C11.5 31, 7 26, 7 20 C7 14, 12 10, 18 10 Z"
            fill="#B45309"
          />
          {/* Inner Mane Highlights */}
          <circle cx="18" cy="20.5" r="8.2" fill="#D97706" />
          {/* Face */}
          <ellipse cx="18" cy="21" rx="6.2" ry="6.4" fill="#F59E0B" />
          {/* Ears */}
          <circle cx="12.5" cy="15.5" r="2" fill="#F59E0B" />
          <circle cx="23.5" cy="15.5" r="2" fill="#F59E0B" />
          {/* Eyes */}
          <circle cx="15.6" cy="19.5" r="1.1" fill="#18100A" />
          <circle cx="20.4" cy="19.5" r="1.1" fill="#18100A" />
          {/* Nose & Mouth */}
          <path d="M16.5 22.3 L19.5 22.3 L18 24 Z" fill="#451A03" />
          <path
            d="M16 25.3 Q18 26.8 20 25.3"
            stroke="#451A03"
            strokeWidth="1.2"
            strokeLinecap="round"
            fill="none"
          />
        </svg>
      );

    case 'palm-sun':
      return (
        <svg viewBox="0 0 36 36" className={svgClass} aria-hidden="true">
          {/* Caribbean Sun */}
          <circle cx="23" cy="12" r="6" fill="#FBBF24" />
          {/* Sea Horizon */}
          <path d="M5 27 Q18 24 31 27 L31 31 L5 31 Z" fill="#0D9488" />
          {/* Sand */}
          <path d="M5 29 Q14 26.5 23 30 L5 31 Z" fill="#D97706" />
          {/* Palm Trunk */}
          <path
            d="M12.5 28.5 Q14.5 21 17 15"
            stroke="#92400E"
            strokeWidth="2.8"
            strokeLinecap="round"
            fill="none"
          />
          {/* Palm Fronds */}
          <path
            d="M17 15 C12 12, 8 13, 6 16 M17 15 C14 9, 10 8, 8 10 M17 15 C21 11, 25 12, 27 15 M17 15 C20 15, 23 17, 24 20"
            stroke="#22C55E"
            strokeWidth="2.3"
            strokeLinecap="round"
            fill="none"
          />
        </svg>
      );

    case 'ackee':
      return (
        <svg viewBox="0 0 36 36" className={svgClass} aria-hidden="true">
          {/* Stem */}
          <path d="M18 5 L18 9" stroke="#16A34A" strokeWidth="2.2" strokeLinecap="round" />
          {/* Outer Red Pod */}
          <path
            d="M18 8 C11 10, 7 18, 9 25 C11 29, 14 31, 18 30 C22 31, 25 29, 27 25 C29 18, 25 10, 18 8 Z"
            fill="#DC2626"
            stroke="#F59E0B"
            strokeWidth="1"
          />
          {/* Creamy Yellow Arils */}
          <ellipse cx="14.2" cy="21" rx="3.4" ry="5" fill="#FDE047" />
          <ellipse cx="21.8" cy="21" rx="3.4" ry="5" fill="#FDE047" />
          <ellipse cx="18" cy="18.5" rx="3" ry="4.5" fill="#FEF08A" />
          {/* Glossy Black Seeds */}
          <circle cx="14.2" cy="24.5" r="2.1" fill="#111827" />
          <circle cx="21.8" cy="24.5" r="2.1" fill="#111827" />
          <circle cx="13.6" cy="23.8" r="0.6" fill="#F9FAFB" />
          <circle cx="21.2" cy="23.8" r="0.6" fill="#F9FAFB" />
        </svg>
      );

    case 'jamaica-flag':
      return (
        <svg viewBox="0 0 36 36" className={svgClass} aria-hidden="true">
          <defs>
            <clipPath id="ja-shield-clip">
              <path d="M18 4 L30 8.5 V18.5 C30 25.5 24.5 30 18 32 C11.5 30 6 25.5 6 18.5 V8.5 Z" />
            </clipPath>
          </defs>
          <g clipPath="url(#ja-shield-clip)">
            {/* Top & Bottom Green Triangles */}
            <rect x="4" y="4" width="28" height="28" fill="#15803D" />
            {/* Left & Right Black Triangles */}
            <polygon points="4,6 17,18 4,30" fill="#111111" />
            <polygon points="32,6 19,18 32,30" fill="#111111" />
            {/* Gold Diagonal Cross */}
            <line x1="4" y1="6" x2="32" y2="30" stroke="#FACC15" strokeWidth="4.2" />
            <line x1="32" y1="6" x2="4" y2="30" stroke="#FACC15" strokeWidth="4.2" />
          </g>
          <path
            d="M18 4 L30 8.5 V18.5 C30 25.5 24.5 30 18 32 C11.5 30 6 25.5 6 18.5 V8.5 Z"
            fill="none"
            stroke="#FBBF24"
            strokeWidth="1.4"
          />
        </svg>
      );

    case 'sound-system':
      return (
        <svg viewBox="0 0 36 36" className={svgClass} aria-hidden="true">
          {/* Wooden Speaker Box */}
          <rect
            x="8"
            y="5"
            width="20"
            height="26"
            rx="3"
            fill="#451A03"
            stroke="#F59E0B"
            strokeWidth="1.4"
          />
          {/* Top Tweeter */}
          <circle cx="18" cy="11.5" r="3.4" fill="#18100A" stroke="#D97706" strokeWidth="1" />
          <circle cx="18" cy="11.5" r="1.2" fill="#FBBF24" />
          {/* Main Bass Woofer */}
          <circle cx="18" cy="22.5" r="6.2" fill="#18100A" stroke="#22C55E" strokeWidth="1.4" />
          <circle cx="18" cy="22.5" r="3.2" fill="#292524" stroke="#F59E0B" strokeWidth="0.9" />
          <circle cx="18" cy="22.5" r="1.3" fill="#FBBF24" />
        </svg>
      );

    case 'blue-mountain':
      return (
        <svg viewBox="0 0 36 36" className={svgClass} aria-hidden="true">
          {/* Golden Sunrise */}
          <circle cx="25" cy="11" r="4.2" fill="#FBBF24" />
          {/* Distant Blue Peak */}
          <polygon points="4,28 15,11 26,28" fill="#1E40AF" />
          {/* Foreground Green Ridge */}
          <polygon points="12,28 23,14 33,28" fill="#15803D" />
          {/* Mist Line */}
          <path d="M5 27.5 H31" stroke="#93C5FD" strokeWidth="1.5" strokeLinecap="round" />
          {/* Peak Highlight */}
          <polygon points="15,11 12.2,15.5 15,14.5 17.8,15.5" fill="#93C5FD" />
        </svg>
      );
  }
}

export const JamaicanAvatarIcon: React.FC<JamaicanAvatarIconProps> = ({
  iconId,
  size = 'sm',
  className = '',
}) => {
  const normalized = normalizeAvatarIcon(iconId);
  const meta =
    JAMAICAN_AVATAR_ICONS.find((item) => item.id === normalized) ?? JAMAICAN_AVATAR_ICONS[0];
  const dims = SIZE_CLASSES[size];

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full border ${meta.bgClass} ${meta.ringClass} ${dims.box} ${className}`}
      title={meta.label}
    >
      {renderIconArtwork(normalized, dims.svg)}
    </span>
  );
};
