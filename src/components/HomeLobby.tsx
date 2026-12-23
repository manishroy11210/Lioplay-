import { useMemo, useState } from 'react';
import {
  CalendarCheck,
  Check,
  Crown,
  Gamepad2,
  Gift,
  Globe,
  Mic,
  Plus,
  Radio,
  Search,
  Share2,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { COVER_IMAGES, getCharmTierInfo } from '../lib/catalog';
import { getFrameRingClass } from '../lib/shopCatalog';
import type { PublicProfile, UserAccount, VoiceRoom } from '../types';
import { LioCoinIcon } from './LioCoinIcon';
import { FriendsDomeIcon, RankingDomeIcon, TasksDomeIcon } from './CustomIcons';

interface HomeLobbyProps {
  user: UserAccount | null;
  rooms: VoiceRoom[];
  leaderboard: PublicProfile[];
  liveRoomUsers?: Record<string, string[]>;
  onSignIn: () => void;
  onOpenRooms: () => void;
  onSelectRoom: (room: VoiceRoom) => void;
  onOpenCreateRoom: () => void;
  myRoom?: VoiceRoom | null;
  onOpenCharm: () => void;
  onOpenWallet: () => void;
  onOpenRankings: () => void;
  onOpenTasks: () => void;
  onOpenVip: () => void;
  onClaimDaily: () => Promise<void>;
  onOpenUserProfile?: (target: { uid: string; displayName: string; photoURL?: string }) => void;
  onOpenMultiplayerHub?: (tab: 'chat' | 'games' | 'voice' | 'online') => void;
  lobbyOnlineCount?: number;
}

const HERO_CENTER_CREST = '/assets/aistudio/IMG_20261220_052718_179_ac05c2e6.jpg';

export function HomeLobby({
  user,
  rooms,
  leaderboard,
  liveRoomUsers = {},
  onSignIn,
  onOpenRooms,
  onSelectRoom,
  onOpenCreateRoom,
  myRoom = null,
  onOpenCharm,
  onOpenWallet,
  onOpenRankings,
  onOpenTasks,
  onOpenVip,
  onClaimDaily: _onClaimDaily,
  onOpenUserProfile,
  onOpenMultiplayerHub,
  lobbyOnlineCount = 0,
}: HomeLobbyProps) {
  const [onlineFriendsOpen, setOnlineFriendsOpen] = useState(false);
  const [friendSearch, setFriendSearch] = useState('');
  const [copiedInvite, setCopiedInvite] = useState(false);

  const myRank = useMemo(() => {
    if (!user) return null;
    const idx = leaderboard.findIndex((p) => p.uid === user.uid);
    return idx >= 0 ? idx + 1 : null;
  }, [leaderboard, user]);

  const canClaimDaily = useMemo(() => {
    if (!user) return true;
    if (!user.lastDailyClaimAt) return true;
    return Date.now() - user.lastDailyClaimAt >= 24 * 60 * 60 * 1000;
  }, [user]);

  const tierInfo = getCharmTierInfo(user?.charmPoints || 0);

  // Strictly show ONLY users currently inside a live voice room (never offline users)
  const onlineFriends = useMemo(() => {
    const list: Array<{
      uid: string;
      displayName: string;
      photoURL?: string;
      equippedFrameId?: string;
      charmLevel: number;
      activeRoom: VoiceRoom;
    }> = [];

    const profileMap = new Map(leaderboard.map((p) => [p.uid, p]));
    const roomMap = new Map(rooms.filter((r) => r.status === 'active').map((r) => [r.roomId, r]));
    const seen = new Set<string>();

    for (const [roomId, uids] of Object.entries(liveRoomUsers)) {
      const room = roomMap.get(roomId);
      if (!room || !Array.isArray(uids)) continue;

      for (const uid of uids) {
        if (!uid || uid === user?.uid || seen.has(uid)) continue;
        seen.add(uid);

        const prof = profileMap.get(uid);
        const isHost = room.hostUid === uid;
        list.push({
          uid,
          displayName: prof?.displayName || (isHost ? room.hostName : 'Member'),
          photoURL: prof?.photoURL || (isHost ? room.hostPhoto : undefined),
          equippedFrameId: prof?.equippedFrameId,
          charmLevel: prof?.charmLevel || 1,
          activeRoom: room,
        });
      }
    }

    // Also include owners whose room has a fresh real-time ownerOnline heartbeat in Firestore
    const cutoff = Date.now() - 120_000;
    for (const room of roomMap.values()) {
      if (!room.ownerOnline || (room.lastLiveAt || 0) < cutoff) continue;
      const uid = room.hostUid;
      if (!uid || uid === user?.uid || seen.has(uid)) continue;
      seen.add(uid);
      const prof = profileMap.get(uid);
      list.push({
        uid,
        displayName: prof?.displayName || room.hostName || 'Owner',
        photoURL: prof?.photoURL || room.hostPhoto,
        equippedFrameId: prof?.equippedFrameId,
        charmLevel: prof?.charmLevel || 1,
        activeRoom: room,
      });
    }

    return list;
  }, [liveRoomUsers, rooms, leaderboard, user?.uid]);

  const filteredOnlineFriends = useMemo(() => {
    const q = friendSearch.trim().toLowerCase();
    if (!q) return onlineFriends;
    return onlineFriends.filter((f) => f.displayName.toLowerCase().includes(q));
  }, [onlineFriends, friendSearch]);

  const handleCopyInvite = () => {
    const shareUrl = typeof window !== 'undefined' ? window.location.origin : 'https://lio-play.app';
    if (navigator.clipboard) {
      navigator.clipboard.writeText(shareUrl).catch(() => {});
    }
    setCopiedInvite(true);
    setTimeout(() => setCopiedInvite(false), 2400);
  };

  const handleQuickJoin = () => {
    if (!user) {
      onSignIn();
      return;
    }
    if (rooms.length > 0) {
      const target = rooms[Math.floor(Math.random() * rooms.length)];
      onSelectRoom(target);
    } else {
      onOpenRooms();
    }
  };

  return (
    <div className="space-y-4 pb-24 md:pb-12 max-w-4xl mx-auto">
      {/* 3 Prominent Options: 1. Ranking · 2. Tasks · 3. Friends (Exact Screenshot Match) */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-3.5">
        {/* 1. Ranking */}
        <button
          onClick={onOpenRankings}
          className="rounded-2xl bg-gradient-to-br from-[#2D1B28] via-[#241520] to-[#170E15] hover:brightness-110 border border-[#C964FF]/30 py-3 px-2 flex flex-col items-center justify-center text-center gap-1.5 transition-all cursor-pointer shadow-lg group"
        >
          <RankingDomeIcon className="w-13 h-13 sm:w-14 sm:h-14 drop-shadow-md group-hover:scale-105 transition-transform" />
          <span className="text-xs sm:text-sm font-bold text-[#F7F5F0]">Ranking</span>
          <span className="text-[10px] font-semibold text-[#E97BFF] tabular-nums leading-none">
            {myRank ? `No.${myRank}` : user ? `Lv.${tierInfo.current.level}` : 'Top 25'}
          </span>
        </button>

        {/* 2. Tasks */}
        <button
          onClick={onOpenTasks}
          className="relative rounded-2xl bg-gradient-to-br from-[#162338] via-[#101B2C] to-[#0B1422] hover:brightness-110 border border-[#3B8CFF]/30 py-3 px-2 flex flex-col items-center justify-center text-center gap-1.5 transition-all cursor-pointer shadow-lg group"
        >
          <TasksDomeIcon
            showDot={canClaimDaily}
            className="w-13 h-13 sm:w-14 sm:h-14 drop-shadow-md group-hover:scale-105 transition-transform"
          />
          <span className="text-xs sm:text-sm font-bold text-[#F7F5F0]">Tasks</span>
          <span className="text-[10px] font-semibold text-[#65D6FF] leading-none">
            {canClaimDaily ? 'Claim Free' : 'Daily Tasks'}
          </span>
        </button>

        {/* 3. Friends (Only shown when someone is inside a room) */}
        <button
          onClick={() => setOnlineFriendsOpen(true)}
          className="rounded-2xl bg-gradient-to-br from-[#142A2C] via-[#0F2022] to-[#0A1618] hover:brightness-110 border border-[#2FD1C5]/30 py-3 px-2 flex flex-col items-center justify-center text-center gap-1.5 transition-all cursor-pointer shadow-lg group"
        >
          <FriendsDomeIcon
            photoURL={onlineFriends[0]?.photoURL}
            name="Friends"
            className="w-13 h-13 sm:w-14 sm:h-14 drop-shadow-md group-hover:scale-105 transition-transform"
          />
          <span className="text-xs sm:text-sm font-bold text-[#F7F5F0]">Friends</span>
          <span
            className={`text-[10px] font-semibold tabular-nums leading-none ${
              onlineFriends.length > 0 ? 'text-[#35E59A]' : 'text-[#8C99A6]'
            }`}
          >
            {onlineFriends.length > 0 ? `${onlineFriends.length} in Room` : 'None in Room'}
          </span>
        </button>
      </div>

      {/* Hero Center Stage: Clean Royal Lion Showcase */}
      <section className="relative rounded-3xl overflow-hidden bg-[#1F151A] border border-[#D4A14E]/20 min-h-[220px] sm:min-h-[250px] flex flex-col items-center justify-center p-6 text-center shadow-xl">
        <img
          src={COVER_IMAGES.lounge}
          alt="Lio Play live voice lounge"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-25"
        />
        <div
          className="absolute inset-0 bg-gradient-to-b from-[#2A1926]/75 via-[#1E131B]/70 to-[#160F15]"
          aria-hidden="true"
        />

        <div className="relative z-10 flex flex-col items-center justify-center gap-3">
          {/* Glowing Royal Lio Play Crest */}
          <div className="relative">
            <div
              className="absolute -inset-3 rounded-full bg-emerald-500/25 blur-xl animate-pulse"
              aria-hidden="true"
            />
            <img
              src={HERO_CENTER_CREST}
              alt="Lio Play"
              referrerPolicy="no-referrer"
              className="relative w-32 h-32 sm:w-40 sm:h-40 rounded-full object-cover ring-2 ring-[#F5B731]/80 shadow-[0_0_28px_rgba(16,185,129,0.35)]"
            />
          </div>

          {/* Brand & Charm Tier */}
          <div className="space-y-1">
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight bg-gradient-to-b from-[#FFE6A3] via-[#F5B731] to-[#C87A14] bg-clip-text text-transparent">
              Lio Play
            </h2>
            <p className="text-xs sm:text-sm font-semibold text-[#FFE6A3]">
              {tierInfo.current.name} · Lv.{tierInfo.current.level}
            </p>
            <p className="text-[11px] text-[#C9C3D1]">
              Host voice rooms, send gifts &amp; collect Lio Coin
            </p>
          </div>
        </div>
      </section>

      {/* Live Multiplayer Hub: World Chat · Play Games · Talk Live */}
      {onOpenMultiplayerHub && (
        <section className="rounded-3xl bg-gradient-to-br from-[#1C162B] via-[#191326] to-[#131824] border border-[#2EC4B6]/30 p-3.5 sm:p-4 shadow-xl space-y-3">
          <div className="flex items-center justify-between gap-2 px-0.5">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#2EC4B6] to-[#0D9488] flex items-center justify-center shrink-0 shadow">
                <Globe className="w-4 h-4 text-white" />
              </span>
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-extrabold text-[#F7F5F0] truncate">
                  Live Multiplayer Hub
                </h3>
                <p className="text-[11px] text-[#A9A4B2] truncate">
                  Sabke saath baat karo, game khelo &amp; message bhejo
                </p>
              </div>
            </div>
            {lobbyOnlineCount > 0 && (
              <button
                type="button"
                onClick={() => onOpenMultiplayerHub('online')}
                className="px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 text-[10px] font-bold flex items-center gap-1.5 shrink-0 cursor-pointer hover:bg-emerald-500/25 transition-colors tabular-nums"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                {lobbyOnlineCount} live
              </button>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => onOpenMultiplayerHub('chat')}
              className="rounded-2xl bg-gradient-to-br from-[#12313B] to-[#0C1F27] hover:brightness-115 border border-[#2EC4B6]/35 px-2 py-2.5 flex flex-col items-center justify-center gap-1.5 transition-all cursor-pointer active:scale-[0.98]"
            >
              <Globe className="w-5 h-5 text-[#5EEAD4]" />
              <span className="text-xs font-bold text-[#F7F5F0]">World Chat</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenMultiplayerHub('games')}
              className="rounded-2xl bg-gradient-to-br from-[#352512] to-[#21170C] hover:brightness-115 border border-[#F5B731]/35 px-2 py-2.5 flex flex-col items-center justify-center gap-1.5 transition-all cursor-pointer active:scale-[0.98]"
            >
              <Gamepad2 className="w-5 h-5 text-[#FDE68A]" />
              <span className="text-xs font-bold text-[#F7F5F0]">Play Games</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenMultiplayerHub('voice')}
              className="rounded-2xl bg-gradient-to-br from-[#2B1938] to-[#1A0F24] hover:brightness-115 border border-[#C964FF]/35 px-2 py-2.5 flex flex-col items-center justify-center gap-1.5 transition-all cursor-pointer active:scale-[0.98]"
            >
              <Mic className="w-5 h-5 text-[#E9A8FF]" />
              <span className="text-xs font-bold text-[#F7F5F0]">Talk Live</span>
            </button>
          </div>
        </section>
      )}

      {/* Main Action Cards (Voice Rooms · Gift & Charm · Lio Coin Store) */}
      <section className="grid grid-cols-2 gap-3.5">
        {/* Left Tall Card: Live Voice Rooms */}
        <button
          onClick={onOpenRooms}
          className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#3788E8] via-[#1E62B8] to-[#133D7C] p-5 flex flex-col items-center justify-between text-center min-h-[210px] sm:min-h-[240px] border border-[#93C5FD]/30 shadow-xl transition-transform active:scale-[0.98] cursor-pointer"
        >
          <div className="flex-1 flex items-center justify-center">
            <span className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-white/15 backdrop-blur-sm shadow-lg flex items-center justify-center ring-2 ring-white/40">
              <Radio className="w-8 h-8 sm:w-10 sm:h-10 text-white" />
            </span>
          </div>
          <div className="w-full pt-3 border-t border-white/25 space-y-0.5">
            <p className="font-display text-lg sm:text-xl font-bold text-white">
              Voice Rooms
            </p>
            <p className="text-[11px] text-sky-100 tabular-nums">
              {rooms.length} live stages · join mic
            </p>
          </div>
        </button>

        {/* Right Column: 2 Stacked Cards */}
        <div className="grid grid-rows-2 gap-3.5">
          <button
            onClick={onOpenCharm}
            className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#22C2A1] via-[#139981] to-[#0C6E5D] px-4 sm:px-5 py-4 flex items-center justify-between text-left border border-[#5EEAD4]/30 shadow-lg transition-transform active:scale-[0.98] cursor-pointer"
          >
            <div className="space-y-0.5 z-10">
              <p className="font-display text-base sm:text-xl font-bold text-white">
                Gift &amp; Charm
              </p>
              <p className="text-[11px] text-teal-100">Send gifts · raise rank</p>
            </div>
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-white/15 backdrop-blur-sm flex items-center justify-center shrink-0">
              <Gift className="w-7 h-7 text-white" />
            </div>
          </button>

          <button
            onClick={onOpenWallet}
            className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#F9C657] via-[#E89F2C] to-[#C27414] px-4 sm:px-5 py-4 flex items-center justify-between text-left border border-[#FDE68A]/40 shadow-lg transition-transform active:scale-[0.98] cursor-pointer"
          >
            <div className="space-y-0.5 z-10">
              <p className="font-display text-base sm:text-xl font-bold text-[#1D1206]">
                Lio Coin Store
              </p>
              <p className="text-[11px] text-[#3F270B]">Top up · daily bonus</p>
            </div>
            <div className="shrink-0">
              <LioCoinIcon size="xl" className="ring-2 ring-[#1D1206]/25 shadow-md" />
            </div>
          </button>
        </div>
      </section>

      {/* Secondary 3-Card Row: Host Room / VIP Club / Quick Join */}
      <section className="grid grid-cols-3 gap-2.5 sm:gap-3.5">
        <button
          onClick={() => (user ? (myRoom ? onSelectRoom(myRoom) : onOpenCreateRoom()) : onSignIn())}
          className="rounded-2xl bg-[#2A1F24] hover:bg-[#34272D] border border-white/10 p-3 sm:p-4 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer"
        >
          <span className="text-xs sm:text-sm font-semibold text-[#F7F5F0] leading-tight">
            {myRoom ? 'My Room' : 'Host Room'}
          </span>
          {myRoom ? (
            <Radio className="w-5 h-5 text-[#F5B731] shrink-0 hidden sm:block" />
          ) : (
            <Plus className="w-5 h-5 text-[#F5B731] shrink-0 hidden sm:block" />
          )}
        </button>

        <button
          onClick={onOpenVip}
          className="rounded-2xl bg-gradient-to-br from-[#2B2445] to-[#1D1730] hover:from-[#342B52] border border-[#A78BFA]/25 p-3 sm:p-4 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer"
        >
          <span className="text-xs sm:text-sm font-semibold text-[#F7F5F0] leading-tight">
            VIP Club
          </span>
          <Crown className="w-5 h-5 text-[#F5B731] shrink-0 hidden sm:block" />
        </button>

        <button
          onClick={handleQuickJoin}
          className="rounded-2xl bg-gradient-to-br from-[#3C2D1B] to-[#241A11] hover:from-[#493722] border border-[#F5B731]/30 p-3 sm:p-4 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer"
        >
          <span className="text-xs sm:text-sm font-semibold text-[#FFE6A3] leading-tight">
            Quick Join
          </span>
          <Mic className="w-5 h-5 text-[#F5B731] shrink-0 hidden sm:block" />
        </button>
      </section>

      {/* Online Friends Modal */}
      {onlineFriendsOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setOnlineFriendsOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-[#22171D] border border-[#38BDF8]/35 p-5 sm:p-6 space-y-4 shadow-2xl max-h-[85vh] flex flex-col"
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#38BDF8] to-[#0284C7] flex items-center justify-center text-[#081827]">
                  <Users className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display text-lg sm:text-xl font-bold text-[#F7F5F0] flex items-center gap-2">
                    Friends in Room
                    {onlineFriends.length > 0 && (
                      <span className="w-2 h-2 rounded-full bg-[#22C55E] animate-pulse" />
                    )}
                  </h3>
                  <p className="text-xs text-[#A9A4B2] tabular-nums">
                    {onlineFriends.length > 0
                      ? `${onlineFriends.length} active inside voice rooms right now`
                      : 'Koi friend abhi kisi room me nahi hai'}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setOnlineFriendsOpen(false)}
                aria-label="Close dialog"
                className="min-h-[38px] min-w-[38px] rounded-xl bg-white/8 hover:bg-white/14 flex items-center justify-center text-[#A9A4B2] hover:text-[#F7F5F0] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Search Input */}
            <div className="relative shrink-0">
              <Search className="w-4 h-4 text-[#A9A4B2] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                value={friendSearch}
                onChange={(e) => setFriendSearch(e.target.value)}
                placeholder="Search online friend..."
                className="w-full min-h-[40px] pl-10 pr-4 rounded-xl bg-[#160F15] border border-white/10 text-xs sm:text-sm text-[#F7F5F0] placeholder-[#6F6A7A] focus:outline-none focus:ring-1 focus:ring-[#38BDF8]"
              />
            </div>

            {/* Friends List Scroll Area */}
            <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 min-h-[200px]">
              {filteredOnlineFriends.length === 0 ? (
                <div className="py-10 text-center space-y-2">
                  <Users className="w-8 h-8 text-[#6F6A7A] mx-auto" />
                  <p className="text-sm font-medium text-[#C9C3D1]">
                    {friendSearch
                      ? 'No matching friends in rooms'
                      : 'Abhi koi bhi kisi room me nahi hai'}
                  </p>
                  <p className="text-xs text-[#A9A4B2] max-w-xs mx-auto">
                    Jab koi friend kisi live room me hoga tabhi yahan show karega.
                  </p>
                </div>
              ) : (
                filteredOnlineFriends.map((friend) => (
                  <div
                    key={friend.uid}
                    className="rounded-2xl bg-[#1A1218] border border-white/6 p-3 flex items-center justify-between gap-3 hover:bg-[#251A22] transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (onOpenUserProfile) {
                          setOnlineFriendsOpen(false);
                          onOpenUserProfile({
                            uid: friend.uid,
                            displayName: friend.displayName,
                            photoURL: friend.photoURL,
                          });
                        }
                      }}
                      className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer hover:opacity-90"
                    >
                      <div
                        className={`relative w-10 h-10 rounded-full bg-[#2F2129] flex items-center justify-center overflow-hidden shrink-0 ${
                          friend.equippedFrameId
                            ? getFrameRingClass(friend.equippedFrameId)
                            : 'ring-1 ring-white/10'
                        }`}
                      >
                        {friend.photoURL ? (
                          <img
                            src={friend.photoURL}
                            alt={friend.displayName}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span className="font-bold text-[#F7F5F0] text-sm">
                            {friend.displayName.charAt(0).toUpperCase()}
                          </span>
                        )}
                        <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-[#22C55E] ring-2 ring-[#1A1218]" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#F7F5F0] truncate">
                          {friend.displayName}
                        </p>
                        <p className="text-xs text-[#22C55E] flex items-center gap-1 truncate">
                          {friend.activeRoom ? (
                            <>
                              <Mic className="w-3 h-3 text-[#F5B731] shrink-0" />
                              <span className="text-[#FFE6A3] truncate">
                                In {friend.activeRoom.title}
                              </span>
                            </>
                          ) : (
                            'Online in Lounge'
                          )}
                        </p>
                      </div>
                    </button>

                    <div className="shrink-0">
                      {friend.activeRoom ? (
                        <button
                          onClick={() => {
                            setOnlineFriendsOpen(false);
                            onSelectRoom(friend.activeRoom!);
                          }}
                          className="min-h-[34px] px-3.5 rounded-xl bg-[#F5B731] text-[#140E07] text-xs font-bold hover:brightness-110 cursor-pointer flex items-center gap-1"
                        >
                          Join
                        </button>
                      ) : (
                        <button
                          onClick={() => {
                            setOnlineFriendsOpen(false);
                            onOpenRooms();
                          }}
                          className="min-h-[34px] px-3.5 rounded-xl bg-white/10 hover:bg-white/15 text-[#F7F5F0] text-xs font-semibold cursor-pointer"
                        >
                          Invite
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Bottom Invite Bar */}
            <div className="pt-2 border-t border-white/8 flex items-center justify-between gap-3 shrink-0">
              <button
                onClick={handleCopyInvite}
                className="flex-1 min-h-[42px] px-4 rounded-xl bg-gradient-to-r from-[#38BDF8] to-[#0284C7] hover:brightness-110 text-[#081827] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer shadow-md"
              >
                {copiedInvite ? (
                  <>
                    <Check className="w-4 h-4" />
                    Invite Link Copied!
                  </>
                ) : (
                  <>
                    <Share2 className="w-4 h-4" />
                    Share Lio Play Invite Link
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
