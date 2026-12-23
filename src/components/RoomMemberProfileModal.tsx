import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  ChevronRight,
  Copy,
  Crown,
  Gift,
  Heart,
  HelpCircle,
  Image as ImageIcon,
  Lock,
  LogOut,
  MessageCircle,
  MessageSquare,
  Radio,
  Send,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  User,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { COVER_IMAGES, format10DigitId, getCharmTierInfo, GIFTS } from '../lib/catalog';
import { getCountryFlag } from '../lib/countries';
import {
  fetchPublicMomentsByUid,
  fetchPublicUserGiftsReceived,
  subscribeToPublicProfile,
} from '../lib/firestoreService';
import { getEffectiveVipLevel, getFrameRingClass, getShopTitleLabel } from '../lib/shopCatalog';
import {
  fetchFriendConnections,
  getRelationshipWithUser,
  sendFriendRequest,
  type FriendRequestRecord,
} from '../lib/friendsService';
import type {
  GiftRecord,
  PublicFamily,
  PublicMoment,
  PublicProfile,
  UserAccount,
  VoiceRoom,
} from '../types';
import { CharmLevelPill } from './CharmBadge';
import { FamilyTagBadge } from './FamilyTagBadge';
import { GiftIcon } from './GiftIcon';
import { getVipNameClass, VipBadge } from './VipBadge';

export interface RoomMemberTarget {
  uid: string;
  displayName: string;
  photoURL?: string;
  vipLevel?: number;
}

type MemberProfileView = 'profile' | 'moments' | 'giftwall' | 'bff' | 'guard' | 'stats';

interface RoomMemberProfileModalProps {
  target: RoomMemberTarget;
  currentUser: UserAccount;
  room?: VoiceRoom;
  rooms?: VoiceRoom[];
  remoteFamilies?: PublicFamily[];
  leaderboard?: PublicProfile[];
  publicProfile?: PublicProfile;
  isCelebrity?: boolean;
  isOwner?: boolean;
  liveRoom?: VoiceRoom | null;
  initialFullView?: boolean;
  canLeaveOwnSeat?: boolean;
  onLeaveOwnSeat?: () => void;
  canModerate?: boolean;
  targetOnSeat?: boolean;
  onRemoveFromSeat?: () => void;
  onKickFromRoom?: () => void;
  onEnterRoom?: (room: VoiceRoom) => void;
  onOpenOwnMainProfile?: () => void;
  onOpenDirectChat?: (target: { uid: string; displayName: string; photoURL?: string }) => void;
  onClose: () => void;
  onSendGift: (target: RoomMemberTarget) => void;
  onFlirt?: (target: RoomMemberTarget) => void;
  onToast?: (msg: string) => void;
}

interface GuardEntry {
  uid: string;
  name: string;
  photoURL: string;
  charmGifted: number;
  giftCount: number;
}

interface PublicBffCard {
  id: string;
  name: string;
  photo: string;
  level: number;
  theme: 'pink' | 'blue';
  art: 'room' | 'plane';
}

interface ParsedGiftWallSummary {
  total: number;
  star: number;
  byId: Record<string, number>;
}

const LION_LOGO = '/assets/aistudio/75249b58a19241f60e4f5ec4ad3b80c4_895d5d41.jpg';

function getFamilyRoleBadge(role?: string) {
  switch (role) {
    case 'Leader':
      return {
        label: 'Leader',
        Icon: Crown,
        cls: 'bg-gradient-to-r from-[#F59E0B] to-[#D97706] text-white',
      };
    case 'Deputy':
      return {
        label: 'Deputy',
        Icon: ShieldCheck,
        cls: 'bg-gradient-to-r from-[#0EA5E9] to-[#0284C7] text-white',
      };
    case 'Admin':
      return {
        label: 'Admin',
        Icon: Shield,
        cls: 'bg-gradient-to-r from-[#8B5CF6] to-[#6D28D9] text-white',
      };
    default:
      return {
        label: role || 'Member',
        Icon: UserCheck,
        cls: 'bg-[#EEF2F6] text-[#475569]',
      };
  }
}

