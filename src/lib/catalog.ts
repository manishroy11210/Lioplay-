import giftAKissImg from '../assets/images/gift_a_kiss_1797841336649.jpg';
import giftBeerImg from '../assets/images/gift_beer_1797841338425.jpg';
import giftDeepseaImg from '../assets/images/gift_deepsea_treasure_1797841338552.jpg';
import giftDreamPalaceImg from '../assets/images/gift_dream_palace_1797841290179.jpg';
import giftFilthyRichImg from '../assets/images/gift_filthy_rich_1797841290052.jpg';
import giftFlowerGoddessImg from '../assets/images/gift_flower_goddess_1797841291523.jpg';
import giftGoldenCastleImg from '../assets/images/gift_golden_castle_1797841311597.jpg';
import giftPhoenixImg from '../assets/images/gift_imperial_phoenix_1797841359072.jpg';
import giftRainbowFerrariImg from '../assets/images/gift_rainbow_ferrari_1797841318036.jpg';
import giftRoseCarImg from '../assets/images/gift_rose_car_1797841338314.jpg';
import giftSailingShipImg from '../assets/images/gift_sailing_ship_1797841311023.jpg';
import giftSakuraKissImg from '../assets/images/gift_sakura_kiss_1797841311507.jpg';
import giftSportsCarImg from '../assets/images/gift_sports_car_1797841289814.jpg';
import type { CharmTier, GiftDefinition, RoomCoverKey, RoomLevelTier, TopUpPack } from '../types';

export const COVER_IMAGES: Record<RoomCoverKey, string> = {
  lounge: giftDreamPalaceImg,
  music: giftGoldenCastleImg,
  courtyard: giftSailingShipImg,
  games: giftDeepseaImg,
};

export const ROYAL_CROWN_IMAGE = giftGoldenCastleImg;

export const ROOM_CATEGORIES = ['All', 'Music', 'Shayari', 'Chai & Chat', 'Night Lounge'] as const;

