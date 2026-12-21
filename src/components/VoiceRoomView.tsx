import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpCircle,
  Award,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Crown,
  Dices,
  Flag,
  Gamepad2,
  Gavel,
  Gift,
  Headphones,
  Heart,
  Image as ImageIcon,
  Lock,
  LogOut,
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
  Trophy,
  Unlock,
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
  getRoomLevelInfo,
  GIFTS,
  ROOM_LEVEL_TIERS,
} from '../lib/catalog';
import {
  fetchRoomAdmins,
  grantRoomAdmin,
  postRoomMessage,
  revokeRoomAdmin,
  submitSupportTicket,
  updateRoomDetails,
} from '../lib/firestoreService';
import { compressImageFile } from '../lib/imagePicker';
import {
  awardBffTagExp,
  getRelationshipTagLevelInfo,
  getRelationshipTagMeta,
  loadJoinedRoomBadges,
  loadRoomProfilePhoto,
  loadUserBffBonds,
  RELATIONSHIP_TAGS,
  saveJoinedRoomBadges,
  saveRoomProfilePhoto,
  updateBffBondMotto,
  type UserGiftPackageItem,
} from '../lib/shopCatalog';
import { playGiftChime } from '../lib/sound';
import type {
  BffTagBond,
  GiftDefinition,
  GiftEventOverlay,
  PublicProfile,
  RelationshipTagId,
  RoomAdmin,
  RoomCoverKey,
  RoomMessage,
  RoomMode,
  UserAccount,
  UserRoomTagSummary,
  VoiceRoom,
} from '../types';
import { BffSpaceModal } from './BffSpaceModal';
import { GiftComboButton } from './GiftComboButton';
import { GiftIcon } from './GiftIcon';
import { LioCoinIcon } from './LioCoinIcon';
import { RelationshipTagIcon, RelationshipTagPill } from './RelationshipTagBadge';
import { RoomMemberProfileModal, type RoomMemberTarget } from './RoomMemberProfileModal';

interface VoiceRoomViewProps {
  room: VoiceRoom;
  user: UserAccount;
  customAvatarUrl?: string | null;
  giftPackage?: UserGiftPackageItem[];
  leaderboard?: PublicProfile[];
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

type GiftTab = 'all' | 'classic' | 'signature' | 'royal' | 'package';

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

export function VoiceRoomView({
  room,
  user,
  customAvatarUrl,
  giftPackage = [],
  leaderboard = [],
  minimized = false,
  onMinimize,
  onExpand,
  onBack,
  onSendGift,
  onSendPackageGift,
  onOpenTopUp,
  onOpenVip: _onOpenVip,
  onToast,
}: VoiceRoomViewProps) {
  const [messages, setMessages] = useState<RoomMessage[]>([]);
  const [chatText, setChatText] = useState('');
  const [sendingChat, setSendingChat] = useState(false);

  // Room Customization & Settings State
  const [currentTitle, setCurrentTitle] = useState(room.title);
  const [currentCoverKey, setCurrentCoverKey] = useState<RoomCoverKey>(room.coverKey || 'lounge');
  const [roomProfilePhoto, setRoomProfilePhoto] = useState<string | null>(() =>
    loadRoomProfilePhoto(room.roomId),
  );
  const [chatOff, setChatOff] = useState(false);
  const [emoteOff, setEmoteOff] = useState(false);
  const [ownerSeatExited, setOwnerSeatExited] = useState(false);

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

  // Room Admins & Seat Moderation State
  const [roomAdmins, setRoomAdmins] = useState<RoomAdmin[]>([]);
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
  const [reportReason, setReportReason] = useState('');
  const [submittingReport, setSubmittingReport] = useState(false);

  // Room Menu & Settings Controls (Screenshot 1 & 2)
  const [roomTag, setRoomTag] = useState<'Friends' | 'Music' | 'Game' | 'Chats'>('Friends');
  const [giftSoundsEnabled, setGiftSoundsEnabled] = useState(true);
  const [roomAnnouncement, setRoomAnnouncement] = useState('');
  const [highQualityMode, setHighQualityMode] = useState(true);
  const [banPhotoChat, setBanPhotoChat] = useState(false);
  const [banRedPacket, setBanRedPacket] = useState(true);
  const [passwordEnabled, setPasswordEnabled] = useState(false);
  const [roomPassword, setRoomPassword] = useState('');
  const [manageEvent, setManageEvent] = useState(true);

  // Feedback Toasts
  const [notice, setNotice] = useState<string | null>(null);

  // Gift Tray State
  const [giftTab, setGiftTab] = useState<GiftTab>('all');
  const [selectedGift, setSelectedGift] = useState<GiftDefinition>(GIFTS[2]);
  const [selectedPackageItemId, setSelectedPackageItemId] = useState<string | null>(null);
  const [quantity, setQuantity] = useState<number>(1);
  const [recipientUid, setRecipientUid] = useState<string>(user.uid);
  const [sendingGift, setSendingGift] = useState(false);
  const [giftError, setGiftError] = useState<string | null>(null);
  const [giftOverlays, setGiftOverlays] = useState<GiftEventOverlay[]>([]);
  const [reactions, setReactions] = useState<Array<{ id: string; emoji: string; label: string; by: string }>>([]);
  const [roomCharmLocal, setRoomCharmLocal] = useState(room.charmTotal);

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

  useEffect(() => {
    setRoomCharmLocal(room.charmTotal);
    setCurrentTitle(room.title);
    setCurrentCoverKey(room.coverKey || 'lounge');
    setRoomProfilePhoto(loadRoomProfilePhoto(room.roomId));
    setHasRoomBadge(loadJoinedRoomBadges(user.uid).includes(room.roomId));
    setOwnerSeatExited(false);
  }, [room.charmTotal, room.roomId, room.title, room.coverKey, user.uid]);

  const handleUploadRoomProfilePhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 720, 0.78);
      saveRoomProfilePhoto(room.roomId, compressed);
      setRoomProfilePhoto(compressed);
      showNotice('Room profile photo updated from gallery!');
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

