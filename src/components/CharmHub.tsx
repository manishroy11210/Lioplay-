import { useState } from 'react';
import { Award, Crown, Gift, Sparkles } from 'lucide-react';
import { CHARM_TIERS, getCharmTierInfo, GIFTS, ROYAL_CROWN_IMAGE } from '../lib/catalog';
import type { GiftDefinition, GiftRecord, PublicProfile, UserAccount } from '../types';
import { CharmLevelPill, CharmTierIcon } from './CharmBadge';
import { GiftIcon } from './GiftIcon';
import { LioCoinIcon } from './LioCoinIcon';

interface CharmHubProps {
  user: UserAccount | null;
  leaderboard: PublicProfile[];
  giftsSent: GiftRecord[];
  onSignIn: () => void;
  onQuickBoostGift: (gift: GiftDefinition) => Promise<void>;
}

const SHOWCASE_REPRESENTATIVES = [
  { level: 1, label: 'Star (1-3)' },
  { level: 4, label: 'Diamond (4-6)' },
  { level: 7, label: 'Crown (7-9)' },
  { level: 10, label: 'Ace Crown (10-12)' },
  { level: 13, label: 'Hiro Crown (13-15)' },
  { level: 16, label: 'Legendary (16-18)' },
  { level: 19, label: 'Legendary (19-21)' },
];

