import { useState } from 'react';
import {
  ArrowLeft,
  Award,
  Check,
  Crown,
  Flame,
  Gem,
  Heart,
  IdCard,
  Mic,
  Radio,
  Shield,
  ShoppingBag,
  Sparkles,
  Star,
  BookOpen,
  Zap,
} from 'lucide-react';
import { TOP_UP_PACKS } from '../lib/catalog';
import { SHOP_ITEMS, type ShopCategory, type ShopItem, type UserExtras } from '../lib/shopCatalog';
import type { UserAccount } from '../types';
import { LioCoinIcon } from './LioCoinIcon';

interface ShopViewProps {
  user: UserAccount | null;
  extras: UserExtras;
  initialCategory?: ShopCategory;
  onBack: () => void;
  onSignIn: () => void;
  onOpenWallet: () => void;
  onBuyItem: (item: ShopItem) => Promise<void>;
  onEquipItem: (item: ShopItem) => void;
}

const TABS: Array<{ id: ShopCategory; label: string }> = [
  { id: 'relationship', label: 'Relationship' },
  { id: 'decorations', label: 'Decorations' },
  { id: 'voiceroom', label: 'Voice Room' },
  { id: 'items', label: 'Items' },
  { id: 'currency', label: 'Lio Coin' },
];

function renderShopIcon(iconKey: ShopItem['iconKey']) {
  const cls = 'w-8 h-8 text-white drop-shadow';
  switch (iconKey) {
    case 'ring_crystal':
    case 'ring_diamond':
    case 'ring_platinum':
      return <Gem className={cls} />;
    case 'ring_heart':
    case 'ring_swan':
      return <Heart className={cls} />;
    case 'ring_flower':
    case 'ring_butterfly':
    case 'ring_unicorn':
      return <Sparkles className={cls} />;
    case 'frame_emerald':
      return <Shield className={cls} />;
    case 'frame_gold':
    case 'frame_crown':
      return <Crown className={cls} />;
    case 'frame_rose':
      return <Heart className={cls} />;
    case 'frame_star':
      return <Star className={cls} />;
    case 'frame_flame':
      return <Flame className={cls} />;
    case 'fx_wave_gold':
    case 'fx_wave_teal':
      return <Mic className={cls} />;
    case 'fx_spotlight':
    case 'fx_entrance':
      return <Radio className={cls} />;
    case 'item_logbook':
      return <BookOpen className={cls} />;
    case 'item_charm_15':
    case 'item_charm_20':
      return <Zap className={cls} />;
    case 'item_growth':
      return <Award className={cls} />;
    case 'item_fancy_id':
      return <IdCard className={cls} />;
  }
}