  const pushGiftOverlay = useCallback(
    (gift: GiftEventOverlay) => {
      setGiftOverlays((prev) => {
        if (prev.some((g) => g.id === gift.id)) return prev;
        return [...prev.slice(-3), gift];
      });
      const def = GIFTS.find((g) => g.id === gift.giftTypeId);
      if (!speakerMutedRef.current && giftSoundsRef.current) {
        playGiftChime(def?.tier || 'classic');
      }
      setTimeout(() => {
        setGiftOverlays((prev) => prev.filter((g) => g.id !== gift.id));
      }, 2400);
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

  const {
    connected,
    roomState,
    micActive,
    speakerMuted,
    audioBlocked,
    micError,
    localVolume,
    startMic,
    stopMic,
    toggleSpeaker,
    unlockAudio,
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
    awardRoomUserTag,
  } = useVoiceRoomSocket({
    roomId: room.roomId,
    hostUid: room.hostUid,
    user,
    initialAdminUids: firestoreAdminUids,
    hasRoomBadge,
    initialUserTag,
    onRemoteMessage: appendUniqueMessage,
    onRemoteGift: (gift) => {
      pushGiftOverlay(gift);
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
    setMessages([]);
    fetchRoomAdmins(room.roomId)
      .then((list) => {
        if (active) {
          setRoomAdmins(list);
          if (isHost) {
            syncRoomAdmins(list.map((a) => a.uid));
          }
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [room.roomId, isHost, syncRoomAdmins]);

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
    return Array.from(map.values());
  }, [roomState.seats, user.uid, user.displayName]);

  const selectedRecipientName =
    recipientUid === user.uid
      ? user.displayName
      : roomState.seats.find((s) => s.userId === recipientUid)?.displayName || 'Speaker';

  const handleChatSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (chatOff) {
      showNotice('Chat is currently turned off by the room owner.');
      return;
    }
    const trimmed = chatText.trim();
    if (!trimmed || sendingChat) return;
    setSendingChat(true);
    setChatText('');
    try {
      const saved = await postRoomMessage(room.roomId, user, trimmed, 'chat');
      appendUniqueMessage(saved);
      broadcastChat(saved);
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
          pushGiftOverlay(res);
          broadcastGift(res);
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
        setGiftError(err instanceof Error ? err.message : 'Could not send Package gift.');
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
          (activeRoomMode === 'auction' && roomState.auction?.relationshipTagId
            ? roomState.auction.relationshipTagId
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
          );
          appendUniqueMessage(tagChat);
          broadcastChat(tagChat);
        }

        const enrichedOverlay: GiftEventOverlay = {
          ...res,
          ...(activeTagId ? { tagId: activeTagId, tagLevel } : {}),
        };
        pushGiftOverlay(enrichedOverlay);
        broadcastGift(enrichedOverlay);
        const prevLvl = getRoomLevelInfo(roomCharmLocal).current.level;
        const nextCharm = roomCharmLocal + res.charmAwarded;
        const nextLvlInfo = getRoomLevelInfo(nextCharm).current;
        setRoomCharmLocal(nextCharm);
        if (nextLvlInfo.level > prevLvl) {
          showNotice(`Room Level Up! Lv.${nextLvlInfo.level} unlocked ${nextLvlInfo.maxAdmins} Admin slots!`);
        }
        setGiftDrawerOpen(false);
        setActiveCombo({
          gift: selectedGift,
          recipientUid,
          recipientName: selectedRecipientName,
          count: quantity,
          activeTagId,
        });
      }
    } catch (err) {
      setGiftError(err instanceof Error ? err.message : 'Could not complete gift send.');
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
          ...(activeCombo.activeTagId ? { tagId: activeCombo.activeTagId, tagLevel } : {}),
        };
        pushGiftOverlay(enrichedOverlay);
        broadcastGift(enrichedOverlay);
        const nextCharm = roomCharmLocal + res.charmAwarded;
        setRoomCharmLocal(nextCharm);
      }
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Combo send failed.');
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
    setMessages([]);
    setChatText('');
    setChatOpen(false);
    onBack();
  }, [onBack]);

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
  const activeAdminUids = useMemo(() => {
    const set = new Set<string>(roomAdmins.map((a) => a.uid));
    for (const uid of roomState.roomAdminUids || []) {
      set.add(uid);
    }
    return set;
  }, [roomAdmins, roomState.roomAdminUids]);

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

