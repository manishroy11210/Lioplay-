import { useMemo, useState } from 'react';
import {
  Camera,
  Church,
  Flag,
  Heart,
  MessageCircle,
  Plus,
  Send,
  Share2,
  Sparkles,
  Users,
} from 'lucide-react';
import type { MomentPost, SocialStoreData } from '../lib/socialStore';
import type { UserExtras } from '../lib/shopCatalog';
import type { GiftRecord, PublicFamily, PublicProfile, UserAccount, VoiceRoom } from '../types';
import { FamilyView } from './FamilyView';
import { SocialExtrasView } from './SocialExtrasView';
import {
  ChurchRingsIcon,
  FamilyShieldIcon,
  MomentsSwirlIcon,
  NearbyPinIcon,
} from './CustomIcons';

interface OtherViewProps {
  user: UserAccount | null;
  leaderboard: PublicProfile[];
  remoteFamilies?: PublicFamily[];
  rooms: VoiceRoom[];
  liveRoomUsers?: Record<string, string[]>;
  appOwnerUids?: Set<string>;
  giftsSent?: GiftRecord[];
  giftsReceived?: GiftRecord[];
  social: SocialStoreData;
  extras?: UserExtras;
  onUpdateExtras?: (updater: (prev: UserExtras) => UserExtras) => void;
  onUpdateProfile?: (displayName: string, bio: string) => Promise<void>;
  onUpdatePhoto?: (url: string) => Promise<void> | void;
  onUpdateBackground?: (url: string | null) => void;
  onSignIn: () => void;
  onUpdateSocial: (updater: (prev: SocialStoreData) => SocialStoreData) => void;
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
  onSelectRoom: (room: VoiceRoom) => void;
  onOpenFamilyRanking?: () => void;
  onOpenUserProfile?: (target: { uid: string; displayName: string; photoURL?: string }) => void;
  onOpenDirectChat?: (target: { uid: string; displayName: string; photoURL?: string }) => void;
  onToast: (msg: string) => void;
  initialSection?: 'moments' | 'family' | 'church';
}

type OtherSection = 'moments' | 'family' | 'church';

const MOOD_TAGS = ['#Vibes', '#Singing', '#MidnightChai', '#Shayari', '#Party', '#RoyalLounge'];

const STARTER_MOMENTS: MomentPost[] = [
  {
    id: 'starter_moment_1',
    authorUid: 'manish_host',
    authorName: 'Manish Ray',
    authorPhoto: '/assets/aistudio/75249b58a19241f60e4f5ec4ad3b80c4_895d5d41.jpg',
    text: 'Acoustic jam session live tonight in Midnight Lounge! Mic 1 open for everyone 🎶🦁',
    mood: '#Singing',
    likes: 18,
    likedByMe: false,
    createdAt: Date.now() - 38 * 60 * 1000,
  },
  {
    id: 'starter_moment_2',
    authorUid: 'priya_voice',
    authorName: 'Priya Sharma',
    text: 'Late night tea & ghazals with friends. Sending love to everyone in the Pride Family! ☕✨',
    mood: '#MidnightChai',
    likes: 24,
    likedByMe: true,
    createdAt: Date.now() - 2 * 60 * 60 * 1000,
  },
  {
    id: 'starter_moment_3',
    authorUid: 'kabir_poet',
    authorName: 'Kabir Varma',
    text: 'Hazaaron khwahishein aisi ki har khwahish pe dam nikle... Dastoor Shayari courtyard is open tonight 📜🌹',
    mood: '#Shayari',
    likes: 31,
    likedByMe: false,
    createdAt: Date.now() - 5 * 60 * 60 * 1000,
  },
];