export const GIFTS: GiftDefinition[] = [
  // Exact Screenshot 2 Luxury 4-Column Gift Grid (Row 1–3)
  {
    id: 'sports_car',
    name: 'Sports Car',
    hindiTag: 'Turbo ride entrance',
    coinCost: 9999,
    charmValue: Math.floor(9999 / 5),
    accentHex: '#EF4444',
    tier: 'royal',
    badge: 'RIDE',
    categoryTab: 'gift',
    fxPreset: 'sports_car',
    imageUrl: giftSportsCarImg,
    isLuxury3d: true,
  },
  {
    id: 'dream_palace',
    name: 'Dream Palace',
    hindiTag: 'Fairytale floating castle',
    coinCost: 131420,
    charmValue: Math.floor(131420 / 5),
    accentHex: '#C084FC',
    tier: 'royal',
    badge: 'RIDE',
    categoryTab: 'gift',
    fxPreset: 'dream_palace',
    imageUrl: giftDreamPalaceImg,
    isLuxury3d: true,
  },
  {
    id: 'filthy_rich',
    name: 'Filthy Rich',
    hindiTag: 'Golden throne entrance',
    coinCost: 131420,
    charmValue: Math.floor(131420 / 5),
    accentHex: '#F5B731',
    tier: 'royal',
    badge: 'RIDE',
    categoryTab: 'gift',
    fxPreset: 'filthy_rich',
    imageUrl: giftFilthyRichImg,
    isLuxury3d: true,
  },
  {
    id: 'flower_goddess',
    name: 'Flower Goddess',
    hindiTag: 'Golden fairy blessing',
    coinCost: 29999,
    charmValue: Math.floor(29999 / 5),
    accentHex: '#FBBF24',
    tier: 'special',
    badge: 'Goddess',
    categoryTab: 'gift',
    fxPreset: 'flower_goddess',
    imageUrl: giftFlowerGoddessImg,
    isLuxury3d: true,
  },
  {
    id: 'golden_castle',
    name: 'Golden Castle',
    hindiTag: 'Radiant heart palace',
    coinCost: 131420,
    charmValue: Math.floor(131420 / 5),
    accentHex: '#F472B6',
    tier: 'royal',
    badge: 'LUX',
    categoryTab: 'gift',
    fxPreset: 'golden_castle',
    imageUrl: giftGoldenCastleImg,
    isLuxury3d: true,
  },
  {
    id: 'sailing_ship',
    name: 'Sailing Ship',
    hindiTag: 'Crystal stardust ship',
    coinCost: 200,
    charmValue: Math.floor(200 / 5),
    accentHex: '#38BDF8',
    tier: 'signature',
    categoryTab: 'gift',
    fxPreset: 'sailing_ship',
    imageUrl: giftSailingShipImg,
    isLuxury3d: true,
  },
  {
    id: 'sakura_kiss',
    name: 'Sakura Kiss',
    hindiTag: 'Blossom petal love',
    coinCost: 19999,
    charmValue: Math.floor(19999 / 5),
    accentHex: '#FB7185',
    tier: 'special',
    badge: 'LUX',
    categoryTab: 'gift',
    fxPreset: 'sakura_kiss',
    imageUrl: giftSakuraKissImg,
    isLuxury3d: true,
  },
  {
    id: 'rainbow_ferrari',
    name: 'Rainbow Ferrari',
    hindiTag: 'Prism neon supercar',
    coinCost: 9999,
    charmValue: Math.floor(9999 / 5),
    accentHex: '#22D3EE',
    tier: 'royal',
    badge: 'RIDE',
    categoryTab: 'gift',
    fxPreset: 'rainbow_ferrari',
    imageUrl: giftRainbowFerrariImg,
    isLuxury3d: true,
  },
  {
    id: 'a_kiss',
    name: 'A Kiss',
    hindiTag: 'Eternal rose romance',
    coinCost: 52013,
    charmValue: Math.floor(52013 / 5),
    accentHex: '#EC4899',
    tier: 'special',
    badge: 'LUX',
    categoryTab: 'gift',
    fxPreset: 'a_kiss',
    imageUrl: giftAKissImg,
    isLuxury3d: true,
  },
  {
    id: 'rose_car',
    name: 'Rose Car',
    hindiTag: 'Pink rose convertible',
    coinCost: 39999,
    charmValue: Math.floor(39999 / 5),
    accentHex: '#F472B6',
    tier: 'special',
    badge: 'LUX',
    categoryTab: 'gift',
    fxPreset: 'rose_car',
    imageUrl: giftRoseCarImg,
    isLuxury3d: true,
  },
  {
    id: 'beer',
    name: 'Beer',
    hindiTag: 'Cheers foam splash',
    coinCost: 120,
    charmValue: Math.floor(120 / 5),
    accentHex: '#F59E0B',
    tier: 'classic',
    categoryTab: 'gift',
    fxPreset: 'beer',
    imageUrl: giftBeerImg,
    isLuxury3d: true,
  },
  {
    id: 'deepsea_treasure',
    name: 'Deepsea Treasure',
    hindiTag: 'Golden beast surge',
    coinCost: 999,
    charmValue: Math.floor(999 / 5),
    accentHex: '#EAB308',
    tier: 'signature',
    badge: 'RIDE',
    categoryTab: 'gift',
    fxPreset: 'deepsea_treasure',
    imageUrl: giftDeepseaImg,
    isLuxury3d: true,
  },
  // Special & VIP Exclusive Tier (up to 131,750 coins)
  {
    id: 'imperial_phoenix',
    name: 'Imperial Phoenix',
    hindiTag: 'Supreme room takeover',
    coinCost: 131750,
    charmValue: Math.floor(131750 / 5),
    accentHex: '#E879F9',
    tier: 'vip',
    badge: 'VIP',
    categoryTab: 'vip',
    fxPreset: 'imperial_phoenix',
    imageUrl: giftPhoenixImg,
    isLuxury3d: true,
  },
  // Existing Classic & Signature Gifts (5:1 Coin:Charm ratio)
  {
    id: 'rose_petal',
    name: 'Gulab Rose',
    hindiTag: 'Warm start',
    coinCost: 10,
    charmValue: 2,
    accentHex: '#F45B69',
    tier: 'classic',
    categoryTab: 'special',
  },
  {
    id: 'masala_chai',
    name: 'Masala Chai',
    hindiTag: 'Room favorite',
    coinCost: 25,
    charmValue: 5,
    accentHex: '#E09F3E',
    tier: 'classic',
    categoryTab: 'special',
  },
  {
    id: 'paper_lantern',
    name: 'Sky Lantern',
    hindiTag: 'Glow boost',
    coinCost: 50,
    charmValue: 10,
    accentHex: '#F5B731',
    tier: 'classic',
    categoryTab: 'special',
  },
  {
    id: 'golden_diya',
    name: 'Golden Diya',
    hindiTag: 'Aura rise',
    coinCost: 250,
    charmValue: 50,
    accentHex: '#F5B731',
    tier: 'signature',
    categoryTab: 'special',
  },
  {
    id: 'peacock_feather',
    name: 'Mor Pankh',
    hindiTag: 'Rare charm',
    coinCost: 500,
    charmValue: 100,
    accentHex: '#2EC4B6',
    tier: 'signature',
    categoryTab: 'special',
  },
  {
    id: 'royal_crown',
    name: 'Royal Crown',
    hindiTag: 'VIP spotlight',
    coinCost: 1000,
    charmValue: 200,
    accentHex: '#F5B731',
    tier: 'vip',
    badge: 'VIP',
    categoryTab: 'vip',
    imageUrl: ROYAL_CROWN_IMAGE,
    isLuxury3d: true,
  },
  {
    id: 'palace_star',
    name: 'Taj Pavilion',
    hindiTag: 'Grand entrance',
    coinCost: 2500,
    charmValue: 500,
    accentHex: '#F45B69',
    tier: 'vip',
    badge: 'VIP',
    categoryTab: 'vip',
    imageUrl: giftGoldenCastleImg,
    isLuxury3d: true,
  },
  {
    id: 'maharaja_palace',
    name: 'Maharaja Palace',
    hindiTag: 'Imperial glory',
    coinCost: 4000,
    charmValue: 800,
    accentHex: '#EAB308',
    tier: 'vip',
    badge: 'VIP',
    categoryTab: 'vip',
    imageUrl: giftDreamPalaceImg,
    isLuxury3d: true,
  },
];