  // Room mode, side seat, and badge helpers
  const sideSeatEnabled = roomState.sideSeatEnabled !== false;
  const activeRoomMode: RoomMode = roomState.roomMode || 'normal';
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
    showNotice(
      nextJoined
        ? `"${roomBadgeLabel}" Room Badge activated behind your name!`
        : 'Room Badge removed from your name.',
    );
  };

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

  // Host seat is index 0. Side seat beside owner is index 10. Stage seats are indices 1 to 9.
  const hostSeat = roomState.seats.find((s) => s.seatIndex === 0);
  const ownerSideSeat = roomState.seats.find((s) => s.seatIndex === 10);
  const ownerSideSeatLocked = roomState.lockedSeats.includes(10);
  const isHostMine = hostSeat?.userId === user.uid;
  const hostAvatar = hostSeat
    ? hostSeat.userId === user.uid && customAvatarUrl
      ? customAvatarUrl
      : hostSeat.photoURL
    : undefined;
  const ownerSideAvatar = ownerSideSeat
    ? ownerSideSeat.userId === user.uid && customAvatarUrl
      ? customAvatarUrl
      : ownerSideSeat.photoURL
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
            <span className="font-display text-[11px] font-bold text-[#F7F5F0] truncate max-w-[78px]">
              {currentTitle}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (dragStateRef.current.moved) return;
              if (!mySeat) {
                if (isHost) {
                  setOwnerSeatExited(false);
                  claimSeat(0);
                  startMic();
                } else {
                  const freeIdx = Array.from({ length: 9 }).findIndex(
                    (_, i) =>
                      !roomState.seats.some((s) => s.seatIndex === i + 1) &&
                      !roomState.lockedSeats.includes(i + 1),
                  );
                  if (freeIdx >= 0) {
                    claimSeat(freeIdx + 1);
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
            aria-label={micActive ? 'Mute microphone' : 'Turn on microphone'}
            className={`w-7 h-7 rounded-full flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
              micActive ? 'bg-[#22C55E] text-[#052E16]' : 'bg-white/10 text-[#F7F5F0]'
            }`}
          >
            {micActive ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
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
      ? roomState.seats.find((s) => s.seatIndex === selectedSeatIndex) || null
      : null;
  const selectedSeatLocked =
    selectedSeatIndex !== null ? roomState.lockedSeats.includes(selectedSeatIndex) : false;

  const renderHostSeat = (compact = false) => (
    <div className="flex flex-col items-center justify-center shrink-0">
      {ownerSeatExited || (!hostSeat && !isHost) ? (
        <button
          onClick={() => {
            if (isHost) {
              setOwnerSeatExited(false);
              claimSeat(0);
            } else {
              showNotice('Only the room owner can sit on the Owner Seat.');
            }
          }}
          className="flex flex-col items-center gap-0.5 cursor-pointer"
        >
          <div
            className={`${
              compact ? 'w-14 h-14 sm:w-16 sm:h-16' : 'w-17 h-17 sm:w-20 sm:h-20'
            } rounded-full bg-black/80 backdrop-blur-md border-2 border-white/20 flex flex-col items-center justify-center text-white shadow-2xl`}
          >
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#FDA4AF]">Exit</span>
          </div>
          <p className="text-[10px] font-semibold text-[#A9A4B2]">Owner Seat</p>
        </button>
      ) : (
        (() => {
          const isHostSpeaking = Boolean(
            hostSeat &&
              !hostSeat.muted &&
              (hostSeat.speaking || (isHostMine && micActive && localVolume > 0.2)),
          );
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
                    if (isHost && !hostSeat) {
                      setOwnerSeatExited(false);
                      claimSeat(0);
                    } else if (isHost && isHostMine) {
                      if (micActive) stopMic();
                      else startMic();
                    } else if (hostSeat && hostSeat.userId !== user.uid) {
                      setProfileTarget({
                        uid: hostSeat.userId,
                        displayName: hostSeat.displayName,
                        photoURL: hostSeat.photoURL,
                      });
                    } else if (!isHost) {
                      showNotice('Only the room owner can sit on the Owner Seat.');
                    }
                  }}
                  className={`relative ${
                    compact ? 'w-14 h-14 sm:w-16 sm:h-16' : 'w-17 h-17 sm:w-20 sm:h-20'
                  } rounded-full p-0.5 cursor-pointer transition-all ${
                    isHostSpeaking
                      ? 'bg-gradient-to-br from-[#F59E0B] via-[#FBBF24] to-[#FDE68A] ring-2 ring-[#F5B731]/85 animate-speaking-neon-pulse'
                      : 'bg-gradient-to-br from-[#F5B731] via-[#EC4899] to-[#8B5CF6] shadow-[0_0_16px_rgba(245,183,49,0.28)]'
                  }`}
                >
                  <div className="w-full h-full rounded-full bg-[#1A1224] overflow-hidden flex items-center justify-center">
                    {hostAvatar ? (
                      <img
                        src={hostAvatar}
                        alt={hostSeat?.displayName || 'Owner'}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : hostSeat ? (
                      <span className="font-display text-lg font-bold text-[#F7F5F0]">
                        {hostSeat.displayName.charAt(0).toUpperCase()}
                      </span>
                    ) : (
                      <Crown className="w-6 h-6 text-[#F5B731]" />
                    )}
                  </div>
                  {hostSeat && (
                    <span
                      className={`absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full flex items-center justify-center text-[9px] ${
                        hostSeat.muted ? 'bg-[#3F2B48] text-[#FDA4AF]' : 'bg-[#22C55E] text-[#052E16]'
                      }`}
                    >
                      {hostSeat.muted ? <MicOff className="w-2.5 h-2.5" /> : <Mic className="w-2.5 h-2.5" />}
                    </span>
                  )}
                </button>
              </div>
              <div className="flex items-center justify-center gap-1 max-w-[116px]">
                <p
                  className={`text-[10px] font-bold truncate transition-colors ${
                    isHostSpeaking ? 'text-[#FDE68A]' : 'text-[#F5B731]'
                  }`}
                >
                  {hostSeat ? hostSeat.displayName : 'Owner Seat'}
                </p>
                {hostSeat && badgeUidSet.has(hostSeat.userId) && (
                  <span className="px-1 py-[1px] rounded bg-[#F5B731]/25 border border-[#F5B731]/50 text-[8px] font-bold text-[#FFE6A3] shrink-0">
                    {roomBadgeLabel}
                  </span>
                )}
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
    const seat = roomState.seats.find((s) => s.seatIndex === seatNumber);
    const isLocked = roomState.lockedSeats.includes(seatNumber);
    const isMine = seat?.userId === user.uid;
    const isSeatSpeaking = Boolean(
      seat &&
        !seat.muted &&
        (seat.speaking || (isMine && micActive && localVolume > 0.2)),
    );
    const seatAvatar = seat
      ? isMine && customAvatarUrl
        ? customAvatarUrl
        : seat.photoURL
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
              if (isHost) {
                setSelectedSeatIndex(seatNumber);
                setLiftUpPickerOpen(false);
                return;
              }
              if (isRoomAdmin) {
                if (seat && isMine) {
                  leaveSeat();
                  return;
                }
                if (seat && !canModerateTarget(seat.userId)) {
                  setProfileTarget({
                    uid: seat.userId,
                    displayName: seat.displayName,
                    photoURL: seat.photoURL,
                  });
                  return;
                }
                setSelectedSeatIndex(seatNumber);
                setLiftUpPickerOpen(false);
                return;
              }
              if (seat && !isMine) {
                setProfileTarget({
                  uid: seat.userId,
                  displayName: seat.displayName,
                  photoURL: seat.photoURL,
                });
                return;
              }
              if (seat && isMine) {
                leaveSeat();
                return;
              }
              if (!isLocked) {
                claimSeat(seatNumber);
              } else {
                showNotice(`Seat ${seatNumber} is locked.`);
              }
            }}
            className={`relative ${
              compact ? 'w-12 h-12 sm:w-14 sm:h-14' : 'w-15 h-15 sm:w-17 sm:h-17'
            } rounded-full flex items-center justify-center transition-all cursor-pointer backdrop-blur-sm ${
              seat
                ? isSeatSpeaking
                  ? 'ring-2 ring-[#F5B731]/85 bg-[#2A1D34]/90 animate-speaking-neon-pulse'
                  : isSeatAdmin
                    ? 'ring-2 ring-[#60A5FA] bg-[#2A1D34]/90 shadow-md'
                    : 'ring-2 ring-[#F5B731] bg-[#2A1D34]/90 shadow-md'
                : isLocked
                  ? 'bg-black/55 text-[#FDA4AF]'
                  : 'bg-black/35 hover:bg-black/55 text-[#D6D0DF]'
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
              <Plus className="w-4 h-4 text-white/75" />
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

        <div className="flex items-center justify-center gap-0.5 max-w-[82px]">
          <p
            className={`text-[10px] font-semibold truncate text-center leading-tight transition-colors ${
              isSeatSpeaking ? 'text-[#FDE68A]' : 'text-[#F7F5F0]'
            }`}
          >
            {seat ? seat.displayName : isLocked ? 'Locked' : `Seat ${seatNumber}`}
          </p>
          {seat && badgeUidSet.has(seat.userId) && (
            <span className="px-1 py-[1px] rounded bg-[#F5B731]/25 border border-[#F5B731]/50 text-[7px] font-bold text-[#FFE6A3] shrink-0">
              {roomBadgeLabel}
            </span>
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
    <div className="fixed inset-0 z-40 w-full h-[100dvh] flex flex-col justify-between overflow-hidden bg-[#08050E]">
      {/* Full-Screen Room Theme Wallpaper Background (Preset Themes Only) */}
      <img
        src={COVER_IMAGES[currentCoverKey] || COVER_IMAGES.lounge}
        alt={currentTitle}
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover pointer-events-none opacity-28"
      />
      <div
        className="absolute inset-0 bg-gradient-to-b from-[#0E0916]/60 via-[#0E0916]/72 to-[#07040B]/92 pointer-events-none"
        aria-hidden="true"
      />

      {/* Gift Overlay Banner */}
      <div className="pointer-events-none fixed top-16 left-1/2 -translate-x-1/2 z-50 w-full max-w-md px-4 flex flex-col items-center gap-2">
        {giftOverlays.map((g) => (
          <div
            key={g.id}
            className="animate-gift-float flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-[#1A1623]/95 border border-[#F5B731]/50 shadow-2xl backdrop-blur-md"
          >
            <GiftIcon giftId={g.giftTypeId} size="sm" />
            <div className="text-left">
              <p className="text-xs font-bold text-[#F7F5F0] flex items-center gap-1.5 flex-wrap">
                <span>
                  {g.senderName} sent {g.giftName} {g.quantity > 1 ? `×${g.quantity}` : ''}
                </span>
                {g.tagId && (
                  <RelationshipTagPill tagId={g.tagId} level={g.tagLevel || 1} compact />
                )}
              </p>
              <p className="text-[11px] text-[#F5B731] tabular-nums font-semibold">
                +{g.charmAwarded.toLocaleString()} Charm · to {g.recipientName}
              </p>
              {typeof g.receiverRewardCoins === 'number' && g.receiverRewardCoins > 0 && (
                <p className="text-[11px] font-extrabold text-[#34D399] tabular-nums mt-0.5">
                  {g.receiverLuckPct && g.receiverLuckPct >= 200
                    ? `DOUBLE LUCK (200%)! ${g.recipientName} won +${g.receiverRewardCoins.toLocaleString()} Lio Coin & +${g.charmAwarded.toLocaleString()} Charm`
                    : `${g.receiverLuckPct || 10}% Luck! ${g.recipientName} won +${g.receiverRewardCoins.toLocaleString()} Lio Coin & +${g.charmAwarded.toLocaleString()} Charm`}
                </p>
              )}
            </div>
          </div>
        ))}
      </div>

      {notice && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-xl bg-[#2EC4B6]/95 border border-[#2EC4B6] text-xs font-bold text-[#052E16] shadow-xl max-w-[90vw] text-center">
          {notice}
        </div>
      )}

      {micError && (
        <div className="fixed top-28 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-xl bg-[#F45B69]/90 text-xs font-semibold text-white shadow-xl max-w-[90vw] text-center">
          {micError}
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

      {/* TOP HEADER: [Room Level] [Room Name] [Room Badge] */}
      <header className="relative z-10 shrink-0 px-3 sm:px-6 pt-2.5 pb-1 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <button
            onClick={handleMinimizeClick}
            aria-label="Minimize room"
            title="Minimize Room"
            className="min-h-[32px] min-w-[32px] rounded-full bg-black/40 hover:bg-black/60 backdrop-blur-md flex items-center justify-center text-[#F7F5F0] transition-colors shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-1.5 min-w-0">
            {/* 1. Room Level FIRST */}
            <button
              type="button"
              onClick={() => setAdminsModalOpen(true)}
              title="View Room Level & Admins"
              className="px-1.5 py-0.5 rounded-md bg-[#22C55E]/25 hover:bg-[#22C55E]/35 text-[#86EFAC] text-[10px] font-bold shrink-0 cursor-pointer tabular-nums"
            >
              Lv.{roomLevelInfo.current.level}
            </button>

            {/* 2. Room Name SECOND (Tap to open Room Info Sheet) */}
            <button
              type="button"
              onClick={() => {
                setRoomInfoListTab(null);
                setRoomInfoOpen(true);
              }}
              title="View Room Info"
              className="min-w-0 text-left cursor-pointer hover:opacity-85 transition-opacity"
            >
              <h1 className="font-display text-sm sm:text-base font-bold text-[#F7F5F0] truncate">
                {currentTitle}
              </h1>
            </button>

            {/* 3. Room Badge THIRD */}
            <button
              type="button"
              onClick={() => setBadgeModalOpen(true)}
              title="Join Room Badge"
              className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold flex items-center gap-1 shrink-0 cursor-pointer border transition-colors ${
                hasRoomBadge
                  ? 'bg-gradient-to-r from-[#F5B731]/30 to-[#EC4899]/30 border-[#F5B731]/60 text-[#FFE6A3]'
                  : 'bg-black/45 border-white/20 text-[#D6D0DF] hover:border-[#F5B731]/50'
              }`}
            >
              <Award className="w-2.5 h-2.5 text-[#F5B731]" />
              <span>{roomBadgeLabel}</span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setAdminsModalOpen(true)}
            aria-label="Room Admins & Level"
            title="Room Admins & Level"
            className="px-2 py-0.5 rounded-full bg-black/40 hover:bg-black/60 backdrop-blur-md text-[10px] font-semibold text-[#BFDBFE] flex items-center gap-1 tabular-nums cursor-pointer"
          >
            <ShieldCheck className="w-3 h-3 text-[#60A5FA]" />
            <span>
              {activeAdminUids.size}/{roomLevelInfo.current.maxAdmins}
            </span>
          </button>

          <div className="px-2 py-0.5 rounded-full bg-black/40 backdrop-blur-md text-[10px] font-semibold text-[#C9C3D1] flex items-center gap-1 tabular-nums">
            <Headphones className="w-3 h-3 text-[#F5B731]" />
            <span>{roomState.participantCount || 1}</span>
          </div>

          {onMinimize && (
            <button
              type="button"
              onClick={onMinimize}
              aria-label="Minimize Room"
              title="Minimize Room"
              className="min-h-[32px] min-w-[32px] rounded-full bg-black/40 hover:bg-black/60 backdrop-blur-md flex items-center justify-center text-[#FFE6A3] cursor-pointer"
            >
              <Minimize2 className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            onClick={() => setRoomMenuOpen(true)}
            aria-label="Room Menu"
            className="min-h-[32px] min-w-[32px] rounded-full bg-black/40 hover:bg-black/60 backdrop-blur-md flex items-center justify-center text-[#F7F5F0] cursor-pointer"
          >
            <MoreVertical className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* UPPER VOICE STAGE: Auction Mode (Video-matched VIP Stage) or Standard 9-Seat Stage */}
      <section className="relative z-10 shrink-0 flex flex-col items-center justify-start pt-1 sm:pt-2 px-3 sm:px-6">
        {activeRoomMode === 'auction' ? (
          (() => {
            const auc = roomState.auction;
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
                            sendAuctionAction({ action: 'set_submode', subMode: 'bidding' });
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
                            sendAuctionAction({ action: 'set_submode', subMode: 'relationship' });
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
                                if (!canModerate) {
                                  showNotice('Only Host or Admins can set the Auction Tag.');
                                  return;
                                }
                                setAuctionTagPickerOpen(true);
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
                                {tagMeta ? tagMeta.label : 'No relationship set'}
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                if (canModerate) {
                                  setAuctionSubjectPicker('subject');
                                } else if (!auc?.subjectUid) {
                                  sendAuctionAction({
                                    action: 'set_subject',
                                    slot: 'subject',
                                    targetUid: user.uid,
                                    targetName: user.displayName,
                                    targetPhoto: customAvatarUrl || user.photoURL,
                                  });
                                } else {
                                  setRecipientUid(auc.subjectUid);
                                  setGiftDrawerOpen(true);
                                }
                              }}
                              className="flex flex-col items-center gap-0.5 cursor-pointer"
                            >
                              <div className="w-12 h-12 rounded-full bg-white/10 ring-2 ring-[#F5B731]/65 overflow-hidden flex items-center justify-center shadow-md">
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
                              <span className="text-[9px] font-bold text-[#FFE6A3] truncate max-w-[74px]">
                                {auc?.subjectName || 'Empty'}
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
                                        sendAuctionAction({ action: 'bid', amount: nextBid });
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
                                    onClick={() => sendAuctionAction({ action: 'end' })}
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
                                  : 'Set Tag, Seat & Price'}
                              </span>
                              {canModerate && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    sendAuctionAction({
                                      action: 'start',
                                      relationshipTagId: auc?.relationshipTagId || 'bestie',
                                      startingBid: auc?.startingBid || 100,
                                    });
                                  }}
                                  className="px-2.5 py-0.5 rounded-md bg-[#22C55E] text-[#052E16] text-[10px] font-bold cursor-pointer shrink-0"
                                >
                                  Start Bid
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
                                if (canModerate) {
                                  setAuctionSubjectPicker('subject');
                                } else {
                                  sendAuctionAction({
                                    action: 'set_subject',
                                    slot: 'subject',
                                    targetUid: user.uid,
                                    targetName: user.displayName,
                                    targetPhoto: customAvatarUrl || user.photoURL,
                                  });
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
                              <span className="text-[9px] font-semibold text-[#F7F5F0] truncate max-w-[68px]">
                                {auc?.subjectName || 'Empty'}
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                if (canModerate) {
                                  setAuctionTagPickerOpen(true);
                                } else {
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
                                {tagMeta ? tagMeta.label : 'Set Tag'}
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                if (canModerate) {
                                  setAuctionSubjectPicker('partnerB');
                                } else {
                                  sendAuctionAction({
                                    action: 'set_subject',
                                    slot: 'partnerB',
                                    targetUid: user.uid,
                                    targetName: user.displayName,
                                    targetPhoto: customAvatarUrl || user.photoURL,
                                  });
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
                              <span className="text-[9px] font-semibold text-[#F7F5F0] truncate max-w-[68px]">
                                {auc?.partnerBName || 'Empty'}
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
                                setGiftDrawerOpen(true);
                              }}
                              className="px-2.5 py-0.5 rounded-full bg-gradient-to-r from-[#EC4899] to-[#8B5CF6] text-white text-[9px] font-bold flex items-center gap-1 cursor-pointer"
                            >
                              <Gift className="w-2.5 h-2.5" />
                              <span>Gift to Advance</span>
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
                      (ownerSideSeat.speaking || (isSideMine && micActive && localVolume > 0.2)),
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
                            if (isHost) {
                              setSelectedSeatIndex(10);
                              setLiftUpPickerOpen(false);
                              return;
                            }
                            if (isRoomAdmin) {
                              if (ownerSideSeat && isSideMine) {
                                leaveSeat();
                                return;
                              }
                              if (ownerSideSeat && !canModerateTarget(ownerSideSeat.userId)) {
                                setRecipientUid(ownerSideSeat.userId);
                                setGiftDrawerOpen(true);
                                return;
                              }
                              setSelectedSeatIndex(10);
                              setLiftUpPickerOpen(false);
                              return;
                            }
                            if (ownerSideSeat && !isSideMine) {
                              setRecipientUid(ownerSideSeat.userId);
                              setGiftDrawerOpen(true);
                              return;
                            }
                            if (ownerSideSeat && isSideMine) {
                              leaveSeat();
                              return;
                            }
                            if (!ownerSideSeatLocked) {
                              claimSeat(10);
                            } else {
                              showNotice('Owner side seat is locked.');
                            }
                          }}
                          className={`relative w-17 h-17 sm:w-20 sm:h-20 rounded-full flex items-center justify-center transition-all cursor-pointer backdrop-blur-sm ${
                            ownerSideSeat
                              ? isOwnerSideSpeaking
                                ? 'ring-2 ring-[#F5B731]/85 bg-[#2A1D34]/90 animate-speaking-neon-pulse'
                                : 'ring-2 ring-[#EC4899] bg-[#2A1D34]/90 shadow-md'
                              : ownerSideSeatLocked
                                ? 'bg-black/55 border border-white/15 text-[#FDA4AF]'
                                : 'bg-black/40 hover:bg-black/60 border border-[#F5B731]/40 text-[#FFE6A3]'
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
                            <Plus className="w-5 h-5 text-[#FFE6A3]" />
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
                      <div className="flex items-center justify-center gap-1 max-w-[115px]">
                        <p
                          className={`text-[10px] font-semibold truncate transition-colors ${
                            isOwnerSideSpeaking ? 'text-[#FDE68A]' : 'text-[#FFE6A3]'
                          }`}
                        >
                          {ownerSideSeat ? ownerSideSeat.displayName : ownerSideSeatLocked ? 'Locked' : 'Side Seat'}
                        </p>
                        {ownerSideSeat && badgeUidSet.has(ownerSideSeat.userId) && (
                          <span className="px-1 py-[1px] rounded bg-[#F5B731]/25 border border-[#F5B731]/50 text-[8px] font-bold text-[#FFE6A3] shrink-0">
                            {roomBadgeLabel}
                          </span>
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

            {/* 9 STAGE SEATS (Seats 1 to 9 - Larger Circles & Active Speaking Glow) */}
            <div className="grid grid-cols-3 sm:grid-cols-5 max-w-[312px] sm:max-w-xl w-full gap-x-2 gap-y-2 sm:gap-x-4 sm:gap-y-3">
              {Array.from({ length: 9 }).map((_, idx) => renderStageSeat(idx + 1, false))}
            </div>
          </>
        )}

        {/* ROOM MODE STAGE PANEL (YouTube Video / Game) */}
        {activeRoomMode === 'video' && (
          <div className="w-full max-w-md mt-2 rounded-2xl bg-black/75 border border-[#F5B731]/35 p-2 space-y-1.5 backdrop-blur-md">
            {roomState.youtubeVideoId ? (
              <div className="relative w-full aspect-video max-h-[150px] rounded-xl overflow-hidden bg-black">
                <iframe
                  src={`https://www.youtube.com/embed/${roomState.youtubeVideoId}?rel=0`}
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
                  setYoutubeVideo(parsed);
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

      {/* LIVE ON-SCREEN CHAT STREAM (Shows 5+ Messages Directly on Screen With Room Badge Behind Sender Name) */}
      <section className="relative z-10 flex-1 min-h-[150px] flex flex-col justify-end overflow-hidden px-3 sm:px-6 pb-1.5 pt-1.5">
        {!chatOff && messages.length > 0 && (
          <div className="w-full max-w-md mx-auto max-h-full overflow-y-auto space-y-1 pr-1">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`py-1 px-2.5 rounded-xl text-[11px] leading-snug w-fit max-w-full backdrop-blur-sm ${
                  m.kind === 'gift'
                    ? 'bg-[#F43F5E]/30 text-[#FFE4E6]'
                    : m.kind === 'system'
                      ? 'bg-[#1D4ED8]/30 text-[#DBEAFE] flex items-center gap-1.5'
                      : m.kind === 'game'
                        ? 'bg-[#F5B731]/22 text-[#FEF3C7]'
                        : 'bg-black/40 text-[#F7F5F0]'
                }`}
              >
                {m.kind === 'system' ? (
                  <>
                    <ShieldCheck className="w-3 h-3 text-[#60A5FA] shrink-0" />
                    <span className="font-bold text-[#93C5FD] shrink-0">{m.senderName}</span>
                    {badgeUidSet.has(m.senderUid) && (
                      <span className="px-1 py-[1px] rounded bg-[#F5B731]/25 border border-[#F5B731]/50 text-[8px] font-bold text-[#FFE6A3] shrink-0">
                        {roomBadgeLabel}
                      </span>
                    )}
                    <span className="break-words">: {m.text}</span>
                  </>
                ) : (
                  <span className="inline-flex flex-wrap items-center gap-1">
                    <span
                      className={`font-bold ${m.kind === 'gift' ? 'text-[#FB7185]' : 'text-[#F5B731]'}`}
                    >
                      {m.senderName}
                    </span>
                    {badgeUidSet.has(m.senderUid) && (
                      <span className="px-1 py-[1px] rounded bg-[#F5B731]/25 border border-[#F5B731]/50 text-[8px] font-bold text-[#FFE6A3]">
                        {roomBadgeLabel}
                      </span>
                    )}
                    <span className="break-words">: {m.text}</span>
                  </span>
                )}
              </div>
            ))}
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

      {/* BOTTOM CONTROL DOCK: Speaker First, Mic Second, Smaller Sleek Icons */}
      <footer className="relative z-10 shrink-0 px-3 sm:px-6 pb-3.5 pt-1 flex items-center justify-center">
        <div className="w-full max-w-md flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-full bg-black/50 backdrop-blur-md shadow-2xl">
          {/* 1. Speaker Toggle (First Spot - Swapped with Mic) */}
          <button
            onClick={() => {
              toggleSpeaker();
              showNotice(!speakerMuted ? 'Speaker muted' : 'Speaker on');
            }}
            aria-label={speakerMuted ? 'Unmute speaker' : 'Mute speaker'}
            title={speakerMuted ? 'Turn On Speaker' : 'Mute Speaker'}
            className={`min-h-[38px] min-w-[38px] rounded-full flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
              speakerMuted
                ? 'bg-[#F43F5E]/25 text-[#FDA4AF]'
                : 'bg-white/10 hover:bg-white/18 text-[#FFE6A3]'
            }`}
          >
            {speakerMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          {/* 2. Mic Toggle (Second Spot - Swapped with Speaker) */}
          <button
            onClick={() => {
              if (!mySeat) {
                if (isHost) {
                  setOwnerSeatExited(false);
                  claimSeat(0);
                  startMic();
                } else {
                  const freeIdx = Array.from({ length: 9 }).findIndex(
                    (_, i) =>
                      !roomState.seats.some((s) => s.seatIndex === i + 1) &&
                      !roomState.lockedSeats.includes(i + 1),
                  );
                  if (freeIdx >= 0) {
                    claimSeat(freeIdx + 1);
                    startMic();
                  } else {
                    showNotice('All 9 side seats are currently full or locked.');
                  }
                }
              } else {
                if (micActive) stopMic();
                else startMic();
              }
            }}
            aria-label={micActive ? 'Mute microphone' : 'Unmute microphone'}
            title={micActive ? 'Mute Mic' : 'Turn On Mic'}
            className={`min-h-[38px] min-w-[38px] rounded-full flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
              micActive ? 'bg-[#22C55E] text-[#052E16]' : 'bg-white/10 hover:bg-white/18 text-[#F7F5F0]'
            }`}
          >
            {micActive ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
          </button>

          {/* Quick Message Trigger */}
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
            className={`min-h-[38px] flex-1 rounded-full flex items-center justify-center gap-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
              chatOff
                ? 'bg-white/5 text-[#6F6A7A]'
                : 'bg-white/10 hover:bg-white/18 text-[#E6E2EC]'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>{chatOff ? 'Chat Off' : 'Say hi...'}</span>
          </button>

          {!emoteOff && (
            <button
              onClick={() => setReactionsOpen((p) => !p)}
              aria-label="Reactions"
              className="min-h-[38px] min-w-[38px] rounded-full bg-white/10 hover:bg-white/18 flex items-center justify-center text-[#FFE6A3] cursor-pointer shrink-0"
            >
              <Smile className="w-4 h-4" />
            </button>
          )}

          <button
            onClick={() => setGiftDrawerOpen(true)}
            aria-label="Send gift"
            className="min-h-[38px] min-w-[38px] rounded-full bg-gradient-to-br from-[#EC4899] to-[#BE185D] hover:brightness-110 flex items-center justify-center text-white shadow-lg cursor-pointer shrink-0"
          >
            <Gift className="w-4 h-4" />
          </button>
        </div>
      </footer>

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
                    setRoomMode('normal');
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
                    setRoomMode('auction');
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
                    setRoomMode('video');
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
                    setRoomMode('game');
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
                        setRoomTag(tag);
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
                    const saved = await postRoomMessage(
                      room.roomId,
                      user,
                      `Recommended "${currentTitle}" (${roomTag}) — come join the stage!`,
                      'system',
                    );
                    appendUniqueMessage(saved);
                    broadcastChat(saved);
                    showNotice('Recommendation Card shared to room!');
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
                    const saved = await postRoomMessage(
                      room.roomId,
                      user,
                      `Rally Fans active! Tap the Room Badge & join "${currentTitle}"!`,
                      'system',
                    );
                    appendUniqueMessage(saved);
                    broadcastChat(saved);
                    showNotice('Fans rallied in room!');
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
                  toggleSideSeat(next);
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

            {/* Group 3: High Quality Mode, Ban Text Chatting, Ban Photo Chatting, Ban Red Packet */}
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
                    const next = !chatOff;
                    setChatOff(next);
                    showNotice(next ? 'Text chatting banned' : 'Text chatting allowed');
                  },
                },
                {
                  label: 'Ban Photo Chatting',
                  value: banPhotoChat,
                  onToggle: () => {
                    const next = !banPhotoChat;
                    setBanPhotoChat(next);
                    showNotice(next ? 'Photo chatting banned' : 'Photo chatting allowed');
                  },
                },
                {
                  label: 'Ban Red Packet',
                  value: banRedPacket,
                  onToggle: () => {
                    const next = !banRedPacket;
                    setBanRedPacket(next);
                    showNotice(next ? 'Red Packet disabled' : 'Red Packet enabled');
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
                    const next = !manageEvent;
                    setManageEvent(next);
                    setEmoteOff(!next);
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
                        if (isHost && currentTitle.trim().length >= 2) {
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
                          saveRoomProfilePhoto(room.roomId, null);
                          setRoomProfilePhoto(null);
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
                        setSettingsSubSheet(null);
                        if (roomAnnouncement.trim()) {
                          const saved = await postRoomMessage(
                            room.roomId,
                            user,
                            `Announcement: ${roomAnnouncement.trim()}`,
                            'system',
                          );
                          appendUniqueMessage(saved);
                          broadcastChat(saved);
                        }
                        showNotice('Announcement updated!');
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
                            setRoomMode(opt.id);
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
                            setYoutubeVideo(parsed);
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
                          setRoomTag(t);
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
                          setCurrentCoverKey(theme);
                          if (isHost) {
                            try {
                              await updateRoomDetails(room.roomId, { coverKey: theme });
                            } catch {
                              // ignore
                            }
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
      {/* REPORT ROOM MODAL */}
      {/* ------------------------------------------------------------- */}
      {reportModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setReportModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-[#1C1222] border border-[#F43F5E]/40 p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-[#F7F5F0] flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-[#FDA4AF]" />
                Report Room
              </h3>
              <button
                type="button"
                onClick={() => setReportModalOpen(false)}
                className="w-7 h-7 rounded-lg bg-white/8 flex items-center justify-center text-[#A9A4B2] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <textarea
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              rows={3}
              maxLength={240}
              placeholder="Describe the issue with this room..."
              className="w-full p-3 rounded-xl bg-black/40 border border-white/10 text-xs text-[#F7F5F0] placeholder-[#8C8299] focus:outline-none focus:border-[#F43F5E]"
            />
            <button
              type="button"
              disabled={submittingReport || !reportReason.trim()}
              onClick={async () => {
                if (!reportReason.trim()) return;
                setSubmittingReport(true);
                try {
                  await submitSupportTicket(
                    user,
                    `Room Report [${room.roomId} / ${currentTitle}]: ${reportReason.trim()}`,
                  );
                  setReportReason('');
                  setReportModalOpen(false);
                  showNotice('Room report submitted to moderation team.');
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
                    <p className="font-display text-sm font-bold text-[#F7F5F0] truncate">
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

                  <button
                    type="button"
                    onClick={() => {
                      if (!selectedSeatOccupant) {
                        showNotice('No member on this seat to mute.');
                        return;
                      }
                      moderateMuteUser(selectedSeatOccupant.userId, !selectedSeatOccupant.muted);
                      setSelectedSeatIndex(null);
                    }}
                    className={`min-h-[44px] px-3 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer ${
                      selectedSeatOccupant
                        ? 'bg-white/10 hover:bg-white/15 text-[#FFE6A3]'
                        : 'bg-white/5 text-[#6F6A7A]'
                    }`}
                  >
                    {selectedSeatOccupant?.muted ? (
                      <>
                        <Mic className="w-4 h-4 text-[#22C55E]" />
                        Unmute
                      </>
                    ) : (
                      <>
                        <MicOff className="w-4 h-4 text-[#FDA4AF]" />
                        Mute
                      </>
                    )}
                  </button>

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

                    {isHost && (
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
                          activeAdminUids.has(selectedSeatOccupant.userId)
                            ? 'bg-white/10 border border-white/15 text-[#FDA4AF]'
                            : 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white'
                        }`}
                      >
                        <ShieldCheck className="w-4 h-4" />
                        {activeAdminUids.has(selectedSeatOccupant.userId)
                          ? 'Remove Room Admin'
                          : `Make Room Admin (${activeAdminUids.size}/${roomLevelInfo.current.maxAdmins})`}
                      </button>
                    )}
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

              {/* Quick 1-10 Level Unlock Strip */}
              <div className="grid grid-cols-5 gap-1 pt-1">
                {ROOM_LEVEL_TIERS.map((tier) => {
                  const unlocked = roomLevelInfo.current.level >= tier.level;
                  return (
                    <div
                      key={tier.level}
                      className={`px-1.5 py-1 rounded-lg text-center border text-[9px] tabular-nums ${
                        unlocked
                          ? 'bg-[#22C55E]/15 border-[#22C55E]/40 text-[#86EFAC]'
                          : 'bg-black/30 border-white/8 text-[#6F6A7A]'
                      }`}
                    >
                      <p className="font-bold">Lv.{tier.level}</p>
                      <p>{tier.maxAdmins} Adm</p>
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
                    ? 'No Room Admins yet. Pick any member below to grant Mute, Unseat & Kick powers.'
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

            {/* Live Members in Room */}
            <div className="space-y-2">
              <p className="text-xs font-bold text-[#F7F5F0]">Members in Room</p>
              {(() => {
                const uniqueMembers = Array.from(
                  new Map(
                    roomState.participants
                      .filter((p) => p.userId !== room.hostUid)
                      .map((p) => [p.userId, p]),
                  ).values(),
                );
                if (uniqueMembers.length === 0) {
                  return (
                    <div className="rounded-xl bg-white/5 border border-white/8 p-3 text-center text-[11px] text-[#A9A4B2]">
                      Other members who join this room will appear here.
                    </div>
                  );
                }
                return (
                  <div className="space-y-1.5">
                    {uniqueMembers.map((member) => {
                      const memberIsAdmin = activeAdminUids.has(member.userId);
                      const memberSeat = roomState.seats.find((s) => s.userId === member.userId);
                      const canModMember = canModerateTarget(member.userId);

                      return (
                        <div
                          key={member.userId}
                          className="rounded-xl bg-white/5 border border-white/8 px-3 py-2 flex items-center justify-between gap-2"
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
                                    ? `On Seat ${memberSeat.seatIndex}`
                                    : 'Listening'}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            {isHost && (
                              <button
                                type="button"
                                disabled={savingAdminUid === member.userId}
                                onClick={() =>
                                  handleToggleRoomAdmin({
                                    uid: member.userId,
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
                                  moderateMuteUser(member.userId, !memberSeat.muted);
                                }}
                                title={memberSeat.muted ? 'Unmute' : 'Mute'}
                                className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/15 flex items-center justify-center text-[#FFE6A3] cursor-pointer"
                              >
                                {memberSeat.muted ? (
                                  <Mic className="w-3.5 h-3.5 text-[#22C55E]" />
                                ) : (
                                  <MicOff className="w-3.5 h-3.5 text-[#FDA4AF]" />
                                )}
                              </button>
                            )}

                            {canModMember && memberSeat && (
                              <button
                                type="button"
                                onClick={() => {
                                  moderateRemoveSeat(member.userId);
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
                                  moderateKickUser(member.userId);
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
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* GIFT TRAY BOTTOM SHEET */}
      {giftDrawerOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end justify-center p-0"
          onClick={() => setGiftDrawerOpen(false)}
        >
          <div
            className="w-full max-w-2xl bg-[#191122] rounded-t-3xl border-t border-[#F5B731]/30 p-5 space-y-4 max-h-[85vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-lg font-bold text-[#F7F5F0]">Send Gift &amp; Charm</h3>
                <p className="text-[11px] text-[#A9A4B2] flex items-center gap-1.5 mt-0.5">
                  <span>Balance:</span>
                  <LioCoinIcon size="xs" />
                  <strong className="text-[#F5B731]">{user.coins.toLocaleString()} Lio Coin</strong>
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setGiftDrawerOpen(false);
                    setBffModalOpen(true);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-[#FFE6A3] text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Heart className="w-3.5 h-3.5 text-[#F472B6]" />
                  BFF Tags
                </button>
                <button
                  onClick={onOpenTopUp}
                  className="px-3.5 py-1.5 rounded-xl bg-[#F5B731] text-[#140E07] text-xs font-bold cursor-pointer hover:brightness-105"
                >
                  + Top Up
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 text-xs bg-white/5 p-2.5 rounded-xl">
              <span className="text-[#A9A4B2]">Recipient:</span>
              <select
                value={recipientUid}
                onChange={(e) => setRecipientUid(e.target.value)}
                className="bg-transparent text-[#FFE6A3] font-semibold focus:outline-none cursor-pointer"
              >
                {recipientOptions.map((opt) => (
                  <option key={opt.uid} value={opt.uid} className="bg-[#191122] text-[#F7F5F0]">
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Relationship Tag Selector (Gift se tag dene ka option) */}
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold text-[#C9C3D1]">
                Attach Relationship Tag (Optional):
              </p>
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                <button
                  type="button"
                  onClick={() => setSelectedGiftTag(null)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap cursor-pointer border transition-colors ${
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
                      className="px-2.5 py-1 rounded-full text-[11px] font-bold flex items-center gap-1 whitespace-nowrap cursor-pointer border transition-all"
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
                      <RelationshipTagIcon tagId={tag.id} className="w-3.5 h-3.5" />
                      <span>{tag.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
              {(['all', 'classic', 'signature', 'royal', 'package'] as GiftTab[]).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setGiftTab(tab)}
                  className={`px-3 py-1 rounded-full text-xs font-semibold capitalize whitespace-nowrap cursor-pointer transition-colors flex items-center gap-1 ${
                    giftTab === tab
                      ? tab === 'package'
                        ? 'bg-[#2EC4B6] text-[#052E16]'
                        : 'bg-[#F5B731] text-[#140E07]'
                      : 'bg-white/8 text-[#C9C3D1] hover:bg-white/12'
                  }`}
                >
                  <span>{tab === 'package' ? 'Package' : tab}</span>
                  {tab === 'package' && totalPackageGiftCount > 0 && (
                    <span className="px-1.5 py-0.2 rounded-full bg-black/25 text-[10px] font-extrabold">
                      {totalPackageGiftCount}
                    </span>
                  )}
                </button>
              ))}
            </div>

            {giftTab === 'package' ? (
              availablePackageGifts.length === 0 ? (
                <div className="rounded-2xl bg-white/5 border border-white/10 p-6 text-center space-y-1.5">
                  <p className="text-2xl">🎁</p>
                  <p className="text-xs font-bold text-[#F7F5F0]">Gift Package is Empty</p>
                  <p className="text-[11px] text-[#A9A4B2]">
                    Spin Family Gacha to win gifts into your Gift Package and send them here for free!
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-4 sm:grid-cols-6 gap-2.5">
                  {availablePackageGifts.map((pkg) => {
                    const selected = activePackageGift?.id === pkg.id;
                    return (
                      <button
                        key={pkg.id}
                        type="button"
                        onClick={() => setSelectedPackageItemId(pkg.id)}
                        className={`p-2.5 rounded-2xl flex flex-col items-center gap-1 relative transition-all cursor-pointer ${
                          selected
                            ? 'bg-[#12302E] border-2 border-[#2EC4B6] shadow-lg scale-105'
                            : 'bg-white/5 border border-white/6 hover:bg-white/10'
                        }`}
                      >
                        <span className="absolute top-1.5 right-1.5 px-1.5 py-0.2 rounded-full bg-[#F5B731] text-[#140E07] text-[9px] font-black">
                          ×{pkg.count}
                        </span>
                        <span className="text-2xl leading-none py-0.5">{pkg.emoji}</span>
                        <span className="text-[10px] font-bold text-[#F7F5F0] truncate w-full text-center">
                          {pkg.name}
                        </span>
                        <span className="text-[9px] text-[#2EC4B6] font-extrabold">
                          Free · +{pkg.charmValue}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )
            ) : (
              <div className="grid grid-cols-4 sm:grid-cols-6 gap-2.5">
                {GIFTS.filter((g) => giftTab === 'all' || g.tier === giftTab).map((gift) => {
                  const selected = selectedGift.id === gift.id;
                  return (
                    <button
                      key={gift.id}
                      onClick={() => setSelectedGift(gift)}
                      className={`p-2.5 rounded-2xl flex flex-col items-center gap-1 transition-all cursor-pointer ${
                        selected
                          ? 'bg-[#2A1D34] border-2 border-[#F5B731] shadow-lg scale-105'
                          : 'bg-white/5 border border-white/6 hover:bg-white/10'
                      }`}
                    >
                      <GiftIcon giftId={gift.id} size="sm" />
                      <span className="text-[10px] font-bold text-[#F7F5F0] truncate w-full text-center">
                        {gift.name}
                      </span>
                      <span className="text-[9px] text-[#F5B731] flex items-center gap-0.5">
                        <LioCoinIcon size="xs" /> {gift.coinCost}
                      </span>
                      <span className="text-[8px] text-[#34D399] font-bold">
                        +{gift.charmValue} Charm
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {giftTab !== 'package' && (
              <div
                className={`rounded-xl px-3 py-2 text-[11px] font-semibold flex items-center justify-between gap-2 border ${
                  totalGiftCost > 100
                    ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
                    : 'bg-white/5 border-white/10 text-[#C9C3D1]'
                }`}
              >
                <span>
                  {totalGiftCost > 100
                    ? '🍀 Receiver Lucky Coin Active: 10%, 30%, 60%, 80%, 100% or DOUBLE (200%)!'
                    : 'Tip: Send >100 Coins so Receiver wins 10%–200% Lucky Lio Coin!'}
                </span>
              </div>
            )}

            <div className="flex items-center justify-between gap-3 pt-2 border-t border-white/10">
              <div className="flex items-center gap-1.5">
                {QUANTITIES.map((qty) => (
                  <button
                    key={qty}
                    onClick={() => setQuantity(qty)}
                    className={`w-8 h-8 rounded-lg text-xs font-bold cursor-pointer ${
                      quantity === qty ? 'bg-[#F5B731] text-[#140E07]' : 'bg-white/8 text-[#C9C3D1]'
                    }`}
                  >
                    ×{qty}
                  </button>
                ))}
              </div>

              <button
                onClick={handleGiftSubmit}
                disabled={sendingGift || (giftTab === 'package' && !activePackageGift)}
                className="flex-1 min-h-[44px] px-4 rounded-xl bg-gradient-to-r from-[#EC4899] to-[#BE185D] hover:brightness-110 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer shadow-lg disabled:opacity-50"
              >
                <Gift className="w-4 h-4" />
                <span>
                  {sendingGift
                    ? 'Sending...'
                    : giftTab === 'package'
                      ? activePackageGift
                        ? `Send Free (+${(activePackageGift.charmValue * Math.min(quantity, activePackageGift.count)).toLocaleString()} Charm)`
                        : 'Select Package Gift'
                      : `Send (${totalGiftCost.toLocaleString()} Coins · +${totalGiftCharm.toLocaleString()} Charm)`}
                </span>
              </button>
            </div>

            {giftError && <p className="text-xs text-[#FDA4AF] text-center">{giftError}</p>}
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
          const uniqueParticipants = Array.from(
            new Map(roomState.participants.map((p) => [p.userId, p])).values(),
          );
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
                ...roomAdmins.map((a) => ({
                  uid: a.uid,
                  displayName: a.displayName,
                  photoURL: a.photoURL,
                  role: 'Admin' as const,
                })),
                ...uniqueParticipants.map((p) => ({
                  uid: p.userId,
                  displayName: p.displayName,
                  photoURL: p.photoURL,
                  role:
                    p.userId === room.hostUid
                      ? ('Owner' as const)
                      : activeAdminUids.has(p.userId)
                        ? ('Admin' as const)
                        : ('Member' as const),
                })),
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
                {/* Top Row: Protruding Room Cover Photo + Settings & Share Buttons */}
                <div className="flex items-start justify-between gap-3">
                  <div className="-mt-11 w-20 h-20 rounded-2xl overflow-hidden bg-[#1A1224] ring-4 ring-white shadow-lg shrink-0">
                    <img
                      src={roomProfilePhoto || COVER_IMAGES[currentCoverKey] || COVER_IMAGES.lounge}
                      alt={currentTitle}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <div className="flex items-center gap-2.5 pt-0.5">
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
                    <div className="flex flex-col items-center gap-1 w-14 shrink-0">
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
                    </div>

                    {/* Room Admins Cards */}
                    {roomAdmins.map((adm) => (
                      <div key={adm.uid} className="flex flex-col items-center gap-1 w-14 shrink-0">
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
                      </div>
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
                        {roomState.participantCount || 1}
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
                  <div className="mt-3 rounded-2xl bg-[#F4F4F5] p-3 space-y-2 max-h-40 overflow-y-auto">
                    <p className="text-[11px] font-bold text-[#71717A] uppercase tracking-wider">
                      {roomInfoListTab === 'online' ? 'Currently Online' : 'Room Members'}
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
                                : 'Online',
                        }))
                      : memberDirectory
                    ).map((person) => (
                      <button
                        key={person.uid}
                        type="button"
                        onClick={() => {
                          setRoomInfoOpen(false);
                          setProfileTarget({
                            uid: person.uid,
                            displayName: person.displayName,
                            photoURL: person.photoURL,
                          });
                        }}
                        className="w-full flex items-center justify-between gap-2 py-1 px-1 rounded-lg hover:bg-white cursor-pointer text-left"
                      >
                        <div className="flex items-center gap-2 min-w-0">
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
                          <span className="text-xs font-semibold text-[#18181B] truncate">
                            {person.displayName}
                          </span>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0 ${
                            person.role === 'Owner'
                              ? 'bg-[#FEF3C7] text-[#B45309]'
                              : person.role === 'Admin'
                                ? 'bg-[#E0F2FE] text-[#0284C7]'
                                : 'bg-white text-[#71717A]'
                          }`}
                        >
                          {person.role}
                        </span>
                      </button>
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
                    sendAuctionAction({ action: 'set_tag', relationshipTagId: tag.id });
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
                    sendAuctionAction({ action: 'set_price', startingBid: val });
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
                sendAuctionAction({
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
            <div className="space-y-1.5 max-h-56 overflow-y-auto">
              {Array.from(
                new Map(roomState.participants.map((p) => [p.userId, p])).values(),
              ).map((member) => (
                <button
                  key={member.userId}
                  type="button"
                  onClick={() => {
                    sendAuctionAction({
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
                sendAuctionAction({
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
          target={profileTarget}
          currentUser={user}
          room={room}
          publicProfile={leaderboard.find((p) => p.uid === profileTarget.uid)}
          onClose={() => setProfileTarget(null)}
          onSendGift={(member) => {
            setRecipientUid(member.uid);
            setGiftDrawerOpen(true);
          }}
          onFlirt={(member) => {
            const text = `👋 Hey @${member.displayName}! Say hi!`;
            postRoomMessage(room.roomId, user, text, 'chat')
              .then((saved) => {
                appendUniqueMessage(saved);
                broadcastChat(saved);
              })
              .catch(() => {});
            showNotice(`Sent a friendly flirt to ${member.displayName}!`);
          }}
          onToast={showNotice}
        />
      )}
    </div>
  );
}
