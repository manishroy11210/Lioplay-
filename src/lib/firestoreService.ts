import type { User } from '@firebase/auth';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type QueryConstraint,
  type Unsubscribe,
} from '@firebase/firestore';
import { getCharmLevel } from './catalog';
import {
  getCurrentWeekKey,
  getPreviousWeekKey,
  getTodayDateKey,
  getWeeklyActivenessTier,
  getYesterdayDateKey,
} from './dateKeys';
import { db, handleFirestoreError, OperationType, resilientOnSnapshot } from './firebase';
import { rollReceiverLuckyGift, type LuckyGiftOutcome } from './giftLuck';
import type { FamilyState } from './socialStore';
import {
  ALL_ADMIN_PERMISSIONS,
  DEFAULT_SUB_ADMIN_PERMISSIONS,
  type AdminMember,
  type AdminPermissions,
  type AppMeta,
  AuctionState,
  type ChatReport,
  GiftDefinition,
  GiftRecord,
  PublicFamily,
  PublicMoment,
  PublicProfile,
  RelationshipTagId,
  RoomAdmin,
  RoomMember,
  RoomCategory,
  RoomCoverKey,
  RoomMode,
  RoomPresence,
  RoomMessage,
  SharedRedPacket,
  SupportTicket,
  TopUpPack,
  UserAccount,
  VoiceRoom,
  WalletTransaction,
  type WorldMessage,
} from '../types';

function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 9);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 72);
}

function tsToMs(val: unknown): number | undefined {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  return undefined;
}

function clampStr(val: string, maxLen: number): string {
  return val.trim().slice(0, maxLen);
}

function buildDailyCharmRollover(
  source: {
    charmDateKey?: string;
    dailyCharmPoints?: number;
    yesterdayCharmPoints?: number;
  },
  charmDelta: number,
): {
  charmDateKey: string;
  dailyCharmPoints: number;
  yesterdayCharmPoints: number;
} {
  const today = getTodayDateKey();
  const yesterday = getYesterdayDateKey();
  const prevDate = source.charmDateKey || '';
  const prevDaily = Math.max(0, Number(source.dailyCharmPoints || 0));
  const prevYest = Math.max(0, Number(source.yesterdayCharmPoints || 0));

  let nextDaily = Math.max(0, charmDelta);
  let nextYest = 0;

  if (prevDate === today) {
    nextDaily = prevDaily + Math.max(0, charmDelta);
    nextYest = prevYest;
  } else if (prevDate === yesterday) {
    nextDaily = Math.max(0, charmDelta);
    nextYest = prevDaily;
  }

  return {
    charmDateKey: today,
    dailyCharmPoints: Math.min(100000000, nextDaily),
    yesterdayCharmPoints: Math.min(100000000, nextYest),
  };
}

function mapUserDoc(data: Record<string, unknown>): UserAccount {
  return {
    uid: String(data.uid || ''),
    email: typeof data.email === 'string' ? data.email : undefined,
    displayName: String(data.displayName || 'Guest'),
    photoURL: typeof data.photoURL === 'string' ? data.photoURL : undefined,
    coins: Number(data.coins || 0),
    charmPoints: Number(data.charmPoints || 0),
    charmLevel: Number(data.charmLevel || 1),
    totalTopUpCoins: Number(data.totalTopUpCoins || 0),
    giftsSentCount: Number(data.giftsSentCount || 0),
    giftsReceivedCount: Number(data.giftsReceivedCount || 0),
    banned: Boolean(data.banned),
    lastDailyClaimAt: tsToMs(data.lastDailyClaimAt),
    lastFreeSpinAt: tsToMs(data.lastFreeSpinAt),
    lastLuckyGiftId: typeof data.lastLuckyGiftId === 'string' ? data.lastLuckyGiftId : undefined,
    charmDateKey: typeof data.charmDateKey === 'string' ? data.charmDateKey : undefined,
    dailyCharmPoints: typeof data.dailyCharmPoints === 'number' ? data.dailyCharmPoints : 0,
    yesterdayCharmPoints:
      typeof data.yesterdayCharmPoints === 'number' ? data.yesterdayCharmPoints : 0,
    createdAt: tsToMs(data.createdAt),
    updatedAt: tsToMs(data.updatedAt),
  };
}

function mapGiftRecord(dId: string, data: Record<string, unknown>): GiftRecord {
  return {
    giftId: String(data.giftId || dId),
    senderUid: String(data.senderUid || ''),
    senderName: String(data.senderName || ''),
    recipientUid: String(data.recipientUid || ''),
    recipientName: String(data.recipientName || ''),
    roomId: String(data.roomId || ''),
    giftTypeId: String(data.giftTypeId || ''),
    giftName: String(data.giftName || ''),
    quantity: Number(data.quantity || 1),
    coinCost: Number(data.coinCost || 0),
    charmAwarded: Number(data.charmAwarded || 0),
    receiverLuckPct: typeof data.receiverLuckPct === 'number' ? data.receiverLuckPct : undefined,
    receiverRewardCoins:
      typeof data.receiverRewardCoins === 'number' ? data.receiverRewardCoins : undefined,
    rewardClaimed: typeof data.rewardClaimed === 'boolean' ? data.rewardClaimed : undefined,
    claimedAt: tsToMs(data.claimedAt),
    createdAt: tsToMs(data.createdAt) || Date.now(),
  };
}

function mapPublicProfile(data: Record<string, unknown>): PublicProfile {
  return {
    uid: String(data.uid || ''),
    displayName: String(data.displayName || 'Member'),
    photoURL: typeof data.photoURL === 'string' ? data.photoURL : undefined,
    bio: String(data.bio || ''),
    charmPoints: Number(data.charmPoints || 0),
    charmLevel: Number(data.charmLevel || 1),
    giftsSentCount: Number(data.giftsSentCount || 0),
    giftsReceivedCount: Number(data.giftsReceivedCount || 0),
    charmDateKey: typeof data.charmDateKey === 'string' ? data.charmDateKey : undefined,
    dailyCharmPoints: typeof data.dailyCharmPoints === 'number' ? data.dailyCharmPoints : 0,
    yesterdayCharmPoints:
      typeof data.yesterdayCharmPoints === 'number' ? data.yesterdayCharmPoints : 0,
    familyId: typeof data.familyId === 'string' ? data.familyId : undefined,
    familyTag: typeof data.familyTag === 'string' ? data.familyTag : undefined,
    familyName: typeof data.familyName === 'string' ? data.familyName : undefined,
    familyLevel: typeof data.familyLevel === 'number' ? data.familyLevel : undefined,
    familyWeeklyTag: typeof data.familyWeeklyTag === 'string' ? data.familyWeeklyTag : undefined,
    familyRole: typeof data.familyRole === 'string' ? data.familyRole : undefined,
    vipActive:
      data.vipActive === true ||
      data.vipActive === 'true' ||
      (data.vipActive === undefined &&
        Number.isFinite(Number(data.vipLevel)) &&
        Number(data.vipLevel) >= 1),
    vipLevel: (() => {
      const parsed = Number(data.vipLevel);
      return Number.isFinite(parsed) && parsed >= 0
        ? Math.min(12, Math.floor(parsed))
        : undefined;
    })(),
    vipExpiresAt: (() => {
      const raw = data.vipExpiresAt;
      if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) return raw;
      if (typeof raw === 'string') {
        const n = Number(raw);
        if (Number.isFinite(n) && n > 0) return n;
        const t = Date.parse(raw);
        if (Number.isFinite(t) && t > 0) return t;
      }
      if (raw && typeof raw === 'object' && 'toMillis' in raw && typeof (raw as { toMillis?: unknown }).toMillis === 'function') {
        const ms = (raw as { toMillis: () => number }).toMillis();
        if (Number.isFinite(ms) && ms > 0) return ms;
      }
      return null;
    })(),
    vipGrowth: typeof data.vipGrowth === 'number' ? Math.max(0, data.vipGrowth) : 0,
    vipGrowthDateKey: typeof data.vipGrowthDateKey === 'string' ? data.vipGrowthDateKey : undefined,
    dailyVipGrowth: typeof data.dailyVipGrowth === 'number' ? Math.max(0, data.dailyVipGrowth) : 0,
    yesterdayVipGrowth:
      typeof data.yesterdayVipGrowth === 'number' ? Math.max(0, data.yesterdayVipGrowth) : 0,
    gender: typeof data.gender === 'string' ? data.gender : undefined,
    region: typeof data.region === 'string' ? data.region : undefined,
    partnerName: typeof data.partnerName === 'string' ? data.partnerName : undefined,
    bffName: typeof data.bffName === 'string' ? data.bffName : undefined,
    bffSummary: typeof data.bffSummary === 'string' ? data.bffSummary : undefined,
    momentsCount: typeof data.momentsCount === 'number' ? data.momentsCount : undefined,
    momentsSummary: typeof data.momentsSummary === 'string' ? data.momentsSummary : undefined,
    giftWallSummary: typeof data.giftWallSummary === 'string' ? data.giftWallSummary : undefined,
    guardsSummary: typeof data.guardsSummary === 'string' ? data.guardsSummary : undefined,
    celebrityDates: Array.isArray(data.celebrityDates)
      ? (data.celebrityDates.filter((x) => typeof x === 'string') as string[])
      : undefined,
    vipCelebrityDates: Array.isArray(data.vipCelebrityDates)
      ? (data.vipCelebrityDates.filter((x) => typeof x === 'string') as string[])
      : undefined,
    profileBgUrl: typeof data.profileBgUrl === 'string' ? data.profileBgUrl : undefined,
    equippedFrameId: typeof data.equippedFrameId === 'string' ? data.equippedFrameId : undefined,
    equippedRingId: typeof data.equippedRingId === 'string' ? data.equippedRingId : undefined,
    equippedEffectId: typeof data.equippedEffectId === 'string' ? data.equippedEffectId : undefined,
    equippedChatBubbleId:
      typeof data.equippedChatBubbleId === 'string' ? data.equippedChatBubbleId : undefined,
    equippedRoomBubbleId:
      typeof data.equippedRoomBubbleId === 'string' ? data.equippedRoomBubbleId : undefined,
    equippedMomentsCardId:
      typeof data.equippedMomentsCardId === 'string' ? data.equippedMomentsCardId : undefined,
    equippedTitleId: typeof data.equippedTitleId === 'string' ? data.equippedTitleId : undefined,
    profileTitle: typeof data.profileTitle === 'string' ? data.profileTitle : undefined,
    birthday: typeof data.birthday === 'string' ? data.birthday : undefined,
    priceTag: typeof data.priceTag === 'string' ? data.priceTag : undefined,
    banned: Boolean(data.banned),
    updatedAt: tsToMs(data.updatedAt),
  };
}

function parseFirestoreAuctionState(raw: unknown): AuctionState | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const r = raw as Record<string, unknown>;
  const tagRaw = typeof r.relationshipTagId === 'string' ? r.relationshipTagId : '';
  const validTag: RelationshipTagId | null =
    tagRaw === 'bro' ||
    tagRaw === 'siblings' ||
    tagRaw === 'confidant' ||
    tagRaw === 'bestie' ||
    tagRaw === 'guardian'
      ? tagRaw
      : null;
  return {
    subMode: r.subMode === 'relationship' ? 'relationship' : 'bidding',
    active: Boolean(r.active),
    relationshipTagId: validTag,
    subjectUid: typeof r.subjectUid === 'string' && r.subjectUid ? r.subjectUid : null,
    subjectName: typeof r.subjectName === 'string' && r.subjectName ? r.subjectName : null,
    subjectPhoto: typeof r.subjectPhoto === 'string' && r.subjectPhoto ? r.subjectPhoto : null,
    partnerBUid: typeof r.partnerBUid === 'string' && r.partnerBUid ? r.partnerBUid : null,
    partnerBName: typeof r.partnerBName === 'string' && r.partnerBName ? r.partnerBName : null,
    partnerBPhoto: typeof r.partnerBPhoto === 'string' && r.partnerBPhoto ? r.partnerBPhoto : null,
    relationshipExp: typeof r.relationshipExp === 'number' ? r.relationshipExp : 0,
    itemName: typeof r.itemName === 'string' && r.itemName ? r.itemName : 'BFF Relationship Tag',
    startingBid: typeof r.startingBid === 'number' ? r.startingBid : 0,
    currentBid: typeof r.currentBid === 'number' ? r.currentBid : 0,
    highestBidderUid:
      typeof r.highestBidderUid === 'string' && r.highestBidderUid ? r.highestBidderUid : undefined,
    highestBidderName:
      typeof r.highestBidderName === 'string' && r.highestBidderName ? r.highestBidderName : undefined,
    highestBidderPhoto:
      typeof r.highestBidderPhoto === 'string' && r.highestBidderPhoto
        ? r.highestBidderPhoto
        : undefined,
    startedBy: typeof r.startedBy === 'string' && r.startedBy ? r.startedBy : undefined,
    endedAt: typeof r.endedAt === 'number' ? r.endedAt : undefined,
  };
}

function mapRoom(data: Record<string, unknown>): VoiceRoom {
  const modeRaw = data.roomMode;
  const roomMode: RoomMode | undefined =
    modeRaw === 'auction' || modeRaw === 'video' || modeRaw === 'game' || modeRaw === 'normal'
      ? modeRaw
      : undefined;
  return {
    roomId: String(data.roomId || ''),
    title: String(data.title || 'Untitled Room'),
    category: (data.category as RoomCategory) || 'Chai & Chat',
    description: String(data.description || ''),
    coverKey: (data.coverKey as RoomCoverKey) || 'lounge',
    hostUid: String(data.hostUid || ''),
    hostName: String(data.hostName || 'Host'),
    hostPhoto: typeof data.hostPhoto === 'string' ? data.hostPhoto : undefined,
    charmTotal: Number(data.charmTotal || 0),
    seatCount: Number(data.seatCount || 10),
    status: data.status === 'closed' ? 'closed' : 'active',
    isOwnerPinned: Boolean(data.isOwnerPinned),
    ownerOnline: Boolean(data.ownerOnline),
    lastLiveAt: data.lastLiveAt ? tsToMs(data.lastLiveAt) : undefined,
    roomMode,
    youtubeVideoId: typeof data.youtubeVideoId === 'string' ? data.youtubeVideoId : undefined,
    sideSeatEnabled: typeof data.sideSeatEnabled === 'boolean' ? data.sideSeatEnabled : undefined,
    auctionState: parseFirestoreAuctionState(data.auctionState),
    liveStateAt: typeof data.liveStateAt === 'number' ? data.liveStateAt : undefined,
    roomCoverPhoto: typeof data.roomCoverPhoto === 'string' ? data.roomCoverPhoto : undefined,
    roomTag: typeof data.roomTag === 'string' ? data.roomTag : undefined,
    roomAnnouncement: typeof data.roomAnnouncement === 'string' ? data.roomAnnouncement : undefined,
    chatOff: typeof data.chatOff === 'boolean' ? data.chatOff : undefined,
    emoteOff: typeof data.emoteOff === 'boolean' ? data.emoteOff : undefined,
    banPhotoChat: typeof data.banPhotoChat === 'boolean' ? data.banPhotoChat : undefined,
    createdAt: tsToMs(data.createdAt),
    updatedAt: tsToMs(data.updatedAt),
  };
}

