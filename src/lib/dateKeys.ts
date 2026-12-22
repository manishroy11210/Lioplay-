/**
 * Shared UTC date/week keys and multiplayer helper utilities so every player
 * across devices sees consistent Today / Yesterday rankings, Weekly Family
 * Activeness resets, weekly tier tags/charm bonuses, and room gift cards.
 */

export function getUtcDateKey(offsetDays = 0): string {
  const now = new Date();
  now.setUTCDate(now.getUTCDate() + offsetDays);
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

/** ISO week key (Monday–Sunday) e.g. "2026-W52" */
export function getCurrentWeekKey(date = new Date()): string {
  const target = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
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

export function formatShortDayMonth(dateKeyOrOffset: string | number): string {
  if (typeof dateKeyOrOffset === 'number') {
    const dt = new Date();
    dt.setUTCDate(dt.getUTCDate() + dateKeyOrOffset);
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
    bonusCharm: 2500,
    minActiveness: 120000,
    bgClass: 'from-[#F59E0B] via-[#EC4899] to-[#7C3AED]',
    textClass: 'text-white',
  },
  {
    id: 'royal',
    label: 'Royal Fam',
    tag: 'ROYAL',
    bonusCharm: 1200,
    minActiveness: 60000,
    bgClass: 'from-[#FDE047] via-[#F59E0B] to-[#D97706]',
    textClass: 'text-[#3B1E02]',
  },
  {
    id: 'elite',
    label: 'Elite Fam',
    tag: 'ELITE',
    bonusCharm: 600,
    minActiveness: 24000,
    bgClass: 'from-[#38BDF8] to-[#2563EB]',
    textClass: 'text-white',
  },
  {
    id: 'active',
    label: 'Active Fam',
    tag: 'ACTIVE',
    bonusCharm: 250,
    minActiveness: 8000,
    bgClass: 'from-[#34D399] to-[#059669]',
    textClass: 'text-white',
  },
  {
    id: 'starter',
    label: 'Rising Fam',
    tag: 'RISING',
    bonusCharm: 0,
    minActiveness: 0,
    bgClass: 'from-[#94A3B8] to-[#64748B]',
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
