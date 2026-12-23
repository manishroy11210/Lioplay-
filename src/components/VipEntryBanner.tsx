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

export type VipEntryTierId = 'none' | 'green' | 'blue' | 'purple' | 'red' | 'mythic';

interface VipPalette {
  tierId: VipEntryTierId;
  tierLabel: string;
  durationSec: number;
  isSlim: boolean;
  // Sweeping outer crescent shell gradient
  shellStops: [string, string, string, string];
  // Main intense luminous core gradient
  coreStops: [string, string, string, string, string];
  // Extra moving color texture sheen overlay stops
  textureStops: [string, string, string];
  // Upper/lower thin translucent halo sheen curves
  rimTop: string;
  rimBottom: string;
  // Intertwining silk wave colors
  waveA: [string, string, string];
  waveB: [string, string, string];
  waveC: [string, string, string];
  laserColor: string;
  // Left badge halo & drop shadow
  badgeHalo: string;
  badgeShadow: string;
  // Soft bokeh orb colors
  bokeh: [string, string, string, string, string];
  // 4-point crisp diamond stars
  starLeftBottom: string;
  starRight: string;
  // Text glow
  textShadow: string;
}

export function getVipEntryTheme(vipLevel: number): VipPalette {
  const lvl = Math.max(1, Math.min(12, Math.floor(vipLevel || 1)));

  if (lvl <= 1) {
    return {
      tierId: 'none',
      tierLabel: 'No Entry Effect',
      durationSec: 0,
      isSlim: true,
      shellStops: ['#000000', '#000000', '#000000', '#000000'],
      coreStops: ['#000000', '#000000', '#000000', '#000000', '#000000'],
      textureStops: ['#000000', '#000000', '#000000'],
      rimTop: 'transparent',
      rimBottom: 'transparent',
      waveA: ['transparent', 'transparent', 'transparent'],
      waveB: ['transparent', 'transparent', 'transparent'],
      waveC: ['transparent', 'transparent', 'transparent'],
      laserColor: 'transparent',
      badgeHalo: 'transparent',
      badgeShadow: 'none',
      bokeh: ['transparent', 'transparent', 'transparent', 'transparent', 'transparent'],
      starLeftBottom: 'transparent',
      starRight: 'transparent',
      textShadow: 'none',
    };
  }

  // VIP 2, 3 — SLIM GREEN (Rich emerald + lime-gold + mint-aqua texture)
  if (lvl <= 3) {
    return {
      tierId: 'green',
      tierLabel: 'Green',
      durationSec: 4.9,
      isSlim: true,
      shellStops: ['#D9F99D', '#10B981', '#047857', '#06B6D4'],
      coreStops: ['#ECFDF5', '#A3E635', '#10B981', '#059669', '#22D3EE'],
      textureStops: ['#FEF9C3', '#34D399', '#67E8F9'],
      rimTop: '#D9F99D',
      rimBottom: '#2DD4BF',
      waveA: ['#FEF9C3', '#86EFAC', '#2DD4BF'],
      waveB: ['#FFFFFF', '#34D399', '#10B981'],
      waveC: ['#67E8F9', '#2DD4BF', '#A3E635'],
      laserColor: '#ECFDF5',
      badgeHalo: 'rgba(134,239,172,0.95)',
      badgeShadow: 'rgba(16,185,129,0.82)',
      bokeh: ['#D9F99D', '#D1FAE5', '#34D399', '#6EE7B7', '#67E8F9'],
      starLeftBottom: '#FEF08A',
      starRight: '#FFFFFF',
      textShadow: '0 1px 6px rgba(6,78,59,0.9), 0 0 11px rgba(167,243,208,0.68)',
    };
  }

  // VIP 4, 5 — SLIM BLUE (Electric cyan + sapphire + ice-violet texture)
  if (lvl <= 5) {
    return {
      tierId: 'blue',
      tierLabel: 'Blue',
      durationSec: 5.0,
      isSlim: true,
      shellStops: ['#CFFAFE', '#38BDF8', '#1D4ED8', '#818CF8'],
      coreStops: ['#F0F9FF', '#67E8F9', '#0EA5E9', '#2563EB', '#A78BFA'],
      textureStops: ['#FFFFFF', '#38BDF8', '#C4B5FD'],
      rimTop: '#BAE6FD',
      rimBottom: '#818CF8',
      waveA: ['#E0F2FE', '#67E8F9', '#818CF8'],
      waveB: ['#FFFFFF', '#38BDF8', '#A78BFA'],
      waveC: ['#22D3EE', '#60A5FA', '#C4B5FD'],
      laserColor: '#F0F9FF',
      badgeHalo: 'rgba(125,211,252,0.95)',
      badgeShadow: 'rgba(14,165,233,0.86)',
      bokeh: ['#BAE6FD', '#E0F2FE', '#60A5FA', '#C4B5FD', '#67E8F9'],
      starLeftBottom: '#E0F2FE',
      starRight: '#FFFFFF',
      textShadow: '0 1px 6px rgba(12,74,110,0.9), 0 0 11px rgba(186,230,253,0.68)',
    };
  }

  // VIP 6, 7 — FULL PURPLE (Violet + hot magenta + orchid-cyan texture)
  if (lvl <= 7) {
    return {
      tierId: 'purple',
      tierLabel: 'Purple',
      durationSec: 5.1,
      isSlim: false,
      shellStops: ['#F5D0FE', '#A855F7', '#6D28D9', '#38BDF8'],
      coreStops: ['#FAF5FF', '#F0ABFC', '#A855F7', '#9333EA', '#EC4899'],
      textureStops: ['#FEF08A', '#E879F9', '#67E8F9'],
      rimTop: '#F0ABFC',
      rimBottom: '#818CF8',
      waveA: ['#FAE8FF', '#F0ABFC', '#67E8F9'],
      waveB: ['#FFFFFF', '#E879F9', '#C084FC'],
      waveC: ['#C084FC', '#818CF8', '#67E8F9'],
      laserColor: '#FAE8FF',
      badgeHalo: 'rgba(216,180,254,0.95)',
      badgeShadow: 'rgba(168,85,247,0.86)',
      bokeh: ['#F0ABFC', '#E9D5FF', '#E879F9', '#F5D0FE', '#A5F3FC'],
      starLeftBottom: '#FEF08A',
      starRight: '#FFFFFF',
      textShadow: '0 1px 6px rgba(59,7,100,0.9), 0 0 12px rgba(240,171,252,0.7)',
    };
  }

  // VIP 8, 9 — FULL RED (Crimson + ruby + molten gold-rose texture)
  if (lvl <= 9) {
    return {
      tierId: 'red',
      tierLabel: 'Red',
      durationSec: 5.2,
      isSlim: false,
      shellStops: ['#FEF08A', '#EF4444', '#B91C1C', '#F43F5E'],
      coreStops: ['#FFF1F2', '#FDBA74', '#EF4444', '#DC2626', '#F472B6'],
      textureStops: ['#FEF08A', '#FB7185', '#FDE047'],
      rimTop: '#FECACA',
      rimBottom: '#FB7185',
      waveA: ['#FEF08A', '#FDBA74', '#FB7185'],
      waveB: ['#FFFFFF', '#FB7185', '#F43F5E'],
      waveC: ['#F43F5E', '#FB923C', '#FDA4AF'],
      laserColor: '#FEF9C3',
      badgeHalo: 'rgba(252,165,165,0.95)',
      badgeShadow: 'rgba(239,68,68,0.88)',
      bokeh: ['#FECACA', '#FEF08A', '#FB7185', '#FDBA74', '#FFE4E6'],
      starLeftBottom: '#FEF08A',
      starRight: '#FFFFFF',
      textShadow: '0 1px 6px rgba(127,29,29,0.92), 0 0 12px rgba(254,202,202,0.68)',
    };
  }

  // VIP 10, 11, 12 — FULL MYTHIC (Exact video_20261223_145929_86abc7fc.mp4 palette + extra sheen texture)
  return {
    tierId: 'mythic',
    tierLabel: 'Mythic',
    durationSec: 5.4,
    isSlim: false,
    shellStops: ['#A7F3D0', '#FDE047', '#F43F5E', '#38BDF8'],
    coreStops: ['#FEF9C3', '#FACC15', '#FB923C', '#F43F5E', '#38BDF8'],
    textureStops: ['#FEF9C3', '#F472B6', '#67E8F9'],
    rimTop: '#D9F99D',
    rimBottom: '#67E8F9',
    waveA: ['#FEF9C3', '#FACC15', '#F472B6'],
    waveB: ['#FFFFFF', '#FB7185', '#E879F9'],
    waveC: ['#67E8F9', '#38BDF8', '#C084FC'],
    laserColor: '#FEF9C3',
    badgeHalo: 'rgba(254,240,138,0.96)',
    badgeShadow: 'rgba(251,146,60,0.88)',
    bokeh: ['#FDE047', '#FEF9C3', '#F472B6', '#FDA4AF', '#BAE6FD'],
    starLeftBottom: '#FEF08A',
    starRight: '#FFFFFF',
    textShadow: '0 1px 6px rgba(124,45,18,0.84), 0 0 12px rgba(255,255,255,0.72)',
  };
}