export function OtherView({
  user,
  leaderboard,
  remoteFamilies = [],
  rooms,
  liveRoomUsers = {},
  appOwnerUids,
  giftsSent = [],
  giftsReceived = [],
  social,
  extras,
  onUpdateExtras,
  onUpdateProfile,
  onUpdatePhoto,
  onUpdateBackground,
  onSignIn,
  onUpdateSocial,
  onSpendCoins,
  onSendFamilyCoinGift,
  onAwardCoins,
  onStealRemoteFamily,
  onJoinFamily,
  onLeaveFamily,
  onContributeActivity,
  onOpenWallet,
  onOpenRooms,
  onSelectRoom,
  onOpenFamilyRanking,
  onOpenUserProfile,
  onOpenDirectChat,
  onToast,
  initialSection = 'moments',
}: OtherViewProps) {
  const [section, setSection] = useState<OtherSection>(initialSection);
  const [draftText, setDraftText] = useState('');
  const [draftMood, setDraftMood] = useState('#Vibes');
  const [posting, setPosting] = useState(false);

  // Combine user posted moments with starter community moments
  const allMoments = useMemo(() => {
    const list = [...social.moments, ...STARTER_MOMENTS];
    // Deduplicate by id
    const seen = new Set<string>();
    return list.filter((m) => {
      if (seen.has(m.id)) return false;
      seen.add(m.id);
      return true;
    });
  }, [social.moments]);

  const handlePostMoment = () => {
    if (!user) {
      onSignIn();
      return;
    }
    const trimmed = draftText.trim();
    if (!trimmed) return;
    setPosting(true);
    const newMoment: MomentPost = {
      id: `moment_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      authorUid: user.uid,
      authorName: user.displayName,
      authorPhoto: user.photoURL,
      text: trimmed,
      mood: draftMood,
      likes: 1,
      likedByMe: true,
      createdAt: Date.now(),
    };
    onUpdateSocial((prev) => ({
      ...prev,
      moments: [newMoment, ...prev.moments].slice(0, 50),
    }));
    setDraftText('');
    setPosting(false);
    onToast('Moment shared with community!');
  };

  const handleToggleLike = (momentId: string) => {
    if (!user) {
      onSignIn();
      return;
    }
    onUpdateSocial((prev) => {
      const existsInCustom = prev.moments.some((m) => m.id === momentId);
      if (existsInCustom) {
        return {
          ...prev,
          moments: prev.moments.map((m) =>
            m.id === momentId
              ? {
                  ...m,
                  likedByMe: !m.likedByMe,
                  likes: m.likedByMe ? Math.max(0, m.likes - 1) : m.likes + 1,
                }
              : m,
          ),
        };
      }
      // If it's a starter moment, clone it to custom moments with toggled like
      const starter = STARTER_MOMENTS.find((m) => m.id === momentId);
      if (starter) {
        const cloned: MomentPost = {
          ...starter,
          likedByMe: !starter.likedByMe,
          likes: starter.likedByMe ? starter.likes - 1 : starter.likes + 1,
        };
        return {
          ...prev,
          moments: [cloned, ...prev.moments],
        };
      }
      return prev;
    });
  };

  return (
    <div className="space-y-6 pb-24 md:pb-12 max-w-4xl mx-auto">
      {/* Discover Top Bar: Moments Pill + Church / Family / Nearby Icon Tiles (Exact Screenshot Match) */}
      <section className="space-y-3">
        <button
          type="button"
          onClick={() => setSection('moments')}
          className={`w-full rounded-2xl px-4 py-3 flex items-center justify-between gap-3 transition-all cursor-pointer border ${
            section === 'moments'
              ? 'bg-[#2E2028] border-[#38BDF8]/45 shadow-lg'
              : 'bg-[#24191F] border-white/10 hover:bg-[#2C1F26]'
          }`}
        >
          <span className="flex items-center gap-3 min-w-0">
            <MomentsSwirlIcon className="w-8 h-8 shrink-0" />
            <span className="text-base font-bold text-[#F7F5F0]">Moments</span>
            <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#FF4D4F] text-white text-[11px] font-bold flex items-center justify-center tabular-nums">
              {Math.min(99, allMoments.length)}
            </span>
          </span>
          <span className="flex items-center gap-2 shrink-0">
            {user?.photoURL && (
              <span className="relative">
                <img
                  src={user.photoURL}
                  alt={user.displayName}
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-full object-cover ring-1 ring-white/20"
                />
                <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#FF4D4F] ring-2 ring-[#2E2028]" />
              </span>
            )}
            <span className="text-[#A9A4B2] text-sm font-bold">›</span>
          </span>
        </button>

        <div className="grid grid-cols-3 gap-3">
          {/* 1. church */}
          <button
            type="button"
            onClick={() => setSection('church')}
            className={`rounded-2xl p-3.5 flex flex-col items-center justify-center gap-2 transition-all cursor-pointer border ${
              section === 'church'
                ? 'bg-[#361E2B] border-[#EC4899]/60 shadow-lg'
                : 'bg-[#24191F] border-white/10 hover:bg-[#2E2028]'
            }`}
          >
            <ChurchRingsIcon className="w-12 h-12 shrink-0 drop-shadow-md" />
            <span className="text-xs sm:text-sm font-semibold text-[#F7F5F0]">church</span>
          </button>

          {/* 2. family */}
          <button
            type="button"
            onClick={() => setSection('family')}
            className={`relative rounded-2xl p-3.5 flex flex-col items-center justify-center gap-2 transition-all cursor-pointer border ${
              section === 'family'
                ? 'bg-[#35251A] border-[#F59E0B]/60 shadow-lg'
                : 'bg-[#24191F] border-white/10 hover:bg-[#2E2028]'
            }`}
          >
            <FamilyShieldIcon className="w-12 h-12 shrink-0 drop-shadow-md" />
            <span className="text-xs sm:text-sm font-semibold text-[#F7F5F0]">family</span>
            <span className="absolute bottom-3 right-3 w-2 h-2 rounded-full bg-[#FF4D4F]" />
          </button>

          {/* 3. nearby */}
          <button
            type="button"
            onClick={onOpenRooms}
            className="rounded-2xl p-3.5 flex flex-col items-center justify-center gap-2 transition-all cursor-pointer border bg-[#24191F] border-white/10 hover:bg-[#1E2E2B] hover:border-[#34E5B5]/45"
          >
            <NearbyPinIcon className="w-12 h-12 shrink-0 drop-shadow-md" />
            <span className="text-xs sm:text-sm font-semibold text-[#F7F5F0]">nearby</span>
          </button>
        </div>
      </section>

      {/* SECTION 1: MOMENTS FEED & COMPOSER */}
      {section === 'moments' && (
        <div className="space-y-5">
          {/* Post Moment Card */}
          <section className="rounded-3xl bg-[#24191F] border border-white/8 p-4 sm:p-5 space-y-3.5 shadow-lg">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-[#36252E] flex items-center justify-center overflow-hidden shrink-0 ring-1 ring-white/10">
                {user?.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="font-bold text-[#F7F5F0] text-sm">
                    {user ? user.displayName.charAt(0).toUpperCase() : 'M'}
                  </span>
                )}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#F7F5F0] truncate">
                  {user ? user.displayName : 'Guest Member'}
                </p>
                <p className="text-[11px] text-[#A9A4B2]">Share what's on your mind with the lounge</p>
              </div>
            </div>

            <textarea
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
              maxLength={220}
              rows={3}
              placeholder="Post a voice update, song lyrics, or shoutout..."
              className="w-full bg-[#181116] border border-white/8 rounded-2xl p-3 text-xs sm:text-sm text-[#F7F5F0] placeholder:text-[#6F6A7A] focus:outline-none focus:ring-1 focus:ring-[#38BDF8] resize-none"
            />

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full">
                {MOOD_TAGS.map((tag) => (
                  <button
                    key={tag}
                    onClick={() => setDraftMood(tag)}
                    className={`px-2.5 py-1 rounded-xl text-[11px] font-semibold transition-colors cursor-pointer ${
                      draftMood === tag
                        ? 'bg-[#38BDF8] text-[#081827]'
                        : 'bg-white/8 text-[#C9C3D1] hover:bg-white/12'
                    }`}
                  >
                    {tag}
                  </button>
                ))}
              </div>

              <button
                onClick={handlePostMoment}
                disabled={!draftText.trim() || posting}
                className="min-h-[38px] px-5 rounded-xl bg-gradient-to-r from-[#38BDF8] to-[#8B5CF6] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-45 hover:brightness-110 ml-auto"
              >
                <Send className="w-3.5 h-3.5" />
                {posting ? 'Posting...' : 'Post Moment'}
              </button>
            </div>
          </section>

          {/* Community Feed Stream */}
          <section className="space-y-3.5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#A9A4B2] flex items-center gap-2 px-1">
              <Sparkles className="w-3.5 h-3.5 text-[#F5B731]" />
              Latest Lounge Moments
            </h2>

            <div className="space-y-3">
              {allMoments.map((moment) => (
                <article
                  key={moment.id}
                  className="rounded-3xl bg-[#24191F] border border-white/6 p-4 sm:p-5 space-y-3 shadow-md hover:border-white/12 transition-colors"
                >
                  <div className="flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        if (onOpenUserProfile && moment.authorUid && !moment.authorUid.includes('_')) {
                          onOpenUserProfile({
                            uid: moment.authorUid,
                            displayName: moment.authorName,
                            photoURL: moment.authorPhoto,
                          });
                        }
                      }}
                      className="flex items-center gap-3 min-w-0 text-left cursor-pointer hover:opacity-90"
                    >
                      <div className="w-10 h-10 rounded-full bg-[#36252E] flex items-center justify-center overflow-hidden shrink-0 ring-1 ring-white/10">
                        {moment.authorPhoto ? (
                          <img
                            src={moment.authorPhoto}
                            alt={moment.authorName}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span className="font-bold text-[#F7F5F0] text-sm">
                            {moment.authorName.charAt(0).toUpperCase()}
                          </span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#F7F5F0] truncate">
                          {moment.authorName}
                        </p>
                        <p className="text-[11px] text-[#A9A4B2]">
                          {new Date(moment.createdAt).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </p>
                      </div>
                    </button>

                    <span className="px-2.5 py-1 rounded-full bg-[#38BDF8]/15 border border-[#38BDF8]/30 text-[11px] font-semibold text-[#7DD3FC]">
                      {moment.mood}
                    </span>
                  </div>

                  <p className="text-xs sm:text-sm text-[#E6E2EC] leading-relaxed whitespace-pre-line">
                    {moment.text}
                  </p>

                  <div className="flex items-center justify-between pt-2 border-t border-white/6">
                    <button
                      onClick={() => handleToggleLike(moment.id)}
                      className={`min-h-[34px] px-3 rounded-xl flex items-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                        moment.likedByMe
                          ? 'bg-[#F45B69]/20 text-[#FF8595]'
                          : 'bg-white/6 text-[#A9A4B2] hover:bg-white/10'
                      }`}
                    >
                      <Heart
                        className="w-4 h-4"
                        fill={moment.likedByMe ? '#F45B69' : 'none'}
                        stroke={moment.likedByMe ? '#F45B69' : 'currentColor'}
                      />
                      <span>{moment.likes}</span>
                    </button>

                    <button
                      onClick={() => onToast('Moment link copied!')}
                      aria-label="Share moment"
                      className="min-h-[34px] px-3 rounded-xl bg-white/6 hover:bg-white/10 text-xs font-semibold text-[#A9A4B2] flex items-center gap-1.5 cursor-pointer"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      Share
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* SECTION 2: FAMILY VIEW (EMBEDDED) */}
      {section === 'family' && (
        <FamilyView
          user={user}
          leaderboard={leaderboard}
          remoteFamilies={remoteFamilies}
          social={social}
          extras={extras}
          rooms={rooms}
          liveRoomUsers={liveRoomUsers}
          appOwnerUids={appOwnerUids}
          giftsSent={giftsSent}
          giftsReceived={giftsReceived}
          onBack={() => setSection('moments')}
          onSignIn={onSignIn}
          onUpdateSocial={onUpdateSocial}
          onUpdateExtras={onUpdateExtras}
          onUpdateProfile={onUpdateProfile}
          onUpdatePhoto={onUpdatePhoto}
          onUpdateBackground={onUpdateBackground}
          onSelectRoom={onSelectRoom}
          onSpendCoins={onSpendCoins}
          onSendFamilyCoinGift={onSendFamilyCoinGift}
          onAwardCoins={onAwardCoins}
          onStealRemoteFamily={onStealRemoteFamily}
          onJoinFamily={onJoinFamily}
          onLeaveFamily={onLeaveFamily}
          onContributeActivity={onContributeActivity}
          onOpenWallet={onOpenWallet}
          onOpenRooms={onOpenRooms}
          onOpenFamilyRanking={onOpenFamilyRanking}
          onOpenDirectChat={onOpenDirectChat}
          onToast={onToast}
        />
      )}

      {/* SECTION 3: CHURCH (WEDDING & CELEBRATION HALL) */}
      {section === 'church' && (
        <SocialExtrasView
          mode="wedding"
          user={user}
          leaderboard={leaderboard}
          social={social}
          onBack={() => setSection('moments')}
          onSignIn={onSignIn}
          onUpdateSocial={onUpdateSocial}
          onToast={onToast}
        />
      )}
    </div>
  );
}