export async function ensureUserAccount(user: User): Promise<UserAccount> {
  const userRef = doc(db, 'users', user.uid);
  const publicRef = doc(db, 'publicProfiles', user.uid);

  const attempt = async (): Promise<UserAccount> => {
    const [snap, pubSnap] = await Promise.all([getDoc(userRef), getDoc(publicRef)]);

    if (snap.exists() && pubSnap.exists()) {
      return mapUserDoc(snap.data() as Record<string, unknown>);
    }

    const phoneSuffix = user.phoneNumber ? user.phoneNumber.replace(/\D/g, '').slice(-4) : '';
    const displayName = clampStr(
      user.displayName ||
        user.email?.split('@')[0] ||
        (phoneSuffix ? `Player ${phoneSuffix}` : 'Lio Play Guest'),
      50,
    );
    const safePhoto = user.photoURL ? clampStr(user.photoURL, 400) : undefined;
    const safeEmail = user.email ? clampStr(user.email, 160) : undefined;

    const batch = writeBatch(db);
    if (!snap.exists()) {
      const accountPayload: Record<string, unknown> = {
        uid: user.uid,
        displayName,
        coins: 500,
        charmPoints: 0,
        charmLevel: 1,
        totalTopUpCoins: 0,
        giftsSentCount: 0,
        giftsReceivedCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (safeEmail) accountPayload.email = safeEmail;
      if (safePhoto) accountPayload.photoURL = safePhoto;
      batch.set(userRef, accountPayload);
    }

    if (!pubSnap.exists()) {
      const existingUserPhoto =
        snap.exists() && typeof snap.data()?.photoURL === 'string'
          ? clampStr(String(snap.data()?.photoURL), 60000)
          : undefined;
      const publicPayload: Record<string, unknown> = {
        uid: user.uid,
        displayName,
        bio: 'Hanging out on Lio Play',
        charmPoints: 0,
        charmLevel: 1,
        giftsSentCount: 0,
        giftsReceivedCount: 0,
        updatedAt: serverTimestamp(),
      };
      if (existingUserPhoto !== undefined) {
        publicPayload.photoURL = existingUserPhoto;
      } else if (safePhoto) {
        publicPayload.photoURL = safePhoto;
      }
      batch.set(publicRef, publicPayload);
    }

    await batch.commit();

    if (snap.exists()) {
      return mapUserDoc(snap.data() as Record<string, unknown>);
    }
    return {
      uid: user.uid,
      email: safeEmail,
      displayName,
      photoURL: safePhoto,
      coins: 500,
      charmPoints: 0,
      charmLevel: 1,
      totalTopUpCoins: 0,
      giftsSentCount: 0,
      giftsReceivedCount: 0,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
  };

  try {
    return await attempt();
  } catch {
    try {
      await user.getIdToken(true);
      return await attempt();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
    }
  }
}

export async function fetchUserAccount(uid: string): Promise<UserAccount | null> {
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    return mapUserDoc(snap.data() as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}`);
  }
}

export async function updateUserProfileInfo(
  uid: string,
  displayName: string,
  bio: string,
  photoURL?: string,
): Promise<void> {
  const safeName = clampStr(displayName, 50);
  const safeBio = clampStr(bio, 140);
  if (!safeName) return;
  try {
    const batch = writeBatch(db);
    const userUpdates: Record<string, unknown> = {
      displayName: safeName,
      updatedAt: serverTimestamp(),
    };
    const pubUpdates: Record<string, unknown> = {
      displayName: safeName,
      bio: safeBio,
      updatedAt: serverTimestamp(),
    };
    if (photoURL !== undefined) {
      const safePhoto = photoURL === '' ? '' : clampStr(photoURL, 60000);
      userUpdates.photoURL = safePhoto;
      pubUpdates.photoURL = safePhoto;
    }
    batch.update(doc(db, 'users', uid), userUpdates);
    batch.update(doc(db, 'publicProfiles', uid), pubUpdates);
    await batch.commit();
    // Propagate updated hostName / hostPhoto to any active rooms owned by this user
    try {
      const roomSnap = await getDocs(
        query(
          collection(db, 'rooms'),
          where('hostUid', '==', uid),
          where('status', '==', 'active'),
          limit(3),
        ),
      );
      if (!roomSnap.empty) {
        const roomBatch = writeBatch(db);
        for (const rDoc of roomSnap.docs) {
          const rUpdates: Record<string, unknown> = {
            hostName: safeName,
            updatedAt: serverTimestamp(),
          };
          if (photoURL !== undefined) {
            if (photoURL === '') {
              rUpdates.hostPhoto = '';
            } else if (!photoURL.startsWith('data:') && photoURL.length <= 400) {
              rUpdates.hostPhoto = clampStr(photoURL, 400);
            }
          }
          roomBatch.update(rDoc.ref, rUpdates);
        }
        await roomBatch.commit();
      }
    } catch {
      // Non-blocking room host metadata propagation
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `publicProfiles/${uid}`);
  }
}

export async function fetchActiveRooms(): Promise<VoiceRoom[]> {
  try {
    const q = query(collection(db, 'rooms'), where('status', '==', 'active'), limit(30));
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => mapRoom(d.data() as Record<string, unknown>));
    return list.sort((a, b) => (b.charmTotal || 0) - (a.charmTotal || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'rooms');
  }
}

export const ROOM_CREATION_COST = 2000;

export async function fetchVoiceRoomById(roomId: string): Promise<VoiceRoom | null> {
  const safeId = roomId.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
  if (!safeId) return null;
  try {
    const snap = await getDoc(doc(db, 'rooms', safeId));
    if (!snap.exists()) return null;
    const room = mapRoom(snap.data() as Record<string, unknown>);
    return room.status === 'active' ? room : null;
  } catch {
    return null;
  }
}

export async function pinOwnerRooms(ownerUid: string, rooms: VoiceRoom[]): Promise<string[]> {
  const unpinned = rooms.filter((r) => r.hostUid === ownerUid && r.status === 'active' && !r.isOwnerPinned);
  if (unpinned.length === 0) return [];
  try {
    const batch = writeBatch(db);
    for (const r of unpinned) {
      batch.update(doc(db, 'rooms', r.roomId), {
        isOwnerPinned: true,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return unpinned.map((r) => r.roomId);
  } catch {
    return [];
  }
}

export async function fetchOwnedActiveRoomByHost(hostUid: string): Promise<VoiceRoom | null> {
  if (!hostUid) return null;
  try {
    const q = query(
      collection(db, 'rooms'),
      where('hostUid', '==', hostUid),
      where('status', '==', 'active'),
      limit(1),
    );
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const d = snap.docs[0];
    return mapRoom(d.data() as Record<string, unknown>);
  } catch {
    return null;
  }
}

export async function createVoiceRoom(
  host: UserAccount,
  input: {
    title: string;
    category: RoomCategory;
    description: string;
    coverKey: RoomCoverKey;
  },
  options?: {
    chargeCoins?: boolean;
    isSuperAdmin?: boolean;
  },
): Promise<{
  room: VoiceRoom;
  newCoins: number;
  tx: WalletTransaction | null;
}> {
  const existingOwned = await fetchOwnedActiveRoomByHost(host.uid);
  if (existingOwned) {
    throw new Error(
      `Aap sirf 1 hi room create kar sakte hain. Aapka room "${existingOwned.title}" pehle se bana hua hai.`,
    );
  }

  const shouldCharge = options?.chargeCoins !== false;
  const hostRef = doc(db, 'users', host.uid);
  const hostSnap = await getDoc(hostRef);
  const liveCoins = hostSnap.exists()
    ? Number((hostSnap.data() as Record<string, unknown>).coins ?? host.coins)
    : host.coins;

  if (shouldCharge && liveCoins < ROOM_CREATION_COST) {
    throw new Error(
      `Room banane ke liye ${ROOM_CREATION_COST.toLocaleString()} Lio Coin chahiye (aapke paas ${liveCoins.toLocaleString()} hai).`,
    );
  }

  const roomId = makeSafeId('room');
  const title = clampStr(input.title, 60);
  const description = clampStr(input.description || 'Pull up a mic seat, chat live, and send gifts.', 180);
  const isOwnerPinned = Boolean(options?.isSuperAdmin);
  const payload: Record<string, unknown> = {
    roomId,
    title,
    category: input.category,
    description,
    coverKey: input.coverKey,
    hostUid: host.uid,
    hostName: clampStr(host.displayName, 50),
    charmTotal: 0,
    seatCount: 10,
    status: 'active',
    ...(isOwnerPinned ? { isOwnerPinned: true } : {}),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (host.photoURL && !host.photoURL.startsWith('data:') && host.photoURL.length <= 400) {
    payload.hostPhoto = clampStr(host.photoURL, 400);
  }

  const newCoins = shouldCharge ? liveCoins - ROOM_CREATION_COST : liveCoins;
  const txId = shouldCharge ? makeSafeId('tx') : '';
  const txTitle = clampStr(`Created Room: ${title}`, 80);

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'rooms', roomId), payload);
    if (shouldCharge) {
      batch.update(hostRef, {
        coins: newCoins,
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'users', host.uid, 'transactions', txId), {
        txId,
        uid: host.uid,
        type: 'game_bet',
        title: txTitle,
        coinDelta: -ROOM_CREATION_COST,
        charmDelta: 0,
        createdAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return {
      room: {
        roomId,
        title,
        category: input.category,
        description,
        coverKey: input.coverKey,
        hostUid: host.uid,
        hostName: host.displayName,
        hostPhoto: host.photoURL,
        charmTotal: 0,
        seatCount: 10,
        status: 'active',
        isOwnerPinned,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
      newCoins,
      tx: shouldCharge
        ? {
            txId,
            uid: host.uid,
            type: 'game_bet',
            title: txTitle,
            coinDelta: -ROOM_CREATION_COST,
            charmDelta: 0,
            createdAt: Date.now(),
          }
        : null,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `rooms/${roomId}`);
  }
}

export async function seedStarterRoomsForUser(host: UserAccount): Promise<VoiceRoom[]> {
  const existingOwned = await fetchOwnedActiveRoomByHost(host.uid);
  if (existingOwned) {
    throw new Error(
      `Aap sirf 1 hi room create kar sakte hain. Aapka room "${existingOwned.title}" pehle se bana hua hai.`,
    );
  }

  const starters: Array<{
    title: string;
    category: RoomCategory;
    description: string;
    coverKey: RoomCoverKey;
  }> = [
    {
      title: 'Midnight Acoustic Session',
      category: 'Music',
      description: 'Soft unplugged melodies, open mic singing, and evening gift spotlights.',
      coverKey: 'music',
    },
  ];

  try {
    const batch = writeBatch(db);
    const created: VoiceRoom[] = [];
    for (const item of starters) {
      const roomId = makeSafeId('room');
      const payload: Record<string, unknown> = {
        roomId,
        title: item.title,
        category: item.category,
        description: item.description,
        coverKey: item.coverKey,
        hostUid: host.uid,
        hostName: clampStr(host.displayName, 50),
        charmTotal: 0,
        seatCount: 10,
        status: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (host.photoURL && !host.photoURL.startsWith('data:') && host.photoURL.length <= 400) {
        payload.hostPhoto = clampStr(host.photoURL, 400);
      }
      batch.set(doc(db, 'rooms', roomId), payload);
      created.push({
        roomId,
        title: item.title,
        category: item.category,
        description: item.description,
        coverKey: item.coverKey,
        hostUid: host.uid,
        hostName: host.displayName,
        hostPhoto: host.photoURL,
        charmTotal: 0,
        seatCount: 10,
        status: 'active',
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
    }
    await batch.commit();
    return created;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'rooms');
  }
}

function mapRoomMessageDoc(d: {
  id: string;
  data: (options?: { serverTimestamps?: 'estimate' | 'previous' | 'none' }) => Record<string, unknown>;
  metadata?: { hasPendingWrites?: boolean };
}): RoomMessage {
  const data = d.data({ serverTimestamps: 'estimate' });
  return {
    id: String(data.messageId || d.id),
    senderUid: String(data.senderUid || ''),
    senderName: String(data.senderName || 'Guest'),
    senderFamilyTag:
      typeof data.senderFamilyTag === 'string' ? data.senderFamilyTag : undefined,
    senderFamilyLevel:
      typeof data.senderFamilyLevel === 'number' ? data.senderFamilyLevel : undefined,
    senderWeeklyTag:
      typeof data.senderWeeklyTag === 'string' ? data.senderWeeklyTag : undefined,
    senderVipLevel:
      typeof data.senderVipLevel === 'number' ? data.senderVipLevel : undefined,
    text: String(data.text || ''),
    kind: (data.kind as RoomMessage['kind']) || 'chat',
    createdAt: tsToMs(data.createdAt) || Date.now(),
    pending: Boolean(d.metadata?.hasPendingWrites),
  };
}

export function createRoomMessageId(): string {
  return makeSafeId('msg');
}

export async function fetchRoomMessages(roomId: string): Promise<RoomMessage[]> {
  try {
    const q = query(
      collection(db, 'rooms', roomId, 'messages'),
      orderBy('createdAt', 'desc'),
      limit(60),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map(mapRoomMessageDoc)
      .sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `rooms/${roomId}/messages`);
  }
}

export function subscribeToRoomMessages(
  roomId: string,
  onMessages: (messages: RoomMessage[]) => void,
): Unsubscribe {
  const safeRoomId = roomId.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
  if (!safeRoomId) return () => {};
  const q = query(
    collection(db, 'rooms', safeRoomId, 'messages'),
    orderBy('createdAt', 'desc'),
    limit(80),
  );
  return resilientOnSnapshot('Room chat', (markHealthy, onErr) =>
    onSnapshot(
      q,
      (snap) => {
        markHealthy();
        const list = snap.docs
          .map(mapRoomMessageDoc)
          .sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id));
        onMessages(list);
      },
      onErr,
    ),
  );
}

export async function deleteAllRoomMessages(roomId: string): Promise<number> {
  const safeRoomId = roomId.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
  if (!safeRoomId) return 0;
  let totalDeleted = 0;
  try {
    const colRef = collection(db, 'rooms', safeRoomId, 'messages');
    for (let pass = 0; pass < 5; pass++) {
      const snap = await getDocs(query(colRef, limit(400)));
      if (snap.empty) break;
      const batch = writeBatch(db);
      for (const msgDoc of snap.docs) {
        batch.delete(msgDoc.ref);
      }
      await batch.commit();
      totalDeleted += snap.size;
      if (snap.size < 400) break;
    }
  } catch (error) {
    console.warn('Could not clear room messages:', error instanceof Error ? error.message : error);
  }
  return totalDeleted;
}

export async function postRoomMessage(
  roomId: string,
  user: UserAccount,
  text: string,
  kind: RoomMessage['kind'] = 'chat',
  familyBadge?: { tag?: string; level?: number; weeklyTag?: string; vipLevel?: number },
  customMessageId?: string,
): Promise<RoomMessage> {
  const safeRoomId = roomId.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
  if (!safeRoomId) throw new Error('Invalid room ID.');
  const cleanCustom = customMessageId
    ? customMessageId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 72)
    : '';
  const messageId = cleanCustom || makeSafeId('msg');
  const safeText = clampStr(text, 240);
  if (!safeText) throw new Error('Message cannot be empty.');
  const safeSenderName = clampStr(user.displayName, 50) || 'Guest';
  const msgPayload: Record<string, unknown> = {
    messageId,
    roomId: safeRoomId,
    senderUid: user.uid,
    senderName: safeSenderName,
    text: safeText,
    kind,
    createdAt: serverTimestamp(),
  };
  const safeTag = familyBadge?.tag ? clampStr(familyBadge.tag, 10) : '';
  const safeWeekly = familyBadge?.weeklyTag ? clampStr(familyBadge.weeklyTag, 16) : '';
  if (safeTag) msgPayload.senderFamilyTag = safeTag;
  if (typeof familyBadge?.level === 'number' && familyBadge.level >= 1) {
    msgPayload.senderFamilyLevel = Math.min(12, Math.floor(familyBadge.level));
  }
  if (safeWeekly) msgPayload.senderWeeklyTag = safeWeekly;
  const safeVip =
    typeof familyBadge?.vipLevel === 'number' && familyBadge.vipLevel >= 1
      ? Math.min(12, Math.floor(familyBadge.vipLevel))
      : undefined;
  if (safeVip) msgPayload.senderVipLevel = safeVip;

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'rooms', safeRoomId, 'messages', messageId), msgPayload);
    await batch.commit();
    return {
      id: messageId,
      senderUid: user.uid,
      senderName: safeSenderName,
      senderFamilyTag: safeTag || undefined,
      senderFamilyLevel:
        typeof msgPayload.senderFamilyLevel === 'number'
          ? (msgPayload.senderFamilyLevel as number)
          : undefined,
      senderWeeklyTag: safeWeekly || undefined,
      senderVipLevel: safeVip,
      text: safeText,
      kind,
      createdAt: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `rooms/${roomId}/messages/${messageId}`);
  }
}

export async function fetchRoomAdmins(roomId: string): Promise<RoomAdmin[]> {
  try {
    const q = query(
      collection(db, 'rooms', roomId, 'roomAdmins'),
      where('roomId', '==', roomId),
      limit(25),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        uid: String(data.uid || d.id),
        roomId: String(data.roomId || roomId),
        displayName: String(data.displayName || 'Admin'),
        photoURL: typeof data.photoURL === 'string' ? data.photoURL : undefined,
        grantedByUid: String(data.grantedByUid || ''),
        createdAt: tsToMs(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `rooms/${roomId}/roomAdmins`);
  }
}

export function subscribeToRoomMembers(
  roomId: string,
  onData: (members: RoomMember[]) => void,
): Unsubscribe {
  const safeRoomId = roomId.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
  if (!safeRoomId) return () => {};
  const q = query(
    collection(db, 'rooms', safeRoomId, 'members'),
    where('roomId', '==', safeRoomId),
    limit(150),
  );
  return resilientOnSnapshot('Room members', (markHealthy, onErr) =>
    onSnapshot(
      q,
      (snap) => {
        markHealthy();
        const today = getTodayDateKey();
        const list: RoomMember[] = snap.docs.map((d) => {
          const data = d.data() as Record<string, unknown>;
          const memberPoints = Math.max(0, Number(data.memberPoints || 0));
          const memberLevel = Math.max(
            1,
            Math.min(20, Number(data.memberLevel || 1 + Math.floor(memberPoints / 500))),
          );
          const sameDay = String(data.pointsDateKey || '') === today;
          return {
            uid: String(data.uid || d.id),
            roomId: String(data.roomId || safeRoomId),
            displayName: String(data.displayName || 'Member'),
            photoURL: typeof data.photoURL === 'string' ? data.photoURL : undefined,
            memberPoints,
            memberLevel,
            watchPoints: sameDay ? Math.max(0, Number(data.watchPoints || 0)) : 0,
            chatPoints: sameDay ? Math.max(0, Number(data.chatPoints || 0)) : 0,
            giftPoints: sameDay ? Math.max(0, Number(data.giftPoints || 0)) : 0,
            pointsDateKey: typeof data.pointsDateKey === 'string' ? data.pointsDateKey : today,
            joinedAt: tsToMs(data.joinedAt),
          };
        });
        list.sort((a, b) => (b.memberPoints || 0) - (a.memberPoints || 0) || (b.joinedAt || 0) - (a.joinedAt || 0));
        onData(list);
      },
      onErr,
    ),
  );
}

export async function joinRoomAsMember(params: {
  roomId: string;
  user: { uid: string; displayName: string; photoURL?: string };
}): Promise<RoomMember> {
  const safeRoomId = params.roomId.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
  const safeUid = params.user.uid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  const safeName = clampStr(params.user.displayName || 'Member', 50) || 'Member';
  const today = getTodayDateKey();
  const payload: Record<string, unknown> = {
    uid: safeUid,
    roomId: safeRoomId,
    displayName: safeName,
    memberPoints: 0,
    memberLevel: 1,
    watchPoints: 0,
    chatPoints: 0,
    giftPoints: 0,
    pointsDateKey: today,
    joinedAt: serverTimestamp(),
  };
  if (params.user.photoURL && !params.user.photoURL.startsWith('data:') && params.user.photoURL.length <= 400) {
    payload.photoURL = clampStr(params.user.photoURL, 400);
  }
  try {
    const memberRef = doc(db, 'rooms', safeRoomId, 'members', safeUid);
    const existing = await getDoc(memberRef).catch(() => null);
    if (existing && existing.exists()) {
      const prev = existing.data() as Record<string, unknown>;
      const prevPts = Math.max(0, Number(prev.memberPoints || 0));
      const prevLvl = Math.max(1, Math.min(20, Number(prev.memberLevel || 1 + Math.floor(prevPts / 500))));
      return {
        uid: safeUid,
        roomId: safeRoomId,
        displayName: safeName,
        photoURL: typeof payload.photoURL === 'string' ? payload.photoURL : undefined,
        memberPoints: prevPts,
        memberLevel: prevLvl,
        watchPoints: String(prev.pointsDateKey || '') === today ? Number(prev.watchPoints || 0) : 0,
        chatPoints: String(prev.pointsDateKey || '') === today ? Number(prev.chatPoints || 0) : 0,
        giftPoints: String(prev.pointsDateKey || '') === today ? Number(prev.giftPoints || 0) : 0,
        pointsDateKey: today,
        joinedAt: tsToMs(prev.joinedAt) || Date.now(),
      };
    }
    await setDoc(memberRef, payload);
    return {
      uid: safeUid,
      roomId: safeRoomId,
      displayName: safeName,
      photoURL: typeof payload.photoURL === 'string' ? payload.photoURL : undefined,
      memberPoints: 0,
      memberLevel: 1,
      watchPoints: 0,
      chatPoints: 0,
      giftPoints: 0,
      pointsDateKey: today,
      joinedAt: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `rooms/${safeRoomId}/members/${safeUid}`);
  }
}

export async function addRoomMemberPoints(params: {
  roomId: string;
  uid: string;
  displayName: string;
  photoURL?: string;
  taskType: 'watch' | 'chat' | 'gift';
  pointsDelta: number;
  allowCreateForHost?: boolean;
}): Promise<RoomMember | null> {
  const safeRoomId = params.roomId.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
  const safeUid = params.uid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  const delta = Math.max(0, Math.floor(params.pointsDelta));
  if (!safeRoomId || !safeUid || delta <= 0) return null;

  const today = getTodayDateKey();
  const memberRef = doc(db, 'rooms', safeRoomId, 'members', safeUid);
  try {
    const snap = await getDoc(memberRef);
    if (!snap.exists() && !params.allowCreateForHost) {
      return null;
    }
    const data = snap.exists() ? (snap.data() as Record<string, unknown>) : {};
    const sameDay = String(data.pointsDateKey || '') === today;
    const curPoints = Math.max(0, Number(data.memberPoints || 0));
    let nextWatch = sameDay ? Math.max(0, Number(data.watchPoints || 0)) : 0;
    let nextChat = sameDay ? Math.max(0, Number(data.chatPoints || 0)) : 0;
    let nextGift = sameDay ? Math.max(0, Number(data.giftPoints || 0)) : 0;

    let applied = 0;
    if (params.taskType === 'watch') {
      applied = Math.min(delta, Math.max(0, 120 - nextWatch));
      nextWatch += applied;
    } else if (params.taskType === 'chat') {
      applied = Math.min(delta, Math.max(0, 60 - nextChat));
      nextChat += applied;
    } else {
      applied = Math.min(delta, Math.max(0, 500 - nextGift));
      nextGift += applied;
    }

    if (applied <= 0 && snap.exists()) return null;

    const nextPoints = Math.min(10000000, curPoints + applied);
    const nextLevel = Math.max(1, Math.min(20, 1 + Math.floor(nextPoints / 500)));
    const safeName = clampStr(params.displayName || String(data.displayName || 'Member'), 50) || 'Member';
    const nextPayload: Record<string, unknown> = {
      uid: safeUid,
      roomId: safeRoomId,
      displayName: safeName,
      memberPoints: nextPoints,
      memberLevel: nextLevel,
      watchPoints: nextWatch,
      chatPoints: nextChat,
      giftPoints: nextGift,
      pointsDateKey: today,
      joinedAt: snap.exists() && data.joinedAt ? data.joinedAt : serverTimestamp(),
    };
    const rawPhoto =
      params.photoURL && !params.photoURL.startsWith('data:') && params.photoURL.length <= 400
        ? clampStr(params.photoURL, 400)
        : typeof data.photoURL === 'string' && !data.photoURL.startsWith('data:') && data.photoURL.length <= 400
          ? data.photoURL
          : undefined;
    if (rawPhoto) nextPayload.photoURL = rawPhoto;

    await setDoc(memberRef, nextPayload);
    return {
      uid: safeUid,
      roomId: safeRoomId,
      displayName: safeName,
      photoURL: rawPhoto,
      memberPoints: nextPoints,
      memberLevel: nextLevel,
      watchPoints: nextWatch,
      chatPoints: nextChat,
      giftPoints: nextGift,
      pointsDateKey: today,
      joinedAt: snap.exists() ? tsToMs(data.joinedAt) : Date.now(),
    };
  } catch {
    return null;
  }
}

export async function leaveRoomMembership(roomId: string, uid: string): Promise<void> {
  const safeRoomId = roomId.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
  const safeUid = uid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  if (!safeRoomId || !safeUid) return;
  try {
    await deleteDoc(doc(db, 'rooms', safeRoomId, 'members', safeUid));
    try {
      await deleteDoc(doc(db, 'rooms', safeRoomId, 'roomAdmins', safeUid));
    } catch {
      // Ignore if not an admin
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `rooms/${safeRoomId}/members/${safeUid}`);
  }
}

export async function grantRoomAdmin(params: {
  roomId: string;
  actorUid: string;
  target: { uid: string; displayName: string; photoURL?: string };
}): Promise<RoomAdmin> {
  const safeUid = params.target.uid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  const safeName = clampStr(params.target.displayName || 'Member', 50);
  try {
    const memberSnap = await getDoc(doc(db, 'rooms', params.roomId, 'members', safeUid));
    if (!memberSnap.exists()) {
      throw new Error('Only Room Members can be made Admin. Ask them to join the room first!');
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('Only Room Members')) {
      throw err;
    }
  }
  const payload: Record<string, unknown> = {
    uid: safeUid,
    roomId: params.roomId,
    displayName: safeName,
    grantedByUid: params.actorUid,
    createdAt: serverTimestamp(),
  };
  if (params.target.photoURL && !params.target.photoURL.startsWith('data:')) {
    payload.photoURL = clampStr(params.target.photoURL, 400);
  }
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'rooms', params.roomId, 'roomAdmins', safeUid), payload);
    await batch.commit();
    return {
      uid: safeUid,
      roomId: params.roomId,
      displayName: safeName,
      photoURL: typeof payload.photoURL === 'string' ? payload.photoURL : undefined,
      grantedByUid: params.actorUid,
      createdAt: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `rooms/${params.roomId}/roomAdmins/${safeUid}`);
  }
}

export async function revokeRoomAdmin(roomId: string, targetUid: string): Promise<void> {
  const safeUid = targetUid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  try {
    await deleteDoc(doc(db, 'rooms', roomId, 'roomAdmins', safeUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `rooms/${roomId}/roomAdmins/${safeUid}`);
  }
}

export async function updateRoomDetails(
  roomId: string,
  updates: {
    title?: string;
    coverKey?: RoomCoverKey;
    roomCoverPhoto?: string | null;
    roomTag?: string;
    roomAnnouncement?: string;
    chatOff?: boolean;
    emoteOff?: boolean;
    banPhotoChat?: boolean;
  },
): Promise<void> {
  try {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.title && updates.title.trim().length >= 2) {
      payload.title = clampStr(updates.title, 60);
    }
    if (updates.coverKey) {
      payload.coverKey = updates.coverKey;
    }
    if (updates.roomCoverPhoto !== undefined) {
      payload.roomCoverPhoto = updates.roomCoverPhoto ? clampStr(updates.roomCoverPhoto, 60000) : '';
    }
    if (updates.roomTag !== undefined) {
      payload.roomTag = clampStr(updates.roomTag, 24);
    }
    if (updates.roomAnnouncement !== undefined) {
      payload.roomAnnouncement = clampStr(updates.roomAnnouncement, 180);
    }
    if (typeof updates.chatOff === 'boolean') {
      payload.chatOff = updates.chatOff;
    }
    if (typeof updates.emoteOff === 'boolean') {
      payload.emoteOff = updates.emoteOff;
    }
    if (typeof updates.banPhotoChat === 'boolean') {
      payload.banPhotoChat = updates.banPhotoChat;
    }
    const batch = writeBatch(db);
    batch.update(doc(db, 'rooms', roomId), payload);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

export async function sendGiftInRoom(params: {
  sender: UserAccount;
  room: VoiceRoom;
  gift: GiftDefinition;
  quantity: number;
  recipientUid: string;
  recipientName: string;
  senderFamilyBadge?: { tag?: string; level?: number; weeklyTag?: string };
}): Promise<{
  newCoins: number;
  newCharm: number;
  newLevel: number;
  newGiftsSent: number;
  luck: LuckyGiftOutcome;
  giftRecord: GiftRecord;
  tx: WalletTransaction;
  message: RoomMessage;
}> {
  const qty = Math.max(1, Math.min(10, Math.floor(params.quantity)));
  const coinCost = params.gift.coinCost * qty;
  // Strictly enforce 5:1 ratio (500 coins = 100 charm, 4000 coins = 800 charm)
  const charmAwarded = Math.max(1, Math.floor(coinCost / 5));

  const senderRef = doc(db, 'users', params.sender.uid);
  const senderPubRef = doc(db, 'publicProfiles', params.sender.uid);
  const roomRef = doc(db, 'rooms', params.room.roomId);
  const safeRecipientUidPre =
    params.recipientUid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128) || params.sender.uid;
  const recipientPubRefPre =
    safeRecipientUidPre !== params.sender.uid
      ? doc(db, 'publicProfiles', safeRecipientUidPre)
      : null;

  const [senderSnap, senderPubSnap, roomSnap, recSnap] = await Promise.all([
    getDoc(senderRef),
    getDoc(senderPubRef).catch(() => null),
    getDoc(roomRef).catch(() => null),
    recipientPubRefPre ? getDoc(recipientPubRefPre).catch(() => null) : Promise.resolve(null),
  ]);
  if (!senderSnap.exists()) {
    throw new Error('Your wallet is still loading. Please retry in a moment.');
  }
  if (roomSnap && !roomSnap.exists()) {
    throw new Error('This voice room is no longer active.');
  }
  const serverData = senderSnap.data() as Record<string, unknown>;
  const serverCoins = Number(serverData.coins ?? params.sender.coins ?? 0);

  if (serverCoins < coinCost) {
    throw new Error(`Need ${coinCost.toLocaleString()} Lio Coin to send gift.`);
  }

  let newCoins = serverCoins - coinCost;
  const newCharm = Math.max(0, Number(serverData.charmPoints ?? params.sender.charmPoints ?? 0)) + charmAwarded;
  const newLevel = getCharmLevel(newCharm);
  const newGiftsSent = Math.max(0, Number(serverData.giftsSentCount ?? params.sender.giftsSentCount ?? 0)) + qty;
  const dailyCharm = buildDailyCharmRollover(
    {
      charmDateKey:
        typeof serverData.charmDateKey === 'string'
          ? serverData.charmDateKey
          : params.sender.charmDateKey,
      dailyCharmPoints:
        typeof serverData.dailyCharmPoints === 'number'
          ? serverData.dailyCharmPoints
          : params.sender.dailyCharmPoints,
      yesterdayCharmPoints:
        typeof serverData.yesterdayCharmPoints === 'number'
          ? serverData.yesterdayCharmPoints
          : params.sender.yesterdayCharmPoints,
    },
    charmAwarded,
  );

  const giftId = makeSafeId('gift');
  const txId = makeSafeId('tx');
  const msgId = makeSafeId('gmsg');
  const safeSenderName = clampStr(params.sender.displayName || 'Member', 50) || 'Member';
  const safeRecipientUid = safeRecipientUidPre;
  const safeRecipientName = clampStr(params.recipientName || 'Stage Spotlight', 50) || 'Stage Spotlight';

  const luck = rollReceiverLuckyGift(coinCost);
  const msgText = luck.triggered
    ? `Sent ${params.gift.name}${qty > 1 ? ` x${qty}` : ''} to ${safeRecipientName} (+${charmAwarded.toLocaleString()} Charm · Lucky ${luck.shortLabel}: +${luck.rewardCoins.toLocaleString()} Coins!)`
    : `Sent ${params.gift.name}${qty > 1 ? ` x${qty}` : ''} to ${safeRecipientName} (+${charmAwarded.toLocaleString()} Charm)`;

  const safeFamTag = params.senderFamilyBadge?.tag
    ? clampStr(params.senderFamilyBadge.tag, 10)
    : '';
  const safeFamWeekly = params.senderFamilyBadge?.weeklyTag
    ? clampStr(params.senderFamilyBadge.weeklyTag, 16)
    : '';
  const safeFamLevel =
    typeof params.senderFamilyBadge?.level === 'number' && params.senderFamilyBadge.level >= 1
      ? Math.min(12, Math.floor(params.senderFamilyBadge.level))
      : undefined;

  const msgPayload: Record<string, unknown> = {
    messageId: msgId,
    roomId: params.room.roomId,
    senderUid: params.sender.uid,
    senderName: safeSenderName,
    text: clampStr(msgText, 240),
    kind: 'gift',
    createdAt: serverTimestamp(),
  };
  if (safeFamTag) msgPayload.senderFamilyTag = safeFamTag;
  if (safeFamLevel) msgPayload.senderFamilyLevel = safeFamLevel;
  if (safeFamWeekly) msgPayload.senderWeeklyTag = safeFamWeekly;

  const giftDocPayload: Record<string, unknown> = {
    giftId,
    senderUid: params.sender.uid,
    senderName: safeSenderName,
    recipientUid: safeRecipientUid,
    recipientName: safeRecipientName,
    roomId: params.room.roomId,
    giftTypeId: clampStr(params.gift.id, 40) || 'gift',
    giftName: clampStr(params.gift.name, 50) || 'Gift',
    quantity: qty,
    coinCost,
    charmAwarded,
    receiverLuckPct: luck.pct,
    receiverRewardCoins: luck.rewardCoins,
    createdAt: serverTimestamp(),
  };
  const shouldTrackClaim = luck.rewardCoins > 0 || safeRecipientUid !== params.sender.uid;
  if (shouldTrackClaim) {
    giftDocPayload.rewardClaimed = false;
  }

  try {
    const batch = writeBatch(db);
    batch.update(senderRef, {
      coins: newCoins,
      charmPoints: newCharm,
      charmLevel: newLevel,
      giftsSentCount: newGiftsSent,
      ...dailyCharm,
      updatedAt: serverTimestamp(),
    });
    if (senderPubSnap && senderPubSnap.exists()) {
      batch.update(senderPubRef, {
        charmPoints: newCharm,
        charmLevel: newLevel,
        giftsSentCount: newGiftsSent,
        ...dailyCharm,
        updatedAt: serverTimestamp(),
      });
    }
    const roomData =
      roomSnap && roomSnap.exists() ? (roomSnap.data() as Record<string, unknown>) : null;
    const canUpdateRoomCharm =
      !roomData ||
      (roomData.status === 'active' &&
        typeof roomData.charmTotal === 'number' &&
        roomData.roomId === params.room.roomId);
    if (canUpdateRoomCharm) {
      batch.update(roomRef, {
        charmTotal: increment(charmAwarded),
        updatedAt: serverTimestamp(),
      });
    }
    batch.set(doc(db, 'gifts', giftId), giftDocPayload);
    batch.set(doc(db, 'users', params.sender.uid, 'transactions', txId), {
      txId,
      uid: params.sender.uid,
      type: 'gift_sent',
      title: clampStr(`${params.gift.name} x${qty} · ${params.room.title}`, 80) || 'Room Gift',
      coinDelta: -coinCost,
      charmDelta: charmAwarded,
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, 'rooms', params.room.roomId, 'messages', msgId), msgPayload);

    if (
      recipientPubRefPre &&
      recSnap &&
      recSnap.exists() &&
      typeof recSnap.data()?.giftsReceivedCount === 'number'
    ) {
      batch.update(recipientPubRefPre, {
        giftsReceivedCount: increment(1),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();

    const giftRecord: GiftRecord = {
      giftId,
      senderUid: params.sender.uid,
      senderName: params.sender.displayName,
      recipientUid: safeRecipientUid,
      recipientName: safeRecipientName,
      roomId: params.room.roomId,
      giftTypeId: params.gift.id,
      giftName: params.gift.name,
      quantity: qty,
      coinCost,
      charmAwarded,
      receiverLuckPct: luck.pct,
      receiverRewardCoins: luck.rewardCoins,
      rewardClaimed: shouldTrackClaim ? false : undefined,
      createdAt: Date.now(),
    };

    if (luck.triggered && safeRecipientUid === params.sender.uid) {
      const claimed = await claimLuckyGiftReward(params.sender.uid, giftRecord);
      if (claimed.claimed && typeof claimed.newCoins === 'number') {
        newCoins = claimed.newCoins;
        giftRecord.rewardClaimed = true;
        giftRecord.claimedAt = Date.now();
      }
    }

    return {
      newCoins,
      newCharm,
      newLevel,
      newGiftsSent,
      luck,
      giftRecord,
      tx: {
        txId,
        uid: params.sender.uid,
        type: 'gift_sent',
        title: `${params.gift.name} x${qty} · ${params.room.title}`.slice(0, 80),
        coinDelta: -coinCost,
        charmDelta: charmAwarded,
        createdAt: Date.now(),
      },
      message: {
        id: msgId,
        senderUid: params.sender.uid,
        senderName: params.sender.displayName,
        senderFamilyTag: safeFamTag || undefined,
        senderFamilyLevel: safeFamLevel,
        senderWeeklyTag: safeFamWeekly || undefined,
        text: msgText,
        kind: 'gift',
        createdAt: Date.now(),
      },
    };
  } catch (error) {
    const code = (error as { code?: string })?.code || '';
    const errMsg = error instanceof Error ? error.message : String(error);
    console.error('[sendGiftInRoom] atomic batch failed:', {
      code,
      errMsg,
      giftId,
      roomId: params.room.roomId,
      roomExists: Boolean(roomSnap?.exists()),
      roomStatus: roomSnap?.exists() ? roomSnap.data()?.status : undefined,
      roomCharmType: roomSnap?.exists() ? typeof roomSnap.data()?.charmTotal : undefined,
      roomHasCreatedAt: roomSnap?.exists() ? Boolean(roomSnap.data()?.createdAt) : undefined,
      senderCoinsType: typeof serverData.coins,
      senderCoins: serverCoins,
      senderPubExists: Boolean(senderPubSnap?.exists()),
      senderPubKeyCount: senderPubSnap?.exists() ? Object.keys(senderPubSnap.data() || {}).length : 0,
      coinCost,
      charmAwarded,
      newLevel,
      luckPct: luck.pct,
      rewardCoins: luck.rewardCoins,
      qty,
      recipientUid: safeRecipientUid,
      senderNameLen: safeSenderName.length,
      recipientNameLen: safeRecipientName.length,
      hasFamTag: Boolean(safeFamTag),
      hasFamWeekly: Boolean(safeFamWeekly),
      safeFamLevel,
      msgTextLen: clampStr(msgText, 240).length,
      hasRecPubUpdate: Boolean(
        recipientPubRefPre &&
          recSnap &&
          recSnap.exists() &&
          typeof recSnap.data()?.giftsReceivedCount === 'number',
      ),
    });

    const isPermErr = code === 'permission-denied' || /insufficient permissions/i.test(errMsg);
    if (!isPermErr) {
      handleFirestoreError(error, OperationType.WRITE, `gifts/${giftId}`);
    }

    // Isolate the exact failing write so the real path is reported instead of masking it as gifts/
    const coreBatch = writeBatch(db);
    coreBatch.update(senderRef, {
      coins: newCoins,
      charmPoints: newCharm,
      charmLevel: newLevel,
      giftsSentCount: newGiftsSent,
      ...dailyCharm,
      updatedAt: serverTimestamp(),
    });
    coreBatch.set(doc(db, 'gifts', giftId), giftDocPayload);
    coreBatch.set(doc(db, 'users', params.sender.uid, 'transactions', txId), {
      txId,
      uid: params.sender.uid,
      type: 'gift_sent',
      title: clampStr(`${params.gift.name} x${qty} · ${params.room.title}`, 80) || 'Room Gift',
      coinDelta: -coinCost,
      charmDelta: charmAwarded,
      createdAt: serverTimestamp(),
    });

    try {
      await coreBatch.commit();
    } catch (coreErr) {
      console.error('[sendGiftInRoom] coreBatch (users+gifts+transactions) failed:', {
        code: (coreErr as { code?: string })?.code,
        message: coreErr instanceof Error ? coreErr.message : String(coreErr),
        giftDocKeys: Object.keys(giftDocPayload),
        giftDocPayload: {
          giftId,
          senderUid: params.sender.uid,
          recipientUid: safeRecipientUid,
          roomId: params.room.roomId,
          giftTypeId: giftDocPayload.giftTypeId,
          quantity: qty,
          coinCost,
          charmAwarded,
          receiverLuckPct: luck.pct,
          receiverRewardCoins: luck.rewardCoins,
          rewardClaimed: giftDocPayload.rewardClaimed,
        },
        txTitleLen: (clampStr(`${params.gift.name} x${qty} · ${params.room.title}`, 80) || 'Room Gift').length,
      });
      handleFirestoreError(
        coreErr,
        OperationType.WRITE,
        `core:gifts/${giftId}|users/${params.sender.uid}|transactions/${txId}`,
      );
    }

    // Core gift succeeded — run secondary writes individually and report exact denied paths if any
    const secondaryDenied: string[] = [];
    if (senderPubSnap && senderPubSnap.exists()) {
      try {
        await updateDoc(senderPubRef, {
          charmPoints: newCharm,
          charmLevel: newLevel,
          giftsSentCount: newGiftsSent,
          ...dailyCharm,
          updatedAt: serverTimestamp(),
        });
      } catch (spErr) {
        const spData = senderPubSnap.data() as Record<string, unknown>;
        console.error('[sendGiftInRoom] secondary failed: publicProfiles/sender', spErr, {
          newCharm,
          newLevel,
          newGiftsSent,
          dailyCharm,
          uidMatch: spData?.uid === params.sender.uid,
          existingKeys: Object.keys(spData || {}),
        });
        secondaryDenied.push(`publicProfiles/${params.sender.uid}`);
      }
    }
    const roomDataFallback =
      roomSnap && roomSnap.exists() ? (roomSnap.data() as Record<string, unknown>) : null;
    if (
      !roomDataFallback ||
      (roomDataFallback.status === 'active' &&
        typeof roomDataFallback.charmTotal === 'number' &&
        roomDataFallback.roomId === params.room.roomId)
    ) {
      try {
        await updateDoc(roomRef, {
          charmTotal: increment(charmAwarded),
          updatedAt: serverTimestamp(),
        });
      } catch (rmErr) {
        console.error('[sendGiftInRoom] secondary failed: rooms', rmErr, {
          roomId: params.room.roomId,
          existingRoomId: roomDataFallback?.roomId,
          existingStatus: roomDataFallback?.status,
          existingCharmTotal: roomDataFallback?.charmTotal,
          charmAwarded,
          hasHostUid: Boolean(roomDataFallback?.hostUid),
          hasCreatedAt: Boolean(roomDataFallback?.createdAt),
        });
        secondaryDenied.push(`rooms/${params.room.roomId}`);
      }
    }
    try {
      await setDoc(doc(db, 'rooms', params.room.roomId, 'messages', msgId), msgPayload);
    } catch (msgErr) {
      console.error('[sendGiftInRoom] secondary failed: rooms/messages', msgErr);
      secondaryDenied.push(`rooms/${params.room.roomId}/messages/${msgId}`);
    }
    if (
      recipientPubRefPre &&
      recSnap &&
      recSnap.exists() &&
      typeof recSnap.data()?.giftsReceivedCount === 'number'
    ) {
      try {
        await updateDoc(recipientPubRefPre, {
          giftsReceivedCount: increment(1),
          updatedAt: serverTimestamp(),
        });
      } catch (rpErr) {
        console.error('[sendGiftInRoom] secondary failed: publicProfiles/recipient', rpErr);
        secondaryDenied.push(`publicProfiles/${safeRecipientUid}`);
      }
    }

    if (secondaryDenied.length > 0) {
      console.warn('[sendGiftInRoom] completed core gift; secondary denied paths:', secondaryDenied);
    }

    const giftRecord: GiftRecord = {
      giftId,
      senderUid: params.sender.uid,
      senderName: params.sender.displayName,
      recipientUid: safeRecipientUid,
      recipientName: safeRecipientName,
      roomId: params.room.roomId,
      giftTypeId: params.gift.id,
      giftName: params.gift.name,
      quantity: qty,
      coinCost,
      charmAwarded,
      receiverLuckPct: luck.pct,
      receiverRewardCoins: luck.rewardCoins,
      rewardClaimed: shouldTrackClaim ? false : undefined,
      createdAt: Date.now(),
    };

    if (luck.triggered && safeRecipientUid === params.sender.uid) {
      const claimed = await claimLuckyGiftReward(params.sender.uid, giftRecord);
      if (claimed.claimed && typeof claimed.newCoins === 'number') {
        newCoins = claimed.newCoins;
        giftRecord.rewardClaimed = true;
        giftRecord.claimedAt = Date.now();
      }
    }

    return {
      newCoins,
      newCharm,
      newLevel,
      newGiftsSent,
      luck,
      giftRecord,
      tx: {
        txId,
        uid: params.sender.uid,
        type: 'gift_sent',
        title: `${params.gift.name} x${qty} · ${params.room.title}`.slice(0, 80),
        coinDelta: -coinCost,
        charmDelta: charmAwarded,
        createdAt: Date.now(),
      },
      message: {
        id: msgId,
        senderUid: params.sender.uid,
        senderName: params.sender.displayName,
        senderFamilyTag: safeFamTag || undefined,
        senderFamilyLevel: safeFamLevel,
        senderWeeklyTag: safeFamWeekly || undefined,
        text: msgText,
        kind: 'gift',
        createdAt: Date.now(),
      },
    };
  }
}

export async function sendFamilyCoinGift(params: {
  sender: UserAccount;
  giftId: string;
  giftName: string;
  quantity: number;
  coinCost: number;
  charmAwarded: number;
  recipientUid: string;
  recipientName: string;
}): Promise<{
  newCoins: number;
  newCharm: number;
  newLevel: number;
  newGiftsSent: number;
  luck: LuckyGiftOutcome;
  giftRecord: GiftRecord;
  tx: WalletTransaction;
}> {
  const qty = Math.max(1, Math.min(10, Math.floor(params.quantity)));
  const coinCost = Math.max(1, Math.min(10000000, Math.floor(params.coinCost)));
  // Strictly enforce 5:1 ratio (500 coins = 100 charm, 4000 coins = 800 charm)
  const charmAwarded = Math.max(1, Math.floor(coinCost / 5));

  const senderRef = doc(db, 'users', params.sender.uid);
  const senderSnap = await getDoc(senderRef);
  const serverData = senderSnap.exists() ? (senderSnap.data() as Record<string, unknown>) : {};
  const serverCoins = senderSnap.exists()
    ? Number(serverData.coins ?? params.sender.coins)
    : params.sender.coins;

  if (serverCoins < coinCost) {
    throw new Error(`Need ${coinCost.toLocaleString()} Lio Coin to send gift.`);
  }

  let newCoins = serverCoins - coinCost;
  const newCharm = params.sender.charmPoints + charmAwarded;
  const newLevel = getCharmLevel(newCharm);
  const newGiftsSent = params.sender.giftsSentCount + qty;
  const dailyCharm = buildDailyCharmRollover(
    {
      charmDateKey:
        typeof serverData.charmDateKey === 'string'
          ? serverData.charmDateKey
          : params.sender.charmDateKey,
      dailyCharmPoints:
        typeof serverData.dailyCharmPoints === 'number'
          ? serverData.dailyCharmPoints
          : params.sender.dailyCharmPoints,
      yesterdayCharmPoints:
        typeof serverData.yesterdayCharmPoints === 'number'
          ? serverData.yesterdayCharmPoints
          : params.sender.yesterdayCharmPoints,
    },
    charmAwarded,
  );

  const giftId = makeSafeId('fgift');
  const txId = makeSafeId('ftx');
  const safeRecipientUid =
    params.recipientUid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128) || params.sender.uid;
  const safeRecipientName = clampStr(params.recipientName || 'Family Member', 50) || 'Family Member';
  const luck = rollReceiverLuckyGift(coinCost);

  const giftDocPayload: Record<string, unknown> = {
    giftId,
    senderUid: params.sender.uid,
    senderName: clampStr(params.sender.displayName, 50) || 'Member',
    recipientUid: safeRecipientUid,
    recipientName: safeRecipientName,
    roomId: 'family_chat',
    giftTypeId: clampStr(params.giftId, 40) || 'family_gift',
    giftName: clampStr(params.giftName, 50) || 'Family Gift',
    quantity: qty,
    coinCost,
    charmAwarded,
    receiverLuckPct: luck.pct,
    receiverRewardCoins: luck.rewardCoins,
    createdAt: serverTimestamp(),
  };
  const shouldTrackClaim = luck.rewardCoins > 0 || safeRecipientUid !== params.sender.uid;
  if (shouldTrackClaim) {
    giftDocPayload.rewardClaimed = false;
  }

  try {
    const senderPubRef = doc(db, 'publicProfiles', params.sender.uid);
    const recipientPubRef =
      safeRecipientUid !== params.sender.uid ? doc(db, 'publicProfiles', safeRecipientUid) : null;
    const [senderPubSnap, recSnap] = await Promise.all([
      getDoc(senderPubRef).catch(() => null),
      recipientPubRef ? getDoc(recipientPubRef).catch(() => null) : Promise.resolve(null),
    ]);

    const batch = writeBatch(db);
    batch.update(senderRef, {
      coins: newCoins,
      charmPoints: newCharm,
      charmLevel: newLevel,
      giftsSentCount: newGiftsSent,
      ...dailyCharm,
      updatedAt: serverTimestamp(),
    });
    if (senderPubSnap && senderPubSnap.exists()) {
      batch.update(senderPubRef, {
        charmPoints: newCharm,
        charmLevel: newLevel,
        giftsSentCount: newGiftsSent,
        ...dailyCharm,
        updatedAt: serverTimestamp(),
      });
    }
    batch.set(doc(db, 'gifts', giftId), giftDocPayload);
    batch.set(doc(db, 'users', params.sender.uid, 'transactions', txId), {
      txId,
      uid: params.sender.uid,
      type: 'gift_sent',
      title: clampStr(`Family Gift: ${params.giftName} x${qty}`, 80) || 'Family Gift',
      coinDelta: -coinCost,
      charmDelta: charmAwarded,
      createdAt: serverTimestamp(),
    });

    if (
      recipientPubRef &&
      recSnap &&
      recSnap.exists() &&
      typeof recSnap.data()?.giftsReceivedCount === 'number'
    ) {
      batch.update(recipientPubRef, {
        giftsReceivedCount: increment(1),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();

    const giftRecord: GiftRecord = {
      giftId,
      senderUid: params.sender.uid,
      senderName: params.sender.displayName,
      recipientUid: safeRecipientUid,
      recipientName: safeRecipientName,
      roomId: 'family_chat',
      giftTypeId: params.giftId,
      giftName: params.giftName,
      quantity: qty,
      coinCost,
      charmAwarded,
      receiverLuckPct: luck.pct,
      receiverRewardCoins: luck.rewardCoins,
      rewardClaimed: shouldTrackClaim ? false : undefined,
      createdAt: Date.now(),
    };

    if (luck.triggered && safeRecipientUid === params.sender.uid) {
      const claimed = await claimLuckyGiftReward(params.sender.uid, giftRecord);
      if (claimed.claimed && typeof claimed.newCoins === 'number') {
        newCoins = claimed.newCoins;
        giftRecord.rewardClaimed = true;
        giftRecord.claimedAt = Date.now();
      }
    }

    return {
      newCoins,
      newCharm,
      newLevel,
      newGiftsSent,
      luck,
      giftRecord,
      tx: {
        txId,
        uid: params.sender.uid,
        type: 'gift_sent',
        title: `Family Gift: ${params.giftName} x${qty}`.slice(0, 80),
        coinDelta: -coinCost,
        charmDelta: charmAwarded,
        createdAt: Date.now(),
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `gifts/${giftId}`);
  }
}

let luckyClaimChain: Promise<unknown> = Promise.resolve();

export function claimLuckyGiftReward(
  uid: string,
  gift: GiftRecord,
): Promise<{
  claimed: boolean;
  newCoins?: number;
  newCharm?: number;
  newLevel?: number;
  newGiftsReceived?: number;
  rewardCoins?: number;
  charmAwarded?: number;
  luckPct?: number;
  tx?: WalletTransaction;
}> {
  const task = luckyClaimChain.then(async () => {
    const safeGiftId = gift.giftId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 72);
    if (!safeGiftId) return { claimed: false };

    const giftRef = doc(db, 'gifts', safeGiftId);
    const userRef = doc(db, 'users', uid);
    const pubRef = doc(db, 'publicProfiles', uid);

    try {
      const [giftSnap, userSnap, pubSnap] = await Promise.all([
        getDoc(giftRef),
        getDoc(userRef),
        getDoc(pubRef).catch(() => null),
      ]);
      if (!giftSnap.exists() || !userSnap.exists()) return { claimed: false };

      const gData = giftSnap.data() as Record<string, unknown>;
      const uData = userSnap.data() as Record<string, unknown>;
      const rewardCoins = Math.max(0, Number(gData.receiverRewardCoins || 0));
      const luckPct = Number(gData.receiverLuckPct || 0);
      const isFromOther = String(gData.senderUid || '') !== uid;
      const charmGain = isFromOther ? Math.max(0, Number(gData.charmAwarded || 0)) : 0;
      const qty = Math.max(1, Math.min(99, Math.floor(Number(gData.quantity || 1))));

      if (
        String(gData.recipientUid || '') !== uid ||
        gData.rewardClaimed !== false ||
        (rewardCoins <= 0 && charmGain <= 0)
      ) {
        return { claimed: false };
      }

      const currentCoins = Number(uData.coins || 0);
      const newCoins = Math.min(100000000000, currentCoins + rewardCoins);
      const currentCharm = Math.max(0, Number(uData.charmPoints || 0));
      const newCharm = Math.min(1000000000, currentCharm + charmGain);
      const newLevel = charmGain > 0 ? getCharmLevel(newCharm) : Number(uData.charmLevel || 1);
      const currentGiftsReceived = Math.max(0, Number(uData.giftsReceivedCount || 0));
      const newGiftsReceived = isFromOther ? currentGiftsReceived + qty : currentGiftsReceived;
      const dailyCharm =
        charmGain > 0
          ? buildDailyCharmRollover(
              {
                charmDateKey: typeof uData.charmDateKey === 'string' ? uData.charmDateKey : undefined,
                dailyCharmPoints: typeof uData.dailyCharmPoints === 'number' ? uData.dailyCharmPoints : 0,
                yesterdayCharmPoints:
                  typeof uData.yesterdayCharmPoints === 'number' ? uData.yesterdayCharmPoints : 0,
              },
              charmGain,
            )
          : null;

      const txId = `luck_${safeGiftId}`.slice(0, 80);
      const luckLabel = luckPct >= 200 ? 'Double 200%' : `${luckPct}% Luck`;
      const giftLabel = String(gData.giftName || gift.giftName || 'Gift');
      const senderLabel = String(gData.senderName || gift.senderName || 'Member');
      const txTitle =
        clampStr(
          rewardCoins > 0
            ? `Gift (${luckLabel}): ${giftLabel} from ${senderLabel}`
            : `Gift Charm: ${giftLabel} from ${senderLabel}`,
          80,
        ) || 'Incoming Gift';

      const batch = writeBatch(db);
      batch.update(giftRef, {
        rewardClaimed: true,
        claimedAt: serverTimestamp(),
      });
      const userUpdate: Record<string, unknown> = {
        coins: newCoins,
        lastLuckyGiftId: safeGiftId,
        updatedAt: serverTimestamp(),
      };
      if (charmGain > 0 && dailyCharm) {
        userUpdate.charmPoints = newCharm;
        userUpdate.charmLevel = newLevel;
        userUpdate.giftsReceivedCount = newGiftsReceived;
        Object.assign(userUpdate, dailyCharm);
      }
      batch.update(userRef, userUpdate);

      if (charmGain > 0 && dailyCharm && pubSnap && pubSnap.exists()) {
        batch.update(pubRef, {
          charmPoints: newCharm,
          charmLevel: newLevel,
          ...dailyCharm,
          updatedAt: serverTimestamp(),
        });
      }

      batch.set(doc(db, 'users', uid, 'transactions', txId), {
        txId,
        uid,
        type: 'gift_lucky',
        title: txTitle,
        coinDelta: rewardCoins,
        charmDelta: charmGain,
        createdAt: serverTimestamp(),
      });
      await batch.commit();

      return {
        claimed: true,
        newCoins,
        newCharm,
        newLevel,
        newGiftsReceived,
        rewardCoins,
        charmAwarded: charmGain,
        luckPct,
        tx: {
          txId,
          uid,
          type: 'gift_lucky' as const,
          title: txTitle,
          coinDelta: rewardCoins,
          charmDelta: charmGain,
          createdAt: Date.now(),
        },
      };
    } catch (err) {
      console.error('[claimLuckyGiftReward] failed:', {
        giftId: safeGiftId,
        uid,
        error: err instanceof Error ? err.message : String(err),
      });
      return { claimed: false };
    }
  });

  luckyClaimChain = task.catch(() => undefined);
  return task;
}

export function subscribeToIncomingGifts(
  uid: string,
  onData: (gifts: GiftRecord[]) => void,
): Unsubscribe {
  const q = query(collection(db, 'gifts'), where('recipientUid', '==', uid), limit(40));
  return resilientOnSnapshot('Incoming gifts', (markHealthy, onErr) =>
    onSnapshot(
      q,
      (snap) => {
        markHealthy();
        const list = snap.docs
          .map((d) => mapGiftRecord(d.id, d.data() as Record<string, unknown>))
          .sort((a, b) => b.createdAt - a.createdAt);
        onData(list);
      },
      onErr,
    ),
  );
}

export async function sendPackageGiftInRoom(params: {
  sender: UserAccount;
  room: VoiceRoom;
  itemName: string;
  charmValue: number;
  quantity: number;
  recipientUid: string;
  recipientName: string;
}): Promise<{
  newCharm: number;
  newLevel: number;
  newGiftsSent: number;
  charmAwarded: number;
  giftId: string;
  tx: WalletTransaction;
  message: RoomMessage;
}> {
  const qty = Math.max(1, Math.min(99, Math.floor(params.quantity)));
  const charmAwarded = Math.min(250000, Math.max(1, params.charmValue * qty));
  const newCharm = params.sender.charmPoints + charmAwarded;
  const newLevel = getCharmLevel(newCharm);
  const newGiftsSent = params.sender.giftsSentCount + qty;

  const giftId = makeSafeId('pkggift');
  const txId = makeSafeId('pkgtx');
  const msgId = makeSafeId('msg');
  const safeRecipientName = clampStr(params.recipientName || 'Speaker', 50);
  const safeRecipientUid =
    params.recipientUid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128) || params.sender.uid;
  const msgText = `Sent ${params.itemName} ×${qty} (Package) to ${safeRecipientName} (+${charmAwarded.toLocaleString()} Charm)`;

  try {
    const senderPubRef = doc(db, 'publicProfiles', params.sender.uid);
    const recipientPubRef =
      safeRecipientUid !== params.sender.uid ? doc(db, 'publicProfiles', safeRecipientUid) : null;
    const [senderPubSnap, recSnap] = await Promise.all([
      getDoc(senderPubRef).catch(() => null),
      recipientPubRef ? getDoc(recipientPubRef).catch(() => null) : Promise.resolve(null),
    ]);

    const batch = writeBatch(db);
    batch.update(doc(db, 'users', params.sender.uid), {
      coins: params.sender.coins,
      charmPoints: newCharm,
      charmLevel: newLevel,
      giftsSentCount: newGiftsSent,
      updatedAt: serverTimestamp(),
    });
    if (senderPubSnap && senderPubSnap.exists()) {
      batch.update(senderPubRef, {
        charmPoints: newCharm,
        charmLevel: newLevel,
        giftsSentCount: newGiftsSent,
        updatedAt: serverTimestamp(),
      });
    }
    batch.update(doc(db, 'rooms', params.room.roomId), {
      charmTotal: increment(charmAwarded),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', params.sender.uid, 'transactions', txId), {
      txId,
      uid: params.sender.uid,
      type: 'game_win',
      title: clampStr(`Package Gift: ${params.itemName} x${qty} · ${params.room.title}`, 80) || 'Package Gift',
      coinDelta: 0,
      charmDelta: charmAwarded,
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, 'rooms', params.room.roomId, 'messages', msgId), {
      messageId: msgId,
      roomId: params.room.roomId,
      senderUid: params.sender.uid,
      senderName: clampStr(params.sender.displayName || 'Member', 50) || 'Member',
      text: clampStr(msgText, 240),
      kind: 'gift',
      createdAt: serverTimestamp(),
    });
    if (safeRecipientUid !== params.sender.uid) {
      batch.set(doc(db, 'gifts', giftId), {
        giftId,
        senderUid: params.sender.uid,
        senderName: clampStr(params.sender.displayName || 'Member', 50) || 'Member',
        recipientUid: safeRecipientUid,
        recipientName: safeRecipientName || 'Speaker',
        roomId: params.room.roomId,
        giftTypeId: clampStr(params.itemName.toLowerCase().replace(/[^a-z0-9_]/g, '_'), 40) || 'pkg_gift',
        giftName: clampStr(params.itemName, 50) || 'Package Gift',
        quantity: qty,
        coinCost: 0,
        charmAwarded,
        receiverLuckPct: 0,
        receiverRewardCoins: 0,
        rewardClaimed: false,
        createdAt: serverTimestamp(),
      });
    }

    if (
      recipientPubRef &&
      recSnap &&
      recSnap.exists() &&
      typeof recSnap.data()?.giftsReceivedCount === 'number'
    ) {
      batch.update(recipientPubRef, {
        giftsReceivedCount: increment(1),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();

    return {
      newCharm,
      newLevel,
      newGiftsSent,
      charmAwarded,
      giftId,
      tx: {
        txId,
        uid: params.sender.uid,
        type: 'game_win',
        title: `Package Gift: ${params.itemName} x${qty} · ${params.room.title}`.slice(0, 80),
        coinDelta: 0,
        charmDelta: charmAwarded,
        createdAt: Date.now(),
      },
      message: {
        id: msgId,
        senderUid: params.sender.uid,
        senderName: params.sender.displayName,
        text: msgText,
        kind: 'gift',
        createdAt: Date.now(),
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `rooms/${params.room.roomId}`);
  }
}

export async function processDemoTopUp(
  user: UserAccount,
  pack: TopUpPack,
  paymentMethod: string,
): Promise<{ newCoins: number; newTotalTopUp: number; tx: WalletTransaction }> {
  const totalAdded = pack.coins + pack.bonusCoins;
  const newCoins = user.coins + totalAdded;
  const newTotalTopUp = user.totalTopUpCoins + totalAdded;
  const txId = makeSafeId('topup');
  const safeMethod = clampStr(paymentMethod, 30);

  const metaSnap = await getDoc(doc(db, 'systemConfig', 'appMeta'));
  if (!metaSnap.exists() || metaSnap.data()?.topUpEnabled !== true) {
    throw new Error('Top-Up abhi sabhi users ke liye band (OFF) hai.');
  }

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', user.uid), {
      coins: newCoins,
      totalTopUpCoins: newTotalTopUp,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', user.uid, 'transactions', txId), {
      txId,
      uid: user.uid,
      type: 'topup',
      title: clampStr(`Top-Up: ${pack.label} (+${totalAdded.toLocaleString()} coins)`, 80),
      coinDelta: totalAdded,
      charmDelta: 0,
      amountInr: pack.priceInr,
      paymentMethod: safeMethod,
      createdAt: serverTimestamp(),
    });
    await batch.commit();

    return {
      newCoins,
      newTotalTopUp,
      tx: {
        txId,
        uid: user.uid,
        type: 'topup',
        title: `Top-Up: ${pack.label} (+${totalAdded.toLocaleString()} coins)`,
        coinDelta: totalAdded,
        charmDelta: 0,
        amountInr: pack.priceInr,
        paymentMethod: safeMethod,
        createdAt: Date.now(),
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}/transactions/${txId}`);
  }
}

