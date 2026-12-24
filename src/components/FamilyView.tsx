import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  AtSign,
  BarChart3,
  BookOpen,
  ChevronRight,
  Crown,
  Edit3,
  Flame,
  Gift,
  Globe,
  Heart,
  Home,
  Image as ImageIcon,
  MessageSquare,
  MoreHorizontal,
  Plus,
  RotateCcw,
  Search,
  Send,
  Settings,
  Shield,
  Smile,
  Sparkles,
  Store,
  Swords,
  Trash2,
  User,
  Wallet,
  X,
} from 'lucide-react';
import { GIFTS } from '../lib/catalog';
import {
  CHEST_META,
  CREST_GRADIENTS,
  FAMILY_GACHA_REWARDS,
  FAMILY_GIFTS,
  FAMILY_TASKS,
  FAMILY_TITLE_OPTIONS,
  GACHA_TIERS,
  WEEKLY_ACTIVENESS_MILESTONES,
  formatShortNum,
  getFamilyLevelRow,
  getFamilyRoleQuota,
  getNextFamilyLevelRow,
  type ChestKind,
  type FamilyGiftOption,
  type FamilyShopItem,
  type GachaRewardItem,
} from '../lib/familyData';
import {
  postFamilyChatMessage,
  subscribeToFamilyChatMessages,
  type CloudFamilyChatMessage,
} from '../lib/firestoreService';
import { compressAvatarForCloud } from '../lib/imagePicker';
import type {
  UserExtras,
  UserGiftPackageItem,
  UserInventoryCategory,
  UserInventoryItem,
} from '../lib/shopCatalog';
import {
  getMyFamilyWeeklyRank,
  getNextSequentialFamilyId,
  type FamilyChatMessage,
  type FamilyChestItem,
  type FamilyNewsItem,
  type FamilyRivalState,
  type FamilyState,
  type SocialStoreData,
} from '../lib/socialStore';
import type { GiftRecord, PublicFamily, PublicProfile, UserAccount, VoiceRoom } from '../types';
import {
  FamilyBenefitsModal,
  FamilyGachaModal,
  FamilyShopModal,
  FamilyStealModal,
} from './FamilyModals';
import { getWeeklyActivenessTier, WEEKLY_ACTIVENESS_TIERS } from '../lib/dateKeys';
import { FamilyTagBadge } from './FamilyTagBadge';
import { GiftComboButton } from './GiftComboButton';
import { GiftIcon } from './GiftIcon';
import { LioCoinIcon } from './LioCoinIcon';
import { ProfileCardModal } from './ProfileCardModal';
import { RoomMemberProfileModal, type RoomMemberTarget } from './RoomMemberProfileModal';
import { SilverFamilyCoinIcon } from './SilverFamilyCoinIcon';

type ExtendedFamilyGiftOption = FamilyGiftOption & { catalogGiftId?: string };

interface FamilyViewProps {
  user: UserAccount | null;
  leaderboard: PublicProfile[];
  remoteFamilies?: PublicFamily[];
  social: SocialStoreData;
  extras?: UserExtras;
  rooms?: VoiceRoom[];
  liveRoomUsers?: Record<string, string[]>;
  appOwnerUids?: Set<string>;
  giftsSent?: GiftRecord[];
  giftsReceived?: GiftRecord[];
  initialView?: 'hub' | 'chat';
  onBack: () => void;
  onSignIn: () => void;
  onUpdateSocial: (updater: (prev: SocialStoreData) => SocialStoreData) => void;
  onUpdateExtras?: (updater: (prev: UserExtras) => UserExtras) => void;
  onUpdateProfile?: (displayName: string, bio: string) => Promise<void>;
  onUpdatePhoto?: (url: string) => Promise<void> | void;
  onUpdateBackground?: (url: string | null) => void;
  onSelectRoom?: (room: VoiceRoom) => void;
  onSpendCoins: (title: string, price: number, bonusCharm?: number) => Promise<void>;
  onSendFamilyCoinGift?: (params: {
    giftId: string;
    giftName: string;
    quantity: number;
    coinCost: number;
    charmAwarded: number;
    recipientUid: string;
    recipientName: string;
  }) => Promise<{ receiverRewardCoins: number; receiverLuckPct: number }>;
  onAwardCoins?: (title: string, coinDelta: number, charmDelta?: number) => Promise<void> | void;
  onStealRemoteFamily?: (targetFamilyId: string, hasBarrier: boolean, stolenAmt: number) => Promise<void> | void;
  onJoinFamily?: (fam: PublicFamily) => Promise<void> | void;
  onLeaveFamily?: () => Promise<void> | void;
  onContributeActivity?: (deltas: {
    activenessDelta?: number;
    weeklyDelta?: number;
    growthDelta?: number;
    treasuryDelta?: number;
  }) => Promise<void> | void;
  onOpenWallet?: () => void;
  onOpenRooms: () => void;
  onOpenFamilyRanking?: () => void;
  onOpenDirectChat?: (target: { uid: string; displayName: string; photoURL?: string }) => void;
  onToast: (msg: string) => void;
}

type FamilyTab = 'profile' | 'tasks' | 'members' | 'news' | 'manage';
type MemberRankTab = 'contribution' | 'send' | 'receive';

const LION_LOGO = '/assets/aistudio/75249b58a19241f60e4f5ec4ad3b80c4_895d5d41.jpg';
const CHAT_QUICK_EMOJIS = ['😀', '😂', '😍', '🥳', '🤓', '😭', '🔥', '👏', '🎉', '❤️', '🦁', '💎'];

