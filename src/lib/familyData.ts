export interface FamilyLevelRow {
  level: number;
  activenessLabel: string;
  activenessReq: number;
  fundLabel: string;
  fundReq: number;
  rewards: string;
  leaders: number;
  deputies: number;
  admins: number;
  maxMembers: number;
  gachaTier: 'medium' | 'advanced' | 'super';
  gachaFee: number;
  voiceRoomFee: number;
}

export const FAMILY_LEVEL_TABLE: FamilyLevelRow[] = [
  { level: 1, activenessLabel: '/', activenessReq: 0, fundLabel: '/', fundReq: 0, rewards: 'Medium Gacha', leaders: 1, deputies: 0, admins: 2, maxMembers: 50, gachaTier: 'medium', gachaFee: 600, voiceRoomFee: 0 },
  { level: 2, activenessLabel: '9,000', activenessReq: 9000, fundLabel: '8,000', fundReq: 8000, rewards: 'Normal Chest', leaders: 1, deputies: 1, admins: 3, maxMembers: 60, gachaTier: 'medium', gachaFee: 600, voiceRoomFee: 0 },
  { level: 3, activenessLabel: '32K', activenessReq: 32000, fundLabel: '24K', fundReq: 24000, rewards: 'Advanced Chest, Abyss Diamond Decor', leaders: 1, deputies: 1, admins: 4, maxMembers: 70, gachaTier: 'medium', gachaFee: 600, voiceRoomFee: 500 },
  { level: 4, activenessLabel: '100K', activenessReq: 100000, fundLabel: '48K', fundReq: 48000, rewards: 'Normal + Advanced Chest, Advanced Gacha', leaders: 1, deputies: 2, admins: 4, maxMembers: 80, gachaTier: 'advanced', gachaFee: 1000, voiceRoomFee: 500 },
  { level: 5, activenessLabel: '300K', activenessReq: 300000, fundLabel: '96K', fundReq: 96000, rewards: 'Advanced Chest ×2, Milky Way Badge', leaders: 1, deputies: 2, admins: 6, maxMembers: 90, gachaTier: 'advanced', gachaFee: 1000, voiceRoomFee: 500 },
  { level: 6, activenessLabel: '880K', activenessReq: 880000, fundLabel: '200K', fundReq: 200000, rewards: 'Advanced + Rare Chest', leaders: 1, deputies: 3, admins: 6, maxMembers: 100, gachaTier: 'advanced', gachaFee: 1000, voiceRoomFee: 1000 },
  { level: 7, activenessLabel: '2.4M', activenessReq: 2400000, fundLabel: '480K', fundReq: 480000, rewards: 'Normal + Advanced + Rare Chest, Brilliant Feather', leaders: 1, deputies: 3, admins: 8, maxMembers: 120, gachaTier: 'advanced', gachaFee: 1000, voiceRoomFee: 1000 },
  { level: 8, activenessLabel: '6.24M', activenessReq: 6240000, fundLabel: '1.2M', fundReq: 1200000, rewards: 'Advanced ×2 + Rare Chest, Super Gacha', leaders: 1, deputies: 4, admins: 8, maxMembers: 140, gachaTier: 'super', gachaFee: 1800, voiceRoomFee: 1000 },
  { level: 9, activenessLabel: '15.6M', activenessReq: 15600000, fundLabel: '3M', fundReq: 3000000, rewards: 'Advanced ×2 + Rare ×2 + Super Chest, Family Voice Room', leaders: 1, deputies: 4, admins: 10, maxMembers: 160, gachaTier: 'super', gachaFee: 1800, voiceRoomFee: 2000 },
  { level: 10, activenessLabel: '37.5M', activenessReq: 37500000, fundLabel: '6M', fundReq: 6000000, rewards: 'Advanced ×2 + Rare ×2 + Super Chest, Custom Title, Nightmare Feather', leaders: 1, deputies: 5, admins: 10, maxMembers: 180, gachaTier: 'super', gachaFee: 1800, voiceRoomFee: 2000 },
  { level: 11, activenessLabel: '63.75M', activenessReq: 63750000, fundLabel: '12M', fundReq: 12000000, rewards: 'Advanced ×3 + Rare ×3 + Super ×2, Custom Avatar Frame', leaders: 1, deputies: 5, admins: 10, maxMembers: 200, gachaTier: 'super', gachaFee: 1800, voiceRoomFee: 2000 },
  { level: 12, activenessLabel: '100M', activenessReq: 100000000, fundLabel: '24M', fundReq: 24000000, rewards: 'Advanced ×3 + Rare ×3 + Super ×3, Mythic Royal Crest & Frame', leaders: 1, deputies: 5, admins: 10, maxMembers: 250, gachaTier: 'super', gachaFee: 1800, voiceRoomFee: 2000 },
];