export function ShopView({
  user,
  extras,
  initialCategory = 'relationship',
  onBack,
  onSignIn,
  onOpenWallet,
  onBuyItem,
  onEquipItem,
}: ShopViewProps) {
  const [category, setCategory] = useState<ShopCategory>(initialCategory);
  const [buyingId, setBuyingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const items = SHOP_ITEMS.filter((item) => item.category === category);

  const handleBuy = async (item: ShopItem) => {
    if (!user) {
      onSignIn();
      return;
    }
    setNotice(null);
    if (user.coins < item.price) {
      setNotice(`Need ${item.price.toLocaleString()} Lio Coin for ${item.name}. Top up in Wallet!`);
      return;
    }
    setBuyingId(item.id);
    try {
      await onBuyItem(item);
      setNotice(`${item.name} unlocked and added to My Inventory!`);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Purchase failed.');
    } finally {
      setBuyingId(null);
    }
  };

  const isEquipped = (item: ShopItem) =>
    extras.equippedFrameId === item.id ||
    extras.equippedRingId === item.id ||
    extras.equippedEffectId === item.id;

  return (
    <div className="space-y-5 pb-24 md:pb-12 max-w-4xl mx-auto">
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
          <h1 className="font-display text-2xl font-bold text-[#F7F5F0]">Shop</h1>
        </div>
        <button
          onClick={() => (user ? onOpenWallet() : onSignIn())}
          aria-label="Open wallet"
          className="min-h-[42px] min-w-[42px] rounded-xl bg-[#F5B731]/18 border border-[#F5B731]/35 flex items-center justify-center text-[#F5B731] cursor-pointer"
        >
          <ShoppingBag className="w-5 h-5" />
        </button>
      </div>

      {/* Balance Bar */}
      <div className="rounded-2xl bg-[#24191F] border border-[#F5B731]/25 px-4 py-3 flex items-center justify-between gap-3">
        <span className="text-xs font-medium text-[#A9A4B2]">Balance</span>
        <button
          onClick={() => (user ? onOpenWallet() : onSignIn())}
          className="flex items-center gap-2 tabular-nums cursor-pointer"
        >
          <LioCoinIcon size="sm" />
          <span className="text-sm font-bold text-[#FFE6A3]">
            {user ? user.coins.toLocaleString() : '0'} Lio Coin
          </span>
          <span className="px-2 py-0.5 rounded-md bg-[#22C55E] text-[#052E16] text-[11px] font-bold">
            +
          </span>
        </button>
      </div>

      {/* Category Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar border-b border-white/10 pb-2.5">
        {TABS.map((t) => {
          const active = category === t.id;
          return (
            <button
              key={t.id}
              onClick={() => {
                setCategory(t.id);
                setNotice(null);
              }}
              className={`min-h-[38px] px-4 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                active
                  ? 'bg-[#F5B731] text-[#140E07]'
                  : 'text-[#C9C3D1] hover:text-[#F7F5F0] hover:bg-white/6'
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {notice && (
        <div className="rounded-2xl bg-[#2EC4B6]/15 border border-[#2EC4B6]/30 px-4 py-3 text-xs text-[#7AE5DB]">
          {notice}
        </div>
      )}

      {category === 'currency' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {TOP_UP_PACKS.map((pack) => (
            <div
              key={pack.id}
              className="rounded-2xl bg-[#24191F] border border-white/8 p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#A9A4B2]">{pack.label}</span>
                  {pack.highlight && (
                    <span className="text-[#F5B731] font-semibold">{pack.highlight}</span>
                  )}
                </div>
                <div className="flex items-center gap-2.5">
                  <LioCoinIcon size="lg" />
                  <span className="font-display text-2xl font-bold text-[#F7F5F0] tabular-nums">
                    {(pack.coins + pack.bonusCoins).toLocaleString()}
                  </span>
                </div>
                <p className="text-[11px] text-[#A9A4B2]">Lio Coin Pack</p>
              </div>
              <button
                onClick={() => (user ? onOpenWallet() : onSignIn())}
                className="min-h-[42px] w-full rounded-xl bg-[#F5B731] text-[#140E07] text-xs font-bold cursor-pointer tabular-nums"
              >
                Open Store · ₹{pack.priceInr.toLocaleString()}
              </button>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
          {items.map((item) => {
            const owned = extras.ownedItemIds.includes(item.id);
            const equipped = isEquipped(item);
            const equippable =
              item.category === 'decorations' ||
              item.category === 'relationship' ||
              item.category === 'voiceroom';
            return (
              <div
                key={item.id}
                className="rounded-2xl bg-[#24191F] border border-white/8 p-3.5 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2.5">
                  <div
                    className="relative aspect-square rounded-2xl flex items-center justify-center overflow-hidden"
                    style={{
                      background: `linear-gradient(135deg, ${item.accentFrom}33, ${item.accentTo}66)`,
                    }}
                  >
                    <div
                      className="w-16 h-16 rounded-full flex items-center justify-center shadow-lg ring-2 ring-white/25"
                      style={{
                        background: `linear-gradient(135deg, ${item.accentFrom}, ${item.accentTo})`,
                      }}
                    >
                      {renderShopIcon(item.iconKey)}
                    </div>
                    {item.tag && (
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-black/55 text-[#FFE6A3] text-[10px] font-semibold">
                        {item.tag}
                      </span>
                    )}
                  </div>

                  <div className="space-y-0.5 text-center">
                    <p className="text-sm font-semibold text-[#F7F5F0] truncate">
                      {item.name}
                    </p>
                    <p className="text-[11px] text-[#A9A4B2] truncate">{item.subtitle}</p>
                    <p className="text-xs font-bold text-[#F5B731] tabular-nums flex items-center justify-center gap-1 pt-0.5">
                      <LioCoinIcon size="xs" />
                      {item.price.toLocaleString()}
                    </p>
                  </div>
                </div>

                {owned ? (
                  equippable ? (
                    <button
                      onClick={() => onEquipItem(item)}
                      className={`min-h-[40px] w-full rounded-xl text-xs font-bold flex items-center justify-center gap-1 cursor-pointer ${
                        equipped
                          ? 'bg-[#2EC4B6]/20 text-[#7AE5DB] border border-[#2EC4B6]/40'
                          : 'bg-white/10 hover:bg-white/16 text-[#F7F5F0]'
                      }`}
                    >
                      {equipped && <Check className="w-3.5 h-3.5" />}
                      {equipped ? 'Equipped' : 'Equip'}
                    </button>
                  ) : (
                    <div className="min-h-[40px] w-full rounded-xl bg-[#2EC4B6]/15 text-[#7AE5DB] text-xs font-semibold flex items-center justify-center gap-1">
                      <Check className="w-3.5 h-3.5" />
                      Owned
                    </div>
                  )
                ) : (
                  <button
                    onClick={() => handleBuy(item)}
                    disabled={buyingId === item.id}
                    className="min-h-[40px] w-full rounded-xl bg-[#F5B731] hover:bg-[#f7c450] text-[#140E07] text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    {buyingId === item.id ? 'Buying...' : 'Buy Now'}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
