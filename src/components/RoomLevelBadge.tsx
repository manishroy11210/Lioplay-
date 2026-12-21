import { useId } from 'react';

interface RoomLevelBadgeProps {
  level: number;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

interface TierPalette {
  rimLight: string;
  rimMid: string;
  rimDark: string;
  coreTop: string;
  coreMid: string;
  coreBot: string;
  wing: string;
  gem: string;
  text: string;
  glow: string;
}

function getTierPalette(lvl: number): TierPalette {
  if (lvl >= 10) {
    // Lv 10+: Supreme Golden-Amber, Ruby-Crimson & Sunset Crowned Shield
    return {
      rimLight: '#FFFBEB',
      rimMid: '#FBBF24',
      rimDark: '#9D174D',
      coreTop: '#FDE047',
      coreMid: '#F97316',
      coreBot: '#BE123C',
      wing: '#FDE047',
      gem: '#67E8F9',
      text: '#FFFFFF',
      glow: '0 1px 4px rgba(249,115,22,0.36)',
    };
  }
  if (lvl >= 9) {
    return {
      rimLight: '#FEF3C7',
      rimMid: '#FB923C',
      rimDark: '#9F1239',
      coreTop: '#FDE047',
      coreMid: '#F97316',
      coreBot: '#BE123C',
      wing: '#FED7AA',
      gem: '#FEF08A',
      text: '#FFFFFF',
      glow: '0 1px 4px rgba(249,115,22,0.32)',
    };
  }
  if (lvl >= 7) {
    return {
      rimLight: '#FAE8FF',
      rimMid: '#E879F9',
      rimDark: '#6B21A8',
      coreTop: '#F5D0FE',
      coreMid: '#C026D3',
      coreBot: '#4C1D95',
      wing: '#F0ABFC',
      gem: '#67E8F9',
      text: '#FFFFFF',
      glow: '0 1px 4px rgba(192,38,211,0.3)',
    };
  }
  if (lvl >= 5) {
    return {
      rimLight: '#ECFEFF',
      rimMid: '#22D3EE',
      rimDark: '#1D4ED8',
      coreTop: '#67E8F9',
      coreMid: '#0EA5E9',
      coreBot: '#1E40AF',
      wing: '#A5F3FC',
      gem: '#FDE047',
      text: '#FFFFFF',
      glow: '0 1px 4px rgba(14,165,233,0.28)',
    };
  }
  if (lvl >= 3) {
    return {
      rimLight: '#ECFDF5',
      rimMid: '#34D399',
      rimDark: '#047857',
      coreTop: '#6EE7B7',
      coreMid: '#10B981',
      coreBot: '#0F766E',
      wing: '#A7F3D0',
      gem: '#67E8F9',
      text: '#FFFFFF',
      glow: '0 1px 4px rgba(16,185,129,0.28)',
    };
  }
  return {
    rimLight: '#F1F5F9',
    rimMid: '#93C5FD',
    rimDark: '#334155',
    coreTop: '#DBEAFE',
    coreMid: '#64748B',
    coreBot: '#334155',
    wing: '#CBD5E1',
    gem: '#7DD3FC',
    text: '#FFFFFF',
    glow: '0 1px 3px rgba(96,165,250,0.26)',
  };
}

const SIZE_CLASSES: Record<NonNullable<RoomLevelBadgeProps['size']>, { box: string; fontSize: number }> = {
  xs: { box: 'w-7 h-7', fontSize: 13 },
  sm: { box: 'w-8.5 h-8.5', fontSize: 13 },
  md: { box: 'w-9.5 h-9.5', fontSize: 13.5 },
  lg: { box: 'w-11.5 h-11.5', fontSize: 14 },
};

/**
 * Plump, puffy 3D Room Level Crest Shield (Levels 1–10+):
 * Rounded cushion shield, thick 3D embossed bevels, full curved wings,
 * and glossy dome shading matching the reference Room Level badges.
 */
export function RoomLevelBadge({ level, size = 'md', className = '' }: RoomLevelBadgeProps) {
  const safeLvl = Math.max(1, Math.min(99, Math.floor(level || 1)));
  const p = getTierPalette(safeLvl);
  const sz = SIZE_CLASSES[size];
  const rawUid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const uid = `rlb_${safeLvl}_${size}_${rawUid}`;

  return (
    <span
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${sz.box} ${className}`}
      style={{ filter: `drop-shadow(${p.glow})` }}
      aria-label={`Room Level ${safeLvl}`}
      title={`Room Level ${safeLvl}`}
    >
      <svg viewBox="0 0 48 48" className="w-full h-full overflow-visible" aria-hidden="true">
        <defs>
          <linearGradient id={`${uid}_rim`} x1="10" y1="6" x2="38" y2="42" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={p.rimLight} />
            <stop offset="52%" stopColor={p.wing} />
            <stop offset="100%" stopColor={p.rimDark} />
          </linearGradient>
          <radialGradient id={`${uid}_core`} cx="45%" cy="34%" r="65%">
            <stop offset="0%" stopColor={p.coreTop} />
            <stop offset="55%" stopColor={p.coreMid} />
            <stop offset="100%" stopColor={p.coreBot} />
          </radialGradient>
          <linearGradient id={`${uid}_wingL`} x1="0" y1="12" x2="18" y2="32" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFBEB" />
            <stop offset="48%" stopColor={p.rimMid} />
            <stop offset="100%" stopColor={p.rimDark} />
          </linearGradient>
          <linearGradient id={`${uid}_wingR`} x1="48" y1="12" x2="30" y2="32" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFBEB" />
            <stop offset="48%" stopColor={p.rimMid} />
            <stop offset="100%" stopColor={p.rimDark} />
          </linearGradient>
        </defs>

        {/* Plump Rounded Feathered Wings */}
        {safeLvl >= 10 ? (
          <>
            <path
              d="M12 16 Q1.5 10 2.5 17.5 Q6.5 21 3 24 Q8 27 6 30 Q10.5 31.5 14.5 29.5 Z"
              fill={`url(#${uid}_wingL)`}
              stroke={p.rimDark}
              strokeWidth="0.95"
              strokeLinejoin="round"
            />
            <path
              d="M36 16 Q46.5 10 45.5 17.5 Q41.5 21 45 24 Q40 27 42 30 Q37.5 31.5 33.5 29.5 Z"
              fill={`url(#${uid}_wingR)`}
              stroke={p.rimDark}
              strokeWidth="0.95"
              strokeLinejoin="round"
            />
            {/* Puffy Top Crown */}
            <path
              d="M15.5 10.5 Q17 3 20 5 Q22 7.5 24 3 Q26 7.5 28 5 Q31 3 32.5 10.5 Z"
              fill={`url(#${uid}_rim)`}
              stroke="#7C2D12"
              strokeWidth="0.95"
              strokeLinejoin="round"
            />
            <circle cx="24" cy="3.8" r="1.9" fill="#FEF08A" stroke="#B45309" strokeWidth="0.65" />
          </>
        ) : (
          <>
            {safeLvl >= 3 && (
              <>
                <path
                  d="M12 17.5 Q4 13.5 4.5 19.5 Q7.5 22.5 6.5 25.5 Q10 27.5 13 26 Z"
                  fill={`url(#${uid}_wingL)`}
                  stroke={p.rimDark}
                  strokeWidth="0.8"
                  strokeLinejoin="round"
                />
                <path
                  d="M36 17.5 Q44 13.5 43.5 19.5 Q40.5 22.5 41.5 25.5 Q38 27.5 35 26 Z"
                  fill={`url(#${uid}_wingR)`}
                  stroke={p.rimDark}
                  strokeWidth="0.8"
                  strokeLinejoin="round"
                />
              </>
            )}
            {/* Rounded Gem Crest */}
            <path
              d="M24 4.5 Q28 7.5 28.5 10.5 Q24 12.5 19.5 10.5 Q20 7.5 24 4.5 Z"
              fill={p.gem}
              stroke={p.rimDark}
              strokeWidth="0.85"
              strokeLinejoin="round"
            />
          </>
        )}

        {/* Chubby Cushion Shield Outer Rim ("Fula Fula") */}
        <path
          d="M24 7.5 Q33 9 38.5 14 Q40.5 22.5 37.5 31 Q31.5 38.5 24 42 Q16.5 38.5 10.5 31 Q7.5 22.5 9.5 14 Q15 9 24 7.5 Z"
          fill={`url(#${uid}_rim)`}
          stroke="#FFFFFF"
          strokeOpacity="0.9"
          strokeWidth="1.15"
          strokeLinejoin="round"
        />

        {/* Puffy Inner 3D Dome */}
        <path
          d="M24 11.2 Q31 12.4 35.2 16.4 Q36.8 23 34.4 29.4 Q29.5 35.2 24 38.2 Q18.5 35.2 13.6 29.4 Q11.2 23 12.8 16.4 Q17 12.4 24 11.2 Z"
          fill={`url(#${uid}_core)`}
          stroke={p.rimLight}
          strokeOpacity="0.55"
          strokeWidth="0.85"
          strokeLinejoin="round"
        />

        {/* Glossy 3D Cushion Highlight */}
        <path
          d="M15 17 Q24 12 33 17 Q24 21.5 15 17 Z"
          fill="#FFFFFF"
          fillOpacity="0.32"
        />
        <ellipse cx="19" cy="14.6" rx="2.6" ry="1" transform="rotate(-16 19 14.6)" fill="#FFFFFF" fillOpacity="0.58" />

        {/* Bottom Ribbon Point on Lv 10+ */}
        {safeLvl >= 10 && (
          <path
            d="M20.5 38.5 Q24 44 27.5 38.5 Z"
            fill="#FDE047"
            stroke="#92400E"
            strokeWidth="0.75"
            strokeLinejoin="round"
          />
        )}

        {/* Crisp Centered Level Number */}
        <text
          x="24"
          y="25.2"
          textAnchor="middle"
          dominantBaseline="central"
          fill={p.text}
          fontWeight="900"
          fontSize={safeLvl >= 10 ? 12.5 : sz.fontSize}
          fontFamily="ui-sans-serif, system-ui, sans-serif"
          style={{ paintOrder: 'stroke', stroke: p.rimDark, strokeWidth: 2.2, strokeLinejoin: 'round' }}
        >
          {safeLvl}
        </text>
      </svg>
    </span>
  );
}
