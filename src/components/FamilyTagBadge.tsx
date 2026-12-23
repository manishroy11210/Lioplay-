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
    barHeight: 'h-[17px]',
    barRadius: 'rounded-[5px]',
    barBorderWidth: 'border-[1.5px]',
    shieldClass: 'w-[22px] h-[21px] -mr-2',
    barPadding: 'pl-2.5 pr-1.5',
    textClass: 'text-[9px] font-extrabold tracking-[0.04em]',
  },
  sm: {
    barHeight: 'h-[20px]',
    barRadius: 'rounded-[6px]',
    barBorderWidth: 'border-[1.5px]',
    shieldClass: 'w-[26px] h-[25px] -mr-2.5',
    barPadding: 'pl-3 pr-2',
    textClass: 'text-[10.5px] font-extrabold tracking-[0.05em]',
  },
  md: {
    barHeight: 'h-[25px]',
    barRadius: 'rounded-[7px]',
    barBorderWidth: 'border-[2px]',
    shieldClass: 'w-[32px] h-[30px] -mr-3',
    barPadding: 'pl-3.5 pr-2.5',
    textClass: 'text-[12.5px] font-extrabold tracking-[0.05em]',
  },
  lg: {
    barHeight: 'h-[31px]',
    barRadius: 'rounded-[9px]',
    barBorderWidth: 'border-[2px]',
    shieldClass: 'w-[40px] h-[37px] -mr-3.5',
    barPadding: 'pl-4.5 pr-3.5',
    textClass: 'text-[15px] font-extrabold tracking-[0.06em]',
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

  const w = (params.weeklyTag || '').toUpperCase();
  if (w.includes('MYTHIC')) return 'mythic';
  if (w.includes('ROYAL') || w.includes('GOLD')) return 'gold';
  if (w.includes('ELITE')) return 'red';
  if (w.includes('ACTIVE')) return 'blue';
  if (w.includes('RISING')) return 'brown';

  if (typeof params.level === 'number' && params.level >= 1) {
    if (params.level <= 2) return 'brown';
    if (params.level <= 5) return 'blue';
    if (params.level <= 8) return 'red';
    if (params.level <= 11) return 'gold';
    return 'mythic';
  }

  const t = (params.tag || '').toUpperCase();
  if (t === 'MYTHIC') return 'mythic';
  if (t === 'ROYAL' || t === 'GOLD') return 'gold';
  if (t === 'ELITE' || t === 'RED') return 'red';
  if (t === 'ACTIVE' || t === 'BLUE') return 'blue';
  if (t === 'RISING' || t === 'BROWN') return 'brown';

  return 'gold';
}

interface TierVisualConfig {
  barBg: string;
  barBorder: string;
  barShadow: string;
  hiltGrad: [string, string, string];
  guardGrad: [string, string];
  wingGrad: [string, string, string];
  frameGrad: [string, string, string];
  coreGrad: [string, string];
  bladeLit: [string, string];
  bladeShade: [string, string];
  gemShape: 'diamond' | 'orb';
  gemGrad: [string, string];
  accentStroke: string;
}