export async function recordGameOutcome(params: {
  user: UserAccount;
  title: string;
  coinDelta: number;
  charmDelta: number;
  type: 'game_win' | 'game_bet' | 'free_spin';
  markFreeSpin?: boolean;
}): Promise<{ newCoins: number; newCharm: number; newLevel: number; tx: WalletTransaction }> {
  const newCoins = Math.max(0, params.user.coins + params.coinDelta);
  const newCharm = Math.max(0, params.user.charmPoints + params.charmDelta);
  const newLevel = getCharmLevel(newCharm);
  const txId = makeSafeId('game');

  const userUpdate: Record<string, unknown> = {
    coins: newCoins,
    charmPoints: newCharm,
    charmLevel: newLevel,
    updatedAt: serverTimestamp(),
  };
  if (params.markFreeSpin) {
    userUpdate.lastFreeSpinAt = serverTimestamp();
  }

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', params.user.uid), userUpdate);
    if (params.charmDelta > 0) {
      batch.update(doc(db, 'publicProfiles', params.user.uid), {
        charmPoints: newCharm,
        charmLevel: newLevel,
        updatedAt: serverTimestamp(),
      });
    }
    batch.set(doc(db, 'users', params.user.uid, 'transactions', txId), {
      txId,
      uid: params.user.uid,
      type: params.type,
      title: clampStr(params.title, 80),
      coinDelta: params.coinDelta,
      charmDelta: params.charmDelta,
      createdAt: serverTimestamp(),
    });
    await batch.commit();

    return {
      newCoins,
      newCharm,
      newLevel,
      tx: {
        txId,
        uid: params.user.uid,
        type: params.type,
        title: clampStr(params.title, 80),
        coinDelta: params.coinDelta,
        charmDelta: params.charmDelta,
        createdAt: Date.now(),
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${params.user.uid}/transactions/${txId}`);
  }
}

export async function purchaseShopItemWithLioCoin(
  user: UserAccount,
  itemTitle: string,
  price: number,
  bonusCharm = 0,
): Promise<{ newCoins: number; newCharm: number; newLevel: number; tx: WalletTransaction }> {
  const userRef = doc(db, 'users', user.uid);
  const userSnap = await getDoc(userRef);
  const serverData = userSnap.exists() ? (userSnap.data() as Record<string, unknown>) : {};
  const liveCoins = userSnap.exists() ? Number(serverData.coins ?? user.coins) : user.coins;
  const liveCharm = userSnap.exists() ? Number(serverData.charmPoints ?? user.charmPoints) : user.charmPoints;

  if (liveCoins < price) {
    throw new Error(`Need ${price.toLocaleString()} Lio Coin to buy this item.`);
  }
  const newCoins = Math.max(0, liveCoins - price);
  const newCharm = liveCharm + bonusCharm;
  const newLevel = getCharmLevel(newCharm);
  const dailyCharm =
    bonusCharm > 0
      ? buildDailyCharmRollover(
          {
            charmDateKey:
              typeof serverData.charmDateKey === 'string'
                ? serverData.charmDateKey
                : user.charmDateKey,
            dailyCharmPoints:
              typeof serverData.dailyCharmPoints === 'number'
                ? serverData.dailyCharmPoints
                : user.dailyCharmPoints,
            yesterdayCharmPoints:
              typeof serverData.yesterdayCharmPoints === 'number'
                ? serverData.yesterdayCharmPoints
                : user.yesterdayCharmPoints,
          },
          bonusCharm,
        )
      : {};
  const txId = makeSafeId('shop');
  const title = clampStr(`Shop: ${itemTitle}`, 80);

  try {
    const batch = writeBatch(db);
    batch.update(userRef, {
      coins: newCoins,
      charmPoints: newCharm,
      charmLevel: newLevel,
      ...dailyCharm,
      updatedAt: serverTimestamp(),
    });
    if (bonusCharm > 0) {
      batch.update(doc(db, 'publicProfiles', user.uid), {
        charmPoints: newCharm,
        charmLevel: newLevel,
        ...dailyCharm,
        updatedAt: serverTimestamp(),
      });
    }
    batch.set(doc(db, 'users', user.uid, 'transactions', txId), {
      txId,
      uid: user.uid,
      type: 'gift_sent',
      title,
      coinDelta: -price,
      charmDelta: bonusCharm,
      createdAt: serverTimestamp(),
    });
    await batch.commit();

    return {
      newCoins,
      newCharm,
      newLevel,
      tx: {
        txId,
        uid: user.uid,
        type: 'gift_sent',
        title,
        coinDelta: -price,
        charmDelta: bonusCharm,
        createdAt: Date.now(),
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}/transactions/${txId}`);
  }
}

