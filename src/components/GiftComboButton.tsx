import React, { useEffect, useState, useRef, useCallback } from 'react';
import { playComboChime } from '../lib/sound';

export interface GiftComboButtonProps {
  comboCount: number;
  durationMs?: number;
  giftName?: string;
  onComboTap: () => void;
  onExpire: () => void;
  className?: string;
  disabled?: boolean;
}

export const GiftComboButton: React.FC<GiftComboButtonProps> = ({
  comboCount,
  durationMs = 3800,
  giftName,
  onComboTap,
  onExpire,
  className = '',
  disabled = false,
}) => {
  const [progress, setProgress] = useState(1);
  const [isPressed, setIsPressed] = useState(false);
  const [burstKey, setBurstKey] = useState(0);
  const startTimeRef = useRef<number>(Date.now());
  const timerRef = useRef<number | null>(null);

  // Reset timer on each combo increment
  useEffect(() => {
    startTimeRef.current = Date.now();
    setProgress(1);
    setBurstKey((prev) => prev + 1);

    if (timerRef.current) {
      cancelAnimationFrame(timerRef.current);
    }

    const tick = () => {
      const elapsed = Date.now() - startTimeRef.current;
      const remainingRatio = Math.max(0, 1 - elapsed / durationMs);
      setProgress(remainingRatio);

      if (remainingRatio > 0) {
        timerRef.current = requestAnimationFrame(tick);
      } else {
        onExpire();
      }
    };

    timerRef.current = requestAnimationFrame(tick);

    return () => {
      if (timerRef.current) {
        cancelAnimationFrame(timerRef.current);
      }
    };
  }, [comboCount, durationMs, onExpire]);

  const handleTap = useCallback(
    (e: React.MouseEvent | React.TouchEvent) => {
      e.stopPropagation();
      if (disabled) return;
      playComboChime(comboCount + 1);
      setIsPressed(true);
      setTimeout(() => setIsPressed(false), 140);
      onComboTap();
    },
    [comboCount, disabled, onComboTap],
  );

  // SVG circular geometry
  const size = 76;
  const strokeWidth = 4.5;
  const radius = (size - strokeWidth * 2) / 2; // ~33.5
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - progress);

  return (
    <div
      className={`relative select-none flex flex-col items-center pointer-events-auto touch-manipulation transition-all duration-200 ${
        isPressed ? 'scale-90' : 'scale-100 hover:scale-105 active:scale-95'
      } ${className}`}
      style={{ zIndex: 9999 }}
    >
      {/* Tap Ripple & Particle Burst on Combo hit */}
      <div
        key={burstKey}
        className="absolute -top-3 pointer-events-none animate-ping text-[11px] font-black text-[#38bdf8] opacity-75"
      >
        +1
      </div>

      {/* Main Interactive Button Area */}
      <button
        type="button"
        onClick={handleTap}
        disabled={disabled}
        aria-label={`Send gift combo x${comboCount}`}
        className="relative flex items-center justify-center p-0 m-0 bg-transparent border-0 cursor-pointer outline-none focus:outline-none transition-transform"
        style={{ width: size, height: size }}
      >
        {/* Circular Countdown Progress Ring */}
        <svg
          width={size}
          height={size}
          className="absolute inset-0 -rotate-90 pointer-events-none"
          viewBox={`0 0 ${size} ${size}`}
        >
          {/* Background Track */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="rgba(255, 255, 255, 0.18)"
            strokeWidth={strokeWidth}
          />
          {/* Active Countdown Ring in Electric Cyan */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#38bdf8"
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            style={{
              filter: 'drop-shadow(0 0 4px rgba(56, 189, 248, 0.9))',
              transition: 'stroke-dashoffset 20ms linear',
            }}
          />
        </svg>

        {/* Inner Combo Gradient Sphere */}
        <div
          className="relative rounded-full flex items-center justify-center overflow-hidden shadow-[0_6px_20px_rgba(34,211,238,0.5),inset_0_2px_4px_rgba(255,255,255,0.7)]"
          style={{
            width: size - 14,
            height: size - 14,
            background: 'linear-gradient(145deg, #22d3ee 0%, #38bdf8 45%, #4ade80 100%)',
          }}
        >
          {/* Energy Bolt / Lightning Shimmer Graphic in background */}
          <svg
            viewBox="0 0 24 24"
            className="absolute inset-0 w-full h-full text-white/35 pointer-events-none p-1.5 -rotate-12 scale-125"
            fill="currentColor"
          >
            <path d="M13 2L3 14h8l-1 8 11-12h-8l1-8z" />
          </svg>

          {/* Radial Highlight Glow */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/10 via-transparent to-white/40 pointer-events-none rounded-full" />

          {/* "Combo" Text */}
          <span
            className="relative font-black text-[17px] sm:text-[18px] text-white tracking-wide uppercase italic select-none"
            style={{
              fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
              letterSpacing: '-0.02em',
              textShadow:
                '0 2px 4px rgba(0, 0, 0, 0.5), 0 0 8px rgba(34, 211, 238, 0.8), 0 0 2px rgba(0, 0, 0, 0.8)',
              WebkitTextStroke: '0.6px rgba(0, 0, 0, 0.25)',
            }}
          >
            Combo
          </span>
        </div>
      </button>

      {/* Pill Badge displaying x1, x2, x3... underneath */}
      <div className="mt-1 flex items-center justify-center pointer-events-none">
        <div className="bg-[#0b1329]/90 backdrop-blur-md border border-white/20 text-white font-black text-xs px-3 py-0.5 rounded-full shadow-[0_4px_10px_rgba(0,0,0,0.4)] flex items-center gap-1">
          <span className="text-[#38bdf8] text-[10px]">⚡</span>
          <span className="tracking-wider">x{comboCount}</span>
        </div>
      </div>

      {/* Optional tiny tooltip of the gift being combo'd */}
      {giftName && (
        <span className="text-[9px] text-[#A7F3D0] font-semibold mt-0.5 max-w-[80px] truncate text-center drop-shadow-sm">
          {giftName}
        </span>
      )}
    </div>
  );
};
