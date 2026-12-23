import { buildDailyVipGrowthRollover } from './dateKeys';

export type ShopCategory = 'relationship' | 'decorations' | 'voiceroom' | 'items' | 'currency';

export interface ShopItem {
  id: string;
  name: string;
  subtitle: string;
  category: Exclude<ShopCategory, 'currency'>;
  price: number;
  accentFrom: string;
  accentTo: string;
  iconKey:
    | 'ring_crystal'
    | 'ring_flower'
    | 'ring_swan'
    | 'ring_butterfly'
    | 'ring_platinum'
    | 'ring_diamond'
    | 'ring_unicorn'
    | 'ring_heart'
    | 'frame_emerald'
    | 'frame_gold'
    | 'frame_rose'
    | 'frame_star'
    | 'frame_crown'
    | 'frame_flame'
    | 'fx_wave_gold'
    | 'fx_wave_teal'
    | 'fx_spotlight'
    | 'fx_entrance'
    | 'item_logbook'
    | 'item_charm_15'
    | 'item_charm_20'
    | 'item_growth'
    | 'item_fancy_id';
  tag?: string;
}

export const SHOP_ITEMS: ShopItem[] = [
  // Relationship (Rings)
  {
    id: 'ring_crystal',
    name: 'Crystal Ring',
    subtitle: 'Couple badge',
    category: 'relationship',
    price: 1200,
    accentFrom: '#38BDF8',
    accentTo: '#1D4ED8',
    iconKey: 'ring_crystal',
  },
  {
    id: 'ring_flower',
    name: 'Flower Ring',
    subtitle: 'Sweet bond',
    category: 'relationship',
    price: 850,
    accentFrom: '#F472B6',
    accentTo: '#BE185D',
    iconKey: 'ring_flower',
  },
  {
    id: 'ring_swan',
    name: 'Swan Love Ring',
    subtitle: 'Royal pair',
    category: 'relationship',
    price: 4500,
    accentFrom: '#A78BFA',
    accentTo: '#6D28D9',
    iconKey: 'ring_swan',
    tag: 'Rare',
  },
  {
    id: 'ring_butterfly',
    name: 'Butterfly Ring',
    subtitle: 'Golden wings',
    category: 'relationship',
    price: 2200,
    accentFrom: '#FBBF24',
    accentTo: '#D97706',
    iconKey: 'ring_butterfly',
  },
  {
    id: 'ring_platinum',
    name: 'Platinum Ring',
    subtitle: 'Classic vow',
    category: 'relationship',
    price: 1800,
    accentFrom: '#CBD5E1',
    accentTo: '#475569',
    iconKey: 'ring_platinum',
  },
  {
    id: 'ring_diamond',
    name: 'Royal Lion Ring',
    subtitle: 'Signature pair',
    category: 'relationship',
    price: 6000,
    accentFrom: '#F5B731',
    accentTo: '#92400E',
    iconKey: 'ring_diamond',
    tag: 'VIP',
  },
  {
    id: 'ring_unicorn',
    name: 'Starlight Ring',
    subtitle: 'Mythic glow',
    category: 'relationship',
    price: 3800,
    accentFrom: '#2EC4B6',
    accentTo: '#0E7490',
    iconKey: 'ring_unicorn',
  },
  {
    id: 'ring_heart',
    name: 'Ruby Heart Ring',
    subtitle: 'Best friend',
    category: 'relationship',
    price: 1500,
    accentFrom: '#F45B69',
    accentTo: '#9F1239',
    iconKey: 'ring_heart',
  },

  // Decorations (Avatar Frames)
  {
    id: 'frame_emerald',
    name: 'Emerald Lion Frame',
    subtitle: 'Avatar border',
    category: 'decorations',
    price: 600,
    accentFrom: '#34D399',
    accentTo: '#047857',
    iconKey: 'frame_emerald',
    tag: 'Popular',
  },
  {
    id: 'frame_gold',
    name: 'Royal Gold Halo',
    subtitle: 'Avatar border',
    category: 'decorations',
    price: 900,
    accentFrom: '#F5B731',
    accentTo: '#B45309',
    iconKey: 'frame_gold',
  },
  {
    id: 'frame_rose',
    name: 'Rose Courtyard',
    subtitle: 'Avatar border',
    category: 'decorations',
    price: 550,
    accentFrom: '#FB7185',
    accentTo: '#9F1239',
    iconKey: 'frame_rose',
  },
  {
    id: 'frame_star',
    name: 'Starlight Aura',
    subtitle: 'Avatar border',
    category: 'decorations',
    price: 1100,
    accentFrom: '#818CF8',
    accentTo: '#3730A3',
    iconKey: 'frame_star',
  },
  {
    id: 'frame_crown',
    name: 'Crown Crest Frame',
    subtitle: 'Avatar border',
    category: 'decorations',
    price: 1800,
    accentFrom: '#FDE047',
    accentTo: '#CA8A04',
    iconKey: 'frame_crown',
    tag: 'VIP',
  },
  {
    id: 'frame_flame',
    name: 'Amber Flame Frame',
    subtitle: 'Avatar border',
    category: 'decorations',
    price: 1400,
    accentFrom: '#FB923C',
    accentTo: '#C2410C',
    iconKey: 'frame_flame',
  },

  // Voice Room Effects
  {
    id: 'fx_wave_gold',
    name: 'Golden Mic Wave',
    subtitle: 'Stage effect',
    category: 'voiceroom',
    price: 450,
    accentFrom: '#F5B731',
    accentTo: '#A16207',
    iconKey: 'fx_wave_gold',
    tag: 'New',
  },
  {
    id: 'fx_wave_teal',
    name: 'Aurora Mic Wave',
    subtitle: 'Stage effect',
    category: 'voiceroom',
    price: 450,
    accentFrom: '#2EC4B6',
    accentTo: '#0F766E',
    iconKey: 'fx_wave_teal',
  },
  {
    id: 'fx_spotlight',
    name: 'Stage Spotlight',
    subtitle: 'Room entry glow',
    category: 'voiceroom',
    price: 950,
    accentFrom: '#F45B69',
    accentTo: '#881337',
    iconKey: 'fx_spotlight',
  },
  {
    id: 'fx_entrance',
    name: 'Royal Lion Entry',
    subtitle: 'Banner effect',
    category: 'voiceroom',
    price: 2000,
    accentFrom: '#34D399',
    accentTo: '#065F46',
    iconKey: 'fx_entrance',
    tag: 'Exclusive',
  },

  // Items / Boosts
  {
    id: 'item_logbook',
    name: 'Visitor Logbook',
    subtitle: 'See recent visitors',
    category: 'items',
    price: 600,
    accentFrom: '#FBBF24',
    accentTo: '#92400E',
    iconKey: 'item_logbook',
    tag: 'Useful',
  },
  {
    id: 'item_charm_15',
    name: 'Charm 1.5× Card',
    subtitle: 'Boost card',
    category: 'items',
    price: 400,
    accentFrom: '#F472B6',
    accentTo: '#9D174D',
    iconKey: 'item_charm_15',
  },
  {
    id: 'item_charm_20',
    name: 'Charm 2× Card',
    subtitle: 'Power boost',
    category: 'items',
    price: 800,
    accentFrom: '#F5B731',
    accentTo: '#B45309',
    iconKey: 'item_charm_20',
    tag: 'Hot',
  },
  {
    id: 'item_growth',
    name: 'VIP Growth Card',
    subtitle: '+200 VIP Growth',
    category: 'items',
    price: 500,
    accentFrom: '#38BDF8',
    accentTo: '#0369A1',
    iconKey: 'item_growth',
  },
  {
    id: 'item_fancy_id',
    name: 'Fancy ID Pass',
    subtitle: 'ID spotlight card',
    category: 'items',
    price: 1000,
    accentFrom: '#A78BFA',
    accentTo: '#5B21B6',
    iconKey: 'item_fancy_id',
  },
];

