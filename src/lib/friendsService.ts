import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from '@firebase/firestore';
import { format10DigitId, getCharmLevel } from './catalog';
import { db } from './firebase';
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
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as { toMillis: () => number }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  return Date.now();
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
    giftsSentCount: Number(data.giftsSentCount || 0),
    giftsReceivedCount: Number(data.giftsReceivedCount || 0),
    bio: typeof data.bio === 'string' ? data.bio : '',
    familyId: typeof data.familyId === 'string' && data.familyId ? data.familyId : undefined,
    familyTag: typeof data.familyTag === 'string' && data.familyTag ? data.familyTag : undefined,
    familyName: typeof data.familyName === 'string' && data.familyName ? data.familyName : undefined,
    familyLevel: typeof data.familyLevel === 'number' ? data.familyLevel : undefined,
    familyWeeklyTag:
      typeof data.familyWeeklyTag === 'string' && data.familyWeeklyTag ? data.familyWeeklyTag : undefined,
    vipActive: Boolean(data.vipActive),
    vipLevel: typeof data.vipLevel === 'number' ? data.vipLevel : undefined,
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
    const snap = await getDocs(query(collection(db, 'publicProfiles'), limit(150)));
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
