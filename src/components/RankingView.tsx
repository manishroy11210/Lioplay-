import { useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  HelpCircle,
  Lock,
  Plus,
  Shield,
  Sparkles,
  X,
} from 'lucide-react';
import { getEffectiveVipLevel, getFrameRingClass, getVipLevel, type UserExtras } from '../lib/shopCatalog';
import {
  getAllRankedFamilies,
  getMyFamilyWeeklyRank,
  type SocialStoreData,
} from '../lib/socialStore';
import type { PublicFamily, PublicProfile, UserAccount, VoiceRoom } from '../types';
import {
  formatShortDayMonth,
  getEffectiveDailyCharm,
  getEffectiveDailyVipGrowth,
  getEffectiveYesterdayCharm,
  getEffectiveYesterdayVipGrowth,
  getYesterdayDateKey,
} from '../lib/dateKeys';
import { syncUserVipBadgeToProfile } from '../lib/firestoreService';
import { getCharmLevel } from '../lib/catalog';
import { CharmTierIcon } from './CharmBadge';
import { FamilyTagBadge } from './FamilyTagBadge';
import { VipBadge } from './VipBadge';

type RankingCategory = 'popularity' | 'vip' | 'couple' | 'room' | 'bff' | 'family';

interface RankingViewProps {
  user: UserAccount | null;
  extras: UserExtras;
  social: SocialStoreData;
  leaderboard: PublicProfile[];
  rooms: VoiceRoom[];
  remoteFamilies?: PublicFamily[];
  liveCounts?: Record<string, { speakers: number; listeners: number }>;
  dayKey?: string;
  initialCategory?: RankingCategory;
  onBack: () => void;
  onOpenRooms: () => void;
  onOpenVip: () => void;
  onOpenFamily: () => void;
  onOpenPartner?: () => void;
  onSelectRoom: (room: VoiceRoom) => void;
  onOpenUserProfile?: (target: { uid: string; displayName: string; photoURL?: string }) => void;
}

interface CategoryTheme {
  id: RankingCategory;
  label: string;
  pageBg: string;
  headerGlow: string;
  listBg: string;
  listBorder: string;
  latticeStroke: string;
  bottomBg: string;
  bottomBorder: string;
  activePillText: string;
  unitLabel: string;
  filters: string[];
  defaultFilter: string;
  hasRegion: boolean;
  motif: 'arches' | 'hex' | 'hearts' | 'domes' | 'stars' | 'trophy';
  ctaClass: string;
}

const CATEGORIES: CategoryTheme[] = [
  {
    id: 'popularity',
    label: 'Popularity',
    pageBg: 'linear-gradient(180deg, #5F2691 0%, #3F156C 22%, #240B46 54%, #17062E 100%)',
    headerGlow: 'radial-gradient(ellipse 80% 42% at 50% 6%, rgba(168, 85, 247, 0.42), transparent 72%)',
    listBg: '#1B0934',
    listBorder: 'rgba(233, 213, 255, 0.34)',
    latticeStroke: 'rgba(196, 148, 255, 0.14)',
    bottomBg: '#261144',
    bottomBorder: 'rgba(196, 148, 255, 0.2)',
    activePillText: '#3A1563',
    unitLabel: 'Charm',
    filters: ['Today', 'Yesterday', 'Celebrity', 'Annual'],
    defaultFilter: 'Yesterday',
    hasRegion: true,
    motif: 'arches',
    ctaClass:
      'bg-gradient-to-b from-[#7E42C7] to-[#5B25A3] text-white shadow-[0_4px_14px_rgba(126,66,199,0.45)]',
  },
  {
    id: 'vip',
    label: 'VIP',
    pageBg: 'linear-gradient(180deg, #98682C 0%, #684218 22%, #341E0A 54%, #1B0F05 100%)',
    headerGlow: 'radial-gradient(ellipse 80% 42% at 50% 6%, rgba(251, 191, 96, 0.36), transparent 72%)',
    listBg: '#1E1108',
    listBorder: 'rgba(253, 230, 138, 0.3)',
    latticeStroke: 'rgba(251, 207, 138, 0.13)',
    bottomBg: '#211309',
    bottomBorder: 'rgba(253, 224, 155, 0.2)',
    activePillText: '#4F320F',
    unitLabel: 'Growth',
    filters: ['Today', 'Yesterday', 'Celebrity', 'Annual'],
    defaultFilter: 'Yesterday',
    hasRegion: false,
    motif: 'hex',
    ctaClass:
      'bg-gradient-to-b from-[#FFF4D6] via-[#F2D399] to-[#D6AA62] text-[#4A2E0D] shadow-[0_6px_20px_rgba(242,211,153,0.3)]',
  },
  {
    id: 'couple',
    label: 'Couple',
    pageBg: 'linear-gradient(180deg, #9B2358 0%, #6B1540 22%, #360824 54%, #1B0313 100%)',
    headerGlow: 'radial-gradient(ellipse 80% 42% at 50% 6%, rgba(244, 114, 182, 0.36), transparent 72%)',
    listBg: '#210617',
    listBorder: 'rgba(251, 207, 232, 0.32)',
    latticeStroke: 'rgba(249, 168, 212, 0.13)',
    bottomBg: '#24071A',
    bottomBorder: 'rgba(249, 168, 212, 0.2)',
    activePillText: '#6A143E',
    unitLabel: 'Love',
    filters: ['Weekly', 'Total', 'Blessings'],
    defaultFilter: 'Weekly',
    hasRegion: false,
    motif: 'hearts',
    ctaClass:
      'bg-gradient-to-b from-[#FBC2D3] via-[#F194B4] to-[#E16B96] text-white shadow-[0_6px_20px_rgba(241,148,180,0.32)]',
  },
  {
    id: 'room',
    label: 'Room',
    pageBg: 'linear-gradient(180deg, #1960BF 0%, #0E3E8A 22%, #082356 54%, #041230 100%)',
    headerGlow: 'radial-gradient(ellipse 80% 42% at 50% 6%, rgba(96, 165, 250, 0.38), transparent 72%)',
    listBg: '#091A3F',
    listBorder: 'rgba(147, 197, 253, 0.34)',
    latticeStroke: 'rgba(125, 179, 255, 0.14)',
    bottomBg: '#0A1C44',
    bottomBorder: 'rgba(147, 197, 253, 0.22)',
    activePillText: '#0C3272',
    unitLabel: 'Heat',
    filters: ['Daily', 'Weekly', 'Total'],
    defaultFilter: 'Daily',
    hasRegion: false,
    motif: 'domes',
    ctaClass:
      'bg-gradient-to-b from-[#349DFF] to-[#1A7BEA] text-white shadow-[0_4px_14px_rgba(26,123,234,0.4)]',
  },
  {
    id: 'bff',
    label: 'BFF',
    pageBg: 'linear-gradient(180deg, #4E2F9E 0%, #341B72 22%, #1E0E48 54%, #100729 100%)',
    headerGlow: 'radial-gradient(ellipse 80% 42% at 50% 6%, rgba(167, 139, 250, 0.38), transparent 72%)',
    listBg: '#160B36',
    listBorder: 'rgba(221, 214, 254, 0.32)',
    latticeStroke: 'rgba(196, 181, 253, 0.13)',
    bottomBg: '#1C0E42',
    bottomBorder: 'rgba(196, 181, 253, 0.2)',
    activePillText: '#2E1668',
    unitLabel: 'Bond',
    filters: ['Weekly', 'Total'],
    defaultFilter: 'Weekly',
    hasRegion: false,
    motif: 'stars',
    ctaClass:
      'bg-gradient-to-b from-[#C4B5FD] via-[#9F7AEA] to-[#7C3AED] text-white shadow-[0_6px_18px_rgba(124,58,237,0.35)]',
  },
  {
    id: 'family',
    label: 'Family',
    pageBg: 'linear-gradient(180deg, #0D8272 0%, #075951 22%, #043232 54%, #021B1C 100%)',
    headerGlow: 'radial-gradient(ellipse 80% 42% at 50% 6%, rgba(94, 234, 212, 0.3), transparent 72%)',
    listBg: '#052224',
    listBorder: 'rgba(153, 246, 228, 0.32)',
    latticeStroke: 'rgba(94, 234, 212, 0.13)',
    bottomBg: '#072729',
    bottomBorder: 'rgba(94, 234, 212, 0.2)',
    activePillText: '#064E4A',
    unitLabel: 'Activeness',
    filters: ['Weekly', 'Total'],
    defaultFilter: 'Weekly',
    hasRegion: false,
    motif: 'trophy',
    ctaClass:
      'bg-gradient-to-b from-[#23C987] to-[#119D67] text-white shadow-[0_4px_14px_rgba(17,157,103,0.4)]',
  },
];

const REGIONS = ['Global', 'India', 'South Asia', 'Friends'];

interface RankRow {
  id: string;
  name: string;
  partnerName?: string;
  scoreValue: number;
  photoURL?: string;
  partnerPhotoURL?: string;
  badgeText?: string;
  familyTag?: string;
  familyLevel?: number;
  weeklyTierTag?: string;
  celebrityDateLabel?: string;
  isCelebrity?: boolean;
  vipLevel?: number;
  equippedFrameId?: string | null;
  levelNumber?: number;
  isLive?: boolean;
  isLocked?: boolean;
  roomRef?: VoiceRoom;
}