export interface VipPlan {
  id: string;
  label: string;
  durationDays: number;
  priceInr: number;
  originalInr?: number;
  badge?: string;
  growthBonus: number;
  monthlyCoins: number;
}

export const VIP_PLANS: VipPlan[] = [
  {
    id: 'vip_monthly_sub',
    label: 'Monthly Sub',
    durationDays: 30,
    priceInr: 599,
    originalInr: 799,
    badge: '25% OFF',
    growthBonus: 0,
    monthlyCoins: 900,
  },
  {
    id: 'vip_1m',
    label: '1-Month VIP',
    durationDays: 30,
    priceInr: 799,
    growthBonus: 100,
    monthlyCoins: 1000,
  },
  {
    id: 'vip_3m',
    label: '3-Month VIP',
    durationDays: 90,
    priceInr: 2199,
    originalInr: 2397,
    badge: 'Popular',
    growthBonus: 300,
    monthlyCoins: 1200,
  },
  {
    id: 'vip_12m',
    label: '12-Month VIP',
    durationDays: 365,
    priceInr: 8999,
    originalInr: 9588,
    badge: 'Best Value',
    growthBonus: 380,
    monthlyCoins: 1800,
  },
];

export const VIP_COINS_PER_GROWTH_BATCH = 1000;
export const VIP_GROWTH_PER_BATCH = 2;