function makeId(prefix = 'fam'): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export function FamilyView({
  user,
  leaderboard,
  remoteFamilies = [],
  social,
  extras,
  rooms = [],
  liveRoomUsers = {},
  appOwnerUids,
  giftsSent = [],
  giftsReceived = [],
  initialView = 'hub',
  onBack,
  onSignIn,
  onUpdateSocial,
  onUpdateExtras,
  onUpdateProfile,
  onUpdatePhoto,
  onUpdateBackground,
  onSelectRoom,
  onSpendCoins,
  onSendFamilyCoinGift,
  onAwardCoins,
  onStealRemoteFamily,
  onJoinFamily,
  onLeaveFamily,
  onContributeActivity,
  onOpenWallet,
  onOpenRooms,
  onOpenFamilyRanking,
  onOpenDirectChat,
  onToast,
}: FamilyViewProps) {
  const family = social.family;
  const allFamilyGifts: ExtendedFamilyGiftOption[] = useMemo(() => {
    const base: ExtendedFamilyGiftOption[] = FAMILY_GIFTS.map((fg) => {
      const match = GIFTS.find((g) => g.name.toLowerCase() === fg.name.toLowerCase());
      return { ...fg, catalogGiftId: match?.id };
    });
    const seen = new Set(base.map((b) => b.name.toLowerCase()));
    for (const g of GIFTS) {
      if (seen.has(g.name.toLowerCase())) continue;
      seen.add(g.name.toLowerCase());
      base.push({
        id: g.id,
        name: g.name,
        emoji: g.emoji || '🎁',
        cost: g.coinCost,
        charm: g.charmValue,
        tagline: g.hindiTag || `${g.name} Gift`,
        catalogGiftId: g.id,
      });
    }
    return base;
  }, []);

  const [familyDiscoverSearch, setFamilyDiscoverSearch] = useState('');
  const [discoverModalOpen, setDiscoverModalOpen] = useState(false);
  const [joiningFamilyId, setJoiningFamilyId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'hub' | 'chat'>(initialView);
  const [subTab, setSubTab] = useState<FamilyTab>('profile');
  const [benefitsOpen, setBenefitsOpen] = useState(false);
  const [gachaOpen, setGachaOpen] = useState(false);
  const [stealOpen, setStealOpen] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [plusSheetOpen, setPlusSheetOpen] = useState(false);
  const [donateOpen, setDonateOpen] = useState(false);
  const [donateAmount, setDonateAmount] = useState(100);
  const [donating, setDonating] = useState(false);
  const [manageSubTab, setManageSubTab] = useState<'basic' | 'application'>('basic');
  const [giftPickerOpen, setGiftPickerOpen] = useState(false);
  const [giftPickerTab, setGiftPickerTab] = useState<'gifts' | 'package'>('gifts');
  const [giftQty, setGiftQty] = useState(1);
  const [selectedGift, setSelectedGift] = useState<ExtendedFamilyGiftOption>(
    () => allFamilyGifts[0] || FAMILY_GIFTS[0],
  );
  const [selectedPackageId, setSelectedPackageId] = useState<string | null>(null);
  const [sendingGift, setSendingGift] = useState(false);
  const [familyCombo, setFamilyCombo] = useState<{
    gift: ExtendedFamilyGiftOption;
    recipientUid: string;
    recipientName: string;
    count: number;
  } | null>(null);
  const [familyComboSending, setFamilyComboSending] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [emojiTrayOpen, setEmojiTrayOpen] = useState(false);
  const [chestResult, setChestResult] = useState<{
    label: string;
    coins: number;
    silver: number;
    barrier: number;
    steal: number;
  } | null>(null);
  const [memberSearch, setMemberSearch] = useState('');
  const [memberRankTab, setMemberRankTab] = useState<MemberRankTab>('contribution');
  const [memberMetric, setMemberMetric] = useState<'coin' | 'activeness'>('coin');

  // Create family state
  const [newFamName, setNewFamName] = useState('');
  const [newFamTag, setNewFamTag] = useState('LIO');
  const [newFamMotto, setNewFamMotto] = useState('Voices together, loyalty forever.');
  const [newFamIconUrl, setNewFamIconUrl] = useState<string | null>(null);
  const [selectedCrest, setSelectedCrest] = useState(0);

  // Manage modal/inline editors
  const [draftName, setDraftName] = useState(family.name);
  const [draftTag, setDraftTag] = useState(family.tag);
  const [draftIntro, setDraftIntro] = useState(family.announcement);
  const [editField, setEditField] = useState<'name' | 'tag' | 'intro' | 'crest' | 'title' | null>(null);
  const [longPressMsg, setLongPressMsg] = useState<FamilyChatMessage | null>(null);
  const [giftTarget, setGiftTarget] = useState<{ uid?: string; name: string; photo?: string } | null>(null);
  const [taggedMember, setTaggedMember] = useState<{ uid?: string; name: string } | null>(null);
  const [memberProfileTarget, setMemberProfileTarget] = useState<RoomMemberTarget | null>(null);
  const [selfProfileOpen, setSelfProfileOpen] = useState(false);

  const messagesContainerRef = useRef<HTMLDivElement | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const chatInputRef = useRef<HTMLInputElement | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const pointerStartRef = useRef<{ x: number; y: number } | null>(null);
  const didMoveRef = useRef(false);

  useEffect(() => {
    setViewMode(initialView);
  }, [initialView]);

  const resolveMemberLiveRoom = (uid?: string): VoiceRoom | null => {
    if (!uid) return null;
    const found = Object.entries(liveRoomUsers).find(([, uids]) => uids.includes(uid));
    return found ? rooms.find((r) => r.roomId === found[0]) || null : null;
  };

  const openMemberMainProfile = (target: RoomMemberTarget) => {
    if (!user) {
      onSignIn();
      return;
    }
    if (!target.uid) return;
    if (target.uid === user.uid) {
      setSelfProfileOpen(true);
      return;
    }
    setMemberProfileTarget(target);
  };

  const myCode =
    family.familyId && !/^O\d+$/.test(family.familyId) ? family.familyId : '01';

  const rivals: FamilyRivalState[] = useMemo(() => {
    const localNonMock = (family.rivals ?? []).filter(
      (r) => !r.id.startsWith('rival_') && r.code !== myCode,
    );
    const byId = new Map<string, FamilyRivalState>();
    for (const rf of remoteFamilies) {
      if (!rf.familyId || rf.familyId === myCode) continue;
      if (user && rf.leaderUid === user.uid) continue;
      byId.set(rf.familyId, {
        id: rf.familyId,
        code: rf.familyId,
        name: rf.name,
        leaderName: rf.leaderName,
        tag: rf.tag,
        level: rf.level,
        barrier: rf.barrier,
        fund: rf.treasuryCoins,
        crestFrom: rf.crestColorFrom || '#38BDF8',
        crestTo: rf.crestColorTo || '#1D4ED8',
      });
    }
    for (const loc of localNonMock) {
      if (!byId.has(loc.id)) {
        byId.set(loc.id, loc);
      }
    }
    return Array.from(byId.values());
  }, [remoteFamilies, family.rivals, myCode, user]);

  const silverCoins = family.familyCoins ?? 0;
  const barrier = family.barrier ?? 10;
  const stealingAttempts = extras ? extras.stealAttempts : (family.stealingAttempts ?? 2);
  const giftPackage = useMemo(
    () => (extras?.giftPackage ?? []).filter((g) => g.count > 0),
    [extras?.giftPackage],
  );
  const gachaCards = family.gachaCards ?? 1;
  const weeklyAct = family.weeklyActiveness ?? 0;
  const activeWeekTagRaw = family.weeklyTierTag === 'ROYAL' ? 'GOLD' : family.weeklyTierTag;
  const activeWeekTier =
    (activeWeekTagRaw && WEEKLY_ACTIVENESS_TIERS.find((t) => t.tag === activeWeekTagRaw)) ||
    getWeeklyActivenessTier(family.lastWeekActiveness ?? 0);
  const nextWeekTier = getWeeklyActivenessTier(weeklyAct);
  const chests = family.chests ?? [];
  const taskProgress = family.taskProgress ?? {
    gachaSpins: 0,
    gameGoldWon: 0,
    familyGiftsCount: 0,
    familyGiftsCoins: 0,
    newMemberGift: 0,
    gameRounds: 0,
  };
  const claimedTaskIds = family.claimedTaskIds ?? [];
  const levelRow = getFamilyLevelRow(family.level);
  const nextLevelRow = getNextFamilyLevelRow(family.level);
  const myWeeklyRank = useMemo(
    () => getMyFamilyWeeklyRank(family, remoteFamilies),
    [family, remoteFamilies],
  );

  const effectiveLeaderUid = useMemo(() => {
    if (family.leaderUid) return family.leaderUid;
    if (family.role === 'Leader' && user?.uid) return user.uid;
    return null;
  }, [family.leaderUid, family.role, user?.uid]);

  const isLeader = Boolean(
    family.role === 'Leader' ||
    (Boolean(user?.uid) && Boolean(effectiveLeaderUid) && user?.uid === effectiveLeaderUid)
  );

  const handleOpenEdit = (field: 'crest' | 'name' | 'intro' | 'tag' | 'title') => {
    if (!isLeader) {
      onToast('Only the Family Leader can edit family settings.');
      return;
    }
    if (field === 'name') setDraftName(family.name);
    if (field === 'intro') setDraftIntro(family.announcement);
    if (field === 'tag') setDraftTag(family.tag);
    setEditField(field);
  };

  const updateFamily = (
    patchFn: (prev: FamilyState) => Partial<FamilyState>,
    extraNews?: { text: string; kind: FamilyNewsItem['kind'] },
    extraChat?: FamilyChatMessage,
  ) => {
    onUpdateSocial((prev) => {
      const prevFam = prev.family;
      const patch = patchFn(prevFam);
      const nextNews = extraNews
        ? [
            { id: makeId('news'), text: extraNews.text, createdAt: Date.now(), kind: extraNews.kind },
            ...prevFam.news,
          ].slice(0, 40)
        : prevFam.news;
      const nextChats = extraChat
        ? [...(prevFam.chatMessages ?? []), extraChat].slice(-80)
        : prevFam.chatMessages ?? [];
      return {
        ...prev,
        family: {
          ...prevFam,
          ...patch,
          news: nextNews,
          chatMessages: nextChats,
        },
      };
    });
  };

  const [cloudFamilyMessages, setCloudFamilyMessages] = useState<CloudFamilyChatMessage[]>([]);
  const activeCloudFamilyId =
    family.familyId && !/^O\d+$/.test(family.familyId) ? family.familyId : '01';

  useEffect(() => {
    if (!user?.uid || !family.joined || !activeCloudFamilyId) {
      setCloudFamilyMessages([]);
      return;
    }
    const unsub = subscribeToFamilyChatMessages(activeCloudFamilyId, (list) => {
      setCloudFamilyMessages(list);
    });
    return unsub;
  }, [user?.uid, family.joined, activeCloudFamilyId]);

  // Seed friendly welcome notice when family has 0 messages
  // Merge local + live Firestore messages and filter hidden/recalled/tournament items
  const viewerUid = user?.uid || 'guest';
  const displayMessages: FamilyChatMessage[] = useMemo(() => {
    const mergedMap = new Map<string, FamilyChatMessage>();
    for (const m of family.chatMessages ?? []) {
      mergedMap.set(m.id, m);
    }
    for (const cm of cloudFamilyMessages) {
      const existing = mergedMap.get(cm.id);
      mergedMap.set(cm.id, {
        ...existing,
        id: cm.id,
        kind: cm.kind,
        senderUid: cm.senderUid,
        senderName: cm.senderName,
        senderPhoto: cm.senderPhoto ?? existing?.senderPhoto,
        senderCharmLevel: cm.senderCharmLevel ?? existing?.senderCharmLevel,
        taggedName: cm.taggedName ?? existing?.taggedName,
        taggedUid: cm.taggedUid ?? existing?.taggedUid,
        text: cm.text,
        createdAt: cm.createdAt,
      });
    }
    const base = Array.from(mergedMap.values()).sort((a, b) => a.createdAt - b.createdAt);
    const source =
      base.length > 0
        ? base
        : [
            {
              id: 'seed_welcome',
              kind: 'system' as const,
              senderName: 'System',
              text: `Welcome to ${family.name}! Chat with family members and send gifts below.`,
              createdAt: Date.now() - 1800_000,
            },
          ];
    return source.filter(
      (msg) =>
        msg.kind !== 'tournament' &&
        !msg.recalled &&
        !(msg.hiddenForUids && msg.hiddenForUids.includes(viewerUid)),
    );
  }, [family.chatMessages, cloudFamilyMessages, family.name, viewerUid]);

  const lastDisplayMsgId = displayMessages[displayMessages.length - 1]?.id;
  useEffect(() => {
    if (viewMode !== 'chat') return;
    const raf = window.requestAnimationFrame(() => {
      const container = messagesContainerRef.current;
      if (container) {
        container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
      } else {
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, [viewMode, displayMessages.length, lastDisplayMsgId]);

  const clearLongPressTimer = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    pointerStartRef.current = null;
  };

  const handleMessagePointerDown = (
    msg: FamilyChatMessage,
    e: React.PointerEvent<HTMLDivElement>,
  ) => {
    clearLongPressTimer();
    didMoveRef.current = false;
    pointerStartRef.current = { x: e.clientX, y: e.clientY };
    longPressTimerRef.current = window.setTimeout(() => {
      longPressTimerRef.current = null;
      setLongPressMsg(msg);
    }, 360);
  };

  const handleMessagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = pointerStartRef.current;
    if (!start) return;
    const dx = Math.abs(e.clientX - start.x);
    const dy = Math.abs(e.clientY - start.y);
    if (dx > 14 || dy > 14) {
      didMoveRef.current = true;
      clearLongPressTimer();
    }
  };

  const handleDeleteChatForSender = (msg: FamilyChatMessage) => {
    updateFamily((f) => {
      const existing = f.chatMessages ?? [];
      const base =
        existing.length === 0 && msg.id === 'seed_welcome' ? [msg] : existing;
      return {
        chatMessages: base.map((m) =>
          m.id === msg.id
            ? {
                ...m,
                hiddenForUids: Array.from(
                  new Set([...(m.hiddenForUids ?? []), viewerUid, 'guest']),
                ),
              }
            : m,
        ),
      };
    });
    setLongPressMsg(null);
    onToast('Message deleted for you');
  };

  const handleRecallChatMessage = (msg: FamilyChatMessage) => {
    updateFamily((f) => {
      const existing = f.chatMessages ?? [];
      const base =
        existing.length === 0 && msg.id === 'seed_welcome' ? [msg] : existing;
      return {
        chatMessages: base.map((m) =>
          m.id === msg.id
            ? {
                ...m,
                recalled: true,
                recalledByName: user?.displayName || m.senderName,
                text: '',
                meta: undefined,
              }
            : m,
        ),
      };
    });
    setLongPressMsg(null);
    onToast('Message recalled for everyone');
  };

  const handleGiftFromMessage = (msg: FamilyChatMessage) => {
    setGiftTarget({
      uid: msg.senderUid,
      name: msg.senderName,
      photo: msg.senderPhoto,
    });
    setLongPressMsg(null);
    if (!user) return onSignIn();
    setGiftPickerOpen(true);
  };

  const handleTagFromMessage = (msg: FamilyChatMessage) => {
    const tagPrefix = `@${msg.senderName} `;
    setTaggedMember({ uid: msg.senderUid, name: msg.senderName });
    setChatInput((prev) => (prev.startsWith(tagPrefix) ? prev : `${tagPrefix}${prev}`));
    setLongPressMsg(null);
    window.setTimeout(() => {
      chatInputRef.current?.focus();
    }, 40);
  };

  // Upload Family Icon from Gallery
  const handlePickFamilyIcon = async (
    e: React.ChangeEvent<HTMLInputElement>,
    mode: 'create' | 'manage',
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const compressed = await compressAvatarForCloud(file, 55000);
      if (mode === 'create') {
        setNewFamIconUrl(compressed);
        onToast('Family photo selected!');
      } else {
        updateFamily(
          () => ({ iconUrl: compressed }),
          { text: `${user?.displayName || 'Leader'} updated the Family Icon photo!`, kind: 'manage' },
        );
        setEditField(null);
        onToast('Family icon updated from gallery!');
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to load photo.');
    }
  };

  // Create Family
  const handleCreateFamily = () => {
    if (!user) return onSignIn();
    const cleanName = newFamName.trim();
    if (!cleanName) return onToast('Enter a Family name first.');
    const cleanTag = (newFamTag.trim() || 'LIO').toUpperCase().slice(0, 4);
    const crest = CREST_GRADIENTS[selectedCrest] || CREST_GRADIENTS[0];
    const code = getNextSequentialFamilyId();
    updateFamily(
      () => ({
        joined: true,
        familyId: code,
        name: cleanName,
        tag: cleanTag,
        motto: newFamMotto.trim() || 'Voices together, loyalty forever.',
        iconUrl: newFamIconUrl || undefined,
        crestColorFrom: crest[0],
        crestColorTo: crest[1],
        level: 1,
        activeness: 0,
        weeklyActiveness: 0,
        weeklyRank: 1,
        growthPoints: 0,
        treasuryCoins: 600,
        familyCoins: 80,
        barrier: 12,
        stealingAttempts: 3,
        gachaCards: 2,
        role: 'Leader',
        rivals: [],
      }),
      { text: `${user.displayName} founded ${cleanName} [${cleanTag}]!`, kind: 'join' },
      {
        id: makeId('msg'),
        kind: 'system',
        senderName: 'System',
        text: `${user.displayName} founded ${cleanName} [${cleanTag}]! Starter pack: 600 Fund, 80 Family Lio Coin & 2 Gacha Cards.`,
        createdAt: Date.now(),
      },
    );
    if (onUpdateExtras) {
      onUpdateExtras((prev) => ({
        ...prev,
        stealAttempts: Math.max(prev.stealAttempts, 3),
      }));
    }
    setDraftName(cleanName);
    setDraftTag(cleanTag);
    onToast(`Family "${cleanName}" created!`);
  };

  // Donate Lio Coin into Family Fund
  const handleDonate = async () => {
    if (!user) return onSignIn();
    if (user.coins < donateAmount) {
      return onToast(`Need ${donateAmount.toLocaleString()} Lio Coin to donate.`);
    }
    setDonating(true);
    try {
      const actGain = Math.max(10, Math.floor(donateAmount / 50));
      const bonusCharm = Math.max(10, Math.floor(donateAmount / 10));
      await onSpendCoins(`Family Fund Donation (${family.name})`, donateAmount, bonusCharm);
      updateFamily(
        (f) => ({
          treasuryCoins: f.treasuryCoins + donateAmount,
          activeness: f.activeness + actGain * 10,
          weeklyActiveness: (f.weeklyActiveness ?? f.activeness) + actGain * 10,
          growthPoints: (f.growthPoints ?? 0) + actGain,
          dailyActiveness: Math.min(100, f.dailyActiveness + 20),
        }),
        {
          text: `${user.displayName} donated ${donateAmount.toLocaleString()} Lio Coin (+${actGain * 10} Activeness)`,
          kind: 'donate',
        },
        {
          id: makeId('msg'),
          kind: 'donate',
          senderUid: user.uid,
          senderName: user.displayName,
          senderPhoto: user.photoURL,
          text: `${user.displayName} donated ${donateAmount.toLocaleString()} Lio Coin to Family Fund. Fund +${donateAmount.toLocaleString()}`,
          meta: { amount: donateAmount },
          createdAt: Date.now(),
        },
      );
      if (onContributeActivity) {
        onContributeActivity({
          activenessDelta: actGain * 10,
          weeklyDelta: actGain * 10,
          growthDelta: actGain,
          treasuryDelta: donateAmount,
        });
      }
      setDonateOpen(false);
      onToast(`Donated ${donateAmount.toLocaleString()} Lio Coin to Family Fund!`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Donation failed.');
    } finally {
      setDonating(false);
    }
  };

  // Level Up Family (Requires BOTH Activeness checkpoint + Family Fund Lio Coin)
  const handleUpgradeLevel = () => {
    if (!nextLevelRow) return onToast('Already at max Family Lv.12!');
    const currentAct = family.activeness;
    if (currentAct < nextLevelRow.activenessReq) {
      return onToast(
        `Need ${nextLevelRow.activenessReq.toLocaleString()} Activeness (currently ${currentAct.toLocaleString()}).`,
      );
    }
    if (family.treasuryCoins < nextLevelRow.fundReq) {
      onToast(
        `Need ${nextLevelRow.fundReq.toLocaleString()} Lio Coin in Family Fund to level up.`,
      );
      setDonateOpen(true);
      return;
    }
    const bonusChests: FamilyChestItem[] = [
      { id: makeId('chest'), kind: nextLevelRow.level >= 8 ? 'super' : nextLevelRow.level >= 6 ? 'rare' : 'advanced', source: `Lv.${nextLevelRow.level} Upgrade`, createdAt: Date.now() },
    ];
    updateFamily(
      (f) => ({
        level: nextLevelRow.level,
        treasuryCoins: f.treasuryCoins - nextLevelRow.fundReq,
        chests: [...(f.chests ?? []), ...bonusChests],
      }),
      {
        text: `Family upgraded to Lv.${nextLevelRow.level}! Unlocked: ${nextLevelRow.rewards}`,
        kind: 'level',
      },
      {
        id: makeId('msg'),
        kind: 'system',
        senderName: 'System',
        text: `Congratulations! ${family.name} leveled up to Lv.${nextLevelRow.level}! (${nextLevelRow.rewards})`,
        createdAt: Date.now(),
      },
    );
    onToast(`Family upgraded to Lv.${nextLevelRow.level}!`);
  };

  // Cheer (+50 Activeness)
  const handleCheer = () => {
    if (!user) return onSignIn();
    updateFamily(
      (f) => ({
        activeness: f.activeness + 50,
        weeklyActiveness: (f.weeklyActiveness ?? f.activeness) + 50,
        growthPoints: (f.growthPoints ?? 0) + 5,
      }),
      { text: `${user.displayName} cheered for the family (+50 Activeness)!`, kind: 'task' },
      {
        id: makeId('msg'),
        kind: 'system',
        senderName: user.displayName,
        text: `${user.displayName} cheered for ${family.name}! Activeness +50`,
        createdAt: Date.now(),
      },
    );
    setPlusSheetOpen(false);
    onToast('Cheered! +50 Family Activeness');
  };

  // Send message inside Family Group Chat (synced live across all family members via Firestore)
  const handleSendChat = () => {
    if (!user) return onSignIn();
    const text = chatInput.trim();
    if (!text) return;
    const msgId = `fmsg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const targetTagName = taggedMember?.name;
    const targetTagUid = taggedMember?.uid;
    updateFamily(
      () => ({}),
      undefined,
      {
        id: msgId,
        kind: 'chat',
        senderUid: user.uid,
        senderName: user.displayName,
        senderPhoto: user.photoURL,
        senderCharmLevel: user.charmLevel,
        taggedName: targetTagName,
        taggedUid: targetTagUid,
        text,
        createdAt: Date.now(),
      },
    );
    void postFamilyChatMessage({
      familyId: activeCloudFamilyId,
      senderUid: user.uid,
      senderName: user.displayName,
      senderPhoto: user.photoURL,
      senderCharmLevel: user.charmLevel,
      taggedName: targetTagName,
      taggedUid: targetTagUid,
      text,
      kind: 'chat',
      customMessageId: msgId,
    }).catch((err) => {
      console.warn('Family chat cloud sync failed:', err);
    });
    setChatInput('');
    setTaggedMember(null);
    setEmojiTrayOpen(false);
  };

  // Send Gift inside Family Group Chat (supports Paid Gifts AND Free Gacha Gift Package)
  // 20 Lio Coin = 1 Activeness (e.g., 200 Lio Coin = 10 Activeness)
  const handleSendFamilyGift = async () => {
    if (!user) return onSignIn();

    if (giftPickerTab === 'package') {
      const pkgItem =
        giftPackage.find((p) => p.id === selectedPackageId) || giftPackage[0];
      if (!pkgItem || pkgItem.count <= 0) {
        return onToast('Your Gift Package is empty! Spin Gacha to win gifts.');
      }
      const sendQty = Math.min(giftQty, pkgItem.count);
      setSendingGift(true);
      try {
        const totalCharm = (pkgItem.charmValue || 30) * sendQty;
        const coinRef = (pkgItem.coinValue || 20) * sendQty;
        const actGain = Math.floor(coinRef / 20);
        const recipient =
          giftTarget?.name ||
          leaderboard.find((p) => p.uid !== user.uid)?.displayName ||
          user.displayName;

        if (onAwardCoins) {
          await onAwardCoins(
            `Family Package Gift: ${pkgItem.name} x${sendQty}`,
            0,
            totalCharm,
          );
        }
        if (onUpdateExtras) {
          onUpdateExtras((prev) => ({
            ...prev,
            giftPackage: prev.giftPackage
              .map((g) =>
                g.id === pkgItem.id ? { ...g, count: Math.max(0, g.count - sendQty) } : g,
              )
              .filter((g) => g.count > 0),
          }));
        }

        updateFamily(
          (f) => {
            const prevProg = f.taskProgress ?? taskProgress;
            return {
              activeness: f.activeness + actGain,
              weeklyActiveness: (f.weeklyActiveness ?? f.activeness) + actGain,
              growthPoints: (f.growthPoints ?? 0) + actGain,
              dailyActiveness: Math.min(100, f.dailyActiveness + 15),
              taskProgress: {
                ...prevProg,
                familyGiftsCount: prevProg.familyGiftsCount + sendQty,
                familyGiftsCoins: prevProg.familyGiftsCoins + coinRef,
                newMemberGift: prevProg.newMemberGift + 1,
              },
            };
          },
          {
            text: `${user.displayName} sent ${pkgItem.name} ×${sendQty} to ${recipient} (+${totalCharm} Charm)`,
            kind: 'gift',
          },
          {
            id: makeId('msg'),
            kind: 'gift',
            senderUid: user.uid,
            senderName: user.displayName,
            senderPhoto: user.photoURL,
            senderCharmLevel: user.charmLevel,
            text: 'Sent from Gacha Gift Package',
            meta: {
              giftName: pkgItem.name,
              giftEmoji: pkgItem.emoji,
              giftQty: sendQty,
              recipientUid: giftTarget?.uid,
              recipientName: recipient,
              charmGain: totalCharm,
              coinGain: 0,
            },
            createdAt: Date.now(),
          },
        );
        setGiftPickerOpen(false);
        setGiftTarget(null);
        onToast(
          `Sent ${pkgItem.name} ×${sendQty} to ${recipient}! +${totalCharm} Charm & +${actGain} Activeness`,
        );
      } catch (err) {
        onToast(err instanceof Error ? err.message : 'Gift failed.');
      } finally {
        setSendingGift(false);
      }
      return;
    }

    const totalCost = selectedGift.cost * giftQty;
    if (user.coins < totalCost) {
      return onToast(`Need ${totalCost.toLocaleString()} Lio Coin to send gift.`);
    }
    setSendingGift(true);
    try {
      const totalCharm = selectedGift.charm * giftQty;
      const actGain = Math.floor(totalCost / 20);
      const fallbackRecipient = leaderboard.find((p) => p.uid !== user.uid);
      const recipientUid = giftTarget?.uid || fallbackRecipient?.uid || user.uid;
      const recipient = giftTarget?.name || fallbackRecipient?.displayName || user.displayName;

      let receiverRewardCoins = 0;
      let receiverLuckPct = 0;
      if (onSendFamilyCoinGift) {
        const luckRes = await onSendFamilyCoinGift({
          giftId: selectedGift.id,
          giftName: selectedGift.name,
          quantity: giftQty,
          coinCost: totalCost,
          charmAwarded: totalCharm,
          recipientUid,
          recipientName: recipient,
        });
        receiverRewardCoins = luckRes.receiverRewardCoins;
        receiverLuckPct = luckRes.receiverLuckPct;
      } else {
        await onSpendCoins(`Family Gift: ${selectedGift.name} x${giftQty}`, totalCost, totalCharm);
      }

      const luckSuffix =
        receiverRewardCoins > 0
          ? ` · Lucky ${receiverLuckPct >= 200 ? 'DOUBLE (200%)' : `${receiverLuckPct}%`}: +${receiverRewardCoins.toLocaleString()} Coin!`
          : '';

      updateFamily(
        (f) => {
          const prevProg = f.taskProgress ?? taskProgress;
          return {
            activeness: f.activeness + actGain,
            weeklyActiveness: (f.weeklyActiveness ?? f.activeness) + actGain,
            growthPoints: (f.growthPoints ?? 0) + actGain,
            dailyActiveness: Math.min(100, f.dailyActiveness + 15),
            taskProgress: {
              ...prevProg,
              familyGiftsCount: prevProg.familyGiftsCount + giftQty,
              familyGiftsCoins: prevProg.familyGiftsCoins + totalCost,
              newMemberGift: prevProg.newMemberGift + 1,
            },
          };
        },
        {
          text: `${user.displayName} sent ${selectedGift.name} ×${giftQty} to ${recipient} (+${totalCharm} Charm${luckSuffix})`,
          kind: 'gift',
        },
        {
          id: makeId('msg'),
          kind: 'gift',
          senderUid: user.uid,
          senderName: user.displayName,
          senderPhoto: user.photoURL,
          senderCharmLevel: user.charmLevel,
          text: selectedGift.tagline,
          meta: {
            giftTypeId: selectedGift.catalogGiftId,
            giftName: selectedGift.name,
            giftEmoji: selectedGift.emoji,
            giftQty,
            recipientUid,
            recipientName: recipient,
            charmGain: totalCharm,
            coinGain: receiverRewardCoins,
            luckPct: receiverLuckPct,
          },
          createdAt: Date.now(),
        },
      );
      setGiftPickerOpen(false);
      setGiftTarget(null);
      setFamilyCombo({
        gift: selectedGift,
        recipientUid,
        recipientName: recipient,
        count: giftQty,
      });
      onToast(
        receiverRewardCoins > 0
          ? `Sent ${selectedGift.name} ×${giftQty}! ${recipient} ko ${receiverLuckPct >= 200 ? 'DOUBLE (200%)' : `${receiverLuckPct}%`} luck se +${receiverRewardCoins.toLocaleString()} Lio Coin mile!`
          : `Sent ${selectedGift.name} ×${giftQty} to ${recipient}! +${totalCharm} Charm & +${actGain} Activeness`,
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gift failed.');
    } finally {
      setSendingGift(false);
    }
  };

  const handleFamilyComboTap = async () => {
    if (!familyCombo || familyComboSending || !user) return;
    const totalCost = familyCombo.gift.cost;
    if (user.coins < totalCost) {
      onToast(`Need ${totalCost.toLocaleString()} Lio Coin for combo! Visit Top-Up.`);
      setFamilyCombo(null);
      return;
    }
    setFamilyComboSending(true);
    try {
      const totalCharm = familyCombo.gift.charm;
      const actGain = Math.max(1, Math.floor(totalCost / 20));
      let receiverRewardCoins = 0;
      let receiverLuckPct = 0;
      if (onSendFamilyCoinGift) {
        const luckRes = await onSendFamilyCoinGift({
          giftId: familyCombo.gift.id,
          giftName: familyCombo.gift.name,
          quantity: 1,
          coinCost: totalCost,
          charmAwarded: totalCharm,
          recipientUid: familyCombo.recipientUid,
          recipientName: familyCombo.recipientName,
        });
        receiverRewardCoins = luckRes.receiverRewardCoins;
        receiverLuckPct = luckRes.receiverLuckPct;
      } else {
        await onSpendCoins(`Family Gift: ${familyCombo.gift.name}`, totalCost, totalCharm);
      }
      const nextCount = familyCombo.count + 1;
      setFamilyCombo((prev) => (prev ? { ...prev, count: nextCount } : null));

      const luckSuffix =
        receiverRewardCoins > 0
          ? ` · Lucky ${receiverLuckPct >= 200 ? 'DOUBLE (200%)' : `${receiverLuckPct}%`}: +${receiverRewardCoins.toLocaleString()} Coin!`
          : '';

      updateFamily(
        (f) => {
          const prevProg = f.taskProgress ?? taskProgress;
          return {
            activeness: f.activeness + actGain,
            weeklyActiveness: (f.weeklyActiveness ?? f.activeness) + actGain,
            growthPoints: (f.growthPoints ?? 0) + actGain,
            dailyActiveness: Math.min(100, f.dailyActiveness + 15),
            taskProgress: {
              ...prevProg,
              familyGiftsCount: prevProg.familyGiftsCount + 1,
              familyGiftsCoins: prevProg.familyGiftsCoins + totalCost,
            },
          };
        },
        {
          text: `${user.displayName} sent ${familyCombo.gift.name} combo x${nextCount} to ${familyCombo.recipientName} (+${totalCharm} Charm${luckSuffix})`,
          kind: 'gift',
        },
        {
          id: makeId('msg'),
          senderUid: user.uid,
          senderName: user.displayName,
          text: `Combo x${nextCount} ${familyCombo.gift.emoji} ${familyCombo.gift.name} sent to ${familyCombo.recipientName}! (+${totalCharm} Charm${luckSuffix})`,
          kind: 'gift',
          meta: {
            giftTypeId: familyCombo.gift.catalogGiftId,
            giftName: familyCombo.gift.name,
            giftEmoji: familyCombo.gift.emoji,
            giftQty: 1,
            recipientUid: familyCombo.recipientUid,
            recipientName: familyCombo.recipientName,
            charmGain: totalCharm,
            coinGain: receiverRewardCoins,
            luckPct: receiverLuckPct,
          },
          createdAt: Date.now(),
        },
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Combo gift failed.');
    } finally {
      setFamilyComboSending(false);
    }
  };

  // Claim Weekly Activeness Chest
  const handleClaimWeeklyMilestone = (target: number, label: string, kinds: ChestKind[], minLevel: number) => {
    if (family.level < minLevel) return onToast(`Reach Lv.${minLevel} to unlock ${label} milestone.`);
    if (weeklyAct < target) return onToast(`Need ${label} Weekly Activeness first.`);
    if (family.claimedWeeklyChests.includes(target)) return onToast('Already claimed this week.');
    const added: FamilyChestItem[] = kinds.map((k) => ({
      id: makeId('chest'),
      kind: k,
      source: `Weekly ${label}`,
      createdAt: Date.now(),
    }));
    updateFamily(
      (f) => ({
        claimedWeeklyChests: [...f.claimedWeeklyChests, target],
        chests: [...(f.chests ?? []), ...added],
      }),
      { text: `${user?.displayName || 'Leader'} claimed ${label} Weekly Chests (${kinds.length})!`, kind: 'chest' },
    );
    onToast(`Unlocked ${kinds.length} chest(s)! Tap Treasury to open.`);
  };

  // Open a Treasury Chest
  const handleOpenChest = (chest: FamilyChestItem) => {
    const meta = CHEST_META[chest.kind];
    const coins = Math.floor(meta.coinsMin + Math.random() * (meta.coinsMax - meta.coinsMin));
    const silver = Math.floor(meta.silverMin + Math.random() * (meta.silverMax - meta.silverMin));
    updateFamily(
      (f) => ({
        chests: (f.chests ?? []).filter((c) => c.id !== chest.id),
        treasuryCoins: f.treasuryCoins + coins,
        familyCoins: (f.familyCoins ?? 0) + silver,
        barrier: (f.barrier ?? 10) + meta.barrier,
        stealingAttempts: (f.stealingAttempts ?? 2) + meta.steal,
      }),
      {
        text: `Opened ${meta.label}: +${coins} Fund, +${silver} Family Lio Coin, +${meta.barrier} Barrier`,
        kind: 'chest',
      },
    );
    if (meta.steal > 0 && onUpdateExtras) {
      onUpdateExtras((prev) => ({
        ...prev,
        stealAttempts: prev.stealAttempts + meta.steal,
      }));
    }
    setChestResult({ label: meta.label, coins, silver, barrier: meta.barrier, steal: meta.steal });
  };

  // Family Gacha Spin:
  // - Coins deducted from spinning user's own Lio Coin balance (NOT Family Fund)
  // - Gift items -> User Gift Package
  // - Other cosmetics -> User Inventory
  // - Lio Coin wins -> Spinning user's Lio Coin account
  // - Barrier -> Family Barrier
  // - Steal attempts -> Spinning user's Steal count
  const handleGachaSpin = async (
    tier: 'medium' | 'advanced' | 'super',
    mode: 'free' | 'card' | 'coins',
    count: 1 | 10,
  ): Promise<GachaRewardItem[]> => {
    const cfg = GACHA_TIERS[tier];
    const coinCost = count === 10 ? cfg.fundCost * 9 : cfg.fundCost;

    if (mode === 'coins') {
      if (!user) {
        onSignIn();
        return [];
      }
      if (user.coins < coinCost) {
        onToast(`Need ${coinCost.toLocaleString()} Lio Coin in your account.`);
        return [];
      }
      try {
        await onSpendCoins(`${cfg.label} ×${count}`, coinCost, 0);
      } catch (err) {
        onToast(err instanceof Error ? err.message : 'Could not deduct Lio Coin.');
        return [];
      }
    }

    const rollDynamicCoinAmount = () => {
      const r = Math.random();
      if (r < 0.05) return 588;
      if (r < 0.25) return 288;
      return 20;
    };

    const pool = FAMILY_GACHA_REWARDS.filter((r) => (tier === 'super' ? true : r.tier === 'all'));
    const totalWeight = pool.reduce((sum, item) => sum + item.weight, 0);
    const results: GachaRewardItem[] = [];
    for (let i = 0; i < count; i++) {
      let roll = Math.random() * totalWeight;
      let picked = pool[0];
      for (const item of pool) {
        roll -= item.weight;
        if (roll <= 0) {
          picked = item;
          break;
        }
      }
      if (picked.category === 'lio_coin' || picked.category === 'silver_coin') {
        const dynamicAmt = rollDynamicCoinAmount();
        results.push({
          ...picked,
          amount: dynamicAmt,
          name:
            picked.category === 'lio_coin'
              ? `Lio Coin ×${dynamicAmt}`
              : `Family Coin ×${dynamicAmt}`,
        });
      } else {
        results.push({ ...picked });
      }
    }

    const now = new Date();
    const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

    let totalLioWon = 0;
    let totalStealWon = 0;
    const wonGiftItems: GachaRewardItem[] = [];
    const wonInventoryItems: GachaRewardItem[] = [];

    for (const won of results) {
      if (won.category === 'lio_coin') {
        totalLioWon += won.amount;
      } else if (won.category === 'steal') {
        totalStealWon += won.amount;
      } else if (won.category === 'gift') {
        wonGiftItems.push(won);
      } else if (
        won.category === 'frame' ||
        won.category === 'ring' ||
        won.category === 'entry' ||
        won.category === 'room_bubble' ||
        won.category === 'chat_bubble' ||
        won.category === 'moments_card' ||
        won.category === 'title'
      ) {
        wonInventoryItems.push(won);
      }
    }

    if (totalLioWon > 0 && onAwardCoins) {
      try {
        await onAwardCoins(`${cfg.label} Lio Coin Win`, totalLioWon, 0);
      } catch (err) {
        console.warn('Could not credit Gacha Lio Coin win:', err);
      }
    }

    if (
      onUpdateExtras &&
      (totalStealWon > 0 || wonGiftItems.length > 0 || wonInventoryItems.length > 0)
    ) {
      onUpdateExtras((prev) => {
        const nextPkg: UserGiftPackageItem[] = [...(prev.giftPackage ?? [])];
        for (const g of wonGiftItems) {
          const idx = nextPkg.findIndex((p) => p.id === g.id);
          if (idx >= 0) {
            nextPkg[idx] = { ...nextPkg[idx], count: nextPkg[idx].count + g.amount };
          } else {
            nextPkg.push({
              id: g.id,
              name: g.name,
              emoji: g.emoji,
              coinValue: g.coinValue ?? 50,
              charmValue: g.charmValue ?? 75,
              count: g.amount,
              obtainedAt: Date.now(),
            });
          }
        }

        const nextInv: UserInventoryItem[] = [...(prev.inventoryItems ?? [])];
        for (const inv of wonInventoryItems) {
          const cat = inv.category as UserInventoryCategory;
          const idx = nextInv.findIndex((item) => item.id === inv.id);
          if (idx >= 0) {
            nextInv[idx] = { ...nextInv[idx], count: nextInv[idx].count + inv.amount };
          } else {
            nextInv.push({
              id: inv.id,
              name: inv.name,
              emoji: inv.emoji,
              category: cat,
              count: inv.amount,
              obtainedAt: Date.now(),
            });
          }
        }

        return {
          ...prev,
          stealAttempts: prev.stealAttempts + totalStealWon,
          giftPackage: nextPkg,
          inventoryItems: nextInv,
        };
      });
    }

    updateFamily(
      (f) => {
        const prevProg = f.taskProgress ?? taskProgress;
        const nextChests = [...(f.chests ?? [])];
        let nextSilver = f.familyCoins ?? 0;
        const nextCards =
          mode === 'card'
            ? Math.max(0, (f.gachaCards ?? 0) - (count === 10 ? 18 : 2))
            : f.gachaCards ?? 0;
        let nextBarrier = f.barrier ?? 10;

        for (const won of results) {
          if (won.category === 'silver_coin') nextSilver += won.amount;
          else if (won.category === 'barrier') nextBarrier += won.amount;
          else if (won.category === 'chest' && won.chestKind) {
            nextChests.push({
              id: makeId('chest'),
              kind: won.chestKind,
              source: cfg.label,
              createdAt: Date.now(),
            });
          }
        }

        return {
          lastFreeGachaDay: mode === 'free' ? todayKey : f.lastFreeGachaDay,
          gachaCards: nextCards,
          familyCoins: nextSilver,
          barrier: nextBarrier,
          chests: nextChests,
          taskProgress: {
            ...prevProg,
            gachaSpins: prevProg.gachaSpins + count,
          },
        };
      },
      {
        text:
          count === 1
            ? `${user?.displayName || 'Member'} drew ${results[0].name} from ${cfg.label}!`
            : `${user?.displayName || 'Member'} rolled ×10 in ${cfg.label}!`,
        kind: 'gacha',
      },
    );

    return results;
  };

  // Steal / Break Rival Barrier (uses spinning user's stealAttempts)
  const handleSteal = (rivalId: string) => {
    if (stealingAttempts <= 0) return onToast('No Stealing Attempts left! Buy more with Family Lio Coin.');
    const target = rivals.find((r) => r.id === rivalId);
    if (!target) return;

    const hasBarrier = target.barrier > 0;
    const stolenAmt = hasBarrier ? 0 : Math.min(target.fund, Math.floor(180 + Math.random() * 240));

    if (onUpdateExtras) {
      onUpdateExtras((prev) => ({
        ...prev,
        stealAttempts: Math.max(0, prev.stealAttempts - 1),
      }));
    }

    updateFamily(
      (f) => {
        const currentRivals = (f.rivals ?? []).filter((r) => !r.id.startsWith('rival_'));
        const nextRivals = currentRivals.map((r) =>
          r.id === rivalId
            ? {
                ...r,
                barrier: hasBarrier ? Math.max(0, r.barrier - 1) : 0,
                fund: hasBarrier ? r.fund : Math.max(0, r.fund - stolenAmt),
              }
            : r,
        );
        return {
          stealingAttempts: Math.max(0, (f.stealingAttempts ?? 0) - 1),
          treasuryCoins: f.treasuryCoins + stolenAmt,
          rivals: nextRivals,
        };
      },
      {
        text: hasBarrier
          ? `Stolen! ${target.name} Barrier -1!`
          : `Raided ${target.name}! Stole ${stolenAmt} Lio Coin into Family Fund!`,
        kind: 'steal',
      },
      {
        id: makeId('msg'),
        kind: 'steal',
        senderName: user?.displayName || 'Raider',
        text: hasBarrier ? `Stolen! ${target.name} Barrier -1` : `Raided ${target.name}! +${stolenAmt} Fund`,
        meta: {
          rivalName: target.name,
          barrierDelta: hasBarrier ? -1 : 0,
          stolenCoins: stolenAmt,
        },
        createdAt: Date.now(),
      },
    );
    if (onStealRemoteFamily) {
      onStealRemoteFamily(rivalId, hasBarrier, stolenAmt);
    }
    onToast(
      hasBarrier
        ? `Hit ${target.name}! Barrier -1!`
        : `Stole ${stolenAmt} Lio Coin from ${target.name}!`,
    );
  };

  const handleBuyStealAttempt = () => {
    if (silverCoins < 40) return onToast('Need 40 Family Lio Coin (silver) to buy 1 attempt.');
    if (onUpdateExtras) {
      onUpdateExtras((prev) => ({
        ...prev,
        stealAttempts: prev.stealAttempts + 1,
      }));
    }
    updateFamily(
      (f) => ({
        familyCoins: (f.familyCoins ?? 0) - 40,
        stealingAttempts: (f.stealingAttempts ?? 0) + 1,
      }),
      { text: `${user?.displayName || 'Member'} bought +1 Stealing Attempt using 40 Family Lio Coin.`, kind: 'shop' },
    );
    onToast('+1 Stealing Attempt added to your account!');
  };

  // Family Shop purchase (uses SILVER Family Lio Coin)
  const handleShopBuy = (item: FamilyShopItem) => {
    if (silverCoins < item.silverPrice) {
      return onToast(`Need ${item.silverPrice} silver Family Lio Coin.`);
    }
    if (item.itemKind === 'steal' && onUpdateExtras) {
      onUpdateExtras((prev) => ({
        ...prev,
        stealAttempts: prev.stealAttempts + item.amount,
      }));
    } else if (
      (item.itemKind === 'frame' ||
        item.itemKind === 'ring' ||
        item.itemKind === 'entry' ||
        item.itemKind === 'room_bubble' ||
        item.itemKind === 'chat_bubble') &&
      onUpdateExtras
    ) {
      onUpdateExtras((prev) => {
        const nextInv = [...(prev.inventoryItems ?? [])];
        const idx = nextInv.findIndex((i) => i.id === item.id);
        if (idx >= 0) {
          nextInv[idx] = { ...nextInv[idx], count: nextInv[idx].count + item.amount };
        } else {
          nextInv.push({
            id: item.id,
            name: item.name,
            emoji: item.emoji,
            category: item.itemKind as UserInventoryCategory,
            count: item.amount,
            obtainedAt: Date.now(),
          });
        }
        return { ...prev, inventoryItems: nextInv };
      });
    }

    updateFamily(
      (f) => {
        const nextChests = [...(f.chests ?? [])];
        let nextBarrier = f.barrier ?? 10;
        let nextSteal = f.stealingAttempts ?? 2;
        let nextCards = f.gachaCards ?? 1;

        if (item.itemKind === 'barrier') nextBarrier += item.amount;
        else if (item.itemKind === 'steal') nextSteal += item.amount;
        else if (item.itemKind === 'gacha_card') nextCards += item.amount;
        else if (item.itemKind === 'chest' && item.chestKind) {
          nextChests.push({ id: makeId('chest'), kind: item.chestKind, source: 'Family Shop', createdAt: Date.now() });
        }

        return {
          familyCoins: (f.familyCoins ?? 0) - item.silverPrice,
          barrier: nextBarrier,
          stealingAttempts: nextSteal,
          gachaCards: nextCards,
          chests: nextChests,
        };
      },
      { text: `Bought ${item.name} from Family Shop (${item.silverPrice} Family Lio Coin).`, kind: 'shop' },
    );
    onToast(`Purchased ${item.name}!`);
  };

  // Claim / Action on Family Tasks
  const getTaskProgressVal = (id: string): number => {
    switch (id) {
      case 'got_luck':
        return taskProgress.gachaSpins;
      case 'win_gold_10k':
        return taskProgress.gameGoldWon;
      case 'gacha_expert':
        return taskProgress.gachaSpins;
      case 'family_gifts_3':
        return taskProgress.familyGiftsCount;
      case 'family_gifts_100k':
        return taskProgress.familyGiftsCoins;
      case 'gift_new_member':
        return taskProgress.newMemberGift;
      case 'play_with_family_1':
      case 'play_with_family_3':
        return taskProgress.gameRounds;
      default:
        return 0;
    }
  };

  const handleTaskButton = (taskId: string) => {
    const task = FAMILY_TASKS.find((t) => t.id === taskId);
    if (!task) return;
    if (claimedTaskIds.includes(taskId)) return;
    const progress = getTaskProgressVal(taskId);
    if (progress >= task.target) {
      updateFamily(
        (f) => ({
          claimedTaskIds: [...(f.claimedTaskIds ?? []), taskId],
          familyCoins: (f.familyCoins ?? 0) + task.silverReward,
          treasuryCoins: f.treasuryCoins + task.fundReward,
          growthPoints: (f.growthPoints ?? 0) + task.growthReward,
          activeness: f.activeness + task.growthReward * 10,
          weeklyActiveness: (f.weeklyActiveness ?? f.activeness) + task.growthReward * 10,
        }),
        {
          text: `Claimed "${task.title}" (+${task.silverReward} silver coin, +${task.fundReward} Fund, +${task.growthReward} Growth)`,
          kind: 'task',
        },
      );
      onToast(`Claimed! +${task.silverReward} Family Lio Coin, +${task.fundReward} Fund, +${task.growthReward} Growth`);
      return;
    }
    if (task.action === 'gacha') setGachaOpen(true);
    else if (task.action === 'chat_gift') {
      setViewMode('chat');
      setGiftPickerOpen(true);
    } else if (task.action === 'rooms' || task.action === 'game') {
      updateFamily((f) => ({
        taskProgress: {
          ...(f.taskProgress ?? taskProgress),
          gameRounds: (f.taskProgress?.gameRounds ?? 0) + 1,
          gameGoldWon: (f.taskProgress?.gameGoldWon ?? 0) + 2500,
        },
      }));
      onOpenRooms();
    }
  };

  // Manage Save (Title = 1000 Lio Coin, Family Sign = 2000 Lio Coin)
  const handleSaveManageField = async () => {
    if (!editField) return;
    if (editField === 'name') {
      const nextName = draftName.trim();
      if (!nextName) return;
      if (nextName !== family.name) {
        if (!user) return onSignIn();
        if (user.coins < 1000) return onToast('Changing Family Title costs 1,000 Lio Coin.');
        try {
          await onSpendCoins('Family Title Change', 1000, 0);
        } catch (err) {
          return onToast(err instanceof Error ? err.message : 'Payment failed.');
        }
      }
      updateFamily(() => ({ name: nextName }), { text: `Family title changed to ${nextName}.`, kind: 'manage' });
      onToast('Family Title updated!');
    } else if (editField === 'tag') {
      const nextTag = draftTag.trim().toUpperCase().slice(0, 4);
      if (!nextTag) return;
      if (nextTag !== family.tag) {
        if (!user) return onSignIn();
        if (user.coins < 2000) return onToast('Changing Family Sign costs 2,000 Lio Coin.');
        try {
          await onSpendCoins('Family Sign Change', 2000, 0);
        } catch (err) {
          return onToast(err instanceof Error ? err.message : 'Payment failed.');
        }
      }
      updateFamily(() => ({ tag: nextTag }), { text: `Family Sign changed to [${nextTag}].`, kind: 'manage' });
      onToast('Family Sign updated!');
    } else if (editField === 'intro') {
      updateFamily(
        () => ({ announcement: draftIntro.trim() || family.announcement }),
        { text: 'Family Introduction / Announcement updated.', kind: 'manage' },
      );
      onToast('Introduction saved!');
    }
    setEditField(null);
  };

  // Filtered Members List (prioritize real members matching this family's familyId)
  const [memberRoleOverrides, setMemberRoleOverrides] = useState<Record<string, 'Leader' | 'Co-Leader' | 'Elite' | 'Member'>>({});
  const [roleManagementOpen, setRoleManagementOpen] = useState(false);
  const [roleManageSearch, setRoleManageSearch] = useState('');
  const [transferTarget, setTransferTarget] = useState<{ uid: string; displayName: string } | null>(null);

  const roleQuota = useMemo(() => getFamilyRoleQuota(family.level), [family.level]);

  const allFamilyMembers = useMemo(() => {
    const famId = family.familyId;
    const realFamMembers = famId ? leaderboard.filter((m) => m.familyId === famId) : [];
    const base = realFamMembers.length > 0 ? realFamMembers : leaderboard;

    // Leader UID determination (Family me sirf 1 leader hoga):
    const actualLeaderUid =
      effectiveLeaderUid ||
      Object.keys(memberRoleOverrides).find((k) => memberRoleOverrides[k] === 'Leader') ||
      (family.memberRoles && Object.keys(family.memberRoles).find((k) => family.memberRoles?.[k] === 'Leader')) ||
      (base[0]?.uid ?? null);

    const savedRoles = family.memberRoles || {};

    const mapped = base.map((m, idx) => {
      const score =
        memberMetric === 'coin'
          ? m.charmPoints + (memberRankTab === 'send' ? 120 : memberRankTab === 'receive' ? 90 : 200)
          : Math.floor(m.charmPoints / 4);
      return {
        ...m,
        score,
        baseIndex: idx,
      };
    }).sort((a, b) => b.score - a.score);

    // Track assigned counts for non-leader roles
    let coLeaderAssigned = 0;
    let eliteAssigned = 0;

    // First pass: account for explicit assignments
    mapped.forEach((m) => {
      if (m.uid === actualLeaderUid) return;
      const explicit = memberRoleOverrides[m.uid] || savedRoles[m.uid];
      if (explicit === 'Co-Leader') coLeaderAssigned++;
      if (explicit === 'Elite') eliteAssigned++;
    });

    return mapped.map((m) => {
      if (m.uid === actualLeaderUid) {
        return {
          ...m,
          roleLabel: 'Leader' as const,
        };
      }

      const explicit = memberRoleOverrides[m.uid] || savedRoles[m.uid];
      if (explicit && explicit !== 'Leader') {
        return {
          ...m,
          roleLabel: explicit,
        };
      }

      // Default role fallback up to level quota
      if (coLeaderAssigned < roleQuota.maxCoLeaders) {
        coLeaderAssigned++;
        return {
          ...m,
          roleLabel: 'Co-Leader' as const,
        };
      }

      if (eliteAssigned < roleQuota.maxElites) {
        eliteAssigned++;
        return {
          ...m,
          roleLabel: 'Elite' as const,
        };
      }

      return {
        ...m,
        roleLabel: 'Member' as const,
      };
    });
  }, [
    leaderboard,
    memberMetric,
    memberRankTab,
    family.familyId,
    family.memberRoles,
    effectiveLeaderUid,
    memberRoleOverrides,
    roleQuota.maxCoLeaders,
    roleQuota.maxElites,
  ]);

  const coLeaderCount = useMemo(
    () => allFamilyMembers.filter((m) => m.roleLabel === 'Co-Leader').length,
    [allFamilyMembers]
  );
  const eliteCount = useMemo(
    () => allFamilyMembers.filter((m) => m.roleLabel === 'Elite').length,
    [allFamilyMembers]
  );

  const membersList = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    if (!q) return allFamilyMembers;
    return allFamilyMembers.filter((m) => m.displayName.toLowerCase().includes(q));
  }, [allFamilyMembers, memberSearch]);

  const roleManageFiltered = useMemo(() => {
    const q = roleManageSearch.trim().toLowerCase();
    if (!q) return allFamilyMembers;
    return allFamilyMembers.filter((m) => m.displayName.toLowerCase().includes(q));
  }, [allFamilyMembers, roleManageSearch]);

  const handleSetRole = (
    targetUid: string,
    targetName: string,
    nextRole: 'Co-Leader' | 'Elite' | 'Member',
  ) => {
    if (!isLeader) {
      onToast('Only the Family Leader can appoint Co-Leaders or Elites.');
      return;
    }
    const currentMember = allFamilyMembers.find((m) => m.uid === targetUid);
    const currentRole = currentMember?.roleLabel;
    if (currentRole === nextRole) return;

    if (nextRole === 'Co-Leader') {
      if (roleQuota.maxCoLeaders === 0) {
        onToast(`Level ${family.level} family me Co-Leader nahi ban sakte. (Level 2+ required)`);
        return;
      }
      if (coLeaderCount >= roleQuota.maxCoLeaders && currentRole !== 'Co-Leader') {
        onToast(`Co-Leader quota full (${coLeaderCount}/${roleQuota.maxCoLeaders}) for Level ${family.level}!`);
        return;
      }
    }

    if (nextRole === 'Elite') {
      if (eliteCount >= roleQuota.maxElites && currentRole !== 'Elite') {
        onToast(`Elite quota full (${eliteCount}/${roleQuota.maxElites}) for Level ${family.level}!`);
        return;
      }
    }

    setMemberRoleOverrides((prev) => ({
      ...prev,
      [targetUid]: nextRole,
    }));

    updateFamily(
      (prev) => ({
        memberRoles: {
          ...(prev.memberRoles || {}),
          [targetUid]: nextRole,
        },
      }),
      {
        text: `🎖️ ${targetName} ko family me ${nextRole} banaya gaya!`,
        kind: 'manage',
      },
      {
        id: makeId('chat_role'),
        kind: 'system',
        senderName: 'System',
        text: `🎖️ ${targetName} is now a family ${nextRole}!`,
        createdAt: Date.now(),
      },
    );

    onToast(`${targetName} ko ${nextRole} bana diya gaya!`);
  };

  const handleTransferLeadership = (targetUid: string, targetName: string) => {
    if (!isLeader) {
      onToast('Only the Family Leader can transfer leadership.');
      return;
    }
    const currentLeaderMember = allFamilyMembers.find((m) => m.roleLabel === 'Leader');
    const myUid = user?.uid || currentLeaderMember?.uid || 'leader_user';
    const target = allFamilyMembers.find((m) => m.uid === targetUid);
    if (!target) return;

    // Check if former leader can become Co-Leader
    const otherCoLeaders = allFamilyMembers.filter((m) => m.roleLabel === 'Co-Leader' && m.uid !== targetUid && m.uid !== myUid).length;
    const formerLeaderNextRole: 'Co-Leader' | 'Member' =
      otherCoLeaders < roleQuota.maxCoLeaders && roleQuota.maxCoLeaders > 0 ? 'Co-Leader' : 'Member';

    setMemberRoleOverrides((prev) => ({
      ...prev,
      [targetUid]: 'Leader',
      [myUid]: formerLeaderNextRole,
    }));

    updateFamily(
      (prev) => ({
        role: user?.uid === myUid ? formerLeaderNextRole : prev.role,
        leaderUid: targetUid,
        memberRoles: {
          ...(prev.memberRoles || {}),
          [targetUid]: 'Leader',
          [myUid]: formerLeaderNextRole,
        },
      }),
      {
        text: `👑 Family Leadership ${targetName} ko transfer ki gayi!`,
        kind: 'manage',
      },
      {
        id: makeId('chat_transfer'),
        kind: 'system',
        senderName: 'System',
        text: `👑 ${targetName} is now the Family Leader!`,
        createdAt: Date.now(),
      },
    );

    setTransferTarget(null);
    onToast(`Leadership ${targetName} ko transfer ho gayi!`);
  };

  // ========== NOT JOINED ONBOARDING ==========
  if (!family.joined) {
    return (
      <div className="fixed inset-0 z-50 overflow-y-auto bg-[#F5F6FA] text-[#1E1E2E] pb-24">
        <header className="sticky top-0 z-20 h-14 px-4 bg-white border-b border-[#EEF0F4] flex items-center justify-between">
          <button
            type="button"
            onClick={onBack}
            className="w-9 h-9 rounded-full hover:bg-[#F3F4F6] flex items-center justify-center text-[#374151] cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-[17px] font-extrabold">Family</h1>
          <button
            type="button"
            onClick={() => setBenefitsOpen(true)}
            className="px-2.5 py-1 rounded-full bg-[#FEF3C7] text-[#B45309] text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5" />
            Rules
          </button>
        </header>

        <div className="max-w-lg mx-auto p-4 space-y-4">
          <div className="rounded-3xl bg-white p-6 shadow-sm border border-[#EEF0F4] space-y-5">
            <div className="flex flex-col items-center text-center gap-3">
              <label className="relative cursor-pointer group">
                <div
                  className="w-20 h-20 rounded-full overflow-hidden flex items-center justify-center text-white shadow-lg ring-4 ring-[#DBEAFE]"
                  style={{
                    background: newFamIconUrl
                      ? undefined
                      : `linear-gradient(135deg, ${CREST_GRADIENTS[selectedCrest][0]}, ${CREST_GRADIENTS[selectedCrest][1]})`,
                  }}
                >
                  {newFamIconUrl ? (
                    <img
                      src={newFamIconUrl}
                      alt="Family Icon"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Shield className="w-10 h-10" />
                  )}
                </div>
                <span className="mt-1.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#EFF6FF] text-[#1D4ED8] text-[10px] font-extrabold">
                  <ImageIcon className="w-3 h-3" />
                  {newFamIconUrl ? 'Change Photo' : 'Gallery Photo'}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handlePickFamilyIcon(e, 'create')}
                  className="sr-only"
                />
              </label>
              <div>
                <h2 className="text-xl font-extrabold">Create Your Family</h2>
                <p className="text-xs text-[#64748B] mt-1">
                  Unlock pinned Family Group Chat, Tasks, Activeness Chests, Silver Family Lio Coin, Gacha &amp; Barrier Steal!
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-bold text-[#475569] block mb-1">Family Name</label>
                <input
                  value={newFamName}
                  onChange={(e) => setNewFamName(e.target.value)}
                  placeholder="e.g. FRIENDS ARMY"
                  maxLength={28}
                  className="w-full h-11 px-3.5 rounded-xl bg-[#F5F6FA] text-sm text-[#1E1E2E] focus:outline-none focus:ring-2 focus:ring-[#2DD4BF]"
                />
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="text-xs font-bold text-[#475569] block mb-1">Tag (4 max)</label>
                  <input
                    value={newFamTag}
                    onChange={(e) => setNewFamTag(e.target.value.toUpperCase().slice(0, 4))}
                    maxLength={4}
                    className="w-full h-11 px-3 rounded-xl bg-[#F5F6FA] text-sm font-extrabold uppercase focus:outline-none"
                  />
                </div>
                <div className="col-span-2">
                  <label className="text-xs font-bold text-[#475569] block mb-1">Motto</label>
                  <input
                    value={newFamMotto}
                    onChange={(e) => setNewFamMotto(e.target.value)}
                    maxLength={60}
                    className="w-full h-11 px-3 rounded-xl bg-[#F5F6FA] text-sm focus:outline-none"
                  />
                </div>
              </div>
              <div className="flex items-center gap-2.5 pt-1">
                {CREST_GRADIENTS.map(([from, to], idx) => (
                  <button
                    key={from}
                    type="button"
                    onClick={() => setSelectedCrest(idx)}
                    className={`w-9 h-9 rounded-full cursor-pointer ${
                      selectedCrest === idx ? 'ring-2 ring-offset-2 ring-[#10B981]' : 'opacity-75'
                    }`}
                    style={{ background: `linear-gradient(135deg, ${from}, ${to})` }}
                  />
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={handleCreateFamily}
              className="w-full min-h-[48px] rounded-full bg-gradient-to-r from-[#2DD4BF] to-[#10B981] text-white text-sm font-extrabold shadow-md cursor-pointer"
            >
              Create Family (Free Starter Pack)
            </button>
          </div>

          {/* DISCOVER & JOIN EXISTING MULTIPLAYER FAMILIES */}
          <div className="rounded-3xl bg-white p-5 shadow-sm border border-[#EEF0F4] space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-extrabold text-[#1E1E2E]">Discover &amp; Join Families</h2>
                <p className="text-[11px] text-[#64748B]">
                  {remoteFamilies.length > 0
                    ? `${remoteFamilies.length} active famil${remoteFamilies.length === 1 ? 'y' : 'ies'} available across Lio Play`
                    : 'No public families created yet — create the first one above!'}
                </p>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-[#ECFDF5] text-[#059669] text-[10px] font-extrabold shrink-0">
                Live Sync
              </span>
            </div>

            {remoteFamilies.length > 0 && (
              <>
                <div className="relative">
                  <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={familyDiscoverSearch}
                    onChange={(e) => setFamilyDiscoverSearch(e.target.value)}
                    placeholder="Search family name or tag..."
                    className="w-full h-10 pl-9 pr-3 rounded-xl bg-[#F5F6FA] text-xs text-[#1E1E2E] focus:outline-none focus:ring-2 focus:ring-[#2DD4BF]"
                  />
                </div>

                <div className="space-y-2.5">
                  {remoteFamilies
                    .filter((rf) => {
                      const q = familyDiscoverSearch.trim().toLowerCase();
                      if (!q) return true;
                      return (
                        rf.name.toLowerCase().includes(q) ||
                        rf.tag.toLowerCase().includes(q) ||
                        (rf.leaderName || '').toLowerCase().includes(q)
                      );
                    })
                    .map((rf) => {
                      const activeTag =
                        rf.weeklyTierTag ||
                        getWeeklyActivenessTier(rf.lastWeekActiveness ?? 0).tag;
                      return (
                        <div
                          key={rf.familyId}
                          className="p-3 rounded-2xl bg-[#FAFBFD] border border-[#EEF0F4] flex items-center gap-3"
                        >
                          <div
                            className="w-12 h-12 rounded-full overflow-hidden flex items-center justify-center text-white font-black text-xs shrink-0 shadow"
                            style={{
                              background: rf.iconUrl
                                ? undefined
                                : `linear-gradient(135deg, ${rf.crestColorFrom || '#F59E0B'}, ${rf.crestColorTo || '#EC4899'})`,
                            }}
                          >
                            {rf.iconUrl ? (
                              <img src={rf.iconUrl} alt={rf.name} className="w-full h-full object-cover" />
                            ) : (
                              rf.tag.slice(0, 3)
                            )}
                          </div>

                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-sm font-extrabold text-[#1E1E2E] truncate">
                                {rf.name}
                              </span>
                              <FamilyTagBadge
                                tag={rf.tag}
                                level={rf.level}
                                weeklyTag={activeTag}
                                size="xs"
                              />
                            </div>
                            <p className="text-[11px] text-[#64748B] truncate mt-0.5">
                              Lv.{rf.level} · Leader: {rf.leaderName} · Weekly: {rf.weeklyActiveness.toLocaleString()}
                            </p>
                          </div>

                          <button
                            type="button"
                            disabled={joiningFamilyId === rf.familyId}
                            onClick={async () => {
                              if (!user) return onSignIn();
                              if (!onJoinFamily) return;
                              setJoiningFamilyId(rf.familyId);
                              try {
                                await onJoinFamily(rf);
                                onToast(`Joined ${rf.name} [${rf.tag}]!`);
                              } catch (err) {
                                onToast(err instanceof Error ? err.message : 'Could not join family.');
                              } finally {
                                setJoiningFamilyId(null);
                              }
                            }}
                            className="px-3.5 py-1.5 rounded-full bg-gradient-to-r from-[#2DD4BF] to-[#10B981] text-white text-xs font-extrabold shadow-xs cursor-pointer shrink-0 disabled:opacity-60"
                          >
                            {joiningFamilyId === rf.familyId ? '...' : 'Join'}
                          </button>
                        </div>
                      );
                    })}
                </div>
              </>
            )}
          </div>
        </div>

        {benefitsOpen && <FamilyBenefitsModal onClose={() => setBenefitsOpen(false)} />}
      </div>
    );
  }

  const memberProfileOverlays = (
    <>
      {memberProfileTarget && user && (
        <RoomMemberProfileModal
          target={memberProfileTarget}
          currentUser={user}
          rooms={rooms}
          remoteFamilies={remoteFamilies}
          leaderboard={leaderboard}
          publicProfile={leaderboard.find((p) => p.uid === memberProfileTarget.uid)}
          isOwner={Boolean(appOwnerUids?.has(memberProfileTarget.uid))}
          liveRoom={resolveMemberLiveRoom(memberProfileTarget.uid)}
          initialFullView
          onEnterRoom={(targetRoom) => {
            setMemberProfileTarget(null);
            onSelectRoom?.(targetRoom);
          }}
          onOpenDirectChat={
            onOpenDirectChat
              ? (target) => {
                  setMemberProfileTarget(null);
                  onOpenDirectChat(target);
                }
              : undefined
          }
          onClose={() => setMemberProfileTarget(null)}
          onSendGift={(member) => {
            setGiftTarget({
              uid: member.uid,
              name: member.displayName,
              photo: member.photoURL,
            });
            setViewMode('chat');
            setGiftPickerOpen(true);
          }}
          onToast={onToast}
        />
      )}

      {selfProfileOpen && user && extras && (
        <ProfileCardModal
          user={user}
          bio={leaderboard.find((p) => p.uid === user.uid)?.bio || ''}
          extras={extras}
          social={social}
          giftsSent={giftsSent}
          giftsReceived={giftsReceived}
          leaderboard={leaderboard}
          rooms={rooms}
          isOwner={Boolean(appOwnerUids?.has(user.uid))}
          liveRoom={resolveMemberLiveRoom(user.uid)}
          initialTab="about"
          onClose={() => setSelfProfileOpen(false)}
          onUpdateBio={onUpdateProfile || (async () => {})}
          onUpdatePhoto={onUpdatePhoto}
          onUpdateBackground={onUpdateBackground}
          onUpdateSocial={onUpdateSocial}
          onSendGift={() => {
            setSelfProfileOpen(false);
            setViewMode('chat');
            setGiftPickerOpen(true);
          }}
          onOpenChat={() => {
            setSelfProfileOpen(false);
            setViewMode('chat');
          }}
          onOpenFamily={() => setSelfProfileOpen(false)}
          onSelectRoom={(targetRoom) => {
            setSelfProfileOpen(false);
            onSelectRoom?.(targetRoom);
          }}
          onToast={onToast}
        />
      )}
    </>
  );

  // ========== FAMILY GROUP CHAT (Clean White Theme + Typing Section) ==========
  if (viewMode === 'chat') {
    const memberCount = Math.max(1, leaderboard.length);
    return (
      <div className="fixed inset-0 z-50 bg-[#F5F6FA] text-[#1E1E2E] flex flex-col">
        {/* White Chat Header (tapping Family Name stays in chat, does not jump away) */}
        <header className="h-14 px-3 bg-white border-b border-[#EEF0F4] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <button
              type="button"
              onClick={onBack}
              aria-label="Back"
              className="w-9 h-9 rounded-full hover:bg-[#F3F4F6] flex items-center justify-center text-[#4B5563] cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <span className="px-2.5 py-0.5 rounded-full bg-[#F3F4F6] text-[#4B5563] text-[11px] font-bold shrink-0">
              {memberCount}
            </span>
          </div>

          <div className="text-[15px] font-extrabold truncate text-[#1E1E2E] flex items-center gap-1.5 select-none">
            {family.iconUrl && (
              <img
                src={family.iconUrl}
                alt={family.name}
                className="w-6 h-6 rounded-full object-cover ring-1 ring-[#D1D5DB] shrink-0"
              />
            )}
            <span className="truncate">{family.name}</span>
            <span className="px-1.5 py-0.5 rounded bg-[#E6FAF5] text-[#059669] text-[10px] font-extrabold shrink-0">
              Lv.{family.level}
            </span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                setSubTab('profile');
                setViewMode('hub');
              }}
              aria-label="Open Family Hub"
              className="w-9 h-9 rounded-full hover:bg-[#F3F4F6] flex items-center justify-center text-[#4B5563] cursor-pointer"
            >
              <Home className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setSubTab('manage');
                setViewMode('hub');
              }}
              aria-label="Family Settings"
              className="w-9 h-9 rounded-full hover:bg-[#F3F4F6] flex items-center justify-center text-[#4B5563] cursor-pointer"
            >
              <Settings className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* Activeness cap notice if reached next level requirement */}
        {nextLevelRow && family.activeness >= nextLevelRow.activenessReq && (
          <button
            type="button"
            onClick={() => {
              setSubTab('profile');
              setViewMode('hub');
            }}
            className="mx-3 mt-2.5 px-4 py-1.5 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-[#B45309] text-[11px] font-semibold text-center cursor-pointer"
          >
            The family&apos;s activeness has stopped growing. Please level up your family as soon as possible.
          </button>
        )}

        {/* Messages Feed */}
        <div ref={messagesContainerRef} className="flex-1 overflow-y-auto px-3 py-3 space-y-3">
          {displayMessages.map((msg) => {
            if (msg.kind === 'steal') {
              return (
                <div
                  key={msg.id}
                  className="mx-auto max-w-sm rounded-2xl bg-[#FFF1F2] border border-[#FECDD3] p-3 flex items-center gap-3 shadow-xs"
                >
                  <div className="w-10 h-10 rounded-full bg-[#EF4444] flex items-center justify-center text-white shrink-0">
                    <Swords className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-[#9F1239]">{msg.text}</p>
                    <p className="text-[10px] text-[#E11D48]">
                      By {msg.senderName}
                    </p>
                  </div>
                </div>
              );
            }

            if (msg.kind === 'donate') {
              return (
                <div
                  key={msg.id}
                  className="mx-auto max-w-sm rounded-xl bg-[#FFFBEB] border border-[#FDE68A] px-3.5 py-2 text-center text-[11px] font-semibold text-[#92400E]"
                >
                  {msg.text}
                </div>
              );
            }

            if (msg.kind === 'system') {
              return (
                <div key={msg.id} className="flex justify-center">
                  <span className="px-3.5 py-1 rounded-lg bg-[#E5E7EB] text-[#6B7280] text-[11px] text-center max-w-[90%]">
                    {msg.text}
                  </span>
                </div>
              );
            }

            if (msg.kind === 'gift') {
              const giftVisualId =
                msg.meta?.giftTypeId ||
                GIFTS.find(
                  (g) => g.name.toLowerCase() === (msg.meta?.giftName || '').trim().toLowerCase(),
                )?.id;
              return (
                <div
                  key={msg.id}
                  onPointerDown={(e) => handleMessagePointerDown(msg, e)}
                  onPointerMove={handleMessagePointerMove}
                  onPointerUp={clearLongPressTimer}
                  onPointerCancel={clearLongPressTimer}
                  onClick={() => {
                    if (!didMoveRef.current) setLongPressMsg(msg);
                  }}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    setLongPressMsg(msg);
                  }}
                  style={{ WebkitTouchCallout: 'none', WebkitUserSelect: 'none' }}
                  className="flex items-start gap-2.5 select-none touch-pan-y cursor-pointer group"
                >
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (msg.senderUid) {
                        openMemberMainProfile({
                          uid: msg.senderUid,
                          displayName: msg.senderName,
                          photoURL: msg.senderPhoto,
                        });
                      }
                    }}
                    className="shrink-0 cursor-pointer"
                    aria-label={`Open ${msg.senderName}'s profile`}
                  >
                    <img
                      src={msg.senderPhoto || LION_LOGO}
                      alt={msg.senderName}
                      referrerPolicy="no-referrer"
                      className="w-9 h-9 rounded-full object-cover ring-1 ring-[#E5E7EB] hover:ring-2 hover:ring-[#2DD4BF]"
                    />
                  </button>
                  <div className="min-w-0 flex-1 max-w-[82%]">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (msg.senderUid) {
                            openMemberMainProfile({
                              uid: msg.senderUid,
                              displayName: msg.senderName,
                              photoURL: msg.senderPhoto,
                            });
                          }
                        }}
                        className="flex items-center gap-1.5 min-w-0 cursor-pointer hover:underline"
                      >
                        <span className="text-[11px] font-semibold text-[#6B7280] truncate">
                          {msg.senderName}
                        </span>
                        {msg.senderUid && appOwnerUids?.has(msg.senderUid) && (
                          <span className="px-1.5 py-[1px] rounded bg-[#F5B731]/20 border border-[#F5B731]/80 text-[8.5px] font-extrabold text-[#B45309] shrink-0">
                            Owner
                          </span>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setLongPressMsg(msg);
                        }}
                        aria-label="Message options"
                        className="w-6 h-6 rounded-full hover:bg-[#E5E7EB] flex items-center justify-center text-[#9CA3AF] cursor-pointer shrink-0"
                      >
                        <MoreHorizontal className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="rounded-2xl bg-white border border-[#EEF0F4] p-3 shadow-xs space-y-2 active:scale-[0.99] transition-transform">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-extrabold text-[#1E1E2E] truncate">
                            Sent {msg.meta?.recipientName} {msg.meta?.giftName} ×{msg.meta?.giftQty}
                          </p>
                          <p className="text-[11px] text-[#6B7280]">{msg.text}</p>
                        </div>
                        <div className="w-11 h-11 shrink-0 flex items-center justify-center">
                          {giftVisualId ? (
                            <GiftIcon giftId={giftVisualId} size="sm" frameless />
                          ) : (
                            <span className="text-3xl shrink-0">{msg.meta?.giftEmoji || '🎁'}</span>
                          )}
                        </div>
                      </div>
                      <div className="pt-1.5 border-t border-[#F3F4F6] flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold">
                        <span className="text-[#E11D48]">
                          Receiver&apos;s Charm +{msg.meta?.charmGain ?? 30}
                        </span>
                        {typeof msg.meta?.coinGain === 'number' && msg.meta.coinGain > 0 && (
                          <span className="text-[#059669] bg-[#ECFDF5] px-2 py-0.5 rounded-full">
                            🍀 +{msg.meta.coinGain.toLocaleString()} Lio Coin &amp; +{msg.meta.charmGain ?? 30} Charm (
                            {msg.meta.luckPct && msg.meta.luckPct >= 200
                              ? 'DOUBLE 200%'
                              : `${msg.meta.luckPct || 0}% Luck`}
                            )
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            }

            const isMine = msg.senderUid === user?.uid;
            const mentionToken = msg.taggedName ? `@${msg.taggedName}` : null;
            const hasMention = Boolean(mentionToken && msg.text.startsWith(mentionToken));
            return (
              <div
                key={msg.id}
                onPointerDown={(e) => handleMessagePointerDown(msg, e)}
                onPointerMove={handleMessagePointerMove}
                onPointerUp={clearLongPressTimer}
                onPointerCancel={clearLongPressTimer}
                onClick={() => {
                  if (!didMoveRef.current) setLongPressMsg(msg);
                }}
                onContextMenu={(e) => {
                  e.preventDefault();
                  setLongPressMsg(msg);
                }}
                style={{ WebkitTouchCallout: 'none', WebkitUserSelect: 'none' }}
                className={`flex items-start gap-2 select-none touch-pan-y cursor-pointer ${isMine ? 'flex-row-reverse' : ''}`}
              >
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (msg.senderUid) {
                      openMemberMainProfile({
                        uid: msg.senderUid,
                        displayName: msg.senderName,
                        photoURL: msg.senderPhoto,
                      });
                    }
                  }}
                  className="shrink-0 cursor-pointer"
                  aria-label={`Open ${msg.senderName}'s profile`}
                >
                  <img
                    src={msg.senderPhoto || LION_LOGO}
                    alt={msg.senderName}
                    referrerPolicy="no-referrer"
                    className="w-9 h-9 rounded-full object-cover ring-1 ring-[#E5E7EB] hover:ring-2 hover:ring-[#2DD4BF]"
                  />
                </button>
                <div className={`max-w-[75%] ${isMine ? 'items-end flex flex-col' : ''}`}>
                  <div className={`flex items-center gap-1.5 mb-0.5 ${isMine ? 'flex-row-reverse' : ''}`}>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (msg.senderUid) {
                          openMemberMainProfile({
                            uid: msg.senderUid,
                            displayName: msg.senderName,
                            photoURL: msg.senderPhoto,
                          });
                        }
                      }}
                      className="flex items-center gap-1 cursor-pointer hover:underline"
                    >
                      <span className="text-[10px] font-semibold text-[#6B7280]">{msg.senderName}</span>
                      {msg.senderUid && appOwnerUids?.has(msg.senderUid) && (
                        <span className="px-1.5 py-[0.5px] rounded bg-[#F5B731]/20 border border-[#F5B731]/80 text-[8px] font-extrabold text-[#B45309]">
                          Owner
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setLongPressMsg(msg);
                      }}
                      aria-label="Message options"
                      className="w-5 h-5 rounded-full hover:bg-[#E5E7EB] flex items-center justify-center text-[#9CA3AF] cursor-pointer"
                    >
                      <MoreHorizontal className="w-3 h-3" />
                    </button>
                  </div>
                  <div
                    className={`rounded-2xl px-3.5 py-2 text-sm shadow-xs active:scale-[0.98] transition-transform ${
                      isMine
                        ? 'bg-[#E6FAF5] border border-[#99F6E4] text-[#0F172A]'
                        : 'bg-white border border-[#EEF0F4] text-[#1E1E2E]'
                    }`}
                  >
                    {hasMention && mentionToken ? (
                      <>
                        <span className="font-extrabold text-[#0D9488]">{mentionToken}</span>
                        <span>{msg.text.slice(mentionToken.length)}</span>
                      </>
                    ) : (
                      msg.text
                    )}
                  </div>
                </div>
              </div>
            );
          })}
          <div ref={chatEndRef} />
        </div>

        {/* Active Tag Indicator Chip above Typing Bar */}
        {taggedMember && (
          <div className="bg-white border-t border-[#EEF0F4] px-3 py-1.5 flex items-center justify-between text-xs shrink-0">
            <span className="inline-flex items-center gap-1.5 text-[#0D9488] font-bold">
              <AtSign className="w-3.5 h-3.5" />
              Tagging @{taggedMember.name}
            </span>
            <button
              type="button"
              onClick={() => setTaggedMember(null)}
              className="text-[#9CA3AF] hover:text-[#1E1E2E] cursor-pointer"
              aria-label="Clear tag"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Quick Emoji Drawer above Typing Bar */}
        {emojiTrayOpen && (
          <div className="bg-white border-t border-[#EEF0F4] px-3 py-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
            {CHAT_QUICK_EMOJIS.map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => {
                  setChatInput((prev) => `${prev}${em}`);
                  chatInputRef.current?.focus();
                }}
                className="w-9 h-9 rounded-xl bg-[#F5F6FA] hover:bg-[#E6FAF5] text-xl flex items-center justify-center shrink-0 cursor-pointer active:scale-95 transition-transform"
              >
                {em}
              </button>
            ))}
          </div>
        )}

        {/* White Bottom Typing Section */}
        <div className="bg-white border-t border-[#E5E7EB] px-3 py-2.5 flex items-center gap-2 shrink-0 pb-[max(0.65rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={() => {
              setGiftTarget(null);
              if (!user) return onSignIn();
              setGiftPickerOpen(true);
            }}
            aria-label="Send Gift"
            className="w-9 h-9 rounded-full bg-[#FFE4E6] text-[#E11D48] flex items-center justify-center shrink-0 cursor-pointer"
          >
            <Gift className="w-5 h-5" />
          </button>
          <input
            ref={chatInputRef}
            type="text"
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSendChat()}
            placeholder={taggedMember ? `Reply to @${taggedMember.name}...` : 'Type a message...'}
            className="flex-1 min-w-0 h-10 px-4 rounded-full bg-[#F3F4F6] border border-[#E5E7EB] text-sm text-[#1E1E2E] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#2DD4BF] focus:bg-white"
          />
          <button
            type="button"
            onClick={() => setEmojiTrayOpen((v) => !v)}
            aria-label="Toggle Emojis"
            className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
              emojiTrayOpen ? 'bg-[#E6FAF5] text-[#059669]' : 'bg-[#F3F4F6] text-[#4B5563]'
            }`}
          >
            <Smile className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={handleSendChat}
            aria-label="Send"
            className="h-9 px-3.5 rounded-full bg-[#10B981] hover:bg-[#059669] text-white text-xs font-extrabold flex items-center justify-center gap-1 shrink-0 cursor-pointer shadow-xs"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Send</span>
          </button>
          <button
            type="button"
            onClick={() => setPlusSheetOpen(true)}
            aria-label="More Family Actions"
            className="w-9 h-9 rounded-full bg-[#F3F4F6] text-[#4B5563] flex items-center justify-center shrink-0 cursor-pointer"
          >
            <Plus className="w-5 h-5" />
          </button>
        </div>

        {/* Floating Combo Button in Family Chat */}
        {familyCombo && !giftPickerOpen && (
          <div className="fixed bottom-20 right-4 z-50">
            <GiftComboButton
              comboCount={familyCombo.count}
              giftName={familyCombo.gift.name}
              onComboTap={handleFamilyComboTap}
              onExpire={() => setFamilyCombo(null)}
              disabled={familyComboSending}
            />
          </div>
        )}

        {/* Long-Press 4-Option Action Modal (White Theme) */}
        {longPressMsg && (
          <div
            className="fixed inset-0 z-[60] bg-black/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setLongPressMsg(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm bg-white border border-[#EEF0F4] rounded-t-3xl sm:rounded-3xl p-4 space-y-3 shadow-2xl text-[#1E1E2E]"
            >
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#F3F4F6]">
                <div className="flex items-center gap-2.5 min-w-0">
                  <img
                    src={longPressMsg.senderPhoto || LION_LOGO}
                    alt={longPressMsg.senderName}
                    referrerPolicy="no-referrer"
                    className="w-9 h-9 rounded-full object-cover shrink-0 ring-1 ring-[#E5E7EB]"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-[#1E1E2E] truncate">
                      {longPressMsg.senderName}
                    </p>
                    <p className="text-[11px] text-[#6B7280] truncate">
                      {longPressMsg.kind === 'gift'
                        ? `Gift: ${longPressMsg.meta?.giftName ?? 'Gift'} ×${longPressMsg.meta?.giftQty ?? 1}`
                        : longPressMsg.text}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setLongPressMsg(null)}
                  className="w-8 h-8 rounded-full bg-[#F3F4F6] flex items-center justify-center text-[#6B7280] cursor-pointer shrink-0"
                  aria-label="Close options"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {longPressMsg.senderUid && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = {
                        uid: longPressMsg.senderUid || '',
                        displayName: longPressMsg.senderName,
                        photoURL: longPressMsg.senderPhoto,
                      };
                      setLongPressMsg(null);
                      openMemberMainProfile(target);
                    }}
                    className="col-span-2 flex items-center justify-center gap-2 px-3.5 py-3 rounded-2xl bg-[#EEF2FF] border border-[#C7D2FE] text-[#4338CA] text-xs font-extrabold cursor-pointer active:scale-95 transition-transform"
                  >
                    <User className="w-4 h-4 shrink-0" />
                    <span>View Main Profile</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleDeleteChatForSender(longPressMsg)}
                  className="flex items-center gap-2.5 px-3.5 py-3 rounded-2xl bg-[#FFF1F2] border border-[#FECDD3] text-[#E11D48] text-xs font-extrabold cursor-pointer active:scale-95 transition-transform"
                >
                  <Trash2 className="w-4 h-4 shrink-0" />
                  <span>Delete Chat</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleRecallChatMessage(longPressMsg)}
                  className="flex items-center gap-2.5 px-3.5 py-3 rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] text-[#B45309] text-xs font-extrabold cursor-pointer active:scale-95 transition-transform"
                >
                  <RotateCcw className="w-4 h-4 shrink-0" />
                  <span>Recall</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleGiftFromMessage(longPressMsg)}
                  className="flex items-center gap-2.5 px-3.5 py-3 rounded-2xl bg-[#FDF2F8] border border-[#FBCFE8] text-[#DB2777] text-xs font-extrabold cursor-pointer active:scale-95 transition-transform"
                >
                  <Gift className="w-4 h-4 shrink-0" />
                  <span>Send Gift</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleTagFromMessage(longPressMsg)}
                  className="flex items-center gap-2.5 px-3.5 py-3 rounded-2xl bg-[#F0FDFA] border border-[#99F6E4] text-[#0D9488] text-xs font-extrabold cursor-pointer active:scale-95 transition-transform"
                >
                  <AtSign className="w-4 h-4 shrink-0" />
                  <span>Tag Member</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Gift Picker Modal (Paid Gifts + Free Gacha Gift Package — White Theme) */}
        {giftPickerOpen && (
          <div
            className="fixed inset-0 z-[60] bg-black/45 flex items-end justify-center"
            onClick={() => {
              setGiftPickerOpen(false);
              setGiftTarget(null);
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md bg-white border-t border-[#EEF0F4] rounded-t-3xl p-4 space-y-3 shadow-2xl text-[#1E1E2E]"
            >
              {/* Recipient Selector: Self OR Any Member */}
              {user && (
                <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#FDF2F8] border border-[#FBCFE8] text-xs">
                  <span className="font-bold text-[#DB2777] shrink-0">Send To:</span>
                  <select
                    value={giftTarget?.uid || user.uid}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === user.uid) {
                        setGiftTarget({
                          uid: user.uid,
                          name: user.displayName,
                          photo: user.photoURL,
                        });
                      } else {
                        const prof = leaderboard.find((p) => p.uid === val);
                        if (prof) {
                          setGiftTarget({
                            uid: prof.uid,
                            name: prof.displayName,
                            photo: prof.photoURL,
                          });
                        }
                      }
                    }}
                    className="flex-1 min-w-0 bg-white border border-[#FBCFE8] rounded-lg px-2 py-1 text-xs font-bold text-[#1E1E2E] focus:outline-none"
                  >
                    <option value={user.uid}>Self ({user.displayName})</option>
                    {giftTarget?.uid &&
                      giftTarget.uid !== user.uid &&
                      !leaderboard.some((p) => p.uid === giftTarget.uid) && (
                        <option value={giftTarget.uid}>{giftTarget.name}</option>
                      )}
                    {leaderboard
                      .filter((p) => p.uid !== user.uid)
                      .slice(0, 40)
                      .map((p) => (
                        <option key={p.uid} value={p.uid}>
                          {p.displayName} (Lv.{p.charmLevel || 1})
                        </option>
                      ))}
                  </select>
                </div>
              )}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setGiftPickerTab('gifts')}
                    className={`px-3 py-1 rounded-full text-xs font-extrabold cursor-pointer ${
                      giftPickerTab === 'gifts'
                        ? 'bg-[#F59E0B] text-white'
                        : 'bg-[#F3F4F6] text-[#4B5563]'
                    }`}
                  >
                    Gifts
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setGiftPickerTab('package');
                      if (!selectedPackageId && giftPackage[0]) {
                        setSelectedPackageId(giftPackage[0].id);
                      }
                    }}
                    className={`px-3 py-1 rounded-full text-xs font-extrabold cursor-pointer flex items-center gap-1 ${
                      giftPickerTab === 'package'
                        ? 'bg-[#10B981] text-white'
                        : 'bg-[#F3F4F6] text-[#4B5563]'
                    }`}
                  >
                    <span>Package</span>
                    {giftPackage.length > 0 && (
                      <span className="px-1.5 py-0.2 rounded-full bg-black/15 text-[10px]">
                        {giftPackage.reduce((s, g) => s + g.count, 0)}
                      </span>
                    )}
                  </button>
                </div>
                <span className="text-xs font-bold text-[#D97706] flex items-center gap-1">
                  <LioCoinIcon size="xs" /> {user?.coins.toLocaleString() ?? 0}
                </span>
              </div>

              {giftPickerTab === 'gifts' ? (
                <div className="grid grid-cols-3 gap-2 max-h-60 overflow-y-auto pr-0.5">
                  {allFamilyGifts.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setSelectedGift(g)}
                      className={`rounded-2xl p-2 border text-center cursor-pointer flex flex-col items-center ${
                        selectedGift.id === g.id
                          ? 'border-[#F59E0B] bg-[#FFFBEB]'
                          : 'border-[#EEF0F4] bg-[#F9FAFB]'
                      }`}
                    >
                      {g.catalogGiftId ? (
                        <div className="h-9 flex items-center justify-center">
                          <GiftIcon giftId={g.catalogGiftId} size="sm" frameless />
                        </div>
                      ) : (
                        <div className="h-9 flex items-center justify-center text-2xl">{g.emoji}</div>
                      )}
                      <p className="text-[11px] font-bold truncate mt-1 w-full text-[#1E1E2E]">{g.name}</p>
                      <p className="text-[10px] text-[#D97706] font-extrabold flex items-center justify-center gap-1 tabular-nums">
                        <LioCoinIcon size="xs" /> {g.cost.toLocaleString()}
                      </p>
                      <p className="text-[9px] text-[#059669] font-bold">+{g.charm.toLocaleString()} Charm</p>
                    </button>
                  ))}
                </div>
              ) : giftPackage.length === 0 ? (
                <div className="py-8 text-center space-y-2 rounded-2xl bg-[#F9FAFB] border border-[#EEF0F4]">
                  <p className="text-2xl">🎁</p>
                  <p className="text-xs text-[#6B7280] font-semibold">
                    No gifts in your Package yet. Spin Family Gacha to win gifts!
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-2 max-h-48 overflow-y-auto">
                  {giftPackage.map((pkg) => {
                    const active = (selectedPackageId || giftPackage[0]?.id) === pkg.id;
                    return (
                      <button
                        key={pkg.id}
                        type="button"
                        onClick={() => setSelectedPackageId(pkg.id)}
                        className={`rounded-2xl p-2.5 border text-center relative cursor-pointer ${
                          active
                            ? 'border-[#10B981] bg-[#ECFDF5]'
                            : 'border-[#EEF0F4] bg-[#F9FAFB]'
                        }`}
                      >
                        <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-full bg-[#F59E0B] text-white text-[9px] font-black">
                          ×{pkg.count}
                        </span>
                        <div className="text-2xl">{pkg.emoji}</div>
                        <p className="text-[11px] font-bold truncate mt-1 text-[#1E1E2E]">{pkg.name}</p>
                        <p className="text-[10px] text-[#059669] font-extrabold">
                          Free · +{pkg.charmValue}
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}

              {giftPickerTab === 'gifts' && (
                <div
                  className={`rounded-xl px-3 py-2 text-[11px] font-semibold border ${
                    selectedGift.cost * giftQty > 100
                      ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                      : 'bg-[#F9FAFB] border-[#EEF0F4] text-[#6B7280]'
                  }`}
                >
                  {selectedGift.cost * giftQty > 100
                    ? '🍀 Receiver Lucky Coin Active: 10%, 30%, 60%, 80%, 100% ya DOUBLE (200%)!'
                    : 'Tip: Send >100 Coins so Receiver wins 10%–200% Lucky Lio Coin!'}
                </div>
              )}

              <div className="flex items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-1.5">
                  {[1, 5, 10].map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => setGiftQty(q)}
                      className={`px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer ${
                        giftQty === q ? 'bg-[#F59E0B] text-white' : 'bg-[#F3F4F6] text-[#4B5563]'
                      }`}
                    >
                      ×{q}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  disabled={sendingGift || (giftPickerTab === 'package' && giftPackage.length === 0)}
                  onClick={handleSendFamilyGift}
                  className="px-5 min-h-[40px] rounded-full bg-gradient-to-r from-[#EC4899] to-[#F43F5E] text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                >
                  {sendingGift
                    ? 'Sending...'
                    : giftPickerTab === 'package'
                      ? 'Send Free (Package)'
                      : `Send (${selectedGift.cost * giftQty})`}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Shared Action Sheet / Modals */}
        {plusSheetOpen && (
          <PlusActionSheet
            onClose={() => setPlusSheetOpen(false)}
            onDonate={() => {
              setPlusSheetOpen(false);
              setDonateOpen(true);
            }}
            onCheer={handleCheer}
            onSteal={() => {
              setPlusSheetOpen(false);
              setStealOpen(true);
            }}
            onShop={() => {
              setPlusSheetOpen(false);
              setShopOpen(true);
            }}
          />
        )}
        {donateOpen && (
          <DonateModal
            familyFund={family.treasuryCoins}
            userCoins={user?.coins ?? 0}
            amount={donateAmount}
            donating={donating}
            onChangeAmount={setDonateAmount}
            onConfirm={handleDonate}
            onClose={() => setDonateOpen(false)}
          />
        )}
        {gachaOpen && (
          <FamilyGachaModal
            family={family}
            userCoins={user?.coins ?? 0}
            onClose={() => setGachaOpen(false)}
            onSpin={handleGachaSpin}
            onOpenWallet={onOpenWallet}
            onOpenDonate={() => setDonateOpen(true)}
          />
        )}
        {stealOpen && (
          <FamilyStealModal
            family={family}
            stealAttempts={stealingAttempts}
            rivals={rivals}
            onClose={() => setStealOpen(false)}
            onSteal={handleSteal}
            onBuyAttempt={handleBuyStealAttempt}
          />
        )}
        {shopOpen && (
          <FamilyShopModal family={family} onClose={() => setShopOpen(false)} onBuy={handleShopBuy} />
        )}
        {memberProfileOverlays}
      </div>
    );
  }

  // ========== 5-TAB FAMILY HUB (Light White UI Matching Screenshots #2, #3, #4, #5, #7) ==========
  const actPercent = nextLevelRow
    ? Math.min(100, Math.round((family.activeness / Math.max(1, nextLevelRow.activenessReq)) * 100))
    : 100;
  const canLevelUp = nextLevelRow ? family.activeness >= nextLevelRow.activenessReq : false;

  return (
    <div className="fixed inset-0 z-50 bg-[#F5F6FA] text-[#1E1E2E] flex flex-col">
      {/* Header */}
      <header className="h-14 px-3 bg-white flex items-center justify-between shrink-0">
        <button
          type="button"
          onClick={() => (initialView === 'chat' ? setViewMode('chat') : onBack())}
          aria-label="Back"
          className="w-9 h-9 rounded-full hover:bg-[#F3F4F6] flex items-center justify-center text-[#4B5563] cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="text-[18px] font-bold text-[#1E1E2E]">Family</h1>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setDiscoverModalOpen(true)}
            aria-label="Discover All Families"
            title="All Families"
            className="w-9 h-9 rounded-full hover:bg-[#F3F4F6] flex items-center justify-center text-[#0D9488] cursor-pointer"
          >
            <Globe className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => setBenefitsOpen(true)}
            aria-label="Family Rankings & Benefits"
            className="w-9 h-9 rounded-full hover:bg-[#F3F4F6] flex items-center justify-center text-[#4B5563] cursor-pointer"
          >
            <BarChart3 className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => setPlusSheetOpen(true)}
            aria-label="More options"
            className="w-9 h-9 rounded-full hover:bg-[#F3F4F6] flex items-center justify-center text-[#4B5563] cursor-pointer"
          >
            <MoreHorizontal className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* 5 Sub Tabs */}
      <nav className="bg-white border-b border-[#EEF0F4] px-2 flex items-center justify-around shrink-0">
        {(
          [
            { id: 'profile', label: 'Profile' },
            { id: 'tasks', label: 'Tasks' },
            { id: 'members', label: 'Members' },
            { id: 'news', label: 'News' },
            { id: 'manage', label: 'Manage' },
          ] as Array<{ id: FamilyTab; label: string }>
        ).map((t) => {
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`py-2.5 px-2.5 text-[14px] font-bold relative cursor-pointer ${
                active ? 'text-[#1E1E2E]' : 'text-[#6B7280]'
              }`}
            >
              {t.label}
              {active && (
                <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-6 h-[3px] rounded-full bg-[#2DD4BF]" />
              )}
            </button>
          );
        })}
      </nav>

      {/* Scrollable Body */}
      <main className="flex-1 overflow-y-auto pb-20">
        {/* TAB 1: PROFILE (Matches Screenshot #3) */}
        {subTab === 'profile' && (
          <div className="space-y-3 p-3.5 max-w-xl mx-auto">
            {/* Crest Hero Row */}
            <section className="flex items-center gap-3.5 py-2">
              <div
                className="w-[72px] h-[72px] rounded-full overflow-hidden flex flex-col items-center justify-center text-white shadow-lg ring-4 ring-[#93C5FD]/60 shrink-0"
                style={{
                  background: family.iconUrl
                    ? undefined
                    : `linear-gradient(135deg, ${family.crestColorFrom}, ${family.crestColorTo})`,
                }}
              >
                {family.iconUrl ? (
                  <img
                    src={family.iconUrl}
                    alt={family.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <>
                    <Crown className="w-6 h-6" />
                    <span className="text-[10px] font-extrabold tracking-wider">{family.tag}</span>
                  </>
                )}
              </div>

              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-[18px] font-extrabold text-[#1E1E2E] truncate">
                    {family.name}
                  </h2>
                  <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded bg-gradient-to-r from-[#34D399] to-[#10B981] text-white text-[11px] font-extrabold shrink-0">
                    <Shield className="w-3 h-3" />
                    {family.level}
                  </span>
                  <FamilyTagBadge tag={family.tag} level={family.level} weeklyTag={activeWeekTier.tag} size="sm" glow />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-[#9CA3AF] font-medium">
                    ID: {family.familyId && !/^O\d+$/.test(family.familyId) ? family.familyId : '01'}
                  </span>
                  <button
                    type="button"
                    onClick={onOpenFamilyRanking}
                    className="px-3 py-1 rounded-l-full rounded-r-md bg-gradient-to-r from-[#FDBA74] to-[#F59E0B] text-white text-[11px] font-extrabold shadow-xs inline-flex items-center gap-1 cursor-pointer active:scale-95 transition-transform"
                  >
                    <span>Weekly Rank: {myWeeklyRank}</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </section>

            {/* Activeness Bar + Conditional Update (Level Up) Button when Activeness is Full */}
            <section className="bg-white rounded-2xl p-4 shadow-xs space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="w-1 h-4 rounded-full bg-[#2DD4BF]" />
                  <span className="text-[15px] font-extrabold">Activeness</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="flex items-center gap-1 text-xs font-bold text-[#6B7280] tabular-nums">
                    <Flame className="w-3.5 h-3.5 text-[#F97316]" />
                    {family.activeness.toLocaleString()}/
                    {nextLevelRow ? nextLevelRow.activenessReq.toLocaleString() : 'MAX'}
                  </span>
                  {canLevelUp && nextLevelRow && (
                    <button
                      type="button"
                      onClick={handleUpgradeLevel}
                      className="px-3.5 py-1 rounded-full text-xs font-extrabold cursor-pointer bg-gradient-to-r from-[#34D399] to-[#10B981] text-white shadow animate-pulse"
                    >
                      Update
                    </button>
                  )}
                  {!nextLevelRow && (
                    <span className="px-2.5 py-0.5 rounded-full bg-[#FEF3C7] text-[#B45309] text-[10px] font-extrabold">
                      MAX Lv.12
                    </span>
                  )}
                </div>
              </div>

              <div className="h-2.5 rounded-full bg-[#EEF0F4] overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#F59E0B] via-[#F97316] to-[#FB923C] transition-all"
                  style={{ width: `${Math.max(4, actPercent)}%` }}
                />
              </div>

              {canLevelUp && nextLevelRow && (
                <p className="text-[11px] font-bold text-[#059669]">
                  Activeness full! Tap Update to reach Lv.{nextLevelRow.level} ({nextLevelRow.fundReq.toLocaleString()} Family Fund required)
                </p>
              )}

              {/* Weekly Activeness Chest Milestones */}
              <div className="rounded-xl bg-[#FAFBFD] border border-[#EEF0F4] p-3 flex items-center gap-2 overflow-x-auto no-scrollbar">
                <div className="shrink-0 pr-2 border-r border-[#E5E7EB] text-center">
                  <p className="text-[10px] text-[#6B7280] font-semibold">Weekly Activeness</p>
                  <p className="text-lg font-extrabold text-[#1E1E2E] tabular-nums leading-tight">
                    {formatShortNum(weeklyAct)}
                  </p>
                  <p className="text-[9px] text-[#9CA3AF]">Resets Mon 12 AM</p>
                  <p className="text-[8.5px] font-extrabold text-[#D97706] mt-0.5">
                    Next Wk: {nextWeekTier.label.replace(' Fam', '')}
                  </p>
                </div>

                <div className="flex items-center gap-2.5 flex-1 justify-around">
                  {WEEKLY_ACTIVENESS_MILESTONES.map((m) => {
                    const reached = weeklyAct >= m.target && family.level >= m.minLevel;
                    const claimed = family.claimedWeeklyChests.includes(m.target);
                    return (
                      <button
                        key={m.target}
                        type="button"
                        onClick={() => handleClaimWeeklyMilestone(m.target, m.label, m.chests, m.minLevel)}
                        className="flex flex-col items-center gap-1 min-w-[46px] cursor-pointer"
                      >
                        <span
                          className={`w-9 h-9 rounded-xl flex items-center justify-center text-lg transition-transform ${
                            claimed
                              ? 'bg-[#DCFCE7] opacity-65'
                              : reached
                                ? 'bg-[#FEF3C7] ring-2 ring-[#F59E0B] scale-105'
                                : 'bg-[#F3F4F6]'
                          }`}
                        >
                          {claimed ? '✅' : '🎁'}
                        </span>
                        <span className="text-[10px] font-bold text-[#4B5563] tabular-nums">
                          {m.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* Quick Actions (Moved below Activeness: Donation, Gacha, Steal) */}
            <section className="grid grid-cols-12 gap-2">
              <button
                type="button"
                onClick={() => (user ? setDonateOpen(true) : onSignIn())}
                className="col-span-6 rounded-2xl bg-white border border-[#FDE68A] p-3 flex items-center justify-between gap-2 shadow-xs text-left cursor-pointer active:scale-[0.98] transition-transform"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-9 h-9 rounded-xl bg-[#FEF3C7] text-[#D97706] flex items-center justify-center shrink-0">
                    <Wallet className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-[#1E1E2E]">Donation</p>
                    <p className="text-[10px] text-[#6B7280] truncate tabular-nums">
                      Fund: {family.treasuryCoins.toLocaleString()}
                    </p>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-[#F59E0B] text-white text-[10px] font-extrabold shrink-0">
                  Donate
                </span>
              </button>

              <button
                type="button"
                onClick={() => setGachaOpen(true)}
                className="col-span-3 rounded-2xl bg-white border border-[#BAE6FD] p-2.5 flex flex-col items-center justify-center shadow-xs cursor-pointer active:scale-[0.98] transition-transform"
              >
                <span className="text-lg leading-none">🎰</span>
                <span className="text-[11px] font-extrabold text-[#0284C7] mt-1">Gacha</span>
              </button>

              <button
                type="button"
                onClick={() => setStealOpen(true)}
                className="col-span-3 rounded-2xl bg-white border border-[#FECDD3] p-2.5 flex flex-col items-center justify-center shadow-xs cursor-pointer active:scale-[0.98] transition-transform"
              >
                <span className="text-lg leading-none">⚔️</span>
                <span className="text-[11px] font-extrabold text-[#E11D48] mt-1">Steal</span>
              </button>
            </section>

            {/* Treasury: Barrier, Golden Wallet Fund, Silver Family Lio Coin, Chests */}
            <section className="bg-white rounded-2xl p-4 shadow-xs space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <span className="w-1 h-4 rounded-full bg-[#2DD4BF]" />
                  <span className="text-[15px] font-extrabold">Treasury</span>
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-[#059669]">
                    <Shield className="w-4 h-4 fill-[#34D399]/30" />
                    Barrier: {barrier}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShopOpen(true)}
                    className="h-7 px-2.5 rounded-full bg-[#F1F5F9] text-[11px] font-extrabold text-[#334155] flex items-center gap-1 cursor-pointer tabular-nums"
                  >
                    <SilverFamilyCoinIcon size="xs" />
                    {silverCoins}
                  </button>
                  <button
                    type="button"
                    onClick={() => (user ? setDonateOpen(true) : onSignIn())}
                    className="h-7 px-2.5 rounded-full bg-[#F3F4F6] text-[11px] font-extrabold text-[#1E1E2E] flex items-center gap-1 cursor-pointer tabular-nums"
                  >
                    <Wallet className="w-3.5 h-3.5 text-[#F59E0B]" />
                    {family.treasuryCoins.toLocaleString()}
                    <span className="w-4 h-4 rounded-full bg-[#FACC15] text-[#78350F] flex items-center justify-center text-xs font-black">
                      +
                    </span>
                  </button>
                </div>
              </div>

              {/* Chests to Unlock Row */}
              <div className="flex items-center gap-3 overflow-x-auto no-scrollbar pt-1">
                <div className="shrink-0 pr-3 border-r border-[#EEF0F4] text-center">
                  <div className="w-12 h-12 rounded-xl bg-[#F3F4F6] flex items-center justify-center text-2xl mx-auto">
                    🧳
                  </div>
                  <p className="text-[11px] text-[#6B7280] font-semibold mt-1">To Unlock</p>
                </div>

                {chests.length === 0 ? (
                  <p className="flex-1 text-center text-sm text-[#9CA3AF] font-medium">No chest</p>
                ) : (
                  chests.map((c) => {
                    const meta = CHEST_META[c.kind];
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => handleOpenChest(c)}
                        className={`shrink-0 px-3 py-2 rounded-2xl bg-gradient-to-br ${meta.bg} border border-black/5 text-center cursor-pointer hover:scale-105 transition-transform`}
                      >
                        <div className="text-2xl">🎁</div>
                        <p className="text-[10px] font-extrabold" style={{ color: meta.color }}>
                          Open
                        </p>
                      </button>
                    );
                  })
                )}
              </div>
            </section>

            {/* Announcement Card */}
            <section className="bg-white rounded-2xl p-4 shadow-xs space-y-2">
              <div className="flex items-center gap-2">
                <span className="w-1 h-4 rounded-full bg-[#2DD4BF]" />
                <span className="text-[15px] font-extrabold">Announcement</span>
                <button
                  type="button"
                  onClick={() => {
                    setDraftIntro(family.announcement);
                    setEditField('intro');
                  }}
                  className="text-[#2DD4BF] cursor-pointer"
                  aria-label="Edit announcement"
                >
                  <Edit3 className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-[#4B5563] leading-relaxed whitespace-pre-line">
                {family.announcement}
              </p>
            </section>
          </div>
        )}

        {/* TAB 2: TASKS (Matches Screenshot #4) */}
        {subTab === 'tasks' && (
          <div className="p-3.5 max-w-xl mx-auto space-y-2.5">
            <div className="rounded-2xl bg-white p-3.5 shadow-xs flex items-center justify-between gap-2 text-xs font-bold">
              <span className="flex items-center gap-1.5 text-[#334155]">
                <SilverFamilyCoinIcon size="sm" />
                {silverCoins} Family Lio Coin
              </span>
              <span className="flex items-center gap-1 text-[#D97706]">
                <Wallet className="w-4 h-4" />
                {family.treasuryCoins.toLocaleString()} Fund
              </span>
              <span className="flex items-center gap-1 text-[#0D9488]">
                <Heart className="w-4 h-4" />
                {family.growthPoints ?? 0} Growth
              </span>
            </div>

            <div className="rounded-2xl bg-white shadow-xs divide-y divide-[#F1F2F6] overflow-hidden">
              {FAMILY_TASKS.map((t) => {
                const prog = getTaskProgressVal(t.id);
                const done = prog >= t.target;
                const claimed = claimedTaskIds.includes(t.id);
                return (
                  <div key={t.id} className="p-4 flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <p className="text-[14px] font-bold text-[#1E1E2E] leading-snug">
                        {t.title}
                        {t.target > 1 && (
                          <span className="text-[#6B7280] font-semibold">
                            {' '}
                            ({Math.min(prog, t.target)}/{t.target})
                          </span>
                        )}
                      </p>
                      <div className="flex items-center gap-3 text-xs font-extrabold tabular-nums">
                        <span className="inline-flex items-center gap-1 text-[#475569]">
                          <SilverFamilyCoinIcon size="xs" />
                          {t.silverReward}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[#D97706]">
                          <Wallet className="w-3.5 h-3.5" />
                          {t.fundReward}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[#0D9488]">
                          <Heart className="w-3.5 h-3.5 fill-[#2DD4BF]/30" />
                          {t.growthReward}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={claimed}
                      onClick={() => handleTaskButton(t.id)}
                      className={`min-w-[68px] min-h-[34px] px-4 rounded-full text-xs font-extrabold shrink-0 cursor-pointer ${
                        claimed
                          ? 'bg-[#E5E7EB] text-[#9CA3AF]'
                          : done
                            ? 'bg-gradient-to-r from-[#F59E0B] to-[#F97316] text-white shadow'
                            : 'bg-gradient-to-r from-[#34D399] to-[#2DD4BF] text-white'
                      }`}
                    >
                      {claimed ? 'Claimed' : done ? 'Claim' : 'Go'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 3: MEMBERS (Matches Screenshot #7) */}
        {subTab === 'members' && (
          <div className="p-3.5 max-w-xl mx-auto space-y-3 pb-24">


            {/* 1 Single Family Role & Hierarchy Settings Option */}
            <div className="rounded-2xl bg-gradient-to-r from-[#1E293B] via-[#0F172A] to-[#1E293B] p-3 text-white shadow-sm flex items-center justify-between border border-[#334155]/60">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center shrink-0">
                  <Crown className="w-4 h-4 text-amber-400" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-black tracking-wide text-white">Family Role Settings</span>
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-400/20 text-amber-300">
                      Lv.{family.level}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-gray-300 flex-wrap">
                    <span className="font-semibold text-amber-200">👑 Leader: 1/1</span>
                    <span>•</span>
                    <span className={coLeaderCount >= roleQuota.maxCoLeaders ? 'text-amber-300 font-bold' : ''}>
                      Co-Leader: {coLeaderCount}/{roleQuota.maxCoLeaders}
                    </span>
                    <span>•</span>
                    <span className={eliteCount >= roleQuota.maxElites ? 'text-amber-300 font-bold' : ''}>
                      Elite: {eliteCount}/{roleQuota.maxElites}
                    </span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRoleManagementOpen(true)}
                title="Open Family Member Management"
                aria-label="Open Family Member Management"
                className="ml-2 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#2DD4BF] to-[#0D9488] hover:from-[#14B8A6] hover:to-[#0F766E] text-[#042F2E] font-black text-xs flex items-center gap-1.5 shadow-md cursor-pointer transition-all shrink-0 active:scale-95"
              >
                <Settings className="w-3.5 h-3.5" />
                <span>Settings</span>
              </button>
            </div>

            {/* Search + Count */}
            <div className="flex items-center gap-2.5">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#9CA3AF] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  value={memberSearch}
                  onChange={(e) => setMemberSearch(e.target.value)}
                  placeholder="Search member..."
                  className="w-full h-10 pl-10 pr-4 rounded-full bg-white text-sm text-[#1E1E2E] focus:outline-none shadow-xs"
                />
              </div>
              <span className="text-xs font-extrabold text-[#6B7280] tabular-nums shrink-0">
                {membersList.length}/{levelRow.maxMembers}
              </span>
            </div>

            {/* Sub filter tabs */}
            <div className="flex items-center justify-between text-xs font-bold border-b border-[#E5E7EB]">
              {(
                [
                  { id: 'contribution', label: 'Contribution' },
                  { id: 'send', label: 'Send Gifts' },
                  { id: 'receive', label: 'Receiving gifts' },
                ] as const
              ).map((rt) => (
                <button
                  key={rt.id}
                  type="button"
                  onClick={() => setMemberRankTab(rt.id)}
                  className={`pb-2 px-1 border-b-2 cursor-pointer ${
                    memberRankTab === rt.id
                      ? 'text-[#1E1E2E] border-[#2DD4BF]'
                      : 'text-[#9CA3AF] border-transparent'
                  }`}
                >
                  {rt.label}
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setMemberMetric('coin')}
                  className={`px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer ${
                    memberMetric === 'coin' ? 'bg-[#1E293B] text-white' : 'bg-white text-[#6B7280]'
                  }`}
                >
                  Lio Coin
                </button>
                <button
                  type="button"
                  onClick={() => setMemberMetric('activeness')}
                  className={`px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer ${
                    memberMetric === 'activeness' ? 'bg-[#1E293B] text-white' : 'bg-white text-[#6B7280]'
                  }`}
                >
                  Activeness
                </button>
              </div>
              <span className="text-[11px] text-[#9CA3AF] font-semibold">Weekly / Total</span>
            </div>

            {/* Ranked List */}
            <div className="rounded-2xl bg-white shadow-xs divide-y divide-[#F1F2F6] overflow-hidden">
              {membersList.map((m, idx) => {
                const roleBadgeCls =
                  m.roleLabel === 'Leader'
                    ? 'bg-[#FCE7F3] text-[#DB2777]'
                    : m.roleLabel === 'Co-Leader'
                      ? 'bg-[#DBEAFE] text-[#2563EB]'
                      : m.roleLabel === 'Elite'
                        ? 'bg-[#DCFCE7] text-[#15803D]'
                        : 'bg-[#F3F4F6] text-[#6B7280]';
                return (
                  <div
                    key={m.uid}
                    className="w-full px-3.5 py-3 flex items-center justify-between gap-2.5 text-left hover:bg-[#FAFBFD]"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        openMemberMainProfile({
                          uid: m.uid,
                          displayName: m.displayName,
                          photoURL: m.photoURL,
                        })
                      }
                      className="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer"
                    >
                      <span className="w-6 text-center text-xs font-extrabold tabular-nums shrink-0">
                        {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : idx + 1}
                      </span>
                      <img
                        src={m.photoURL || LION_LOGO}
                        alt={m.displayName}
                        referrerPolicy="no-referrer"
                        className="w-10 h-10 rounded-full object-cover shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="text-sm font-bold text-[#1E1E2E] truncate">
                            {m.displayName}
                          </p>
                          <span className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold shrink-0 ${roleBadgeCls}`}>
                            {m.roleLabel}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#9CA3AF]">Lv.{m.charmLevel}</p>
                      </div>
                    </button>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs font-extrabold text-[#D97706] tabular-nums">
                        {m.score.toLocaleString()}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 4: NEWS */}
        {subTab === 'news' && (
          <div className="p-3.5 max-w-xl mx-auto">
            <div className="rounded-2xl bg-white shadow-xs divide-y divide-[#F1F2F6] overflow-hidden">
              {family.news.length === 0 ? (
                <p className="p-10 text-xs text-[#9CA3AF] text-center">
                  No family news yet. Donate, spin Gacha, or steal a rival barrier!
                </p>
              ) : (
                family.news.map((item) => (
                  <div key={item.id} className="p-3.5 flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span className="w-7 h-7 rounded-full bg-[#F5F6FA] flex items-center justify-center text-sm shrink-0">
                        {item.kind === 'steal'
                          ? '⚔️'
                          : item.kind === 'gacha'
                            ? '🎰'
                            : item.kind === 'donate'
                              ? '💰'
                              : item.kind === 'level'
                                ? '⬆️'
                                : item.kind === 'chest'
                                  ? '🎁'
                                  : item.kind === 'gift'
                                    ? '💖'
                                    : item.kind === 'shop'
                                      ? '🛍️'
                                      : '📣'}
                      </span>
                      <p className="text-xs font-semibold text-[#1E1E2E] leading-relaxed">
                        {item.text}
                      </p>
                    </div>
                    <span className="text-[10px] text-[#9CA3AF] whitespace-nowrap shrink-0">
                      {new Date(item.createdAt).toLocaleTimeString('en-IN', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* TAB 5: MANAGE (Basic Info | Application matching Screenshot) */}
        {subTab === 'manage' && (
          <div className="p-3.5 max-w-xl mx-auto space-y-3">
            {/* Sub-tabs: Basic Info | Application */}
            <div className="bg-white rounded-2xl px-4 pt-2.5 pb-1 flex items-center justify-around border border-[#EEF0F4]">
              <button
                type="button"
                onClick={() => setManageSubTab('basic')}
                className={`pb-2 px-4 text-sm font-bold flex flex-col items-center gap-1 cursor-pointer ${
                  manageSubTab === 'basic' ? 'text-[#2DD4BF]' : 'text-[#374151]'
                }`}
              >
                <span>Basic Info</span>
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    manageSubTab === 'basic' ? 'bg-[#2DD4BF]' : 'bg-transparent'
                  }`}
                />
              </button>
              <button
                type="button"
                onClick={() => setManageSubTab('application')}
                className={`pb-2 px-4 text-sm font-bold flex flex-col items-center gap-1 cursor-pointer ${
                  manageSubTab === 'application' ? 'text-[#2DD4BF]' : 'text-[#374151]'
                }`}
              >
                <span>Application</span>
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    manageSubTab === 'application' ? 'bg-[#2DD4BF]' : 'bg-transparent'
                  }`}
                />
              </button>
            </div>

            {manageSubTab === 'application' ? (
              <div className="rounded-2xl bg-white p-5 shadow-xs min-h-[340px] flex flex-col">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="text-[#4B5563]">0 applications</span>
                  <span className="text-[#2DD4BF]">Clear</span>
                </div>
                <div className="flex-1 flex flex-col items-center justify-center gap-3 text-center py-10">
                  <div className="w-20 h-20 rounded-full bg-[#E6FAF5] flex items-center justify-center text-4xl">
                    🦁
                  </div>
                  <p className="text-sm font-medium text-[#9CA3AF]">No application information</p>
                </div>
              </div>
            ) : (
              <>
                <div className="rounded-2xl bg-white shadow-xs divide-y divide-[#F1F2F6] overflow-hidden">
                  {/* Icon / Decor */}
                  <button
                    type="button"
                    onClick={() => handleOpenEdit('crest')}
                    className="w-full p-4 flex items-center justify-between gap-3 text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-1 h-4 rounded-full bg-[#2DD4BF]" />
                      <div>
                        <span className="text-sm font-bold block">Icon/Decor</span>
                        <span className="text-[11px] text-[#9CA3AF]">Gallery Photo / Crest Theme</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <div
                        className="w-11 h-11 rounded-full overflow-hidden flex items-center justify-center text-white shadow"
                        style={{
                          background: family.iconUrl
                            ? undefined
                            : `linear-gradient(135deg, ${family.crestColorFrom}, ${family.crestColorTo})`,
                        }}
                      >
                        {family.iconUrl ? (
                          <img
                            src={family.iconUrl}
                            alt={family.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Shield className="w-5 h-5" />
                        )}
                      </div>
                      <ChevronRight className="w-4 h-4 text-[#9CA3AF]" />
                    </div>
                  </button>

                  {/* Title (1000 Lio Coin) */}
                  <button
                    type="button"
                    onClick={() => handleOpenEdit('name')}
                    className="w-full p-4 flex items-center justify-between gap-3 text-left cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="w-1 h-4 rounded-full bg-[#2DD4BF]" />
                        <span className="text-sm font-bold">Title</span>
                        <span className="text-xs text-[#9CA3AF]">(Changing costs 1000 Lio Coin)</span>
                      </div>
                      <p className="text-sm font-semibold text-[#374151] mt-1 pl-3 truncate">
                        {family.name}
                      </p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#9CA3AF] shrink-0" />
                  </button>

                  {/* Introduction */}
                  <button
                    type="button"
                    onClick={() => handleOpenEdit('intro')}
                    className="w-full p-4 flex items-center justify-between gap-3 text-left cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="w-1 h-4 rounded-full bg-[#2DD4BF]" />
                        <span className="text-sm font-bold">Introduction</span>
                      </div>
                      <p className="text-xs text-[#6B7280] mt-1 pl-3 line-clamp-3">
                        {family.announcement}
                      </p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#9CA3AF] shrink-0" />
                  </button>

                  {/* Family Sign (2000 Lio Coin) */}
                  <button
                    type="button"
                    onClick={() => handleOpenEdit('tag')}
                    className="w-full p-4 flex items-center justify-between gap-3 text-left cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="w-1 h-4 rounded-full bg-[#2DD4BF]" />
                        <span className="text-sm font-bold">Family Sign</span>
                        <span className="text-xs text-[#9CA3AF]">(Changing costs 2000 Lio Coin)</span>
                      </div>
                      <div className="mt-2 ml-3">
                        <FamilyTagBadge
                          tag={family.tag}
                          level={family.level}
                          weeklyTag={activeWeekTier.tag}
                          size="md"
                          glow
                        />
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#9CA3AF] shrink-0" />
                  </button>

                  {/* Family Title */}
                  <button
                    type="button"
                    onClick={() => handleOpenEdit('title')}
                    className="w-full p-4 flex items-center justify-between gap-3 text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-1 h-4 rounded-full bg-[#2DD4BF]" />
                      <span className="text-sm font-bold">Family Title</span>
                      <span className="text-xs font-semibold text-[#D97706]">
                        ({family.familyTitle === 'Royal King' ? 'Golden King' : family.familyTitle || 'Golden King'})
                      </span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#9CA3AF]" />
                  </button>
                </div>

                {/* Application Settings Toggles */}
                <div className="rounded-2xl bg-white shadow-xs divide-y divide-[#F1F2F6] overflow-hidden">
                  <div className="p-4 flex items-center gap-2">
                    <span className="w-1 h-4 rounded-full bg-[#2DD4BF]" />
                    <span className="text-sm font-bold">Application Settings</span>
                  </div>
                  <div className="p-4 flex items-center justify-between">
                    <span className="text-sm text-[#374151] font-medium">Accept applications</span>
                    <button
                      type="button"
                      onClick={() =>
                        updateFamily((f) => ({ acceptApplications: !(f.acceptApplications ?? true) }))
                      }
                      className={`w-12 h-6.5 rounded-full p-0.5 transition-colors cursor-pointer ${
                        family.acceptApplications ?? true ? 'bg-[#2DD4BF]' : 'bg-[#D1D5DB]'
                      }`}
                    >
                      <span
                        className={`block w-5.5 h-5.5 rounded-full bg-white shadow transition-transform ${
                          family.acceptApplications ?? true ? 'translate-x-5.5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                  <div className="p-4 flex items-center justify-between">
                    <span className="text-sm text-[#374151] font-medium">Free to join</span>
                    <button
                      type="button"
                      onClick={() => updateFamily((f) => ({ freeToJoin: !(f.freeToJoin ?? false) }))}
                      className={`w-12 h-6.5 rounded-full p-0.5 transition-colors cursor-pointer ${
                        family.freeToJoin ?? false ? 'bg-[#2DD4BF]' : 'bg-[#D1D5DB]'
                      }`}
                    >
                      <span
                        className={`block w-5.5 h-5.5 rounded-full bg-white shadow transition-transform ${
                          family.freeToJoin ?? false ? 'translate-x-5.5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                </div>

                {/* Leave Family Action */}
                {onLeaveFamily && (
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={async () => {
                        await onLeaveFamily();
                        onToast(`Left ${family.name}.`);
                      }}
                      className="w-full py-3 rounded-2xl bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] text-[#DC2626] text-xs font-extrabold cursor-pointer transition-colors"
                    >
                      Leave Family
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </main>

      {/* Member List Role Management Modal (Single Settings Option in Family) */}
      {roleManagementOpen && (
        <div
          className="fixed inset-0 z-[70] bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
          onClick={() => {
            setRoleManagementOpen(false);
            setTransferTarget(null);
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[88vh] rounded-3xl bg-white shadow-2xl flex flex-col overflow-hidden text-[#1E1E2E]"
          >
            {/* Modal Header */}
            <div className="p-4 bg-gradient-to-r from-[#1E293B] via-[#0F172A] to-[#1E293B] text-white flex items-center justify-between border-b border-[#334155]">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-amber-400/20 border border-amber-400/40 flex items-center justify-center shrink-0">
                  <Crown className="w-5 h-5 text-amber-400" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-black text-white truncate">Family Member Management</h3>
                  <p className="text-[11px] text-gray-300">
                    Lv.{family.level} Hierarchy & Role Allocation
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setRoleManagementOpen(false);
                  setTransferTarget(null);
                }}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Quota & Status Bar */}
            <div className="p-3 bg-[#F8FAFC] border-b border-[#E2E8F0] space-y-2">
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-2 rounded-xl bg-amber-50 border border-amber-200">
                  <div className="text-[10px] font-bold text-amber-800 uppercase tracking-wider">👑 Leader</div>
                  <div className="text-sm font-black text-amber-900">1 / 1</div>
                  <div className="text-[9px] text-amber-700 font-semibold">Sirf 1 Leader</div>
                </div>
                <div className={`p-2 rounded-xl border ${coLeaderCount >= roleQuota.maxCoLeaders ? 'bg-blue-50 border-blue-300' : 'bg-white border-gray-200'}`}>
                  <div className="text-[10px] font-bold text-blue-800 uppercase tracking-wider">🛡️ Co-Leader</div>
                  <div className="text-sm font-black text-blue-900">
                    {coLeaderCount} / {roleQuota.maxCoLeaders}
                  </div>
                  <div className="text-[9px] text-blue-700 font-semibold">
                    {roleQuota.maxCoLeaders === 0 ? 'Lv.2+ required' : coLeaderCount >= roleQuota.maxCoLeaders ? 'Quota Full' : `${roleQuota.maxCoLeaders - coLeaderCount} Available`}
                  </div>
                </div>
                <div className={`p-2 rounded-xl border ${eliteCount >= roleQuota.maxElites ? 'bg-emerald-50 border-emerald-300' : 'bg-white border-gray-200'}`}>
                  <div className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider">⭐ Elite</div>
                  <div className="text-sm font-black text-emerald-900">
                    {eliteCount} / {roleQuota.maxElites}
                  </div>
                  <div className="text-[9px] text-emerald-700 font-semibold">
                    {eliteCount >= roleQuota.maxElites ? 'Quota Full' : `${roleQuota.maxElites - eliteCount} Available`}
                  </div>
                </div>
              </div>

              {/* Permission Banner */}
              <div className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold flex items-center gap-1.5 ${isLeader ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-amber-50 text-amber-800 border border-amber-200'}`}>
                {isLeader ? (
                  <span>👑 Aap Family Leader hain: Member ko Co-Leader / Elite bana sakte hain ya Leader status transfer kar sakte hain.</span>
                ) : (
                  <span>ℹ️ Sirf Family Leader hi Co-Leader / Elite bana sakte hain ya Leader transfer kar sakte hain.</span>
                )}
              </div>

              {/* In-modal Search Bar */}
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={roleManageSearch}
                  onChange={(e) => setRoleManageSearch(e.target.value)}
                  placeholder="Member search karein..."
                  className="w-full h-8 pl-8 pr-3 rounded-lg bg-white border border-gray-200 text-xs text-[#1E1E2E] focus:outline-none focus:border-[#2DD4BF]"
                />
              </div>
            </div>

            {/* Member List */}
            <div className="flex-1 overflow-y-auto divide-y divide-gray-100 p-2 space-y-1.5">
              {roleManageFiltered.map((m) => {
                const isCurrentLeader = m.roleLabel === 'Leader';
                const isCoLeader = m.roleLabel === 'Co-Leader';
                const isElite = m.roleLabel === 'Elite';

                return (
                  <div
                    key={m.uid}
                    className="p-2.5 rounded-xl bg-white hover:bg-gray-50 border border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 transition-colors"
                  >
                    {/* Member Info */}
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={m.photoURL || LION_LOGO}
                        alt={m.displayName}
                        className="w-9 h-9 rounded-full object-cover border border-gray-200 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold text-gray-900 truncate">
                            {m.displayName}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9px] font-black shrink-0 ${
                              isCurrentLeader
                                ? 'bg-amber-100 text-amber-800 border border-amber-300'
                                : isCoLeader
                                  ? 'bg-blue-100 text-blue-800 border border-blue-300'
                                  : isElite
                                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                    : 'bg-gray-100 text-gray-600'
                            }`}
                          >
                            {isCurrentLeader ? '👑 Leader' : isCoLeader ? '🛡️ Co-Leader' : isElite ? '⭐ Elite' : 'Member'}
                          </span>
                        </div>
                        <p className="text-[10px] text-gray-400">Lv.{m.charmLevel} • ID: {m.uid.slice(0, 8)}</p>
                      </div>
                    </div>

                    {/* Action Controls for Leader */}
                    {isLeader && !isCurrentLeader && (
                      <div className="flex items-center gap-1.5 flex-wrap shrink-0 justify-end">
                        {/* Co-Leader toggle */}
                        {isCoLeader ? (
                          <button
                            type="button"
                            onClick={() => handleSetRole(m.uid, m.displayName, 'Member')}
                            className="px-2 py-1 rounded-lg text-[10px] font-bold bg-blue-100 text-blue-700 hover:bg-blue-200 cursor-pointer transition-colors"
                            title="Demote to Member"
                          >
                            ✓ Co-Leader (Remove)
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={coLeaderCount >= roleQuota.maxCoLeaders || roleQuota.maxCoLeaders === 0}
                            onClick={() => handleSetRole(m.uid, m.displayName, 'Co-Leader')}
                            className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-colors cursor-pointer ${
                              coLeaderCount >= roleQuota.maxCoLeaders || roleQuota.maxCoLeaders === 0
                                ? 'bg-gray-100 text-gray-400 cursor-not-allowed opacity-60'
                                : 'bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200'
                            }`}
                            title={roleQuota.maxCoLeaders === 0 ? 'Lv.2+ required' : coLeaderCount >= roleQuota.maxCoLeaders ? 'Co-Leader quota full' : 'Appoint Co-Leader'}
                          >
                            + Co-Leader
                          </button>
                        )}

                        {/* Elite toggle */}
                        {isElite ? (
                          <button
                            type="button"
                            onClick={() => handleSetRole(m.uid, m.displayName, 'Member')}
                            className="px-2 py-1 rounded-lg text-[10px] font-bold bg-emerald-100 text-emerald-700 hover:bg-emerald-200 cursor-pointer transition-colors"
                            title="Demote to Member"
                          >
                            ✓ Elite (Remove)
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={eliteCount >= roleQuota.maxElites}
                            onClick={() => handleSetRole(m.uid, m.displayName, 'Elite')}
                            className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-colors cursor-pointer ${
                              eliteCount >= roleQuota.maxElites
                                ? 'bg-gray-100 text-gray-400 cursor-not-allowed opacity-60'
                                : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200'
                            }`}
                            title={eliteCount >= roleQuota.maxElites ? 'Elite quota full' : 'Appoint Elite'}
                          >
                            + Elite
                          </button>
                        )}

                        {/* Transfer Leader Button */}
                        <button
                          type="button"
                          onClick={() => setTransferTarget({ uid: m.uid, displayName: m.displayName })}
                          className="px-2 py-1 rounded-lg text-[10px] font-bold bg-amber-50 text-amber-700 hover:bg-amber-100 border border-amber-200 cursor-pointer transition-colors flex items-center gap-1"
                          title="Transfer Family Leadership"
                        >
                          <Crown className="w-3 h-3 text-amber-600" />
                          <span>Transfer</span>
                        </button>
                      </div>
                    )}

                    {isCurrentLeader && (
                      <div className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 text-[10px] font-black border border-amber-200 shrink-0">
                        👑 Current Leader (1/1)
                      </div>
                    )}

                    {!isLeader && !isCurrentLeader && (
                      <span className="text-[10px] text-gray-400 font-semibold shrink-0">
                        {isCoLeader ? 'Co-Leader' : isElite ? 'Elite' : 'Member'}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Transfer Leadership Confirmation Dialog */}
      {transferTarget && (
        <div
          className="fixed inset-0 z-[80] bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setTransferTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-white p-5 space-y-4 shadow-2xl text-[#1E1E2E]"
          >
            <div className="w-12 h-12 rounded-2xl bg-amber-100 border border-amber-300 flex items-center justify-center mx-auto text-amber-600">
              <Crown className="w-6 h-6" />
            </div>
            <div className="text-center space-y-1">
              <h3 className="text-base font-black text-gray-900">Transfer Family Leadership?</h3>
              <p className="text-xs text-gray-600 leading-relaxed">
                Family me sirf <strong className="text-gray-900">1 Leader</strong> hoga. Kya aap leadership <strong className="text-amber-700">{transferTarget.displayName}</strong> ko transfer karna chahte hain?
              </p>
              <p className="text-[11px] text-gray-400 mt-2">
                Aap Co-Leader/Member ban jayenge aur nayi leadership turant lagu ho jayegi.
              </p>
            </div>
            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setTransferTarget(null)}
                className="flex-1 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold cursor-pointer transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleTransferLeadership(transferTarget.uid, transferTarget.displayName)}
                className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white text-xs font-black shadow-md cursor-pointer transition-all"
              >
                Confirm Transfer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Action Bar (Chat on left | Steal, Gacha & + on right — matching red-circled screenshot) */}
      <footer className="h-16 bg-white border-t border-[#EEF0F4] px-5 flex items-center justify-between shrink-0 pb-[max(0.25rem,env(safe-area-inset-bottom))]">
        <button
          type="button"
          onClick={() => setViewMode('chat')}
          aria-label="Family Chat"
          className="flex flex-col items-center gap-0.5 text-[#6B7280] hover:text-[#1E1E2E] cursor-pointer"
        >
          <MessageSquare className="w-6 h-6" />
          <span className="text-[10px] font-bold">Chat</span>
        </button>

        <div className="flex items-center gap-5">
          <button
            type="button"
            onClick={() => setStealOpen(true)}
            className="flex flex-col items-center gap-0.5 cursor-pointer"
          >
            <span className="w-8 h-8 rounded-full bg-[#FEF3C7] text-[#D97706] flex items-center justify-center text-base shadow-xs">
              ⚔️
            </span>
            <span className="text-[10px] font-extrabold text-[#B45309]">Steal</span>
          </button>

          <button
            type="button"
            onClick={() => setGachaOpen(true)}
            className="flex flex-col items-center gap-0.5 cursor-pointer"
          >
            <span className="w-8 h-8 rounded-full bg-[#DCFCE7] text-[#15803D] flex items-center justify-center text-base shadow-xs">
              🎰
            </span>
            <span className="text-[10px] font-extrabold text-[#15803D]">Gacha</span>
          </button>

          <button
            type="button"
            onClick={() => setPlusSheetOpen(true)}
            aria-label="Open Family Action Sheet"
            className="relative w-9 h-9 rounded-full hover:bg-[#F3F4F6] flex items-center justify-center text-[#6B7280] cursor-pointer"
          >
            <Plus className="w-7 h-7" />
            <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-[#EF4444]" />
          </button>
        </div>
      </footer>

      {/* Manage Edit Field Modal */}
      {editField && (
        <div
          className="fixed inset-0 z-[60] bg-black/55 flex items-center justify-center p-4"
          onClick={() => setEditField(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-white p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold capitalize">
                {editField === 'name'
                  ? 'Change Title (1000 Lio Coin)'
                  : editField === 'tag'
                    ? 'Change Family Sign (2000 Lio Coin)'
                    : editField === 'intro'
                      ? 'Edit Introduction'
                      : editField === 'title'
                        ? 'Select Family Title'
                        : 'Choose Crest Theme'}
              </h3>
              <button
                type="button"
                onClick={() => setEditField(null)}
                className="w-8 h-8 rounded-full bg-[#F3F4F6] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {editField === 'name' && (
              <input
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                maxLength={28}
                className="w-full h-11 px-3.5 rounded-xl bg-[#F5F6FA] text-sm font-semibold focus:outline-none"
              />
            )}
            {editField === 'tag' && (
              <input
                value={draftTag}
                onChange={(e) => setDraftTag(e.target.value.toUpperCase().slice(0, 4))}
                maxLength={4}
                className="w-full h-11 px-3.5 rounded-xl bg-[#F5F6FA] text-sm font-extrabold uppercase focus:outline-none"
              />
            )}
            {editField === 'intro' && (
              <textarea
                value={draftIntro}
                onChange={(e) => setDraftIntro(e.target.value)}
                rows={4}
                maxLength={320}
                className="w-full p-3 rounded-xl bg-[#F5F6FA] text-sm resize-none focus:outline-none"
              />
            )}
            {editField === 'crest' && (
              <div className="space-y-4 py-1">
                <div className="flex flex-col items-center gap-3">
                  <div
                    className="w-20 h-20 rounded-full overflow-hidden flex items-center justify-center text-white shadow-md ring-4 ring-[#CCFBF1]"
                    style={{
                      background: family.iconUrl
                        ? undefined
                        : `linear-gradient(135deg, ${family.crestColorFrom}, ${family.crestColorTo})`,
                    }}
                  >
                    {family.iconUrl ? (
                      <img
                        src={family.iconUrl}
                        alt={family.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Shield className="w-9 h-9" />
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <label className="px-4 py-2 rounded-full bg-gradient-to-r from-[#2DD4BF] to-[#10B981] text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer shadow">
                      <ImageIcon className="w-3.5 h-3.5" />
                      <span>Choose Photo from Gallery</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handlePickFamilyIcon(e, 'manage')}
                        className="sr-only"
                      />
                    </label>
                    {family.iconUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          updateFamily(() => ({ iconUrl: undefined }));
                          onToast('Gallery icon removed.');
                        }}
                        aria-label="Remove Gallery Photo"
                        className="w-8 h-8 rounded-full bg-[#FEE2E2] text-[#DC2626] flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="border-t border-[#F1F2F6] pt-3">
                  <p className="text-[11px] font-bold text-[#6B7280] text-center mb-2">
                    Or pick Crest Theme
                  </p>
                  <div className="flex items-center justify-center gap-3">
                    {CREST_GRADIENTS.map(([from, to]) => (
                      <button
                        key={from}
                        type="button"
                        onClick={() => {
                          updateFamily(() => ({
                            crestColorFrom: from,
                            crestColorTo: to,
                            iconUrl: undefined,
                          }));
                          setEditField(null);
                          onToast('Family crest updated!');
                        }}
                        className="w-10 h-10 rounded-full cursor-pointer shadow"
                        style={{ background: `linear-gradient(135deg, ${from}, ${to})` }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}
            {editField === 'title' && (
              <div className="space-y-3.5 max-h-[70vh] overflow-y-auto pr-0.5">
                {/* Current Weekly Status */}
                <div className="rounded-xl bg-[#1E1B4B] p-3 text-white border border-[#F5B731]/40 flex items-center justify-between">
                  <div>
                    <p className="text-[10px] text-[#A5B4FC] font-semibold">Current Family Activeness</p>
                    <p className="text-base font-extrabold text-[#FDE68A] tabular-nums">
                      {weeklyAct.toLocaleString()} pts
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] text-[#A5B4FC] font-semibold">This Week Tag (Next Wk: {nextWeekTier.label.replace(' Fam', '')})</p>
                    <div className="mt-0.5 flex justify-end">
                      <FamilyTagBadge tag={family.tag} level={family.level} weeklyTag={activeWeekTier.tag} size="xs" glow />
                    </div>
                  </div>
                </div>

                {/* Section 1: All Weekly Tags with required weekly activeness */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-bold text-[#1E1E2E]">
                    <span>🏷️ Weekly Tags</span>
                    <span className="text-[10px] text-[#6B7280]">Unlocked this week → Shows next Mon</span>
                  </div>
                  <div className="grid grid-cols-1 gap-1.5">
                    {WEEKLY_ACTIVENESS_TIERS.map((tier) => {
                      const isUnlocked = weeklyAct >= tier.minActiveness;
                      const isNextWeek = nextWeekTier.id === tier.id;
                      const isActiveThisWeek = activeWeekTier.id === tier.id;
                      return (
                        <div
                          key={tier.id}
                          className={`p-2.5 rounded-xl border flex items-center justify-between transition-all ${
                            isNextWeek
                              ? 'bg-[#EEF2FF] border-[#6366F1] ring-1 ring-[#6366F1]'
                              : isActiveThisWeek
                                ? 'bg-[#ECFDF5] border-[#34D399]'
                                : isUnlocked
                                  ? 'bg-[#F0FDF4] border-[#86EFAC]'
                                  : 'bg-[#F9FAFB] border-[#E5E7EB] opacity-75'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <FamilyTagBadge tag={family.tag} tier={tier.badgeTier} size="xs" glow />
                            <div>
                              <p className="text-xs font-bold text-[#1E1E2E] leading-tight">
                                {tier.label}
                              </p>
                              <p className="text-[10px] text-[#6B7280] font-semibold">
                                {tier.minActiveness.toLocaleString()} Activeness Required
                              </p>
                            </div>
                          </div>
                          <div className="text-right">
                            <span className="text-xs font-extrabold text-[#D97706] block">
                              {tier.bonusCharm > 0 ? `+${tier.bonusCharm} Charm` : 'Base Tier'}
                            </span>
                            <span className="text-[10px] font-bold">
                              {isNextWeek ? (
                                <span className="text-[#4F46E5]">★ Next Week Tag</span>
                              ) : isActiveThisWeek ? (
                                <span className="text-[#059669]">● Active This Week</span>
                              ) : isUnlocked ? (
                                <span className="text-[#16A34A]">✓ Unlocked</span>
                              ) : (
                                <span className="text-[#9CA3AF]">🔒 Need {formatShortNum(tier.minActiveness)}</span>
                              )}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Section 2: Selectable Family Titles */}
                <div className="space-y-1.5 pt-1 border-t border-[#EEF0F4]">
                  <div className="flex items-center justify-between text-xs font-bold text-[#1E1E2E]">
                    <span>👑 Select Family Title</span>
                    <span className="text-[10px] text-[#6B7280]">Leader customizable</span>
                  </div>
                  <div className="grid grid-cols-1 gap-2">
                    {FAMILY_TITLE_OPTIONS.map((item) => {
                      const isUnlocked = weeklyAct >= item.minWeeklyActiveness;
                      const isSelected = (family.familyTitle === 'Royal King' ? 'Golden King' : family.familyTitle || 'Golden King') === item.title;
                      return (
                        <button
                          key={item.title}
                          type="button"
                          onClick={() => {
                            if (!isLeader) {
                              onToast('Only the Family Leader can change family titles.');
                              return;
                            }
                            updateFamily(() => ({ familyTitle: item.title }));
                            setEditField(null);
                            onToast(`Family Title set to ${item.title}`);
                          }}
                          className={`py-2.5 px-3 rounded-xl text-xs font-extrabold flex items-center justify-between cursor-pointer border transition-all ${
                            isSelected
                              ? 'bg-[#1E293B] text-[#FDE047] border-[#FDE047]'
                              : isUnlocked
                                ? 'bg-white hover:bg-[#F5F6FA] text-[#1E1E2E] border-[#E5E7EB]'
                                : 'bg-[#F9FAFB] text-[#6B7280] border-[#E5E7EB]'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <span className="text-base">{item.emoji}</span>
                            <span className="text-xs font-extrabold">{item.title}</span>
                            {isSelected && (
                              <span className="px-1.5 py-0.5 rounded bg-[#FDE047]/20 text-[#FDE047] text-[9px] font-bold">
                                Current
                              </span>
                            )}
                          </div>
                          <div className="text-right">
                            <span className="text-[10px] opacity-80 block">
                              {item.minWeeklyActiveness.toLocaleString()} Activeness
                            </span>
                            <span className="text-[9px] font-bold">
                              {isUnlocked ? (
                                <span className="text-[#16A34A]">✓ Available</span>
                              ) : (
                                <span className="text-[#EF4444]">🔒 Need {formatShortNum(item.minWeeklyActiveness)}</span>
                              )}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {(editField === 'name' || editField === 'tag' || editField === 'intro') && (
              <button
                type="button"
                onClick={handleSaveManageField}
                className="w-full min-h-[44px] rounded-full bg-gradient-to-r from-[#2DD4BF] to-[#10B981] text-white text-sm font-extrabold cursor-pointer"
              >
                Save Changes
              </button>
            )}
          </div>
        </div>
      )}

      {/* Chest Open Result Popup */}
      {chestResult && (
        <div
          className="fixed inset-0 z-[60] bg-black/60 flex items-center justify-center p-4"
          onClick={() => setChestResult(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs rounded-3xl bg-white p-6 text-center space-y-4 shadow-2xl"
          >
            <p className="text-xs font-extrabold uppercase text-[#F59E0B]">Chest Opened!</p>
            <div className="text-5xl">🎁</div>
            <h4 className="text-lg font-extrabold">{chestResult.label}</h4>
            <div className="space-y-1.5 text-xs font-bold">
              <p className="text-[#D97706]">+{chestResult.coins} Family Fund (Lio Coin)</p>
              <p className="text-[#475569] flex items-center justify-center gap-1">
                <SilverFamilyCoinIcon size="xs" />+{chestResult.silver} Silver Family Lio Coin
              </p>
              <p className="text-[#059669]">+{chestResult.barrier} Barrier Shield</p>
              {chestResult.steal > 0 && (
                <p className="text-[#DC2626]">+{chestResult.steal} Stealing Attempt</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setChestResult(null)}
              className="w-full min-h-[42px] rounded-full bg-[#10B981] text-white text-sm font-extrabold cursor-pointer"
            >
              Claimed!
            </button>
          </div>
        </div>
      )}

      {/* Modals & Action Sheet */}
      {plusSheetOpen && (
        <PlusActionSheet
          onClose={() => setPlusSheetOpen(false)}
          onDonate={() => {
            setPlusSheetOpen(false);
            setDonateOpen(true);
          }}
          onCheer={handleCheer}
          onSteal={() => {
            setPlusSheetOpen(false);
            setStealOpen(true);
          }}
          onShop={() => {
            setPlusSheetOpen(false);
            setShopOpen(true);
          }}
        />
      )}
      {donateOpen && (
        <DonateModal
          familyFund={family.treasuryCoins}
          userCoins={user?.coins ?? 0}
          amount={donateAmount}
          donating={donating}
          onChangeAmount={setDonateAmount}
          onConfirm={handleDonate}
          onClose={() => setDonateOpen(false)}
        />
      )}
      {gachaOpen && (
        <FamilyGachaModal
          family={family}
          userCoins={user?.coins ?? 0}
          onClose={() => setGachaOpen(false)}
          onSpin={handleGachaSpin}
          onOpenWallet={onOpenWallet}
          onOpenDonate={() => setDonateOpen(true)}
        />
      )}
      {stealOpen && (
        <FamilyStealModal
          family={family}
          stealAttempts={stealingAttempts}
          rivals={rivals}
          onClose={() => setStealOpen(false)}
          onSteal={handleSteal}
          onBuyAttempt={handleBuyStealAttempt}
        />
      )}
      {shopOpen && (
        <FamilyShopModal family={family} onClose={() => setShopOpen(false)} onBuy={handleShopBuy} />
      )}
      {benefitsOpen && <FamilyBenefitsModal onClose={() => setBenefitsOpen(false)} />}
      {discoverModalOpen && (
        <div
          className="fixed inset-0 z-[60] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setDiscoverModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[82vh] rounded-3xl bg-white text-[#1E1E2E] p-5 shadow-2xl flex flex-col gap-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-extrabold">All Families ({remoteFamilies.length})</h3>
                <p className="text-[11px] text-[#64748B]">Browse active multiplayer families on Lio Play</p>
              </div>
              <button
                type="button"
                onClick={() => setDiscoverModalOpen(false)}
                className="w-8 h-8 rounded-full bg-[#F3F4F6] flex items-center justify-center text-[#4B5563] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="relative">
              <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={familyDiscoverSearch}
                onChange={(e) => setFamilyDiscoverSearch(e.target.value)}
                placeholder="Search family name or tag..."
                className="w-full h-10 pl-9 pr-3 rounded-xl bg-[#F5F6FA] text-xs text-[#1E1E2E] focus:outline-none focus:ring-2 focus:ring-[#2DD4BF]"
              />
            </div>
            <div className="flex-1 overflow-y-auto space-y-2.5 pr-0.5">
              {remoteFamilies.length === 0 ? (
                <p className="py-10 text-center text-xs text-[#64748B]">
                  No other families found yet.
                </p>
              ) : (
                remoteFamilies
                  .filter((rf) => {
                    const q = familyDiscoverSearch.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      rf.name.toLowerCase().includes(q) ||
                      rf.tag.toLowerCase().includes(q) ||
                      (rf.leaderName || '').toLowerCase().includes(q)
                    );
                  })
                  .map((rf) => {
                    const isCurrent = rf.familyId === myCode;
                    const activeTag =
                      rf.weeklyTierTag ||
                      getWeeklyActivenessTier(rf.lastWeekActiveness ?? 0).tag;
                    return (
                      <div
                        key={rf.familyId}
                        className="p-3 rounded-2xl bg-[#FAFBFD] border border-[#EEF0F4] flex items-center gap-3"
                      >
                        <div
                          className="w-11 h-11 rounded-full overflow-hidden flex items-center justify-center text-white font-black text-xs shrink-0 shadow"
                          style={{
                            background: rf.iconUrl
                              ? undefined
                              : `linear-gradient(135deg, ${rf.crestColorFrom || '#F59E0B'}, ${rf.crestColorTo || '#EC4899'})`,
                          }}
                        >
                          {rf.iconUrl ? (
                            <img src={rf.iconUrl} alt={rf.name} className="w-full h-full object-cover" />
                          ) : (
                            rf.tag.slice(0, 3)
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-sm font-extrabold text-[#1E1E2E] truncate">
                              {rf.name}
                            </span>
                            <FamilyTagBadge
                              tag={rf.tag}
                              level={rf.level}
                              weeklyTag={activeTag}
                              size="xs"
                            />
                          </div>
                          <p className="text-[11px] text-[#64748B] truncate mt-0.5">
                            Lv.{rf.level} · Leader: {rf.leaderName} · Weekly: {rf.weeklyActiveness.toLocaleString()}
                          </p>
                        </div>
                        {isCurrent ? (
                          <span className="px-3 py-1 rounded-full bg-[#DCFCE7] text-[#15803D] text-[10px] font-extrabold shrink-0">
                            Joined
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={joiningFamilyId === rf.familyId || !onJoinFamily}
                            onClick={async () => {
                              if (!user) return onSignIn();
                              if (!onJoinFamily) return;
                              setJoiningFamilyId(rf.familyId);
                              try {
                                await onJoinFamily(rf);
                                setDiscoverModalOpen(false);
                                onToast(`Joined ${rf.name} [${rf.tag}]!`);
                              } catch (err) {
                                onToast(err instanceof Error ? err.message : 'Could not join family.');
                              } finally {
                                setJoiningFamilyId(null);
                              }
                            }}
                            className="px-3 py-1.5 rounded-full bg-gradient-to-r from-[#2DD4BF] to-[#10B981] text-white text-xs font-extrabold cursor-pointer shrink-0 disabled:opacity-60"
                          >
                            {joiningFamilyId === rf.familyId ? '...' : 'Switch'}
                          </button>
                        )}
                      </div>
                    );
                  })
              )}
            </div>
          </div>
        </div>
      )}
      {memberProfileOverlays}
    </div>
  );
}

function PlusActionSheet({
  onClose,
  onDonate,
  onCheer,
  onSteal,
  onShop,
}: {
  onClose: () => void;
  onDonate: () => void;
  onCheer: () => void;
  onSteal: () => void;
  onShop: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-[60] bg-black/45 flex items-end justify-center"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white rounded-t-3xl p-5 pb-8 shadow-2xl space-y-4"
      >
        <div className="w-10 h-1 rounded-full bg-[#E5E7EB] mx-auto" />
        <div className="grid grid-cols-4 gap-3 text-center">
          <button type="button" onClick={onDonate} className="flex flex-col items-center gap-2 cursor-pointer">
            <span className="w-13 h-13 rounded-2xl bg-[#FEF3C7] text-[#D97706] flex items-center justify-center">
              <Wallet className="w-6 h-6" />
            </span>
            <span className="text-xs font-bold text-[#374151]">Donate</span>
          </button>
          <button type="button" onClick={onCheer} className="flex flex-col items-center gap-2 cursor-pointer">
            <span className="w-13 h-13 rounded-2xl bg-[#CCFBF1] text-[#0D9488] flex items-center justify-center">
              <Sparkles className="w-6 h-6" />
            </span>
            <span className="text-xs font-bold text-[#374151]">Cheer</span>
          </button>
          <button type="button" onClick={onSteal} className="flex flex-col items-center gap-2 cursor-pointer">
            <span className="w-13 h-13 rounded-2xl bg-[#FEE2E2] text-[#DC2626] flex items-center justify-center">
              <Swords className="w-6 h-6" />
            </span>
            <span className="text-xs font-bold text-[#374151]">Steal</span>
          </button>
          <button type="button" onClick={onShop} className="flex flex-col items-center gap-2 cursor-pointer">
            <span className="w-13 h-13 rounded-2xl bg-[#E2E8F0] text-[#334155] flex items-center justify-center">
              <Store className="w-6 h-6" />
            </span>
            <span className="text-xs font-bold text-[#374151]">Family Shop</span>
          </button>
        </div>
      </div>
    </div>
  );
}

function DonateModal({
  familyFund,
  userCoins,
  amount,
  donating,
  onChangeAmount,
  onConfirm,
  onClose,
}: {
  familyFund: number;
  userCoins: number;
  amount: number;
  donating: boolean;
  onChangeAmount: (n: number) => void;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const [isCustom, setIsCustom] = useState(false);
  const [customInput, setCustomInput] = useState('');
  const presets = [100, 500, 5000];
  const effectiveAmount = isCustom ? Math.max(10, Number(customInput) || 0) : amount;
  const activityGain = Math.max(1, Math.floor(effectiveAmount / 50));

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/55 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[330px] rounded-3xl bg-white text-[#1E1E2E] p-6 space-y-4 shadow-2xl relative"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Donation"
          className="absolute right-4 top-4 w-8 h-8 rounded-full hover:bg-[#F3F4F6] flex items-center justify-center text-[#9CA3AF] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="text-center space-y-1.5 pt-1">
          <h3 className="text-lg font-extrabold text-[#1E1E2E]">Donation</h3>
          <p className="text-sm font-semibold text-[#374151] flex items-center justify-center gap-1.5 tabular-nums">
            <Wallet className="w-4 h-4 text-[#F59E0B]" />
            <span>Family Fund</span>
            <strong className="font-extrabold text-[#1E1E2E]">{familyFund.toLocaleString()}</strong>
          </p>
        </div>

        <div className="rounded-2xl bg-[#F5F6FA] p-3.5 text-xs text-[#6B7280] leading-relaxed">
          Family members can donate Lio Coin at a ratio of 1:1 to provide funds for the family. Lio Coin donated cannot be retrieved.
        </div>

        <div className="space-y-2.5">
          <p className="text-xs font-semibold text-[#6B7280]">Amount (Balance: {userCoins.toLocaleString()})</p>
          {presets.map((amt) => {
            const active = !isCustom && amount === amt;
            return (
              <button
                key={amt}
                type="button"
                onClick={() => {
                  setIsCustom(false);
                  onChangeAmount(amt);
                }}
                className="w-full flex items-center gap-3 py-1 text-left cursor-pointer"
              >
                <span
                  className={`w-5 h-5 rounded-full flex items-center justify-center border-2 ${
                    active ? 'bg-[#19C4EE] border-[#19C4EE] text-white' : 'border-[#D1D5DB]'
                  }`}
                >
                  {active && <span className="text-[11px] font-black leading-none">✓</span>}
                </span>
                <span className="text-sm font-semibold text-[#1E1E2E] tabular-nums">
                  {amt} Lio Coin
                </span>
              </button>
            );
          })}

          <div className="flex items-center gap-3 py-1">
            <button
              type="button"
              onClick={() => {
                setIsCustom(true);
                const parsed = Number(customInput);
                if (parsed >= 10) onChangeAmount(parsed);
              }}
              className="flex items-center gap-3 cursor-pointer shrink-0"
            >
              <span
                className={`w-5 h-5 rounded-full flex items-center justify-center border-2 ${
                  isCustom ? 'bg-[#19C4EE] border-[#19C4EE] text-white' : 'border-[#D1D5DB]'
                }`}
              >
                {isCustom && <span className="text-[11px] font-black leading-none">✓</span>}
              </span>
              <span className="text-sm font-semibold text-[#1E1E2E]">Custom</span>
            </button>
            <input
              type="number"
              min={10}
              value={customInput}
              onFocus={() => setIsCustom(true)}
              onChange={(e) => {
                setIsCustom(true);
                setCustomInput(e.target.value);
                const val = Number(e.target.value);
                if (val >= 10) onChangeAmount(val);
              }}
              placeholder="Min: 10 Lio Coin"
              className="flex-1 h-9 px-3 rounded-lg bg-[#F5F6FA] text-xs text-[#1E1E2E] placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#19C4EE]"
            />
          </div>
        </div>

        <p className="text-[11px] text-[#6B7280] tabular-nums">
          Family Fund +{effectiveAmount.toLocaleString()}; Personal Weekly Activity +{activityGain}
        </p>

        <button
          type="button"
          disabled={donating || effectiveAmount < 10}
          onClick={onConfirm}
          className="w-full min-h-[44px] rounded-full bg-[#19C4EE] hover:brightness-105 text-white text-sm font-extrabold uppercase tracking-wide shadow cursor-pointer disabled:opacity-50"
        >
          {donating ? 'Donating...' : 'DONATE'}
        </button>
      </div>
    </div>
  );
}