export function CharmHub({
  user,
  leaderboard,
  giftsSent,
  onSignIn,
  onQuickBoostGift,
}: CharmHubProps) {
  const [subTab, setSubTab] = useState<'levels' | 'active'>('levels');
  const [boostStatus, setBoostStatus] = useState<string | null>(null);
  const [sendingId, setSendingId] = useState<string | null>(null);

  const charmPoints = user?.charmPoints || 0;
  const tierInfo = getCharmTierInfo(charmPoints);
  void leaderboard;

  const handleBoost = async (gift: GiftDefinition) => {
    if (!user) {
      onSignIn();
      return;
    }
    setBoostStatus(null);
    if (user.coins < gift.coinCost) {
      setBoostStatus(`Need ${gift.coinCost.toLocaleString()} Lio Coin to send ${gift.name}. Top up in Wallet.`);
      return;
    }
    setSendingId(gift.id);
    try {
      await onQuickBoostGift(gift);
      setBoostStatus(`Sent ${gift.name}! +${gift.charmValue.toLocaleString()} Charm added to your profile.`);
    } catch (err) {
      setBoostStatus(err instanceof Error ? err.message : 'Gift failed.');
    } finally {
      setSendingId(null);
    }
  };

  return (
    <div className="space-y-6 pb-24 md:pb-12 max-w-4xl mx-auto">
      {/* Top 2-Tab Bar matching Screenshot 1 & 2 ("Charm Levels" | "Active & Gifts") */}
      <div className="flex items-center justify-center gap-8 border-b border-white/10 pt-1">
        <button
          type="button"
          onClick={() => setSubTab('levels')}
          className={`relative pb-3 text-[17px] font-semibold transition-colors cursor-pointer ${
            subTab === 'levels' ? 'text-[#F7F5F0]' : 'text-[#8B8596] hover:text-[#D5D0DD]'
          }`}
        >
          Charm Levels
          {subTab === 'levels' && (
            <span className="absolute left-1/2 -translate-x-1/2 bottom-0 w-7 h-[3px] rounded-full bg-[#38BDF8]" />
          )}
        </button>
        <button
          type="button"
          onClick={() => setSubTab('active')}
          className={`relative pb-3 text-[17px] font-semibold transition-colors cursor-pointer ${
            subTab === 'active' ? 'text-[#F7F5F0]' : 'text-[#8B8596] hover:text-[#D5D0DD]'
          }`}
        >
          Active &amp; Gifts
          {subTab === 'active' && (
            <span className="absolute left-1/2 -translate-x-1/2 bottom-0 w-7 h-[3px] rounded-full bg-[#38BDF8]" />
          )}
        </button>
      </div>

      {subTab === 'levels' ? (
        <div className="space-y-6">
          {/* 7-Icon Tier Showcase Strip (exact match to Screenshot 1 top card) */}
          <div className="rounded-3xl bg-[#F8FAFC] p-3.5 sm:p-4 shadow-xl border border-white/20">
            <div className="grid grid-cols-7 gap-1.5 sm:gap-3 items-center justify-items-center">
              {SHOWCASE_REPRESENTATIVES.map((rep) => {
                const isCurrentGroup =
                  (rep.level === 1 && tierInfo.current.level >= 1 && tierInfo.current.level <= 3) ||
                  (rep.level === 4 && tierInfo.current.level >= 4 && tierInfo.current.level <= 6) ||
                  (rep.level === 7 && tierInfo.current.level >= 7 && tierInfo.current.level <= 9) ||
                  (rep.level === 10 && tierInfo.current.level >= 10 && tierInfo.current.level <= 12) ||
                  (rep.level === 13 && tierInfo.current.level >= 13 && tierInfo.current.level <= 15) ||
                  (rep.level === 16 && tierInfo.current.level >= 16 && tierInfo.current.level <= 18) ||
                  (rep.level === 19 && tierInfo.current.level >= 19 && tierInfo.current.level <= 21);

                return (
                  <div
                    key={rep.level}
                    className={`w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-white flex items-center justify-center shadow-sm transition-transform ${
                      isCurrentGroup
                        ? 'ring-2 ring-[#38BDF8] scale-110 shadow-md'
                        : 'ring-1 ring-slate-200/80'
                    }`}
                    title={rep.label}
                  >
                    <CharmTierIcon level={rep.level} showNumber={false} size="md" />
                  </div>
                );
              })}
            </div>
          </div>

          {/* Your Current Live Badge & Progress Card */}
          <div className="rounded-3xl bg-[#1A1624] border border-white/10 p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <CharmTierIcon
                  level={tierInfo.current.level}
                  showNumber={tierInfo.current.level > 0}
                  size="lg"
                />
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="font-display text-xl font-bold text-[#F7F5F0]">
                      {tierInfo.current.name}
                    </h2>
                    <CharmLevelPill charmPoints={charmPoints} size="sm" />
                  </div>
                  <p className="text-xs text-[#A9A4B2] tabular-nums">
                    {tierInfo.next
                      ? `Next: ${tierInfo.next.name} at ${tierInfo.next.minCharm.toLocaleString()} Charm`
                      : 'Maximum Legendary Crown 21 reached!'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSubTab('active')}
                className="min-h-[40px] px-4 rounded-full bg-gradient-to-r from-[#8B5CF6] to-[#EC4899] text-white text-xs font-bold whitespace-nowrap cursor-pointer shrink-0 active:scale-95 transition"
              >
                Boost Charm
              </button>
            </div>
            <div className="h-2.5 w-full rounded-full bg-[#0C0B0F] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#38BDF8] via-[#A855F7] to-[#F59E0B] transition-all duration-300"
                style={{ width: `${tierInfo.progressPct}%` }}
              />
            </div>
          </div>

          {/* How to Increase Charm (matching Screenshot 1) */}
          <div className="rounded-3xl bg-white text-slate-900 p-5 sm:p-6 space-y-4 shadow-xl">
            <h2 className="text-lg font-bold text-slate-900">How to Increase Charm</h2>
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-full bg-[#F3E8FF] flex items-center justify-center shrink-0">
                <Gift className="w-6 h-6 text-[#A855F7]" />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900">Receive &amp; Send Gifts</p>
                <p className="text-xs text-slate-500 mt-0.5">
                  1 Charm = 5 Lio Coin (100 Charm = 500 Lio Coin)
                </p>
              </div>
            </div>
          </div>

          {/* Exact 21-Level Charm Icons Table (matching Screenshots 1 & 2) */}
          <div className="rounded-3xl bg-white text-slate-900 p-5 sm:p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Charm Icons</h2>
              <span className="text-xs font-medium text-slate-500">Lv. 1 – Lv. 21</span>
            </div>

            <div className="rounded-2xl overflow-hidden border border-slate-200/80">
              {/* Header */}
              <div className="grid grid-cols-12 bg-[#F1F5F9] px-4 py-3 text-xs font-bold text-slate-700 text-center">
                <span className="col-span-4">Charm</span>
                <span className="col-span-4">Tier</span>
                <span className="col-span-4">Icon</span>
              </div>

              {/* All 21 Levels */}
              <div className="divide-y divide-slate-100">
                {CHARM_TIERS.map((tier, idx) => {
                  const isCurrent = tierInfo.current.level === tier.level;
                  const unlocked = charmPoints >= tier.minCharm;
                  return (
                    <div
                      key={tier.level}
                      className={`grid grid-cols-12 items-center px-4 py-2.5 text-center transition-colors ${
                        isCurrent
                          ? 'bg-[#EFF6FF] ring-1 ring-inset ring-[#38BDF8]'
                          : idx % 2 === 0
                            ? 'bg-white'
                            : 'bg-[#F8FAFC]'
                      }`}
                    >
                      <span
                        className={`col-span-4 text-sm tabular-nums ${
                          unlocked ? 'font-bold text-slate-900' : 'font-medium text-slate-500'
                        }`}
                      >
                        {tier.displayMin || tier.minCharm.toLocaleString()}
                      </span>
                      <span className="col-span-4 text-[11px] font-semibold text-slate-600 truncate">
                        {tier.name}
                      </span>
                      <div className="col-span-4 flex items-center justify-center">
                        <CharmTierIcon level={tier.level} showNumber size="md" />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Profile Badge Pill Effects Showcase (matching Screenshots 3–7!) */}
          <div className="rounded-3xl bg-white text-slate-900 p-5 sm:p-6 space-y-4 shadow-xl">
            <h2 className="text-lg font-bold text-slate-900">Profile Badge Effects</h2>
            <p className="text-xs text-slate-500">
              Your Charm badge pill appears next to your name across profiles and rankings with tier glow effects.
            </p>
            <div className="flex flex-wrap gap-2.5">
              <CharmLevelPill charmPoints={17336} size="md" />
              <CharmLevelPill charmPoints={216123} size="md" />
              <CharmLevelPill charmPoints={851880} size="md" />
              <CharmLevelPill charmPoints={2500000} size="md" />
              <CharmLevelPill charmPoints={8689179} size="md" />
              <CharmLevelPill charmPoints={38962466} size="md" />
              <CharmLevelPill charmPoints={125000000} size="md" />
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-8">
          {/* Charm Rank Hero + Profile Edit */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-7 rounded-3xl bg-[#15131B] p-6 sm:p-8 flex flex-col justify-between gap-6">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <CharmTierIcon
                      level={tierInfo.current.level}
                      showNumber={tierInfo.current.level > 0}
                      size="md"
                    />
                    <p className="text-xs font-semibold text-[#F45B69]">
                      Charm Rank · Level {tierInfo.current.level}
                    </p>
                  </div>
                  <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#F7F5F0]">
                    {tierInfo.current.name}
                  </h1>
                  <div className="flex items-center gap-2 flex-wrap">
                    <CharmLevelPill charmPoints={charmPoints} size="sm" />
                    <span className="text-xs text-[#A9A4B2] tabular-nums">
                      {user ? `${user.giftsSentCount} gifts sent` : 'Sign in to track Charm'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs tabular-nums">
                    <span className="text-[#C9C3D1]">
                      {tierInfo.next
                        ? `Next tier: ${tierInfo.next.name}`
                        : 'Maximum tier reached'}
                    </span>
                    <span className="text-[#F5B731] font-semibold">
                      {tierInfo.next
                        ? `${charmPoints.toLocaleString()} / ${tierInfo.next.minCharm.toLocaleString()}`
                        : `${charmPoints.toLocaleString()} pts`}
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-[#0C0B0F] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#F45B69] to-[#F5B731] transition-all duration-300"
                      style={{ width: `${tierInfo.progressPct}%` }}
                    />
                  </div>
                </div>
            </div>

            {/* Showcase Crown Visual Card */}
            <div className="lg:col-span-5 relative rounded-3xl overflow-hidden bg-[#15131B] min-h-[220px] flex flex-col justify-end p-6">
              <img
                src={ROYAL_CROWN_IMAGE}
                alt="Royal filigree crown gift"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover opacity-80"
              />
              <div
                className="absolute inset-0 bg-gradient-to-t from-[#0C0B0F] via-[#0C0B0F]/45 to-transparent"
                aria-hidden="true"
              />
              <div className="relative z-10 space-y-1.5">
                <p className="text-xs font-medium text-[#F5B731]">Featured Gift</p>
                <h2 className="font-display text-2xl font-semibold text-[#F7F5F0]">
                  Royal Crown · +2,000 Charm
                </h2>
                <p className="text-xs text-[#D5D0DD]">
                  Send gifts inside any voice room or below to unlock Star, Diamond, and Crown levels.
                </p>
              </div>
            </div>
          </section>

          {/* Direct Gift Catalog */}
          <section className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div>
                <h2 className="font-display text-2xl font-semibold text-[#F7F5F0]">
                  Gift Showcase
                </h2>
                <p className="text-xs text-[#A9A4B2] mt-1">
                  Quick-send a Stage Gift to raise your own Charm level immediately.
                </p>
              </div>
              {boostStatus && (
                <p className="text-xs font-medium text-[#F5B731]">{boostStatus}</p>
              )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {GIFTS.map((gift) => (
                <div
                  key={gift.id}
                  className="rounded-2xl bg-[#15131B] p-4 flex flex-col justify-between gap-4"
                >
                  <div className="flex items-center gap-3">
                    <GiftIcon giftId={gift.id} size="md" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#F7F5F0] truncate">
                        {gift.name}
                      </p>
                      <p className="text-[11px] text-[#A9A4B2] truncate">{gift.hindiTag}</p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-xs tabular-nums">
                    <span className="text-[#F5B731] font-medium flex items-center gap-1">
                      <LioCoinIcon size="xs" />
                      {gift.coinCost.toLocaleString()}
                    </span>
                    <span className="text-[#F45B69] font-medium">
                      +{gift.charmValue.toLocaleString()}
                    </span>
                  </div>
                  <button
                    onClick={() => handleBoost(gift)}
                    disabled={sendingId === gift.id}
                    className="min-h-[40px] w-full rounded-xl bg-white/8 hover:bg-[#F5B731] hover:text-[#0C0B0F] text-xs font-semibold text-[#F7F5F0] transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    {sendingId === gift.id ? 'Sending...' : 'Send Gift'}
                  </button>
                </div>
              ))}
            </div>
          </section>

          {/* Leaderboard + Recent Sent Gifts */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section className="lg:col-span-7 rounded-3xl bg-[#15131B] p-6 space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-semibold text-[#F7F5F0] flex items-center gap-2">
                  <Crown className="w-5 h-5 text-[#F5B731]" />
                  Charm Leaderboard
                </h2>
                <span className="text-xs text-[#A9A4B2] tabular-nums">
                  Top {leaderboard.length} members
                </span>
              </div>

              {leaderboard.length === 0 ? (
                <p className="text-sm text-[#A9A4B2] py-10 text-center">
                  No ranked members yet. Sign in and send your first gift to claim #1.
                </p>
              ) : (
                <div className="divide-y divide-white/6">
                  {leaderboard.map((profile, idx) => {
                    const isMe = profile.uid === user?.uid;
                    return (
                      <div
                        key={profile.uid}
                        className={`py-3.5 flex items-center justify-between gap-4 ${
                          isMe ? 'text-[#F5B731]' : ''
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`w-7 text-sm font-semibold tabular-nums shrink-0 ${
                              idx === 0
                                ? 'text-[#F5B731]'
                                : idx === 1
                                  ? 'text-[#CBD5E1]'
                                  : idx === 2
                                    ? 'text-[#E09F3E]'
                                    : 'text-[#6F6A7A]'
                            }`}
                          >
                            {idx + 1}.
                          </span>
                          <div className="w-10 h-10 rounded-full bg-[#241F30] flex items-center justify-center shrink-0 overflow-hidden">
                            {profile.photoURL ? (
                              <img
                                src={profile.photoURL}
                                alt={profile.displayName}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <span className="font-display text-sm font-semibold text-[#F7F5F0]">
                                {profile.displayName.charAt(0).toUpperCase()}
                              </span>
                            )}
                          </div>
                          <div className="min-w-0 space-y-0.5">
                            <p className="text-sm font-semibold text-[#F7F5F0] truncate">
                              {profile.displayName}
                              {isMe ? ' (You)' : ''}
                            </p>
                            <CharmLevelPill charmPoints={profile.charmPoints} size="xs" />
                          </div>
                        </div>
                        <div className="text-right shrink-0 tabular-nums">
                          <p className="text-sm font-semibold text-[#F45B69]">
                            {profile.charmPoints.toLocaleString()}
                          </p>
                          <p className="text-[11px] text-[#A9A4B2]">charm</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="lg:col-span-5 rounded-3xl bg-[#15131B] p-6 space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-semibold text-[#F7F5F0] flex items-center gap-2">
                  <Award className="w-5 h-5 text-[#F45B69]" />
                  Your Gift History
                </h2>
              </div>

              {!user ? (
                <div className="py-10 text-center space-y-3">
                  <p className="text-xs text-[#A9A4B2]">
                    Sign in to view your sent gifts and Charm progress.
                  </p>
                  <button
                    onClick={onSignIn}
                    className="min-h-[40px] px-5 rounded-xl bg-[#F5B731] text-[#0C0B0F] text-xs font-semibold cursor-pointer"
                  >
                    Sign In
                  </button>
                </div>
              ) : giftsSent.length === 0 ? (
                <p className="text-sm text-[#A9A4B2] py-10 text-center">
                  You haven&apos;t sent any gifts yet.
                </p>
              ) : (
                <div className="divide-y divide-white/6 max-h-[380px] overflow-y-auto pr-1">
                  {giftsSent.map((g) => (
                    <div key={g.giftId} className="py-3 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <GiftIcon giftId={g.giftTypeId} size="sm" />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#F7F5F0] truncate">
                            {g.giftName} ×{g.quantity}
                          </p>
                          <p className="text-[11px] text-[#A9A4B2] truncate">
                            To {g.recipientName}
                          </p>
                        </div>
                      </div>
                      <div className="text-right shrink-0 tabular-nums">
                        <p className="text-xs font-semibold text-[#F45B69] flex items-center gap-1 justify-end">
                          <Sparkles className="w-3 h-3" />+{g.charmAwarded.toLocaleString()}
                        </p>
                        <p className="text-[11px] text-[#A9A4B2] flex items-center justify-end gap-1">
                          <LioCoinIcon size="xs" />-{g.coinCost.toLocaleString()}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