export const TOP_UP_PACKS: TopUpPack[] = [
  {
    id: 'pack_starter',
    label: 'Starter Pouch',
    coins: 500,
    bonusCoins: 0,
    priceInr: 49,
  },
  {
    id: 'pack_popular',
    label: 'Evening Pass',
    coins: 2000,
    bonusCoins: 250,
    priceInr: 199,
    highlight: 'Most chosen',
  },
  {
    id: 'pack_party',
    label: 'Lio Play Host',
    coins: 5000,
    bonusCoins: 1000,
    priceInr: 499,
    highlight: '+20% bonus',
  },
  {
    id: 'pack_silver',
    label: 'Spotlight Pack',
    coins: 10000,
    bonusCoins: 2800,
    priceInr: 999,
  },
  {
    id: 'pack_gold',
    label: 'Royal Vault',
    coins: 25000,
    bonusCoins: 9000,
    priceInr: 2499,
    highlight: 'Best value',
  },
  {
    id: 'pack_crown',
    label: 'Legend Treasury',
    coins: 55000,
    bonusCoins: 25000,
    priceInr: 4999,
  },
];

export const STARTER_CHARM_TIER: CharmTier = {
  level: 0,
  name: 'Newcomer',
  group: 'newcomer',
  displayMin: '0',
  minCharm: 0,
  maxCharm: 1000,
  colorHex: '#94A3B8',
};

