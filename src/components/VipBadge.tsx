import { useId, type CSSProperties } from 'react';

export type VipBadgeSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

interface VipBadgeProps {
  level: number;
  size?: VipBadgeSize;
  glow?: boolean;
  className?: string;
}

const SIZE_MAP: Record<VipBadgeSize, { w: number; h: number; fontSize: number }> = {
  xs: { w: 32, h: 23, fontSize: 12 },
  sm: { w: 40, h: 28, fontSize: 12.5 },
  md: { w: 50, h: 35, fontSize: 13 },
  lg: { w: 66, h: 46, fontSize: 13.5 },
  xl: { w: 86, h: 60, fontSize: 14 },
};

interface TierStyle {
  rimLight: string;
  rimMid: string;
  rimDark: string;
  coreTop: string;
  coreMid: string;
  coreBot: string;
  wingLight: string;
  wingMid: string;
  wingDark: string;
  stroke: string;
  textFrom: string;
  textTo: string;
  textStroke: string;
  sparkle: string;
  shadowRgba: string;
  hasCrown: boolean;
  wingComplexity: 1 | 2 | 3 | 4 | 5 | 6;
}

function getTierStyle(level: number): TierStyle {
  if (level >= 11) {
    // VIP11–12: Iridescent Fiery Gold, Magenta-Rose & Violet Sovereign Crowned Shield
    return {
      rimLight: '#FFFBEB',
      rimMid: '#FBBF24',
      rimDark: '#9D174D',
      coreTop: '#FDE047',
      coreMid: '#F97316',
      coreBot: '#BE185D',
      wingLight: '#FEF9C3',
      wingMid: '#FB7185',
      wingDark: '#9333EA',
      stroke: '#FEF3C7',
      textFrom: '#FFFFFF',
      textTo: '#FEF08A',
      textStroke: '#7C2D12',
      sparkle: '#A5F3FC',
      shadowRgba: 'rgba(245, 158, 11, 0.56)',
      hasCrown: true,
      wingComplexity: 6,
    };
  }
  if (level >= 9) {
    // VIP9–10: Vivid Crimson-Ruby, Coral & Sunburst Gold Winged Crest
    return {
      rimLight: '#FEF08A',
      rimMid: '#FB923C',
      rimDark: '#9F1239',
      coreTop: '#FDBA74',
      coreMid: '#F43F5E',
      coreBot: '#9F1239',
      wingLight: '#FEF9C3',
      wingMid: '#FB7185',
      wingDark: '#C2410C',
      stroke: '#FDE68A',
      textFrom: '#FFFFFF',
      textTo: '#FFE4E6',
      textStroke: '#881337',
      sparkle: '#FEF08A',
      shadowRgba: 'rgba(244, 63, 94, 0.52)',
      hasCrown: false,
      wingComplexity: 5,
    };
  }
  if (level >= 7) {
    // VIP7–8: Vivid Orchid-Magenta, Violet & Cyan Jeweled Winged Shield
    return {
      rimLight: '#FDF2F8',
      rimMid: '#F472B6',
      rimDark: '#6D28D9',
      coreTop: '#F5D0FE',
      coreMid: '#D946EF',
      coreBot: '#5B21B6',
      wingLight: '#FAE8FF',
      wingMid: '#C084FC',
      wingDark: '#7E22CE',
      stroke: '#F5D0FE',
      textFrom: '#FFFFFF',
      textTo: '#FAE8FF',
      textStroke: '#581C87',
      sparkle: '#67E8F9',
      shadowRgba: 'rgba(192, 132, 252, 0.5)',
      hasCrown: false,
      wingComplexity: 4,
    };
  }
  if (level >= 5) {
    // VIP5–6: Vivid Sunburst Gold, Amber & Warm Tangerine Winged Crest
    return {
      rimLight: '#FFFBEB',
      rimMid: '#FDE047',
      rimDark: '#C2410C',
      coreTop: '#FEF08A',
      coreMid: '#F59E0B',
      coreBot: '#C2410C',
      wingLight: '#FEF9C3',
      wingMid: '#FBBF24',
      wingDark: '#D97706',
      stroke: '#FFFBEB',
      textFrom: '#FFFFFF',
      textTo: '#FEF9C3',
      textStroke: '#92400E',
      sparkle: '#FDE047',
      shadowRgba: 'rgba(250, 204, 21, 0.5)',
      hasCrown: false,
      wingComplexity: 3,
    };
  }
  if (level >= 3) {
    // VIP3–4: Electric Cyan, Azure & Sapphire Crystalline Winged Shield
    return {
      rimLight: '#ECFEFF',
      rimMid: '#22D3EE',
      rimDark: '#1D4ED8',
      coreTop: '#A5F3FC',
      coreMid: '#0EA5E9',
      coreBot: '#1E40AF',
      wingLight: '#E0F2FE',
      wingMid: '#38BDF8',
      wingDark: '#0369A1',
      stroke: '#E0F2FE',
      textFrom: '#FFFFFF',
      textTo: '#E0F2FE',
      textStroke: '#075985',
      sparkle: '#A5F3FC',
      shadowRgba: 'rgba(56, 189, 248, 0.48)',
      hasCrown: false,
      wingComplexity: 2,
    };
  }
  // VIP1–2: Bright Emerald-Mint & Periwinkle Jewel Shield
  return {
    rimLight: '#ECFDF5',
    rimMid: '#6EE7B7',
    rimDark: '#0284C7',
    coreTop: '#A7F3D0',
    coreMid: '#34D399',
    coreBot: '#0284C7',
    wingLight: '#F0FDF4',
    wingMid: '#93C5FD',
    wingDark: '#2563EB',
    stroke: '#ECFDF5',
    textFrom: '#FFFFFF',
    textTo: '#E0F2FE',
    textStroke: '#065F46',
    sparkle: '#A7F3D0',
    shadowRgba: 'rgba(52, 211, 153, 0.45)',
    hasCrown: false,
    wingComplexity: 1,
  };
}