export function getFamilyLevelRow(level: number): FamilyLevelRow {
  const clamped = Math.max(1, Math.min(12, level));
  return FAMILY_LEVEL_TABLE[clamped - 1];
}

export function getNextFamilyLevelRow(level: number): FamilyLevelRow | null {
  if (level >= 12) return null;
  return FAMILY_LEVEL_TABLE[level];
}

export type ChestKind = 'normal' | 'advanced' | 'rare' | 'super';

export interface WeeklyMilestone {
  target: number;
  label: string;
  minLevel: number;
  rewardText: string;
  chests: ChestKind[];
}

export const WEEKLY_ACTIVENESS_MILESTONES: WeeklyMilestone[] = [
  { target: 8000, label: '8.0K', minLevel: 1, rewardText: 'Normal Chest', chests: ['normal'] },
  { target: 24000, label: '24.0K', minLevel: 1, rewardText: 'Normal + Advanced', chests: ['normal', 'advanced'] },
  { target: 60000, label: '60.0K', minLevel: 1, rewardText: 'Normal + Advanced + Rare', chests: ['normal', 'advanced', 'rare'] },
  { target: 120000, label: '120.0K', minLevel: 1, rewardText: 'Normal ×2 + Advanced ×2 + Rare', chests: ['normal', 'normal', 'advanced', 'advanced', 'rare'] },
  { target: 280000, label: '280.0K', minLevel: 8, rewardText: 'Normal ×2 + Advanced ×2 + Super', chests: ['normal', 'normal', 'advanced', 'advanced', 'super'] },
];

export const CHEST_META: Record<ChestKind, { label: string; color: string; bg: string; coinsMin: number; coinsMax: number; silverMin: number; silverMax: number; barrier: number; steal: number }> = {
  normal: { label: 'Normal Chest', color: '#D97706', bg: 'from-[#FEF3C7] to-[#FDE68A]', coinsMin: 50, coinsMax: 160, silverMin: 20, silverMax: 60, barrier: 1, steal: 0 },
  advanced: { label: 'Advanced Chest', color: '#2563EB', bg: 'from-[#DBEAFE] to-[#BFDBFE]', coinsMin: 180, coinsMax: 420, silverMin: 60, silverMax: 160, barrier: 2, steal: 1 },
  rare: { label: 'Rare Chest', color: '#7C3AED', bg: 'from-[#EDE9FE] to-[#DDD6FE]', coinsMin: 450, coinsMax: 950, silverMin: 140, silverMax: 320, barrier: 3, steal: 1 },
  super: { label: 'Super Chest', color: '#DB2777', bg: 'from-[#FCE7F3] to-[#FBCFE8]', coinsMin: 900, coinsMax: 2200, silverMin: 288, silverMax: 588, barrier: 5, steal: 2 },
};

export interface FamilyTaskDef {
  id: string;
  title: string;
  subtitle: string;
  target: number;
  silverReward: number;
  fundReward: number;
  growthReward: number;
  action: 'gacha' | 'chat_gift' | 'game' | 'rooms';
}