export async function claimDailyCheckIn(
  user: UserAccount,
): Promise<{ newCoins: number; newCharm: number; newLevel: number; tx: WalletTransaction }> {
  const rewardCoins = 120;
  const rewardCharm = 30;
  const newCoins = user.coins + rewardCoins;
  const newCharm = user.charmPoints + rewardCharm;
  const newLevel = getCharmLevel(newCharm);
  const dailyCharm = buildDailyCharmRollover(user, rewardCharm);
  const txId = makeSafeId('daily');

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', user.uid), {
      coins: newCoins,
      charmPoints: newCharm,
      charmLevel: newLevel,
      ...dailyCharm,
      lastDailyClaimAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'publicProfiles', user.uid), {
      charmPoints: newCharm,
      charmLevel: newLevel,
      ...dailyCharm,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', user.uid, 'transactions', txId), {
      txId,
      uid: user.uid,
      type: 'daily_bonus',
      title: 'Daily Check-In Bonus',
      coinDelta: rewardCoins,
      charmDelta: rewardCharm,
      createdAt: serverTimestamp(),
    });
    await batch.commit();

    return {
      newCoins,
      newCharm,
      newLevel,
      tx: {
        txId,
        uid: user.uid,
        type: 'daily_bonus',
        title: 'Daily Check-In Bonus',
        coinDelta: rewardCoins,
        charmDelta: rewardCharm,
        createdAt: Date.now(),
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
  }
}

export async function fetchCharmLeaderboard(): Promise<PublicProfile[]> {
  try {
    const q = query(
      collection(db, 'publicProfiles'),
      where('charmPoints', '>=', 0),
      orderBy('charmPoints', 'desc'),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapPublicProfile(d.data() as Record<string, unknown>));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'publicProfiles');
  }
}

export async function fetchPublicProfileByUid(uid: string): Promise<PublicProfile | null> {
  const safeUid = uid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  if (!safeUid) return null;
  try {
    const snap = await getDoc(doc(db, 'publicProfiles', safeUid));
    if (!snap.exists()) return null;
    return mapPublicProfile(snap.data() as Record<string, unknown>);
  } catch {
    return null;
  }
}

export async function fetchUserTransactions(uid: string): Promise<WalletTransaction[]> {
  try {
    const q = query(
      collection(db, 'users', uid, 'transactions'),
      where('uid', '==', uid),
      limit(50),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          txId: String(data.txId || d.id),
          uid: String(data.uid || uid),
          type: (data.type as WalletTransaction['type']) || 'topup',
          title: String(data.title || 'Transaction'),
          coinDelta: Number(data.coinDelta || 0),
          charmDelta: Number(data.charmDelta || 0),
          amountInr: typeof data.amountInr === 'number' ? data.amountInr : undefined,
          paymentMethod: typeof data.paymentMethod === 'string' ? data.paymentMethod : undefined,
          createdAt: tsToMs(data.createdAt) || Date.now(),
        };
      })
      .sort((a, b) => b.createdAt - a.createdAt);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `users/${uid}/transactions`);
  }
}

export async function fetchUserGiftsSent(uid: string): Promise<GiftRecord[]> {
  try {
    const q = query(collection(db, 'gifts'), where('senderUid', '==', uid), limit(30));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapGiftRecord(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.createdAt - a.createdAt);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'gifts');
  }
}

