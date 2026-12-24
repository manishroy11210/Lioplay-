import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpCircle,
  Award,
  Bell,
  Briefcase,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Crown,
  Dices,
  Flag,
  Flame,
  Gamepad2,
  Gavel,
  Gift,
  Headphones,
  Heart,
  Image as ImageIcon,
  LayoutGrid,
  Lock,
  LogOut,
  Megaphone,
  MessageSquare,
  Mic,
  MicOff,
  Minimize2,
  MoreVertical,
  Music,
  Plus,
  Radio,
  RotateCcw,
  Send,
  Settings,
  Share2,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Smile,
  Sparkles,
  Star,
  Trophy,
  Unlock,
  User,
  UserMinus,
  UserPlus,
  UserX,
  Video,
  Volume2,
  VolumeX,
  X,
  Youtube,
} from 'lucide-react';
import { useVoiceRoomSocket } from '../hooks/useVoiceRoomSocket';
import {
  COVER_IMAGES,
  format10DigitId,
  getRoomLevelInfo,
  GIFTS,
  ROOM_LEVEL_TIERS,
} from '../lib/catalog';
import {
  addRoomMemberPoints,
  createRoomMessageId,
  fetchRoomAdmins,
  grantRoomAdmin,
  joinRoomAsMember,
  leaveRoomMembership,
  postRoomMessage,
  removeRoomPresence,
  revokeRoomAdmin,
  setRoomOwnerOnline,
  setRoomPresence,
  submitChatReport,
  subscribeToRoomMembers,
  subscribeToRoomMessages,
  subscribeToRoomPresence,
  updateRoomDetails,
  updateRoomLiveSettings,
} from '../lib/firestoreService';
import { QuickEmojiPicker } from './QuickEmojiPicker';
import { compressAvatarForCloud } from '../lib/imagePicker';
import {
  awardBffTagExp,
  getFrameRingClass,
  getRelationshipTagLevelInfo,
  getRelationshipTagMeta,
  getRoomBubbleClass,
  loadJoinedRoomBadges,
  loadRoomProfilePhoto,
  loadUserBffBonds,
  RELATIONSHIP_TAGS,
  saveJoinedRoomBadges,
  saveRoomProfilePhoto,
  updateBffBondMotto,
  type UserGiftPackageItem,
} from '../lib/shopCatalog';
import { playGiftChime, playLuxuryGiftSound } from '../lib/sound';
import chestBlueOpenImg from '../assets/images/chest_blue_open_1797841360029.jpg';
import {
  getEffectiveYesterdayCharm,
  getEffectiveYesterdayVipGrowth,
  getWeeklyActivenessTier,
  parseRoomGiftMessage,
} from '../lib/dateKeys';
import type { SocialStoreData } from '../lib/socialStore';
import type {
  AuctionState,
  AuctionSubMode,
  BffTagBond,
  GiftDefinition,
  GiftEventOverlay,
  PublicFamily,
  PublicProfile,
  RelationshipTagId,
  RoomAdmin,
  RoomCoverKey,
  RoomMember,
  RoomMessage,
  RoomMode,
  RoomPresence,
  UserAccount,
  UserRoomTagSummary,
  VoiceRoom,
} from '../types';
import { BffSpaceModal } from './BffSpaceModal';
import { FamilyTagBadge } from './FamilyTagBadge';
import { GiftComboButton } from './GiftComboButton';
import { MemberGroupModal, MemberShieldBadge } from './MemberGroupModal';
import { GiftIcon } from './GiftIcon';
import { LioCoinIcon } from './LioCoinIcon';
import { LuxuryGiftOverlay } from './LuxuryGiftOverlay';
import { RelationshipTagIcon, RelationshipTagPill } from './RelationshipTagBadge';
import { RoomLevelBadge } from './RoomLevelBadge';
import { RoomMemberProfileModal, type RoomMemberTarget } from './RoomMemberProfileModal';
import {
  formatChestCountdown,
  loadRoomChestProgress,
  ROOM_TREASURE_CHESTS,
  RoomTreasureBoxModal,
  saveRoomChestProgress,
  type RoomChestDefinition,
  type RoomChestProgress,
  type RoomDailyTaskId,
} from './RoomTreasureBoxModal';
import { getVipNameClass, VipBadge } from './VipBadge';
import { getVipEntryTheme, VipEntryBanner, type VipEntryEvent } from './VipEntryBanner';

interface VoiceRoomViewProps {
  room: VoiceRoom;
  user: UserAccount;
  customAvatarUrl?: string | null;
  giftPackage?: UserGiftPackageItem[];
  leaderboard?: PublicProfile[];
  social?: SocialStoreData;
  remoteFamilies?: PublicFamily[];
  vipActive?: boolean;
  vipLevel?: number;
  equippedFrameId?: string | null;
  equippedRoomBubbleId?: string | null;
  appOwnerUids?: Set<string>;
  liveRoomUsers?: Record<string, string[]>;
  rooms?: VoiceRoom[];
  onSelectRoom?: (room: VoiceRoom) => void;
  onAwardCoins?: (title: string, coinDelta: number, charmDelta?: number) => Promise<void> | void;
  minimized?: boolean;
  onMinimize?: () => void;
  onExpand?: () => void;
  onBack: () => void;
  onSendGift: (params: {
    room: VoiceRoom;
    gift: GiftDefinition;
    quantity: number;
    recipientUid: string;
    recipientName: string;
  }) => Promise<GiftEventOverlay | null>;
  onSendPackageGift?: (params: {
    room: VoiceRoom;
    item: UserGiftPackageItem;
    quantity: number;
    recipientUid: string;
    recipientName: string;
  }) => Promise<GiftEventOverlay | null>;
  onOpenTopUp: () => void;
  onOpenVip?: () => void;
  onOpenOwnMainProfile?: () => void;
  onOpenDirectChat?: (target: { uid: string; displayName: string; photoURL?: string }) => void;
  onToast?: (message: string) => void;
}

const QUANTITIES = [1, 3, 5, 10] as const;
const REACTION_ITEMS = [
  { id: 'wave', emoji: '👋', label: 'Wave' },
  { id: 'thanks', emoji: '🙏', label: 'Thanks' },
  { id: 'heart', emoji: '❤️', label: 'Love' },
  { id: 'fire', emoji: '🔥', label: 'Fire' },
  { id: 'crown', emoji: '👑', label: 'Royal' },
  { id: 'clap', emoji: '👏', label: 'Clap' },
  { id: 'laugh', emoji: '😂', label: 'Haha' },
  { id: 'dj', emoji: '🎧', label: 'Vibe' },
] as const;

type GiftTab = 'package' | 'gift' | 'special' | 'vip';

const TRUTH_PROMPTS = [
  'What is the funniest thing that ever happened to you on a voice call?',
  'Who in this room has the best voice?',
  'What song do you secretly sing in the shower?',
  'What is one talent nobody here knows you have?',
];

const DARE_PROMPTS = [
  'Sing 2 lines of your favorite Bollywood song on mic!',
  'Say a tongue twister 3 times fast without laughing.',
  'Give a 10-second Bollywood hero dialogue!',
  'Compliment two people in the room in Shayari style.',
];

const QUIZ_PROMPTS = [
  'Quiz: Which Indian city is known as the Pink City? (Jaipur)',
  'Quiz: Who composed "Jai Ho"? (A. R. Rahman)',
  'Quiz: How many players are on a cricket team? (11)',
  'Quiz: What is the capital of Maharashtra? (Mumbai)',
];

function extractYoutubeVideoIdClient(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
  try {
    const parsed = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    const vParam = parsed.searchParams.get('v');
    if (vParam && /^[a-zA-Z0-9_-]{11}$/.test(vParam)) return vParam;
    const segments = parsed.pathname.split('/').filter(Boolean);
    if (parsed.hostname.includes('youtu.be') && segments[0] && /^[a-zA-Z0-9_-]{11}$/.test(segments[0])) {
      return segments[0];
    }
    const markerIdx = segments.findIndex((s) => s === 'shorts' || s === 'embed' || s === 'live');
    if (markerIdx >= 0 && segments[markerIdx + 1] && /^[a-zA-Z0-9_-]{11}$/.test(segments[markerIdx + 1])) {
      return segments[markerIdx + 1];
    }
  } catch {
    return null;
  }
  return null;
}

function formatGiftSendError(err: unknown, fallback: string): string {
  if (!(err instanceof Error)) return fallback;
  const raw = err.message || '';
  if (raw.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(raw) as { error?: string };
      const msg = String(parsed.error || '');
      if (/permission|insufficient permissions/i.test(msg)) {
        return 'Permission check blocked this gift — please retry.';
      }
      if (msg) return msg;
    } catch {
      // fall through
    }
  }
  return raw || fallback;
}

function createDefaultClientAuction(): AuctionState {
  return {
    subMode: 'bidding',
    active: false,
    relationshipTagId: null,
    subjectUid: null,
    subjectName: null,
    subjectPhoto: null,
    partnerBUid: null,
    partnerBName: null,
    partnerBPhoto: null,
    relationshipExp: 0,
    itemName: 'BFF Relationship Tag',
    startingBid: 0,
    currentBid: 0,
  };
}