export const FAMILY_TASKS: FamilyTaskDef[] = [
  { id: 'got_luck', title: 'Got Luck', subtitle: 'Open a family gacha', target: 1, silverReward: 5, fundReward: 5, growthReward: 5, action: 'gacha' },
  { id: 'win_gold_10k', title: 'Win a total of 10,000 Gold in the game', subtitle: 'Play rooms & mini-games to collect gold', target: 10000, silverReward: 5, fundReward: 5, growthReward: 5, action: 'game' },
  { id: 'gacha_expert', title: 'Gacha Expert', subtitle: 'Open family gacha 10 times', target: 10, silverReward: 50, fundReward: 50, growthReward: 50, action: 'gacha' },
  { id: 'family_gifts_3', title: 'Send Gifts in Family Group', subtitle: 'Boost member charm & activeness', target: 3, silverReward: 5, fundReward: 5, growthReward: 5, action: 'chat_gift' },
  { id: 'family_gifts_100k', title: 'Send gifts to the family for a total of 100,000 Lio Coin', subtitle: 'Mega family gift supporter', target: 100000, silverReward: 50, fundReward: 50, growthReward: 50, action: 'chat_gift' },
  { id: 'gift_new_member', title: "To send a gift to family's new member", subtitle: 'Welcome newcomers with a gift', target: 1, silverReward: 5, fundReward: 5, growthReward: 5, action: 'chat_gift' },
  { id: 'play_with_family_1', title: 'To play a round of game with family members', subtitle: 'Join a live voice room game', target: 1, silverReward: 5, fundReward: 5, growthReward: 5, action: 'rooms' },
  { id: 'play_with_family_3', title: 'To play 3 rounds of game with family members', subtitle: 'Team up in rooms 3 times', target: 3, silverReward: 10, fundReward: 10, growthReward: 10, action: 'rooms' },
];

export type GachaItemCategory =
  | 'silver_coin'
  | 'lio_coin'
  | 'chest'
  | 'gift'
  | 'steal'
  | 'barrier'
  | 'frame'
  | 'ring'
  | 'entry'
  | 'room_bubble'
  | 'chat_bubble'
  | 'moments_card'
  | 'title';

export interface GachaRewardItem {
  id: string;
  name: string;
  category: GachaItemCategory;
  emoji: string;
  amount: number;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  tier: 'all' | 'super';
  chestKind?: ChestKind;
  coinValue?: number;
  charmValue?: number;
  weight: number;
}

export const GACHA_CATEGORY_LABELS: Record<GachaItemCategory, string> = {
  silver_coin: 'Family Coin',
  lio_coin: 'Lio Coin',
  chest: 'Chest',
  gift: 'Gift Card',
  steal: 'Steal',
  barrier: 'Barrier',
  frame: 'Frames',
  ring: 'Ring',
  entry: 'Entrance',
  room_bubble: 'Room Bubbles',
  chat_bubble: 'Chat Bubbles',
  moments_card: 'Moments Card',
  title: 'Title',
};