export async function fetchUserGiftsReceived(uid: string): Promise<GiftRecord[]> {
  try {
    const q = query(collection(db, 'gifts'), where('recipientUid', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapGiftRecord(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.createdAt - a.createdAt);
  } catch (error) {
    console.warn('Could not load received gifts:', error);
    return [];
  }
}

export async function fetchPublicUserGiftsReceived(uid: string): Promise<GiftRecord[]> {
  const safeUid = uid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  if (!safeUid) return [];
  try {
    const q = query(
      collection(db, 'gifts'),
      where('recipientUid', '==', safeUid),
      where('coinCost', '>=', 0),
      limit(50),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapGiftRecord(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.createdAt - a.createdAt);
  } catch {
    return [];
  }
}

export async function syncUserMomentToFirestore(
  uid: string,
  moment: {
    id: string;
    authorName: string;
    authorPhoto?: string;
    text: string;
    mood: string;
    mediaUrl?: string;
    likes: number;
    createdAt: number;
  },
): Promise<void> {
  const safeUid = uid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  const safeId = moment.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
  if (!safeUid || !safeId) return;
  try {
    const media =
      typeof moment.mediaUrl === 'string' && moment.mediaUrl.length <= 145000
        ? moment.mediaUrl
        : undefined;
    const payload: Record<string, unknown> = {
      momentId: safeId,
      authorUid: safeUid,
      authorName: clampStr(moment.authorName || 'Member', 50),
      text: clampStr(moment.text || '', 300),
      mood: clampStr(moment.mood || 'Vibing', 30),
      likes: Math.max(0, Math.floor(Number(moment.likes || 0))),
      createdAt: Math.max(0, Math.floor(Number(moment.createdAt || Date.now()))),
    };
    if (moment.authorPhoto && moment.authorPhoto.length <= 400) {
      payload.authorPhoto = moment.authorPhoto;
    }
    if (media) {
      payload.mediaUrl = media;
    }
    await setDoc(doc(db, 'publicProfiles', safeUid, 'moments', safeId), payload);
  } catch {
    // Non-blocking moment publish
  }
}

export async function fetchPublicMomentsByUid(uid: string): Promise<PublicMoment[]> {
  const safeUid = uid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  if (!safeUid) return [];
  try {
    const q = query(
      collection(db, 'publicProfiles', safeUid, 'moments'),
      where('authorUid', '==', safeUid),
      limit(20),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          momentId: String(data.momentId || d.id),
          authorUid: String(data.authorUid || safeUid),
          authorName: String(data.authorName || 'Member'),
          authorPhoto: typeof data.authorPhoto === 'string' ? data.authorPhoto : undefined,
          text: String(data.text || ''),
          mood: String(data.mood || 'Vibing'),
          mediaUrl: typeof data.mediaUrl === 'string' ? data.mediaUrl : undefined,
          likes: Number(data.likes || 0),
          createdAt: Number(data.createdAt || Date.now()),
        };
      })
      .sort((a, b) => b.createdAt - a.createdAt);
  } catch {
    return [];
  }
}

export const SUPER_ADMIN_EMAIL = 'manishroy11210@gmail.com';

export function isSuperAdminUser(user: User | null): boolean {
  return Boolean(
    user &&
      user.emailVerified &&
      user.email?.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase(),
  );
}

export function normalizeAdminPermissions(raw: unknown): AdminPermissions {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_SUB_ADMIN_PERMISSIONS };
  }
  const r = raw as Record<string, unknown>;
  return {
    manageCoins: Boolean(r.manageCoins),
    manageRank: Boolean(r.manageRank),
    manageVip: Boolean(r.manageVip),
    manageBan: Boolean(r.manageBan),
    manageRooms: Boolean(r.manageRooms),
    manageFamilies: Boolean(r.manageFamilies),
    manageSystem: Boolean(r.manageSystem),
    viewGifts: Boolean(r.viewGifts),
  };
}

export async function checkIsAdminUser(user: User | null): Promise<{
  isAdmin: boolean;
  isSuperAdmin: boolean;
  permissions: AdminPermissions;
}> {
  if (!user) {
    return {
      isAdmin: false,
      isSuperAdmin: false,
      permissions: { ...DEFAULT_SUB_ADMIN_PERMISSIONS, manageBan: false, manageRooms: false },
    };
  }
  if (isSuperAdminUser(user)) {
    return {
      isAdmin: true,
      isSuperAdmin: true,
      permissions: { ...ALL_ADMIN_PERMISSIONS },
    };
  }
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    if (!snap.exists()) {
      return {
        isAdmin: false,
        isSuperAdmin: false,
        permissions: { ...DEFAULT_SUB_ADMIN_PERMISSIONS, manageBan: false, manageRooms: false },
      };
    }
    const data = snap.data() as Record<string, unknown>;
    return {
      isAdmin: true,
      isSuperAdmin: false,
      permissions: normalizeAdminPermissions(data.permissions),
    };
  } catch {
    return {
      isAdmin: false,
      isSuperAdmin: false,
      permissions: { ...DEFAULT_SUB_ADMIN_PERMISSIONS, manageBan: false, manageRooms: false },
    };
  }
}

export async function fetchAllPlayersAdmin(): Promise<UserAccount[]> {
  try {
    const q = query(collection(db, 'users'), where('uid', '!=', ''), limit(100));
    const [snap, pubSnap] = await Promise.all([
      getDocs(q),
      getDocs(query(collection(db, 'publicProfiles'), where('charmPoints', '>=', 0), limit(300))).catch(
        () => null,
      ),
    ]);
    const pubMap = new Map<string, { vipActive: boolean; vipLevel: number; vipExpiresAt: number | null }>();
    if (pubSnap) {
      for (const d of pubSnap.docs) {
        const pd = d.data() as Record<string, unknown>;
        const mapped = mapPublicProfile(pd);
        const exp = mapped.vipExpiresAt ?? null;
        const isExpired = exp !== null && exp <= Date.now();
        const isActive = Boolean(mapped.vipActive) && !isExpired;
        pubMap.set(String(pd.uid || d.id), {
          vipActive: isActive,
          vipLevel: isActive
            ? Math.max(1, Math.min(12, Math.floor(Number(mapped.vipLevel || 1))))
            : 0,
          vipExpiresAt: isActive ? exp : null,
        });
      }
    }
    return snap.docs
      .map((d) => {
        const acc = mapUserDoc(d.data() as Record<string, unknown>);
        const vipInfo = pubMap.get(acc.uid);
        return vipInfo
          ? {
              ...acc,
              vipActive: vipInfo.vipActive,
              vipLevel: vipInfo.vipLevel,
              vipExpiresAt: vipInfo.vipExpiresAt,
            }
          : acc;
      })
      .sort((a, b) => (b.charmPoints || 0) - (a.charmPoints || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function fetchAllAdmins(): Promise<AdminMember[]> {
  try {
    const q = query(collection(db, 'admins'), where('uid', '!=', ''), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        uid: String(data.uid || d.id),
        displayName: String(data.displayName || 'Admin'),
        email: typeof data.email === 'string' ? data.email : undefined,
        addedByUid: String(data.addedByUid || ''),
        addedByEmail: typeof data.addedByEmail === 'string' ? data.addedByEmail : undefined,
        permissions: normalizeAdminPermissions(data.permissions),
        createdAt: tsToMs(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admins');
  }
}

export async function grantAdminAccess(params: {
  actor: UserAccount;
  target: { uid: string; displayName: string; email?: string };
  permissions?: AdminPermissions;
}): Promise<AdminMember> {
  const safeUid = params.target.uid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  const safeName = clampStr(params.target.displayName || 'Admin', 50);
  const safePermissions = normalizeAdminPermissions(
    params.permissions ?? DEFAULT_SUB_ADMIN_PERMISSIONS,
  );
  const payload: Record<string, unknown> = {
    uid: safeUid,
    displayName: safeName,
    addedByUid: params.actor.uid,
    permissions: safePermissions,
    createdAt: serverTimestamp(),
  };
  if (params.target.email) payload.email = clampStr(params.target.email, 160);
  if (params.actor.email) payload.addedByEmail = clampStr(params.actor.email, 160);

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'admins', safeUid), payload);
    await batch.commit();
    return {
      uid: safeUid,
      displayName: safeName,
      email: params.target.email,
      addedByUid: params.actor.uid,
      addedByEmail: params.actor.email,
      permissions: safePermissions,
      createdAt: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `admins/${safeUid}`);
  }
}

export async function updateAdminPermissions(
  targetUid: string,
  permissions: AdminPermissions,
): Promise<AdminPermissions> {
  const safeUid = targetUid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  const safePermissions = normalizeAdminPermissions(permissions);
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'admins', safeUid), { permissions: safePermissions });
    await batch.commit();
    return safePermissions;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `admins/${safeUid}`);
  }
}

export function subscribeToAdminRecord(
  uid: string,
  onData: (admin: { exists: boolean; permissions: AdminPermissions }) => void,
): Unsubscribe {
  return resilientOnSnapshot('Admin permissions', (markHealthy, onErr) =>
    onSnapshot(
      doc(db, 'admins', uid),
      (snap) => {
        markHealthy();
        if (!snap.exists()) {
          onData({
            exists: false,
            permissions: { ...DEFAULT_SUB_ADMIN_PERMISSIONS, manageBan: false, manageRooms: false },
          });
          return;
        }
        const data = snap.data() as Record<string, unknown>;
        onData({
          exists: true,
          permissions: normalizeAdminPermissions(data.permissions),
        });
      },
      onErr,
    ),
  );
}

