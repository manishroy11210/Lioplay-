import { useState } from 'react';
import {
  ArrowLeft,
  Award,
  Check,
  Cloud,
  Crown,
  Gift,
  HelpCircle,
  IdCard,
  Megaphone,
  MessageSquare,
  Palette,
  Play,
  Radio,
  Shield,
  ShieldAlert,
  Sparkles,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import {
  getEffectiveVipLevel,
  getVipProgressInfo,
  VIP_COIN_THRESHOLDS,
  VIP_COINS_PER_GROWTH_BATCH,
  VIP_GROWTH_PER_BATCH,
  VIP_LEVEL_THRESHOLDS,
  VIP_PLANS,
  VIP_RELEGATION_TABLE,
  type UserExtras,
  type VipPlan,
} from '../lib/shopCatalog';
import { playWinFanfare } from '../lib/sound';
import type { UserAccount } from '../types';
import { LioCoinIcon } from './LioCoinIcon';
import { VipBadge } from './VipBadge';
import { getVipEntryTheme, VipEntryBanner, type VipEntryEvent } from './VipEntryBanner';

interface VipMembershipViewProps {
  user: UserAccount | null;
  extras: UserExtras;
  topUpEnabled?: boolean;
  onBack: () => void;
  onSignIn: () => void;
  onActivateVip: (plan: VipPlan) => void;
  onShareToast: (msg: string) => void;
}

interface PrivilegeItem {
  id: string;
  title: string;
  sub: string;
  minVip: number;
  icon: typeof Crown;
}

const PRIVILEGES: PrivilegeItem[] = [
  { id: 'signin', title: 'Sign-In Rewards', sub: 'Up to 1,800 Lio Coin/mo', minVip: 1, icon: LioCoinIcon as unknown as typeof Crown },
  { id: 'upgrades', title: 'Faster Upgrades', sub: '1,000 Coin = +2 Growth', minVip: 1, icon: TrendingUp },
  { id: 'room', title: 'VIP Room', sub: 'Spotlight voice rooms', minVip: 1, icon: Radio },
  { id: 'bubble', title: 'Chat Bubble', sub: 'Exclusive chat styles', minVip: 1, icon: MessageSquare },
  { id: 'badge', title: 'VIP Badge', sub: 'V1–V12 wing shields', minVip: 1, icon: Shield },
  { id: 'color', title: 'Nickname Color', sub: 'Stand out in room chat', minVip: 1, icon: Palette },
  { id: 'roaming', title: 'Chat Roaming', sub: 'Cloud sync 180 days', minVip: 1, icon: Cloud },
  { id: 'entrance', title: 'Entrance Effect', sub: 'Unlocks at VIP2–12', minVip: 2, icon: Sparkles },
  { id: 'gifts', title: 'VIP Gifts', sub: 'Unlocks at VIP3', minVip: 3, icon: Gift },
  { id: 'notice', title: 'Serverwide Notice', sub: 'Unlocks at VIP5', minVip: 5, icon: Megaphone },
  { id: 'frame', title: 'Advanced Frame', sub: 'Unlocks at VIP6', minVip: 6, icon: Award },
  { id: 'fancyid', title: 'Permanent Fancy ID', sub: 'Unlocks at VIP8', minVip: 8, icon: IdCard },
  { id: 'title', title: 'Exclusive Title', sub: 'Unlocks at VIP8', minVip: 8, icon: Crown },
  { id: 'friends', title: 'More Friends', sub: 'Unlocks at VIP2', minVip: 2, icon: Users },
  { id: 'mute', title: 'Mute Protection', sub: 'Unlocks at VIP12', minVip: 12, icon: ShieldAlert },
];

const VIP_BADGE_PAIRS: Array<{ label: string; levels: [number, number] }> = [
  { label: 'VIP1-2', levels: [1, 2] },
  { label: 'VIP3-4', levels: [3, 4] },
  { label: 'VIP5-6', levels: [5, 6] },
  { label: 'VIP7-8', levels: [7, 8] },
  { label: 'VIP9-10', levels: [9, 10] },
  { label: 'VIP11-12', levels: [11, 12] },
];

const VIP_ENTRANCE_SHOWCASE: Array<{ level: number; label: string; bg: string }> = [
  { level: 1, label: 'VIP1', bg: 'bg-[#ECFDF5]' },
  { level: 2, label: 'VIP2', bg: 'bg-[#CCFBF1]' },
  { level: 3, label: 'VIP3', bg: 'bg-[#E0F2FE]' },
  { level: 4, label: 'VIP4', bg: 'bg-[#DBEAFE]' },
  { level: 5, label: 'VIP5', bg: 'bg-[#F5D0FE]/45' },
  { level: 6, label: 'VIP6', bg: 'bg-[#FCE7F3]' },
  { level: 7, label: 'VIP7', bg: 'bg-[#FEF9C3]' },
  { level: 8, label: 'VIP8', bg: 'bg-[#FEF3C7]' },
  { level: 9, label: 'VIP9', bg: 'bg-[#FFEDD5]' },
  { level: 10, label: 'VIP10', bg: 'bg-[#FFE4E6]' },
  { level: 11, label: 'VIP11', bg: 'bg-[#F3E8FF]' },
  { level: 12, label: 'VIP12', bg: 'bg-[#DBEAFE]' },
];

export function VipMembershipView({
  user,
  extras,
  topUpEnabled = false,
  onBack,
  onSignIn,
  onActivateVip,
  onShareToast,
}: VipMembershipViewProps) {
  const [selectedPerk, setSelectedPerk] = useState<PrivilegeItem | null>(null);
  const [subscribeOpen, setSubscribeOpen] = useState(false);
  const [aboutVipOpen, setAboutVipOpen] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<VipPlan>(VIP_PLANS[0]);
  const [agreed, setAgreed] = useState(true);
  const [giftPreviewIdx, setGiftPreviewIdx] = useState<number>(0);
  const [livePreviewEntry, setLivePreviewEntry] = useState<VipEntryEvent | null>(null);

  const vipLevel = getEffectiveVipLevel(extras);
  const displayLevel = Math.max(1, vipLevel);
  const progress = getVipProgressInfo(extras.vipGrowth);
  const coinRemainder = Math.max(0, extras.vipSpendRemainder || 0);
  const coinsToNextBatch = VIP_COINS_PER_GROWTH_BATCH - (coinRemainder % VIP_COINS_PER_GROWTH_BATCH);

  const handleConfirmVip = () => {
    if (!user) {
      onSignIn();
      return;
    }
    if (!topUpEnabled) {
      onShareToast('VIP purchase abhi sabhi users ke liye band (OFF) hai.');
      return;
    }
    if (!agreed) return;
    onActivateVip(selectedPlan);
    playWinFanfare();
    setSubscribeOpen(false);
    onShareToast(`VIP activated (${selectedPlan.label}) · +${selectedPlan.growthBonus} Growth Pts!`);
  };

  const triggerEntrancePreview = (level: number) => {
    if (level < 2) {
      onShareToast('VIP 1 me koi entry animation nahi hota — VIP 2+ se unlock hota hai.');
      return;
    }
    const entry: VipEntryEvent = {
      id: `prev_${level}_${Date.now()}`,
      userId: user?.uid || 'preview',
      displayName: user?.displayName || 'Lio Star',
      photoURL: extras.customAvatarUrl || user?.photoURL,
      vipLevel: level,
      timestamp: Date.now(),
    };
    setLivePreviewEntry(entry);
    const durMs = Math.round(getVipEntryTheme(level).durationSec * 1000) + 150;
    window.setTimeout(() => {
      setLivePreviewEntry((prev) => (prev?.id === entry.id ? null : prev));
    }, durMs);
  };

  const vipGiftsPreview = [
    { name: 'Golden Magic Lamp', desc: 'Royal entrance glow & +1,500 Charm', from: '#F5B731', to: '#B45309' },
    { name: 'Neon Super Bike', desc: 'Spotlight room banner & +2,500 Charm', from: '#F472B6', to: '#6D28D9' },
    { name: 'Emerald Lion Crown', desc: 'Exclusive VIP crest & +5,000 Charm', from: '#34D399', to: '#047857' },
  ];

  return (
    <div className="space-y-5 pb-28 md:pb-12 max-w-4xl mx-auto">
      {/* Live Full-Width VIP Entry Preview Overlay (Exact Video 2 Match) */}
      {livePreviewEntry && (
        <div
          className="pointer-events-none fixed inset-x-0 z-[90] flex justify-center px-2 overflow-visible"
          style={{ top: '26%' }}
        >
          <VipEntryBanner key={livePreviewEntry.id} entry={livePreviewEntry} mode="live" />
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            aria-label="Back"
            className="min-h-[42px] min-w-[42px] rounded-xl bg-[#24191F] hover:bg-[#31222A] flex items-center justify-center text-[#F7F5F0] cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="font-display text-2xl font-bold text-[#F7F5F0]">
            My Membership
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAboutVipOpen(true)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-white/8 hover:bg-white/14 text-[11px] font-semibold text-[#FFE6A3] cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>About VIP</span>
          </button>
        </div>
      </div>

      {/* Top-Up & VIP Store Closed Banner */}
      {!topUpEnabled && (
        <div className="rounded-2xl px-4 py-3 text-xs bg-[#F45B69]/12 border border-[#F45B69]/35 text-[#FFD1D6] flex items-center justify-between gap-3">
          <div>
            <p className="font-bold text-[#FF8A95]">Coin Top-Up &amp; VIP Purchase Temporarily OFF</p>
            <p className="text-[11px] text-[#F5C6CC] mt-0.5">
              Abhi sabhi users ke liye VIP purchase band (OFF) hai. Super Admin hi ON kar sakte hain.
            </p>
          </div>
          <span className="shrink-0 text-[10px] font-extrabold text-[#FF8A95] bg-black/35 px-2.5 py-1 rounded-full">
            OFF
          </span>
        </div>
      )}

      {/* Top Notice Banner */}
      <div className="rounded-2xl bg-[#3B2A14] border border-[#F5B731]/35 px-4 py-3 text-xs text-[#FFE6A3] flex items-center justify-between gap-3">
        <span>
          {extras.vipActive && extras.vipExpiresAt
            ? `Your Lio Play VIP${vipLevel} privileges are active until ${new Date(extras.vipExpiresAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}.`
            : 'Activate or renew your VIP subscription to unlock V1–V12 wing badges & room entry effects.'}
        </span>
        <span className="shrink-0 text-[10px] font-extrabold text-[#FDE047] bg-black/30 px-2 py-1 rounded-full">
          {extras.vipActive ? `VIP${vipLevel}` : 'Inactive'}
        </span>
      </div>

      {/* Hero Metallic VIP Tier Card */}
      <section className="rounded-3xl bg-gradient-to-br from-[#3D3124] via-[#2B221D] to-[#1A1318] border border-[#E5B869]/40 p-5 sm:p-6 space-y-5 shadow-xl relative overflow-hidden">
        <div className="flex items-center justify-between gap-4 relative z-10">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-14 h-14 rounded-full overflow-hidden ring-2 ring-[#F5B731]/80 bg-[#1B1218] flex items-center justify-center shrink-0">
              {extras.customAvatarUrl || user?.photoURL ? (
                <img
                  src={extras.customAvatarUrl || user?.photoURL}
                  alt={user?.displayName || 'Member'}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="font-display text-xl font-bold text-[#F5B731]">
                  {user ? user.displayName.charAt(0).toUpperCase() : 'L'}
                </span>
              )}
            </div>
            <div className="min-w-0">
              <p className="font-display text-lg font-bold text-[#F7F5F0] truncate">
                {user ? user.displayName : 'Guest Member'}
              </p>
              <p className="text-xs text-[#E5B869] tabular-nums font-semibold">
                Growth {extras.vipGrowth.toLocaleString()} pts
                {!progress.isMax && (
                  <span className="text-[#C9C3D1] font-normal">
                    {' '}
                    / {progress.nextMin.toLocaleString()}
                  </span>
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => triggerEntrancePreview(displayLevel)}
            title="Tap to preview your VIP room entry effect"
            className="shrink-0 flex flex-col items-center gap-1 cursor-pointer hover:scale-105 transition-transform"
          >
            <VipBadge level={displayLevel} size="xl" glow />
            <span className="text-[9px] font-bold text-[#FDE68A] uppercase tracking-wider">
              Preview Entry
            </span>
          </button>
        </div>

        {/* Exact Growth Rule Pill */}
        <div className="rounded-2xl bg-black/35 border border-[#F5B731]/25 px-3.5 py-2.5 flex items-center justify-between gap-2 text-[11px]">
          <div className="flex items-center gap-2 text-[#FFE6A3] font-semibold">
            <LioCoinIcon size="xs" />
            <span>
              {VIP_COINS_PER_GROWTH_BATCH.toLocaleString()} Lio Coin = +{VIP_GROWTH_PER_BATCH} VIP Growth Pts
            </span>
          </div>
          <span className="text-[10px] font-bold text-[#C9C3D1] tabular-nums shrink-0">
            {coinsToNextBatch.toLocaleString()} more coin → +2 pts
          </span>
        </div>

        <div className="space-y-1.5 relative z-10">
          <div className="flex items-center justify-between text-xs tabular-nums text-[#E5B869] font-semibold">
            <span>V{displayLevel}</span>
            <span>
              {extras.vipActive
                ? progress.isMax
                  ? 'MAX VIP12 Sovereign'
                  : `${progress.pct}% to V${displayLevel + 1}`
                : 'Activate VIP to unlock'}
            </span>
            <span>V{Math.min(12, displayLevel + 1)}</span>
          </div>
          <div className="h-2.5 rounded-full bg-black/45 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#F59E0B] via-[#FDE047] to-[#F5B731] transition-all duration-300"
              style={{ width: `${Math.max(4, progress.pct)}%` }}
            />
          </div>
        </div>
      </section>

      {/* My Privileges Grid (Tap any perk for live preview dialog) */}
      <section className="space-y-4">
        <div className="flex items-center justify-center gap-3">
          <span className="h-px flex-1 bg-white/10" />
          <h2 className="font-display text-lg font-bold text-[#F7F5F0]">
            My Privileges
          </h2>
          <span className="h-px flex-1 bg-white/10" />
        </div>

        <div className="grid grid-cols-3 gap-3">
          {PRIVILEGES.map((p) => {
            const Icon = p.icon;
            const unlocked = extras.vipActive && vipLevel >= p.minVip;
            return (
              <button
                key={p.id}
                onClick={() => setSelectedPerk(p)}
                className="rounded-2xl bg-[#24191F] hover:bg-[#31222A] border border-white/8 p-3.5 flex flex-col items-center text-center gap-2 transition-colors cursor-pointer"
              >
                <div
                  className={`w-12 h-12 rounded-full flex items-center justify-center ${
                    unlocked
                      ? 'bg-gradient-to-br from-[#FDE68A]/25 to-[#F5B731]/25 ring-1 ring-[#F5B731]/60'
                      : 'bg-[#35262E]'
                  }`}
                >
                  {p.id === 'signin' ? (
                    <LioCoinIcon size="md" />
                  ) : (
                    <Icon className={`w-5 h-5 ${unlocked ? 'text-[#F5B731]' : 'text-[#C9C3D1]'}`} />
                  )}
                </div>
                <div className="space-y-0.5 min-w-0 w-full">
                  <p className="text-[11px] sm:text-xs font-semibold text-[#F7F5F0] truncate">
                    {p.title}
                  </p>
                  <p className="text-[10px] text-[#A9A4B2] truncate">{p.sub}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Bottom Sticky Dual Action Bar */}
      <div className="fixed bottom-16 lg:bottom-0 left-0 right-0 z-30 bg-[#1B1218]/95 backdrop-blur-md border-t border-white/10 p-3.5">
        <div className="max-w-4xl mx-auto grid grid-cols-2 gap-3">
          <button
            onClick={() => {
              navigator.clipboard?.writeText(window.location.href).catch(() => {});
              onShareToast('VIP invite link copied! Share with a friend.');
            }}
            className="min-h-[46px] rounded-full bg-white/10 hover:bg-white/16 text-[#F7F5F0] text-sm font-semibold cursor-pointer"
          >
            Send to Friend
          </button>
          <button
            disabled={!topUpEnabled}
            onClick={() => {
              if (!topUpEnabled) {
                onShareToast('VIP purchase abhi sabhi users ke liye band (OFF) hai.');
                return;
              }
              if (user) {
                setSubscribeOpen(true);
              } else {
                onSignIn();
              }
            }}
            className="min-h-[46px] rounded-full bg-gradient-to-r from-[#F5B731] to-[#E09F3E] text-[#140E07] text-sm font-bold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            {!topUpEnabled
              ? 'VIP Purchase OFF'
              : extras.vipActive
                ? 'Renew VIP'
                : 'Activate VIP'}
          </button>
        </div>
      </div>

      {/* Privilege Preview Modal */}
      {selectedPerk && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSelectedPerk(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full rounded-3xl overflow-hidden shadow-2xl ${
              selectedPerk.id === 'badge'
                ? 'max-w-sm bg-white text-[#1E1E2E] p-5 space-y-4'
                : selectedPerk.id === 'entrance'
                  ? 'max-w-md bg-[#10121A] border border-white/10 text-white p-5 space-y-3.5'
                  : 'max-w-sm bg-[#22171D] border border-[#D4A14E]/35 p-6 space-y-4 text-[#F7F5F0]'
            }`}
          >
            {/* Header */}
            <div className="flex items-center justify-between">
              <div className={selectedPerk.id === 'entrance' ? 'flex-1 text-left' : 'flex-1 text-center pl-8'}>
                <h3
                  className={`font-display text-xl font-extrabold ${
                    selectedPerk.id === 'badge'
                      ? 'text-[#1E1E2E]'
                      : 'text-[#F7F5F0]'
                  }`}
                >
                  {selectedPerk.title}
                </h3>
                {selectedPerk.id === 'badge' && (
                  <p className="text-xs text-[#6B7280] mt-0.5">Symbols of your glory</p>
                )}
                {selectedPerk.id === 'entrance' && (
                  <p className="text-[11px] text-[#9CA3AF] mt-0.5">
                    Tap any tier to preview the live room entry effect
                  </p>
                )}
              </div>
              <button
                onClick={() => setSelectedPerk(null)}
                aria-label="Close preview"
                className={`min-h-[34px] min-w-[34px] rounded-full flex items-center justify-center cursor-pointer shrink-0 ${
                  selectedPerk.id === 'badge'
                    ? 'bg-black/5 text-[#6B7280]'
                    : 'bg-white/10 hover:bg-white/16 text-[#D1D5DB]'
                }`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {selectedPerk.id === 'signin' && (
              <div className="space-y-2.5 text-xs">
                <p className="text-[#A9A4B2]">Claim monthly bonus Lio Coin based on your VIP tier:</p>
                {[
                  { tier: 'VIP 1', coins: '900 Lio Coin' },
                  { tier: 'VIP 2', coins: '1,200 Lio Coin' },
                  { tier: 'VIP 3+', coins: '1,800 Lio Coin' },
                ].map((r) => (
                  <div key={r.tier} className="rounded-xl bg-[#160F15] p-3 flex items-center justify-between">
                    <span className="font-semibold text-[#F7F5F0]">{r.tier}</span>
                    <span className="font-bold text-[#F5B731] flex items-center gap-1.5">
                      <LioCoinIcon size="xs" />
                      {r.coins}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {selectedPerk.id === 'upgrades' && (
              <div className="space-y-2.5 text-xs">
                <div className="rounded-2xl bg-[#3B2A14] border border-[#F5B731]/40 p-3 text-center space-y-1">
                  <p className="text-[#FDE68A] font-extrabold text-sm">
                    1,000 Lio Coin = +2 VIP Growth Pts
                  </p>
                  <p className="text-[11px] text-[#E5DFEE]">
                    Har 1,000 Lio Coin spend karne par exact +2 VIP Growth Points milte hain.
                  </p>
                </div>
                <div className="max-h-56 overflow-y-auto space-y-1.5 pr-0.5">
                  {VIP_COIN_THRESHOLDS.slice(1).map((coinsNeeded, idx) => {
                    const targetLvl = idx + 2;
                    const ptsNeeded = VIP_LEVEL_THRESHOLDS[idx + 1] ?? 0;
                    const formatShortCoin = (v: number) =>
                      v >= 1_000_000_000
                        ? `${(v / 1_000_000_000).toFixed(v % 1_000_000_000 === 0 ? 0 : 1)}B`
                        : v >= 1_000_000
                          ? `${(v / 1_000_000).toFixed(v % 1_000_000 === 0 ? 0 : 1)}M`
                          : `${(v / 1_000).toFixed(0)}K`;
                    return (
                      <div
                        key={targetLvl}
                        className="flex items-center justify-between rounded-xl bg-[#160F15] px-3 py-2 tabular-nums"
                      >
                        <span className="font-bold text-[#F5B731]">
                          VIP{targetLvl - 1} → VIP{targetLvl}
                        </span>
                        <span className="text-[#EAE6F0] font-semibold">
                          {formatShortCoin(coinsNeeded)} Lio Coin ({ptsNeeded.toLocaleString()} pts)
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {selectedPerk.id === 'bubble' && (
              <div className="space-y-2.5">
                {[
                  { label: 'VIP1', bg: 'from-[#818CF8] to-[#6366F1]' },
                  { label: 'VIP3', bg: 'from-[#38BDF8] to-[#0284C7]' },
                  { label: 'VIP5', bg: 'from-[#FACC15] to-[#D97706]' },
                  { label: 'VIP7', bg: 'from-[#C084FC] to-[#7E22CE]' },
                  { label: 'VIP9', bg: 'from-[#FB7185] to-[#BE123C]' },
                  { label: 'VIP12', bg: 'from-[#FBBF24] via-[#F43F5E] to-[#9333EA]' },
                ].map((b) => (
                  <div key={b.label} className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#F5B731] w-12">{b.label}</span>
                    <div className={`flex-1 rounded-full px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r ${b.bg}`}>
                      Welcome to Lio Play!
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Exact Screenshot_20261221_175428 Match: VIP Badge V1–V12 Showcase */}
            {selectedPerk.id === 'badge' && (
              <div className="space-y-3 py-1">
                {VIP_BADGE_PAIRS.map((row) => {
                  const unlocked = extras.vipActive && vipLevel >= row.levels[0];
                  return (
                    <div key={row.label} className="flex items-center justify-between gap-3 px-1">
                      <div className="w-[74px] shrink-0">
                        <p className="text-[13px] font-extrabold text-[#1E1E2E] leading-tight">
                          {row.label}
                        </p>
                        <p
                          className={`text-[10.5px] font-medium ${
                            unlocked ? 'text-[#D97706]' : 'text-[#9CA3AF]'
                          }`}
                        >
                          {unlocked ? 'Gained' : 'Obtain'}
                        </p>
                      </div>
                      <div className="flex items-center gap-3 flex-1 justify-end">
                        <VipBadge level={row.levels[0]} size="lg" glow />
                        <VipBadge level={row.levels[1]} size="lg" glow />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {selectedPerk.id === 'color' && (
              <div className="space-y-2.5 text-xs">
                {[
                  { tier: 'VIP1–5', label: 'Eye-catching Crimson', color: 'text-[#FB7185]' },
                  { tier: 'VIP6–10', label: 'Royal Gold', color: 'text-[#F5B731]' },
                  { tier: 'VIP11–12', label: 'Sovereign Radiant Gold', color: 'text-[#FEF08A]' },
                ].map((c) => (
                  <div key={c.tier} className="rounded-xl bg-[#160F15] p-3 flex items-center justify-between">
                    <span className="text-[#A9A4B2]">{c.tier}</span>
                    <span className={`font-bold ${c.color}`}>{user?.displayName || 'Lio Star'}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Exact Video Match: Same Comet Animation, Color-Switched Tiers (VIP1 none, 2-3 Green, 4-5 Blue, 6-7 Purple, 8-9 Red, 10-12 Mythic) */}
            {selectedPerk.id === 'entrance' && (
              <div className="space-y-2.5 max-h-[62vh] overflow-y-auto pr-0.5">
                {VIP_ENTRANCE_SHOWCASE.map((item) => {
                  const theme = getVipEntryTheme(item.level);
                  const isNone = theme.tierId === 'none';
                  const gained = !isNone && extras.vipActive && vipLevel >= item.level;
                  return (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => triggerEntrancePreview(item.level)}
                      className="w-full rounded-2xl bg-[#161923] hover:bg-[#1C2030] border border-white/8 px-3.5 py-2.5 flex items-center gap-2.5 overflow-hidden cursor-pointer transition text-left"
                    >
                      <div className="w-[74px] shrink-0">
                        <p className="text-[14.5px] font-extrabold text-white tracking-wide leading-tight">
                          VIP {item.level}
                        </p>
                        <p
                          className={`text-[10px] font-semibold mt-0.5 flex items-center gap-1 ${
                            isNone
                              ? 'text-[#6B7280]'
                              : gained
                                ? 'text-[#34D399]'
                                : 'text-[#9CA3AF]'
                          }`}
                        >
                          {isNone ? (
                            <span>No Entry</span>
                          ) : gained ? (
                            <>
                              <Check className="w-3 h-3" strokeWidth={3} />
                              <span>{theme.tierLabel}</span>
                            </>
                          ) : (
                            <span>{theme.tierLabel}</span>
                          )}
                        </p>
                      </div>
                      <div className="flex-1 min-w-0 overflow-visible pr-1 flex items-center justify-center">
                        {isNone ? (
                          <div className="w-full h-[46px] rounded-xl bg-white/[0.03] border border-dashed border-white/10 flex items-center justify-center text-[11px] font-semibold text-[#6B7280]">
                            No entry animation
                          </div>
                        ) : (
                          <VipEntryBanner
                            mode="preview"
                            entry={{
                              id: `gallery_${item.level}`,
                              userId: 'preview',
                              displayName: user?.displayName || 'Lio Player',
                              vipLevel: item.level,
                              timestamp: 0,
                            }}
                          />
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {selectedPerk.id === 'gifts' && (
              <div className="space-y-3 text-center">
                <div
                  className="rounded-2xl p-6 flex flex-col items-center gap-2 transition-all"
                  style={{
                    background: `linear-gradient(135deg, ${vipGiftsPreview[giftPreviewIdx].from}44, ${vipGiftsPreview[giftPreviewIdx].to}88)`,
                  }}
                >
                  <div
                    className="w-16 h-16 rounded-full flex items-center justify-center ring-2 ring-white/40 shadow-xl"
                    style={{
                      background: `linear-gradient(135deg, ${vipGiftsPreview[giftPreviewIdx].from}, ${vipGiftsPreview[giftPreviewIdx].to})`,
                    }}
                  >
                    <Gift className="w-8 h-8 text-white" />
                  </div>
                  <p className="font-display text-lg font-bold text-[#F7F5F0]">
                    {vipGiftsPreview[giftPreviewIdx].name}
                  </p>
                  <p className="text-xs text-[#E5DFEE]">
                    {vipGiftsPreview[giftPreviewIdx].desc}
                  </p>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {vipGiftsPreview.map((g, i) => (
                    <button
                      key={g.name}
                      onClick={() => setGiftPreviewIdx(i)}
                      className={`py-2 px-2 rounded-xl text-[10px] font-semibold cursor-pointer ${
                        giftPreviewIdx === i
                          ? 'bg-[#F5B731] text-[#140E07]'
                          : 'bg-[#160F15] text-[#C9C3D1]'
                      }`}
                    >
                      {g.name.split(' ')[0]}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {!['signin', 'upgrades', 'bubble', 'badge', 'color', 'entrance', 'gifts'].includes(selectedPerk.id) && (
              <div className="rounded-2xl bg-[#160F15] p-4 space-y-1.5 text-sm text-[#C9C3D1]">
                <p className="font-semibold text-[#F5B731]">
                  Unlocks at VIP {selectedPerk.minVip}
                </p>
                <p className="text-xs leading-relaxed">
                  {selectedPerk.sub}. Active VIP members receive priority display across voice rooms, chats, and member lists in Lio Play.
                </p>
              </div>
            )}

            <button
              onClick={() => setSelectedPerk(null)}
              className="min-h-[44px] w-full rounded-full bg-gradient-to-r from-[#FDE68A] to-[#E5B869] text-[#5B4010] text-sm font-extrabold cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}

      {/* About VIP / Growth Points & Relegation Rules Modal (Exact Screenshot_20261221_175453 Match) */}
      {aboutVipOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setAboutVipOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[88vh] overflow-y-auto rounded-3xl bg-white text-[#1E1E2E] p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-extrabold text-[#1E1E2E]">About VIP</h3>
              <button
                type="button"
                onClick={() => setAboutVipOpen(false)}
                aria-label="Close About VIP"
                className="w-8 h-8 rounded-full bg-black/5 flex items-center justify-center text-[#6B7280] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl bg-[#FFF7E6] border border-[#F59E0B]/35 p-3.5 space-y-1">
              <p className="text-xs font-extrabold text-[#B45309]">
                VIP Growth Rule: 1,000 Lio Coin = +2 Growth Points
              </p>
              <p className="text-[11px] leading-relaxed text-[#78350F]">
                Gifts aur Shop items par har 1,000 Lio Coin spend karne par exact +2 VIP Growth Points milte hain. Chhote spend automatically jodkar agle +2 pts diye jaate hain.
              </p>
            </div>

            <p className="text-[11.5px] leading-relaxed text-[#4B5563]">
              If a member fails to meet their relegation target within the relegation period, they will lose Growth Pts and their VIP level may drop. Renewing restores active VIP privileges for your current level.
            </p>

            {/* Exact Table from Screenshot_20261221_175453 */}
            <div className="overflow-hidden rounded-xl border border-[#F3D8A8]">
              <table className="w-full text-[11px] text-center tabular-nums border-collapse">
                <thead className="bg-[#FFF9EE] text-[#9A6B26] font-extrabold">
                  <tr>
                    <th className="py-2 px-1.5 border-b border-r border-[#F3D8A8]">Levels</th>
                    <th className="py-2 px-1.5 border-b border-r border-[#F3D8A8]">Relegation Period</th>
                    <th className="py-2 px-1.5 border-b border-r border-[#F3D8A8]">Relegation Target</th>
                    <th className="py-2 px-1.5 border-b border-[#F3D8A8]">Growth To Be Deducted</th>
                  </tr>
                </thead>
                <tbody className="text-[#4B5563]">
                  {VIP_RELEGATION_TABLE.map((row) => (
                    <tr key={row.label} className="even:bg-[#FFFDF7]">
                      <td className="py-1.5 px-1.5 border-b border-r border-[#F3D8A8] font-bold text-[#9A6B26]">
                        {row.label}
                      </td>
                      <td className="py-1.5 px-1.5 border-b border-r border-[#F3D8A8]">
                        {row.period}
                      </td>
                      <td className="py-1.5 px-1.5 border-b border-r border-[#F3D8A8]">
                        {row.target}
                      </td>
                      <td className="py-1.5 px-1.5 border-b border-[#F3D8A8]">
                        {row.deduct}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <button
              type="button"
              onClick={() => setAboutVipOpen(false)}
              className="min-h-[42px] w-full rounded-full bg-gradient-to-r from-[#FDE68A] to-[#E5B869] text-[#5B4010] text-sm font-extrabold cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}

      {/* Activate / Renew VIP Bottom Sheet (Test Mode) */}
      {subscribeOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setSubscribeOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[#22171D] border border-[#D4A14E]/35 p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-xl font-bold text-[#F7F5F0]">
                  Lio Play VIP
                </h3>
                <p className="text-xs text-[#A9A4B2]">
                  Test Mode — No real money is charged
                </p>
              </div>
              <button
                onClick={() => setSubscribeOpen(false)}
                aria-label="Close"
                className="min-h-[38px] min-w-[38px] rounded-xl bg-white/8 flex items-center justify-center text-[#A9A4B2] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {VIP_PLANS.map((plan) => {
                const active = selectedPlan.id === plan.id;
                return (
                  <button
                    key={plan.id}
                    onClick={() => setSelectedPlan(plan)}
                    className={`relative rounded-2xl p-3.5 text-left transition-all cursor-pointer border ${
                      active
                        ? 'bg-[#3B2A14] border-[#F5B731]'
                        : 'bg-[#160F15] border-white/8 hover:border-white/20'
                    }`}
                  >
                    {plan.badge && (
                      <span className="text-[10px] font-bold text-[#F5B731] block mb-1">
                        {plan.badge}
                      </span>
                    )}
                    <p className="text-xs font-semibold text-[#F7F5F0]">{plan.label}</p>
                    <p className="font-display text-xl font-bold text-[#FFE6A3] tabular-nums mt-1">
                      ₹{plan.priceInr.toLocaleString()}
                    </p>
                    <p className="text-[10px] text-[#E5B869] mt-0.5 tabular-nums">
                      +{plan.growthBonus.toLocaleString()} Growth Pts
                    </p>
                    {plan.originalInr && (
                      <p className="text-[10px] text-[#A9A4B2] line-through tabular-nums">
                        ₹{plan.originalInr.toLocaleString()}
                      </p>
                    )}
                  </button>
                );
              })}
            </div>

            <button
              onClick={() => setAgreed((v) => !v)}
              className="flex items-center gap-2 text-xs text-[#C9C3D1] cursor-pointer"
            >
              <span
                className={`w-4 h-4 rounded flex items-center justify-center border ${
                  agreed ? 'bg-[#F5B731] border-[#F5B731] text-[#140E07]' : 'border-white/30'
                }`}
              >
                {agreed && <Check className="w-3 h-3" strokeWidth={3} />}
              </span>
              I agree to Test Mode VIP terms (demo activation)
            </button>

            <button
              onClick={handleConfirmVip}
              disabled={!agreed || !topUpEnabled}
              className="min-h-[48px] w-full rounded-full bg-[#F5B731] text-[#140E07] text-sm font-bold disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
            >
              {!topUpEnabled
                ? 'VIP Purchase OFF'
                : `Activate VIP · ₹${selectedPlan.priceInr.toLocaleString()} (Demo)`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
