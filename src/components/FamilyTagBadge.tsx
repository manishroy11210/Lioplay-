import { useId } from 'react';

export type FamilyBadgeTier = 'brown' | 'blue' | 'red' | 'gold' | 'mythic';

export interface FamilyTagBadgeProps {
  tag?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  tier?: FamilyBadgeTier | string;
  color?: FamilyBadgeTier | string;
  level?: number;
  weeklyTag?: string;
  glow?: boolean;
  onClick?: () => void;
  className?: string;
}

const SIZE_CONFIG = {
  xs: {
    pillHeight: 'h-[18px]',
    shieldClass: 'w-[23px] h-[22px] -mr-2.5',
    pillPadding: 'pl-3.5 pr-2',
    textClass: 'text-[9px] font-extrabold tracking-[0.05em]',
  },
  sm: {
    pillHeight: 'h-[21px]',
    shieldClass: 'w-[27px] h-[26px] -mr-3',
    pillPadding: 'pl-4 pr-2.5',
    textClass: 'text-[10.5px] font-extrabold tracking-[0.06em]',
  },
  md: {
    pillHeight: 'h-[26px]',
    shieldClass: 'w-[32px] h-[31px] -mr-3.5',
    pillPadding: 'pl-4.5 pr-3',
    textClass: 'text-[12.5px] font-extrabold tracking-[0.07em]',
  },
  lg: {
    pillHeight: 'h-[32px]',
    shieldClass: 'w-[40px] h-[39px] -mr-4.5',
    pillPadding: 'pl-5.5 pr-3.5',
    textClass: 'text-[15px] font-extrabold tracking-[0.08em]',
  },
} as const;

export function resolveFamilyBadgeTier(params: {
  tier?: string;
  color?: string;
  level?: number;
  weeklyTag?: string;
  tag?: string;
}): FamilyBadgeTier {
  const explicit = (params.color || params.tier || '').toLowerCase();
  if (explicit === 'brown' || explicit === 'bronze' || explicit === 'starter' || explicit === 'rising') return 'brown';
  if (explicit === 'blue' || explicit === 'silver' || explicit === 'active') return 'blue';
  if (explicit === 'red' || explicit === 'res' || explicit === 'ruby' || explicit === 'elite') return 'red';
  if (explicit === 'gold' || explicit === 'golden' || explicit === 'royal') return 'gold';
  if (explicit === 'mythic' || explicit === 'purple') return 'mythic';

  // Check weeklyTag
  const w = (params.weeklyTag || '').toUpperCase();
  if (w.includes('MYTHIC')) return 'mythic';
  if (w.includes('ROYAL') || w.includes('GOLD')) return 'gold';
  if (w.includes('ELITE')) return 'red';
  if (w.includes('ACTIVE')) return 'blue';
  if (w.includes('RISING')) return 'brown';

  // Check level
  if (typeof params.level === 'number' && params.level >= 1) {
    if (params.level <= 2) return 'brown';
    if (params.level <= 5) return 'blue';
    if (params.level <= 8) return 'red';
    if (params.level <= 11) return 'gold';
    return 'mythic';
  }

  // Check tag content if it matches any tier name
  const t = (params.tag || '').toUpperCase();
  if (t === 'MYTHIC') return 'mythic';
  if (t === 'ROYAL' || t === 'GOLD') return 'gold';
  if (t === 'ELITE' || t === 'RED') return 'red';
  if (t === 'ACTIVE' || t === 'BLUE') return 'blue';
  if (t === 'RISING' || t === 'BROWN') return 'brown';

  return 'gold';
}

interface TierVisualConfig {
  pillBg: string;
  pillBorder: string;
  pillShadow: string;
  hiltGrad: [string, string];
  wingGrad: [string, string, string];
  frameGrad: [string, string, string];
  coreGrad: [string, string];
  gemColor?: string;
  accentStroke: string;
}