export const VIP_COIN_THRESHOLDS = [
  0,
  200_000,
  500_000,
  1_000_000,
  2_000_000,
  50_000_000,
  100_000_000,
  200_000_000,
  500_000_000,
  1_000_000_000,
  2_000_000_000,
  5_000_000_000,
] as const;

export const VIP_LEVEL_THRESHOLDS = [
  0, 400, 1000, 2000, 4000, 100000, 200000, 400000, 1000000, 2000000, 4000000, 10000000,
] as const;

export function getVipLevel(growth: number): number {
  let level = 1;
  for (let i = 0; i < VIP_LEVEL_THRESHOLDS.length; i++) {
    if (growth >= VIP_LEVEL_THRESHOLDS[i]) level = i + 1;
  }
  return Math.min(12, level);
}

/**
 * Returns the user's authoritative VIP level (0 if inactive).
 * Respects admin-assigned vipLevel overrides (both higher and lower than growth threshold)
 * while falling back to growth-based calculation when no explicit vipLevel is stored.
 */
export function getEffectiveVipLevel(extras: {
  vipActive?: boolean;
  vipLevel?: number;
  vipGrowth?: number;
}): number {
  if (!extras.vipActive) return 0;
  if (
    typeof extras.vipLevel === 'number' &&
    Number.isFinite(extras.vipLevel) &&
    extras.vipLevel >= 1
  ) {
    return Math.max(1, Math.min(12, Math.floor(extras.vipLevel)));
  }
  return getVipLevel(Math.max(0, Number(extras.vipGrowth || 0)));
}

export function getVipProgressInfo(growth: number): {
  level: number;
  currentMin: number;
  nextMin: number;
  pct: number;
  isMax: boolean;
} {
  const safe = Math.max(0, Math.floor(growth || 0));
  const level = getVipLevel(safe);
  const currentMin = VIP_LEVEL_THRESHOLDS[level - 1] ?? 0;
  const isMax = level >= 12;
  const nextMin = isMax ? currentMin : (VIP_LEVEL_THRESHOLDS[level] ?? currentMin + 5000);
  const span = Math.max(1, nextMin - currentMin);
  const pct = isMax ? 100 : Math.min(100, Math.max(0, Math.round(((safe - currentMin) / span) * 100)));
  return { level, currentMin, nextMin, pct, isMax };
}

/**
 * Exact VIP Growth rule: 1,000 Lio Coin spent = +2 VIP Growth Points.
 * Tracks remainder coins so smaller gifts add up cleanly to the next +2 pts.
 */
export function calculateVipGrowthFromSpend(
  coinsSpent: number,
  currentRemainder = 0,
): { growthEarned: number; nextRemainder: number; batches: number } {
  const safeSpent = Math.max(0, Math.floor(coinsSpent || 0));
  const safeRem = Math.max(0, Math.floor(currentRemainder || 0));
  const total = safeSpent + safeRem;
  const batches = Math.floor(total / VIP_COINS_PER_GROWTH_BATCH);
  return {
    growthEarned: batches * VIP_GROWTH_PER_BATCH,
    nextRemainder: total % VIP_COINS_PER_GROWTH_BATCH,
    batches,
  };
}

