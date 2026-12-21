import { VipBadge } from './VipBadge';

export interface VipEntryEvent {
  id: string;
  userId: string;
  displayName: string;
  photoURL?: string;
  vipLevel: number;
  timestamp: number;
}

interface VipEntryBannerProps {
  entry: VipEntryEvent;
  mode?: 'live' | 'preview';
  className?: string;
}

interface VipBannerTheme {
  ribbonGradient: string;
  tailFanGradient?: string;
  wavePrimary?: string;
  waveSecondary?: string;
  edgeGlow: string;
  borderLine: string;
  textShadow: string;
  accentColor: string;
  sparkleColors: string[];
  bokehColors: string[];
  durationSec: number;
  shape: 'straight' | 'flared' | 'comet3d';
  hasNeonWaves: boolean;
  hasWingShards: boolean;
}

export function getVipEntryTheme(vipLevel: number): VipBannerTheme {
  if (vipLevel >= 11) {
    // VIP11–12: Iridescent Rainbow Gold-Pink-Violet-Cyan 3D Galaxy Comet
    return {
      ribbonGradient:
        'linear-gradient(90deg, rgba(251,146,60,0.92) 0%, rgba(244,63,94,0.88) 24%, rgba(217,70,239,0.84) 50%, rgba(99,102,241,0.72) 74%, rgba(34,211,238,0.34) 90%, rgba(34,211,238,0) 100%)',
      tailFanGradient:
        'conic-gradient(from 168deg at 0% 50%, rgba(34,211,238,0) 0deg, rgba(168,85,247,0.42) 10deg, rgba(244,114,182,0.48) 22deg, rgba(251,191,36,0.38) 34deg, rgba(255,255,255,0) 46deg)',
      wavePrimary: 'rgba(254,240,138,0.86)',
      waveSecondary: 'rgba(103,232,249,0.78)',
      edgeGlow: 'rgba(217,70,239,0.3)',
      borderLine: 'rgba(254,240,138,0.56)',
      textShadow: '0 1px 4px rgba(59,7,100,0.7)',
      accentColor: '#FEF08A',
      sparkleColors: ['#FFFFFF', '#FEF08A', '#F472B6', '#67E8F9', '#C084FC'],
      bokehColors: ['rgba(244,114,182,0.46)', 'rgba(253,224,71,0.42)', 'rgba(56,189,248,0.42)'],
      durationSec: 4.8,
      shape: 'comet3d',
      hasNeonWaves: true,
      hasWingShards: true,
    };
  }
  if (vipLevel >= 9) {
    // VIP9–10: Fiery Crimson-Orange-Gold-Magenta Flared Comet
    return {
      ribbonGradient:
        'linear-gradient(90deg, rgba(249,115,22,0.92) 0%, rgba(250,204,21,0.86) 24%, rgba(244,63,94,0.86) 52%, rgba(236,72,153,0.58) 78%, rgba(56,189,248,0) 100%)',
      tailFanGradient:
        'conic-gradient(from 165deg at 0% 50%, rgba(56,189,248,0) 0deg, rgba(236,72,153,0.4) 12deg, rgba(251,146,60,0.44) 24deg, rgba(253,224,71,0.38) 36deg, rgba(255,255,255,0) 48deg)',
      wavePrimary: 'rgba(254,240,138,0.82)',
      waveSecondary: 'rgba(251,113,133,0.72)',
      edgeGlow: 'rgba(244,63,94,0.28)',
      borderLine: 'rgba(251,191,36,0.52)',
      textShadow: '0 1px 4px rgba(136,19,55,0.65)',
      accentColor: '#FDE047',
      sparkleColors: ['#FFFFFF', '#FDE047', '#FB923C', '#F472B6'],
      bokehColors: ['rgba(251,146,60,0.42)', 'rgba(244,63,94,0.4)', 'rgba(253,224,71,0.38)'],
      durationSec: 4.5,
      shape: 'comet3d',
      hasNeonWaves: true,
      hasWingShards: false,
    };
  }
  if (vipLevel >= 7) {
    // VIP7–8: Radiant Sunburst Gold, Amber & Rose Flared Wedge
    return {
      ribbonGradient:
        'linear-gradient(90deg, rgba(251,191,36,0.92) 0%, rgba(245,158,11,0.88) 34%, rgba(244,63,94,0.6) 68%, rgba(168,85,247,0.2) 86%, rgba(234,88,12,0) 100%)',
      tailFanGradient:
        'conic-gradient(from 168deg at 0% 50%, rgba(234,88,12,0) 0deg, rgba(244,114,182,0.32) 14deg, rgba(253,224,71,0.38) 26deg, rgba(255,255,255,0) 40deg)',
      wavePrimary: 'rgba(254,249,195,0.75)',
      edgeGlow: 'rgba(245,158,11,0.26)',
      borderLine: 'rgba(253,224,71,0.5)',
      textShadow: '0 1px 4px rgba(120,53,15,0.6)',
      accentColor: '#FEF08A',
      sparkleColors: ['#FFFFFF', '#FEF08A', '#FB923C', '#F9A8D4'],
      bokehColors: ['rgba(253,224,71,0.42)', 'rgba(249,115,22,0.36)', 'rgba(244,114,182,0.36)'],
      durationSec: 4.2,
      shape: 'flared',
      hasNeonWaves: false,
      hasWingShards: false,
    };
  }
  if (vipLevel >= 5) {
    // VIP5–6: Vivid Orchid-Magenta, Violet & Electric Pink Ribbon + Neon Waves
    return {
      ribbonGradient:
        'linear-gradient(90deg, rgba(244,114,182,0.92) 0%, rgba(217,70,239,0.88) 36%, rgba(124,58,237,0.66) 70%, rgba(56,189,248,0.22) 88%, rgba(147,51,234,0) 100%)',
      wavePrimary: 'rgba(244,114,182,0.88)',
      waveSecondary: 'rgba(103,232,249,0.72)',
      edgeGlow: 'rgba(217,70,239,0.26)',
      borderLine: 'rgba(244,114,182,0.48)',
      textShadow: '0 1px 4px rgba(88,28,135,0.6)',
      accentColor: '#F5D0FE',
      sparkleColors: ['#FFFFFF', '#F5D0FE', '#F472B6', '#67E8F9'],
      bokehColors: ['rgba(232,121,249,0.38)', 'rgba(244,114,182,0.36)', 'rgba(56,189,248,0.32)'],
      durationSec: 3.9,
      shape: 'straight',
      hasNeonWaves: true,
      hasWingShards: false,
    };
  }
  if (vipLevel >= 3) {
    // VIP3–4: Electric Cyan-Azure-Indigo Sky Streak
    return {
      ribbonGradient:
        'linear-gradient(90deg, rgba(34,211,238,0.92) 0%, rgba(14,165,233,0.88) 36%, rgba(79,70,229,0.52) 74%, rgba(168,85,247,0.16) 90%, rgba(2,132,199,0) 100%)',
      edgeGlow: 'rgba(56,189,248,0.24)',
      borderLine: 'rgba(165,243,252,0.5)',
      textShadow: '0 1px 3px rgba(7,89,133,0.6)',
      accentColor: '#E0F2FE',
      sparkleColors: ['#FFFFFF', '#67E8F9', '#38BDF8', '#C4B5FD'],
      bokehColors: ['rgba(56,189,248,0.4)', 'rgba(165,243,252,0.38)', 'rgba(129,140,248,0.34)'],
      durationSec: 3.6,
      shape: 'straight',
      hasNeonWaves: false,
      hasWingShards: false,
    };
  }
  // VIP1–2: Bright Emerald-Aqua-Cyan Glide
  return {
    ribbonGradient:
      'linear-gradient(90deg, rgba(52,211,153,0.9) 0%, rgba(16,185,129,0.84) 38%, rgba(6,182,212,0.48) 74%, rgba(5,150,105,0) 100%)',
    edgeGlow: 'rgba(52,211,153,0.2)',
    borderLine: 'rgba(167,243,208,0.44)',
    textShadow: '0 1px 3px rgba(6,78,59,0.55)',
    accentColor: '#D1FAE5',
    sparkleColors: ['#FFFFFF', '#A7F3D0', '#34D399', '#67E8F9'],
    bokehColors: ['rgba(52,211,153,0.34)', 'rgba(34,211,238,0.3)'],
    durationSec: 3.4,
    shape: 'straight',
    hasNeonWaves: false,
    hasWingShards: false,
  };
}