const TIER_VISUALS: Record<FamilyBadgeTier, TierVisualConfig> = {
  brown: {
    // 1. Warm Copper-Brown pill with Bronze Shield
    pillBg: 'bg-gradient-to-r from-[#944D30] via-[#8C462A] to-[#73351C]',
    pillBorder: 'border border-[#C27D56]/60',
    pillShadow: 'shadow-[0_1.5px_4px_rgba(115,53,28,0.45)]',
    hiltGrad: ['#E0A382', '#8C462A'],
    wingGrad: ['#F2C4AD', '#C87D56', '#7A3A1F'],
    frameGrad: ['#DE9B76', '#A86343', '#5E2A14'],
    coreGrad: ['#8A4526', '#4A1D0B'],
    accentStroke: '#F5C7AF',
  },
  blue: {
    // 2. Vivid Sky-Blue pill with Ice-Crystal Shield
    pillBg: 'bg-gradient-to-r from-[#3898EC] via-[#2F86E5] to-[#256DD8]',
    pillBorder: 'border border-[#93C5FD]/70',
    pillShadow: 'shadow-[0_1.5px_5px_rgba(37,99,235,0.4)]',
    hiltGrad: ['#E0F2FE', '#0284C7'],
    wingGrad: ['#BAE6FD', '#38BDF8', '#1D4ED8'],
    frameGrad: ['#FFFFFF', '#60A5FA', '#1E40AF'],
    coreGrad: ['#0284C7', '#082F49'],
    gemColor: '#E0F2FE',
    accentStroke: '#BAE6FD',
  },
  red: {
    // 3. Radiant Crimson-Red pill with Golden-Winged Ruby Shield
    pillBg: 'bg-gradient-to-r from-[#DC2626] via-[#E11D48] to-[#EF4444]',
    pillBorder: 'border border-[#FCA5A5]/70',
    pillShadow: 'shadow-[0_1.5px_5px_rgba(220,38,38,0.45)]',
    hiltGrad: ['#FEF08A', '#CA8A04'],
    wingGrad: ['#FEF08A', '#F59E0B', '#B45309'],
    frameGrad: ['#FDE047', '#D97706', '#78350F'],
    coreGrad: ['#EF4444', '#7F1D1D'],
    gemColor: '#FECACA',
    accentStroke: '#FEF08A',
  },
  gold: {
    // 4. Dark to Warm Metallic Gold pill with Ornate 24K Gold Shield
    pillBg: 'bg-gradient-to-r from-[#4E3510] via-[#7B531C] to-[#B6873F]',
    pillBorder: 'border border-[#FDE047]/65',
    pillShadow: 'shadow-[0_1.5px_5px_rgba(180,126,57,0.45)]',
    hiltGrad: ['#FEF9C3', '#EAB308'],
    wingGrad: ['#FEF08A', '#F59E0B', '#92400E'],
    frameGrad: ['#FFFBEB', '#FDE047', '#B45309'],
    coreGrad: ['#D97706', '#592505'],
    gemColor: '#FFFFFF',
    accentStroke: '#FEF9C3',
  },
  mythic: {
    // 5. Royal Purple to Copper-Gold pill with Mythic Purple-Gold Shield & Cyan Gem
    pillBg: 'bg-gradient-to-r from-[#6D28D9] via-[#85458A] to-[#B57C46]',
    pillBorder: 'border border-[#D8B4FE]/65',
    pillShadow: 'shadow-[0_1.5px_6px_rgba(109,40,217,0.45)]',
    hiltGrad: ['#FDE047', '#D97706'],
    wingGrad: ['#E9D5FF', '#9333EA', '#581C87'],
    frameGrad: ['#FDE047', '#C084FC', '#6B21A8'],
    coreGrad: ['#7E22CE', '#3B0764'],
    gemColor: '#2DD4BF',
    accentStroke: '#FDE047',
  },
};

