import { useState } from 'react';
import {
  ArrowLeft,
  CalendarCheck,
  Check,
  Gift,
  Heart,
  Mic,
  Shield,
  Sparkles,
} from 'lucide-react';
import { DAILY_TASKS_CONFIG, type DailyTaskDef } from '../lib/tasksConfig';
import type { SocialStoreData } from '../lib/socialStore';
import type { UserAccount } from '../types';
import { LioCoinIcon } from './LioCoinIcon';

interface TasksViewProps {
  user: UserAccount | null;
  social: SocialStoreData;
  onBack: () => void;
  onSignIn: () => void;
  onClaimDaily: () => Promise<void>;
  onOpenRooms: () => void;
  onOpenFamily: () => void;
  onOpenProfileMoments: () => void;
  onAwardCoins?: (title: string, coinDelta: number, charmDelta?: number) => void;
  onUpdateSocial: (updater: (prev: SocialStoreData) => SocialStoreData) => void;
  onToast: (msg: string) => void;
}

const CHESTS = [
  { target: 10, label: '1st Chest', rewardCoins: 100 },
  { target: 30, label: '2nd Chest', rewardCoins: 150 },
  { target: 50, label: '3rd Chest', rewardCoins: 200 },
  { target: 75, label: '4th Chest', rewardCoins: 300 },
  { target: 100, label: '5th Chest', rewardCoins: 500 },
];

