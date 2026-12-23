import { getCurrentWeekKey, getPreviousWeekKey, getTodayDateKey, getWeeklyActivenessTier } from './dateKeys';

export interface FamilyMemberRole {
  uid: string;
  role: 'Leader' | 'Co-Leader' | 'Elder' | 'Member';
  contribution: number;
}

export interface FamilyNewsItem {
  id: string;
  text: string;
  createdAt: number;
  kind: 'donate' | 'task' | 'chest' | 'manage' | 'join' | 'steal' | 'gacha' | 'level' | 'gift' | 'shop';
}

export interface FamilyChestItem {
  id: string;
  kind: 'normal' | 'advanced' | 'rare' | 'super';
  source: string;
  createdAt: number;
}

export interface FamilyWonCosmetic {
  id: string;
  name: string;
  emoji: string;
  category: string;
  count: number;
  wonAt: number;
}

export interface FamilyChatMessage {
  id: string;
  kind: 'chat' | 'gift' | 'donate' | 'steal' | 'system' | 'tournament';
  senderUid?: string;
  senderName: string;
  senderPhoto?: string;
  senderCharmLevel?: number;
  text: string;
  hiddenForUids?: string[];
  recalled?: boolean;
  recalledByName?: string;
  taggedName?: string;
  taggedUid?: string;
  meta?: {
    giftTypeId?: string;
    giftName?: string;
    giftEmoji?: string;
    giftQty?: number;
    recipientUid?: string;
    recipientName?: string;
    charmGain?: number;
    coinGain?: number;
    luckPct?: number;
    amount?: number;
    status?: string;
    rivalName?: string;
    barrierDelta?: number;
    stolenCoins?: number;
  };
  createdAt: number;
}

export interface FamilyTaskProgress {
  gachaSpins: number;
  gameGoldWon: number;
  familyGiftsCount: number;
  familyGiftsCoins: number;
  newMemberGift: number;
  gameRounds: number;
}

export interface FamilyRivalState {
  id: string;
  code: string;
  name: string;
  leaderName?: string;
  tag: string;
  level: number;
  barrier: number;
  fund: number;
  crestFrom: string;
  crestTo: string;
}

export interface FamilyState {
  joined: boolean;
  familyId?: string;
  name: string;
  tag: string;
  motto: string;
  announcement: string;
  level: number;
  activeness: number;
  weeklyActiveness?: number;
  lastWeekActiveness?: number;
  weekKey?: string;
  weeklyTierTag?: string;
  growthPoints?: number;
  treasuryCoins: number;
  familyCoins?: number; // silver Family Lio Coin
  barrier?: number;
  stealingAttempts?: number;
  gachaCards?: number;
  lastFreeGachaDay?: string;
  weeklyRank?: number;
  dailyActiveness: number;
  claimedWeeklyChests: number[];
  claimedDailyChests: number[];
  completedTaskIds: string[];
  claimedTaskIds?: string[];
  taskProgress?: FamilyTaskProgress;
  chests?: FamilyChestItem[];
  wonCosmetics?: FamilyWonCosmetic[];
  chatMessages?: FamilyChatMessage[];
  rivals?: FamilyRivalState[];
  allowAutoJoin: boolean;
  acceptApplications?: boolean;
  freeToJoin?: boolean;
  familyTitle?: string;
  minCharmLevel: number;
  crestColorFrom: string;
  crestColorTo: string;
  iconUrl?: string;
  role?: 'Leader' | 'Co-Leader' | 'Elite' | 'Deputy' | 'Admin' | 'Member';
  leaderUid?: string;
  memberRoles?: Record<string, 'Leader' | 'Co-Leader' | 'Elite' | 'Member'>;
  news: FamilyNewsItem[];
}

export interface TeamRecord {
  id: string;
  name: string;
  tag: string;
  slogan: string;
  membersCount: number;
  maxMembers: number;
  accentFrom: string;
  accentTo: string;
  requested: boolean;
  isMine?: boolean;
}

export interface CelebrationSlot {
  id: string;
  kind: 'Propose' | 'Wedding' | 'Bond';
  title: string;
  partnerName: string;
  dateLabel: string;
  createdAt: number;
}

export interface MomentPost {
  id: string;
  authorUid: string;
  authorName: string;
  authorPhoto?: string;
  text: string;
  mediaUrl?: string;
  mood: string;
  likes: number;
  likedByMe: boolean;
  createdAt: number;
}

export interface ProfileExtendedMeta {
  gender: 'Prefer not to say' | 'Male' | 'Female' | 'Other';
  birthday: string;
  region: string;
  signature: string;
  title: string;
  priceTag?: string;
}

