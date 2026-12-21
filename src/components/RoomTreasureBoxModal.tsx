import type { ReactNode } from 'react';
import { Check, Gift, Home, MessageSquareMore, X } from 'lucide-react';
import chestBlueClosedImg from '../assets/images/chest_blue_closed_1797841358665.jpg';
import chestBlueOpenImg from '../assets/images/chest_blue_open_1797841360029.jpg';
import chestVipOpenImg from '../assets/images/chest_vip_open_1797841361216.jpg';
import { LioCoinIcon } from './LioCoinIcon';

export interface RoomChestDefinition {
  id: string;
  unlockSeconds: number;
  rewardCoins: number;
  isVip: boolean;
  label: string;
}

/**
 * 8 Treasure Boxes spanning 3 hours (10,800 seconds) total room watch time.
 * Row 1: 5m, 15m, 30m, 45m (VIP)
 * Row 2: 75m, 120m, 180m, 180m (VIP)
 */
export const ROOM_TREASURE_CHESTS: RoomChestDefinition[] = [
  { id: 'c1', unlockSeconds: 5 * 60, rewardCoins: 100, isVip: false, label: '5m' },
  { id: 'c2', unlockSeconds: 15 * 60, rewardCoins: 200, isVip: false, label: '15m' },
  { id: 'c3', unlockSeconds: 30 * 60, rewardCoins: 350, isVip: false, label: '30m' },
  { id: 'c4', unlockSeconds: 45 * 60, rewardCoins: 800, isVip: true, label: '45m' },
  { id: 'c5', unlockSeconds: 75 * 60, rewardCoins: 600, isVip: false, label: '75m' },
  { id: 'c6', unlockSeconds: 120 * 60, rewardCoins: 1000, isVip: false, label: '120m' },
  { id: 'c7', unlockSeconds: 180 * 60, rewardCoins: 1800, isVip: false, label: '180m' },
  { id: 'c8', unlockSeconds: 180 * 60, rewardCoins: 3500, isVip: true, label: '180m' },
];

export type RoomDailyTaskId = 'follow_room' | 'send_gift' | 'send_message';

export interface RoomChestProgress {
  dateKey: string;
  watchSeconds: number;
  claimedChestIds: string[];
  completedTaskIds: RoomDailyTaskId[];
}

export function getTodayDateKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function loadRoomChestProgress(uid: string): RoomChestProgress {
  const dateKey = getTodayDateKey();
  const key = `lio_play_room_chests_${uid}_${dateKey}`;
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<RoomChestProgress>;
      if (parsed.dateKey === dateKey) {
        return {
          dateKey,
          watchSeconds: Math.max(0, Number(parsed.watchSeconds) || 0),
          claimedChestIds: Array.isArray(parsed.claimedChestIds) ? parsed.claimedChestIds : [],
          completedTaskIds: Array.isArray(parsed.completedTaskIds) ? parsed.completedTaskIds : [],
        };
      }
    }
  } catch {
    // ignore storage errors
  }
  return {
    dateKey,
    watchSeconds: 0,
    claimedChestIds: [],
    completedTaskIds: [],
  };
}

export function saveRoomChestProgress(uid: string, progress: RoomChestProgress): void {
  const key = `lio_play_room_chests_${uid}_${progress.dateKey}`;
  try {
    localStorage.setItem(key, JSON.stringify(progress));
  } catch {
    // ignore storage quota errors
  }
}

