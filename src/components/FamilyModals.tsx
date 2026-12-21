import { useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  Heart,
  HelpCircle,
  Shield,
  Sparkles,
  Swords,
  Wallet,
  X,
} from 'lucide-react';
import {
  AUTHORITY_MATRIX,
  FAMILY_DAILY_COSTS,
  FAMILY_GACHA_REWARDS,
  FAMILY_LEVEL_TABLE,
  FAMILY_SHOP_ITEMS,
  GACHA_CATEGORY_LABELS,
  GACHA_TIERS,
  WEEKLY_ACTIVENESS_MILESTONES,
  type FamilyShopItem,
  type GachaRewardItem,
} from '../lib/familyData';
import type { FamilyRivalState, FamilyState } from '../lib/socialStore';
import { playGachaSpinSound, playGachaWinSound } from '../lib/sound';
import { LioCoinIcon } from './LioCoinIcon';
import { SilverFamilyCoinIcon } from './SilverFamilyCoinIcon';

interface GachaModalProps {
  family: FamilyState;
  userCoins: number;
  onClose: () => void;
  onSpin: (
    tier: 'medium' | 'advanced' | 'super',
    mode: 'free' | 'card' | 'coins',
    count: 1 | 10,
  ) => Promise<GachaRewardItem[]> | GachaRewardItem[];
  onOpenWallet?: () => void;
  onOpenDonate: () => void;
}

const CAPSULE_BALLS: Array<{
  bg: string;
  stripe: string;
  left: string;
  bottom: string;
  anim: string;
  delay: string;
}> = [
  { bg: 'from-[#FDBA74] via-[#FB923C] to-[#EA580C]', stripe: '#FFF7ED', left: '6%', bottom: '4%', anim: 'animate-gacha-ball-a', delay: '0ms' },
  { bg: 'from-[#86EFAC] via-[#34D399] to-[#059669]', stripe: '#ECFDF5', left: '19%', bottom: '2%', anim: 'animate-gacha-ball-b', delay: '35ms' },
  { bg: 'from-[#7DD3FC] via-[#38BDF8] to-[#0284C7]', stripe: '#F0F9FF', left: '34%', bottom: '5%', anim: 'animate-gacha-ball-c', delay: '20ms' },
  { bg: 'from-[#FDE047] via-[#FACC15] to-[#D97706]', stripe: '#FEFCE8', left: '49%', bottom: '3%', anim: 'animate-gacha-ball-a', delay: '50ms' },
  { bg: 'from-[#6EE7B7] via-[#2DD4BF] to-[#0D9488]', stripe: '#F0FDFA', left: '64%', bottom: '4%', anim: 'animate-gacha-ball-b', delay: '15ms' },
  { bg: 'from-[#FCA5A5] via-[#FB7185] to-[#E11D48]', stripe: '#FFF1F2', left: '78%', bottom: '3%', anim: 'animate-gacha-ball-c', delay: '40ms' },
  { bg: 'from-[#67E8F9] via-[#22D3EE] to-[#0891B2]', stripe: '#ECFEFF', left: '14%', bottom: '32%', anim: 'animate-gacha-ball-c', delay: '65ms' },
  { bg: 'from-[#FDBA74] via-[#F59E0B] to-[#D97706]', stripe: '#FFFBEB', left: '42%', bottom: '34%', anim: 'animate-gacha-ball-b', delay: '10ms' },
  { bg: 'from-[#86EFAC] via-[#4ADE80] to-[#16A34A]', stripe: '#F0FDF4', left: '68%', bottom: '31%', anim: 'animate-gacha-ball-a', delay: '55ms' },
];

function getTodayKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export function FamilyGachaModal({
  family,
  userCoins,
  onClose,
  onSpin,
  onOpenWallet,
  onOpenDonate,
}: GachaModalProps) {
  const defaultTier: 'medium' | 'advanced' | 'super' =
    family.level >= 8 ? 'super' : family.level >= 4 ? 'advanced' : 'medium';
  const [tier, setTier] = useState<'medium' | 'advanced' | 'super'>(defaultTier);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const [spinSeq, setSpinSeq] = useState(0);
  const [wonList, setWonList] = useState<GachaRewardItem[] | null>(null);

  const tierCfg = GACHA_TIERS[tier];
  const gachaCards = family.gachaCards ?? 0;
  const unlocked = family.level >= tierCfg.minLevel;
  const freeAvailable = family.lastFreeGachaDay !== getTodayKey();

  const canRoll1Card = gachaCards >= 2;
  const canRoll1Coin = userCoins >= tierCfg.fundCost;

  const canRoll10Card = gachaCards >= 18;
  const canRoll10Coin = userCoins >= tierCfg.fundCost * 9;

  const openTopUp = () => {
    onClose();
    if (onOpenWallet) onOpenWallet();
    else onOpenDonate();
  };

  const startDraw = (count: 1 | 10) => {
    if (spinning || !unlocked) return;
    let mode: 'free' | 'card' | 'coins' = 'coins';
    if (count === 1) {
      if (freeAvailable) mode = 'free';
      else if (canRoll1Card) mode = 'card';
      else if (canRoll1Coin) mode = 'coins';
      else {
        openTopUp();
        return;
      }
    } else {
      if (canRoll10Card) mode = 'card';
      else if (canRoll10Coin) mode = 'coins';
      else {
        openTopUp();
        return;
      }
    }

    setWonList(null);
    setSpinSeq((n) => n + 1);
    setSpinning(true);
    playGachaSpinSound();

    setTimeout(async () => {
      try {
        const results = await onSpin(tier, mode, count);
        if (results.length > 0) {
          playGachaWinSound(count > 1);
          setWonList(results);
        }
      } finally {
        setSpinning(false);
      }
    }, 1520);
  };

  const mainRewards = FAMILY_GACHA_REWARDS.filter((r) => r.tier === 'all');
  const superRewards = FAMILY_GACHA_REWARDS.filter((r) => r.tier === 'super');

  return (
    <div
      className="fixed inset-0 z-[60] flex flex-col text-white overflow-hidden"
      style={{
        background:
          'repeating-conic-gradient(from -10deg at 50% 42%, #2563EB 0deg 14deg, #3B82F6 14deg 28deg)',
      }}
    >
      {/* Vignette matching video blue sunburst */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 50% 40%, rgba(191,219,254,0.34) 0%, rgba(30,64,175,0.28) 58%, rgba(15,23,42,0.58) 100%)',
        }}
      />

      {/* Top Header */}
      <header className="relative z-10 h-14 px-3.5 flex items-center justify-between shrink-0">
        <button
          type="button"
          onClick={onClose}
          aria-label="Back"
          className="w-9 h-9 rounded-full hover:bg-white/15 flex items-center justify-center cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h2 className="text-[17px] font-extrabold tracking-tight drop-shadow">
          {tierCfg.label}
        </h2>
        <button
          type="button"
          onClick={() => setHelpOpen(true)}
          aria-label="Gacha Rules"
          className="w-9 h-9 rounded-full hover:bg-white/15 flex items-center justify-center cursor-pointer"
        >
          <HelpCircle className="w-5 h-5" />
        </button>
      </header>

      {/* Currency Bar (User's Own Lio Coin Account + Gacha Card pills) */}
      <div className="relative z-10 flex items-center justify-between gap-2 px-4 shrink-0">
        <button
          type="button"
          onClick={openTopUp}
          className="h-8 pl-2.5 pr-1.5 rounded-full bg-black/30 backdrop-blur-sm flex items-center gap-1.5 text-xs font-bold tabular-nums cursor-pointer"
        >
          <LioCoinIcon size="xs" />
          <span className="text-white/90">My Lio Coin</span>
          <span className="text-[#FDE047] font-extrabold ml-0.5">
            {userCoins.toLocaleString()}
          </span>
          <span className="w-5 h-5 rounded-full bg-[#22C55E] text-[#052E16] flex items-center justify-center text-xs font-black ml-0.5">
            +
          </span>
        </button>

        <div className="h-8 pl-3 pr-2.5 rounded-full bg-black/30 backdrop-blur-sm flex items-center gap-1.5 text-xs font-bold tabular-nums">
          <span>🎟️</span>
          <span className="text-white/90">Gacha Card</span>
          <span className="text-[#FDE047] font-extrabold ml-0.5">{gachaCards}</span>
        </div>
      </div>

      {/* Tier Pills */}
      <div className="relative z-10 flex items-center justify-center gap-2 mt-2.5 px-4 shrink-0">
        {(['medium', 'advanced', 'super'] as const).map((t) => {
          const cfg = GACHA_TIERS[t];
          const active = tier === t;
          const isUnlocked = family.level >= cfg.minLevel;
          return (
            <button
              key={t}
              type="button"
              onClick={() => setTier(t)}
              className={`px-3 py-1 rounded-full text-[11px] font-extrabold transition-all cursor-pointer ${
                active
                  ? 'bg-[#FDE047] text-[#1E3A8A] shadow'
                  : 'bg-black/25 text-white/85 hover:bg-black/40'
              }`}
            >
              {t === 'medium' ? 'Medium' : t === 'advanced' ? 'Advanced' : 'Super'}
              {!isUnlocked && <span className="ml-1 opacity-75">Lv.{cfg.minLevel}</span>}
            </button>
          );
        })}
      </div>

      {/* Main Rectangular Arcade Capsule Machine (Exact match to video!) */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 pb-20">
        <div className="w-full max-w-[330px] relative select-none">
          {/* Top Gold Canopy Marquee + Center Star */}
          <div className="relative mx-auto w-[92%] h-11 rounded-t-[26px] bg-gradient-to-b from-[#60A5FA] via-[#38BDF8] to-[#0284C7] border-[3px] border-[#FDE047] shadow-lg flex items-center justify-between px-4 z-10">
            {[0, 1, 2, 3, 4].map((b) => (
              <span
                key={`l${b}`}
                className="w-2.5 h-2.5 rounded-full bg-[#FEF08A] shadow-[0_0_8px_#FDE047] animate-gacha-bulb"
                style={{ animationDelay: `${b * 140}ms` }}
              />
            ))}
            {/* Center 3D Yellow Star */}
            <div className="absolute left-1/2 -top-4 -translate-x-1/2 w-12 h-12 flex items-center justify-center drop-shadow-[0_4px_6px_rgba(0,0,0,0.3)] text-[42px] leading-none">
              ⭐
            </div>
            {[0, 1, 2, 3, 4].map((b) => (
              <span
                key={`r${b}`}
                className="w-2.5 h-2.5 rounded-full bg-[#FEF08A] shadow-[0_0_8px_#FDE047] animate-gacha-bulb"
                style={{ animationDelay: `${(b + 2) * 140}ms` }}
              />
            ))}
          </div>

          {/* Wide Rectangular Glass Showcase with Two-Tone Striped Capsules */}
          <div className="relative mx-auto w-[86%] h-[142px] bg-gradient-to-b from-[#E0F2FE]/80 via-[#BAE6FD]/55 to-[#38BDF8]/45 border-x-[6px] border-[#E2E8F0] overflow-hidden shadow-inner">
            {/* Soft glass sheen diagonal */}
            <div className="absolute -left-6 -top-4 w-20 h-44 bg-white/35 rotate-[18deg] pointer-events-none z-10" />
            <div className="absolute right-6 -top-4 w-8 h-44 bg-white/25 rotate-[18deg] pointer-events-none z-10" />

            {/* White floor shelf inside glass */}
            <div className="absolute bottom-0 inset-x-0 h-6 bg-gradient-to-t from-white/75 to-transparent" />

            {/* Bouncing Striped Capsules */}
            {CAPSULE_BALLS.map((ball, idx) => (
              <div
                key={`${idx}_${spinning ? spinSeq : 'idle'}`}
                className={`absolute w-[46px] h-[46px] rounded-full bg-gradient-to-br ${ball.bg} border-2 border-white/85 shadow-md overflow-hidden ${
                  spinning ? ball.anim : ''
                }`}
                style={{
                  left: ball.left,
                  bottom: ball.bottom,
                  animationDelay: spinning ? ball.delay : '0ms',
                }}
              >
                {/* White capsule seam band */}
                <div
                  className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-[10px] -rotate-[22deg] opacity-90"
                  style={{ backgroundColor: ball.stripe }}
                />
                {/* Glossy highlight dot */}
                <div className="absolute top-1.5 left-2 w-3 h-2 rounded-full bg-white/70 rotate-[-25deg]" />
              </div>
            ))}
          </div>

          {/* Cyan Divider Bar */}
          <div className="mx-auto w-[96%] h-4 rounded-full bg-gradient-to-b from-[#FDE047] via-[#FACC15] to-[#CA8A04] border border-white/70 shadow z-10 relative" />

          {/* Lower Arcade Cabinet Housing */}
          <div className="mx-auto w-full rounded-b-[24px] rounded-t-[8px] bg-gradient-to-b from-[#38BDF8] via-[#2563EB] to-[#1D4ED8] border-x-[4px] border-b-[6px] border-[#93C5FD] shadow-[0_18px_36px_rgba(0,0,0,0.42)] px-4 pt-5 pb-5">
            <div className="grid grid-cols-3 gap-2 items-center">
              {/* Left Dispenser Window with Striped Awning */}
              <div className="flex flex-col items-center">
                <div className="w-20 h-20 rounded-xl bg-gradient-to-b from-[#1E3A8A] to-[#0F172A] border-[3px] border-[#93C5FD] relative overflow-hidden flex flex-col justify-between shadow-inner">
                  {/* Red & Yellow Striped Awning */}
                  <div className="h-5 w-full flex shrink-0">
                    {[0, 1, 2, 3, 4].map((s) => (
                      <div
                        key={s}
                        className={`flex-1 h-full rounded-b-full ${
                          s % 2 === 0 ? 'bg-[#EF4444]' : 'bg-[#FACC15]'
                        }`}
                      />
                    ))}
                  </div>
                  <div className="text-center pb-1.5 text-[24px] leading-none">
                    {spinning ? '🎊' : '🎁'}
                  </div>
                </div>
                <span className="mt-1.5 px-2 py-0.5 rounded-full bg-[#1E40AF]/80 text-[9px] font-bold text-[#DBEAFE] whitespace-nowrap">
                  {freeAvailable ? 'Free once a day' : 'Daily Free Used'}
                </span>
              </div>

              {/* Center Roll x1 Glossy Gold Star Button */}
              <button
                type="button"
                disabled={!unlocked || spinning}
                onClick={() => startDraw(1)}
                className="flex flex-col items-center gap-1 group cursor-pointer disabled:opacity-55"
              >
                <span className="w-[74px] h-[74px] rounded-full bg-gradient-to-b from-[#FEF08A] via-[#FACC15] to-[#D97706] border-[4px] border-white shadow-[0_6px_0_#92400E,0_10px_20px_rgba(0,0,0,0.3)] group-active:translate-y-1 flex items-center justify-center transition-transform">
                  <span className="w-11 h-11 rounded-full bg-gradient-to-b from-[#FDE047] to-[#F59E0B] border-2 border-[#FEF9C3] flex items-center justify-center text-2xl drop-shadow">
                    ⭐
                  </span>
                </span>
                <span className="text-xs font-extrabold leading-tight drop-shadow">Roll ×1</span>
                <span className="text-[10px] font-bold text-[#FEF08A] whitespace-nowrap leading-none">
                  {freeAvailable
                    ? 'Free'
                    : canRoll1Card
                      ? '2 Gacha Cards'
                      : `${tierCfg.fundCost} Lio Coin`}
                </span>
              </button>

              {/* Right Roll x10 Glossy Sky-Blue Star Button */}
              <button
                type="button"
                disabled={!unlocked || spinning}
                onClick={() => startDraw(10)}
                className="flex flex-col items-center gap-1 group cursor-pointer disabled:opacity-55"
              >
                <span className="w-[74px] h-[74px] rounded-full bg-gradient-to-b from-[#BAE6FD] via-[#38BDF8] to-[#0284C7] border-[4px] border-white shadow-[0_6px_0_#075985,0_10px_20px_rgba(0,0,0,0.3)] group-active:translate-y-1 flex items-center justify-center transition-transform">
                  <span className="w-11 h-11 rounded-full bg-gradient-to-b from-[#FDE047] to-[#F59E0B] border-2 border-[#FEF9C3] flex items-center justify-center text-2xl drop-shadow">
                    ⭐
                  </span>
                </span>
                <span className="text-xs font-extrabold leading-tight drop-shadow">Roll ×10</span>
                <span className="text-[10px] font-bold text-[#DBEAFE] whitespace-nowrap leading-none">
                  {canRoll10Card ? '18 Gacha Cards' : `${tierCfg.fundCost * 9} Lio Coin`}
                </span>
              </button>
            </div>
          </div>

          {/* Base Silver Platform */}
          <div className="mx-auto w-[90%] h-3 rounded-b-xl bg-gradient-to-b from-[#CBD5E1] to-[#64748B] shadow-md" />
        </div>

        {!unlocked && (
          <div className="mt-4 px-4 py-2 rounded-full bg-black/40 text-xs font-bold">
            Upgrade Family to Lv.{tierCfg.minLevel} to unlock {tierCfg.label}.
          </div>
        )}
      </div>

      {/* Bottom Dark Navy Reward Preview Bar (Exact match to video!) */}
      <div
        className={`fixed inset-x-0 bottom-0 z-20 bg-[#0B1E47] border-t border-[#3B82F6]/40 transition-all duration-300 flex flex-col ${
          previewOpen ? 'h-[62vh]' : 'h-[126px]'
        }`}
      >
        <button
          type="button"
          onClick={() => setPreviewOpen((v) => !v)}
          className="px-4 py-2.5 flex items-center justify-between text-xs font-extrabold border-b border-white/10 shrink-0 cursor-pointer"
        >
          <span className="flex items-center gap-1.5 text-white">
            Reward Preview
            {previewOpen ? (
              <ChevronDown className="w-4 h-4 text-[#93C5FD]" />
            ) : (
              <ChevronUp className="w-4 h-4 text-[#93C5FD]" />
            )}
          </span>
          <span className="flex items-center gap-1 text-[#CBD5E1] font-bold text-[11px]">
            Service Fee
            <Wallet className="w-3.5 h-3.5 text-[#FBBF24]" />
            <span className="text-[#FDE047]">{tierCfg.serviceFee}/day</span>
          </span>
        </button>

        {/* Scrollable 4-Column Dark Reward Grid */}
        <div className="flex-1 overflow-y-auto px-3 py-2.5 space-y-3">
          <div className="grid grid-cols-4 gap-2">
            {mainRewards.map((r) => (
              <RewardPreviewTile key={r.id} item={r} />
            ))}
          </div>

          {previewOpen && (
            <div className="space-y-2 pt-1">
              <p className="text-center text-xs font-extrabold text-[#E2E8F0]">
                These rewards will be added to Super Gacha
              </p>
              <div className="grid grid-cols-4 gap-2">
                {superRewards.map((r) => (
                  <RewardPreviewTile key={r.id} item={r} />
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Help Rules Popup */}
      {helpOpen && (
        <div
          className="fixed inset-0 z-[60] bg-black/65 flex items-center justify-center p-4"
          onClick={() => setHelpOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs rounded-3xl bg-white text-[#1E1E2E] p-5 space-y-3 shadow-2xl"
          >
            <h3 className="text-base font-extrabold text-center">Family Gacha Rules</h3>
            <div className="space-y-1.5 text-xs text-[#475569] leading-relaxed">
              <p>• 1 Free <strong>Roll ×1</strong> every day!</p>
              <p>• Roll ×1 uses 2 Gacha Cards or {tierCfg.fundCost} Lio Coin from your account.</p>
              <p>• Roll ×10 gives 10% discount (18 Gacha Cards or {tierCfg.fundCost * 9} Lio Coin).</p>
              <p>• Gifts go to your Gift Package, cosmetics go to Inventory, Barriers go to your Family, and Steal Attempts go to your account.</p>
            </div>
            <button
              type="button"
              onClick={() => setHelpOpen(false)}
              className="w-full min-h-[40px] rounded-full bg-[#29B6F6] text-white text-sm font-extrabold cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}

      {/* White "You got" Result Modal (Exact match to video!) */}
      {wonList && (
        <div
          className="fixed inset-0 z-[60] bg-black/60 flex items-center justify-center p-4"
          onClick={() => setWonList(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[330px] rounded-3xl bg-white text-[#1E1E2E] p-6 text-center space-y-4 shadow-2xl animate-gacha-pop"
          >
            <h3 className="text-xl font-extrabold text-[#1E293B]">You got</h3>

            {wonList.length === 1 ? (
              <div className="flex flex-col items-center gap-2 py-1">
                <div className="relative w-24 h-24 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-center text-5xl shadow-inner">
                  {wonList[0].category === 'silver_coin' ? (
                    <SilverFamilyCoinIcon size="xl" />
                  ) : wonList[0].category === 'lio_coin' ? (
                    <LioCoinIcon size="xl" />
                  ) : (
                    wonList[0].emoji
                  )}
                  <span className="absolute -bottom-2 inset-x-2 px-1.5 py-0.5 rounded-full bg-[#475569] text-white text-[9px] font-bold truncate">
                    {GACHA_CATEGORY_LABELS[wonList[0].category]}
                  </span>
                </div>
                <p className="text-sm font-bold text-[#334155] mt-2">
                  {wonList[0].name}{' '}
                  {wonList[0].category === 'silver_coin' || wonList[0].category === 'lio_coin'
                    ? `+${wonList[0].amount}`
                    : wonList[0].amount > 1
                      ? `×${wonList[0].amount}`
                      : ''}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-5 gap-2 max-h-[220px] overflow-y-auto py-1">
                {wonList.map((item, idx) => (
                  <div
                    key={`${item.id}_${idx}`}
                    className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-1.5 flex flex-col items-center"
                  >
                    <div className="h-9 flex items-center justify-center text-2xl">
                      {item.category === 'silver_coin' ? (
                        <SilverFamilyCoinIcon size="md" />
                      ) : item.category === 'lio_coin' ? (
                        <LioCoinIcon size="md" />
                      ) : (
                        item.emoji
                      )}
                    </div>
                    <span className="text-[8px] font-bold text-[#334155] line-clamp-1 leading-tight mt-0.5">
                      {item.name.split(' ')[0]}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => setWonList(null)}
              className="w-full min-h-[44px] rounded-full bg-gradient-to-r from-[#29B6F6] to-[#0284C7] text-white text-sm font-extrabold shadow-md cursor-pointer"
            >
              OK
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function RewardPreviewTile({ item }: { item: GachaRewardItem }) {
  return (
    <div className="rounded-xl bg-[#10295B] border border-[#3B82F6]/30 p-1.5 flex flex-col items-center text-center relative">
      <div className="w-12 h-12 rounded-xl bg-[#0A1D44] flex items-center justify-center text-2xl relative">
        {item.category === 'silver_coin' ? (
          <SilverFamilyCoinIcon size="lg" />
        ) : item.category === 'lio_coin' ? (
          <LioCoinIcon size="lg" />
        ) : (
          item.emoji
        )}
        <span className="absolute -bottom-1 inset-x-0.5 px-1 py-[1px] rounded bg-[#1E3A8A] border border-white/15 text-[7px] font-bold text-[#E0F2FE] truncate">
          {GACHA_CATEGORY_LABELS[item.category]}
        </span>
      </div>
      <p className="text-[9px] font-semibold text-[#E2E8F0] leading-tight mt-2 line-clamp-2">
        {item.name}
      </p>
    </div>
  );
}

interface StealModalProps {
  family: FamilyState;
  stealAttempts: number;
  rivals: FamilyRivalState[];
  onClose: () => void;
  onSteal: (rivalId: string) => void;
  onBuyAttempt: () => void;
}

export function FamilyStealModal({
  family,
  stealAttempts,
  rivals,
  onClose,
  onSteal,
  onBuyAttempt,
}: StealModalProps) {
  const attempts = stealAttempts;
  const silver = family.familyCoins ?? 0;
  const [infoOpen, setInfoOpen] = useState(false);

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md h-[88vh] sm:h-[82vh] bg-white text-[#1E1E2E] rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden shadow-2xl"
      >
        <header className="h-14 px-3.5 border-b border-[#F1F2F6] flex items-center justify-between shrink-0">
          <button
            type="button"
            onClick={onClose}
            aria-label="Back"
            className="w-9 h-9 rounded-full hover:bg-[#F3F4F6] flex items-center justify-center text-[#374151] cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h3 className="text-[17px] font-bold text-[#1E1E2E]">Steal</h3>
          <button
            type="button"
            onClick={() => setInfoOpen((v) => !v)}
            aria-label="Steal Help"
            className="w-9 h-9 rounded-full hover:bg-[#F3F4F6] flex items-center justify-center text-[#374151] cursor-pointer"
          >
            <HelpCircle className="w-5 h-5" />
          </button>
        </header>

        {infoOpen && (
          <div className="px-4 py-2.5 bg-[#EFF6FF] border-b border-[#DBEAFE] text-[11px] text-[#1E40AF] flex items-center justify-between gap-2">
            <span>Break rival Barrier (-1) or raid their Family Fund when Barrier is 0!</span>
            <button
              type="button"
              onClick={onBuyAttempt}
              className="px-2.5 py-1 rounded-full bg-[#1E293B] text-white text-[10px] font-bold flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <SilverFamilyCoinIcon size="xs" />
              <span>+1 (40)</span>
            </button>
          </div>
        )}

        <div className="px-4 py-3 flex items-center justify-between border-b border-[#F1F2F6] shrink-0">
          <span className="text-sm font-medium text-[#6B7280]">Select Target</span>
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-[#6B7280] tabular-nums">
              Attempts: <strong className="text-[#1E1E2E]">{attempts}</strong>
            </span>
            <button
              type="button"
              onClick={onBuyAttempt}
              title={`Buy +1 attempt (You have ${silver} silver Family Lio Coin)`}
              className="px-2 py-0.5 rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[10px] font-extrabold text-[#334155] flex items-center gap-1 cursor-pointer"
            >
              <SilverFamilyCoinIcon size="xs" />
              <span>+1</span>
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-[#F5F6FA] px-4">
          {rivals.length === 0 ? (
            <div className="py-16 px-4 text-center space-y-2.5">
              <div className="w-14 h-14 mx-auto rounded-full bg-[#F1F5F9] text-[#64748B] flex items-center justify-center">
                <Shield className="w-7 h-7" />
              </div>
              <p className="text-sm font-extrabold text-[#1E1E2E]">Abhi koi aur Family nahi hai</p>
              <p className="text-xs text-[#6B7280] max-w-[260px] mx-auto leading-relaxed">
                Jab doosri real families banengi tab wo yahan Steal list me show hongi.
              </p>
            </div>
          ) : (
            rivals.map((r) => (
              <div
                key={r.id}
                className="py-3.5 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-13 h-13 rounded-full flex flex-col items-center justify-center text-white font-extrabold shrink-0 shadow ring-2 ring-[#E2E8F0]"
                    style={{ background: `linear-gradient(135deg, ${r.crestFrom}, ${r.crestTo})` }}
                  >
                    <span className="text-[11px] leading-none">{r.tag}</span>
                    <span className="text-[8px] opacity-90 mt-0.5">🛡️ {r.barrier}</span>
                  </div>
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <p className="text-[15px] font-extrabold text-[#1E1E2E] truncate">
                        {r.name}
                      </p>
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#10B981] text-white text-[10px] font-bold shrink-0">
                        <Shield className="w-2.5 h-2.5" />
                        {r.level}
                      </span>
                    </div>
                    <p className="text-xs text-[#6B7280] truncate">
                      Leader: {r.leaderName || r.code} · 🛡️ {r.barrier} · 💰 {r.fund.toLocaleString()}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={attempts <= 0}
                  onClick={() => onSteal(r.id)}
                  className="min-w-[82px] h-9 px-4 rounded-full border border-[#2DD4BF] text-[#0D9488] hover:bg-[#F0FDFA] disabled:opacity-40 text-xs font-bold shrink-0 cursor-pointer transition-colors"
                >
                  Steal
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

interface ShopModalProps {
  family: FamilyState;
  onClose: () => void;
  onBuy: (item: FamilyShopItem) => void;
}

export function FamilyShopModal({ family, onClose, onBuy }: ShopModalProps) {
  const [cat, setCat] = useState<'all' | 'item' | 'chest' | 'cosmetic'>('all');
  const silver = family.familyCoins ?? 0;
  const items =
    cat === 'all' ? FAMILY_SHOP_ITEMS : FAMILY_SHOP_ITEMS.filter((i) => i.category === cat);

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[86vh] bg-white text-[#1E1E2E] rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden shadow-2xl"
      >
        <header className="px-5 py-3.5 border-b border-[#EEF0F4] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <SilverFamilyCoinIcon size="md" />
            <h3 className="text-base font-extrabold">Family Shop</h3>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="px-2.5 py-1 rounded-full bg-[#F1F5F9] text-xs font-extrabold flex items-center gap-1 tabular-nums">
              <SilverFamilyCoinIcon size="xs" />
              {silver.toLocaleString()}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-[#F3F4F6] flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        <div className="flex items-center gap-1.5 px-4 py-2.5 border-b border-[#F1F2F6]">
          {(['all', 'item', 'chest', 'cosmetic'] as const).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCat(c)}
              className={`px-3 py-1 rounded-full text-xs font-bold capitalize cursor-pointer ${
                cat === c ? 'bg-[#1E293B] text-white' : 'bg-[#F1F5F9] text-[#475569]'
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-4 grid grid-cols-2 gap-2.5">
          {items.map((item) => {
            const canAfford = silver >= item.silverPrice;
            return (
              <div
                key={item.id}
                className="rounded-2xl border border-[#E2E8F0] bg-[#FAFBFD] p-3 flex flex-col justify-between gap-2.5"
              >
                <div className="text-center space-y-1">
                  <div className="w-12 h-12 mx-auto rounded-2xl bg-gradient-to-br from-[#F1F5F9] to-[#E2E8F0] flex items-center justify-center text-2xl">
                    {item.emoji}
                  </div>
                  <p className="text-xs font-extrabold leading-tight line-clamp-1">
                    {item.name}
                  </p>
                  <p className="text-[10px] text-[#64748B] line-clamp-2">{item.desc}</p>
                </div>
                <button
                  type="button"
                  disabled={!canAfford}
                  onClick={() => onBuy(item)}
                  className="min-h-[34px] w-full rounded-full bg-gradient-to-r from-[#475569] to-[#1E293B] disabled:opacity-40 text-white text-xs font-extrabold flex items-center justify-center gap-1 cursor-pointer tabular-nums"
                >
                  <SilverFamilyCoinIcon size="xs" />
                  <span>{item.silverPrice}</span>
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function FamilyBenefitsModal({ onClose }: { onClose: () => void }) {
  const [section, setSection] = useState<'levels' | 'weekly' | 'authority' | 'rules'>('levels');

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/65 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[88vh] bg-[#2D1B4E] text-white rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden shadow-2xl border border-[#F5B731]/40"
      >
        <header className="px-5 py-3.5 border-b border-white/15 flex items-center justify-between bg-gradient-to-r from-[#4C1D95] to-[#6D28D9]">
          <h3 className="text-base font-extrabold text-[#FDE047] flex items-center gap-2">
            <Sparkles className="w-4 h-4" />
            Family Benefits &amp; Rules
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        <div className="flex items-center gap-1.5 px-4 py-2.5 bg-black/20 overflow-x-auto no-scrollbar">
          {(
            [
              { id: 'levels', label: 'Lv 1–12 Table' },
              { id: 'weekly', label: 'Weekly Chests' },
              { id: 'authority', label: 'Authority' },
              { id: 'rules', label: 'Rules & Costs' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSection(t.id)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap cursor-pointer ${
                section === t.id ? 'bg-[#FDE047] text-[#2D1B4E]' : 'bg-white/10 text-white/80'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
          {section === 'levels' && (
            <div className="rounded-2xl overflow-hidden border border-[#F5B731]/30">
              <div className="grid grid-cols-12 bg-[#5B21B6] px-2.5 py-2 font-extrabold text-[#FDE047] text-[10px]">
                <span className="col-span-2">Lvl</span>
                <span className="col-span-2">Act.</span>
                <span className="col-span-2">Fund</span>
                <span className="col-span-2">Cap</span>
                <span className="col-span-4">Rewards</span>
              </div>
              <div className="divide-y divide-white/10 bg-[#3B2261]">
                {FAMILY_LEVEL_TABLE.map((row) => (
                  <div key={row.level} className="grid grid-cols-12 px-2.5 py-2 items-center gap-1 text-[10px]">
                    <span className="col-span-2 font-extrabold text-[#FDE047]">Lv.{row.level}</span>
                    <span className="col-span-2 tabular-nums">{row.activenessLabel}</span>
                    <span className="col-span-2 tabular-nums text-[#FCD34D]">{row.fundLabel}</span>
                    <span className="col-span-2 tabular-nums text-[#A5F3FC]">{row.maxMembers}</span>
                    <span className="col-span-4 text-white/90 leading-tight">{row.rewards}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {section === 'weekly' && (
            <div className="space-y-2.5">
              <p className="text-white/85">
                Weekly Activeness refreshes every Sunday. Reach milestones to unlock chests in Treasury:
              </p>
              <div className="rounded-2xl overflow-hidden border border-[#F5B731]/30 divide-y divide-white/10 bg-[#3B2261]">
                {WEEKLY_ACTIVENESS_MILESTONES.map((m) => (
                  <div key={m.target} className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                    <div>
                      <span className="font-extrabold text-[#FDE047]">{m.label}</span>
                      {m.minLevel > 1 && (
                        <span className="ml-1.5 px-1.5 py-0.5 rounded bg-[#9333EA] text-[9px] font-bold">
                          Lv.{m.minLevel}+
                        </span>
                      )}
                    </div>
                    <span className="text-white/90 text-right">{m.rewardText}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {section === 'authority' && (
            <div className="rounded-2xl overflow-hidden border border-[#F5B731]/30">
              <div className="grid grid-cols-12 bg-[#5B21B6] px-2.5 py-2 font-extrabold text-[#FDE047] text-[10px]">
                <span className="col-span-4">Permission</span>
                <span className="col-span-2 text-center">Lead</span>
                <span className="col-span-2 text-center">Dep.</span>
                <span className="col-span-2 text-center">Adm.</span>
                <span className="col-span-2 text-center">Mem.</span>
              </div>
              <div className="divide-y divide-white/10 bg-[#3B2261]">
                {AUTHORITY_MATRIX.map((r) => (
                  <div key={r.label} className="grid grid-cols-12 px-2.5 py-2 items-center text-[10px]">
                    <span className="col-span-4 pr-1 leading-tight">{r.label}</span>
                    <span className="col-span-2 flex justify-center">
                      {r.leader ? <Check className="w-3.5 h-3.5 text-[#4ADE80]" /> : '—'}
                    </span>
                    <span className="col-span-2 flex justify-center">
                      {r.deputy ? <Check className="w-3.5 h-3.5 text-[#4ADE80]" /> : '—'}
                    </span>
                    <span className="col-span-2 flex justify-center">
                      {r.admin ? <Check className="w-3.5 h-3.5 text-[#4ADE80]" /> : '—'}
                    </span>
                    <span className="col-span-2 flex justify-center">
                      {r.member ? <Check className="w-3.5 h-3.5 text-[#4ADE80]" /> : '—'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {section === 'rules' && (
            <div className="space-y-3">
              <div className="rounded-2xl bg-[#3B2261] p-3.5 space-y-1.5 border border-white/10">
                <p className="font-extrabold text-[#FDE047] flex items-center gap-1.5">
                  <Heart className="w-3.5 h-3.5 text-[#2DD4BF]" /> How to Earn Activeness
                </p>
                <p>• Gift in Family Group: 1 Activeness per 20 Lio Coin (e.g. 200 Lio Coin = +10 Activeness).</p>
                <p>• Cheer button: +50 Activeness (no daily limit).</p>
                <p>• Donate Lio Coin: 1 Activeness per 50 Lio Coin (no limit).</p>
                <p>• Complete Family Tasks to earn Silver Family Lio Coin, Fund &amp; Growth.</p>
              </div>
              <div className="rounded-2xl bg-[#3B2261] p-3.5 space-y-1.5 border border-white/10">
                <p className="font-extrabold text-[#FDE047]">Daily Fund Costs (02:00 AM)</p>
                {FAMILY_DAILY_COSTS.map((c) => (
                  <div key={c.category} className="flex justify-between text-[11px]">
                    <span className="text-white/85">{c.category}</span>
                    <span className="font-bold text-[#FCD34D]">{c.cost}</span>
                  </div>
                ))}
              </div>
              <div className="rounded-2xl bg-[#3B2261] p-3.5 border border-white/10 text-[11px] text-white/85">
                <p className="font-extrabold text-[#FDE047] mb-1">Chest Expiry</p>
                Unclaimed chests expire after 7 days and return automatically to the Leader&apos;s Bag.
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
