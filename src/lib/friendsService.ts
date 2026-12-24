import {
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from '@firebase/firestore';
import { format10DigitId, getCharmLevel } from './catalog';
import { db, resilientOnSnapshot } from './firebase';
import type { PublicProfile } from '../types';

export type FriendRequestStatus = 'pending' | 'accepted' | 'declined';

export interface FriendRequestRecord {
  requestId: string;
  fromUid: string;
  fromName: string;
  fromPhoto?: string;
  toUid: string;
  toName: string;
  toPhoto?: string;
  status: FriendRequestStatus;
  createdAt: number;
  updatedAt: number;
}

function tsToMs(val: unknown): number {
  if (typeof val === 'number') return val;
  if (
    val &&
    typeof val === 'object' &&
    'toMillis' in val &&
    typeof (val as { toMillis: () => number }).toMillis === 'function'
  ) {
    return (val as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

function optionalTsToMs(val: unknown): number | undefined {
  if (typeof val === 'number' && Number.isFinite(val) && val > 0) return val;
  if (
    val &&
    typeof val === 'object' &&
    'toMillis' in val &&
    typeof (val as { toMillis: () => number }).toMillis === 'function'
  ) {
    const ms = (val as { toMillis: () => number }).toMillis();
    return Number.isFinite(ms) && ms > 0 ? ms : undefined;
  }
  return undefined;
}

export function buildFriendRequestId(a: string, b: string): string {
  const [first, second] = [a, b].sort();
  return `${first}__${second}`.slice(0, 120);
}

function safePhoto(url?: string): string {
  if (!url) return '';
  if (url.startsWith('data:')) return '';
  return url.slice(0, 480);
}

function parseDoc(id: string, data: Record<string, unknown>): FriendRequestRecord {
  return {
    requestId: String(data.requestId || id),
    fromUid: String(data.fromUid || ''),
    fromName: String(data.fromName || 'Player'),
    fromPhoto: typeof data.fromPhoto === 'string' && data.fromPhoto ? data.fromPhoto : undefined,
    toUid: String(data.toUid || ''),
    toName: String(data.toName || 'Player'),
    toPhoto: typeof data.toPhoto === 'string' && data.toPhoto ? data.toPhoto : undefined,
    status: (data.status === 'accepted' || data.status === 'declined' ? data.status : 'pending') as FriendRequestStatus,
    createdAt: tsToMs(data.createdAt),
    updatedAt: tsToMs(data.updatedAt),
  };
}

export async function fetchFriendConnections(uid: string): Promise<FriendRequestRecord[]> {
  if (!uid) return [];
  try {
    const [sentSnap, receivedSnap] = await Promise.all([
      getDocs(query(collection(db, 'friendRequests'), where('fromUid', '==', uid), limit(100))),
      getDocs(query(collection(db, 'friendRequests'), where('toUid', '==', uid), limit(100))),
    ]);
    const map = new Map<string, FriendRequestRecord>();
    for (const d of [...sentSnap.docs, ...receivedSnap.docs]) {
      const rec = parseDoc(d.id, d.data() as Record<string, unknown>);
      map.set(rec.requestId, rec);
    }
    return Array.from(map.values()).sort((a, b) => b.updatedAt - a.updatedAt);
  } catch (err) {
    console.warn('Could not load friend connections:', err);
    return [];
  }
}

export async function sendFriendRequest(params: {
  fromUid: string;
  fromName: string;
  fromPhoto?: string;
  toUid: string;
  toName: string;
  toPhoto?: string;
}): Promise<{ ok: boolean; status: 'sent' | 'accepted' | 'already' | 'error'; message: string }> {
  if (!params.fromUid || !params.toUid || params.fromUid === params.toUid) {
    return { ok: false, status: 'error', message: 'You cannot add yourself.' };
  }
  const requestId = buildFriendRequestId(params.fromUid, params.toUid);
  const ref = doc(db, 'friendRequests', requestId);

  try {
    const existingList = await fetchFriendConnections(params.fromUid);
    const existing = existingList.find((r) => r.requestId === requestId);
    if (existing) {
      if (existing.status === 'accepted') {
        return { ok: true, status: 'already', message: `Already friends with ${params.toName}!` };
      }
      if (existing.status === 'pending' && existing.toUid === params.fromUid) {
        await updateDoc(ref, {
          status: 'accepted',
          toName: params.fromName.slice(0, 58),
          toPhoto: safePhoto(params.fromPhoto),
          updatedAt: serverTimestamp(),
        });
        return { ok: true, status: 'accepted', message: `Accepted ${params.toName}'s friend request!` };
      }
      if (existing.status === 'pending' && existing.fromUid === params.fromUid) {
        return { ok: true, status: 'already', message: 'Friend request already sent.' };
      }
      // Re-open declined request
      await deleteDoc(ref);
    }

    await setDoc(ref, {
      requestId,
      fromUid: params.fromUid,
      fromName: (params.fromName || 'Player').slice(0, 58),
      fromPhoto: safePhoto(params.fromPhoto),
      toUid: params.toUid,
      toName: (params.toName || 'Player').slice(0, 58),
      toPhoto: safePhoto(params.toPhoto),
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { ok: true, status: 'sent', message: `Friend request sent to ${params.toName}!` };
  } catch (err) {
    console.warn('sendFriendRequest failed:', err);
    return { ok: false, status: 'error', message: 'Could not send friend request right now.' };
  }
}

export async function respondToFriendRequest(
  requestId: string,
  decision: 'accepted' | 'declined',
): Promise<boolean> {
  try {
    await updateDoc(doc(db, 'friendRequests', requestId), {
      status: decision,
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (err) {
    console.warn('respondToFriendRequest failed:', err);
    return false;
  }
}

export async function removeFriendConnection(requestId: string): Promise<boolean> {
  try {
    await deleteDoc(doc(db, 'friendRequests', requestId));
    return true;
  } catch (err) {
    console.warn('removeFriendConnection failed:', err);
    return false;
  }
}

export function getRelationshipWithUser(
  connections: FriendRequestRecord[],
  myUid: string,
  otherUid: string,
): { state: 'none' | 'friends' | 'outgoing' | 'incoming'; requestId?: string } {
  const rec = connections.find(
    (c) =>
      (c.fromUid === myUid && c.toUid === otherUid) ||
      (c.toUid === myUid && c.fromUid === otherUid),
  );
  if (!rec || rec.status === 'declined') return { state: 'none' };
  if (rec.status === 'accepted') return { state: 'friends', requestId: rec.requestId };
  if (rec.fromUid === myUid) return { state: 'outgoing', requestId: rec.requestId };
  return { state: 'incoming', requestId: rec.requestId };
}

export function findProfilesByQuery(
  rawQuery: string,
  leaderboard: PublicProfile[],
  myUid?: string,
): PublicProfile[] {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return [];
  const digits = q.replace(/\D/g, '');
  return leaderboard.filter((p) => {
    if (myUid && p.uid === myUid) return false;
    const shortId = format10DigitId(p.uid);
    if (digits && (shortId === digits || shortId.includes(digits))) return true;
    if (p.uid.toLowerCase() === q || p.uid.toLowerCase().includes(q)) return true;
    if (p.displayName.toLowerCase().includes(q)) return true;
    return false;
  });
}

function parsePublicProfileDoc(id: string, data: Record<string, unknown>): PublicProfile {
  const charmPoints = Number(data.charmPoints || 0);
  return {
    uid: String(data.uid || id),
    displayName: String(data.displayName || 'Lio Member'),
    photoURL: typeof data.photoURL === 'string' && data.photoURL ? data.photoURL : undefined,
    charmPoints,
    charmLevel: Number(data.charmLevel || getCharmLevel(charmPoints)),
    charmDateKey: typeof data.charmDateKey === 'string' ? data.charmDateKey : undefined,
    dailyCharmPoints: Number(data.dailyCharmPoints || 0),
    yesterdayCharmPoints: Number(data.yesterdayCharmPoints || 0),
    celebrityDates: Array.isArray(data.celebrityDates)
      ? data.celebrityDates.filter((d): d is string => typeof d === 'string')
      : undefined,
    vipCelebrityDates: Array.isArray(data.vipCelebrityDates)
      ? data.vipCelebrityDates.filter((d): d is string => typeof d === 'string')
      : undefined,
    giftsSentCount: Number(data.giftsSentCount || 0),
    giftsReceivedCount: Number(data.giftsReceivedCount || 0),
    bio: typeof data.bio === 'string' ? data.bio : '',
    familyId: typeof data.familyId === 'string' && data.familyId ? data.familyId : undefined,
    familyTag: typeof data.familyTag === 'string' && data.familyTag ? data.familyTag : undefined,
    familyName: typeof data.familyName === 'string' && data.familyName ? data.familyName : undefined,
    familyLevel: typeof data.familyLevel === 'number' ? data.familyLevel : undefined,
    familyWeeklyTag:
      typeof data.familyWeeklyTag === 'string' && data.familyWeeklyTag ? data.familyWeeklyTag : undefined,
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
  };
}

export async function searchPublicProfilesInDb(
  rawQuery: string,
  myUid?: string,
): Promise<PublicProfile[]> {
  const trimmed = rawQuery.trim();
  if (!trimmed) return [];
  const results = new Map<string, PublicProfile>();
  try {
    const snap = await getDocs(
      query(collection(db, 'publicProfiles'), where('charmPoints', '>=', 0), limit(150)),
    );
    for (const d of snap.docs) {
      const parsed = parsePublicProfileDoc(d.id, d.data() as Record<string, unknown>);
      results.set(parsed.uid, parsed);
    }
    const cleanUid = trimmed.replace(/[^a-zA-Z0-9_-]/g, '');
    if (cleanUid.length >= 6 && !results.has(cleanUid)) {
      const exact = await getDoc(doc(db, 'publicProfiles', cleanUid));
      if (exact.exists()) {
        const parsed = parsePublicProfileDoc(exact.id, exact.data() as Record<string, unknown>);
        results.set(parsed.uid, parsed);
      }
    }
  } catch (err) {
    console.warn('searchPublicProfilesInDb failed:', err);
  }
  return findProfilesByQuery(trimmed, Array.from(results.values()), myUid);
}

export interface DirectMessageRecord {
  messageId: string;
  conversationId: string;
  fromUid: string;
  toUid: string;
  senderUid: string;
  senderName: string;
  senderPhoto?: string;
  text: string;
  isRecalled?: boolean;
  recalledAt?: number;
  deliveredAt?: number;
  seenAt?: number;
  deletedForUids?: string[];
  createdAt: number;
  updatedAt: number;
  pending?: boolean;
}

export function createDirectMessageId(): string {
  const msgNonce = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  return `dm_${msgNonce}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
}

export async function sendDirectMessage(params: {
  senderUid: string;
  senderName: string;
  senderPhoto?: string;
  recipientUid: string;
  text: string;
  messageId?: string;
}): Promise<DirectMessageRecord> {
  const trimmed = params.text.trim().slice(0, 1000);
  if (!trimmed) throw new Error('Message cannot be empty.');
  if (!params.senderUid || !params.recipientUid || params.senderUid === params.recipientUid) {
    throw new Error('Cannot send message to this user.');
  }
  const conversationId = buildFriendRequestId(params.senderUid, params.recipientUid);
  const cleanId = params.messageId
    ? params.messageId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80)
    : '';
  const messageId = cleanId || createDirectMessageId();
  const ref = doc(db, 'directMessages', messageId);

  const safeSenderName = (params.senderName || '').trim().slice(0, 50) || 'Player';
  const payload = {
    messageId,
    conversationId,
    fromUid: params.senderUid,
    toUid: params.recipientUid,
    senderUid: params.senderUid,
    senderName: safeSenderName,
    senderPhoto: safePhoto(params.senderPhoto),
    text: trimmed,
    isRecalled: false,
    deletedForUids: [],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  await setDoc(ref, payload);

  return {
    messageId,
    conversationId,
    fromUid: params.senderUid,
    toUid: params.recipientUid,
    senderUid: params.senderUid,
    senderName: safeSenderName,
    senderPhoto: params.senderPhoto,
    text: trimmed,
    isRecalled: false,
    deletedForUids: [],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
}

export interface DirectConversationSummary {
  partnerUid: string;
  partnerName: string;
  partnerPhoto?: string;
  lastMessageText: string;
  lastMessageTime: number;
  lastSenderUid: string;
  unreadCount: number;
  lastDeliveredAt?: number;
  lastSeenAt?: number;
}

function parseDirectMessageDoc(
  d: {
    id: string;
    data: (options?: { serverTimestamps?: 'estimate' | 'previous' | 'none' }) => Record<string, unknown>;
    metadata?: { hasPendingWrites?: boolean };
  },
  conversationIdFallback?: string,
): DirectMessageRecord {
  const data = d.data({ serverTimestamps: 'estimate' });
  const deletedFor = Array.isArray(data.deletedForUids) ? (data.deletedForUids as string[]) : [];
  return {
    messageId: String(data.messageId || d.id),
    conversationId: String(data.conversationId || conversationIdFallback || ''),
    fromUid: String(data.fromUid || ''),
    toUid: String(data.toUid || ''),
    senderUid: String(data.senderUid || ''),
    senderName: String(data.senderName || 'Player'),
    senderPhoto: typeof data.senderPhoto === 'string' && data.senderPhoto ? data.senderPhoto : undefined,
    text: String(data.text || ''),
    isRecalled: Boolean(data.isRecalled),
    recalledAt: data.recalledAt ? optionalTsToMs(data.recalledAt) : undefined,
    deliveredAt: optionalTsToMs(data.deliveredAt),
    seenAt: optionalTsToMs(data.seenAt),
    deletedForUids: deletedFor,
    createdAt: tsToMs(data.createdAt),
    updatedAt: tsToMs(data.updatedAt),
    pending: Boolean(d.metadata?.hasPendingWrites),
  };
}

export function subscribeToDirectMessages(
  userUid: string,
  recipientUid: string,
  onData: (messages: DirectMessageRecord[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  if (!userUid || !recipientUid) {
    onData([]);
    return () => {};
  }

  const conversationId = buildFriendRequestId(userUid, recipientUid);
  let sentList: DirectMessageRecord[] = [];
  let receivedList: DirectMessageRecord[] = [];

  const emit = () => {
    const map = new Map<string, DirectMessageRecord>();
    for (const m of sentList) map.set(m.messageId, m);
    for (const m of receivedList) map.set(m.messageId, m);

    const merged = Array.from(map.values())
      .filter((m) => {
        const deletedFor = m.deletedForUids || [];
        return !deletedFor.includes(userUid);
      })
      .sort((a, b) => a.createdAt - b.createdAt || a.messageId.localeCompare(b.messageId));

    onData(merged);
  };

  const sentQuery = query(
    collection(db, 'directMessages'),
    where('fromUid', '==', userUid),
    where('toUid', '==', recipientUid),
    limit(1000),
  );

  const receivedQuery = query(
    collection(db, 'directMessages'),
    where('fromUid', '==', recipientUid),
    where('toUid', '==', userUid),
    limit(1000),
  );

  const unsubSent = resilientOnSnapshot(
    'Direct messages sent',
    (markHealthy, onErr) =>
      onSnapshot(
        sentQuery,
        (snap) => {
          markHealthy();
          sentList = snap.docs.map((d) => parseDirectMessageDoc(d, conversationId));
          emit();
        },
        onErr,
      ),
    onError,
  );

  const unsubReceived = resilientOnSnapshot(
    'Direct messages received',
    (markHealthy, onErr) =>
      onSnapshot(
        receivedQuery,
        (snap) => {
          markHealthy();
          receivedList = snap.docs.map((d) => parseDirectMessageDoc(d, conversationId));
          emit();
        },
        onErr,
      ),
    onError,
  );

  return () => {
    unsubSent();
    unsubReceived();
  };
}

const deliveredAttemptedIds = new Set<string>();
const seenAttemptedIds = new Set<string>();

export async function markDirectMessagesDelivered(
  recipientUid: string,
  messages: DirectMessageRecord[],
): Promise<void> {
  if (!recipientUid) return;
  const targets = messages.filter(
    (m) =>
      m.toUid === recipientUid &&
      !m.deliveredAt &&
      !m.pending &&
      !deliveredAttemptedIds.has(m.messageId),
  );
  if (targets.length === 0) return;

  const chunk = targets.slice(0, 40);
  chunk.forEach((m) => deliveredAttemptedIds.add(m.messageId));
  try {
    const batch = writeBatch(db);
    for (const m of chunk) {
      batch.update(doc(db, 'directMessages', m.messageId), {
        deliveredAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (err) {
    chunk.forEach((m) => deliveredAttemptedIds.delete(m.messageId));
    console.warn('markDirectMessagesDelivered failed:', err);
  }
}

export async function markDirectMessagesSeen(
  recipientUid: string,
  messages: DirectMessageRecord[],
): Promise<void> {
  if (!recipientUid) return;
  const targets = messages.filter(
    (m) =>
      m.toUid === recipientUid &&
      !m.seenAt &&
      !m.pending &&
      !seenAttemptedIds.has(m.messageId),
  );
  if (targets.length === 0) return;

  const chunk = targets.slice(0, 40);
  chunk.forEach((m) => seenAttemptedIds.add(m.messageId));
  try {
    const batch = writeBatch(db);
    for (const m of chunk) {
      const updatePayload: Record<string, unknown> = {
        seenAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (!m.deliveredAt) {
        updatePayload.deliveredAt = serverTimestamp();
      }
      batch.update(doc(db, 'directMessages', m.messageId), updatePayload);
    }
    await batch.commit();
  } catch (err) {
    chunk.forEach((m) => seenAttemptedIds.delete(m.messageId));
    console.warn('markDirectMessagesSeen failed:', err);
  }
}

export async function fetchPublicProfileBrief(
  uid: string,
): Promise<{ displayName: string; photoURL?: string } | null> {
  if (!uid) return null;
  try {
    const snap = await getDoc(doc(db, 'publicProfiles', uid));
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    return {
      displayName: String(data.displayName || 'Player'),
      photoURL: typeof data.photoURL === 'string' && data.photoURL ? data.photoURL : undefined,
    };
  } catch {
    return null;
  }
}

export function subscribeToRecentConversations(
  currentUserUid: string,
  onData: (conversations: DirectConversationSummary[]) => void,
): Unsubscribe {
  if (!currentUserUid) {
    onData([]);
    return () => {};
  }

  let sentList: DirectMessageRecord[] = [];
  let receivedList: DirectMessageRecord[] = [];

  const emit = () => {
    const map = new Map<string, DirectMessageRecord>();
    for (const m of sentList) map.set(m.messageId, m);
    for (const m of receivedList) map.set(m.messageId, m);

    const activeMessages = Array.from(map.values())
      .filter((m) => {
        const deletedFor = m.deletedForUids || [];
        return !deletedFor.includes(currentUserUid);
      })
      .sort((a, b) => a.createdAt - b.createdAt || a.messageId.localeCompare(b.messageId));

    const convMap = new Map<string, DirectConversationSummary>();

    for (const m of activeMessages) {
      const isMeSender = m.fromUid === currentUserUid;
      const partnerUid = isMeSender ? m.toUid : m.fromUid;
      if (!partnerUid) continue;

      const isIncomingUnread = !isMeSender && !m.seenAt && !m.isRecalled;
      const existing = convMap.get(partnerUid);
      if (!existing) {
        convMap.set(partnerUid, {
          partnerUid,
          partnerName: isMeSender ? 'Player' : m.senderName || 'Player',
          partnerPhoto: isMeSender ? undefined : m.senderPhoto,
          lastMessageText: m.text,
          lastMessageTime: m.createdAt,
          lastSenderUid: m.senderUid,
          unreadCount: isIncomingUnread ? 1 : 0,
          lastDeliveredAt: isMeSender ? m.deliveredAt : undefined,
          lastSeenAt: isMeSender ? m.seenAt : undefined,
        });
      } else {
        if (isIncomingUnread) existing.unreadCount += 1;
        if (m.createdAt >= existing.lastMessageTime) {
          existing.lastMessageText = m.text;
          existing.lastMessageTime = m.createdAt;
          existing.lastSenderUid = m.senderUid;
          existing.lastDeliveredAt = isMeSender ? m.deliveredAt : undefined;
          existing.lastSeenAt = isMeSender ? m.seenAt : undefined;
        }
        if (!isMeSender && (!existing.partnerName || existing.partnerName === 'Player')) {
          existing.partnerName = m.senderName || 'Player';
          if (m.senderPhoto) existing.partnerPhoto = m.senderPhoto;
        }
      }
    }

    const sorted = Array.from(convMap.values()).sort(
      (a, b) => b.lastMessageTime - a.lastMessageTime,
    );
    onData(sorted);
  };

  const sentQuery = query(
    collection(db, 'directMessages'),
    where('fromUid', '==', currentUserUid),
    limit(500),
  );

  const receivedQuery = query(
    collection(db, 'directMessages'),
    where('toUid', '==', currentUserUid),
    limit(500),
  );

  const unsubSent = resilientOnSnapshot('Recent chats sent', (markHealthy, onErr) =>
    onSnapshot(
      sentQuery,
      (snap) => {
        markHealthy();
        sentList = snap.docs.map((d) => parseDirectMessageDoc(d));
        emit();
      },
      onErr,
    ),
  );

  const unsubReceived = resilientOnSnapshot('Recent chats received', (markHealthy, onErr) =>
    onSnapshot(
      receivedQuery,
      (snap) => {
        markHealthy();
        receivedList = snap.docs.map((d) => parseDirectMessageDoc(d));
        void markDirectMessagesDelivered(currentUserUid, receivedList);
        emit();
      },
      onErr,
    ),
  );

  return () => {
    unsubSent();
    unsubReceived();
  };
}

export async function recallDirectMessage(messageId: string): Promise<boolean> {
  try {
    const ref = doc(db, 'directMessages', messageId);
    await updateDoc(ref, {
      isRecalled: true,
      text: 'This message was recalled',
      recalledAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (err) {
    console.warn('recallDirectMessage error:', err);
    return false;
  }
}

export async function deleteDirectMessage(
  messageId: string,
  currentUserUid: string,
  forEveryone = false,
): Promise<boolean> {
  try {
    const ref = doc(db, 'directMessages', messageId);
    if (forEveryone) {
      await deleteDoc(ref);
    } else {
      await updateDoc(ref, {
        deletedForUids: arrayUnion(currentUserUid),
        updatedAt: serverTimestamp(),
      });
    }
    return true;
  } catch (err) {
    console.warn('deleteDirectMessage error:', err);
    return false;
  }
}

export async function clearDirectConversation(
  userUid: string,
  recipientUid: string,
): Promise<boolean> {
  try {
    const [sentSnap, receivedSnap] = await Promise.all([
      getDocs(query(collection(db, 'directMessages'), where('fromUid', '==', userUid), where('toUid', '==', recipientUid), limit(250))),
      getDocs(query(collection(db, 'directMessages'), where('fromUid', '==', recipientUid), where('toUid', '==', userUid), limit(250))),
    ]);
    const allDocs = [...sentSnap.docs, ...receivedSnap.docs];
    if (allDocs.length === 0) return true;
    for (let i = 0; i < allDocs.length; i += 400) {
      const batch = writeBatch(db);
      for (const d of allDocs.slice(i, i + 400)) {
        batch.update(d.ref, {
          deletedForUids: arrayUnion(userUid),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
    return true;
  } catch (err) {
    console.warn('clearDirectConversation error:', err);
    return false;
  }
}