function DiamondStar({ size, color, style }: { size: number; color: string; style?: React.CSSProperties }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      style={style}
      className="pointer-events-none shrink-0"
    >
      <path
        d="M12 0 L14.5 9.5 L24 12 L14.5 14.5 L12 24 L9.5 14.5 L0 12 L9.5 9.5 Z"
        fill={color}
      />
    </svg>
  );
}

export function VipEntryBanner({ entry, mode = 'live', className = '' }: VipEntryBannerProps) {
  const safeLvl = Math.max(1, Math.min(12, Math.floor(entry.vipLevel || 1)));
  const theme = getVipEntryTheme(safeLvl);
  const isPreview = mode === 'preview';

  // All sparkles start AFTER the VIP badge (>= 34% across width) and flow to the right
  const sparkPositions = isPreview
    ? [
        { left: '44%', top: '12%', size: 8, delay: '0s' },
        { left: '66%', top: '68%', size: 9, delay: '0.45s' },
        { left: '84%', top: '20%', size: 7, delay: '0.9s' },
      ]
    : [
        { left: '38%', top: '6%', size: 11, delay: '0.15s' },
        { left: '54%', top: '76%', size: 10, delay: '0.4s' },
        { left: '68%', top: '2%', size: 12, delay: '0.6s' },
        { left: '80%', top: '68%', size: 11, delay: '0.25s' },
        { left: '90%', top: '28%', size: 13, delay: '0.75s' },
      ];

  // Bokeh orbs strictly inside the trailing tail AFTER the VIP badge
  const bokehPositions = [
    { left: '56%', top: '22%', size: 12, delay: '0.1s' },
    { left: '70%', top: '58%', size: 15, delay: '0.5s' },
    { left: '82%', top: '20%', size: 11, delay: '0.8s' },
  ];

  const tailOriginLeft = isPreview ? 18 : 26;

  return (
    <div
      className={`pointer-events-none select-none relative flex items-center ${
        isPreview
          ? 'w-full h-11 overflow-visible'
          : 'w-full max-w-[348px] h-[54px] animate-vip-entry-slide'
      } ${className}`}
      style={
        isPreview
          ? undefined
          : ({ '--vip-dur': `${theme.durationSec}s` } as React.CSSProperties)
      }
    >
      {/* Trailing Effects Container: Starts strictly AFTER VIP badge center-right edge */}
      <div
        className="absolute inset-y-0 right-0 flex items-center overflow-visible"
        style={{ left: `${tailOriginLeft}px` }}
      >
        {/* Flared 3D Comet Fan Tail for VIP7–12 (flows strictly right from origin 0%) */}
        {(theme.shape === 'flared' || theme.shape === 'comet3d') && theme.tailFanGradient && (
          <div
            className={`absolute left-0 top-1/2 -translate-y-1/2 pointer-events-none animate-vip-wing-pulse ${
              isPreview ? 'w-[96%] h-[44px]' : 'w-[100%] h-[78px]'
            }`}
            style={{
              background: theme.tailFanGradient,
              filter: 'blur(1.5px)',
              opacity: safeLvl >= 11 ? 0.85 : 0.72,
              clipPath: 'polygon(0% 34%, 100% 0%, 100% 100%, 0% 66%)',
            }}
          />
        )}

        {/* Crisp 3D Feathered Galaxy Wing Shards for VIP11–12 (starts after badge) */}
        {theme.hasWingShards && (
          <>
            <div
              className={`absolute left-1 top-1 pointer-events-none animate-vip-wing-pulse ${
                isPreview ? 'w-[78%] h-3 -rotate-6' : 'w-[86%] h-5 -rotate-6'
              }`}
              style={{
                background:
                  'linear-gradient(90deg, rgba(254,240,138,0.68) 0%, rgba(244,114,182,0.42) 48%, rgba(168,85,247,0.12) 85%, transparent 100%)',
                filter: 'blur(1.5px)',
                borderRadius: '9999px',
              }}
            />
            <div
              className={`absolute left-1 bottom-1 pointer-events-none animate-vip-wing-pulse ${
                isPreview ? 'w-[78%] h-3 rotate-6' : 'w-[86%] h-5 rotate-6'
              }`}
              style={{
                background:
                  'linear-gradient(90deg, rgba(251,146,60,0.64) 0%, rgba(168,85,247,0.42) 50%, rgba(56,189,248,0.15) 85%, transparent 100%)',
                filter: 'blur(1.5px)',
                borderRadius: '9999px',
                animationDelay: '0.35s',
              }}
            />
          </>
        )}

        {/* Main Ribbon Streamer (starts right behind badge, NO left curve sticking out ahead) */}
        <div
          className={`relative flex items-center w-full overflow-hidden ${
            isPreview
              ? 'h-[30px] pl-6 pr-8'
              : 'h-[38px] pl-7 pr-14'
          }`}
          style={{
            background: theme.ribbonGradient,
            boxShadow: `0 2px 10px ${theme.edgeGlow}, inset 0 1px 0 ${theme.borderLine}`,
            clipPath:
              theme.shape === 'comet3d'
                ? 'polygon(0% 10%, 100% 0%, 94% 100%, 0% 90%)'
                : theme.shape === 'flared'
                  ? 'polygon(0% 14%, 100% 4%, 96% 96%, 0% 86%)'
                  : 'polygon(0% 0%, 100% 0%, 96% 100%, 0% 100%)',
          }}
        >
          {/* Glossy Specular Sheen Beam */}
          <div
            className="absolute inset-y-0 w-1/3 pointer-events-none animate-vip-sheen-sweep"
            style={{
              background:
                'linear-gradient(105deg, transparent 0%, rgba(255,255,255,0.42) 50%, transparent 100%)',
            }}
          />

          {/* Intersecting Neon Waves (VIP5–6 & VIP9–12) */}
          {theme.hasNeonWaves && theme.wavePrimary && (
            <svg
              viewBox="0 0 300 44"
              preserveAspectRatio="none"
              className="absolute inset-0 w-full h-full pointer-events-none opacity-80"
            >
              <path
                d="M 0 32 Q 80 4 175 26 T 300 10"
                stroke={theme.wavePrimary}
                strokeWidth="1.8"
                fill="none"
                strokeLinecap="round"
              />
              {theme.waveSecondary && (
                <path
                  d="M 0 12 Q 95 40 190 14 T 300 32"
                  stroke={theme.waveSecondary}
                  strokeWidth="1.2"
                  fill="none"
                  strokeLinecap="round"
                />
              )}
            </svg>
          )}

          {/* Username Only on Stream (clean Jackaroo look matching all 6 videos) */}
          <div className="relative z-10 min-w-0 flex items-center gap-1.5">
            <span
              className={`font-display font-extrabold text-white truncate tracking-wide ${
                isPreview ? 'text-[12px]' : 'text-[14px]'
              }`}
              style={{ textShadow: theme.textShadow }}
            >
              {entry.displayName}
            </span>
          </div>
        </div>
      </div>

      {/* Front-Edge VIP Shield Crest Badge (Positioned FIRST at left-0 so ribbon flows ONLY behind/after it) */}
      <div className="relative z-20 shrink-0 flex items-center">
        <VipBadge level={safeLvl} size={isPreview ? 'sm' : 'md'} glow={safeLvl >= 7} />
      </div>

      {/* Drifting Bokeh Orbs inside trailing tail (VIP3–12) */}
      {safeLvl >= 3 &&
        bokehPositions.map((b, idx) => (
          <span
            key={idx}
            className="absolute rounded-full pointer-events-none animate-vip-bokeh-drift"
            style={{
              left: b.left,
              top: b.top,
              width: isPreview ? b.size * 0.52 : b.size,
              height: isPreview ? b.size * 0.52 : b.size,
              background: theme.bokehColors[idx % theme.bokehColors.length],
              filter: 'blur(0.8px)',
              animationDelay: b.delay,
            }}
          />
        ))}

      {/* Twinkling 4-Point Diamond Stars strictly after VIP badge */}
      {sparkPositions.map((s, idx) => (
        <DiamondStar
          key={idx}
          size={s.size}
          color={theme.sparkleColors[idx % theme.sparkleColors.length]}
          style={{
            position: 'absolute',
            left: s.left,
            top: s.top,
            animation: `vip-star-twinkle ${1.4 + (idx % 3) * 0.35}s ease-in-out ${s.delay} infinite`,
            filter: `drop-shadow(0 0 2px ${theme.edgeGlow})`,
          }}
        />
      ))}
    </div>
  );
}
