import { useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarCheck,
  CheckCircle2,
  CreditCard,
  Gift,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Wallet,
} from 'lucide-react';
import { TOP_UP_PACKS } from '../lib/catalog';
import type { TopUpPack, UserAccount, WalletTransaction } from '../types';
import { LioCoinIcon } from './LioCoinIcon';

interface WalletTopUpViewProps {
  user: UserAccount | null;
  transactions: WalletTransaction[];
  topUpEnabled?: boolean;
  isSuperAdmin?: boolean;
  onSignIn: () => void;
  onTopUp: (pack: TopUpPack, method: string) => Promise<void>;
  onClaimDaily: () => Promise<void>;
}

const PAYMENT_METHODS = [
  { id: 'UPI', label: 'UPI', icon: Smartphone },
  { id: 'Card', label: 'Card', icon: CreditCard },
  { id: 'Wallet', label: 'Wallet', icon: Wallet },
] as const;

export function WalletTopUpView({
  user,
  transactions,
  topUpEnabled = false,
  isSuperAdmin: _isSuperAdmin = false,
  onSignIn,
  onTopUp,
  onClaimDaily,
}: WalletTopUpViewProps) {
  const [selectedPackId, setSelectedPackId] = useState<string>(TOP_UP_PACKS[1]?.id || TOP_UP_PACKS[0].id);
  const [method, setMethod] = useState<string>('UPI');
  const [busy, setBusy] = useState(false);
  const [dailyBusy, setDailyBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const selectedPack =
    TOP_UP_PACKS.find((p) => p.id === selectedPackId) || TOP_UP_PACKS[0];
  const dailyReady = user
    ? !user.lastDailyClaimAt || Date.now() - user.lastDailyClaimAt >= 24 * 60 * 60 * 1000
    : false;
  const topUpBlocked = !topUpEnabled;

  const handleBuy = async () => {
    if (!user) {
      onSignIn();
      return;
    }
    if (topUpBlocked) {
      setMessage({
        kind: 'err',
        text: 'Top-Up & VIP purchase abhi sabhi users ke liye band (OFF) hai.',
      });
      return;
    }
    setMessage(null);
    setBusy(true);
    try {
      await onTopUp(selectedPack, method);
      const totalAdded = selectedPack.coins + selectedPack.bonusCoins;
      setMessage({
        kind: 'ok',
        text: `Added +${totalAdded.toLocaleString()} Lio Coin via ${method}!`,
      });
    } catch (err) {
      setMessage({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Top-up could not be completed.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDaily = async () => {
    if (!user) {
      onSignIn();
      return;
    }
    setMessage(null);
    setDailyBusy(true);
    try {
      await onClaimDaily();
      setMessage({
        kind: 'ok',
        text: 'Daily Check-In claimed! +120 Lio Coin & +30 Charm.',
      });
    } catch (err) {
      setMessage({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Already claimed today.',
      });
    } finally {
      setDailyBusy(false);
    }
  };

  return (
    <div className="space-y-6 pb-24 md:pb-12 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#F7F5F0]">
            Lio Coin Wallet
          </h1>
          <p className="text-sm text-[#A9A4B2]">
            Recharge coins for voice room gifts, combos, family upgrades &amp; VIP perks.
          </p>
        </div>
        {user && (
          <button
            type="button"
            disabled={!dailyReady || dailyBusy}
            onClick={handleDaily}
            className={`min-h-[42px] px-4 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed ${
              dailyReady
                ? 'bg-gradient-to-r from-[#2EC4B6] to-[#12897B] text-[#091815] shadow-lg hover:brightness-110'
                : 'bg-white/8 text-[#A9A4B2] border border-white/10'
            }`}
          >
            <CalendarCheck className="w-4 h-4" />
            <span>
              {dailyBusy
                ? 'Claiming...'
                : dailyReady
                  ? 'Claim Daily (+120 Coins)'
                  : 'Daily Bonus Claimed'}
            </span>
          </button>
        )}
      </div>

      {/* Balance Card */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#2B1B24] via-[#21151E] to-[#160F15] border border-[#F5B731]/30 p-6 sm:p-7 shadow-xl">
        <div className="absolute -right-12 -top-12 w-48 h-48 rounded-full bg-[#F5B731]/12 blur-2xl pointer-events-none" />
        <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="space-y-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#F5B731]">
              Available Balance
            </span>
            <div className="flex items-center gap-3">
              <LioCoinIcon size="lg" />
              <span className="font-display text-4xl sm:text-5xl font-bold text-[#F7F5F0] tabular-nums">
                {user ? user.coins.toLocaleString() : '0'}
              </span>
              <span className="text-sm font-semibold text-[#C9C3D1] self-end mb-1.5">
                Lio Coin
              </span>
            </div>
            {user && (
              <p className="text-xs text-[#A9A4B2] tabular-nums">
                Total Recharged: {user.totalTopUpCoins.toLocaleString()} Coins · Charm Lv.{user.charmLevel}
              </p>
            )}
          </div>

          {!user ? (
            <button
              type="button"
              onClick={onSignIn}
              className="min-h-[46px] px-6 rounded-xl bg-gradient-to-r from-[#F5B731] to-[#E09F3E] text-[#140E07] text-sm font-extrabold shadow-lg cursor-pointer hover:brightness-110"
            >
              Sign In to Recharge
            </button>
          ) : (
            <div className="flex items-center gap-2 text-xs text-emerald-300 bg-emerald-500/12 border border-emerald-400/25 px-3.5 py-2 rounded-xl self-start sm:self-center">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>Instant cloud wallet sync</span>
            </div>
          )}
        </div>
      </section>

      {message && (
        <div
          className={`rounded-2xl px-4 py-3 text-sm font-semibold flex items-center gap-2 border ${
            message.kind === 'ok'
              ? 'bg-emerald-500/12 border-emerald-400/30 text-emerald-200'
              : 'bg-[#F45B69]/12 border-[#F45B69]/30 text-[#FFB3BB]'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{message.text}</span>
        </div>
      )}

      {!topUpEnabled && (
        <div className="rounded-2xl px-4 py-3.5 text-xs sm:text-sm font-semibold flex flex-col sm:flex-row sm:items-center justify-between gap-2 border bg-[#F45B69]/12 border-[#F45B69]/35 text-[#FFD1D6]">
          <div>
            <p className="font-bold text-[#FF8A95]">Coin Top-Up &amp; VIP Purchase Closed (OFF)</p>
            <p className="text-xs text-[#F5C6CC] font-normal mt-0.5">
              Abhi sabhi users ke liye coin recharge aur VIP purchase band (OFF) hai. Koi bhi user top-up nahi kar sakta.
            </p>
          </div>
          <span className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-[#F45B69]/20 text-[#FFD1D6] self-start sm:self-center shrink-0">
            ALL USERS OFF
          </span>
        </div>
      )}

      {/* Top-Up Packs */}
      <section className={`space-y-4 ${topUpBlocked ? 'opacity-65' : ''}`}>
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-bold text-[#F7F5F0] flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#F5B731]" />
            Select Recharge Pack
          </h2>
          <span className="text-xs text-[#A9A4B2]">
            {topUpEnabled ? 'Bonus coins included' : 'Recharge paused'}
          </span>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 gap-3.5">
          {TOP_UP_PACKS.map((pack) => {
            const selected = pack.id === selectedPack.id;
            return (
              <button
                key={pack.id}
                type="button"
                onClick={() => setSelectedPackId(pack.id)}
                className={`relative rounded-2xl p-4 text-left transition-all cursor-pointer border ${
                  selected
                    ? 'bg-[#2C1D2A] border-[#F5B731] shadow-[0_8px_24px_rgba(245,183,49,0.2)]'
                    : 'bg-[#24191F] border-white/8 hover:border-white/20'
                }`}
              >
                {pack.highlight && (
                  <span className="absolute -top-2.5 right-3 px-2.5 py-0.5 rounded-full bg-[#F5B731] text-[#140E07] text-[10px] font-extrabold shadow">
                    {pack.highlight}
                  </span>
                )}
                <div className="flex items-center gap-2 mb-2">
                  <LioCoinIcon size="md" />
                  <span className="font-display text-xl font-bold text-[#F7F5F0] tabular-nums">
                    {pack.coins.toLocaleString()}
                  </span>
                </div>
                <p className="text-xs font-semibold text-[#D5D0DD] truncate">
                  {pack.label}
                </p>
                {pack.bonusCoins > 0 ? (
                  <p className="text-[11px] font-bold text-emerald-400 mt-1 flex items-center gap-1 tabular-nums">
                    <Gift className="w-3.5 h-3.5" />+{pack.bonusCoins.toLocaleString()} Bonus
                  </p>
                ) : (
                  <p className="text-[11px] text-[#7E7489] mt-1">Standard pack</p>
                )}
                <div className="mt-3 pt-2.5 border-t border-white/8 flex items-center justify-between">
                  <span className="text-sm font-extrabold text-[#FFE6A3] tabular-nums">
                    ₹{pack.priceInr.toLocaleString('en-IN')}
                  </span>
                  <span
                    className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                      selected ? 'border-[#F5B731] bg-[#F5B731]' : 'border-white/25'
                    }`}
                  >
                    {selected && <span className="w-1.5 h-1.5 rounded-full bg-[#140E07]" />}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Payment Method & Confirm */}
        <div className="rounded-3xl bg-[#24191F] border border-white/8 p-5 space-y-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-xs font-semibold text-[#A9A4B2] mr-1">Method:</span>
            {PAYMENT_METHODS.map((pm) => {
              const Icon = pm.icon;
              const active = method === pm.id;
              return (
                <button
                  key={pm.id}
                  type="button"
                  onClick={() => setMethod(pm.id)}
                  className={`min-h-[38px] px-4 rounded-xl text-xs font-bold flex items-center gap-2 border cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#F5B731]/15 border-[#F5B731] text-[#FFE6A3]'
                      : 'bg-white/5 border-white/10 text-[#C9C3D1] hover:bg-white/10'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{pm.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 border-t border-white/8">
            <div className="space-y-0.5">
              <p className="text-xs text-[#A9A4B2]">Selected Recharge</p>
              <p className="text-base font-bold text-[#F7F5F0] tabular-nums">
                {(selectedPack.coins + selectedPack.bonusCoins).toLocaleString()} Lio Coin · ₹
                {selectedPack.priceInr.toLocaleString('en-IN')}
              </p>
            </div>
            <button
              type="button"
              disabled={busy || topUpBlocked}
              onClick={handleBuy}
              className="min-h-[48px] px-7 rounded-2xl bg-gradient-to-r from-[#F5B731] to-[#E09F3E] hover:brightness-110 active:scale-[0.98] text-[#140E07] text-sm font-extrabold shadow-lg cursor-pointer transition-transform disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {topUpBlocked
                ? 'Top-Up Temporarily OFF'
                : busy
                  ? 'Processing...'
                  : user
                    ? `Add ${(selectedPack.coins + selectedPack.bonusCoins).toLocaleString()} Coins`
                    : 'Sign In to Add Coins'}
            </button>
          </div>
        </div>
      </section>

      {/* Transaction History */}
      <section className="rounded-3xl bg-[#24191F] border border-white/8 overflow-hidden">
        <div className="px-5 py-4 border-b border-white/8 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#F7F5F0]">Recent Transactions</h2>
          <span className="text-xs text-[#A9A4B2] tabular-nums">
            {transactions.length} records
          </span>
        </div>

        {transactions.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#A9A4B2]">
            No transactions yet. Top up or claim your daily bonus to get started.
          </div>
        ) : (
          <div className="divide-y divide-white/6 max-h-96 overflow-y-auto">
            {transactions.slice(0, 40).map((tx) => {
              const positive = tx.coinDelta >= 0;
              return (
                <div
                  key={tx.txId}
                  className="px-5 py-3.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        positive
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-[#F45B69]/15 text-[#FDA4AF]'
                      }`}
                    >
                      {positive ? (
                        <ArrowDownLeft className="w-4 h-4" />
                      ) : (
                        <ArrowUpRight className="w-4 h-4" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#F7F5F0] truncate">
                        {tx.title}
                      </p>
                      <p className="text-[11px] text-[#A9A4B2]">
                        {new Date(tx.createdAt).toLocaleString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                        {tx.paymentMethod ? ` · ${tx.paymentMethod}` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0 tabular-nums">
                    <p
                      className={`text-sm font-extrabold ${
                        positive ? 'text-emerald-400' : 'text-[#FDA4AF]'
                      }`}
                    >
                      {positive ? '+' : ''}
                      {tx.coinDelta.toLocaleString()}
                    </p>
                    {tx.charmDelta !== 0 && (
                      <p className="text-[10px] font-semibold text-[#F5B731]">
                        {tx.charmDelta > 0 ? '+' : ''}
                        {tx.charmDelta.toLocaleString()} Charm
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
