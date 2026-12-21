interface FamilyTagBadgeProps {
  tag?: string;
  size?: 'xs' | 'sm' | 'md';
  glow?: boolean;
  onClick?: () => void;
  className?: string;
}

const SIZE_CONFIG = {
  xs: {
    pillHeight: 'h-[18px]',
    shieldClass: 'w-[22px] h-[20px] -mr-2.5',
    pillPadding: 'pl-3.5 pr-2',
    textClass: 'text-[9px] tracking-[0.06em]',
  },
  sm: {
    pillHeight: 'h-[21px]',
    shieldClass: 'w-[26px] h-[24px] -mr-3',
    pillPadding: 'pl-4 pr-2.5',
    textClass: 'text-[10px] tracking-[0.08em]',
  },
  md: {
    pillHeight: 'h-[24px]',
    shieldClass: 'w-[30px] h-[27px] -mr-3.5',
    pillPadding: 'pl-4.5 pr-3',
    textClass: 'text-[11px] tracking-[0.09em]',
  },
} as const;

export function FamilyTagBadge({
  tag = 'LIO',
  size = 'sm',
  glow = true,
  onClick,
  className = '',
}: FamilyTagBadgeProps) {
  const cleanTag = (tag || 'FAM').trim().toUpperCase().slice(0, 8);
  const cfg = SIZE_CONFIG[size];

  const inner = (
    <span
      className={`inline-flex items-center select-none shrink-0 ${
        glow ? 'animate-family-tag-glow' : ''
      } ${className}`}
    >
      {/* Metallic Silver Winged Shield Crest (matching reference Family Sign) */}
      <svg
        viewBox="0 0 38 32"
        className={`${cfg.shieldClass} relative z-10 shrink-0 drop-shadow-[0_1px_2px_rgba(15,23,42,0.55)]`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="famWingGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="45%" stopColor="#D1D8E2" />
            <stop offset="100%" stopColor="#647080" />
          </linearGradient>
          <linearGradient id="famShieldGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#F8FAFC" />
            <stop offset="50%" stopColor="#A8B3C2" />
            <stop offset="100%" stopColor="#4B5565" />
          </linearGradient>
          <linearGradient id="famCoreGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#4B5563" />
            <stop offset="100%" stopColor="#1F2937" />
          </linearGradient>
        </defs>

        {/* Top Crown Gem / Spike */}
        <path
          d="M19 1.5 L21.5 5.2 L19 6.6 L16.5 5.2 Z"
          fill="#F8FAFC"
          stroke="#64748B"
          strokeWidth="0.6"
        />

        {/* Left Flared Silver Wing */}
        <path
          d="M12.5 8.5 L2 6.8 L4.4 10.5 L2.8 11.4 L6.5 14.3 L4.8 15.2 L11.5 18.2 Z"
          fill="url(#famWingGrad)"
          stroke="#475569"
          strokeWidth="0.7"
          strokeLinejoin="round"
        />

        {/* Right Flared Silver Wing */}
        <path
          d="M25.5 8.5 L36 6.8 L33.6 10.5 L35.2 11.4 L31.5 14.3 L33.2 15.2 L26.5 18.2 Z"
          fill="url(#famWingGrad)"
          stroke="#475569"
          strokeWidth="0.7"
          strokeLinejoin="round"
        />

        {/* Center Metallic Shield Frame */}
        <path
          d="M19 4.8 L27.2 7.6 L25.4 20.2 L19 28.8 L12.6 20.2 L10.8 7.6 Z"
          fill="url(#famShieldGrad)"
          stroke="#F8FAFC"
          strokeWidth="0.9"
          strokeLinejoin="round"
        />

        {/* Dark Charcoal Inner Shield */}
        <path
          d="M19 7.2 L24.8 9.2 L23.5 19.2 L19 25.5 L14.5 19.2 L13.2 9.2 Z"
          fill="url(#famCoreGrad)"
          stroke="#94A3B8"
          strokeWidth="0.5"
        />

        {/* Bold Silver Chevron / Crest Mark */}
        <path
          d="M14.8 11.2 L17.1 11.2 L19 15.2 L20.9 11.2 L23.2 11.2 L22.2 20.2 L20.4 22 L20.7 15.8 L19 19 L17.3 15.8 L17.6 22 L15.8 20.2 Z"
          fill="#F8FAFC"
        />
      </svg>

      {/* Horizontal Metallic Slate-Silver Pill with Diagonal Glow Sweep */}
      <span
        className={`relative overflow-hidden inline-flex items-center justify-center ${cfg.pillHeight} ${cfg.pillPadding} rounded-r-full rounded-l-md bg-gradient-to-b from-[#9CA6B5] via-[#6E7887] to-[#4A5362] border border-[#E2E8F0]/85 shadow-[inset_0_1px_1px_rgba(255,255,255,0.65),0_1px_3px_rgba(15,23,42,0.4)] family-tag-shimmer`}
      >
        <span
          className={`relative z-10 font-black uppercase text-white leading-none drop-shadow-[0_1px_1px_rgba(0,0,0,0.55)] ${cfg.textClass}`}
        >
          {cleanTag}
        </span>
      </span>
    </span>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="inline-flex items-center cursor-pointer active:scale-95 transition-transform"
        aria-label={`Family tag ${cleanTag}`}
      >
        {inner}
      </button>
    );
  }

  return inner;
}