export const CHARM_TIERS: CharmTier[] = [
  { level: 1, name: 'Star 1', group: 'star', displayMin: '1,000', minCharm: 1000, maxCharm: 4000, colorHex: '#FACC15' },
  { level: 2, name: 'Star 2', group: 'star', displayMin: '4,000', minCharm: 4000, maxCharm: 12000, colorHex: '#FACC15' },
  { level: 3, name: 'Star 3', group: 'star', displayMin: '12k', minCharm: 12000, maxCharm: 30000, colorHex: '#EAB308' },
  { level: 4, name: 'Diamond 4', group: 'diamond', displayMin: '30k', minCharm: 30000, maxCharm: 80000, colorHex: '#38BDF8' },
  { level: 5, name: 'Diamond 5', group: 'diamond', displayMin: '80k', minCharm: 80000, maxCharm: 160000, colorHex: '#0EA5E9' },
  { level: 6, name: 'Diamond 6', group: 'diamond', displayMin: '160k', minCharm: 160000, maxCharm: 300000, colorHex: '#0284C7' },
  { level: 7, name: 'Crown 7', group: 'crown', displayMin: '300k', minCharm: 300000, maxCharm: 500000, colorHex: '#F59E0B' },
  { level: 8, name: 'Crown 8', group: 'crown', displayMin: '500k', minCharm: 500000, maxCharm: 1000000, colorHex: '#F59E0B' },
  { level: 9, name: 'Crown 9', group: 'crown', displayMin: '1m', minCharm: 1000000, maxCharm: 2000000, colorHex: '#D97706' },
  { level: 10, name: 'Ace Crown 10', group: 'ace_crown', displayMin: '2m', minCharm: 2000000, maxCharm: 3500000, colorHex: '#EF4444' },
  { level: 11, name: 'Ace Crown 11', group: 'ace_crown', displayMin: '3.5m', minCharm: 3500000, maxCharm: 6000000, colorHex: '#DC2626' },
  { level: 12, name: 'Ace Crown 12', group: 'ace_crown', displayMin: '6m', minCharm: 6000000, maxCharm: 8500000, colorHex: '#B91C1C' },
  { level: 13, name: 'Hiro Crown 13', group: 'hiro_crown', displayMin: '8.5m', minCharm: 8500000, maxCharm: 12000000, colorHex: '#A855F7' },
  { level: 14, name: 'Hiro Crown 14', group: 'hiro_crown', displayMin: '12m', minCharm: 12000000, maxCharm: 16000000, colorHex: '#9333EA' },
  { level: 15, name: 'Hiro Crown 15', group: 'hiro_crown', displayMin: '16m', minCharm: 16000000, maxCharm: 26000000, colorHex: '#7E22CE' },
  { level: 16, name: 'Legendary Crown 16', group: 'legendary_flame', displayMin: '26m', minCharm: 26000000, maxCharm: 48000000, colorHex: '#FF4D8D' },
  { level: 17, name: 'Legendary Crown 17', group: 'legendary_flame', displayMin: '48m', minCharm: 48000000, maxCharm: 86000000, colorHex: '#F97316' },
  { level: 18, name: 'Legendary Crown 18', group: 'legendary_flame', displayMin: '86m', minCharm: 86000000, maxCharm: 120000000, colorHex: '#EAB308' },
  { level: 19, name: 'Legendary Crown 19', group: 'legendary_cosmic', displayMin: '120m', minCharm: 120000000, maxCharm: 240000000, colorHex: '#9333EA' },
  { level: 20, name: 'Legendary Crown 20', group: 'legendary_cosmic', displayMin: '240m', minCharm: 240000000, maxCharm: 360000000, colorHex: '#EC4899' },
  { level: 21, name: 'Legendary Crown 21', group: 'legendary_cosmic', displayMin: '360m', minCharm: 360000000, maxCharm: 1000000000, colorHex: '#F59E0B' },
];

export function getCharmTierByLevel(level: number): CharmTier {
  if (level <= 0) return STARTER_CHARM_TIER;
  return CHARM_TIERS.find((t) => t.level === level) || CHARM_TIERS[CHARM_TIERS.length - 1];
}

export function getCharmTierInfo(charmPoints: number): {
  current: CharmTier;
  next: CharmTier | null;
  progressPct: number;
} {
  if (charmPoints < CHARM_TIERS[0].minCharm) {
    const next = CHARM_TIERS[0];
    const pct = Math.min(100, Math.max(0, (charmPoints / next.minCharm) * 100));
    return { current: STARTER_CHARM_TIER, next, progressPct: pct };
  }

  let current = CHARM_TIERS[0];
  let next: CharmTier | null = CHARM_TIERS[1];
  for (let i = 0; i < CHARM_TIERS.length; i++) {
    if (charmPoints >= CHARM_TIERS[i].minCharm) {
      current = CHARM_TIERS[i];
      next = CHARM_TIERS[i + 1] ?? null;
    }
  }
  if (!next) {
    return { current, next: null, progressPct: 100 };
  }
  const span = Math.max(1, next.minCharm - current.minCharm);
  const pct = Math.min(100, Math.max(0, ((charmPoints - current.minCharm) / span) * 100));
  return { current, next, progressPct: pct };
}

export function getCharmLevel(charmPoints: number): number {
  return getCharmTierInfo(charmPoints).current.level;
}

