/**
 * Shared IST (UTC+5:30) date/week keys and multiplayer helper utilities so every player
 * sees consistent Today / Yesterday resets at 12:00 AM midnight (Raat ke 12 baje),
 * Monday weekly Family Activeness resets, and next-week Family Activity tag rollovers.
 */

const APP_TZ_OFFSET_MS = 5.5 * 60 * 60 * 1000;

function getAppShiftedDate(date = new Date(), offsetDays = 0): Date {
  const shifted = new Date(date.getTime() + APP_TZ_OFFSET_MS);
  if (offsetDays !== 0) {
    shifted.setUTCDate(shifted.getUTCDate() + offsetDays);
  }
  return shifted;
}

export function getUtcDateKey(offsetDays = 0): string {
  const now = getAppShiftedDate(new Date(), offsetDays);
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayDateKey(): string {
  return getUtcDateKey(0);
}

export function getYesterdayDateKey(): string {
  return getUtcDateKey(-1);
}

/** ISO week key (Monday–Sunday, IST 12:00 AM rollover) e.g. "2026-W52" */
export function getCurrentWeekKey(date = new Date()): string {
  const shifted = getAppShiftedDate(date, 0);
  const target = new Date(Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate()));
  const dayNr = (target.getUTCDay() + 6) % 7;
  target.setUTCDate(target.getUTCDate() - dayNr + 3);
  const firstThursday = target.valueOf();
  target.setUTCMonth(0, 1);
  if (target.getUTCDay() !== 4) {
    target.setUTCMonth(0, 1 + ((4 - target.getUTCDay() + 7) % 7));
  }
  const weekNo = 1 + Math.ceil((firstThursday - target.valueOf()) / 604800000);
  return `${target.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function getPreviousWeekKey(date = new Date()): string {
  return getCurrentWeekKey(new Date(date.getTime() - 7 * 86400000));
}

export function formatShortDayMonth(dateKeyOrOffset: string | number): string {
  if (typeof dateKeyOrOffset === 'number') {
    const dt = getAppShiftedDate(new Date(), dateKeyOrOffset);
    return `${dt.getUTCDate()}/${dt.getUTCMonth() + 1}`;
  }
  const parts = dateKeyOrOffset.split('-');
  if (parts.length === 3) {
    return `${Number(parts[2])}/${Number(parts[1])}`;
  }
  return dateKeyOrOffset;
}

export function getEffectiveDailyCharm(profile: {
  charmDateKey?: string;
  dailyCharmPoints?: number;
}): number {
  const today = getTodayDateKey();
  if (profile.charmDateKey === today) {
    return Math.max(0, Number(profile.dailyCharmPoints || 0));
  }
  return 0;
}

export function getEffectiveYesterdayCharm(profile: {
  charmDateKey?: string;
  dailyCharmPoints?: number;
  yesterdayCharmPoints?: number;
}): number {
  const today = getTodayDateKey();
  const yesterday = getYesterdayDateKey();
  if (profile.charmDateKey === today) {
    return Math.max(0, Number(profile.yesterdayCharmPoints || 0));
  }
  if (profile.charmDateKey === yesterday) {
    return Math.max(0, Number(profile.dailyCharmPoints || 0));
  }
  return 0;
}

export function getEffectiveDailyVipGrowth(profile: {
  vipGrowthDateKey?: string;
  dailyVipGrowth?: number;
}): number {
  const today = getTodayDateKey();
  if (profile.vipGrowthDateKey === today) {
    return Math.max(0, Number(profile.dailyVipGrowth || 0));
  }
  return 0;
}

export function getEffectiveYesterdayVipGrowth(profile: {
  vipGrowthDateKey?: string;
  dailyVipGrowth?: number;
  yesterdayVipGrowth?: number;
}): number {
  const today = getTodayDateKey();
  const yesterday = getYesterdayDateKey();
  if (profile.vipGrowthDateKey === today) {
    return Math.max(0, Number(profile.yesterdayVipGrowth || 0));
  }
  if (profile.vipGrowthDateKey === yesterday) {
    return Math.max(0, Number(profile.dailyVipGrowth || 0));
  }
  return 0;
}

export function buildDailyVipGrowthRollover(
  source: {
    vipGrowthDateKey?: string;
    dailyVipGrowth?: number;
    yesterdayVipGrowth?: number;
  },
  growthDelta: number,
): {
  vipGrowthDateKey: string;
  dailyVipGrowth: number;
  yesterdayVipGrowth: number;
} {
  const today = getTodayDateKey();
  const yesterday = getYesterdayDateKey();
  const prevDate = source.vipGrowthDateKey || '';
  const prevDaily = Math.max(0, Number(source.dailyVipGrowth || 0));
  const prevYest = Math.max(0, Number(source.yesterdayVipGrowth || 0));
  const delta = Math.max(0, Math.floor(growthDelta));

  let nextDaily = delta;
  let nextYest = 0;

  if (prevDate === today) {
    nextDaily = prevDaily + delta;
    nextYest = prevYest;
  } else if (prevDate === yesterday) {
    nextDaily = delta;
    nextYest = prevDaily;
  }

  return {
    vipGrowthDateKey: today,
    dailyVipGrowth: Math.min(1000000000, nextDaily),
    yesterdayVipGrowth: Math.min(1000000000, nextYest),
  };
}

export interface WeeklyTierInfo {
  id: 'starter' | 'active' | 'elite' | 'royal' | 'mythic';
  label: string;
  tag: string;
  badgeTier: 'brown' | 'blue' | 'red' | 'gold' | 'mythic';
  bonusCharm: number;
  minActiveness: number;
  bgClass: string;
  textClass: string;
}

export const WEEKLY_ACTIVENESS_TIERS: WeeklyTierInfo[] = [
  {
    id: 'mythic',
    label: 'Mythic Fam',
    tag: 'MYTHIC',
    badgeTier: 'mythic',
    bonusCharm: 2500,
    minActiveness: 120000,
    bgClass: 'from-[#7C3AED] via-[#6226C5] to-[#441796]',
    textClass: 'text-white',
  },
  {
    id: 'royal',
    label: 'Golden Fam',
    tag: 'GOLD',
    badgeTier: 'gold',
    bonusCharm: 1200,
    minActiveness: 60000,
    bgClass: 'from-[#866927] via-[#664E1B] to-[#44330F]',
    textClass: 'text-white',
  },
  {
    id: 'elite',
    label: 'Elite Fam',
    tag: 'ELITE',
    badgeTier: 'red',
    bonusCharm: 600,
    minActiveness: 24000,
    bgClass: 'from-[#F43A2A] via-[#DF2820] to-[#BD1A15]',
    textClass: 'text-white',
  },
  {
    id: 'active',
    label: 'Active Fam',
    tag: 'ACTIVE',
    badgeTier: 'blue',
    bonusCharm: 250,
    minActiveness: 8000,
    bgClass: 'from-[#349AE8] via-[#2884D8] to-[#1D6EC4]',
    textClass: 'text-white',
  },
  {
    id: 'starter',
    label: 'Rising Fam',
    tag: 'RISING',
    badgeTier: 'brown',
    bonusCharm: 0,
    minActiveness: 0,
    bgClass: 'from-[#CC7853] via-[#B46342] to-[#944B2E]',
    textClass: 'text-white',
  },
];

export function getWeeklyActivenessTier(weeklyActiveness: number): WeeklyTierInfo {
  const val = Math.max(0, Number(weeklyActiveness || 0));
  for (const tier of WEEKLY_ACTIVENESS_TIERS) {
    if (val >= tier.minActiveness) return tier;
  }
  return WEEKLY_ACTIVENESS_TIERS[WEEKLY_ACTIVENESS_TIERS.length - 1];
}

export interface ParsedGiftMessage {
  giftLabel: string;
  recipientName: string;
  charmGain: number;
  coinGain: number;
  luckLabel?: string;
}

/**
 * Parses room gift messages generated by sendGiftInRoom / sendPackageGiftInRoom
 * so every user in a voice room renders the rich Charm + Return Coins card.
 */
export function parseRoomGiftMessage(text: string): ParsedGiftMessage | null {
  const mainMatch = text.match(
    /^(?:Sent|Gifted)\s+(.+?)\s+to\s+(.+?)\s+\(\+?([\d,]+)\s+Charm(?:\s*[·•|-]\s*Luck(?:y)?\s+([^:]+):\s*\+?([\d,]+)\s+Coins!?)?\)/i,
  );
  if (!mainMatch) return null;
  const charmGain = Number((mainMatch[3] || '0').replace(/,/g, '')) || 0;
  const coinGain = mainMatch[5] ? Number(mainMatch[5].replace(/,/g, '')) || 0 : 0;
  return {
    giftLabel: mainMatch[1].trim(),
    recipientName: mainMatch[2].trim(),
    charmGain,
    coinGain,
    luckLabel: mainMatch[4]?.trim(),
  };
}