export function FamilyTagBadge({
  tag = 'FAMILY',
  size = 'sm',
  tier: propTier,
  color: propColor,
  level,
  weeklyTag,
  glow = true,
  onClick,
  className = '',
}: FamilyTagBadgeProps) {
  const uid = useId().replace(/:/g, '');
  const cleanTag = (tag || 'FAMILY').trim().toUpperCase().slice(0, 10);
  const cfg = SIZE_CONFIG[size] || SIZE_CONFIG.sm;
  const activeTier = resolveFamilyBadgeTier({
    tier: propTier,
    color: propColor,
    level,
    weeklyTag,
    tag,
  });
  const visual = TIER_VISUALS[activeTier];

  const inner = (
    <span
      className={`inline-flex items-center select-none shrink-0 ${
        glow ? 'animate-family-tag-glow' : ''
      } ${className}`}
    >
      {/* Ornate Winged Sword Shield Crest (Exact match to reference screenshot) */}
      <svg
        viewBox="0 0 42 36"
        className={`${cfg.shieldClass} relative z-10 shrink-0 drop-shadow-[0_1.5px_3px_rgba(0,0,0,0.65)]`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`${uid}-hilt`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={visual.hiltGrad[0]} />
            <stop offset="100%" stopColor={visual.hiltGrad[1]} />
          </linearGradient>
          <linearGradient id={`${uid}-wing`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={visual.wingGrad[0]} />
            <stop offset="50%" stopColor={visual.wingGrad[1]} />
            <stop offset="100%" stopColor={visual.wingGrad[2]} />
          </linearGradient>
          <linearGradient id={`${uid}-frame`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={visual.frameGrad[0]} />
            <stop offset="50%" stopColor={visual.frameGrad[1]} />
            <stop offset="100%" stopColor={visual.frameGrad[2]} />
          </linearGradient>
          <linearGradient id={`${uid}-core`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={visual.coreGrad[0]} />
            <stop offset="100%" stopColor={visual.coreGrad[1]} />
          </linearGradient>
        </defs>

        {/* Top Sword Pommel / Crown Spike */}
        <path
          d="M21 1 L23.5 4.5 L21 6 L18.5 4.5 Z"
          fill={`url(#${uid}-hilt)`}
          stroke={visual.accentStroke}
          strokeWidth="0.5"
        />

        {/* Top Crossguard */}
        <path
          d="M16 4.8 L26 4.8 L24.5 7 L17.5 7 Z"
          fill={`url(#${uid}-hilt)`}
          stroke="rgba(0,0,0,0.3)"
          strokeWidth="0.4"
        />

        {/* Left Flared Wings (Top & Lower Feathers) */}
        <path
          d="M15 7 L3 7.5 L5.5 11.5 L2.5 12.8 L7 16.5 L4.5 18 L13 22 L15.5 18 Z"
          fill={`url(#${uid}-wing)`}
          stroke="rgba(0,0,0,0.35)"
          strokeWidth="0.6"
          strokeLinejoin="round"
        />

        {/* Right Flared Wings (Top & Lower Feathers) */}
        <path
          d="M27 7 L39 7.5 L36.5 11.5 L39.5 12.8 L35 16.5 L37.5 18 L29 22 L26.5 18 Z"
          fill={`url(#${uid}-wing)`}
          stroke="rgba(0,0,0,0.35)"
          strokeWidth="0.6"
          strokeLinejoin="round"
        />

        {/* Center Shield Outer Frame */}
        <path
          d="M21 5.5 L29 8.5 L27.2 21.5 L21 33.5 L14.8 21.5 L13 8.5 Z"
          fill={`url(#${uid}-frame)`}
          stroke={visual.accentStroke}
          strokeWidth="0.75"
          strokeLinejoin="round"
        />

        {/* Inner Shield Core */}
        <path
          d="M21 8.5 L26 11 L24.5 20.5 L21 28.5 L17.5 20.5 L16 11 Z"
          fill={`url(#${uid}-core)`}
          stroke="rgba(255,255,255,0.35)"
          strokeWidth="0.5"
        />

        {/* Sharp Chevron V-Ribs in Center Shield */}
        <path
          d="M17 12.5 L21 18 L25 12.5 L23.5 20 L21 24.5 L18.5 20 Z"
          fill={`url(#${uid}-wing)`}
          stroke={visual.accentStroke}
          strokeWidth="0.4"
        />

        {/* Center Gem / Jewel (if tier has gem) */}
        {visual.gemColor && (
          <polygon
            points="21,11 23,13.5 21,16 19,13.5"
            fill={visual.gemColor}
            stroke="#FFFFFF"
            strokeWidth="0.4"
          />
        )}
      </svg>

      {/* Pill capsule with solid background, border, subtle shine, and white bold text */}
      <span
        className={`relative overflow-hidden inline-flex items-center justify-center ${cfg.pillHeight} ${cfg.pillPadding} rounded-full ${visual.pillBg} ${visual.pillBorder} ${visual.pillShadow} ${
          glow ? 'family-tag-shimmer' : ''
        }`}
      >
        <span
          className={`relative z-10 text-white uppercase leading-none drop-shadow-[0_1px_1.5px_rgba(0,0,0,0.65)] ${cfg.textClass}`}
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