const TIER_VISUALS: Record<FamilyBadgeTier, TierVisualConfig> = {
  brown: {
    // Reference 1 (SHER): Warm copper-terracotta bar with peach-bronze rim & rose-bronze sword shield
    barBg: 'bg-gradient-to-r from-[#CC7853] via-[#B46342] to-[#944B2E]',
    barBorder: 'border-[#F1AE90]',
    barShadow: 'shadow-[inset_0_1px_0_rgba(255,235,220,0.35),inset_0_-1px_1.5px_rgba(68,25,10,0.38),0_1.5px_4px_rgba(120,56,31,0.45)]',
    hiltGrad: ['#D99A7D', '#8E4932', '#522414'],
    guardGrad: ['#9C553C', '#562616'],
    wingGrad: ['#FCE3D4', '#E5A283', '#9F583D'],
    frameGrad: ['#FFF0E6', '#EBA98B', '#9D573C'],
    coreGrad: ['#D58462', '#8A442A'],
    bladeLit: ['#FFF4EC', '#F6C2A8'],
    bladeShade: ['#D78B6B', '#A3583B'],
    gemShape: 'diamond',
    gemGrad: ['#FDE68A', '#D97706'],
    accentStroke: '#FFE6D8',
  },
  blue: {
    // Reference 2 (HELL): Electric sky-blue bar with ice-blue rim & silver-cobalt sword shield
    barBg: 'bg-gradient-to-r from-[#349AE8] via-[#2884D8] to-[#1D6EC4]',
    barBorder: 'border-[#95D3FF]',
    barShadow: 'shadow-[inset_0_1px_0_rgba(224,242,254,0.42),inset_0_-1px_1.5px_rgba(12,48,104,0.38),0_1.5px_5px_rgba(29,110,196,0.45)]',
    hiltGrad: ['#93C5FD', '#2563EB', '#172554'],
    guardGrad: ['#3B82F6', '#1E3A8A'],
    wingGrad: ['#FFFFFF', '#BAE6FD', '#60A5FA'],
    frameGrad: ['#FFFFFF', '#BAE6FD', '#3B82F6'],
    coreGrad: ['#38BDF8', '#1D4ED8'],
    bladeLit: ['#FFFFFF', '#BAE6FD'],
    bladeShade: ['#60A5FA', '#2563EB'],
    gemShape: 'diamond',
    gemGrad: ['#FEF08A', '#D97706'],
    accentStroke: '#E0F2FE',
  },
  gold: {
    // Reference 3 (AGHWAR): Dark antique olive-gold bar with bright champagne-gold rim & obsidian-gold sword shield
    barBg: 'bg-gradient-to-r from-[#866927] via-[#664E1B] to-[#44330F]',
    barBorder: 'border-[#FCE188]',
    barShadow: 'shadow-[inset_0_1px_0_rgba(254,243,199,0.32),inset_0_-1px_1.5px_rgba(26,18,4,0.52),0_1.5px_5px_rgba(146,108,32,0.48)]',
    hiltGrad: ['#D9A660', '#7C4E19', '#3D2206'],
    guardGrad: ['#9A6A28', '#4A2B0A'],
    wingGrad: ['#FFF7CC', '#F5C451', '#A16207'],
    frameGrad: ['#FFFBEB', '#FACC15', '#A16207'],
    coreGrad: ['#3D2B10', '#160E03'],
    bladeLit: ['#FFFBEB', '#FDE047'],
    bladeShade: ['#CA8A04', '#713F12'],
    gemShape: 'orb',
    gemGrad: ['#FDA4AF', '#DC2626'],
    accentStroke: '#FEF3C7',
  },
  red: {
    // Reference 4 (SHINE): Vivid crimson-red bar with golden-orange rim & crimson-gold winged sword shield
    barBg: 'bg-gradient-to-r from-[#F43A2A] via-[#DF2820] to-[#BD1A15]',
    barBorder: 'border-[#FFA93A]',
    barShadow: 'shadow-[inset_0_1px_0_rgba(255,228,196,0.35),inset_0_-1px_1.5px_rgba(92,10,8,0.42),0_1.5px_5px_rgba(220,38,38,0.48)]',
    hiltGrad: ['#E4A16B', '#883D18', '#471B07'],
    guardGrad: ['#9A481E', '#4F1E08'],
    wingGrad: ['#FEF3C7', '#FBBF24', '#D97706'],
    frameGrad: ['#FFFBEB', '#FDBA74', '#EA580C'],
    coreGrad: ['#EF4444', '#991B1B'],
    bladeLit: ['#FFFFFF', '#FED7AA'],
    bladeShade: ['#FCA5A5', '#DC2626'],
    gemShape: 'orb',
    gemGrad: ['#FEF9C3', '#F59E0B'],
    accentStroke: '#FEF3C7',
  },
  mythic: {
    // Mythic tier in exact same sword-shield + thick-bordered bar silhouette
    barBg: 'bg-gradient-to-r from-[#7C3AED] via-[#6226C5] to-[#441796]',
    barBorder: 'border-[#E9C9FF]',
    barShadow: 'shadow-[inset_0_1px_0_rgba(243,232,255,0.38),inset_0_-1px_1.5px_rgba(38,12,84,0.48),0_1.5px_6px_rgba(109,40,217,0.5)]',
    hiltGrad: ['#FDE68A', '#9333EA', '#3B0764'],
    guardGrad: ['#A855F7', '#581C87'],
    wingGrad: ['#FFFBEB', '#E9D5FF', '#9333EA'],
    frameGrad: ['#FFFBEB', '#FDE047', '#9333EA'],
    coreGrad: ['#7E22CE', '#3B0764'],
    bladeLit: ['#FFFFFF', '#E9D5FF'],
    bladeShade: ['#C084FC', '#6B21A8'],
    gemShape: 'diamond',
    gemGrad: ['#A5F3FC', '#06B6D4'],
    accentStroke: '#FEF08A',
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
      {/* Sword-and-Winged Heater Shield Crest (Exact match to reference screenshots) */}
      <svg
        viewBox="0 0 48 44"
        className={`${cfg.shieldClass} relative z-10 shrink-0 drop-shadow-[0_1.5px_2.5px_rgba(0,0,0,0.62)]`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`${uid}-hilt`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={visual.hiltGrad[0]} />
            <stop offset="52%" stopColor={visual.hiltGrad[1]} />
            <stop offset="100%" stopColor={visual.hiltGrad[2]} />
          </linearGradient>
          <linearGradient id={`${uid}-guard`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={visual.guardGrad[0]} />
            <stop offset="100%" stopColor={visual.guardGrad[1]} />
          </linearGradient>
          <linearGradient id={`${uid}-wing`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={visual.wingGrad[0]} />
            <stop offset="55%" stopColor={visual.wingGrad[1]} />
            <stop offset="100%" stopColor={visual.wingGrad[2]} />
          </linearGradient>
          <linearGradient id={`${uid}-frame`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={visual.frameGrad[0]} />
            <stop offset="52%" stopColor={visual.frameGrad[1]} />
            <stop offset="100%" stopColor={visual.frameGrad[2]} />
          </linearGradient>
          <linearGradient id={`${uid}-core`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={visual.coreGrad[0]} />
            <stop offset="100%" stopColor={visual.coreGrad[1]} />
          </linearGradient>
          <linearGradient id={`${uid}-bladeL`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={visual.bladeLit[0]} />
            <stop offset="100%" stopColor={visual.bladeLit[1]} />
          </linearGradient>
          <linearGradient id={`${uid}-bladeR`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={visual.bladeShade[0]} />
            <stop offset="100%" stopColor={visual.bladeShade[1]} />
          </linearGradient>
          <radialGradient id={`${uid}-gem`} cx="35%" cy="32%" r="68%">
            <stop offset="0%" stopColor={visual.gemGrad[0]} />
            <stop offset="100%" stopColor={visual.gemGrad[1]} />
          </radialGradient>
        </defs>

        {/* Side Triple-Stepped Wings Behind Shield */}
        <path
          d="M14 13 L2.5 11 L5.5 15 L3 16.5 L7.2 20 L4.8 21.5 L12.5 26.5 L15 22 Z"
          fill={`url(#${uid}-wing)`}
          stroke={visual.accentStroke}
          strokeWidth="0.6"
          strokeLinejoin="round"
        />
        <path
          d="M34 13 L45.5 11 L42.5 15 L45 16.5 L40.8 20 L43.2 21.5 L35.5 26.5 L33 22 Z"
          fill={`url(#${uid}-wing)`}
          stroke={visual.accentStroke}
          strokeWidth="0.6"
          strokeLinejoin="round"
        />

        {/* Heater Shield Outer Bevel Frame */}
        <path
          d="M24 6.5 L36.8 10.6 C36.6 23.2 32.8 32.5 24 39.2 C15.2 32.5 11.4 23.2 11.2 10.6 Z"
          fill={`url(#${uid}-frame)`}
          stroke={visual.accentStroke}
          strokeWidth="0.85"
          strokeLinejoin="round"
        />

        {/* Inner Shield Background */}
        <path
          d="M24 10 L33.4 13 C33.1 22.8 30.1 30.1 24 35.4 C17.9 30.1 14.9 22.8 14.6 13 Z"
          fill={`url(#${uid}-core)`}
          stroke="rgba(0,0,0,0.38)"
          strokeWidth="0.6"
          strokeLinejoin="round"
        />

        {/* M-Shaped / Winged Inner Frame Crest Inside Shield */}
        <path
          d="M15 12.6 C17.5 13.8 19.6 15.8 21.2 18 L21.2 30.8 L18.6 28.4 L18.6 19.8 C17.2 17.8 15.8 16.2 14.8 15.2 Z"
          fill={`url(#${uid}-frame)`}
          opacity="0.92"
        />
        <path
          d="M33 12.6 C30.5 13.8 28.4 15.8 26.8 18 L26.8 30.8 L29.4 28.4 L29.4 19.8 C30.8 17.8 32.2 16.2 33.2 15.2 Z"
          fill={`url(#${uid}-frame)`}
          opacity="0.92"
        />

        {/* Center Sword Vertical Blade (Split Left-Lit & Right-Shaded 3D Facets) */}
        <path
          d="M24 14.2 L24 41.8 L19.6 35.8 L21.1 34.4 L21.1 17 Z"
          fill={`url(#${uid}-bladeL)`}
          stroke={visual.accentStroke}
          strokeWidth="0.45"
          strokeLinejoin="round"
        />
        <path
          d="M24 14.2 L26.9 17 L26.9 34.4 L28.4 35.8 L24 41.8 Z"
          fill={`url(#${uid}-bladeR)`}
          stroke={visual.accentStroke}
          strokeWidth="0.45"
          strokeLinejoin="round"
        />

        {/* Top Sword Pommel & Handle Above Shield */}
        <path
          d="M20.6 2.8 C20.6 1.6 27.4 1.6 27.4 2.8 L26.1 4.6 L25.6 9.8 L22.4 9.8 L21.9 4.6 Z"
          fill={`url(#${uid}-hilt)`}
          stroke={visual.accentStroke}
          strokeWidth="0.55"
          strokeLinejoin="round"
        />
        <rect x="22" y="5.6" width="4" height="0.9" rx="0.4" fill="rgba(255,255,255,0.45)" />

        {/* Sweeping Downward-Arched Crossguard with Round End Knobs */}
        <path
          d="M9.6 9.6 Q17 10.6 24 13.6 Q31 10.6 38.4 9.6 L38.4 11.4 Q31.2 12.6 24 16 Q16.8 12.6 9.6 11.4 Z"
          fill={`url(#${uid}-guard)`}
          stroke={visual.accentStroke}
          strokeWidth="0.6"
          strokeLinejoin="round"
        />
        <circle cx="9.6" cy="10.2" r="1.75" fill={`url(#${uid}-frame)`} stroke={visual.accentStroke} strokeWidth="0.5" />
        <circle cx="38.4" cy="10.2" r="1.75" fill={`url(#${uid}-frame)`} stroke={visual.accentStroke} strokeWidth="0.5" />

        {/* Center Jewel Embedded Below Crossguard */}
        {visual.gemShape === 'diamond' ? (
          <polygon
            points="24,11.2 26.4,13.6 24,16 21.6,13.6"
            fill={`url(#${uid}-gem)`}
            stroke="#FFFBEB"
            strokeWidth="0.6"
          />
        ) : (
          <circle
            cx="24"
            cy="13.6"
            r="2.25"
            fill={`url(#${uid}-gem)`}
            stroke="#FFFBEB"
            strokeWidth="0.65"
          />
        )}
      </svg>

      {/* Rounded-Rectangle Thick-Bordered Family Name Bar (Exact match to SHER/HELL/AGHWAR/SHINE) */}
      <span
        className={`relative overflow-hidden inline-flex items-center justify-center ${cfg.barHeight} ${cfg.barRadius} ${cfg.barPadding} ${cfg.barBorderWidth} ${visual.barBg} ${visual.barBorder} ${visual.barShadow} ${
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
