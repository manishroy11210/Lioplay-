interface SilverFamilyCoinIconProps {
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<SilverFamilyCoinIconProps['size']>, string> = {
  xs: 'w-3.5 h-3.5',
  sm: 'w-4.5 h-4.5',
  md: 'w-6 h-6',
  lg: 'w-8 h-8',
  xl: 'w-12 h-12',
};

/**
 * Silver Family Lio Coin icon — earned via Family Tasks & Gacha,
 * spent in the Family Shop for Barrier shields, Stealing Attempts, chests & cosmetics.
 */
export function SilverFamilyCoinIcon({
  size = 'sm',
  className = '',
}: SilverFamilyCoinIconProps) {
  return (
    <span
      className={`relative inline-flex items-center justify-center rounded-full shrink-0 ${SIZE_CLASSES[size]} ${className}`}
      aria-label="Family Lio Coin"
      title="Family Lio Coin"
    >
      <svg viewBox="0 0 40 40" className="w-full h-full drop-shadow-sm" fill="none">
        <defs>
          <linearGradient id="sfcOuter" x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F8FAFC" />
            <stop offset="42%" stopColor="#CBD5E1" />
            <stop offset="78%" stopColor="#94A3B8" />
            <stop offset="100%" stopColor="#64748B" />
          </linearGradient>
          <radialGradient id="sfcInner" cx="35%" cy="28%" r="72%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="45%" stopColor="#E2E8F0" />
            <stop offset="85%" stopColor="#94A3B8" />
            <stop offset="100%" stopColor="#64748B" />
          </radialGradient>
        </defs>
        <circle cx="20" cy="20" r="19" fill="url(#sfcOuter)" stroke="#64748B" strokeWidth="1.2" />
        <circle cx="20" cy="20" r="14.5" fill="url(#sfcInner)" stroke="#FFFFFF" strokeOpacity="0.85" strokeWidth="1" />
        {/* Faceted Lio star crest */}
        <path
          d="M20 9.5L22.9 15.8L29.8 16.5L24.6 21.1L26.1 27.9L20 24.4L13.9 27.9L15.4 21.1L10.2 16.5L17.1 15.8L20 9.5Z"
          fill="#FFFFFF"
          fillOpacity="0.92"
          stroke="#64748B"
          strokeWidth="0.9"
          strokeLinejoin="round"
        />
        <circle cx="20" cy="19.5" r="2.2" fill="#94A3B8" fillOpacity="0.65" />
      </svg>
    </span>
  );
}
