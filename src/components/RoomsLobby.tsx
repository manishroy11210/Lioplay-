import { useCallback, useMemo, useState } from 'react';
import {
  Clock,
  Headphones,
  LogIn,
  Mic,
  Pin,
  Plus,
  Radio,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { COVER_IMAGES, getRoomLevel } from '../lib/catalog';
import { loadRoomProfilePhoto } from '../lib/shopCatalog';
import type { PublicProfile, RoomCoverKey, UserAccount, VoiceRoom } from '../types';

interface RoomsLobbyProps {
  rooms: VoiceRoom[];
  recentRoomIds: string[];
  liveCounts: Record<string, { speakers: number; listeners: number }>;
  leaderboard?: PublicProfile[];
  loading: boolean;
  user: UserAccount | null;
  isSuperAdmin?: boolean;
  onSelectRoom: (room: VoiceRoom) => void;
  onJoinById: (roomIdOrUrl: string) => Promise<boolean>;
  onClearRecent?: () => void;
  onOpenCreate: () => void;
  onSeedStarters: () => Promise<void>;
  onSignIn: () => void;
  onRefreshLiveCounts?: () => void;
  onReloadRooms?: () => Promise<void>;
}

function RoomThumb({
  roomId,
  coverKey,
  roomCoverPhoto,
  title,
}: {
  roomId: string;
  coverKey: RoomCoverKey;
  roomCoverPhoto?: string;
  title: string;
}) {
  const [failed, setFailed] = useState(false);
  const roomProfilePhoto = roomCoverPhoto || loadRoomProfilePhoto(roomId);
  if (failed) {
    return (
      <div className="w-full h-full bg-gradient-to-br from-[#2B1F23] to-[#140E12] flex items-center justify-center">
        <Radio className="w-6 h-6 text-[#F5B731]/60" strokeWidth={1.6} />
      </div>
    );
  }
  return (
    <img
      src={roomProfilePhoto || COVER_IMAGES[coverKey]}
      alt={title}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="w-full h-full object-cover"
    />
  );
}

export function RoomsLobby({
  rooms,
  recentRoomIds,
  liveCounts,
  leaderboard = [],
  loading,
  user,
  isSuperAdmin = false,
  onSelectRoom,
  onJoinById,
  onClearRecent,
  onOpenCreate,
  onSeedStarters,
  onSignIn,
  onRefreshLiveCounts,
  onReloadRooms,
}: RoomsLobbyProps) {
  const profileMap = useMemo(() => new Map(leaderboard.map((p) => [p.uid, p])), [leaderboard]);
  const [scope, setScope] = useState<'recent' | 'all' | 'popular'>('all');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [joinOpen, setJoinOpen] = useState(false);
  const [joinInput, setJoinInput] = useState('');
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [pullDistance, setPullDistance] = useState(0);
  const [touchStartY, setTouchStartY] = useState<number | null>(null);
  const [refreshNotice, setRefreshNotice] = useState<string | null>(null);

  const myOwnedRoom = useMemo(
    () => (user ? rooms.find((r) => r.hostUid === user.uid && r.status === 'active') || null : null),
    [rooms, user],
  );

  const isPinnedOwnerRoom = useCallback(
    (room: VoiceRoom) =>
      Boolean(room.isOwnerPinned || (isSuperAdmin && user && room.hostUid === user.uid)),
    [isSuperAdmin, user],
  );

  const handleReload = useCallback(async () => {
    if (refreshing) return;
    setRefreshing(true);
    try {
      if (onReloadRooms) {
        await onReloadRooms();
      } else if (onRefreshLiveCounts) {
        onRefreshLiveCounts();
      }
      setRefreshNotice('Live rooms updated!');
      setTimeout(() => setRefreshNotice(null), 2200);
    } finally {
      setRefreshing(false);
      setPullDistance(0);
    }
  }, [refreshing, onReloadRooms, onRefreshLiveCounts]);

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onSignIn();
      return;
    }
    const raw = joinInput.trim();
    if (!raw) {
      setJoinError('Room ID ya invite link dalein.');
      return;
    }
    setJoining(true);
    setJoinError(null);
    try {
      const ok = await onJoinById(raw);
      if (ok) {
        setJoinInput('');
        setJoinOpen(false);
      } else {
        setJoinError('Ye room nahi mila ya ab band ho chuka hai.');
      }
    } finally {
      setJoining(false);
    }
  };

  // Touch handlers for elastic pull-to-refresh
  const handleTouchStart = (e: React.TouchEvent) => {
    if (typeof window !== 'undefined' && window.scrollY <= 5 && !refreshing) {
      setTouchStartY(e.touches[0].clientY);
    } else {
      setTouchStartY(null);
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (touchStartY === null || refreshing) return;
    const currentY = e.touches[0].clientY;
    const delta = currentY - touchStartY;
    if (delta > 0 && typeof window !== 'undefined' && window.scrollY <= 5) {
      const distance = Math.min(75, Math.pow(delta, 0.82));
      setPullDistance(distance);
    } else {
      setPullDistance(0);
    }
  };

  const handleTouchEnd = () => {
    if (touchStartY === null) return;
    setTouchStartY(null);
    if (pullDistance >= 48 && !refreshing) {
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        try {
          navigator.vibrate(10);
        } catch {
          // ignore
        }
      }
      handleReload();
    } else {
      setPullDistance(0);
    }
  };

  const filtered = useMemo(() => {
    let list = [...rooms];

    if (scope === 'recent') {
      if (recentRoomIds.length === 0) return [];
      const orderMap = new Map(recentRoomIds.map((id, idx) => [id, idx]));
      list = list
        .filter((r) => orderMap.has(r.roomId))
        .sort((a, b) => (orderMap.get(a.roomId) ?? 0) - (orderMap.get(b.roomId) ?? 0));
    }

    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (r) =>
          r.title.toLowerCase().includes(q) ||
          r.hostName.toLowerCase().includes(q) ||
          r.category.toLowerCase().includes(q) ||
          r.roomId.toLowerCase().includes(q),
      );
    }

    const isLive = (r: VoiceRoom) => {
      const live = liveCounts[r.roomId];
      const ownerFresh = Boolean(r.ownerOnline && Date.now() - (r.lastLiveAt || 0) < 120_000);
      return Boolean((live && (live.listeners > 0 || live.speakers > 0)) || ownerFresh);
    };

    if (scope === 'popular') {
      list.sort((a, b) => {
        const pinA = isPinnedOwnerRoom(a);
        const pinB = isPinnedOwnerRoom(b);
        if (pinA !== pinB) return pinA ? -1 : 1;
        const liveA = isLive(a);
        const liveB = isLive(b);
        if (liveA !== liveB) return liveA ? -1 : 1;
        const peopleA = Math.max(liveCounts[a.roomId]?.listeners || 0, a.ownerOnline ? 1 : 0);
        const peopleB = Math.max(liveCounts[b.roomId]?.listeners || 0, b.ownerOnline ? 1 : 0);
        if (peopleB !== peopleA) return peopleB - peopleA;
        return (b.charmTotal || 0) - (a.charmTotal || 0);
      });
    } else if (scope === 'all') {
      list.sort((a, b) => {
        const liveA = isLive(a);
        const liveB = isLive(b);
        if (liveA !== liveB) return liveA ? -1 : 1;
        return (b.charmTotal || 0) - (a.charmTotal || 0);
      });
    }

    return list;
  }, [rooms, recentRoomIds, liveCounts, scope, searchQuery, isPinnedOwnerRoom]);

  const handleTabChange = (next: 'recent' | 'all' | 'popular') => {
    setScope(next);
    if (next === 'popular' && onRefreshLiveCounts) {
      onRefreshLiveCounts();
    }
  };

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await onSeedStarters();
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      className="space-y-4 pb-24 md:pb-12 max-w-5xl mx-auto"
    >
      {/* Pull-To-Refresh Visual Indicator Banner */}
      <div
        className={`overflow-hidden transition-all duration-200 flex items-center justify-center ${
          refreshing ? 'h-12 opacity-100' : pullDistance > 12 ? 'h-10 opacity-100' : 'h-0 opacity-0'
        }`}
      >
        <div className="flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-[#24191F] border border-[#F5B731]/35 shadow-lg">
          <RefreshCw
            className={`w-4 h-4 text-[#F5B731] ${refreshing ? 'animate-spin' : ''}`}
          />
          <span className="text-xs font-medium text-[#FFE6A3]">
            {refreshing
              ? 'Reloading voice rooms...'
              : pullDistance >= 48
                ? 'Release to reload rooms'
                : 'Pull down to refresh'}
          </span>
        </div>
      </div>

      {/* Top Tabs: Recent / All / Popular + Join Room, Refresh, Search & Create */}
      <div className="flex items-center justify-between gap-2 border-b border-white/8 pb-3">
        <div className="flex items-center gap-3.5 sm:gap-7">
          {[
            { id: 'recent' as const, label: 'Recent' },
            { id: 'all' as const, label: 'All' },
            { id: 'popular' as const, label: 'Popular' },
          ].map((t) => {
            const active = scope === t.id;
            return (
              <button
                key={t.id}
                onClick={() => handleTabChange(t.id)}
                className={`font-display transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'text-xl sm:text-3xl font-bold text-[#F7F5F0]'
                    : 'text-sm sm:text-lg font-medium text-[#A9A4B2] hover:text-[#F7F5F0]'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Join Room by ID Button */}
          <button
            onClick={() => {
              if (!user) {
                onSignIn();
                return;
              }
              setJoinError(null);
              setJoinOpen((prev) => !prev);
            }}
            aria-label="Join room by ID"
            title="Join room by ID"
            className={`min-h-[38px] px-2.5 sm:px-3 rounded-xl flex items-center gap-1.5 text-xs font-bold transition-colors cursor-pointer ${
              joinOpen
                ? 'bg-[#F5B731] text-[#140E07]'
                : 'bg-[#F5B731]/18 hover:bg-[#F5B731]/28 border border-[#F5B731]/40 text-[#FFE6A3]'
            }`}
          >
            <LogIn className="w-3.5 h-3.5 shrink-0" />
            <span>Join</span>
          </button>

          {/* Dedicated Refresh Button */}
          <button
            onClick={handleReload}
            disabled={refreshing || loading}
            aria-label="Refresh voice rooms"
            title="Refresh voice rooms"
            className="min-h-[38px] min-w-[38px] rounded-xl bg-white/8 hover:bg-white/14 flex items-center justify-center text-[#F7F5F0] hover:text-[#F5B731] transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw
              className={`w-4 h-4 ${refreshing || loading ? 'animate-spin text-[#F5B731]' : ''}`}
            />
          </button>

          {/* Search Toggle */}
          <button
            onClick={() => setSearchOpen((prev) => !prev)}
            aria-label="Search rooms"
            title="Search rooms"
            className="min-h-[38px] min-w-[38px] rounded-xl bg-white/8 hover:bg-white/14 flex items-center justify-center text-[#F7F5F0] cursor-pointer"
          >
            {searchOpen ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
          </button>

          {/* Create Room / My Room Button (1 room limit per user) */}
          <button
            onClick={() => {
              if (!user) {
                onSignIn();
              } else if (myOwnedRoom) {
                onSelectRoom(myOwnedRoom);
              } else {
                onOpenCreate();
              }
            }}
            aria-label={myOwnedRoom ? 'Open my room' : 'Create voice room'}
            title={
              myOwnedRoom
                ? `Apna Room: ${myOwnedRoom.title} (1 room limit)`
                : 'Create voice room (2,000 Coins)'
            }
            className={`min-h-[38px] min-w-[38px] rounded-full hover:brightness-110 flex items-center justify-center shadow-lg cursor-pointer ${
              myOwnedRoom
                ? 'bg-gradient-to-br from-[#F5B731] to-[#C88212] text-[#140E07] px-2.5 gap-1'
                : 'bg-gradient-to-br from-[#2EC4B6] to-[#12897B] text-white'
            }`}
          >
            {myOwnedRoom ? (
              <>
                <Radio className="w-4 h-4" strokeWidth={2.4} />
                <span className="text-[11px] font-extrabold hidden sm:inline">My Room</span>
              </>
            ) : (
              <Plus className="w-5 h-5" strokeWidth={2.5} />
            )}
          </button>
        </div>
      </div>

      {/* Join Room by ID / Invite Link Drawer */}
      {joinOpen && (
        <form
          onSubmit={handleJoinSubmit}
          className="rounded-2xl bg-[#24191F] border border-[#F5B731]/35 p-3.5 space-y-2 shadow-lg"
        >
          <div className="flex items-center gap-2">
            <input
              value={joinInput}
              onChange={(e) => {
                setJoinInput(e.target.value);
                setJoinError(null);
              }}
              placeholder="Room ID ya invite link paste karein..."
              autoFocus
              className="flex-1 min-h-[40px] px-3.5 rounded-xl bg-[#120D14] border border-white/10 text-xs sm:text-sm text-[#F7F5F0] placeholder-[#6F6A7A] focus:outline-none focus:ring-1 focus:ring-[#F5B731]"
            />
            <button
              type="submit"
              disabled={joining}
              className="min-h-[40px] px-4 rounded-xl bg-[#F5B731] hover:brightness-110 text-[#140E07] text-xs font-bold shrink-0 cursor-pointer disabled:opacity-50"
            >
              {joining ? 'Joining...' : 'Join Room'}
            </button>
          </div>
          {joinError && <p className="text-xs text-[#F45B69] px-1">{joinError}</p>}
        </form>
      )}

      {refreshNotice && (
        <div className="rounded-xl bg-[#2EC4B6]/15 border border-[#2EC4B6]/30 px-3.5 py-2 text-xs font-semibold text-[#7AE5DB] text-center">
          {refreshNotice}
        </div>
      )}

      {searchOpen && (
        <input
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search rooms by title, host, category, or Room ID..."
          autoFocus
          className="w-full min-h-[44px] px-4 rounded-xl bg-[#24191F] border border-white/12 text-sm text-[#F7F5F0] placeholder-[#6F6A7A] focus:outline-none focus:ring-1 focus:ring-[#F5B731]"
        />
      )}

      {scope === 'recent' && filtered.length > 0 && onClearRecent && (
        <div className="flex items-center justify-end">
          <button
            type="button"
            onClick={onClearRecent}
            className="text-xs font-medium text-[#A9A4B2] hover:text-[#FDA4AF] flex items-center gap-1 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear Recent
          </button>
        </div>
      )}

      {/* Room Rows Directory */}
      {loading && !refreshing ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-20 rounded-2xl bg-[#24191F] animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-3xl bg-[#24191F] px-6 py-14 text-center space-y-4">
          {scope === 'recent' ? (
            <Clock className="w-8 h-8 text-[#F5B731] mx-auto" strokeWidth={1.6} />
          ) : (
            <Radio className="w-8 h-8 text-[#F5B731] mx-auto" strokeWidth={1.6} />
          )}
          <div className="space-y-1.5 max-w-md mx-auto">
            <h3 className="font-display text-xl font-semibold text-[#F7F5F0]">
              {scope === 'recent'
                ? 'No recent rooms yet'
                : searchQuery.trim()
                  ? 'No matching rooms found'
                  : 'No live rooms right now'}
            </h3>
            <p className="text-sm text-[#A9A4B2]">
              {scope === 'recent'
                ? 'Jis room me aap enter karenge, wahi yahan show hoga.'
                : user
                  ? 'Join a room by ID or create a new voice room (2,000 Lio Coin).'
                  : 'Sign in to join or host a live voice room.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            {scope === 'recent' ? (
              <button
                onClick={() => handleTabChange('all')}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#F5B731] text-[#140E07] text-sm font-bold cursor-pointer"
              >
                Browse All Rooms
              </button>
            ) : user ? (
              <>
                {myOwnedRoom ? (
                  <button
                    onClick={() => onSelectRoom(myOwnedRoom)}
                    className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#F5B731] text-[#140E07] text-sm font-bold cursor-pointer"
                  >
                    Open My Room
                  </button>
                ) : (
                  <button
                    onClick={onOpenCreate}
                    className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#F5B731] text-[#140E07] text-sm font-bold cursor-pointer"
                  >
                    Create Room (2,000 Coins)
                  </button>
                )}
                {rooms.length === 0 && !myOwnedRoom && isSuperAdmin && (
                  <button
                    onClick={handleSeed}
                    disabled={seeding}
                    className="min-h-[44px] px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-[#F7F5F0] text-sm font-medium cursor-pointer disabled:opacity-50"
                  >
                    {seeding ? 'Setting up...' : 'Load Starter Room'}
                  </button>
                )}
              </>
            ) : (
              <button
                onClick={onSignIn}
                className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#F5B731] text-[#140E07] text-sm font-bold cursor-pointer"
              >
                Sign In / Sign Up
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filtered.map((room) => {
            const live = liveCounts[room.roomId];
            const ownerFresh = Boolean(
              room.ownerOnline && Date.now() - (room.lastLiveAt || 0) < 120_000,
            );
            const isRoomLiveNow = Boolean(
              (live && (live.listeners > 0 || live.speakers > 0)) || ownerFresh,
            );
            const displaySpeakers = Math.max(live?.speakers || 0, ownerFresh ? 1 : 0);
            const displayListeners = Math.max(live?.listeners || 0, ownerFresh ? 1 : 0);
            const pinned = scope === 'popular' && isPinnedOwnerRoom(room);
            return (
              <button
                key={room.roomId}
                onClick={() => onSelectRoom(room)}
                className={`group w-full rounded-2xl p-3.5 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                  pinned
                    ? 'bg-gradient-to-r from-[#342318] via-[#2A1C1C] to-[#24191F] hover:brightness-110 border border-[#F5B731]/50 shadow-lg'
                    : isRoomLiveNow
                      ? 'bg-[#24191F]/95 hover:bg-[#2F2129] border border-emerald-400/40 shadow-md'
                      : 'bg-[#24191F]/90 hover:bg-[#2F2129] border border-white/6'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="relative w-15 h-15 sm:w-16 sm:h-16 rounded-2xl overflow-hidden shrink-0 ring-1 ring-white/10">
                    <RoomThumb
                      roomId={room.roomId}
                      coverKey={room.coverKey}
                      roomCoverPhoto={room.roomCoverPhoto}
                      title={room.title}
                    />
                    {isRoomLiveNow && (
                      <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-emerald-500 text-[#052E16] text-[9px] font-black leading-none flex items-center gap-1 shadow">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#052E16] animate-pulse" />
                        LIVE
                      </span>
                    )}
                  </div>
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h3 className="font-display text-base font-semibold text-[#F7F5F0] group-hover:text-[#F5B731] transition-colors truncate max-w-[160px] sm:max-w-[220px]">
                        {room.title}
                      </h3>
                      {pinned && (
                        <span className="px-1.5 py-0.5 rounded bg-[#F5B731]/25 border border-[#F5B731]/50 text-[#FFE6A3] text-[9px] font-bold flex items-center gap-0.5 shrink-0">
                          <Pin className="w-2.5 h-2.5" />
                          Pinned
                        </span>
                      )}
                      {ownerFresh && (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[9px] font-extrabold shrink-0">
                          Owner Live
                        </span>
                      )}
                      <span className="px-1.5 py-0.5 rounded-md bg-[#22C55E]/20 text-[#86EFAC] text-[10px] font-bold shrink-0 tabular-nums">
                        Lv.{getRoomLevel(room.charmTotal)}
                      </span>
                    </div>
                    <p className="text-xs text-[#A9A4B2] truncate tabular-nums">
                      {room.category} · Host {profileMap.get(room.hostUid)?.displayName || room.hostName}
                    </p>
                    <div className="flex items-center gap-3 text-[11px] text-[#C9C3D1] tabular-nums">
                      <span className="flex items-center gap-1">
                        <Mic className="w-3 h-3 text-[#F5B731]" />
                        {displaySpeakers}/{room.seatCount}
                      </span>
                      <span className="flex items-center gap-1">
                        <Headphones className="w-3 h-3 text-[#A9A4B2]" />
                        {displayListeners}
                      </span>
                      <span className="flex items-center gap-1 text-[#F45B69]">
                        <Sparkles className="w-3 h-3" />
                        {room.charmTotal.toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="px-3 h-9 rounded-xl bg-gradient-to-br from-[#F5B731] to-[#D97706] text-[#140E07] text-xs font-bold flex items-center gap-1 shrink-0 shadow">
                  <Mic className="w-3.5 h-3.5" />
                  <span>Join</span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