export interface PrivacySettings {
  onlineStatus: boolean;
  showStats: boolean;
  showJoinedRoom: boolean;
  incognitoVisit: boolean;
  hideRecentGifts: boolean;
  hideGuardBoard: boolean;
  notifyMessages: boolean;
  notifyVibration: boolean;
}

export interface SocialStoreData {
  family: FamilyState;
  teams: TeamRecord[];
  celebrations: CelebrationSlot[];
  moments: MomentPost[];
  profileMeta: ProfileExtendedMeta;
  privacy: PrivacySettings;
  dailyTaskClaimedIds: string[];
  dailyTaskActiveness: number;
  dailyTaskClaimedChests: number[];
  partnerName: string | null;
  bffName: string | null;
  lastResetDay: string;
}

export function createDefaultSocialStore(displayName?: string): SocialStoreData {
  const today = getTodayDateKey();
  const weekKey = getCurrentWeekKey();
  return {
    family: {
      joined: false,
      familyId: '01',
      name: `${displayName ? `${displayName.split(' ')[0]}'s ` : ''}Lio Pride`,
      tag: 'LIO',
      motto: 'Voices together, loyalty forever.',
      announcement: 'Welcome to our Lio Play Family! Donate daily, complete quests, protect our Barrier & unlock weekly Activeness chests.',
      level: 1,
      activeness: 0,
      weeklyActiveness: 0,
      lastWeekActiveness: 0,
      weekKey,
      weeklyTierTag: 'RISING',
      growthPoints: 0,
      treasuryCoins: 0,
      familyCoins: 0,
      barrier: 10,
      stealingAttempts: 2,
      gachaCards: 1,
      weeklyRank: 1,
      dailyActiveness: 0,
      claimedWeeklyChests: [],
      claimedDailyChests: [],
      completedTaskIds: [],
      claimedTaskIds: [],
      taskProgress: {
        gachaSpins: 0,
        gameGoldWon: 0,
        familyGiftsCount: 0,
        familyGiftsCoins: 0,
        newMemberGift: 0,
        gameRounds: 0,
      },
      chests: [],
      wonCosmetics: [],
      chatMessages: [],
      rivals: undefined,
      allowAutoJoin: true,
      acceptApplications: true,
      freeToJoin: false,
      familyTitle: 'Big Boss',
      minCharmLevel: 1,
      crestColorFrom: '#38BDF8',
      crestColorTo: '#1D4ED8',
      role: 'Leader',
      news: [],
    },
    teams: [],
    celebrations: [],
    moments: [],
    profileMeta: {
      gender: 'Prefer not to say',
      birthday: '',
      region: 'India',
      signature: 'Vibing live on Lio Play',
      title: 'Rising Star',
    },
    privacy: {
      onlineStatus: true,
      showStats: true,
      showJoinedRoom: true,
      incognitoVisit: false,
      hideRecentGifts: false,
      hideGuardBoard: false,
      notifyMessages: true,
      notifyVibration: true,
    },
    dailyTaskClaimedIds: [],
    dailyTaskActiveness: 0,
    dailyTaskClaimedChests: [],
    partnerName: null,
    bffName: null,
    lastResetDay: today,
  };
}