export function VoiceRoomView({
  room,
  user,
  customAvatarUrl,
  giftPackage = [],
  leaderboard = [],
  social,
  remoteFamilies = [],
  vipActive = false,
  vipLevel = 0,
  equippedFrameId = null,
  equippedRoomBubbleId = null,
  appOwnerUids,
  liveRoomUsers = {},
  rooms: allRooms = [],
  onSelectRoom,
  onAwardCoins,
  minimized = false,
  onMinimize,
  onExpand,
  onBack,
  onSendGift,
  onSendPackageGift,
  onOpenTopUp,
  onOpenVip,
  onOpenOwnMainProfile,
  onOpenDirectChat,
  onToast,
}: VoiceRoomViewProps) {
  const [messages, setMessages] = useState<RoomMessage[]>([]);
  const [chatText, setChatText] = useState('');
  const [sendingChat, setSendingChat] = useState(false);

  const isOwnerBadgeUser = useCallback(
    (uid?: string | null) =>
      Boolean(uid && (uid === room.hostUid || appOwnerUids?.has(uid))),
    [room.hostUid, appOwnerUids],
  );

  const profileMap = useMemo(() => {
    const map = new Map<string, PublicProfile>();
    for (const p of leaderboard) map.set(p.uid, p);
    return map;
  }, [leaderboard]);

  const remoteFamilyById = useMemo(() => {
    const map = new Map<string, PublicFamily>();
    for (const f of remoteFamilies) map.set(f.familyId, f);
    return map;
  }, [remoteFamilies]);

  const remoteFamilyByTag = useMemo(() => {
    const map = new Map<string, PublicFamily>();
    for (const f of remoteFamilies) {
      if (f.tag) map.set(f.tag.toUpperCase(), f);
    }
    return map;
  }, [remoteFamilies]);

  const resolveSenderFamily = useCallback(
    (
      uid?: string | null,
      fallbackTag?: string,
      fallbackLevel?: number,
      fallbackWeekly?: string,
    ) => {
      if (uid === user.uid && social?.family?.joined) {
        return {
          tag: social.family.tag,
          level: social.family.level,
          weeklyTag:
            social.family.weeklyTierTag ||
            getWeeklyActivenessTier(social.family.lastWeekActiveness ?? 0).tag,
        };
      }
      const prof = uid ? profileMap.get(uid) : undefined;
      const byId = prof?.familyId ? remoteFamilyById.get(prof.familyId) : undefined;
      const rawTag = fallbackTag || prof?.familyTag;
      const byTag = !byId && rawTag ? remoteFamilyByTag.get(rawTag.toUpperCase()) : undefined;
      const fam = byId || byTag;
      return {
        tag: fam?.tag || prof?.familyTag || fallbackTag,
        level: fam?.level ?? prof?.familyLevel ?? fallbackLevel,
        weeklyTag: fam?.weeklyTierTag || prof?.familyWeeklyTag || fallbackWeekly,
      };
    },
    [user.uid, social?.family, profileMap, remoteFamilyById, remoteFamilyByTag],
  );

  const celebrityUidSet = useMemo(() => {
    const top = [...leaderboard]
      .filter((p) => (p.charmPoints || 0) > 0)
      .sort((a, b) => (b.charmPoints || 0) - (a.charmPoints || 0))
      .slice(0, 12);
    const set = new Set(top.map((p) => p.uid));
    const yTopCharm = [...leaderboard]
      .filter((p) => getEffectiveYesterdayCharm(p) > 0)
      .sort((a, b) => getEffectiveYesterdayCharm(b) - getEffectiveYesterdayCharm(a))[0];
    if (yTopCharm) set.add(yTopCharm.uid);
    const yTopVip = [...leaderboard]
      .filter((p) => getEffectiveYesterdayVipGrowth(p) > 0)
      .sort((a, b) => getEffectiveYesterdayVipGrowth(b) - getEffectiveYesterdayVipGrowth(a))[0];
    if (yTopVip) set.add(yTopVip.uid);
    return set;
  }, [leaderboard]);

  const myFamilyBadge = useMemo(() => {
    const safeVip = vipActive && vipLevel >= 1 ? Math.min(12, Math.floor(vipLevel)) : undefined;
    if (!social?.family?.joined) {
      return safeVip ? { vipLevel: safeVip } : undefined;
    }
    return {
      tag: social.family.tag,
      level: social.family.level,
      weeklyTag:
        social.family.weeklyTierTag ||
        getWeeklyActivenessTier(social.family.lastWeekActiveness ?? 0).tag,
      vipLevel: safeVip,
    };
  }, [social?.family, vipActive, vipLevel]);

  const [vipEntries, setVipEntries] = useState<VipEntryEvent[]>([]);
  const [roomEntryBanners, setRoomEntryBanners] = useState<
    Array<{
      id: string;
      userId: string;
      displayName: string;
      photoURL?: string;
      vipLevel: number;
      hasMemberBadge?: boolean;
      memberLevel?: number;
      timestamp: number;
    }>
  >([]);
  const recentVipEntryAtRef = useRef<Map<string, number>>(new Map());
  const recentRoomEntryByUidRef = useRef<Map<string, number>>(new Map());

  const pushVipEntry = useCallback(
    (entry: VipEntryEvent) => {
      if (!entry || entry.vipLevel < 2) return;
      const safeLvl = Math.max(2, Math.min(12, Math.floor(entry.vipLevel)));
      const normalized: VipEntryEvent = { ...entry, vipLevel: safeLvl };
      const dedupeKey = `${normalized.userId}:${safeLvl}`;
      const now = Date.now();
      const lastAt = recentVipEntryAtRef.current.get(dedupeKey) || 0;
      if (now - lastAt < 8000) return;
      recentVipEntryAtRef.current.set(dedupeKey, now);
      recentRoomEntryByUidRef.current.set(normalized.userId, now);

      setVipEntries((prev) => {
        if (prev.some((e) => e.id === normalized.id)) return prev;
        return [...prev.slice(-2), normalized];
      });
      const durMs = Math.round(getVipEntryTheme(safeLvl).durationSec * 1000) + 250;
      window.setTimeout(() => {
        setVipEntries((prev) => prev.filter((e) => e.id !== normalized.id));
      }, durMs);
    },
    [],
  );

  const pushRoomEntry = useCallback(
    (entry: {
      id: string;
      userId: string;
      displayName: string;
      photoURL?: string;
      vipLevel: number;
      hasRoomBadge?: boolean;
      memberLevel?: number;
      timestamp: number;
    }) => {
      if (!entry || !entry.userId) return;
      const now = Date.now();
      const lastAt = recentRoomEntryByUidRef.current.get(entry.userId) || 0;
      if (now - lastAt < 8000) return;
      recentRoomEntryByUidRef.current.set(entry.userId, now);

      if (entry.vipLevel >= 2) {
        pushVipEntry({
          id: entry.id,
          userId: entry.userId,
          displayName: entry.displayName,
          photoURL: entry.photoURL,
          vipLevel: entry.vipLevel,
          timestamp: entry.timestamp || now,
        });
        return;
      }

      if (entry.userId === user.uid) return;
      const bannerItem = {
        id: entry.id,
        userId: entry.userId,
        displayName: entry.displayName,
        photoURL: entry.photoURL,
        vipLevel: entry.vipLevel || 0,
        hasMemberBadge: entry.hasRoomBadge,
        memberLevel: entry.memberLevel,
        timestamp: entry.timestamp || now,
      };
      setRoomEntryBanners((prev) => [...prev.filter((b) => b.userId !== entry.userId).slice(-2), bannerItem]);
      window.setTimeout(() => {
        setRoomEntryBanners((prev) => prev.filter((b) => b.id !== bannerItem.id));
      }, 4200);
    },
    [pushVipEntry, user.uid],
  );

  // Room Customization & Settings State
  const [currentTitle, setCurrentTitle] = useState(room.title);
  const [currentCoverKey, setCurrentCoverKey] = useState<RoomCoverKey>(room.coverKey || 'lounge');
  const [roomProfilePhoto, setRoomProfilePhoto] = useState<string | null>(
    () => room.roomCoverPhoto || loadRoomProfilePhoto(room.roomId),
  );
  const [chatOff, setChatOff] = useState(Boolean(room.chatOff));
  const [emoteOff, setEmoteOff] = useState(Boolean(room.emoteOff));
  const [ownerSeatExited, setOwnerSeatExited] = useState(false);
  const [cloudPresence, setCloudPresence] = useState<RoomPresence[]>([]);
  const [cloudPresenceLoaded, setCloudPresenceLoaded] = useState(false);
  const [adminsLoaded, setAdminsLoaded] = useState(false);
  const [presenceReadyFallback, setPresenceReadyFallback] = useState(false);

  // Room Badge State
  const [hasRoomBadge, setHasRoomBadge] = useState<boolean>(() =>
    loadJoinedRoomBadges(user.uid).includes(room.roomId),
  );
  const [badgeModalOpen, setBadgeModalOpen] = useState(false);

  // Room Mode Inputs (Video / Auction)
  const [youtubeInput, setYoutubeInput] = useState('');
  const [auctionItemInput, setAuctionItemInput] = useState('Royal Crown Spotlight');
  const [auctionStartInput, setAuctionStartInput] = useState('100');

  // Draggable Minimized Pill Position
  const [pillPos, setPillPos] = useState<{ x: number; y: number }>(() => {
    if (typeof window === 'undefined') return { x: 16, y: 520 };
    return {
      x: Math.max(10, window.innerWidth - 236),
      y: Math.max(60, window.innerHeight - 134),
    };
  });
  const pillRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    dragging: boolean;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  }>({ dragging: false, startX: 0, startY: 0, originX: 0, originY: 0, moved: false });

  // Room Admins, Persistent Members & Seat Moderation State
  const [roomAdmins, setRoomAdmins] = useState<RoomAdmin[]>([]);
  const [roomMembers, setRoomMembers] = useState<RoomMember[]>([]);
  const [joiningMembership, setJoiningMembership] = useState(false);
  const [memberGroupOpen, setMemberGroupOpen] = useState(false);
  const [adminsModalOpen, setAdminsModalOpen] = useState(false);
  const [savingAdminUid, setSavingAdminUid] = useState<string | null>(null);
  const [selectedSeatIndex, setSelectedSeatIndex] = useState<number | null>(null);
  const [liftUpPickerOpen, setLiftUpPickerOpen] = useState(false);

  // Drawers & Modals
  const [roomInfoOpen, setRoomInfoOpen] = useState(false);
  const [roomInfoListTab, setRoomInfoListTab] = useState<'online' | 'members' | null>(null);
  const [profileTarget, setProfileTarget] = useState<RoomMemberTarget | null>(null);
  const [bffModalOpen, setBffModalOpen] = useState(false);
  const [bffBonds, setBffBonds] = useState<BffTagBond[]>(() => loadUserBffBonds(user.uid));
  const [selectedGiftTag, setSelectedGiftTag] = useState<RelationshipTagId | null>(null);
  const [auctionTagPickerOpen, setAuctionTagPickerOpen] = useState(false);
  const [auctionPricePickerOpen, setAuctionPricePickerOpen] = useState(false);
  const [auctionPriceDraft, setAuctionPriceDraft] = useState('100');
  const [auctionSubjectPicker, setAuctionSubjectPicker] = useState<'subject' | 'partnerB' | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [giftDrawerOpen, setGiftDrawerOpen] = useState(false);
  const [activeCombo, setActiveCombo] = useState<{
    gift: GiftDefinition;
    recipientUid: string;
    recipientName: string;
    count: number;
    activeTagId?: RelationshipTagId | null;
  } | null>(null);
  const [comboSending, setComboSending] = useState(false);
  const [roomMenuOpen, setRoomMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsSubSheet, setSettingsSubSheet] = useState<
    'title' | 'cover' | 'announcement' | 'mode' | 'tag' | 'background' | 'password' | null
  >(null);
  const [reactionsOpen, setReactionsOpen] = useState(false);
  const [exitConfirmOpen, setExitConfirmOpen] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportMsgTarget, setReportMsgTarget] = useState<{
    uid?: string;
    name?: string;
    messageId?: string;
    text: string;
  } | null>(null);
  const [reportReason, setReportReason] = useState('');
  const [submittingReport, setSubmittingReport] = useState(false);

  // Room Menu & Settings Controls (Screenshot 1 & 2)
  const [roomTag, setRoomTag] = useState<'Friends' | 'Music' | 'Game' | 'Chats'>(
    room.roomTag === 'Music' || room.roomTag === 'Game' || room.roomTag === 'Chats'
      ? room.roomTag
      : 'Friends',
  );
  const [giftSoundsEnabled, setGiftSoundsEnabled] = useState(true);
  const [roomAnnouncement, setRoomAnnouncement] = useState(room.roomAnnouncement || '');
  const [highQualityMode, setHighQualityMode] = useState(true);
  const [banPhotoChat, setBanPhotoChat] = useState(Boolean(room.banPhotoChat));
  const [passwordEnabled, setPasswordEnabled] = useState(false);
  const [roomPassword, setRoomPassword] = useState('');
  const [manageEvent, setManageEvent] = useState(!room.emoteOff);

  // Feedback Toasts
  const [notice, setNotice] = useState<string | null>(null);

  // Gift Tray State
  const [giftTab, setGiftTab] = useState<GiftTab>('gift');
  const [selectedGift, setSelectedGift] = useState<GiftDefinition>(GIFTS[0]);
  const [selectedPackageItemId, setSelectedPackageItemId] = useState<string | null>(null);
  const [quantity, setQuantity] = useState<number>(1);
  const [qtyMenuOpen, setQtyMenuOpen] = useState(false);
  const [showTagBar, setShowTagBar] = useState(false);
  const [recipientUid, setRecipientUid] = useState<string>(user.uid);
  const [sendingGift, setSendingGift] = useState(false);
  const [giftError, setGiftError] = useState<string | null>(null);
  const [giftOverlays, setGiftOverlays] = useState<GiftEventOverlay[]>([]);
  const [luxuryGiftOverlay, setLuxuryGiftOverlay] = useState<GiftEventOverlay | null>(null);
  const [reactions, setReactions] = useState<Array<{ id: string; emoji: string; label: string; by: string }>>([]);
  const [roomCharmLocal, setRoomCharmLocal] = useState(room.charmTotal);

  // Room Daily Task Treasure Boxes (3-Hour total timer — ticks in a ref to prevent 1s room re-renders!)
  const [treasureModalOpen, setTreasureModalOpen] = useState(false);
  const [chestProgress, setChestProgress] = useState<RoomChestProgress>(() =>
    loadRoomChestProgress(user.uid),
  );
  const chestProgressRef = useRef<RoomChestProgress>(chestProgress);
  useEffect(() => {
    chestProgressRef.current = chestProgress;
  }, [chestProgress]);

  useEffect(() => {
    const loaded = loadRoomChestProgress(user.uid);
    chestProgressRef.current = loaded;
    setChestProgress(loaded);
  }, [user.uid]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      const cur = chestProgressRef.current;
      if (cur.watchSeconds >= 10800) return;
      const nextSeconds = Math.min(10800, cur.watchSeconds + 1);
      const next: RoomChestProgress = {
        ...cur,
        watchSeconds: nextSeconds,
      };
      chestProgressRef.current = next;

      // Save to localStorage every 15 seconds silently (no full-room re-render!)
      if (nextSeconds % 15 === 0) {
        saveRoomChestProgress(user.uid, next);
      }
      // Only trigger a React state update when a chest newly unlocks OR modal is open!
      const unlockedNow = ROOM_TREASURE_CHESTS.some(
        (c) => cur.watchSeconds < c.unlockSeconds && nextSeconds >= c.unlockSeconds,
      );
      if (unlockedNow || treasureModalOpen) {
        setChestProgress(next);
      }
    }, 1000);
    return () => {
      window.clearInterval(interval);
      saveRoomChestProgress(user.uid, chestProgressRef.current);
    };
  }, [user.uid, treasureModalOpen]);

  const completeRoomDailyTask = useCallback(
    (taskId: RoomDailyTaskId) => {
      let reduced = false;
      setChestProgress((prev) => {
        if (prev.completedTaskIds.includes(taskId)) return prev;
        reduced = true;
        const next: RoomChestProgress = {
          ...prev,
          watchSeconds: Math.min(10800, prev.watchSeconds + 60),
          completedTaskIds: [...prev.completedTaskIds, taskId],
        };
        saveRoomChestProgress(user.uid, next);
        return next;
      });
      if (reduced) {
        showNotice('Task complete! Treasure Box countdown decreased by 1 minute!');
      }
    },
    [user.uid],
  );

  const availablePackageGifts = useMemo(
    () => giftPackage.filter((item) => item.count > 0),
    [giftPackage],
  );
  const activePackageGift = useMemo(
    () =>
      availablePackageGifts.find((item) => item.id === selectedPackageItemId) ||
      availablePackageGifts[0] ||
      null,
    [availablePackageGifts, selectedPackageItemId],
  );
  const totalPackageGiftCount = useMemo(
    () => availablePackageGifts.reduce((sum, item) => sum + item.count, 0),
    [availablePackageGifts],
  );

  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const isHost = room.hostUid === user.uid;

  const showNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice((p) => (p === msg ? null : p)), 2800);
  };

  const roomEnteredAtRef = useRef<number>(Date.now());
  const awardedAuctionEndRef = useRef<number>(0);

  useEffect(() => {
    roomEnteredAtRef.current = Date.now();
    awardedAuctionEndRef.current = 0;
    setRoomCharmLocal(room.charmTotal);
    setHasRoomBadge(loadJoinedRoomBadges(user.uid).includes(room.roomId));
    setOwnerSeatExited(false);
    setCloudPresence([]);
    setCloudPresenceLoaded(false);
    setAdminsLoaded(false);
    setPresenceReadyFallback(false);
    const fallbackTimer = window.setTimeout(() => {
      setPresenceReadyFallback(true);
    }, 4500);
    return () => window.clearTimeout(fallbackTimer);
  }, [room.roomId, user.uid]);

  useEffect(() => {
    setRoomCharmLocal(room.charmTotal);
    setCurrentTitle(room.title);
    setCurrentCoverKey(room.coverKey || 'lounge');
    setRoomProfilePhoto(
      room.roomCoverPhoto !== undefined
        ? room.roomCoverPhoto || null
        : loadRoomProfilePhoto(room.roomId),
    );
    if (
      room.roomTag === 'Friends' ||
      room.roomTag === 'Music' ||
      room.roomTag === 'Game' ||
      room.roomTag === 'Chats'
    ) {
      setRoomTag(room.roomTag);
    }
    if (room.roomAnnouncement !== undefined) setRoomAnnouncement(room.roomAnnouncement || '');
    if (typeof room.chatOff === 'boolean') setChatOff(room.chatOff);
    if (typeof room.emoteOff === 'boolean') {
      setEmoteOff(room.emoteOff);
      setManageEvent(!room.emoteOff);
    }
    if (typeof room.banPhotoChat === 'boolean') setBanPhotoChat(room.banPhotoChat);
  }, [
    room.roomId,
    room.charmTotal,
    room.title,
    room.coverKey,
    room.roomCoverPhoto,
    room.roomTag,
    room.roomAnnouncement,
    room.chatOff,
    room.emoteOff,
    room.banPhotoChat,
  ]);

  const handleUploadRoomProfilePhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!isHost && !activeAdminUids.has(user.uid)) {
      showNotice('Only Room Owner or Admins can change Room Cover.');
      return;
    }
    try {
      const compressed = await compressAvatarForCloud(file, 55000);
      saveRoomProfilePhoto(room.roomId, compressed);
      setRoomProfilePhoto(compressed);
      await updateRoomDetails(room.roomId, { roomCoverPhoto: compressed });
      showNotice('Room cover photo updated for everyone!');
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Failed to load room photo.');
    }
  };

  const appendUniqueMessage = useCallback((msg: RoomMessage) => {
    setMessages((prev) => {
      if (prev.some((m) => m.id === msg.id)) return prev;
      return [...prev, msg];
    });
  }, []);

  const buildGiftChatMessage = useCallback(
    (gift: GiftEventOverlay): RoomMessage => {
      const hasLuck =
        typeof gift.receiverRewardCoins === 'number' && gift.receiverRewardCoins > 0;
      const luckPct = gift.receiverLuckPct || 0;
      const luckLabel = luckPct >= 200 ? '200%' : `${luckPct}%`;
      const qtyPart = gift.quantity > 1 ? ` x${gift.quantity}` : '';
      const text = hasLuck
        ? `Sent ${gift.giftName}${qtyPart} to ${gift.recipientName} (+${gift.charmAwarded.toLocaleString()} Charm · Lucky ${luckLabel}: +${gift.receiverRewardCoins!.toLocaleString()} Coins!)`
        : `Sent ${gift.giftName}${qtyPart} to ${gift.recipientName} (+${gift.charmAwarded.toLocaleString()} Charm)`;
      const senderProf = profileMap.get(gift.senderUid);
      return {
        id: gift.messageId || `gmsg_${gift.id}`,
        senderUid: gift.senderUid,
        senderName: gift.senderName,
        senderFamilyTag: gift.senderFamilyTag || senderProf?.familyTag,
        senderFamilyLevel: gift.senderFamilyLevel ?? senderProf?.familyLevel,
        senderWeeklyTag: gift.senderWeeklyTag || senderProf?.familyWeeklyTag,
        senderVipLevel: gift.senderVipLevel || (senderProf?.vipActive ? senderProf?.vipLevel : undefined),
        text,
        kind: 'gift',
        createdAt: gift.createdAt || Date.now(),
      };
    },
    [profileMap],
  );

  const recentGiftSignatureAtRef = useRef<Map<string, number>>(new Map());
  const luxuryTimerRef = useRef<number | null>(null);
  const pushGiftOverlay = useCallback(
    (gift: GiftEventOverlay) => {
      const sigKey = `${gift.senderUid}:${gift.charmAwarded}:${gift.recipientName}`;
      recentGiftSignatureAtRef.current.set(sigKey, Date.now());
      if (gift.messageId) {
        recentGiftSignatureAtRef.current.set(`msg:${gift.messageId}`, Date.now());
      }
      setGiftOverlays((prev) => {
        if (prev.some((g) => g.id === gift.id)) return prev;
        return [...prev.slice(-3), gift];
      });
      const def = GIFTS.find((g) => g.id === gift.giftTypeId);
      const hasCustomAudio =
        def?.id === 'dream_palace' ||
        def?.id === 'rainbow_ferrari' ||
        def?.id === 'sports_car';
      if (!speakerMutedRef.current && giftSoundsRef.current && !hasCustomAudio) {
        playLuxuryGiftSound(def?.fxPreset, def?.id);
      }
      if (def?.isLuxury3d) {
        setLuxuryGiftOverlay(gift);
        if (luxuryTimerRef.current) {
          window.clearTimeout(luxuryTimerRef.current);
        }
        const durMs =
          def.id === 'imperial_phoenix'
            ? 5000
            : def.id === 'dream_palace'
              ? 4750
              : def.id === 'rainbow_ferrari' || def.id === 'sports_car'
                ? 4800
                : def.coinCost >= 100000
                  ? 4800
                  : def.fxPreset === 'rose_car' ||
                      def.fxPreset === 'flower_goddess' ||
                      def.fxPreset === 'a_kiss' ||
                      def.fxPreset === 'sakura_kiss'
                    ? 4600
                    : 4400;
        luxuryTimerRef.current = window.setTimeout(() => {
          setLuxuryGiftOverlay((cur) => (cur?.id === gift.id ? null : cur));
        }, durMs);
      }
      setTimeout(() => {
        setGiftOverlays((prev) => prev.filter((g) => g.id !== gift.id));
      }, 4200);
    },
    [],
  );

  const speakerMutedRef = useRef(false);
  const giftSoundsRef = useRef(true);
  useEffect(() => {
    giftSoundsRef.current = giftSoundsEnabled;
  }, [giftSoundsEnabled]);

  const firestoreAdminUids = useMemo(() => roomAdmins.map((a) => a.uid), [roomAdmins]);

  const initialUserTag: UserRoomTagSummary | null = useMemo(() => {
    if (bffBonds.length === 0) return null;
    const top = [...bffBonds].sort((a, b) => b.exp - a.exp)[0];
    const lvl = getRelationshipTagLevelInfo(top.exp);
    return {
      tagId: top.tagId,
      level: lvl.level,
      partnerName: top.partnerName,
      exp: top.exp,
    };
  }, [bffBonds]);

  const liveRoomDoc = useMemo(
    () => allRooms.find((r) => r.roomId === room.roomId) || room,
    [allRooms, room],
  );

  const initialLiveState = useMemo(
    () => ({
      roomMode: liveRoomDoc.roomMode,
      youtubeVideoId: liveRoomDoc.youtubeVideoId,
      sideSeatEnabled: liveRoomDoc.sideSeatEnabled,
      auctionState: liveRoomDoc.auctionState,
      liveStateAt: liveRoomDoc.liveStateAt,
    }),
    [
      liveRoomDoc.roomMode,
      liveRoomDoc.youtubeVideoId,
      liveRoomDoc.sideSeatEnabled,
      liveRoomDoc.auctionState,
      liveRoomDoc.liveStateAt,
    ],
  );

  const {
    connected,
    roomInitReceived,
    wsLiveStateAt,
    roomState,
    micActive,
    speakerMuted,
    audioBlocked,
    micError,
    localVolume,
    voiceTransport,
    rtcPeerCount,
    startMic,
    stopMic,
    toggleSpeaker,
    unlockAudio,
    clearMicError,
    claimSeat,
    leaveSeat,
    toggleSeatLock,
    syncRoomAdmins,
    moderateMuteUser,
    moderateRemoveSeat,
    moderateKickUser,
    moderateLiftUser,
    toggleSideSeat,
    setRoomBadgeJoined,
    setRoomMode,
    setYoutubeVideo,
    sendAuctionAction,
    triggerRoomGame,
    broadcastChat,
    broadcastGift,
    announceVipEntry,
    awardRoomUserTag,
  } = useVoiceRoomSocket({
    roomId: room.roomId,
    hostUid: room.hostUid,
    user,
    initialAdminUids: firestoreAdminUids,
    hasRoomBadge,
    vipLevel: vipActive ? vipLevel : 0,
    memberLevel: roomMembers.find((m) => m.uid === user.uid)?.memberLevel || (isHost ? 1 : 0),
    initialUserTag,
    initialLiveState,
    onRemoteMessage: appendUniqueMessage,
    onVipEntry: pushVipEntry,
    onRoomEntry: pushRoomEntry,
    onRemoteGift: (gift) => {
      pushGiftOverlay(gift);
      appendUniqueMessage(buildGiftChatMessage(gift));
      if (gift.senderUid !== user.uid) {
        if (gift.tagId && gift.recipientName === user.displayName) {
          const { updatedList } = awardBffTagExp({
            ownerUid: user.uid,
            partnerUid: gift.senderUid,
            partnerName: gift.senderName,
            tagId: gift.tagId,
            expDelta: gift.charmAwarded,
            giftTypeId: gift.giftTypeId,
          });
          setBffBonds(updatedList);
        }
        setRoomCharmLocal((prev) => {
          const next = prev + gift.charmAwarded;
          const oldLvl = getRoomLevelInfo(prev).current.level;
          const newLvlInfo = getRoomLevelInfo(next).current;
          if (newLvlInfo.level > oldLvl) {
            showNotice(`Room reached Lv.${newLvlInfo.level}! ${newLvlInfo.maxAdmins} Admin slots unlocked!`);
          }
          return next;
        });
      }
    },
    onModerationEvent: ({ action, byName, seatIndex }) => {
      if (action === 'muted') {
        showNotice(`Your mic was muted by ${byName}.`);
      } else if (action === 'unmuted') {
        showNotice(`Your mic was unmuted by ${byName} — tap Mic to speak!`);
      } else if (action === 'removed_seat') {
        showNotice(`You were removed from the seat by ${byName}.`);
      } else if (action === 'lifted') {
        showNotice(`You were lifted to Seat ${seatIndex || 1} by ${byName}.`);
      } else if (action === 'kicked') {
        setMessages([]);
        onToast?.(`You were kicked from "${currentTitle}" by ${byName}.`);
        onBack();
      }
    },
    onModerationAudit: ({ targetUserId, text }) => {
      if (targetUserId !== user.uid && text) {
        showNotice(text);
      }
    },
  });

  useEffect(() => {
    speakerMutedRef.current = speakerMuted;
  }, [speakerMuted]);

  useEffect(() => {
    let active = true;
    let hadCloudMessages = false;
    let hydrated = false;
    setMessages([]);
    const seenOverlayMsgIds = new Set<string>();
    const unsubMessages = subscribeToRoomMessages(room.roomId, (cloudHistory) => {
      if (!active) return;
      if (cloudHistory.length === 0) {
        hydrated = true;
        if (hadCloudMessages) {
          hadCloudMessages = false;
          setMessages([]);
        }
        return;
      }
      if (!hydrated) {
        for (const m of cloudHistory) {
          seenOverlayMsgIds.add(m.id);
        }
      }
      const wasHydrated = hydrated;
      hydrated = true;
      hadCloudMessages = true;

      if (wasHydrated) {
        const now = Date.now();
        for (const m of cloudHistory) {
          if (m.kind !== 'gift' || seenOverlayMsgIds.has(m.id)) continue;
          seenOverlayMsgIds.add(m.id);
          if (m.senderUid === user.uid) continue;
          if ((recentGiftSignatureAtRef.current.get(`msg:${m.id}`) || 0) > now - 10000) continue;
          const parsed = parseRoomGiftMessage(m.text);
          if (!parsed) continue;
          const sigKey = `${m.senderUid}:${parsed.charmGain}:${parsed.recipientName}`;
          if ((recentGiftSignatureAtRef.current.get(sigKey) || 0) > now - 9000) continue;
          const baseName = parsed.giftLabel
            .replace(/\s*[x×]\d+$/i, '')
            .replace(/\s*\(Package\)$/i, '')
            .trim()
            .toLowerCase();
          const matchedGift = GIFTS.find(
            (g) => g.name.toLowerCase() === baseName || g.id.toLowerCase() === baseName,
          );
          const qtyMatch = parsed.giftLabel.match(/[x×](\d+)$/i);
          const qtyNum = qtyMatch ? Math.max(1, Number(qtyMatch[1])) : 1;
          pushGiftOverlay({
            id: `fb_${m.id}`,
            messageId: m.id,
            senderUid: m.senderUid,
            senderName: m.senderName,
            senderFamilyTag: m.senderFamilyTag,
            senderFamilyLevel: m.senderFamilyLevel,
            senderWeeklyTag: m.senderWeeklyTag,
            senderVipLevel: m.senderVipLevel,
            recipientName: parsed.recipientName,
            giftTypeId: matchedGift?.id || 'rose',
            giftName: matchedGift?.name || parsed.giftLabel.replace(/\s*[x×]\d+$/i, '').trim(),
            quantity: qtyNum,
            charmAwarded: parsed.charmGain,
            receiverLuckPct: parsed.luckLabel ? Number(parsed.luckLabel.replace(/[^\d]/g, '')) || 0 : undefined,
            receiverRewardCoins: parsed.coinGain || undefined,
            createdAt: m.createdAt || now,
          });
        }
      }

      setMessages((prev) => {
        const seen = new Set(prev.map((m) => m.id));
        const incoming = cloudHistory.filter(
          (m) =>
            !seen.has(m.id) &&
            (m.kind !== 'gift' ||
              wasHydrated ||
              m.createdAt >= roomEnteredAtRef.current - 120_000),
        );
        if (incoming.length === 0) return prev;
        return [...prev, ...incoming].sort((a, b) => a.createdAt - b.createdAt);
      });
    });
    const unsubMembers = subscribeToRoomMembers(room.roomId, (members) => {
      if (active) setRoomMembers(members);
    });
    fetchRoomAdmins(room.roomId)
      .then((list) => {
        if (active) {
          setRoomAdmins(list);
          if (isHost) {
            syncRoomAdmins(list.map((a) => a.uid));
          }
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setAdminsLoaded(true);
      });
    return () => {
      active = false;
      unsubMessages();
      unsubMembers();
      setRoomAdmins([]);
      setRoomMembers([]);
      setMessages([]);
      setGiftOverlays([]);
      setLuxuryGiftOverlay(null);
      setActiveCombo(null);
    };
  }, [room.roomId, user.uid, isHost, syncRoomAdmins, pushGiftOverlay]);

  useEffect(() => {
    if (connected && isHost && roomAdmins.length > 0) {
      syncRoomAdmins(roomAdmins.map((a) => a.uid));
    }
  }, [connected, isHost, roomAdmins, syncRoomAdmins]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const mySeat = useMemo(
    () => roomState.seats.find((s) => s.userId === user.uid),
    [roomState.seats, user.uid],
  );

  const recipientOptions = useMemo(() => {
    const map = new Map<string, { uid: string; label: string }>();
    map.set(user.uid, { uid: user.uid, label: `Stage Spotlight (${user.displayName})` });
    for (const s of roomState.seats) {
      if (s.userId !== user.uid) {
        map.set(s.userId, { uid: s.userId, label: `Seat ${s.seatIndex} · ${s.displayName}` });
      }
    }
    for (const p of roomState.participants) {
      if (p.userId !== user.uid && !map.has(p.userId)) {
        map.set(p.userId, { uid: p.userId, label: p.displayName });
      }
    }
    if (room.hostUid && room.hostUid !== user.uid && !map.has(room.hostUid)) {
      map.set(room.hostUid, { uid: room.hostUid, label: `Host · ${room.hostName}` });
    }
    return Array.from(map.values());
  }, [roomState.seats, roomState.participants, room.hostUid, room.hostName, user.uid, user.displayName]);

  const selectedRecipientName =
    recipientUid === user.uid
      ? user.displayName
      : roomState.seats.find((s) => s.userId === recipientUid)?.displayName ||
        roomState.participants.find((p) => p.userId === recipientUid)?.displayName ||
        (recipientUid === room.hostUid ? room.hostName : undefined) ||
        profileMap.get(recipientUid)?.displayName ||
        'Speaker';

  const selectedRecipientAvatar = useMemo(() => {
    if (recipientUid === user.uid) return customAvatarUrl || user.photoURL || null;
    return (
      roomState.seats.find((s) => s.userId === recipientUid)?.photoURL ||
      roomState.participants.find((p) => p.userId === recipientUid)?.photoURL ||
      null
    );
  }, [recipientUid, user.uid, user.photoURL, customAvatarUrl, roomState.seats, roomState.participants]);

  const handleChatSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    unlockAudio();
    if (chatOff) {
      showNotice('Chat is currently turned off by the room owner.');
      return;
    }
    const trimmed = chatText.trim();
    if (!trimmed || sendingChat) return;
    setSendingChat(true);
    setChatText('');
    const msgId = createRoomMessageId();
    const optimistic: RoomMessage = {
      id: msgId,
      senderUid: user.uid,
      senderName: user.displayName,
      senderFamilyTag: myFamilyBadge?.tag,
      senderFamilyLevel: myFamilyBadge?.level,
      senderWeeklyTag: myFamilyBadge?.weeklyTag,
      senderVipLevel: myFamilyBadge?.vipLevel,
      text: trimmed,
      kind: 'chat',
      createdAt: Date.now(),
    };
    appendUniqueMessage(optimistic);
    broadcastChat(optimistic);
    completeRoomDailyTask('send_message');
    const wordCount = trimmed.split(/\s+/).filter(Boolean).length;
    if (wordCount > 5 && isJoinedMember) {
      void addRoomMemberPoints({
        roomId: room.roomId,
        uid: user.uid,
        displayName: user.displayName,
        photoURL: customAvatarUrl || user.photoURL,
        taskType: 'chat',
        pointsDelta: 5,
        allowCreateForHost: isHost,
      });
    }
    try {
      await postRoomMessage(room.roomId, user, trimmed, 'chat', myFamilyBadge, msgId);
    } catch {
      showNotice('Sent live — message cloud backup paused.');
    } finally {
      setSendingChat(false);
    }
  };

  const handleGiftSubmit = async () => {
    setGiftError(null);

    if (giftTab === 'package') {
      if (!activePackageGift || !onSendPackageGift) {
        setGiftError('Your Gift Package is empty! Spin Family Gacha to win gifts.');
        return;
      }
      const sendQty = Math.min(quantity, activePackageGift.count);
      if (sendQty <= 0) {
        setGiftError('Not enough gifts in Package.');
        return;
      }
      setSendingGift(true);
      try {
        const res = await onSendPackageGift({
          room,
          item: activePackageGift,
          quantity: sendQty,
          recipientUid,
          recipientName: selectedRecipientName,
        });
        if (res) {
          const enrichedPkg: GiftEventOverlay = {
            ...res,
            senderFamilyTag: res.senderFamilyTag || myFamilyBadge?.tag,
            senderFamilyLevel: res.senderFamilyLevel ?? myFamilyBadge?.level,
            senderWeeklyTag: res.senderWeeklyTag || myFamilyBadge?.weeklyTag,
            senderVipLevel: res.senderVipLevel ?? myFamilyBadge?.vipLevel,
          };
          const pkgMsg = buildGiftChatMessage(enrichedPkg);
          appendUniqueMessage(pkgMsg);
          broadcastChat(pkgMsg);
          pushGiftOverlay(enrichedPkg);
          broadcastGift(enrichedPkg);
          completeRoomDailyTask('send_gift');
          const prevLvl = getRoomLevelInfo(roomCharmLocal).current.level;
          const nextCharm = roomCharmLocal + res.charmAwarded;
          const nextLvlInfo = getRoomLevelInfo(nextCharm).current;
          setRoomCharmLocal(nextCharm);
          if (nextLvlInfo.level > prevLvl) {
            showNotice(`Room Level Up! Lv.${nextLvlInfo.level} unlocked ${nextLvlInfo.maxAdmins} Admin slots!`);
          }
          setGiftDrawerOpen(false);
        }
      } catch (err) {
        setGiftError(formatGiftSendError(err, 'Could not send Package gift.'));
      } finally {
        setSendingGift(false);
      }
      return;
    }

    const cost = selectedGift.coinCost * quantity;
    if (user.coins < cost) {
      setGiftError(`Need ${cost.toLocaleString()} Lio Coin. Visit Top-Up to refill!`);
      return;
    }
    setSendingGift(true);
    try {
      const res = await onSendGift({
        room,
        gift: selectedGift,
        quantity,
        recipientUid,
        recipientName: selectedRecipientName,
      });
      if (res) {
        const activeTagId =
          selectedGiftTag ||
          (activeRoomMode === 'auction' && effectiveAuction?.relationshipTagId
            ? effectiveAuction.relationshipTagId
            : null);

        let tagLevel: number | undefined;
        if (activeTagId) {
          const targetSeat = roomState.seats.find((s) => s.userId === recipientUid);
          const targetParticipant = roomState.participants.find((p) => p.userId === recipientUid);
          const partnerPhoto = targetSeat?.photoURL || targetParticipant?.photoURL;
          const { updatedList, bond } = awardBffTagExp({
            ownerUid: user.uid,
            partnerUid: recipientUid,
            partnerName: selectedRecipientName,
            partnerPhoto,
            tagId: activeTagId,
            expDelta: res.charmAwarded,
            giftTypeId: selectedGift.id,
          });
          setBffBonds(updatedList);
          const lvl = getRelationshipTagLevelInfo(bond.exp);
          tagLevel = lvl.level;
          awardRoomUserTag({
            targetUid: recipientUid,
            targetName: selectedRecipientName,
            tagId: activeTagId,
            level: lvl.level,
            partnerName: user.displayName,
            exp: bond.exp,
          });
          const tagMeta = getRelationshipTagMeta(activeTagId);
          const tagChat = await postRoomMessage(
            room.roomId,
            user,
            `Gifted ${selectedGift.name} to ${selectedRecipientName} & upgraded [${tagMeta.label} Lv.${lvl.level}]!`,
            'gift',
            myFamilyBadge,
          );
          appendUniqueMessage(tagChat);
          broadcastChat(tagChat);
        }

        const enrichedOverlay: GiftEventOverlay = {
          ...res,
          senderFamilyTag: res.senderFamilyTag || myFamilyBadge?.tag,
          senderFamilyLevel: res.senderFamilyLevel ?? myFamilyBadge?.level,
          senderWeeklyTag: res.senderWeeklyTag || myFamilyBadge?.weeklyTag,
          senderVipLevel: res.senderVipLevel ?? myFamilyBadge?.vipLevel,
          ...(activeTagId ? { tagId: activeTagId, tagLevel } : {}),
        };
        const giftChatMsg = buildGiftChatMessage(enrichedOverlay);
        appendUniqueMessage(giftChatMsg);
        broadcastChat(giftChatMsg);
        pushGiftOverlay(enrichedOverlay);
        broadcastGift(enrichedOverlay);
        if (isJoinedMember && cost >= 10) {
          void addRoomMemberPoints({
            roomId: room.roomId,
            uid: user.uid,
            displayName: user.displayName,
            photoURL: customAvatarUrl || user.photoURL,
            taskType: 'gift',
            pointsDelta: Math.max(1, Math.floor(cost / 10)),
            allowCreateForHost: isHost,
          });
        }
        if (activeRoomMode === 'auction' && effectiveAuction?.subMode === 'relationship') {
          void updateRoomLiveSettings(room.roomId, {
            auctionState: {
              ...effectiveAuction,
              relationshipExp: (effectiveAuction.relationshipExp || 0) + res.charmAwarded,
            },
            liveStateAt: Date.now(),
          });
        }
        completeRoomDailyTask('send_gift');
        const prevLvl = getRoomLevelInfo(roomCharmLocal).current.level;
        const nextCharm = roomCharmLocal + res.charmAwarded;
        const nextLvlInfo = getRoomLevelInfo(nextCharm).current;
        setRoomCharmLocal(nextCharm);
        if (nextLvlInfo.level > prevLvl) {
          showNotice(`Room Level Up! Lv.${nextLvlInfo.level} unlocked ${nextLvlInfo.maxAdmins} Admin slots!`);
        }
        setGiftDrawerOpen(false);
        setQtyMenuOpen(false);
        setActiveCombo({
          gift: selectedGift,
          recipientUid,
          recipientName: selectedRecipientName,
          count: quantity,
          activeTagId,
        });
      }
    } catch (err) {
      setGiftError(formatGiftSendError(err, 'Could not complete gift send.'));
    } finally {
      setSendingGift(false);
    }
  };

  const handleComboTap = async () => {
    if (!activeCombo || comboSending) return;
    const cost = activeCombo.gift.coinCost;
    if (user.coins < cost) {
      showNotice(`Need ${cost.toLocaleString()} Lio Coin for combo! Visit Top-Up to refill.`);
      setActiveCombo(null);
      return;
    }
    setComboSending(true);
    try {
      const res = await onSendGift({
        room,
        gift: activeCombo.gift,
        quantity: 1,
        recipientUid: activeCombo.recipientUid,
        recipientName: activeCombo.recipientName,
      });
      if (res) {
        const nextCount = activeCombo.count + 1;
        setActiveCombo((prev) => (prev ? { ...prev, count: nextCount } : null));

        let tagLevel: number | undefined;
        if (activeCombo.activeTagId) {
          const targetSeat = roomState.seats.find((s) => s.userId === activeCombo.recipientUid);
          const targetParticipant = roomState.participants.find((p) => p.userId === activeCombo.recipientUid);
          const partnerPhoto = targetSeat?.photoURL || targetParticipant?.photoURL;
          const { updatedList, bond } = awardBffTagExp({
            ownerUid: user.uid,
            partnerUid: activeCombo.recipientUid,
            partnerName: activeCombo.recipientName,
            partnerPhoto,
            tagId: activeCombo.activeTagId,
            expDelta: res.charmAwarded,
            giftTypeId: activeCombo.gift.id,
          });
          setBffBonds(updatedList);
          const lvl = getRelationshipTagLevelInfo(bond.exp);
          tagLevel = lvl.level;
          awardRoomUserTag({
            targetUid: activeCombo.recipientUid,
            targetName: activeCombo.recipientName,
            tagId: activeCombo.activeTagId,
            level: lvl.level,
            partnerName: user.displayName,
            exp: bond.exp,
          });
        }

        const enrichedOverlay: GiftEventOverlay = {
          ...res,
          senderFamilyTag: res.senderFamilyTag || myFamilyBadge?.tag,
          senderFamilyLevel: res.senderFamilyLevel ?? myFamilyBadge?.level,
          senderWeeklyTag: res.senderWeeklyTag || myFamilyBadge?.weeklyTag,
          senderVipLevel: res.senderVipLevel ?? myFamilyBadge?.vipLevel,
          ...(activeCombo.activeTagId ? { tagId: activeCombo.activeTagId, tagLevel } : {}),
        };
        const comboChatMsg = buildGiftChatMessage(enrichedOverlay);
        appendUniqueMessage(comboChatMsg);
        broadcastChat(comboChatMsg);
        pushGiftOverlay(enrichedOverlay);
        broadcastGift(enrichedOverlay);
        if (isJoinedMember && cost >= 10) {
          void addRoomMemberPoints({
            roomId: room.roomId,
            uid: user.uid,
            displayName: user.displayName,
            photoURL: customAvatarUrl || user.photoURL,
            taskType: 'gift',
            pointsDelta: Math.max(1, Math.floor(cost / 10)),
            allowCreateForHost: isHost,
          });
        }
        if (activeRoomMode === 'auction' && effectiveAuction?.subMode === 'relationship') {
          void updateRoomLiveSettings(room.roomId, {
            auctionState: {
              ...effectiveAuction,
              relationshipExp: (effectiveAuction.relationshipExp || 0) + res.charmAwarded,
            },
            liveStateAt: Date.now(),
          });
        }
        const nextCharm = roomCharmLocal + res.charmAwarded;
        setRoomCharmLocal(nextCharm);
      }
    } catch (err) {
      showNotice(formatGiftSendError(err, 'Combo send failed.'));
    } finally {
      setComboSending(false);
    }
  };

  const handleTriggerReaction = (emoji: string, label: string) => {
    if (emoteOff) {
      showNotice('Emotes are currently turned off by the room owner.');
      return;
    }
    const rxId = `${Date.now()}_${Math.random()}`;
    setReactions((prev) => [...prev.slice(-4), { id: rxId, emoji, label, by: user.displayName }]);
    setTimeout(() => {
      setReactions((prev) => prev.filter((r) => r.id !== rxId));
    }, 2200);
  };

  const handleExitRoom = useCallback(() => {
    void removeRoomPresence(room.roomId, user.uid);
    if (isHost) {
      void setRoomOwnerOnline(room.roomId, false);
    }
    setMessages([]);
    setGiftOverlays([]);
    setLuxuryGiftOverlay(null);
    setActiveCombo(null);
    setChatText('');
    setChatOpen(false);
    onBack();
  }, [onBack, room.roomId, user.uid, isHost]);

  const handleMinimizeClick = () => {
    if (onMinimize) {
      onMinimize();
    } else if (isHost) {
      setExitConfirmOpen(true);
    } else {
      handleExitRoom();
    }
  };

  const roomLevelInfo = getRoomLevelInfo(roomCharmLocal);
  const memberUidSet = useMemo(() => {
    const set = new Set<string>(roomMembers.map((m) => m.uid));
    set.add(room.hostUid);
    return set;
  }, [roomMembers, room.hostUid]);
  const memberLevelByUid = useMemo(() => {
    const map = new Map<string, number>();
    for (const m of roomMembers) {
      map.set(m.uid, m.memberLevel || 1);
    }
    if (!map.has(room.hostUid)) {
      map.set(room.hostUid, 1);
    }
    return map;
  }, [roomMembers, room.hostUid]);
  const myMemberRecord = useMemo(
    () => roomMembers.find((m) => m.uid === user.uid) || null,
    [roomMembers, user.uid],
  );
  const myMemberLevel = myMemberRecord?.memberLevel || 1;
  const isJoinedMember = isHost || roomMembers.some((m) => m.uid === user.uid);
  const myMemberRank = useMemo(() => {
    if (!isJoinedMember) return null;
    const idx = roomMembers.findIndex((m) => m.uid === user.uid);
    return idx >= 0 ? idx + 1 : 1;
  }, [isJoinedMember, roomMembers, user.uid]);

  // Award 5-minute Voice Room member group watch points automatically while inside room
  useEffect(() => {
    if (!isJoinedMember) return;
    const timer = window.setInterval(() => {
      void addRoomMemberPoints({
        roomId: room.roomId,
        uid: user.uid,
        displayName: user.displayName,
        photoURL: customAvatarUrl || user.photoURL,
        taskType: 'watch',
        pointsDelta: vipActive ? 10 : 5,
        allowCreateForHost: isHost,
      });
    }, 300000);
    return () => window.clearInterval(timer);
  }, [isJoinedMember, room.roomId, user.uid, user.displayName, user.photoURL, customAvatarUrl, vipActive, isHost]);

  const handleJoinMemberGroup = async () => {
    if (joiningMembership || isJoinedMember) return;
    setJoiningMembership(true);
    try {
      const created = await joinRoomAsMember({
        roomId: room.roomId,
        user: {
          uid: user.uid,
          displayName: user.displayName,
          photoURL: customAvatarUrl || user.photoURL,
        },
      });
      setRoomMembers((prev) => [created, ...prev.filter((m) => m.uid !== user.uid)]);
      const nextBadges = Array.from(new Set([...loadJoinedRoomBadges(user.uid), room.roomId]));
      saveJoinedRoomBadges(user.uid, nextBadges);
      setHasRoomBadge(true);
      setRoomBadgeJoined(true);
      completeRoomDailyTask('follow_room');

      const joinChatText = "You've joined the room group, so go and complete the tasks to level up~";
      const joinMsgId = createRoomMessageId();
      const joinMsg: RoomMessage = {
        id: joinMsgId,
        senderUid: user.uid,
        senderName: user.displayName,
        senderFamilyTag: myFamilyBadge?.tag,
        senderFamilyLevel: myFamilyBadge?.level,
        senderWeeklyTag: myFamilyBadge?.weeklyTag,
        senderVipLevel: myFamilyBadge?.vipLevel,
        text: joinChatText,
        kind: 'system',
        createdAt: Date.now(),
      };
      appendUniqueMessage(joinMsg);
      setMemberGroupOpen(false);
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Could not join room member group.');
    } finally {
      setJoiningMembership(false);
    }
  };

  const handleLeaveMemberGroup = async () => {
    if (joiningMembership || isHost || !isJoinedMember) return;
    setJoiningMembership(true);
    try {
      await leaveRoomMembership(room.roomId, user.uid);
      setRoomMembers((prev) => prev.filter((m) => m.uid !== user.uid));
      setRoomAdmins((prev) => prev.filter((a) => a.uid !== user.uid));
      const nextBadges = loadJoinedRoomBadges(user.uid).filter((id) => id !== room.roomId);
      saveJoinedRoomBadges(user.uid, nextBadges);
      setHasRoomBadge(false);
      setRoomBadgeJoined(false);
      setMemberGroupOpen(false);
      showNotice(`Left ${currentTitle}'s Member Group.`);
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Could not leave room member group.');
    } finally {
      setJoiningMembership(false);
    }
  };

  const activeAdminUids = useMemo(() => {
    const set = new Set<string>(roomAdmins.map((a) => a.uid));
    for (const uid of roomState.roomAdminUids || []) {
      if (memberUidSet.has(uid)) set.add(uid);
    }
    return set;
  }, [roomAdmins, roomState.roomAdminUids, memberUidSet]);

  const isRoomAdmin = !isHost && activeAdminUids.has(user.uid);
  const canModerate = isHost || isRoomAdmin;

  const canModerateTarget = useCallback(
    (targetUid: string) => {
      if (!targetUid || targetUid === user.uid || targetUid === room.hostUid) return false;
      if (isHost) return true;
      if (isRoomAdmin && !activeAdminUids.has(targetUid)) return true;
      return false;
    },
    [user.uid, room.hostUid, isHost, isRoomAdmin, activeAdminUids],
  );

  const handleToggleRoomAdmin = async (target: { uid: string; displayName: string; photoURL?: string }) => {
    if (!isHost || target.uid === room.hostUid) return;
    if (savingAdminUid) return;
    const alreadyAdmin = activeAdminUids.has(target.uid);
    if (!alreadyAdmin && !memberUidSet.has(target.uid)) {
      showNotice('Only Room Members can be made Admin! Ask them to join the room first.');
      return;
    }
    if (!alreadyAdmin && roomAdmins.length >= roomLevelInfo.current.maxAdmins) {
      const nextHint = roomLevelInfo.next
        ? ` Send gifts to reach Lv.${roomLevelInfo.next.level} (${roomLevelInfo.next.maxAdmins} admins).`
        : '';
      showNotice(`Lv.${roomLevelInfo.current.level} allows max ${roomLevelInfo.current.maxAdmins} room admins.${nextHint}`);
      return;
    }

    setSavingAdminUid(target.uid);
    try {
      if (alreadyAdmin) {
        await revokeRoomAdmin(room.roomId, target.uid);
        const nextList = roomAdmins.filter((a) => a.uid !== target.uid);
        setRoomAdmins(nextList);
        syncRoomAdmins(nextList.map((a) => a.uid));
        showNotice(`Removed ${target.displayName} from Room Admin.`);
      } else {
        const created = await grantRoomAdmin({
          roomId: room.roomId,
          actorUid: user.uid,
          target,
        });
        const nextList = [...roomAdmins.filter((a) => a.uid !== target.uid), created];
        setRoomAdmins(nextList);
        syncRoomAdmins(nextList.map((a) => a.uid));
        showNotice(`${target.displayName} is now a Room Admin!`);
      }
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Could not update Room Admin.');
    } finally {
      setSavingAdminUid(null);
    }
  };

  const totalGiftCost = selectedGift.coinCost * quantity;
  const totalGiftCharm = selectedGift.charmValue * quantity;

  // Room mode, side seat, and badge helpers (merge live WebSocket + Firestore snapshots)
  const preferCloudLive = (liveRoomDoc.liveStateAt || 0) > wsLiveStateAt;
  const sideSeatEnabled =
    preferCloudLive && typeof liveRoomDoc.sideSeatEnabled === 'boolean'
      ? liveRoomDoc.sideSeatEnabled
      : roomState.sideSeatEnabled !== false;
  const activeRoomMode: RoomMode =
    (preferCloudLive && liveRoomDoc.roomMode ? liveRoomDoc.roomMode : roomState.roomMode) || 'normal';
  const effectiveYoutubeVideoId: string | null =
    preferCloudLive && liveRoomDoc.youtubeVideoId !== undefined
      ? liveRoomDoc.youtubeVideoId || null
      : roomState.youtubeVideoId || null;
  const effectiveAuction: AuctionState | null =
    (preferCloudLive && liveRoomDoc.auctionState ? liveRoomDoc.auctionState : roomState.auction) || null;

  const handleSetRoomMode = useCallback(
    (mode: RoomMode) => {
      setRoomMode(mode);
      const now = Date.now();
      void updateRoomLiveSettings(room.roomId, {
        roomMode: mode,
        ...(mode === 'auction' && !effectiveAuction
          ? { auctionState: createDefaultClientAuction() }
          : {}),
        liveStateAt: now,
      });
    },
    [effectiveAuction, room.roomId, setRoomMode],
  );

  const handleSetYoutubeVideo = useCallback(
    (parsedId: string) => {
      setYoutubeVideo(parsedId);
      void updateRoomLiveSettings(room.roomId, {
        roomMode: 'video',
        youtubeVideoId: parsedId,
        liveStateAt: Date.now(),
      });
    },
    [room.roomId, setYoutubeVideo],
  );

  const handleToggleSideSeat = useCallback(
    (enabled: boolean) => {
      toggleSideSeat(enabled);
      void updateRoomLiveSettings(room.roomId, {
        sideSeatEnabled: enabled,
        liveStateAt: Date.now(),
      });
    },
    [room.roomId, toggleSideSeat],
  );

  const handleAuctionAction = useCallback(
    (params: {
      action:
        | 'set_submode'
        | 'set_tag'
        | 'set_price'
        | 'set_subject'
        | 'clear_subject'
        | 'advance_gift'
        | 'start'
        | 'bid'
        | 'end';
      subMode?: AuctionSubMode;
      relationshipTagId?: RelationshipTagId | null;
      slot?: 'subject' | 'partnerB';
      targetUid?: string;
      targetName?: string;
      targetPhoto?: string;
      itemName?: string;
      startingBid?: number;
      amount?: number;
    }) => {
      sendAuctionAction(params);
      const cur = effectiveAuction || createDefaultClientAuction();
      let nextAuc: AuctionState = cur;
      let nextMode: RoomMode = activeRoomMode;

      if (params.action === 'set_submode') {
        nextMode = 'auction';
        nextAuc = {
          ...cur,
          subMode: params.subMode === 'relationship' ? 'relationship' : 'bidding',
        };
      } else if (params.action === 'set_tag') {
        const tagId = params.relationshipTagId ?? null;
        nextAuc = {
          ...cur,
          relationshipTagId: tagId,
          itemName: tagId ? `${tagId.charAt(0).toUpperCase() + tagId.slice(1)} Tag` : 'BFF Relationship Tag',
        };
      } else if (params.action === 'set_price') {
        const price = Math.max(0, Math.min(1000000, Math.floor(Number(params.startingBid) || 0)));
        nextAuc = {
          ...cur,
          startingBid: price,
          currentBid: cur.active ? Math.max(cur.currentBid, price) : price,
        };
      } else if (params.action === 'set_subject') {
        const slot = params.slot === 'partnerB' ? 'partnerB' : 'subject';
        const targetUid = params.targetUid || user.uid;
        const targetName = params.targetName || user.displayName;
        const targetPhoto = params.targetPhoto ?? customAvatarUrl ?? user.photoURL ?? null;
        nextAuc =
          slot === 'partnerB'
            ? { ...cur, partnerBUid: targetUid, partnerBName: targetName, partnerBPhoto: targetPhoto }
            : { ...cur, subjectUid: targetUid, subjectName: targetName, subjectPhoto: targetPhoto };
      } else if (params.action === 'clear_subject') {
        const slot = params.slot === 'partnerB' ? 'partnerB' : 'subject';
        nextAuc =
          slot === 'partnerB'
            ? { ...cur, partnerBUid: null, partnerBName: null, partnerBPhoto: null }
            : { ...cur, subjectUid: null, subjectName: null, subjectPhoto: null };
      } else if (params.action === 'advance_gift') {
        const delta = Math.max(1, Math.min(100000, Math.floor(Number(params.amount) || 0)));
        nextAuc = {
          ...cur,
          subMode: 'relationship',
          relationshipExp: (cur.relationshipExp || 0) + delta,
        };
      } else if (params.action === 'start') {
        const tagId = params.relationshipTagId ?? cur.relationshipTagId ?? null;
        const startingBid = Math.max(
          10,
          Math.min(1000000, Math.floor(Number(params.startingBid) || cur.startingBid || 100)),
        );
        nextMode = 'auction';
        nextAuc = {
          ...cur,
          subMode: 'bidding',
          active: true,
          relationshipTagId: tagId,
          itemName:
            params.itemName ||
            (tagId ? `${tagId.charAt(0).toUpperCase() + tagId.slice(1)} Tag` : cur.itemName) ||
            'BFF Relationship Tag',
          startingBid,
          currentBid: startingBid,
          highestBidderUid: undefined,
          highestBidderName: undefined,
          highestBidderPhoto: undefined,
          startedBy: user.displayName,
          endedAt: undefined,
        };
      } else if (params.action === 'bid' && cur.active) {
        const bidAmount = Math.floor(Number(params.amount) || 0);
        const minReq = cur.highestBidderUid ? cur.currentBid + 10 : cur.startingBid;
        if (bidAmount >= minReq) {
          nextAuc = {
            ...cur,
            currentBid: bidAmount,
            highestBidderUid: user.uid,
            highestBidderName: user.displayName,
            highestBidderPhoto: customAvatarUrl || user.photoURL,
          };
        }
      } else if (params.action === 'end') {
        nextAuc = {
          ...cur,
          active: false,
          endedAt: Date.now(),
        };
      }

      const includeModeUpdate =
        canModerate && (params.action === 'set_submode' || params.action === 'start');
      void updateRoomLiveSettings(room.roomId, {
        ...(includeModeUpdate ? { roomMode: nextMode } : {}),
        auctionState: nextAuc,
        liveStateAt: Date.now(),
      });
    },
    [
      activeRoomMode,
      canModerate,
      customAvatarUrl,
      effectiveAuction,
      room.roomId,
      sendAuctionAction,
      user.displayName,
      user.photoURL,
      user.uid,
    ],
  );

  // Automatically unlock & persist BFF/Relationship Tag when an Auction closes
  useEffect(() => {
    if (!effectiveAuction || effectiveAuction.active || !effectiveAuction.endedAt) return;
    if (effectiveAuction.endedAt <= awardedAuctionEndRef.current) return;
    awardedAuctionEndRef.current = effectiveAuction.endedAt;

    const winnerUid = effectiveAuction.highestBidderUid;
    if (!winnerUid) return;
    const wonTagId = effectiveAuction.relationshipTagId || 'bestie';
    const tagMeta = getRelationshipTagMeta(wonTagId);
    const expAward = Math.max(100, effectiveAuction.currentBid || 100);

    if (winnerUid === user.uid) {
      const partnerUid = effectiveAuction.subjectUid || room.hostUid;
      const partnerName = effectiveAuction.subjectName || room.hostName || 'Owner';
      const partnerPhoto = effectiveAuction.subjectPhoto || undefined;
      const { updatedList, bond } = awardBffTagExp({
        ownerUid: user.uid,
        partnerUid,
        partnerName,
        partnerPhoto,
        tagId: wonTagId,
        expDelta: expAward,
      });
      setBffBonds(updatedList);
      const lvl = getRelationshipTagLevelInfo(bond.exp);
      awardRoomUserTag({
        targetUid: partnerUid,
        targetName: partnerName,
        tagId: wonTagId,
        level: lvl.level,
        partnerName: user.displayName,
        exp: bond.exp,
      });
      showNotice(`Auction Won! [${tagMeta.label} Lv.${lvl.level}] Tag unlocked!`);
    } else if (effectiveAuction.subjectUid === user.uid) {
      const partnerName = effectiveAuction.highestBidderName || 'Winner';
      const { updatedList, bond } = awardBffTagExp({
        ownerUid: user.uid,
        partnerUid: winnerUid,
        partnerName,
        partnerPhoto: effectiveAuction.highestBidderPhoto || undefined,
        tagId: wonTagId,
        expDelta: expAward,
      });
      setBffBonds(updatedList);
      const lvl = getRelationshipTagLevelInfo(bond.exp);
      awardRoomUserTag({
        targetUid: winnerUid,
        targetName: partnerName,
        tagId: wonTagId,
        level: lvl.level,
        partnerName: user.displayName,
        exp: bond.exp,
      });
      showNotice(`Unlocked [${tagMeta.label} Lv.${lvl.level}] Tag with ${partnerName}!`);
    }
  }, [
    awardRoomUserTag,
    effectiveAuction,
    room.hostName,
    room.hostUid,
    user.displayName,
    user.uid,
  ]);
  const badgeUidSet = useMemo(() => new Set(roomState.badgeUids || []), [roomState.badgeUids]);
  const roomBadgeLabel = useMemo(() => {
    const word = currentTitle.trim().split(/\s+/)[0] || 'Room';
    return word.slice(0, 7);
  }, [currentTitle]);

  const handleToggleJoinBadge = () => {
    const nextJoined = !hasRoomBadge;
    const currentList = loadJoinedRoomBadges(user.uid);
    const updatedList = nextJoined
      ? Array.from(new Set([...currentList, room.roomId]))
      : currentList.filter((id) => id !== room.roomId);
    saveJoinedRoomBadges(user.uid, updatedList);
    setHasRoomBadge(nextJoined);
    setRoomBadgeJoined(nextJoined);
    if (nextJoined) {
      completeRoomDailyTask('follow_room');
    }
    showNotice(
      nextJoined
        ? `"${roomBadgeLabel}" Room Badge activated behind your name!`
        : 'Room Badge removed from your name.',
    );
  };

  const handleClaimChest = async (chest: RoomChestDefinition) => {
    if (chestProgress.claimedChestIds.includes(chest.id)) return;
    if (chest.isVip && !vipActive) {
      showNotice('VIP Subscription required to open VIP Treasure Box!');
      onOpenVip?.();
      return;
    }
    if (chestProgress.watchSeconds < chest.unlockSeconds) return;

    const nextProgress: RoomChestProgress = {
      ...chestProgress,
      claimedChestIds: [...chestProgress.claimedChestIds, chest.id],
    };
    setChestProgress(nextProgress);
    saveRoomChestProgress(user.uid, nextProgress);

    if (!speakerMutedRef.current && giftSoundsRef.current) {
      playLuxuryGiftSound('filthy_rich');
    }
    try {
      await onAwardCoins?.(`Room Treasure Box (${chest.label})`, chest.rewardCoins, 0);
      showNotice(`Treasure Box Opened! +${chest.rewardCoins.toLocaleString()} Lio Coin!`);
    } catch {
      showNotice(`Claimed +${chest.rewardCoins.toLocaleString()} Lio Coin!`);
    }
  };

  const handleTreasureTaskGo = (taskId: RoomDailyTaskId) => {
    if (taskId === 'follow_room') {
      if (!hasRoomBadge) {
        handleToggleJoinBadge();
      } else {
        completeRoomDailyTask('follow_room');
      }
      return;
    }
    if (taskId === 'send_gift') {
      setTreasureModalOpen(false);
      setGiftDrawerOpen(true);
      return;
    }
    if (taskId === 'send_message') {
      setTreasureModalOpen(false);
      setChatOpen(true);
    }
  };

  const claimableChestCount = useMemo(
    () =>
      ROOM_TREASURE_CHESTS.filter(
        (c) =>
          !chestProgress.claimedChestIds.includes(c.id) &&
          chestProgress.watchSeconds >= c.unlockSeconds &&
          (!c.isVip || vipActive),
      ).length,
    [chestProgress, vipActive],
  );

  const nextChestSecondsLeft = useMemo(() => {
    const next = ROOM_TREASURE_CHESTS.find(
      (c) =>
        !chestProgress.claimedChestIds.includes(c.id) &&
        (!c.isVip || vipActive) &&
        chestProgress.watchSeconds < c.unlockSeconds,
    );
    return next ? next.unlockSeconds - chestProgress.watchSeconds : 0;
  }, [chestProgress, vipActive]);

  // Drag handlers for the minimized pill across the full screen
  useEffect(() => {
    const clampToViewport = () => {
      if (typeof window === 'undefined') return;
      const w = pillRef.current?.offsetWidth || 226;
      const h = pillRef.current?.offsetHeight || 42;
      setPillPos((prev) => ({
        x: Math.min(Math.max(8, prev.x), Math.max(8, window.innerWidth - w - 8)),
        y: Math.min(Math.max(8, prev.y), Math.max(8, window.innerHeight - h - 8)),
      }));
    };
    window.addEventListener('resize', clampToViewport);
    return () => window.removeEventListener('resize', clampToViewport);
  }, []);

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      if (!dragStateRef.current.dragging) return;
      const dx = e.clientX - dragStateRef.current.startX;
      const dy = e.clientY - dragStateRef.current.startY;
      if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
        dragStateRef.current.moved = true;
      }
      const w = pillRef.current?.offsetWidth || 226;
      const h = pillRef.current?.offsetHeight || 42;
      const maxX = Math.max(8, window.innerWidth - w - 8);
      const maxY = Math.max(8, window.innerHeight - h - 8);
      setPillPos({
        x: Math.min(Math.max(8, dragStateRef.current.originX + dx), maxX),
        y: Math.min(Math.max(8, dragStateRef.current.originY + dy), maxY),
      });
    };

    const handlePointerUp = () => {
      if (!dragStateRef.current.dragging) return;
      dragStateRef.current.dragging = false;
      setTimeout(() => {
        dragStateRef.current.moved = false;
      }, 40);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, []);

  // Subscribe to real-time Firestore room presence so owner & members ALWAYS see each other
  // even across separate app instances, reloads, or transient WebSocket reconnects.
  useEffect(() => {
    const unsub = subscribeToRoomPresence(room.roomId, (list) => {
      setCloudPresence(list);
      setCloudPresenceLoaded(true);
    });
    return () => {
      unsub();
    };
  }, [room.roomId]);

  const myWsSeat = roomState.seats.find((s) => s.userId === user.uid);
  const myPresenceSeatIndex = myWsSeat
    ? myWsSeat.seatIndex
    : isHost && !ownerSeatExited
      ? 0
      : -1;
  const myPresenceMuted = myWsSeat ? myWsSeat.muted : !micActive;

  // Publish my own live presence + ownerOnline flag on join, seat/mute changes & 25s heartbeat
  useEffect(() => {
    const publishPresence = () => {
      void setRoomPresence({
        roomId: room.roomId,
        uid: user.uid,
        displayName: user.displayName,
        photoURL: customAvatarUrl || user.photoURL,
        seatIndex: myPresenceSeatIndex,
        muted: myPresenceMuted,
        isOwner: isHost,
        vipLevel: vipActive ? vipLevel : 0,
        enteredAt: roomEnteredAtRef.current,
        hasMemberBadge: isJoinedMember,
        memberLevel: myMemberLevel,
      });
      if (isHost) {
        void setRoomOwnerOnline(room.roomId, true);
      }
    };

    publishPresence();
    const timer = window.setInterval(publishPresence, 25000);
    return () => window.clearInterval(timer);
  }, [
    room.roomId,
    user.uid,
    user.displayName,
    user.photoURL,
    customAvatarUrl,
    myPresenceSeatIndex,
    myPresenceMuted,
    isHost,
    vipActive,
    vipLevel,
    isJoinedMember,
    myMemberLevel,
  ]);

  // Announce my VIP entry to all other room users when socket initializes or VIP loads/upgrades after room:join
  const announcedVipRef = useRef<{ roomId: string; level: number }>({ roomId: '', level: 0 });
  useEffect(() => {
    const safeVip = vipActive && vipLevel >= 2 ? Math.max(2, Math.min(12, Math.floor(vipLevel))) : 0;
    if (!connected || !roomInitReceived) return;
    if (announcedVipRef.current.roomId !== room.roomId) {
      announcedVipRef.current = { roomId: room.roomId, level: safeVip };
      if (safeVip >= 2) {
        announceVipEntry(safeVip);
      }
      return;
    }
    if (safeVip >= 2 && safeVip !== announcedVipRef.current.level) {
      announcedVipRef.current = { roomId: room.roomId, level: safeVip };
      announceVipEntry(safeVip);
    }
  }, [connected, roomInitReceived, room.roomId, vipActive, vipLevel, announceVipEntry]);

  // Fallback for OTHER users entering the room (via Firestore presence + live profileMap) if WS room:entry/vip:entry was missed
  const seenPresenceEnteredAtRef = useRef<Map<string, number>>(new Map());
  const presenceSeededRef = useRef<string>('');
  useEffect(() => {
    if (!cloudPresenceLoaded) return;
    const now = Date.now();
    const cutoff = now - 180_000;
    const active = cloudPresence.filter((p) => p.uid === user.uid || p.lastActiveAt >= cutoff);
    if (presenceSeededRef.current !== room.roomId) {
      presenceSeededRef.current = room.roomId;
      const seedMap = new Map<string, number>();
      for (const p of active) {
        seedMap.set(p.uid, p.enteredAt || p.lastActiveAt || 0);
      }
      seenPresenceEnteredAtRef.current = seedMap;
      return;
    }

    const prevMap = seenPresenceEnteredAtRef.current;
    const nextMap = new Map<string, number>();
    for (const p of active) {
      const marker = p.enteredAt || p.lastActiveAt || 0;
      nextMap.set(p.uid, marker);
      if (p.uid === user.uid) continue;

      const prevMarker = prevMap.get(p.uid);
      const isNewUser = prevMarker === undefined;
      const isReEntry =
        typeof p.enteredAt === 'number' &&
        typeof prevMarker === 'number' &&
        p.enteredAt > prevMarker + 2000;
      if (!isNewUser && !isReEntry) continue;

      const prof = profileMap.get(p.uid);
      const effectiveVip = Math.max(
        p.vipLevel || 0,
        prof?.vipActive ? prof.vipLevel || 0 : 0,
      );
      const safeVip = effectiveVip >= 1 ? Math.min(12, Math.floor(effectiveVip)) : 0;
      const dispName = p.displayName || prof?.displayName || 'Guest';
      const avatar = p.photoURL || prof?.photoURL;
      const hasBadge = Boolean(p.hasMemberBadge || memberUidSet.has(p.uid));
      const memberLvl = p.memberLevel || memberLevelByUid.get(p.uid) || 1;

      pushRoomEntry({
        id: `pres_entry_${p.uid}_${marker || now}`,
        userId: p.uid,
        displayName: dispName,
        photoURL: avatar,
        vipLevel: safeVip,
        hasRoomBadge: hasBadge,
        memberLevel: memberLvl,
        timestamp: now,
      });

      const entryText =
        safeVip >= 2 ? `VIP${safeVip} arrived in the room ✨` : 'entered the room';
      setMessages((prev) => {
        const alreadyLogged = prev.some(
          (m) =>
            m.senderUid === p.uid &&
            m.kind === 'system' &&
            (m.text === 'entered the room' || m.text.includes('arrived in the room')) &&
            now - m.createdAt < 12_000,
        );
        if (alreadyLogged) return prev;
        return [
          ...prev,
          {
            id: `entrychat_${p.uid}_${marker || now}`,
            senderUid: p.uid,
            senderName: dispName,
            senderFamilyTag: prof?.familyTag,
            senderFamilyLevel: prof?.familyLevel,
            senderWeeklyTag: prof?.familyWeeklyTag,
            senderVipLevel: safeVip || undefined,
            text: entryText,
            kind: 'system' as const,
            createdAt: now,
          },
        ];
      });
    }
    seenPresenceEnteredAtRef.current = nextMap;
  }, [
    cloudPresence,
    cloudPresenceLoaded,
    room.roomId,
    user.uid,
    profileMap,
    pushRoomEntry,
    memberUidSet,
    memberLevelByUid,
  ]);

  // Clean up my presence doc when leaving or closing tab
  useEffect(() => {
    const onBeforeUnload = () => {
      void removeRoomPresence(room.roomId, user.uid);
      if (isHost) {
        void setRoomOwnerOnline(room.roomId, false);
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      void removeRoomPresence(room.roomId, user.uid);
      if (isHost) {
        void setRoomOwnerOnline(room.roomId, false);
      }
    };
  }, [room.roomId, user.uid, isHost]);

  // Merge WebSocket live state with fresh Firestore presence (allow clock skew up to 3 min; normal exits delete doc immediately)
  const freshCloudPresence = useMemo(() => {
    const cutoff = Date.now() - 180_000;
    return cloudPresence.filter((p) => p.uid === user.uid || p.lastActiveAt >= cutoff);
  }, [cloudPresence, user.uid]);

  const mergedParticipants = useMemo(() => {
    const map = new Map<
      string,
      {
        clientId: string;
        userId: string;
        displayName: string;
        photoURL?: string;
        vipLevel?: number;
      }
    >();
    for (const p of roomState.participants) {
      const prof = profileMap.get(p.userId);
      map.set(p.userId, {
        ...p,
        photoURL: p.photoURL || prof?.photoURL,
      });
    }
    for (const p of freshCloudPresence) {
      if (map.has(p.uid)) continue;
      const prof = profileMap.get(p.uid);
      map.set(p.uid, {
        clientId: `cp_${p.uid}`,
        userId: p.uid,
        displayName: p.displayName || prof?.displayName || 'Member',
        photoURL: prof?.photoURL || p.photoURL,
        vipLevel: p.vipLevel || prof?.vipLevel || 0,
      });
    }
    if (!map.has(user.uid)) {
      map.set(user.uid, {
        clientId: 'self',
        userId: user.uid,
        displayName: user.displayName,
        photoURL: customAvatarUrl || user.photoURL,
        vipLevel: vipActive ? vipLevel : 0,
      });
    }
    return Array.from(map.values());
  }, [
    roomState.participants,
    freshCloudPresence,
    profileMap,
    user.uid,
    user.displayName,
    user.photoURL,
    customAvatarUrl,
    vipActive,
    vipLevel,
  ]);

  const mergedParticipantCount = Math.max(
    mergedParticipants.length,
    roomState.participantCount || 0,
    1,
  );

  const mergedSeats = useMemo(() => {
    const list = roomState.seats.map((s) => {
      const prof = profileMap.get(s.userId);
      return {
        ...s,
        photoURL: s.photoURL || prof?.photoURL,
      };
    });
    const usedSeats = new Set(list.map((s) => s.seatIndex));
    const seatedUsers = new Set(list.map((s) => s.userId));
    // Users already connected to this room's WebSocket have authoritative seat state in roomState.seats
    const wsConnectedUids = new Set(roomState.participants.map((p) => p.userId));

    for (const p of freshCloudPresence) {
      if (p.uid === user.uid || wsConnectedUids.has(p.uid)) continue;
      if (p.seatIndex < 0 || p.seatIndex > 10) continue;
      if (seatedUsers.has(p.uid)) continue;
      if (usedSeats.has(p.seatIndex)) continue;
      const prof = profileMap.get(p.uid);
      list.push({
        seatIndex: p.seatIndex,
        userId: p.uid,
        displayName: p.displayName || prof?.displayName || 'Member',
        photoURL: prof?.photoURL || p.photoURL,
        muted: p.muted,
        speaking: false,
        locked: false,
      });
      usedSeats.add(p.seatIndex);
      seatedUsers.add(p.uid);
    }

    list.sort((a, b) => a.seatIndex - b.seatIndex);
    return list;
  }, [roomState.seats, roomState.participants, freshCloudPresence, profileMap, user.uid]);

  // Host seat is index 0. Side seat beside owner is index 10. Stage seats are indices 1 to 9.
  const hostSeat = mergedSeats.find((s) => s.seatIndex === 0);
  const ownerPresence = mergedParticipants.find((p) => p.userId === room.hostUid);
  const ownerIsOnlineHere =
    isHost ||
    Boolean(
      hostSeat ||
        ownerPresence ||
        (liveRoomDoc.ownerOnline &&
          (!liveRoomDoc.lastLiveAt || Math.abs(Date.now() - liveRoomDoc.lastLiveAt) < 10 * 60_000)),
    );
  const adminPresentInRoom =
    isRoomAdmin ||
    mergedParticipants.some((p) => activeAdminUids.has(p.userId)) ||
    mergedSeats.some((s) => activeAdminUids.has(s.userId));
  const presenceReady =
    (adminsLoaded && (cloudPresenceLoaded || roomInitReceived)) || presenceReadyFallback;
  const isRoomMicsClosed =
    presenceReady && !ownerIsOnlineHere && !adminPresentInRoom;

  useEffect(() => {
    if (!isRoomMicsClosed) return;
    if (micActive) stopMic();
    if (mySeat) leaveSeat();
  }, [isRoomMicsClosed, micActive, mySeat, stopMic, leaveSeat]);

  const recommendedRooms = useMemo(() => {
    const now = Date.now();
    return allRooms
      .filter((r) => r.status === 'active' && r.roomId !== room.roomId)
      .sort((a, b) => {
        const aOnline = liveRoomUsers[a.roomId]?.length || 0;
        const bOnline = liveRoomUsers[b.roomId]?.length || 0;
        if (bOnline !== aOnline) return bOnline - aOnline;
        const aOwnerLive = a.ownerOnline && now - (a.lastLiveAt || 0) < 75_000 ? 1 : 0;
        const bOwnerLive = b.ownerOnline && now - (b.lastLiveAt || 0) < 75_000 ? 1 : 0;
        if (bOwnerLive !== aOwnerLive) return bOwnerLive - aOwnerLive;
        return (b.charmTotal || 0) - (a.charmTotal || 0);
      })
      .slice(0, 3);
  }, [allRooms, room.roomId, liveRoomUsers]);

  const ownerSideSeat = mergedSeats.find((s) => s.seatIndex === 10);
  const ownerSideSeatLocked = roomState.lockedSeats.includes(10);
  const isHostMine = hostSeat?.userId === user.uid;
  const hostAvatar = hostSeat
    ? hostSeat.userId === user.uid && customAvatarUrl
      ? customAvatarUrl
      : hostSeat.photoURL || profileMap.get(hostSeat.userId)?.photoURL
    : ownerPresence?.photoURL || profileMap.get(room.hostUid)?.photoURL || room.hostPhoto;
  const ownerSideAvatar = ownerSideSeat
    ? ownerSideSeat.userId === user.uid && customAvatarUrl
      ? customAvatarUrl
      : ownerSideSeat.photoURL || profileMap.get(ownerSideSeat.userId)?.photoURL
    : undefined;

  if (minimized) {
    return (
      <>
        {notice && (
          <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-3.5 py-1.5 rounded-xl bg-[#2EC4B6]/95 border border-[#2EC4B6] text-[11px] font-bold text-[#052E16] shadow-xl max-w-[90vw] text-center">
            {notice}
          </div>
        )}

        <div
          ref={pillRef}
          onPointerDown={(e) => {
            dragStateRef.current = {
              dragging: true,
              startX: e.clientX,
              startY: e.clientY,
              originX: pillPos.x,
              originY: pillPos.y,
              moved: false,
            };
          }}
          style={{ left: pillPos.x, top: pillPos.y, touchAction: 'none' }}
          className="fixed z-50 rounded-full bg-[#1A1224]/95 border border-[#F5B731]/55 px-2 py-1 shadow-2xl backdrop-blur-md flex items-center gap-1.5 select-none cursor-grab active:cursor-grabbing"
        >
          <button
            type="button"
            onClick={() => {
              if (dragStateRef.current.moved) return;
              onExpand?.();
            }}
            className="flex items-center gap-1.5 min-w-0 text-left cursor-pointer"
          >
            <div
              className={`w-7 h-7 rounded-full overflow-hidden shrink-0 ${
                micActive ? 'ring-2 ring-[#22C55E]' : 'ring-1 ring-[#F5B731]/80'
              }`}
            >
              <img
                src={roomProfilePhoto || COVER_IMAGES[currentCoverKey] || COVER_IMAGES.lounge}
                alt={currentTitle}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover pointer-events-none"
              />
            </div>
            <span className="font-display text-[11px] font-bold text-[#F7F5F0] truncate max-w-[96px]">
              {currentTitle}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (dragStateRef.current.moved) return;
              handleExitRoom();
            }}
            aria-label="Exit room"
            className="h-7 px-2 rounded-full bg-[#F43F5E] hover:brightness-110 text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer shrink-0"
          >
            <LogOut className="w-3 h-3" />
            <span>Exit</span>
          </button>
        </div>
      </>
    );
  }

  const selectedSeatOccupant =
    selectedSeatIndex !== null
      ? mergedSeats.find((s) => s.seatIndex === selectedSeatIndex) || null
      : null;
  const selectedSeatLocked =
    selectedSeatIndex !== null ? roomState.lockedSeats.includes(selectedSeatIndex) : false;

  const getUserVipLevel = (uid?: string | null): number => {
    if (!uid) return 0;
    if (uid === user.uid) return vipActive && vipLevel >= 1 ? Math.min(12, Math.floor(vipLevel)) : 0;
    const cp = cloudPresence.find((item) => item.uid === uid);
    if (cp?.vipLevel && cp.vipLevel >= 1) return Math.min(12, Math.floor(cp.vipLevel));
    const prof = profileMap.get(uid);
    if (prof?.vipActive && prof.vipLevel && prof.vipLevel >= 1) return Math.min(12, Math.floor(prof.vipLevel));
    const pt = roomState.participants.find((item) => item.userId === uid);
    if (pt?.vipLevel && pt.vipLevel >= 1) return Math.min(12, Math.floor(pt.vipLevel));
    return 0;
  };

  const getUserFrameId = (uid?: string | null): string | null => {
    if (!uid) return null;
    if (uid === user.uid) return equippedFrameId || null;
    return profileMap.get(uid)?.equippedFrameId || null;
  };

  const getUserBubbleId = (uid?: string | null): string | null => {
    if (!uid) return null;
    if (uid === user.uid) return equippedRoomBubbleId || null;
    const prof = profileMap.get(uid);
    return prof?.equippedRoomBubbleId || prof?.equippedChatBubbleId || null;
  };

  const renderHostSeat = (compact = false) => (
    <div className="flex flex-col items-center justify-center shrink-0">
      {isHost && ownerSeatExited && !hostSeat ? (
        <button
          onClick={() => {
            setOwnerSeatExited(false);
            claimSeat(0);
          }}
          className="flex flex-col items-center gap-0.5 cursor-pointer"
        >
          <div
            className={`${
              compact ? 'w-14 h-14 sm:w-16 sm:h-16' : 'w-17 h-17 sm:w-20 sm:h-20'
            } rounded-full bg-black/75 backdrop-blur-md border-2 border-[#F5B731]/50 flex flex-col items-center justify-center text-white shadow-2xl gap-0.5`}
          >
            <Crown className="w-4 h-4 text-[#F5B731]" />
            <span className="text-[9px] font-bold uppercase tracking-wider text-[#FFE6A3]">Sit</span>
          </div>
          <p className="text-[10px] font-semibold text-[#A9A4B2]">Owner Seat</p>
        </button>
      ) : !hostSeat && !ownerIsOnlineHere ? (
        <button
          onClick={() => {
            setProfileTarget({
              uid: room.hostUid,
              displayName: profileMap.get(room.hostUid)?.displayName || room.hostName || 'Owner',
              photoURL: profileMap.get(room.hostUid)?.photoURL || room.hostPhoto,
            });
          }}
          className="flex flex-col items-center gap-0.5 cursor-pointer"
        >
          <div
            className={`${
              compact ? 'w-14 h-14 sm:w-16 sm:h-16' : 'w-17 h-17 sm:w-20 sm:h-20'
            } rounded-full bg-black/65 backdrop-blur-md border-2 border-white/20 flex flex-col items-center justify-center text-white shadow-2xl gap-0.5`}
          >
            <Crown className="w-5 h-5 text-[#F5B731]/70" />
            <span className="text-[9px] font-semibold text-[#A9A4B2]">Away</span>
          </div>
          <p className="text-[10px] font-semibold text-[#A9A4B2] max-w-[96px] truncate">
            {profileMap.get(room.hostUid)?.displayName || room.hostName || 'Owner Seat'}
          </p>
        </button>
      ) : (
        (() => {
          const isHostSpeaking = Boolean(
            hostSeat &&
              !hostSeat.muted &&
              (hostSeat.speaking || (isHostMine && micActive && localVolume > 0.08)),
          );
          const hostFrameId = getUserFrameId(hostSeat?.userId || room.hostUid);
          return (
            <div className="flex flex-col items-center gap-0.5">
              <div className="relative">
                {isHostSpeaking && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -inset-1 rounded-full border-[1.5px] border-[#F5B731]/55 shadow-[0_0_8px_rgba(245,158,11,0.3)] animate-speaking-ripple"
                  />
                )}
                <button
                  onClick={() => {
                    if (hostSeat) {
                      setProfileTarget({
                        uid: hostSeat.userId,
                        displayName: hostSeat.displayName,
                        photoURL: hostAvatar,
                      });
                    } else if (isHost) {
                      setOwnerSeatExited(false);
                      claimSeat(0);
                    } else {
                      setProfileTarget({
                        uid: room.hostUid,
                        displayName: ownerPresence?.displayName || profileMap.get(room.hostUid)?.displayName || room.hostName || 'Owner',
                        photoURL: hostAvatar,
                      });
                    }
                  }}
                  className={`relative ${
                    compact ? 'w-14 h-14 sm:w-16 sm:h-16' : 'w-17 h-17 sm:w-20 sm:h-20'
                  } rounded-full p-0.5 cursor-pointer transition-all ${
                    isHostSpeaking
                      ? 'bg-gradient-to-br from-[#F59E0B] via-[#FBBF24] to-[#FDE68A] ring-2 ring-[#F5B731]/85 animate-speaking-neon-pulse'
                      : hostFrameId
                        ? `bg-[#1A1224] ${getFrameRingClass(hostFrameId)}`
                        : 'bg-gradient-to-br from-[#F5B731] via-[#EC4899] to-[#8B5CF6] shadow-[0_0_16px_rgba(245,183,49,0.28)]'
                  }`}
                >
                  <div className="w-full h-full rounded-full bg-[#1A1224] overflow-hidden flex items-center justify-center">
                    {hostAvatar ? (
                      <img
                        src={hostAvatar}
                        alt={hostSeat?.displayName || ownerPresence?.displayName || room.hostName || 'Owner'}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : hostSeat || ownerPresence ? (
                      <span className="font-display text-lg font-bold text-[#F7F5F0]">
                        {(hostSeat?.displayName || ownerPresence?.displayName || 'O').charAt(0).toUpperCase()}
                      </span>
                    ) : (
                      <Crown className="w-6 h-6 text-[#F5B731]" />
                    )}
                  </div>
                  {hostSeat ? (
                    <span
                      className={`absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full flex items-center justify-center text-[9px] ${
                        hostSeat.muted ? 'bg-[#3F2B48] text-[#FDA4AF]' : 'bg-[#22C55E] text-[#052E16]'
                      }`}
                    >
                      {hostSeat.muted ? <MicOff className="w-2.5 h-2.5" /> : <Mic className="w-2.5 h-2.5" />}
                    </span>
                  ) : ownerIsOnlineHere ? (
                    <span
                      className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-emerald-400 border-2 border-[#1A1224]"
                      title="Owner is live in room"
                    />
                  ) : null}
                </button>
              </div>
              <div className="flex items-center justify-center gap-1 max-w-[116px]">
                <p
                  className={`text-[10px] font-bold truncate transition-colors ${getVipNameClass(
                    getUserVipLevel(hostSeat?.userId || room.hostUid),
                    'room',
                  )}`}
                >
                  {hostSeat?.displayName || ownerPresence?.displayName || room.hostName || 'Owner Seat'}
                </p>
                {hostSeat && roomState.userTags?.[hostSeat.userId] && (
                  <RelationshipTagPill
                    tagId={roomState.userTags[hostSeat.userId].tagId}
                    level={roomState.userTags[hostSeat.userId].level}
                    compact
                  />
                )}
              </div>
            </div>
          );
        })()
      )}
    </div>
  );

  const renderStageSeat = (seatNumber: number, compact = false) => {
    const seat = mergedSeats.find((s) => s.seatIndex === seatNumber);
    const isLocked = roomState.lockedSeats.includes(seatNumber);
    const isMine = seat?.userId === user.uid;
    const isSeatSpeaking = Boolean(
      seat &&
        !seat.muted &&
        (seat.speaking || (isMine && micActive && localVolume > 0.08)),
    );
    const seatAvatar = seat
      ? isMine && customAvatarUrl
        ? customAvatarUrl
        : seat.photoURL || profileMap.get(seat.userId)?.photoURL
      : undefined;
    const isSeatAdmin = seat ? activeAdminUids.has(seat.userId) : false;

    return (
      <div key={seatNumber} className="relative flex flex-col items-center gap-0.5">
        <div className="relative">
          {isSeatSpeaking && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -inset-1 rounded-full border-[1.5px] border-[#F5B731]/55 shadow-[0_0_8px_rgba(245,158,11,0.3)] animate-speaking-ripple"
            />
          )}
          <button
            onClick={() => {
              if (seat) {
                setProfileTarget({
                  uid: seat.userId,
                  displayName: seat.displayName,
                  photoURL: seat.photoURL,
                });
                return;
              }
              if (isHost || (isLocked && isRoomAdmin)) {
                setSelectedSeatIndex(seatNumber);
                setLiftUpPickerOpen(false);
                return;
              }
              if (!isLocked) {
                claimSeat(seatNumber);
                if (!micActive) {
                  showNotice(`Joined Seat ${seatNumber} — tap Mic below to talk!`);
                }
              } else {
                showNotice(`Seat ${seatNumber} is locked.`);
              }
            }}
            className={`relative ${
              compact ? 'w-12 h-12 sm:w-14 sm:h-14' : 'w-[60px] h-[60px] sm:w-[68px] sm:h-[68px]'
            } rounded-full flex items-center justify-center transition-transform active:scale-95 cursor-pointer ${
              seat
                ? isSeatSpeaking
                  ? 'ring-2 ring-[#F5B731]/90 bg-[#1B2C4A]/92 animate-speaking-neon-pulse'
                  : getUserFrameId(seat.userId)
                    ? `${getFrameRingClass(getUserFrameId(seat.userId))} bg-[#1B2C4A]/92`
                    : isSeatAdmin
                      ? 'ring-2 ring-[#60A5FA] bg-[#1B2C4A]/92 shadow-md'
                      : 'ring-2 ring-[#F5B731] bg-[#1B2C4A]/92 shadow-md'
                : isLocked
                  ? 'bg-[#0F1B2E]/82 border-[1.5px] border-[#F43F5E]/45 text-[#FDA4AF]'
                  : 'bg-[#172848]/82 hover:bg-[#1E355E]/90 border-[1.5px] border-[#435D98]/75 text-white'
            }`}
          >
            {seat ? (
              seatAvatar ? (
                <img
                  src={seatAvatar}
                  alt={seat.displayName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full rounded-full object-cover"
                />
              ) : (
                <span className="font-bold text-[#F7F5F0] text-sm">
                  {seat.displayName.charAt(0).toUpperCase()}
                </span>
              )
            ) : isLocked ? (
              <Lock className="w-4 h-4" />
            ) : (
              <Plus className="w-5 h-5 text-white/90" strokeWidth={2.2} />
            )}

            {seat && isSeatAdmin && (
              <span
                title="Room Admin"
                className="absolute -top-0.5 -left-0.5 w-4 h-4 rounded-full bg-[#1D4ED8] flex items-center justify-center text-white"
              >
                <Shield className="w-2.5 h-2.5" />
              </span>
            )}

            {seat && (
              <span
                className={`absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full flex items-center justify-center text-[8px] ${
                  seat.muted ? 'bg-[#3F2B48] text-[#FDA4AF]' : 'bg-[#22C55E] text-[#052E16]'
                }`}
              >
                {seat.muted ? <MicOff className="w-2.5 h-2.5" /> : <Mic className="w-2.5 h-2.5" />}
              </span>
            )}
          </button>
        </div>

        <div className="flex items-center justify-center gap-0.5 max-w-[78px] min-h-[14px]">
          {(seat || isLocked) && (
            <p
              className={`text-[10px] font-semibold truncate text-center leading-tight transition-colors ${
                seat ? getVipNameClass(getUserVipLevel(seat.userId), 'room') : 'text-white'
              }`}
            >
              {seat ? seat.displayName : 'Locked'}
            </p>
          )}
          {seat && roomState.userTags?.[seat.userId] && (
            <RelationshipTagPill
              tagId={roomState.userTags[seat.userId].tagId}
              level={roomState.userTags[seat.userId].level}
              compact
            />
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-40 w-full h-[100dvh] flex flex-col justify-between overflow-hidden overscroll-none bg-gradient-to-b from-[#0A4A49] via-[#0B2D3E] to-[#0E2034] transform-gpu">
      {/* Cosmic Teal-Aurora Glow & Subtle Mountain Silhouette (GPU-smooth, zero blend flicker) */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 90% 42% at 50% 8%, rgba(20,184,166,0.22) 0%, transparent 70%), radial-gradient(ellipse 70% 45% at 15% 45%, rgba(56,189,248,0.12) 0%, transparent 65%), radial-gradient(ellipse 65% 45% at 88% 36%, rgba(99,102,241,0.14) 0%, transparent 65%)',
        }}
        aria-hidden="true"
      />
      {/* Diagonal Aurora Streak + Stardust */}
      <div
        className="absolute -top-6 -left-10 w-[75%] h-1.5 rounded-full -rotate-[22deg] pointer-events-none opacity-45"
        style={{
          background: 'linear-gradient(90deg, transparent, rgba(103,232,249,0.7), transparent)',
          boxShadow: '0 0 18px rgba(103,232,249,0.55)',
        }}
        aria-hidden="true"
      />
      {/* Subtle Stardust Dots */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
        {[
          [14, 18], [82, 22], [28, 36], [64, 30], [18, 52], [90, 48],
          [42, 44], [74, 58], [10, 68], [52, 62], [86, 70], [32, 74],
        ].map(([x, y], i) => (
          <span
            key={i}
            className="absolute rounded-full bg-[#67E8F9]/35"
            style={{
              left: `${x}%`,
              top: `${y}%`,
              width: i % 3 === 0 ? '4px' : '2.5px',
              height: i % 3 === 0 ? '4px' : '2.5px',
              boxShadow: '0 0 6px rgba(103,232,249,0.6)',
            }}
          />
        ))}
      </div>
      {/* Layered Dark Mountain Silhouette at Bottom */}
      <svg
        viewBox="0 0 400 180"
        preserveAspectRatio="none"
        className="absolute inset-x-0 bottom-0 w-full h-56 pointer-events-none opacity-45"
        aria-hidden="true"
      >
        <path d="M0,180 L0,115 L75,62 L150,120 L235,55 L320,108 L400,66 L400,180 Z" fill="#0A2835" />
        <path d="M0,180 L0,138 L95,88 L195,142 L285,78 L400,126 L400,180 Z" fill="#081F2D" />
      </svg>

      {/* Full-Screen 3D Luxury Gift Showcase */}
      <LuxuryGiftOverlay
        gift={luxuryGiftOverlay}
        soundEnabled={!speakerMuted && giftSoundsEnabled}
      />

      {/* Floating Box-Free Classic Gift Effect */}
      <div className="pointer-events-none fixed inset-x-0 top-20 z-50 flex flex-col items-center gap-3 px-4">
        {giftOverlays.filter((g) => !GIFTS.find((d) => d.id === g.giftTypeId)?.isLuxury3d).map((g) => {
          const def = GIFTS.find((d) => d.id === g.giftTypeId);
          const accent = def?.accentHex || '#F5B731';
          return (
            <div
              key={g.id}
              className="animate-gift-float flex flex-col items-center text-center"
            >
              <div
                className="relative flex items-center justify-center scale-125 mb-1"
                style={{
                  filter: `drop-shadow(0 0 22px ${accent}) drop-shadow(0 0 40px ${accent}99)`,
                }}
              >
                <GiftIcon giftId={g.giftTypeId} size="lg" frameless />
              </div>
              <p
                className="text-sm font-black text-white flex items-center justify-center gap-1.5 flex-wrap"
                style={{
                  textShadow: `0 0 14px ${accent}, 0 2px 10px rgba(0,0,0,0.95)`,
                }}
              >
                <span style={{ color: '#FFE6A3' }}>{g.senderName}</span>
                {(() => {
                  const fam = resolveSenderFamily(
                    g.senderUid,
                    g.senderFamilyTag,
                    g.senderFamilyLevel,
                    g.senderWeeklyTag,
                  );
                  if (!fam.tag) return null;
                  return (
                    <FamilyTagBadge
                      tag={fam.tag}
                      level={fam.level}
                      weeklyTag={fam.weeklyTag}
                      size="xs"
                    />
                  );
                })()}
                <span className="text-white/85 font-semibold">sent</span>
                <span>
                  {g.giftName} {g.quantity > 1 ? `×${g.quantity}` : ''}
                </span>
                {g.tagId && (
                  <RelationshipTagPill tagId={g.tagId} level={g.tagLevel || 1} compact />
                )}
              </p>
              <p
                className="text-xs font-extrabold tabular-nums"
                style={{
                  color: '#FDE047',
                  textShadow: '0 2px 8px rgba(0,0,0,0.95), 0 0 12px rgba(245,183,49,0.85)',
                }}
              >
                +{g.charmAwarded.toLocaleString()} Charm · to {g.recipientName}
              </p>
              {typeof g.receiverRewardCoins === 'number' && g.receiverRewardCoins > 0 && (
                <p
                  className="text-xs font-black tabular-nums mt-0.5"
                  style={{
                    color: '#6EE7B7',
                    textShadow: '0 2px 8px rgba(0,0,0,0.95), 0 0 14px rgba(52,211,153,0.95)',
                  }}
                >
                  {g.receiverLuckPct && g.receiverLuckPct >= 200
                    ? `DOUBLE LUCK (200%)! +${g.receiverRewardCoins.toLocaleString()} Coins & +${g.charmAwarded.toLocaleString()} Charm`
                    : `${g.receiverLuckPct || 10}% Luck! +${g.receiverRewardCoins.toLocaleString()} Coins & +${g.charmAwarded.toLocaleString()} Charm`}
                </p>
              )}
            </div>
          );
        })}
      </div>

      {notice && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-xl bg-[#2EC4B6]/95 border border-[#2EC4B6] text-xs font-bold text-[#052E16] shadow-xl max-w-[90vw] text-center">
          {notice}
        </div>
      )}

      {micError && (
        <div className="fixed top-28 left-1/2 -translate-x-1/2 z-50 pl-4 pr-2 py-2 rounded-xl bg-[#F45B69]/95 text-xs font-semibold text-white shadow-xl max-w-[92vw] flex items-center gap-2">
          <span className="text-left leading-snug">{micError}</span>
          <button
            type="button"
            onClick={clearMicError}
            aria-label="Dismiss mic error"
            className="w-6 h-6 rounded-full bg-black/20 hover:bg-black/35 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {audioBlocked && !speakerMuted && (
        <button
          type="button"
          onClick={unlockAudio}
          className="fixed top-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-[#F5B731] text-[#140E07] text-xs font-bold shadow-xl flex items-center gap-1.5 cursor-pointer"
        >
          <Volume2 className="w-3.5 h-3.5" />
          Tap to hear voice
        </button>
      )}
      {!audioBlocked && !speakerMuted && (micActive || rtcPeerCount > 0) && (
        <div
          className="fixed top-14 right-3 z-30 pointer-events-none px-2 py-0.5 rounded-full bg-black/55 border border-white/10 text-[9px] font-bold text-[#A7F3D0] tracking-wide flex items-center gap-1"
          title={voiceTransport === 'webrtc' ? 'Live WebRTC P2P Audio' : 'Live Relay Audio'}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              voiceTransport === 'webrtc' ? 'bg-emerald-400 animate-pulse' : 'bg-[#F5B731]'
            }`}
          />
          {voiceTransport === 'webrtc' ? `WebRTC · ${rtcPeerCount}` : 'Voice Live'}
        </div>
      )}

      {/* TOP HEADER (Screenshot Match: Back + [Level Crest | Title & ID] Pill + User Count + Menu) */}
      <header className="relative z-10 shrink-0 px-3 sm:px-5 pt-3 pb-1.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            onClick={handleMinimizeClick}
            aria-label="Minimize room"
            title="Minimize Room"
            className="w-10 h-10 rounded-xl bg-[#0F2032]/72 hover:bg-[#162C44]/85 border border-white/10 backdrop-blur-md flex items-center justify-center text-[#F7F5F0] transition-colors shrink-0 cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          {/* Compact Room Identity Pill + Yellow Join Shield Button */}
          <div className="flex items-center gap-2 pl-2.5 pr-1.5 py-1 rounded-full bg-[#091322]/75 border border-white/10 backdrop-blur-md min-w-0 max-w-[235px] sm:max-w-[285px]">
            <button
              type="button"
              onClick={() => setAdminsModalOpen(true)}
              title="View Room Level & Admins"
              className="shrink-0 cursor-pointer active:scale-95 transition-transform flex items-center justify-center"
            >
              <RoomLevelBadge level={roomLevelInfo.current.level} size="md" />
            </button>

            <button
              type="button"
              onClick={() => {
                setRoomInfoListTab(null);
                setRoomInfoOpen(true);
              }}
              title="View Room Info"
              className="min-w-0 flex-1 text-left cursor-pointer hover:opacity-90 transition-opacity"
            >
              <h1 className="font-display text-[13px] font-black tracking-wide text-white truncate flex items-center gap-1 leading-tight">
                <span className="truncate">{currentTitle}</span>
              </h1>
              <p className="text-[10px] font-semibold text-[#CBD5E1] tabular-nums leading-tight mt-0.5 truncate">
                {roomTag} ID: {format10DigitId(room.roomId).slice(0, 6)}
              </p>
            </button>

            <button
              type="button"
              disabled={joiningMembership}
              onClick={() => setMemberGroupOpen(true)}
              title={
                isHost
                  ? `Member Group (${memberUidSet.size})`
                  : isJoinedMember
                    ? `Member Group Lv.${myMemberLevel}`
                    : 'Join Room Member Group'
              }
              aria-label={isJoinedMember ? 'Open Member Group' : 'Join Room Member Group'}
              className={`shrink-0 h-8 flex items-center justify-center cursor-pointer active:scale-95 transition-all disabled:opacity-60 ${
                !isHost && !isJoinedMember
                  ? 'min-w-[38px] px-2 rounded-full bg-gradient-to-b from-[#FFE169] via-[#FDB813] to-[#F59E0B] border border-[#FFF5C0]/80 shadow-[0_2px_10px_rgba(245,183,49,0.55),inset_0_1px_1px_rgba(255,255,255,0.7)]'
                  : 'px-1.5 rounded-full bg-emerald-500/15 border border-emerald-400/35 hover:bg-emerald-500/25'
              }`}
            >
              {!isHost && !isJoinedMember ? (
                <svg viewBox="0 0 24 24" className="w-5 h-5 drop-shadow-[0_1px_2px_rgba(146,64,14,0.45)]" aria-hidden="true">
                  <defs>
                    <linearGradient id="joinShieldGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#FFFDF5" />
                      <stop offset="100%" stopColor="#FDE68A" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M12 2.2L4.2 5.4V11.2C4.2 16.1 7.5 20.5 12 22C16.5 20.5 19.8 16.1 19.8 11.2V5.4L12 2.2Z"
                    fill="url(#joinShieldGrad)"
                    stroke="#FFFFFF"
                    strokeWidth="1.2"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M12 8.1V15.3M8.4 11.7H15.6"
                    stroke="#E5890A"
                    strokeWidth="2.3"
                    strokeLinecap="round"
                  />
                </svg>
              ) : (
                <MemberShieldBadge level={myMemberLevel} showLevel={false} size="sm" />
              )}
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setRoomInfoListTab('online');
              setRoomInfoOpen(true);
            }}
            className="h-10 px-3 rounded-xl bg-[#0F2032]/72 hover:bg-[#162C44]/85 border border-white/10 backdrop-blur-md text-[13px] font-bold text-white flex items-center gap-1.5 tabular-nums cursor-pointer"
          >
            <User className="w-3.5 h-3.5 text-[#60A5FA] fill-[#60A5FA]/80" />
            <span>{mergedParticipantCount}</span>
          </button>

          <button
            onClick={() => setRoomMenuOpen(true)}
            aria-label="Room Menu"
            className="w-10 h-10 rounded-full bg-[#0F2032]/72 hover:bg-[#162C44]/85 border border-white/10 backdrop-blur-md flex items-center justify-center text-[#F7F5F0] cursor-pointer"
          >
            <MoreVertical className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* UPPER VOICE STAGE: Auction Mode (Video-matched VIP Stage) or Standard 9-Seat Stage */}
      <section
        className={`relative z-10 shrink-0 flex flex-col items-center justify-start pt-1 sm:pt-2 px-3 sm:px-6 ${
          activeRoomMode === 'auction' ? 'max-h-[58dvh] overflow-y-auto pb-1' : ''
        }`}
      >
        {isRoomMicsClosed && (
          <div className="absolute inset-0 z-30 mx-2.5 sm:mx-5 my-0.5 rounded-2xl bg-[#0B0F1A]/78 backdrop-blur-[6px] border border-white/12 px-4 py-5 flex flex-col items-center justify-center text-center shadow-2xl">
            <p className="text-[13.5px] sm:text-[14px] font-medium text-white/95 leading-snug max-w-[330px]">
              The room owner and admin / Co-owner have exited from the room. Mics are temporarily unavailable.
            </p>
            <p className="mt-1.5 text-[13px] font-medium text-white/90">
              Here are some recommended rooms
            </p>

            {recommendedRooms.length > 0 ? (
              <div className="mt-6 grid grid-cols-3 gap-3 sm:gap-5 w-full max-w-[340px]">
                {recommendedRooms.map((rec) => {
                  const recPhoto =
                    rec.roomCoverPhoto ||
                    loadRoomProfilePhoto(rec.roomId) ||
                    COVER_IMAGES[rec.coverKey] ||
                    COVER_IMAGES.lounge;
                  const liveCount = liveRoomUsers[rec.roomId]?.length || 0;
                  const recLevel = getRoomLevelInfo(rec.charmTotal || 0).current.level;
                  return (
                    <button
                      key={rec.roomId}
                      type="button"
                      onClick={() => onSelectRoom?.(rec)}
                      className="flex flex-col items-center group cursor-pointer active:scale-95 transition-transform min-w-0"
                    >
                      <div className="w-16 h-16 sm:w-[70px] sm:h-[70px] rounded-full ring-2 ring-white/85 overflow-hidden shadow-lg bg-[#172848] group-hover:ring-[#F5B731] transition-colors">
                        <img
                          src={recPhoto}
                          alt={rec.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <p className="mt-2 w-full text-[12px] font-semibold text-white truncate">
                        {rec.title}
                      </p>
                      <div className="mt-0.5 flex items-center justify-center gap-1 text-[11px] text-white/85 tabular-nums">
                        {liveCount > 0 ? (
                          <>
                            <span>{liveCount} online</span>
                            <span
                              className="inline-flex items-end gap-[1.5px] h-2.5"
                              aria-hidden="true"
                            >
                              <span className="w-[2px] h-1.5 bg-white/90 rounded-full" />
                              <span className="w-[2px] h-2.5 bg-white/90 rounded-full" />
                              <span className="w-[2px] h-2 bg-white/90 rounded-full" />
                            </span>
                          </>
                        ) : (
                          <span className="text-white/75">Lv.{recLevel}</span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <button
                type="button"
                onClick={handleExitRoom}
                className="mt-5 px-5 py-2 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 text-xs font-bold text-white cursor-pointer transition-colors"
              >
                Leave Room
              </button>
            )}
          </div>
        )}
        {activeRoomMode === 'auction' ? (
          (() => {
            const auc = effectiveAuction;
            const subMode = auc?.subMode || 'bidding';
            const tagMeta = auc?.relationshipTagId
              ? getRelationshipTagMeta(auc.relationshipTagId)
              : null;
            const relExp = auc?.relationshipExp || 0;
            const relFillPct = Math.min(100, Math.round((relExp / 100000) * 100));

            return (
              <div className="w-full max-w-md space-y-2">
                {/* Auction Top Switch Header + Upper Stage (Host Seat + Bidding / Relationship Advancement) */}
                <div className="rounded-2xl bg-[#191124]/88 border border-[#F5B731]/35 px-3 py-2 space-y-2 backdrop-blur-md">
                  <div className="flex items-center justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <p className="text-[10px] text-[#C9C3D1]">
                        You can choose to switch the room mode
                      </p>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            if (!canModerate) {
                              showNotice('Only Room Owner or Admins can switch Auction sub-mode.');
                              return;
                            }
                            handleAuctionAction({ action: 'set_submode', subMode: 'bidding' });
                          }}
                          className={`px-2.5 py-1 rounded-full text-[10px] font-bold cursor-pointer transition-colors ${
                            subMode === 'bidding'
                              ? 'bg-gradient-to-r from-[#8B5CF6] to-[#EC4899] text-white shadow-sm'
                              : 'bg-white/10 text-[#C9C3D1] hover:text-white'
                          }`}
                        >
                          Bidding
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            if (!canModerate) {
                              showNotice('Only Room Owner or Admins can switch Auction sub-mode.');
                              return;
                            }
                            handleAuctionAction({ action: 'set_submode', subMode: 'relationship' });
                          }}
                          className={`px-2.5 py-1 rounded-full text-[10px] font-bold cursor-pointer transition-colors ${
                            subMode === 'relationship'
                              ? 'bg-gradient-to-r from-[#8B5CF6] to-[#EC4899] text-white shadow-sm'
                              : 'bg-white/10 text-[#C9C3D1] hover:text-white'
                          }`}
                        >
                          Relationship Advancement
                        </button>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setBffModalOpen(true)}
                      className="px-2.5 py-1.5 rounded-xl bg-gradient-to-br from-[#F59E0B] to-[#D97706] text-[#140E07] text-[10px] font-extrabold flex flex-col items-center leading-none shadow-md cursor-pointer shrink-0"
                    >
                      <Trophy className="w-3.5 h-3.5 mb-0.5" />
                      <span>TOP</span>
                    </button>
                  </div>

                  {/* Host Seat (Left) + Auction Sub-Mode Stage (Right) */}
                  <div className="flex items-start gap-2.5 pt-0.5">
                    {renderHostSeat(true)}

                    <div className="flex-1 min-w-0">
                      {subMode === 'bidding' ? (
                        <div className="space-y-1.5">
                          {/* 3 Auction Bidding Circles: No relationship set | Empty Subject | No price set */}
                          <div className="grid grid-cols-3 gap-1.5 items-start">
                            <button
                              type="button"
                              onClick={() => {
                                if (canModerate) {
                                  setAuctionTagPickerOpen(true);
                                  return;
                                }
                                const chosenTag = auc?.relationshipTagId || 'bestie';
                                const meta = getRelationshipTagMeta(chosenTag);
                                if (auc?.active) {
                                  showNotice(`Place a bid below to win the ${meta.label} Tag!`);
                                  return;
                                }
                                if (auc?.subjectUid && auc.subjectUid !== user.uid) {
                                  setRecipientUid(auc.subjectUid);
                                }
                                setSelectedGiftTag(chosenTag);
                                setShowTagBar(true);
                                setGiftDrawerOpen(true);
                              }}
                              className="flex flex-col items-center gap-0.5 cursor-pointer"
                            >
                              <div
                                className="w-11 h-11 rounded-full flex items-center justify-center border border-white/20 shadow-inner"
                                style={
                                  tagMeta
                                    ? {
                                        background: `linear-gradient(135deg, ${tagMeta.accentFrom}, ${tagMeta.accentTo})`,
                                      }
                                    : { backgroundColor: 'rgba(255,255,255,0.08)' }
                                }
                              >
                                {tagMeta ? (
                                  <RelationshipTagIcon tagId={tagMeta.id} className="w-5 h-5" />
                                ) : (
                                  <Heart className="w-4 h-4 text-[#C9C3D1]" />
                                )}
                              </div>
                              <span className="text-[9px] font-semibold text-[#E5DFEE] text-center leading-tight">
                                {tagMeta ? tagMeta.label : canModerate ? 'No tag set' : 'Take Tag'}
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                unlockAudio();
                                if (canModerate) {
                                  setAuctionSubjectPicker('subject');
                                } else if (!auc?.subjectUid) {
                                  handleAuctionAction({
                                    action: 'set_subject',
                                    slot: 'subject',
                                    targetUid: user.uid,
                                    targetName: user.displayName,
                                    targetPhoto: customAvatarUrl || user.photoURL,
                                  });
                                  showNotice('You sat on the Auction Spotlight seat!');
                                } else if (auc.subjectUid === user.uid) {
                                  handleAuctionAction({
                                    action: 'clear_subject',
                                    slot: 'subject',
                                  });
                                  showNotice('Stepped down from Auction Spotlight seat.');
                                } else {
                                  setRecipientUid(auc.subjectUid);
                                  setGiftDrawerOpen(true);
                                }
                              }}
                              className="flex flex-col items-center gap-0.5 cursor-pointer"
                            >
                              <div className="relative w-12 h-12 rounded-full bg-white/10 ring-2 ring-[#F5B731]/65 overflow-hidden flex items-center justify-center shadow-md">
                                {auc?.subjectPhoto ? (
                                  <img
                                    src={auc.subjectPhoto}
                                    alt={auc.subjectName || 'Subject'}
                                    referrerPolicy="no-referrer"
                                    className="w-full h-full object-cover"
                                  />
                                ) : auc?.subjectName ? (
                                  <span className="font-bold text-sm text-white">
                                    {auc.subjectName.charAt(0).toUpperCase()}
                                  </span>
                                ) : (
                                  <Plus className="w-4 h-4 text-[#FFE6A3]" />
                                )}
                              </div>
                              <span className="text-[9px] font-bold text-[#FFE6A3] truncate max-w-[78px]">
                                {auc?.subjectUid === user.uid
                                  ? `${auc.subjectName || 'You'} · Leave`
                                  : auc?.subjectName || 'Tap to Sit'}
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                if (!canModerate) {
                                  showNotice('Only Host or Admins can set starting price.');
                                  return;
                                }
                                setAuctionPriceDraft(String(auc?.startingBid || 100));
                                setAuctionPricePickerOpen(true);
                              }}
                              className="flex flex-col items-center gap-0.5 cursor-pointer"
                            >
                              <div className="w-11 h-11 rounded-full bg-white/8 border border-white/20 flex items-center justify-center text-[#F5B731]">
                                {auc?.startingBid ? (
                                  <span className="text-[10px] font-extrabold tabular-nums">
                                    {auc.startingBid}
                                  </span>
                                ) : (
                                  <LioCoinIcon size="sm" />
                                )}
                              </div>
                              <span className="text-[9px] font-semibold text-[#E5DFEE] text-center leading-tight">
                                {auc?.startingBid
                                  ? `${auc.startingBid.toLocaleString()} Coins`
                                  : 'No price set'}
                              </span>
                            </button>
                          </div>

                          {/* Live Bidding Strip */}
                          {auc?.active ? (
                            <div className="flex items-center justify-between gap-1.5 rounded-xl bg-black/40 px-2 py-1">
                              <div className="min-w-0">
                                <p className="text-[10px] font-bold text-[#F5B731] tabular-nums">
                                  {auc.currentBid.toLocaleString()} Coins
                                </p>
                                <p className="text-[9px] text-[#C9C3D1] truncate">
                                  {auc.highestBidderName ? `Top: ${auc.highestBidderName}` : 'No bids yet'}
                                </p>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                {[50, 100].map((inc) => {
                                  const nextBid = auc.highestBidderUid
                                    ? auc.currentBid + inc
                                    : Math.max(10, auc.startingBid);
                                  return (
                                    <button
                                      key={inc}
                                      type="button"
                                      onClick={() => {
                                        if (user.coins < nextBid) {
                                          showNotice(`Need ${nextBid.toLocaleString()} Lio Coin to bid.`);
                                          return;
                                        }
                                        handleAuctionAction({ action: 'bid', amount: nextBid });
                                      }}
                                      className="px-1.5 py-0.5 rounded-md bg-[#F5B731] text-[#140E07] text-[10px] font-bold cursor-pointer"
                                    >
                                      +{inc}
                                    </button>
                                  );
                                })}
                                {canModerate && (
                                  <button
                                    type="button"
                                    onClick={() => handleAuctionAction({ action: 'end' })}
                                    className="px-1.5 py-0.5 rounded-md bg-[#F43F5E]/25 border border-[#F43F5E]/40 text-[#FDA4AF] text-[10px] font-bold cursor-pointer"
                                  >
                                    End
                                  </button>
                                )}
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-center justify-between gap-1.5 rounded-xl bg-black/30 px-2 py-1">
                              <span className="text-[9px] text-[#C9C3D1] truncate">
                                {auc?.highestBidderName
                                  ? `Won by ${auc.highestBidderName} (${auc.currentBid.toLocaleString()})`
                                  : 'Sit on Spotlight or Claim Tag'}
                              </span>
                              {canModerate ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    handleAuctionAction({
                                      action: 'start',
                                      relationshipTagId: auc?.relationshipTagId || 'bestie',
                                      startingBid: auc?.startingBid || 100,
                                    });
                                  }}
                                  className="px-2.5 py-0.5 rounded-md bg-[#22C55E] text-[#052E16] text-[10px] font-bold cursor-pointer shrink-0"
                                >
                                  Start Bid
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (auc?.subjectUid && auc.subjectUid !== user.uid) {
                                      setRecipientUid(auc.subjectUid);
                                    }
                                    setSelectedGiftTag(auc?.relationshipTagId || 'bestie');
                                    setShowTagBar(true);
                                    setGiftDrawerOpen(true);
                                  }}
                                  className="px-2.5 py-0.5 rounded-md bg-gradient-to-r from-[#EC4899] to-[#8B5CF6] text-white text-[10px] font-bold cursor-pointer shrink-0"
                                >
                                  Get Tag
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      ) : (
                        /* Relationship Advancement Sub-Mode */
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-center gap-4">
                            <button
                              type="button"
                              onClick={() => {
                                unlockAudio();
                                if (canModerate) {
                                  setAuctionSubjectPicker('subject');
                                } else if (!auc?.subjectUid) {
                                  handleAuctionAction({
                                    action: 'set_subject',
                                    slot: 'subject',
                                    targetUid: user.uid,
                                    targetName: user.displayName,
                                    targetPhoto: customAvatarUrl || user.photoURL,
                                  });
                                  showNotice('You sat on Partner 1 seat!');
                                } else if (auc.subjectUid === user.uid) {
                                  handleAuctionAction({
                                    action: 'clear_subject',
                                    slot: 'subject',
                                  });
                                  showNotice('Stepped down from Partner 1 seat.');
                                } else {
                                  setRecipientUid(auc.subjectUid);
                                  setSelectedGiftTag(auc.relationshipTagId || 'bestie');
                                  setShowTagBar(true);
                                  setGiftDrawerOpen(true);
                                }
                              }}
                              className="flex flex-col items-center gap-0.5 cursor-pointer"
                            >
                              <div className="w-11 h-11 rounded-full bg-white/10 ring-2 ring-[#F472B6]/70 overflow-hidden flex items-center justify-center">
                                {auc?.subjectPhoto ? (
                                  <img
                                    src={auc.subjectPhoto}
                                    alt={auc.subjectName || 'Partner 1'}
                                    referrerPolicy="no-referrer"
                                    className="w-full h-full object-cover"
                                  />
                                ) : auc?.subjectName ? (
                                  <span className="font-bold text-sm text-white">
                                    {auc.subjectName.charAt(0).toUpperCase()}
                                  </span>
                                ) : (
                                  <Plus className="w-4 h-4 text-white/75" />
                                )}
                              </div>
                              <span className="text-[9px] font-semibold text-[#F7F5F0] truncate max-w-[74px]">
                                {auc?.subjectUid === user.uid
                                  ? `${auc.subjectName || 'You'} · Leave`
                                  : auc?.subjectName || 'Tap to Sit'}
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                if (canModerate) {
                                  setAuctionTagPickerOpen(true);
                                } else {
                                  if (auc?.subjectUid && auc.subjectUid !== user.uid) {
                                    setRecipientUid(auc.subjectUid);
                                  } else if (auc?.partnerBUid && auc.partnerBUid !== user.uid) {
                                    setRecipientUid(auc.partnerBUid);
                                  }
                                  setSelectedGiftTag(auc?.relationshipTagId || 'bestie');
                                  setShowTagBar(true);
                                  setGiftDrawerOpen(true);
                                }
                              }}
                              className="flex flex-col items-center gap-0.5 cursor-pointer"
                            >
                              <RelationshipTagIcon
                                tagId={auc?.relationshipTagId || 'bestie'}
                                className="w-5 h-5"
                              />
                              <span className="text-[8px] font-bold text-[#FDE68A]">
                                {tagMeta ? tagMeta.label : canModerate ? 'Set Tag' : 'Take Tag'}
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                unlockAudio();
                                if (canModerate) {
                                  setAuctionSubjectPicker('partnerB');
                                } else if (!auc?.partnerBUid) {
                                  handleAuctionAction({
                                    action: 'set_subject',
                                    slot: 'partnerB',
                                    targetUid: user.uid,
                                    targetName: user.displayName,
                                    targetPhoto: customAvatarUrl || user.photoURL,
                                  });
                                  showNotice('You sat on Partner 2 seat!');
                                } else if (auc.partnerBUid === user.uid) {
                                  handleAuctionAction({
                                    action: 'clear_subject',
                                    slot: 'partnerB',
                                  });
                                  showNotice('Stepped down from Partner 2 seat.');
                                } else {
                                  setRecipientUid(auc.partnerBUid);
                                  setSelectedGiftTag(auc.relationshipTagId || 'bestie');
                                  setShowTagBar(true);
                                  setGiftDrawerOpen(true);
                                }
                              }}
                              className="flex flex-col items-center gap-0.5 cursor-pointer"
                            >
                              <div className="w-11 h-11 rounded-full bg-white/10 ring-2 ring-[#60A5FA]/70 overflow-hidden flex items-center justify-center">
                                {auc?.partnerBPhoto ? (
                                  <img
                                    src={auc.partnerBPhoto}
                                    alt={auc.partnerBName || 'Partner 2'}
                                    referrerPolicy="no-referrer"
                                    className="w-full h-full object-cover"
                                  />
                                ) : auc?.partnerBName ? (
                                  <span className="font-bold text-sm text-white">
                                    {auc.partnerBName.charAt(0).toUpperCase()}
                                  </span>
                                ) : (
                                  <Plus className="w-4 h-4 text-white/75" />
                                )}
                              </div>
                              <span className="text-[9px] font-semibold text-[#F7F5F0] truncate max-w-[74px]">
                                {auc?.partnerBUid === user.uid
                                  ? `${auc.partnerBName || 'You'} · Leave`
                                  : auc?.partnerBName || 'Tap to Sit'}
                              </span>
                            </button>
                          </div>

                          <div className="space-y-0.5">
                            <div className="relative h-1.5 rounded-full bg-black/50 overflow-hidden">
                              <div
                                className="h-full rounded-full bg-gradient-to-r from-[#60A5FA] via-[#A855F7] to-[#EC4899] transition-all duration-300"
                                style={{ width: `${relFillPct}%` }}
                              />
                            </div>
                            <div className="flex items-center justify-between text-[9px] font-bold text-[#E5DFEE] tabular-nums">
                              <span className={relExp >= 6000 ? 'text-[#7DD3FC]' : 'opacity-70'}>6000</span>
                              <span className={relExp >= 40000 ? 'text-[#C4B5FD]' : 'opacity-70'}>40000</span>
                              <span className={relExp >= 100000 ? 'text-[#F9A8D4]' : 'opacity-70'}>100000</span>
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[9px] text-[#FFE6A3] tabular-nums">
                              EXP: <strong>{relExp.toLocaleString()}</strong>
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                if (auc?.subjectUid && auc.subjectUid !== user.uid) {
                                  setRecipientUid(auc.subjectUid);
                                } else if (auc?.partnerBUid && auc.partnerBUid !== user.uid) {
                                  setRecipientUid(auc.partnerBUid);
                                }
                                setSelectedGiftTag(auc?.relationshipTagId || 'bestie');
                                setShowTagBar(true);
                                setGiftDrawerOpen(true);
                              }}
                              className="px-2.5 py-0.5 rounded-full bg-gradient-to-r from-[#EC4899] to-[#8B5CF6] text-white text-[9px] font-bold flex items-center gap-1 cursor-pointer"
                            >
                              <Gift className="w-2.5 h-2.5" />
                              <span>Gift for Tag</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Golden VIP Capsule Wrapping Seats 1-4 (Matching Video 00:07-00:15) */}
                <div className="relative rounded-2xl border-2 border-[#F5B731]/65 bg-gradient-to-r from-[#F5B731]/12 via-[#1E1428]/70 to-[#F5B731]/12 px-2.5 pt-3 pb-2 shadow-[0_0_16px_rgba(245,183,49,0.16)]">
                  <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-[#F59E0B] to-[#FBBF24] text-[#140E07] text-[9px] font-black tracking-wider flex items-center gap-1 shadow">
                    <Crown className="w-2.5 h-2.5" />
                    VIP
                  </span>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[1, 2, 3, 4].map((seatNum) => renderStageSeat(seatNum, true))}
                  </div>
                </div>

                {/* Bottom Stage Seats 5-9 */}
                <div className="grid grid-cols-5 gap-1 px-1">
                  {[5, 6, 7, 8, 9].map((seatNum) => renderStageSeat(seatNum, true))}
                </div>
              </div>
            );
          })()
        ) : (
          <>
            {/* TOP ROW: OWNER SEAT (Seat 0) + OWNER SIDE SEAT (Seat 10 when enabled) */}
            <div className="flex items-start justify-center gap-5 sm:gap-7 mb-2.5 sm:mb-3.5">
              {renderHostSeat(false)}

              {/* OWNER SIDE SEAT (Seat 10 - Added Beside Owner Seat, Toggleable in Room Settings) */}
              {sideSeatEnabled &&
                (() => {
                  const isSideMine = ownerSideSeat?.userId === user.uid;
                  const isOwnerSideSpeaking = Boolean(
                    ownerSideSeat &&
                      !ownerSideSeat.muted &&
                      (ownerSideSeat.speaking || (isSideMine && micActive && localVolume > 0.08)),
                  );
                  return (
                    <div className="flex flex-col items-center gap-0.5">
                      <div className="relative">
                        {isOwnerSideSpeaking && (
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute -inset-1 rounded-full border-[1.5px] border-[#F5B731]/55 shadow-[0_0_8px_rgba(245,158,11,0.3)] animate-speaking-ripple"
                          />
                        )}
                        <button
                          onClick={() => {
                            if (ownerSideSeat) {
                              setProfileTarget({
                                uid: ownerSideSeat.userId,
                                displayName: ownerSideSeat.displayName,
                                photoURL: ownerSideSeat.photoURL,
                              });
                              return;
                            }
                            if (isHost || isRoomAdmin) {
                              setSelectedSeatIndex(10);
                              setLiftUpPickerOpen(false);
                              return;
                            }
                            if (!ownerSideSeatLocked) {
                              claimSeat(10);
                              if (!micActive) {
                                showNotice('Joined Owner Side Seat — tap Mic below to talk!');
                              }
                            } else {
                              showNotice('Owner side seat is locked.');
                            }
                          }}
                          className={`relative w-17 h-17 sm:w-20 sm:h-20 rounded-full flex items-center justify-center transition-all cursor-pointer backdrop-blur-sm ${
                            ownerSideSeat
                              ? isOwnerSideSpeaking
                                ? 'ring-2 ring-[#F5B731]/85 bg-[#1B2C4A]/90 animate-speaking-neon-pulse'
                                : getUserFrameId(ownerSideSeat.userId)
                                  ? `${getFrameRingClass(getUserFrameId(ownerSideSeat.userId))} bg-[#1B2C4A]/90`
                                  : 'ring-2 ring-[#EC4899] bg-[#1B2C4A]/90 shadow-md'
                              : ownerSideSeatLocked
                                ? 'bg-[#0F1B2E]/75 border-[1.5px] border-[#F43F5E]/45 text-[#FDA4AF]'
                                : 'bg-[#172848]/78 hover:bg-[#1E355E]/85 border-[1.5px] border-[#435D98]/75 text-white shadow-[inset_0_2px_10px_rgba(255,255,255,0.06)]'
                          }`}
                        >
                          {ownerSideSeat ? (
                            ownerSideAvatar ? (
                              <img
                                src={ownerSideAvatar}
                                alt={ownerSideSeat.displayName}
                                referrerPolicy="no-referrer"
                                className="w-full h-full rounded-full object-cover"
                              />
                            ) : (
                              <span className="font-bold text-[#F7F5F0] text-sm">
                                {ownerSideSeat.displayName.charAt(0).toUpperCase()}
                              </span>
                            )
                          ) : ownerSideSeatLocked ? (
                            <Lock className="w-4 h-4" />
                          ) : (
                            <Plus className="w-6 h-6 text-white/90" strokeWidth={2.2} />
                          )}

                          {ownerSideSeat && activeAdminUids.has(ownerSideSeat.userId) && (
                            <span
                              title="Room Admin"
                              className="absolute -top-0.5 -left-0.5 w-4 h-4 rounded-full bg-[#1D4ED8] flex items-center justify-center text-white"
                            >
                              <Shield className="w-2.5 h-2.5" />
                            </span>
                          )}

                          {ownerSideSeat && (
                            <span
                              className={`absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full flex items-center justify-center text-[9px] ${
                                ownerSideSeat.muted ? 'bg-[#3F2B48] text-[#FDA4AF]' : 'bg-[#22C55E] text-[#052E16]'
                              }`}
                            >
                              {ownerSideSeat.muted ? <MicOff className="w-2.5 h-2.5" /> : <Mic className="w-2.5 h-2.5" />}
                            </span>
                          )}
                        </button>
                      </div>
                      <div className="flex items-center justify-center gap-1 max-w-[115px] min-h-[14px]">
                        {(ownerSideSeat || ownerSideSeatLocked) && (
                          <p
                            className={`text-[10px] font-semibold truncate transition-colors ${
                              ownerSideSeat ? getVipNameClass(getUserVipLevel(ownerSideSeat.userId), 'room') : 'text-white'
                            }`}
                          >
                            {ownerSideSeat ? ownerSideSeat.displayName : 'Locked'}
                          </p>
                        )}
                        {ownerSideSeat && roomState.userTags?.[ownerSideSeat.userId] && (
                          <RelationshipTagPill
                            tagId={roomState.userTags[ownerSideSeat.userId].tagId}
                            level={roomState.userTags[ownerSideSeat.userId].level}
                            compact
                          />
                        )}
                      </div>
                    </div>
                  );
                })()}
            </div>

            {/* 8 ALIGNED STAGE SEATS: 4 UP, 4 DOWN ("line se 4 upar 4 niche") */}
            <div className="grid grid-cols-4 max-w-[356px] sm:max-w-[420px] w-full gap-x-3 sm:gap-x-5 gap-y-4 sm:gap-y-5 mt-1">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((seatNum) => renderStageSeat(seatNum, false))}
            </div>
          </>
        )}

        {/* ROOM MODE STAGE PANEL (YouTube Video / Game) */}
        {activeRoomMode === 'video' && (
          <div className="w-full max-w-md mt-2 rounded-2xl bg-black/75 border border-[#F5B731]/35 p-2 space-y-1.5 backdrop-blur-md">
            {effectiveYoutubeVideoId ? (
              <div className="relative w-full aspect-video max-h-[150px] rounded-xl overflow-hidden bg-black">
                <iframe
                  src={`https://www.youtube.com/embed/${effectiveYoutubeVideoId}?rel=0&playsinline=1`}
                  title="Room YouTube Video"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="w-full h-full border-0"
                />
              </div>
            ) : (
              <div className="py-3 px-3 rounded-xl bg-white/5 flex items-center justify-center gap-2 text-xs text-[#C9C3D1]">
                <Youtube className="w-4 h-4 text-[#F43F5E]" />
                <span>
                  {canModerate
                    ? 'Paste a YouTube link below or in Room Settings to play video!'
                    : 'Waiting for Host to play a YouTube video...'}
                </span>
              </div>
            )}

            {canModerate && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const parsed = extractYoutubeVideoIdClient(youtubeInput);
                  if (!parsed) {
                    showNotice('Enter a valid YouTube link or 11-character video ID.');
                    return;
                  }
                  handleSetYoutubeVideo(parsed);
                  setYoutubeInput('');
                  showNotice('YouTube video connected for everyone!');
                }}
                className="flex items-center gap-1.5"
              >
                <input
                  value={youtubeInput}
                  onChange={(e) => setYoutubeInput(e.target.value)}
                  placeholder="Paste YouTube link (youtube.com / youtu.be)..."
                  className="flex-1 h-8 px-2.5 rounded-lg bg-white/10 border border-white/10 text-[11px] text-[#F7F5F0] placeholder-[#8C8299] focus:outline-none focus:border-[#F5B731]"
                />
                <button
                  type="submit"
                  className="h-8 px-3 rounded-lg bg-[#F43F5E] text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Youtube className="w-3.5 h-3.5" />
                  Play
                </button>
              </form>
            )}
          </div>
        )}

        {activeRoomMode === 'game' && (
          <div className="w-full max-w-md mt-2 rounded-2xl bg-[#161E2E]/90 border border-[#60A5FA]/40 px-3 py-2 space-y-1.5 backdrop-blur-md">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Gamepad2 className="w-4 h-4 text-[#60A5FA]" />
                <span className="text-xs font-bold text-[#DBEAFE]">Party Game Stage</span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    const roll = Math.floor(Math.random() * 6) + 1;
                    triggerRoomGame('dice', `🎲 ${roll}`);
                  }}
                  className="px-2 py-1 rounded-lg bg-[#F5B731] text-[#140E07] text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Dices className="w-3 h-3" />
                  Dice
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const q = TRUTH_PROMPTS[Math.floor(Math.random() * TRUTH_PROMPTS.length)];
                    triggerRoomGame('truth', q);
                  }}
                  className="px-2 py-1 rounded-lg bg-[#2563EB] text-white text-[10px] font-bold cursor-pointer"
                >
                  Truth
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const q = DARE_PROMPTS[Math.floor(Math.random() * DARE_PROMPTS.length)];
                    triggerRoomGame('dare', q);
                  }}
                  className="px-2 py-1 rounded-lg bg-[#EC4899] text-white text-[10px] font-bold cursor-pointer"
                >
                  Dare
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const q = QUIZ_PROMPTS[Math.floor(Math.random() * QUIZ_PROMPTS.length)];
                    triggerRoomGame('quiz', q);
                  }}
                  className="px-2 py-1 rounded-lg bg-[#22C55E] text-[#052E16] text-[10px] font-bold cursor-pointer"
                >
                  Quiz
                </button>
              </div>
            </div>
            {roomState.lastGame && (
              <p className="text-[11px] text-[#FFE6A3] bg-black/35 rounded-lg px-2.5 py-1 truncate">
                <strong>{roomState.lastGame.triggeredBy}:</strong> {roomState.lastGame.value}
              </p>
            )}
          </div>
        )}
      </section>

      {/* LIVE VIP ROOM ENTRY BANNER (Exact Sweeping Comet Template — Color by Tier) */}
      {vipEntries.length > 0 && (
        <div
          className="pointer-events-none fixed inset-x-0 z-[60] flex flex-col items-center gap-2 px-1 py-2 overflow-x-hidden overflow-y-visible"
          style={{ top: 'calc(50% - 54px)' }}
        >
          {vipEntries.map((entry) => (
            <VipEntryBanner key={entry.id} entry={entry} mode="live" />
          ))}
        </div>
      )}

      {/* LIVE STANDARD / MEMBER ROOM ENTRY BANNER (Non-VIP & VIP 1) */}
      {roomEntryBanners.length > 0 && (
        <div
          className="pointer-events-none fixed inset-x-0 z-[59] flex flex-col items-center gap-1.5 px-3 overflow-hidden"
          style={{ top: vipEntries.length > 0 ? 'calc(50% + 14px)' : 'calc(50% - 44px)' }}
        >
          {roomEntryBanners.map((b) => (
            <div
              key={b.id}
              className="animate-[vipSlideIn_0.45s_ease-out] inline-flex items-center gap-2 max-w-[92vw] px-3 py-1.5 rounded-full bg-gradient-to-r from-[#0F292E]/92 via-[#133A3E]/90 to-[#0D2129]/85 border border-[#34D399]/35 shadow-[0_6px_22px_rgba(0,0,0,0.45)] backdrop-blur-md"
            >
              <div className="w-6 h-6 rounded-full overflow-hidden border border-white/40 bg-[#1E293B] shrink-0 flex items-center justify-center text-[10px] font-bold text-white">
                {b.photoURL ? (
                  <img
                    src={b.photoURL}
                    alt={b.displayName}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  b.displayName.charAt(0).toUpperCase()
                )}
              </div>
              {b.hasMemberBadge && (
                <MemberShieldBadge level={b.memberLevel || 1} showLevel size="xs" />
              )}
              {b.vipLevel === 1 && <VipBadge level={1} size="xs" glow />}
              <span className="text-[12px] font-bold text-white truncate max-w-[140px]">
                {b.displayName}
              </span>
              <span className="text-[11px] font-medium text-[#A7F3D0] shrink-0">
                entered the room
              </span>
            </div>
          ))}
        </div>
      )}

      {/* SYSTEM WELCOME BAR (Screenshot Match) */}
      <div className="relative z-10 px-3 sm:px-6 pt-3 pb-1.5 flex justify-center shrink-0">
        <div className="w-full max-w-md rounded-xl bg-[#0D1E32]/72 border border-white/8 backdrop-blur-md px-3.5 py-2 flex items-center gap-2 text-[12px]">
          <Bell className="w-3.5 h-3.5 text-[#FBBF24] fill-[#FBBF24]/85 shrink-0" />
          <span className="font-bold text-[#FBBF24] shrink-0">system:</span>
          <span className="text-[#E2E8F0] truncate">
            Welcome to <strong className="font-extrabold italic text-white">{currentTitle}</strong>
          </span>
          <Flame className="w-3.5 h-3.5 text-[#F97316] fill-[#F97316]/85 shrink-0" />
        </div>
      </div>

      {/* LIVE ON-SCREEN CHAT STREAM */}
      <section className="relative z-10 flex-1 min-h-[120px] flex flex-col justify-start overflow-hidden px-3 sm:px-6 pb-1.5 pt-1">
        {!chatOff && messages.length > 0 && (
          <div className="w-full max-w-md mx-auto max-h-full overflow-y-auto space-y-1.5 pr-1">
            {messages.map((m) => {
              const senderProf = profileMap.get(m.senderUid);
              const resolvedFam = resolveSenderFamily(
                m.senderUid,
                m.senderFamilyTag,
                m.senderFamilyLevel,
                m.senderWeeklyTag,
              );
              const familyTag = resolvedFam.tag;
              const familyLevel = resolvedFam.level;
              const familyWeeklyTag = resolvedFam.weeklyTag;
              const senderVipLevel =
                m.senderVipLevel ||
                (m.senderUid === user.uid && vipActive ? vipLevel : undefined) ||
                (senderProf?.vipActive ? senderProf?.vipLevel : undefined) ||
                0;
              const parsedGift = m.kind === 'gift' ? parseRoomGiftMessage(m.text) : null;

              if (m.kind === 'gift' && parsedGift) {
                const baseGiftName = parsedGift.giftLabel
                  .replace(/\s*[x×]\d+$/i, '')
                  .replace(/\s*\(Package\)$/i, '')
                  .trim()
                  .toLowerCase();
                const matchedGift = GIFTS.find(
                  (g) => g.name.toLowerCase() === baseGiftName || g.id.toLowerCase() === baseGiftName,
                );
                const senderAvatar =
                  (m.senderUid === user.uid ? customAvatarUrl || user.photoURL : undefined) ||
                  senderProf?.photoURL ||
                  roomState.seats.find((s) => s.userId === m.senderUid)?.photoURL ||
                  roomState.participants.find((p) => p.userId === m.senderUid)?.photoURL;

                return (
                  <div key={m.id} className="w-full max-w-[320px] space-y-1.5 pt-0.5">
                    {/* Top Row: Avatar + Sender Name + Badges */}
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <button
                        type="button"
                        onClick={() =>
                          setProfileTarget({
                            uid: m.senderUid,
                            displayName: m.senderName,
                            photoURL: senderAvatar,
                          })
                        }
                        className="flex items-center gap-1.5 cursor-pointer hover:opacity-90"
                      >
                        <div className="w-7 h-7 rounded-full overflow-hidden bg-[#1E1B4B] border border-white/25 shrink-0 flex items-center justify-center text-[11px] font-black text-[#FDE68A]">
                          {senderAvatar ? (
                            <img
                              src={senderAvatar}
                              alt={m.senderName}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            m.senderName.charAt(0).toUpperCase()
                          )}
                        </div>
                        <span className={`text-[12.5px] font-extrabold ${senderVipLevel >= 1 ? '' : 'drop-shadow-[0_1px_3px_rgba(0,0,0,0.85)]'} ${getVipNameClass(senderVipLevel, 'room')}`}>
                          {m.senderName}
                        </span>
                      </button>
                      {memberLevelByUid.has(m.senderUid) && (
                        <MemberShieldBadge level={memberLevelByUid.get(m.senderUid)} showLevel size="xs" />
                      )}
                      {senderVipLevel >= 1 && <VipBadge level={senderVipLevel} size="xs" glow />}
                      {familyTag && (
                        <FamilyTagBadge
                          tag={familyTag}
                          level={familyLevel}
                          weeklyTag={familyWeeklyTag}
                          size="xs"
                        />
                      )}
                    </div>

                    {/* Gift Card BELOW Name (Exact Screenshot_20261221_173050 Match) */}
                    <div className="ml-8.5 rounded-2xl bg-[#1A1233]/88 border border-white/10 backdrop-blur-md shadow-[0_6px_20px_rgba(0,0,0,0.4)] overflow-hidden">
                      <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                        <p className="text-[12.5px] leading-snug text-[#F1F5F9] font-medium min-w-0">
                          <span>Sent </span>
                          <span className="font-extrabold text-[#FFE6A3]">
                            {parsedGift.recipientName}
                          </span>
                          <span> {parsedGift.giftLabel}</span>
                        </p>
                        <div className="w-11 h-11 shrink-0 flex items-center justify-center">
                          {matchedGift ? (
                            <GiftIcon giftId={matchedGift.id} size="sm" frameless />
                          ) : (
                            <span className="text-2xl">🎁</span>
                          )}
                        </div>
                      </div>
                      <div className="border-t border-white/10 px-3.5 py-1.5 text-[11px] font-semibold text-[#CBD5E1] tabular-nums">
                        <span>Receiver&apos;s </span>
                        {parsedGift.coinGain > 0 && (
                          <>
                            <span className="font-extrabold text-[#FBBF24]">
                              Gold +{parsedGift.coinGain.toLocaleString()}
                            </span>
                            <span>, </span>
                          </>
                        )}
                        <span className="font-extrabold text-[#FDE047]">
                          Charm +{parsedGift.charmGain.toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              }

              return (
                <div
                  key={m.id}
                  className={`py-1 px-2.5 rounded-xl text-[11px] leading-snug w-fit max-w-full backdrop-blur-sm ${
                    m.kind === 'gift'
                      ? 'bg-[#F43F5E]/30 text-[#FFE4E6]'
                      : m.kind === 'system'
                        ? 'bg-[#1D4ED8]/30 text-[#DBEAFE] flex items-center gap-1.5 flex-wrap'
                        : m.kind === 'game'
                          ? 'bg-[#F5B731]/22 text-[#FEF3C7]'
                          : getRoomBubbleClass(getUserBubbleId(m.senderUid))
                  }`}
                >
                  {m.kind === 'system' ? (
                    <>
                      {senderVipLevel >= 1 ? (
                        <VipBadge level={senderVipLevel} size="xs" glow />
                      ) : (
                        <ShieldCheck className="w-3 h-3 text-[#60A5FA] shrink-0" />
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setProfileTarget({
                            uid: m.senderUid,
                            displayName: m.senderName,
                            photoURL: senderProf?.photoURL,
                          })
                        }
                        className={`font-bold shrink-0 cursor-pointer hover:underline ${getVipNameClass(senderVipLevel, 'room')}`}
                      >
                        {m.senderName}
                      </button>
                      {memberLevelByUid.has(m.senderUid) && (
                        <MemberShieldBadge level={memberLevelByUid.get(m.senderUid)} showLevel size="xs" />
                      )}
                      {familyTag && (
                        <FamilyTagBadge
                          tag={familyTag}
                          level={familyLevel}
                          weeklyTag={familyWeeklyTag}
                          size="xs"
                        />
                      )}
                      <span className="break-words">{senderVipLevel >= 1 && m.text.startsWith('VIP') ? ` ${m.text}` : `: ${m.text}`}</span>
                    </>
                  ) : (
                    <span className="inline-flex flex-wrap items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          setProfileTarget({
                            uid: m.senderUid,
                            displayName: m.senderName,
                            photoURL: senderProf?.photoURL,
                          })
                        }
                        className={`font-bold cursor-pointer hover:underline ${
                          m.kind === 'gift' ? 'text-[#FB7185]' : getVipNameClass(senderVipLevel, 'room')
                        }`}
                      >
                        {m.senderName}
                      </button>
                      {memberLevelByUid.has(m.senderUid) && (
                        <MemberShieldBadge level={memberLevelByUid.get(m.senderUid)} showLevel size="xs" />
                      )}
                      {senderVipLevel >= 1 && <VipBadge level={senderVipLevel} size="xs" glow />}
                      {familyTag && (
                        <FamilyTagBadge
                          tag={familyTag}
                          level={familyLevel}
                          weeklyTag={familyWeeklyTag}
                          size="xs"
                        />
                      )}
                      <span className="break-words">: {m.text}</span>
                      {m.kind === 'chat' && m.senderUid !== user.uid && (
                        <button
                          type="button"
                          onClick={() => {
                            setReportMsgTarget({
                              uid: m.senderUid,
                              name: m.senderName,
                              messageId: m.id,
                              text: m.text,
                            });
                            setReportReason('');
                            setReportModalOpen(true);
                          }}
                          aria-label={`Report message from ${m.senderName}`}
                          title="Report message"
                          className="ml-1 inline-flex items-center justify-center p-0.5 rounded text-white/35 hover:text-[#FDA4AF] cursor-pointer"
                        >
                          <Flag className="w-2.5 h-2.5" />
                        </button>
                      )}
                    </span>
                  )}
                </div>
              );
            })}
            <div ref={chatEndRef} />
          </div>
        )}
      </section>

      {/* FLOATING REACTION EMOJIS */}
      {reactions.length > 0 && !emoteOff && (
        <div className="pointer-events-none fixed bottom-20 right-6 z-40 flex flex-col items-end gap-1.5">
          {reactions.map((rx) => (
            <div
              key={rx.id}
              className="animate-gift-float px-3 py-1.5 rounded-full bg-black/80 text-xs font-bold text-[#FFE6A3] flex items-center gap-1.5 shadow-2xl"
            >
              <span className="text-lg">{rx.emoji}</span>
              <span>{rx.label}</span>
            </div>
          ))}
        </div>
      )}

      {/* REACTIONS PICKER */}
      {reactionsOpen && !emoteOff && (
        <div className="relative z-10 mx-auto w-full max-w-md px-3 pb-1">
          <div className="rounded-2xl bg-[#1C1220]/95 backdrop-blur-md p-2 grid grid-cols-4 sm:grid-cols-8 gap-1.5 shadow-xl">
            {REACTION_ITEMS.map((rx) => (
              <button
                key={rx.id}
                onClick={() => {
                  handleTriggerReaction(rx.emoji, rx.label);
                  setReactionsOpen(false);
                }}
                className="py-1 rounded-xl hover:bg-white/10 flex flex-col items-center gap-0.5 cursor-pointer"
              >
                <span className="text-lg">{rx.emoji}</span>
                <span className="text-[9px] text-[#C9C3D1]">{rx.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* INLINE QUICK CHAT INPUT (Toggled by Chat Button) */}
      {chatOpen && !chatOff && (
        <div className="relative z-10 mx-auto w-full max-w-md px-3 pb-1">
          <form
            onSubmit={async (e) => {
              await handleChatSubmit(e);
              setChatOpen(false);
            }}
            className="flex items-center gap-1.5 p-1.5 rounded-full bg-[#18101E]/95 border border-[#F5B731]/35 shadow-2xl backdrop-blur-md"
          >
            <input
              autoFocus
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              maxLength={240}
              placeholder="Write a message..."
              className="flex-1 min-h-[36px] px-3 bg-transparent text-xs text-[#F7F5F0] placeholder-[#8C8299] focus:outline-none"
            />
            <QuickEmojiPicker
              popoverAlign="right"
              buttonClassName="min-h-[32px] min-w-[32px] rounded-full bg-white/8 hover:bg-white/15 text-[#FDE68A] flex items-center justify-center cursor-pointer"
              onSelect={(emoji) => setChatText((prev) => `${prev}${emoji}`.slice(0, 240))}
            />
            <button
              type="submit"
              disabled={sendingChat || !chatText.trim()}
              className="min-h-[34px] min-w-[34px] rounded-full bg-[#F5B731] text-[#140E07] flex items-center justify-center cursor-pointer disabled:opacity-40"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setChatOpen(false)}
              className="min-h-[34px] min-w-[34px] rounded-full bg-white/10 text-[#C9C3D1] flex items-center justify-center cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}

      {/* BOTTOM CONTROL DOCK (Exact Screenshot Match: Speaker | Mic | Type... | Emoji | Pink Gift | Chest/Box | Grid Menu) */}
      <footer className="relative z-10 shrink-0 px-3 sm:px-6 pb-3.5 pt-1.5 flex items-center justify-center">
        <div className="w-full max-w-md flex items-center gap-2">
          {/* 1. Speaker Toggle */}
          <button
            onClick={() => {
              const nextMuted = !speakerMuted;
              toggleSpeaker();
              showNotice(nextMuted ? 'Speaker muted' : 'Speaker on');
            }}
            aria-label={speakerMuted ? 'Unmute speaker' : 'Mute speaker'}
            title={speakerMuted ? 'Turn On Speaker' : 'Mute Speaker'}
            className={`w-10 h-10 rounded-full border backdrop-blur-md flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
              speakerMuted
                ? 'bg-[#F43F5E]/25 border-[#F43F5E]/40 text-[#FDA4AF]'
                : 'bg-[#102032]/78 border-white/12 hover:bg-[#172C45] text-white'
            }`}
          >
            {speakerMuted ? <VolumeX className="w-[18px] h-[18px]" /> : <Volume2 className="w-[18px] h-[18px]" />}
          </button>

          {/* 2. Mic Toggle */}
          <button
            onClick={() => {
              if (isRoomMicsClosed) {
                showNotice('Mics are temporarily unavailable while Owner and Admins are away.');
                return;
              }
              if (!mySeat) {
                if (isHost) {
                  setOwnerSeatExited(false);
                  claimSeat(0, { startUnmuted: true });
                  startMic();
                } else {
                  const freeIdx = Array.from({ length: 9 }).findIndex(
                    (_, i) =>
                      !mergedSeats.some((s) => s.seatIndex === i + 1) &&
                      !roomState.lockedSeats.includes(i + 1),
                  );
                  if (freeIdx >= 0) {
                    claimSeat(freeIdx + 1, { startUnmuted: true });
                    startMic();
                  } else {
                    showNotice('All stage seats are currently full or locked.');
                  }
                }
              } else {
                if (micActive) stopMic();
                else startMic();
              }
            }}
            aria-label={micActive ? 'Mute microphone' : 'Unmute microphone'}
            title={
              isRoomMicsClosed
                ? 'Mics unavailable while Owner and Admins are away'
                : micActive
                  ? 'Mute Mic'
                  : 'Turn On Mic'
            }
            className={`w-10 h-10 rounded-full border backdrop-blur-md flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
              isRoomMicsClosed
                ? 'bg-[#102032]/50 border-white/8 text-white/45'
                : micActive
                  ? 'bg-[#22C55E] border-[#4ADE80] text-[#052E16]'
                  : 'bg-[#102032]/78 border-white/12 hover:bg-[#172C45] text-white'
            }`}
          >
            {micActive ? <Mic className="w-[18px] h-[18px]" /> : <MicOff className="w-[18px] h-[18px]" />}
          </button>

          {/* 3. Type... Chat Input Pill */}
          <button
            type="button"
            onClick={() => {
              if (chatOff) {
                showNotice('Chat is turned off by room owner.');
              } else {
                setChatOpen((p) => !p);
              }
            }}
            aria-label="Send Room Message"
            title="Send Message"
            className={`h-10 flex-1 min-w-0 px-4 rounded-full border backdrop-blur-md flex items-center justify-start text-[13px] font-medium transition-colors cursor-pointer ${
              chatOff
                ? 'bg-[#102032]/50 border-white/6 text-[#64748B]'
                : 'bg-[#102032]/78 border-white/12 hover:bg-[#172C45] text-[#94A3B8]'
            }`}
          >
            <span className="truncate">{chatOff ? 'Chat Off' : 'Type...'}</span>
          </button>

          {/* 4. Emoji / Reactions */}
          {!emoteOff && (
            <button
              onClick={() => setReactionsOpen((p) => !p)}
              aria-label="Reactions"
              className="w-10 h-10 rounded-full bg-[#102032]/78 border border-white/12 hover:bg-[#172C45] backdrop-blur-md flex items-center justify-center text-white cursor-pointer shrink-0"
            >
              <Smile className="w-[18px] h-[18px]" />
            </button>
          )}

          {/* 5. Pink Gift Button */}
          <button
            onClick={() => setGiftDrawerOpen(true)}
            aria-label="Send gift"
            className="w-10 h-10 rounded-full bg-gradient-to-br from-[#FB7185] to-[#EC4899] hover:brightness-110 flex items-center justify-center text-white shadow-[0_2px_14px_rgba(236,72,153,0.45)] cursor-pointer shrink-0"
          >
            <Gift className="w-[18px] h-[18px]" />
          </button>

          {/* 6. Daily Task Treasure Box Button (Syncs latest watch time instantly on open!) */}
          <button
            type="button"
            onClick={() => {
              setChestProgress(chestProgressRef.current);
              setTreasureModalOpen(true);
            }}
            aria-label="Daily Task Treasure Boxes"
            title="Treasure Boxes"
            className="relative w-10 h-10 rounded-full bg-[#102032]/82 border border-white/12 hover:bg-[#172C45] flex items-center justify-center text-white cursor-pointer shrink-0"
          >
            <Briefcase className="w-[17px] h-[17px]" />
            {claimableChestCount > 0 && (
              <span className="absolute top-1 right-1 w-2.5 h-2.5 rounded-full bg-[#FF6A14] ring-2 ring-[#102032]" />
            )}
          </button>

          {/* 7. Grid / Room Menu Button */}
          <button
            type="button"
            onClick={() => setRoomMenuOpen(true)}
            aria-label="Room Controls"
            title="Room Modes & Tools"
            className="w-10 h-10 rounded-full bg-[#102032]/78 border border-white/12 hover:bg-[#172C45] backdrop-blur-md flex items-center justify-center text-white cursor-pointer shrink-0"
          >
            <LayoutGrid className="w-[17px] h-[17px]" />
          </button>
        </div>
      </footer>

      {/* Lightweight Floating Treasure Box Trigger Icon (Daily Task 3-Hour Chests) */}
      {!giftDrawerOpen && !treasureModalOpen && !minimized && claimableChestCount > 0 && (
        <button
          type="button"
          onClick={() => {
            setChestProgress(chestProgressRef.current);
            setTreasureModalOpen(true);
          }}
          aria-label="Open Room Daily Task Treasure Boxes"
          className="fixed bottom-36 right-3 z-30 flex flex-col items-center gap-0.5 cursor-pointer transition-transform active:scale-95"
        >
          <div className="relative w-11 h-11 flex items-center justify-center">
            <img
              src={chestBlueOpenImg}
              alt="Daily Task Chest"
              className="w-11 h-11 object-contain mix-blend-screen animate-chest-glow"
            />
            <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#FF6A14] text-white text-[9px] font-black flex items-center justify-center shadow-lg">
              {claimableChestCount}
            </span>
          </div>
          <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-gradient-to-r from-[#FFA033] to-[#FF6A14] text-white shadow-lg">
            Claim
          </span>
        </button>
      )}

      {/* Room Daily Task Treasure Box Modal (Screenshot 1 exact theme) */}
      <RoomTreasureBoxModal
        open={treasureModalOpen}
        onClose={() => setTreasureModalOpen(false)}
        progress={chestProgress}
        vipActive={vipActive}
        onClaimChest={handleClaimChest}
        onOpenVip={() => {
          setTreasureModalOpen(false);
          if (onOpenVip) {
            onOpenVip();
          } else {
            showNotice('Activate VIP Subscription from the VIP tab to unlock VIP Chests!');
          }
        }}
        onTaskGo={handleTreasureTaskGo}
      />

      {/* Floating Interactive Gift Combo Button (Matching Screenshot) */}
      {activeCombo && !giftDrawerOpen && (
        <div className="fixed bottom-20 right-4 z-50">
          <GiftComboButton
            comboCount={activeCombo.count}
            giftName={activeCombo.gift.name}
            onComboTap={handleComboTap}
            onExpire={() => setActiveCombo(null)}
            disabled={comboSending}
          />
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* 1. ROOM 3-DOT MENU SHEET (Matching Screenshot 1 Theme & Icons) */}
      {/* ------------------------------------------------------------- */}
      {roomMenuOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex flex-col justify-start"
          onClick={() => setRoomMenuOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg mx-auto bg-[#0F1018]/95 backdrop-blur-xl rounded-b-3xl px-4 pt-4 pb-6 border-b border-white/10 shadow-2xl space-y-4"
          >
            {/* Room Mode Section */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="text-[13px] font-medium text-[#A1A1AA]">Room mode</p>
                <button
                  type="button"
                  onClick={() => setRoomMenuOpen(false)}
                  aria-label="Close room menu"
                  className="w-7 h-7 rounded-full bg-white/8 flex items-center justify-center text-[#A1A1AA] hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-4 gap-2">
                {/* Normal */}
                <button
                  type="button"
                  onClick={() => {
                    if (!canModerate) {
                      showNotice('Only Room Owner or Admins can change Room Mode.');
                      return;
                    }
                    handleSetRoomMode('normal');
                    showNotice('Room mode: Normal');
                  }}
                  className={`py-2.5 px-1.5 rounded-2xl flex flex-col items-center gap-1.5 cursor-pointer transition-colors ${
                    activeRoomMode === 'normal' ? 'bg-white/12' : 'hover:bg-white/6'
                  }`}
                >
                  <div className="w-10 h-10 flex items-center justify-center">
                    <svg viewBox="0 0 40 40" className="w-9 h-9" aria-hidden="true">
                      <path
                        d="M7 18.5C7 17 7.8 15.6 9 14.8L18.2 8.7C19.3 8 20.7 8 21.8 8.7L31 14.8C32.2 15.6 33 17 33 18.5V28C33 30.2 31.2 32 29 32H18L12 35V32H11C8.8 32 7 30.2 7 28V18.5Z"
                        fill="#7DD3FC"
                      />
                      <path
                        d="M12.5 20.5C12.5 18.8 13.9 17.5 15.5 17.5H24.5C26.1 17.5 27.5 18.8 27.5 20.5V26.5C27.5 28.2 26.1 29.5 24.5 29.5H15.5C13.9 29.5 12.5 28.2 12.5 26.5V20.5Z"
                        fill="#3B82F6"
                      />
                      <rect x="17" y="21.5" width="6" height="4" rx="1.5" fill="#FDE68A" />
                    </svg>
                  </div>
                  <span className="text-[11px] font-medium text-[#F4F4F5]">Normal</span>
                </button>

                {/* Auction (NEW badge) */}
                <button
                  type="button"
                  onClick={() => {
                    if (!canModerate) {
                      showNotice('Only Room Owner or Admins can change Room Mode.');
                      return;
                    }
                    handleSetRoomMode('auction');
                    setRoomMenuOpen(false);
                    showNotice('Room mode: Auction');
                  }}
                  className={`relative py-2.5 px-1.5 rounded-2xl flex flex-col items-center gap-1.5 cursor-pointer transition-colors ${
                    activeRoomMode === 'auction' ? 'bg-white/12' : 'hover:bg-white/6'
                  }`}
                >
                  <span className="absolute top-1 right-1 px-1.5 py-[1px] rounded-full bg-[#EC4899] text-[8px] font-extrabold text-white tracking-wide">
                    NEW
                  </span>
                  <div className="w-10 h-10 flex items-center justify-center">
                    <svg viewBox="0 0 40 40" className="w-9 h-9" aria-hidden="true">
                      <g transform="rotate(-32 20 20)">
                        <rect x="12" y="9" width="16" height="9" rx="3" fill="#E879F9" />
                        <rect x="10" y="10" width="4" height="7" rx="1.5" fill="#C084FC" />
                        <rect x="26" y="10" width="4" height="7" rx="1.5" fill="#C084FC" />
                        <rect x="18.2" y="18" width="3.6" height="15" rx="1.8" fill="#FDBA74" />
                      </g>
                    </svg>
                  </div>
                  <span className="text-[11px] font-medium text-[#F4F4F5]">Auction</span>
                </button>

                {/* Video (YouTube) */}
                <button
                  type="button"
                  onClick={() => {
                    if (!canModerate) {
                      showNotice('Only Room Owner or Admins can change Room Mode.');
                      return;
                    }
                    handleSetRoomMode('video');
                    setRoomMenuOpen(false);
                    showNotice('Room mode: YouTube Video');
                  }}
                  className={`py-2.5 px-1.5 rounded-2xl flex flex-col items-center gap-1.5 cursor-pointer transition-colors ${
                    activeRoomMode === 'video' ? 'bg-white/12' : 'hover:bg-white/6'
                  }`}
                >
                  <div className="w-10 h-10 flex items-center justify-center">
                    <svg viewBox="0 0 40 40" className="w-9 h-9" aria-hidden="true">
                      <path d="M16 9L20 13M24 9L20 13" stroke="#FB923C" strokeWidth="2.2" strokeLinecap="round" />
                      <rect x="8" y="13" width="24" height="18" rx="5.5" fill="#F97316" />
                      <rect x="10.5" y="15.5" width="19" height="13" rx="3.5" fill="#FED7AA" />
                      <path d="M18 18.5L24.5 22L18 25.5V18.5Z" fill="#EA580C" />
                    </svg>
                  </div>
                  <span className="text-[11px] font-medium text-[#F4F4F5]">Video</span>
                </button>

                {/* Games */}
                <button
                  type="button"
                  onClick={() => {
                    if (!canModerate) {
                      showNotice('Only Room Owner or Admins can change Room Mode.');
                      return;
                    }
                    handleSetRoomMode('game');
                    setRoomMenuOpen(false);
                    showNotice('Room mode: Games');
                  }}
                  className={`py-2.5 px-1.5 rounded-2xl flex flex-col items-center gap-1.5 cursor-pointer transition-colors ${
                    activeRoomMode === 'game' ? 'bg-white/12' : 'hover:bg-white/6'
                  }`}
                >
                  <div className="w-10 h-10 flex items-center justify-center">
                    <svg viewBox="0 0 40 40" className="w-9 h-9" aria-hidden="true">
                      <rect x="7" y="13" width="26" height="15" rx="7.5" fill="#7DD3FC" />
                      <path d="M14 18V23M11.5 20.5H16.5" stroke="#34D399" strokeWidth="2.4" strokeLinecap="round" />
                      <circle cx="25.5" cy="18.5" r="1.6" fill="#FDE047" />
                      <circle cx="28" cy="21" r="1.6" fill="#F472B6" />
                      <circle cx="23" cy="21" r="1.6" fill="#34D399" />
                      <circle cx="25.5" cy="23.5" r="1.6" fill="#3B82F6" />
                    </svg>
                  </div>
                  <span className="text-[11px] font-medium text-[#F4F4F5]">Games</span>
                </button>
              </div>

              {/* Room Tag Selector Row (Friends / Music / Game / Chats) */}
              <div className="rounded-xl bg-white/[0.06] p-1.5 grid grid-cols-4 gap-1.5">
                {(['Friends', 'Music', 'Game', 'Chats'] as const).map((tag) => {
                  const active = roomTag === tag;
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => {
                        if (!canModerate) {
                          showNotice('Only Room Owner or Admins can change Room Tag.');
                          return;
                        }
                        setRoomTag(tag);
                        void updateRoomDetails(room.roomId, { roomTag: tag });
                        showNotice(`Room tag set to ${tag}`);
                      }}
                      className={`h-8 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                        active
                          ? 'border border-[#38BDF8] bg-[#38BDF8]/12 text-[#F7F5F0]'
                          : 'border border-white/10 text-[#A1A1AA] hover:text-white'
                      }`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Room Function Section */}
            <div className="space-y-3 pt-1">
              <p className="text-[13px] font-medium text-[#A1A1AA]">Room function</p>

              <div className="grid grid-cols-4 gap-y-4 gap-x-2 text-center">
                {/* 1. Invite Friends */}
                <button
                  type="button"
                  onClick={async () => {
                    const shareText = `Join my Lio Play voice room "${currentTitle}"!`;
                    try {
                      if (navigator.clipboard) {
                        await navigator.clipboard.writeText(
                          `${shareText} ${window.location.origin}?room=${room.roomId}`,
                        );
                      }
                    } catch {
                      // ignore clipboard restrictions
                    }
                    setRoomMenuOpen(false);
                    showNotice('Room invite link copied! Share with friends.');
                  }}
                  className="flex flex-col items-center gap-1.5 text-[#F4F4F5] hover:text-[#FFE6A3] cursor-pointer"
                >
                  <UserPlus className="w-6 h-6" strokeWidth={1.6} />
                  <span className="text-[11px] font-medium leading-tight">Invite Friends</span>
                </button>

                {/* 2. Gift Sounds */}
                <button
                  type="button"
                  onClick={() => {
                    const next = !giftSoundsEnabled;
                    setGiftSoundsEnabled(next);
                    showNotice(next ? 'Gift Sounds turned ON' : 'Gift Sounds muted');
                  }}
                  className={`flex flex-col items-center gap-1.5 cursor-pointer ${
                    giftSoundsEnabled ? 'text-[#F4F4F5]' : 'text-[#71717A]'
                  }`}
                >
                  <div className="relative">
                    <Music className="w-6 h-6" strokeWidth={1.6} />
                    {!giftSoundsEnabled && (
                      <span className="absolute -top-1 -right-2 px-1 rounded bg-[#F43F5E] text-[8px] font-bold text-white">
                        OFF
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] font-medium leading-tight">Gift Sounds</span>
                </button>

                {/* 3. Report Room */}
                <button
                  type="button"
                  onClick={() => {
                    setRoomMenuOpen(false);
                    setReportMsgTarget(null);
                    setReportReason('');
                    setReportModalOpen(true);
                  }}
                  className="flex flex-col items-center gap-1.5 text-[#F4F4F5] hover:text-[#FDA4AF] cursor-pointer"
                >
                  <ShieldAlert className="w-6 h-6" strokeWidth={1.6} />
                  <span className="text-[11px] font-medium leading-tight">Report Room</span>
                </button>

                {/* 4. Exit */}
                <button
                  type="button"
                  onClick={() => {
                    setRoomMenuOpen(false);
                    handleExitRoom();
                  }}
                  className="flex flex-col items-center gap-1.5 text-[#F4F4F5] hover:text-[#FDA4AF] cursor-pointer"
                >
                  <LogOut className="w-6 h-6" strokeWidth={1.6} />
                  <span className="text-[11px] font-medium leading-tight">Exit</span>
                </button>

                {/* 5. Settings (Opens Screenshot 2 Screen) */}
                <button
                  type="button"
                  onClick={() => {
                    setRoomMenuOpen(false);
                    setSettingsSubSheet(null);
                    setSettingsOpen(true);
                  }}
                  className="flex flex-col items-center gap-1.5 text-[#F4F4F5] hover:text-[#FFE6A3] cursor-pointer"
                >
                  <Settings className="w-6 h-6" strokeWidth={1.6} />
                  <span className="text-[11px] font-medium leading-tight">Settings</span>
                </button>

                {/* 6. Recommendation Card */}
                <button
                  type="button"
                  onClick={async () => {
                    setRoomMenuOpen(false);
                    try {
                      const saved = await postRoomMessage(
                        room.roomId,
                        user,
                        `Recommended "${currentTitle}" (${roomTag}) — come join the stage!`,
                        'system',
                      );
                      appendUniqueMessage(saved);
                      broadcastChat(saved);
                      showNotice('Recommendation Card shared to room!');
                    } catch {
                      showNotice('Could not share Recommendation Card right now.');
                    }
                  }}
                  className="flex flex-col items-center gap-1.5 text-[#F4F4F5] hover:text-[#FFE6A3] cursor-pointer"
                >
                  <Share2 className="w-6 h-6" strokeWidth={1.6} />
                  <span className="text-[11px] font-medium leading-tight">Recommendation Card</span>
                </button>

                {/* 7. Rally Fans */}
                <button
                  type="button"
                  onClick={async () => {
                    setRoomMenuOpen(false);
                    try {
                      const saved = await postRoomMessage(
                        room.roomId,
                        user,
                        `Rally Fans active! Tap the Room Badge & join "${currentTitle}"!`,
                        'system',
                      );
                      appendUniqueMessage(saved);
                      broadcastChat(saved);
                      showNotice('Fans rallied in room!');
                    } catch {
                      showNotice('Could not rally fans right now.');
                    }
                  }}
                  className="flex flex-col items-center gap-1.5 text-[#F4F4F5] hover:text-[#FFE6A3] cursor-pointer"
                >
                  <Flag className="w-6 h-6" strokeWidth={1.6} />
                  <span className="text-[11px] font-medium leading-tight">Rally Fans</span>
                </button>

                {/* 8. Room Admins */}
                <button
                  type="button"
                  onClick={() => {
                    setRoomMenuOpen(false);
                    setAdminsModalOpen(true);
                  }}
                  className="flex flex-col items-center gap-1.5 text-[#F4F4F5] hover:text-[#93C5FD] cursor-pointer"
                >
                  <ShieldCheck className="w-6 h-6" strokeWidth={1.6} />
                  <span className="text-[11px] font-medium leading-tight">Room Admins</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* 2. FULL-SCREEN LIGHT SETTINGS (Matching Screenshot 2) */}
      {/* ------------------------------------------------------------- */}
      {settingsOpen && (
        <div className="fixed inset-0 z-50 bg-[#F4F5F7] text-[#18181B] flex flex-col overflow-hidden">
          {/* Header */}
          <header className="h-14 bg-white px-3 flex items-center justify-between border-b border-black/[0.06] shrink-0">
            <button
              type="button"
              onClick={() => {
                setSettingsSubSheet(null);
                setSettingsOpen(false);
              }}
              aria-label="Back to room"
              className="w-10 h-10 flex items-center justify-center text-[#71717A] hover:text-[#18181B] cursor-pointer"
            >
              <ChevronLeft className="w-6 h-6" strokeWidth={2} />
            </button>
            <h2 className="text-[17px] font-semibold text-[#18181B]">Settings</h2>
            <div className="w-10" />
          </header>

          {/* Scrollable Settings List */}
          <div className="flex-1 overflow-y-auto pb-8">
            {/* Group 1: Title, Cover, Announcement, Room Mode, Room Tag, Room Background */}
            <div className="bg-white divide-y divide-black/[0.06]">
              {/* Title */}
              <button
                type="button"
                onClick={() => setSettingsSubSheet('title')}
                className="w-full min-h-[54px] px-4 flex items-center justify-between gap-3 text-left hover:bg-[#FAFAFB] cursor-pointer"
              >
                <span className="text-[15px] font-medium text-[#18181B]">Title</span>
                <span className="flex items-center gap-1.5 min-w-0">
                  <span className="text-[14px] text-[#8E8E93] truncate max-w-[190px]">
                    {currentTitle}
                  </span>
                  <ChevronRight className="w-4 h-4 text-[#C7C7CC] shrink-0" />
                </span>
              </button>

              {/* Cover (Room Profile Photo from Gallery) */}
              <button
                type="button"
                onClick={() => setSettingsSubSheet('cover')}
                className="w-full min-h-[56px] px-4 flex items-center justify-between gap-3 text-left hover:bg-[#FAFAFB] cursor-pointer"
              >
                <span className="text-[15px] font-medium text-[#18181B]">Cover</span>
                <span className="flex items-center gap-2 shrink-0">
                  <img
                    src={roomProfilePhoto || COVER_IMAGES[currentCoverKey] || COVER_IMAGES.lounge}
                    alt="Room Cover"
                    className="w-8 h-8 rounded-full object-cover border border-black/10"
                  />
                  <ChevronRight className="w-4 h-4 text-[#C7C7CC]" />
                </span>
              </button>

              {/* Announcement */}
              <button
                type="button"
                onClick={() => setSettingsSubSheet('announcement')}
                className="w-full min-h-[60px] px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-[#FAFAFB] cursor-pointer"
              >
                <div className="min-w-0">
                  <p className="text-[15px] font-medium text-[#18181B]">Announcement</p>
                  <p className="text-[13px] text-[#A1A1AA] truncate">
                    {roomAnnouncement || '...'}
                  </p>
                </div>
                <ChevronRight className="w-4 h-4 text-[#C7C7CC] shrink-0" />
              </button>

              {/* Room Mode */}
              <button
                type="button"
                onClick={() => setSettingsSubSheet('mode')}
                className="w-full min-h-[54px] px-4 flex items-center justify-between gap-3 text-left hover:bg-[#FAFAFB] cursor-pointer"
              >
                <span className="text-[15px] font-medium text-[#18181B]">Room Mode</span>
                <span className="flex items-center gap-1.5 shrink-0">
                  <span className="text-[14px] text-[#8E8E93] capitalize">
                    {activeRoomMode === 'game' ? 'Games' : activeRoomMode}
                  </span>
                  <ChevronRight className="w-4 h-4 text-[#C7C7CC]" />
                </span>
              </button>

              {/* Room Tag */}
              <button
                type="button"
                onClick={() => setSettingsSubSheet('tag')}
                className="w-full min-h-[54px] px-4 flex items-center justify-between gap-3 text-left hover:bg-[#FAFAFB] cursor-pointer"
              >
                <span className="text-[15px] font-medium text-[#18181B]">Room Tag</span>
                <span className="flex items-center gap-1.5 shrink-0">
                  <span className="text-[14px] text-[#8E8E93]">{roomTag}</span>
                  <ChevronRight className="w-4 h-4 text-[#C7C7CC]" />
                </span>
              </button>

              {/* Room Background (Presets Only) */}
              <button
                type="button"
                onClick={() => setSettingsSubSheet('background')}
                className="w-full min-h-[54px] px-4 flex items-center justify-between gap-3 text-left hover:bg-[#FAFAFB] cursor-pointer"
              >
                <span className="text-[15px] font-medium text-[#18181B]">Room Background</span>
                <span className="flex items-center gap-1.5 shrink-0">
                  <span className="text-[14px] text-[#8E8E93] capitalize">{currentCoverKey}</span>
                  <ChevronRight className="w-4 h-4 text-[#C7C7CC]" />
                </span>
              </button>
            </div>

            {/* Group 2: Partner Seat & Room Admins */}
            <div className="bg-white mt-2.5 divide-y divide-black/[0.06]">
              <button
                type="button"
                onClick={() => {
                  if (!canModerate) {
                    showNotice('Only Room Owner or Admins can toggle Partner Seat.');
                    return;
                  }
                  const next = !sideSeatEnabled;
                  handleToggleSideSeat(next);
                  showNotice(next ? 'Partner Seat enabled' : 'Partner Seat disabled');
                }}
                className="w-full min-h-[54px] px-4 flex items-center justify-between gap-3 text-left hover:bg-[#FAFAFB] cursor-pointer"
              >
                <span className="text-[15px] font-medium text-[#18181B]">Partner Seat</span>
                <span className="flex items-center gap-1.5 shrink-0">
                  <span className="text-[14px] text-[#8E8E93]">
                    {sideSeatEnabled ? 'Enable All' : 'Disabled'}
                  </span>
                  <ChevronRight className="w-4 h-4 text-[#C7C7CC]" />
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSettingsOpen(false);
                  setAdminsModalOpen(true);
                }}
                className="w-full min-h-[54px] px-4 flex items-center justify-between gap-3 text-left hover:bg-[#FAFAFB] cursor-pointer"
              >
                <span className="text-[15px] font-medium text-[#18181B]">Room Admins</span>
                <span className="flex items-center gap-1.5 shrink-0">
                  <span className="text-[14px] text-[#8E8E93] tabular-nums">
                    Lv.{roomLevelInfo.current.level} · {activeAdminUids.size}/{roomLevelInfo.current.maxAdmins}
                  </span>
                  <ChevronRight className="w-4 h-4 text-[#C7C7CC]" />
                </span>
              </button>
            </div>

            {/* Group 3: High Quality Mode, Ban Text Chatting, Ban Photo Chatting */}
            <div className="bg-white mt-2.5 divide-y divide-black/[0.06]">
              {[
                {
                  label: 'High Quality Mode',
                  value: highQualityMode,
                  onToggle: () => {
                    const next = !highQualityMode;
                    setHighQualityMode(next);
                    showNotice(next ? 'High Quality Mode enabled' : 'Standard audio mode enabled');
                  },
                },
                {
                  label: 'Ban Text Chatting',
                  value: chatOff,
                  onToggle: () => {
                    if (!canModerate) {
                      showNotice('Only Room Owner or Admins can change chat settings.');
                      return;
                    }
                    const next = !chatOff;
                    setChatOff(next);
                    void updateRoomDetails(room.roomId, { chatOff: next });
                    showNotice(next ? 'Text chatting banned' : 'Text chatting allowed');
                  },
                },
                {
                  label: 'Ban Photo Chatting',
                  value: banPhotoChat,
                  onToggle: () => {
                    if (!canModerate) {
                      showNotice('Only Room Owner or Admins can change chat settings.');
                      return;
                    }
                    const next = !banPhotoChat;
                    setBanPhotoChat(next);
                    void updateRoomDetails(room.roomId, { banPhotoChat: next });
                    showNotice(next ? 'Photo chatting banned' : 'Photo chatting allowed');
                  },
                },
              ].map((row) => (
                <div
                  key={row.label}
                  className="min-h-[54px] px-4 flex items-center justify-between gap-3"
                >
                  <span className="text-[15px] font-medium text-[#18181B]">{row.label}</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={row.value}
                    onClick={row.onToggle}
                    className={`relative w-12 h-7 rounded-full transition-colors cursor-pointer shrink-0 ${
                      row.value ? 'bg-[#1EC8F5]' : 'bg-[#E2E4E9]'
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 left-0.5 w-6 h-6 rounded-full bg-white shadow-sm transition-transform ${
                        row.value ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              ))}
            </div>

            {/* Group 4: Password & Manage event */}
            <div className="bg-white mt-2.5 divide-y divide-black/[0.06]">
              <div className="min-h-[54px] px-4 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => {
                    if (passwordEnabled) setSettingsSubSheet('password');
                  }}
                  className="text-left flex-1 cursor-pointer"
                >
                  <span className="text-[15px] font-medium text-[#18181B] block">Password</span>
                  {passwordEnabled && roomPassword && (
                    <span className="text-[11px] text-[#8E8E93]">Passcode: {roomPassword}</span>
                  )}
                </button>
                <button
                  type="button"
                  role="switch"
                  aria-checked={passwordEnabled}
                  onClick={() => {
                    if (!passwordEnabled) {
                      setSettingsSubSheet('password');
                    } else {
                      setPasswordEnabled(false);
                      setRoomPassword('');
                      showNotice('Room password removed');
                    }
                  }}
                  className={`relative w-12 h-7 rounded-full transition-colors cursor-pointer shrink-0 ${
                    passwordEnabled ? 'bg-[#1EC8F5]' : 'bg-[#E2E4E9]'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 left-0.5 w-6 h-6 rounded-full bg-white shadow-sm transition-transform ${
                      passwordEnabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              <div className="min-h-[54px] px-4 flex items-center justify-between gap-3">
                <span className="text-[15px] font-medium text-[#18181B]">Manage event</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={manageEvent}
                  onClick={() => {
                    if (!canModerate) {
                      showNotice('Only Room Owner or Admins can toggle Manage event.');
                      return;
                    }
                    const next = !manageEvent;
                    setManageEvent(next);
                    setEmoteOff(!next);
                    void updateRoomDetails(room.roomId, { emoteOff: !next });
                    showNotice(next ? 'Manage event enabled' : 'Manage event disabled');
                  }}
                  className={`relative w-12 h-7 rounded-full transition-colors cursor-pointer shrink-0 ${
                    manageEvent ? 'bg-[#1EC8F5]' : 'bg-[#E2E4E9]'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 left-0.5 w-6 h-6 rounded-full bg-white shadow-sm transition-transform ${
                      manageEvent ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* Host Seat Utility */}
            {isHost && (
              <div className="bg-white mt-2.5 divide-y divide-black/[0.06]">
                <button
                  type="button"
                  onClick={() => {
                    if (isHostMine) leaveSeat();
                    setSettingsOpen(false);
                    setOwnerSeatExited(true);
                    showNotice('Owner exited host seat');
                  }}
                  className="w-full min-h-[52px] px-4 text-left text-[15px] font-medium text-[#EF4444] hover:bg-[#FEF2F2] cursor-pointer"
                >
                  Owner Exit Host Seat
                </button>
              </div>
            )}
          </div>

          {/* Sub-Sheets inside Full-Screen Settings */}
          {settingsSubSheet && (
            <div
              className="fixed inset-0 z-50 bg-black/45 flex items-end sm:items-center justify-center p-0 sm:p-4"
              onClick={() => setSettingsSubSheet(null)}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-sm bg-white text-[#18181B] rounded-t-3xl sm:rounded-3xl p-5 space-y-4 shadow-2xl"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold capitalize">
                    {settingsSubSheet === 'cover'
                      ? 'Room Cover (Gallery)'
                      : settingsSubSheet === 'mode'
                        ? 'Room Mode'
                        : settingsSubSheet === 'tag'
                          ? 'Room Tag'
                          : settingsSubSheet === 'background'
                            ? 'Room Background'
                            : settingsSubSheet}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setSettingsSubSheet(null)}
                    className="w-7 h-7 rounded-full bg-black/5 flex items-center justify-center text-[#71717A] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {settingsSubSheet === 'title' && (
                  <div className="space-y-3">
                    <input
                      value={currentTitle}
                      onChange={(e) => setCurrentTitle(e.target.value)}
                      maxLength={60}
                      className="w-full h-11 px-3 rounded-xl bg-[#F4F5F7] border border-black/10 text-sm text-[#18181B] focus:outline-none focus:border-[#1EC8F5]"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        if (!canModerate) {
                          showNotice('Only Room Owner or Admins can change Room Title.');
                          setSettingsSubSheet(null);
                          return;
                        }
                        if (currentTitle.trim().length >= 2) {
                          try {
                            await updateRoomDetails(room.roomId, { title: currentTitle });
                          } catch {
                            // ignore
                          }
                        }
                        setSettingsSubSheet(null);
                        showNotice('Room title updated!');
                      }}
                      className="w-full h-11 rounded-xl bg-[#1EC8F5] text-white font-bold text-sm cursor-pointer"
                    >
                      Save Title
                    </button>
                  </div>
                )}

                {settingsSubSheet === 'cover' && (
                  <div className="space-y-3">
                    <div className="flex items-center gap-3">
                      <img
                        src={roomProfilePhoto || COVER_IMAGES[currentCoverKey] || COVER_IMAGES.lounge}
                        alt="Cover preview"
                        className="w-16 h-16 rounded-2xl object-cover border border-black/10"
                      />
                      <label className="flex-1 h-11 px-3 rounded-xl bg-[#1EC8F5] text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer">
                        <ImageIcon className="w-4 h-4" />
                        <span>Choose from Gallery</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleUploadRoomProfilePhoto}
                          className="hidden"
                        />
                      </label>
                    </div>
                    {roomProfilePhoto && (
                      <button
                        type="button"
                        onClick={() => {
                          if (!canModerate) {
                            showNotice('Only Room Owner or Admins can reset Room Cover.');
                            return;
                          }
                          saveRoomProfilePhoto(room.roomId, null);
                          setRoomProfilePhoto(null);
                          void updateRoomDetails(room.roomId, { roomCoverPhoto: '' });
                          setSettingsSubSheet(null);
                          showNotice('Cover photo reset.');
                        }}
                        className="w-full h-10 rounded-xl bg-[#FEE2E2] text-[#DC2626] text-xs font-bold cursor-pointer"
                      >
                        Reset Cover Photo
                      </button>
                    )}
                  </div>
                )}

                {settingsSubSheet === 'announcement' && (
                  <div className="space-y-3">
                    <textarea
                      value={roomAnnouncement}
                      onChange={(e) => setRoomAnnouncement(e.target.value)}
                      rows={3}
                      maxLength={180}
                      placeholder="Write a room welcome or rule announcement..."
                      className="w-full p-3 rounded-xl bg-[#F4F5F7] border border-black/10 text-sm text-[#18181B] focus:outline-none focus:border-[#1EC8F5]"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        if (!canModerate) {
                          showNotice('Only Room Owner or Admins can edit Announcement.');
                          setSettingsSubSheet(null);
                          return;
                        }
                        setSettingsSubSheet(null);
                        const trimmedAnn = roomAnnouncement.trim();
                        try {
                          await updateRoomDetails(room.roomId, { roomAnnouncement: trimmedAnn });
                          if (trimmedAnn) {
                            const saved = await postRoomMessage(
                              room.roomId,
                              user,
                              `Announcement: ${trimmedAnn}`,
                              'system',
                            );
                            appendUniqueMessage(saved);
                            broadcastChat(saved);
                          }
                          showNotice('Announcement updated for everyone!');
                        } catch {
                          showNotice('Could not update announcement right now.');
                        }
                      }}
                      className="w-full h-11 rounded-xl bg-[#1EC8F5] text-white font-bold text-sm cursor-pointer"
                    >
                      Post Announcement
                    </button>
                  </div>
                )}

                {settingsSubSheet === 'mode' && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { id: 'normal' as const, label: 'Normal Room' },
                        { id: 'auction' as const, label: 'Auction Room' },
                        { id: 'video' as const, label: 'Video (YouTube)' },
                        { id: 'game' as const, label: 'Game Room' },
                      ].map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            if (!canModerate) {
                              showNotice('Only Room Owner or Admins can change Room Mode.');
                              return;
                            }
                            handleSetRoomMode(opt.id);
                            if (opt.id !== 'video') setSettingsSubSheet(null);
                            showNotice(`Room mode: ${opt.label}`);
                          }}
                          className={`p-3 rounded-xl border text-xs font-bold flex items-center justify-between cursor-pointer ${
                            activeRoomMode === opt.id
                              ? 'border-[#1EC8F5] bg-[#1EC8F5]/10 text-[#0284C7]'
                              : 'border-black/10 bg-[#F4F5F7] text-[#3F3F46]'
                          }`}
                        >
                          <span>{opt.label}</span>
                          {activeRoomMode === opt.id && <Check className="w-4 h-4" />}
                        </button>
                      ))}
                    </div>

                    {activeRoomMode === 'video' && canModerate && (
                      <div className="flex items-center gap-2 pt-1">
                        <input
                          value={youtubeInput}
                          onChange={(e) => setYoutubeInput(e.target.value)}
                          placeholder="Paste YouTube link..."
                          className="flex-1 h-10 px-3 rounded-xl bg-[#F4F5F7] border border-black/10 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const parsed = extractYoutubeVideoIdClient(youtubeInput);
                            if (!parsed) {
                              showNotice('Enter a valid YouTube link.');
                              return;
                            }
                            handleSetYoutubeVideo(parsed);
                            setYoutubeInput('');
                            setSettingsSubSheet(null);
                            setSettingsOpen(false);
                            showNotice('YouTube video connected!');
                          }}
                          className="h-10 px-3.5 rounded-xl bg-[#F43F5E] text-white text-xs font-bold cursor-pointer"
                        >
                          Connect
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {settingsSubSheet === 'tag' && (
                  <div className="grid grid-cols-2 gap-2">
                    {(['Friends', 'Music', 'Game', 'Chats'] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => {
                          if (!canModerate) {
                            showNotice('Only Room Owner or Admins can change Room Tag.');
                            setSettingsSubSheet(null);
                            return;
                          }
                          setRoomTag(t);
                          void updateRoomDetails(room.roomId, { roomTag: t });
                          setSettingsSubSheet(null);
                          showNotice(`Room tag: ${t}`);
                        }}
                        className={`p-3 rounded-xl border text-xs font-bold flex items-center justify-between cursor-pointer ${
                          roomTag === t
                            ? 'border-[#1EC8F5] bg-[#1EC8F5]/10 text-[#0284C7]'
                            : 'border-black/10 bg-[#F4F5F7] text-[#3F3F46]'
                        }`}
                      >
                        <span>{t}</span>
                        {roomTag === t && <Check className="w-4 h-4" />}
                      </button>
                    ))}
                  </div>
                )}

                {settingsSubSheet === 'background' && (
                  <div className="grid grid-cols-2 gap-2">
                    {(['lounge', 'music', 'courtyard', 'games'] as RoomCoverKey[]).map((theme) => (
                      <button
                        key={theme}
                        type="button"
                        onClick={async () => {
                          if (!canModerate) {
                            showNotice('Only Room Owner or Admins can change Room Background.');
                            setSettingsSubSheet(null);
                            return;
                          }
                          setCurrentCoverKey(theme);
                          try {
                            await updateRoomDetails(room.roomId, { coverKey: theme });
                          } catch {
                            // ignore
                          }
                          setSettingsSubSheet(null);
                          showNotice(`Background changed to ${theme}`);
                        }}
                        className={`p-2 rounded-xl border text-left space-y-1.5 cursor-pointer ${
                          currentCoverKey === theme
                            ? 'border-[#1EC8F5] bg-[#1EC8F5]/10'
                            : 'border-black/10 bg-[#F4F5F7]'
                        }`}
                      >
                        <img
                          src={COVER_IMAGES[theme]}
                          alt={theme}
                          className="w-full h-14 rounded-lg object-cover"
                        />
                        <p className="text-xs font-bold capitalize text-[#18181B]">{theme}</p>
                      </button>
                    ))}
                  </div>
                )}

                {settingsSubSheet === 'password' && (
                  <div className="space-y-3">
                    <input
                      value={roomPassword}
                      onChange={(e) => setRoomPassword(e.target.value.slice(0, 8))}
                      placeholder="Enter 4-digit room passcode"
                      className="w-full h-11 px-3 rounded-xl bg-[#F4F5F7] border border-black/10 text-sm text-[#18181B]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!roomPassword.trim()) {
                          showNotice('Enter a room password first.');
                          return;
                        }
                        setPasswordEnabled(true);
                        setSettingsSubSheet(null);
                        showNotice('Room password saved!');
                      }}
                      className="w-full h-11 rounded-xl bg-[#1EC8F5] text-white font-bold text-sm cursor-pointer"
                    >
                      Enable Password
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* REPORT ROOM / MESSAGE MODAL */}
      {/* ------------------------------------------------------------- */}
      {reportModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => {
            setReportModalOpen(false);
            setReportMsgTarget(null);
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-[#1C1222] border border-[#F43F5E]/40 p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-[#F7F5F0] flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-[#FDA4AF]" />
                {reportMsgTarget ? 'Report Message' : 'Report Room'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setReportModalOpen(false);
                  setReportMsgTarget(null);
                }}
                className="w-7 h-7 rounded-lg bg-white/8 flex items-center justify-center text-[#A9A4B2] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            {reportMsgTarget && (
              <div className="rounded-xl bg-black/40 border border-white/10 p-2.5 text-[11px] text-[#C9C3D1]">
                <span className="font-bold text-[#FDE68A]">{reportMsgTarget.name}: </span>
                <span>{reportMsgTarget.text}</span>
              </div>
            )}
            <textarea
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              rows={3}
              maxLength={240}
              placeholder={
                reportMsgTarget
                  ? 'Describe why you are reporting this message...'
                  : 'Describe the issue with this room...'
              }
              className="w-full p-3 rounded-xl bg-black/40 border border-white/10 text-xs text-[#F7F5F0] placeholder-[#8C8299] focus:outline-none focus:border-[#F43F5E]"
            />
            <button
              type="button"
              disabled={submittingReport || !reportReason.trim()}
              onClick={async () => {
                if (!reportReason.trim()) return;
                setSubmittingReport(true);
                try {
                  await submitChatReport({
                    reporter: user,
                    source: 'room',
                    roomId: room.roomId,
                    targetUid: reportMsgTarget?.uid,
                    targetName: reportMsgTarget?.name || currentTitle,
                    messageId: reportMsgTarget?.messageId,
                    messageText:
                      reportMsgTarget?.text || `Room [${room.roomId} / ${currentTitle}]`,
                    reason: reportReason.trim(),
                  });
                  setReportReason('');
                  setReportMsgTarget(null);
                  setReportModalOpen(false);
                  showNotice('Report submitted to admin moderation team.');
                } catch {
                  showNotice('Failed to send report. Try again.');
                } finally {
                  setSubmittingReport(false);
                }
              }}
              className="w-full min-h-[42px] rounded-xl bg-[#F43F5E] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              {submittingReport ? 'Submitting...' : 'Submit Report'}
            </button>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* OWNER EXIT CONFIRMATION MODAL */}
      {/* ------------------------------------------------------------- */}
      {exitConfirmOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setExitConfirmOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-[#1C1222] border border-[#F5B731]/40 p-6 space-y-4 shadow-2xl text-center"
          >
            <div className="w-14 h-14 rounded-full bg-[#F5B731]/20 text-[#F5B731] mx-auto flex items-center justify-center">
              <Crown className="w-7 h-7" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-[#F7F5F0]">Room Owner Status</h3>
              <p className="text-xs text-[#A9A4B2] mt-1">
                Minimize to stay seated and keep talking, or Exit to leave the room completely.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                onClick={() => {
                  setExitConfirmOpen(false);
                  onMinimize?.();
                }}
                className="min-h-[42px] rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-[#F7F5F0] cursor-pointer"
              >
                Minimize Room
              </button>
              <button
                onClick={() => {
                  setExitConfirmOpen(false);
                  handleExitRoom();
                }}
                className="min-h-[42px] rounded-xl bg-[#F43F5E] text-white text-xs font-bold cursor-pointer hover:brightness-110"
              >
                Exit Room
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* SEAT TAP ACTION SHEET (Lock, Lift Up, Mute, Kick) */}
      {/* ------------------------------------------------------------- */}
      {selectedSeatIndex !== null && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-3"
          onClick={() => {
            setSelectedSeatIndex(null);
            setLiftUpPickerOpen(false);
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-[#1C1222] border border-[#F5B731]/40 p-5 space-y-4 shadow-2xl max-h-[82vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  if (selectedSeatOccupant) {
                    setProfileTarget({
                      uid: selectedSeatOccupant.userId,
                      displayName: selectedSeatOccupant.displayName,
                      photoURL: selectedSeatOccupant.photoURL,
                    });
                    setSelectedSeatIndex(null);
                  }
                }}
                className={`flex items-center gap-3 min-w-0 text-left ${
                  selectedSeatOccupant ? 'cursor-pointer hover:opacity-85' : 'cursor-default'
                }`}
              >
                <div className="w-12 h-12 rounded-full bg-[#2A1D34] overflow-hidden ring-2 ring-[#F5B731]/60 flex items-center justify-center shrink-0">
                  {selectedSeatOccupant ? (
                    selectedSeatOccupant.photoURL ? (
                      <img
                        src={selectedSeatOccupant.photoURL}
                        alt={selectedSeatOccupant.displayName}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="font-bold text-[#F7F5F0] text-base">
                        {selectedSeatOccupant.displayName.charAt(0).toUpperCase()}
                      </span>
                    )
                  ) : selectedSeatLocked ? (
                    <Lock className="w-5 h-5 text-[#FDA4AF]" />
                  ) : (
                    <Plus className="w-5 h-5 text-[#FFE6A3]" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className={`font-display text-sm font-bold truncate ${
                      selectedSeatOccupant ? getVipNameClass(getUserVipLevel(selectedSeatOccupant.userId), 'room') : 'text-white'
                    }`}>
                      {selectedSeatOccupant
                        ? selectedSeatOccupant.displayName
                        : selectedSeatLocked
                          ? 'Locked Seat'
                          : 'Empty Seat'}
                    </p>
                    {selectedSeatOccupant && activeAdminUids.has(selectedSeatOccupant.userId) && (
                      <span className="px-1.5 py-0.5 rounded bg-[#1D4ED8]/30 border border-[#60A5FA]/40 text-[9px] font-bold text-[#93C5FD]">
                        Admin
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-[#A9A4B2]">
                    {selectedSeatIndex === 10 ? 'Owner Side Seat' : `Seat ${selectedSeatIndex}`}
                    {selectedSeatOccupant ? ' · Tap for Profile' : ''}
                  </p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedSeatIndex(null);
                  setLiftUpPickerOpen(false);
                }}
                className="w-8 h-8 rounded-lg bg-white/8 flex items-center justify-center text-[#A9A4B2] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {liftUpPickerOpen ? (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-[#FFE6A3]">
                    Lift Member to {selectedSeatIndex === 10 ? 'Owner Side Seat' : `Seat ${selectedSeatIndex}`}
                  </p>
                  <button
                    type="button"
                    onClick={() => setLiftUpPickerOpen(false)}
                    className="text-[11px] text-[#A9A4B2] hover:text-white cursor-pointer"
                  >
                    Back
                  </button>
                </div>

                {(() => {
                  const candidates = Array.from(
                    new Map(
                      roomState.participants
                        .filter(
                          (p) =>
                            p.userId !== room.hostUid &&
                            p.userId !== selectedSeatOccupant?.userId,
                        )
                        .map((p) => [p.userId, p]),
                    ).values(),
                  );
                  if (candidates.length === 0) {
                    return (
                      <p className="rounded-xl bg-white/5 border border-white/10 p-3 text-center text-xs text-[#A9A4B2]">
                        No other members in the room right now to lift up.
                      </p>
                    );
                  }
                  return (
                    <div className="space-y-1.5 max-h-56 overflow-y-auto">
                      {candidates.map((member) => (
                        <div
                          key={member.userId}
                          className="rounded-xl bg-white/5 border border-white/10 px-3 py-2 flex items-center justify-between gap-2"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-8 h-8 rounded-full bg-[#2A1D34] overflow-hidden flex items-center justify-center text-xs font-bold text-[#F7F5F0] shrink-0">
                              {member.photoURL ? (
                                <img
                                  src={member.photoURL}
                                  alt={member.displayName}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                member.displayName.charAt(0).toUpperCase()
                              )}
                            </div>
                            <span className="text-xs font-semibold text-[#F7F5F0] truncate">
                              {member.displayName}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              moderateLiftUser(member.userId, selectedSeatIndex);
                              setLiftUpPickerOpen(false);
                              setSelectedSeatIndex(null);
                            }}
                            className="px-3 py-1.5 rounded-lg bg-[#22C55E] text-[#052E16] text-[11px] font-bold cursor-pointer shrink-0"
                          >
                            Lift Up
                          </button>
                        </div>
                      ))}
                    </div>
                  );
                })()}
              </div>
            ) : (
              <>
                {/* 4 Primary Seat Actions: Seat Lock, Lift Up, Mute, Kick */}
                <div className="grid grid-cols-2 gap-2 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => {
                      toggleSeatLock(selectedSeatIndex);
                      setSelectedSeatIndex(null);
                    }}
                    className={`min-h-[44px] px-3 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer ${
                      selectedSeatLocked
                        ? 'bg-[#22C55E]/20 border border-[#22C55E]/40 text-[#86EFAC]'
                        : 'bg-white/10 hover:bg-white/15 text-[#FFE6A3]'
                    }`}
                  >
                    {selectedSeatLocked ? (
                      <>
                        <Unlock className="w-4 h-4" />
                        Unlock Seat
                      </>
                    ) : (
                      <>
                        <Lock className="w-4 h-4" />
                        Lock Seat
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setLiftUpPickerOpen(true)}
                    className="min-h-[44px] px-3 rounded-xl bg-[#2563EB]/25 hover:bg-[#2563EB]/35 border border-[#60A5FA]/40 text-[#BFDBFE] flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <ArrowUpCircle className="w-4 h-4" />
                    Lift Up
                  </button>

                  {!isHost && !selectedSeatOccupant && !selectedSeatLocked && (
                    <button
                      type="button"
                      onClick={() => {
                        claimSeat(selectedSeatIndex);
                        setSelectedSeatIndex(null);
                      }}
                      className="min-h-[44px] px-3 rounded-xl bg-[#22C55E]/22 hover:bg-[#22C55E]/32 border border-[#22C55E]/45 text-[#86EFAC] flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Mic className="w-4 h-4" />
                      Sit Here
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      if (!selectedSeatOccupant) {
                        showNotice('No member on this seat to kick.');
                        return;
                      }
                      moderateKickUser(selectedSeatOccupant.userId);
                      setSelectedSeatIndex(null);
                    }}
                    className={`min-h-[44px] px-3 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer ${
                      selectedSeatOccupant
                        ? 'bg-[#F43F5E]/20 hover:bg-[#F43F5E]/30 border border-[#F43F5E]/40 text-[#FDA4AF]'
                        : 'bg-white/5 text-[#6F6A7A]'
                    }`}
                  >
                    <UserX className="w-4 h-4" />
                    Kick
                  </button>
                </div>

                {/* Extra Controls When Seat Has a Member */}
                {selectedSeatOccupant && (
                  <div className="space-y-2 pt-1 border-t border-white/10">
                    {canModerateTarget(selectedSeatOccupant.userId) && (
                      <button
                        type="button"
                        onClick={() => {
                          moderateMuteUser(selectedSeatOccupant.userId, !selectedSeatOccupant.muted);
                          setSelectedSeatIndex(null);
                        }}
                        className={`w-full min-h-[42px] px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer ${
                          selectedSeatOccupant.muted
                            ? 'bg-[#22C55E]/20 hover:bg-[#22C55E]/30 border border-[#22C55E]/40 text-[#86EFAC]'
                            : 'bg-[#F43F5E]/18 hover:bg-[#F43F5E]/28 border border-[#F43F5E]/35 text-[#FDA4AF]'
                        }`}
                      >
                        {selectedSeatOccupant.muted ? (
                          <>
                            <Mic className="w-4 h-4" />
                            Unmute Mic
                          </>
                        ) : (
                          <>
                            <MicOff className="w-4 h-4" />
                            Mute Mic
                          </>
                        )}
                      </button>
                    )}

                    <div className="grid grid-cols-2 gap-2 text-xs font-semibold">
                      <button
                        type="button"
                        onClick={() => {
                          moderateRemoveSeat(selectedSeatOccupant.userId);
                          setSelectedSeatIndex(null);
                        }}
                        className="min-h-[42px] px-3 rounded-xl bg-[#F5B731]/18 hover:bg-[#F5B731]/28 border border-[#F5B731]/35 text-[#FFE6A3] flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <UserMinus className="w-4 h-4" />
                        Remove Seat
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          const targetUid = selectedSeatOccupant.userId;
                          setSelectedSeatIndex(null);
                          setRecipientUid(targetUid);
                          setGiftDrawerOpen(true);
                        }}
                        className="min-h-[42px] px-3 rounded-xl bg-gradient-to-r from-[#EC4899] to-[#BE185D] text-white flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Gift className="w-4 h-4" />
                        Send Gift
                      </button>
                    </div>

                    {isHost &&
                      (() => {
                        const seatIsAdmin = activeAdminUids.has(selectedSeatOccupant.userId);
                        const seatIsMember = memberUidSet.has(selectedSeatOccupant.userId);
                        if (!seatIsAdmin && !seatIsMember) {
                          return (
                            <button
                              type="button"
                              onClick={() =>
                                showNotice(
                                  'Only Room Members can be made Admin! Ask them to tap the yellow Join button first.',
                                )
                              }
                              className="w-full min-h-[42px] rounded-xl font-bold text-xs flex items-center justify-center gap-2 cursor-pointer bg-white/8 border border-white/15 text-[#CBD5E1]"
                            >
                              <ShieldAlert className="w-4 h-4 text-[#FBBF24]" />
                              Join Room Required for Admin
                            </button>
                          );
                        }
                        return (
                          <button
                            type="button"
                            disabled={savingAdminUid === selectedSeatOccupant.userId}
                            onClick={async () => {
                              await handleToggleRoomAdmin({
                                uid: selectedSeatOccupant.userId,
                                displayName: selectedSeatOccupant.displayName,
                                photoURL: selectedSeatOccupant.photoURL,
                              });
                              setSelectedSeatIndex(null);
                            }}
                            className={`w-full min-h-[42px] rounded-xl font-bold text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 ${
                              seatIsAdmin
                                ? 'bg-white/10 border border-white/15 text-[#FDA4AF]'
                                : 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white'
                            }`}
                          >
                            <ShieldCheck className="w-4 h-4" />
                            {seatIsAdmin
                              ? 'Remove Room Admin'
                              : `Make Room Admin (${activeAdminUids.size}/${roomLevelInfo.current.maxAdmins})`}
                          </button>
                        );
                      })()}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* ROOM LEVEL (1-10) & ROOM ADMINS MODAL */}
      {/* ------------------------------------------------------------- */}
      {adminsModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setAdminsModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-[#1C1222] border border-[#F5B731]/40 p-5 space-y-4 shadow-2xl max-h-[86vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-[#F7F5F0] flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#60A5FA]" />
                Room Level &amp; Admins
              </h3>
              <button
                type="button"
                onClick={() => setAdminsModalOpen(false)}
                className="w-7 h-7 rounded-lg bg-white/8 flex items-center justify-center text-[#A9A4B2] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Room Level Progress Card */}
            <div className="rounded-2xl bg-gradient-to-br from-[#271B30] to-[#17101F] border border-[#F5B731]/30 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="inline-block px-2 py-0.5 rounded-md bg-[#22C55E]/20 text-[#86EFAC] text-[11px] font-bold">
                    Lv.{roomLevelInfo.current.level} · {roomLevelInfo.current.name}
                  </span>
                  <p className="text-[11px] text-[#C9C3D1] mt-1 tabular-nums">
                    Room Charm: <strong className="text-[#FFE6A3]">{roomCharmLocal.toLocaleString()}</strong>
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] text-[#A9A4B2] uppercase tracking-wider">Admin Slots</p>
                  <p className="font-display text-lg font-bold text-[#60A5FA] tabular-nums">
                    {activeAdminUids.size} / {roomLevelInfo.current.maxAdmins}
                  </p>
                </div>
              </div>

              <div className="h-2 rounded-full bg-black/50 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#22C55E] via-[#F5B731] to-[#EC4899] transition-all duration-300"
                  style={{ width: `${roomLevelInfo.progressPct}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-[10px] text-[#A9A4B2] tabular-nums">
                {roomLevelInfo.next ? (
                  <>
                    <span>
                      Next Lv.{roomLevelInfo.next.level} unlocks {roomLevelInfo.next.maxAdmins} Admins
                    </span>
                    <span>
                      {Math.max(0, roomLevelInfo.next.minCharm - roomCharmLocal).toLocaleString()} Charm left
                    </span>
                  </>
                ) : (
                  <span className="text-[#F5B731] font-semibold">
                    Max Room Level 10 reached (20 Admins unlocked!)
                  </span>
                )}
              </div>

              {/* Quick 1-10 Level Unlock Strip with Tiered Shield Icons */}
              <div className="grid grid-cols-5 gap-1.5 pt-1">
                {ROOM_LEVEL_TIERS.map((tier) => {
                  const unlocked = roomLevelInfo.current.level >= tier.level;
                  return (
                    <div
                      key={tier.level}
                      className={`px-1 py-1.5 rounded-xl flex flex-col items-center gap-0.5 border text-[9px] tabular-nums ${
                        unlocked
                          ? 'bg-[#22C55E]/15 border-[#22C55E]/40 text-[#86EFAC]'
                          : 'bg-black/30 border-white/8 text-[#9CA3AF]'
                      }`}
                    >
                      <RoomLevelBadge level={tier.level} size="xs" />
                      <p className="font-bold">Lv.{tier.level}</p>
                      <p className="text-[8px] opacity-85">{tier.maxAdmins} Adm</p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Assigned Room Admins List */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-[#FFE6A3]">
                  Assigned Room Admins ({roomAdmins.length}/{roomLevelInfo.current.maxAdmins})
                </p>
                {!isHost && (
                  <span className="text-[10px] text-[#A9A4B2]">Assigned by Room Owner</span>
                )}
              </div>

              {roomAdmins.length === 0 ? (
                <div className="rounded-xl bg-white/5 border border-white/8 p-3 text-center text-[11px] text-[#A9A4B2]">
                  {isHost
                    ? 'No Room Admins yet. Only Joined Room Members below can be made Admin.'
                    : 'No Room Admins assigned in this room yet.'}
                </div>
              ) : (
                <div className="space-y-1.5">
                  {roomAdmins.map((adm) => (
                    <div
                      key={adm.uid}
                      className="rounded-xl bg-white/5 border border-[#60A5FA]/25 px-3 py-2 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-full bg-[#1D4ED8]/30 border border-[#60A5FA]/50 flex items-center justify-center text-xs font-bold text-[#BFDBFE] overflow-hidden shrink-0">
                          {adm.photoURL ? (
                            <img
                              src={adm.photoURL}
                              alt={adm.displayName}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            adm.displayName.charAt(0).toUpperCase()
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#F7F5F0] truncate">
                            {adm.displayName}
                          </p>
                          <p className="text-[10px] text-[#93C5FD]">
                            Powers: Mute · Remove Seat · Kick
                          </p>
                        </div>
                      </div>

                      {isHost && (
                        <button
                          type="button"
                          disabled={savingAdminUid === adm.uid}
                          onClick={() =>
                            handleToggleRoomAdmin({
                              uid: adm.uid,
                              displayName: adm.displayName,
                              photoURL: adm.photoURL,
                            })
                          }
                          className="px-2.5 py-1.5 rounded-lg bg-[#F43F5E]/20 border border-[#F43F5E]/35 text-[10px] font-bold text-[#FDA4AF] cursor-pointer shrink-0 disabled:opacity-50"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Joined Room Members (Only Joined Members Can Be Made Admin) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-[#FDE047]">
                  Joined Room Members ({roomMembers.filter((m) => m.uid !== room.hostUid).length})
                </p>
                <span className="text-[10px] text-[#A9A4B2]">Eligible for Admin</span>
              </div>
              {(() => {
                const onlineMap = new Map(
                  roomState.participants.map((p) => [p.userId, p]),
                );
                const joinedList = roomMembers
                  .filter((m) => m.uid !== room.hostUid)
                  .map((m) => {
                    const livePart = onlineMap.get(m.uid);
                    const prof = profileMap.get(m.uid);
                    return {
                      uid: m.uid,
                      displayName: prof?.displayName || livePart?.displayName || m.displayName,
                      photoURL: prof?.photoURL || livePart?.photoURL || m.photoURL,
                      isOnline: Boolean(livePart),
                    };
                  });
                const visitorsList = Array.from(
                  new Map(
                    roomState.participants
                      .filter((p) => p.userId !== room.hostUid && !memberUidSet.has(p.userId))
                      .map((p) => [p.userId, p]),
                  ).values(),
                );

                return (
                  <div className="space-y-3">
                    {joinedList.length === 0 ? (
                      <div className="rounded-xl bg-white/5 border border-white/8 p-3 text-center text-[11px] text-[#A9A4B2]">
                        Users who tap the yellow Join button in the room header appear here and can be made Admin.
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        {joinedList.map((member) => {
                          const memberIsAdmin = activeAdminUids.has(member.uid);
                          const memberSeat = roomState.seats.find((s) => s.userId === member.uid);
                          const canModMember = canModerateTarget(member.uid);

                          return (
                            <div
                              key={member.uid}
                              className="rounded-xl bg-white/5 border border-[#F5B731]/20 px-3 py-2 flex items-center justify-between gap-2"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div className="w-8 h-8 rounded-full bg-[#2A1D34] flex items-center justify-center text-xs font-bold text-[#F7F5F0] overflow-hidden shrink-0">
                                  {member.photoURL ? (
                                    <img
                                      src={member.photoURL}
                                      alt={member.displayName}
                                      referrerPolicy="no-referrer"
                                      className="w-full h-full object-cover"
                                    />
                                  ) : (
                                    member.displayName.charAt(0).toUpperCase()
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <p className="text-xs font-semibold text-[#F7F5F0] truncate">
                                    {member.displayName}
                                  </p>
                                  <p className="text-[10px] text-[#A9A4B2]">
                                    {memberIsAdmin
                                      ? 'Room Admin'
                                      : memberSeat
                                        ? `Member · Seat ${memberSeat.seatIndex}`
                                        : member.isOnline
                                          ? 'Member · Online'
                                          : 'Room Member'}
                                  </p>
                                </div>
                              </div>

                              <div className="flex items-center gap-1 shrink-0">
                                {isHost && (
                                  <button
                                    type="button"
                                    disabled={savingAdminUid === member.uid}
                                    onClick={() =>
                                      handleToggleRoomAdmin({
                                        uid: member.uid,
                                        displayName: member.displayName,
                                        photoURL: member.photoURL,
                                      })
                                    }
                                    title={memberIsAdmin ? 'Remove Admin' : 'Make Room Admin'}
                                    className={`px-2 py-1.5 rounded-lg text-[10px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50 ${
                                      memberIsAdmin
                                        ? 'bg-white/10 text-[#FDA4AF]'
                                        : 'bg-[#2563EB] text-white'
                                    }`}
                                  >
                                    <UserPlus className="w-3 h-3" />
                                    {memberIsAdmin ? 'Unadmin' : 'Admin'}
                                  </button>
                                )}

                                {canModMember && memberSeat && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      moderateMuteUser(member.uid, !memberSeat.muted);
                                    }}
                                    title={memberSeat.muted ? 'Unmute Mic' : 'Mute Mic'}
                                    className={`w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer ${
                                      memberSeat.muted
                                        ? 'bg-[#22C55E]/20 hover:bg-[#22C55E]/30 text-[#86EFAC]'
                                        : 'bg-[#F43F5E]/20 hover:bg-[#F43F5E]/30 text-[#FDA4AF]'
                                    }`}
                                  >
                                    {memberSeat.muted ? (
                                      <Mic className="w-3.5 h-3.5" />
                                    ) : (
                                      <MicOff className="w-3.5 h-3.5" />
                                    )}
                                  </button>
                                )}

                                {canModMember && memberSeat && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      moderateRemoveSeat(member.uid);
                                    }}
                                    title="Remove from Seat"
                                    className="w-7 h-7 rounded-lg bg-[#F5B731]/20 hover:bg-[#F5B731]/30 flex items-center justify-center text-[#FFE6A3] cursor-pointer"
                                  >
                                    <UserMinus className="w-3.5 h-3.5" />
                                  </button>
                                )}

                                {canModMember && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      moderateKickUser(member.uid);
                                    }}
                                    title="Kick from Room"
                                    className="w-7 h-7 rounded-lg bg-[#F43F5E]/20 hover:bg-[#F43F5E]/30 flex items-center justify-center text-[#FDA4AF] cursor-pointer"
                                  >
                                    <UserX className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {visitorsList.length > 0 && (
                      <div className="space-y-1.5 pt-1">
                        <p className="text-[11px] font-bold text-[#9CA3AF]">
                          Visitors in Room (Join required for Admin)
                        </p>
                        {visitorsList.map((visitor) => {
                          const visitorSeat = roomState.seats.find((s) => s.userId === visitor.userId);
                          const canModVisitor = canModerateTarget(visitor.userId);
                          return (
                            <div
                              key={visitor.userId}
                              className="rounded-xl bg-white/[0.03] border border-white/8 px-3 py-2 flex items-center justify-between gap-2"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div className="w-8 h-8 rounded-full bg-[#2A1D34] flex items-center justify-center text-xs font-bold text-[#F7F5F0] overflow-hidden shrink-0">
                                  {visitor.photoURL ? (
                                    <img
                                      src={visitor.photoURL}
                                      alt={visitor.displayName}
                                      referrerPolicy="no-referrer"
                                      className="w-full h-full object-cover"
                                    />
                                  ) : (
                                    visitor.displayName.charAt(0).toUpperCase()
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <p className="text-xs font-semibold text-[#F7F5F0] truncate">
                                    {visitor.displayName}
                                  </p>
                                  <p className="text-[10px] text-[#9CA3AF]">
                                    Visitor · Not joined yet
                                  </p>
                                </div>
                              </div>

                              <div className="flex items-center gap-1 shrink-0">
                                <span className="px-2 py-1 rounded-lg bg-white/5 text-[9px] font-semibold text-[#9CA3AF]">
                                  Not Member
                                </span>
                                {canModVisitor && visitorSeat && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      moderateMuteUser(visitor.userId, !visitorSeat.muted);
                                    }}
                                    title={visitorSeat.muted ? 'Unmute Mic' : 'Mute Mic'}
                                    className={`w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer ${
                                      visitorSeat.muted
                                        ? 'bg-[#22C55E]/20 hover:bg-[#22C55E]/30 text-[#86EFAC]'
                                        : 'bg-[#F43F5E]/20 hover:bg-[#F43F5E]/30 text-[#FDA4AF]'
                                    }`}
                                  >
                                    {visitorSeat.muted ? (
                                      <Mic className="w-3.5 h-3.5" />
                                    ) : (
                                      <MicOff className="w-3.5 h-3.5" />
                                    )}
                                  </button>
                                )}
                                {canModVisitor && visitorSeat && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      moderateRemoveSeat(visitor.userId);
                                    }}
                                    title="Remove from Seat"
                                    className="w-7 h-7 rounded-lg bg-[#F5B731]/20 hover:bg-[#F5B731]/30 flex items-center justify-center text-[#FFE6A3] cursor-pointer"
                                  >
                                    <UserMinus className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                {canModVisitor && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      moderateKickUser(visitor.userId);
                                    }}
                                    title="Kick from Room"
                                    className="w-7 h-7 rounded-lg bg-[#F43F5E]/20 hover:bg-[#F43F5E]/30 flex items-center justify-center text-[#FDA4AF] cursor-pointer"
                                  >
                                    <UserX className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* GIFT TRAY BOTTOM SHEET (Screenshot 2 Exact Luxury 4-Column Design) */}
      {giftDrawerOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-[2px] flex items-end justify-center p-0"
          onClick={() => {
            setQtyMenuOpen(false);
            setGiftDrawerOpen(false);
          }}
        >
          <div
            className="w-full max-w-lg bg-[#1A1525]/98 rounded-t-[26px] border-t border-white/10 shadow-[0_-16px_50px_rgba(0,0,0,0.75)] flex flex-col max-h-[82vh]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Top Recipient Header Row */}
            <div className="flex items-center justify-between gap-2 px-4 pt-3.5 pb-2.5 shrink-0">
              <div className="relative flex items-center gap-2.5 min-w-0">
                <div className="relative w-10 h-10 shrink-0">
                  {selectedRecipientAvatar ? (
                    <img
                      src={selectedRecipientAvatar}
                      alt={selectedRecipientName}
                      className="w-10 h-10 rounded-full object-cover ring-2 ring-[#F472B6]/80"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#F472B6] to-[#7C3AED] ring-2 ring-[#F472B6]/80 flex items-center justify-center text-white font-bold text-sm">
                      {selectedRecipientName.slice(0, 1).toUpperCase()}
                    </div>
                  )}
                  <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#F472B6] ring-2 ring-[#1A1525] flex items-center justify-center">
                    <Star className="w-2.5 h-2.5 text-white fill-white" />
                  </span>
                </div>
                <div className="flex items-center gap-1 min-w-0">
                  <span className="text-[13px] text-[#C8C3D4]">To</span>
                  <select
                    value={recipientUid}
                    onChange={(e) => setRecipientUid(e.target.value)}
                    className="bg-transparent text-[14px] font-bold text-white focus:outline-none cursor-pointer truncate max-w-[190px]"
                  >
                    {recipientOptions.map((opt) => (
                      <option key={opt.uid} value={opt.uid} className="bg-[#1A1525] text-white">
                        {opt.uid === user.uid ? user.displayName : opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowTagBar((p) => !p)}
                  title="Attach Relationship Tag"
                  className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                    showTagBar || selectedGiftTag
                      ? 'bg-[#38BDF8]/25 text-[#7DD3FC]'
                      : 'bg-white/10 hover:bg-white/18 text-[#CBD5E1]'
                  }`}
                >
                  <Megaphone className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setQtyMenuOpen(false);
                    setGiftDrawerOpen(false);
                  }}
                  aria-label="Close Gift Drawer"
                  className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/18 flex items-center justify-center text-[#CBD5E1] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Optional Relationship Tag Strip (Toggle via Megaphone icon) */}
            {(showTagBar || selectedGiftTag) && (
              <div className="px-4 pb-2 shrink-0">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  <button
                    type="button"
                    onClick={() => setSelectedGiftTag(null)}
                    className={`px-2.5 py-1 rounded-full text-[10px] font-semibold whitespace-nowrap cursor-pointer border ${
                      selectedGiftTag === null
                        ? 'bg-white/20 border-white/50 text-white'
                        : 'bg-white/5 border-white/10 text-[#A9A4B2]'
                    }`}
                  >
                    No Tag
                  </button>
                  {RELATIONSHIP_TAGS.map((tag) => {
                    const active = selectedGiftTag === tag.id;
                    return (
                      <button
                        key={tag.id}
                        type="button"
                        onClick={() => setSelectedGiftTag(tag.id)}
                        className="px-2.5 py-1 rounded-full text-[10px] font-bold flex items-center gap-1 whitespace-nowrap cursor-pointer border"
                        style={
                          active
                            ? {
                                background: `linear-gradient(90deg, ${tag.accentFrom}, ${tag.accentTo})`,
                                borderColor: 'rgba(255,255,255,0.65)',
                                color: '#FFFFFF',
                              }
                            : {
                                backgroundColor: 'rgba(255,255,255,0.06)',
                                borderColor: 'rgba(255,255,255,0.12)',
                                color: '#D6D0DF',
                              }
                        }
                      >
                        <RelationshipTagIcon tagId={tag.id} className="w-3 h-3" />
                        <span>{tag.label}</span>
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => {
                      setGiftDrawerOpen(false);
                      setBffModalOpen(true);
                    }}
                    className="px-2.5 py-1 rounded-full bg-[#F472B6]/20 border border-[#F472B6]/40 text-[#FBCFE8] text-[10px] font-bold whitespace-nowrap cursor-pointer flex items-center gap-1"
                  >
                    <Heart className="w-3 h-3" />
                    BFF
                  </button>
                </div>
              </div>
            )}

            {/* Tabs Row (Exact Screenshot 2: Package | Gift | Special | VIP) */}
            <div className="flex items-center gap-6 px-5 border-b border-white/6 shrink-0">
              {(
                [
                  { id: 'package', label: 'Package' },
                  { id: 'gift', label: 'Gift' },
                  { id: 'special', label: 'Special' },
                  { id: 'vip', label: 'VIP' },
                ] as Array<{ id: GiftTab; label: string }>
              ).map((tab) => {
                const active = giftTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setGiftTab(tab.id);
                      const firstForTab =
                        tab.id === 'package'
                          ? null
                          : GIFTS.find((g) => (g.categoryTab || 'gift') === tab.id);
                      if (firstForTab) setSelectedGift(firstForTab);
                    }}
                    className={`relative pb-2.5 pt-1 text-[14px] font-semibold transition-colors cursor-pointer flex items-center gap-1 ${
                      active ? 'text-white' : 'text-[#9F9BB0] hover:text-white/85'
                    }`}
                  >
                    <span>{tab.label}</span>
                    {tab.id === 'package' && totalPackageGiftCount > 0 && (
                      <span className="px-1.5 py-0.2 rounded-full bg-[#F472B6] text-white text-[9px] font-black">
                        {totalPackageGiftCount}
                      </span>
                    )}
                    {active && (
                      <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-5 h-[2.5px] rounded-full bg-white" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Sub-info Line: Charm +X , Gain up to Y Gold Coins */}
            <div className="px-5 py-2.5 shrink-0 flex items-center justify-between gap-2">
              {giftTab === 'package' ? (
                <p className="text-[12px] text-[#B8B4C6]">
                  {activePackageGift
                    ? `Free Package Gift · Charm +${(activePackageGift.charmValue * Math.min(quantity, activePackageGift.count)).toLocaleString()}`
                    : 'Spin Family Gacha to collect free Package gifts'}
                </p>
              ) : (
                <p className="text-[12px] text-[#C8C3D4] tabular-nums">
                  Charm +{totalGiftCharm.toLocaleString()} , Gain up to{' '}
                  <strong className="text-[#F5B731] font-bold">
                    {(totalGiftCost > 100 ? totalGiftCost * 2 : totalGiftCost).toLocaleString()} Gold Coins
                  </strong>
                </p>
              )}
            </div>

            {/* 4-Column Frameless Gift Grid */}
            <div className="px-3.5 pb-4 overflow-y-auto flex-1 min-h-[260px]">
              {giftTab === 'package' ? (
                availablePackageGifts.length === 0 ? (
                  <div className="rounded-2xl bg-white/5 border border-white/10 p-8 text-center space-y-2 mt-4">
                    <p className="text-3xl">🎁</p>
                    <p className="text-sm font-bold text-white">Gift Package is Empty</p>
                    <p className="text-[12px] text-[#A9A4B2]">
                      Spin Family Gacha to win gifts into your Package and send them here for free!
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-4 gap-x-2 gap-y-4">
                    {availablePackageGifts.map((pkg) => {
                      const selected = activePackageGift?.id === pkg.id;
                      return (
                        <button
                          key={pkg.id}
                          type="button"
                          onClick={() => setSelectedPackageItemId(pkg.id)}
                          className={`relative flex flex-col items-center gap-1 rounded-2xl py-2 px-1 transition-all cursor-pointer ${
                            selected ? 'bg-white/10 ring-1 ring-[#F472B6]/80' : 'hover:bg-white/5'
                          }`}
                        >
                          <span className="absolute top-1 right-1 px-1.5 py-0.2 rounded-full bg-[#F5B731] text-[#140E07] text-[9px] font-black">
                            ×{pkg.count}
                          </span>
                          <span className="text-4xl leading-none py-2">{pkg.emoji}</span>
                          <span className="text-[11px] font-medium text-white truncate w-full text-center">
                            {pkg.name}
                          </span>
                          <span className="text-[10px] font-bold text-[#34D399]">Free</span>
                        </button>
                      );
                    })}
                  </div>
                )
              ) : (
                <div className="grid grid-cols-4 gap-x-1.5 gap-y-4">
                  {GIFTS.filter((g) => (g.categoryTab || 'gift') === giftTab).map((gift) => {
                    const selected = selectedGift.id === gift.id;
                    const badgeStyle =
                      gift.badge === 'RIDE'
                        ? 'bg-[#0EA5E9] text-white'
                        : gift.badge === 'LUX'
                          ? 'bg-[#F97316] text-white'
                          : gift.badge === 'Goddess'
                            ? 'bg-gradient-to-r from-[#FB7185] to-[#F97316] text-white'
                            : gift.badge === 'VIP'
                              ? 'bg-gradient-to-r from-[#C084FC] to-[#F59E0B] text-white'
                              : '';
                    return (
                      <button
                        key={gift.id}
                        type="button"
                        onClick={() => setSelectedGift(gift)}
                        className={`relative flex flex-col items-center rounded-2xl pt-2 pb-1.5 px-1 transition-all cursor-pointer ${
                          selected
                            ? 'scale-105'
                            : 'hover:scale-[1.03]'
                        }`}
                        style={
                          selected
                            ? {
                                background: `radial-gradient(circle at 50% 42%, ${gift.accentHex}38 0%, rgba(255,255,255,0.06) 62%, transparent 100%)`,
                              }
                            : undefined
                        }
                      >
                        {gift.badge && (
                          <span
                            className={`absolute top-0.5 right-1 z-10 px-1.5 py-[1px] rounded-full text-[8.5px] font-extrabold tracking-wide leading-tight shadow ${badgeStyle}`}
                          >
                            {gift.badge}
                          </span>
                        )}
                        <div className="mb-1">
                          <GiftIcon giftId={gift.id} size="lg" frameless />
                        </div>
                        <span className="text-[11px] font-medium text-[#F3F4F6] truncate w-full text-center leading-tight">
                          {gift.name}
                        </span>
                        <span className="mt-0.5 text-[11px] font-semibold text-[#F5C542] flex items-center gap-0.5 tabular-nums">
                          <LioCoinIcon size="xs" />
                          <span>{gift.coinCost.toLocaleString()}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {giftError && (
              <p className="px-4 pb-1 text-[11px] text-[#FDA4AF] text-center shrink-0">{giftError}</p>
            )}

            {/* Bottom Action Bar: Left Balance Pill + Right [qty ▾ | Send] Pill */}
            <div className="px-4 py-3 border-t border-white/6 bg-[#171222] flex items-center justify-between gap-3 shrink-0">
              {/* Balance Pill */}
              <div className="h-10 pl-2 pr-2 rounded-full bg-[#2A2336] border border-white/6 flex items-center gap-2 min-w-0">
                <LioCoinIcon size="md" />
                <span className="text-[13px] font-bold text-[#F5C542] tabular-nums truncate">
                  {user.coins.toLocaleString()}
                </span>
                <button
                  type="button"
                  onClick={onOpenTopUp}
                  aria-label="Top up coins"
                  className="w-6 h-6 rounded-full hover:bg-white/10 flex items-center justify-center text-[#F5C542] cursor-pointer shrink-0"
                >
                  <Plus className="w-4 h-4" strokeWidth={2.8} />
                </button>
              </div>

              {/* Quantity Dropdown + Pink Send Button Pill */}
              <div className="relative h-10 rounded-full bg-[#2A2336] border border-white/8 p-0.5 flex items-center shrink-0">
                {qtyMenuOpen && (
                  <div className="absolute bottom-12 left-0 w-16 rounded-2xl bg-[#272033] border border-white/12 shadow-2xl py-1 flex flex-col z-20">
                    {QUANTITIES.map((qty) => (
                      <button
                        key={qty}
                        type="button"
                        onClick={() => {
                          setQuantity(qty);
                          setQtyMenuOpen(false);
                        }}
                        className={`px-3 py-1.5 text-xs font-bold cursor-pointer hover:bg-white/10 ${
                          quantity === qty ? 'text-[#F472B6]' : 'text-white'
                        }`}
                      >
                        ×{qty}
                      </button>
                    ))}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setQtyMenuOpen((p) => !p)}
                  className="h-full pl-3.5 pr-2 text-[13px] font-bold text-white flex items-center gap-1 cursor-pointer tabular-nums"
                >
                  <span>{quantity}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-[#CBD5E1]" />
                </button>
                <button
                  type="button"
                  onClick={handleGiftSubmit}
                  disabled={sendingGift || (giftTab === 'package' && !activePackageGift)}
                  className="h-full px-5 rounded-full bg-gradient-to-r from-[#F472B6] to-[#EC4899] hover:brightness-110 text-white text-[13px] font-bold cursor-pointer disabled:opacity-50 shadow-[0_2px_14px_rgba(236,72,153,0.45)]"
                >
                  {sendingGift ? 'Sending...' : 'Send'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* ROOM BADGE JOIN MODAL */}
      {/* ------------------------------------------------------------- */}
      {badgeModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setBadgeModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-[#1C1222] border border-[#F5B731]/45 p-5 space-y-4 shadow-2xl text-center"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-[#F7F5F0] flex items-center gap-2">
                <Award className="w-4 h-4 text-[#F5B731]" />
                Room Badge
              </h3>
              <button
                type="button"
                onClick={() => setBadgeModalOpen(false)}
                className="w-7 h-7 rounded-lg bg-white/8 flex items-center justify-center text-[#A9A4B2] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="w-16 h-16 rounded-2xl overflow-hidden mx-auto ring-2 ring-[#F5B731]/60 bg-black/40">
              <img
                src={roomProfilePhoto || COVER_IMAGES[currentCoverKey] || COVER_IMAGES.lounge}
                alt={currentTitle}
                className="w-full h-full object-cover"
              />
            </div>

            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-[#F5B731]/25 to-[#EC4899]/25 border border-[#F5B731]/55 text-xs font-bold text-[#FFE6A3]">
                <Sparkles className="w-3.5 h-3.5 text-[#F5B731]" />
                <span>{roomBadgeLabel} Badge</span>
              </div>
              <p className="text-xs text-[#C9C3D1] pt-1">
                Join this room&apos;s badge so <strong className="text-[#FFE6A3]">{roomBadgeLabel}</strong> appears behind your name whenever you enter or chat here!
              </p>
              <p className="text-[11px] text-[#A9A4B2] tabular-nums">
                Active Badge Members in Room: {badgeUidSet.size}
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                handleToggleJoinBadge();
                setBadgeModalOpen(false);
              }}
              className={`w-full min-h-[42px] rounded-xl font-bold text-xs cursor-pointer transition-colors ${
                hasRoomBadge
                  ? 'bg-white/10 border border-white/15 text-[#FDA4AF]'
                  : 'bg-gradient-to-r from-[#F5B731] to-[#D97706] text-[#140E07]'
              }`}
            >
              {hasRoomBadge ? 'Leave Room Badge' : `Join "${roomBadgeLabel}" Room Badge`}
            </button>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* ROOM INFO SHEET (Opens when tapping Room Name in Header) */}
      {/* ------------------------------------------------------------- */}
      {roomInfoOpen &&
        (() => {
          const uniqueParticipants = mergedParticipants;
          const ownerPhoto =
            hostAvatar ||
            room.hostPhoto ||
            (isHost ? customAvatarUrl || user.photoURL : undefined);
          const ownerDisplayName = hostSeat?.displayName || room.hostName || 'Owner';
          const shortRoomId = room.roomId.slice(0, 8).toUpperCase();
          const fansCount = badgeUidSet.size + (hasRoomBadge && !badgeUidSet.has(user.uid) ? 1 : 0);
          const memberDirectory = Array.from(
            new Map(
              [
                {
                  uid: room.hostUid,
                  displayName: ownerDisplayName,
                  photoURL: ownerPhoto,
                  role: 'Owner' as const,
                },
                ...roomAdmins.map((a) => {
                  const prof = profileMap.get(a.uid);
                  return {
                    uid: a.uid,
                    displayName: prof?.displayName || a.displayName,
                    photoURL: prof?.photoURL || a.photoURL,
                    role: 'Admin' as const,
                  };
                }),
                ...roomMembers.map((m) => {
                  const prof = profileMap.get(m.uid);
                  return {
                    uid: m.uid,
                    displayName: prof?.displayName || m.displayName,
                    photoURL: prof?.photoURL || m.photoURL,
                    role:
                      m.uid === room.hostUid
                        ? ('Owner' as const)
                        : activeAdminUids.has(m.uid)
                          ? ('Admin' as const)
                          : ('Member' as const),
                  };
                }),
              ].map((m) => [m.uid, m]),
            ).values(),
          );

          return (
            <div
              className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-end justify-center"
              onClick={() => setRoomInfoOpen(false)}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="relative w-full max-w-lg bg-white text-[#18181B] rounded-t-3xl px-5 pt-3 pb-6 shadow-2xl"
              >
                {/* Top Row: Protruding Room Cover Photo + Join/Settings/Share Buttons */}
                <div className="flex items-start justify-between gap-3">
                  <div className="-mt-11 w-20 h-20 rounded-2xl overflow-hidden bg-[#1A1224] ring-4 ring-white shadow-lg shrink-0">
                    <img
                      src={roomProfilePhoto || COVER_IMAGES[currentCoverKey] || COVER_IMAGES.lounge}
                      alt={currentTitle}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <div className="flex items-center gap-2 pt-0.5">
                    <button
                      type="button"
                      disabled={joiningMembership}
                      onClick={() => {
                        setRoomInfoOpen(false);
                        setMemberGroupOpen(true);
                      }}
                      className={`h-9 px-3.5 rounded-full text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all disabled:opacity-50 ${
                        isJoinedMember
                          ? 'bg-[#ECFDF5] text-[#047857] border border-[#34D399]/50'
                          : 'bg-gradient-to-r from-[#FFE066] via-[#FDB813] to-[#F59E0B] text-[#451A03] shadow-sm'
                      }`}
                    >
                      {isJoinedMember ? (
                        <>
                          <MemberShieldBadge level={myMemberLevel} showLevel size="xs" />
                          <span>Member Lv.{myMemberLevel}</span>
                        </>
                      ) : (
                        <>
                          <Shield className="w-3.5 h-3.5" />
                          <span>Join Room</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setRoomInfoOpen(false);
                        setSettingsSubSheet(null);
                        setSettingsOpen(true);
                      }}
                      aria-label="Room Settings"
                      title="Room Settings"
                      className="w-9 h-9 rounded-full bg-[#F4F4F5] hover:bg-[#E4E4E7] text-[#3F3F46] flex items-center justify-center cursor-pointer transition-colors"
                    >
                      <Settings className="w-[18px] h-[18px]" strokeWidth={1.8} />
                    </button>

                    <button
                      type="button"
                      onClick={async () => {
                        const shareUrl = `${window.location.origin}?room=${room.roomId}`;
                        const shareText = `Join "${currentTitle}" (ID: ${shortRoomId}) on Lio Play!`;
                        try {
                          if (navigator.share) {
                            await navigator.share({
                              title: currentTitle,
                              text: shareText,
                              url: shareUrl,
                            });
                            return;
                          }
                        } catch {
                          // fallback to clipboard
                        }
                        try {
                          await navigator.clipboard?.writeText(`${shareText} ${shareUrl}`);
                        } catch {
                          // ignore clipboard fallback
                        }
                        showNotice('Room share link copied!');
                      }}
                      aria-label="Share Room"
                      title="Share Room"
                      className="w-9 h-9 rounded-full bg-[#F4F4F5] hover:bg-[#E4E4E7] text-[#3F3F46] flex items-center justify-center cursor-pointer transition-colors"
                    >
                      <Share2 className="w-[18px] h-[18px]" strokeWidth={1.8} />
                    </button>
                  </div>
                </div>

                <div className="max-h-[68vh] overflow-y-auto no-scrollbar">

                {/* Title, Tags, ID & Level Diamond */}
                <div className="mt-3 flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <h2 className="text-[20px] font-bold text-[#18181B] leading-tight truncate">
                      {currentTitle}
                    </h2>
                    <div className="mt-2 flex items-center flex-wrap gap-1.5 text-[11px]">
                      <span className="px-2 py-0.5 rounded-md bg-[#FEF2F2] text-[#E11D48] font-medium">
                        {roomTag}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-[#F4F4F5] text-[#71717A] font-medium">
                        {roomLevelInfo.current.name} Room
                      </span>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await navigator.clipboard?.writeText(room.roomId);
                          } catch {
                            // ignore
                          }
                          showNotice(`Room ID ${shortRoomId} copied!`);
                        }}
                        className="inline-flex items-center gap-1 text-[#71717A] hover:text-[#18181B] font-medium tabular-nums cursor-pointer"
                      >
                        <span>ID: {shortRoomId}</span>
                        <Copy className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  {/* Level Diamond + Exp Today */}
                  <button
                    type="button"
                    onClick={() => {
                      setRoomInfoOpen(false);
                      setAdminsModalOpen(true);
                    }}
                    className="flex items-center gap-2 shrink-0 text-left cursor-pointer"
                  >
                    <div className="w-8 h-8 rounded-lg rotate-45 bg-gradient-to-br from-[#34D399] to-[#059669] flex items-center justify-center shadow-sm">
                      <span className="-rotate-45 text-xs font-extrabold text-white tabular-nums">
                        {roomLevelInfo.current.level}
                      </span>
                    </div>
                    <div>
                      <p className="text-[10px] text-[#71717A] leading-tight">Exp Today</p>
                      <p className="text-xs font-bold text-[#10B981] tabular-nums leading-tight">
                        {roomCharmLocal.toLocaleString()}
                      </p>
                      <div className="mt-0.5 w-14 h-1 rounded-full bg-[#E4E4E7] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#10B981]"
                          style={{ width: `${Math.max(12, roomLevelInfo.progressPct)}%` }}
                        />
                      </div>
                    </div>
                  </button>
                </div>

                {/* Owner & Room Admins Horizontal Strip */}
                <div className="mt-4 flex items-center gap-2">
                  <div className="flex-1 flex items-start gap-3 overflow-x-auto no-scrollbar py-1">
                    {/* Owner Card */}
                    <button
                      type="button"
                      onClick={() => {
                        setRoomInfoOpen(false);
                        setProfileTarget({
                          uid: room.hostUid,
                          displayName: ownerDisplayName,
                          photoURL: ownerPhoto,
                        });
                      }}
                      className="flex flex-col items-center gap-1 w-14 shrink-0 cursor-pointer hover:opacity-85"
                    >
                      <div className="w-12 h-12 rounded-full bg-[#2A1D34] overflow-hidden flex items-center justify-center text-white font-bold text-sm border border-black/10">
                        {ownerPhoto ? (
                          <img
                            src={ownerPhoto}
                            alt={ownerDisplayName}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          ownerDisplayName.charAt(0).toUpperCase()
                        )}
                      </div>
                      <p className="text-[11px] font-semibold text-[#18181B] truncate w-full text-center">
                        {ownerDisplayName}
                      </p>
                      <span className="px-1.5 py-[1px] rounded-md bg-[#FEF3C7] text-[#B45309] text-[9px] font-bold">
                        Owner
                      </span>
                    </button>

                    {/* Room Admins Cards */}
                    {roomAdmins.map((adm) => (
                      <button
                        key={adm.uid}
                        type="button"
                        onClick={() => {
                          setRoomInfoOpen(false);
                          setProfileTarget({
                            uid: adm.uid,
                            displayName: adm.displayName,
                            photoURL: adm.photoURL,
                          });
                        }}
                        className="flex flex-col items-center gap-1 w-14 shrink-0 cursor-pointer hover:opacity-85"
                      >
                        <div className="w-12 h-12 rounded-full bg-[#1E293B] overflow-hidden flex items-center justify-center text-white font-bold text-sm border border-black/10">
                          {adm.photoURL ? (
                            <img
                              src={adm.photoURL}
                              alt={adm.displayName}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            adm.displayName.charAt(0).toUpperCase()
                          )}
                        </div>
                        <p className="text-[11px] font-semibold text-[#18181B] truncate w-full text-center">
                          {adm.displayName}
                        </p>
                        <span className="px-1.5 py-[1px] rounded-md bg-[#E0F2FE] text-[#0284C7] text-[9px] font-bold">
                          Admin
                        </span>
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setRoomInfoOpen(false);
                      setAdminsModalOpen(true);
                    }}
                    aria-label="Manage Room Admins"
                    className="w-8 h-14 flex items-center justify-center text-[#A1A1AA] hover:text-[#18181B] cursor-pointer shrink-0"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </div>

                {/* Online & Members Two Cards */}
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      setRoomInfoListTab((prev) => (prev === 'online' ? null : 'online'))
                    }
                    className={`rounded-2xl bg-gradient-to-br from-[#F0FDF4] to-[#ECFDF5] px-4 py-3 flex items-center justify-between text-left cursor-pointer border transition-colors ${
                      roomInfoListTab === 'online' ? 'border-[#10B981]/50' : 'border-transparent'
                    }`}
                  >
                    <div>
                      <p className="text-xs font-semibold text-[#10B981]">Online</p>
                      <p className="text-base font-bold text-[#10B981] tabular-nums mt-0.5">
                        {mergedParticipantCount}
                      </p>
                    </div>
                    <ChevronRight
                      className={`w-4 h-4 text-[#10B981] transition-transform ${
                        roomInfoListTab === 'online' ? 'rotate-90' : ''
                      }`}
                    />
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setRoomInfoListTab((prev) => (prev === 'members' ? null : 'members'))
                    }
                    className={`rounded-2xl bg-gradient-to-br from-[#FFFBEB] to-[#FEF3C7]/60 px-4 py-3 flex items-center justify-between text-left cursor-pointer border transition-colors ${
                      roomInfoListTab === 'members' ? 'border-[#D97706]/50' : 'border-transparent'
                    }`}
                  >
                    <div>
                      <p className="text-xs font-semibold text-[#D97706]">Members</p>
                      <p className="text-base font-bold text-[#D97706] tabular-nums mt-0.5">
                        {memberDirectory.length}
                      </p>
                    </div>
                    <ChevronRight
                      className={`w-4 h-4 text-[#D97706] transition-transform ${
                        roomInfoListTab === 'members' ? 'rotate-90' : ''
                      }`}
                    />
                  </button>
                </div>

                {/* Expandable Online / Members Drawer List */}
                {roomInfoListTab && (
                  <div className="mt-3 rounded-2xl bg-[#F4F4F5] p-3 space-y-2 max-h-44 overflow-y-auto">
                    <p className="text-[11px] font-bold text-[#71717A] uppercase tracking-wider">
                      {roomInfoListTab === 'online' ? 'Currently Online' : 'Joined Room Members'}
                    </p>
                    {(roomInfoListTab === 'online'
                      ? uniqueParticipants.map((p) => ({
                          uid: p.userId,
                          displayName: p.displayName,
                          photoURL: p.photoURL,
                          role:
                            p.userId === room.hostUid
                              ? 'Owner'
                              : activeAdminUids.has(p.userId)
                                ? 'Admin'
                                : memberUidSet.has(p.userId)
                                  ? 'Member'
                                  : 'Online',
                        }))
                      : memberDirectory
                    ).map((person) => (
                      <div
                        key={person.uid}
                        className="w-full flex items-center justify-between gap-2 py-1 px-1 rounded-lg hover:bg-white"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setRoomInfoOpen(false);
                            setProfileTarget({
                              uid: person.uid,
                              displayName: person.displayName,
                              photoURL: person.photoURL,
                            });
                          }}
                          className="flex items-center gap-2 min-w-0 flex-1 cursor-pointer text-left"
                        >
                          <div className="w-7 h-7 rounded-full bg-[#2A1D34] text-white text-[11px] font-bold flex items-center justify-center overflow-hidden shrink-0">
                            {person.photoURL ? (
                              <img
                                src={person.photoURL}
                                alt={person.displayName}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              person.displayName.charAt(0).toUpperCase()
                            )}
                          </div>
                          <span className={`text-xs font-semibold truncate ${getVipNameClass(getUserVipLevel(person.uid), 'profile')}`}>
                            {person.displayName}
                          </span>
                        </button>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {roomInfoListTab === 'members' && isHost && person.uid !== room.hostUid && (
                            <button
                              type="button"
                              disabled={savingAdminUid === person.uid}
                              onClick={() =>
                                void handleToggleRoomAdmin({
                                  uid: person.uid,
                                  displayName: person.displayName,
                                  photoURL: person.photoURL,
                                })
                              }
                              className={`px-2 py-0.5 rounded-md text-[10px] font-bold cursor-pointer disabled:opacity-50 ${
                                activeAdminUids.has(person.uid)
                                  ? 'bg-[#FFE4E6] text-[#E11D48]'
                                  : 'bg-[#2563EB] text-white'
                              }`}
                            >
                              {activeAdminUids.has(person.uid) ? 'Remove Admin' : '+ Admin'}
                            </button>
                          )}
                          {person.role !== 'Owner' && (
                            <span
                              className={`px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0 ${
                                person.role === 'Admin'
                                  ? 'bg-[#E0F2FE] text-[#0284C7]'
                                  : person.role === 'Member'
                                    ? 'bg-[#FEF3C7] text-[#B45309]'
                                    : 'bg-white text-[#71717A]'
                              }`}
                            >
                              {person.role}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Fans, Region & Announcement Rows */}
                <div className="mt-4 divide-y divide-black/[0.06] text-[14px]">
                  <button
                    type="button"
                    onClick={() => {
                      setRoomInfoOpen(false);
                      setBadgeModalOpen(true);
                    }}
                    className="w-full py-3.5 flex items-center justify-between text-left hover:bg-[#FAFAFB] cursor-pointer"
                  >
                    <span className="text-[#71717A] font-medium">Fans</span>
                    <span className="text-[#18181B] font-semibold tabular-nums">{fansCount}</span>
                  </button>

                  <div className="py-3.5 flex items-center justify-between">
                    <span className="text-[#71717A] font-medium">Region</span>
                    <span className="text-[#18181B] font-semibold">India</span>
                  </div>

                  <div className="pt-3.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[#71717A] font-medium">Announcement</span>
                      {canModerate && (
                        <button
                          type="button"
                          onClick={() => {
                            setRoomInfoOpen(false);
                            setSettingsOpen(true);
                            setSettingsSubSheet('announcement');
                          }}
                          className="text-xs font-semibold text-[#2563EB] cursor-pointer"
                        >
                          Edit
                        </button>
                      )}
                    </div>
                    <p className="text-[13px] text-[#3F3F46] leading-relaxed">
                      {roomAnnouncement ||
                        room.description ||
                        'Welcome to this voice room! Stay respectful and enjoy great conversations.'}
                    </p>
                  </div>
                </div>
                </div>
              </div>
            </div>
          );
        })()}

      {/* ------------------------------------------------------------- */}
      {/* AUCTION TAG PICKER MODAL (No relationship set) */}
      {/* ------------------------------------------------------------- */}
      {auctionTagPickerOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setAuctionTagPickerOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-t-3xl sm:rounded-3xl bg-[#1C1224] border border-[#F5B731]/40 p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-[#F7F5F0]">
                Select Auction Relationship Tag
              </h3>
              <button
                type="button"
                onClick={() => setAuctionTagPickerOpen(false)}
                className="w-7 h-7 rounded-lg bg-white/10 text-[#C9C3D1] flex items-center justify-center cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {RELATIONSHIP_TAGS.map((tag) => (
                <button
                  key={tag.id}
                  type="button"
                  onClick={() => {
                    handleAuctionAction({ action: 'set_tag', relationshipTagId: tag.id });
                    setAuctionTagPickerOpen(false);
                    showNotice(`Auction Tag set to ${tag.label}`);
                  }}
                  className="p-3 rounded-2xl border border-white/15 flex items-center gap-2.5 text-left cursor-pointer hover:brightness-110"
                  style={{
                    background: `linear-gradient(135deg, ${tag.accentFrom}33, ${tag.accentTo}44)`,
                  }}
                >
                  <RelationshipTagIcon tagId={tag.id} className="w-7 h-7 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white">{tag.label}</p>
                    <p className="text-[10px] text-white/75 truncate">{tag.subtitle}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* AUCTION STARTING PRICE PICKER MODAL (No price set) */}
      {/* ------------------------------------------------------------- */}
      {auctionPricePickerOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setAuctionPricePickerOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs rounded-3xl bg-[#1C1224] border border-[#F5B731]/40 p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-[#F7F5F0]">
                Set Starting Price
              </h3>
              <button
                type="button"
                onClick={() => setAuctionPricePickerOpen(false)}
                className="w-7 h-7 rounded-lg bg-white/10 text-[#C9C3D1] flex items-center justify-center cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[100, 300, 500, 1000, 2500, 5000].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => {
                    handleAuctionAction({ action: 'set_price', startingBid: val });
                    setAuctionPricePickerOpen(false);
                  }}
                  className="py-2 rounded-xl bg-white/10 hover:bg-[#F5B731] hover:text-[#140E07] text-xs font-bold text-[#FFE6A3] cursor-pointer tabular-nums"
                >
                  {val}
                </button>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleAuctionAction({
                  action: 'set_price',
                  startingBid: Math.max(10, Number(auctionPriceDraft) || 100),
                });
                setAuctionPricePickerOpen(false);
              }}
              className="flex items-center gap-2 pt-1"
            >
              <input
                type="number"
                min={10}
                value={auctionPriceDraft}
                onChange={(e) => setAuctionPriceDraft(e.target.value)}
                className="flex-1 h-9 px-3 rounded-xl bg-black/40 border border-white/15 text-xs text-[#F7F5F0]"
              />
              <button
                type="submit"
                className="h-9 px-3.5 rounded-xl bg-[#F5B731] text-[#140E07] text-xs font-bold cursor-pointer"
              >
                Set
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* AUCTION SUBJECT / PARTNER SEAT PICKER */}
      {/* ------------------------------------------------------------- */}
      {auctionSubjectPicker && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setAuctionSubjectPicker(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-[#1C1224] border border-[#F5B731]/40 p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-[#F7F5F0]">
                {auctionSubjectPicker === 'partnerB'
                  ? 'Select Partner 2 Seat'
                  : 'Select Stage Spotlight Member'}
              </h3>
              <button
                type="button"
                onClick={() => setAuctionSubjectPicker(null)}
                className="w-7 h-7 rounded-lg bg-white/10 text-[#C9C3D1] flex items-center justify-center cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                handleAuctionAction({
                  action: 'set_subject',
                  slot: auctionSubjectPicker,
                  targetUid: user.uid,
                  targetName: user.displayName,
                  targetPhoto: customAvatarUrl || user.photoURL,
                });
                setAuctionSubjectPicker(null);
              }}
              className="w-full min-h-[38px] rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#EC4899] text-xs font-bold text-white cursor-pointer"
            >
              Sit Myself on This Seat
            </button>
            <div className="space-y-1.5 max-h-56 overflow-y-auto">
              {mergedParticipants.map((member) => (
                <button
                  key={member.userId}
                  type="button"
                  onClick={() => {
                    handleAuctionAction({
                      action: 'set_subject',
                      slot: auctionSubjectPicker,
                      targetUid: member.userId,
                      targetName: member.displayName,
                      targetPhoto: member.photoURL,
                    });
                    setAuctionSubjectPicker(null);
                  }}
                  className="w-full rounded-xl bg-white/5 hover:bg-white/10 px-3 py-2 flex items-center justify-between gap-2 cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-full bg-[#2A1D34] overflow-hidden flex items-center justify-center text-xs font-bold text-white shrink-0">
                      {member.photoURL ? (
                        <img
                          src={member.photoURL}
                          alt={member.displayName}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        member.displayName.charAt(0).toUpperCase()
                      )}
                    </div>
                    <span className="text-xs font-semibold text-white truncate">
                      {member.displayName}
                    </span>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-[#F5B731] text-[#140E07] text-[10px] font-bold">
                    Assign
                  </span>
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                handleAuctionAction({
                  action: 'clear_subject',
                  slot: auctionSubjectPicker,
                });
                setAuctionSubjectPicker(null);
              }}
              className="w-full min-h-[38px] rounded-xl bg-white/8 text-xs font-semibold text-[#FDA4AF] cursor-pointer"
            >
              Clear Seat
            </button>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MEMBER GROUP MODAL (Join Sheet + Emerald Shield + Daily Tasks) */}
      {/* ------------------------------------------------------------- */}
      <MemberGroupModal
        open={memberGroupOpen}
        onClose={() => setMemberGroupOpen(false)}
        roomTitle={currentTitle}
        roomCoverUrl={roomProfilePhoto || COVER_IMAGES[currentCoverKey] || COVER_IMAGES.lounge}
        memberCount={memberUidSet.size}
        isJoinedMember={isJoinedMember}
        isHost={isHost}
        joiningMembership={joiningMembership}
        userDisplayName={user.displayName}
        userAvatarUrl={customAvatarUrl || user.photoURL}
        myMemberRecord={myMemberRecord}
        myRank={myMemberRank}
        onJoin={handleJoinMemberGroup}
        onLeave={handleLeaveMemberGroup}
        onOpenMembersList={() => {
          setMemberGroupOpen(false);
          setRoomInfoListTab('members');
          setRoomInfoOpen(true);
        }}
        onGoWatch={() => {
          setMemberGroupOpen(false);
          showNotice('Stay in the Voice Room for 5 mins to earn +5 pts (VIP double)!');
        }}
        onGoChat={() => {
          setMemberGroupOpen(false);
          setChatOpen(true);
        }}
        onGoGift={() => {
          setMemberGroupOpen(false);
          setGiftDrawerOpen(true);
        }}
      />

      {/* ------------------------------------------------------------- */}
      {/* BFF TAGS & INTIMATE SPACE MODAL */}
      {/* ------------------------------------------------------------- */}
      {bffModalOpen && (
        <BffSpaceModal
          user={user}
          customAvatarUrl={customAvatarUrl}
          bonds={bffBonds}
          onClose={() => setBffModalOpen(false)}
          onUpdateMotto={(bondId, motto) => {
            const next = updateBffBondMotto(user.uid, bondId, motto);
            setBffBonds(next);
            showNotice('Intimate Space note updated!');
          }}
          onOpenGiftWithTag={() => {
            if (!selectedGiftTag) setSelectedGiftTag('bro');
            setGiftDrawerOpen(true);
          }}
        />
      )}
      {profileTarget && (
        <RoomMemberProfileModal
          target={{
            ...profileTarget,
            vipLevel:
              profileTarget.vipLevel ??
              (profileTarget.uid === user.uid && vipActive ? vipLevel : undefined) ??
              roomState.participants.find((p) => p.userId === profileTarget.uid)?.vipLevel,
          }}
          currentUser={user}
          room={room}
          rooms={allRooms}
          remoteFamilies={remoteFamilies}
          leaderboard={leaderboard}
          publicProfile={leaderboard.find((p) => p.uid === profileTarget.uid)}
          isCelebrity={celebrityUidSet.has(profileTarget.uid)}
          isOwner={isOwnerBadgeUser(profileTarget.uid)}
          liveRoom={(() => {
            const pUid = profileTarget.uid;
            const inCur =
              roomState.participants.some((p) => p.userId === pUid) ||
              roomState.seats.some((s) => s.userId === pUid);
            if (inCur) return room;
            const foundEntry = Object.entries(liveRoomUsers).find(([, uids]) => uids.includes(pUid));
            return foundEntry ? allRooms.find((r) => r.roomId === foundEntry[0]) || null : null;
          })()}
          canLeaveOwnSeat={profileTarget.uid === user.uid && Boolean(mySeat)}
          onLeaveOwnSeat={() => {
            leaveSeat();
            setProfileTarget(null);
          }}
          canModerate={canModerateTarget(profileTarget.uid)}
          targetOnSeat={roomState.seats.some((s) => s.userId === profileTarget.uid)}
          onRemoveFromSeat={() => {
            moderateRemoveSeat(profileTarget.uid);
            setProfileTarget(null);
          }}
          onKickFromRoom={() => {
            moderateKickUser(profileTarget.uid);
            setProfileTarget(null);
          }}
          onEnterRoom={(targetRoom) => {
            setProfileTarget(null);
            if (targetRoom.roomId !== room.roomId) {
              onSelectRoom?.(targetRoom);
            }
          }}
          onOpenOwnMainProfile={
            onOpenOwnMainProfile
              ? () => {
                  onMinimize?.();
                  onOpenOwnMainProfile();
                }
              : undefined
          }
          onOpenDirectChat={
            onOpenDirectChat
              ? (target) => {
                  setProfileTarget(null);
                  onOpenDirectChat(target);
                }
              : undefined
          }
          onClose={() => setProfileTarget(null)}
          onSendGift={(member) => {
            setRecipientUid(member.uid);
            setGiftDrawerOpen(true);
          }}
          onFlirt={(member) => {
            const text = `👋 Hey @${member.displayName}! Say hi!`;
            const flirtId = createRoomMessageId();
            const optimisticFlirt: RoomMessage = {
              id: flirtId,
              senderUid: user.uid,
              senderName: user.displayName,
              senderFamilyTag: myFamilyBadge?.tag,
              senderFamilyLevel: myFamilyBadge?.level,
              senderWeeklyTag: myFamilyBadge?.weeklyTag,
              senderVipLevel: myFamilyBadge?.vipLevel,
              text,
              kind: 'chat',
              createdAt: Date.now(),
            };
            appendUniqueMessage(optimisticFlirt);
            broadcastChat(optimisticFlirt);
            void postRoomMessage(room.roomId, user, text, 'chat', myFamilyBadge, flirtId).catch(
              () => {},
            );
            showNotice(`Sent a friendly flirt to ${member.displayName}!`);
          }}
          onToast={showNotice}
        />
      )}
    </div>
  );
}
