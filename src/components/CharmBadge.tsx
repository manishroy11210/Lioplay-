import { getCharmTierByLevel, getCharmTierInfo } from '../lib/catalog';
import type { CharmTierGroup } from '../types';

export type CharmBadgeSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

const SIZE_PX: Record<CharmBadgeSize, number> = {
  xs: 18,
  sm: 24,
  md: 32,
  lg: 40,
  xl: 52,
};

function resolveGroup(level: number): CharmTierGroup {
  if (level <= 0) return 'newcomer';
  if (level <= 3) return 'star';
  if (level <= 6) return 'diamond';
  if (level <= 9) return 'crown';
  if (level <= 12) return 'ace_crown';
  if (level <= 15) return 'hiro_crown';
  if (level <= 18) return 'legendary_flame';
  return 'legendary_cosmic';
}

/**
 * High-craft SVG Charm Tier Icon matching the exact Star (1-3), Diamond (4-6),
 * Crown (7-9), Ace Crown (10-12), Hiro Crown (13-15), and Legendary Crown (16-21)
 * designs with crisp corner level numerals.
 */
export function CharmTierIcon({
  level,
  showNumber = true,
  size = 'md',
  className = '',
}: {
  level: number;
  showNumber?: boolean;
  size?: CharmBadgeSize;
  className?: string;
}) {
  const px = SIZE_PX[size];
  const group = resolveGroup(level);
  const idBase = `ct_${group}_${level}_${size}`;

  const numColor =
    group === 'star'
      ? '#C27A06'
      : group === 'diamond'
        ? '#0369A1'
        : group === 'crown'
          ? '#B45309'
          : group === 'ace_crown'
            ? '#B91C1C'
            : group === 'hiro_crown'
              ? '#6B21A8'
              : group === 'legendary_flame'
                ? '#BE123C'
                : group === 'legendary_cosmic'
                  ? '#581C87'
                  : '#64748B';

  const renderArtwork = () => {
    if (group === 'newcomer') {
      return (
        <g>
          <path
            d="M24 5 L29.4 16.5 L42 18.2 L32.8 27 L35.1 39.5 L24 33.4 L12.9 39.5 L15.2 27 L6 18.2 L18.6 16.5 Z"
            fill="#CBD5E1"
            fillOpacity="0.45"
            stroke="#94A3B8"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </g>
      );
    }

    if (group === 'star') {
      return (
        <g>
          <defs>
            <linearGradient id={`${idBase}_s`} x1="0" y1="0" x2="0.9" y2="1">
              <stop offset="0%" stopColor="#FFF7B2" />
              <stop offset="35%" stopColor="#FFE14D" />
              <stop offset="78%" stopColor="#F5B400" />
              <stop offset="100%" stopColor="#D98200" />
            </linearGradient>
          </defs>
          <path
            d="M24 4.5 L29.8 16.2 L42.8 18 L33.4 27.1 L35.6 40 L24 33.8 L12.4 40 L14.6 27.1 L5.2 18 L18.2 16.2 Z"
            fill={`url(#${idBase}_s)`}
            stroke="#E09400"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          {/* Top-left bright bevel highlight */}
          <path
            d="M24 6.5 L24 24.2 L18.5 17.5 L7.8 18.8 Z"
            fill="#FFFFFF"
            opacity="0.52"
          />
          <path
            d="M24 24.2 L34.2 38.2 L24 32.5 Z"
            fill="#D97706"
            opacity="0.28"
          />
        </g>
      );
    }

    if (group === 'diamond') {
      return (
        <g>
          <defs>
            <linearGradient id={`${idBase}_d`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#BDF5FF" />
              <stop offset="40%" stopColor="#35C8F4" />
              <stop offset="100%" stopColor="#0284C7" />
            </linearGradient>
          </defs>
          {/* Outer faceted diamond */}
          <polygon
            points="12,10 36,10 44,20 24,41 4,20"
            fill={`url(#${idBase}_d)`}
            stroke="#0284C7"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          {/* Bright upper table facets */}
          <polygon points="12,10 24,10 18,20 4,20" fill="#E0FAFF" opacity="0.72" />
          <polygon points="24,10 36,10 30,20 18,20" fill="#7CE3FF" opacity="0.6" />
          <polygon points="18,20 30,20 24,41" fill="#0EA5E9" opacity="0.45" />
          <polygon points="4,20 18,20 24,41" fill="#0284C7" opacity="0.28" />
          <polygon points="30,20 44,20 24,41" fill="#0369A1" opacity="0.35" />
          {/* Sparkle glint */}
          <path d="M13 13 L15 15 L13 17 L11 15 Z" fill="#FFFFFF" opacity="0.9" />
        </g>
      );
    }

    if (group === 'crown') {
      return (
        <g>
          <defs>
            <linearGradient id={`${idBase}_g`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFF099" />
              <stop offset="45%" stopColor="#FACC15" />
              <stop offset="100%" stopColor="#D97706" />
            </linearGradient>
          </defs>
          {/* 3-point classic royal gold crown */}
          <path
            d="M8 34 L5 15 L16 23 L24 9 L32 23 L43 15 L40 34 Z"
            fill={`url(#${idBase}_g)`}
            stroke="#B45309"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          {/* Top tip orbs */}
          <circle cx="5" cy="14" r="2.6" fill="#FFE873" stroke="#B45309" strokeWidth="0.8" />
          <circle cx="24" cy="8.2" r="3" fill="#FFF3A3" stroke="#B45309" strokeWidth="0.8" />
          <circle cx="43" cy="14" r="2.6" fill="#FFE873" stroke="#B45309" strokeWidth="0.8" />
          {/* Center glowing ruby-orange gem */}
          <path d="M24 21 L28.5 26.5 L24 31.5 L19.5 26.5 Z" fill="#F97316" stroke="#FEF08A" strokeWidth="1" />
          <path d="M24 22.8 L26.2 26 L24 27 Z" fill="#FFFFFF" opacity="0.7" />
          {/* Bottom gold rim */}
          <rect x="8" y="33" width="32" height="5" rx="2.5" fill="#F59E0B" stroke="#92400E" strokeWidth="1" />
          <rect x="11" y="34.2" width="26" height="1.5" rx="0.75" fill="#FEF08A" opacity="0.7" />
        </g>
      );
    }

    if (group === 'ace_crown') {
      return (
        <g>
          <defs>
            <linearGradient id={`${idBase}_r`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FF5F6D" />
              <stop offset="55%" stopColor="#DC2626" />
              <stop offset="100%" stopColor="#7F1D1D" />
            </linearGradient>
            <linearGradient id={`${idBase}_ag`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFF0A8" />
              <stop offset="50%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#B45309" />
            </linearGradient>
          </defs>
          {/* Imperial red velvet dome */}
          <path
            d="M9 32 C6 20 13 12 24 12 C35 12 42 20 39 32 Z"
            fill={`url(#${idBase}_r)`}
            stroke="#991B1B"
            strokeWidth="1"
          />
          {/* Gold arched cross-ribs */}
          <path
            d="M24 9 V32 M13 17 Q24 13 24 32 M35 17 Q24 13 24 32"
            fill="none"
            stroke={`url(#${idBase}_ag)`}
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          {/* Side crown points */}
          <path
            d="M7 33 L4 18 L12 24 L24 13 L36 24 L44 18 L41 33 Z"
            fill="none"
            stroke={`url(#${idBase}_ag)`}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <circle cx="24" cy="8.2" r="2.8" fill="#FEF08A" stroke="#B45309" strokeWidth="0.9" />
          {/* Bejewelled bottom band */}
          <rect x="7" y="32" width="34" height="6.5" rx="3" fill={`url(#${idBase}_ag)`} stroke="#92400E" strokeWidth="1" />
          <circle cx="15" cy="35.2" r="1.5" fill="#22C55E" />
          <circle cx="24" cy="35.2" r="1.8" fill="#EF4444" stroke="#FEF08A" strokeWidth="0.6" />
          <circle cx="33" cy="35.2" r="1.5" fill="#38BDF8" />
        </g>
      );
    }

    if (group === 'hiro_crown') {
      return (
        <g>
          <defs>
            <linearGradient id={`${idBase}_p`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#E879F9" />
              <stop offset="52%" stopColor="#9333EA" />
              <stop offset="100%" stopColor="#4C1D95" />
            </linearGradient>
            <linearGradient id={`${idBase}_hg`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFF5BE" />
              <stop offset="50%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#B45309" />
            </linearGradient>
          </defs>
          {/* Decorative wing curls */}
          <path
            d="M7 28 C1 24 1 14 9 13 C6 17 7 22 12 24 Z M41 28 C47 24 47 14 39 13 C42 17 41 22 36 24 Z"
            fill={`url(#${idBase}_hg)`}
            stroke="#92400E"
            strokeWidth="0.8"
          />
          {/* Amethyst velvet dome */}
          <path
            d="M10 33 C7 20 14 11 24 11 C34 11 41 20 38 33 Z"
            fill={`url(#${idBase}_p)`}
            stroke="#581C87"
            strokeWidth="1"
          />
          {/* Golden filigree arches */}
          <path
            d="M24 8 V33 M14 18 Q24 12 24 33 M34 18 Q24 12 24 33"
            fill="none"
            stroke={`url(#${idBase}_hg)`}
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <circle cx="24" cy="7.5" r="3" fill="#F0ABFC" stroke="#F59E0B" strokeWidth="1.2" />
          {/* Band */}
          <rect x="6.5" y="32.5" width="35" height="6.5" rx="3" fill={`url(#${idBase}_hg)`} stroke="#78350F" strokeWidth="1" />
          <polygon points="24,33 27,35.8 24,38.4 21,35.8" fill="#D946EF" stroke="#FFFBEB" strokeWidth="0.6" />
          <circle cx="14" cy="35.8" r="1.4" fill="#38BDF8" />
          <circle cx="34" cy="35.8" r="1.4" fill="#F43F5E" />
        </g>
      );
    }

    // Legendary Crown (16-18 Flame Ruby Star · 19-21 Cosmic Violet Star)
    const isCosmic = group === 'legendary_cosmic';
    return (
      <g>
        <defs>
          <linearGradient id={`${idBase}_lg`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FFF7BD" />
            <stop offset="48%" stopColor="#F59E0B" />
            <stop offset="100%" stopColor="#9A3412" />
          </linearGradient>
          <linearGradient id={`${idBase}_star`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={isCosmic ? '#E9D5FF' : '#FFE4E6'} />
            <stop offset="40%" stopColor={isCosmic ? '#A855F7' : '#FF3B6B'} />
            <stop offset="100%" stopColor={isCosmic ? '#4C1D95' : '#9F1239'} />
          </linearGradient>
        </defs>
        {/* Blazing golden laurel wings */}
        <path
          d="M24 38 C10 38 2 28 3 14 C8 20 12 24 17 24 C9 19 6 12 8 6 C14 12 18 17 21 21 Z"
          fill={`url(#${idBase}_lg)`}
          stroke="#92400E"
          strokeWidth="0.8"
        />
        <path
          d="M24 38 C38 38 46 28 45 14 C40 20 36 24 31 24 C39 19 42 12 40 6 C34 12 30 17 27 21 Z"
          fill={`url(#${idBase}_lg)`}
          stroke="#92400E"
          strokeWidth="0.8"
        />
        {/* Royal mini-crown crest at top */}
        <path
          d="M17 14 L15 7 L20 11 L24 4 L28 11 L33 7 L31 14 Z"
          fill={`url(#${idBase}_lg)`}
          stroke="#78350F"
          strokeWidth="0.8"
          strokeLinejoin="round"
        />
        {/* Radiant center faceted star */}
        <path
          d="M24 11 L28.2 19.6 L37.8 20.9 L30.8 27.6 L32.5 37.2 L24 32.6 L15.5 37.2 L17.2 27.6 L10.2 20.9 L19.8 19.6 Z"
          fill={`url(#${idBase}_star)`}
          stroke="#FEF08A"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        {/* Star highlight */}
        <path
          d="M24 13.5 L24 25 L12.5 21.5 Z"
          fill="#FFFFFF"
          opacity="0.45"
        />
        {/* Subtle sparkle points */}
        <path d="M9 10 L10.2 12.2 L12.4 13 L10.2 13.8 L9 16 L7.8 13.8 L5.6 13 L7.8 12.2 Z" fill="#FEF08A" />
        <path d="M39 10 L40 11.8 L41.8 12.5 L40 13.2 L39 15 L38 13.2 L36.2 12.5 L38 11.8 Z" fill="#FFFFFF" opacity="0.9" />
      </g>
    );
  };

  return (
    <span
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${className}`}
      style={{ width: px, height: px }}
      title={level > 0 ? getCharmTierByLevel(level).name : 'Newcomer'}
    >
      <svg viewBox="0 0 48 48" className="w-full h-full drop-shadow-[0_2px_4px_rgba(0,0,0,0.28)]">
        {renderArtwork()}
      </svg>
      {showNumber && level > 0 && (
        <span
          className="absolute -bottom-[2px] -right-[2px] font-black leading-none tabular-nums"
          style={{
            fontSize: Math.max(9, Math.round(px * 0.34)),
            color: numColor,
            textShadow:
              '-1px -1px 0 #fff, 1px -1px 0 #fff, -1px 1px 0 #fff, 1px 1px 0 #fff, 0 1px 2px rgba(0,0,0,0.35)',
          }}
        >
          {level}
        </span>
      )}
    </span>
  );
}

/** Exact pill styling matching Screenshots 3–7 next to the user's name */
export function CharmLevelPill({
  charmPoints,
  levelOverride,
  showPoints = true,
  size = 'sm',
  className = '',
}: {
  charmPoints: number;
  levelOverride?: number;
  showPoints?: boolean;
  size?: 'xs' | 'sm' | 'md';
  className?: string;
}) {
  const tier =
    typeof levelOverride === 'number'
      ? getCharmTierByLevel(levelOverride)
      : getCharmTierInfo(charmPoints).current;
  const group = resolveGroup(tier.level);

  const pillStyle =
    group === 'star'
      ? 'bg-gradient-to-r from-[#C6CEE0] to-[#A6B1C9] text-white'
      : group === 'diamond'
        ? 'bg-gradient-to-r from-[#58CCF5] to-[#27A6E2] text-white shadow-[0_2px_10px_rgba(40,168,226,0.45)]'
        : group === 'crown'
          ? 'bg-gradient-to-r from-[#F9B44C] to-[#E68B27] text-white shadow-[0_2px_10px_rgba(235,148,46,0.45)]'
          : group === 'ace_crown'
            ? 'bg-gradient-to-r from-[#EF4444] via-[#E15224] to-[#F59E0B] text-white shadow-[0_2px_12px_rgba(239,68,68,0.5)] charm-shimmer-overlay'
            : group === 'hiro_crown'
              ? 'bg-gradient-to-r from-[#C084FC] via-[#9D4EDD] to-[#7B2CBF] text-white shadow-[0_2px_14px_rgba(157,78,221,0.55)] charm-shimmer-overlay'
              : group === 'legendary_flame'
                ? 'bg-gradient-to-r from-[#FF4D8D] via-[#F97316] to-[#EAB308] text-white shadow-[0_2px_16px_rgba(249,115,22,0.6)] charm-shimmer-overlay'
                : group === 'legendary_cosmic'
                  ? 'bg-gradient-to-r from-[#9333EA] via-[#EC4899] to-[#F59E0B] text-white shadow-[0_2px_16px_rgba(236,72,153,0.6)] charm-shimmer-overlay'
                  : 'bg-[#3A3142] text-[#CBD5E1]';

  const padClass =
    size === 'xs'
      ? 'h-5 pl-0.5 pr-1.5 text-[10px] gap-1'
      : size === 'md'
        ? 'h-7 pl-1 pr-3 text-xs gap-1.5'
        : 'h-6 pl-0.5 pr-2 text-[11px] gap-1';

  const iconSize: CharmBadgeSize = size === 'xs' ? 'xs' : size === 'md' ? 'sm' : 'xs';

  return (
    <span
      className={`inline-flex items-center rounded-full font-bold tabular-nums whitespace-nowrap shrink-0 ${pillStyle} ${padClass} ${className}`}
      title={`${tier.name} · ${charmPoints.toLocaleString()} Charm`}
    >
      <CharmTierIcon level={tier.level} showNumber={tier.level > 0} size={iconSize} />
      <span className="relative z-10 drop-shadow-[0_1px_1px_rgba(0,0,0,0.28)]">
        {showPoints ? charmPoints.toLocaleString() : tier.name}
      </span>
    </span>
  );
}