export function VipBadge({ level, size = 'sm', glow = true, className = '' }: VipBadgeProps) {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const safeLvl = Math.max(1, Math.min(12, Math.floor(level)));
  const dim = SIZE_MAP[size];
  const st = getTierStyle(safeLvl);

  const label = `V${safeLvl}`;
  const isTwoDigit = safeLvl >= 10;
  const badgeStyle: CSSProperties & { '--vip-glow-color'?: string } = {
    width: dim.w,
    height: dim.h,
    '--vip-glow-color': st.shadowRgba,
    filter: glow
      ? undefined
      : `drop-shadow(0 1px 2px ${st.shadowRgba}) drop-shadow(0 1px 1px rgba(0,0,0,0.2))`,
  };

  return (
    <span
      className={`inline-flex items-center justify-center shrink-0 select-none leading-none align-middle ${
        glow ? 'animate-vip-badge-glow' : ''
      } ${className}`}
      style={badgeStyle}
      aria-label={`VIP ${safeLvl}`}
      title={`VIP ${safeLvl}`}
    >
      <svg
        viewBox="0 0 68 48"
        width={dim.w}
        height={dim.h}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="overflow-visible"
      >
        <defs>
          {/* Chubby 3D metallic outer bevel */}
          <linearGradient id={`${uid}_rim`} x1="16" y1="6" x2="52" y2="44" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="22%" stopColor={st.rimLight} />
            <stop offset="56%" stopColor={st.rimMid} />
            <stop offset="100%" stopColor={st.rimDark} />
          </linearGradient>
          {/* Puffy radial dome core for 3D inflated jewel look */}
          <radialGradient id={`${uid}_core`} cx="48%" cy="32%" r="62%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
            <stop offset="18%" stopColor={st.coreTop} />
            <stop offset="58%" stopColor={st.coreMid} />
            <stop offset="100%" stopColor={st.coreBot} />
          </radialGradient>
          <linearGradient id={`${uid}_wingL`} x1="2" y1="10" x2="26" y2="34" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="28%" stopColor={st.wingLight} />
            <stop offset="62%" stopColor={st.wingMid} />
            <stop offset="100%" stopColor={st.wingDark} />
          </linearGradient>
          <linearGradient id={`${uid}_wingR`} x1="66" y1="10" x2="42" y2="34" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="28%" stopColor={st.wingLight} />
            <stop offset="62%" stopColor={st.wingMid} />
            <stop offset="100%" stopColor={st.wingDark} />
          </linearGradient>
          <linearGradient id={`${uid}_txt`} x1="34" y1="16" x2="34" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={st.textFrom} />
            <stop offset="100%" stopColor={st.textTo} />
          </linearGradient>
          <linearGradient id={`${uid}_sheen`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
            <stop offset="44%" stopColor="#FFFFFF" stopOpacity="0.72" />
            <stop offset="56%" stopColor="#FFFFFF" stopOpacity="0.72" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>
          <clipPath id={`${uid}_shieldClip`}>
            <path d="M34 6.5 Q45 8.5 52.5 14 Q54 23 52 31.5 Q44 39.5 34 43.5 Q24 39.5 16 31.5 Q14 23 15.5 14 Q23 8.5 34 6.5 Z" />
          </clipPath>
        </defs>

        {/* Plump Rounded Feathered Wings by Tier */}
        {st.wingComplexity === 1 && (
          <>
            <path
              d="M17 16 Q6 14 7 21 Q10 25 8 28 Q13 30 18 28 Z"
              fill={`url(#${uid}_wingL)`}
              stroke={st.stroke}
              strokeWidth="1"
              strokeLinejoin="round"
            />
            <path
              d="M51 16 Q62 14 61 21 Q58 25 60 28 Q55 30 50 28 Z"
              fill={`url(#${uid}_wingR)`}
              stroke={st.stroke}
              strokeWidth="1"
              strokeLinejoin="round"
            />
          </>
        )}

        {st.wingComplexity === 2 && (
          <>
            <path
              d="M18 15 Q5 10 5 18 Q9 22 6 26 Q11 29 9 32 Q15 33 19 30 Z"
              fill={`url(#${uid}_wingL)`}
              stroke={st.stroke}
              strokeWidth="1"
              strokeLinejoin="round"
            />
            <path
              d="M50 15 Q63 10 63 18 Q59 22 62 26 Q57 29 59 32 Q53 33 49 30 Z"
              fill={`url(#${uid}_wingR)`}
              stroke={st.stroke}
              strokeWidth="1"
              strokeLinejoin="round"
            />
          </>
        )}

        {st.wingComplexity === 3 && (
          <>
            <path
              d="M19 14 Q4 7 4 16 Q9 20 4 24 Q10 28 7 32 Q14 34 20 32 Z"
              fill={`url(#${uid}_wingL)`}
              stroke={st.stroke}
              strokeWidth="1.1"
              strokeLinejoin="round"
            />
            <path
              d="M49 14 Q64 7 64 16 Q59 20 64 24 Q58 28 61 32 Q54 34 48 32 Z"
              fill={`url(#${uid}_wingR)`}
              stroke={st.stroke}
              strokeWidth="1.1"
              strokeLinejoin="round"
            />
          </>
        )}

        {st.wingComplexity === 4 && (
          <>
            <path
              d="M19 14 Q3 5 3 15 Q9 19 2 23 Q10 27 5 32 Q13 33 11 37 Q18 36 22 33 Z"
              fill={`url(#${uid}_wingL)`}
              stroke={st.stroke}
              strokeWidth="1.1"
              strokeLinejoin="round"
            />
            <path
              d="M49 14 Q65 5 65 15 Q59 19 66 23 Q58 27 63 32 Q55 33 57 37 Q50 36 46 33 Z"
              fill={`url(#${uid}_wingR)`}
              stroke={st.stroke}
              strokeWidth="1.1"
              strokeLinejoin="round"
            />
          </>
        )}

        {st.wingComplexity === 5 && (
          <>
            <path
              d="M20 13 Q2 4 2 14 Q9 18 1 22 Q10 26 3 31 Q13 33 9 38 Q18 37 23 34 Z"
              fill={`url(#${uid}_wingL)`}
              stroke={st.stroke}
              strokeWidth="1.15"
              strokeLinejoin="round"
            />
            <path
              d="M48 13 Q66 4 66 14 Q59 18 67 22 Q58 26 65 31 Q55 33 59 38 Q50 37 45 34 Z"
              fill={`url(#${uid}_wingR)`}
              stroke={st.stroke}
              strokeWidth="1.15"
              strokeLinejoin="round"
            />
            <path d="M16 19 Q8 14 9 20 Q12 22 15 22 Z" fill="#FEF08A" opacity="0.92" />
            <path d="M52 19 Q60 14 59 20 Q56 22 53 22 Z" fill="#FEF08A" opacity="0.92" />
          </>
        )}

        {st.wingComplexity === 6 && (
          <>
            <path
              d="M21 13 Q1 2 1 13 Q9 17 0 21 Q10 26 2 31 Q13 33 7 39 Q18 38 25 42 Z"
              fill={`url(#${uid}_wingL)`}
              stroke={st.stroke}
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <path
              d="M47 13 Q67 2 67 13 Q59 17 68 21 Q58 26 66 31 Q55 33 61 39 Q50 38 43 42 Z"
              fill={`url(#${uid}_wingR)`}
              stroke={st.stroke}
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <path d="M18 18 Q7 11 8 18 Q12 23 16 24 Z" fill="#FEF08A" opacity="0.94" />
            <path d="M50 18 Q61 11 60 18 Q56 23 52 24 Z" fill="#FEF08A" opacity="0.94" />
          </>
        )}

        {/* Plump Top Crown / Crystal Crest */}
        {st.hasCrown ? (
          <g>
            <path
              d="M22 12 Q23 4 26 4 Q28 7 31 8 Q32 2 34 2 Q36 2 37 8 Q40 7 42 4 Q45 4 46 12 Z"
              fill="#FDE047"
              stroke="#B45309"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <circle cx="34" cy="2.6" r="1.9" fill="#FFFFFF" />
            <circle cx="25.5" cy="4.8" r="1.3" fill="#FEF9C3" />
            <circle cx="42.5" cy="4.8" r="1.3" fill="#FEF9C3" />
          </g>
        ) : safeLvl >= 7 ? (
          <path
            d="M28 10 Q34 1 40 10 Z"
            fill={`url(#${uid}_rim)`}
            stroke={st.stroke}
            strokeWidth="1"
            strokeLinejoin="round"
          />
        ) : null}

        {/* Plump Rounded Cushion Shield Outer Bevel ("Fula Fula" 3D Shape) */}
        <path
          d="M34 6.5 Q45 8.5 52.5 14 Q54 23 52 31.5 Q44 39.5 34 43.5 Q24 39.5 16 31.5 Q14 23 15.5 14 Q23 8.5 34 6.5 Z"
          fill={`url(#${uid}_rim)`}
          stroke={st.stroke}
          strokeWidth="1.6"
          strokeLinejoin="round"
        />

        {/* Puffy Inner Cushion Dome */}
        <path
          d="M34 10.5 Q43 12 48.5 16.5 Q50 23.5 48.2 29.8 Q41.5 36.2 34 39.2 Q26.5 36.2 19.8 29.8 Q18 23.5 19.5 16.5 Q25 12 34 10.5 Z"
          fill={`url(#${uid}_core)`}
          stroke="rgba(255,255,255,0.82)"
          strokeWidth="1.05"
          strokeLinejoin="round"
        />

        {/* Chubby Top 3D Pillow Gloss Highlight */}
        <path
          d="M21.5 16.5 Q34 10.5 46.5 16.5 Q34 22.8 21.5 16.5 Z"
          fill="rgba(255,255,255,0.52)"
        />
        <ellipse cx="26.5" cy="14" rx="3.8" ry="1.45" transform="rotate(-18 26.5 14)" fill="rgba(255,255,255,0.82)" />

        {/* Animated Diagonal Metallic Sheen Sweep Clipped to Shield */}
        <g clipPath={`url(#${uid}_shieldClip)`}>
          <g className="animate-vip-badge-sheen">
            <rect
              x="0"
              y="-6"
              width="14"
              height="62"
              transform="skewX(-22)"
              fill={`url(#${uid}_sheen)`}
            />
            <rect
              x="16.5"
              y="-6"
              width="4.5"
              height="62"
              transform="skewX(-22)"
              fill="rgba(255,255,255,0.55)"
            />
          </g>
        </g>

        {/* Bold Puffy V1..V12 Typography */}
        <text
          x="34"
          y="30.5"
          textAnchor="middle"
          fontFamily="'Bricolage Grotesque', system-ui, sans-serif"
          fontWeight="900"
          fontSize={isTwoDigit ? dim.fontSize + 1.5 : dim.fontSize + 4.5}
          letterSpacing={isTwoDigit ? '-0.6px' : '0px'}
          fill={`url(#${uid}_txt)`}
          stroke={st.textStroke}
          strokeWidth="2.4"
          strokeLinejoin="round"
          paintOrder="stroke fill"
        >
          {label}
        </text>

        {/* Bottom Pearl Gem */}
        <circle cx="34" cy="40.5" r={safeLvl >= 9 ? 2.4 : 1.8} fill={st.sparkle} stroke={st.textStroke} strokeWidth="0.7" />
        <circle cx="33.4" cy="39.9" r="0.7" fill="#FFFFFF" />

        {/* Twinkling Crisp Star Sparkles across all VIP Badges */}
        <path
          d="M13 10.5 L14.2 7.5 L15.4 10.5 L18.4 11.7 L15.4 12.9 L14.2 15.9 L13 12.9 L10 11.7 Z"
          fill="#FFFFFF"
          className="animate-vip-badge-sparkle"
        />
        <path
          d="M54 29 L54.9 26.6 L55.8 29 L58.2 29.9 L55.8 30.8 L54.9 33.2 L54 30.8 L51.6 29.9 Z"
          fill={st.sparkle}
          className="animate-vip-badge-sparkle-delay"
        />
        {safeLvl >= 5 && (
          <path
            d="M51.5 11.5 L52.2 9.4 L52.9 11.5 L55 12.2 L52.9 12.9 L52.2 15 L51.5 12.9 L49.4 12.2 Z"
            fill="#FFFFFF"
            className="animate-vip-badge-sparkle"
          />
        )}
      </svg>
    </span>
  );
}

/**
 * Returns the exact VIP name color/shimmer/glow class for a user's VIP level.
 * - Without VIP (0): black on light profiles, white in rooms / dark surfaces
 * - VIP 1–5: red (profile) / shining red (room & dark)
 * - VIP 6–8: shining golden (both profile & room)
 * - VIP 9–12: animated red & gold glowing texture (both profile & room)
 */
export function getVipNameClass(
  vipLevel: number | undefined | null,
  surface: 'room' | 'profile' | 'dark-profile' = 'room',
): string {
  const lvl = Number.isFinite(Number(vipLevel)) ? Math.floor(Number(vipLevel)) : 0;
  const isLightProfile = surface === 'profile';

  if (lvl >= 9) {
    return isLightProfile ? 'vip-name-redgold-profile' : 'vip-name-redgold-room';
  }
  if (lvl >= 6) {
    return isLightProfile ? 'vip-name-gold-profile' : 'vip-name-gold-room';
  }
  if (lvl >= 1) {
    return isLightProfile ? 'vip-name-red-profile' : 'vip-name-red-room';
  }
  return isLightProfile ? 'text-black' : 'text-white';
}
