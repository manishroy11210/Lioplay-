import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  Camera,
  Check,
  ChevronRight,
  Copy,
  Crown,
  Gift,
  Heart,
  HelpCircle,
  Image as ImageIcon,
  Lock,
  MessageCircle,
  MoreHorizontal,
  QrCode,
  Repeat2,
  Send,
  Settings,
  Share2,
  Shield,
  ShieldCheck,
  Shirt,
  Sparkles,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  COVER_IMAGES,
  format10DigitId,
  getCharmTierInfo,
  GIFTS,
} from '../lib/catalog';
import { getCountryFlag, WORLD_COUNTRIES } from '../lib/countries';
import { compressAvatarForCloud, compressImageFile } from '../lib/imagePicker';
import {
  getEffectiveVipLevel,
  getFrameRingClass,
  loadUserBffBonds,
  type UserExtras,
} from '../lib/shopCatalog';
import type { MomentPost, ProfileExtendedMeta, SocialStoreData } from '../lib/socialStore';
import type {
  BffTagBond,
  GiftRecord,
  PublicProfile,
  UserAccount,
  VoiceRoom,
} from '../types';
import { getWeeklyActivenessTier } from '../lib/dateKeys';
import { CharmLevelPill } from './CharmBadge';
import { FamilyTagBadge } from './FamilyTagBadge';
import { GiftIcon } from './GiftIcon';
import { getVipNameClass, VipBadge } from './VipBadge';

export type ProfileModalView =
  | 'profile'
  | 'edit'
  | 'guard'
  | 'bff'
  | 'moments'
  | 'giftwall'
  | 'stats';

interface ProfileCardModalProps {
  user: UserAccount;
  bio: string;
  extras: UserExtras;
  social: SocialStoreData;
  giftsSent: GiftRecord[];
  giftsReceived?: GiftRecord[];
  leaderboard?: PublicProfile[];
  rooms?: VoiceRoom[];
  isOwner?: boolean;
  liveRoom?: VoiceRoom | null;
  initialTab?: 'about' | 'moments' | 'relationship' | 'badges' | 'guard' | 'giftwall';
  onClose: () => void;
  onUpdateBio: (displayName: string, bio: string) => Promise<void>;
  onUpdatePhoto?: (url: string) => Promise<void> | void;
  onUpdateBackground?: (url: string | null) => void;
  onUpdateSocial: (updater: (prev: SocialStoreData) => SocialStoreData) => void;
  onSendGift: () => void;
  onOpenChat: () => void;
  onOpenFamily?: () => void;
  onOpenSettings?: () => void;
  onSelectRoom?: (room: VoiceRoom) => void;
  onToast?: (msg: string) => void;
}

const LION_LOGO = '/assets/aistudio/75249b58a19241f60e4f5ec4ad3b80c4_895d5d41.jpg';
const MOODS = ['Vibing', 'Music', 'Shayari', 'Live Now', 'Blessed'];

interface GuardEntry {
  uid: string;
  name: string;
  photoURL: string;
  charmGifted: number;
  giftCount: number;
}

function mapInitialTab(
  tab?: ProfileCardModalProps['initialTab'],
): ProfileModalView {
  if (tab === 'moments') return 'moments';
  if (tab === 'relationship') return 'bff';
  if (tab === 'guard') return 'guard';
  if (tab === 'giftwall') return 'giftwall';
  if (tab === 'badges') return 'stats';
  return 'profile';
}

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
        label: 'Member',
        Icon: UserCheck,
        cls: 'bg-[#EEF2F6] text-[#475569]',
      };
  }
}

