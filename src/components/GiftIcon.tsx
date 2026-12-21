import { useState } from 'react';
import { Crown, Feather, Flame, Flower2, Landmark, Lamp, Music2, Coffee } from 'lucide-react';
import { GIFTS } from '../lib/catalog';

interface GiftIconProps {
  giftId: string;
  size?: 'sm' | 'md' | 'lg';
}

export function GiftIcon({ giftId, size = 'md' }: GiftIconProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const gift = GIFTS.find((g) => g.id === giftId);
  const boxClass =
    size === 'lg' ? 'w-16 h-16' : size === 'sm' ? 'w-9 h-9' : 'w-12 h-12';
  const iconClass =
    size === 'lg' ? 'w-8 h-8' : size === 'sm' ? 'w-4 h-4' : 'w-6 h-6';

  if (gift?.imageUrl && !imgFailed) {
    return (
      <div
        className={`${boxClass} rounded-xl overflow-hidden shrink-0 border border-white/10 bg-[#15131B]`}
      >
        <img
          src={gift.imageUrl}
          alt={gift.name}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  const color = gift?.accentHex || '#F5B731';
  const renderIcon = () => {
    switch (giftId) {
      case 'rose_petal':
        return <Flower2 className={iconClass} style={{ color }} strokeWidth={1.8} />;
      case 'masala_chai':
        return <Coffee className={iconClass} style={{ color }} strokeWidth={1.8} />;
      case 'paper_lantern':
        return <Lamp className={iconClass} style={{ color }} strokeWidth={1.8} />;
      case 'tabla_beat':
        return <Music2 className={iconClass} style={{ color }} strokeWidth={1.8} />;
      case 'golden_diya':
        return <Flame className={iconClass} style={{ color }} strokeWidth={1.8} />;
      case 'peacock_feather':
        return <Feather className={iconClass} style={{ color }} strokeWidth={1.8} />;
      case 'royal_crown':
        return <Crown className={iconClass} style={{ color }} strokeWidth={1.8} />;
      case 'palace_star':
      case 'maharaja_palace':
        return <Landmark className={iconClass} style={{ color }} strokeWidth={1.8} />;
      default:
        return <Crown className={iconClass} style={{ color }} strokeWidth={1.8} />;
    }
  };

  return (
    <div
      className={`${boxClass} rounded-xl flex items-center justify-center shrink-0 border border-white/8`}
      style={{
        background: `radial-gradient(circle at 30% 25%, ${color}24, #181520 75%)`,
      }}
    >
      {renderIcon()}
    </div>
  );
}
