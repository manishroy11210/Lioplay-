import { useState } from 'react';
import {
  ArrowLeft,
  Backpack,
  Check,
  Crown,
  Gem,
  Gift,
  Radio,
  ShoppingBag,
  Sparkles,
  Swords,
} from 'lucide-react';
import {
  SHOP_ITEMS,
  type ShopItem,
  type UserExtras,
  type UserInventoryItem,
} from '../lib/shopCatalog';

interface InventoryViewProps {
  extras: UserExtras;
  onBack: () => void;
  onOpenShop: () => void;
  onEquipItem: (item: ShopItem) => void;
  onEquipGachaItem?: (item: UserInventoryItem) => void;
  onOpenRooms?: () => void;
}

const CATEGORY_LABELS: Record<UserInventoryItem['category'], string> = {
  frame: 'Avatar Frame',
  ring: 'Ring',
  entry: 'Entrance Effect',
  room_bubble: 'Room Bubble',
  chat_bubble: 'Chat Bubble',
  moments_card: 'Moments Card',
  title: 'Title Badge',
};

export function InventoryView({
  extras,
  onBack,
  onOpenShop,
  onEquipItem,
  onEquipGachaItem,
  onOpenRooms,
}: InventoryViewProps) {
  const [tab, setTab] = useState<'inventory' | 'package'>('inventory');

  const ownedShopItems = SHOP_ITEMS.filter((item) => extras.ownedItemIds.includes(item.id));
  const gachaInventory = extras.inventoryItems ?? [];
  const giftPackage = (extras.giftPackage ?? []).filter((g) => g.count > 0);
  const totalGiftPkgCount = giftPackage.reduce((sum, g) => sum + g.count, 0);

  const isEquippedShop = (item: ShopItem) =>
    extras.equippedFrameId === item.id ||
    extras.equippedRingId === item.id ||
    extras.equippedEffectId === item.id;

  const isEquippedGacha = (item: UserInventoryItem) => {
    switch (item.category) {
      case 'frame':
        return extras.equippedFrameId === item.id;
      case 'ring':
        return extras.equippedRingId === item.id;
      case 'entry':
        return extras.equippedEffectId === item.id;
      case 'chat_bubble':
        return extras.equippedChatBubbleId === item.id;
      case 'room_bubble':
        return extras.equippedRoomBubbleId === item.id;
      case 'moments_card':
        return extras.equippedMomentsCardId === item.id;
      case 'title':
        return extras.equippedTitleId === item.id;
      default:
        return false;
    }
  };

  return (
    <div className="space-y-5 pb-24 md:pb-12 max-w-4xl mx-auto">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            aria-label="Back"
            className="min-h-[42px] min-w-[42px] rounded-xl bg-[#24191F] hover:bg-[#31222A] flex items-center justify-center text-[#F7F5F0] cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="font-display text-2xl font-bold text-[#F7F5F0]">
              My Bag &amp; Package
            </h1>
            <p className="text-[11px] text-[#A9A4B2] flex items-center gap-1.5 tabular-nums">
              <Swords className="w-3 h-3 text-[#F5B731]" />
              Steal Attempts: <strong className="text-[#FFE6A3]">{extras.stealAttempts ?? 0}</strong>
            </p>
          </div>
        </div>
        <button
          onClick={onOpenShop}
          className="min-h-[40px] px-4 rounded-xl bg-[#F5B731] text-[#140E07] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <ShoppingBag className="w-4 h-4" />
          Shop
        </button>
      </div>

      {/* Tabs: Inventory | Gift Package */}
      <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-[#24191F] border border-white/10">
        <button
          type="button"
          onClick={() => setTab('inventory')}
          className={`min-h-[42px] rounded-xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors ${
            tab === 'inventory'
              ? 'bg-[#F5B731] text-[#140E07]'
              : 'text-[#C9C3D1] hover:bg-white/5'
          }`}
        >
          <Backpack className="w-4 h-4" />
          <span>Inventory ({ownedShopItems.length + gachaInventory.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('package')}
          className={`min-h-[42px] rounded-xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors ${
            tab === 'package'
              ? 'bg-gradient-to-r from-[#EC4899] to-[#F43F5E] text-white'
              : 'text-[#C9C3D1] hover:bg-white/5'
          }`}
        >
          <Gift className="w-4 h-4" />
          <span>Gift Package ({totalGiftPkgCount})</span>
        </button>
      </div>

      {tab === 'package' ? (
        giftPackage.length === 0 ? (
          <div className="rounded-3xl bg-[#24191F] border border-white/8 p-10 text-center space-y-4">
            <Gift className="w-10 h-10 text-[#F472B6] mx-auto" />
            <div className="space-y-1">
              <h2 className="font-display text-xl font-semibold text-[#F7F5F0]">
                Gift Package is empty
              </h2>
              <p className="text-sm text-[#A9A4B2]">
                Gift items won from Family Gacha appear here. Send them for free in Voice Rooms or Family Chat!
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="rounded-2xl bg-[#24191F] border border-[#EC4899]/30 px-4 py-3 flex items-center justify-between gap-3 text-xs text-[#FBCFE8]">
              <span>Send these gifts for FREE from Gift Tray &rarr; Package in Voice Rooms or Family Chat!</span>
              {onOpenRooms && (
                <button
                  type="button"
                  onClick={onOpenRooms}
                  className="px-3 py-1.5 rounded-xl bg-[#EC4899] text-white font-bold shrink-0 cursor-pointer"
                >
                  Open Rooms
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
              {giftPackage.map((g) => (
                <div
                  key={g.id}
                  className="rounded-2xl bg-[#24191F] border border-white/8 p-4 flex flex-col items-center text-center gap-2 relative"
                >
                  <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full bg-[#EC4899]/25 border border-[#EC4899]/50 text-[#FBCFE8] text-[10px] font-extrabold tabular-nums">
                    ×{g.count}
                  </span>
                  <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#3B1D36] to-[#241326] border border-[#F472B6]/35 flex items-center justify-center text-3xl">
                    {g.emoji}
                  </div>
                  <p className="text-sm font-semibold text-[#F7F5F0] truncate max-w-full">
                    {g.name}
                  </p>
                  <p className="text-[11px] text-[#7AE5DB] font-semibold">
                    +{g.charmValue.toLocaleString()} Charm · Free Send
                  </p>
                </div>
              ))}
            </div>
          </div>
        )
      ) : ownedShopItems.length === 0 && gachaInventory.length === 0 ? (
        <div className="rounded-3xl bg-[#24191F] border border-white/8 p-12 text-center space-y-4">
          <Backpack className="w-10 h-10 text-[#F5B731] mx-auto" />
          <div className="space-y-1">
            <h2 className="font-display text-xl font-semibold text-[#F7F5F0]">
              Your Inventory is empty
            </h2>
            <p className="text-sm text-[#A9A4B2]">
              Win Frames, Rings, Entrance Effects, Bubbles &amp; Titles in Family Gacha or unlock items in Shop.
            </p>
          </div>
          <button
            onClick={onOpenShop}
            className="min-h-[44px] px-6 rounded-xl bg-[#F5B731] text-[#140E07] text-sm font-bold cursor-pointer"
          >
            Explore Shop
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
          {gachaInventory.map((item) => {
            const equipped = isEquippedGacha(item);
            return (
              <div
                key={item.id}
                className="rounded-2xl bg-[#24191F] border border-[#F5B731]/25 p-4 flex flex-col justify-between gap-3 relative"
              >
                {item.count > 1 && (
                  <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full bg-[#F5B731]/20 text-[#FFE6A3] text-[10px] font-extrabold tabular-nums">
                    ×{item.count}
                  </span>
                )}
                <div className="flex flex-col items-center gap-2 text-center">
                  <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#3B2618] to-[#1D1419] border border-[#F5B731]/35 flex items-center justify-center text-3xl">
                    {item.emoji}
                  </div>
                  <p className="text-sm font-semibold text-[#F7F5F0] truncate max-w-full">
                    {item.name}
                  </p>
                  <p className="text-[11px] text-[#A9A4B2]">{CATEGORY_LABELS[item.category]}</p>
                </div>

                <button
                  type="button"
                  onClick={() => onEquipGachaItem?.(item)}
                  className={`min-h-[40px] w-full rounded-xl text-xs font-bold flex items-center justify-center gap-1 cursor-pointer ${
                    equipped
                      ? 'bg-[#2EC4B6]/20 text-[#7AE5DB] border border-[#2EC4B6]/40'
                      : 'bg-[#F5B731] text-[#140E07]'
                  }`}
                >
                  {equipped && <Check className="w-3.5 h-3.5" />}
                  {equipped ? 'Equipped' : 'Equip'}
                </button>
              </div>
            );
          })}

          {ownedShopItems.map((item) => {
            const equipped = isEquippedShop(item);
            const equippable =
              item.category === 'decorations' ||
              item.category === 'relationship' ||
              item.category === 'voiceroom';
            return (
              <div
                key={item.id}
                className="rounded-2xl bg-[#24191F] border border-white/8 p-4 flex flex-col justify-between gap-3"
              >
                <div className="flex flex-col items-center gap-2 text-center">
                  <div
                    className="w-14 h-14 rounded-2xl flex items-center justify-center ring-1 ring-white/25"
                    style={{
                      background: `linear-gradient(135deg, ${item.accentFrom}, ${item.accentTo})`,
                    }}
                  >
                    {item.category === 'decorations' ? (
                      <Crown className="w-7 h-7 text-white" />
                    ) : item.category === 'relationship' ? (
                      <Gem className="w-7 h-7 text-white" />
                    ) : item.category === 'voiceroom' ? (
                      <Radio className="w-7 h-7 text-white" />
                    ) : (
                      <Sparkles className="w-7 h-7 text-white" />
                    )}
                  </div>
                  <p className="text-sm font-semibold text-[#F7F5F0] truncate max-w-full">
                    {item.name}
                  </p>
                  <p className="text-[11px] text-[#A9A4B2]">{item.subtitle}</p>
                </div>

                {equippable ? (
                  <button
                    onClick={() => onEquipItem(item)}
                    className={`min-h-[40px] w-full rounded-xl text-xs font-bold flex items-center justify-center gap-1 cursor-pointer ${
                      equipped
                        ? 'bg-[#2EC4B6]/20 text-[#7AE5DB] border border-[#2EC4B6]/40'
                        : 'bg-[#F5B731] text-[#140E07]'
                    }`}
                  >
                    {equipped && <Check className="w-3.5 h-3.5" />}
                    {equipped ? 'Equipped' : 'Equip'}
                  </button>
                ) : (
                  <span className="min-h-[40px] w-full rounded-xl bg-white/8 text-[#C9C3D1] text-xs font-semibold flex items-center justify-center">
                    Active Item
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