/** Atmospheric translucent silhouettes matching each screenshot's top hero backdrop */
function BackdropMotif({ motif }: { motif: CategoryTheme['motif'] }) {
  if (motif === 'arches' || motif === 'domes') {
    return (
      <svg
        viewBox="0 0 420 260"
        preserveAspectRatio="xMidYMin slice"
        className="absolute inset-x-0 top-0 w-full h-[250px] pointer-events-none select-none opacity-45"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`archFill_${motif}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="white" stopOpacity="0.24" />
            <stop offset="100%" stopColor="white" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        {motif === 'domes' ? (
          <>
            <path d="M120 260 V115 C120 75 160 65 180 42 C192 28 202 22 210 14 C218 22 228 28 240 42 C260 65 300 75 300 115 V260 Z" fill={`url(#archFill_${motif})`} />
            <path d="M22 260 V155 C22 130 48 122 60 106 C72 122 98 130 98 155 V260 Z" fill={`url(#archFill_${motif})`} opacity="0.65" />
            <path d="M322 260 V155 C322 130 348 122 360 106 C372 122 398 130 398 155 V260 Z" fill={`url(#archFill_${motif})`} opacity="0.65" />
          </>
        ) : (
          <>
            <path d="M126 260 V95 C126 48 175 26 210 8 C245 26 294 48 294 95 V260 Z" fill={`url(#archFill_${motif})`} />
            <path d="M126 260 V95 C126 48 175 26 210 8 C245 26 294 48 294 95 V260" fill="none" stroke="white" strokeOpacity="0.16" strokeWidth="1.5" />
            <path d="M24 260 V135 C24 102 58 88 82 76 C106 88 140 102 140 135 V260 Z" fill={`url(#archFill_${motif})`} opacity="0.6" />
            <path d="M280 260 V135 C280 102 314 88 338 76 C362 88 396 102 396 135 V260 Z" fill={`url(#archFill_${motif})`} opacity="0.6" />
          </>
        )}
      </svg>
    );
  }

  if (motif === 'hex') {
    return (
      <svg
        viewBox="0 0 420 260"
        preserveAspectRatio="xMidYMin slice"
        className="absolute inset-x-0 top-0 w-full h-[250px] pointer-events-none select-none opacity-45"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="hexGradVip" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FFE6B0" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#FFE6B0" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <polygon points="210,10 315,70 315,190 210,250 105,190 105,70" fill="url(#hexGradVip)" stroke="#FFE6B0" strokeOpacity="0.22" strokeWidth="1.5" />
        <polygon points="65,45 145,92 145,186 65,232 -15,186 -15,92" fill="url(#hexGradVip)" opacity="0.45" />
        <polygon points="355,45 435,92 435,186 355,232 275,186 275,92" fill="url(#hexGradVip)" opacity="0.45" />
      </svg>
    );
  }

  if (motif === 'hearts') {
    return (
      <svg
        viewBox="0 0 420 260"
        preserveAspectRatio="xMidYMin slice"
        className="absolute inset-x-0 top-0 w-full h-[250px] pointer-events-none select-none opacity-50"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="heartGradCouple" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FFD1E6" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#FF9EC7" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <path
          d="M210 220 C210 220 102 152 102 82 C102 44 132 18 166 18 C186 18 201 29 210 44 C219 29 234 18 254 18 C288 18 318 44 318 82 C318 152 210 220 210 220 Z"
          fill="url(#heartGradCouple)"
          stroke="#FFD1E6"
          strokeOpacity="0.18"
          strokeWidth="1.5"
        />
        <path
          d="M352 110 C352 110 318 88 318 65 C318 52 328 44 339 44 C346 44 350 48 352 53 C354 48 358 44 365 44 C376 44 386 52 386 65 C386 88 352 110 352 110 Z"
          fill="url(#heartGradCouple)"
          opacity="0.7"
        />
        <path
          d="M62 178 C62 178 36 160 36 144 C36 135 43 128 52 128 C57 128 60 131 62 135 C64 131 67 128 72 128 C81 128 88 135 88 144 C88 160 62 178 62 178 Z"
          fill="url(#heartGradCouple)"
          opacity="0.65"
        />
      </svg>
    );
  }

  if (motif === 'trophy') {
    return (
      <svg
        viewBox="0 0 420 260"
        preserveAspectRatio="xMidYMin slice"
        className="absolute inset-x-0 top-0 w-full h-[250px] pointer-events-none select-none opacity-42"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="trophyGradFam" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#CCFBF1" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#5EEAD4" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <path d="M135 28 H285 V125 C285 168 250 198 210 198 C170 198 135 168 135 125 Z" fill="url(#trophyGradFam)" />
        <path d="M135 50 H92 C92 108 112 138 142 142" fill="none" stroke="#99F6E4" strokeOpacity="0.24" strokeWidth="14" strokeLinecap="round" />
        <path d="M285 50 H328 C328 108 308 138 278 142" fill="none" stroke="#99F6E4" strokeOpacity="0.24" strokeWidth="14" strokeLinecap="round" />
        <rect x="190" y="196" width="40" height="44" rx="4" fill="url(#trophyGradFam)" />
        <rect x="148" y="232" width="124" height="22" rx="6" fill="url(#trophyGradFam)" />
      </svg>
    );
  }

  // Stars (BFF)
  return (
    <svg
      viewBox="0 0 420 260"
      preserveAspectRatio="xMidYMin slice"
      className="absolute inset-x-0 top-0 w-full h-[250px] pointer-events-none select-none opacity-45"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="starGradBff" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#DDD6FE" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#A78BFA" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <path d="M210 16 L236 86 L310 92 L252 138 L272 212 L210 170 L148 212 L168 138 L110 92 L184 86 Z" fill="url(#starGradBff)" />
    </svg>
  );
}

