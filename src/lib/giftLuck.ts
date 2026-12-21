export interface LuckyGiftOutcome {
  triggered: boolean;
  pct: number;
  label: string;
  shortLabel: string;
  rewardCoins: number;
}

export function rollReceiverLuckyGift(totalCoinCost: number): LuckyGiftOutcome {
  if (!Number.isFinite(totalCoinCost) || totalCoinCost <= 100) {
    return {
      triggered: false,
      pct: 0,
      label: '',
      shortLabel: '',
      rewardCoins: 0,
    };
  }

  // Random percentage between 1% and 200%
  const pct = Math.floor(Math.random() * 200) + 1;
  const rewardCoins = Math.max(1, Math.round((totalCoinCost * pct) / 100));
  const shortLabel = `${pct}%`;
  const label = `${pct}% Lucky Return`;

  return {
    triggered: true,
    pct,
    label,
    shortLabel,
    rewardCoins,
  };
}

export function formatLuckBadge(pct?: number): string {
  if (!pct || pct <= 0) return '';
  if (pct >= 200) return 'DOUBLE (200%)';
  return `${pct}% Luck`;
}