export const ROOM_LEVEL_TIERS: RoomLevelTier[] = [
  { level: 1, name: 'Starter Lounge', minCharm: 0, maxCharm: 8000, maxAdmins: 2 },
  { level: 2, name: 'Lively Stage', minCharm: 8000, maxCharm: 16000, maxAdmins: 4 },
  { level: 3, name: 'Rising Club', minCharm: 16000, maxCharm: 32000, maxAdmins: 6 },
  { level: 4, name: 'Silver Mehfil', minCharm: 32000, maxCharm: 64000, maxAdmins: 8 },
  { level: 5, name: 'Golden Courtyard', minCharm: 64000, maxCharm: 128000, maxAdmins: 10 },
  { level: 6, name: 'Emerald Hall', minCharm: 128000, maxCharm: 256000, maxAdmins: 12 },
  { level: 7, name: 'Ruby Pavilion', minCharm: 256000, maxCharm: 512000, maxAdmins: 14 },
  { level: 8, name: 'Diamond Dome', minCharm: 512000, maxCharm: 1024000, maxAdmins: 16 },
  { level: 9, name: 'Imperial Arena', minCharm: 1024000, maxCharm: 3088000, maxAdmins: 18 },
  { level: 10, name: 'Royal Empire', minCharm: 3088000, maxCharm: 100000000, maxAdmins: 20 },
];

export function getRoomLevelInfo(charmTotal: number): {
  current: RoomLevelTier;
  next: RoomLevelTier | null;
  progressPct: number;
} {
  let current = ROOM_LEVEL_TIERS[0];
  let next: RoomLevelTier | null = ROOM_LEVEL_TIERS[1];
  for (let i = 0; i < ROOM_LEVEL_TIERS.length; i++) {
    if (charmTotal >= ROOM_LEVEL_TIERS[i].minCharm) {
      current = ROOM_LEVEL_TIERS[i];
      next = ROOM_LEVEL_TIERS[i + 1] ?? null;
    }
  }
  if (!next) {
    return { current, next: null, progressPct: 100 };
  }
  const span = Math.max(1, next.minCharm - current.minCharm);
  const pct = Math.min(100, Math.max(0, ((charmTotal - current.minCharm) / span) * 100));
  return { current, next, progressPct: pct };
}

export function getRoomLevel(charmTotal: number): number {
  return getRoomLevelInfo(charmTotal).current.level;
}

export const PARTY_PROMPTS: Record<'truth' | 'dare' | 'quiz', string[]> = {
  truth: [
    'Apni sabse funny late-night voice room memory share karo!',
    'Phone ki last played playlist mein sabse unexpected gaana kaunsa hai?',
    'Agar ek din ke liye host superpower mile, pehla rule kya banaoge?',
    'Aakhri baar kis cheez pe bina ruke 10 minute hase the?',
    'Sabse overrated snack kaunsa lagta hai aur kyun?',
  ],
  dare: [
    'Apne favourite Hindi song ki 2 lines abhi mic par gao!',
    'Room ke kisi ek speaker ke liye instant 2-line shayari banao.',
    '10 second ke liye cricket commentator bankar apna room describe karo.',
    'Bina "Haan" ya "Nahi" bole agle 30 second sabke sawaalon ka jawab do.',
    'Room ke sabse high-charm member ko royal salute line bolo!',
  ],
  quiz: [
    'Bollywood Quiz: "Kitne aadmi the?" dialogue kis movie se hai?',
    'Rapid Fire: Bharat ka sabse chhota rajya (area wise) kaunsa hai?',
    'Music Quiz: Arijit Singh ka debut blockbuster song kaunsa tha?',
    'Trivia: Chess board par total kitne squares hote hain?',
    'Cinema Quiz: "Mogambo khush hua" character kis actor ne play kiya tha?',
  ],
};

export const SPIN_SEGMENTS = [
  { id: 'c50', label: '50', coins: 50, charm: 10, color: '#201C29' },
  { id: 'c150', label: '150', coins: 150, charm: 25, color: '#2E2334' },
  { id: 'ch120', label: '+120 C', coins: 20, charm: 120, color: '#45222B' },
  { id: 'c25', label: '25', coins: 25, charm: 5, color: '#1A1722' },
  { id: 'c500', label: '500', coins: 500, charm: 60, color: '#3E3019' },
  { id: 'c80', label: '80', coins: 80, charm: 15, color: '#221E2B' },
  { id: 'ch250', label: '+250 C', coins: 50, charm: 250, color: '#4F2130' },
  { id: 'jackpot', label: '1,200', coins: 1200, charm: 200, color: '#5A3E14' },
];

/**
 * Generates a clean, consistent 10-digit User ID number for any user.
 * Exactly 10 digits numeric, deterministic across reloads.
 */
export function format10DigitId(uid?: string | null): string {
  if (!uid) return '1575910001';
  let hash = 0x811c9dc5;
  for (let i = 0; i < uid.length; i++) {
    hash ^= uid.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  const positive = Math.abs(hash);
  const base = 1000000000 + (positive % 9000000000);
  return String(base);
}