function DiamondStar4({
  size,
  color,
  style,
  className = '',
}: {
  size: number;
  color: string;
  style?: React.CSSProperties;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      style={style}
      className={`pointer-events-none shrink-0 ${className}`}
    >
      <path
        d="M18 0 L20.2 15.2 L36 18 L20.2 20.8 L18 36 L15.8 20.8 L0 18 L15.8 15.2 Z"
        fill={color}
      />
      <circle cx="18" cy="18" r="2.8" fill="#FFFFFF" />
    </svg>
  );
}

export function VipEntryBanner({ entry, mode = 'live', className = '' }: VipEntryBannerProps) {
  const safeLvl = Math.max(1, Math.min(12, Math.floor(entry.vipLevel || 1)));
  const p = getVipEntryTheme(safeLvl);
  const isPreview = mode === 'preview';

  // VIP 1 has NO entry animation
  if (p.tierId === 'none') {
    return null;
  }

  const slim = p.isSlim;
  const uid = `vm_${safeLvl}_${mode}`;

  // Slimmer vertical proportions for VIP 2, 3, 4, 5
  const heightClass = isPreview
    ? slim
      ? 'h-[34px]'
      : 'h-[54px]'
    : slim
      ? 'h-[66px]'
      : 'h-[108px]';

  // Floating rising spark embers moving steadily left -> right across banner
  const embers = [
    { left: '28%', top: '34%', s: 3.5, delay: '0s', col: p.textureStops[0] },
    { left: '42%', top: '66%', s: 3, delay: '0.4s', col: '#FFFFFF' },
    { left: '54%', top: '28%', s: 4, delay: '0.75s', col: p.textureStops[2] },
    { left: '62%', top: '62%', s: 3.5, delay: '1.1s', col: p.textureStops[1] },
    { left: '70%', top: '32%', s: 3, delay: '0.25s', col: '#FFFFFF' },
    { left: '78%', top: '58%', s: 3.5, delay: '0.9s', col: p.textureStops[0] },
    { left: '48%', top: '48%', s: 2.8, delay: '1.35s', col: p.textureStops[2] },
  ];

  // Crisp extra horizontal running streaks
  const streaks = [
    { left: '22%', top: '24%', w: isPreview ? 32 : 70, d: '0.1s', c: p.textureStops[0] },
    { left: '44%', top: '76%', w: isPreview ? 38 : 84, d: '0.65s', c: p.textureStops[2] },
    { left: '58%', top: '40%', w: isPreview ? 30 : 66, d: '1.15s', c: '#FFFFFF' },
  ];

  return (
    <div
      className={`pointer-events-none select-none relative flex items-center overflow-visible ${heightClass} ${
        isPreview ? 'w-full' : 'w-[98%] max-w-[460px] animate-vip-ref-enter'
      } ${className}`}
      style={
        isPreview
          ? undefined
          : ({ '--vip-dur': `${p.durationSec}s` } as React.CSSProperties)
      }
    >
      {/* Full Sweeping Comet Banner SVG */}
      <svg
        viewBox="0 0 500 130"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full pointer-events-none overflow-visible"
      >
        <defs>
          {/* Outer crescent wing shell */}
          <linearGradient id={`${uid}_shell`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={p.shellStops[0]} stopOpacity="0" />
            <stop offset="12%" stopColor={p.shellStops[0]} stopOpacity="0.54" />
            <stop offset="32%" stopColor={p.shellStops[1]} stopOpacity="0.58" />
            <stop offset="68%" stopColor={p.shellStops[2]} stopOpacity="0.52" />
            <stop offset="88%" stopColor={p.shellStops[3]} stopOpacity="0.38" />
            <stop offset="100%" stopColor={p.shellStops[3]} stopOpacity="0" />
          </linearGradient>

          {/* Main intense glowing body */}
          <linearGradient id={`${uid}_core`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={p.coreStops[0]} stopOpacity="0" />
            <stop offset="12%" stopColor={p.coreStops[0]} stopOpacity="0.98" />
            <stop offset="28%" stopColor={p.coreStops[1]} stopOpacity="0.96" />
            <stop offset="48%" stopColor={p.coreStops[2]} stopOpacity="0.94" />
            <stop offset="68%" stopColor={p.coreStops[3]} stopOpacity="0.86" />
            <stop offset="84%" stopColor={p.coreStops[4]} stopOpacity="0.48" />
            <stop offset="100%" stopColor={p.coreStops[4]} stopOpacity="0" />
          </linearGradient>

          {/* Extra scrolling iridescent texture shimmer gradient */}
          <linearGradient id={`${uid}_tex`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={p.textureStops[0]} stopOpacity="0" />
            <stop offset="32%" stopColor={p.textureStops[0]} stopOpacity="0.72" />
            <stop offset="52%" stopColor="#FFFFFF" stopOpacity="0.92" />
            <stop offset="72%" stopColor={p.textureStops[2]} stopOpacity="0.72" />
            <stop offset="100%" stopColor={p.textureStops[1]} stopOpacity="0" />
          </linearGradient>

          {/* Upper crescent edge rim */}
          <linearGradient id={`${uid}_rimT`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={p.rimTop} stopOpacity="0" />
            <stop offset="18%" stopColor={p.rimTop} stopOpacity="0.88" />
            <stop offset="56%" stopColor={p.rimBottom} stopOpacity="0.72" />
            <stop offset="84%" stopColor={p.coreStops[4]} stopOpacity="0.52" />
            <stop offset="100%" stopColor={p.coreStops[4]} stopOpacity="0" />
          </linearGradient>

          {/* Intertwining silk wave gradients */}
          <linearGradient id={`${uid}_wA`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={p.waveA[0]} stopOpacity="0" />
            <stop offset="22%" stopColor={p.waveA[0]} stopOpacity="0.98" />
            <stop offset="58%" stopColor={p.waveA[1]} stopOpacity="0.95" />
            <stop offset="86%" stopColor={p.waveA[2]} stopOpacity="0.65" />
            <stop offset="100%" stopColor={p.waveA[2]} stopOpacity="0" />
          </linearGradient>

          <linearGradient id={`${uid}_wB`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={p.waveB[0]} stopOpacity="0" />
            <stop offset="20%" stopColor={p.waveB[1]} stopOpacity="0.96" />
            <stop offset="56%" stopColor={p.waveB[0]} stopOpacity="1" />
            <stop offset="84%" stopColor={p.waveB[2]} stopOpacity="0.72" />
            <stop offset="100%" stopColor={p.waveB[2]} stopOpacity="0" />
          </linearGradient>

          <linearGradient id={`${uid}_wC`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={p.waveC[0]} stopOpacity="0" />
            <stop offset="30%" stopColor={p.waveC[2]} stopOpacity="0.9" />
            <stop offset="68%" stopColor={p.waveC[1]} stopOpacity="0.94" />
            <stop offset="92%" stopColor={p.waveC[0]} stopOpacity="0.52" />
            <stop offset="100%" stopColor={p.waveC[0]} stopOpacity="0" />
          </linearGradient>

          <linearGradient id={`${uid}_laser`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={p.laserColor} stopOpacity="0" />
            <stop offset="46%" stopColor={p.laserColor} stopOpacity="0.92" />
            <stop offset="78%" stopColor="#FFFFFF" stopOpacity="1" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>

          {/* Clip path matching the comet core for scrolling color texture */}
          <clipPath id={`${uid}_coreClip`}>
            <path d="M 38 66 C 72 28, 160 22, 282 34 C 350 40, 404 42, 476 34 L 476 96 C 404 88, 350 90, 282 96 C 160 108, 72 102, 38 66 Z" />
          </clipPath>

          {/* Subtle diagonal glossy energy stripe texture pattern */}
          <pattern id={`${uid}_diagTex`} width="28" height="28" patternUnits="userSpaceOnUse" patternTransform="rotate(28)">
            <rect width="10" height="28" fill="#FFFFFF" opacity="0.14" />
            <rect x="14" width="3" height="28" fill={p.textureStops[0]} opacity="0.22" />
          </pattern>

          {/* Soft glow blur filters */}
          <filter id={`${uid}_blurLg`} x="-10%" y="-25%" width="120%" height="150%">
            <feGaussianBlur stdDeviation={slim ? '4.8' : '6.5'} />
          </filter>
          <filter id={`${uid}_blurMd`} x="-10%" y="-25%" width="120%" height="150%">
            <feGaussianBlur stdDeviation={slim ? '2.4' : '3.2'} />
          </filter>
          <filter id={`${uid}_blurSm`} x="-10%" y="-25%" width="120%" height="150%">
            <feGaussianBlur stdDeviation="1.3" />
          </filter>
        </defs>

        {/* 1. Outer Swept Crescent Comet Shell */}
        <path
          d="M 18 66 C 58 14, 152 6, 286 24 C 362 34, 422 22, 492 4 L 492 126 C 420 106, 360 96, 286 106 C 152 124, 58 116, 18 66 Z"
          fill={`url(#${uid}_shell)`}
          filter={`url(#${uid}_blurLg)`}
        />

        {/* Crisp upper & lower translucent arc sweeps + running spark dash */}
        <path
          d="M 28 64 C 66 20, 156 12, 288 30 C 360 40, 418 28, 488 12"
          stroke={`url(#${uid}_rimT)`}
          strokeWidth={slim ? '1.8' : '2.4'}
          fill="none"
          opacity="0.82"
          filter={`url(#${uid}_blurSm)`}
        />
        <path
          d="M 28 64 C 66 20, 156 12, 288 30 C 360 40, 418 28, 488 12"
          stroke="#FFFFFF"
          strokeWidth={slim ? '1.2' : '1.6'}
          fill="none"
          opacity="0.88"
          className="animate-vip-ref-flow-dash-slow"
        />
        <path
          d="M 28 68 C 66 112, 156 120, 288 100 C 360 90, 418 102, 488 118"
          stroke={`url(#${uid}_rimT)`}
          strokeWidth={slim ? '1.6' : '2.2'}
          fill="none"
          opacity="0.72"
          filter={`url(#${uid}_blurSm)`}
        />
        <path
          d="M 28 68 C 66 112, 156 120, 288 100 C 360 90, 418 102, 488 118"
          stroke={p.textureStops[0]}
          strokeWidth={slim ? '1.1' : '1.5'}
          fill="none"
          opacity="0.85"
          className="animate-vip-ref-flow-dash"
        />

        {/* 2. Intense Luminous Horizontal Core Body (breathing glow pulse) */}
        <g className="animate-vip-ref-core-pulse">
          <path
            d="M 38 66 C 72 28, 160 22, 282 34 C 350 40, 404 42, 476 34 L 476 96 C 404 88, 350 90, 282 96 C 160 108, 72 102, 38 66 Z"
            fill={`url(#${uid}_core)`}
            filter={`url(#${uid}_blurMd)`}
          />
          <ellipse
            cx="192"
            cy="66"
            rx="138"
            ry={slim ? '22' : '28'}
            fill={`url(#${uid}_core)`}
            opacity="0.94"
          />
        </g>

        {/* 2b. Extra Moving Color Texture Overlay inside Core (diagonal light grain + sweeping iridescent band) */}
        <g clipPath={`url(#${uid}_coreClip)`}>
          <rect
            x="0"
            y="0"
            width="500"
            height="130"
            fill={`url(#${uid}_diagTex)`}
            opacity="0.55"
          />
          <rect
            x="-120"
            y="0"
            width="210"
            height="130"
            fill={`url(#${uid}_tex)`}
            className="animate-vip-ref-texture-scroll"
          />
        </g>

        {/* 3. Layered Glowing Silk Energy Waves (Soft blurred under-bloom) */}
        <g className="animate-vip-ref-wave-a" filter={`url(#${uid}_blurMd)`}>
          <path
            d="M 48 80 C 144 38, 240 106, 336 48 C 392 14, 434 40, 486 24"
            stroke={`url(#${uid}_wB)`}
            strokeWidth={slim ? '9' : '13'}
            fill="none"
            strokeLinecap="round"
          />
          <path
            d="M 52 50 C 156 96, 250 28, 344 82 C 396 108, 436 80, 488 94"
            stroke={`url(#${uid}_wC)`}
            strokeWidth={slim ? '8' : '12'}
            fill="none"
            strokeLinecap="round"
          />
          <path
            d="M 60 66 C 170 46, 260 88, 358 34 C 412 6, 444 20, 488 8"
            stroke={`url(#${uid}_wA)`}
            strokeWidth={slim ? '6.5' : '9.5'}
            fill="none"
            strokeLinecap="round"
          />
        </g>

        {/* 4. Crisp Bright Silk Filament Cores */}
        <g className="animate-vip-ref-wave-b">
          <path
            d="M 48 80 C 144 38, 240 106, 336 48 C 392 14, 434 40, 486 24"
            stroke={`url(#${uid}_wB)`}
            strokeWidth={slim ? '2.4' : '3.4'}
            fill="none"
            strokeLinecap="round"
          />
          <path
            d="M 52 50 C 156 96, 250 28, 344 82 C 396 108, 436 80, 488 94"
            stroke={`url(#${uid}_wC)`}
            strokeWidth={slim ? '2.1' : '2.9'}
            fill="none"
            strokeLinecap="round"
          />
          <path
            d="M 60 66 C 170 46, 260 88, 358 34 C 412 6, 444 20, 488 8"
            stroke={`url(#${uid}_wA)`}
            strokeWidth={slim ? '1.9' : '2.5'}
            fill="none"
            strokeLinecap="round"
            opacity="0.95"
          />
        </g>

        {/* 5. Traveling Shimmer Pulses Flowing Left-to-Right Along ALL 3 Silk Curves */}
        <path
          d="M 48 80 C 144 38, 240 106, 336 48 C 392 14, 434 40, 486 24"
          stroke="#FFFFFF"
          strokeWidth={slim ? '1.8' : '2.4'}
          fill="none"
          strokeLinecap="round"
          className="animate-vip-ref-flow-dash"
        />
        <path
          d="M 52 50 C 156 96, 250 28, 344 82 C 396 108, 436 80, 488 94"
          stroke={`url(#${uid}_wA)`}
          strokeWidth={slim ? '1.6' : '2.2'}
          fill="none"
          strokeLinecap="round"
          className="animate-vip-ref-flow-dash-slow"
        />
        <path
          d="M 60 66 C 170 46, 260 88, 358 34 C 412 6, 444 20, 488 8"
          stroke="#FFFFFF"
          strokeWidth={slim ? '1.4' : '1.9'}
          fill="none"
          strokeLinecap="round"
          opacity="0.9"
          className="animate-vip-ref-laser-run"
        />

        {/* 6. Crisp Running Horizontal Laser Streaks */}
        <line
          x1="150"
          y1="66"
          x2="496"
          y2="66"
          stroke={`url(#${uid}_laser)`}
          strokeWidth={slim ? '1.4' : '1.8'}
          opacity="0.92"
        />
        <line
          x1="120"
          y1="66"
          x2="496"
          y2="66"
          stroke="#FFFFFF"
          strokeWidth={slim ? '1.8' : '2.2'}
          strokeLinecap="round"
          className="animate-vip-ref-laser-run"
        />
      </svg>

      {/* Moving Glossy Light-Streak Needles */}
      {streaks.map((st, idx) => (
        <span
          key={`st_${idx}`}
          className="absolute h-[1.5px] rounded-full pointer-events-none animate-vip-ref-streak"
          style={{
            left: st.left,
            top: st.top,
            width: `${st.w}px`,
            background: `linear-gradient(90deg, transparent, ${st.c}, #FFFFFF, transparent)`,
            boxShadow: `0 0 8px ${st.c}`,
            animationDelay: st.d,
          }}
        />
      ))}

      {/* Soft Translucent Glowing Bokeh Orbs */}
      <span
        className="absolute rounded-full pointer-events-none animate-vip-ref-bokeh"
        style={{
          left: '74%',
          top: '8%',
          width: isPreview ? (slim ? '7px' : '10px') : slim ? '14px' : '22px',
          height: isPreview ? (slim ? '7px' : '10px') : slim ? '14px' : '22px',
          background: `radial-gradient(circle at 38% 38%, #FFFFFF, ${p.bokeh[0]} 58%, transparent 100%)`,
          animationDelay: '0s',
        }}
      />
      <span
        className="absolute rounded-full pointer-events-none animate-vip-ref-bokeh"
        style={{
          left: '81%',
          top: '18%',
          width: isPreview ? (slim ? '9px' : '14px') : slim ? '18px' : '30px',
          height: isPreview ? (slim ? '9px' : '14px') : slim ? '18px' : '30px',
          background: `radial-gradient(circle at 35% 35%, rgba(255,255,255,0.78), ${p.bokeh[1]} 55%, transparent 100%)`,
          animationDelay: '0.6s',
        }}
      />
      <span
        className="absolute rounded-full pointer-events-none animate-vip-ref-bokeh"
        style={{
          left: '71%',
          top: '44%',
          width: isPreview ? (slim ? '8px' : '11px') : slim ? '16px' : '24px',
          height: isPreview ? (slim ? '8px' : '11px') : slim ? '16px' : '24px',
          background: `radial-gradient(circle at 40% 40%, #FFFFFF, ${p.bokeh[2]} 60%, transparent 100%)`,
          animationDelay: '0.3s',
        }}
      />
      <span
        className="absolute rounded-full pointer-events-none animate-vip-ref-bokeh"
        style={{
          left: '67%',
          top: '70%',
          width: isPreview ? (slim ? '5px' : '6px') : slim ? '9px' : '12px',
          height: isPreview ? (slim ? '5px' : '6px') : slim ? '9px' : '12px',
          background: `radial-gradient(circle, #FFFFFF, ${p.bokeh[3]} 65%, transparent 100%)`,
          animationDelay: '0.9s',
        }}
      />
      <span
        className="absolute rounded-full pointer-events-none animate-vip-ref-bokeh"
        style={{
          left: '85%',
          top: '46%',
          width: isPreview ? (slim ? '9px' : '14px') : slim ? '19px' : '32px',
          height: isPreview ? (slim ? '9px' : '14px') : slim ? '19px' : '32px',
          background: `radial-gradient(circle at 36% 36%, rgba(255,255,255,0.62), ${p.bokeh[4]} 58%, transparent 100%)`,
          animationDelay: '1.1s',
        }}
      />

      {/* Rising Drifting Sparkle Embers (chalta hua alive glow!) */}
      {embers.map((em, idx) => (
        <span
          key={`em_${idx}`}
          className="absolute rounded-full pointer-events-none animate-vip-ref-ember-drift"
          style={{
            left: em.left,
            top: em.top,
            width: isPreview ? `${em.s * 0.7}px` : `${em.s}px`,
            height: isPreview ? `${em.s * 0.7}px` : `${em.s}px`,
            background: em.col,
            boxShadow: `0 0 ${isPreview ? 4 : 8}px ${em.col}, 0 0 12px #FFFFFF`,
            animationDelay: em.delay,
          }}
        />
      ))}

      {/* Twinkling Micro Sparkle Dust Inside Wave Crossing */}
      {[
        { left: '36%', top: '26%', s: 2.8, d: '0.1s' },
        { left: '52%', top: '72%', s: 3, d: '0.45s' },
        { left: '61%', top: '62%', s: 3.2, d: '0.75s' },
        { left: '65%', top: '42%', s: 2.6, d: '0.25s' },
        { left: '72%', top: '28%', s: 3.2, d: '0.6s' },
        { left: '77%', top: '66%', s: 2.8, d: '0.95s' },
        { left: '88%', top: '38%', s: 3, d: '0.35s' },
      ].map((dot, idx) => (
        <span
          key={idx}
          className="absolute rounded-full pointer-events-none animate-vip-ref-dust"
          style={{
            left: dot.left,
            top: dot.top,
            width: isPreview ? `${dot.s * 0.72}px` : `${dot.s}px`,
            height: isPreview ? `${dot.s * 0.72}px` : `${dot.s}px`,
            background: '#FFFFFF',
            boxShadow: `0 0 7px ${p.starLeftBottom}`,
            animationDelay: dot.d,
          }}
        />
      ))}

      {/* Crisp 4-Point Diamond Stars (extra sparkling glints) */}
      <DiamondStar4
        size={isPreview ? (slim ? 10 : 13) : slim ? 18 : 24}
        color={p.starLeftBottom}
        className="absolute animate-vip-ref-flare"
        style={{
          left: '34%',
          bottom: isPreview ? '4%' : '8%',
          filter: `drop-shadow(0 0 ${isPreview ? 4 : 9}px ${p.starLeftBottom}) drop-shadow(0 0 12px #FFFFFF)`,
        }}
      />
      <DiamondStar4
        size={isPreview ? (slim ? 8 : 11) : slim ? 15 : 20}
        color="#FFFFFF"
        className="absolute animate-vip-ref-flare"
        style={{
          left: '58%',
          top: isPreview ? '4%' : '10%',
          animationDelay: '0.35s',
          filter: `drop-shadow(0 0 8px ${p.textureStops[0]})`,
        }}
      />
      <DiamondStar4
        size={isPreview ? (slim ? 9 : 12) : slim ? 17 : 22}
        color={p.starRight}
        className="absolute animate-vip-ref-flare"
        style={{
          right: '6%',
          top: isPreview ? '12%' : '18%',
          animationDelay: '0.65s',
          filter: `drop-shadow(0 0 ${isPreview ? 4 : 9}px #FFFFFF) drop-shadow(0 0 12px ${p.coreStops[4]})`,
        }}
      />
      <DiamondStar4
        size={isPreview ? (slim ? 7 : 9) : slim ? 12 : 16}
        color={p.starRight}
        className="absolute animate-vip-ref-flare"
        style={{
          right: '8%',
          bottom: isPreview ? '14%' : '22%',
          animationDelay: '1.1s',
          filter: `drop-shadow(0 0 7px #FFFFFF)`,
        }}
      />

      {/* Front-Left Radiant Halo + VIP Crest Badge */}
      <div
        className={`relative z-20 shrink-0 flex items-center ${
          isPreview ? 'ml-1.5' : slim ? 'ml-6 sm:ml-7' : 'ml-7 sm:ml-8'
        }`}
      >
        <div
          className="absolute -inset-3 rounded-full pointer-events-none animate-vip-ref-core-pulse"
          style={{
            background: `radial-gradient(circle, ${p.badgeHalo}, transparent 72%)`,
            filter: `blur(${isPreview ? 4 : 8}px)`,
          }}
        />
        <div
          className="relative"
          style={{ filter: `drop-shadow(0 0 ${isPreview ? 5 : 10}px ${p.badgeShadow})` }}
        >
          <VipBadge level={safeLvl} size={isPreview ? 'sm' : 'md'} glow />
        </div>
      </div>

      {/* Centered Crisp White Username */}
      <div
        className={`absolute inset-y-0 left-0 right-0 flex items-center justify-center pointer-events-none z-10 ${
          isPreview ? 'pl-6 pr-8' : 'pl-6 pr-10'
        }`}
      >
        <span
          className={`font-display font-bold text-white truncate uppercase ${
            isPreview
              ? slim
                ? 'text-[8.5px] tracking-[0.05em]'
                : 'text-[9.5px] tracking-[0.05em]'
              : slim
                ? 'text-[13.5px] tracking-[0.07em]'
                : 'text-[15.5px] tracking-[0.08em]'
          }`}
          style={{ textShadow: p.textShadow }}
        >
          {entry.displayName}
        </span>
      </div>
    </div>
  );
}