export const FAMILY_GACHA_REWARDS: GachaRewardItem[] = [
  // Main rewards (Medium / Advanced / Super — exact match to screenshot)
  { id: 'fund_50', name: 'Lio Coin 20/288/588', category: 'lio_coin', emoji: '🪙', amount: 20, rarity: 'common', tier: 'all', weight: 14 },
  { id: 'silver_20', name: 'Family Coins 20/288/588', category: 'silver_coin', emoji: '🪙', amount: 20, rarity: 'common', tier: 'all', weight: 20 },
  { id: 'chest_normal', name: 'Normal Chest', category: 'chest', emoji: '🧰', amount: 1, rarity: 'common', tier: 'all', chestKind: 'normal', weight: 12 },
  { id: 'chest_advanced', name: 'Advanced Chest', category: 'chest', emoji: '👑', amount: 1, rarity: 'rare', tier: 'all', chestKind: 'advanced', weight: 7 },
  { id: 'gift_loveya', name: 'Loveya', category: 'gift', emoji: '💋', amount: 1, rarity: 'common', tier: 'all', coinValue: 20, charmValue: 30, weight: 8 },
  { id: 'gift_boba', name: 'Bubble Tea', category: 'gift', emoji: '🧋', amount: 1, rarity: 'common', tier: 'all', coinValue: 100, charmValue: 150, weight: 8 },
  { id: 'gift_bottle', name: 'Wish Bottle', category: 'gift', emoji: '🫙', amount: 1, rarity: 'rare', tier: 'all', coinValue: 300, charmValue: 450, weight: 6 },
  { id: 'gift_heart', name: 'Heart', category: 'gift', emoji: '💖', amount: 1, rarity: 'common', tier: 'all', coinValue: 50, charmValue: 75, weight: 9 },
  { id: 'steal_attempt', name: 'Stealing Attempts', category: 'steal', emoji: '💰', amount: 1, rarity: 'rare', tier: 'all', weight: 10 },
  { id: 'barrier_plus', name: 'Barrier', category: 'barrier', emoji: '🛡️', amount: 2, rarity: 'rare', tier: 'all', weight: 10 },
  { id: 'gift_burger', name: 'Hamburger 1/3/7days', category: 'gift', emoji: '🍔', amount: 1, rarity: 'common', tier: 'all', coinValue: 80, charmValue: 120, weight: 6 },
  { id: 'gift_fountain', name: 'Musical Fountain 1/3/7days', category: 'gift', emoji: '⛲', amount: 1, rarity: 'epic', tier: 'all', coinValue: 1000, charmValue: 1600, weight: 3 },
  { id: 'bubble_ocean', name: 'Dreamy Ocean 1/3days', category: 'chat_bubble', emoji: '💬', amount: 1, rarity: 'epic', tier: 'all', weight: 4 },
  { id: 'frame_wheel', name: 'Wheel of Fortune 1/3/7days', category: 'frame', emoji: '🎡', amount: 1, rarity: 'epic', tier: 'all', weight: 4 },
  { id: 'card_boat', name: 'Paper Boat 1/3days', category: 'moments_card', emoji: '⛵', amount: 1, rarity: 'rare', tier: 'all', weight: 4 },
  { id: 'entry_crystal', name: 'Crystal 1/3/7days', category: 'entry', emoji: '✨', amount: 1, rarity: 'legendary', tier: 'all', weight: 3 },
  { id: 'frame_courage', name: 'Symbol Of Courage', category: 'frame', emoji: '🛡️', amount: 1, rarity: 'epic', tier: 'all', weight: 5 },
  // Lv 8+ Super Gacha exclusives (exact match to screenshot)
  { id: 'chest_rare', name: 'Rare Chest', category: 'chest', emoji: '💎', amount: 1, rarity: 'epic', tier: 'super', chestKind: 'rare', weight: 7 },
  { id: 'gift_star', name: 'Jackaroo Star', category: 'gift', emoji: '🌟', amount: 1, rarity: 'epic', tier: 'super', coinValue: 1500, charmValue: 2400, weight: 6 },
  { id: 'gift_fireworks', name: 'Fireworks', category: 'gift', emoji: '🎆', amount: 1, rarity: 'epic', tier: 'super', coinValue: 2500, charmValue: 4000, weight: 6 },
  { id: 'room_bubble_waves', name: 'Glowing Waves 1/3/7days', category: 'room_bubble', emoji: '🌊', amount: 1, rarity: 'legendary', tier: 'super', weight: 4 },
  { id: 'title_noble', name: 'Noble 7/15days', category: 'title', emoji: '🎖️', amount: 1, rarity: 'legendary', tier: 'super', weight: 3 },
  { id: 'ring_ice_fire', name: 'Ice and Fire Ring', category: 'ring', emoji: '💍', amount: 1, rarity: 'legendary', tier: 'super', weight: 2 },
];

export const GACHA_TIERS = {
  medium: { label: 'Medium Family Gacha', minLevel: 1, fundCost: 200, serviceFee: 600, badgeColor: '#10B981' },
  advanced: { label: 'Advanced Family Gacha', minLevel: 4, fundCost: 400, serviceFee: 1000, badgeColor: '#2563EB' },
  super: { label: 'Super Family Gacha', minLevel: 8, fundCost: 700, serviceFee: 1800, badgeColor: '#9333EA' },
} as const;

export interface FamilyGiftOption {
  id: string;
  name: string;
  emoji: string;
  cost: number;
  charm: number;
  tagline: string;
}

