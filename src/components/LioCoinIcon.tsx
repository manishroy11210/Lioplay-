import { useState } from 'react';

export const LIO_COIN_LOGO = '/assets/aistudio/2580c64c113713d64e3a817c68f3003b_806208dd.jpg';

interface LioCoinIconProps {
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<LioCoinIconProps['size']>, string> = {
  xs: 'w-4 h-4',
  sm: 'w-5 h-5',
  md: 'w-6 h-6',
  lg: 'w-8 h-8',
  xl: 'w-11 h-11',
};

export function LioCoinIcon({ size = 'sm', className = '' }: LioCoinIconProps) {
  const [failed, setFailed] = useState(false);

  return (
    <span
      className={`relative inline-flex items-center justify-center rounded-full overflow-hidden shrink-0 ring-1 ring-[#F5B731]/75 bg-gradient-to-br from-[#FFD166] via-[#D98A16] to-[#7A4207] shadow-sm ${SIZE_CLASSES[size]} ${className}`}
      aria-hidden="true"
    >
      {failed ? (
        <span className="font-display text-[9px] font-bold text-[#1B1209] leading-none">
          L
        </span>
      ) : (
        <img
          src={LIO_COIN_LOGO}
          alt="Lio Coin"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover scale-[1.24]"
        />
      )}
    </span>
  );
}
