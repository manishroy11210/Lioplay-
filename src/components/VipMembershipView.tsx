import { useState } from 'react';
import {
  ArrowLeft,
  Award,
  Check,
  Cloud,
  Crown,
  Gift,
  IdCard,
  Megaphone,
  MessageSquare,
  Palette,
  Radio,
  Shield,
  ShieldAlert,
  Sparkles,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import { getVipLevel, VIP_PLANS, type UserExtras, type VipPlan } from '../lib/shopCatalog';
import { playWinFanfare } from '../lib/sound';
import type { UserAccount } from '../types';
import { LioCoinIcon } from './LioCoinIcon';

interface VipMembershipViewProps {
  user: UserAccount | null;
  extras: UserExtras;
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
  { id: 'upgrades', title: 'Faster Upgrades', sub: 'Unlocks at VIP1', minVip: 1, icon: TrendingUp },
  { id: 'room', title: 'VIP Room', sub: 'Spotlight voice rooms', minVip: 1, icon: Radio },
  { id: 'bubble', title: 'Chat Bubble', sub: 'Exclusive chat styles', minVip: 1, icon: MessageSquare },
  { id: 'badge', title: 'VIP Badge', sub: 'Special V1–V12 shield', minVip: 1, icon: Shield },
  { id: 'color', title: 'Nickname Color', sub: 'Stand out in room chat', minVip: 1, icon: Palette },
  { id: 'roaming', title: 'Chat Roaming', sub: 'Cloud sync 180 days', minVip: 1, icon: Cloud },
  { id: 'entrance', title: 'Entrance Effect', sub: 'Unlocks at VIP2', minVip: 2, icon: Sparkles },
  { id: 'gifts', title: 'VIP Gifts', sub: 'Unlocks at VIP3', minVip: 3, icon: Gift },
  { id: 'notice', title: 'Serverwide Notice', sub: 'Unlocks at VIP5', minVip: 5, icon: Megaphone },
  { id: 'frame', title: 'Advanced Frame', sub: 'Unlocks at VIP6', minVip: 6, icon: Award },
  { id: 'fancyid', title: 'Permanent Fancy ID', sub: 'Unlocks at VIP8', minVip: 8, icon: IdCard },
  { id: 'title', title: 'Exclusive Title', sub: 'Unlocks at VIP8', minVip: 8, icon: Crown },
  { id: 'friends', title: 'More Friends', sub: 'Unlocks at VIP2', minVip: 2, icon: Users },
  { id: 'mute', title: 'Mute Protection', sub: 'Unlocks at VIP12', minVip: 12, icon: ShieldAlert },
];

export function VipMembershipView({
  user,
  extras,
  onBack,
  onSignIn,
  onActivateVip,
  onShareToast,
}: VipMembershipViewProps) {
  const [selectedPerk, setSelectedPerk] = useState<PrivilegeItem | null>(null);
  const [subscribeOpen, setSubscribeOpen] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<VipPlan>(VIP_PLANS[0]);
  const [agreed, setAgreed] = useState(true);
  const [giftPreviewIdx, setGiftPreviewIdx] = useState<number>(0);

  const vipLevel = extras.vipActive ? getVipLevel(extras.vipGrowth) : 0;
  const displayLevel = Math.max(1, vipLevel);

  const handleConfirmVip = () => {
    if (!user) {
      onSignIn();
      return;
    }
    if (!agreed) return;
    onActivateVip(selectedPlan);
    playWinFanfare();
    setSubscribeOpen(false);
    onShareToast(`VIP activated (${selectedPlan.label}) · Test Mode!`);
  };

  const vipGiftsPreview = [
    { name: 'Golden Magic Lamp', desc: 'Royal entrance glow & +1,500 Charm', from: '#F5B731', to: '#B45309' },
    { name: 'Neon Super Bike', desc: 'Spotlight room banner & +2,500 Charm', from: '#F472B6', to: '#6D28D9' },
    { name: 'Emerald Lion Crown', desc: 'Exclusive VIP crest & +5,000 Charm', from: '#34D399', to: '#047857' },
  ];

  return (
    <div className="space-y-5 pb-28 md:pb-12 max-w-4xl mx-auto">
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
        <span className="text-xs font-semibold text-[#F5B731]">
          {extras.vipActive ? `VIP ${vipLevel} Active` : 'Not Active'}
        </span>
      </div>

      {/* Top Notice Banner */}
      <div className="rounded-2xl bg-[#3B2A14] border border-[#F5B731]/35 px-4 py-3 text-xs text-[#FFE6A3]">
        {extras.vipActive && extras.vipExpiresAt
          ? `Your Lio Play VIP${vipLevel} privileges are active until ${new Date(extras.vipExpiresAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}.`
          : 'Activate or renew your VIP subscription to unlock exclusive Lio Play privileges.'}
      </div>

      {/* Hero Metallic VIP Tier Card */}
      <section className="rounded-3xl bg-gradient-to-br from-[#3D3124] via-[#2B221D] to-[#1A1318] border border-[#E5B869]/40 p-5 sm:p-6 space-y-5 shadow-xl">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-14 h-14 rounded-full overflow-hidden ring-2 ring-[#F5B731]/80 bg-[#1B1218] flex items-center justify-center shrink-0">
              {user?.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName}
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
              <p className="text-xs text-[#C9C3D1] tabular-nums">
                Growth {extras.vipGrowth.toLocaleString()} pts
              </p>
            </div>
          </div>

          <div className="h-14 px-4 rounded-2xl bg-gradient-to-br from-[#FDE68A] via-[#F5B731] to-[#B45309] flex items-center justify-center shadow-lg shrink-0">
            <span className="font-display text-2xl font-extrabold text-[#1B1209]">
              V{displayLevel}
            </span>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs tabular-nums text-[#E5B869]">
            <span>V{displayLevel}</span>
            <span>{extras.vipActive ? 'Privilege Active' : 'Activate VIP to unlock'}</span>
            <span>V{Math.min(12, displayLevel + 1)}</span>
          </div>
          <div className="h-2 rounded-full bg-black/40 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#F5B731] to-[#FDE68A]"
              style={{ width: `${Math.min(100, Math.max(8, (extras.vipGrowth % 1000) / 10))}%` }}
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
            onClick={() => (user ? setSubscribeOpen(true) : onSignIn())}
            className="min-h-[46px] rounded-full bg-gradient-to-r from-[#F5B731] to-[#E09F3E] text-[#140E07] text-sm font-bold cursor-pointer"
          >
            {extras.vipActive ? 'Renew VIP' : 'Activate VIP'}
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
            className="w-full max-w-sm rounded-3xl bg-[#22171D] border border-[#D4A14E]/35 p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#F7F5F0]">
                {selectedPerk.title}
              </h3>
              <button
                onClick={() => setSelectedPerk(null)}
                aria-label="Close preview"
                className="min-h-[36px] min-w-[36px] rounded-xl bg-white/8 flex items-center justify-center text-[#A9A4B2] cursor-pointer"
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
              <div className="space-y-2 text-xs">
                <p className="text-[#A9A4B2]">Daily Charm experience caps for active VIPs:</p>
                {[
                  ['VIP1', '800', '350', '350'],
                  ['VIP2', '1,200', '400', '400'],
                  ['VIP3', '1,700', '450', '450'],
                  ['VIP5', '2,300', '500', '500'],
                ].map(([t, v, f, g]) => (
                  <div key={t} className="grid grid-cols-4 gap-1 rounded-xl bg-[#160F15] px-3 py-2 text-center tabular-nums">
                    <span className="font-bold text-[#F5B731] text-left">{t}</span>
                    <span className="text-[#EAE6F0]">{v}</span>
                    <span className="text-[#EAE6F0]">{f}</span>
                    <span className="text-[#EAE6F0]">{g}</span>
                  </div>
                ))}
                <p className="text-[10px] text-[#A9A4B2] text-center">
                  Columns: Voice Room · Friends · Gifts
                </p>
              </div>
            )}

            {selectedPerk.id === 'bubble' && (
              <div className="space-y-2.5">
                {[
                  { label: 'VIP1', bg: 'from-[#38BDF8] to-[#0284C7]' },
                  { label: 'VIP3', bg: 'from-[#F5B731] to-[#D97706]' },
                  { label: 'VIP5', bg: 'from-[#F472B6] to-[#BE185D]' },
                  { label: 'VIP7', bg: 'from-[#34D399] to-[#047857]' },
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

            {selectedPerk.id === 'badge' && (
              <div className="grid grid-cols-2 gap-2.5">
                {[
                  ['V1–V2', 'from-[#94A3B8] to-[#475569]'],
                  ['V3–V4', 'from-[#38BDF8] to-[#1D4ED8]'],
                  ['V5–V6', 'from-[#34D399] to-[#047857]'],
                  ['V7–V8', 'from-[#A78BFA] to-[#6D28D9]'],
                  ['V9–V10', 'from-[#F45B69] to-[#9F1239]'],
                  ['V11–V12', 'from-[#FDE047] to-[#B45309]'],
                ].map(([label, grad]) => (
                  <div
                    key={label}
                    className={`rounded-xl p-3 bg-gradient-to-r ${grad} text-center text-xs font-bold text-white shadow`}
                  >
                    {label}
                  </div>
                ))}
              </div>
            )}

            {selectedPerk.id === 'color' && (
              <div className="space-y-2.5 text-xs">
                {[
                  { tier: 'VIP1–5', label: 'Eye-catching Crimson', color: 'text-[#FB7185]' },
                  { tier: 'VIP6–10', label: 'Royal Gold', color: 'text-[#F5B731]' },
                  { tier: 'VIP11–12', label: 'Emerald Legend', color: 'text-[#34D399]' },
                ].map((c) => (
                  <div key={c.tier} className="rounded-xl bg-[#160F15] p-3 flex items-center justify-between">
                    <span className="text-[#A9A4B2]">{c.tier}</span>
                    <span className={`font-bold ${c.color}`}>{user?.displayName || 'Lio Star'}</span>
                  </div>
                ))}
              </div>
            )}

            {selectedPerk.id === 'entrance' && (
              <div className="space-y-2.5">
                {[
                  { tier: 'VIP2', text: 'Azure Arrival', grad: 'from-[#38BDF8]/80 to-[#1D4ED8]/80' },
                  { tier: 'VIP6', text: 'Royal Amethyst', grad: 'from-[#A78BFA]/85 to-[#6D28D9]/85' },
                  { tier: 'VIP10', text: 'Amber Phoenix', grad: 'from-[#F5B731]/90 to-[#C2410C]/90' },
                  { tier: 'VIP12', text: 'Emerald Lion Entry', grad: 'from-[#34D399]/90 to-[#065F46]/90' },
                ].map((e) => (
                  <div
                    key={e.tier}
                    className={`rounded-full px-4 py-2 bg-gradient-to-r ${e.grad} flex items-center justify-between text-xs font-bold text-white`}
                  >
                    <span>{e.tier}</span>
                    <span>{e.text}</span>
                  </div>
                ))}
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
              className="min-h-[44px] w-full rounded-full bg-[#F5B731] text-[#140E07] text-sm font-bold cursor-pointer"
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
              disabled={!agreed}
              className="min-h-[48px] w-full rounded-full bg-[#F5B731] text-[#140E07] text-sm font-bold disabled:opacity-45 cursor-pointer"
            >
              Activate VIP · ₹{selectedPlan.priceInr.toLocaleString()} (Demo)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