export function formatChestCountdown(secondsLeft: number): string {
  const s = Math.max(0, Math.floor(secondsLeft));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

interface RoomTreasureBoxModalProps {
  open: boolean;
  onClose: () => void;
  progress: RoomChestProgress;
  vipActive: boolean;
  onClaimChest: (chest: RoomChestDefinition) => void;
  onOpenVip?: () => void;
  onTaskGo: (taskId: RoomDailyTaskId) => void;
}

export function RoomTreasureBoxModal({
  open,
  onClose,
  progress,
  vipActive,
  onClaimChest,
  onOpenVip,
  onTaskGo,
}: RoomTreasureBoxModalProps) {
  if (!open) return null;

  const row1Left = ROOM_TREASURE_CHESTS.slice(0, 2);
  const row1Right = ROOM_TREASURE_CHESTS.slice(2, 4);
  const row2Left = ROOM_TREASURE_CHESTS.slice(4, 6);
  const row2Right = ROOM_TREASURE_CHESTS.slice(6, 8);

  // Determine the single next regular chest and next VIP chest showing live countdown
  const nextRegularChest = ROOM_TREASURE_CHESTS.find(
    (c) => !c.isVip && progress.watchSeconds < c.unlockSeconds,
  );
  const nextVipChest = ROOM_TREASURE_CHESTS.find(
    (c) => c.isVip && progress.watchSeconds < c.unlockSeconds,
  );

  const renderChest = (chest: RoomChestDefinition) => {
    const claimed = progress.claimedChestIds.includes(chest.id);
    const unlocked = progress.watchSeconds >= chest.unlockSeconds;
    const secondsLeft = Math.max(0, chest.unlockSeconds - progress.watchSeconds);
    const isNextRegular = !chest.isVip && nextRegularChest?.id === chest.id;
    const isNextVip = chest.isVip && nextVipChest?.id === chest.id;

    const imgSrc = chest.isVip
      ? chestVipOpenImg
      : unlocked && !claimed
        ? chestBlueOpenImg
        : chestBlueClosedImg;

    const canClaim = unlocked && !claimed && (!chest.isVip || vipActive);

    const handleClick = () => {
      if (claimed) return;
      if (chest.isVip && !vipActive) {
        onOpenVip?.();
        return;
      }
      if (canClaim) {
        onClaimChest(chest);
      }
    };

    return (
      <button
        key={chest.id}
        type="button"
        onClick={handleClick}
        className={`flex flex-col items-center gap-1.5 w-[68px] cursor-pointer transition-transform active:scale-95 ${
          claimed ? 'opacity-55' : ''
        }`}
      >
        <div className="relative w-[58px] h-[58px] flex items-center justify-center">
          <img
            src={imgSrc}
            alt={chest.isVip ? 'VIP Treasure Box' : 'Treasure Box'}
            className={`w-full h-full object-contain rounded-xl mix-blend-screen ${
              canClaim ? 'animate-chest-glow scale-105' : ''
            }`}
          />
          {!claimed && (
            <span className="absolute -top-1 -right-1 px-1 py-0.2 rounded-full bg-black/70 border border-[#F5B731]/40 text-[8px] font-bold text-[#FFE6A3] flex items-center gap-0.5 tabular-nums">
              <LioCoinIcon size="xs" />
              {chest.rewardCoins >= 1000 ? `${(chest.rewardCoins / 1000).toFixed(chest.rewardCoins % 1000 === 0 ? 0 : 1)}k` : chest.rewardCoins}
            </span>
          )}
        </div>

        {claimed ? (
          <span className="h-[22px] px-2.5 rounded-full bg-white/10 text-[10px] font-semibold text-[#9CA3AF] flex items-center gap-0.5">
            <Check className="w-2.5 h-2.5" />
            Opened
          </span>
        ) : chest.isVip && !vipActive ? (
          <span className="h-[22px] flex items-center text-[11px] font-medium text-[#A1A1B5]">
            VIP Only
          </span>
        ) : unlocked ? (
          <span className="h-[22px] px-3.5 rounded-full bg-gradient-to-r from-[#FFA033] to-[#FF6A14] text-white text-[11px] font-bold flex items-center justify-center shadow-[0_3px_10px_rgba(255,122,26,0.45)]">
            Claim
          </span>
        ) : isNextRegular || (chest.isVip && vipActive && isNextVip) ? (
          <span className="h-[22px] flex items-center text-[11px] font-semibold text-[#E5E7EB] tabular-nums">
            {formatChestCountdown(secondsLeft)}
          </span>
        ) : (
          <span className="h-[22px] flex items-center text-[11px] font-medium text-[#8C8A9E]">
            Preparing
          </span>
        )}
      </button>
    );
  };

  const tasks: Array<{
    id: RoomDailyTaskId;
    label: string;
    icon: ReactNode;
  }> = [
    {
      id: 'follow_room',
      label: 'Follow a Voice Room',
      icon: (
        <span className="w-6 h-6 rounded-lg bg-[#38BDF8]/20 flex items-center justify-center shrink-0">
          <Home className="w-3.5 h-3.5 text-[#38BDF8]" />
        </span>
      ),
    },
    {
      id: 'send_gift',
      label: 'Send Gift for One Time',
      icon: (
        <span className="w-6 h-6 rounded-lg bg-[#FB7185]/20 flex items-center justify-center shrink-0">
          <Gift className="w-3.5 h-3.5 text-[#FBBF24]" />
        </span>
      ),
    },
    {
      id: 'send_message',
      label: 'Send Message for One Time',
      icon: (
        <span className="w-6 h-6 rounded-lg bg-[#FACC15]/20 flex items-center justify-center shrink-0">
          <MessageSquareMore className="w-3.5 h-3.5 text-[#FACC15]" />
        </span>
      ),
    },
  ];

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/72 backdrop-blur-[3px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[410px] rounded-t-[28px] sm:rounded-[28px] bg-[#181622]/96 backdrop-blur-2xl border-t sm:border border-white/10 shadow-[0_-12px_48px_rgba(0,0,0,0.65)] px-5 pt-5 pb-6 space-y-5 text-[#F7F5F0]"
      >
        {/* Header */}
        <div className="relative text-center">
          <h2 className="text-[19px] font-bold tracking-tight text-white">Daily Task</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Daily Task"
            className="absolute right-0 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/8 hover:bg-white/15 flex items-center justify-center text-[#A1A1B5] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Subtitle */}
        <p className="text-[13px] leading-snug text-[#B4B2C5]">
          Watching for some time in the Voice Room to open corresponding Treasure Box~
        </p>

        {/* 2 Rows × 4 Chests (right 2 grouped in rounded purple-grey pill box) */}
        <div className="space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 pl-1">
              {row1Left.map(renderChest)}
            </div>
            <div className="flex items-center gap-1.5 rounded-2xl bg-[#2A2738]/90 px-2.5 py-2.5 border border-white/6">
              {row1Right.map(renderChest)}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 pl-1">
              {row2Left.map(renderChest)}
            </div>
            <div className="flex items-center gap-1.5 rounded-2xl bg-[#2A2738]/90 px-2.5 py-2.5 border border-white/6">
              {row2Right.map(renderChest)}
            </div>
          </div>
        </div>

        {/* Decrease Note */}
        <p className="text-[12.5px] leading-snug text-[#F3F4F6] pt-1">
          Every task you completed will decrease the countdown of treasure box opening for 1 minute
        </p>

        {/* 3 Daily Tasks with cyan-outlined Go buttons */}
        <div className="space-y-3.5">
          {tasks.map((task) => {
            const done = progress.completedTaskIds.includes(task.id);
            return (
              <div key={task.id} className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  {task.icon}
                  <span className="text-[14px] font-medium text-white truncate">
                    {task.label}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onTaskGo(task.id)}
                  className={`shrink-0 h-[34px] min-w-[78px] px-4 rounded-full text-[13px] font-semibold transition-all cursor-pointer ${
                    done
                      ? 'border border-[#22D3EE]/55 bg-[#22D3EE]/15 text-[#67E8F9] flex items-center justify-center gap-1'
                      : 'border-[1.5px] border-[#22D3EE] text-white hover:bg-[#22D3EE]/15'
                  }`}
                >
                  {done ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      Done
                    </>
                  ) : (
                    'Go'
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