export const FAMILY_GIFTS: FamilyGiftOption[] = [
  { id: 'love_u', name: 'Love U', emoji: '💋', cost: 20, charm: 4, tagline: "You're the best! Muah!" },
  { id: 'heart', name: 'Heart', emoji: '💖', cost: 50, charm: 10, tagline: 'Sending warm family vibes!' },
  { id: 'bubble_tea', name: 'Bubble Tea', emoji: '🧋', cost: 100, charm: 20, tagline: 'Sweet treat for the fam!' },
  { id: 'wish_bottle', name: 'Wish Bottle', emoji: '🫙', cost: 300, charm: 60, tagline: 'May our family shine!' },
  { id: 'peacock_family', name: 'Mor Pankh', emoji: '🦚', cost: 500, charm: 100, tagline: 'Aura of grace!' },
  { id: 'musical_fountain', name: 'Musical Fountain', emoji: '⛲', cost: 1000, charm: 200, tagline: 'Celebration melody!' },
  { id: 'fireworks', name: 'Fireworks', emoji: '🎆', cost: 2500, charm: 500, tagline: 'Light up the sky!' },
  { id: 'maharaja_palace', name: 'Maharaja Palace', emoji: '🏰', cost: 4000, charm: 800, tagline: 'Supreme prestige!' },
];

export interface FamilyShopItem {
  id: string;
  name: string;
  desc: string;
  category: 'item' | 'chest' | 'cosmetic';
  itemKind: 'barrier' | 'steal' | 'gacha_card' | 'chest' | 'frame' | 'ring' | 'entry' | 'room_bubble' | 'chat_bubble';
  chestKind?: ChestKind;
  emoji: string;
  silverPrice: number;
  amount: number;
}

export const FAMILY_SHOP_ITEMS: FamilyShopItem[] = [
  { id: 'shop_barrier_5', name: 'Barrier Shield ×5', desc: 'Protect family treasury from steals', category: 'item', itemKind: 'barrier', emoji: '🛡️', silverPrice: 60, amount: 5 },
  { id: 'shop_steal_2', name: 'Stealing Attempts ×2', desc: 'Break rival family barriers', category: 'item', itemKind: 'steal', emoji: '💰', silverPrice: 80, amount: 2 },
  { id: 'shop_gacha_card', name: 'Family Gacha Card', desc: '1 free draw on any unlocked Gacha', category: 'item', itemKind: 'gacha_card', emoji: '🎟️', silverPrice: 90, amount: 1 },
  { id: 'shop_chest_adv', name: 'Advanced Chest', desc: 'Unlocks Lio Coin, silver coin & shield', category: 'chest', itemKind: 'chest', chestKind: 'advanced', emoji: '🧰', silverPrice: 150, amount: 1 },
  { id: 'shop_chest_rare', name: 'Rare Chest', desc: 'Big coins, steal attempt & barrier', category: 'chest', itemKind: 'chest', chestKind: 'rare', emoji: '👑', silverPrice: 320, amount: 1 },
  { id: 'shop_frame_wheel', name: 'Wheel of Fortune Frame', desc: 'Limited family avatar frame (7d)', category: 'cosmetic', itemKind: 'frame', emoji: '🎡', silverPrice: 288, amount: 1 },
  { id: 'shop_bubble_ocean', name: 'Dreamy Ocean Chat Bubble', desc: 'Stylish ocean chat bubble (7d)', category: 'cosmetic', itemKind: 'chat_bubble', emoji: '💬', silverPrice: 220, amount: 1 },
  { id: 'shop_room_waves', name: 'Glowing Waves Room Bubble', desc: 'Animated room bubble (7d)', category: 'cosmetic', itemKind: 'room_bubble', emoji: '🌊', silverPrice: 360, amount: 1 },
  { id: 'shop_entry_crystal', name: 'Crystal Entrance', desc: 'Grand sparkling entry effect (7d)', category: 'cosmetic', itemKind: 'entry', emoji: '✨', silverPrice: 488, amount: 1 },
  { id: 'shop_ring_icefire', name: 'Ice and Fire Ring', desc: 'Legendary dual-element ring (7d)', category: 'cosmetic', itemKind: 'ring', emoji: '💍', silverPrice: 588, amount: 1 },
];

export interface AuthorityRow {
  label: string;
  leader: boolean;
  deputy: boolean;
  admin: boolean;
  member: boolean;
}