export interface VipRelegationRow {
  level: number;
  label: string;
  period: string;
  target: string;
  deduct: string;
}

export const VIP_RELEGATION_TABLE: VipRelegationRow[] = [
  { level: 1, label: 'VIP1', period: '\\', target: '\\', deduct: '\\' },
  { level: 2, label: 'VIP2', period: '30 Days', target: '30', deduct: '1,000' },
  { level: 3, label: 'VIP3', period: '30 Days', target: '100', deduct: '4,000' },
  { level: 4, label: 'VIP4', period: '45 Days', target: '500', deduct: '20,000' },
  { level: 5, label: 'VIP5', period: '60 Days', target: '1,000', deduct: '35,000' },
  { level: 6, label: 'VIP6', period: '60 Days', target: '3,000', deduct: '80,000' },
  { level: 7, label: 'VIP7', period: '75 Days', target: '6,000', deduct: '160,000' },
  { level: 8, label: 'VIP8', period: '75 Days', target: '10,000', deduct: '300,000' },
  { level: 9, label: 'VIP9', period: '90 Days', target: '18,000', deduct: '480,000' },
  { level: 10, label: 'VIP10', period: '90 Days', target: '30,000', deduct: '920,000' },
  { level: 11, label: 'VIP11', period: '105 Days', target: '100,000', deduct: '2,800,000' },
  { level: 12, label: 'VIP12', period: '120 days', target: '120,000', deduct: '3,200,000' },
];

export function getFrameRingClass(frameId: string | null): string {
  switch (frameId) {
    case 'frame_emerald':
      return 'ring-2 ring-emerald-400 shadow-[0_0_16px_rgba(52,211,153,0.45)]';
    case 'frame_gold':
      return 'ring-2 ring-[#F5B731] shadow-[0_0_16px_rgba(245,183,49,0.5)]';
    case 'frame_rose':
      return 'ring-2 ring-rose-400 shadow-[0_0_16px_rgba(251,113,133,0.45)]';
    case 'frame_star':
      return 'ring-2 ring-indigo-400 shadow-[0_0_16px_rgba(129,140,248,0.5)]';
    case 'frame_crown':
      return 'ring-2 ring-yellow-300 shadow-[0_0_18px_rgba(253,224,71,0.55)]';
    case 'frame_flame':
      return 'ring-2 ring-orange-400 shadow-[0_0_16px_rgba(251,146,60,0.5)]';
    case 'frame_wheel':
    case 'shop_frame_wheel':
      return 'ring-2 ring-[#38BDF8] shadow-[0_0_18px_rgba(56,189,248,0.55)]';
    case 'frame_courage':
      return 'ring-2 ring-[#FB7185] shadow-[0_0_18px_rgba(244,63,94,0.55)]';
    default:
      return 'ring-2 ring-[#F5B731]/70';
  }
}

export function getRoomBubbleClass(bubbleId?: string | null): string {
  switch (bubbleId) {
    case 'room_bubble_waves':
    case 'shop_room_waves':
      return 'bg-gradient-to-r from-[#0C4A6E]/92 via-[#0284C7]/85 to-[#0E7490]/92 border border-[#38BDF8]/65 text-[#E0F2FE] shadow-[0_2px_12px_rgba(56,189,248,0.3)]';
    case 'bubble_ocean':
    case 'shop_bubble_ocean':
      return 'bg-gradient-to-r from-[#1E1B4B]/92 via-[#3730A3]/85 to-[#0369A1]/88 border border-[#818CF8]/60 text-[#E0E7FF] shadow-[0_2px_10px_rgba(129,140,248,0.28)]';
    default:
      return 'bg-black/40 text-[#F7F5F0]';
  }
}