export function RoomMemberProfileModal({
  target,
  currentUser,
  room,
  rooms = [],
  remoteFamilies = [],
  leaderboard = [],
  publicProfile,
  isCelebrity = false,
  isOwner = false,
  liveRoom,
  initialFullView = false,
  canLeaveOwnSeat = false,
  onLeaveOwnSeat,
  canModerate = false,
  targetOnSeat = false,
  onRemoveFromSeat,
  onKickFromRoom,
  onEnterRoom,
  onOpenOwnMainProfile,
  onOpenDirectChat,
  onClose,
  onSendGift,
  onToast,
}: RoomMemberProfileModalProps) {
  const [fullView, setFullView] = useState<boolean>(initialFullView);
  const [subView, setSubView] = useState<MemberProfileView>('profile');
  const [copied, setCopied] = useState(false);
  const [connections, setConnections] = useState<FriendRequestRecord[]>([]);
  const [adding, setAdding] = useState(false);
  const [fetchedProfile, setFetchedProfile] = useState<PublicProfile | null>(null);
  const [publicMoments, setPublicMoments] = useState<PublicMoment[]>([]);
  const [receivedGifts, setReceivedGifts] = useState<GiftRecord[]>([]);
  const [guardTipOpen, setGuardTipOpen] = useState(false);

  useEffect(() => {
    setFullView(Boolean(initialFullView));
    setSubView('profile');
  }, [initialFullView, target.uid]);

  useEffect(() => {
    setFetchedProfile(null);
    const unsub = subscribeToPublicProfile(target.uid, (prof) => {
      setFetchedProfile(prof);
    });
    return () => {
      unsub();
    };
  }, [target.uid]);

  useEffect(() => {
    if (!fullView) return;
    let alive = true;
    setPublicMoments([]);
    setReceivedGifts([]);
    Promise.all([
      fetchPublicMomentsByUid(target.uid),
      fetchPublicUserGiftsReceived(target.uid),
    ]).then(([moms, gifts]) => {
      if (!alive) return;
      setPublicMoments(moms);
      setReceivedGifts(gifts);
    });
    return () => {
      alive = false;
    };
  }, [fullView, target.uid]);

  const resolvedProfile =
    fetchedProfile ||
    publicProfile ||
    leaderboard.find((p) => p.uid === target.uid) ||
    undefined;
  const isMe = target.uid === currentUser.uid;
  const effectiveVipLevel = useMemo(() => {
    if (resolvedProfile) {
      const exp =
        typeof resolvedProfile.vipExpiresAt === 'number' && resolvedProfile.vipExpiresAt > 0
          ? resolvedProfile.vipExpiresAt
          : null;
      const isExpired = !isOwner && exp !== null && exp <= Date.now();
      if (isExpired) return 0;
      return getEffectiveVipLevel(resolvedProfile);
    }
    if (typeof target.vipLevel === 'number' && target.vipLevel >= 1) {
      return Math.min(12, Math.floor(target.vipLevel));
    }
    return 0;
  }, [resolvedProfile, isOwner, target.vipLevel]);
  const shortId = format10DigitId(target.uid);
  const avatar = resolvedProfile?.photoURL || target.photoURL || LION_LOGO;
  const name = resolvedProfile?.displayName || target.displayName || 'Member';
  const charmPoints = resolvedProfile?.charmPoints ?? (isMe ? currentUser.charmPoints : 0);
  const tier = getCharmTierInfo(charmPoints);
  const rel = getRelationshipWithUser(connections, currentUser.uid, target.uid);
  const activeLiveRoom = liveRoom ?? null;
  const region = resolvedProfile?.region || 'India';
  const gender = resolvedProfile?.gender || '';
  const signature = (resolvedProfile?.bio || '').trim();
  const inFamily = Boolean(resolvedProfile?.familyTag || resolvedProfile?.familyName);
  const roleBadge = getFamilyRoleBadge(resolvedProfile?.familyRole);

  // Match family metadata from remoteFamilies for crest icon/colors
  const matchedFamily = useMemo(() => {
    if (!inFamily) return null;
    if (resolvedProfile?.familyId) {
      const byId = remoteFamilies.find((f) => f.familyId === resolvedProfile.familyId);
      if (byId) return byId;
    }
    if (resolvedProfile?.familyTag) {
      const tag = resolvedProfile.familyTag.toUpperCase();
      return remoteFamilies.find((f) => f.tag?.toUpperCase() === tag) || null;
    }
    return null;
  }, [inFamily, remoteFamilies, resolvedProfile?.familyId, resolvedProfile?.familyTag]);

  const titleLabel = getShopTitleLabel(resolvedProfile?.equippedTitleId, resolvedProfile?.profileTitle);
  const frameRingCls = resolvedProfile?.equippedFrameId ? getFrameRingClass(resolvedProfile.equippedFrameId) : '';

  // Advanced Voice Rooms hosted by this user
  const userRooms = useMemo(() => {
    const list = rooms.filter((r) => r.hostUid === target.uid && r.status === 'active');
    if (list.length === 0 && room && room.hostUid === target.uid) {
      return [room];
    }
    return list.slice(0, 3);
  }, [rooms, room, target.uid]);

  // Moments (prefer live subcollection with full media URLs, fallback to publicProfiles.momentsSummary)
  const displayMoments: PublicMoment[] = useMemo(() => {
    if (publicMoments.length > 0) return publicMoments;
    if (!resolvedProfile?.momentsSummary) return [];
    try {
      const parsed = JSON.parse(resolvedProfile.momentsSummary);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter((item) => item && typeof item === 'object')
        .map((item, idx) => ({
          momentId: String(item.id || `m_${idx}`),
          authorUid: target.uid,
          authorName: name,
          authorPhoto: avatar,
          text: String(item.text || ''),
          mood: String(item.mood || 'Vibing'),
          mediaUrl: typeof item.mediaUrl === 'string' ? item.mediaUrl : undefined,
          likes: Number(item.likes || 0),
          createdAt: Number(item.createdAt || Date.now()),
        }));
    } catch {
      return [];
    }
  }, [publicMoments, resolvedProfile?.momentsSummary, target.uid, name, avatar]);

  const momentsTotalCount = Math.max(
    displayMoments.length,
    Number(resolvedProfile?.momentsCount || 0),
  );

  // Gift Wall (live receivedGifts query + instant fallback to publicProfiles.giftWallSummary)
  const giftWallSummary: ParsedGiftWallSummary = useMemo(() => {
    if (receivedGifts.length > 0) {
      const byId: Record<string, number> = {};
      let total = 0;
      for (const r of receivedGifts) {
        const qty = Number(r.quantity || 1);
        total += qty;
        byId[r.giftTypeId] = (byId[r.giftTypeId] || 0) + qty;
      }
      const typesCount = Object.keys(byId).length;
      return {
        total,
        star: Math.max(typesCount, Math.floor(tier.current.level + total)),
        byId,
      };
    }
    if (resolvedProfile?.giftWallSummary) {
      try {
        const parsed = JSON.parse(resolvedProfile.giftWallSummary) as Partial<ParsedGiftWallSummary>;
        if (parsed && typeof parsed === 'object') {
          const total = Math.max(0, Number(parsed.total || 0));
          const byId: Record<string, number> = {};
          if (parsed.byId && typeof parsed.byId === 'object') {
            for (const [k, v] of Object.entries(parsed.byId)) {
              const num = Number(v || 0);
              if (num > 0) byId[k] = num;
            }
          }
          return {
            total: Math.max(total, resolvedProfile?.giftsReceivedCount || 0),
            star: Math.max(0, Number(parsed.star || 0)),
            byId,
          };
        }
      } catch {
        // ignore parse error
      }
    }
    const fallbackTotal = Number(resolvedProfile?.giftsReceivedCount || 0);
    return {
      total: fallbackTotal,
      star: Math.max(0, Math.floor(tier.current.level + fallbackTotal)),
      byId: {},
    };
  }, [receivedGifts, resolvedProfile?.giftWallSummary, resolvedProfile?.giftsReceivedCount, tier.current.level]);

  const giftWallItems = useMemo(
    () =>
      GIFTS.map((g) => ({
        gift: g,
        count: giftWallSummary.byId[g.id] || 0,
      })),
    [giftWallSummary.byId],
  );

  const featuredGiftId = useMemo(() => {
    if (receivedGifts[0]?.giftTypeId) return receivedGifts[0].giftTypeId;
    const topEntry = Object.entries(giftWallSummary.byId).sort((a, b) => b[1] - a[1])[0];
    return topEntry?.[0] || 'crown';
  }, [receivedGifts, giftWallSummary.byId]);

  // Guard Ranking (live receivedGifts grouped by sender + fallback to publicProfiles.guardsSummary)
  const guardRanking: GuardEntry[] = useMemo(() => {
    if (receivedGifts.length > 0) {
      const map = new Map<string, GuardEntry>();
      const profileMap = new Map(leaderboard.map((p) => [p.uid, p]));
      for (const g of receivedGifts) {
        const senderUid = g.senderUid || 'unknown';
        const existing = map.get(senderUid);
        const prof = profileMap.get(senderUid);
        const gain = Number(g.charmAwarded || g.coinCost || 0);
        if (existing) {
          existing.charmGifted += gain;
          existing.giftCount += Number(g.quantity || 1);
        } else {
          map.set(senderUid, {
            uid: senderUid,
            name: prof?.displayName || g.senderName || 'Supporter',
            photoURL: prof?.photoURL || LION_LOGO,
            charmGifted: gain,
            giftCount: Number(g.quantity || 1),
          });
        }
      }
      return Array.from(map.values()).sort((a, b) => b.charmGifted - a.charmGifted);
    }
    if (resolvedProfile?.guardsSummary) {
      try {
        const parsed = JSON.parse(resolvedProfile.guardsSummary);
        if (Array.isArray(parsed)) {
          const profileMap = new Map(leaderboard.map((p) => [p.uid, p]));
          return parsed
            .filter((item) => item && typeof item === 'object')
            .map((item) => {
              const uid = String(item.uid || '');
              const prof = profileMap.get(uid);
              return {
                uid,
                name: prof?.displayName || String(item.name || 'Supporter'),
                photoURL: prof?.photoURL || String(item.photoURL || LION_LOGO),
                charmGifted: Number(item.charmGifted || 0),
                giftCount: Number(item.giftCount || 1),
              };
            })
            .filter((g) => g.charmGifted > 0)
            .sort((a, b) => b.charmGifted - a.charmGifted);
        }
      } catch {
        // ignore parse error
      }
    }
    return [];
  }, [receivedGifts, resolvedProfile?.guardsSummary, leaderboard]);

  // BFF / Partner cards from resolvedProfile
  const displayBffCards: PublicBffCard[] = useMemo(() => {
    if (resolvedProfile?.bffSummary) {
      try {
        const parsed = JSON.parse(resolvedProfile.bffSummary);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed
            .filter((item) => item && typeof item === 'object')
            .map((item, idx) => ({
              id: String(item.id || `bff_${idx}`),
              name: String(item.name || 'BFF'),
              photo: typeof item.photo === 'string' && item.photo ? item.photo : LION_LOGO,
              level: Math.max(1, Number(item.level || 1)),
              theme: item.theme === 'blue' ? 'blue' : 'pink',
              art: item.art === 'plane' ? 'plane' : 'room',
            }));
        }
      } catch {
        // ignore parse error
      }
    }
    const items: PublicBffCard[] = [];
    if (resolvedProfile?.partnerName) {
      items.push({
        id: 'partner_card',
        name: resolvedProfile.partnerName,
        photo: LION_LOGO,
        level: 2,
        theme: 'pink',
        art: 'room',
      });
    }
    if (resolvedProfile?.bffName) {
      items.push({
        id: 'bff_card',
        name: resolvedProfile.bffName,
        photo: LION_LOGO,
        level: 1,
        theme: 'blue',
        art: 'plane',
      });
    }
    return items;
  }, [resolvedProfile?.bffSummary, resolvedProfile?.partnerName, resolvedProfile?.bffName]);

  const handleOpenMainProfile = () => {
    if (isMe && onOpenOwnMainProfile) {
      onClose();
      onOpenOwnMainProfile();
      return;
    }
    setSubView('profile');
    setFullView(true);
  };

  useEffect(() => {
    let alive = true;
    fetchFriendConnections(currentUser.uid).then((list) => {
      if (alive) setConnections(list);
    });
    return () => {
      alive = false;
    };
  }, [currentUser.uid]);

  const handleCopyId = () => {
    navigator.clipboard?.writeText(shortId).catch(() => {});
    setCopied(true);
    onToast?.(`ID ${shortId} copied!`);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleAddFriend = async () => {
    if (isMe || adding || rel.state === 'friends' || rel.state === 'outgoing') return;
    setAdding(true);
    try {
      const res = await sendFriendRequest({
        fromUid: currentUser.uid,
        fromName: currentUser.displayName,
        fromPhoto: currentUser.photoURL,
        toUid: target.uid,
        toName: name,
        toPhoto: avatar,
      });
      onToast?.(res.message);
      if (res.ok) {
        const updated = await fetchFriendConnections(currentUser.uid);
        setConnections(updated);
      }
    } finally {
      setAdding(false);
    }
  };

  const handleSubBack = () => {
    if (subView !== 'profile') {
      setSubView('profile');
      setGuardTipOpen(false);
      return;
    }
    if (initialFullView) {
      onClose();
    } else {
      setFullView(false);
    }
  };

  // ============ FULL MAIN MEMBER PROFILE (Matches ProfileCardModal layout) ============
  if (fullView) {
    return (
      <div
        className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
        onClick={onClose}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full sm:max-w-[430px] h-[100dvh] sm:h-[90vh] sm:rounded-[30px] overflow-hidden bg-white text-[#1E1E2E] flex flex-col shadow-2xl relative"
        >
          {/* ---- MAIN PROFILE OVERVIEW ---- */}
          {subView === 'profile' && (
            <>
              <div className="flex-1 overflow-y-auto bg-white pb-24">
                {/* Top Cover Banner */}
                <div className="relative h-44 bg-gradient-to-br from-[#A78BFA] via-[#8E9EF2] to-[#C4B5FD] overflow-hidden">
                  <img
                    src={resolvedProfile?.profileBgUrl || avatar || COVER_IMAGES.lounge}
                    alt={name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-center opacity-85"
                  />
                  <div
                    className="absolute inset-0 bg-gradient-to-b from-black/30 via-transparent to-[#6E6796]/40"
                    aria-hidden="true"
                  />
                  <div className="absolute top-0 inset-x-0 px-3.5 pt-4 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={handleSubBack}
                      aria-label="Back"
                      className="w-9 h-9 rounded-full bg-black/30 backdrop-blur-sm flex items-center justify-center text-white cursor-pointer hover:bg-black/45"
                    >
                      <ArrowLeft className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      onClick={onClose}
                      aria-label="Close"
                      className="w-9 h-9 rounded-full bg-black/30 backdrop-blur-sm flex items-center justify-center text-white cursor-pointer hover:bg-black/45"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                </div>

                {/* White Overlapping Sheet */}
                <div className="relative -mt-6 rounded-t-[26px] bg-white px-4 pt-2 pb-6 space-y-5">
                  {/* 1. Avatar + Name + Region */}
                  <div className="flex items-end gap-3 -mt-11">
                    <div
                      className={`w-[82px] h-[82px] rounded-full overflow-hidden bg-white shadow-md shrink-0 ${
                        frameRingCls || 'ring-4 ring-white'
                      }`}
                    >
                      <img
                        src={avatar}
                        alt={name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 pb-1 space-y-0.5 flex-1">
                      <h2 className={`text-[20px] font-extrabold leading-tight truncate ${getVipNameClass(effectiveVipLevel, 'profile')}`}>
                        {name}
                      </h2>
                      <div className="flex items-center gap-1.5 text-xs font-medium text-[#8B8FA3]">
                        <span className="text-sm leading-none">{getCountryFlag(region)}</span>
                        <span>{region}</span>
                      </div>
                    </div>
                  </div>

                  {/* 2. Gender + Level + Charm + VIP + Family Tag */}
                  <div className="space-y-2 -mt-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      {gender === 'Male' && (
                        <span
                          title="Male"
                          className="w-5 h-5 rounded-full bg-[#E0F2FE] text-[#0EA5E9] flex items-center justify-center text-xs font-black leading-none"
                        >
                          ♂
                        </span>
                      )}
                      {gender === 'Female' && (
                        <span
                          title="Female"
                          className="w-5 h-5 rounded-full bg-[#FCE7F3] text-[#EC4899] flex items-center justify-center text-xs font-black leading-none"
                        >
                          ♀
                        </span>
                      )}
                      <span className="inline-flex items-center h-[22px] px-2 rounded-md bg-gradient-to-r from-[#FF8C42] to-[#FF5E4D] text-white text-[11px] font-extrabold tracking-tight tabular-nums shadow-xs">
                        Lv.{Math.max(1, tier.current.level)}
                      </span>
                      <CharmLevelPill charmPoints={charmPoints} size="xs" />
                      {effectiveVipLevel >= 1 && (
                        <VipBadge level={effectiveVipLevel} size="sm" />
                      )}
                      {isCelebrity && (
                        <span className="inline-flex items-center gap-1 h-[22px] px-2 rounded-md bg-gradient-to-r from-[#FDE68A] via-[#F59E0B] to-[#D97706] text-[#3B1E02] text-[10.5px] font-extrabold shadow-xs">
                          <Crown className="w-3 h-3" />
                          <span>Celebrity</span>
                        </span>
                      )}
                      {titleLabel && (
                        <span className="inline-flex items-center gap-1 h-[22px] px-2 rounded-md bg-gradient-to-r from-[#F43F5E] to-[#E11D48] text-white text-[10.5px] font-extrabold shadow-xs">
                          <span>{titleLabel}</span>
                        </span>
                      )}
                      {inFamily && (
                        <FamilyTagBadge
                          tag={matchedFamily?.tag || resolvedProfile?.familyTag || 'FAMILY'}
                          level={matchedFamily?.level ?? resolvedProfile?.familyLevel}
                          weeklyTag={matchedFamily?.weeklyTierTag || resolvedProfile?.familyWeeklyTag}
                          size="sm"
                          glow
                        />
                      )}
                    </div>

                    {/* 3. ID + Owner + Live Room Status */}
                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        onClick={handleCopyId}
                        className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#8B8FA3] hover:text-[#1E1E2E] tabular-nums cursor-pointer"
                      >
                        <span>ID:{shortId}</span>
                        {copied ? (
                          <Check className="w-3.5 h-3.5 text-[#10B981]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5 text-[#A0A4B8]" />
                        )}
                      </button>
                      {activeLiveRoom ? (
                        <button
                          type="button"
                          onClick={() => {
                            if (onEnterRoom) {
                              onEnterRoom(activeLiveRoom);
                            } else {
                              onClose();
                            }
                          }}
                          className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#DCFCE7] border border-[#4ADE80] text-[#15803D] text-[10.5px] font-extrabold cursor-pointer hover:brightness-95"
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-[#16A34A] animate-pulse" />
                          <span>In the Room</span>
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#F3F4F6] border border-[#E5E7EB] text-[#6B7280] text-[10.5px] font-bold">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#9CA3AF]" />
                          <span>Offline</span>
                        </span>
                      )}
                    </div>

                    {/* Small earned achievement medals */}
                    <div className="flex items-center gap-2 pt-0.5">
                      <span
                        className="w-7 h-7 rounded-full bg-gradient-to-b from-[#FDE68A] to-[#F59E0B] border border-[#FBBF24] flex items-center justify-center shadow-xs"
                        title="Voice Member"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-[#78350F]" />
                      </span>
                      <span
                        className="w-7 h-7 rounded-full bg-gradient-to-b from-[#FED7AA] to-[#EA580C] border border-[#FB923C] flex items-center justify-center shadow-xs"
                        title={tier.current.name}
                      >
                        <Crown className="w-3.5 h-3.5 text-white" />
                      </span>
                    </div>
                  </div>

                  {/* 4. Status Card */}
                  <section className="rounded-2xl bg-[#FAFBFD] border border-[#EEF0F4] px-3.5 py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                          activeLiveRoom
                            ? 'bg-[#DCFCE7] text-[#16A34A]'
                            : 'bg-[#F1F5F9] text-[#64748B]'
                        }`}
                      >
                        <Radio className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold text-[#8B8FA3]">Status</p>
                        <p
                          className={`text-[13px] font-bold truncate ${
                            activeLiveRoom ? 'text-[#15803D]' : 'text-[#475569]'
                          }`}
                        >
                          {activeLiveRoom ? `In the Room · ${activeLiveRoom.title}` : 'Offline'}
                        </p>
                      </div>
                    </div>
                    {activeLiveRoom && onEnterRoom && (
                      <button
                        type="button"
                        onClick={() => onEnterRoom(activeLiveRoom)}
                        className="px-3 py-1.5 rounded-full bg-[#22C55E] text-white text-[11px] font-bold shrink-0 cursor-pointer hover:brightness-105"
                      >
                        Join
                      </button>
                    )}
                  </section>

                  {/* 5. Moments Preview Row */}
                  <section className="space-y-2.5">
                    <button
                      type="button"
                      onClick={() => setSubView('moments')}
                      className="w-full flex items-center justify-between cursor-pointer group"
                    >
                      <span className="text-[16px] font-bold text-[#1E1E2E] flex items-baseline gap-1.5">
                        <span>Moments</span>
                        <span className="text-[13px] font-medium text-[#9CA3AF] tabular-nums">
                          {momentsTotalCount}
                        </span>
                      </span>
                      <ChevronRight className="w-4 h-4 text-[#A1A5B7] group-hover:translate-x-0.5 transition-transform" />
                    </button>

                    {displayMoments.length > 0 ? (
                      <div className="grid grid-cols-4 gap-2">
                        {displayMoments.slice(0, 4).map((m) => (
                          <button
                            key={m.momentId}
                            type="button"
                            onClick={() => setSubView('moments')}
                            className="aspect-square rounded-xl overflow-hidden bg-gradient-to-br from-[#1F2937] to-[#374151] relative border border-[#EEF0F4] cursor-pointer"
                          >
                            {m.mediaUrl ? (
                              <img
                                src={m.mediaUrl}
                                alt={m.text}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full p-2 flex items-center justify-center text-center bg-gradient-to-br from-[#E0F2FE] via-[#F3E8FF] to-[#FCE7F3]">
                                <span className="text-[10px] font-bold text-[#334155] line-clamp-3 leading-tight">
                                  {m.text}
                                </span>
                              </div>
                            )}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div className="w-full rounded-2xl border border-dashed border-[#D8DCE6] bg-[#FAFBFD] py-4 px-3 flex items-center justify-center gap-2 text-xs font-medium text-[#8B8FA3]">
                        <ImageIcon className="w-4 h-4 text-[#A5B4FC]" />
                        <span>No Moments posted yet</span>
                      </div>
                    )}
                  </section>

                  {/* 6. Gift Wall Card */}
                  <section className="space-y-2.5">
                    <button
                      type="button"
                      onClick={() => setSubView('giftwall')}
                      className="w-full flex items-center justify-between cursor-pointer group"
                    >
                      <span className="text-[16px] font-bold text-[#1E1E2E]">Gift Wall</span>
                      <ChevronRight className="w-4 h-4 text-[#A1A5B7] group-hover:translate-x-0.5 transition-transform" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setSubView('giftwall')}
                      className="w-full rounded-2xl p-4 bg-gradient-to-r from-[#DCEBFF] via-[#ECE7FF] to-[#FFE7F3] flex items-center justify-between gap-3 cursor-pointer hover:brightness-[0.98] transition"
                    >
                      <div className="w-16 h-16 rounded-2xl bg-white shadow-sm flex items-center justify-center shrink-0">
                        <GiftIcon giftId={featuredGiftId} size="md" />
                      </div>
                      <div className="flex-1 grid grid-cols-2 gap-2 text-center">
                        <div>
                          <p className="text-[18px] font-extrabold text-[#1E1E2E] tabular-nums leading-tight">
                            {giftWallSummary.total}
                          </p>
                          <p className="text-[12px] font-medium text-[#8B8FA3]">Gift</p>
                        </div>
                        <div>
                          <p className="text-[18px] font-extrabold text-[#1E1E2E] tabular-nums leading-tight">
                            {giftWallSummary.star}
                          </p>
                          <p className="text-[12px] font-medium text-[#8B8FA3]">Star</p>
                        </div>
                      </div>
                    </button>
                  </section>

                  {/* 7. Signature & Public Info */}
                  <section className="space-y-2">
                    <h3 className="text-[16px] font-bold text-[#1E1E2E]">Signature</h3>
                    <p className="text-[13.5px] leading-relaxed text-[#4B5563] whitespace-pre-wrap break-words">
                      {signature || 'No signature added yet.'}
                    </p>
                    {(resolvedProfile?.birthday || resolvedProfile?.priceTag) && (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {resolvedProfile?.birthday && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F5F6FA] border border-[#E5E7EB] text-[11px] font-semibold text-[#4B5563]">
                            <span>🎂</span>
                            <span>{resolvedProfile.birthday}</span>
                          </span>
                        )}
                        {resolvedProfile?.priceTag && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FFFBEB] border border-[#FDE68A] text-[11px] font-bold text-[#B45309]">
                            <span>🏷️</span>
                            <span>{resolvedProfile.priceTag}</span>
                          </span>
                        )}
                      </div>
                    )}
                  </section>

                  {/* 8. BFF Tag List */}
                  <section className="space-y-2.5">
                    <button
                      type="button"
                      onClick={() => setSubView('bff')}
                      className="w-full flex items-center justify-between cursor-pointer group"
                    >
                      <span className="text-[16px] font-bold text-[#1E1E2E] flex items-center gap-1.5">
                        <span>BFF</span>
                        <Heart className="w-4 h-4 text-[#FF6E8E]" fill="#FF6E8E" />
                        <span className="text-[13px] font-semibold text-[#FF6E8E] tabular-nums">
                          {displayBffCards.length}
                        </span>
                      </span>
                      <ChevronRight className="w-4 h-4 text-[#A1A5B7] group-hover:translate-x-0.5 transition-transform" />
                    </button>

                    {displayBffCards.length > 0 ? (
                      <div className="grid grid-cols-3 gap-2.5">
                        {displayBffCards.slice(0, 3).map((card) => (
                          <MemberBffCard
                            key={card.id}
                            card={card}
                            onClick={() => setSubView('bff')}
                          />
                        ))}
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setSubView('bff')}
                        className="w-full rounded-2xl border border-dashed border-[#E6D5A7] bg-[#FFFCF2] py-4 px-3 flex items-center justify-center gap-2 text-xs font-medium text-[#B39B5D] cursor-pointer"
                      >
                        <Lock className="w-3.5 h-3.5" />
                        <span>No BFF tags yet</span>
                      </button>
                    )}
                  </section>

                  {/* 9. Guard Row */}
                  <section>
                    <button
                      type="button"
                      onClick={() => setSubView('guard')}
                      className="w-full py-1.5 flex items-center justify-between gap-3 cursor-pointer group"
                    >
                      <span className="text-[16px] font-bold text-[#1E1E2E]">Guard</span>
                      <div className="flex items-center gap-2">
                        {guardRanking.length > 0 ? (
                          <div className="flex items-center gap-1.5">
                            {guardRanking.slice(0, 3).map((g) => (
                              <img
                                key={g.uid}
                                src={g.photoURL || LION_LOGO}
                                alt={g.name}
                                referrerPolicy="no-referrer"
                                className="w-10 h-10 rounded-full object-cover ring-2 ring-white shadow-xs"
                              />
                            ))}
                          </div>
                        ) : (
                          <span className="text-xs text-[#9CA3AF]">No guards yet</span>
                        )}
                        <ChevronRight className="w-4 h-4 text-[#A1A5B7] group-hover:translate-x-0.5 transition-transform" />
                      </div>
                    </button>
                  </section>

                  {/* 10. Advanced Voice Room */}
                  <section className="space-y-2">
                    <div className="py-1 flex items-center justify-between gap-3">
                      <span className="text-[16px] font-bold text-[#1E1E2E]">Advanced Voice Room</span>
                      {userRooms.length > 0 ? (
                        <div className="flex items-center gap-1.5">
                          {userRooms.map((r) => (
                            <button
                              key={r.roomId}
                              type="button"
                              onClick={() => {
                                if (onEnterRoom) {
                                  onEnterRoom(r);
                                } else {
                                  onClose();
                                }
                              }}
                              title={r.title}
                              className="w-10 h-10 rounded-xl overflow-hidden bg-[#F1F5F9] border border-white shadow-xs cursor-pointer hover:scale-105 transition-transform"
                            >
                              <img
                                src={r.roomCoverPhoto || COVER_IMAGES[r.coverKey] || COVER_IMAGES.lounge}
                                alt={r.title}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            </button>
                          ))}
                          <ChevronRight className="w-4 h-4 text-[#A1A5B7]" />
                        </div>
                      ) : (
                        <span className="text-xs text-[#9CA3AF]">No room yet</span>
                      )}
                    </div>
                    {userRooms.length > 0 && (
                      <div className="space-y-2">
                        {userRooms.map((r) => (
                          <button
                            key={`card_${r.roomId}`}
                            type="button"
                            onClick={() => {
                              if (onEnterRoom) {
                                onEnterRoom(r);
                              } else {
                                onClose();
                              }
                            }}
                            className="w-full rounded-2xl bg-[#FAFBFD] border border-[#EEF0F4] p-2.5 flex items-center gap-3 text-left cursor-pointer hover:bg-[#F3F5FA]"
                          >
                            <img
                              src={r.roomCoverPhoto || COVER_IMAGES[r.coverKey] || COVER_IMAGES.lounge}
                              alt={r.title}
                              referrerPolicy="no-referrer"
                              className="w-12 h-12 rounded-xl object-cover shrink-0"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="text-[13.5px] font-bold text-[#1E1E2E] truncate">
                                {r.title}
                              </p>
                              <p className="text-[11px] text-[#8B8FA3] truncate">
                                {r.category} · {r.charmTotal.toLocaleString()} Charm
                              </p>
                            </div>
                            <span className="px-2.5 py-1 rounded-full bg-[#EEF2FF] text-[#4F46E5] text-[10.5px] font-bold shrink-0">
                              Enter
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </section>

                  {/* 11. Family Row */}
                  <section className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[16px] font-bold text-[#1E1E2E]">Family</span>
                      <ChevronRight className="w-4 h-4 text-[#A1A5B7]" />
                    </div>

                    {inFamily ? (
                      <div className="w-full flex items-center gap-3.5 text-left">
                        <div
                          className="w-16 h-16 rounded-full overflow-hidden flex flex-col items-center justify-center text-white shadow-md ring-2 ring-[#E9D5FF] shrink-0"
                          style={{
                            background: matchedFamily?.iconUrl
                              ? undefined
                              : `linear-gradient(135deg, ${matchedFamily?.crestColorFrom || '#6D28D9'}, ${matchedFamily?.crestColorTo || '#0EA5E9'})`,
                          }}
                        >
                          {matchedFamily?.iconUrl ? (
                            <img
                              src={matchedFamily.iconUrl}
                              alt={resolvedProfile?.familyName || matchedFamily.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <>
                              <Crown className="w-6 h-6 text-[#FDE68A]" />
                              <span className="text-[8px] font-black uppercase tracking-wider mt-0.5">
                                {(resolvedProfile?.familyTag || 'FAM').slice(0, 5)}
                              </span>
                            </>
                          )}
                        </div>
                        <div className="min-w-0 space-y-1.5">
                          <p className="text-[15px] font-extrabold text-[#1E1E2E] truncate">
                            {matchedFamily?.name || resolvedProfile?.familyName || resolvedProfile?.familyTag}
                          </p>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#22C55E] text-white text-[10px] font-extrabold tabular-nums">
                              {matchedFamily?.level ?? resolvedProfile?.familyLevel ?? 1}
                            </span>
                            <FamilyTagBadge
                              tag={matchedFamily?.tag || resolvedProfile?.familyTag || 'FAMILY'}
                              level={matchedFamily?.level ?? resolvedProfile?.familyLevel}
                              weeklyTag={matchedFamily?.weeklyTierTag || resolvedProfile?.familyWeeklyTag}
                              size="xs"
                              glow
                            />
                            <span
                              className={`inline-flex items-center gap-1 h-[20px] px-2 rounded-full text-[10px] font-extrabold ${roleBadge.cls}`}
                            >
                              <roleBadge.Icon className="w-2.5 h-2.5" />
                              {roleBadge.label}
                            </span>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="w-full rounded-2xl bg-[#F8FAFC] border border-dashed border-[#CBD5E1] py-3.5 px-4 flex items-center gap-2 text-xs text-[#64748B]">
                        <Users className="w-4 h-4 text-[#94A3B8]" />
                        <span>Not in a Family yet</span>
                      </div>
                    )}
                  </section>

                  {/* 12. Stats Row */}
                  <section>
                    <button
                      type="button"
                      onClick={() => setSubView('stats')}
                      className="w-full py-1.5 flex items-center justify-between cursor-pointer group"
                    >
                      <span className="text-[16px] font-bold text-[#1E1E2E]">Stats</span>
                      <ChevronRight className="w-4 h-4 text-[#A1A5B7] group-hover:translate-x-0.5 transition-transform" />
                    </button>
                  </section>
                </div>
              </div>

              {/* Bottom Action Bar */}
              <div className="absolute bottom-0 inset-x-0 px-4 py-3 bg-white/95 backdrop-blur-md border-t border-[#F1F2F6] flex items-center gap-2.5">
                {activeLiveRoom ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (onEnterRoom) {
                        onEnterRoom(activeLiveRoom);
                      } else {
                        onClose();
                      }
                    }}
                    className="flex-1 min-h-[46px] rounded-full bg-gradient-to-r from-[#4ADE80] to-[#22C55E] text-white text-sm font-bold flex items-center justify-center gap-2 px-4 truncate cursor-pointer shadow-md shadow-[#22C55E]/25"
                  >
                    <span className="w-2 h-2 rounded-full bg-white animate-pulse shrink-0" />
                    <span className="truncate">In the Room · {activeLiveRoom.title}</span>
                  </button>
                ) : (
                  <div className="flex-1 min-h-[46px] rounded-full bg-[#F3F4F6] text-[#6B7280] text-xs font-bold flex items-center justify-center px-4">
                    Offline
                  </div>
                )}

                {!isMe && (
                  <>
                    {rel.state === 'friends' && onOpenDirectChat && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenDirectChat(target);
                        }}
                        aria-label="Send direct message"
                        title="Send Message"
                        className="w-12 h-12 rounded-full bg-gradient-to-r from-[#3B82F6] to-[#2563EB] text-white flex items-center justify-center shrink-0 shadow-md cursor-pointer hover:scale-105 transition-transform"
                      >
                        <MessageCircle className="w-5 h-5" />
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={adding || rel.state === 'friends' || rel.state === 'outgoing'}
                      onClick={handleAddFriend}
                      aria-label="Add friend"
                      className={`w-12 h-12 rounded-full flex items-center justify-center text-white shrink-0 shadow-md cursor-pointer disabled:opacity-75 ${
                        rel.state === 'friends'
                          ? 'bg-[#10B981]'
                          : rel.state === 'outgoing'
                            ? 'bg-[#94A3B8]'
                            : 'bg-gradient-to-r from-[#2DD4BF] to-[#14B8A6]'
                      }`}
                    >
                      {rel.state === 'friends' || rel.state === 'outgoing' ? (
                        <UserCheck className="w-5 h-5" />
                      ) : (
                        <UserPlus className="w-5 h-5" />
                      )}
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onSendGift(target);
                  }}
                  aria-label="Send gift"
                  className="w-12 h-12 rounded-full bg-gradient-to-r from-[#FF6E8E] to-[#F43F5E] text-white flex items-center justify-center shrink-0 shadow-md cursor-pointer"
                >
                  <Gift className="w-5 h-5" />
                </button>
              </div>
            </>
          )}

          {/* ---- MOMENTS SUB-VIEW ---- */}
          {subView === 'moments' && (
            <div className="flex-1 flex flex-col bg-[#F5F6FA] overflow-hidden">
              <header className="h-14 px-3.5 bg-white flex items-center justify-between border-b border-[#EBEDF2] shrink-0">
                <button
                  type="button"
                  onClick={handleSubBack}
                  aria-label="Back"
                  className="w-9 h-9 rounded-full hover:bg-[#F3F4F6] flex items-center justify-center text-[#374151] cursor-pointer"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <h2 className="text-[17px] font-bold text-[#1E1E2E]">{name}&apos;s Moments</h2>
                <span className="w-9" />
              </header>

              <div className="flex-1 overflow-y-auto space-y-2.5 pb-6">
                {displayMoments.length === 0 ? (
                  <div className="bg-white py-16 px-6 text-center space-y-2.5">
                    <ImageIcon className="w-10 h-10 text-[#CBD5E1] mx-auto" />
                    <p className="text-sm font-bold text-[#475569]">No Moments Yet</p>
                    <p className="text-xs text-[#94A3B8]">
                      {name} hasn&apos;t posted any Moments yet.
                    </p>
                  </div>
                ) : (
                  displayMoments.map((m) => (
                    <article key={m.momentId} className="bg-white px-4 py-3.5 space-y-2.5">
                      <div className="flex items-center gap-2.5">
                        <img
                          src={m.authorPhoto || avatar}
                          alt={name}
                          referrerPolicy="no-referrer"
                          className="w-11 h-11 rounded-full object-cover ring-2 ring-[#FDE68A]/70 shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-[14px] font-extrabold text-[#1E1E2E] truncate">
                            {m.authorName || name}
                          </p>
                          <p className="text-[11px] text-[#9CA3AF]">
                            {new Date(m.createdAt).toLocaleDateString('en-IN', {
                              day: '2-digit',
                              month: '2-digit',
                            })}{' '}
                            · {m.mood}
                          </p>
                        </div>
                      </div>
                      <p className="text-[13.5px] text-[#1E1E2E] leading-relaxed whitespace-pre-wrap break-words">
                        {m.text}
                      </p>
                      {m.mediaUrl && (
                        <div className="rounded-xl overflow-hidden bg-[#F1F5F9] max-h-80">
                          <img
                            src={m.mediaUrl}
                            alt={m.text}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      )}
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-[#6B7280] pt-1">
                        <Heart className="w-4 h-4 text-[#E14974]" />
                        <span className="tabular-nums">{m.likes}</span>
                      </div>
                    </article>
                  ))
                )}
              </div>
            </div>
          )}

          {/* ---- GIFT WALL SUB-VIEW ---- */}
          {subView === 'giftwall' && (
            <div className="flex-1 flex flex-col bg-white overflow-hidden">
              <header className="h-14 px-3.5 flex items-center justify-between border-b border-[#F1F2F6] shrink-0">
                <button
                  type="button"
                  onClick={handleSubBack}
                  aria-label="Back"
                  className="w-9 h-9 rounded-full hover:bg-[#F3F4F6] flex items-center justify-center text-[#374151] cursor-pointer"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <h2 className="text-[17px] font-bold text-[#1E1E2E]">Gift Wall</h2>
                <span className="w-9" />
              </header>

              <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
                <div className="rounded-2xl p-4 bg-gradient-to-r from-[#DCEBFF] via-[#ECE7FF] to-[#FFE7F3] grid grid-cols-3 gap-2 text-center">
                  <div>
                    <p className="text-lg font-extrabold text-[#1E1E2E] tabular-nums">
                      {giftWallSummary.total}
                    </p>
                    <p className="text-[11px] font-medium text-[#64748B]">Received</p>
                  </div>
                  <div className="border-x border-white/60">
                    <p className="text-lg font-extrabold text-[#1E1E2E] tabular-nums">
                      {giftWallSummary.star}
                    </p>
                    <p className="text-[11px] font-medium text-[#64748B]">Star</p>
                  </div>
                  <div>
                    <p className="text-lg font-extrabold text-[#1E1E2E] tabular-nums">
                      {resolvedProfile?.giftsSentCount || 0}
                    </p>
                    <p className="text-[11px] font-medium text-[#64748B]">Sent</p>
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-2.5">
                  {giftWallItems.map(({ gift, count }) => (
                    <div
                      key={gift.id}
                      className={`rounded-2xl p-2.5 flex flex-col items-center gap-1 border ${
                        count > 0
                          ? 'bg-[#FFF7ED] border-[#FDBA74]/50'
                          : 'bg-[#F8FAFC] border-[#F1F5F9] opacity-50'
                      }`}
                    >
                      <GiftIcon giftId={gift.id} size="sm" />
                      <span className="text-[10px] font-bold text-[#1E1E2E] truncate max-w-full">
                        {gift.name}
                      </span>
                      <span className="text-[10px] font-extrabold text-[#EA580C] tabular-nums">
                        ×{count}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ---- BFF SUB-VIEW ---- */}
          {subView === 'bff' && (
            <div className="flex-1 flex flex-col bg-white overflow-hidden">
              <header className="h-14 px-3.5 flex items-center justify-between border-b border-[#F1F2F6] shrink-0">
                <button
                  type="button"
                  onClick={handleSubBack}
                  aria-label="Back"
                  className="w-9 h-9 rounded-full hover:bg-[#F3F4F6] flex items-center justify-center text-[#374151] cursor-pointer"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <h2 className="text-[17px] font-bold text-[#1E1E2E]">{name}&apos;s BFF</h2>
                <span className="w-9" />
              </header>

              <div className="flex-1 overflow-y-auto px-4 py-5 space-y-5">
                <div className="grid grid-cols-3 gap-2.5">
                  {displayBffCards.map((card) => (
                    <MemberBffCard key={card.id} card={card} large />
                  ))}
                  {displayBffCards.length === 0 && (
                    <div className="col-span-3 py-12 text-center space-y-2 rounded-2xl bg-[#FFFCF2] border border-dashed border-[#E6D5A7]">
                      <Lock className="w-8 h-8 text-[#CBB26A] mx-auto" />
                      <p className="text-xs font-semibold text-[#A38A42]">
                        No active BFF bonds yet.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ---- GUARD RANKING SUB-VIEW ---- */}
          {subView === 'guard' && (
            <div className="flex-1 flex flex-col bg-white overflow-hidden">
              <header className="h-14 px-3.5 flex items-center justify-between border-b border-[#F1F2F6] shrink-0">
                <button
                  type="button"
                  onClick={handleSubBack}
                  aria-label="Back"
                  className="w-9 h-9 rounded-full hover:bg-[#F3F4F6] flex items-center justify-center text-[#374151] cursor-pointer"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <h2 className="text-[17px] font-bold text-[#1E1E2E]">Guard</h2>
                <button
                  type="button"
                  onClick={() => setGuardTipOpen((v) => !v)}
                  aria-label="Guard info"
                  className="w-9 h-9 rounded-full hover:bg-[#F3F4F6] flex items-center justify-center text-[#374151] cursor-pointer"
                >
                  <HelpCircle className="w-5 h-5" />
                </button>
              </header>

              <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
                {guardTipOpen && (
                  <div className="rounded-xl bg-[#EEF2FF] border border-[#C7D2FE] px-3.5 py-2.5 text-xs text-[#3730A3]">
                    Guard Ranking shows supporters ordered by how much Charm they gifted {name}.
                  </div>
                )}

                <div className="rounded-2xl bg-[#FAFBFD] border border-[#EEF0F4] p-3.5 flex items-center gap-3.5">
                  <img
                    src={avatar}
                    alt={name}
                    referrerPolicy="no-referrer"
                    className="w-14 h-14 rounded-full object-cover shadow-xs shrink-0"
                  />
                  <div className="min-w-0">
                    <p className={`text-[16px] font-extrabold truncate ${getVipNameClass(effectiveVipLevel, 'profile')}`}>{name}</p>
                    <p className="text-xs text-[#8B8FA3] tabular-nums">
                      Total Guards: {guardRanking.length}
                    </p>
                  </div>
                </div>

                <h3 className="text-[16px] font-extrabold text-[#1E1E2E]">Guard Ranking</h3>

                {guardRanking.length === 0 ? (
                  <div className="py-12 px-4 text-center space-y-2 rounded-2xl bg-[#FAFBFD] border border-dashed border-[#E5E7EB]">
                    <Shield className="w-10 h-10 text-[#CBD5E1] mx-auto" />
                    <p className="text-sm font-bold text-[#475569]">No Guards Yet</p>
                    <p className="text-xs text-[#94A3B8] max-w-[240px] mx-auto">
                      Send gifts to {name} to become their #1 Guard!
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-3 gap-2 items-end pt-3">
                      {guardRanking[1] ? (
                        <MemberGuardShield entry={guardRanking[1]} rank={2} />
                      ) : (
                        <MemberGuardEmptyShield rank={2} />
                      )}
                      <MemberGuardShield entry={guardRanking[0]} rank={1} />
                      {guardRanking[2] ? (
                        <MemberGuardShield entry={guardRanking[2]} rank={3} />
                      ) : (
                        <MemberGuardEmptyShield rank={3} />
                      )}
                    </div>

                    {guardRanking.length > 3 && (
                      <div className="divide-y divide-[#F3F4F6] pt-2">
                        {guardRanking.slice(3).map((entry, idx) => (
                          <div
                            key={entry.uid}
                            className="py-3 flex items-center justify-between gap-3"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <span className="w-5 text-center text-[15px] font-extrabold text-[#1E1E2E] tabular-nums">
                                {idx + 4}
                              </span>
                              <img
                                src={entry.photoURL || LION_LOGO}
                                alt={entry.name}
                                referrerPolicy="no-referrer"
                                className="w-12 h-12 rounded-full object-cover ring-2 ring-white shadow-xs shrink-0"
                              />
                              <p className="text-[14px] font-bold text-[#1E1E2E] truncate">
                                {entry.name}
                              </p>
                            </div>
                            <div className="text-right shrink-0">
                              <p className="text-[14px] font-extrabold text-[#E14974] tabular-nums">
                                {entry.charmGifted.toLocaleString()}
                              </p>
                              <p className="text-[11px] text-[#9CA3AF]">Guard</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          )}

          {/* ---- STATS SUB-VIEW ---- */}
          {subView === 'stats' && (
            <div className="flex-1 flex flex-col bg-white overflow-hidden">
              <header className="h-14 px-3.5 flex items-center justify-between border-b border-[#F1F2F6] shrink-0">
                <button
                  type="button"
                  onClick={handleSubBack}
                  aria-label="Back"
                  className="w-9 h-9 rounded-full hover:bg-[#F3F4F6] flex items-center justify-center text-[#374151] cursor-pointer"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <h2 className="text-[17px] font-bold text-[#1E1E2E]">Profile Stats</h2>
                <span className="w-9" />
              </header>

              <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-[#FAFBFD] border border-[#EEF0F4] p-4 space-y-1">
                    <p className="text-xs text-[#8B8FA3]">Total Charm</p>
                    <p className="text-xl font-extrabold text-[#1E1E2E] tabular-nums">
                      {charmPoints.toLocaleString()}
                    </p>
                    <CharmLevelPill charmPoints={charmPoints} size="xs" />
                  </div>
                  <div className="rounded-2xl bg-[#FAFBFD] border border-[#EEF0F4] p-4 space-y-1">
                    <p className="text-xs text-[#8B8FA3]">Charm Tier</p>
                    <p className="text-xl font-extrabold text-[#EA580C] tabular-nums">
                      Lv.{tier.current.level}
                    </p>
                    <p className="text-[11px] font-semibold text-[#64748B] truncate">
                      {tier.current.name}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-[#FAFBFD] border border-[#EEF0F4] p-4 space-y-1">
                    <p className="text-xs text-[#8B8FA3]">Gifts Received</p>
                    <p className="text-xl font-extrabold text-[#E14974] tabular-nums">
                      {giftWallSummary.total}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-[#FAFBFD] border border-[#EEF0F4] p-4 space-y-1">
                    <p className="text-xs text-[#8B8FA3]">Gifts Sent</p>
                    <p className="text-xl font-extrabold text-[#0284C7] tabular-nums">
                      {resolvedProfile?.giftsSentCount || 0}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ============ COMPACT MEMBER MINI-CARD (Inside Voice Rooms) ============
  return (
    <div
      className="fixed inset-0 z-[70] bg-black/65 backdrop-blur-xs flex items-end sm:items-center justify-center p-4 pb-8"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[360px] rounded-[28px] bg-white text-[#1E1E2E] px-5 pt-14 pb-6 shadow-2xl relative"
      >
        <button
          type="button"
          onClick={handleOpenMainProfile}
          aria-label={`Open ${name}'s main profile`}
          className={`absolute -top-11 left-1/2 -translate-x-1/2 w-[88px] h-[88px] rounded-full p-1 shadow-xl cursor-pointer hover:scale-105 transition-transform ${
            frameRingCls ? `bg-white ${frameRingCls}` : 'bg-gradient-to-br from-[#FDE68A] via-[#F59E0B] to-[#FBBF24]'
          }`}
        >
          <img
            src={avatar || COVER_IMAGES.lounge}
            alt={name}
            referrerPolicy="no-referrer"
            className="w-full h-full rounded-full object-cover ring-2 ring-white"
          />
        </button>

        <div className="absolute top-3.5 right-3.5 flex items-center gap-1">
          <button
            type="button"
            onClick={() => onToast?.(`Reported ${name} for review.`)}
            aria-label="Report"
            className="w-8 h-8 rounded-full hover:bg-[#F3F4F6] flex items-center justify-center text-[#CBD5E1] cursor-pointer"
          >
            <AlertTriangle className="w-4 h-4" />
          </button>
        </div>

        <div className="text-center space-y-2">
          <button
            type="button"
            onClick={handleOpenMainProfile}
            className={`text-[20px] font-extrabold hover:opacity-85 transition-opacity cursor-pointer max-w-full truncate block mx-auto ${getVipNameClass(effectiveVipLevel, 'profile')}`}
          >
            {name}
          </button>

          <div className="flex items-center justify-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handleCopyId}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8B8FA3] hover:text-[#1E1E2E] tabular-nums cursor-pointer"
            >
              <span>ID:{shortId}</span>
              {copied ? (
                <Check className="w-3.5 h-3.5 text-[#10B981]" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
            </button>
          </div>

          {activeLiveRoom && (
            <div className="flex justify-center">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#DCFCE7] border border-[#86EFAC] text-[#15803D] text-[10px] font-extrabold">
                <span className="w-1.5 h-1.5 rounded-full bg-[#16A34A] animate-pulse" />
                <span className="truncate max-w-[200px]">In the Room · {activeLiveRoom.title}</span>
              </span>
            </div>
          )}

          <div className="flex items-center justify-center gap-2 flex-wrap pt-0.5">
            <CharmLevelPill charmPoints={charmPoints} size="xs" />
            {effectiveVipLevel >= 1 && (
              <VipBadge level={effectiveVipLevel} size="sm" />
            )}
            <span className="inline-flex items-center h-[22px] px-2 rounded-md bg-gradient-to-r from-[#A855F7] to-[#EC4899] text-white text-[10px] font-extrabold tabular-nums">
              Lv.{Math.max(1, tier.current.level)}
            </span>
            {resolvedProfile?.familyTag && (
              <FamilyTagBadge
                tag={matchedFamily?.tag || resolvedProfile.familyTag}
                level={matchedFamily?.level ?? resolvedProfile.familyLevel}
                weeklyTag={matchedFamily?.weeklyTierTag || resolvedProfile.familyWeeklyTag}
                size="xs"
                glow
              />
            )}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4 pt-5 text-center">
          <button
            type="button"
            onClick={handleOpenMainProfile}
            className="flex flex-col items-center gap-1.5 cursor-pointer group"
          >
            <span className="w-14 h-14 rounded-full bg-gradient-to-br from-[#60A5FA] to-[#4F46E5] text-white flex items-center justify-center shadow-lg shadow-[#4F46E5]/30 group-hover:scale-105 transition-transform">
              <User className="w-6 h-6" />
            </span>
            <span className="text-xs font-semibold text-[#4B5563]">Main Profile</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onSendGift(target);
            }}
            className="flex flex-col items-center gap-1.5 cursor-pointer group"
          >
            <span className="w-14 h-14 rounded-full bg-gradient-to-br from-[#FB7185] to-[#EC4899] text-white flex items-center justify-center shadow-lg shadow-[#EC4899]/30 group-hover:scale-105 transition-transform">
              <Gift className="w-6 h-6" />
            </span>
            <span className="text-xs font-semibold text-[#4B5563]">Gift</span>
          </button>

          <button
            type="button"
            disabled={isMe || adding || rel.state === 'outgoing'}
            onClick={() => {
              if (rel.state === 'friends') {
                if (onOpenDirectChat) {
                  onClose();
                  onOpenDirectChat(target);
                } else {
                  onToast?.(`You and ${name} are friends.`);
                }
              } else {
                handleAddFriend();
              }
            }}
            className="flex flex-col items-center gap-1.5 cursor-pointer group disabled:opacity-75"
          >
            <span
              className={`w-14 h-14 rounded-full text-white flex items-center justify-center shadow-lg group-hover:scale-105 transition-transform ${
                rel.state === 'friends'
                  ? 'bg-gradient-to-br from-[#3B82F6] to-[#2563EB] shadow-[#3B82F6]/30'
                  : rel.state === 'outgoing'
                    ? 'bg-gradient-to-br from-[#94A3B8] to-[#64748B]'
                    : 'bg-gradient-to-br from-[#4ADE80] to-[#10B981] shadow-[#10B981]/30'
              }`}
            >
              {rel.state === 'friends' ? (
                <MessageSquare className="w-6 h-6" />
              ) : rel.state === 'outgoing' ? (
                <UserCheck className="w-6 h-6" />
              ) : (
                <UserPlus className="w-6 h-6" />
              )}
            </span>
            <span className="text-xs font-semibold text-[#4B5563]">
              {isMe
                ? 'You'
                : rel.state === 'friends'
                  ? 'Message'
                  : rel.state === 'outgoing'
                    ? 'Sent'
                    : adding
                      ? '...'
                      : 'Add'}
            </span>
          </button>
        </div>

        {(canLeaveOwnSeat || canModerate) && (
          <div className="mt-4 pt-3 border-t border-[#F1F2F6] flex items-center justify-center gap-2 flex-wrap">
            {canLeaveOwnSeat && onLeaveOwnSeat && (
              <button
                type="button"
                onClick={onLeaveOwnSeat}
                className="flex-1 min-h-[38px] px-3 rounded-xl bg-[#FEF3C7] border border-[#FCD34D] text-[#B45309] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Leave Seat
              </button>
            )}
            {canModerate && targetOnSeat && onRemoveFromSeat && (
              <button
                type="button"
                onClick={onRemoveFromSeat}
                className="flex-1 min-h-[38px] px-3 rounded-xl bg-[#FFF7ED] border border-[#FDBA74] text-[#C2410C] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <UserMinus className="w-3.5 h-3.5" />
                Remove Seat
              </button>
            )}
            {canModerate && onKickFromRoom && (
              <button
                type="button"
                onClick={onKickFromRoom}
                className="flex-1 min-h-[38px] px-3 rounded-xl bg-[#FFF1F2] border border-[#FECDD3] text-[#E11D48] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ShieldAlert className="w-3.5 h-3.5" />
                Kick
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function MemberBffCard({
  card,
  large = false,
  onClick,
}: {
  card: PublicBffCard;
  large?: boolean;
  onClick?: () => void;
}) {
  const isPink = card.theme === 'pink';
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative rounded-xl overflow-hidden flex flex-col items-center justify-between border shadow-xs cursor-pointer ${
        large ? 'aspect-[3/4.2] pb-2' : 'aspect-[3/3.9] pb-2'
      } ${
        isPink
          ? 'bg-gradient-to-b from-[#FFAAC4] via-[#FF8FB1] to-[#FFC2D5] border-[#FFA0BE]'
          : 'bg-gradient-to-b from-[#85C4FF] via-[#65A8FF] to-[#9CD0FF] border-[#78B9FF]'
      }`}
    >
      <div
        className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/20 to-transparent pointer-events-none"
        aria-hidden="true"
      />
      <div
        className={`relative z-10 px-2.5 py-0.5 rounded-b-lg text-white text-[10px] font-black tracking-wide flex items-center gap-1 shadow-xs ${
          isPink ? 'bg-[#F06292]' : 'bg-[#4D8DF6]'
        }`}
      >
        <span>{isPink ? '🎀' : '🤝'}</span>
        <span>LV{card.level}</span>
      </div>
      <div className="relative z-10 flex items-center justify-center my-auto">
        {card.art === 'plane' ? (
          <Send className="w-8 h-8 text-white drop-shadow-md -rotate-12" />
        ) : (
          <Gift className="w-8 h-8 text-[#FEF08A] drop-shadow-md" />
        )}
      </div>
      <div className="relative z-10 flex flex-col items-center gap-1 px-1 max-w-full">
        <img
          src={card.photo || LION_LOGO}
          alt={card.name}
          referrerPolicy="no-referrer"
          className="w-9 h-9 rounded-full object-cover ring-2 ring-white shadow-sm"
        />
        {large && (
          <span className="text-[11px] font-extrabold text-white drop-shadow-xs truncate max-w-full">
            {card.name}
          </span>
        )}
      </div>
    </button>
  );
}

function MemberGuardShield({ entry, rank }: { entry: GuardEntry; rank: 1 | 2 | 3 }) {
  const isFirst = rank === 1;
  const palette =
    rank === 1
      ? {
          bg: 'from-[#FDE68A] via-[#FCE18A] to-[#F7CE68]',
          border: '#E9B949',
          crown: '#F5B731',
          gem: '#EC4899',
          height: 'pt-6 pb-5',
        }
      : rank === 2
        ? {
            bg: 'from-[#DCE8F8] via-[#EBF2FC] to-[#D1E0F4]',
            border: '#B8CBE4',
            crown: '#94A3B8',
            gem: '#8B5CF6',
            height: 'pt-5 pb-4',
          }
        : {
            bg: 'from-[#F7DBD1] via-[#FCEAE4] to-[#EFC9BE]',
            border: '#D9AFA3',
            crown: '#C28A7A',
            gem: '#38BDF8',
            height: 'pt-5 pb-4',
          };

  return (
    <div className="relative flex flex-col items-center">
      <div className="-mb-3 z-20">
        <svg viewBox="0 0 44 26" className={isFirst ? 'w-11 h-7' : 'w-9 h-6'} aria-hidden="true">
          <path
            d="M4 22 L2 8 L13 14 L22 3 L31 14 L42 8 L40 22 Z"
            fill={palette.crown}
            stroke="white"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <circle cx="22" cy="14" r="3.2" fill={palette.gem} stroke="white" strokeWidth="1" />
        </svg>
      </div>
      <div
        className={`relative w-full rounded-t-xl rounded-b-[42px] border-2 bg-gradient-to-b ${palette.bg} ${palette.height} px-1.5 flex flex-col items-center gap-2 shadow-sm overflow-hidden`}
        style={{ borderColor: palette.border }}
      >
        <div
          className="absolute inset-0 opacity-20 pointer-events-none"
          style={{
            backgroundImage:
              'linear-gradient(45deg, rgba(255,255,255,0.6) 25%, transparent 25%), linear-gradient(-45deg, rgba(255,255,255,0.6) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(255,255,255,0.6) 75%), linear-gradient(-45deg, transparent 75%, rgba(255,255,255,0.6) 75%)',
            backgroundSize: '18px 18px',
          }}
          aria-hidden="true"
        />
        <img
          src={entry.photoURL || LION_LOGO}
          alt={entry.name}
          referrerPolicy="no-referrer"
          className={`relative z-10 rounded-full object-cover ring-2 ring-white shadow-sm ${
            isFirst ? 'w-16 h-16' : 'w-13 h-13'
          }`}
        />
        <div className="relative z-10 text-center w-full space-y-0.5">
          <p className="text-[12px] font-extrabold text-[#1E1E2E] truncate px-0.5">
            {entry.name}
          </p>
          <p className="text-[12px] font-extrabold text-[#E14974] tabular-nums">
            {entry.charmGifted.toLocaleString()}
          </p>
        </div>
      </div>
    </div>
  );
}

function MemberGuardEmptyShield({ rank }: { rank: 2 | 3 }) {
  return (
    <div className="rounded-t-xl rounded-b-[36px] border border-dashed border-[#D8DCE6] bg-[#FAFBFD] py-8 px-2 flex flex-col items-center justify-center gap-1.5 text-[#CBD5E1]">
      <span className="text-xs font-extrabold">#{rank}</span>
      <span className="text-[10px]">Open</span>
    </div>
  );
}
