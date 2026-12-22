import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Copy,
  Gift,
  LogOut,
  MessageCircle,
  MessageSquare,
  ShieldAlert,
  User,
  UserCheck,
  UserMinus,
  UserPlus,
  X,
} from 'lucide-react';
import { COVER_IMAGES, format10DigitId, getCharmTierInfo } from '../lib/catalog';
import { getCountryFlag } from '../lib/countries';
import { fetchPublicProfileByUid } from '../lib/firestoreService';
import {
  fetchFriendConnections,
  getRelationshipWithUser,
  sendFriendRequest,
  type FriendRequestRecord,
} from '../lib/friendsService';
import type { PublicProfile, UserAccount, VoiceRoom } from '../types';
import { CharmLevelPill } from './CharmBadge';
import { FamilyTagBadge } from './FamilyTagBadge';
import { VipBadge } from './VipBadge';

export interface RoomMemberTarget {
  uid: string;
  displayName: string;
  photoURL?: string;
}

interface RoomMemberProfileModalProps {
  target: RoomMemberTarget;
  currentUser: UserAccount;
  room?: VoiceRoom;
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

const LION_LOGO = '/assets/aistudio/75249b58a19241f60e4f5ec4ad3b80c4_895d5d41.jpg';

export function RoomMemberProfileModal({
  target,
  currentUser,
  room,
  publicProfile,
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
  const [copied, setCopied] = useState(false);
  const [connections, setConnections] = useState<FriendRequestRecord[]>([]);
  const [adding, setAdding] = useState(false);
  const [fetchedProfile, setFetchedProfile] = useState<PublicProfile | null>(null);

  useEffect(() => {
    setFullView(Boolean(initialFullView));
  }, [initialFullView, target.uid]);

  useEffect(() => {
    let alive = true;
    setFetchedProfile(null);
    if (!publicProfile || !publicProfile.bio) {
      fetchPublicProfileByUid(target.uid).then((prof) => {
        if (alive && prof) setFetchedProfile(prof);
      });
    }
    return () => {
      alive = false;
    };
  }, [target.uid, publicProfile]);

  const resolvedProfile = publicProfile || fetchedProfile || undefined;
  const isMe = target.uid === currentUser.uid;
  const shortId = format10DigitId(target.uid);
  const avatar = resolvedProfile?.photoURL || target.photoURL || LION_LOGO;
  const name = resolvedProfile?.displayName || target.displayName || 'Member';
  const charmPoints = resolvedProfile?.charmPoints || (isMe ? currentUser.charmPoints : 0);
  const tier = getCharmTierInfo(charmPoints);
  const rel = getRelationshipWithUser(connections, currentUser.uid, target.uid);
  const activeLiveRoom = liveRoom ?? room ?? null;

  const handleOpenMainProfile = () => {
    if (isMe && onOpenOwnMainProfile) {
      onClose();
      onOpenOwnMainProfile();
      return;
    }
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

  // ============ FULL MAIN MEMBER PROFILE ============
  if (fullView) {
    return (
      <div
        className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
        onClick={onClose}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full sm:max-w-[420px] h-[94dvh] sm:h-[85vh] sm:rounded-[30px] overflow-hidden bg-white text-[#1E1E2E] flex flex-col shadow-2xl relative"
        >
          <div className="flex-1 overflow-y-auto pb-24">
            {/* Full Photo Cover */}
            <div className="relative h-64 bg-[#1F2937]">
              <img
                src={avatar}
                alt={name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-center"
              />
              <div
                className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-black/35"
                aria-hidden="true"
              />
              <div className="absolute top-0 inset-x-0 px-3.5 pt-4 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => (initialFullView ? onClose() : setFullView(false))}
                  aria-label="Back"
                  className="w-9 h-9 rounded-full bg-black/35 backdrop-blur-sm flex items-center justify-center text-white cursor-pointer"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close"
                  className="w-9 h-9 rounded-full bg-black/35 backdrop-blur-sm flex items-center justify-center text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* White Rounded Sheet */}
            <div className="relative -mt-6 rounded-t-[26px] bg-white px-5 pt-5 pb-6 space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-2">
                  <h2 className="text-[22px] font-extrabold text-[#1E1E2E] truncate">
                    {name}
                  </h2>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="inline-flex items-center h-[22px] px-2 rounded-md bg-gradient-to-r from-[#A855F7] to-[#EC4899] text-white text-[11px] font-extrabold tabular-nums">
                      Lv.{Math.max(1, tier.current.level)}
                    </span>
                    <CharmLevelPill charmPoints={charmPoints} size="xs" />
                    {resolvedProfile?.vipActive && (resolvedProfile?.vipLevel || 0) >= 1 && (
                      <VipBadge level={resolvedProfile.vipLevel!} size="sm" />
                    )}
                    {resolvedProfile?.familyTag && (
                      <FamilyTagBadge tag={resolvedProfile.familyTag} size="xs" glow={false} />
                    )}
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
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
                    {isOwner && (
                      <span className="px-2 py-[1px] rounded bg-[#F5B731]/20 border border-[#F5B731]/80 text-[10px] font-extrabold text-[#B45309]">
                        Owner
                      </span>
                    )}
                    {activeLiveRoom && (
                      <button
                        type="button"
                        onClick={() => {
                          if (onEnterRoom) {
                            onEnterRoom(activeLiveRoom);
                          } else {
                            onClose();
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#DCFCE7] border border-[#4ADE80] text-[#15803D] text-[10.5px] font-extrabold cursor-pointer"
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-[#16A34A] animate-pulse" />
                        <span>In the Room</span>
                      </button>
                    )}
                  </div>
                </div>

                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6B7280] shrink-0 pt-2">
                  <span className="text-base leading-none">{getCountryFlag('India')}</span>
                  <span>Global</span>
                </span>
              </div>

              <div className="border-t border-[#F1F2F6] pt-4 space-y-2">
                <h3 className="text-[15px] font-bold text-[#1E1E2E]">About me</h3>
                <p className="text-[13.5px] leading-relaxed text-[#4B5563]">
                  {resolvedProfile?.bio || 'Active member in Lio Play voice rooms.'}
                </p>
              </div>

              <div className="rounded-2xl bg-[#FAFBFD] border border-[#EEF0F4] p-4 grid grid-cols-3 gap-2 text-center">
                <div>
                  <p className="text-base font-extrabold text-[#1E1E2E] tabular-nums">
                    {charmPoints.toLocaleString()}
                  </p>
                  <p className="text-[11px] text-[#8B8FA3]">Charm</p>
                </div>
                <div className="border-x border-[#EEF0F4]">
                  <p className="text-base font-extrabold text-[#EA580C] tabular-nums">
                    Lv.{tier.current.level}
                  </p>
                  <p className="text-[11px] text-[#8B8FA3]">Tier</p>
                </div>
                <div>
                  <p className="text-base font-extrabold text-[#E14974] tabular-nums">
                    {resolvedProfile?.giftsSentCount || (isMe ? currentUser.giftsSentCount : 0)}
                  </p>
                  <p className="text-[11px] text-[#8B8FA3]">Gifts</p>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Action Bar */}
          <div className="absolute bottom-0 inset-x-0 px-4 py-3 bg-white/95 backdrop-blur-md border-t border-[#F1F2F6] flex items-center gap-3">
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
                Not in a Room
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
        </div>
      </div>
    );
  }

  // ============ COMPACT MEMBER MINI-CARD ============
  return (
    <div
      className="fixed inset-0 z-[70] bg-black/65 backdrop-blur-xs flex items-end sm:items-center justify-center p-4 pb-8"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[360px] rounded-[28px] bg-white text-[#1E1E2E] px-5 pt-14 pb-6 shadow-2xl relative"
      >
        {/* Overlapping Avatar (Tap to Open Full Main Profile) */}
        <button
          type="button"
          onClick={handleOpenMainProfile}
          aria-label={`Open ${name}'s main profile`}
          className="absolute -top-11 left-1/2 -translate-x-1/2 w-[88px] h-[88px] rounded-full p-1 bg-gradient-to-br from-[#FDE68A] via-[#F59E0B] to-[#FBBF24] shadow-xl cursor-pointer hover:scale-105 transition-transform"
        >
          <img
            src={avatar || COVER_IMAGES.lounge}
            alt={name}
            referrerPolicy="no-referrer"
            className="w-full h-full rounded-full object-cover ring-2 ring-white"
          />
        </button>

        {/* Report top-right */}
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

        {/* Name + ID + Owner + Live Status + Badges */}
        <div className="text-center space-y-2">
          <button
            type="button"
            onClick={handleOpenMainProfile}
            className="text-[20px] font-extrabold text-[#1E1E2E] hover:text-[#6366F1] transition-colors cursor-pointer max-w-full truncate block mx-auto"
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
            {isOwner && (
              <span className="px-1.5 py-[1px] rounded bg-[#F5B731]/20 border border-[#F5B731]/80 text-[10px] font-extrabold text-[#B45309]">
                Owner
              </span>
            )}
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
            {resolvedProfile?.vipActive && (resolvedProfile?.vipLevel || 0) >= 1 && (
              <VipBadge level={resolvedProfile.vipLevel!} size="sm" />
            )}
            <span className="inline-flex items-center h-[22px] px-2 rounded-md bg-gradient-to-r from-[#A855F7] to-[#EC4899] text-white text-[10px] font-extrabold tabular-nums">
              Lv.{Math.max(1, tier.current.level)}
            </span>
            {resolvedProfile?.familyTag && (
              <FamilyTagBadge tag={resolvedProfile.familyTag} size="xs" glow={false} />
            )}
          </div>
        </div>

        {/* 3 Circular Action Buttons: Main Profile | Gift | Add */}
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

        {/* Own Seat Exit OR Room Moderation Actions */}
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