/** Crisp 8-point Islamic geometric star lattice overlay matching the lower list in every screenshot */
function GeometricLatticeOverlay({ id, stroke }: { id: string; stroke: string }) {
  return (
    <svg
      className="absolute inset-0 w-full h-full pointer-events-none select-none"
      aria-hidden="true"
    >
      <defs>
        <pattern id={id} width="72" height="72" patternUnits="userSpaceOnUse">
          <g fill="none" stroke={stroke} strokeWidth="1">
            <rect x="18" y="18" width="36" height="36" />
            <rect x="18" y="18" width="36" height="36" transform="rotate(45 36 36)" />
            <path d="M36 0 L36 18 M36 54 L36 72 M0 36 L18 36 M54 36 L72 36" />
            <path d="M0 0 L18 18 M72 0 L54 18 M0 72 L18 54 M72 72 L54 54" />
            <circle cx="36" cy="36" r="6" />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}

/** Crown numeral badge perched atop the #1 / #2 / #3 shields */
function RankCrown({ rank }: { rank: 1 | 2 | 3 }) {
  const palette =
    rank === 1
      ? { fill1: '#FFF2B2', fill2: '#E4A837', stroke: '#8C5912', text: '#6D4107' }
      : rank === 2
        ? { fill1: '#F1F5F9', fill2: '#94A3B8', stroke: '#475569', text: '#334155' }
        : { fill1: '#F5DCCB', fill2: '#B88469', stroke: '#6E4632', text: '#563322' };
  const gid = `crownGrad_${rank}`;

  return (
    <div className="relative z-20 -mb-2.5 flex items-center justify-center">
      <svg width="40" height="28" viewBox="0 0 40 28" aria-label={`Rank ${rank}`}>
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={palette.fill1} />
            <stop offset="100%" stopColor={palette.fill2} />
          </linearGradient>
        </defs>
        <path
          d="M5 23 L2 8 L12 14 L20 3 L28 14 L38 8 L35 23 Z"
          fill={`url(#${gid})`}
          stroke={palette.stroke}
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <text
          x="20"
          y="20.5"
          textAnchor="middle"
          fontSize="11"
          fontWeight="900"
          fill={palette.text}
          fontFamily="ui-sans-serif, system-ui, sans-serif"
        >
          {rank}
        </text>
      </svg>
    </div>
  );
}

/** Live green audio equalizer badge matching Screenshot 4 (Room tab) */
function LiveEqualizerIcon({ size = 'md' }: { size?: 'sm' | 'md' }) {
  const cls = size === 'sm' ? 'w-7 h-7' : 'w-8 h-8';
  return (
    <span
      className={`${cls} rounded-full bg-gradient-to-b from-[#23CA84] to-[#0D9D63] border border-white/25 shadow-[0_3px_10px_rgba(16,185,129,0.45)] flex items-end justify-center gap-[2.5px] pb-[8px] shrink-0`}
      aria-label="Live room"
    >
      <span className="w-[2.5px] h-[7px] rounded-full bg-white" />
      <span className="w-[2.5px] h-[12px] rounded-full bg-white" />
      <span className="w-[2.5px] h-[9px] rounded-full bg-white" />
    </span>
  );
}

/** Winged ornate avatar halo for #1 gold, #2 silver, #3 rose-bronze */
function WingedHalo({ rank }: { rank: 1 | 2 | 3 }) {
  const color =
    rank === 1 ? '#F7CA63' : rank === 2 ? '#CBDCEB' : '#DFB9A2';
  const stroke =
    rank === 1 ? '#A16818' : rank === 2 ? '#647C96' : '#855A44';
  const uid = `wing_${rank}`;

  return (
    <svg
      viewBox="0 0 132 76"
      className="absolute -inset-x-4 top-1 w-[calc(100%+2rem)] h-auto pointer-events-none select-none z-0"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={uid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.92" />
          <stop offset="45%" stopColor={color} />
          <stop offset="100%" stopColor={stroke} />
        </linearGradient>
      </defs>
      {/* Left wing */}
      <path d="M36 52 C18 46 8 30 6 12 C16 20 26 26 36 32 C22 24 14 14 14 4 C24 14 34 22 42 32 Z" fill={`url(#${uid})`} stroke={stroke} strokeWidth="0.9" />
      <path d="M38 60 C22 58 14 48 12 36 C22 42 30 46 40 48 Z" fill={`url(#${uid})`} stroke={stroke} strokeWidth="0.9" opacity="0.9" />
      {/* Right wing */}
      <path d="M96 52 C114 46 124 30 126 12 C116 20 106 26 96 32 C110 24 118 14 118 4 C108 14 98 22 90 32 Z" fill={`url(#${uid})`} stroke={stroke} strokeWidth="0.9" />
      <path d="M94 60 C110 58 118 48 120 36 C110 42 102 46 92 48 Z" fill={`url(#${uid})`} stroke={stroke} strokeWidth="0.9" opacity="0.9" />
    </svg>
  );
}

/** Exact ornate ribbon shield background behind each of the Top 3 podium entries */
function PodiumRibbonCard({
  rank,
  entry,
  category,
  onClick,
}: {
  rank: 1 | 2 | 3;
  entry?: RankRow;
  category: RankingCategory;
  onClick?: () => void;
}) {
  const isFirst = rank === 1;
  const isDual = category === 'couple' || category === 'bff';

  const colors =
    rank === 1
      ? {
          bgTop: '#16A891',
          bgMid: '#07786B',
          bgBot: '#04504A',
          rimLight: '#FFF0BA',
          rimMid: '#E3B04E',
          rimDark: '#9A681C',
          ring: 'ring-[#F7CA63]',
          glow: '0 0 26px rgba(247, 202, 99, 0.55)',
          innerLine: 'rgba(255, 240, 186, 0.36)',
        }
      : rank === 2
        ? {
            bgTop: '#429BE8',
            bgMid: '#1C6AC2',
            bgBot: '#114A8F',
            rimLight: '#F1F6FB',
            rimMid: '#9EB6CE',
            rimDark: '#516B85',
            ring: 'ring-[#D4E3F1]',
            glow: '0 0 18px rgba(147, 197, 253, 0.35)',
            innerLine: 'rgba(226, 237, 248, 0.36)',
          }
        : {
            bgTop: '#D3A78E',
            bgMid: '#AC7B61',
            bgBot: '#825742',
            rimLight: '#F6E5D8',
            rimMid: '#C69D85',
            rimDark: '#7C5440',
            ring: 'ring-[#EACDBD]',
            glow: '0 0 18px rgba(234, 205, 189, 0.32)',
            innerLine: 'rgba(246, 229, 216, 0.34)',
          };

  const shieldId = `shieldFill_${rank}`;
  const rimId = `shieldRim_${rank}`;

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!entry || !onClick}
      className={`relative flex flex-col items-center w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 rounded-xl transition-transform duration-150 ${
        entry && onClick ? 'active:scale-[0.97] cursor-pointer' : 'cursor-default'
      } ${isFirst ? '-mt-4 sm:-mt-5 z-10' : 'mt-2 sm:mt-3'}`}
    >
      {/* Top Crown */}
      {!isDual && <RankCrown rank={rank} />}
      {isDual && <div className="h-3" />}

      {/* Shield Wrapper */}
      <div className={`relative w-full ${isFirst ? 'h-[172px] sm:h-[192px]' : 'h-[150px] sm:h-[168px]'}`}>
        {/* Winged Metallic Ribbon SVG */}
        <svg
          viewBox="0 0 120 158"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full drop-shadow-[0_10px_18px_rgba(0,0,0,0.45)]"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={shieldId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={colors.bgTop} />
              <stop offset="55%" stopColor={colors.bgMid} />
              <stop offset="100%" stopColor={colors.bgBot} />
            </linearGradient>
            <linearGradient id={rimId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={colors.rimLight} />
              <stop offset="48%" stopColor={colors.rimMid} />
              <stop offset="100%" stopColor={colors.rimDark} />
            </linearGradient>
          </defs>

          {/* Outer metallic bevel frame */}
          <path
            d="M10 10 H110 L114 26 L108 32 V124 L60 152 L12 124 V32 L6 26 Z"
            fill={`url(#${rimId})`}
          />
          {/* Inner glossy ribbon body */}
          <path
            d="M14 14 H106 L104 120 L60 144 L16 120 Z"
            fill={`url(#${shieldId})`}
          />
          {/* Subtle vertical sheen stripes */}
          <rect x="24" y="16" width="6" height="106" fill="white" opacity="0.06" />
          <rect x="57" y="16" width="6" height="122" fill="white" opacity="0.05" />
          <rect x="90" y="16" width="6" height="106" fill="white" opacity="0.06" />
          {/* Inner hairline border */}
          <path
            d="M18 18 H102 L100 118 L60 139 L20 118 Z"
            fill="none"
            stroke={colors.innerLine}
            strokeWidth="1"
          />
          {/* Bottom chevron finial emblem */}
          <path
            d="M42 134 L60 149 L78 134 L84 141 L60 157 L36 141 Z"
            fill={`url(#${rimId})`}
            stroke={colors.rimDark}
            strokeWidth="0.6"
          />
          {rank === 1 && (
            <polygon points="60,127 65,134 60,141 55,134" fill={colors.rimLight} />
          )}
        </svg>

        {/* Content positioned over the ribbon shield */}
        <div className="relative z-10 flex flex-col items-center h-full px-1.5 pt-1 pb-6 justify-between">
          {/* Avatar / Twin Avatar Zone */}
          <div className="relative flex items-center justify-center w-full -mt-2">
            {!isDual && <WingedHalo rank={rank} />}
            {isDual && entry ? (
              <div className="relative flex items-center justify-center -space-x-2.5 z-10 mt-1">
                <div
                  className={`${isFirst ? 'w-12 h-12 sm:w-14 sm:h-14' : 'w-11 h-11 sm:w-12 sm:h-12'} rounded-full overflow-hidden ring-2 ${colors.ring} bg-[#181022] flex items-center justify-center shadow-md`}
                >
                  {entry.photoURL ? (
                    <img src={entry.photoURL} alt={entry.name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-xs font-bold text-white">{entry.name.charAt(0).toUpperCase()}</span>
                  )}
                </div>
                <span className="relative z-20 -mx-2 w-6 h-6 rounded-full bg-gradient-to-br from-[#FF8CC6] via-[#EC4899] to-[#BE185D] border border-white/80 shadow-[0_0_12px_rgba(244,114,182,0.9)] flex items-center justify-center text-[11px] leading-none">
                  {category === 'couple' ? '💗' : '✨'}
                </span>
                <div
                  className={`${isFirst ? 'w-12 h-12 sm:w-14 sm:h-14' : 'w-11 h-11 sm:w-12 sm:h-12'} rounded-full overflow-hidden ring-2 ${colors.ring} bg-[#181022] flex items-center justify-center shadow-md`}
                >
                  {entry.partnerPhotoURL ? (
                    <img src={entry.partnerPhotoURL} alt={entry.partnerName || 'Partner'} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-xs font-bold text-white">
                      {(entry.partnerName || 'P').charAt(0).toUpperCase()}
                    </span>
                  )}
                </div>
              </div>
            ) : (
              <div className="relative z-10 flex flex-col items-center">
                <div
                  style={{ boxShadow: entry ? colors.glow : undefined }}
                  className={`${isFirst ? 'w-[66px] h-[66px] sm:w-[76px] sm:h-[76px]' : 'w-[56px] h-[56px] sm:w-[66px] sm:h-[66px]'} rounded-full overflow-hidden ${
                    entry?.equippedFrameId
                      ? getFrameRingClass(entry.equippedFrameId)
                      : `ring-[2.5px] ${colors.ring}`
                  } bg-[#120A1E]/90 flex items-center justify-center`}
                >
                  {entry?.photoURL ? (
                    <img
                      src={entry.photoURL}
                      alt={entry.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : entry ? (
                    <span className="font-display text-lg font-extrabold text-[#FFE8A6]">
                      {entry.name.charAt(0).toUpperCase()}
                    </span>
                  ) : (
                    <Plus className="w-5 h-5 text-white/40" />
                  )}
                </div>
                {category === 'room' && entry && (
                  <div className="-mt-3.5 relative z-20">
                    {entry.isLive ? (
                      <LiveEqualizerIcon size="sm" />
                    ) : (
                      <span className="w-7 h-7 rounded-full bg-gradient-to-b from-[#3BA1FF] to-[#197CE8] border border-white/40 shadow-md flex items-center justify-center text-white">
                        <Plus className="w-4 h-4" strokeWidth={2.8} />
                      </span>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Name, Badge & Score inside Shield */}
          <div className="flex flex-col items-center text-center w-full mt-auto gap-0.5">
            {entry ? (
              <>
                <div className="flex items-center justify-center gap-0.5 max-w-[96%]">
                  <p className="text-[11px] sm:text-xs font-bold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)] truncate leading-tight">
                    {entry.name}
                  </p>
                  {entry.levelNumber && entry.levelNumber > 0 ? (
                    <CharmTierIcon level={entry.levelNumber} showNumber size="xs" />
                  ) : null}
                </div>
                {entry.partnerName && (
                  <p className="text-[10px] font-semibold text-white/90 truncate max-w-[90%] leading-tight">
                    {entry.partnerName}
                  </p>
                )}
                {entry.vipLevel && entry.vipLevel >= 1 ? (
                  <VipBadge level={entry.vipLevel} size="xs" glow />
                ) : entry.badgeText && !entry.familyTag ? (
                  <span className="px-1.5 py-[1px] rounded bg-gradient-to-r from-[#FDE68A] to-[#D97706] text-[9px] font-black text-[#3B1E02] leading-tight tracking-wide">
                    {entry.badgeText}
                  </span>
                ) : null}
                {entry.familyTag && (
                  <div className="flex items-center justify-center gap-1 max-w-[94%]">
                    {entry.familyLevel ? (
                      <span className="px-1 py-[1px] rounded bg-[#1E88E5] text-[8px] font-extrabold text-white tabular-nums">
                        {entry.familyLevel}
                      </span>
                    ) : null}
                    <FamilyTagBadge
                      tag={entry.familyTag}
                      level={entry.familyLevel}
                      weeklyTag={entry.weeklyTierTag}
                      size="xs"
                      glow
                    />
                  </div>
                )}
                <div className="flex flex-col items-center leading-tight mt-0.5">
                  <p className="text-[12px] sm:text-[13px] font-extrabold text-white tabular-nums tracking-tight drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]">
                    {entry.scoreValue.toLocaleString()}
                  </p>
                  {(category === 'popularity' || category === 'vip') && (
                    <span className="text-[9px] font-semibold text-white/85 tracking-wide">
                      {category === 'vip' ? 'Growth' : 'Charm'}
                    </span>
                  )}
                </div>
              </>
            ) : (
              <p className="text-[10px] font-medium text-white/60 pb-2">Open Spot</p>
            )}
          </div>
        </div>
      </div>
    </button>
  );
}

/** Decorative ring styling around #4+ list avatars matching the screenshots */
function getListRingClass(category: RankingCategory, idx: number): string {
  if (category === 'vip') {
    return idx % 2 === 0
      ? 'ring-2 ring-[#F5B731] shadow-[0_0_12px_rgba(245,183,49,0.38)]'
      : 'ring-2 ring-[#60A5FA] shadow-[0_0_12px_rgba(96,165,250,0.35)]';
  }
  if (category === 'family') {
    const rings = [
      'ring-2 ring-[#F5B731] shadow-[0_0_12px_rgba(245,183,49,0.35)]',
      'ring-2 ring-[#C084FC] shadow-[0_0_12px_rgba(192,132,252,0.35)]',
      'ring-2 ring-[#38BDF8] shadow-[0_0_12px_rgba(56,189,248,0.35)]',
    ];
    return rings[idx % rings.length];
  }
  if (category === 'room') {
    return 'ring-1 ring-white/25';
  }
  const popRings = [
    'ring-2 ring-[#F59E0B]/85 shadow-[0_0_10px_rgba(245,158,11,0.35)]',
    'ring-2 ring-[#60A5FA]/85 shadow-[0_0_10px_rgba(96,165,250,0.32)]',
    'ring-1 ring-[#D8B4FE]/65',
  ];
  return popRings[idx % popRings.length];
}

export function RankingView({
  user,
  extras,
  social,
  leaderboard,
  rooms,
  remoteFamilies = [],
  liveCounts = {},
  dayKey = '',
  initialCategory = 'popularity',
  onBack,
  onOpenRooms,
  onOpenVip,
  onOpenFamily,
  onOpenPartner,
  onSelectRoom,
  onOpenUserProfile,
}: RankingViewProps) {
  const [category, setCategory] = useState<RankingCategory>(initialCategory);

  useEffect(() => {
    setCategory(initialCategory);
  }, [initialCategory]);
  const [periodByCat, setPeriodByCat] = useState<Record<RankingCategory, string>>({
    popularity: 'Yesterday',
    vip: 'Yesterday',
    couple: 'Weekly',
    room: 'Daily',
    bff: 'Weekly',
    family: 'Weekly',
  });
  const [region, setRegion] = useState('Global');
  const [regionOpen, setRegionOpen] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);

  const theme = CATEGORIES.find((c) => c.id === category) || CATEGORIES[0];
  const activePeriod = periodByCat[category] || theme.defaultFilter;

  const setActivePeriod = (val: string) => {
    setPeriodByCat((prev) => ({ ...prev, [category]: val }));
  };

  const yesterdayTop1Global = useMemo(() => {
    const withYesterday = leaderboard
      .filter((p) => getEffectiveYesterdayCharm(p) > 0)
      .sort((a, b) => {
        const diff = getEffectiveYesterdayCharm(b) - getEffectiveYesterdayCharm(a);
        if (diff !== 0) return diff;
        return (b.charmPoints || 0) - (a.charmPoints || 0);
      });
    return withYesterday[0] || null;
  }, [leaderboard]);

  const yesterdayTop1Vip = useMemo(() => {
    const merged = new Map<
      string,
      { uid: string; yesterdayGrowth: number; totalGrowth: number }
    >();
    if (user) {
      const remoteSelf = leaderboard.find((p) => p.uid === user.uid);
      merged.set(user.uid, {
        uid: user.uid,
        yesterdayGrowth: Math.max(
          getEffectiveYesterdayVipGrowth(extras),
          remoteSelf ? getEffectiveYesterdayVipGrowth(remoteSelf) : 0,
        ),
        totalGrowth: Math.max(
          Math.max(0, Number(extras.vipGrowth || 0)),
          Math.max(0, Number(remoteSelf?.vipGrowth || 0)),
        ),
      });
    }
    for (const p of leaderboard) {
      if (merged.has(p.uid)) continue;
      merged.set(p.uid, {
        uid: p.uid,
        yesterdayGrowth: getEffectiveYesterdayVipGrowth(p),
        totalGrowth: Math.max(0, Number(p.vipGrowth || 0)),
      });
    }
    const sorted = Array.from(merged.values())
      .filter((c) => c.yesterdayGrowth > 0)
      .sort((a, b) => b.yesterdayGrowth - a.yesterdayGrowth || b.totalGrowth - a.totalGrowth);
    return sorted[0] || null;
  }, [leaderboard, user, extras]);

  useEffect(() => {
    if (!user) return;
    const yesterdayKey = getYesterdayDateKey();
    const selfProfile = leaderboard.find((p) => p.uid === user.uid);
    const shouldAddCharmCeleb =
      yesterdayTop1Global?.uid === user.uid &&
      !(selfProfile?.celebrityDates || []).includes(yesterdayKey);
    const shouldAddVipCeleb =
      yesterdayTop1Vip?.uid === user.uid &&
      !(selfProfile?.vipCelebrityDates || []).includes(yesterdayKey);

    if (!shouldAddCharmCeleb && !shouldAddVipCeleb) return;

    const nextCharmDates = shouldAddCharmCeleb
      ? [yesterdayKey, ...(selfProfile?.celebrityDates || [])].slice(0, 31)
      : undefined;
    const nextVipDates = shouldAddVipCeleb
      ? [yesterdayKey, ...(selfProfile?.vipCelebrityDates || [])].slice(0, 31)
      : undefined;

    syncUserVipBadgeToProfile(user.uid, {
      celebrityDates: nextCharmDates,
      vipCelebrityDates: nextVipDates,
    }).catch(() => {});
  }, [user, leaderboard, yesterdayTop1Global, yesterdayTop1Vip]);

  const topCelebrityUidSet = useMemo(() => {
    const top = [...leaderboard]
      .filter((p) => (p.charmPoints || 0) > 0)
      .sort((a, b) => (b.charmPoints || 0) - (a.charmPoints || 0))
      .slice(0, 12);
    const set = new Set(top.map((p) => p.uid));
    if (yesterdayTop1Global) {
      set.add(yesterdayTop1Global.uid);
    }
    if (yesterdayTop1Vip) {
      set.add(yesterdayTop1Vip.uid);
    }
    return set;
  }, [leaderboard, yesterdayTop1Global, yesterdayTop1Vip]);

  const rows: RankRow[] = useMemo(() => {
    if (category === 'popularity') {
      const getScore = (p: PublicProfile) => {
        if (activePeriod === 'Today') return getEffectiveDailyCharm(p);
        if (activePeriod === 'Yesterday') return getEffectiveYesterdayCharm(p);
        return p.charmPoints || 0;
      };

      const filteredBase =
        region === 'Friends' && user
          ? leaderboard.filter(
              (p) =>
                p.uid === user.uid ||
                (social.partnerName && p.displayName === social.partnerName) ||
                (social.bffName && p.displayName === social.bffName),
            )
          : leaderboard;

      const sorted = [...filteredBase].sort((a, b) => {
        const diff = getScore(b) - getScore(a);
        if (diff !== 0) return diff;
        return (b.charmPoints || 0) - (a.charmPoints || 0);
      });

      const finalRows = sorted.filter((p) => getScore(p) > 0);

      if (activePeriod === 'Celebrity') {
        const yesterdayTop1 =
          filteredBase
            .filter((p) => getEffectiveYesterdayCharm(p) > 0)
            .sort((a, b) => {
              const diff = getEffectiveYesterdayCharm(b) - getEffectiveYesterdayCharm(a);
              if (diff !== 0) return diff;
              return (b.charmPoints || 0) - (a.charmPoints || 0);
            })[0] || null;

        const yesterdayKey = getYesterdayDateKey();
        const seen = new Set<string>();
        const celebrityProfiles: Array<{ profile: PublicProfile; dateLabel: string; score: number }> = [];

        if (yesterdayTop1) {
          seen.add(yesterdayTop1.uid);
          celebrityProfiles.push({
            profile: yesterdayTop1,
            dateLabel: formatShortDayMonth(yesterdayKey),
            score: getEffectiveYesterdayCharm(yesterdayTop1),
          });
        }

        for (const p of finalRows) {
          if (seen.has(p.uid)) continue;
          if ((p.celebrityDates?.length || 0) > 0) {
            seen.add(p.uid);
            celebrityProfiles.push({
              profile: p,
              dateLabel: p.celebrityDates?.[0]
                ? formatShortDayMonth(p.celebrityDates[0])
                : formatShortDayMonth(yesterdayKey),
              score: getScore(p),
            });
          }
        }

        const famById = new Map(remoteFamilies.map((f) => [f.familyId, f]));
        const famByTag = new Map(remoteFamilies.map((f) => [(f.tag || '').toUpperCase(), f]));

        return celebrityProfiles.map(({ profile: p, dateLabel, score }) => {
          const matchedFam =
            (p.familyId ? famById.get(p.familyId) : undefined) ||
            (p.familyTag ? famByTag.get(p.familyTag.toUpperCase()) : undefined);
          return {
            id: p.uid,
            name: p.displayName,
            scoreValue: score,
            photoURL: p.photoURL,
            familyTag: matchedFam?.tag || p.familyTag,
            familyLevel: matchedFam?.level ?? p.familyLevel,
            weeklyTierTag: matchedFam?.weeklyTierTag || p.familyWeeklyTag,
            isCelebrity: true,
            celebrityDateLabel: dateLabel,
            levelNumber: getCharmLevel(p.charmPoints),
            vipLevel: p.vipActive ? p.vipLevel : undefined,
            equippedFrameId: p.uid === user?.uid ? extras.equippedFrameId : p.equippedFrameId,
          };
        });
      }

      const famById = new Map(remoteFamilies.map((f) => [f.familyId, f]));
      const famByTag = new Map(remoteFamilies.map((f) => [(f.tag || '').toUpperCase(), f]));

      return finalRows.map((p, idx) => {
        const matchedFam =
          (p.familyId ? famById.get(p.familyId) : undefined) ||
          (p.familyTag ? famByTag.get(p.familyTag.toUpperCase()) : undefined);
        return {
          id: p.uid,
          name: p.displayName,
          scoreValue: getScore(p),
          photoURL: p.photoURL,
          familyTag: matchedFam?.tag || p.familyTag,
          familyLevel: matchedFam?.level ?? p.familyLevel,
          weeklyTierTag: matchedFam?.weeklyTierTag || p.familyWeeklyTag,
          isCelebrity: topCelebrityUidSet.has(p.uid),
          celebrityDateLabel: p.celebrityDates?.[0]
            ? formatShortDayMonth(p.celebrityDates[0])
            : formatShortDayMonth(-idx),
          levelNumber: getCharmLevel(p.charmPoints),
          vipLevel: p.vipActive ? p.vipLevel : undefined,
          equippedFrameId: p.uid === user?.uid ? extras.equippedFrameId : p.equippedFrameId,
        };
      });
    }

    if (category === 'vip') {
      interface VipCandidate {
        uid: string;
        name: string;
        photoURL?: string;
        familyTag?: string;
        vipActive: boolean;
        vipLevel: number;
        totalGrowth: number;
        todayGrowth: number;
        yesterdayGrowth: number;
        vipCelebrityDates?: string[];
      }

      const candidates: VipCandidate[] = [];
      const seenUids = new Set<string>();

      if (user) {
        const remoteSelf = leaderboard.find((p) => p.uid === user.uid);
        const totalGrowth = Math.max(
          Math.max(0, Number(extras.vipGrowth || 0)),
          Math.max(0, Number(remoteSelf?.vipGrowth || 0)),
        );
        const todayGrowth = Math.max(
          getEffectiveDailyVipGrowth(extras),
          remoteSelf ? getEffectiveDailyVipGrowth(remoteSelf) : 0,
        );
        const yesterdayGrowth = Math.max(
          getEffectiveYesterdayVipGrowth(extras),
          remoteSelf ? getEffectiveYesterdayVipGrowth(remoteSelf) : 0,
        );
        const vipActive = Boolean(remoteSelf?.vipActive ?? extras.vipActive);
        const vipLevel = vipActive
          ? Math.max(
              1,
              remoteSelf?.vipLevel ?? getEffectiveVipLevel({ ...extras, vipActive, vipGrowth: totalGrowth }),
            )
          : 0;

        seenUids.add(user.uid);
        candidates.push({
          uid: user.uid,
          name: user.displayName,
          photoURL: extras.customAvatarUrl || user.photoURL || remoteSelf?.photoURL,
          familyTag: social.family.joined ? social.family.tag : remoteSelf?.familyTag,
          vipActive,
          vipLevel,
          totalGrowth,
          todayGrowth,
          yesterdayGrowth,
          vipCelebrityDates: remoteSelf?.vipCelebrityDates,
        });
      }

      for (const p of leaderboard) {
        if (seenUids.has(p.uid)) continue;
        seenUids.add(p.uid);
        const totalGrowth = Math.max(0, Number(p.vipGrowth || 0));
        const todayGrowth = getEffectiveDailyVipGrowth(p);
        const yesterdayGrowth = getEffectiveYesterdayVipGrowth(p);
        const vipActive = Boolean(p.vipActive);
        const vipLevel = vipActive
          ? Math.max(1, p.vipLevel || getVipLevel(totalGrowth))
          : 0;
        candidates.push({
          uid: p.uid,
          name: p.displayName,
          photoURL: p.photoURL,
          familyTag: p.familyTag,
          vipActive,
          vipLevel,
          totalGrowth,
          todayGrowth,
          yesterdayGrowth,
          vipCelebrityDates: p.vipCelebrityDates,
        });
      }

      if (activePeriod === 'Celebrity') {
        const yesterdayKey = getYesterdayDateKey();
        const celebRows: RankRow[] = [];
        const addedCeleb = new Set<string>();

        const yesterdayEarners = candidates
          .filter((c) => c.yesterdayGrowth > 0)
          .sort(
            (a, b) =>
              b.yesterdayGrowth - a.yesterdayGrowth ||
              b.totalGrowth - a.totalGrowth ||
              b.vipLevel - a.vipLevel,
          );

        for (const c of yesterdayEarners) {
          if (addedCeleb.has(c.uid)) continue;
          addedCeleb.add(c.uid);
          celebRows.push({
            id: c.uid,
            name: c.name,
            badgeText: c.vipLevel >= 1 ? `V${c.vipLevel}` : undefined,
            vipLevel: c.vipLevel >= 1 ? c.vipLevel : undefined,
            scoreValue: c.yesterdayGrowth,
            photoURL: c.photoURL,
            familyTag: c.familyTag,
            equippedFrameId:
              c.uid === user?.uid
                ? extras.equippedFrameId
                : leaderboard.find((p) => p.uid === c.uid)?.equippedFrameId,
            isCelebrity: true,
            celebrityDateLabel: formatShortDayMonth(yesterdayKey),
          });
        }

        const pastVipCelebs = candidates
          .filter(
            (c) =>
              !addedCeleb.has(c.uid) &&
              (c.vipCelebrityDates?.length || 0) > 0 &&
              c.totalGrowth > 0,
          )
          .sort((a, b) => b.totalGrowth - a.totalGrowth || b.vipLevel - a.vipLevel);

        for (const c of pastVipCelebs) {
          addedCeleb.add(c.uid);
          celebRows.push({
            id: c.uid,
            name: c.name,
            badgeText: c.vipLevel >= 1 ? `V${c.vipLevel}` : undefined,
            vipLevel: c.vipLevel >= 1 ? c.vipLevel : undefined,
            scoreValue: c.totalGrowth,
            photoURL: c.photoURL,
            familyTag: c.familyTag,
            equippedFrameId:
              c.uid === user?.uid
                ? extras.equippedFrameId
                : leaderboard.find((p) => p.uid === c.uid)?.equippedFrameId,
            isCelebrity: true,
            celebrityDateLabel: c.vipCelebrityDates?.[0]
              ? formatShortDayMonth(c.vipCelebrityDates[0])
              : formatShortDayMonth(yesterdayKey),
          });
        }

        return celebRows;
      }

      const getVipPeriodScore = (c: VipCandidate) => {
        if (activePeriod === 'Today') return c.todayGrowth;
        if (activePeriod === 'Yesterday') return c.yesterdayGrowth;
        return c.totalGrowth;
      };

      // Strictly exclude any user with 0 growth points for the active VIP period
      return candidates
        .map((c) => ({ candidate: c, score: getVipPeriodScore(c) }))
        .filter(({ score }) => score > 0)
        .sort(
          (a, b) =>
            b.score - a.score ||
            b.candidate.totalGrowth - a.candidate.totalGrowth ||
            b.candidate.vipLevel - a.candidate.vipLevel,
        )
        .map(({ candidate: c, score }) => ({
          id: c.uid,
          name: c.name,
          badgeText: c.vipLevel >= 1 ? `V${c.vipLevel}` : undefined,
          vipLevel: c.vipLevel >= 1 ? c.vipLevel : undefined,
          scoreValue: score,
          photoURL: c.photoURL,
          familyTag: c.familyTag,
          equippedFrameId:
            c.uid === user?.uid
              ? extras.equippedFrameId
              : leaderboard.find((p) => p.uid === c.uid)?.equippedFrameId,
          isCelebrity: topCelebrityUidSet.has(c.uid),
        }));
    }

    if (category === 'couple') {
      if (user && social.partnerName) {
        return [
          {
            id: `pair_${user.uid}`,
            name: user.displayName,
            partnerName: social.partnerName,
            scoreValue: user.charmPoints,
            photoURL: extras.customAvatarUrl || user.photoURL,
          },
        ];
      }
      return [];
    }

    if (category === 'bff') {
      if (user && social.bffName) {
        return [
          {
            id: `bff_${user.uid}`,
            name: user.displayName,
            partnerName: social.bffName,
            scoreValue: user.charmPoints,
            photoURL: extras.customAvatarUrl || user.photoURL,
          },
        ];
      }
      return [];
    }

    if (category === 'room') {
      return [...rooms]
        .sort((a, b) => b.charmTotal - a.charmTotal)
        .map((r) => {
          const live = liveCounts[r.roomId];
          const hasLive = Boolean(live && live.listeners > 0);
          return {
            id: r.roomId,
            name: r.title,
            scoreValue: r.charmTotal,
            photoURL: r.roomCoverPhoto || r.hostPhoto,
            isLive: hasLive,
            roomRef: r,
          };
        });
    }

    return getAllRankedFamilies(social.family, remoteFamilies).map((f) => ({
      id: f.id,
      name: f.name,
      familyTag: f.tag,
      familyLevel: f.level,
      weeklyTierTag: f.weeklyTierTag || 'RISING',
      scoreValue: f.activeness,
      photoURL: f.iconUrl,
    }));
  }, [
    category,
    activePeriod,
    leaderboard,
    topCelebrityUidSet,
    rooms,
    remoteFamilies,
    liveCounts,
    dayKey,
    user,
    extras,
    social,
    region,
  ]);

  const top3 = rows.slice(0, 3);
  const rest = rows.slice(3);

  const userRankIdx = user
    ? rows.findIndex(
        (r) => r.id === user.uid || r.id === `pair_${user.uid}` || r.id === `bff_${user.uid}`,
      )
    : -1;

  const myRoom = user ? rooms.find((r) => r.hostUid === user.uid) : undefined;

  const handlePartnerAction = onOpenPartner || onOpenRooms;

  const handleBottomCta = () => {
    if (category === 'vip') return onOpenVip();
    if (category === 'couple' || category === 'bff') return handlePartnerAction();
    if (category === 'family') {
      return onOpenFamily();
    }
    if (category === 'room' && myRoom) {
      return onSelectRoom(myRoom);
    }
    return onOpenRooms();
  };

  return (
    <div
      className="relative min-h-[100dvh] w-full flex flex-col overflow-x-clip text-white pb-36 lg:pb-24 transition-colors duration-300"
      style={{ background: theme.pageBg }}
    >
      {/* Top radial color wash & translucent architectural motif */}
      <div
        className="absolute inset-x-0 top-0 h-[340px] pointer-events-none"
        style={{ background: theme.headerGlow }}
      />
      <BackdropMotif motif={theme.motif} />

      <div className="relative z-10 w-full max-w-2xl mx-auto flex-1 flex flex-col">
        {/* Top App Bar (<  Ranking  ?) */}
        <header className="h-14 px-2 sm:px-4 flex items-center justify-between">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="w-11 h-11 rounded-full flex items-center justify-center text-white hover:bg-white/10 active:scale-95 transition cursor-pointer"
          >
            <ChevronLeft className="w-7 h-7" strokeWidth={2.2} />
          </button>
          <h1 className="text-[20px] font-semibold tracking-wide text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.28)]">
            Ranking
          </h1>
          <button
            type="button"
            onClick={() => setRulesOpen(true)}
            aria-label="Ranking rules"
            className="w-11 h-11 rounded-full flex items-center justify-center text-white/90 hover:bg-white/10 active:scale-95 transition cursor-pointer"
          >
            <HelpCircle className="w-6 h-6" strokeWidth={1.9} />
          </button>
        </header>

        {/* Horizontal Category Tabs (clean typography matching screenshots) */}
        <nav
          aria-label="Ranking categories"
          className="flex items-center justify-between gap-4 sm:gap-6 px-4 pt-1 pb-3 overflow-x-auto no-scrollbar"
        >
          {CATEGORIES.map((c) => {
            const active = category === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setCategory(c.id);
                  setRegionOpen(false);
                }}
                className={`whitespace-nowrap shrink-0 py-1.5 transition-all cursor-pointer ${
                  active
                    ? 'text-[17px] font-bold text-white drop-shadow-[0_2px_8px_rgba(255,255,255,0.25)]'
                    : 'text-[15.5px] font-normal text-white/75 hover:text-white'
                }`}
              >
                {c.label}
              </button>
            );
          })}
        </nav>

        {/* Sub-Period Capsule Track (+ Global dropdown on Popularity) */}
        <div className="px-3.5 sm:px-5 pb-3 relative z-30">
          <div className="flex items-center rounded-full bg-black/22 border border-white/15 p-[3px] backdrop-blur-sm">
            <div className="flex-1 flex items-center">
              {theme.filters.map((f) => {
                const active = activePeriod === f;
                return (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setActivePeriod(f)}
                    style={active ? { color: theme.activePillText } : undefined}
                    className={`flex-1 min-h-[34px] px-2 rounded-full text-[12.5px] font-semibold whitespace-nowrap transition-all cursor-pointer ${
                      active
                        ? 'bg-gradient-to-b from-white via-[#F5F7FF] to-[#DDE5F2] shadow-[0_2px_10px_rgba(255,255,255,0.3)]'
                        : 'text-white/85 hover:text-white'
                    }`}
                  >
                    {f}
                  </button>
                );
              })}
            </div>

            {theme.hasRegion && (
              <div className="relative pl-1.5 border-l border-white/25 ml-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setRegionOpen((v) => !v)}
                  className="min-h-[34px] px-2.5 flex items-center gap-1 text-[12.5px] font-medium text-white/90 hover:text-white whitespace-nowrap cursor-pointer"
                >
                  {region}
                  <ChevronDown className="w-3.5 h-3.5 opacity-80" />
                </button>
                {regionOpen && (
                  <div className="absolute right-0 mt-2 w-36 rounded-2xl bg-[#241042]/98 border border-white/20 shadow-2xl overflow-hidden z-40">
                    {REGIONS.map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => {
                          setRegion(r);
                          setRegionOpen(false);
                        }}
                        className={`w-full text-left px-3.5 py-2.5 text-xs font-medium cursor-pointer transition-colors ${
                          region === r
                            ? 'bg-white/15 text-white font-bold'
                            : 'text-white/80 hover:bg-white/10'
                        }`}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Weekly Reset Note for Family Ranking */}
        {category === 'family' && (
          <div className="px-4 pb-1 flex justify-center">
            <span className="px-3 py-1 rounded-full bg-black/25 border border-white/15 text-[10.5px] font-semibold text-white/85">
              Weekly Activeness resets every Monday · Bonus charm & tier tag awarded
            </span>
          </div>
        )}

        {(category === 'popularity' || category === 'vip') && activePeriod === 'Celebrity' ? (
          /* EXACT WEPLAY CELEBRITY GRID (Screenshot Match: < This Month > + 3-col golden curved square frames + name & date) */
          <section className="px-3 sm:px-5 pt-2 pb-10">
            {/* Centered < This Month > Banner */}
            <div className="flex items-center justify-center gap-2.5 my-3">
              <span className="h-[1px] flex-1 max-w-[80px] bg-gradient-to-r from-transparent to-[#FDE68A]/70" />
              <div
                className={`px-4 py-1 rounded-full border border-[#FDE68A]/65 shadow-[0_0_16px_rgba(253,230,138,0.28)] flex items-center gap-2.5 ${
                  category === 'vip'
                    ? 'bg-gradient-to-b from-[#78350F]/95 to-[#451A03]/95'
                    : 'bg-gradient-to-b from-[#6B21A8]/90 to-[#3B0764]/95'
                }`}
              >
                <span className="text-[#FDE68A]/85 text-xs font-bold">‹</span>
                <span className="text-[13px] font-extrabold text-white tracking-wide">
                  {category === 'vip' ? 'VIP Celebrity' : 'This Month'}
                </span>
                <span className="text-[#FDE68A]/85 text-xs font-bold">›</span>
              </div>
              <span className="h-[1px] flex-1 max-w-[80px] bg-gradient-to-l from-transparent to-[#FDE68A]/70" />
            </div>

            {rows.length === 0 ? (
              <div className="py-16 text-center text-white/75 text-sm px-4">
                {category === 'vip'
                  ? 'No VIP celebrities ranked from yesterday yet. Earn VIP Growth points to shine on Celebrity!'
                  : 'No celebrities ranked yet. Send gifts to shine on the Hall of Fame!'}
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-x-3 gap-y-5 pt-2">
                {rows.slice(0, 12).map((item, idx) => {
                  const nameColor =
                    idx % 3 === 0
                      ? 'text-[#FDE68A]'
                      : idx % 3 === 1
                        ? 'text-[#FCA5A5]'
                        : 'text-[#FDBA74]';
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() =>
                        onOpenUserProfile?.({
                          uid: item.id,
                          displayName: item.name,
                          photoURL: item.photoURL,
                        })
                      }
                      className="flex flex-col items-center text-center cursor-pointer group focus:outline-none"
                    >
                      {/* Ornate Golden Curved Square Frame with bottom diamond crest */}
                      <div className="relative w-full aspect-square rounded-[14px] p-[2.5px] bg-gradient-to-b from-[#FEF08A] via-[#D97706] to-[#FDE68A] shadow-[0_6px_18px_rgba(0,0,0,0.45),0_0_14px_rgba(251,191,36,0.25)] group-hover:scale-[1.03] transition-transform">
                        <div className="relative w-full h-full rounded-[11.5px] overflow-hidden bg-[#1E0E38]">
                          {item.photoURL ? (
                            <img
                              src={item.photoURL}
                              alt={item.name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#581C87] to-[#1E1B4B] text-2xl font-black text-[#FDE68A]">
                              {item.name.charAt(0).toUpperCase()}
                            </div>
                          )}
                          {/* Curved metallic golden bottom ribbon arc */}
                          <svg
                            viewBox="0 0 120 34"
                            className="absolute inset-x-0 bottom-0 w-full h-[28%] pointer-events-none"
                            preserveAspectRatio="none"
                          >
                            <defs>
                              <linearGradient id={`celebGoldArc_${idx}`} x1="0" y1="0" x2="1" y2="0">
                                <stop offset="0%" stopColor="#B45309" />
                                <stop offset="28%" stopColor="#FDE68A" />
                                <stop offset="50%" stopColor="#FFFFFF" />
                                <stop offset="72%" stopColor="#F59E0B" />
                                <stop offset="100%" stopColor="#92400E" />
                              </linearGradient>
                            </defs>
                            <path
                              d="M0 10 Q60 32 120 10 L120 34 L0 34 Z"
                              fill={`url(#celebGoldArc_${idx})`}
                            />
                            <path
                              d="M52 24 L60 11 L68 24 L60 31 Z"
                              fill="#FEF9C3"
                              stroke="#92400E"
                              strokeWidth="1.2"
                            />
                          </svg>
                        </div>
                      </div>
                      <p className={`mt-2 text-[12.5px] font-extrabold truncate w-full ${nameColor}`}>
                        {item.name}
                      </p>
                      <p className="text-[10.5px] font-bold text-[#FDE68A]/90 tabular-nums leading-tight mt-0.5">
                        {item.scoreValue.toLocaleString()} {theme.unitLabel}
                      </p>
                      <p className="text-[10.5px] font-semibold text-white/70 tabular-nums leading-tight mt-0.5">
                        {item.celebrityDateLabel || formatShortDayMonth(-idx)}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        ) : (
          <>
            {/* Top 3 Podium Shield Banners (#2 Left · #1 Center Tallest · #3 Right) */}
            <section className="px-2.5 sm:px-5 pt-4 pb-3">
              <div className="grid grid-cols-3 items-end gap-2 sm:gap-3.5">
                <PodiumRibbonCard
                  rank={2}
                  entry={top3[1]}
                  category={category}
                  onClick={
                    top3[1]?.roomRef
                      ? () => onSelectRoom(top3[1].roomRef!)
                      : top3[1] && !top3[1].isLocked && (category === 'popularity' || category === 'vip') && onOpenUserProfile
                        ? () =>
                            onOpenUserProfile({
                              uid: top3[1].id,
                              displayName: top3[1].name,
                              photoURL: top3[1].photoURL,
                            })
                        : undefined
                  }
                />
                <PodiumRibbonCard
                  rank={1}
                  entry={top3[0]}
                  category={category}
                  onClick={
                    top3[0]?.roomRef
                      ? () => onSelectRoom(top3[0].roomRef!)
                      : top3[0] && !top3[0].isLocked && (category === 'popularity' || category === 'vip') && onOpenUserProfile
                        ? () =>
                            onOpenUserProfile({
                              uid: top3[0].id,
                              displayName: top3[0].name,
                              photoURL: top3[0].photoURL,
                            })
                        : undefined
                  }
                />
                <PodiumRibbonCard
                  rank={3}
                  entry={top3[2]}
                  category={category}
                  onClick={
                    top3[2]?.roomRef
                      ? () => onSelectRoom(top3[2].roomRef!)
                      : top3[2] && !top3[2].isLocked && (category === 'popularity' || category === 'vip') && onOpenUserProfile
                        ? () =>
                            onOpenUserProfile({
                              uid: top3[2].id,
                              displayName: top3[2].name,
                              photoURL: top3[2].photoURL,
                            })
                        : undefined
                  }
                />
              </div>
            </section>

            {/* Rounded Geometric Star-Lattice Container for #4+ List */}
            <section
              className="relative flex-1 rounded-t-[26px] mx-1.5 sm:mx-4 overflow-hidden min-h-[280px]"
              style={{
                backgroundColor: theme.listBg,
                borderTop: `1px solid ${theme.listBorder}`,
                borderLeft: `1px solid ${theme.listBorder}`,
                borderRight: `1px solid ${theme.listBorder}`,
              }}
            >
              <GeometricLatticeOverlay id={`lattice_${category}`} stroke={theme.latticeStroke} />

              <div className="relative z-10 px-3 sm:px-5 py-3">
                {rows.length === 0 ? (
                  <div className="py-16 px-4 text-center space-y-3">
                    <Sparkles className="w-9 h-9 text-white/75 mx-auto" />
                    <h2 className="text-base font-bold text-white">
                      No entries on {theme.label} ranking yet
                    </h2>
                <p className="text-xs text-white/65 max-w-xs mx-auto leading-relaxed">
                  {category === 'vip'
                    ? activePeriod === 'Today'
                      ? 'Only users who grow VIP points today appear here. Send gifts or boost VIP to enter!'
                      : activePeriod === 'Yesterday'
                        ? 'No users recorded VIP growth points yesterday.'
                        : 'Grow VIP points (via gifts, shop, or VIP plans) to appear on the Royal VIP Ranking.'
                    : category === 'couple'
                      ? 'Link a Partner to claim your spot on the Couple Ranking.'
                      : category === 'bff'
                        ? 'Link a BFF to appear on the BFF Bond Ranking.'
                        : category === 'family'
                          ? 'Create or join a Family to climb the Activeness board.'
                          : 'Send gifts in voice rooms to climb to the #1 throne.'}
                </p>
                <button
                  type="button"
                  onClick={handleBottomCta}
                  className={`mt-2 min-h-[42px] px-6 rounded-full text-xs font-bold cursor-pointer active:scale-95 transition ${theme.ctaClass}`}
                >
                  {category === 'vip'
                    ? 'Activate VIP'
                    : category === 'couple'
                      ? 'Go Propose'
                      : category === 'bff'
                        ? 'Link BFF'
                        : category === 'family'
                          ? 'Create Family'
                          : 'Join Voice Room'}
                </button>
              </div>
            ) : rest.length === 0 ? (
              <div className="py-12 px-4 text-center space-y-2">
                <p className="text-sm font-semibold text-white/85">
                  Ranks #4 and below fill as more members join {theme.label}.
                </p>
                <p className="text-xs text-white/55">
                  {category === 'room'
                    ? 'Open a live voice room to climb the Heat board.'
                    : `Keep boosting ${theme.unitLabel.toLowerCase()} to stay in the Top 3!`}
                </p>
              </div>
            ) : (
              <div className="divide-y divide-white/[0.06]">
                {rest.map((item, idx) => {
                  const isDual = category === 'couple' || category === 'bff';
                  const canOpenUser =
                    !item.roomRef &&
                    !item.isLocked &&
                    (category === 'popularity' || category === 'vip') &&
                    Boolean(onOpenUserProfile);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        if (item.roomRef) {
                          onSelectRoom(item.roomRef);
                        } else if (canOpenUser && onOpenUserProfile) {
                          onOpenUserProfile({
                            uid: item.id,
                            displayName: item.name,
                            photoURL: item.photoURL,
                          });
                        }
                      }}
                      className={`w-full py-3 flex items-center justify-between gap-3 text-left transition-colors ${
                        item.roomRef || canOpenUser
                          ? 'hover:bg-white/[0.04] cursor-pointer'
                          : 'cursor-default'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-6 text-center text-[15px] font-bold text-white/90 tabular-nums shrink-0">
                          {idx + 4}
                        </span>

                        {/* Avatar Slot */}
                        {isDual ? (
                          <div className="relative flex items-center -space-x-2 shrink-0">
                            <div className="w-12 h-12 rounded-full overflow-hidden ring-1 ring-white/40 bg-[#1B1026] flex items-center justify-center">
                              {item.photoURL ? (
                                <img src={item.photoURL} alt={item.name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                              ) : (
                                <span className="text-xs font-bold text-white">{item.name.charAt(0).toUpperCase()}</span>
                              )}
                            </div>
                            <span className="relative z-10 -mx-1.5 w-6 h-6 rounded-full bg-gradient-to-br from-[#F9A8D4] to-[#DB2777] border border-white/75 flex items-center justify-center text-[10px]">
                              {category === 'couple' ? '💗' : '✨'}
                            </span>
                            <div className="w-12 h-12 rounded-full overflow-hidden ring-1 ring-white/40 bg-[#1B1026] flex items-center justify-center">
                              {item.partnerPhotoURL ? (
                                <img src={item.partnerPhotoURL} alt={item.partnerName || 'Partner'} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                              ) : (
                                <span className="text-xs font-bold text-white">{(item.partnerName || 'P').charAt(0).toUpperCase()}</span>
                              )}
                            </div>
                          </div>
                        ) : (
                          <div
                            className={`relative w-12 h-12 sm:w-13 sm:h-13 rounded-full overflow-hidden shrink-0 flex items-center justify-center bg-[#120A1E]/70 ${
                              item.equippedFrameId
                                ? getFrameRingClass(item.equippedFrameId)
                                : item.photoURL
                                  ? getListRingClass(category, idx)
                                  : 'ring-1 ring-[#FDE68A]/45'
                            }`}
                          >
                            {item.photoURL ? (
                              <img
                                src={item.photoURL}
                                alt={item.name}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <Plus className="w-5 h-5 text-white/45" />
                            )}
                            {item.isLocked && (
                              <span className="absolute inset-0 bg-black/45 flex items-center justify-center">
                                <Lock className="w-4 h-4 text-white/90" />
                              </span>
                            )}
                          </div>
                        )}

                        {/* Name & Secondary Details */}
                        <div className="min-w-0 flex flex-col gap-0.5">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <p className="text-[14.5px] font-bold text-white truncate">
                              {item.name}
                            </p>
                            {item.badgeText && (
                              <span className="px-1.5 py-[1px] rounded bg-gradient-to-r from-[#FDE68A] to-[#D97706] text-[9.5px] font-black text-[#3B1E02] shrink-0">
                                {item.badgeText}
                              </span>
                            )}
                            {item.levelNumber ? (
                              <CharmTierIcon level={item.levelNumber} showNumber size="sm" />
                            ) : null}
                          </div>

                          {item.partnerName && (
                            <p className="text-[13px] font-semibold text-white/85 truncate">
                              {item.partnerName}
                            </p>
                          )}

                          {category === 'room' && (
                            <p className="text-[12px] text-white/60 tabular-nums">
                              Heat <span className="font-semibold text-white/90">{item.scoreValue.toLocaleString()}</span>
                            </p>
                          )}

                          {category === 'popularity' && (item.vipLevel || item.familyTag) && (
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {item.vipLevel && item.vipLevel >= 1 ? (
                                <VipBadge level={item.vipLevel} size="xs" glow />
                              ) : null}
                              {item.familyTag && (
                                <FamilyTagBadge
                                  tag={item.familyTag}
                                  level={item.familyLevel}
                                  weeklyTag={item.weeklyTierTag}
                                  size="xs"
                                  glow
                                />
                              )}
                            </div>
                          )}

                          {category === 'vip' && item.vipLevel && item.vipLevel >= 1 && (
                            <div className="flex items-center gap-1.5">
                              <VipBadge level={item.vipLevel} size="xs" glow />
                              <span className="text-[11px] font-bold text-[#FDE68A]">
                                VIP{item.vipLevel}
                              </span>
                            </div>
                          )}

                          {category === 'family' && item.familyTag && (
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {item.familyLevel ? (
                                <span className="px-1.5 py-[1px] rounded bg-[#1E88E5] text-[9.5px] font-extrabold text-white tabular-nums">
                                  {item.familyLevel}
                                </span>
                              ) : null}
                              <FamilyTagBadge
                                tag={item.familyTag}
                                level={item.familyLevel}
                                weeklyTag={item.weeklyTierTag}
                                size="xs"
                                glow
                              />
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Right Metric / Action */}
                      {category === 'room' ? (
                        item.isLive ? (
                          <LiveEqualizerIcon />
                        ) : (
                          <span className="w-8 h-8 rounded-full bg-gradient-to-b from-[#3BA1FF] to-[#197CE8] shadow-[0_3px_10px_rgba(25,124,232,0.4)] flex items-center justify-center text-white shrink-0">
                            <Plus className="w-4 h-4" strokeWidth={2.8} />
                          </span>
                        )
                      ) : (
                        <div className="text-right shrink-0">
                          <p className="text-[15px] font-bold text-white tabular-nums leading-tight">
                            {item.scoreValue.toLocaleString()}
                          </p>
                          <p className="text-[11px] text-white/50 mt-0.5">{theme.unitLabel}</p>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </section>
          </>
        )}
      </div>

      {/* Sticky Bottom Personal Rank Bar — Exact Match to Each Screenshot */}
      <div
        className="fixed bottom-16 lg:bottom-0 left-0 right-0 z-30 backdrop-blur-md px-3 sm:px-5 py-2.5 shadow-[0_-8px_24px_rgba(0,0,0,0.4)]"
        style={{
          backgroundColor: theme.bottomBg,
          borderTop: `1px solid ${theme.bottomBorder}`,
        }}
      >
        <div className="max-w-2xl mx-auto flex items-center justify-between gap-3">
          {category === 'vip' || category === 'couple' || category === 'bff' ? (
            <button
              type="button"
              onClick={handleBottomCta}
              className={`w-full min-h-[46px] rounded-full text-[15px] font-bold tracking-wide active:scale-[0.98] transition cursor-pointer ${theme.ctaClass}`}
            >
              {category === 'vip'
                ? extras.vipActive
                  ? 'Manage VIP'
                  : 'Activate VIP'
                : category === 'couple'
                  ? social.partnerName
                    ? 'View Couple'
                    : 'Go Propose'
                  : social.bffName
                    ? 'View BFF'
                    : 'Link BFF'}
            </button>
          ) : (
            <>
              <div className="flex items-center gap-3 min-w-0">
                <span className="text-[14px] font-extrabold text-white tabular-nums min-w-[26px] text-center shrink-0">
                  {category === 'family'
                    ? social.family.joined
                      ? getMyFamilyWeeklyRank(social.family, remoteFamilies)
                      : '—'
                    : userRankIdx >= 0
                      ? userRankIdx + 1
                      : '-'}
                </span>
                <div className="w-11 h-11 rounded-full overflow-hidden ring-2 ring-[#FDE68A]/55 bg-[#120A1E] flex items-center justify-center shrink-0">
                  {category === 'room' && myRoom?.hostPhoto ? (
                    <img src={myRoom.hostPhoto} alt={myRoom.title} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                  ) : category === 'family' ? (
                    social.family.iconUrl ? (
                      <img src={social.family.iconUrl} alt={social.family.name} className="w-full h-full object-cover" />
                    ) : (
                      <Shield className="w-5 h-5 text-[#5EEAD4]" />
                    )
                  ) : extras.customAvatarUrl || user?.photoURL ? (
                    <img
                      src={extras.customAvatarUrl || user?.photoURL}
                      alt={user?.displayName || 'Me'}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-sm font-bold text-[#FDE68A]">
                      {(user?.displayName || 'G').charAt(0).toUpperCase()}
                    </span>
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-[14px] font-bold text-white truncate">
                    {category === 'room'
                      ? myRoom
                        ? myRoom.title
                        : user?.displayName || 'Your Room'
                      : category === 'family'
                        ? social.family.joined
                          ? social.family.name
                          : 'No Family Yet'
                        : user?.displayName || 'Guest Member'}
                  </p>
                  <p className="text-[11.5px] text-white/65 tabular-nums truncate">
                    {category === 'room'
                      ? `Heat ${(myRoom?.charmTotal || 0).toLocaleString()}`
                      : category === 'family'
                        ? `Activeness ${social.family.joined ? (social.family.weeklyActiveness ?? social.family.activeness).toLocaleString() : '0'}`
                        : `Charm ${(user?.charmPoints || 0).toLocaleString()}`}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleBottomCta}
                className={`min-h-[40px] px-5 rounded-full text-[13px] font-bold whitespace-nowrap shrink-0 active:scale-95 transition cursor-pointer ${theme.ctaClass}`}
              >
                {category === 'room'
                  ? 'Enter'
                  : category === 'family'
                    ? social.family.joined
                      ? 'Enter'
                      : 'Create'
                    : 'Go Receive Gift'}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Rules Modal (?) */}
      {rulesOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div
            className="w-full max-w-sm rounded-3xl p-5 border border-white/20 shadow-2xl space-y-4 text-white"
            style={{ backgroundColor: theme.listBg }}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">{theme.label} Ranking Rules</h2>
              <button
                type="button"
                onClick={() => setRulesOpen(false)}
                aria-label="Close rules"
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="space-y-2.5 text-xs text-white/80 leading-relaxed">
              <li>• <strong className="text-white">Popularity:</strong> Ranked by total Charm received from live gifts.</li>
              <li>• <strong className="text-white">VIP:</strong> Ranked by active VIP Growth points.</li>
              <li>• <strong className="text-white">Couple &amp; BFF:</strong> Ranked by combined bond &amp; affinity score.</li>
              <li>• <strong className="text-white">Room:</strong> Ranked by room Heat earned inside voice rooms.</li>
              <li>• <strong className="text-white">Family:</strong> Ranked by total Family Activeness points.</li>
            </ul>
            <button
              type="button"
              onClick={() => setRulesOpen(false)}
              className={`w-full min-h-[42px] rounded-full text-xs font-bold cursor-pointer ${theme.ctaClass}`}
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
