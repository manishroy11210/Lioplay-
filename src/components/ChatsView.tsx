import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCheck,
  Copy,
  Globe,
  MessageSquare,
  Plus,
  QrCode,
  ScanLine,
  Search,
  Sparkles,
  User,
  Users,
  UserPlus,
  VolumeX,
  X,
} from 'lucide-react';
import { COVER_IMAGES, format10DigitId } from '../lib/catalog';
import { getWeeklyActivenessTier } from '../lib/dateKeys';
import { loadRoomProfilePhoto } from '../lib/shopCatalog';
import {
  fetchFriendConnections,
  fetchPublicProfileBrief,
  findProfilesByQuery,
  getRelationshipWithUser,
  removeFriendConnection,
  respondToFriendRequest,
  searchPublicProfilesInDb,
  sendFriendRequest,
  subscribeToRecentConversations,
  type DirectConversationSummary,
  type FriendRequestRecord,
} from '../lib/friendsService';
import {
  isWelcomeRedPacketClaimed,
  submitSupportTicket,
  subscribeMySupportTickets,
} from '../lib/firestoreService';
import { playWinFanfare } from '../lib/sound';
import type { SocialStoreData } from '../lib/socialStore';
import type { GiftRecord, PublicProfile, SupportTicket, UserAccount, VoiceRoom } from '../types';
import { DirectChatModal } from './DirectChatModal';
import { FamilyTagBadge } from './FamilyTagBadge';
import { LioCoinIcon } from './LioCoinIcon';

interface ChatsViewProps {
  user: UserAccount | null;
  rooms: VoiceRoom[];
  giftsSent: GiftRecord[];
  leaderboard?: PublicProfile[];
  liveRoomUsers?: Record<string, string[]>;
  social?: SocialStoreData;
  onSignIn: () => void;
  onSelectRoom: (room: VoiceRoom) => void;
  onOpenRooms: () => void;
  onOpenCreateRoom: () => void;
  onOpenFamily?: () => void;
  onOpenFamilyChat?: () => void;
  onOpenTeam?: () => void;
  onOpenPartner?: () => void;
  onOpenUserProfile?: (target: { uid: string; displayName: string; photoURL?: string }) => void;
  onOpenDirectChat?: (target: { uid: string; displayName: string; photoURL?: string; shortId?: string }) => void;
  onOpenMultiplayerHub?: (tab: 'chat' | 'games' | 'voice' | 'online') => void;
  onToast?: (msg: string) => void;
  onClaimWelcomeRedPacket?: () => Promise<{
    success: boolean;
    alreadyClaimed?: boolean;
    newCoins: number;
    error?: string;
  }>;
}

type ChatsSubView = 'inbox' | 'friends' | 'newFriends' | 'addFriends';
type FriendsTab = 'friends' | 'groups';

const LION_LOGO = '/assets/aistudio/75249b58a19241f60e4f5ec4ad3b80c4_895d5d41.jpg';

