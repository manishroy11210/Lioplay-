import { useId } from 'react';
import { getCharmTierByLevel, getCharmTierInfo } from '../lib/catalog';
import type { CharmTierGroup } from '../types';

export type CharmBadgeSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

const SIZE_PX: Record<CharmBadgeSize, number> = {
  xs: 21,
  sm: 26,
  md: 34,
  lg: 42,
  xl: 54,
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
 * Plump, puffy 3D embossed SVG Charm Tier Icon ("Fula Fula" style)
 * matching the Star (1-3), Diamond (4-6), Crown (7-9), Ace Crown (10-12),
 * Hiro Crown (13-15), and Legendary Crown (16-21) reference badges.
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
  const rawUid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const idBase = `ct_${group}_${level}_${size}_${rawUid}`;

  const numColor =
    group === 'star'
      ? '#D97706'
      : group === 'diamond'
        ? '#0284C7'
        : group === 'crown'
          ? '#B45309'
          : group === 'ace_crown'
            ? '#B91C1C'
            : group === 'hiro_crown'
              ? '#7E22CE'
              : group === 'legendary_flame'
                ? '#BE123C'
                : group === 'legendary_cosmic'
                  ? '#6B21A8'
                  : '#64748B';

  const renderArtwork = () => {
    if (group === 'newcomer') {
      return (
        <g>
          <path
            d="M24 5.5 C26 5.5 29.5 14 31 15.2 C32.5 16.4 41.5 16.8 42 18.8 C42.5 20.8 35.5 26 35 28 C34.5 30 37.2 38.5 35.4 39.8 C33.6 41.1 26.2 35.5 24 35.5 C21.8 35.5 14.4 41.1 12.6 39.8 C10.8 38.5 13.5 30 13 28 C12.5 26 5.5 20.8 6 18.8 C6.5 16.8 15.5 16.4 17 15.2 C18.5 14 22 5.5 24 5.5 Z"
            fill="#CBD5E1"
            fillOpacity="0.5"
            stroke="#94A3B8"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </g>
      );
    }

    if (group === 'star') {
      // Vivid golden-sunshine 3D rounded Star with warm amber & coral jewel depth
      return (
        <g>
          <defs>
            <radialGradient id={`${idBase}_s`} cx="36%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#FFFDE0" />
              <stop offset="30%" stopColor="#FDE047" />
              <stop offset="72%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#EA580C" />
            </radialGradient>
            <linearGradient id={`${idBase}_sb`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="100%" stopColor="#B45309" />
            </linearGradient>
          </defs>
          <path
            d="M24 3.8 C26.6 3.8 29.8 13.2 31.6 14.5 C33.4 15.8 43.2 16 43.8 18.6 C44.4 21.2 36.2 26.8 35.6 29 C35 31.2 38.2 40.4 36 42 C33.8 43.6 26.2 37.6 24 37.6 C21.8 37.6 14.2 43.6 12 42 C9.8 40.4 13 31.2 12.4 29 C11.8 26.8 3.6 21.2 4.2 18.6 C4.8 16 14.6 15.8 16.4 14.5 C18.2 13.2 21.4 3.8 24 3.8 Z"
            fill={`url(#${idBase}_s)`}
            stroke={`url(#${idBase}_sb)`}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <ellipse cx="19.5" cy="17.5" rx="6" ry="3.2" transform="rotate(-24 19.5 17.5)" fill="#FFFFFF" opacity="0.62" />
          <circle cx="24" cy="11" r="2.2" fill="#FFFFFF" opacity="0.54" />
          <circle cx="24" cy="24.5" r="2.2" fill="#FB7185" opacity="0.85" />
          <path
            d="M14.5 39.5 Q24 34 33.5 39.5 Q24 36.5 14.5 39.5 Z"
            fill="#C2410C"
            opacity="0.28"
          />
        </g>
      );
    }

    if (group === 'diamond') {
      // Vivid icy cyan-sapphire-violet prismatic 3D diamond
      return (
        <g>
          <defs>
            <radialGradient id={`${idBase}_d`} cx="35%" cy="30%" r="72%">
              <stop offset="0%" stopColor="#ECFEFF" />
              <stop offset="35%" stopColor="#22D3EE" />
              <stop offset="72%" stopColor="#0284C7" />
              <stop offset="100%" stopColor="#4F46E5" />
            </radialGradient>
          </defs>
          <path
            d="M12.5 9.5 Q24 7.5 35.5 9.5 Q42.5 14.5 44.2 20.2 Q36 33.5 24 42 Q12 33.5 3.8 20.2 Q5.5 14.5 12.5 9.5 Z"
            fill={`url(#${idBase}_d)`}
            stroke="#0284C7"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <polygon points="13,10.5 24,10 18.5,20 5.5,20" fill="#FFFFFF" opacity="0.56" />
          <polygon points="24,10 35,10.5 29.5,20 18.5,20" fill="#A5F3FC" opacity="0.5" />
          <polygon points="18.5,20 29.5,20 24,40" fill="#818CF8" opacity="0.38" />
          <ellipse cx="14.5" cy="14.5" rx="3.4" ry="1.6" transform="rotate(-18 14.5 14.5)" fill="#FFFFFF" opacity="0.76" />
        </g>
      );
    }

    if (group === 'crown') {
      // Vivid golden-orange royal crown with colorful ruby & emerald gems
      return (
        <g>
          <defs>
            <radialGradient id={`${idBase}_g`} cx="40%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#FFFDE0" />
              <stop offset="45%" stopColor="#FACC15" />
              <stop offset="100%" stopColor="#EA580C" />
            </radialGradient>
          </defs>
          <path
            d="M7 34 Q4 20 5.5 14.5 Q11 19 16 21 Q20 12 24 8.5 Q28 12 32 21 Q37 19 42.5 14.5 Q44 20 41 34 Z"
            fill={`url(#${idBase}_g)`}
            stroke="#B45309"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <circle cx="5.5" cy="13.5" r="3.1" fill="#38BDF8" stroke="#B45309" strokeWidth="1" />
          <circle cx="24" cy="7.8" r="3.5" fill="#FFFBEB" stroke="#B45309" strokeWidth="1" />
          <circle cx="42.5" cy="13.5" r="3.1" fill="#FB7185" stroke="#B45309" strokeWidth="1" />
          <path d="M24 20 Q28.8 25.5 24 31 Q19.2 25.5 24 20 Z" fill="#F43F5E" stroke="#FEF9C3" strokeWidth="1.1" />
          <ellipse cx="22.8" cy="24" rx="1.6" ry="0.9" fill="#FFFFFF" opacity="0.75" />
          <rect x="7" y="32.5" width="34" height="6.2" rx="3.1" fill="#F59E0B" stroke="#92400E" strokeWidth="1.1" />
          <rect x="10.5" y="33.8" width="27" height="1.8" rx="0.9" fill="#FEF08A" opacity="0.82" />
        </g>
      );
    }

    if (group === 'ace_crown') {
      return (
        <g>
          <defs>
            <radialGradient id={`${idBase}_r`} cx="40%" cy="32%" r="68%">
              <stop offset="0%" stopColor="#FF8593" />
              <stop offset="52%" stopColor="#EF4444" />
              <stop offset="100%" stopColor="#991B1B" />
            </radialGradient>
            <linearGradient id={`${idBase}_ag`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFF5BE" />
              <stop offset="50%" stopColor="#FBBF24" />
              <stop offset="100%" stopColor="#B45309" />
            </linearGradient>
          </defs>
          <path
            d="M8 33 C5 19 12 11 24 11 C36 11 43 19 40 33 Z"
            fill={`url(#${idBase}_r)`}
            stroke="#991B1B"
            strokeWidth="1.2"
          />
          <path
            d="M24 8.5 V33 M12.5 16.5 Q24 12.5 24 33 M35.5 16.5 Q24 12.5 24 33"
            fill="none"
            stroke={`url(#${idBase}_ag)`}
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <path
            d="M6.5 33 Q4 21 5 17 Q11 22 13 23.5 Q20 14 24 12.5 Q28 14 35 23.5 Q37 22 43 17 Q44 21 41.5 33 Z"
            fill="none"
            stroke={`url(#${idBase}_ag)`}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <circle cx="24" cy="7.8" r="3.2" fill="#FEF08A" stroke="#B45309" strokeWidth="1" />
          <rect x="6" y="32" width="36" height="7" rx="3.5" fill={`url(#${idBase}_ag)`} stroke="#92400E" strokeWidth="1.1" />
          <circle cx="14.5" cy="35.5" r="1.7" fill="#22C55E" />
          <circle cx="24" cy="35.5" r="2.1" fill="#EF4444" stroke="#FEF9C3" strokeWidth="0.7" />
          <circle cx="33.5" cy="35.5" r="1.7" fill="#38BDF8" />
        </g>
      );
    }

    if (group === 'hiro_crown') {
      return (
        <g>
          <defs>
            <radialGradient id={`${idBase}_p`} cx="40%" cy="32%" r="68%">
              <stop offset="0%" stopColor="#F5D0FE" />
              <stop offset="48%" stopColor="#A855F7" />
              <stop offset="100%" stopColor="#581C87" />
            </radialGradient>
            <linearGradient id={`${idBase}_hg`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFF5BE" />
              <stop offset="50%" stopColor="#FBBF24" />
              <stop offset="100%" stopColor="#B45309" />
            </linearGradient>
          </defs>
          <path
            d="M7 29 C0 24 1 13 9.5 12.5 C6 17 7 22 12.5 24 Z M41 29 C48 24 47 13 38.5 12.5 C42 17 41 22 35.5 24 Z"
            fill={`url(#${idBase}_hg)`}
            stroke="#92400E"
            strokeWidth="0.9"
          />
          <path
            d="M9.5 33.5 C6.5 19.5 13.5 10.5 24 10.5 C34.5 10.5 41.5 19.5 38.5 33.5 Z"
            fill={`url(#${idBase}_p)`}
            stroke="#581C87"
            strokeWidth="1.1"
          />
          <path
            d="M24 7.5 V33.5 M13.5 17.5 Q24 11.5 24 33.5 M34.5 17.5 Q24 11.5 24 33.5"
            fill="none"
            stroke={`url(#${idBase}_hg)`}
            strokeWidth="2.9"
            strokeLinecap="round"
          />
          <circle cx="24" cy="7.2" r="3.2" fill="#F5D0FE" stroke="#F59E0B" strokeWidth="1.3" />
          <rect x="6" y="32.5" width="36" height="7" rx="3.5" fill={`url(#${idBase}_hg)`} stroke="#78350F" strokeWidth="1.1" />
          <polygon points="24,33.2 27.2,36 24,38.8 20.8,36" fill="#E879F9" stroke="#FFFBEB" strokeWidth="0.7" />
          <circle cx="13.5" cy="36" r="1.6" fill="#38BDF8" />
          <circle cx="34.5" cy="36" r="1.6" fill="#FB7185" />
        </g>
      );
    }

    const isCosmic = group === 'legendary_cosmic';
    return (
      <g>
        <defs>
          <linearGradient id={`${idBase}_lg`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FFF7BD" />
            <stop offset="48%" stopColor="#FBBF24" />
            <stop offset="100%" stopColor="#9A3412" />
          </linearGradient>
          <radialGradient id={`${idBase}_star`} cx="38%" cy="32%" r="68%">
            <stop offset="0%" stopColor={isCosmic ? '#F3E8FF' : '#FFE4E6'} />
            <stop offset="45%" stopColor={isCosmic ? '#C084FC' : '#FB7185'} />
            <stop offset="100%" stopColor={isCosmic ? '#581C87' : '#9F1239'} />
          </radialGradient>
        </defs>
        <path
          d="M24 39 C9 39 1.5 28 2.5 14 C8 20 12 24 17 24 C8.5 19 5.5 11.5 8 5.5 C14 12 18 17 21 21 Z"
          fill={`url(#${idBase}_lg)`}
          stroke="#92400E"
          strokeWidth="0.9"
        />
        <path
          d="M24 39 C39 39 46.5 28 45.5 14 C40 20 36 24 31 24 C39.5 19 42.5 11.5 40 5.5 C34 12 30 17 27 21 Z"
          fill={`url(#${idBase}_lg)`}
          stroke="#92400E"
          strokeWidth="0.9"
        />
        <path
          d="M16.5 14 L14.5 6.5 L20 10.8 L24 3.5 L28 10.8 L33.5 6.5 L31.5 14 Z"
          fill={`url(#${idBase}_lg)`}
          stroke="#78350F"
          strokeWidth="0.9"
          strokeLinejoin="round"
        />
        <path
          d="M24 10 C25.8 10 27.8 17.5 29.2 18.5 C30.6 19.5 38 19.8 38.5 21.5 C39 23.2 32.5 27.2 32 29 C31.5 30.8 33.8 37.5 32.2 38.8 C30.6 40.1 25.5 35.2 24 35.2 C22.5 35.2 17.4 40.1 15.8 38.8 C14.2 37.5 16.5 30.8 16 29 C15.5 27.2 9 23.2 9.5 21.5 C10 19.8 17.4 19.5 18.8 18.5 C20.2 17.5 22.2 10 24 10 Z"
          fill={`url(#${idBase}_star)`}
          stroke="#FEF08A"
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
        <ellipse cx="20.5" cy="20" rx="4.2" ry="2.2" transform="rotate(-20 20.5 20)" fill="#FFFFFF" opacity="0.52" />
      </g>
    );
  };

  return (
    <span
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${className}`}
      style={{ width: px, height: px }}
      title={level > 0 ? getCharmTierByLevel(level).name : 'Newcomer'}
    >
      <svg viewBox="0 0 48 48" className="w-full h-full drop-shadow-[0_1px_2px_rgba(0,0,0,0.22)]">
        {renderArtwork()}
      </svg>
      {showNumber && level > 0 && (
        <span
          className="absolute -bottom-[2px] -right-[2px] font-black leading-none tabular-nums"
          style={{
            fontSize: Math.max(10, Math.round(px * 0.38)),
            color: numColor,
            textShadow:
              '-1.2px -1.2px 0 #fff, 1.2px -1.2px 0 #fff, -1.2px 1.2px 0 #fff, 1.2px 1.2px 0 #fff, 0 1px 2px rgba(0,0,0,0.3)',
          }}
        >
          {level}
        </span>
      )}
    </span>
  );
}

/** Pill badge styling next to user's name */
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
      ? 'bg-gradient-to-r from-[#F59E0B] via-[#F97316] to-[#FB7185] text-white shadow-[0_1px_6px_rgba(249,115,22,0.32)]'
      : group === 'diamond'
        ? 'bg-gradient-to-r from-[#06B6D4] via-[#0EA5E9] to-[#6366F1] text-white shadow-[0_1px_6px_rgba(14,165,233,0.34)]'
        : group === 'crown'
          ? 'bg-gradient-to-r from-[#FBBF24] via-[#F97316] to-[#EF4444] text-white shadow-[0_1px_6px_rgba(245,158,11,0.34)]'
          : group === 'ace_crown'
            ? 'bg-gradient-to-r from-[#F43F5E] via-[#F97316] to-[#FACC15] text-white shadow-[0_1px_8px_rgba(244,63,94,0.36)] charm-shimmer-overlay'
            : group === 'hiro_crown'
              ? 'bg-gradient-to-r from-[#E879F9] via-[#A855F7] to-[#4F46E5] text-white shadow-[0_1px_8px_rgba(168,85,247,0.38)] charm-shimmer-overlay'
              : group === 'legendary_flame'
                ? 'bg-gradient-to-r from-[#FF4D8D] via-[#F97316] to-[#FACC15] text-white shadow-[0_1px_8px_rgba(249,115,22,0.4)] charm-shimmer-overlay'
                : group === 'legendary_cosmic'
                  ? 'bg-gradient-to-r from-[#9333EA] via-[#EC4899] via-[#F59E0B] to-[#06B6D4] text-white shadow-[0_1px_8px_rgba(236,72,153,0.4)] charm-shimmer-overlay'
                  : 'bg-gradient-to-r from-[#475569] to-[#334155] text-[#E2E8F0]';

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