export function getShopTitleLabel(
  equippedTitleId?: string | null,
  profileTitle?: string | null,
): string | null {
  if (equippedTitleId === 'title_noble') return 'Noble';
  if (profileTitle && profileTitle !== 'None' && profileTitle.trim()) {
    return profileTitle.trim();
  }
  return null;
}

export interface UserGiftPackageItem {
  id: string;
  name: string;
  emoji: string;
  charmValue: number;
  coinValue: number;
  count: number;
  obtainedAt: number;
}

export type UserInventoryCategory =
  | 'frame'
  | 'ring'
  | 'entry'
  | 'room_bubble'
  | 'chat_bubble'
  | 'moments_card'
  | 'title';

export interface UserInventoryItem {
  id: string;
  name: string;
  emoji: string;
  category: UserInventoryCategory;
  count: number;
  obtainedAt: number;
}

export interface UserExtras {
  ownedItemIds: string[];
  equippedFrameId: string | null;
  equippedRingId: string | null;
  equippedEffectId: string | null;
  equippedChatBubbleId: string | null;
  equippedRoomBubbleId: string | null;
  equippedMomentsCardId: string | null;
  equippedTitleId: string | null;
  stealAttempts: number;
  giftPackage: UserGiftPackageItem[];
  inventoryItems: UserInventoryItem[];
  vipActive: boolean;
  vipLevel?: number;
  vipExpiresAt: number | null;
  vipGrowth: number;
  vipGrowthDateKey?: string;
  dailyVipGrowth?: number;
  yesterdayVipGrowth?: number;
  vipSpendRemainder: number;
  language: 'English' | 'Hinglish';
  soundEnabled: boolean;
  customAvatarUrl: string | null;
  profileBgUrl: string | null;
}

const DEFAULT_EXTRAS: UserExtras = {
  ownedItemIds: [],
  equippedFrameId: null,
  equippedRingId: null,
  equippedEffectId: null,
  equippedChatBubbleId: null,
  equippedRoomBubbleId: null,
  equippedMomentsCardId: null,
  equippedTitleId: null,
  stealAttempts: 2,
  giftPackage: [],
  inventoryItems: [],
  vipActive: false,
  vipLevel: 0,
  vipExpiresAt: null,
  vipGrowth: 0,
  vipGrowthDateKey: undefined,
  dailyVipGrowth: 0,
  yesterdayVipGrowth: 0,
  vipSpendRemainder: 0,
  language: 'English',
  soundEnabled: true,
  customAvatarUrl: null,
  profileBgUrl: null,
};

export function loadUserExtras(uid: string): UserExtras {
  try {
    const raw = window.localStorage.getItem(`lio_play_extras_${uid}`);
    if (!raw) return DEFAULT_EXTRAS;
    const parsed = JSON.parse(raw) as Partial<UserExtras>;
    return {
      ownedItemIds: Array.isArray(parsed.ownedItemIds) ? parsed.ownedItemIds : [],
      equippedFrameId: parsed.equippedFrameId ?? null,
      equippedRingId: parsed.equippedRingId ?? null,
      equippedEffectId: parsed.equippedEffectId ?? null,
      equippedChatBubbleId: parsed.equippedChatBubbleId ?? null,
      equippedRoomBubbleId: parsed.equippedRoomBubbleId ?? null,
      equippedMomentsCardId: parsed.equippedMomentsCardId ?? null,
      equippedTitleId: parsed.equippedTitleId ?? null,
      stealAttempts: typeof parsed.stealAttempts === 'number' ? Math.max(0, parsed.stealAttempts) : 2,
      giftPackage: Array.isArray(parsed.giftPackage) ? parsed.giftPackage : [],
      inventoryItems: Array.isArray(parsed.inventoryItems) ? parsed.inventoryItems : [],
      vipActive: Boolean(parsed.vipActive && (!parsed.vipExpiresAt || parsed.vipExpiresAt > Date.now())),
      vipLevel:
        typeof parsed.vipLevel === 'number' && Number.isFinite(parsed.vipLevel) && parsed.vipLevel >= 0
          ? Math.min(12, Math.floor(parsed.vipLevel))
          : undefined,
      vipExpiresAt:
        typeof parsed.vipExpiresAt === 'number' && Number.isFinite(parsed.vipExpiresAt) && parsed.vipExpiresAt > 0
          ? parsed.vipExpiresAt
          : null,
      vipGrowth: Math.max(0, Number(parsed.vipGrowth || 0)),
      vipGrowthDateKey: typeof parsed.vipGrowthDateKey === 'string' ? parsed.vipGrowthDateKey : undefined,
      dailyVipGrowth: Math.max(0, Number(parsed.dailyVipGrowth || 0)),
      yesterdayVipGrowth: Math.max(0, Number(parsed.yesterdayVipGrowth || 0)),
      vipSpendRemainder: Math.max(0, Math.floor(Number(parsed.vipSpendRemainder || 0))),
      language: parsed.language === 'Hinglish' ? 'Hinglish' : 'English',
      soundEnabled: parsed.soundEnabled !== false,
      customAvatarUrl: typeof parsed.customAvatarUrl === 'string' ? parsed.customAvatarUrl : null,
      profileBgUrl: typeof parsed.profileBgUrl === 'string' ? parsed.profileBgUrl : null,
    };
  } catch {
    return DEFAULT_EXTRAS;
  }
}