export function TasksView({
  user,
  social,
  onBack,
  onSignIn,
  onClaimDaily,
  onOpenRooms,
  onOpenFamily,
  onOpenProfileMoments,
  onAwardCoins,
  onUpdateSocial,
  onToast,
}: TasksViewProps) {
  const [tab, setTab] = useState<'daily' | 'family'>('daily');
  const [claimingId, setClaimingId] = useState<string | null>(null);

  const handleRunTaskAction = async (task: DailyTaskDef) => {
    if (!user) return onSignIn();
    setClaimingId(task.id);
    try {
      if (task.actionType === 'checkin') {
        await onClaimDaily();
      } else if (task.actionType === 'gift') {
        onOpenRooms();
      } else if (task.actionType === 'moment') {
        onOpenProfileMoments();
      } else {
        onOpenRooms(); // room time tasks
      }

      if (!social.dailyTaskClaimedIds.includes(task.id)) {
        onUpdateSocial((prev) => ({
          ...prev,
          dailyTaskClaimedIds: [...prev.dailyTaskClaimedIds, task.id],
          dailyTaskActiveness: Math.min(100, prev.dailyTaskActiveness + task.activenessPoints),
        }));
        if (task.coinReward > 0) {
          onAwardCoins?.(`Daily Task: ${task.title}`, task.coinReward, 0);
        }
      }
      onToast(`Task completed! +${task.activenessPoints} Points ${task.coinReward > 0 ? `& +${task.coinReward} Lio Coin` : ''}`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not complete task.');
    } finally {
      setClaimingId(null);
    }
  };

  const handleOpenChest = (chest: (typeof CHESTS)[number]) => {
    if (!user) return onSignIn();
    if (social.dailyTaskActiveness < chest.target || social.dailyTaskClaimedChests.includes(chest.target)) return;

    onUpdateSocial((prev) => ({
      ...prev,
      dailyTaskClaimedChests: [...prev.dailyTaskClaimedChests, chest.target],
    }));
    onAwardCoins?.(`Daily Task Chest (${chest.label})`, chest.rewardCoins, 0);
    onToast(`Unlocked ${chest.label}! +${chest.rewardCoins} Lio Coin added to your wallet!`);
  };

  const renderTaskIcon = (iconName: DailyTaskDef['iconName']) => {
    switch (iconName) {
      case 'Mic':
        return <Mic className="w-5 h-5 text-[#34D399]" />;
      case 'Gift':
        return <Gift className="w-5 h-5 text-[#F43F5E]" />;
      case 'Sparkles':
        return <Sparkles className="w-5 h-5 text-[#A78BFA]" />;
      default:
        return <CalendarCheck className="w-5 h-5 text-[#F5B731]" />;
    }
  };

  return (
    <div className="space-y-4 pb-24 md:pb-12 max-w-3xl mx-auto text-[#1E1E2E]">
      {/* Header with vibrant green gradient background */}
      <div className="rounded-3xl bg-gradient-to-r from-[#22C55E] via-[#10B981] to-[#14B8A6] p-4 text-white shadow-lg space-y-4">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            aria-label="Back"
            className="min-h-[40px] min-w-[40px] rounded-full bg-black/20 hover:bg-black/30 flex items-center justify-center text-white cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-6 flex-1 justify-center pr-10">
            {(
              [
                { id: 'daily', label: 'Daily Tasks' },
                { id: 'family', label: 'Family Hub' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                onClick={() => {
                  setTab(t.id);
                  if (t.id === 'family') onOpenFamily();
                }}
                className={`font-display text-base font-bold pb-1 border-b-2 cursor-pointer transition-colors ${
                  tab === t.id
                    ? 'text-white border-white'
                    : 'text-white/70 border-transparent hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {tab === 'daily' && (
          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between text-xs font-bold text-white/90">
              <span>Total Points: {social.dailyTaskActiveness} / 100</span>
              <span>Refresh at 00:00(GMT+5.5)</span>
            </div>

            <div className="relative h-2.5 rounded-full bg-black/25 overflow-hidden">
              <div
                className="h-full rounded-full bg-white transition-all"
                style={{ width: `${Math.max(4, social.dailyTaskActiveness)}%` }}
              />
            </div>

            {/* 5 Chests Row */}
            <div className="grid grid-cols-5 gap-1.5 pt-1">
              {CHESTS.map((c) => {
                const reached = social.dailyTaskActiveness >= c.target;
                const claimed = social.dailyTaskClaimedChests.includes(c.target);
                return (
                  <button
                    key={c.target}
                    onClick={() => handleOpenChest(c)}
                    disabled={!reached || claimed}
                    className={`rounded-2xl p-2 text-center border cursor-pointer backdrop-blur-md transition-transform ${
                      claimed
                        ? 'bg-white/20 border-white/40 text-white/80'
                        : reached
                          ? 'bg-white/35 border-white text-white font-black scale-105 shadow'
                          : 'bg-black/15 border-white/15 text-white/60'
                    }`}
                  >
                    <div className="text-lg mb-0.5">🎁</div>
                    <p className="text-[10px] font-black truncate">{c.label}</p>
                    <p className="text-[9px] text-[#FFE6A3] font-bold">+{c.rewardCoins}</p>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Daily Task List */}
      {tab === 'daily' ? (
        <div className="bg-white rounded-3xl shadow-xs divide-y divide-[#F1F2F6] overflow-hidden">
          {DAILY_TASKS_CONFIG.map((task) => {
            const done = social.dailyTaskClaimedIds.includes(task.id);
            const loading = claimingId === task.id;
            return (
              <div key={task.id} className="p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-12 h-12 rounded-2xl bg-[#F0FDF4] flex items-center justify-center shrink-0 border border-[#DCFCE7]">
                    {renderTaskIcon(task.iconName)}
                  </div>
                  <div className="min-w-0 space-y-1">
                    <p className="text-sm font-extrabold text-[#1E1E2E] truncate">{task.title}</p>
                    <p className="text-xs font-medium text-[#6B7280]">{task.subtitle}</p>
                    <div className="flex items-center gap-2 text-[11px] font-bold">
                      {task.coinReward > 0 && (
                        <span className="inline-flex items-center gap-1 text-[#D97706]">
                          <LioCoinIcon size="xs" /> +{task.coinReward} Coins
                        </span>
                      )}
                      <span className="text-[#0D9488]">+{task.activenessPoints} Points</span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={done || loading}
                  onClick={() => handleRunTaskAction(task)}
                  className={`min-w-[72px] min-h-[36px] px-5 rounded-full text-xs font-black shrink-0 cursor-pointer shadow-sm transition-all ${
                    done
                      ? 'bg-[#F3F4F6] text-[#9CA3AF]'
                      : 'bg-gradient-to-r from-[#22C55E] to-[#10B981] hover:brightness-105 text-white'
                  }`}
                >
                  {done ? 'Done' : loading ? '...' : 'Go'}
                </button>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-3xl bg-white p-8 text-center space-y-4 shadow-xs">
          <div className="w-16 h-16 rounded-2xl bg-[#ECFDF5] flex items-center justify-center mx-auto text-[#059669]">
            <Shield className="w-8 h-8" />
          </div>
          <div className="space-y-1">
            <h2 className="font-display text-xl font-bold text-[#1E1E2E]">
              {social.family.joined ? social.family.name : 'Join or Create a Family'}
            </h2>
            <p className="text-xs text-[#6B7280] max-w-sm mx-auto">
              Complete daily Family missions, donate Lio Coin to the Treasury, and unlock weekly milestone chests together.
            </p>
          </div>
          <button
            onClick={onOpenFamily}
            className="min-h-[44px] px-6 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer shadow"
          >
            <Heart className="w-4 h-4" />
            Open Family Hub
          </button>
        </div>
      )}
    </div>
  );
}