export function loadSocialStore(uid: string, displayName?: string): SocialStoreData {
  const defaults = createDefaultSocialStore(displayName);
  try {
    const raw = window.localStorage.getItem(`lio_play_social_${uid}`);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<SocialStoreData>;
    const today = getTodayDateKey();
    const weekKey = getCurrentWeekKey();
    const prevWeekKey = getPreviousWeekKey();
    const savedWeek = parsed.family?.weekKey;
    const isSameWeek = !savedWeek || savedWeek === weekKey;
    const isPrevWeek = Boolean(savedWeek && savedWeek === prevWeekKey);
    const isNewDay = parsed.lastResetDay !== today;
    const isNewWeek = Boolean(savedWeek && savedWeek !== weekKey);
    const nextLastWeekAct = isSameWeek
      ? (parsed.family?.lastWeekActiveness ?? 0)
      : isPrevWeek
        ? (parsed.family?.weeklyActiveness ?? 0)
        : 0;
    const nextWeeklyTierTag = isSameWeek
      ? (parsed.family?.weeklyTierTag || getWeeklyActivenessTier(nextLastWeekAct).tag)
      : getWeeklyActivenessTier(nextLastWeekAct).tag;

    return {
      family: {
        ...defaults.family,
        ...(parsed.family || {}),
        rivals: Array.isArray(parsed.family?.rivals)
          ? parsed.family!.rivals.filter((r) => r && !String(r.id).startsWith('rival_'))
          : [],
        dailyActiveness: isNewDay ? 0 : (parsed.family?.dailyActiveness ?? 0),
        claimedDailyChests: isNewDay ? [] : (parsed.family?.claimedDailyChests ?? []),
        claimedWeeklyChests: isNewWeek ? [] : (parsed.family?.claimedWeeklyChests ?? []),
        completedTaskIds: isNewDay ? [] : (parsed.family?.completedTaskIds ?? []),
        claimedTaskIds: isNewDay ? [] : (Array.isArray(parsed.family?.claimedTaskIds) ? parsed.family.claimedTaskIds : []),
        taskProgress: {
          ...(defaults.family.taskProgress!),
          ...(parsed.family?.taskProgress || {}),
        },
        chests: Array.isArray(parsed.family?.chests) ? parsed.family.chests : [],
        wonCosmetics: Array.isArray(parsed.family?.wonCosmetics) ? parsed.family.wonCosmetics : [],
        chatMessages: Array.isArray(parsed.family?.chatMessages) ? parsed.family.chatMessages : [],
        familyCoins: parsed.family?.familyCoins ?? 0,
        barrier: parsed.family?.barrier ?? 10,
        stealingAttempts: parsed.family?.stealingAttempts ?? 2,
        gachaCards: parsed.family?.gachaCards ?? 1,
        lastFreeGachaDay: parsed.family?.lastFreeGachaDay,
        weeklyActiveness: isNewWeek
          ? 0
          : (parsed.family?.weeklyActiveness ?? parsed.family?.activeness ?? 0),
        lastWeekActiveness: nextLastWeekAct,
        weekKey,
        weeklyTierTag: nextWeeklyTierTag,
        growthPoints: parsed.family?.growthPoints ?? 0,
        weeklyRank:
          parsed.family?.weeklyRank && parsed.family.weeklyRank !== 342
            ? parsed.family.weeklyRank
            : 1,
        familyId:
          parsed.family?.familyId && !/^O\d+$/.test(parsed.family.familyId)
            ? parsed.family.familyId
            : '01',
        iconUrl: typeof parsed.family?.iconUrl === 'string' ? parsed.family.iconUrl : undefined,
        acceptApplications: parsed.family?.acceptApplications ?? true,
        freeToJoin: parsed.family?.freeToJoin ?? false,
        familyTitle: parsed.family?.familyTitle || 'Big Boss',
      },
      teams: Array.isArray(parsed.teams) ? parsed.teams : [],
      celebrations: Array.isArray(parsed.celebrations) ? parsed.celebrations : [],
      moments: Array.isArray(parsed.moments) ? parsed.moments : [],
      profileMeta: {
        ...defaults.profileMeta,
        ...(parsed.profileMeta || {}),
      },
      privacy: {
        ...defaults.privacy,
        ...(parsed.privacy || {}),
      },
      dailyTaskClaimedIds: isNewDay ? [] : (Array.isArray(parsed.dailyTaskClaimedIds) ? parsed.dailyTaskClaimedIds : []),
      dailyTaskActiveness: isNewDay ? 0 : (parsed.dailyTaskActiveness ?? 0),
      dailyTaskClaimedChests: isNewDay ? [] : (Array.isArray(parsed.dailyTaskClaimedChests) ? parsed.dailyTaskClaimedChests : []),
      partnerName: parsed.partnerName ?? null,
      bffName: parsed.bffName ?? null,
      lastResetDay: today,
    };
  } catch {
    return defaults;
  }
}