export const AUTHORITY_MATRIX: AuthorityRow[] = [
  { label: 'Dissolve family', leader: true, deputy: false, admin: false, member: false },
  { label: 'Transfer leader', leader: true, deputy: false, admin: false, member: false },
  { label: 'Edit family settings & title', leader: true, deputy: false, admin: false, member: false },
  { label: 'Set Co-Leader / Elite position', leader: true, deputy: false, admin: false, member: false },
  { label: 'Kick members', leader: true, deputy: true, admin: false, member: false },
  { label: 'Accept new members', leader: true, deputy: true, admin: true, member: false },
  { label: 'Edit announcement / bulletin', leader: true, deputy: true, admin: false, member: false },
  { label: 'Unlock & distribute chests', leader: true, deputy: true, admin: false, member: false },
  { label: 'Upgrade family level', leader: true, deputy: true, admin: false, member: false },
  { label: 'Claim weekly activeness chests', leader: true, deputy: true, admin: false, member: false },
  { label: 'Chat, Gift, Donate, Gacha, Steal', leader: true, deputy: true, admin: true, member: true },
];

export function getFamilyRoleQuota(level: number): { maxCoLeaders: number; maxElites: number } {
  const safeLvl = Math.max(1, Math.min(12, Math.floor(level || 1)));
  switch (safeLvl) {
    case 1:
      return { maxCoLeaders: 0, maxElites: 2 };
    case 2:
      return { maxCoLeaders: 1, maxElites: 3 };
    case 3:
      return { maxCoLeaders: 1, maxElites: 4 };
    case 4:
      return { maxCoLeaders: 2, maxElites: 4 };
    case 5:
      return { maxCoLeaders: 2, maxElites: 6 };
    case 6:
      return { maxCoLeaders: 3, maxElites: 6 };
    case 7:
      return { maxCoLeaders: 3, maxElites: 8 };
    case 8:
      return { maxCoLeaders: 4, maxElites: 8 };
    case 9:
      return { maxCoLeaders: 4, maxElites: 10 };
    case 10:
    default:
      return { maxCoLeaders: 5, maxElites: 10 };
  }
}

export const FAMILY_DAILY_COSTS = [
  { category: 'Medium Gacha (Lv 1–3)', cost: '600 / day' },
  { category: 'Advanced Gacha (Lv 4–7)', cost: '1,000 / day' },
  { category: 'Super Gacha (Lv 8+)', cost: '1,800 / day' },
  { category: 'Family Voice Room (Lv 3–5)', cost: '500 / day' },
  { category: 'Family Voice Room (Lv 6–8)', cost: '1,000 / day' },
  { category: 'Family Voice Room (Lv 9–12)', cost: '2,000 / day' },
];

export interface FamilyTitleInfo {
  title: string;
  minWeeklyActiveness: number;
  emoji: string;
}

export const FAMILY_TITLE_OPTIONS: FamilyTitleInfo[] = [
  { title: 'Golden King', minWeeklyActiveness: 500000, emoji: '👑' },
  { title: 'Apex Sovereign', minWeeklyActiveness: 300000, emoji: '⚜️' },
  { title: 'Star Crown', minWeeklyActiveness: 150000, emoji: '🌟' },
  { title: 'Elite Vanguard', minWeeklyActiveness: 75000, emoji: '🛡️' },
  { title: 'Golden Guardian', minWeeklyActiveness: 25000, emoji: '🏆' },
];

export interface RivalFamily {
  id: string;
  code: string;
  name: string;
  leaderName: string;
  tag: string;
  level: number;
  barrier: number;
  fund: number;
  crestFrom: string;
  crestTo: string;
}

export const INITIAL_RIVAL_FAMILIES: RivalFamily[] = [];

export const CREST_GRADIENTS: Array<[string, string]> = [
  ['#38BDF8', '#1D4ED8'],
  ['#F5B731', '#B45309'],
  ['#34D399', '#047857'],
  ['#F45B69', '#9F1239'],
  ['#A78BFA', '#6D28D9'],
];

export function formatShortNum(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (n >= 10_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return n.toLocaleString();
}