export function ChatsView({
  user,
  rooms,
  giftsSent,
  leaderboard = [],
  liveRoomUsers = {},
  social,
  onSignIn,
  onSelectRoom,
  onOpenRooms,
  onOpenCreateRoom,
  onOpenFamily,
  onOpenFamilyChat,
  onOpenTeam,
  onOpenPartner,
  onOpenUserProfile,
  onOpenDirectChat,
  onOpenMultiplayerHub,
  onToast,
  onClaimWelcomeRedPacket,
}: ChatsViewProps) {
  const [subView, setSubView] = useState<ChatsSubView>('inbox');
  const [remoteSearchResults, setRemoteSearchResults] = useState<PublicProfile[]>([]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [friendsTab, setFriendsTab] = useState<FriendsTab>('friends');
  const [editMode, setEditMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [friendSearch, setFriendSearch] = useState('');
  const [idSearch, setIdSearch] = useState('');
  const [connections, setConnections] = useState<FriendRequestRecord[]>([]);
  const [loadingFriends, setLoadingFriends] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [qrOpen, setQrOpen] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const [recentConversations, setRecentConversations] = useState<DirectConversationSummary[]>([]);
  const [extraProfiles, setExtraProfiles] = useState<Record<string, { displayName: string; photoURL?: string }>>({});

  useEffect(() => {
    if (!user?.uid) {
      setRecentConversations([]);
      return;
    }
    const unsub = subscribeToRecentConversations(user.uid, (list) => {
      setRecentConversations(list);
    });
    return unsub;
  }, [user?.uid]);

  // 1-on-1 Direct Chat State
  const [activeChatFriend, setActiveChatFriend] = useState<{
    uid: string;
    displayName: string;
    photoURL?: string;
    shortId?: string;
  } | null>(null);

  const handleStartChat = useCallback(
    (f: { uid: string; displayName: string; photoURL?: string; shortId?: string }) => {
      if (onOpenDirectChat) {
        onOpenDirectChat(f);
      } else {
        setActiveChatFriend(f);
      }
    },
    [onOpenDirectChat],
  );

  // Lio Bhai Official Welcome Chat & 50K Red Packet + Real Firestore Support Messages
  const [lioBhaiChatOpen, setLioBhaiChatOpen] = useState(false);
  const [claimedRedPacket, setClaimedRedPacket] = useState(false);
  const [claimingRedPacket, setClaimingRedPacket] = useState(false);
  const [lioBhaiReplyInput, setLioBhaiReplyInput] = useState('');
  const [sendingSupportReply, setSendingSupportReply] = useState(false);
  const [supportMessages, setSupportMessages] = useState<SupportTicket[]>([]);

  useEffect(() => {
    if (!user) {
      setClaimedRedPacket(false);
      setSupportMessages([]);
      return;
    }
    let active = true;
    isWelcomeRedPacketClaimed(user.uid).then((claimed) => {
      if (active) setClaimedRedPacket(claimed);
    });
    const unsubTickets = subscribeMySupportTickets(user.uid, (tickets) => {
      if (active) setSupportMessages(tickets);
    });
    return () => {
      active = false;
      unsubTickets();
    };
  }, [user]);

  const loadFriends = useCallback(async () => {
    if (!user) {
      setConnections([]);
      return;
    }
    setLoadingFriends(true);
    try {
      const list = await fetchFriendConnections(user.uid);
      setConnections(list);
    } finally {
      setLoadingFriends(false);
    }
  }, [user]);

  useEffect(() => {
    loadFriends();
  }, [loadFriends]);

  const myShortId = user ? format10DigitId(user.uid) : '';

  const incomingRequests = useMemo(
    () =>
      user
        ? connections.filter((c) => c.status === 'pending' && c.toUid === user.uid)
        : [],
    [connections, user],
  );

  const outgoingRequests = useMemo(
    () =>
      user
        ? connections.filter((c) => c.status === 'pending' && c.fromUid === user.uid)
        : [],
    [connections, user],
  );

  const acceptedFriends = useMemo(() => {
    if (!user) return [];
    const profileMap = new Map(leaderboard.map((p) => [p.uid, p]));
    return connections
      .filter((c) => c.status === 'accepted')
      .map((c) => {
        const isSender = c.fromUid === user.uid;
        const otherUid = isSender ? c.toUid : c.fromUid;
        const prof = profileMap.get(otherUid);
        return {
          requestId: c.requestId,
          uid: otherUid,
          displayName: prof?.displayName || (isSender ? c.toName : c.fromName) || 'Friend',
          photoURL: prof?.photoURL || (isSender ? c.toPhoto : c.fromPhoto) || LION_LOGO,
          shortId: format10DigitId(otherUid),
        };
      })
      .sort((a, b) => a.displayName.localeCompare(b.displayName));
  }, [connections, leaderboard, user]);

  useEffect(() => {
    if (!user || recentConversations.length === 0) return;
    const knownUids = new Set<string>([
      ...(leaderboard || []).map((p) => p.uid),
      ...acceptedFriends.map((f) => f.uid),
      ...Object.keys(extraProfiles),
    ]);
    const missing = recentConversations
      .map((c) => c.partnerUid)
      .filter((uid) => uid && !knownUids.has(uid));
    if (missing.length === 0) return;

    let cancelled = false;
    Promise.all(
      missing.slice(0, 12).map(async (uid) => {
        const prof = await fetchPublicProfileBrief(uid);
        return prof ? ([uid, prof] as const) : null;
      }),
    ).then((entries) => {
      if (cancelled) return;
      const valid = entries.filter((e): e is readonly [string, { displayName: string; photoURL?: string }] => Boolean(e));
      if (valid.length === 0) return;
      setExtraProfiles((prev) => {
        const next = { ...prev };
        for (const [uid, prof] of valid) next[uid] = prof;
        return next;
      });
    });

    return () => {
      cancelled = true;
    };
  }, [user, recentConversations, leaderboard, acceptedFriends, extraProfiles]);

  const allChatItems = useMemo(() => {
    if (!user) return [];
    const profileMap = new Map((leaderboard || []).map((p) => [p.uid, p]));
    const friendMap = new Map(acceptedFriends.map((f) => [f.uid, f]));

    const items: Array<{
      uid: string;
      displayName: string;
      photoURL?: string;
      shortId: string;
      lastMessageText?: string;
      lastMessageTime?: number;
      lastSenderUid?: string;
      isFriend: boolean;
      unreadCount: number;
      lastDeliveredAt?: number;
      lastSeenAt?: number;
    }> = [];

    const seenUids = new Set<string>();

    for (const conv of recentConversations) {
      if (seenUids.has(conv.partnerUid)) continue;
      seenUids.add(conv.partnerUid);

      const friend = friendMap.get(conv.partnerUid);
      const prof = profileMap.get(conv.partnerUid);
      const cached = extraProfiles[conv.partnerUid];

      const displayName =
        prof?.displayName ||
        friend?.displayName ||
        cached?.displayName ||
        conv.partnerName ||
        'Player';

      const photoURL =
        prof?.photoURL ||
        friend?.photoURL ||
        cached?.photoURL ||
        conv.partnerPhoto ||
        LION_LOGO;

      items.push({
        uid: conv.partnerUid,
        displayName,
        photoURL,
        shortId: format10DigitId(conv.partnerUid),
        lastMessageText: conv.lastMessageText,
        lastMessageTime: conv.lastMessageTime,
        lastSenderUid: conv.lastSenderUid,
        isFriend: Boolean(friend),
        unreadCount: conv.unreadCount,
        lastDeliveredAt: conv.lastDeliveredAt,
        lastSeenAt: conv.lastSeenAt,
      });
    }

    for (const f of acceptedFriends) {
      if (seenUids.has(f.uid)) continue;
      seenUids.add(f.uid);
      items.push({
        uid: f.uid,
        displayName: f.displayName,
        photoURL: f.photoURL,
        shortId: f.shortId,
        isFriend: true,
        unreadCount: 0,
      });
    }

    return items;
  }, [user, leaderboard, acceptedFriends, recentConversations, extraProfiles]);

  const filteredFriends = useMemo(() => {
    const q = friendSearch.trim().toLowerCase();
    if (!q) return acceptedFriends;
    return acceptedFriends.filter(
      (f) => f.displayName.toLowerCase().includes(q) || f.shortId.includes(q),
    );
  }, [acceptedFriends, friendSearch]);

  const groupedFriends = useMemo(() => {
    const groups = new Map<string, typeof filteredFriends>();
    for (const f of filteredFriends) {
      const ch = f.displayName.trim().charAt(0).toUpperCase();
      const letter = /[A-Z]/.test(ch) ? ch : '#';
      const arr = groups.get(letter) || [];
      arr.push(f);
      groups.set(letter, arr);
    }
    return Array.from(groups.entries()).sort((a, b) => {
      if (a[0] === '#') return 1;
      if (b[0] === '#') return -1;
      return a[0].localeCompare(b[0]);
    });
  }, [filteredFriends]);

  useEffect(() => {
    const q = idSearch.trim();
    if (!q || subView !== 'addFriends') {
      setRemoteSearchResults([]);
      return;
    }
    let alive = true;
    const timer = window.setTimeout(() => {
      searchPublicProfilesInDb(q, user?.uid).then((list) => {
        if (alive) setRemoteSearchResults(list);
      });
    }, 240);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [idSearch, subView, user?.uid]);

  const searchResults = useMemo(() => {
    if (!idSearch.trim()) return [];
    const merged = new Map<string, PublicProfile>();
    for (const p of findProfilesByQuery(idSearch, leaderboard, user?.uid)) {
      merged.set(p.uid, p);
    }
    for (const p of remoteSearchResults) {
      if (!merged.has(p.uid)) merged.set(p.uid, p);
    }
    return Array.from(merged.values()).slice(0, 25);
  }, [idSearch, leaderboard, remoteSearchResults, user?.uid]);

  const handleCopyMyId = () => {
    if (!myShortId) return;
    navigator.clipboard?.writeText(myShortId).catch(() => {});
    setCopiedId(true);
    onToast?.(`ID ${myShortId} copied!`);
    setTimeout(() => setCopiedId(false), 1800);
  };

  const handleSendAddFriend = async (target: PublicProfile) => {
    if (!user) {
      onSignIn();
      return;
    }
    setBusyId(target.uid);
    try {
      const res = await sendFriendRequest({
        fromUid: user.uid,
        fromName: user.displayName,
        fromPhoto: user.photoURL,
        toUid: target.uid,
        toName: target.displayName,
        toPhoto: target.photoURL,
      });
      onToast?.(res.message);
      if (res.ok) await loadFriends();
    } finally {
      setBusyId(null);
    }
  };

  const handleRespond = async (req: FriendRequestRecord, decision: 'accepted' | 'declined') => {
    setBusyId(req.requestId);
    try {
      const ok = await respondToFriendRequest(req.requestId, decision);
      if (ok) {
        onToast?.(
          decision === 'accepted'
            ? `You and ${req.fromName} are now friends!`
            : `Declined request from ${req.fromName}.`,
        );
        await loadFriends();
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteSelected = async () => {
    if (selectedIds.size === 0) return;
    setBusyId('delete_batch');
    try {
      await Promise.all(Array.from(selectedIds).map((id) => removeFriendConnection(id)));
      onToast?.(`Removed ${selectedIds.size} friend${selectedIds.size > 1 ? 's' : ''}.`);
      setSelectedIds(new Set());
      setEditMode(false);
      await loadFriends();
    } finally {
      setBusyId(null);
    }
  };

  const toggleSelect = (requestId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(requestId)) next.delete(requestId);
      else next.add(requestId);
      return next;
    });
  };

  // ============ SUB-VIEW: ADD FRIENDS (Screenshot 6) ============
  if (subView === 'addFriends') {
    return (
      <div className="fixed inset-0 z-40 bg-white text-[#1E1E2E] flex flex-col">
        <header className="h-14 px-3.5 flex items-center gap-2 border-b border-[#F1F2F6] shrink-0">
          <button
            type="button"
            onClick={() => setSubView('friends')}
            aria-label="Back"
            className="w-9 h-9 rounded-full hover:bg-[#F3F4F6] flex items-center justify-center text-[#6B7280] cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-[18px] font-medium text-[#1E1E2E]">Add Friends</h1>
        </header>

        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5 max-w-xl w-full mx-auto">
          {/* Search User ID Input */}
          <div className="relative">
            <Search className="w-4 h-4 text-[#A1A5B7] absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              value={idSearch}
              onChange={(e) => setIdSearch(e.target.value)}
              placeholder="Search User ID or Nickname"
              className="w-full h-11 pl-11 pr-9 rounded-full bg-[#F5F6FA] text-sm text-[#1E1E2E] placeholder:text-[#A1A5B7] focus:outline-none focus:ring-2 focus:ring-[#3DD0B6]"
            />
            {idSearch && (
              <button
                type="button"
                onClick={() => setIdSearch('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9CA3AF] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Own ID + Copy */}
          {user && (
            <button
              type="button"
              onClick={handleCopyMyId}
              className="mx-auto flex items-center gap-1.5 text-xs font-medium text-[#9CA3AF] hover:text-[#1E1E2E] tabular-nums cursor-pointer"
            >
              <span>ID: {myShortId}</span>
              {copiedId ? (
                <Check className="w-3.5 h-3.5 text-[#10B981]" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
            </button>
          )}

          {/* 3 Quick Action Circles */}
          {!idSearch.trim() && (
            <div className="grid grid-cols-3 gap-4 pt-2 max-w-xs mx-auto text-center">
              <button
                type="button"
                onClick={() => setQrOpen(true)}
                className="flex flex-col items-center gap-2 cursor-pointer"
              >
                <span className="w-14 h-14 rounded-full bg-[#F5F6FA] flex items-center justify-center text-[#1E1E2E]">
                  <QrCode className="w-6 h-6" />
                </span>
                <span className="text-xs text-[#4B5563]">My QR Code</span>
              </button>
              <button
                type="button"
                onClick={() => onToast?.('Enter a friend’s 10-digit ID above to add them!')}
                className="flex flex-col items-center gap-2 cursor-pointer"
              >
                <span className="w-14 h-14 rounded-full bg-[#F5F6FA] flex items-center justify-center text-[#1E1E2E]">
                  <ScanLine className="w-6 h-6" />
                </span>
                <span className="text-xs text-[#4B5563]">Scan to add</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(window.location.href).catch(() => {});
                  onToast?.('Invite link copied! Share it with friends.');
                }}
                className="flex flex-col items-center gap-2 cursor-pointer"
              >
                <span className="w-14 h-14 rounded-full bg-[#F5F6FA] flex items-center justify-center text-[#1E1E2E]">
                  <UserPlus className="w-6 h-6" />
                </span>
                <span className="text-xs text-[#4B5563]">Invite Friends</span>
              </button>
            </div>
          )}

          {/* Search Results */}
          {idSearch.trim() && (
            <div className="space-y-2.5">
              {searchResults.length === 0 ? (
                <p className="text-center text-xs text-[#9CA3AF] py-10">
                  No member found matching “{idSearch.trim()}”.
                </p>
              ) : (
                searchResults.map((p) => {
                  const rel = user
                    ? getRelationshipWithUser(connections, user.uid, p.uid)
                    : { state: 'none' as const };
                  return (
                    <div
                      key={p.uid}
                      className="rounded-2xl bg-[#FAFBFD] border border-[#EEF0F4] p-3 flex items-center justify-between gap-3"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          onOpenUserProfile?.({
                            uid: p.uid,
                            displayName: p.displayName,
                            photoURL: p.photoURL,
                          })
                        }
                        className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer hover:opacity-85"
                      >
                        <img
                          src={p.photoURL || LION_LOGO}
                          alt={p.displayName}
                          referrerPolicy="no-referrer"
                          className="w-11 h-11 rounded-full object-cover shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[#1E1E2E] truncate">
                            {p.displayName}
                          </p>
                          <p className="text-[11px] text-[#8B8FA3] tabular-nums">
                            ID: {format10DigitId(p.uid)}
                          </p>
                        </div>
                      </button>

                      {rel.state === 'friends' ? (
                        <span className="px-3.5 py-1.5 rounded-full bg-[#E6FAF5] text-[#0D9488] text-xs font-bold shrink-0">
                          Friend
                        </span>
                      ) : rel.state === 'outgoing' ? (
                        <span className="px-3.5 py-1.5 rounded-full bg-[#F1F5F9] text-[#64748B] text-xs font-bold shrink-0">
                          Sent
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={busyId === p.uid}
                          onClick={() => handleSendAddFriend(p)}
                          className="min-h-[34px] px-4 rounded-full bg-gradient-to-r from-[#34D399] to-[#2DD4BF] text-white text-xs font-bold cursor-pointer disabled:opacity-50 shrink-0"
                        >
                          {rel.state === 'incoming' ? 'Accept' : busyId === p.uid ? '...' : 'Add'}
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>

        {/* Own QR Card Popup */}
        {qrOpen && user && (
          <div
            className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
            onClick={() => setQrOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-xs rounded-3xl bg-white p-6 text-center space-y-4 shadow-2xl"
            >
              <div className="w-40 h-40 mx-auto rounded-2xl bg-[#FAFBFD] border border-[#E5E7EB] flex items-center justify-center">
                <QrCode className="w-28 h-28 text-[#1E1E2E]" />
              </div>
              <div>
                <p className="text-base font-extrabold text-[#1E1E2E]">{user.displayName}</p>
                <p className="text-xs text-[#8B8FA3] tabular-nums">ID: {myShortId}</p>
              </div>
              <button
                type="button"
                onClick={handleCopyMyId}
                className="w-full min-h-[42px] rounded-full bg-[#2DD4BF] text-white text-sm font-bold cursor-pointer"
              >
                Copy My ID
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ============ SUB-VIEW: NEW FRIENDS / REQUESTS (Screenshot 1) ============
  if (subView === 'newFriends') {
    return (
      <div className="fixed inset-0 z-40 bg-white text-[#1E1E2E] flex flex-col">
        <header className="h-14 px-3.5 flex items-center justify-between border-b border-[#F1F2F6] shrink-0">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSubView('friends')}
              aria-label="Back"
              className="w-9 h-9 rounded-full hover:bg-[#F3F4F6] flex items-center justify-center text-[#6B7280] cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <h1 className="text-[18px] font-medium text-[#1E1E2E]">New Friends</h1>
          </div>
          <button
            type="button"
            onClick={() => setSubView('addFriends')}
            className="text-[15px] font-semibold text-[#1E1E2E] px-2 cursor-pointer"
          >
            Add
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-4 py-4 max-w-xl w-full mx-auto">
          {incomingRequests.length === 0 && outgoingRequests.length === 0 ? (
            <div className="h-full min-h-[380px] flex flex-col items-center justify-center gap-4 text-center">
              <div className="w-28 h-28 rounded-full bg-[#E6FAF5] flex items-center justify-center relative">
                <MessageSquare className="w-14 h-14 text-[#43C6AC]" fill="#43C6AC" fillOpacity={0.25} />
                <span className="absolute -top-1 -right-1 text-2xl">💤</span>
              </div>
              <p className="text-sm font-medium text-[#9CA3AF]">No friend</p>
              <button
                type="button"
                onClick={() => setSubView('addFriends')}
                className="min-h-[42px] px-7 rounded-full bg-[#45D0B6] text-white text-sm font-bold shadow-sm cursor-pointer hover:brightness-105"
              >
                Make New Friends
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              {incomingRequests.length > 0 && (
                <div className="space-y-2.5">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-[#8B8FA3]">
                    Added You ({incomingRequests.length})
                  </h2>
                  {incomingRequests.map((req) => (
                    <div
                      key={req.requestId}
                      className="rounded-2xl bg-[#FAFBFD] border border-[#EEF0F4] p-3 flex items-center justify-between gap-3"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          onOpenUserProfile?.({
                            uid: req.fromUid,
                            displayName: req.fromName,
                            photoURL: req.fromPhoto,
                          })
                        }
                        className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer hover:opacity-85"
                      >
                        <img
                          src={req.fromPhoto || LION_LOGO}
                          alt={req.fromName}
                          referrerPolicy="no-referrer"
                          className="w-12 h-12 rounded-full object-cover shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[#1E1E2E] truncate">
                            {req.fromName}
                          </p>
                          <p className="text-[11px] text-[#8B8FA3] tabular-nums">
                            ID: {format10DigitId(req.fromUid)} · wants to add you
                          </p>
                        </div>
                      </button>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={busyId === req.requestId}
                          onClick={() => handleRespond(req, 'accepted')}
                          className="min-h-[32px] px-3.5 rounded-full bg-[#45D0B6] text-white text-xs font-bold cursor-pointer"
                        >
                          Accept
                        </button>
                        <button
                          type="button"
                          disabled={busyId === req.requestId}
                          onClick={() => handleRespond(req, 'declined')}
                          className="min-h-[32px] px-3 rounded-full bg-[#F1F5F9] text-[#64748B] text-xs font-semibold cursor-pointer"
                        >
                          No
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {outgoingRequests.length > 0 && (
                <div className="space-y-2.5">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-[#8B8FA3]">
                    Sent Requests ({outgoingRequests.length})
                  </h2>
                  {outgoingRequests.map((req) => (
                    <div
                      key={req.requestId}
                      className="rounded-2xl bg-white border border-[#EEF0F4] p-3 flex items-center justify-between gap-3"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          onOpenUserProfile?.({
                            uid: req.toUid,
                            displayName: req.toName,
                            photoURL: req.toPhoto,
                          })
                        }
                        className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer hover:opacity-85"
                      >
                        <img
                          src={req.toPhoto || LION_LOGO}
                          alt={req.toName}
                          referrerPolicy="no-referrer"
                          className="w-11 h-11 rounded-full object-cover shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[#1E1E2E] truncate">
                            {req.toName}
                          </p>
                          <p className="text-[11px] text-[#8B8FA3] tabular-nums">
                            ID: {format10DigitId(req.toUid)}
                          </p>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await removeFriendConnection(req.requestId);
                          onToast?.('Request cancelled.');
                          await loadFriends();
                        }}
                        className="min-h-[30px] px-3 rounded-full bg-[#F3F4F6] text-[#6B7280] text-xs font-semibold cursor-pointer"
                      >
                        Pending
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  // ============ SUB-VIEW: FRIENDS / EDIT-DELETE (Screenshots 2 & 4) ============
  if (subView === 'friends') {
    return (
      <div className="fixed inset-0 z-40 bg-white text-[#1E1E2E] flex flex-col">
        {/* Header */}
        <header className="h-14 px-3.5 flex items-center justify-between border-b border-[#F1F2F6] shrink-0">
          {editMode ? (
            <button
              type="button"
              onClick={() => {
                setEditMode(false);
                setSelectedIds(new Set());
              }}
              className="text-[15px] font-medium text-[#374151] px-1 cursor-pointer"
            >
              Cancel
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setSubView('inbox')}
              aria-label="Back"
              className="w-9 h-9 rounded-full hover:bg-[#F3F4F6] flex items-center justify-center text-[#6B7280] cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}

          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => setFriendsTab('friends')}
              className={`text-[16px] font-bold pb-1 border-b-2 cursor-pointer ${
                friendsTab === 'friends'
                  ? 'text-[#1E1E2E] border-[#45D0B6]'
                  : 'text-[#9CA3AF] border-transparent'
              }`}
            >
              Friends
            </button>
            <button
              type="button"
              onClick={() => setFriendsTab('groups')}
              className={`text-[16px] font-bold pb-1 border-b-2 cursor-pointer ${
                friendsTab === 'groups'
                  ? 'text-[#1E1E2E] border-[#45D0B6]'
                  : 'text-[#9CA3AF] border-transparent'
              }`}
            >
              Group Chat
            </button>
          </div>

          {editMode ? (
            <button
              type="button"
              disabled={selectedIds.size === 0 || busyId === 'delete_batch'}
              onClick={handleDeleteSelected}
              className="min-h-[32px] px-4 rounded-full bg-[#FDA4AF] disabled:opacity-55 text-white text-xs font-bold cursor-pointer"
            >
              Delete{selectedIds.size > 0 ? ` (${selectedIds.size})` : ''}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setEditMode(true)}
              className="text-[15px] font-medium text-[#374151] px-2 cursor-pointer"
            >
              Edit
            </button>
          )}
        </header>

        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 max-w-xl w-full mx-auto relative">
          {/* Search Input */}
          <div className="relative">
            <Search className="w-4 h-4 text-[#A1A5B7] absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              value={friendSearch}
              onChange={(e) => setFriendSearch(e.target.value)}
              placeholder="Search Nickname or ID"
              className="w-full h-10 pl-10 pr-4 rounded-full bg-[#F5F6FA] text-sm text-[#1E1E2E] placeholder:text-[#A1A5B7] focus:outline-none"
            />
          </div>

          {friendsTab === 'friends' ? (
            <>
              {/* New Friends Row */}
              <button
                type="button"
                onClick={() => setSubView('newFriends')}
                className="w-full py-2.5 flex items-center justify-between gap-3 cursor-pointer hover:bg-[#FAFBFD] rounded-xl px-1"
              >
                <span className="flex items-center gap-3">
                  <span className="w-11 h-11 rounded-full bg-[#E6FAF5] flex items-center justify-center text-[#2DD4BF]">
                    <UserPlus className="w-5 h-5" />
                  </span>
                  <span className="text-[15px] font-medium text-[#1E1E2E]">New Friends</span>
                </span>
                <span className="flex items-center gap-2">
                  {incomingRequests.length > 0 && (
                    <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#EF4444] text-white text-[11px] font-bold flex items-center justify-center tabular-nums">
                      {incomingRequests.length}
                    </span>
                  )}
                  <span className="text-[#B0B5C3] text-lg leading-none">›</span>
                </span>
              </button>

              {loadingFriends ? (
                <p className="text-center text-xs text-[#9CA3AF] py-10">Loading friends...</p>
              ) : groupedFriends.length === 0 ? (
                <div className="py-14 text-center space-y-3">
                  <p className="text-sm text-[#9CA3AF]">No friends added yet.</p>
                  <button
                    type="button"
                    onClick={() => setSubView('addFriends')}
                    className="min-h-[40px] px-6 rounded-full bg-[#45D0B6] text-white text-xs font-bold cursor-pointer"
                  >
                    Add Friends by ID
                  </button>
                </div>
              ) : (
                <div className="space-y-3 pr-5">
                  {groupedFriends.map(([letter, list]) => (
                    <div key={letter} className="space-y-1">
                      <p className="text-xs font-bold text-[#9CA3AF] px-1">{letter}</p>
                      <div className="divide-y divide-[#F5F6FA]">
                        {list.map((f) => {
                          const checked = selectedIds.has(f.requestId);
                          return (
                            <div
                              key={f.requestId}
                              className="w-full py-2 px-1 flex items-center justify-between gap-3 text-left hover:bg-[#FAFBFD] rounded-xl transition-colors"
                            >
                              <div className="flex items-center gap-3 min-w-0 flex-1">
                                {editMode && (
                                  <button
                                    type="button"
                                    onClick={() => toggleSelect(f.requestId)}
                                    className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 cursor-pointer ${
                                      checked
                                        ? 'bg-[#EF4444] border-[#EF4444] text-white'
                                        : 'border-[#D1D5DB]'
                                    }`}
                                  >
                                    {checked && <Check className="w-3 h-3" strokeWidth={3} />}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (editMode) {
                                      toggleSelect(f.requestId);
                                    } else if (onOpenUserProfile) {
                                      onOpenUserProfile({
                                        uid: f.uid,
                                        displayName: f.displayName,
                                        photoURL: f.photoURL,
                                      });
                                    } else {
                                      handleStartChat(f);
                                    }
                                  }}
                                  title={`View ${f.displayName}'s profile`}
                                  className="shrink-0 rounded-full cursor-pointer hover:opacity-90 active:scale-95 transition-transform"
                                >
                                  <img
                                    src={f.photoURL || LION_LOGO}
                                    alt={f.displayName}
                                    referrerPolicy="no-referrer"
                                    className="w-11 h-11 rounded-full object-cover"
                                  />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (editMode) {
                                      toggleSelect(f.requestId);
                                    } else {
                                      handleStartChat(f);
                                    }
                                  }}
                                  className="min-w-0 flex-1 text-left cursor-pointer"
                                >
                                  <p className="text-[15px] font-medium text-[#1E1E2E] truncate">
                                    {f.displayName}
                                  </p>
                                  <p className="text-[11px] text-[#9CA3AF] tabular-nums">
                                    ID: {f.shortId}
                                  </p>
                                </button>
                              </div>

                              {!editMode && (
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => handleStartChat(f)}
                                    title={`Chat with ${f.displayName}`}
                                    className="px-3 py-1.5 rounded-full bg-[#E6FAF7] text-[#0D9488] hover:bg-[#CCFBF1] text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors shadow-2xs"
                                  >
                                    <MessageSquare className="w-3.5 h-3.5" />
                                    <span>Chat</span>
                                  </button>
                                  {onOpenUserProfile && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onOpenUserProfile({
                                          uid: f.uid,
                                          displayName: f.displayName,
                                          photoURL: f.photoURL,
                                        })
                                      }
                                      title="View profile"
                                      className="p-1.5 rounded-full text-[#9CA3AF] hover:text-[#1E1E2E] hover:bg-black/5 cursor-pointer"
                                    >
                                      <User className="w-4 h-4" />
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Alphabetical Index Rail */}
              {groupedFriends.length > 0 && (
                <div className="hidden sm:flex flex-col items-center gap-0.5 text-[9px] font-bold text-[#9CA3AF] fixed right-2 top-1/2 -translate-y-1/2 select-none">
                  {groupedFriends.map(([letter]) => (
                    <span key={letter}>{letter}</span>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="space-y-2 pt-2">
              {user && social?.family.joined && (
                <button
                  type="button"
                  onClick={() => (onOpenFamilyChat ? onOpenFamilyChat() : onOpenFamily?.())}
                  className="w-full py-2.5 px-2.5 rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] hover:bg-[#FEF3C7]/70 flex items-center justify-between gap-3 text-left cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-11 h-11 rounded-full overflow-hidden flex items-center justify-center text-white text-[10px] font-extrabold shrink-0"
                      style={{
                        background: social.family.iconUrl
                          ? undefined
                          : `linear-gradient(135deg, ${social.family.crestColorFrom}, ${social.family.crestColorTo})`,
                      }}
                    >
                      {social.family.iconUrl ? (
                        <img
                          src={social.family.iconUrl}
                          alt={social.family.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        social.family.tag
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <p className="text-sm font-extrabold text-[#1E1E2E] truncate">
                          {social.family.name}
                        </p>
                        <FamilyTagBadge
                          tag={social.family.tag || 'FAM'}
                          level={social.family.level}
                          weeklyTag={
                            social.family.weeklyTierTag ||
                            getWeeklyActivenessTier(social.family.lastWeekActiveness ?? 0).tag
                          }
                          size="xs"
                          glow
                        />
                        <span className="px-1.5 py-0.5 rounded bg-[#F59E0B] text-white text-[9px] font-extrabold shrink-0">
                          Family
                        </span>
                      </div>
                      <p className="text-[11px] text-[#92400E] truncate">
                        Tap to open Family Group Chat
                      </p>
                    </div>
                  </div>
                </button>
              )}
              {rooms.length === 0 ? (
                <p className="text-center text-xs text-[#9CA3AF] py-12">
                  No active group rooms right now.
                </p>
              ) : (
                rooms.map((room) => {
                  const hostProf = leaderboard.find((p) => p.uid === room.hostUid);
                  return (
                    <button
                      key={room.roomId}
                      type="button"
                      onClick={() => onSelectRoom(room)}
                      className="w-full py-2.5 px-2 rounded-xl hover:bg-[#FAFBFD] flex items-center gap-3 text-left cursor-pointer"
                    >
                      <img
                        src={
                          room.roomCoverPhoto ||
                          loadRoomProfilePhoto(room.roomId) ||
                          COVER_IMAGES[room.coverKey]
                        }
                        alt={room.title}
                        referrerPolicy="no-referrer"
                        className="w-11 h-11 rounded-full object-cover shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#1E1E2E] truncate">{room.title}</p>
                        <p className="text-[11px] text-[#9CA3AF] truncate">
                          Host: {hostProf?.displayName || room.hostName}
                        </p>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  // ============ MAIN CHATS INBOX (Screenshots 3 & 5) ============
  return (
    <div className="space-y-6 pb-24 md:pb-12 max-w-4xl mx-auto relative">
      {/* Chats Header */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#F7F5F0]">Chats</h1>
          <p className="text-xs text-[#A9A4B2]">Your direct chats &amp; group messages</p>
        </div>

        <div className="flex items-center gap-2.5 relative">
          {/* Friends / Contacts Button */}
          <button
            type="button"
            onClick={() => {
              if (!user) {
                onSignIn();
                return;
              }
              loadFriends();
              setSubView('friends');
            }}
            aria-label="Friends and requests"
            className="relative min-h-[40px] min-w-[40px] rounded-full bg-white/10 hover:bg-white/15 flex items-center justify-center text-[#F7F5F0] cursor-pointer"
          >
            <Users className="w-5 h-5" />
            {incomingRequests.length > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#EF4444] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                {incomingRequests.length}
              </span>
            )}
          </button>

          {/* Mint + Action Menu */}
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="More chat options"
            className="min-h-[40px] min-w-[40px] rounded-full bg-gradient-to-br from-[#2EC4B6] to-[#12897B] flex items-center justify-center text-white shadow-lg cursor-pointer hover:brightness-110"
          >
            <Plus className="w-5 h-5" strokeWidth={2.5} />
          </button>

          {/* Popover Menu (Matches Screenshot 5) */}
          {menuOpen && (
            <>
              <div
                className="fixed inset-0 z-30"
                onClick={() => setMenuOpen(false)}
              />
              <div className="absolute right-0 top-12 z-40 w-48 rounded-2xl bg-white text-[#1E1E2E] shadow-2xl border border-[#EEF0F4] py-1.5 overflow-hidden">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    if (!user) return onSignIn();
                    setSubView('addFriends');
                  }}
                  className="w-full px-4 py-3 flex items-center gap-3 text-sm font-medium hover:bg-[#F5F6FA] cursor-pointer"
                >
                  <UserPlus className="w-4 h-4 text-[#374151]" />
                  <span>Add Friend</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setFriendsTab('groups');
                    setSubView('friends');
                  }}
                  className="w-full px-4 py-3 flex items-center gap-3 text-sm font-medium hover:bg-[#F5F6FA] cursor-pointer"
                >
                  <Search className="w-4 h-4 text-[#374151]" />
                  <span>Search Group</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    if (user) onOpenCreateRoom();
                    else onSignIn();
                  }}
                  className="w-full px-4 py-3 flex items-center gap-3 text-sm font-medium hover:bg-[#F5F6FA] cursor-pointer"
                >
                  <MessageSquare className="w-4 h-4 text-[#374151]" />
                  <span>Create Group</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    if (!user) return onSignIn();
                    setSubView('newFriends');
                  }}
                  className="w-full px-4 py-3 flex items-center justify-between gap-3 text-sm font-medium hover:bg-[#F5F6FA] cursor-pointer"
                >
                  <span className="flex items-center gap-3">
                    <ScanLine className="w-4 h-4 text-[#374151]" />
                    <span>New Friends</span>
                  </span>
                  {incomingRequests.length > 0 && (
                    <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#EF4444] text-white text-[10px] font-bold flex items-center justify-center">
                      {incomingRequests.length}
                    </span>
                  )}
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Pinned World Chat (Sabke Saath — Live Multiplayer Lobby) */}
      {onOpenMultiplayerHub && (
        <button
          type="button"
          onClick={() => onOpenMultiplayerHub('chat')}
          className="w-full rounded-3xl bg-gradient-to-r from-[#112A30] via-[#17363E] to-[#112432] text-[#F7F5F0] px-4 py-3.5 flex items-center justify-between gap-3.5 shadow-lg border border-[#2EC4B6]/45 hover:border-[#5EEAD4]/80 transition-all text-left cursor-pointer relative overflow-hidden"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="relative shrink-0 w-13 h-13 rounded-full bg-gradient-to-br from-[#2EC4B6] via-[#0D9488] to-[#0F766E] flex items-center justify-center ring-2 ring-[#5EEAD4]/70 shadow">
              <Globe className="w-6 h-6 text-white" />
              <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-emerald-400 border-2 border-[#112A30]" />
            </div>
            <div className="min-w-0 space-y-1">
              <p className="text-[15px] font-black text-[#F7F5F0] truncate flex items-center gap-2">
                World Chat (Sabke Saath)
                <span className="px-1.5 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[10px] font-extrabold leading-none">
                  LIVE
                </span>
              </p>
              <p className="text-xs text-[#99F6E4]/85 truncate">
                All users chat, play Tic-Tac-Toe, Dice &amp; Quiz together
              </p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-[#2EC4B6]/20 border border-[#5EEAD4]/40 text-[#99F6E4] text-[10px] font-extrabold shrink-0">
            Join
          </span>
        </button>
      )}

      {/* Pinned Official Message from Lio Bhai (Official) */}
      <button
        type="button"
        onClick={() => setLioBhaiChatOpen(true)}
        className="w-full rounded-3xl bg-gradient-to-r from-[#2A1519] via-[#351A22] to-[#2A1519] text-[#F7F5F0] px-4 py-3.5 flex items-center justify-between gap-3.5 shadow-lg border border-[#EF4444]/45 hover:border-[#EF4444]/80 transition-all text-left cursor-pointer relative overflow-hidden"
      >
        <div className="absolute -right-8 -top-8 w-28 h-28 bg-[#EF4444]/15 rounded-full blur-xl pointer-events-none" />

        <div className="flex items-center gap-3.5 min-w-0">
          <div className="relative shrink-0">
            <img
              src={LION_LOGO}
              alt="Lio Bhai"
              className="w-13 h-13 rounded-full object-cover ring-2 ring-[#F59E0B] shadow"
            />
            <span className="absolute -bottom-1 -right-1 bg-gradient-to-br from-[#F59E0B] to-[#D97706] text-white p-0.5 rounded-full shadow text-[10px]">
              👑
            </span>
          </div>
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2 min-w-0">
              <p className="text-[15px] font-black text-[#F7F5F0] truncate flex items-center gap-1.5">
                Lio Bhai
                <span className="px-1.5 py-0.2 rounded-md bg-[#EF4444]/25 border border-[#EF4444]/60 text-[#FCA5A5] text-[10px] font-extrabold">
                  ✓ Official
                </span>
              </p>
            </div>
            <p className="text-xs text-[#FCA5A5] truncate flex items-center gap-1.5">
              <span>🧧</span>
              <span className="font-semibold">welcome to LIO PLAY  enjoy the app</span>
            </p>
          </div>
        </div>

        <div className="flex flex-col items-end gap-1.5 shrink-0">
          <span className="text-[11px] text-[#A9A4B2] font-semibold">Official</span>
          {!claimedRedPacket ? (
            <span className="px-2 py-0.5 rounded-full bg-gradient-to-r from-[#EF4444] to-[#B91C1C] text-white text-[10px] font-black shadow animate-pulse">
              50K + 3D VIP
            </span>
          ) : (
            <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-bold border border-emerald-500/30">
              Claimed
            </span>
          )}
        </div>
      </button>

      {/* Pinned Family Group Chat (Top #1 — matches dark game theme) */}
      {user && social?.family.joined && (() => {
        const fam = social.family;
        const msgs = fam.chatMessages ?? [];
        const latest = msgs[msgs.length - 1];
        const preview = latest
          ? latest.kind === 'gift'
            ? `${latest.senderName} sent ${latest.meta?.giftName || 'a gift'}`
            : latest.kind === 'steal'
              ? latest.text
              : `${latest.senderName}: ${latest.text}`
          : fam.announcement || 'Tap to chat, donate, spin Gacha & steal!';
        const timeStr = latest
          ? new Date(latest.createdAt).toLocaleTimeString('en-IN', {
              hour: '2-digit',
              minute: '2-digit',
            })
          : 'LIVE';
        return (
          <button
            type="button"
            onClick={() => (onOpenFamilyChat ? onOpenFamilyChat() : onOpenFamily?.())}
            className="w-full rounded-3xl bg-gradient-to-r from-[#24191F] via-[#2C1E26] to-[#24191F] text-[#F7F5F0] px-4 py-3.5 flex items-center justify-between gap-3.5 shadow-lg border border-[#F5B731]/35 hover:border-[#F5B731]/65 transition-all text-left cursor-pointer"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div
                className="w-13 h-13 rounded-full overflow-hidden flex flex-col items-center justify-center text-white font-extrabold shrink-0 ring-2 ring-[#F5B731]/75 shadow"
                style={{
                  background: fam.iconUrl
                    ? undefined
                    : `linear-gradient(135deg, ${fam.crestColorFrom}, ${fam.crestColorTo})`,
                }}
              >
                {fam.iconUrl ? (
                  <img
                    src={fam.iconUrl}
                    alt={fam.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <>
                    <span className="text-[11px] leading-none">{fam.tag}</span>
                    <span className="text-[8px] opacity-90 mt-0.5">Lv.{fam.level}</span>
                  </>
                )}
              </div>
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2 min-w-0">
                  <p className="text-[15px] font-extrabold text-[#F7F5F0] truncate">
                    {fam.name}
                  </p>
                  <FamilyTagBadge
                    tag={fam.tag || 'FAM'}
                    level={fam.level}
                    weeklyTag={
                      fam.weeklyTierTag ||
                      getWeeklyActivenessTier(fam.lastWeekActiveness ?? 0).tag
                    }
                    size="xs"
                    glow
                  />
                  <span className="px-2 py-0.5 rounded-md border border-[#F5B731]/70 bg-[#F5B731]/15 text-[#FFE6A3] text-[10px] font-extrabold shrink-0 leading-none">
                    Family
                  </span>
                </div>
                <p className="text-xs text-[#A9A4B2] truncate">{preview}</p>
              </div>
            </div>
            <div className="flex flex-col items-end gap-1.5 shrink-0">
              <span className="text-[11px] text-[#A9A4B2] font-medium tabular-nums">
                {timeStr}
              </span>
              <div className="flex items-center gap-1.5">
                <VolumeX className="w-3.5 h-3.5 text-[#7E7489]" />
                <span className="w-2.5 h-2.5 rounded-full bg-[#EF4444]" />
              </div>
            </div>
          </button>
        );
      })()}

      {/* Direct Messages & Friends Conversations */}
      <section className="rounded-3xl bg-[#24191F] border border-white/8 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-white/8 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#F7F5F0] flex items-center gap-2">
            <Users className="w-4 h-4 text-[#2EC4B6]" />
            Messages &amp; Friends
          </h2>
          <button
            type="button"
            onClick={() => (user ? setSubView('addFriends') : onSignIn())}
            className="text-xs font-bold text-[#F5B731] cursor-pointer"
          >
            + Add Friend
          </button>
        </div>

        {!user ? (
          <div className="p-8 text-center space-y-3">
            <p className="text-xs text-[#A9A4B2]">Sign in to chat with friends and your family.</p>
            <button
              type="button"
              onClick={onSignIn}
              className="min-h-[40px] px-5 rounded-xl bg-[#F5B731] text-[#140E07] text-xs font-bold cursor-pointer"
            >
              Sign In
            </button>
          </div>
        ) : allChatItems.length === 0 ? (
          <div className="p-8 text-center space-y-3">
            <p className="text-xs text-[#A9A4B2]">
              No messages yet. Message any player or search by 10-digit User ID to add friends.
            </p>
            <button
              type="button"
              onClick={() => setSubView('addFriends')}
              className="min-h-[40px] px-5 rounded-xl bg-[#2EC4B6] text-[#0C1917] text-xs font-bold cursor-pointer"
            >
              Find Friends
            </button>
          </div>
        ) : (
          <div className="divide-y divide-white/6">
            {allChatItems.map((f) => {
              const liveEntry = Object.entries(liveRoomUsers).find(([, uids]) =>
                Array.isArray(uids) && uids.includes(f.uid),
              );
              const friendLiveRoom = liveEntry
                ? rooms.find((r) => r.roomId === liveEntry[0] && r.status === 'active') || null
                : null;
              const timeLabel = f.lastMessageTime
                ? new Date(f.lastMessageTime).toLocaleTimeString('en-IN', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })
                : '';
              const previewText = f.lastMessageText
                ? f.lastSenderUid === user.uid
                  ? `You: ${f.lastMessageText}`
                  : f.lastMessageText
                : null;
              return (
              <div
                key={f.uid}
                className="w-full px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-white/5 transition-colors text-left"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (onOpenUserProfile) {
                        onOpenUserProfile({
                          uid: f.uid,
                          displayName: f.displayName,
                          photoURL: f.photoURL,
                        });
                      } else {
                        handleStartChat(f);
                      }
                    }}
                    title={`View ${f.displayName}'s profile`}
                    className="relative shrink-0 rounded-full cursor-pointer hover:opacity-90 active:scale-95 transition-transform"
                  >
                    <img
                      src={f.photoURL || LION_LOGO}
                      alt={f.displayName}
                      referrerPolicy="no-referrer"
                      className="w-11 h-11 rounded-full object-cover ring-1 ring-white/15"
                    />
                    {friendLiveRoom && (
                      <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-500 border-2 border-[#1F1420]" />
                    )}
                    {f.unreadCount > 0 && (
                      <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#EF4444] text-white text-[10px] font-extrabold flex items-center justify-center border-2 border-[#24191F] tabular-nums">
                        {f.unreadCount > 99 ? '99+' : f.unreadCount}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStartChat(f)}
                    className="min-w-0 flex-1 cursor-pointer text-left"
                  >
                    <p className="text-sm font-semibold text-[#F7F5F0] truncate flex items-center gap-1.5">
                      <span className="truncate">{f.displayName}</span>
                      {timeLabel && (
                        <span className="text-[10px] font-medium text-[#A9A4B2] tabular-nums shrink-0">
                          {timeLabel}
                        </span>
                      )}
                    </p>
                    <p className="text-[11px] truncate tabular-nums flex items-center gap-1">
                      {previewText ? (
                        <>
                          {f.lastSenderUid === user.uid && (
                            <span className="shrink-0 inline-flex items-center">
                              {f.lastSeenAt ? (
                                <CheckCheck className="w-3 h-3 text-[#2EC4B6]" />
                              ) : f.lastDeliveredAt ? (
                                <CheckCheck className="w-3 h-3 text-[#A9A4B2]" />
                              ) : (
                                <Check className="w-3 h-3 text-[#A9A4B2]" />
                              )}
                            </span>
                          )}
                          <span className={f.unreadCount > 0 ? 'text-[#F7F5F0] font-semibold truncate' : 'text-[#A9A4B2] truncate'}>
                            {previewText}
                          </span>
                        </>
                      ) : friendLiveRoom ? (
                        <span className="text-emerald-400 font-medium">
                          In Room · {friendLiveRoom.title}
                        </span>
                      ) : (
                        <span className="text-[#A9A4B2]">ID: {f.shortId} · Tap to message</span>
                      )}
                    </p>
                  </button>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleStartChat(f)}
                    className="px-3.5 py-1.5 rounded-full bg-gradient-to-r from-[#2EC4B6] to-[#0D9488] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer hover:brightness-110 shadow-sm"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>Chat</span>
                  </button>
                  {onOpenUserProfile && (
                    <button
                      type="button"
                      onClick={() =>
                        onOpenUserProfile({
                          uid: f.uid,
                          displayName: f.displayName,
                          photoURL: f.photoURL,
                        })
                      }
                      className="text-xs font-semibold text-[#A9A4B2] hover:text-white px-2 py-1 rounded cursor-pointer"
                    >
                      Profile
                    </button>
                  )}
                </div>
              </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Lio Bhai Official Direct Message Dialog */}
      {lioBhaiChatOpen && (
        <div className="fixed inset-0 z-50 bg-[#140E17]/95 backdrop-blur-md flex flex-col text-[#F7F5F0]">
          {/* Header */}
          <header className="h-16 px-4 bg-[#1F1420] border-b border-white/10 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setLioBhaiChatOpen(false)}
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/15 flex items-center justify-center text-[#F7F5F0] cursor-pointer"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <div className="relative">
                <img
                  src={LION_LOGO}
                  alt="Lio Bhai"
                  className="w-10 h-10 rounded-full object-cover ring-2 ring-[#F59E0B]"
                />
                <span className="absolute -bottom-0.5 -right-0.5 bg-[#F59E0B] text-[9px] rounded-full p-0.5">
                  👑
                </span>
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <h2 className="font-extrabold text-[15px] text-[#F7F5F0]">Lio Bhai</h2>
                  <span className="px-1.5 py-0.2 rounded-md bg-[#EF4444]/20 border border-[#EF4444]/60 text-[#FCA5A5] text-[10px] font-extrabold">
                    ✓ Official
                  </span>
                </div>
                <p className="text-[11px] text-[#A9A4B2]">Lio Play Founder &amp; Host</p>
              </div>
            </div>

            <span className="text-[10px] font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
              Online
            </span>
          </header>

          {/* Messages Body */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4 max-w-lg w-full mx-auto">
            {/* Timestamp Badge */}
            <div className="flex justify-center">
              <span className="px-3 py-1 rounded-full bg-white/6 text-[#A9A4B2] text-[11px] font-medium">
                Official Welcome Message
              </span>
            </div>

            {/* Lio Bhai Avatar + Message Bubble */}
            <div className="flex items-start gap-2.5">
              <img
                src={LION_LOGO}
                alt="Lio Bhai"
                className="w-9 h-9 rounded-full object-cover ring-1 ring-[#F59E0B] shrink-0 mt-0.5"
              />
              <div className="space-y-2.5 max-w-[88%]">
                <div className="bg-[#2A1B28] border border-white/10 rounded-2xl rounded-tl-xs px-4 py-3 shadow-md">
                  <p className="text-[11px] font-bold text-[#F5B731] mb-1">Lio Bhai (Official)</p>
                  <p className="text-sm text-[#F7F5F0] leading-relaxed font-semibold">
                    welcome to LIO PLAY  enjoy the app
                  </p>
                </div>

                {/* 🧧 Interactive 50,000 Lio Coin Red Packet Card */}
                <div className="rounded-3xl bg-gradient-to-br from-[#DC2626] via-[#B91C1C] to-[#7F1D1D] p-5 border-2 border-[#F59E0B]/60 shadow-[0_10px_30px_rgba(220,38,38,0.4)] text-center relative overflow-hidden space-y-3.5">
                  <div className="absolute -right-6 -bottom-6 w-28 h-28 bg-[#F59E0B]/20 rounded-full blur-xl pointer-events-none" />

                  <div className="flex flex-col items-center gap-1.5">
                    <span className="text-4xl animate-bounce-short">🧧</span>
                    <span className="text-xs font-black tracking-widest text-[#FDE68A] uppercase">
                      Official Welcome Red Packet
                    </span>
                    <div className="flex items-center justify-center gap-2 mt-1 flex-wrap">
                      <LioCoinIcon size="lg" />
                      <span className="text-2xl sm:text-3xl font-black text-white tracking-wide">
                        50,000
                      </span>
                      <span className="text-xs font-extrabold text-[#FDE68A]">Coins + 3 Days Free VIP</span>
                    </div>
                    <p className="text-[11px] text-white/85 max-w-xs leading-normal">
                      Lio Bhai ki taraf se sabhi members ke liye 50,000 Lio Coin + 3 Days Free VIP ka welcome red packet!
                    </p>
                  </div>

                  {!claimedRedPacket ? (
                    <button
                      type="button"
                      disabled={claimingRedPacket}
                      onClick={async () => {
                        if (!user) {
                          onSignIn();
                          return;
                        }
                        setClaimingRedPacket(true);
                        try {
                          if (onClaimWelcomeRedPacket) {
                            const res = await onClaimWelcomeRedPacket();
                            if (res.success) {
                              playWinFanfare();
                              setClaimedRedPacket(true);
                              onToast?.('🎉 50,000 Lio Coin + 3 Days Free VIP activated!');
                            } else if (res.alreadyClaimed) {
                              setClaimedRedPacket(true);
                              onToast?.('Red packet already claimed.');
                            } else {
                              onToast?.(res.error || 'Could not claim red packet. Please try again.');
                            }
                          }
                        } catch (err) {
                          onToast?.(err instanceof Error ? err.message : 'Could not claim red packet.');
                        } finally {
                          setClaimingRedPacket(false);
                        }
                      }}
                      className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#F59E0B] via-[#FBBF24] to-[#F59E0B] hover:brightness-110 active:scale-95 text-[#1F1407] font-black text-sm tracking-wide shadow-xl cursor-pointer transition-transform flex items-center justify-center gap-2 disabled:opacity-60"
                    >
                      <Sparkles className="w-4 h-4 text-[#1F1407]" />
                      <span>{claimingRedPacket ? 'Opening Red Packet...' : 'Open Red Packet (+50K & 3D VIP)'}</span>
                    </button>
                  ) : (
                    <div className="py-2.5 px-4 rounded-xl bg-black/35 border border-white/20 text-center">
                      <p className="text-xs font-black text-[#86EFAC] flex items-center justify-center gap-1.5">
                        <Check className="w-4 h-4" />
                        <span>50,000 Lio Coin + 3 Days Free VIP Claimed!</span>
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Persistent User Support Messages & Admin Replies from Firestore */}
            {supportMessages.map((t) => (
              <div key={t.ticketId} className="space-y-2">
                <div className="flex justify-end">
                  <div className="bg-[#2EC4B6] text-[#0C1917] font-semibold text-sm rounded-2xl rounded-tr-xs px-4 py-2.5 max-w-[82%] shadow">
                    <p>{t.message}</p>
                    <span className="block text-[9px] text-black/60 text-right mt-0.5">
                      {t.status === 'resolved' ? 'Resolved ✓' : 'Sent to Team ✓'}
                    </span>
                  </div>
                </div>
                {t.adminReply && (
                  <div className="flex items-start gap-2.5">
                    <img
                      src={LION_LOGO}
                      alt="Lio Bhai"
                      className="w-7 h-7 rounded-full object-cover ring-1 ring-[#F59E0B] shrink-0 mt-0.5"
                    />
                    <div className="bg-[#2A1B28] border border-[#F59E0B]/30 rounded-2xl rounded-tl-xs px-3.5 py-2 max-w-[82%] shadow">
                      <p className="text-[10px] font-bold text-[#F5B731]">Lio Play Official</p>
                      <p className="text-xs text-[#F7F5F0] leading-relaxed">{t.adminReply}</p>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Persistent Support Reply Input */}
          <div className="p-3 bg-[#1F1420] border-t border-white/10 flex items-center gap-2 shrink-0">
            <input
              type="text"
              value={lioBhaiReplyInput}
              onChange={(e) => setLioBhaiReplyInput(e.target.value)}
              placeholder="Message Lio Bhai / Support..."
              maxLength={280}
              className="flex-1 h-10 px-4 rounded-full bg-white/10 text-sm text-[#F7F5F0] placeholder:text-[#A9A4B2] focus:outline-none focus:ring-1 focus:ring-[#F5B731]"
              onKeyDown={(e) => {
                if (e.key === 'Enter' && lioBhaiReplyInput.trim() && !sendingSupportReply) {
                  e.preventDefault();
                  const txt = lioBhaiReplyInput.trim();
                  if (!user) {
                    onSignIn();
                    return;
                  }
                  setSendingSupportReply(true);
                  setLioBhaiReplyInput('');
                  submitSupportTicket(user, txt)
                    .then(() => onToast?.('Message sent to Lio Bhai!'))
                    .catch((err) => {
                      setLioBhaiReplyInput(txt);
                      onToast?.(err instanceof Error ? err.message : 'Could not send message.');
                    })
                    .finally(() => setSendingSupportReply(false));
                }
              }}
            />
            <button
              type="button"
              disabled={!lioBhaiReplyInput.trim() || sendingSupportReply}
              onClick={() => {
                const txt = lioBhaiReplyInput.trim();
                if (!txt || sendingSupportReply) return;
                if (!user) {
                  onSignIn();
                  return;
                }
                setSendingSupportReply(true);
                setLioBhaiReplyInput('');
                submitSupportTicket(user, txt)
                  .then(() => onToast?.('Message sent to Lio Bhai!'))
                  .catch((err) => {
                    setLioBhaiReplyInput(txt);
                    onToast?.(err instanceof Error ? err.message : 'Could not send message.');
                  })
                  .finally(() => setSendingSupportReply(false));
              }}
              className="h-10 px-4 rounded-full bg-[#F5B731] text-[#140E07] text-xs font-extrabold cursor-pointer hover:brightness-110 disabled:opacity-50"
            >
              {sendingSupportReply ? '...' : 'Send'}
            </button>
          </div>
        </div>
      )}

      {/* 1-on-1 Direct Messaging Modal with Real-Time Messages, Recall & Deletion */}
      {activeChatFriend && user && (
        <DirectChatModal
          currentUser={user}
          friend={activeChatFriend}
          liveRoomTitle={(() => {
            const entry = Object.entries(liveRoomUsers).find(
              ([, uids]) => Array.isArray(uids) && uids.includes(activeChatFriend.uid),
            );
            return entry
              ? rooms.find((r) => r.roomId === entry[0] && r.status === 'active')?.title || null
              : null;
          })()}
          onClose={() => setActiveChatFriend(null)}
          onOpenProfile={onOpenUserProfile}
          onToast={onToast}
        />
      )}
    </div>
  );
}
