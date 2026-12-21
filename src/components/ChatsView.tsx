import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Heart,
  MessageSquare,
  Plus,
  QrCode,
  ScanLine,
  Search,
  Sparkles,
  Users,
  UserPlus,
  VolumeX,
  X,
} from 'lucide-react';
import { COVER_IMAGES, format10DigitId } from '../lib/catalog';
import {
  fetchFriendConnections,
  findProfilesByQuery,
  getRelationshipWithUser,
  removeFriendConnection,
  respondToFriendRequest,
  sendFriendRequest,
  type FriendRequestRecord,
} from '../lib/friendsService';
import { isWelcomeRedPacketClaimed } from '../lib/firestoreService';
import { playWinFanfare } from '../lib/sound';
import type { SocialStoreData } from '../lib/socialStore';
import type { GiftRecord, PublicProfile, SharedRedPacket, UserAccount, VoiceRoom } from '../types';
import { FamilyTagBadge } from './FamilyTagBadge';
import { LioCoinIcon } from './LioCoinIcon';

interface ChatsViewProps {
  user: UserAccount | null;
  rooms: VoiceRoom[];
  giftsSent: GiftRecord[];
  leaderboard?: PublicProfile[];
  social?: SocialStoreData;
  sharedRedPackets?: SharedRedPacket[];
  onCreateRedPacket?: (params: {
    scope: 'room' | 'global' | 'family';
    targetId: string;
    totalCoins: number;
    totalShares: number;
    message: string;
  }) => Promise<{ success: boolean; error?: string }>;
  onClaimRedPacket?: (packetId: string) => Promise<{ success: boolean; coinsClaimed?: number; error?: string }>;
  onSignIn: () => void;
  onSelectRoom: (room: VoiceRoom) => void;
  onOpenRooms: () => void;
  onOpenCreateRoom: () => void;
  onOpenFamily?: () => void;
  onOpenFamilyChat?: () => void;
  onOpenTeam?: () => void;
  onOpenPartner?: () => void;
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
  social,
  sharedRedPackets = [],
  onCreateRedPacket,
  onClaimRedPacket,
  onSignIn,
  onSelectRoom,
  onOpenRooms,
  onOpenCreateRoom,
  onOpenFamily,
  onOpenFamilyChat,
  onOpenTeam,
  onOpenPartner,
  onToast,
  onClaimWelcomeRedPacket,
}: ChatsViewProps) {
  const [subView, setSubView] = useState<ChatsSubView>('inbox');
  const [globalRpOpen, setGlobalRpOpen] = useState(false);
  const [globalRpCoins, setGlobalRpCoins] = useState(1000);
  const [globalRpShares, setGlobalRpShares] = useState(5);
  const [globalRpMsg, setGlobalRpMsg] = useState('Lio Play community luck!');
  const [globalRpBusy, setGlobalRpBusy] = useState(false);
  const [claimingRpId, setClaimingRpId] = useState<string | null>(null);
  const globalPackets = useMemo(
    () => sharedRedPackets.filter((rp) => rp.remainingShares > 0),
    [sharedRedPackets],
  );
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

  // Lio Bhai Official Welcome Chat & 50K Red Packet
  const [lioBhaiChatOpen, setLioBhaiChatOpen] = useState(false);
  const [claimedRedPacket, setClaimedRedPacket] = useState(false);
  const [claimingRedPacket, setClaimingRedPacket] = useState(false);
  const [lioBhaiReplyInput, setLioBhaiReplyInput] = useState('');
  const [repliedMessages, setRepliedMessages] = useState<string[]>([]);

  useEffect(() => {
    if (!user) {
      setClaimedRedPacket(false);
      return;
    }
    let active = true;
    isWelcomeRedPacketClaimed(user.uid).then((claimed) => {
      if (active) setClaimedRedPacket(claimed);
    });
    return () => {
      active = false;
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

  const searchResults = useMemo(() => {
    if (!idSearch.trim()) return [];
    return findProfilesByQuery(idSearch, leaderboard, user?.uid).slice(0, 20);
  }, [idSearch, leaderboard, user?.uid]);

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
                      <div className="flex items-center gap-3 min-w-0">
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
                      </div>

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
                      <div className="flex items-center gap-3 min-w-0">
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
                      </div>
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
                      <div className="flex items-center gap-3 min-w-0">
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
                      </div>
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
                            <button
                              key={f.requestId}
                              type="button"
                              onClick={() => {
                                if (editMode) {
                                  toggleSelect(f.requestId);
                                } else {
                                  onToast?.(`${f.displayName} · ID: ${f.shortId}`);
                                }
                              }}
                              className="w-full py-2.5 px-1 flex items-center gap-3 text-left cursor-pointer hover:bg-[#FAFBFD]"
                            >
                              {editMode && (
                                <span
                                  className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                                    checked
                                      ? 'bg-[#EF4444] border-[#EF4444] text-white'
                                      : 'border-[#D1D5DB]'
                                  }`}
                                >
                                  {checked && <Check className="w-3 h-3" strokeWidth={3} />}
                                </span>
                              )}
                              <img
                                src={f.photoURL || LION_LOGO}
                                alt={f.displayName}
                                referrerPolicy="no-referrer"
                                className="w-11 h-11 rounded-full object-cover shrink-0"
                              />
                              <div className="min-w-0">
                                <p className="text-[15px] font-medium text-[#1E1E2E] truncate">
                                  {f.displayName}
                                </p>
                                <p className="text-[11px] text-[#9CA3AF] tabular-nums">
                                  ID: {f.shortId}
                                </p>
                              </div>
                            </button>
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
                        <FamilyTagBadge tag={social.family.tag || 'FAM'} size="xs" glow />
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
                rooms.map((room) => (
                  <button
                    key={room.roomId}
                    type="button"
                    onClick={() => onSelectRoom(room)}
                    className="w-full py-2.5 px-2 rounded-xl hover:bg-[#FAFBFD] flex items-center gap-3 text-left cursor-pointer"
                  >
                    <img
                      src={COVER_IMAGES[room.coverKey]}
                      alt={room.title}
                      referrerPolicy="no-referrer"
                      className="w-11 h-11 rounded-full object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#1E1E2E] truncate">{room.title}</p>
                      <p className="text-[11px] text-[#9CA3AF] truncate">Host: {room.hostName}</p>
                    </div>
                  </button>
                ))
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
          <p className="text-xs text-[#A9A4B2]">Friends, requests, room threads &amp; gifts</p>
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

      {/* Quick Social Shortcuts Row (Matches Screenshot 3) */}
      <div className="grid grid-cols-4 gap-3 text-center">
        {[
          {
            label: 'New Friends',
            icon: UserPlus,
            cls: 'from-[#34D399] to-[#0D9488]',
            badge: incomingRequests.length,
            onClick: () => (user ? setSubView('newFriends') : onSignIn()),
          },
          {
            label: 'Family',
            icon: Users,
            cls: 'from-[#F59E0B] to-[#D97706]',
            badge: 0,
            onClick: () =>
              social?.family.joined && onOpenFamilyChat
                ? onOpenFamilyChat()
                : onOpenFamily?.(),
          },
          {
            label: 'Team',
            icon: Sparkles,
            cls: 'from-[#38BDF8] to-[#2563EB]',
            badge: 0,
            onClick: () => onOpenTeam?.(),
          },
          {
            label: 'Partner',
            icon: Heart,
            cls: 'from-[#FB7185] to-[#E11D48]',
            badge: 0,
            onClick: () => onOpenPartner?.(),
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.label}
              type="button"
              onClick={item.onClick}
              className="flex flex-col items-center gap-1.5 cursor-pointer"
            >
              <span
                className={`relative w-12 h-12 rounded-full bg-gradient-to-br ${item.cls} flex items-center justify-center text-white shadow-md`}
              >
                <Icon className="w-5 h-5" />
                {item.badge > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#EF4444] text-white text-[10px] font-bold flex items-center justify-center">
                    {item.badge}
                  </span>
                )}
              </span>
              <span className="text-[11px] font-medium text-[#D5D0DD] truncate max-w-full">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* Live Multiplayer Shared Red Packets Strip */}
      <div className="rounded-3xl bg-gradient-to-r from-[#7F1D1D]/90 via-[#991B1B]/88 to-[#450A0A]/92 border border-[#FDE047]/45 p-3.5 space-y-2.5 shadow-lg">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-lg">🧧</span>
            <div>
              <p className="text-xs font-black text-[#FEF08A]">Live Red Packets</p>
              <p className="text-[10px] text-[#FECACA]">
                {globalPackets.length > 0
                  ? `${globalPackets.length} active across Lio Play`
                  : 'Drop a shared red packet for everyone!'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => (user ? setGlobalRpOpen(true) : onSignIn())}
            className="px-3 py-1.5 rounded-full bg-[#FDE047] hover:bg-[#FEF08A] text-[#7F1D1D] text-[10px] font-black uppercase tracking-wider cursor-pointer shadow"
          >
            + Send
          </button>
        </div>

        {globalPackets.length > 0 && (
          <div className="flex gap-2 overflow-x-auto pb-0.5">
            {globalPackets.slice(0, 6).map((rp) => {
              const claimed = Boolean(user && rp.claimedByUids.includes(user.uid));
              return (
                <div
                  key={rp.packetId}
                  className="shrink-0 w-[210px] rounded-2xl bg-black/30 border border-[#FDE047]/35 px-3 py-2 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-[11px] font-extrabold text-[#FEF9C3] truncate">
                      {rp.senderName} ({rp.remainingShares}/{rp.totalShares})
                    </p>
                    <p className="text-[10px] text-[#FECACA] truncate">{rp.message}</p>
                  </div>
                  <button
                    type="button"
                    disabled={claimed || claimingRpId === rp.packetId}
                    onClick={async () => {
                      if (!user) return onSignIn();
                      if (!onClaimRedPacket) return;
                      setClaimingRpId(rp.packetId);
                      try {
                        const res = await onClaimRedPacket(rp.packetId);
                        if (res.success) {
                          playWinFanfare();
                          onToast?.(`🧧 Claimed +${(res.coinsClaimed || 0).toLocaleString()} Lio Coins!`);
                        } else {
                          onToast?.(res.error || 'Could not claim red packet.');
                        }
                      } finally {
                        setClaimingRpId(null);
                      }
                    }}
                    className={`px-2.5 py-1 rounded-full text-[10px] font-black shrink-0 cursor-pointer ${
                      claimed
                        ? 'bg-white/15 text-white/60 cursor-default'
                        : 'bg-[#FDE047] text-[#7F1D1D]'
                    }`}
                  >
                    {claimed ? 'Got it' : claimingRpId === rp.packetId ? '...' : 'Claim'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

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
              50K Red Packet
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
                  <FamilyTagBadge tag={fam.tag || 'FAM'} size="xs" glow />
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

      {/* Direct Friends Conversations */}
      <section className="rounded-3xl bg-[#24191F] border border-white/8 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-white/8 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#F7F5F0] flex items-center gap-2">
            <Users className="w-4 h-4 text-[#2EC4B6]" />
            Friends Chat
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
        ) : acceptedFriends.length === 0 ? (
          <div className="p-8 text-center space-y-3">
            <p className="text-xs text-[#A9A4B2]">
              No friends added yet. Search by 10-digit User ID to add friends.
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
            {acceptedFriends.map((f) => (
              <button
                key={f.requestId}
                type="button"
                onClick={() => onToast?.(`${f.displayName} · ID: ${f.shortId}`)}
                className="w-full px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-white/5 transition-colors text-left cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={f.photoURL || LION_LOGO}
                    alt={f.displayName}
                    referrerPolicy="no-referrer"
                    className="w-11 h-11 rounded-full object-cover shrink-0 ring-1 ring-white/15"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#F7F5F0] truncate">
                      {f.displayName}
                    </p>
                    <p className="text-[11px] text-[#A9A4B2] tabular-nums">
                      ID: {f.shortId}
                    </p>
                  </div>
                </div>
                <span className="text-xs font-semibold text-[#2EC4B6] shrink-0">Chat</span>
              </button>
            ))}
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
                    <div className="flex items-center justify-center gap-2 mt-1">
                      <LioCoinIcon size="lg" />
                      <span className="text-2xl sm:text-3xl font-black text-white tracking-wide">
                        50,000
                      </span>
                      <span className="text-xs font-extrabold text-[#FDE68A]">Coins</span>
                    </div>
                    <p className="text-[11px] text-white/85 max-w-xs leading-normal">
                      Lio Bhai ki taraf se sabhi naye users ke liye 50,000 Lio Coin ka special welcome red packet!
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
                              onToast?.('🎉 50,000 Lio Coin added to your wallet!');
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
                      <span>{claimingRedPacket ? 'Opening Red Packet...' : 'Open Red Packet (+50K Coins)'}</span>
                    </button>
                  ) : (
                    <div className="py-2.5 px-4 rounded-xl bg-black/35 border border-white/20 text-center">
                      <p className="text-xs font-black text-[#86EFAC] flex items-center justify-center gap-1.5">
                        <Check className="w-4 h-4" />
                        <span>50,000 Lio Coin Claimed &amp; Credited to Wallet!</span>
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* User replies if any */}
            {repliedMessages.map((msg, i) => (
              <div key={i} className="flex justify-end">
                <div className="bg-[#2EC4B6] text-[#0C1917] font-semibold text-sm rounded-2xl rounded-tr-xs px-4 py-2.5 max-w-[80%] shadow">
                  {msg}
                </div>
              </div>
            ))}
          </div>

          {/* Simple Bottom Reply Input */}
          <div className="p-3 bg-[#1F1420] border-t border-white/10 flex items-center gap-2 shrink-0">
            <input
              type="text"
              value={lioBhaiReplyInput}
              onChange={(e) => setLioBhaiReplyInput(e.target.value)}
              placeholder="Reply to Lio Bhai..."
              className="flex-1 h-10 px-4 rounded-full bg-white/10 text-sm text-[#F7F5F0] placeholder:text-[#A9A4B2] focus:outline-none focus:ring-1 focus:ring-[#F5B731]"
              onKeyDown={(e) => {
                if (e.key === 'Enter' && lioBhaiReplyInput.trim()) {
                  setRepliedMessages((prev) => [...prev, lioBhaiReplyInput.trim()]);
                  setLioBhaiReplyInput('');
                  onToast?.('Message sent to Lio Bhai!');
                }
              }}
            />
            <button
              type="button"
              onClick={() => {
                if (lioBhaiReplyInput.trim()) {
                  setRepliedMessages((prev) => [...prev, lioBhaiReplyInput.trim()]);
                  setLioBhaiReplyInput('');
                  onToast?.('Message sent to Lio Bhai!');
                }
              }}
              className="h-10 px-4 rounded-full bg-[#F5B731] text-[#140E07] text-xs font-extrabold cursor-pointer hover:brightness-110"
            >
              Send
            </button>
          </div>
        </div>
      )}
      {globalRpOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setGlobalRpOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-gradient-to-b from-[#991B1B] via-[#7F1D1D] to-[#450A0A] border border-[#FDE047]/60 p-5 shadow-2xl text-white space-y-3"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-2xl">🧧</span>
                <div>
                  <h3 className="text-base font-black text-[#FEF08A]">Global Red Packet</h3>
                  <p className="text-[11px] text-[#FECACA]">Any Lio Play member can claim a share</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setGlobalRpOpen(false)}
                className="w-8 h-8 rounded-full bg-black/30 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {[500, 1000, 5000, 10000].map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setGlobalRpCoins(amt)}
                  className={`py-2 rounded-xl text-xs font-black cursor-pointer border ${
                    globalRpCoins === amt
                      ? 'bg-[#FDE047] text-[#7F1D1D] border-[#FEF08A]'
                      : 'bg-black/25 text-white border-white/15'
                  }`}
                >
                  {amt >= 1000 ? `${amt / 1000}K` : amt}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {[3, 5, 10].map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => setGlobalRpShares(cnt)}
                  className={`py-2 rounded-xl text-xs font-black cursor-pointer border ${
                    globalRpShares === cnt
                      ? 'bg-[#FDE047] text-[#7F1D1D] border-[#FEF08A]'
                      : 'bg-black/25 text-white border-white/15'
                  }`}
                >
                  {cnt} Shares
                </button>
              ))}
            </div>
            <input
              value={globalRpMsg}
              onChange={(e) => setGlobalRpMsg(e.target.value)}
              maxLength={60}
              className="w-full rounded-xl bg-black/30 border border-white/20 px-3 py-2 text-xs text-white placeholder-white/50 focus:outline-none"
              placeholder="Write a lucky message..."
            />
            <button
              type="button"
              disabled={globalRpBusy || !user || user.coins < globalRpCoins || !onCreateRedPacket}
              onClick={async () => {
                if (!onCreateRedPacket) return;
                setGlobalRpBusy(true);
                try {
                  const res = await onCreateRedPacket({
                    scope: 'global',
                    targetId: 'global',
                    totalCoins: globalRpCoins,
                    totalShares: globalRpShares,
                    message: globalRpMsg.trim() || 'Good luck everyone!',
                  });
                  if (res.success) {
                    setGlobalRpOpen(false);
                    onToast?.(`🧧 Dropped ${globalRpCoins.toLocaleString()} Coin Global Red Packet!`);
                  } else {
                    onToast?.(res.error || 'Could not send red packet.');
                  }
                } finally {
                  setGlobalRpBusy(false);
                }
              }}
              className="w-full py-2.5 rounded-2xl bg-gradient-to-r from-[#FDE047] to-[#F59E0B] text-[#7F1D1D] font-black text-sm shadow-lg cursor-pointer disabled:opacity-50"
            >
              {user && user.coins < globalRpCoins
                ? 'Not enough Lio Coins'
                : globalRpBusy
                  ? 'Sending...'
                  : `Send ${globalRpCoins.toLocaleString()} Coins`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
