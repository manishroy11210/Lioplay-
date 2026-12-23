import React, { useState } from 'react';
import { ChevronRight, Gift, HelpCircle, Home, MessageCircle, Mic, Sparkles, Star, X } from 'lucide-react';
import type { RoomMember } from '../types';

interface MemberShieldBadgeProps {
  level?: number;
  showLevel?: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

export function MemberShieldBadge({
  level = 1,
  showLevel = false,
  size = 'sm',
  className = '',
}: MemberShieldBadgeProps) {
  const safeLevel = Math.max(1, Math.min(20, Math.floor(level || 1)));
  const uid = React.useId().replace(/:/g, '');
  const dims =
    size === 'xs'
      ? 'w-4 h-4'
      : size === 'sm'
        ? 'w-6 h-6'
        : size === 'md'
          ? 'w-8 h-8'
          : 'w-16 h-16';
  const fontSize =
    size === 'xs'
      ? 10
      : size === 'sm'
        ? 11
        : size === 'md'
          ? 12
          : 15;

  return (
    <svg
      viewBox="0 0 48 48"
      className={`${dims} shrink-0 drop-shadow-[0_2px_6px_rgba(16,185,129,0.45)] ${className}`}
      aria-label={showLevel ? `Member Level ${safeLevel}` : 'Room Member Badge'}
    >
      <defs>
        <linearGradient id={`emeraldRim_${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#6EE7B7" />
          <stop offset="48%" stopColor="#10B981" />
          <stop offset="100%" stopColor="#047857" />
        </linearGradient>
        <linearGradient id={`emeraldTopLeft_${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#D1FAE5" />
          <stop offset="100%" stopColor="#34D399" />
        </linearGradient>
        <linearGradient id={`emeraldTopRight_${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#34D399" />
          <stop offset="100%" stopColor="#059669" />
        </linearGradient>
        <linearGradient id={`emeraldBot_${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#10B981" />
          <stop offset="100%" stopColor="#065F46" />
        </linearGradient>
        <linearGradient id={`emeraldGem_${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#6EE7B7" />
          <stop offset="55%" stopColor="#10B981" />
          <stop offset="100%" stopColor="#047857" />
        </linearGradient>
      </defs>

      {/* Outer faceted shield body */}
      <path
        d="M24 3L6.5 9.6V23.2C6.5 33.9 14.1 42.3 24 45.4C33.9 42.3 41.5 33.9 41.5 23.2V9.6L24 3Z"
        fill={`url(#emeraldRim_${uid})`}
        stroke="#047857"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      {/* Left-top glossy facet */}
      <path
        d="M24 6.2L9.5 11.7V23C9.5 24.4 9.7 25.8 10 27.1L24 23V6.2Z"
        fill={`url(#emeraldTopLeft_${uid})`}
        opacity="0.92"
      />
      {/* Right-top facet */}
      <path
        d="M24 6.2L38.5 11.7V23C38.5 24.4 38.3 25.8 38 27.1L24 23V6.2Z"
        fill={`url(#emeraldTopRight_${uid})`}
        opacity="0.95"
      />
      {/* Bottom bevel facet */}
      <path
        d="M10 27.1C12.2 34.4 17.5 39.8 24 42.2C30.5 39.8 35.8 34.4 38 27.1L24 23L10 27.1Z"
        fill={`url(#emeraldBot_${uid})`}
        opacity="0.95"
      />
      {/* Inner faceted shield diamond/crest */}
      <path
        d="M24 11.5L13.8 15.8V23.5C13.8 29.8 18.2 35.2 24 37.3C29.8 35.2 34.2 29.8 34.2 23.5V15.8L24 11.5Z"
        fill={`url(#emeraldGem_${uid})`}
        stroke="#A7F3D0"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      {showLevel ? (
        <text
          x="24"
          y="28.5"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize={fontSize}
          fontWeight="900"
          fontFamily="system-ui, -apple-system, sans-serif"
          style={{ textShadow: '0 1px 2px rgba(6,78,59,0.85)' }}
        >
          {safeLevel}
        </text>
      ) : (
        <path
          d="M24 16.2L18 22.8L24 30.8L30 22.8L24 16.2Z"
          fill="#ECFDF5"
          opacity="0.9"
        />
      )}
    </svg>
  );
}

interface MemberGroupModalProps {
  open: boolean;
  onClose: () => void;
  roomTitle: string;
  roomCoverUrl: string;
  memberCount: number;
  isJoinedMember: boolean;
  isHost: boolean;
  joiningMembership: boolean;
  userDisplayName: string;
  userAvatarUrl?: string;
  myMemberRecord?: RoomMember | null;
  myRank?: number | null;
  onJoin: () => Promise<void>;
  onLeave: () => Promise<void>;
  onOpenMembersList: () => void;
  onGoWatch: () => void;
  onGoChat: () => void;
  onGoGift: () => void;
}

const PRIVILEGES = [
  {
    id: 'icon',
    label: 'Member Icon',
    bg: 'bg-[#FEF3C7]',
    icon: <Star className="w-4 h-4 text-[#F59E0B] fill-[#F59E0B]" />,
  },
  {
    id: 'gifts',
    label: 'Exclusive Gifts',
    bg: 'bg-[#FCE7F3]',
    icon: <Gift className="w-4 h-4 text-[#EC4899]" />,
  },
  {
    id: 'wave',
    label: 'Mic Acoustic Wave',
    bg: 'bg-[#E0F2FE]',
    icon: <Mic className="w-4 h-4 text-[#0EA5E9]" />,
  },
  {
    id: 'entrance',
    label: 'Notification of entrance',
    bg: 'bg-[#EDE9FE]',
    icon: <Sparkles className="w-4 h-4 text-[#8B5CF6]" />,
  },
];

export function MemberGroupModal({
  open,
  onClose,
  roomTitle,
  roomCoverUrl,
  memberCount,
  isJoinedMember,
  isHost,
  joiningMembership,
  userDisplayName,
  userAvatarUrl,
  myMemberRecord,
  myRank,
  onJoin,
  onLeave,
  onOpenMembersList,
  onGoWatch,
  onGoChat,
  onGoGift,
}: MemberGroupModalProps) {
  const [activeTab, setActiveTab] = useState<'tasks' | 'privilege'>('tasks');
  const [showHelp, setShowHelp] = useState(false);

  if (!open) return null;

  const totalPoints = Math.max(0, Number(myMemberRecord?.memberPoints || 0));
  const memberLevel = Math.max(1, Math.min(20, Number(myMemberRecord?.memberLevel || 1 + Math.floor(totalPoints / 500))));
  const pointsInLevel = totalPoints % 500;
  const pointsNeeded = 500;
  const pointsRemaining = pointsNeeded - pointsInLevel;
  const progressPct = Math.min(100, Math.round((pointsInLevel / pointsNeeded) * 100));

  const watchPts = Math.min(120, Math.max(0, Number(myMemberRecord?.watchPoints || 0)));
  const chatPts = Math.min(60, Math.max(0, Number(myMemberRecord?.chatPoints || 0)));
  const giftPts = Math.min(500, Math.max(0, Number(myMemberRecord?.giftPoints || 0)));

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-end justify-center"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-lg bg-white text-[#18181B] rounded-t-3xl px-5 pt-4 pb-6 shadow-2xl"
      >
        {/* Top Handle Pill */}
        <div className="mx-auto w-9 h-1 rounded-full bg-[#E4E4E7] mb-3" />

        {/* Header Row */}
        {!isJoinedMember ? (
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="-mt-12 w-18 h-18 rounded-2xl overflow-hidden bg-[#1A1224] ring-4 ring-white shadow-lg shrink-0">
                <img
                  src={roomCoverUrl}
                  alt={roomTitle}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0">
                <h3 className="text-[17px] font-bold text-[#18181B] leading-snug truncate">
                  {roomTitle}&rsquo;s Member Group
                </h3>
                <button
                  type="button"
                  onClick={onOpenMembersList}
                  className="mt-0.5 inline-flex items-center gap-0.5 text-[12px] text-[#71717A] hover:text-[#18181B] cursor-pointer"
                >
                  <span>Members: {memberCount}</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowHelp((p) => !p)}
              aria-label="Member Group Help"
              className="w-7 h-7 rounded-full border border-[#D4D4D8] text-[#71717A] flex items-center justify-center shrink-0 cursor-pointer hover:bg-[#F4F4F5]"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="text-[18px] font-bold text-[#18181B] leading-snug truncate">
                {roomTitle}&rsquo;s Member Group
              </h3>
              <button
                type="button"
                onClick={onOpenMembersList}
                className="mt-0.5 inline-flex items-center gap-0.5 text-[12px] text-[#71717A] hover:text-[#18181B] cursor-pointer"
              >
                <span>Members: {memberCount}</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setShowHelp((p) => !p)}
                aria-label="Member Group Help"
                className="w-7 h-7 rounded-full border border-[#D4D4D8] text-[#71717A] flex items-center justify-center cursor-pointer hover:bg-[#F4F4F5]"
              >
                <HelpCircle className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close Member Group"
                className="w-7 h-7 rounded-full bg-[#F4F4F5] text-[#52525B] flex items-center justify-center cursor-pointer hover:bg-[#E4E4E7]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {showHelp && (
          <div className="mt-3 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] px-3 py-2 text-[11px] text-[#065F46]">
            Join the room&rsquo;s Member Group to unlock your Emerald Membership Shield, get entrance alerts, complete daily tasks for Member Points, and qualify for Room Admin!
          </div>
        )}

        {/* BEFORE JOINING (Exact Screenshot 1) */}
        {!isJoinedMember ? (
          <div className="mt-6 space-y-6">
            <div>
              <h4 className="text-[15px] font-bold text-[#18181B] mb-3.5">Privileges</h4>
              <div className="grid grid-cols-2 gap-x-3 gap-y-4">
                {PRIVILEGES.map((priv) => (
                  <div key={priv.id} className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-full ${priv.bg} flex items-center justify-center shrink-0 shadow-xs`}
                    >
                      {priv.icon}
                    </div>
                    <span className="text-[12.5px] font-medium text-[#52525B] leading-tight">
                      {priv.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <button
              type="button"
              disabled={joiningMembership}
              onClick={() => void onJoin()}
              className="w-full h-12 rounded-full bg-gradient-to-r from-[#4BE0BE] via-[#34CFAF] to-[#24BA9C] text-white font-bold text-[15px] shadow-[0_6px_20px_rgba(52,207,175,0.4)] hover:brightness-105 active:scale-[0.99] transition-all cursor-pointer disabled:opacity-60"
            >
              {joiningMembership ? 'Joining...' : 'Join'}
            </button>
          </div>
        ) : (
          /* AFTER JOINING (Exact Screenshot 3) */
          <div className="mt-4 space-y-4">
            {/* Mint-Green Member Card + Big 3D Emerald Shield */}
            <div className="relative rounded-2xl bg-gradient-to-br from-[#B5ECC8] via-[#C9F3D6] to-[#E0FAEA] px-4 pt-3.5 pb-3 shadow-xs">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-full overflow-hidden bg-[#1E293B] border-2 border-white shadow-xs shrink-0 flex items-center justify-center text-white font-bold text-sm">
                    {userAvatarUrl ? (
                      <img
                        src={userAvatarUrl}
                        alt={userDisplayName}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      userDisplayName.charAt(0).toUpperCase()
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-[14px] font-bold text-[#18181B] truncate">
                      {userDisplayName}
                    </p>
                    <button
                      type="button"
                      onClick={onOpenMembersList}
                      className="mt-1 inline-flex items-center gap-0.5 px-2.5 py-0.5 rounded-full bg-white/85 text-[#D97706] text-[11px] font-bold shadow-xs cursor-pointer hover:bg-white"
                    >
                      <span>No.{myRank && myRank > 0 ? myRank : '-'}</span>
                      <ChevronRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>

                {/* Big Faceted Emerald Shield Badge */}
                <div className="-mt-7 -mr-1 shrink-0">
                  <MemberShieldBadge level={memberLevel} showLevel size="lg" />
                </div>
              </div>

              <div className="mt-3 space-y-1.5">
                <p className="text-[12px] font-extrabold text-[#16A34A]">
                  Lv.{memberLevel}
                </p>
                <div className="w-full h-1.5 rounded-full bg-white/80 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#22C55E] to-[#10B981] transition-all duration-300"
                    style={{ width: `${Math.max(4, progressPct)}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-[#52525B] tabular-nums">
                  <span>
                    {pointsInLevel}/{pointsNeeded}
                  </span>
                  <span>{pointsRemaining} member points to level up</span>
                </div>
              </div>
            </div>

            {/* Tasks | Privilege Tabs */}
            <div className="flex items-center gap-7 border-b border-black/[0.06] px-1">
              <button
                type="button"
                onClick={() => setActiveTab('tasks')}
                className={`pb-2 text-[14px] font-bold relative cursor-pointer ${
                  activeTab === 'tasks' ? 'text-[#18181B]' : 'text-[#A1A1AA]'
                }`}
              >
                Tasks
                {activeTab === 'tasks' && (
                  <span className="absolute left-1/2 -translate-x-1/2 bottom-0 w-4 h-[2.5px] rounded-full bg-[#34CFAF]" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('privilege')}
                className={`pb-2 text-[14px] font-bold relative cursor-pointer ${
                  activeTab === 'privilege' ? 'text-[#18181B]' : 'text-[#A1A1AA]'
                }`}
              >
                Privilege
                {activeTab === 'privilege' && (
                  <span className="absolute left-1/2 -translate-x-1/2 bottom-0 w-4 h-[2.5px] rounded-full bg-[#34CFAF]" />
                )}
              </button>
            </div>

            {activeTab === 'tasks' ? (
              <div className="space-y-4 py-1">
                {/* Task 1: Play in Voice Room */}
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-full bg-[#E0F2FE] flex items-center justify-center shrink-0">
                      <Home className="w-5 h-5 text-[#38BDF8] fill-[#38BDF8]" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[13.5px] font-semibold text-[#18181B]">
                        Play in the Voice Room{' '}
                        <span className="text-[#10B981] font-bold">{watchPts}</span>
                        <span className="text-[#71717A] font-medium">/120</span>
                      </p>
                      <p className="text-[11px] text-[#A1A1AA] truncate">
                        5 points /5 minutes (Vip double)
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onGoWatch}
                    className="h-7 px-4 rounded-full bg-gradient-to-r from-[#45D6B5] to-[#2BB89D] text-white text-[12px] font-bold shrink-0 cursor-pointer hover:brightness-105"
                  >
                    Go
                  </button>
                </div>

                {/* Task 2: Chat on the public screen */}
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-full bg-[#FEF3C7] flex items-center justify-center shrink-0">
                      <MessageCircle className="w-5 h-5 text-[#FBBF24] fill-[#FBBF24]" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[13.5px] font-semibold text-[#18181B]">
                        Chat on the public screen{' '}
                        <span className="text-[#10B981] font-bold">{chatPts}</span>
                        <span className="text-[#71717A] font-medium">/60</span>
                      </p>
                      <p className="text-[11px] text-[#A1A1AA] truncate">
                        More than 5 words, 5 points/message
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onGoChat}
                    className="h-7 px-4 rounded-full bg-gradient-to-r from-[#45D6B5] to-[#2BB89D] text-white text-[12px] font-bold shrink-0 cursor-pointer hover:brightness-105"
                  >
                    Go
                  </button>
                </div>

                {/* Task 3: Send gifts */}
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-full bg-[#FCE7F3] flex items-center justify-center shrink-0">
                      <Gift className="w-5 h-5 text-[#F472B6]" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[13.5px] font-semibold text-[#18181B]">
                        Send gifts{' '}
                        <span className="text-[#10B981] font-bold">{giftPts}</span>
                        <span className="text-[#71717A] font-medium">/500</span>
                      </p>
                      <p className="text-[11px] text-[#A1A1AA] truncate">
                        1 point/ 10 Diamond gift sent (Member Gifts x1.5)
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onGoGift}
                    className="h-7 px-4 rounded-full bg-gradient-to-r from-[#45D6B5] to-[#2BB89D] text-white text-[12px] font-bold shrink-0 cursor-pointer hover:brightness-105"
                  >
                    Go
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4 py-1">
                <div className="grid grid-cols-2 gap-x-3 gap-y-4">
                  {PRIVILEGES.map((priv) => (
                    <div key={priv.id} className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-full ${priv.bg} flex items-center justify-center shrink-0`}
                      >
                        {priv.icon}
                      </div>
                      <div className="min-w-0">
                        <p className="text-[12.5px] font-semibold text-[#18181B] leading-tight">
                          {priv.label}
                        </p>
                        <p className="text-[10px] font-semibold text-[#10B981]">Active</p>
                      </div>
                    </div>
                  ))}
                </div>
                {!isHost && (
                  <div className="pt-2 border-t border-black/[0.06] flex items-center justify-between">
                    <span className="text-[11px] text-[#71717A]">
                      Leaving removes your Emerald badge &amp; Room Admin eligibility.
                    </span>
                    <button
                      type="button"
                      disabled={joiningMembership}
                      onClick={() => void onLeave()}
                      className="px-3 py-1.5 rounded-full bg-[#FFE4E6] text-[#E11D48] text-[11px] font-bold shrink-0 cursor-pointer hover:bg-[#FECDD3] disabled:opacity-50"
                    >
                      {joiningMembership ? 'Leaving...' : 'Leave'}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