export function addVipGrowthToExtras(
  prev: UserExtras,
  growthDelta: number,
  nextRemainder?: number,
): UserExtras {
  const safeDelta = Math.max(0, Math.floor(growthDelta));
  const prevGrowth = Math.max(0, Number(prev.vipGrowth || 0));
  const nextGrowth = prevGrowth + safeDelta;
  const rollover = buildDailyVipGrowthRollover(prev, safeDelta);
  const prevGrowthLvl = getVipLevel(prevGrowth);
  const nextGrowthLvl = getVipLevel(nextGrowth);
  const prevEffectiveLvl = getEffectiveVipLevel(prev);
  // Only bump vipLevel if user actually crossed a higher growth threshold while VIP is active.
  // Never overwrite an admin-granted (higher OR lower) vipLevel on ordinary small spends.
  const nextVipLevel =
    prev.vipActive && nextGrowthLvl > prevGrowthLvl
      ? Math.max(prevEffectiveLvl, nextGrowthLvl)
      : prev.vipLevel;
  return {
    ...prev,
    vipLevel: nextVipLevel,
    vipGrowth: nextGrowth,
    vipGrowthDateKey: rollover.vipGrowthDateKey,
    dailyVipGrowth: rollover.dailyVipGrowth,
    yesterdayVipGrowth: rollover.yesterdayVipGrowth,
    vipSpendRemainder:
      typeof nextRemainder === 'number' ? nextRemainder : prev.vipSpendRemainder,
  };
}

export function saveUserExtras(uid: string, extras: UserExtras): void {
  try {
    window.localStorage.setItem(`lio_play_extras_${uid}`, JSON.stringify(extras));
  } catch {
    // Quota exceeded — drop large optional profileBgUrl so avatar & account extras persist cleanly
    try {
      const compact: UserExtras = { ...extras, profileBgUrl: null };
      window.localStorage.setItem(`lio_play_extras_${uid}`, JSON.stringify(compact));
    } catch {
      // Ignore unrecoverable storage errors
    }
  }
}

export function loadRoomCustomCover(roomId: string): string | null {
  try {
    const val = window.localStorage.getItem(`lio_play_room_cover_${roomId}`);
    return val || null;
  } catch {
    return null;
  }
}