export async function revokeAdminAccess(targetUid: string): Promise<void> {
  const safeUid = targetUid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  try {
    await deleteDoc(doc(db, 'admins', safeUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `admins/${safeUid}`);
  }
}

export async function adminAdjustPlayer(params: {
  target: UserAccount & { vipActive?: boolean; vipLevel?: number; vipExpiresAt?: number | null };
  mode?: 'delta' | 'exact';
  coinDelta: number;
  charmDelta: number;
  exactCoins?: number;
  exactCharm?: number;
  exactCharmLevel?: number;
  exactGiftsSent?: number;
  exactGiftsReceived?: number;
  banned?: boolean;
  vipActive?: boolean;
  vipLevel?: number;
  vipDays?: number;
  reason: string;
}): Promise<{
  newCoins: number;
  newCharm: number;
  newLevel: number;
  newGiftsSent: number;
  newGiftsReceived: number;
  banned: boolean;
  vipActive: boolean;
  vipLevel: number;
  vipExpiresAt: number | null;
}> {
  const isExact = params.mode === 'exact';
  const baseCoins = Number.isFinite(params.target.coins) ? params.target.coins : 0;
  const baseCharm = Number.isFinite(params.target.charmPoints) ? params.target.charmPoints : 0;
  const baseGiftsSent = Number.isFinite(params.target.giftsSentCount) ? params.target.giftsSentCount : 0;
  const baseGiftsReceived = Number.isFinite(params.target.giftsReceivedCount) ? params.target.giftsReceivedCount : 0;
  const newCoins = Math.max(
    0,
    Math.min(
      500000000,
      isExact && typeof params.exactCoins === 'number' && Number.isFinite(params.exactCoins)
        ? Math.floor(params.exactCoins)
        : baseCoins + Math.floor(Number.isFinite(params.coinDelta) ? params.coinDelta : 0),
    ),
  );
  const newCharm = Math.max(
    0,
    Math.min(
      100000000,
      isExact && typeof params.exactCharm === 'number' && Number.isFinite(params.exactCharm)
        ? Math.floor(params.exactCharm)
        : baseCharm + Math.floor(Number.isFinite(params.charmDelta) ? params.charmDelta : 0),
    ),
  );
  const computedLevel = getCharmLevel(newCharm);
  const newLevel =
    typeof params.exactCharmLevel === 'number' &&
    Number.isFinite(params.exactCharmLevel) &&
    params.exactCharmLevel >= 1
      ? Math.max(1, Math.min(100, Math.floor(params.exactCharmLevel)))
      : computedLevel;
  const newGiftsSent =
    typeof params.exactGiftsSent === 'number' && Number.isFinite(params.exactGiftsSent)
      ? Math.max(0, Math.min(10000000, Math.floor(params.exactGiftsSent)))
      : Math.max(0, Math.min(10000000, Math.floor(baseGiftsSent)));
  const newGiftsReceived =
    typeof params.exactGiftsReceived === 'number' && Number.isFinite(params.exactGiftsReceived)
      ? Math.max(0, Math.min(10000000, Math.floor(params.exactGiftsReceived)))
      : Math.max(0, Math.min(10000000, Math.floor(baseGiftsReceived)));
  const nextBanned = params.banned !== undefined ? params.banned : Boolean(params.target.banned);

  const shouldUpdateVip =
    params.vipActive !== undefined ||
    params.vipLevel !== undefined ||
    params.vipDays !== undefined;
  const nextVipActive = params.vipActive !== undefined ? params.vipActive : Boolean(params.target.vipActive);
  const safeVipLevel = nextVipActive
    ? Math.max(
        1,
        Math.min(
          12,
          Math.floor(params.vipLevel !== undefined ? params.vipLevel : (params.target.vipLevel || 1)),
        ),
      )
    : 0;
  const rawExistingExpiry = params.target.vipExpiresAt;
  const safeExistingExpiry =
    typeof rawExistingExpiry === 'number' && Number.isFinite(rawExistingExpiry) && rawExistingExpiry >= 0
      ? Math.floor(rawExistingExpiry)
      : null;
  const nextVipExpiresAt = !nextVipActive
    ? null
    : params.vipDays !== undefined && params.vipDays > 0
      ? Date.now() + Math.floor(params.vipDays) * 24 * 60 * 60 * 1000
      : params.vipDays === 0
        ? null
        : safeExistingExpiry;

  const coinDiff = Math.max(-1000000, Math.min(1000000, newCoins - baseCoins));
  const charmDiff = Math.max(-1000000, Math.min(1000000, newCharm - baseCharm));
  const txId = makeSafeId('adm');
  const safeDisplayName = clampStr(params.target.displayName || 'Member', 50) || 'Member';
  const safeReason = clampStr(params.reason || 'Admin balance adjustment', 80) || 'Admin balance adjustment';

  try {
    const pubRef = doc(db, 'publicProfiles', params.target.uid);
    const pubSnap = await getDoc(pubRef);
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', params.target.uid), {
      coins: newCoins,
      charmPoints: newCharm,
      charmLevel: newLevel,
      giftsSentCount: newGiftsSent,
      giftsReceivedCount: newGiftsReceived,
      banned: nextBanned,
      updatedAt: serverTimestamp(),
    });
    const pubPayload: Record<string, unknown> = {
      charmPoints: newCharm,
      charmLevel: newLevel,
      giftsSentCount: newGiftsSent,
      giftsReceivedCount: newGiftsReceived,
      banned: nextBanned,
      updatedAt: serverTimestamp(),
    };
    if (shouldUpdateVip) {
      pubPayload.vipActive = nextVipActive;
      pubPayload.vipLevel = safeVipLevel;
      pubPayload.vipExpiresAt = nextVipExpiresAt;
    }
    if (!pubSnap.exists()) {
      const basePub: Record<string, unknown> = {
        uid: params.target.uid,
        displayName: safeDisplayName,
        bio: 'Hanging out on Lio Play',
        charmPoints: newCharm,
        charmLevel: newLevel,
        giftsSentCount: newGiftsSent,
        giftsReceivedCount: newGiftsReceived,
        banned: nextBanned,
        updatedAt: serverTimestamp(),
      };
      if (params.target.photoURL) {
        basePub.photoURL = clampStr(params.target.photoURL, 60000);
      }
      if (shouldUpdateVip) {
        basePub.vipActive = nextVipActive;
        basePub.vipLevel = safeVipLevel;
        basePub.vipExpiresAt = nextVipExpiresAt;
      }
      batch.set(pubRef, basePub, { merge: true });
    } else {
      batch.update(pubRef, pubPayload);
    }
    if (coinDiff !== 0 || charmDiff !== 0) {
      batch.set(doc(db, 'users', params.target.uid, 'transactions', txId), {
        txId,
        uid: params.target.uid,
        type: 'admin_adjust',
        title: safeReason,
        coinDelta: coinDiff,
        charmDelta: charmDiff,
        createdAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return {
      newCoins,
      newCharm,
      newLevel,
      newGiftsSent,
      newGiftsReceived,
      banned: nextBanned,
      vipActive: nextVipActive,
      vipLevel: safeVipLevel,
      vipExpiresAt: nextVipExpiresAt,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${params.target.uid}`);
  }
}

export async function fetchAllRoomsAdmin(): Promise<VoiceRoom[]> {
  try {
    const q = query(
      collection(db, 'rooms'),
      where('status', 'in', ['active', 'closed']),
      limit(60),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapRoom(d.data() as Record<string, unknown>))
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'rooms');
  }
}

export async function adminUpdateRoom(
  roomId: string,
  updates: { status?: 'active' | 'closed'; charmTotal?: number; isOwnerPinned?: boolean },
): Promise<void> {
  try {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.status) payload.status = updates.status;
    if (typeof updates.charmTotal === 'number') {
      payload.charmTotal = Math.max(0, Math.min(1000000000, Math.floor(updates.charmTotal)));
    }
    if (typeof updates.isOwnerPinned === 'boolean') {
      payload.isOwnerPinned = updates.isOwnerPinned;
    }
    const batch = writeBatch(db);
    batch.update(doc(db, 'rooms', roomId), payload);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

export async function adminRemoveAllRoomsAndResetCharm(): Promise<{ roomsClosed: number; profilesReset: number }> {
  try {
    const [roomsSnap, profilesSnap, usersSnap] = await Promise.all([
      getDocs(query(collection(db, 'rooms'), where('status', 'in', ['active', 'closed']))),
      getDocs(query(collection(db, 'publicProfiles'), where('charmPoints', '>=', 0))),
      getDocs(collection(db, 'users')),
    ]);

    const docsToUpdate: Array<{ ref: any; payload: any }> = [];
    for (const rDoc of roomsSnap.docs) {
      docsToUpdate.push({
        ref: rDoc.ref,
        payload: {
          status: 'closed',
          charmTotal: 0,
          updatedAt: serverTimestamp(),
        },
      });
    }
    for (const pDoc of profilesSnap.docs) {
      docsToUpdate.push({
        ref: pDoc.ref,
        payload: {
          charmPoints: 0,
          charmLevel: 1,
          dailyCharmPoints: 0,
          yesterdayCharmPoints: 0,
          vipGrowth: 0,
          dailyVipGrowth: 0,
          yesterdayVipGrowth: 0,
          celebrityDates: [],
          vipCelebrityDates: [],
          updatedAt: serverTimestamp(),
        },
      });
    }
    for (const uDoc of usersSnap.docs) {
      docsToUpdate.push({
        ref: uDoc.ref,
        payload: {
          charmPoints: 0,
          charmLevel: 1,
          dailyCharmPoints: 0,
          yesterdayCharmPoints: 0,
          updatedAt: serverTimestamp(),
        },
      });
    }

    const chunkSize = 400;
    for (let i = 0; i < docsToUpdate.length; i += chunkSize) {
      const chunk = docsToUpdate.slice(i, i + chunkSize);
      const batch = writeBatch(db);
      for (const item of chunk) {
        batch.update(item.ref, item.payload);
      }
      await batch.commit();
    }

    return { roomsClosed: roomsSnap.size, profilesReset: profilesSnap.size };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'rooms/publicProfiles');
    return { roomsClosed: 0, profilesReset: 0 };
  }
}

async function deleteCollectionChunked(
  colRef: ReturnType<typeof collection>,
  maxPasses = 10,
  constraints: QueryConstraint[] = [],
): Promise<number> {
  let total = 0;
  for (let pass = 0; pass < maxPasses; pass++) {
    const snap = await getDocs(query(colRef, ...constraints, limit(400)));
    if (snap.empty) break;
    const batch = writeBatch(db);
    for (const d of snap.docs) {
      batch.delete(d.ref);
    }
    await batch.commit();
    total += snap.size;
    if (snap.size < 400) break;
  }
  return total;
}

export async function adminMasterResetAll(actorUid: string): Promise<{
  roomsDeleted: number;
  familiesDeleted: number;
  profilesReset: number;
  usersReset: number;
  giftsDeleted: number;
}> {
  try {
    const [roomsSnap, familiesSnap, profilesSnap, usersSnap] = await Promise.all([
      getDocs(query(collection(db, 'rooms'), where('status', 'in', ['active', 'closed']))),
      getDocs(query(collection(db, 'families'), where('level', '>=', 1))),
      getDocs(query(collection(db, 'publicProfiles'), where('charmPoints', '>=', 0))),
      getDocs(collection(db, 'users')),
    ]);

    // 1. Delete room subcollections (messages, presence, roomAdmins, members) while room docs still exist
    for (const rDoc of roomsSnap.docs) {
      const rid = rDoc.id;
      await Promise.allSettled([
        deleteCollectionChunked(collection(db, 'rooms', rid, 'messages')),
        deleteCollectionChunked(collection(db, 'rooms', rid, 'presence'), 10, [where('roomId', '==', rid)]),
        deleteCollectionChunked(collection(db, 'rooms', rid, 'roomAdmins'), 10, [where('roomId', '==', rid)]),
        deleteCollectionChunked(collection(db, 'rooms', rid, 'members'), 10, [where('roomId', '==', rid)]),
      ]);
    }

    // 2. Delete all rooms & all families in chunked batches
    const docsToDelete: Array<typeof roomsSnap.docs[number]['ref']> = [
      ...roomsSnap.docs.map((d) => d.ref),
      ...familiesSnap.docs.map((d) => d.ref),
    ];
    for (let i = 0; i < docsToDelete.length; i += 400) {
      const batch = writeBatch(db);
      for (const ref of docsToDelete.slice(i, i + 400)) {
        batch.delete(ref);
      }
      await batch.commit();
    }

    // 3. Delete all gift history records so rankings stay clean
    let giftsDeleted = 0;
    try {
      giftsDeleted = await deleteCollectionChunked(collection(db, 'gifts'), 15, [
        where('coinCost', '>=', 0),
      ]);
    } catch (giftErr) {
      console.warn('Gift cleanup partial:', giftErr instanceof Error ? giftErr.message : giftErr);
    }

    // 4. Reset all publicProfiles (charm, ranking, level, VIP, gift stats, family link)
    const updates: Array<{ ref: typeof profilesSnap.docs[number]['ref']; payload: Record<string, unknown> }> = [];
    for (const pDoc of profilesSnap.docs) {
      updates.push({
        ref: pDoc.ref,
        payload: {
          charmPoints: 0,
          charmLevel: 1,
          dailyCharmPoints: 0,
          yesterdayCharmPoints: 0,
          giftsSentCount: 0,
          giftsReceivedCount: 0,
          vipActive: false,
          vipLevel: 0,
          vipExpiresAt: null,
          vipGrowth: 0,
          dailyVipGrowth: 0,
          yesterdayVipGrowth: 0,
          celebrityDates: [],
          vipCelebrityDates: [],
          familyId: deleteField(),
          familyTag: deleteField(),
          familyName: deleteField(),
          familyLevel: deleteField(),
          familyWeeklyTag: deleteField(),
          familyRole: deleteField(),
          updatedAt: serverTimestamp(),
        },
      });
    }

    // 5. Reset all users (coins, top-up totals, charm, level, gift counts)
    for (const uDoc of usersSnap.docs) {
      updates.push({
        ref: uDoc.ref,
        payload: {
          coins: 0,
          totalTopUpCoins: 0,
          charmPoints: 0,
          charmLevel: 1,
          dailyCharmPoints: 0,
          yesterdayCharmPoints: 0,
          giftsSentCount: 0,
          giftsReceivedCount: 0,
          updatedAt: serverTimestamp(),
        },
      });
    }

    for (let i = 0; i < updates.length; i += 400) {
      const batch = writeBatch(db);
      for (const item of updates.slice(i, i + 400)) {
        batch.update(item.ref, item.payload);
      }
      await batch.commit();
    }

    // 6. Push live reload signal so all connected devices refresh cleanly
    await publishLiveAppUpdate(actorUid, 'Sabhi data reset kar diya gaya hai (Super Admin).').catch(() => {});

    return {
      roomsDeleted: roomsSnap.size,
      familiesDeleted: familiesSnap.size,
      profilesReset: profilesSnap.size,
      usersReset: usersSnap.size,
      giftsDeleted,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'masterResetAll');
    throw error;
  }
}

export async function fetchAllGiftsAdmin(): Promise<GiftRecord[]> {
  try {
    const q = query(collection(db, 'gifts'), where('coinCost', '>=', 0), limit(60));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapGiftRecord(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.createdAt - a.createdAt);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'gifts');
  }
}

export async function submitSupportTicket(
  user: UserAccount,
  message: string,
): Promise<SupportTicket> {
  const ticketId = makeSafeId('ticket');
  const safeMessage = clampStr(message, 300);
  const payload: Record<string, unknown> = {
    ticketId,
    uid: user.uid,
    displayName: clampStr(user.displayName, 50),
    message: safeMessage,
    status: 'pending',
    createdAt: serverTimestamp(),
  };
  if (user.email) payload.email = clampStr(user.email, 160);

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'supportTickets', ticketId), payload);
    await batch.commit();
    return {
      ticketId,
      uid: user.uid,
      displayName: user.displayName,
      email: user.email,
      message: safeMessage,
      status: 'pending',
      createdAt: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `supportTickets/${ticketId}`);
  }
}

export async function fetchAllSupportTickets(): Promise<SupportTicket[]> {
  try {
    const q = query(
      collection(db, 'supportTickets'),
      where('status', 'in', ['pending', 'resolved']),
      limit(80),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          ticketId: String(data.ticketId || d.id),
          uid: String(data.uid || ''),
          displayName: String(data.displayName || 'Member'),
          email: typeof data.email === 'string' ? data.email : undefined,
          message: String(data.message || ''),
          status: (data.status as 'pending' | 'resolved') || 'pending',
          createdAt: tsToMs(data.createdAt) || Date.now(),
          adminReply: typeof data.adminReply === 'string' ? data.adminReply : undefined,
        };
      })
      .sort((a, b) => b.createdAt - a.createdAt);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'supportTickets');
  }
}

export async function resolveSupportTicket(
  ticketId: string,
  adminReply?: string,
): Promise<void> {
  try {
    const payload: Record<string, unknown> = {
      status: 'resolved',
      updatedAt: serverTimestamp(),
    };
    if (adminReply) payload.adminReply = clampStr(adminReply, 200);
    const batch = writeBatch(db);
    batch.update(doc(db, 'supportTickets', ticketId), payload);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `supportTickets/${ticketId}`);
  }
}

// One-time idempotent +50,000 Lio Coin grant for Super Admin Owner (manishroy11210@gmail.com)
export async function ensureOwnerBonus50k(
  fbUser: User,
  account: UserAccount,
): Promise<{ credited: boolean; newCoins: number }> {
  if (!isSuperAdminUser(fbUser)) {
    return { credited: false, newCoins: account.coins };
  }
  const txId = 'owner_bonus_50k';
  const txRef = doc(db, 'users', fbUser.uid, 'transactions', txId);
  try {
    const snap = await getDoc(txRef);
    if (snap.exists()) {
      return { credited: false, newCoins: account.coins };
    }
    const newCoins = Math.min(500000000, account.coins + 50000);
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', fbUser.uid), {
      coins: newCoins,
      updatedAt: serverTimestamp(),
    });
    batch.set(txRef, {
      txId,
      uid: fbUser.uid,
      type: 'admin_adjust',
      title: 'Owner Bonus (+50,000 Lio Coin)',
      coinDelta: 50000,
      charmDelta: 0,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    return { credited: true, newCoins };
  } catch {
    return { credited: false, newCoins: account.coins };
  }
}

// One-time idempotent +50,000,000 Lio Coin (50M) grant for Super Admin Owner (manishroy11210@gmail.com)
export async function ensureOwnerBonus50m(
  fbUser: User,
  account: UserAccount,
): Promise<{ credited: boolean; newCoins: number }> {
  if (!isSuperAdminUser(fbUser)) {
    return { credited: false, newCoins: account.coins };
  }
  const txId = 'owner_bonus_50m';
  const txRef = doc(db, 'users', fbUser.uid, 'transactions', txId);
  try {
    const snap = await getDoc(txRef);
    if (snap.exists()) {
      return { credited: false, newCoins: account.coins };
    }
    const newCoins = Math.min(500000000, account.coins + 50000000);
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', fbUser.uid), {
      coins: newCoins,
      updatedAt: serverTimestamp(),
    });
    batch.set(txRef, {
      txId,
      uid: fbUser.uid,
      type: 'admin_adjust',
      title: 'Super Admin Owner Special Grant (+50,000,000 Lio Coin)',
      coinDelta: 50000000,
      charmDelta: 0,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    return { credited: true, newCoins };
  } catch (err) {
    console.warn('Could not grant 50M owner bonus:', err);
    return { credited: false, newCoins: account.coins };
  }
}

// One-time idempotent fresh reset for Super Admin Owner (manishroy11210@gmail.com):
// Charm = 0, VIP = 1, Owned Rooms = Lv.1 (charmTotal = 0)
export async function ensureOwnerFreshResetV2(
  fbUser: User,
  account: UserAccount,
): Promise<{ resetDone: boolean; account: UserAccount }> {
  if (!isSuperAdminUser(fbUser)) {
    return { resetDone: false, account };
  }
  const txId = 'owner_fresh_reset_v2';
  const txRef = doc(db, 'users', fbUser.uid, 'transactions', txId);
  try {
    const snap = await getDoc(txRef);
    if (snap.exists()) {
      return { resetDone: false, account };
    }
    const targetCharm = 0;
    const targetLevel = 1;
    const today = getTodayDateKey();

    const batch = writeBatch(db);
    batch.update(doc(db, 'users', fbUser.uid), {
      coins: account.coins,
      charmPoints: targetCharm,
      charmLevel: targetLevel,
      giftsSentCount: 0,
      charmDateKey: today,
      dailyCharmPoints: 0,
      yesterdayCharmPoints: 0,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'publicProfiles', fbUser.uid), {
      charmPoints: targetCharm,
      charmLevel: targetLevel,
      giftsSentCount: 0,
      charmDateKey: today,
      dailyCharmPoints: 0,
      yesterdayCharmPoints: 0,
      vipActive: true,
      vipLevel: 1,
      vipGrowth: 0,
      vipGrowthDateKey: today,
      dailyVipGrowth: 0,
      yesterdayVipGrowth: 0,
      celebrityDates: [],
      vipCelebrityDates: [],
      updatedAt: serverTimestamp(),
    });

    const roomsSnap = await getDocs(
      query(
        collection(db, 'rooms'),
        where('hostUid', '==', fbUser.uid),
        where('status', 'in', ['active', 'closed']),
        limit(50),
      ),
    );
    for (const rDoc of roomsSnap.docs) {
      batch.update(rDoc.ref, {
        charmTotal: 0,
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(txRef, {
      txId,
      uid: fbUser.uid,
      type: 'admin_adjust',
      title: 'Fresh Account Reset (Charm 0 · VIP 1 · Room Lv.1)',
      coinDelta: 0,
      charmDelta: 0,
      createdAt: serverTimestamp(),
    });
    await batch.commit();

    // Clear giftsReceivedCount cleanly under isAdmin() rule
    try {
      const batch2 = writeBatch(db);
      batch2.update(doc(db, 'users', fbUser.uid), {
        giftsReceivedCount: 0,
        updatedAt: serverTimestamp(),
      });
      batch2.update(doc(db, 'publicProfiles', fbUser.uid), {
        giftsReceivedCount: 0,
        updatedAt: serverTimestamp(),
      });
      await batch2.commit();
    } catch {
      // Ignore if secondary count reset is skipped
    }

    return {
      resetDone: true,
      account: {
        ...account,
        charmPoints: targetCharm,
        charmLevel: targetLevel,
        giftsSentCount: 0,
        giftsReceivedCount: 0,
        charmDateKey: today,
        dailyCharmPoints: 0,
        yesterdayCharmPoints: 0,
      },
    };
  } catch (err) {
    console.warn('Could not apply owner fresh reset:', err);
    return { resetDone: false, account };
  }
}

// Welcome 50,000 Lio Coin Red Packet from Lio Bhai (Official)
export async function claimWelcomeRedPacket50k(
  uid: string,
  currentCoins: number,
): Promise<{
  success: boolean;
  alreadyClaimed?: boolean;
  newCoins: number;
  tx?: WalletTransaction;
  error?: string;
}> {
  const txId = 'welcome_redpacket_50k';
  const txRef = doc(db, 'users', uid, 'transactions', txId);
  const userRef = doc(db, 'users', uid);
  try {
    const [snap, userSnap] = await Promise.all([getDoc(txRef), getDoc(userRef)]);
    if (snap.exists()) {
      return { success: false, alreadyClaimed: true, newCoins: currentCoins };
    }
    const baseCoins = userSnap.exists()
      ? Number((userSnap.data() as Record<string, unknown>).coins ?? currentCoins)
      : currentCoins;
    const rewardCoins = 50000;
    const newCoins = Math.min(500000000, baseCoins + rewardCoins);
    const title = 'Lio Bhai Welcome Red Packet (+50,000 Coins)';
    const batch = writeBatch(db);
    batch.update(userRef, {
      coins: newCoins,
      updatedAt: serverTimestamp(),
    });
    batch.set(txRef, {
      txId,
      uid,
      type: 'daily_bonus',
      title,
      coinDelta: rewardCoins,
      charmDelta: 0,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    return {
      success: true,
      alreadyClaimed: false,
      newCoins,
      tx: {
        txId,
        uid,
        type: 'daily_bonus',
        title,
        coinDelta: rewardCoins,
        charmDelta: 0,
        createdAt: Date.now(),
      },
    };
  } catch (error) {
    console.warn('Welcome red packet claim error:', error);
    return {
      success: false,
      alreadyClaimed: false,
      newCoins: currentCoins,
      error: error instanceof Error ? error.message : 'Claim failed. Please try again.',
    };
  }
}

export async function isWelcomeRedPacketClaimed(uid: string): Promise<boolean> {
  try {
    const txRef = doc(db, 'users', uid, 'transactions', 'welcome_redpacket_50k');
    const snap = await getDoc(txRef);
    return snap.exists();
  } catch {
    return false;
  }
}

function normalizeWeeklyTag(tag: unknown): string {
  if (typeof tag !== 'string' || !tag.trim()) return '';
  const upper = tag.trim().toUpperCase();
  return upper === 'ROYAL' ? 'GOLD' : upper;
}

function mapPublicFamily(data: Record<string, unknown>): PublicFamily {
  const currentWeek = getCurrentWeekKey();
  const prevWeek = getPreviousWeekKey();
  const docWeek = typeof data.weekKey === 'string' ? data.weekKey : currentWeek;
  const rawWeekly = Math.max(0, Number(data.weeklyActiveness ?? 0));
  const effectiveWeekly = docWeek === currentWeek ? rawWeekly : 0;
  const lastWeekAct =
    docWeek === currentWeek
      ? Math.max(0, Number(data.lastWeekActiveness ?? 0))
      : docWeek === prevWeek
        ? rawWeekly
        : 0;
  const activeTag =
    docWeek === currentWeek
      ? normalizeWeeklyTag(data.weeklyTierTag) || getWeeklyActivenessTier(lastWeekAct).tag
      : docWeek === prevWeek
        ? getWeeklyActivenessTier(rawWeekly).tag
        : 'RISING';
  return {
    familyId: String(data.familyId || '01'),
    name: String(data.name || 'Family'),
    tag: String(data.tag || 'LIO'),
    motto: typeof data.motto === 'string' ? data.motto : undefined,
    leaderUid: String(data.leaderUid || ''),
    leaderName: String(data.leaderName || 'Leader'),
    level: Number(data.level || 1),
    activeness: Number(data.activeness || 0),
    weeklyActiveness: effectiveWeekly,
    lastWeekActiveness: lastWeekAct,
    weekKey: docWeek,
    weeklyTierTag: activeTag,
    memberCount: typeof data.memberCount === 'number' ? data.memberCount : 1,
    growthPoints: Number(data.growthPoints || 0),
    treasuryCoins: Number(data.treasuryCoins || 0),
    familyCoins: Number(data.familyCoins || 0),
    barrier: Number(data.barrier || 0),
    crestColorFrom: String(data.crestColorFrom || '#38BDF8'),
    crestColorTo: String(data.crestColorTo || '#1D4ED8'),
    iconUrl: typeof data.iconUrl === 'string' ? data.iconUrl : undefined,
    weeklyRankOverride: typeof data.weeklyRankOverride === 'number' ? data.weeklyRankOverride : undefined,
    updatedAt: tsToMs(data.updatedAt),
  };
}

export async function syncUserFamilyBadgeToProfile(
  uid: string,
  family: {
    familyId?: string;
    name?: string;
    tag?: string;
    level?: number;
    role?: string;
    weeklyActiveness?: number;
    lastWeekActiveness?: number;
    weeklyTierTag?: string;
    joined: boolean;
  },
): Promise<void> {
  try {
    const pubRef = doc(db, 'publicProfiles', uid);
    if (!family.joined) {
      const batch = writeBatch(db);
      batch.update(pubRef, {
        familyId: '',
        familyTag: '',
        familyName: '',
        familyLevel: 0,
        familyWeeklyTag: '',
        familyRole: '',
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      return;
    }
    const activeTag =
      normalizeWeeklyTag(family.weeklyTierTag) ||
      getWeeklyActivenessTier(family.lastWeekActiveness ?? 0).tag;
    const batch = writeBatch(db);
    batch.update(pubRef, {
      familyId: clampStr(family.familyId || '01', 40),
      familyTag: clampStr((family.tag || 'LIO').toUpperCase(), 10),
      familyName: clampStr(family.name || 'Family', 40),
      familyLevel: Math.max(1, Math.min(12, Math.floor(family.level || 1))),
      familyWeeklyTag: activeTag,
      familyRole: clampStr(family.role || 'Member', 20),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch {
    // Non-blocking profile badge sync
  }
}

export async function syncUserVipBadgeToProfile(
  uid: string,
  vip: {
    vipActive?: boolean;
    vipLevel?: number;
    vipExpiresAt?: number | null;
    vipGrowth?: number;
    vipGrowthDateKey?: string;
    dailyVipGrowth?: number;
    yesterdayVipGrowth?: number;
    celebrityDates?: string[];
    vipCelebrityDates?: string[];
  },
): Promise<void> {
  try {
    const pubRef = doc(db, 'publicProfiles', uid);
    const payload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    let hasFields = false;
    if (typeof vip.vipActive === 'boolean') {
      const safeLevel = vip.vipActive
        ? Math.max(1, Math.min(12, Math.floor(vip.vipLevel || 1)))
        : 0;
      payload.vipActive = Boolean(vip.vipActive && safeLevel >= 1);
      payload.vipLevel = safeLevel;
      hasFields = true;
    } else if (typeof vip.vipLevel === 'number' && Number.isFinite(vip.vipLevel)) {
      payload.vipLevel = Math.max(0, Math.min(12, Math.floor(vip.vipLevel)));
      hasFields = true;
    }
    if (vip.vipExpiresAt !== undefined) {
      payload.vipExpiresAt =
        typeof vip.vipExpiresAt === 'number' && Number.isFinite(vip.vipExpiresAt) && vip.vipExpiresAt > 0
          ? Math.floor(vip.vipExpiresAt)
          : null;
      hasFields = true;
    }
    if (typeof vip.vipGrowth === 'number' && Number.isFinite(vip.vipGrowth)) {
      payload.vipGrowth = Math.max(0, Math.min(1000000000, Math.floor(vip.vipGrowth)));
      hasFields = true;
    }
    if (typeof vip.vipGrowthDateKey === 'string') {
      payload.vipGrowthDateKey = clampStr(vip.vipGrowthDateKey, 16);
      hasFields = true;
    }
    if (typeof vip.dailyVipGrowth === 'number' && Number.isFinite(vip.dailyVipGrowth)) {
      payload.dailyVipGrowth = Math.max(0, Math.min(1000000000, Math.floor(vip.dailyVipGrowth)));
      hasFields = true;
    }
    if (typeof vip.yesterdayVipGrowth === 'number' && Number.isFinite(vip.yesterdayVipGrowth)) {
      payload.yesterdayVipGrowth = Math.max(0, Math.min(1000000000, Math.floor(vip.yesterdayVipGrowth)));
      hasFields = true;
    }
    if (Array.isArray(vip.celebrityDates)) {
      payload.celebrityDates = vip.celebrityDates
        .filter((d) => typeof d === 'string' && d.length <= 16)
        .slice(0, 31);
      hasFields = true;
    }
    if (Array.isArray(vip.vipCelebrityDates)) {
      payload.vipCelebrityDates = vip.vipCelebrityDates
        .filter((d) => typeof d === 'string' && d.length <= 16)
        .slice(0, 31);
      hasFields = true;
    }
    if (!hasFields) return;
    const batch = writeBatch(db);
    batch.update(pubRef, payload);
    await batch.commit();
  } catch {
    // Non-blocking VIP badge sync
  }
}

export async function syncUserProfileShowcaseToFirestore(
  uid: string,
  payload: {
    gender?: string;
    region?: string;
    partnerName?: string | null;
    bffName?: string | null;
    bffSummary?: string;
    momentsCount?: number;
    momentsSummary?: string;
    giftWallSummary?: string;
    guardsSummary?: string;
    profileBgUrl?: string | null;
    equippedFrameId?: string | null;
    equippedRingId?: string | null;
    equippedEffectId?: string | null;
    equippedChatBubbleId?: string | null;
    equippedRoomBubbleId?: string | null;
    equippedMomentsCardId?: string | null;
    equippedTitleId?: string | null;
    profileTitle?: string | null;
    birthday?: string | null;
    priceTag?: string | null;
  },
): Promise<void> {
  const safeUid = uid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  if (!safeUid) return;
  try {
    const pubRef = doc(db, 'publicProfiles', safeUid);
    const update: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (typeof payload.gender === 'string') {
      update.gender = clampStr(payload.gender, 24);
    }
    if (typeof payload.region === 'string') {
      update.region = clampStr(payload.region, 40);
    }
    if (payload.partnerName !== undefined) {
      update.partnerName = clampStr(payload.partnerName || '', 50);
    }
    if (payload.bffName !== undefined) {
      update.bffName = clampStr(payload.bffName || '', 50);
    }
    if (typeof payload.bffSummary === 'string') {
      update.bffSummary = payload.bffSummary.slice(0, 1950);
    }
    if (typeof payload.momentsCount === 'number') {
      update.momentsCount = Math.max(0, Math.min(10000, Math.floor(payload.momentsCount)));
    }
    if (typeof payload.momentsSummary === 'string') {
      update.momentsSummary = payload.momentsSummary.slice(0, 3150);
    }
    if (typeof payload.giftWallSummary === 'string') {
      update.giftWallSummary = payload.giftWallSummary.slice(0, 2450);
    }
    if (typeof payload.guardsSummary === 'string') {
      update.guardsSummary = payload.guardsSummary.slice(0, 2450);
    }
    if (payload.profileBgUrl !== undefined) {
      update.profileBgUrl = payload.profileBgUrl ? clampStr(payload.profileBgUrl, 60000) : '';
    }
    if (payload.equippedFrameId !== undefined) {
      update.equippedFrameId = clampStr(payload.equippedFrameId || '', 48);
    }
    if (payload.equippedRingId !== undefined) {
      update.equippedRingId = clampStr(payload.equippedRingId || '', 48);
    }
    if (payload.equippedEffectId !== undefined) {
      update.equippedEffectId = clampStr(payload.equippedEffectId || '', 48);
    }
    if (payload.equippedChatBubbleId !== undefined) {
      update.equippedChatBubbleId = clampStr(payload.equippedChatBubbleId || '', 48);
    }
    if (payload.equippedRoomBubbleId !== undefined) {
      update.equippedRoomBubbleId = clampStr(payload.equippedRoomBubbleId || '', 48);
    }
    if (payload.equippedMomentsCardId !== undefined) {
      update.equippedMomentsCardId = clampStr(payload.equippedMomentsCardId || '', 48);
    }
    if (payload.equippedTitleId !== undefined) {
      update.equippedTitleId = clampStr(payload.equippedTitleId || '', 48);
    }
    if (payload.profileTitle !== undefined) {
      update.profileTitle = clampStr(payload.profileTitle || '', 40);
    }
    if (payload.birthday !== undefined) {
      update.birthday = clampStr(payload.birthday || '', 20);
    }
    if (payload.priceTag !== undefined) {
      update.priceTag = clampStr(payload.priceTag || '', 40);
    }
    const batch = writeBatch(db);
    batch.update(pubRef, update);
    await batch.commit();
  } catch {
    // Non-blocking showcase sync
  }
}

export async function syncFamilyToFirestore(
  user: UserAccount,
  fam: FamilyState,
): Promise<void> {
  if (!fam.joined) return;
  const familyId =
    (fam.familyId && !/^O\d+$/.test(fam.familyId) ? fam.familyId : '01')
      .replace(/[^a-zA-Z0-9_-]/g, '')
      .slice(0, 40) || '01';
  const ref = doc(db, 'families', familyId);
  const currentWeek = getCurrentWeekKey();
  const prevWeek = getPreviousWeekKey();
  const isNewWeek = Boolean(fam.weekKey && fam.weekKey !== currentWeek);
  const nextWeekly = isNewWeek
    ? 0
    : Math.max(0, Math.min(100000000, Math.floor(fam.weeklyActiveness ?? 0)));

  try {
    const existingSnap = await getDoc(ref);
    let lastWeekAct =
      fam.weekKey === prevWeek
        ? Math.max(0, Math.min(100000000, Math.floor(fam.weeklyActiveness ?? 0)))
        : fam.weekKey && fam.weekKey !== currentWeek
          ? 0
          : Math.max(0, Math.min(100000000, Math.floor(fam.lastWeekActiveness ?? 0)));
    let activeTag =
      fam.weekKey === prevWeek
        ? getWeeklyActivenessTier(lastWeekAct).tag
        : fam.weekKey && fam.weekKey !== currentWeek
          ? 'RISING'
          : normalizeWeeklyTag(fam.weeklyTierTag) || getWeeklyActivenessTier(lastWeekAct).tag;

    if (existingSnap.exists()) {
      const existingData = existingSnap.data() as Record<string, unknown>;
      const mappedExisting = mapPublicFamily(existingData);
      // If another member (not leader) updated their local state, contribute weekly reset/badge safely
      if (existingData.leaderUid && existingData.leaderUid !== user.uid) {
        await syncUserFamilyBadgeToProfile(user.uid, {
          joined: true,
          familyId,
          name: mappedExisting.name,
          tag: mappedExisting.tag,
          level: mappedExisting.level,
          lastWeekActiveness: mappedExisting.lastWeekActiveness,
          weeklyTierTag: mappedExisting.weeklyTierTag,
        });
        return;
      }
      if (existingData.weekKey === currentWeek || existingData.weekKey === prevWeek) {
        lastWeekAct = mappedExisting.lastWeekActiveness ?? lastWeekAct;
        activeTag = mappedExisting.weeklyTierTag || activeTag;
      }
    }
    const payload: Record<string, unknown> = {
      familyId,
      name: clampStr(fam.name || 'Family', 40) || 'Family',
      tag: clampStr(fam.tag || 'LIO', 8) || 'LIO',
      motto: clampStr(fam.motto || 'Voices together, loyalty forever.', 120),
      leaderUid: user.uid,
      leaderName: clampStr(user.displayName || 'Leader', 50) || 'Leader',
      level: Math.max(1, Math.min(12, Math.floor(fam.level || 1))),
      activeness: Math.max(0, Math.min(100000000, Math.floor(fam.activeness || 0))),
      weeklyActiveness: nextWeekly,
      lastWeekActiveness: lastWeekAct,
      weekKey: currentWeek,
      weeklyTierTag: activeTag,
      growthPoints: Math.max(0, Math.min(100000000, Math.floor(fam.growthPoints || 0))),
      treasuryCoins: Math.max(0, Math.min(100000000, Math.floor(fam.treasuryCoins || 0))),
      familyCoins: Math.max(0, Math.min(100000000, Math.floor(fam.familyCoins || 0))),
      barrier: Math.max(0, Math.min(10000, Math.floor(fam.barrier ?? 10))),
      crestColorFrom: clampStr(fam.crestColorFrom || '#38BDF8', 20) || '#38BDF8',
      crestColorTo: clampStr(fam.crestColorTo || '#1D4ED8', 20) || '#1D4ED8',
      updatedAt: serverTimestamp(),
    };
    if (!existingSnap.exists()) {
      payload.memberCount = 1;
    }
    if (typeof fam.iconUrl === 'string') {
      payload.iconUrl = fam.iconUrl ? clampStr(fam.iconUrl, 60000) : '';
    }
    const batch = writeBatch(db);
    batch.set(ref, payload, { merge: true });
    await batch.commit();
    await syncUserFamilyBadgeToProfile(user.uid, {
      joined: true,
      familyId,
      name: String(payload.name),
      tag: String(payload.tag),
      level: Number(payload.level),
      lastWeekActiveness: lastWeekAct,
      weeklyTierTag: activeTag,
    });
  } catch {
    // Non-blocking sync
  }
}

export async function joinFamilyInFirestore(
  user: UserAccount,
  target: PublicFamily,
): Promise<PublicFamily> {
  const safeId = target.familyId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40) || '01';
  const ref = doc(db, 'families', safeId);
  const currentWeek = getCurrentWeekKey();
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await syncUserFamilyBadgeToProfile(user.uid, {
        joined: true,
        familyId: safeId,
        name: target.name,
        tag: target.tag,
        level: target.level,
        lastWeekActiveness: target.lastWeekActiveness,
        weeklyTierTag: target.weeklyTierTag,
      });
      return target;
    }
    const data = snap.data() as Record<string, unknown>;
    const mapped = mapPublicFamily(data);
    const nextMemberCount = Math.min(500, (mapped.memberCount || 1) + 1);
    const batch = writeBatch(db);
    batch.update(ref, {
      memberCount: nextMemberCount,
      activeness: mapped.activeness,
      weeklyActiveness: mapped.weeklyActiveness,
      lastWeekActiveness: mapped.lastWeekActiveness ?? 0,
      weekKey: currentWeek,
      weeklyTierTag: mapped.weeklyTierTag || 'RISING',
      growthPoints: mapped.growthPoints,
      treasuryCoins: mapped.treasuryCoins,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    await syncUserFamilyBadgeToProfile(user.uid, {
      joined: true,
      familyId: mapped.familyId,
      name: mapped.name,
      tag: mapped.tag,
      level: mapped.level,
      lastWeekActiveness: mapped.lastWeekActiveness,
      weeklyTierTag: mapped.weeklyTierTag,
    });
    return { ...mapped, memberCount: nextMemberCount };
  } catch (err) {
    console.warn('Join family sync warning:', err);
    await syncUserFamilyBadgeToProfile(user.uid, {
      joined: true,
      familyId: safeId,
      name: target.name,
      tag: target.tag,
      level: target.level,
      lastWeekActiveness: target.lastWeekActiveness,
      weeklyTierTag: target.weeklyTierTag,
    });
    return target;
  }
}

export async function leaveFamilyInFirestore(uid: string, familyId: string): Promise<void> {
  const safeId = familyId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40);
  try {
    if (safeId) {
      const ref = doc(db, 'families', safeId);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        const mapped = mapPublicFamily(snap.data() as Record<string, unknown>);
        const batch = writeBatch(db);
        batch.update(ref, {
          memberCount: Math.max(0, (mapped.memberCount || 1) - 1),
          activeness: mapped.activeness,
          weeklyActiveness: mapped.weeklyActiveness,
          lastWeekActiveness: mapped.lastWeekActiveness ?? 0,
          weekKey: getCurrentWeekKey(),
          weeklyTierTag: mapped.weeklyTierTag || 'RISING',
          growthPoints: mapped.growthPoints,
          treasuryCoins: mapped.treasuryCoins,
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
      }
    }
    await syncUserFamilyBadgeToProfile(uid, { joined: false });
  } catch {
    // Non-blocking leave sync
  }
}

export async function contributeFamilyActivityInFirestore(
  familyId: string,
  deltas: {
    activeness?: number;
    weeklyActiveness?: number;
    growthPoints?: number;
    treasuryCoins?: number;
  },
): Promise<void> {
  const safeId = familyId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40);
  if (!safeId) return;
  const currentWeek = getCurrentWeekKey();
  try {
    const ref = doc(db, 'families', safeId);
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    const raw = snap.data() as Record<string, unknown>;
    const mapped = mapPublicFamily(raw);
    const nextAct = Math.min(100000000, mapped.activeness + Math.max(0, deltas.activeness || 0));
    const isNewWeek = !raw.weekKey || raw.weekKey !== currentWeek;
    const baseWeekly = isNewWeek ? 0 : mapped.weeklyActiveness;
    const nextWeekly = Math.min(
      100000000,
      baseWeekly + Math.max(0, deltas.weeklyActiveness ?? deltas.activeness ?? 0),
    );
    const nextGrowth = Math.min(
      100000000,
      mapped.growthPoints + Math.max(0, deltas.growthPoints || 0),
    );
    const nextFund = Math.min(
      100000000,
      mapped.treasuryCoins + Math.max(0, deltas.treasuryCoins || 0),
    );
    const batch = writeBatch(db);
    batch.update(ref, {
      activeness: nextAct,
      weeklyActiveness: nextWeekly,
      lastWeekActiveness: mapped.lastWeekActiveness ?? 0,
      weekKey: currentWeek,
      weeklyTierTag: mapped.weeklyTierTag || 'RISING',
      growthPoints: nextGrowth,
      treasuryCoins: nextFund,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch {
    // Non-blocking family activity sync
  }
}

// =========================================================================
// MULTIPLAYER SHARED RED PACKETS (Rooms, Family & Global Chats)
// =========================================================================

function mapRedPacket(id: string, data: Record<string, unknown>): SharedRedPacket {
  return {
    packetId: String(data.packetId || id),
    senderUid: String(data.senderUid || ''),
    senderName: String(data.senderName || 'Member'),
    senderPhoto: typeof data.senderPhoto === 'string' ? data.senderPhoto : undefined,
    scope: (data.scope as SharedRedPacket['scope']) || 'global',
    targetId: String(data.targetId || 'global'),
    message: String(data.message || 'Lucky Red Packet!'),
    totalCoins: Number(data.totalCoins || 0),
    remainingCoins: Number(data.remainingCoins || 0),
    totalShares: Number(data.totalShares || 1),
    remainingShares: Number(data.remainingShares || 0),
    claimedByUids: Array.isArray(data.claimedByUids)
      ? (data.claimedByUids.filter((u) => typeof u === 'string') as string[])
      : [],
    createdAt: tsToMs(data.createdAt) || Date.now(),
  };
}

export async function createSharedRedPacket(params: {
  sender: UserAccount;
  scope: SharedRedPacket['scope'];
  targetId: string;
  totalCoins: number;
  totalShares: number;
  message?: string;
}): Promise<{ packet: SharedRedPacket; newCoins: number; tx: WalletTransaction }> {
  const totalCoins = Math.max(10, Math.min(5000000, Math.floor(params.totalCoins)));
  const totalShares = Math.max(1, Math.min(50, Math.floor(params.totalShares)));

  const userRef = doc(db, 'users', params.sender.uid);
  const userSnap = await getDoc(userRef);
  const serverCoins = userSnap.exists()
    ? Number((userSnap.data() as Record<string, unknown>).coins ?? params.sender.coins)
    : params.sender.coins;

  if (serverCoins < totalCoins) {
    throw new Error(`Red Packet ke liye ${totalCoins.toLocaleString()} Lio Coin chahiye.`);
  }

  const packetId = makeSafeId('rp');
  const txId = makeSafeId('rptx');
  const safeMsg = clampStr(params.message || 'Sabke liye Lucky Red Packet! 🧧', 120);
  const safeTargetId = clampStr(params.targetId || 'global', 80);
  const newCoins = Math.max(0, serverCoins - totalCoins);

  const payload: Record<string, unknown> = {
    packetId,
    senderUid: params.sender.uid,
    senderName: clampStr(params.sender.displayName, 50),
    scope: params.scope,
    targetId: safeTargetId,
    message: safeMsg,
    totalCoins,
    remainingCoins: totalCoins,
    totalShares,
    remainingShares: totalShares,
    claimedByUids: [],
    createdAt: serverTimestamp(),
  };
  if (params.sender.photoURL && params.sender.photoURL.length <= 400 && !params.sender.photoURL.startsWith('data:')) {
    payload.senderPhoto = params.sender.photoURL;
  }

  const batch = writeBatch(db);
  batch.update(userRef, {
    coins: newCoins,
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'redPackets', packetId), payload);
  batch.set(doc(db, 'users', params.sender.uid, 'transactions', txId), {
    txId,
    uid: params.sender.uid,
    type: 'gift_sent',
    title: clampStr(`Sent Red Packet (${totalCoins.toLocaleString()} / ${totalShares})`, 80),
    coinDelta: -totalCoins,
    charmDelta: 0,
    createdAt: serverTimestamp(),
  });
  await batch.commit();

  return {
    packet: {
      packetId,
      senderUid: params.sender.uid,
      senderName: params.sender.displayName,
      senderPhoto: params.sender.photoURL,
      scope: params.scope,
      targetId: safeTargetId,
      message: safeMsg,
      totalCoins,
      remainingCoins: totalCoins,
      totalShares,
      remainingShares: totalShares,
      claimedByUids: [],
      createdAt: Date.now(),
    },
    newCoins,
    tx: {
      txId,
      uid: params.sender.uid,
      type: 'gift_sent',
      title: `Sent Red Packet (${totalCoins.toLocaleString()} / ${totalShares})`,
      coinDelta: -totalCoins,
      charmDelta: 0,
      createdAt: Date.now(),
    },
  };
}

export async function claimSharedRedPacket(
  user: UserAccount,
  packetId: string,
): Promise<{
  success: boolean;
  rewardCoins: number;
  newCoins: number;
  tx?: WalletTransaction;
  error?: string;
}> {
  const safeId = packetId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
  if (!safeId) return { success: false, rewardCoins: 0, newCoins: user.coins, error: 'Invalid packet' };

  const packetRef = doc(db, 'redPackets', safeId);
  const userRef = doc(db, 'users', user.uid);
  try {
    const [pSnap, uSnap] = await Promise.all([getDoc(packetRef), getDoc(userRef)]);
    if (!pSnap.exists()) {
      return { success: false, rewardCoins: 0, newCoins: user.coins, error: 'Red Packet not found.' };
    }
    const pkt = mapRedPacket(pSnap.id, pSnap.data() as Record<string, unknown>);
    if (pkt.claimedByUids.includes(user.uid)) {
      return { success: false, rewardCoins: 0, newCoins: user.coins, error: 'Already claimed!' };
    }
    if (pkt.remainingShares <= 0 || pkt.remainingCoins <= 0) {
      return { success: false, rewardCoins: 0, newCoins: user.coins, error: 'Red Packet khatam ho gaya!' };
    }

    let reward = pkt.remainingCoins;
    if (pkt.remainingShares > 1) {
      const avg = Math.floor(pkt.remainingCoins / pkt.remainingShares);
      const minShare = Math.max(1, Math.floor(avg * 0.5));
      const maxShare = Math.min(pkt.remainingCoins - (pkt.remainingShares - 1), Math.max(minShare, Math.floor(avg * 1.6)));
      reward = Math.floor(minShare + Math.random() * (maxShare - minShare + 1));
    }

    const nextRemainingCoins = Math.max(0, pkt.remainingCoins - reward);
    const nextRemainingShares = Math.max(0, pkt.remainingShares - 1);
    const currentCoins = uSnap.exists()
      ? Number((uSnap.data() as Record<string, unknown>).coins ?? user.coins)
      : user.coins;
    const newCoins = Math.min(500000000, currentCoins + reward);
    const txId = `rpclaim_${safeId}`.slice(0, 80);
    const title = clampStr(`Red Packet from ${pkt.senderName} (+${reward.toLocaleString()} Coins)`, 80);

    const batch = writeBatch(db);
    batch.update(packetRef, {
      remainingCoins: nextRemainingCoins,
      remainingShares: nextRemainingShares,
      claimedByUids: [...pkt.claimedByUids, user.uid],
    });
    batch.update(userRef, {
      coins: newCoins,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', user.uid, 'transactions', txId), {
      txId,
      uid: user.uid,
      type: 'daily_bonus',
      title,
      coinDelta: reward,
      charmDelta: 0,
      createdAt: serverTimestamp(),
    });
    await batch.commit();

    return {
      success: true,
      rewardCoins: reward,
      newCoins,
      tx: {
        txId,
        uid: user.uid,
        type: 'daily_bonus',
        title,
        coinDelta: reward,
        charmDelta: 0,
        createdAt: Date.now(),
      },
    };
  } catch (err) {
    console.warn('Red packet claim failed:', err);
    return {
      success: false,
      rewardCoins: 0,
      newCoins: user.coins,
      error: err instanceof Error ? err.message : 'Claim failed, try again.',
    };
  }
}

export function subscribeToSharedRedPackets(
  onData: (packets: SharedRedPacket[]) => void,
): Unsubscribe {
  const q = query(
    collection(db, 'redPackets'),
    where('remainingShares', '>=', 0),
    limit(25),
  );
  return resilientOnSnapshot('Red packets', (markHealthy, onErr) =>
    onSnapshot(
      q,
      (snap) => {
        markHealthy();
        const list = snap.docs
          .map((d) => mapRedPacket(d.id, d.data() as Record<string, unknown>))
          .sort((a, b) => b.createdAt - a.createdAt);
        onData(list);
      },
      onErr,
    ),
  );
}

export async function stealFromFamilyInFirestore(
  targetFamilyId: string,
  hasBarrier: boolean,
  stolenAmt: number,
): Promise<void> {
  const safeId = targetFamilyId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40);
  if (!safeId) return;
  try {
    const ref = doc(db, 'families', safeId);
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    const data = snap.data() as Record<string, unknown>;
    const curBarrier = Number(data.barrier || 0);
    const curFund = Number(data.treasuryCoins || 0);
    const nextBarrier = hasBarrier ? Math.max(0, curBarrier - 1) : 0;
    const clampedStolen = Math.max(0, Math.min(500, Math.floor(stolenAmt)));
    const nextFund = hasBarrier ? curFund : Math.max(0, curFund - clampedStolen);
    const batch = writeBatch(db);
    batch.update(ref, {
      barrier: nextBarrier,
      treasuryCoins: nextFund,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch {
    // Non-blocking steal sync
  }
}

export async function fetchAllFamiliesAdmin(): Promise<PublicFamily[]> {
  try {
    const q = query(collection(db, 'families'), where('level', '>=', 1), limit(60));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapPublicFamily(d.data() as Record<string, unknown>))
      .sort((a, b) => b.weeklyActiveness - a.weeklyActiveness);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'families');
  }
}

export async function adminUpdateFamily(
  familyId: string,
  updates: Partial<{
    level: number;
    activeness: number;
    weeklyActiveness: number;
    growthPoints: number;
    treasuryCoins: number;
    familyCoins: number;
    barrier: number;
    weeklyRankOverride: number;
  }>,
): Promise<void> {
  try {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (typeof updates.level === 'number') {
      payload.level = Math.max(1, Math.min(12, Math.floor(updates.level)));
    }
    if (typeof updates.activeness === 'number') {
      payload.activeness = Math.max(0, Math.min(100000000, Math.floor(updates.activeness)));
    }
    if (typeof updates.weeklyActiveness === 'number') {
      payload.weeklyActiveness = Math.max(0, Math.min(100000000, Math.floor(updates.weeklyActiveness)));
      payload.weekKey = getCurrentWeekKey();
    }
    if (typeof updates.growthPoints === 'number') {
      payload.growthPoints = Math.max(0, Math.min(100000000, Math.floor(updates.growthPoints)));
    }
    if (typeof updates.treasuryCoins === 'number') {
      payload.treasuryCoins = Math.max(0, Math.min(100000000, Math.floor(updates.treasuryCoins)));
    }
    if (typeof updates.familyCoins === 'number') {
      payload.familyCoins = Math.max(0, Math.min(100000000, Math.floor(updates.familyCoins)));
    }
    if (typeof updates.barrier === 'number') {
      payload.barrier = Math.max(0, Math.min(100000, Math.floor(updates.barrier)));
    }
    if (typeof updates.weeklyRankOverride === 'number') {
      payload.weeklyRankOverride = Math.max(0, Math.min(10000, Math.floor(updates.weeklyRankOverride)));
    }
    const batch = writeBatch(db);
    batch.update(doc(db, 'families', familyId), payload);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `families/${familyId}`);
  }
}

export async function adminDeleteFamily(familyId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'families', familyId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `families/${familyId}`);
  }
}

export async function publishLiveAppUpdate(
  actorUid: string,
  announcement?: string,
): Promise<AppMeta> {
  const nonce = Date.now();
  const payload: Record<string, unknown> = {
    configId: 'appMeta',
    forceReloadNonce: nonce,
    updatedByUid: actorUid,
    updatedAt: serverTimestamp(),
  };
  if (announcement && announcement.trim()) {
    payload.announcement = clampStr(announcement, 240);
  }
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'systemConfig', 'appMeta'), payload, { merge: true });
    await batch.commit();
    return {
      configId: 'appMeta',
      forceReloadNonce: nonce,
      announcement: announcement?.trim() ? clampStr(announcement, 240) : undefined,
      updatedByUid: actorUid,
      updatedAt: nonce,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'systemConfig/appMeta');
  }
}

export async function setTopUpEnabledConfig(
  actorUid: string,
  enabled: boolean,
): Promise<boolean> {
  try {
    const metaRef = doc(db, 'systemConfig', 'appMeta');
    const existingSnap = await getDoc(metaRef).catch(() => null);
    const existingData = existingSnap?.exists()
      ? (existingSnap.data() as Record<string, unknown>)
      : null;
    const payload: Record<string, unknown> = {
      configId: 'appMeta',
      forceReloadNonce: Number(existingData?.forceReloadNonce || 0),
      topUpEnabled: Boolean(enabled),
      updatedByUid: actorUid,
      updatedAt: serverTimestamp(),
    };
    const batch = writeBatch(db);
    batch.set(metaRef, payload, { merge: true });
    await batch.commit();
    return Boolean(enabled);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'systemConfig/appMeta');
  }
}

export function subscribeToUserAccount(
  uid: string,
  onData: (account: UserAccount) => void,
): Unsubscribe {
  return resilientOnSnapshot('User', (markHealthy, onErr) =>
    onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        markHealthy();
        if (snap.exists()) {
          onData(mapUserDoc(snap.data() as Record<string, unknown>));
        }
      },
      onErr,
    ),
  );
}

export function subscribeToPublicProfile(
  uid: string,
  onData: (profile: PublicProfile) => void,
): Unsubscribe {
  return resilientOnSnapshot('Public profile', (markHealthy, onErr) =>
    onSnapshot(
      doc(db, 'publicProfiles', uid),
      (snap) => {
        markHealthy();
        if (snap.exists()) {
          onData(mapPublicProfile(snap.data() as Record<string, unknown>));
        }
      },
      onErr,
    ),
  );
}

export function subscribeToLeaderboard(
  onData: (profiles: PublicProfile[]) => void,
): Unsubscribe {
  const q = query(
    collection(db, 'publicProfiles'),
    where('charmPoints', '>=', 0),
    orderBy('charmPoints', 'desc'),
    limit(250),
  );
  return resilientOnSnapshot('Leaderboard', (markHealthy, onErr) =>
    onSnapshot(
      q,
      (snap) => {
        markHealthy();
        onData(snap.docs.map((d) => mapPublicProfile(d.data() as Record<string, unknown>)));
      },
      onErr,
    ),
  );
}

export function subscribeToActiveRooms(
  onData: (rooms: VoiceRoom[]) => void,
): Unsubscribe {
  const q = query(collection(db, 'rooms'), where('status', '==', 'active'), limit(30));
  return resilientOnSnapshot('Rooms', (markHealthy, onErr) =>
    onSnapshot(
      q,
      (snap) => {
        markHealthy();
        const list = snap.docs
          .map((d) => mapRoom(d.data() as Record<string, unknown>))
          .sort((a, b) => (b.charmTotal || 0) - (a.charmTotal || 0));
        onData(list);
      },
      onErr,
    ),
  );
}

export function subscribeToFamilies(
  onData: (families: PublicFamily[]) => void,
): Unsubscribe {
  const q = query(collection(db, 'families'), where('level', '>=', 1), limit(30));
  return resilientOnSnapshot('Families', (markHealthy, onErr) =>
    onSnapshot(
      q,
      (snap) => {
        markHealthy();
        const list = snap.docs
          .map((d) => mapPublicFamily(d.data() as Record<string, unknown>))
          .sort((a, b) => b.weeklyActiveness - a.weeklyActiveness);
        onData(list);
      },
      onErr,
    ),
  );
}

export function subscribeToAppMeta(
  onData: (meta: AppMeta | null) => void,
): Unsubscribe {
  return resilientOnSnapshot('AppMeta', (markHealthy, onErr) =>
    onSnapshot(
      doc(db, 'systemConfig', 'appMeta'),
      (snap) => {
        markHealthy();
        if (!snap.exists()) {
          onData(null);
          return;
        }
        const data = snap.data() as Record<string, unknown>;
        onData({
          configId: String(data.configId || 'appMeta'),
          forceReloadNonce: Number(data.forceReloadNonce || 0),
          announcement: typeof data.announcement === 'string' ? data.announcement : undefined,
          topUpEnabled: data.topUpEnabled === true,
          updatedByUid: typeof data.updatedByUid === 'string' ? data.updatedByUid : undefined,
          updatedAt: tsToMs(data.updatedAt),
        });
      },
      onErr,
    ),
  );
}

export async function setRoomOwnerOnline(roomId: string, online: boolean): Promise<void> {
  const safeRoomId = roomId.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
  if (!safeRoomId) return;
  try {
    await setDoc(
      doc(db, 'rooms', safeRoomId),
      {
        ownerOnline: online,
        lastLiveAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  } catch {
    // Non-blocking presence update
  }
}

function clampRemotePhoto(url?: string | null): string {
  if (!url || typeof url !== 'string' || url.startsWith('data:')) return '';
  return clampStr(url, 400);
}

export async function updateRoomLiveSettings(
  roomId: string,
  updates: {
    roomMode?: RoomMode;
    youtubeVideoId?: string | null;
    sideSeatEnabled?: boolean;
    auctionState?: AuctionState | null;
    liveStateAt?: number;
  },
): Promise<void> {
  const safeRoomId = roomId.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
  if (!safeRoomId) return;
  const payload: Record<string, unknown> = {
    liveStateAt: typeof updates.liveStateAt === 'number' ? updates.liveStateAt : Date.now(),
    updatedAt: serverTimestamp(),
  };
  if (updates.roomMode) {
    payload.roomMode = updates.roomMode;
  }
  if (updates.youtubeVideoId !== undefined) {
    payload.youtubeVideoId = updates.youtubeVideoId ? clampStr(updates.youtubeVideoId, 20) : '';
  }
  if (typeof updates.sideSeatEnabled === 'boolean') {
    payload.sideSeatEnabled = updates.sideSeatEnabled;
  }
  if (updates.auctionState) {
    const a = updates.auctionState;
    payload.auctionState = {
      subMode: a.subMode === 'relationship' ? 'relationship' : 'bidding',
      active: Boolean(a.active),
      relationshipTagId: a.relationshipTagId ? clampStr(a.relationshipTagId, 20) : '',
      subjectUid: a.subjectUid ? clampStr(a.subjectUid, 128) : '',
      subjectName: a.subjectName ? clampStr(a.subjectName, 50) : '',
      subjectPhoto: clampRemotePhoto(a.subjectPhoto),
      partnerBUid: a.partnerBUid ? clampStr(a.partnerBUid, 128) : '',
      partnerBName: a.partnerBName ? clampStr(a.partnerBName, 50) : '',
      partnerBPhoto: clampRemotePhoto(a.partnerBPhoto),
      relationshipExp: Math.max(0, Math.min(1000000000, Math.floor(a.relationshipExp || 0))),
      itemName: clampStr(a.itemName || 'BFF Relationship Tag', 60) || 'BFF Relationship Tag',
      startingBid: Math.max(0, Math.min(1000000, Math.floor(a.startingBid || 0))),
      currentBid: Math.max(0, Math.min(10000000, Math.floor(a.currentBid || 0))),
      highestBidderUid: a.highestBidderUid ? clampStr(a.highestBidderUid, 128) : '',
      highestBidderName: a.highestBidderName ? clampStr(a.highestBidderName, 50) : '',
      highestBidderPhoto: clampRemotePhoto(a.highestBidderPhoto),
      startedBy: a.startedBy ? clampStr(a.startedBy, 50) : '',
      endedAt: typeof a.endedAt === 'number' && a.endedAt >= 0 ? Math.floor(a.endedAt) : 0,
    };
  }
  try {
    await setDoc(doc(db, 'rooms', safeRoomId), payload, { merge: true });
  } catch {
    // Non-blocking room live sync
  }
}

export async function setRoomPresence(params: {
  roomId: string;
  uid: string;
  displayName: string;
  photoURL?: string;
  seatIndex: number;
  muted: boolean;
  isOwner: boolean;
  vipLevel: number;
  enteredAt?: number;
  hasMemberBadge?: boolean;
  memberLevel?: number;
}): Promise<void> {
  const safeRoomId = params.roomId.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
  if (!safeRoomId || !params.uid) return;
  const payload: Record<string, unknown> = {
    uid: params.uid,
    roomId: safeRoomId,
    displayName: clampStr(params.displayName, 50) || 'Member',
    seatIndex: Math.max(-1, Math.min(10, Math.floor(params.seatIndex))),
    muted: Boolean(params.muted),
    isOwner: Boolean(params.isOwner),
    vipLevel: Math.max(0, Math.min(12, Math.floor(params.vipLevel || 0))),
    lastActiveAt: Date.now(),
  };
  if (typeof params.enteredAt === 'number' && params.enteredAt > 0) {
    payload.enteredAt = Math.floor(params.enteredAt);
  }
  if (typeof params.hasMemberBadge === 'boolean') {
    payload.hasMemberBadge = params.hasMemberBadge;
  }
  if (typeof params.memberLevel === 'number' && params.memberLevel >= 0) {
    payload.memberLevel = Math.max(0, Math.min(20, Math.floor(params.memberLevel)));
  }
  if (params.photoURL && !params.photoURL.startsWith('data:') && params.photoURL.length <= 400) {
    payload.photoURL = params.photoURL;
  }
  try {
    await setDoc(doc(db, 'rooms', safeRoomId, 'presence', params.uid), payload);
  } catch {
    // Non-blocking presence update
  }
}

export async function removeRoomPresence(roomId: string, uid: string): Promise<void> {
  const safeRoomId = roomId.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
  if (!safeRoomId || !uid) return;
  try {
    await deleteDoc(doc(db, 'rooms', safeRoomId, 'presence', uid));
  } catch {
    // Non-blocking cleanup
  }
}

export function subscribeToRoomPresence(
  roomId: string,
  onData: (members: RoomPresence[]) => void,
): Unsubscribe {
  const safeRoomId = roomId.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
  if (!safeRoomId) return () => {};
  const q = query(
    collection(db, 'rooms', safeRoomId, 'presence'),
    where('roomId', '==', safeRoomId),
    limit(60),
  );
  return resilientOnSnapshot('Room presence', (markHealthy, onErr) =>
    onSnapshot(
      q,
      (snap) => {
        markHealthy();
        const list: RoomPresence[] = snap.docs.map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            uid: String(data.uid || d.id),
            roomId: String(data.roomId || safeRoomId),
            displayName: String(data.displayName || 'Member'),
            photoURL: typeof data.photoURL === 'string' ? data.photoURL : undefined,
            seatIndex: typeof data.seatIndex === 'number' ? data.seatIndex : -1,
            muted: Boolean(data.muted),
            isOwner: Boolean(data.isOwner),
            vipLevel: typeof data.vipLevel === 'number' ? data.vipLevel : 0,
            enteredAt: typeof data.enteredAt === 'number' ? data.enteredAt : undefined,
            hasMemberBadge: typeof data.hasMemberBadge === 'boolean' ? data.hasMemberBadge : undefined,
            memberLevel: typeof data.memberLevel === 'number' ? data.memberLevel : undefined,
            lastActiveAt: Number(data.lastActiveAt || 0),
          };
        });
        onData(list);
      },
      onErr,
    ),
  );
}

export interface CloudFamilyChatMessage {
  id: string;
  familyId: string;
  senderUid: string;
  senderName: string;
  senderPhoto?: string;
  senderCharmLevel?: number;
  taggedName?: string;
  taggedUid?: string;
  text: string;
  kind: 'chat' | 'system' | 'gift';
  createdAt: number;
}

export async function postFamilyChatMessage(params: {
  familyId: string;
  senderUid: string;
  senderName: string;
  senderPhoto?: string;
  senderCharmLevel?: number;
  taggedName?: string;
  taggedUid?: string;
  text: string;
  kind?: 'chat' | 'system' | 'gift';
  customMessageId?: string;
}): Promise<CloudFamilyChatMessage> {
  const safeFamilyId = params.familyId.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
  if (!safeFamilyId) throw new Error('Invalid family ID.');
  const cleanCustom = params.customMessageId
    ? params.customMessageId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 72)
    : '';
  const messageId = cleanCustom || makeSafeId('fmsg');
  const safeText = clampStr(params.text, 300);
  if (!safeText) throw new Error('Message cannot be empty.');
  const safeSenderName = clampStr(params.senderName, 50) || 'Member';
  const safeKind = params.kind === 'system' || params.kind === 'gift' ? params.kind : 'chat';

  const payload: Record<string, unknown> = {
    messageId,
    familyId: safeFamilyId,
    senderUid: params.senderUid,
    senderName: safeSenderName,
    text: safeText,
    kind: safeKind,
    createdAt: serverTimestamp(),
  };
  if (params.senderPhoto && !params.senderPhoto.startsWith('data:')) {
    payload.senderPhoto = clampStr(params.senderPhoto, 480);
  }
  if (typeof params.senderCharmLevel === 'number' && Number.isFinite(params.senderCharmLevel)) {
    payload.senderCharmLevel = Math.max(0, Math.min(100, Math.floor(params.senderCharmLevel)));
  }
  if (params.taggedName) {
    payload.taggedName = clampStr(params.taggedName, 50);
  }
  if (params.taggedUid) {
    payload.taggedUid = clampStr(params.taggedUid, 128);
  }

  try {
    await setDoc(doc(db, 'families', safeFamilyId, 'messages', messageId), payload);
    return {
      id: messageId,
      familyId: safeFamilyId,
      senderUid: params.senderUid,
      senderName: safeSenderName,
      senderPhoto: typeof payload.senderPhoto === 'string' ? payload.senderPhoto : undefined,
      senderCharmLevel: typeof payload.senderCharmLevel === 'number' ? payload.senderCharmLevel : undefined,
      taggedName: typeof payload.taggedName === 'string' ? payload.taggedName : undefined,
      taggedUid: typeof payload.taggedUid === 'string' ? payload.taggedUid : undefined,
      text: safeText,
      kind: safeKind,
      createdAt: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `families/${safeFamilyId}/messages/${messageId}`);
  }
}

export function subscribeToFamilyChatMessages(
  familyId: string,
  onMessages: (messages: CloudFamilyChatMessage[]) => void,
): Unsubscribe {
  const safeFamilyId = familyId.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
  if (!safeFamilyId) return () => {};
  const q = query(
    collection(db, 'families', safeFamilyId, 'messages'),
    orderBy('createdAt', 'desc'),
    limit(80),
  );
  return resilientOnSnapshot('Family chat', (markHealthy, onErr) =>
    onSnapshot(
      q,
      (snap) => {
        markHealthy();
        const list: CloudFamilyChatMessage[] = snap.docs
          .map((d) => {
            const data = d.data({ serverTimestamps: 'estimate' }) as Record<string, unknown>;
            const rawKind = String(data.kind || 'chat');
            const kind: 'chat' | 'system' | 'gift' =
              rawKind === 'system' || rawKind === 'gift' ? rawKind : 'chat';
            return {
              id: String(data.messageId || d.id),
              familyId: String(data.familyId || safeFamilyId),
              senderUid: String(data.senderUid || ''),
              senderName: String(data.senderName || 'Member'),
              senderPhoto: typeof data.senderPhoto === 'string' ? data.senderPhoto : undefined,
              senderCharmLevel:
                typeof data.senderCharmLevel === 'number' ? data.senderCharmLevel : undefined,
              taggedName: typeof data.taggedName === 'string' ? data.taggedName : undefined,
              taggedUid: typeof data.taggedUid === 'string' ? data.taggedUid : undefined,
              text: String(data.text || ''),
              kind,
              createdAt: tsToMs(data.createdAt) || Date.now(),
            };
          })
          .sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id));
        onMessages(list);
      },
      onErr,
    ),
  );
}

// =========================================================================
// User Support Tickets Listener, Chat Reports & Persistent World Chat
// =========================================================================

export function subscribeMySupportTickets(
  uid: string,
  onTickets: (tickets: SupportTicket[]) => void,
): Unsubscribe {
  const safeUid = uid.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  if (!safeUid) {
    onTickets([]);
    return () => {};
  }
  const q = query(
    collection(db, 'supportTickets'),
    where('uid', '==', safeUid),
    limit(50),
  );
  return resilientOnSnapshot('My support messages', (markHealthy, onErr) =>
    onSnapshot(
      q,
      (snap) => {
        markHealthy();
        const list: SupportTicket[] = snap.docs
          .map((d) => {
            const data = d.data({ serverTimestamps: 'estimate' }) as Record<string, unknown>;
            return {
              ticketId: String(data.ticketId || d.id),
              uid: String(data.uid || ''),
              displayName: String(data.displayName || 'Member'),
              email: typeof data.email === 'string' ? data.email : undefined,
              message: String(data.message || ''),
              status: (data.status as 'pending' | 'resolved') || 'pending',
              createdAt: tsToMs(data.createdAt) || Date.now(),
              adminReply: typeof data.adminReply === 'string' ? data.adminReply : undefined,
            };
          })
          .sort((a, b) => a.createdAt - b.createdAt || a.ticketId.localeCompare(b.ticketId));
        onTickets(list);
      },
      onErr,
    ),
  );
}

export async function submitChatReport(params: {
  reporter: UserAccount;
  source: ChatReport['source'];
  messageText: string;
  reason: string;
  targetUid?: string;
  targetName?: string;
  roomId?: string;
  messageId?: string;
}): Promise<ChatReport> {
  const reportId = makeSafeId('rep');
  const safeReason = clampStr(params.reason, 280);
  const safeMessageText = clampStr(params.messageText, 500) || '[Reported conversation]';
  if (!safeReason) throw new Error('Please provide a reason for this report.');

  const payload: Record<string, unknown> = {
    reportId,
    source: params.source,
    messageText: safeMessageText,
    reason: safeReason,
    reporterUid: params.reporter.uid,
    reporterName: clampStr(params.reporter.displayName, 50) || 'Member',
    status: 'open',
    createdAt: serverTimestamp(),
  };
  if (params.targetUid) payload.targetUid = clampStr(params.targetUid, 128);
  if (params.targetName) payload.targetName = clampStr(params.targetName, 50);
  if (params.roomId) payload.roomId = clampStr(params.roomId, 80);
  if (params.messageId) payload.messageId = clampStr(params.messageId, 80);

  try {
    await setDoc(doc(db, 'chatReports', reportId), payload);
    return {
      reportId,
      source: params.source,
      targetUid: params.targetUid,
      targetName: params.targetName,
      roomId: params.roomId,
      messageId: params.messageId,
      messageText: safeMessageText,
      reason: safeReason,
      reporterUid: params.reporter.uid,
      reporterName: String(payload.reporterName),
      status: 'open',
      createdAt: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `chatReports/${reportId}`);
  }
}

export async function fetchAllChatReportsAdmin(): Promise<ChatReport[]> {
  try {
    const q = query(
      collection(db, 'chatReports'),
      where('status', 'in', ['open', 'resolved', 'dismissed']),
      limit(120),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data({ serverTimestamps: 'estimate' }) as Record<string, unknown>;
        return {
          reportId: String(data.reportId || d.id),
          source: (data.source as ChatReport['source']) || 'room',
          targetUid: typeof data.targetUid === 'string' ? data.targetUid : undefined,
          targetName: typeof data.targetName === 'string' ? data.targetName : undefined,
          roomId: typeof data.roomId === 'string' ? data.roomId : undefined,
          messageId: typeof data.messageId === 'string' ? data.messageId : undefined,
          messageText: String(data.messageText || ''),
          reason: String(data.reason || ''),
          reporterUid: String(data.reporterUid || ''),
          reporterName: String(data.reporterName || 'Member'),
          status: (data.status as ChatReport['status']) || 'open',
          adminNote: typeof data.adminNote === 'string' ? data.adminNote : undefined,
          reviewedByUid: typeof data.reviewedByUid === 'string' ? data.reviewedByUid : undefined,
          createdAt: tsToMs(data.createdAt) || Date.now(),
          updatedAt: tsToMs(data.updatedAt),
        };
      })
      .sort((a, b) => b.createdAt - a.createdAt);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'chatReports');
  }
}

export async function updateChatReportStatusAdmin(params: {
  reportId: string;
  status: 'resolved' | 'dismissed' | 'open';
  reviewedByUid: string;
  adminNote?: string;
}): Promise<void> {
  try {
    const payload: Record<string, unknown> = {
      status: params.status,
      reviewedByUid: params.reviewedByUid,
      updatedAt: serverTimestamp(),
    };
    if (params.adminNote && params.adminNote.trim()) {
      payload.adminNote = clampStr(params.adminNote, 240);
    }
    await updateDoc(doc(db, 'chatReports', params.reportId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `chatReports/${params.reportId}`);
  }
}

export function createWorldMessageId(): string {
  return makeSafeId('wmsg');
}

export async function postWorldChatMessage(params: {
  sender: UserAccount;
  text: string;
  kind?: WorldMessage['kind'];
  vipLevel?: number;
  roomId?: string;
  roomTitle?: string;
  customMessageId?: string;
}): Promise<WorldMessage> {
  const cleanCustom = params.customMessageId
    ? params.customMessageId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 72)
    : '';
  const messageId = cleanCustom || createWorldMessageId();
  const safeText = clampStr(params.text, 300);
  if (!safeText) throw new Error('Message cannot be empty.');
  const safeSenderName = clampStr(params.sender.displayName, 50) || 'Player';
  const safeKind: WorldMessage['kind'] =
    params.kind === 'room_invite' || params.kind === 'game' || params.kind === 'system'
      ? params.kind
      : 'chat';

  const payload: Record<string, unknown> = {
    messageId,
    senderUid: params.sender.uid,
    senderName: safeSenderName,
    kind: safeKind,
    text: safeText,
    createdAt: serverTimestamp(),
  };
  if (params.sender.photoURL && !params.sender.photoURL.startsWith('data:')) {
    payload.senderPhoto = clampStr(params.sender.photoURL, 480);
  }
  if (typeof params.vipLevel === 'number' && Number.isFinite(params.vipLevel)) {
    payload.vipLevel = Math.max(0, Math.min(12, Math.floor(params.vipLevel)));
  }
  if (params.roomId) {
    payload.roomId = clampStr(params.roomId, 80);
  }
  if (params.roomTitle) {
    payload.roomTitle = clampStr(params.roomTitle, 80);
  }

  try {
    await setDoc(doc(db, 'worldMessages', messageId), payload);
    return {
      id: messageId,
      senderUid: params.sender.uid,
      senderName: safeSenderName,
      senderPhoto: typeof payload.senderPhoto === 'string' ? payload.senderPhoto : undefined,
      vipLevel: typeof payload.vipLevel === 'number' ? payload.vipLevel : undefined,
      kind: safeKind,
      text: safeText,
      roomId: typeof payload.roomId === 'string' ? payload.roomId : undefined,
      roomTitle: typeof payload.roomTitle === 'string' ? payload.roomTitle : undefined,
      createdAt: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `worldMessages/${messageId}`);
  }
}

export function subscribeToWorldChatMessages(
  onMessages: (messages: WorldMessage[]) => void,
): Unsubscribe {
  const cutoff = Timestamp.fromMillis(Date.now() - 14 * 24 * 60 * 60 * 1000);
  const q = query(
    collection(db, 'worldMessages'),
    where('createdAt', '>=', cutoff),
    orderBy('createdAt', 'desc'),
    limit(80),
  );
  return resilientOnSnapshot('World chat', (markHealthy, onErr) =>
    onSnapshot(
      q,
      (snap) => {
        markHealthy();
        const list: WorldMessage[] = snap.docs
          .map((d) => {
            const data = d.data({ serverTimestamps: 'estimate' }) as Record<string, unknown>;
            const rawKind = String(data.kind || 'chat');
            const kind: WorldMessage['kind'] =
              rawKind === 'room_invite' || rawKind === 'game' || rawKind === 'system'
                ? rawKind
                : 'chat';
            return {
              id: String(data.messageId || d.id),
              senderUid: String(data.senderUid || ''),
              senderName: String(data.senderName || 'Player'),
              senderPhoto: typeof data.senderPhoto === 'string' ? data.senderPhoto : undefined,
              vipLevel: typeof data.vipLevel === 'number' ? data.vipLevel : undefined,
              kind,
              text: String(data.text || ''),
              roomId: typeof data.roomId === 'string' ? data.roomId : undefined,
              roomTitle: typeof data.roomTitle === 'string' ? data.roomTitle : undefined,
              createdAt: tsToMs(data.createdAt) || Date.now(),
              pending: Boolean(d.metadata?.hasPendingWrites),
            };
          })
          .sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id));
        onMessages(list);
      },
      onErr,
    ),
  );
}


