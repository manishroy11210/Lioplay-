import { useState } from 'react';
import { Crown, Feather, Flame, Flower2, Landmark, Lamp, Coffee } from 'lucide-react';
import { GIFTS } from '../lib/catalog';

interface GiftIconProps {
  giftId: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  frameless?: boolean;
}

export function GiftIcon({ giftId, size = 'md', frameless = false }: GiftIconProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const gift = GIFTS.find((g) => g.id === giftId);
  const boxClass =
    size === 'xl'
      ? 'w-20 h-20'
      : size === 'lg'
        ? 'w-16 h-16'
        : size === 'sm'
          ? 'w-10 h-10'
          : 'w-12 h-12';
  const iconClass =
    size === 'xl'
      ? 'w-10 h-10'
      : size === 'lg'
        ? 'w-8 h-8'
        : size === 'sm'
          ? 'w-5 h-5'
          : 'w-6 h-6';

  if (gift?.imageUrl && !imgFailed) {
    return (
      <div
        className={`${boxClass} shrink-0 relative flex items-center justify-center ${
          frameless
            ? 'bg-transparent overflow-visible'
            : 'rounded-xl overflow-hidden border border-white/10 bg-[#14101D]'
        }`}
      >
        <img
          src={gift.imageUrl}
          alt={gift.name}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className={`w-full h-full object-contain ${
            gift.isLuxury3d ? 'mix-blend-screen scale-[1.14]' : 'object-cover'
          }`}
          style={
            gift.isLuxury3d
              ? {
                  WebkitMaskImage:
                    'radial-gradient(ellipse 68% 68% at 50% 50%, black 48%, transparent 96%)',
                  maskImage:
                    'radial-gradient(ellipse 68% 68% at 50% 50%, black 48%, transparent 96%)',
                  filter: `contrast(1.16) brightness(1.08) saturate(1.18) drop-shadow(0 0 12px ${gift.accentHex}75)`,
                }
              : undefined
          }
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
