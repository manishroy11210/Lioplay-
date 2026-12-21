import { memo, useEffect, useMemo, useRef } from 'react';
import { GIFTS } from '../lib/catalog';
import { playLuxuryGiftSound } from '../lib/sound';
import type { GiftEventOverlay } from '../types';
import { RelationshipTagPill } from './RelationshipTagBadge';

interface LuxuryGiftOverlayProps {
  gift: GiftEventOverlay | null;
  soundEnabled?: boolean;
}

function LuxuryGiftOverlayInner({ gift, soundEnabled = true }: LuxuryGiftOverlayProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const def = useMemo(
    () => (gift ? GIFTS.find((g) => g.id === gift.giftTypeId) : undefined),
    [gift?.giftTypeId],
  );

  const sfxAudioRef = useRef<HTMLAudioElement | null>(null);
  const isDreamPalaceVideo = Boolean(gift && def && def.id === 'dream_palace');
  const isCustomCarSfx = Boolean(
    gift && def && (def.id === 'rainbow_ferrari' || def.id === 'sports_car'),
  );
  const giftId = gift?.id;

  useEffect(() => {
    if (!isDreamPalaceVideo || !giftId) return;
    const v = videoRef.current;
    if (!v) return;
    v.currentTime = 0;
    v.muted = !soundEnabled;
    const p = v.play();
    if (p && typeof p.catch === 'function') {
      p.catch(() => {
        v.muted = true;
        v.play().catch(() => {});
        if (soundEnabled) {
          playLuxuryGiftSound('dream_palace', 'dream_palace');
        }
      });
    }
    return () => {
      v.pause();
    };
  }, [isDreamPalaceVideo, giftId, soundEnabled]);

  useEffect(() => {
    if (!isCustomCarSfx || !giftId || !def || !soundEnabled) return;
    const src =
      def.id === 'rainbow_ferrari'
        ? '/assets/rainbow_ferrari_sfx.mp3'
        : '/assets/sports_car_sfx.mp3';
    const audio = new Audio(src);
    audio.volume = 0.92;
    sfxAudioRef.current = audio;
    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        playLuxuryGiftSound(def.fxPreset, def.id);
      });
    }
    return () => {
      audio.pause();
      audio.src = '';
      if (sfxAudioRef.current === audio) sfxAudioRef.current = null;
    };
  }, [isCustomCarSfx, giftId, def, soundEnabled]);

  const particles = useMemo(() => {
    if (!giftId || !def || isDreamPalaceVideo) return [];
    const preset = def.fxPreset || 'golden_castle';
    const count =
      preset === 'imperial_phoenix' || preset === 'golden_castle'
        ? 22
        : preset === 'filthy_rich'
          ? 20
          : 16;

    return Array.from({ length: count }).map((_, idx) => {
      const seed = (idx * 37 + giftId.length * 13) % 100;
      const leftPct = (idx * 19 + seed) % 94;
      const delaySec = (idx % 10) * 0.16;
      const durSec = 2.6 + ((idx * 17) % 12) * 0.12;
      const driftX = (idx % 2 === 0 ? 1 : -1) * (20 + (seed % 42));
      const sizePx = 16 + (idx % 3) * 5;
      let symbol = '✨';
      if (preset === 'filthy_rich') symbol = idx % 3 === 0 ? '💵' : '🪙';
      else if (preset === 'sakura_kiss') symbol = idx % 3 === 0 ? '💗' : '🌸';
      else if (preset === 'a_kiss') symbol = idx % 2 === 0 ? '💋' : '🌹';
      else if (preset === 'rose_car') symbol = idx % 2 === 0 ? '🌹' : '💖';
      else if (preset === 'flower_goddess') symbol = idx % 3 === 0 ? '🌼' : '🦋';
      else if (preset === 'golden_castle')
        symbol = idx % 3 === 0 ? '💖' : idx % 3 === 1 ? '✨' : '👑';
      else if (preset === 'imperial_phoenix')
        symbol = idx % 3 === 0 ? '🔥' : idx % 3 === 1 ? '✨' : '💎';
      else if (preset === 'deepsea_treasure' || preset === 'sailing_ship')
        symbol = idx % 3 === 0 ? '🫧' : idx % 3 === 1 ? '💎' : '🌊';
      else if (preset === 'beer') symbol = idx % 2 === 0 ? '🫧' : '✨';
      else if (preset === 'sports_car' || preset === 'rainbow_ferrari')
        symbol = idx % 2 === 0 ? '⚡' : '✨';

      return {
        id: `${giftId}_${idx}`,
        leftPct,
        delaySec,
        durSec,
        driftX,
        sizePx,
        symbol,
      };
    });
  }, [giftId, def, isDreamPalaceVideo]);

  if (!gift || !def || !def.isLuxury3d) return null;

  // REAL EXACT DREAM PALACE FULL-SCREEN VIDEO + ORIGINAL AUDIO (4.73s)
  if (isDreamPalaceVideo) {
    return (
      <div
        key={gift.id}
        className="animate-lux-video fixed inset-0 z-[70] pointer-events-none overflow-hidden bg-black transform-gpu"
        style={{ '--lux-dur': '4.75s' } as React.CSSProperties}
      >
        <video
          ref={videoRef}
          src="/assets/dream_palace_fx.mp4"
          playsInline
          autoPlay
          muted={!soundEnabled}
          preload="auto"
          className="absolute inset-0 w-full h-full object-cover transform-gpu"
        />

        <div
          className="absolute inset-x-0 bottom-0 h-44 pointer-events-none"
          style={{
            background: 'linear-gradient(to top, rgba(14,8,28,0.68) 0%, transparent 100%)',
          }}
        />

        <div className="animate-lux-banner absolute inset-x-0 bottom-10 px-4 text-center space-y-1">
          <p
            className="text-sm sm:text-base font-extrabold flex items-center justify-center gap-1.5 flex-wrap"
            style={{
              textShadow: '0 2px 10px rgba(0,0,0,0.95)',
            }}
          >
            <span className="text-[#FFE6A3]">{gift.senderName}</span>
            <span className="text-white/90 font-semibold">sent</span>
            <span className="text-white">
              Dream Palace{gift.quantity > 1 ? ` ×${gift.quantity}` : ''}
            </span>
            <span className="text-white/90 font-semibold">to</span>
            <span className="text-[#F9A8D4]">{gift.recipientName}</span>
            {gift.tagId && <RelationshipTagPill tagId={gift.tagId} level={gift.tagLevel || 1} compact />}
          </p>
          <p
            className="text-xs sm:text-sm font-black tracking-wide tabular-nums"
            style={{
              color: '#FDE047',
              textShadow: '0 2px 8px rgba(0,0,0,0.95)',
            }}
          >
            +{gift.charmAwarded.toLocaleString()} Charm
            {typeof gift.receiverRewardCoins === 'number' && gift.receiverRewardCoins > 0 && (
              <span className="ml-2 text-[#6EE7B7]">
                · Lucky +{gift.receiverRewardCoins.toLocaleString()} Coins ({gift.receiverLuckPct || 10}%)
              </span>
            )}
          </p>
        </div>
      </div>
    );
  }

  // SMOOTH 60FPS MULTI-SCENE 3D FULL-SCREEN ANIMATION (ZERO GPU BLUR/FLICKER)
  const preset = def.fxPreset || 'golden_castle';
  const accent = def.accentHex || '#F5B731';
  const isCar = preset === 'sports_car' || preset === 'rainbow_ferrari' || preset === 'rose_car';
  const isPhoenix = preset === 'imperial_phoenix';
  const isCoinDrop = preset === 'filthy_rich';
  const isRising = preset === 'beer' || preset === 'deepsea_treasure' || preset === 'sailing_ship';
  const isMega = def.coinCost >= 100000;
  const durationSec = isPhoenix
    ? 5.0
    : isMega || preset === 'rainbow_ferrari' || preset === 'sports_car'
      ? 4.8
      : isCar || preset === 'flower_goddess' || preset === 'a_kiss' || preset === 'sakura_kiss'
        ? 4.6
        : 4.4;

  const heroAnimClass = isCar
    ? 'animate-lux-car'
    : isPhoenix
      ? 'animate-lux-phoenix'
      : isCoinDrop
        ? 'animate-lux-drop'
        : 'animate-lux-palace';

  const secondaryColor = isPhoenix
    ? '#F59E0B'
    : preset === 'rainbow_ferrari'
      ? '#EC4899'
      : preset === 'golden_castle'
        ? '#F9A8D4'
        : preset === 'deepsea_treasure' || preset === 'sailing_ship'
          ? '#38BDF8'
          : preset === 'rose_car' || preset === 'sakura_kiss' || preset === 'a_kiss'
            ? '#FBCFE8'
            : '#FFE6A3';

  return (
    <div
      key={gift.id}
      className="fixed inset-0 z-[70] pointer-events-none overflow-hidden flex flex-col items-center justify-center transform-gpu"
      style={{ '--lux-dur': `${durationSec}s` } as React.CSSProperties}
    >
      {/* Room-Filling Glowing Volumetric Aura */}
      <div
        className="animate-lux-aura absolute inset-0"
        style={{
          background: isPhoenix
            ? `radial-gradient(circle at 50% 44%, ${accent}78 0%, #9333EA52 34%, ${secondaryColor}1F 58%, rgba(6,2,12,0.78) 92%)`
            : `radial-gradient(circle at 50% 46%, ${accent}6E 0%, ${accent}2E 36%, rgba(6,4,12,0.70) 90%)`,
        }}
      />

      {/* Soft Initial Flare Flash */}
      <div
        className="animate-lux-flare absolute inset-0"
        style={{
          background: `radial-gradient(circle at 50% 46%, #FFFFFFCC 0%, ${accent}88 26%, transparent 60%)`,
        }}
      />

      {/* Pre-softened Mid-Scene Luminous Wipe (no heavy blur-3xl repaint!) */}
      <div
        className="animate-lux-wipe absolute top-1/2 left-1/2 w-[56vmax] h-[56vmax] rounded-full"
        style={{
          background: `radial-gradient(circle at center, #FFFFFFB0 0%, ${secondaryColor}88 28%, ${accent}44 52%, transparent 74%)`,
        }}
      />

      {/* Smooth Rotating God-Rays */}
      <div
        className="animate-lux-rays absolute top-[46%] left-1/2 w-[130vmax] h-[130vmax]"
        style={{
          background: `repeating-conic-gradient(from 0deg, ${accent}2B 0deg 8deg, transparent 8deg 28deg)`,
          WebkitMaskImage: 'radial-gradient(circle at 50% 50%, black 12%, transparent 56%)',
          maskImage: 'radial-gradient(circle at 50% 50%, black 12%, transparent 56%)',
        }}
      />

      {/* Shooting Star Streaks */}
      <div className="absolute inset-0 overflow-hidden">
        {[16, 32].map((topPct, i) => (
          <div
            key={topPct}
            className="animate-lux-star absolute h-[2px] w-32 rounded-full"
            style={{
              top: `${topPct}%`,
              left: `${i * 18}%`,
              animationDelay: `${0.5 + i * 1.4}s`,
              background: `linear-gradient(90deg, transparent, ${secondaryColor}, #FFFFFF)`,
            }}
          />
        ))}
      </div>

      {/* Tilted 3D Orbital Halo Rings */}
      <div
        className="animate-lux-orbit absolute top-[54%] left-1/2 w-[300px] h-[300px] sm:w-[400px] sm:h-[400px] rounded-full border-2"
        style={{
          borderColor: `${accent}CC`,
          boxShadow: `0 0 22px ${accent}99`,
        }}
      />
      <div
        className="animate-lux-orbit absolute top-[54%] left-1/2 w-[230px] h-[230px] sm:w-[310px] sm:h-[310px] rounded-full border"
        style={{
          borderColor: `${secondaryColor}BB`,
          animationDelay: '0.26s',
        }}
      />

      {/* Expanding Shockwave Ring for Mega / VIP Gifts */}
      {(isMega || isPhoenix || isCoinDrop) && (
        <div
          className="animate-lux-shockwave absolute top-[46%] left-1/2 w-56 h-56 rounded-full border-2"
          style={{ borderColor: `${accent}B0` }}
        />
      )}

      {/* Exact Rainbow Ferrari Prism Ribbon Trail (matches uploaded Rainbow Ferrari video) */}
      {preset === 'rainbow_ferrari' && (
        <div className="pointer-events-none fixed inset-x-0 top-[46%] -translate-y-1/2 z-[1] overflow-hidden h-28 sm:h-36 flex items-center">
          <div
            className="animate-lux-rainbow-sweep w-[130%] h-14 sm:h-20 rounded-full opacity-90"
            style={{
              background:
                'linear-gradient(180deg, rgba(239,68,68,0.85) 0%, rgba(249,115,22,0.85) 18%, rgba(250,204,21,0.88) 36%, rgba(34,197,94,0.85) 54%, rgba(56,189,248,0.88) 72%, rgba(168,85,247,0.88) 90%, rgba(236,72,153,0.75) 100%)',
              boxShadow: '0 0 36px rgba(255,255,255,0.45)',
              WebkitMaskImage:
                'linear-gradient(90deg, transparent 0%, black 18%, black 82%, transparent 100%)',
              maskImage:
                'linear-gradient(90deg, transparent 0%, black 18%, black 82%, transparent 100%)',
            }}
          />
        </div>
      )}

      {/* Exact Red Sports Car Nitro Highway Streaks (matches uploaded Sports Car video) */}
      {preset === 'sports_car' && (
        <div className="pointer-events-none fixed inset-x-0 top-[50%] -translate-y-1/2 z-[1] overflow-hidden h-40">
          <div
            className="animate-lux-rainbow-sweep absolute inset-x-0 top-1/2 -translate-y-1/2 h-24 opacity-80"
            style={{
              background:
                'linear-gradient(180deg, transparent 0%, rgba(239,68,68,0.52) 28%, rgba(56,189,248,0.58) 64%, transparent 100%)',
              WebkitMaskImage:
                'linear-gradient(90deg, transparent 0%, black 20%, black 80%, transparent 100%)',
              maskImage:
                'linear-gradient(90deg, transparent 0%, black 20%, black 80%, transparent 100%)',
            }}
          />
        </div>
      )}

      {/* Horizontal High-Speed Light Trails for Supercars */}
      {isCar && (
        <div className="absolute inset-0 overflow-hidden">
          {[26, 44, 62, 76].map((top, i) => (
            <div
              key={top}
              className="animate-lux-speed absolute left-0 h-[2px] w-48 rounded-full"
              style={{
                top: `${top}%`,
                animationDelay: `${i * 0.16}s`,
                background:
                  preset === 'rainbow_ferrari'
                    ? 'linear-gradient(90deg, transparent, #F43F5E, #FACC15, #22C55E, #38BDF8, #A855F7, transparent)'
                    : `linear-gradient(90deg, transparent, ${accent}, #38BDF8, #FFFFFF, transparent)`,
              }}
            />
          ))}
        </div>
      )}

      {/* Lightweight GPU-Composited Particles (NO per-particle drop-shadow!) */}
      {particles.map((p) => (
        <span
          key={p.id}
          className={`absolute select-none ${isRising ? 'animate-lux-bubble bottom-0' : 'animate-lux-petal top-0'}`}
          style={
            {
              left: `${p.leftPct}%`,
              fontSize: `${p.sizePx}px`,
              animationDelay: `${p.delaySec}s`,
              '--petal-dur': `${p.durSec}s`,
              '--drift-x': `${p.driftX}px`,
            } as React.CSSProperties
          }
        >
          {p.symbol}
        </span>
      ))}

      {/* Pure Box-Free Centerpiece 3D Gift */}
      <div className={`relative z-10 flex flex-col items-center ${heroAnimClass}`}>
        <div className="relative w-72 h-72 sm:w-96 sm:h-96 flex items-center justify-center">
          <img
            src={def.imageUrl}
            alt={def.name}
            className="w-full h-full object-contain mix-blend-screen scale-[1.14] transform-gpu"
            style={{
              WebkitMaskImage:
                'radial-gradient(ellipse 68% 68% at 50% 50%, black 44%, transparent 94%)',
              maskImage:
                'radial-gradient(ellipse 68% 68% at 50% 50%, black 44%, transparent 94%)',
              filter: 'contrast(1.15) brightness(1.1) saturate(1.2)',
            }}
          />
        </div>

        {/* Soft Glowing Floor Reflection */}
        <div
          className="-mt-8 w-56 h-8 rounded-full opacity-75"
          style={{
            background: `radial-gradient(ellipse at center, ${accent}CC 0%, ${secondaryColor}44 50%, transparent 100%)`,
          }}
        />
      </div>

      {/* Pure Floating Cinema Typography — ZERO Box, ZERO Border */}
      <div className="animate-lux-banner relative z-20 mt-2 px-4 text-center max-w-[92vw] space-y-1">
        <p
          className="font-display text-2xl sm:text-3xl font-black uppercase tracking-[0.12em] leading-none text-white"
          style={{
            textShadow: `0 0 18px ${accent}, 0 4px 12px rgba(0,0,0,0.9)`,
          }}
        >
          {def.name}
          {gift.quantity > 1 ? ` ×${gift.quantity}` : ''}
        </p>

        <p
          className="text-sm sm:text-base font-extrabold flex items-center justify-center gap-1.5 flex-wrap"
          style={{
            textShadow: '0 2px 10px rgba(0,0,0,0.95)',
          }}
        >
          <span className="text-[#FFE6A3]">{gift.senderName}</span>
          <span className="text-white/85 font-semibold">sent to</span>
          <span className="text-[#F9A8D4]">{gift.recipientName}</span>
          {gift.tagId && <RelationshipTagPill tagId={gift.tagId} level={gift.tagLevel || 1} compact />}
        </p>

        <p
          className="text-xs sm:text-sm font-black tracking-wide tabular-nums text-[#FDE047]"
          style={{
            textShadow: '0 2px 8px rgba(0,0,0,0.95)',
          }}
        >
          +{gift.charmAwarded.toLocaleString()} Charm
          {typeof gift.receiverRewardCoins === 'number' && gift.receiverRewardCoins > 0 && (
            <span className="ml-2 text-[#6EE7B7]">
              · Lucky +{gift.receiverRewardCoins.toLocaleString()} Coins ({gift.receiverLuckPct || 10}%)
            </span>
          )}
        </p>
      </div>
    </div>
  );
}

export const LuxuryGiftOverlay = memo(LuxuryGiftOverlayInner);