export function ProfileCardModal({
  user,
  bio,
  extras,
  social,
  giftsSent,
  giftsReceived = [],
  leaderboard = [],
  rooms = [],
  isOwner = false,
  liveRoom = null,
  initialTab = 'about',
  onClose,
  onUpdateBio,
  onUpdatePhoto,
  onUpdateBackground,
  onUpdateSocial,
  onSendGift,
  onOpenChat,
  onOpenFamily,
  onSelectRoom,
  onToast,
}: ProfileCardModalProps) {
  const [view, setView] = useState<ProfileModalView>(() => mapInitialTab(initialTab));
  const [copied, setCopied] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [momentDraft, setMomentDraft] = useState('');
  const [momentMood, setMomentMood] = useState(MOODS[0]);
  const [momentPhoto, setMomentPhoto] = useState<string | null>(null);
  const [infoTip, setInfoTip] = useState<string | null>(null);
  const [editSheet, setEditSheet] = useState<
    null | 'nickname' | 'gender' | 'birthday' | 'region' | 'signature' | 'priceTag' | 'title' | 'qr'
  >(null);
  const [draftText, setDraftText] = useState('');
  const [savingField, setSavingField] = useState(false);

  const bffBonds: BffTagBond[] = useMemo(() => loadUserBffBonds(user.uid), [user.uid]);

  const hasPhoto =
    extras.customAvatarUrl === ''
      ? false
      : Boolean(extras.customAvatarUrl || user.photoURL);
  const effectiveAvatar =
    extras.customAvatarUrl === '' ? LION_LOGO : extras.customAvatarUrl || user.photoURL || LION_LOGO;
  const effectiveBg =
    extras.profileBgUrl ||
    (extras.customAvatarUrl === '' ? COVER_IMAGES.lounge : extras.customAvatarUrl || user.photoURL || COVER_IMAGES.lounge);

  const tier = getCharmTierInfo(user.charmPoints);
  const shortId = format10DigitId(user.uid);
  const frameClass = getFrameRingClass(extras.equippedFrameId);
  const vipLevel = getEffectiveVipLevel(extras);
  const signature = (bio || social.profileMeta.signature || '').trim();
  const gender = social.profileMeta.gender || 'Prefer not to say';
  const region = social.profileMeta.region || 'India';
  const inFamily = Boolean(social.family.joined);
  const roleBadge = getFamilyRoleBadge(social.family.role || 'Leader');

  // Guard Ranking — REAL aggregation of received gifts grouped by sender
  const guardRanking: GuardEntry[] = useMemo(() => {
    const map = new Map<string, GuardEntry>();
    const profileMap = new Map(leaderboard.map((p) => [p.uid, p]));
    for (const g of giftsReceived) {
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
  }, [giftsReceived, leaderboard]);

  // Gift wall summary (combine real received gifts first, show sent count transparently in Gift Wall tab)
  const receivedTotalCount = useMemo(
    () => giftsReceived.reduce((sum, r) => sum + Number(r.quantity || 1), 0),
    [giftsReceived],
  );
  const receivedGiftTypesCount = useMemo(
    () => new Set(giftsReceived.map((r) => r.giftTypeId)).size,
    [giftsReceived],
  );
  const sentTotalCount = useMemo(
    () => giftsSent.reduce((sum, r) => sum + Number(r.quantity || 1), 0),
    [giftsSent],
  );
  const starCount = Math.max(
    receivedGiftTypesCount,
    Math.floor(tier.current.level * 1 + receivedTotalCount),
  );

  const giftWallItems = useMemo(() => {
    const source = giftsReceived.length > 0 ? giftsReceived : giftsSent;
    return GIFTS.map((g) => ({
      gift: g,
      count: source
        .filter((r) => r.giftTypeId === g.id)
        .reduce((acc, r) => acc + Number(r.quantity || 1), 0),
    }));
  }, [giftsReceived, giftsSent]);

  const userRooms = useMemo(
    () => rooms.filter((r) => r.hostUid === user.uid).slice(0, 3),
    [rooms, user.uid],
  );

  const displayBffCards = useMemo(() => {
    if (bffBonds.length > 0) {
      return bffBonds.map((b, idx) => ({
        id: b.id,
        name: b.partnerName || 'BFF',
        photo: b.partnerPhoto || LION_LOGO,
        level: Math.max(1, Math.floor((b.exp || 0) / 1000) + 1),
        theme:
          b.tagId === 'bro' || b.tagId === 'guardian' || idx === 1
            ? ('blue' as const)
            : ('pink' as const),
        art: idx % 3 === 2 ? ('plane' as const) : ('room' as const),
      }));
    }
    const items: Array<{
      id: string;
      name: string;
      photo: string;
      level: number;
      theme: 'pink' | 'blue';
      art: 'room' | 'plane';
    }> = [];
    if (social.partnerName) {
      items.push({
        id: 'partner_card',
        name: social.partnerName,
        photo: LION_LOGO,
        level: 2,
        theme: 'pink',
        art: 'room',
      });
    }
    if (social.bffName) {
      items.push({
        id: 'bff_card',
        name: social.bffName,
        photo: LION_LOGO,
        level: 1,
        theme: 'blue',
        art: 'plane',
      });
    }
    return items;
  }, [bffBonds, social.partnerName, social.bffName]);

  const momentThumbnails = social.moments.slice(0, 4);

  const handleCopyId = () => {
    navigator.clipboard?.writeText(shortId).catch(() => {});
    setCopied(true);
    onToast?.(`User ID ${shortId} copied!`);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleGalleryAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !onUpdatePhoto) return;
    try {
      const compressed = await compressAvatarForCloud(file, 58000);
      await onUpdatePhoto(compressed);
    } catch (err) {
      onToast?.(err instanceof Error ? err.message : 'Could not load image.');
    }
  };

  const handleGalleryBackground = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !onUpdateBackground) return;
    try {
      const compressed = await compressAvatarForCloud(file, 55000);
      onUpdateBackground(compressed);
      onToast?.('Cover photo updated!');
    } catch (err) {
      onToast?.(err instanceof Error ? err.message : 'Could not load image.');
    }
  };

  const handleMomentPhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 720, 0.76);
      setMomentPhoto(compressed);
    } catch (err) {
      onToast?.(err instanceof Error ? err.message : 'Could not load photo.');
    }
  };

  const handlePostMoment = () => {
    const clean = momentDraft.trim();
    if (!clean && !momentPhoto) return;
    const post: MomentPost = {
      id: `mom_${Date.now()}`,
      authorUid: user.uid,
      authorName: user.displayName,
      authorPhoto: effectiveAvatar,
      text: clean || 'Shared a new photo',
      mood: momentMood,
      mediaUrl: momentPhoto || undefined,
      likes: 0,
      likedByMe: false,
      createdAt: Date.now(),
    };
    onUpdateSocial((prev) => ({
      ...prev,
      moments: [post, ...prev.moments].slice(0, 40),
    }));
    setMomentDraft('');
    setMomentPhoto(null);
    setComposerOpen(false);
    onToast?.('Moment published!');
  };

  const handleToggleLike = (id: string) => {
    onUpdateSocial((prev) => ({
      ...prev,
      moments: prev.moments.map((m) =>
        m.id === id
          ? {
              ...m,
              likedByMe: !m.likedByMe,
              likes: m.likedByMe ? Math.max(0, m.likes - 1) : m.likes + 1,
            }
          : m,
      ),
    }));
  };

  const handleBack = () => {
    if (view !== 'profile') {
      setView('profile');
      setComposerOpen(false);
      setInfoTip(null);
      return;
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-[430px] h-[100dvh] sm:h-[90vh] sm:rounded-[30px] overflow-hidden bg-white text-[#1E1E2E] flex flex-col shadow-2xl relative"
      >
        {/* ============ MAIN PROFILE VIEW ============ */}
        {view === 'profile' && (
          <>
            <div className="flex-1 overflow-y-auto bg-white pb-24">
              {/* Top Cover Banner */}
              <div className="relative h-40 bg-gradient-to-br from-[#A78BFA] via-[#8E9EF2] to-[#C4B5FD] overflow-hidden">
                <img
                  src={effectiveBg}
                  alt={user.displayName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-center opacity-75"
                />
                <div
                  className="absolute inset-0 bg-gradient-to-b from-black/25 via-transparent to-[#6E6796]/35"
                  aria-hidden="true"
                />

                {/* Top Floating Bar */}
                <div className="absolute top-0 inset-x-0 px-3.5 pt-4 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={handleBack}
                    aria-label="Back"
                    className="w-9 h-9 rounded-full bg-black/25 backdrop-blur-sm flex items-center justify-center text-white cursor-pointer hover:bg-black/40"
                  >
                    <ArrowLeft className="w-5 h-5" />
                  </button>

                  <div className="flex items-center gap-2">
                    <span className="h-8 px-2.5 rounded-full bg-black/30 backdrop-blur-sm flex items-center gap-1.5 text-white text-xs font-semibold tabular-nums">
                      <Shirt className="w-3.5 h-3.5 text-[#7DD3FC]" />
                      {extras.ownedItemIds.length + (extras.inventoryItems?.length ?? 0)}
                    </span>

                    <label
                      aria-label="Change cover photo"
                      title="Change cover photo"
                      className="w-8 h-8 rounded-full bg-black/30 backdrop-blur-sm flex items-center justify-center text-white cursor-pointer hover:bg-black/45"
                    >
                      <Repeat2 className="w-4 h-4" />
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleGalleryBackground}
                        className="sr-only"
                      />
                    </label>

                    <button
                      type="button"
                      onClick={() => setView('edit')}
                      aria-label="Edit profile settings"
                      title="Edit Profile"
                      className="w-8 h-8 rounded-full bg-black/30 backdrop-blur-sm flex items-center justify-center text-white cursor-pointer hover:bg-black/45"
                    >
                      <Settings className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>

              {/* White Overlapping Sheet */}
              <div className="relative -mt-6 rounded-t-[26px] bg-white px-4 pt-2 pb-6 space-y-5">
                {/* 1. Avatar + Name + Country */}
                <div className="flex items-end gap-3 -mt-11">
                  <label className="relative shrink-0 cursor-pointer group">
                    <div
                      className={`w-[82px] h-[82px] rounded-full overflow-hidden bg-white ring-4 ring-white shadow-md ${frameClass}`}
                    >
                      <img
                        src={effectiveAvatar}
                        alt={user.displayName}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <span className="absolute bottom-0 right-0 w-6 h-6 rounded-full bg-white text-[#64748B] shadow flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                      <Camera className="w-3.5 h-3.5" />
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleGalleryAvatar}
                      className="sr-only"
                    />
                  </label>

                  <div className="min-w-0 pb-1 space-y-0.5">
                    <h2 className="text-[20px] font-extrabold leading-tight truncate flex items-center gap-1.5">
                      <span className={`truncate ${getVipNameClass(vipLevel, 'profile')}`}>{user.displayName}</span>
                    </h2>
                    <div className="flex items-center gap-1.5 text-xs font-medium text-[#8B8FA3]">
                      <span className="text-sm leading-none">{getCountryFlag(region)}</span>
                      <span>{region}</span>
                    </div>
                  </div>
                </div>

                {/* 2. Gender + 3. Level + 4. Charm + 5. Family Rank Tag (ONLY if in family) */}
                <div className="space-y-2 -mt-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    {/* Male / Female icon */}
                    {gender === 'Male' && (
                      <span
                        title="Male"
                        aria-label="Male"
                        className="w-5 h-5 rounded-full bg-[#E0F2FE] text-[#0EA5E9] flex items-center justify-center text-xs font-black leading-none"
                      >
                        ♂
                      </span>
                    )}
                    {gender === 'Female' && (
                      <span
                        title="Female"
                        aria-label="Female"
                        className="w-5 h-5 rounded-full bg-[#FCE7F3] text-[#EC4899] flex items-center justify-center text-xs font-black leading-none"
                      >
                        ♀
                      </span>
                    )}

                    {/* Level Pill */}
                    <span className="inline-flex items-center h-[22px] px-2 rounded-md bg-gradient-to-r from-[#FF8C42] to-[#FF5E4D] text-white text-[11px] font-extrabold tracking-tight tabular-nums shadow-xs">
                      Lv.{Math.max(1, tier.current.level)}
                    </span>

                    {/* Charm Badge Pill */}
                    <CharmLevelPill charmPoints={user.charmPoints} size="xs" />

                    {/* VIP Badge Shield (V1–V12) */}
                    {vipLevel >= 1 && <VipBadge level={vipLevel} size="sm" />}

                    {/* Family Rank Tag Ribbon — ONLY shown when joined to a family */}
                    {inFamily && (
                      <FamilyTagBadge
                        tag={social.family.tag || 'FAMILY'}
                        level={social.family.level}
                        weeklyTag={
                          social.family.weeklyTierTag ||
                          getWeeklyActivenessTier(social.family.lastWeekActiveness ?? 0).tag
                        }
                        size="sm"
                        glow
                        onClick={
                          onOpenFamily
                            ? () => {
                                onClose();
                                onOpenFamily();
                              }
                            : undefined
                        }
                      />
                    )}
                  </div>

                  {/* 6. 10-digit ID + Copy Button + Owner + Live Room Status */}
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
                    {isOwner && (
                      <span className="px-2 py-[1px] rounded bg-[#F5B731]/20 border border-[#F5B731]/80 text-[10px] font-extrabold text-[#B45309]">
                        Owner
                      </span>
                    )}
                    {liveRoom && (
                      <button
                        type="button"
                        onClick={() => {
                          if (onSelectRoom) {
                            onClose();
                            onSelectRoom(liveRoom);
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#DCFCE7] border border-[#4ADE80] text-[#15803D] text-[10.5px] font-extrabold cursor-pointer hover:brightness-95"
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-[#16A34A] animate-pulse" />
                        <span>In the Room</span>
                      </button>
                    )}
                  </div>

                  {/* Small earned achievement medals */}
                  <div className="flex items-center gap-2 pt-0.5">
                    <span className="w-7 h-7 rounded-full bg-gradient-to-b from-[#FDE68A] to-[#F59E0B] border border-[#FBBF24] flex items-center justify-center shadow-xs" title="Voice Host">
                      <Sparkles className="w-3.5 h-3.5 text-[#78350F]" />
                    </span>
                    <span className="w-7 h-7 rounded-full bg-gradient-to-b from-[#FED7AA] to-[#EA580C] border border-[#FB923C] flex items-center justify-center shadow-xs" title={tier.current.name}>
                      <Crown className="w-3.5 h-3.5 text-white" />
                    </span>
                  </div>
                </div>

                {/* 7. Moments Preview Row */}
                <section className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => setView('moments')}
                    className="w-full flex items-center justify-between cursor-pointer group"
                  >
                    <span className="text-[16px] font-bold text-[#1E1E2E] flex items-baseline gap-1.5">
                      <span>Moments</span>
                      <span className="text-[13px] font-medium text-[#9CA3AF] tabular-nums">
                        {social.moments.length}
                      </span>
                    </span>
                    <ChevronRight className="w-4 h-4 text-[#A1A5B7] group-hover:translate-x-0.5 transition-transform" />
                  </button>

                  {momentThumbnails.length > 0 ? (
                    <div className="grid grid-cols-4 gap-2">
                      {momentThumbnails.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setView('moments')}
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
                    <button
                      type="button"
                      onClick={() => {
                        setView('moments');
                        setComposerOpen(true);
                      }}
                      className="w-full rounded-2xl border border-dashed border-[#D8DCE6] bg-[#FAFBFD] py-4 px-3 flex items-center justify-center gap-2 text-xs font-medium text-[#8B8FA3] hover:bg-[#F3F5FA] cursor-pointer"
                    >
                      <ImageIcon className="w-4 h-4 text-[#A5B4FC]" />
                      <span>Tap to share your first Moment photo</span>
                    </button>
                  )}
                </section>

                {/* 8. Gift Wall Card */}
                <section className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => setView('giftwall')}
                    className="w-full flex items-center justify-between cursor-pointer group"
                  >
                    <span className="text-[16px] font-bold text-[#1E1E2E]">Gift Wall</span>
                    <ChevronRight className="w-4 h-4 text-[#A1A5B7] group-hover:translate-x-0.5 transition-transform" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setView('giftwall')}
                    className="w-full rounded-2xl p-4 bg-gradient-to-r from-[#DCEBFF] via-[#ECE7FF] to-[#FFE7F3] flex items-center justify-between gap-3 cursor-pointer hover:brightness-[0.98] transition"
                  >
                    <div className="w-16 h-16 rounded-2xl bg-white shadow-sm flex items-center justify-center shrink-0">
                      <GiftIcon giftId={giftsReceived[0]?.giftTypeId || giftsSent[0]?.giftTypeId || 'crown'} size="md" />
                    </div>
                    <div className="flex-1 grid grid-cols-2 gap-2 text-center">
                      <div>
                        <p className="text-[18px] font-extrabold text-[#1E1E2E] tabular-nums leading-tight">
                          {receivedTotalCount}
                        </p>
                        <p className="text-[12px] font-medium text-[#8B8FA3]">Gift</p>
                      </div>
                      <div>
                        <p className="text-[18px] font-extrabold text-[#1E1E2E] tabular-nums leading-tight">
                          {starCount}
                        </p>
                        <p className="text-[12px] font-medium text-[#8B8FA3]">Star</p>
                      </div>
                    </div>
                  </button>
                </section>

                {/* 9. Signature */}
                <section className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-[16px] font-bold text-[#1E1E2E]">Signature</h3>
                    <button
                      type="button"
                      onClick={() => {
                        setDraftText(signature);
                        setView('edit');
                        setEditSheet('signature');
                      }}
                      className="text-[11px] font-semibold text-[#6366F1] hover:underline cursor-pointer"
                    >
                      Edit
                    </button>
                  </div>
                  <p className="text-[13.5px] leading-relaxed text-[#4B5563] whitespace-pre-wrap break-words">
                    {signature || 'No signature yet. Tap Edit to add one.'}
                  </p>
                </section>

                {/* 10. BFF Tag List */}
                <section className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => setView('bff')}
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
                        <BffMiniCard
                          key={card.id}
                          card={card}
                          onClick={() => setView('bff')}
                        />
                      ))}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setView('bff')}
                      className="w-full rounded-2xl border border-dashed border-[#E6D5A7] bg-[#FFFCF2] py-4 px-3 flex items-center justify-center gap-2 text-xs font-medium text-[#B39B5D] cursor-pointer"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>No BFF tags yet · Tap to view slots</span>
                    </button>
                  )}
                </section>

                {/* 11. Guard Row */}
                <section>
                  <button
                    type="button"
                    onClick={() => setView('guard')}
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

                {/* User Rooms Preview (if host has rooms) */}
                {userRooms.length > 0 && (
                  <section>
                    <div className="py-1.5 flex items-center justify-between gap-3">
                      <span className="text-[16px] font-bold text-[#1E1E2E]">Advanced Room</span>
                      <div className="flex items-center gap-1.5">
                        {userRooms.slice(0, 3).map((room) => (
                          <button
                            key={room.roomId}
                            type="button"
                            onClick={() => {
                              if (onSelectRoom) {
                                onClose();
                                onSelectRoom(room);
                              }
                            }}
                            title={room.title}
                            className="w-10 h-10 rounded-xl overflow-hidden bg-[#F1F5F9] border border-white shadow-xs cursor-pointer"
                          >
                            <img
                              src={COVER_IMAGES[room.coverKey] || COVER_IMAGES.lounge}
                              alt={room.title}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          </button>
                        ))}
                        <ChevronRight className="w-4 h-4 text-[#A1A5B7]" />
                      </div>
                    </div>
                  </section>
                )}

                {/* 12. Family Row (ONLY shows crest/tag/role when joined) */}
                <section className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (onOpenFamily) {
                        onClose();
                        onOpenFamily();
                      }
                    }}
                    className="w-full flex items-center justify-between cursor-pointer group"
                  >
                    <span className="text-[16px] font-bold text-[#1E1E2E]">Family</span>
                    <ChevronRight className="w-4 h-4 text-[#A1A5B7] group-hover:translate-x-0.5 transition-transform" />
                  </button>

                  {inFamily ? (
                    <button
                      type="button"
                      onClick={() => {
                        if (onOpenFamily) {
                          onClose();
                          onOpenFamily();
                        }
                      }}
                      className="w-full flex items-center gap-3.5 text-left cursor-pointer"
                    >
                      <div
                        className="w-16 h-16 rounded-full overflow-hidden flex flex-col items-center justify-center text-white shadow-md ring-2 ring-[#E9D5FF] shrink-0"
                        style={{
                          background: social.family.iconUrl
                            ? undefined
                            : `linear-gradient(135deg, ${social.family.crestColorFrom || '#6D28D9'}, ${social.family.crestColorTo || '#0EA5E9'})`,
                        }}
                      >
                        {social.family.iconUrl ? (
                          <img
                            src={social.family.iconUrl}
                            alt={social.family.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <>
                            <Crown className="w-6 h-6 text-[#FDE68A]" />
                            <span className="text-[8px] font-black uppercase tracking-wider mt-0.5">
                              {(social.family.tag || 'FAM').slice(0, 5)}
                            </span>
                          </>
                        )}
                      </div>
                      <div className="min-w-0 space-y-1.5">
                        <p className="text-[15px] font-extrabold text-[#1E1E2E] truncate">
                          {social.family.name}
                        </p>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#22C55E] text-white text-[10px] font-extrabold tabular-nums">
                            {social.family.level || 1}
                          </span>
                          <FamilyTagBadge
                            tag={social.family.tag || 'FAMILY'}
                            level={social.family.level}
                            weeklyTag={
                              social.family.weeklyTierTag ||
                              getWeeklyActivenessTier(social.family.lastWeekActiveness ?? 0).tag
                            }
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
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        if (onOpenFamily) {
                          onClose();
                          onOpenFamily();
                        }
                      }}
                      className="w-full rounded-2xl bg-[#F8FAFC] border border-dashed border-[#CBD5E1] py-3.5 px-4 flex items-center justify-between text-xs text-[#64748B] hover:bg-[#F1F5F9] cursor-pointer"
                    >
                      <span className="flex items-center gap-2 font-medium">
                        <Users className="w-4 h-4 text-[#94A3B8]" />
                        Not in a Family yet · Join or create one
                      </span>
                      <ChevronRight className="w-4 h-4 text-[#94A3B8]" />
                    </button>
                  )}
                </section>

                {/* Stats Row */}
                <section>
                  <button
                    type="button"
                    onClick={() => setView('stats')}
                    className="w-full py-1.5 flex items-center justify-between cursor-pointer group"
                  >
                    <span className="text-[16px] font-bold text-[#1E1E2E]">Stats</span>
                    <ChevronRight className="w-4 h-4 text-[#A1A5B7] group-hover:translate-x-0.5 transition-transform" />
                  </button>
                </section>
              </div>
            </div>

            {/* 13. Bottom Pinned Action Buttons */}
            <div
              className={`absolute bottom-0 inset-x-0 px-4 py-3 bg-white/95 backdrop-blur-md border-t border-[#F1F2F6] grid gap-2.5 ${
                liveRoom && onSelectRoom ? 'grid-cols-3' : 'grid-cols-2'
              }`}
            >
              {liveRoom && onSelectRoom && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onSelectRoom(liveRoom);
                  }}
                  className="min-h-[46px] rounded-full bg-gradient-to-r from-[#22C55E] to-[#16A34A] text-white text-[13px] font-bold flex items-center justify-center gap-1.5 px-2 shadow-md shadow-[#22C55E]/30 cursor-pointer hover:brightness-105 truncate"
                >
                  <span className="w-2 h-2 rounded-full bg-white animate-pulse shrink-0" />
                  <span className="truncate">In the Room</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSendGift();
                }}
                className="min-h-[46px] rounded-full bg-gradient-to-r from-[#FF6E8E] to-[#FF92A8] text-white text-[14px] font-bold flex items-center justify-center gap-2 shadow-md shadow-[#FF6E8E]/30 cursor-pointer hover:brightness-105"
              >
                <Gift className="w-4 h-4" />
                <span>Send Gift</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenChat();
                }}
                className="min-h-[46px] rounded-full bg-gradient-to-r from-[#45B8F5] to-[#6DD5FA] text-white text-[14px] font-bold flex items-center justify-center gap-2 shadow-md shadow-[#45B8F5]/30 cursor-pointer hover:brightness-105"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Chat</span>
              </button>
            </div>
          </>
        )}

        {/* ============ GUARD RANKING SUB-VIEW (Screenshot 2) ============ */}
        {view === 'guard' && (
          <div className="flex-1 flex flex-col bg-white overflow-hidden">
            <header className="h-14 px-3.5 flex items-center justify-between border-b border-[#F1F2F6] shrink-0">
              <button
                type="button"
                onClick={handleBack}
                aria-label="Back"
                className="w-9 h-9 rounded-full hover:bg-[#F3F4F6] flex items-center justify-center text-[#374151] cursor-pointer"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <h2 className="text-[17px] font-bold text-[#1E1E2E]">Guard</h2>
              <button
                type="button"
                onClick={() =>
                  setInfoTip(
                    infoTip
                      ? null
                      : 'Guard Ranking shows real supporters ordered by how much Charm they gifted you.',
                  )
                }
                aria-label="Guard info"
                className="w-9 h-9 rounded-full hover:bg-[#F3F4F6] flex items-center justify-center text-[#374151] cursor-pointer"
              >
                <HelpCircle className="w-5 h-5" />
              </button>
            </header>

            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
              {infoTip && (
                <div className="rounded-xl bg-[#EEF2FF] border border-[#C7D2FE] px-3.5 py-2.5 text-xs text-[#3730A3]">
                  {infoTip}
                </div>
              )}

              {/* Preview Card */}
              <div className="rounded-2xl bg-[#FAFBFD] border border-[#EEF0F4] p-3.5 flex items-center gap-3.5">
                <div className={`w-14 h-14 rounded-full overflow-hidden bg-white shadow-xs shrink-0 ${frameClass}`}>
                  <img
                    src={effectiveAvatar}
                    alt={user.displayName}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0">
                  <p className={`text-[16px] font-extrabold truncate ${getVipNameClass(vipLevel, 'profile')}`}>
                    {user.displayName}
                  </p>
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
                    When someone sends you gifts inside a voice room, their gifted Charm will appear here automatically.
                  </p>
                </div>
              ) : (
                <>
                  {/* Top 3 Ornate Pastel Shields */}
                  <div className="grid grid-cols-3 gap-2 items-end pt-3">
                    {/* #2 Silver-Blue */}
                    {guardRanking[1] ? (
                      <GuardShieldCard entry={guardRanking[1]} rank={2} />
                    ) : (
                      <GuardEmptyShield rank={2} />
                    )}
                    {/* #1 Gold */}
                    <GuardShieldCard entry={guardRanking[0]} rank={1} />
                    {/* #3 Rose-Bronze */}
                    {guardRanking[2] ? (
                      <GuardShieldCard entry={guardRanking[2]} rank={3} />
                    ) : (
                      <GuardEmptyShield rank={3} />
                    )}
                  </div>

                  {/* #4+ List */}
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

        {/* ============ MY BFF SUB-VIEW (Screenshot 3) ============ */}
        {view === 'bff' && (
          <div className="flex-1 flex flex-col bg-white overflow-hidden">
            <header className="h-14 px-3.5 flex items-center justify-between border-b border-[#F1F2F6] shrink-0">
              <button
                type="button"
                onClick={handleBack}
                aria-label="Back"
                className="w-9 h-9 rounded-full hover:bg-[#F3F4F6] flex items-center justify-center text-[#374151] cursor-pointer"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <h2 className="text-[17px] font-bold text-[#1E1E2E]">My BFF</h2>
              <button
                type="button"
                onClick={() =>
                  onToast?.('Send BFF gifts in rooms or buy Relationship Tags in Shop to grow BFF levels!')
                }
                aria-label="BFF info"
                className="w-9 h-9 rounded-full hover:bg-[#F3F4F6] flex items-center justify-center text-[#374151] cursor-pointer"
              >
                <HelpCircle className="w-5 h-5" />
              </button>
            </header>

            <div className="flex-1 overflow-y-auto px-4 py-6">
              <div className="relative rounded-2xl border border-[#F0DFA5] bg-gradient-to-b from-[#FFFEFA] to-[#FFFDF5] p-3.5 pt-6 space-y-5">
                {/* Golden Lotus Crest at top border */}
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-2 bg-white">
                  <svg viewBox="0 0 64 20" className="w-16 h-5" aria-hidden="true">
                    <path d="M32 2 C36 8 36 14 32 18 C28 14 28 8 32 2Z" fill="#FCE588" stroke="#EAB308" strokeWidth="1" />
                    <path d="M26 6 C21 10 18 14 20 17 C24 15 28 12 29 9Z" fill="#FEF08A" stroke="#EAB308" strokeWidth="0.9" />
                    <path d="M38 6 C43 10 46 14 44 17 C40 15 36 12 35 9Z" fill="#FEF08A" stroke="#EAB308" strokeWidth="0.9" />
                    <path d="M18 10 C12 12 9 14 8 16 C13 16 17 15 20 13Z" fill="#FEF9C3" stroke="#EAB308" strokeWidth="0.8" />
                    <path d="M46 10 C52 12 55 14 56 16 C51 16 47 15 44 13Z" fill="#FEF9C3" stroke="#EAB308" strokeWidth="0.8" />
                  </svg>
                </div>

                {/* 3-Column BFF Cards Grid */}
                <div className="grid grid-cols-3 gap-2.5">
                  {displayBffCards.map((card) => (
                    <BffMiniCard key={card.id} card={card} large />
                  ))}
                  {displayBffCards.length === 0 && (
                    <div className="col-span-3 py-6 text-center text-xs text-[#A38A42]">
                      No active BFF bonds yet. Add a Partner or BFF tag from Shop or Auction!
                    </div>
                  )}
                </div>

                {/* Golden Ornamental Divider */}
                <div className="flex items-center gap-2 px-2">
                  <div className="h-[1px] flex-1 bg-gradient-to-r from-transparent via-[#E5C97B] to-[#E5C97B]" />
                  <span className="w-2 h-2 rotate-45 bg-[#F2D57E] inline-block" />
                  <div className="h-[1px] flex-1 bg-gradient-to-l from-transparent via-[#E5C97B] to-[#E5C97B]" />
                </div>

                {/* Locked Slot Card */}
                <div className="grid grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      onToast?.('Unlock additional BFF slots from the Lio Play Shop.')
                    }
                    className="aspect-[3/4.2] rounded-xl border border-dashed border-[#E8D59E] bg-[#FFFBEB] flex flex-col items-center justify-center p-2.5 text-center gap-2.5 hover:bg-[#FEF9C3]/60 cursor-pointer"
                  >
                    <span className="w-10 h-10 rounded-full bg-[#F5EDD4] flex items-center justify-center">
                      <Lock className="w-4 h-4 text-[#CBB26A]" />
                    </span>
                    <span className="text-[11px] font-semibold text-[#C2A85D] leading-tight">
                      Tap to unlock more slots for your BFF
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ============ MOMENTS FEED SUB-VIEW (Screenshot 4) ============ */}
        {view === 'moments' && (
          <div className="flex-1 flex flex-col bg-[#F5F6FA] overflow-hidden">
            <header className="h-14 px-3.5 bg-white flex items-center justify-between border-b border-[#EBEDF2] shrink-0">
              <button
                type="button"
                onClick={handleBack}
                aria-label="Back"
                className="w-9 h-9 rounded-full hover:bg-[#F3F4F6] flex items-center justify-center text-[#374151] cursor-pointer"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <h2 className="text-[17px] font-bold text-[#1E1E2E]">Moments</h2>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onToast?.(`${social.moments.length} Moments saved in your feed.`)}
                  aria-label="Notifications"
                  className="w-9 h-9 rounded-full hover:bg-[#F3F4F6] flex items-center justify-center text-[#6B7280] relative cursor-pointer"
                >
                  <Bell className="w-5 h-5" />
                  {social.moments.length > 0 && (
                    <span className="absolute top-1.5 right-1.5 min-w-[14px] h-[14px] px-1 rounded-full bg-[#EF4444] text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                      {Math.min(9, social.moments.length)}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setComposerOpen((v) => !v)}
                  aria-label="New Moment"
                  className="w-9 h-9 rounded-full hover:bg-[#F3F4F6] flex items-center justify-center text-[#4B5563] cursor-pointer"
                >
                  <Camera className="w-5 h-5" />
                </button>
              </div>
            </header>

            <div className="flex-1 overflow-y-auto space-y-2.5 pb-6">
              {composerOpen && (
                <div className="bg-white p-4 space-y-3 border-b border-[#EBEDF2]">
                  <textarea
                    value={momentDraft}
                    onChange={(e) => setMomentDraft(e.target.value)}
                    rows={2}
                    maxLength={220}
                    placeholder="Share a moment or photo..."
                    className="w-full p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-sm text-[#1E1E2E] placeholder:text-[#94A3B8] focus:outline-none focus:ring-1 focus:ring-[#6366F1] resize-none"
                  />
                  {momentPhoto && (
                    <div className="relative rounded-xl overflow-hidden max-h-48">
                      <img src={momentPhoto} alt="Preview" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setMomentPhoto(null)}
                        className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/65 text-white flex items-center justify-center cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                      <label className="px-2.5 py-1.5 rounded-lg bg-[#EEF2FF] text-[#4F46E5] text-xs font-semibold flex items-center gap-1 shrink-0 cursor-pointer">
                        <ImageIcon className="w-3.5 h-3.5" />
                        Photo
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleMomentPhotoSelect}
                          className="sr-only"
                        />
                      </label>
                      {MOODS.map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setMomentMood(m)}
                          className={`px-2 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap cursor-pointer ${
                            momentMood === m
                              ? 'bg-[#1E1E2E] text-white'
                              : 'bg-[#F1F5F9] text-[#64748B]'
                          }`}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={handlePostMoment}
                      disabled={!momentDraft.trim() && !momentPhoto}
                      className="min-h-[34px] px-3.5 rounded-full bg-gradient-to-r from-[#45B8F5] to-[#6366F1] text-white text-xs font-bold flex items-center gap-1 disabled:opacity-40 cursor-pointer shrink-0"
                    >
                      <Send className="w-3 h-3" />
                      Post
                    </button>
                  </div>
                </div>
              )}

              {social.moments.length === 0 ? (
                <div className="bg-white py-16 px-6 text-center space-y-3">
                  <Camera className="w-10 h-10 text-[#CBD5E1] mx-auto" />
                  <p className="text-sm font-bold text-[#475569]">No Moments Yet</p>
                  <p className="text-xs text-[#94A3B8]">
                    Tap the camera button above to post your first photo or thought.
                  </p>
                </div>
              ) : (
                social.moments.map((m) => (
                  <article key={m.id} className="bg-white px-4 py-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={m.authorPhoto || effectiveAvatar}
                          alt={m.authorName || user.displayName}
                          referrerPolicy="no-referrer"
                          className="w-11 h-11 rounded-full object-cover ring-2 ring-[#FDE68A]/70 shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-[14px] font-extrabold text-[#1E1E2E] truncate">
                            {m.authorName || user.displayName}
                          </p>
                          <p className="text-[11px] text-[#9CA3AF] flex items-center gap-1">
                            <span>
                              {new Date(m.createdAt).toLocaleDateString('en-IN', {
                                day: '2-digit',
                                month: '2-digit',
                              })}
                            </span>
                            <span>·</span>
                            <span>{m.mood}</span>
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onToast?.('Moment options coming soon.')}
                        aria-label="More options"
                        className="p-1.5 text-[#9CA3AF] hover:text-[#4B5563] cursor-pointer"
                      >
                        <MoreHorizontal className="w-4 h-4" />
                      </button>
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

                    <div className="flex items-center gap-6 pt-1 text-[#6B7280]">
                      <button
                        type="button"
                        onClick={() => handleToggleLike(m.id)}
                        className={`flex items-center gap-1.5 text-xs font-semibold cursor-pointer ${
                          m.likedByMe ? 'text-[#E14974]' : 'text-[#6B7280]'
                        }`}
                      >
                        <Heart className="w-4.5 h-4.5" fill={m.likedByMe ? '#E14974' : 'none'} />
                        <span className="tabular-nums">{m.likes}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onToast?.('Comments synced in live view.')}
                        className="flex items-center gap-1.5 text-xs font-semibold text-[#6B7280] cursor-pointer"
                      >
                        <MessageCircle className="w-4.5 h-4.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(m.text).catch(() => {});
                          onToast?.('Moment copied to share!');
                        }}
                        className="flex items-center gap-1.5 text-xs font-semibold text-[#6B7280] cursor-pointer"
                      >
                        <Share2 className="w-4.5 h-4.5" />
                      </button>
                    </div>
                  </article>
                ))
              )}
            </div>
          </div>
        )}

        {/* ============ GIFT WALL SUB-VIEW ============ */}
        {view === 'giftwall' && (
          <div className="flex-1 flex flex-col bg-white overflow-hidden">
            <header className="h-14 px-3.5 flex items-center justify-between border-b border-[#F1F2F6] shrink-0">
              <button
                type="button"
                onClick={handleBack}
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
                  <p className="text-lg font-extrabold text-[#1E1E2E] tabular-nums">{receivedTotalCount}</p>
                  <p className="text-[11px] font-medium text-[#64748B]">Received</p>
                </div>
                <div className="border-x border-white/60">
                  <p className="text-lg font-extrabold text-[#1E1E2E] tabular-nums">{starCount}</p>
                  <p className="text-[11px] font-medium text-[#64748B]">Star</p>
                </div>
                <div>
                  <p className="text-lg font-extrabold text-[#1E1E2E] tabular-nums">{sentTotalCount}</p>
                  <p className="text-[11px] font-medium text-[#64748B]">Sent</p>
                </div>
              </div>

              <p className="text-xs font-medium text-[#8B8FA3]">
                {giftsReceived.length > 0
                  ? 'Showing gifts received from supporters.'
                  : 'No gifts received yet — showing your sent gift activity.'}
              </p>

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

        {/* ============ STATS SUB-VIEW ============ */}
        {view === 'stats' && (
          <div className="flex-1 flex flex-col bg-white overflow-hidden">
            <header className="h-14 px-3.5 flex items-center justify-between border-b border-[#F1F2F6] shrink-0">
              <button
                type="button"
                onClick={handleBack}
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
                    {user.charmPoints.toLocaleString()}
                  </p>
                  <CharmLevelPill charmPoints={user.charmPoints} size="xs" />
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
                    {receivedTotalCount}
                  </p>
                </div>
                <div className="rounded-2xl bg-[#FAFBFD] border border-[#EEF0F4] p-4 space-y-1">
                  <p className="text-xs text-[#8B8FA3]">Gifts Sent</p>
                  <p className="text-xl font-extrabold text-[#0284C7] tabular-nums">
                    {sentTotalCount}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ============ EDIT PROFILE SUB-VIEW (Matches Screenshot) ============ */}
        {view === 'edit' && (
          <div className="flex-1 flex flex-col bg-[#F5F6FA] overflow-hidden relative">
            <header className="h-14 px-3.5 bg-white flex items-center gap-2 border-b border-[#ECEDF2] shrink-0">
              <button
                type="button"
                onClick={() => {
                  setEditSheet(null);
                  setView('profile');
                }}
                aria-label="Back"
                className="w-9 h-9 rounded-full hover:bg-[#F3F4F6] flex items-center justify-center text-[#6B7280] cursor-pointer"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <h2 className="text-[18px] font-medium text-[#1E1E2E]">Edit Profile</h2>
            </header>

            <div className="flex-1 overflow-y-auto pb-8 space-y-2.5 pt-2">
              {/* Group 1: Avatar, Nickname, User ID, QR Code Contact Card */}
              <div className="bg-white divide-y divide-[#F1F2F6]">
                <label className="w-full px-5 py-3.5 flex items-center justify-between gap-3 cursor-pointer hover:bg-[#FAFBFD]">
                  <span className="text-[15px] text-[#2B2D3A]">Avatar</span>
                  <span className="flex items-center gap-2">
                    <img
                      src={effectiveAvatar}
                      alt={user.displayName}
                      referrerPolicy="no-referrer"
                      className="w-11 h-11 rounded-full object-cover ring-1 ring-[#E5E7EB]"
                    />
                    <ChevronRight className="w-4 h-4 text-[#B0B5C3]" />
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleGalleryAvatar}
                    className="sr-only"
                  />
                </label>

                {hasPhoto && onUpdatePhoto && (
                  <button
                    type="button"
                    onClick={() => onUpdatePhoto('')}
                    className="w-full px-5 py-2.5 flex items-center justify-between text-xs font-semibold text-[#E11D48] hover:bg-[#FFF1F2] cursor-pointer"
                  >
                    <span>Remove profile photo</span>
                    <span>Use default icon</span>
                  </button>
                )}

                <EditRow
                  label="Nickname"
                  value={user.displayName}
                  onClick={() => {
                    setDraftText(user.displayName);
                    setEditSheet('nickname');
                  }}
                />

                <EditRow
                  label="User ID"
                  value={shortId}
                  onClick={handleCopyId}
                />

                <button
                  type="button"
                  onClick={() => setEditSheet('qr')}
                  className="w-full px-5 py-4 flex items-center justify-between gap-3 cursor-pointer hover:bg-[#FAFBFD]"
                >
                  <span className="text-[15px] text-[#2B2D3A]">QR Code Contact Card</span>
                  <span className="flex items-center gap-2">
                    <QrCode className="w-5 h-5 text-[#374151]" />
                    <ChevronRight className="w-4 h-4 text-[#B0B5C3]" />
                  </span>
                </button>
              </div>

              {/* Group 2: Gender, Birthday, Region, Signature */}
              <div className="bg-white divide-y divide-[#F1F2F6]">
                <EditRow
                  label="Gender"
                  value={gender === 'Prefer not to say' ? 'Hidden' : gender}
                  onClick={() => setEditSheet('gender')}
                />

                <EditRow
                  label="Birthday"
                  value={
                    social.profileMeta.birthday
                      ? social.profileMeta.birthday.replace(/-/g, '/')
                      : 'Not set'
                  }
                  onClick={() => {
                    setDraftText(social.profileMeta.birthday || '2004-12-04');
                    setEditSheet('birthday');
                  }}
                />

                <button
                  type="button"
                  onClick={() => {
                    setDraftText(region);
                    setEditSheet('region');
                  }}
                  className="w-full px-5 py-4 flex items-center justify-between gap-3 cursor-pointer hover:bg-[#FAFBFD]"
                >
                  <span className="text-[15px] text-[#2B2D3A]">Region</span>
                  <span className="flex items-center gap-2 min-w-0">
                    <span className="text-base leading-none">{getCountryFlag(region)}</span>
                    <span className="text-[14px] text-[#9499A8] truncate">{region}</span>
                    <ChevronRight className="w-4 h-4 text-[#B0B5C3] shrink-0" />
                  </span>
                </button>

                <EditRow
                  label="Signature"
                  value={signature || 'Write something...'}
                  onClick={() => {
                    setDraftText(signature);
                    setEditSheet('signature');
                  }}
                />
              </div>

              {/* Group 3: Price Tag, Title, Badge, Level */}
              <div className="bg-white divide-y divide-[#F1F2F6]">
                <EditRow
                  label="Price Tag"
                  value={social.profileMeta.priceTag || '100 Flowers'}
                  onClick={() => {
                    setDraftText(social.profileMeta.priceTag || '100 Flowers');
                    setEditSheet('priceTag');
                  }}
                />

                <EditRow
                  label="Title"
                  value={social.profileMeta.title || 'None'}
                  onClick={() => setEditSheet('title')}
                />

                <button
                  type="button"
                  onClick={() => setView('stats')}
                  className="w-full px-5 py-4 flex items-center justify-between gap-3 cursor-pointer hover:bg-[#FAFBFD]"
                >
                  <span className="text-[15px] text-[#2B2D3A]">Badge</span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-6 h-6 rounded-full bg-gradient-to-b from-[#FDE68A] to-[#F59E0B] border border-[#FBBF24] flex items-center justify-center">
                      <Sparkles className="w-3 h-3 text-[#78350F]" />
                    </span>
                    <span className="w-6 h-6 rounded-full bg-gradient-to-b from-[#FED7AA] to-[#EA580C] border border-[#FB923C] flex items-center justify-center">
                      <Crown className="w-3 h-3 text-white" />
                    </span>
                    <ChevronRight className="w-4 h-4 text-[#B0B5C3] ml-1" />
                  </span>
                </button>

                <EditRow
                  label="Level"
                  value={`Lv.${Math.max(1, tier.current.level)}`}
                  onClick={() => setView('stats')}
                />
              </div>

              {/* Cover Background option inside Profile Settings only */}
              <div className="bg-white">
                <label className="w-full px-5 py-4 flex items-center justify-between gap-3 cursor-pointer hover:bg-[#FAFBFD]">
                  <span className="text-[15px] text-[#2B2D3A]">Cover Photo</span>
                  <span className="flex items-center gap-2 text-[14px] text-[#9499A8]">
                    <ImageIcon className="w-4 h-4 text-[#6366F1]" />
                    <span>Change</span>
                    <ChevronRight className="w-4 h-4 text-[#B0B5C3]" />
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleGalleryBackground}
                    className="sr-only"
                  />
                </label>
              </div>
            </div>

            {/* Inline Field Editor Modal inside Edit Profile */}
            {editSheet && (
              <div
                className="absolute inset-0 z-30 bg-black/45 flex items-end sm:items-center justify-center p-0 sm:p-4"
                onClick={() => setEditSheet(null)}
              >
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="w-full sm:max-w-[360px] rounded-t-3xl sm:rounded-3xl bg-white p-5 space-y-4 shadow-2xl"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-[16px] font-bold text-[#1E1E2E]">
                      {editSheet === 'nickname'
                        ? 'Edit Nickname'
                        : editSheet === 'gender'
                          ? 'Select Gender'
                          : editSheet === 'birthday'
                            ? 'Select Birthday'
                            : editSheet === 'region'
                              ? 'Edit Region'
                              : editSheet === 'signature'
                                ? 'Edit Signature'
                                : editSheet === 'priceTag'
                                  ? 'Select Price Tag'
                                  : editSheet === 'title'
                                    ? 'Select Title'
                                    : 'QR Code Contact Card'}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setEditSheet(null)}
                      aria-label="Close"
                      className="w-8 h-8 rounded-full bg-[#F3F4F6] flex items-center justify-center text-[#6B7280] cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {editSheet === 'nickname' && (
                    <div className="space-y-3">
                      <input
                        value={draftText}
                        onChange={(e) => setDraftText(e.target.value)}
                        maxLength={32}
                        placeholder="Enter nickname"
                        className="w-full h-11 px-3.5 rounded-xl bg-[#F5F6FA] border border-[#E5E7EB] text-sm text-[#1E1E2E] focus:outline-none focus:ring-2 focus:ring-[#45B8F5]"
                      />
                      <button
                        type="button"
                        disabled={savingField || !draftText.trim()}
                        onClick={async () => {
                          setSavingField(true);
                          try {
                            await onUpdateBio(draftText.trim(), signature);
                            onToast?.('Nickname updated!');
                            setEditSheet(null);
                          } finally {
                            setSavingField(false);
                          }
                        }}
                        className="w-full min-h-[42px] rounded-full bg-gradient-to-r from-[#45B8F5] to-[#6DD5FA] text-white text-sm font-bold disabled:opacity-50 cursor-pointer"
                      >
                        {savingField ? 'Saving...' : 'Save Nickname'}
                      </button>
                    </div>
                  )}

                  {editSheet === 'gender' && (
                    <div className="space-y-2">
                      {(['Male', 'Female', 'Other', 'Prefer not to say'] as ProfileExtendedMeta['gender'][]).map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => {
                            onUpdateSocial((prev) => ({
                              ...prev,
                              profileMeta: { ...prev.profileMeta, gender: opt },
                            }));
                            onToast?.('Gender updated!');
                            setEditSheet(null);
                          }}
                          className={`w-full px-4 py-3 rounded-xl text-left text-sm font-semibold flex items-center justify-between cursor-pointer ${
                            gender === opt
                              ? opt === 'Female'
                                ? 'bg-[#FCE7F3] text-[#DB2777]'
                                : 'bg-[#E0F2FE] text-[#0284C7]'
                              : 'bg-[#F8FAFC] text-[#334155] hover:bg-[#F1F5F9]'
                          }`}
                        >
                          <span>
                            {opt === 'Male'
                              ? '♂ Male'
                              : opt === 'Female'
                                ? '♀ Female'
                                : opt === 'Prefer not to say'
                                  ? 'Hidden'
                                  : opt}
                          </span>
                          {gender === opt && <Check className="w-4 h-4" />}
                        </button>
                      ))}
                    </div>
                  )}

                  {editSheet === 'birthday' && (
                    <div className="space-y-3">
                      <input
                        type="date"
                        value={draftText}
                        onChange={(e) => setDraftText(e.target.value)}
                        className="w-full h-11 px-3.5 rounded-xl bg-[#F5F6FA] border border-[#E5E7EB] text-sm text-[#1E1E2E]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateSocial((prev) => ({
                            ...prev,
                            profileMeta: { ...prev.profileMeta, birthday: draftText },
                          }));
                          onToast?.('Birthday updated!');
                          setEditSheet(null);
                        }}
                        className="w-full min-h-[42px] rounded-full bg-gradient-to-r from-[#45B8F5] to-[#6DD5FA] text-white text-sm font-bold cursor-pointer"
                      >
                        Save Birthday
                      </button>
                    </div>
                  )}

                  {editSheet === 'region' && (
                    <div className="space-y-3">
                      <input
                        value={draftText}
                        onChange={(e) => setDraftText(e.target.value)}
                        maxLength={40}
                        placeholder="Search country (e.g. India, USA, UAE)..."
                        className="w-full h-10 px-3.5 rounded-xl bg-[#F5F6FA] border border-[#E5E7EB] text-sm text-[#1E1E2E] focus:outline-none focus:ring-2 focus:ring-[#45B8F5]"
                      />
                      <div className="max-h-60 overflow-y-auto divide-y divide-[#F1F2F6] rounded-xl border border-[#EEF0F4]">
                        {WORLD_COUNTRIES.filter((c) => {
                          const q = draftText.trim().toLowerCase();
                          if (!q) return true;
                          return (
                            c.name.toLowerCase().includes(q) ||
                            c.code.toLowerCase().includes(q)
                          );
                        }).map((c) => {
                          const selected =
                            region.toLowerCase() === c.name.toLowerCase();
                          return (
                            <button
                              key={c.code}
                              type="button"
                              onClick={() => {
                                onUpdateSocial((prev) => ({
                                  ...prev,
                                  profileMeta: {
                                    ...prev.profileMeta,
                                    region: c.name,
                                  },
                                }));
                                onToast?.(`Region set to ${c.flag} ${c.name}`);
                                setEditSheet(null);
                              }}
                              className={`w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left cursor-pointer ${
                                selected
                                  ? 'bg-[#E0F2FE] text-[#0369A1]'
                                  : 'bg-white text-[#1E1E2E] hover:bg-[#F8FAFC]'
                              }`}
                            >
                              <span className="flex items-center gap-2.5 min-w-0">
                                <span className="text-xl leading-none shrink-0">
                                  {c.flag}
                                </span>
                                <span className="text-sm font-medium truncate">
                                  {c.name}
                                </span>
                              </span>
                              {selected && (
                                <Check className="w-4 h-4 text-[#0284C7] shrink-0" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {editSheet === 'signature' && (
                    <div className="space-y-3">
                      <textarea
                        value={draftText}
                        onChange={(e) => setDraftText(e.target.value)}
                        rows={4}
                        maxLength={160}
                        placeholder="Write anything or add emojis..."
                        className="w-full p-3.5 rounded-xl bg-[#F5F6FA] border border-[#E5E7EB] text-sm text-[#1E1E2E] resize-none focus:outline-none focus:ring-2 focus:ring-[#45B8F5]"
                      />
                      <p className="text-[11px] text-[#9499A8] text-right tabular-nums">
                        {draftText.length}/160
                      </p>
                      <button
                        type="button"
                        disabled={savingField}
                        onClick={async () => {
                          setSavingField(true);
                          try {
                            const nextSig = draftText.trim();
                            onUpdateSocial((prev) => ({
                              ...prev,
                              profileMeta: { ...prev.profileMeta, signature: nextSig },
                            }));
                            await onUpdateBio(user.displayName, nextSig);
                            onToast?.('Signature updated!');
                            setEditSheet(null);
                          } finally {
                            setSavingField(false);
                          }
                        }}
                        className="w-full min-h-[42px] rounded-full bg-gradient-to-r from-[#FF6E8E] to-[#FF92A8] text-white text-sm font-bold disabled:opacity-50 cursor-pointer"
                      >
                        {savingField ? 'Saving...' : 'Save Signature'}
                      </button>
                    </div>
                  )}

                  {editSheet === 'priceTag' && (
                    <div className="space-y-2">
                      {['100 Flowers', '500 Flowers', '1,000 Coins', 'Royal Rose', 'Golden Crown'].map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => {
                            onUpdateSocial((prev) => ({
                              ...prev,
                              profileMeta: { ...prev.profileMeta, priceTag: tag },
                            }));
                            onToast?.('Price Tag updated!');
                            setEditSheet(null);
                          }}
                          className={`w-full px-4 py-3 rounded-xl text-left text-sm font-semibold flex items-center justify-between cursor-pointer ${
                            (social.profileMeta.priceTag || '100 Flowers') === tag
                              ? 'bg-[#FFF7ED] text-[#EA580C]'
                              : 'bg-[#F8FAFC] text-[#334155] hover:bg-[#F1F5F9]'
                          }`}
                        >
                          <span>{tag}</span>
                          {(social.profileMeta.priceTag || '100 Flowers') === tag && (
                            <Check className="w-4 h-4" />
                          )}
                        </button>
                      ))}
                    </div>
                  )}

                  {editSheet === 'title' && (
                    <div className="space-y-2">
                      {['None', 'Rising Star', 'Voice Host', 'Charm Icon', 'Royal Lion'].map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => {
                            onUpdateSocial((prev) => ({
                              ...prev,
                              profileMeta: { ...prev.profileMeta, title: t },
                            }));
                            onToast?.('Title updated!');
                            setEditSheet(null);
                          }}
                          className={`w-full px-4 py-3 rounded-xl text-left text-sm font-semibold flex items-center justify-between cursor-pointer ${
                            (social.profileMeta.title || 'None') === t
                              ? 'bg-[#EEF2FF] text-[#4F46E5]'
                              : 'bg-[#F8FAFC] text-[#334155] hover:bg-[#F1F5F9]'
                          }`}
                        >
                          <span>{t}</span>
                          {(social.profileMeta.title || 'None') === t && (
                            <Check className="w-4 h-4" />
                          )}
                        </button>
                      ))}
                    </div>
                  )}

                  {editSheet === 'qr' && (
                    <div className="py-2 flex flex-col items-center gap-3 text-center">
                      <div className="w-40 h-40 rounded-2xl bg-[#FAFBFD] border border-[#E5E7EB] flex flex-col items-center justify-center gap-2">
                        <QrCode className="w-24 h-24 text-[#1E1E2E]" />
                      </div>
                      <div>
                        <p className={`text-base font-extrabold ${getVipNameClass(vipLevel, 'profile')}`}>{user.displayName}</p>
                        <p className="text-xs text-[#8B8FA3] tabular-nums">ID: {shortId}</p>
                      </div>
                      <button
                        type="button"
                        onClick={handleCopyId}
                        className="w-full min-h-[40px] rounded-full bg-gradient-to-r from-[#45B8F5] to-[#6DD5FA] text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Copy className="w-4 h-4" />
                        Copy User ID
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function EditRow({
  label,
  value,
  onClick,
}: {
  label: string;
  value: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full px-5 py-4 flex items-center justify-between gap-3 cursor-pointer hover:bg-[#FAFBFD]"
    >
      <span className="text-[15px] text-[#2B2D3A] shrink-0">{label}</span>
      <span className="flex items-center gap-1.5 min-w-0">
        <span className="text-[14px] text-[#9499A8] truncate max-w-[180px]">{value}</span>
        <ChevronRight className="w-4 h-4 text-[#B0B5C3] shrink-0" />
      </span>
    </button>
  );
}

function BffMiniCard({
  card,
  large = false,
  onClick,
}: {
  card: {
    id: string;
    name: string;
    photo: string;
    level: number;
    theme: 'pink' | 'blue';
    art: 'room' | 'plane';
  };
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
      {/* Subtle diagonal shimmer beam */}
      <div
        className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/20 to-transparent pointer-events-none"
        aria-hidden="true"
      />

      {/* Top level ribbon */}
      <div
        className={`relative z-10 px-2.5 py-0.5 rounded-b-lg text-white text-[10px] font-black tracking-wide flex items-center gap-1 shadow-xs ${
          isPink ? 'bg-[#F06292]' : 'bg-[#4D8DF6]'
        }`}
      >
        <span>{isPink ? '🎀' : '🤝'}</span>
        <span>LV{card.level}</span>
      </div>

      {/* Center gift art */}
      <div className="relative z-10 flex items-center justify-center my-auto">
        {card.art === 'plane' ? (
          <Send className="w-8 h-8 text-white drop-shadow-md -rotate-12" />
        ) : (
          <Gift className="w-8 h-8 text-[#FEF08A] drop-shadow-md" />
        )}
      </div>

      {/* Partner circular avatar + name */}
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

function GuardShieldCard({
  entry,
  rank,
}: {
  entry: GuardEntry;
  rank: 1 | 2 | 3;
}) {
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
      {/* Ornate Crown on top */}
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

      {/* Shield Body */}
      <div
        className={`relative w-full rounded-t-xl rounded-b-[42px] border-2 bg-gradient-to-b ${palette.bg} ${palette.height} px-1.5 flex flex-col items-center gap-2 shadow-sm overflow-hidden`}
        style={{ borderColor: palette.border }}
      >
        {/* Soft diamond check overlay */}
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

function GuardEmptyShield({ rank }: { rank: 2 | 3 }) {
  return (
    <div className="rounded-t-xl rounded-b-[36px] border border-dashed border-[#D8DCE6] bg-[#FAFBFD] py-8 px-2 flex flex-col items-center justify-center gap-1.5 text-[#CBD5E1]">
      <span className="text-xs font-extrabold">#{rank}</span>
      <span className="text-[10px]">Open</span>
    </div>
  );
}