export function saveRoomCustomCover(roomId: string, imageUrl: string | null): void {
  try {
    if (imageUrl) {
      window.localStorage.setItem(`lio_play_room_cover_${roomId}`, imageUrl);
    } else {
      window.localStorage.removeItem(`lio_play_room_cover_${roomId}`);
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function loadRoomProfilePhoto(roomId: string): string | null {
  try {
    const val = window.localStorage.getItem(`lio_play_room_profile_${roomId}`);
    return val || null;
  } catch {
    return null;
  }
}

export function saveRoomProfilePhoto(roomId: string, imageUrl: string | null): void {
  try {
    if (imageUrl) {
      window.localStorage.setItem(`lio_play_room_profile_${roomId}`, imageUrl);
    } else {
      window.localStorage.removeItem(`lio_play_room_profile_${roomId}`);
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function loadJoinedRoomBadges(uid: string): string[] {
  try {
    const raw = window.localStorage.getItem(`lio_play_room_badges_${uid}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

export function saveJoinedRoomBadges(uid: string, roomIds: string[]): void {
  try {
    window.localStorage.setItem(`lio_play_room_badges_${uid}`, JSON.stringify(roomIds));
  } catch {
    // Ignore storage quota errors
  }
}

export interface RelationshipTagMeta {
  id: import('../types').RelationshipTagId;
  label: string;
  subtitle: string;
  defaultMotto: string;
  accentFrom: string;
  accentTo: string;
  pillBg: string;
  pillBorder: string;
  pillText: string;
  skyFrom: string;
  skyVia: string;
  skyTo: string;
}

export const RELATIONSHIP_TAGS: RelationshipTagMeta[] = [
  {
    id: 'bro',
    label: 'Bro',
    subtitle: 'Blue Fist Bond',
    defaultMotto: 'Bro',
    accentFrom: '#60A5FA',
    accentTo: '#2563EB',
    pillBg: 'rgba(59, 130, 246, 0.25)',
    pillBorder: 'rgba(96, 165, 250, 0.6)',
    pillText: '#DBEAFE',
    skyFrom: '#60A5FA',
    skyVia: '#93C5FD',
    skyTo: '#E0F2FE',
  },
  {
    id: 'siblings',
    label: 'Siblings',
    subtitle: '4-Leaf Clover Bond',
    defaultMotto: 'Always got each other’s back!',
    accentFrom: '#2DD4BF',
    accentTo: '#0891B2',
    pillBg: 'rgba(20, 184, 166, 0.25)',
    pillBorder: 'rgba(45, 212, 191, 0.6)',
    pillText: '#CCFBF1',
    skyFrom: '#22D3EE',
    skyVia: '#67E8F9',
    skyTo: '#ECFEFF',
  },
  {
    id: 'confidant',
    label: 'Confidant',
    subtitle: 'Purple Puzzle Bond',
    defaultMotto: 'Friendship is priceless and lasts forever.',
    accentFrom: '#A855F7',
    accentTo: '#6D28D9',
    pillBg: 'rgba(139, 92, 246, 0.28)',
    pillBorder: 'rgba(167, 139, 250, 0.65)',
    pillText: '#EDE9FE',
    skyFrom: '#A78BFA',
    skyVia: '#C4B5FD',
    skyTo: '#F5F3FF',
  },
  {
    id: 'bestie',
    label: 'Bestie',
    subtitle: 'Pink Ribbon Bond',
    defaultMotto: 'Friendship is priceless and lasts forever.',
    accentFrom: '#F472B6',
    accentTo: '#DB2777',
    pillBg: 'rgba(236, 72, 153, 0.25)',
    pillBorder: 'rgba(244, 114, 182, 0.65)',
    pillText: '#FCE7F3',
    skyFrom: '#F472B6',
    skyVia: '#F9A8D4',
    skyTo: '#FDF2F8',
  },
  {
    id: 'guardian',
    label: 'Guardian',
    subtitle: 'Golden Shield Bond',
    defaultMotto: 'Standing strong together.',
    accentFrom: '#FB923C',
    accentTo: '#EA580C',
    pillBg: 'rgba(245, 158, 11, 0.25)',
    pillBorder: 'rgba(251, 146, 60, 0.65)',
    pillText: '#FFEDD5',
    skyFrom: '#FDBA74',
    skyVia: '#FED7AA',
    skyTo: '#FFF7ED',
  },
];

export function getRelationshipTagMeta(
  tagId: import('../types').RelationshipTagId | null | undefined,
): RelationshipTagMeta {
  return RELATIONSHIP_TAGS.find((t) => t.id === tagId) || RELATIONSHIP_TAGS[0];
}

export function getRelationshipTagLevelInfo(exp: number): {
  level: number;
  currentMin: number;
  nextTarget: number;
  progressPct: number;
} {
  const safe = Math.max(0, Math.floor(exp));
  if (safe >= 100000) {
    return {
      level: 4,
      currentMin: 100000,
      nextTarget: 300000,
      progressPct: Math.min(100, Math.round(((safe - 100000) / 200000) * 100)),
    };
  }
  if (safe >= 40000) {
    return {
      level: 3,
      currentMin: 40000,
      nextTarget: 100000,
      progressPct: Math.min(100, Math.round(((safe - 40000) / 60000) * 100)),
    };
  }
  if (safe >= 6000) {
    return {
      level: 2,
      currentMin: 6000,
      nextTarget: 40000,
      progressPct: Math.min(100, Math.round(((safe - 6000) / 34000) * 100)),
    };
  }
  return {
    level: 1,
    currentMin: 0,
    nextTarget: 6000,
    progressPct: Math.min(100, Math.round((safe / 6000) * 100)),
  };
}

export function loadUserBffBonds(uid: string): import('../types').BffTagBond[] {
  try {
    const raw = window.localStorage.getItem(`lio_play_bff_bonds_${uid}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveUserBffBonds(
  uid: string,
  bonds: import('../types').BffTagBond[],
): void {
  try {
    window.localStorage.setItem(`lio_play_bff_bonds_${uid}`, JSON.stringify(bonds));
  } catch {
    // Ignore storage quota errors
  }
}

export function awardBffTagExp(params: {
  ownerUid: string;
  partnerUid: string;
  partnerName: string;
  partnerPhoto?: string;
  tagId: import('../types').RelationshipTagId;
  expDelta: number;
  giftTypeId?: string;
}): { updatedList: import('../types').BffTagBond[]; bond: import('../types').BffTagBond } {
  const list = loadUserBffBonds(params.ownerUid);
  const now = Date.now();
  const meta = getRelationshipTagMeta(params.tagId);
  const existingIdx = list.findIndex(
    (b) => b.partnerUid === params.partnerUid && b.tagId === params.tagId,
  );

  let bond: import('../types').BffTagBond;
  if (existingIdx >= 0) {
    const prev = list[existingIdx];
    const nextTokens = params.giftTypeId
      ? Array.from(new Set([...prev.tokenGiftIds, params.giftTypeId]))
      : prev.tokenGiftIds;
    bond = {
      ...prev,
      partnerName: params.partnerName || prev.partnerName,
      partnerPhoto: params.partnerPhoto || prev.partnerPhoto,
      exp: prev.exp + Math.max(0, Math.floor(params.expDelta)),
      tokenGiftIds: nextTokens,
      updatedAt: now,
    };
    list[existingIdx] = bond;
  } else {
    bond = {
      id: `bff_${params.partnerUid}_${params.tagId}`,
      ownerUid: params.ownerUid,
      partnerUid: params.partnerUid,
      partnerName: params.partnerName || 'Friend',
      partnerPhoto: params.partnerPhoto,
      tagId: params.tagId,
      exp: Math.max(0, Math.floor(params.expDelta)),
      motto: meta.defaultMotto,
      tokenGiftIds: params.giftTypeId ? [params.giftTypeId] : [],
      createdAt: now,
      updatedAt: now,
    };
    list.unshift(bond);
  }

  saveUserBffBonds(params.ownerUid, list);
  try {
    window.dispatchEvent(new CustomEvent('lio-bff-updated'));
  } catch {
    // ignore
  }
  return { updatedList: list, bond };
}

export function updateBffBondMotto(
  ownerUid: string,
  bondId: string,
  motto: string,
): import('../types').BffTagBond[] {
  const list = loadUserBffBonds(ownerUid);
  const next = list.map((b) =>
    b.id === bondId ? { ...b, motto: motto.trim().slice(0, 80) || b.motto, updatedAt: Date.now() } : b,
  );
  saveUserBffBonds(ownerUid, next);
  try {
    window.dispatchEvent(new CustomEvent('lio-bff-updated'));
  } catch {
    // ignore
  }
  return next;
}