export function saveSocialStore(uid: string, data: SocialStoreData): void {
  try {
    window.localStorage.setItem(`lio_play_social_${uid}`, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}

const FAMILY_SEQ_KEY = 'lio_play_family_seq';

export function getNextSequentialFamilyId(): string {
  try {
    let maxExisting = 0;
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (!k || !k.startsWith('lio_play_social_')) continue;
      const raw = window.localStorage.getItem(k);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as Partial<SocialStoreData>;
      if (parsed.family?.joined && parsed.family.familyId) {
        const num = Number(parsed.family.familyId);
        if (Number.isFinite(num) && num > maxExisting) {
          maxExisting = num;
        }
      }
    }
    const storedSeq = Number(window.localStorage.getItem(FAMILY_SEQ_KEY) || '0');
    const nextNum = Math.max(storedSeq, maxExisting) + 1;
    window.localStorage.setItem(FAMILY_SEQ_KEY, String(nextNum));
    return String(nextNum).padStart(2, '0');
  } catch {
    return '01';
  }
}

export interface RankedFamilyItem {
  id: string;
  familyId: string;
  name: string;
  tag: string;
  level: number;
  activeness: number;
  totalActiveness?: number;
  weeklyTierTag?: string;
  iconUrl?: string;
  isMine: boolean;
}

export function getAllRankedFamilies(
  myFamily: FamilyState,
  remoteFamilies?: Array<{
    familyId: string;
    name: string;
    tag: string;
    level: number;
    weeklyActiveness: number;
    activeness: number;
    weekKey?: string;
    weeklyTierTag?: string;
    iconUrl?: string;
  }>,
): RankedFamilyItem[] {
  const byFamilyId = new Map<string, RankedFamilyItem>();
  const currentWeek = getCurrentWeekKey();

  if (Array.isArray(remoteFamilies)) {
    for (const rf of remoteFamilies) {
      const fid = rf.familyId || '01';
      const isFreshWeek = !rf.weekKey || rf.weekKey === currentWeek;
      const score = isFreshWeek ? (rf.weeklyActiveness ?? 0) : 0;
      const prevWeek = getPreviousWeekKey();
      const rolledTag =
        isFreshWeek
          ? (rf.weeklyTierTag || getWeeklyActivenessTier(0).tag)
          : rf.weekKey === prevWeek
            ? getWeeklyActivenessTier(rf.weeklyActiveness ?? 0).tag
            : 'RISING';
      byFamilyId.set(fid, {
        id: `fam_${fid}`,
        familyId: fid,
        name: rf.name,
        tag: rf.tag,
        level: rf.level,
        activeness: score,
        totalActiveness: rf.activeness ?? score,
        weeklyTierTag: rolledTag,
        iconUrl: rf.iconUrl,
        isMine: false,
      });
    }
  }

  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (!k || !k.startsWith('lio_play_social_')) continue;
      const raw = window.localStorage.getItem(k);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as Partial<SocialStoreData>;
      const f = parsed.family;
      if (!f || !f.joined) continue;
      const fid = f.familyId && !/^O\d+$/.test(f.familyId) ? f.familyId : '01';
      const isFreshLocalWeek = !f.weekKey || f.weekKey === currentWeek;
      const score = isFreshLocalWeek ? (f.weeklyActiveness ?? 0) : 0;
      const prev = byFamilyId.get(fid);
      if (!prev || score > prev.activeness) {
        byFamilyId.set(fid, {
          id: `fam_${fid}`,
          familyId: fid,
          name: f.name,
          tag: f.tag,
          level: f.level,
          activeness: score,
          weeklyTierTag: prev?.weeklyTierTag || f.weeklyTierTag || 'RISING',
          iconUrl: f.iconUrl,
          isMine: false,
        });
      }
    }
  } catch {
    // Ignore storage read errors
  }

  if (myFamily.joined) {
    const myFid =
      myFamily.familyId && !/^O\d+$/.test(myFamily.familyId) ? myFamily.familyId : '01';
    const isMyFreshWeek = !myFamily.weekKey || myFamily.weekKey === currentWeek;
    const myScore = isMyFreshWeek ? (myFamily.weeklyActiveness ?? 0) : 0;
    const myActiveTag =
      isMyFreshWeek
        ? (myFamily.weeklyTierTag || getWeeklyActivenessTier(myFamily.lastWeekActiveness ?? 0).tag)
        : myFamily.weekKey === getPreviousWeekKey()
          ? getWeeklyActivenessTier(myFamily.weeklyActiveness ?? 0).tag
          : 'RISING';
    byFamilyId.set(myFid, {
      id: `fam_${myFid}`,
      familyId: myFid,
      name: myFamily.name,
      tag: myFamily.tag,
      level: myFamily.level,
      activeness: myScore,
      weeklyTierTag: myActiveTag,
      iconUrl: myFamily.iconUrl,
      isMine: true,
    });
  }

  return Array.from(byFamilyId.values()).sort((a, b) => {
    if (b.activeness !== a.activeness) return b.activeness - a.activeness;
    return Number(a.familyId) - Number(b.familyId);
  });
}

export function getMyFamilyWeeklyRank(
  myFamily: FamilyState,
  remoteFamilies?: Array<{
    familyId: string;
    name: string;
    tag: string;
    level: number;
    weeklyActiveness: number;
    activeness: number;
    iconUrl?: string;
  }>,
): number {
  if (!myFamily.joined) return 1;
  const list = getAllRankedFamilies(myFamily, remoteFamilies);
  const idx = list.findIndex((f) => f.isMine);
  return idx >= 0 ? idx + 1 : 1;
}
