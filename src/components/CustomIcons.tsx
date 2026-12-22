import React from 'react';

/**
 * Shared ornate onion-dome / royal arch shield silhouette matching the exact
 * icon frames in the user's reference screenshots.
 */
const ARCH_FRAME_PATH =
  'M24 3C26.5 6.8 33.5 9.8 38.2 15.6C42.2 20.5 42.6 28.4 39.2 34.4C35.8 40.4 29.6 43.8 24 45.2C18.4 43.8 12.2 40.4 8.8 34.4C5.4 28.4 5.8 20.5 9.8 15.6C14.5 9.8 21.5 6.8 24 3Z';

/* ============================================================
 * 1. HOME QUICK ACTION ICONS (Ranking · Tasks · Friends)
 * Matches Screenshot_20261222_140234
 * ============================================================ */

export function RankingDomeIcon({ className = 'w-14 h-14' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="rankOuter" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#E97BFF" />
          <stop offset="50%" stopColor="#B04CFF" />
          <stop offset="100%" stopColor="#7C2AE8" />
        </linearGradient>
        <linearGradient id="rankInner" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#C964FF" />
          <stop offset="100%" stopColor="#8F3BFF" />
        </linearGradient>
        <linearGradient id="trophyCup" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFFDE0" />
          <stop offset="48%" stopColor="#FFF2A6" />
          <stop offset="100%" stopColor="#F8C944" />
        </linearGradient>
        <linearGradient id="trophyGold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFE15B" />
          <stop offset="100%" stopColor="#DF8C07" />
        </linearGradient>
      </defs>
      {/* Outer glowing arch */}
      <path d={ARCH_FRAME_PATH} fill="url(#rankOuter)" />
      {/* Inner recessed arch */}
      <path
        d={ARCH_FRAME_PATH}
        transform="translate(24 24.4) scale(0.84) translate(-24 -24)"
        fill="url(#rankInner)"
      />
      {/* Left & Right handles */}
      <path
        d="M14.5 16.5C10.5 16.5 9.8 21.8 14 23.8L15.4 22.3C12.8 21.1 12.8 18.4 14.9 18.4Z"
        fill="url(#trophyGold)"
      />
      <path
        d="M33.5 16.5C37.5 16.5 38.2 21.8 34 23.8L32.6 22.3C35.2 21.1 35.2 18.4 33.1 18.4Z"
        fill="url(#trophyGold)"
      />
      {/* Trophy stem & base */}
      <path d="M21 29.2H27V33.6H21Z" fill="url(#trophyGold)" />
      <rect x="16.2" y="32.8" width="15.6" height="3.2" rx="1.6" fill="url(#trophyGold)" />
      <rect x="17.8" y="33.4" width="12.4" height="1.1" rx="0.55" fill="#FFF3AE" opacity="0.7" />
      {/* Trophy cup body */}
      <path
        d="M14.2 15.2H33.8L32.3 23.8C31.5 28 28.1 30.8 24 30.8C19.9 30.8 16.5 28 15.7 23.8L14.2 15.2Z"
        fill="url(#trophyCup)"
        stroke="#F6B92A"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      {/* Top rim */}
      <rect x="13.2" y="13.8" width="21.6" height="2.6" rx="1.3" fill="url(#trophyGold)" />
      {/* Center diamond emblem */}
      <path
        d="M24 18.5L26.8 22.8L24 27.1L21.2 22.8Z"
        fill="#FFD23F"
        stroke="#E4960D"
        strokeWidth="0.9"
      />
      <path d="M24 19.8L25.4 22.8L24 25.5Z" fill="#FFF5BA" opacity="0.75" />
    </svg>
  );
}

export function TasksDomeIcon({
  className = 'w-14 h-14',
  showDot = false,
}: {
  className?: string;
  showDot?: boolean;
}) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="taskOuter" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#65D6FF" />
          <stop offset="55%" stopColor="#3B8CFF" />
          <stop offset="100%" stopColor="#265EE8" />
        </linearGradient>
        <linearGradient id="taskInner" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#58C4FF" />
          <stop offset="100%" stopColor="#357DFF" />
        </linearGradient>
        <linearGradient id="taskBoard" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#E4ECFF" />
        </linearGradient>
        <linearGradient id="taskClip" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFE96A" />
          <stop offset="100%" stopColor="#E99A08" />
        </linearGradient>
        <linearGradient id="taskCheck" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FF7A59" />
          <stop offset="100%" stopColor="#EF4444" />
        </linearGradient>
      </defs>
      <path d={ARCH_FRAME_PATH} fill="url(#taskOuter)" />
      <path
        d={ARCH_FRAME_PATH}
        transform="translate(24 24.4) scale(0.84) translate(-24 -24)"
        fill="url(#taskInner)"
      />
      {/* Clipboard outer rim */}
      <rect x="14.5" y="13.8" width="19" height="22.8" rx="3.4" fill="#DCE6FF" />
      {/* Clipboard white sheet */}
      <rect x="16.2" y="15.8" width="15.6" height="19" rx="2" fill="url(#taskBoard)" />
      {/* Top golden clip */}
      <rect x="19" y="12.2" width="10" height="4.8" rx="1.6" fill="url(#taskClip)" />
      <circle cx="24" cy="12" r="2.2" fill="url(#taskClip)" />
      <circle cx="24" cy="12" r="0.9" fill="#50B9FF" />
      {/* Red bold checkmark */}
      <path
        d="M19 25.4L22.5 28.9L29.3 21.4"
        fill="none"
        stroke="url(#taskCheck)"
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Optional notification dot */}
      {showDot && <circle cx="38.5" cy="9.5" r="4.4" fill="#FF4D4F" stroke="#FFFFFF" strokeWidth="1.2" />}
    </svg>
  );
}

export function FriendsDomeIcon({
  photoURL,
  name = 'Friend',
  className = 'w-14 h-14',
}: {
  photoURL?: string;
  name?: string;
  className?: string;
}) {
  const clipId = 'friendsDomeClip';
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="friendsOuter" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#35E59A" />
          <stop offset="50%" stopColor="#2FD1C5" />
          <stop offset="100%" stopColor="#38BDF8" />
        </linearGradient>
        <clipPath id={clipId}>
          <circle cx="24" cy="24.5" r="14.2" />
        </clipPath>
      </defs>
      {/* Glowing mint/teal dome ring */}
      <path d={ARCH_FRAME_PATH} fill="url(#friendsOuter)" />
      {/* Dark inner backing */}
      <circle cx="24" cy="24.5" r="14.4" fill="#18202C" />
      {photoURL ? (
        <image
          href={photoURL}
          x="9.5"
          y="10"
          width="29"
          height="29"
          preserveAspectRatio="xMidYMid slice"
          clipPath={`url(#${clipId})`}
        />
      ) : (
        <g clipPath={`url(#${clipId})`}>
          <circle cx="24" cy="24.5" r="14.4" fill="#1E293B" />
          <circle cx="24" cy="20.5" r="5.2" fill="#5EEAD4" />
          <path d="M13 38C13.8 31.2 18.4 27.8 24 27.8C29.6 27.8 34.2 31.2 35 38Z" fill="#2DD4BF" />
          <text
            x="24"
            y="24"
            textAnchor="middle"
            fill="#0F172A"
            fontSize="0"
          >
            {name}
          </text>
        </g>
      )}
      <circle cx="24" cy="24.5" r="14.3" fill="none" stroke="url(#friendsOuter)" strokeWidth="1.6" />
    </svg>
  );
}

/* ============================================================
 * 2. ME PROFILE TOP 4 QUICK ICONS (VIP · Shop · My Home · Visitors)
 * Matches Screenshot_20261222_140321 & Screenshot_20261222_140313
 * ============================================================ */

export function VipGemIcon({ className = 'w-11 h-11' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="vipGemTop" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFF07A" />
          <stop offset="100%" stopColor="#FBBF24" />
        </linearGradient>
        <linearGradient id="vipGemBody" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFE14C" />
          <stop offset="55%" stopColor="#F5B31C" />
          <stop offset="100%" stopColor="#DE8904" />
        </linearGradient>
        <linearGradient id="vipVGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#D97706" />
          <stop offset="100%" stopColor="#A14E02" />
        </linearGradient>
      </defs>
      {/* Faceted golden diamond */}
      <path
        d="M12.5 10.5H35.5L43 20.2L24 40.5L5 20.2Z"
        fill="url(#vipGemBody)"
        stroke="#FCD34D"
        strokeWidth="1"
        strokeLinejoin="round"
      />
      {/* Top shine facet */}
      <path d="M12.5 10.5H35.5L43 20.2H5Z" fill="url(#vipGemTop)" />
      {/* Inner faceted V highlight */}
      <path
        d="M15.5 18.2L24 33.4L32.5 18.2"
        fill="none"
        stroke="url(#vipVGrad)"
        strokeWidth="4.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M16 17.5L24 31.8L32 17.5"
        fill="none"
        stroke="#FFE066"
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.35"
      />
    </svg>
  );
}

export function ShopStoreIcon({ className = 'w-11 h-11' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="shopAwning" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#86EFAC" />
          <stop offset="100%" stopColor="#16B981" />
        </linearGradient>
        <linearGradient id="shopWall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#34D399" />
          <stop offset="100%" stopColor="#0D9488" />
        </linearGradient>
        <linearGradient id="shopDoor" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#115E59" />
          <stop offset="100%" stopColor="#0D9488" />
        </linearGradient>
      </defs>
      {/* Shop wall body */}
      <rect x="9.5" y="20" width="29" height="18.5" rx="4.5" fill="url(#shopWall)" />
      {/* Awning roof with soft scallops */}
      <path
        d="M9.5 13.5C9.5 11.4 11.2 9.8 13.3 9.8H34.7C36.8 9.8 38.5 11.4 38.5 13.5L40.8 21C40.8 23.6 38.7 25.5 36.2 25.5C34.5 25.5 33 24.6 32.2 23.2C31.4 24.6 29.8 25.5 28.1 25.5C26.4 25.5 24.8 24.6 24 23.2C23.2 24.6 21.6 25.5 19.9 25.5C18.2 25.5 16.6 24.6 15.8 23.2C15 24.6 13.5 25.5 11.8 25.5C9.3 25.5 7.2 23.6 7.2 21L9.5 13.5Z"
        fill="url(#shopAwning)"
      />
      {/* Glossy awning stripes */}
      <path d="M16 10.5L13 22" stroke="#D1FAE5" strokeWidth="2.5" strokeLinecap="round" opacity="0.45" />
      <path d="M24 10.5V22" stroke="#D1FAE5" strokeWidth="2.5" strokeLinecap="round" opacity="0.45" />
      <path d="M32 10.5L35 22" stroke="#D1FAE5" strokeWidth="2.5" strokeLinecap="round" opacity="0.45" />
      {/* Arched doorway */}
      <path
        d="M17.5 38.5V31.5C17.5 27.6 20.4 25.8 24 24.5C27.6 25.8 30.5 27.6 30.5 31.5V38.5Z"
        fill="url(#shopDoor)"
        opacity="0.78"
      />
      {/* Subtle doorway highlight */}
      <path
        d="M19.8 38.5V32C19.8 29.4 21.8 27.8 24 26.8C26.2 27.8 28.2 29.4 28.2 32V38.5Z"
        fill="#A7F3D0"
        opacity="0.35"
      />
    </svg>
  );
}

export function MyHomeHeartIcon({ className = 'w-11 h-11' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="homeRoof" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FF9AA2" />
          <stop offset="100%" stopColor="#F43F5E" />
        </linearGradient>
        <linearGradient id="homeBody" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FF758F" />
          <stop offset="100%" stopColor="#E11D48" />
        </linearGradient>
      </defs>
      {/* House base */}
      <path
        d="M11 21L24 10L37 21V34.5C37 36.8 35.1 38.5 32.8 38.5H15.2C12.9 38.5 11 36.8 11 34.5V21Z"
        fill="url(#homeBody)"
      />
      {/* Glossy coral roof cap */}
      <path
        d="M6.8 22.8L21.7 9.6C23 8.4 25 8.4 26.3 9.6L41.2 22.8C42.2 23.7 41.6 25.3 40.3 25.3H37.8L24 13.1L10.2 25.3H7.7C6.4 25.3 5.8 23.7 6.8 22.8Z"
        fill="url(#homeRoof)"
      />
      {/* White 4-point sparkle star */}
      <path
        d="M24 20.2C24.5 24.4 25.6 25.5 29.8 26C25.6 26.5 24.5 27.6 24 31.8C23.5 27.6 22.4 26.5 18.2 26C22.4 25.5 23.5 24.4 24 20.2Z"
        fill="#FFFFFF"
      />
      <circle cx="24" cy="26" r="1.4" fill="#FFE4E6" opacity="0.7" />
    </svg>
  );
}

export function VisitorsEyeIcon({ className = 'w-11 h-11' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="eyeOuter" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#67E8F9" />
          <stop offset="55%" stopColor="#0EA5E9" />
          <stop offset="100%" stopColor="#0284C7" />
        </linearGradient>
        <linearGradient id="eyePupil" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#BAE6FD" />
        </linearGradient>
      </defs>
      {/* Smooth glossy almond eye */}
      <path
        d="M5 24C10.2 15.2 16.8 11 24 11C31.2 11 37.8 15.2 43 24C37.8 32.8 31.2 37 24 37C16.8 37 10.2 32.8 5 24Z"
        fill="url(#eyeOuter)"
      />
      {/* Top glossy eyelid highlight */}
      <path
        d="M11 19.5C15 15.3 19.5 13.5 24 13.5C28.5 13.5 33 15.3 37 19.5"
        fill="none"
        stroke="#CFFAFE"
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.45"
      />
      {/* Bright inner iris crescent */}
      <circle cx="24" cy="24" r="8.2" fill="url(#eyePupil)" />
      {/* Glossy notch highlight */}
      <circle cx="27.2" cy="20.8" r="3.4" fill="#38BDF8" opacity="0.88" />
    </svg>
  );
}

/* ============================================================
 * 3. ME PROFILE LIST ROW ORNATE BRONZE MEDALLION FRAME
 * Matches Screenshot_20261222_140313
 * ============================================================ */

export function BronzeMedallion({
  children,
  className = 'w-9 h-9',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span className={`relative inline-flex items-center justify-center shrink-0 ${className}`}>
      <svg viewBox="0 0 40 40" className="absolute inset-0 w-full h-full" aria-hidden="true">
        {/* Royal bronze lantern / lotus octagonal frame */}
        <path
          d="M20 2.5C22.4 5.5 27.6 6.8 30.8 9.8C34 12.8 35.6 17.6 35.6 20C35.6 22.4 34 27.2 30.8 30.2C27.6 33.2 22.4 34.5 20 37.5C17.6 34.5 12.4 33.2 9.2 30.2C6 27.2 4.4 22.4 4.4 20C4.4 17.6 6 12.8 9.2 9.8C12.4 6.8 17.6 5.5 20 2.5Z"
          fill="#4E382E"
          stroke="#755546"
          strokeWidth="1.2"
        />
        <circle cx="20" cy="20" r="11.2" fill="#2A1D19" />
      </svg>
      <span className="relative z-10 flex items-center justify-center text-[#F3E5D8]">
        {children}
      </span>
    </span>
  );
}

/* ============================================================
 * 4. DISCOVER / OTHER ICONS (Moments · Church · Family · Nearby)
 * Matches Screenshot_20261222_140331
 * ============================================================ */

export function MomentsSwirlIcon({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="momArc1" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#6366F1" />
        </linearGradient>
        <linearGradient id="momArc2" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#C084FC" />
          <stop offset="100%" stopColor="#F43F5E" />
        </linearGradient>
        <linearGradient id="momArc3" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FB923C" />
          <stop offset="100%" stopColor="#FACC15" />
        </linearGradient>
        <linearGradient id="momArc4" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#4ADE80" />
          <stop offset="100%" stopColor="#2DD4BF" />
        </linearGradient>
      </defs>
      {/* Multi-color swirling aperture blades */}
      <path d="M24 6C31.5 6 38 10.6 40.7 17.2C36 14 29.8 13.8 24.5 16.5C21.8 12.2 21.5 8.5 24 6Z" fill="url(#momArc1)" />
      <path d="M40.7 17.2C43.5 24.2 41.8 32.5 36.2 37.5C36.8 31.8 33.8 26.2 28.8 23.2C31.4 18.6 35.8 16.2 40.7 17.2Z" fill="url(#momArc2)" />
      <path d="M36.2 37.5C30.4 42.6 22 43.4 15.2 40C20.2 38.2 24.2 34 25.4 28.6C30.2 29.8 34.4 33 36.2 37.5Z" fill="url(#momArc3)" />
      <path d="M15.2 40C8.4 36.4 4.8 28.8 6.4 21.2C10.2 24.8 15.5 26 20.6 24.2C21.2 29.6 19.2 35.8 15.2 40Z" fill="url(#momArc4)" />
      <path d="M6.4 21.2C8 13 15 6.8 24 6C21.8 10.8 22 16 24.2 19.8C19.2 21.5 11.4 23.2 6.4 21.2Z" fill="#06B6D4" opacity="0.9" />
      {/* Clean white inner aperture */}
      <circle cx="24" cy="24" r="9.2" fill="#FFFFFF" />
    </svg>
  );
}

export function ChurchRingsIcon({ className = 'w-12 h-12' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="churchBg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFD6E7" />
          <stop offset="100%" stopColor="#FF9EC6" />
        </linearGradient>
        <linearGradient id="churchArch" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FF6AA8" />
          <stop offset="100%" stopColor="#EC2B7E" />
        </linearGradient>
      </defs>
      {/* Soft pink arch backdrop */}
      <path d="M9 36V22C9 12.6 15.7 7 24 7C32.3 7 39 12.6 39 22V36C39 38.8 36.8 40 34 40H14C11.2 40 9 38.8 9 36Z" fill="url(#churchBg)" />
      {/* Inner wedding chapel arch */}
      <path d="M13 38V23C13 16 17.8 11.5 24 11.5C30.2 11.5 35 16 35 23V38Z" fill="url(#churchArch)" />
      {/* Intertwined rings */}
      <circle cx="19.5" cy="28" r="5.6" fill="none" stroke="#FFEBF3" strokeWidth="2.4" />
      <circle cx="28.5" cy="28" r="5.6" fill="none" stroke="#FFFFFF" strokeWidth="2.4" />
      {/* Tiny diamond atop right ring */}
      <path d="M28.5 19.6L30.8 22L28.5 23.6L26.2 22Z" fill="#FFFFFF" />
      <path d="M19.5 20.6L21.2 22.4L19.5 23.8L17.8 22.4Z" fill="#FFE4F0" />
    </svg>
  );
}

export function FamilyShieldIcon({ className = 'w-12 h-12' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="famOuter" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFE1B6" />
          <stop offset="100%" stopColor="#FBB879" />
        </linearGradient>
        <linearGradient id="famBanner" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFB86B" />
          <stop offset="100%" stopColor="#F27A2E" />
        </linearGradient>
      </defs>
      {/* Soft warm halo */}
      <rect x="6" y="8" width="36" height="32" rx="10" fill="url(#famOuter)" opacity="0.55" />
      {/* Shield banner */}
      <path
        d="M12 10H36C37.7 10 39 11.3 39 13V28.5C39 31.8 36.2 34.4 24 40C11.8 34.4 9 31.8 9 28.5V13C9 11.3 10.3 10 12 10Z"
        fill="url(#famBanner)"
        stroke="#FFF3E0"
        strokeWidth="1.2"
      />
      {/* Top banner ribbon bar */}
      <rect x="11.5" y="12.5" width="25" height="3.2" rx="1.6" fill="#FFE8C8" opacity="0.8" />
      {/* Crisp white 5-point star */}
      <path
        d="M24 19L26.2 23.6L31.2 24.3L27.5 27.8L28.4 32.8L24 30.4L19.6 32.8L20.5 27.8L16.8 24.3L21.8 23.6Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

export function NearbyPinIcon({ className = 'w-12 h-12' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="nearBg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#CCFAEA" />
          <stop offset="100%" stopColor="#8EF0CF" />
        </linearGradient>
        <linearGradient id="nearPin" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#34E5B5" />
          <stop offset="100%" stopColor="#0DA97E" />
        </linearGradient>
      </defs>
      {/* Rounded soft mint backdrop */}
      <path
        d="M8 31C8 18 14 8 24 8C34 8 40 18 40 31C40 36.2 35.8 40 30.5 40H17.5C12.2 40 8 36.2 8 31Z"
        fill="url(#nearBg)"
      />
      {/* Location pin */}
      <path
        d="M24 12C18.5 12 14 16.4 14 21.8C14 29.2 24 37.5 24 37.5C24 37.5 34 29.2 34 21.8C34 16.4 29.5 12 24 12Z"
        fill="url(#nearPin)"
      />
      {/* White glossy dot */}
      <circle cx="24" cy="21.5" r="4.8" fill="#FFFFFF" />
      <circle cx="24" cy="21.5" r="2.2" fill="#CCFBF1" opacity="0.6" />
    </svg>
  );
}

/* ============================================================
 * 5. BOTTOM NAVIGATION BAR ICONS (Exact silhouettes from screenshots)
 * ============================================================ */

export function NavHomeIcon({ active, className = 'w-6 h-6' }: { active: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 28 28" className={className} aria-hidden="true">
      {active ? (
        <>
          <path
            d="M14 3.5L23 8.8V19.2L14 24.5L5 19.2V8.8Z"
            fill="#F5B731"
          />
          <circle cx="14" cy="14" r="4.5" fill="#2A1D18" opacity="0.35" />
          <path d="M14 8.5L18.8 11.3V16.7L14 19.5L9.2 16.7V11.3Z" fill="#FFF3C4" />
        </>
      ) : (
        <>
          <path
            d="M14 4L22.5 9V19L14 24L5.5 19V9Z"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <path
            d="M14 8.8L18.4 11.4V16.6L14 19.2L9.6 16.6V11.4Z"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinejoin="round"
            opacity="0.7"
          />
        </>
      )}
    </svg>
  );
}

export function NavVoiceRoomIcon({
  active,
  className = 'w-6 h-6',
}: {
  active: boolean;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 28 28" className={className} aria-hidden="true">
      <path
        d="M5 13.5C5 12.2 5.6 11 6.7 10.2L12.6 5.6C13.4 5 14.6 5 15.4 5.6L21.3 10.2C22.4 11 23 12.2 23 13.5V20.5C23 22.1 21.7 23.4 20.1 23.4H7.9C6.3 23.4 5 22.1 5 20.5V13.5Z"
        fill={active ? '#F5B731' : 'none'}
        stroke={active ? '#F5B731' : 'currentColor'}
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      {/* Sound equalizer bars inside */}
      <line
        x1="10.5"
        y1="14.5"
        x2="10.5"
        y2="18.8"
        stroke={active ? '#24191F' : 'currentColor'}
        strokeWidth="2"
        strokeLinecap="round"
      />
      <line
        x1="14"
        y1="11.8"
        x2="14"
        y2="19.5"
        stroke={active ? '#24191F' : 'currentColor'}
        strokeWidth="2"
        strokeLinecap="round"
      />
      <line
        x1="17.5"
        y1="14.5"
        x2="17.5"
        y2="18.8"
        stroke={active ? '#24191F' : 'currentColor'}
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function NavChatsIcon({ active, className = 'w-6 h-6' }: { active: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 28 28" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="navChatActive" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#3EF2D4" />
          <stop offset="100%" stopColor="#0DD3BA" />
        </linearGradient>
      </defs>
      <path
        d="M5 12.2C5 7.9 9 4.5 14 4.5C19 4.5 23 7.9 23 12.2C23 16.5 19 19.9 14 19.9C12.5 19.9 11 19.6 9.8 19.1L5.2 21.6C4.7 21.9 4.2 21.4 4.4 20.9L5.9 17C5.3 15.6 5 13.9 5 12.2Z"
        fill={active ? 'url(#navChatActive)' : 'none'}
        stroke={active ? 'none' : 'currentColor'}
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      {/* Two chat lines inside */}
      <line
        x1="10"
        y1="10.8"
        x2="18"
        y2="10.8"
        stroke={active ? '#FFFFFF' : 'currentColor'}
        strokeWidth="2"
        strokeLinecap="round"
      />
      <line
        x1="10"
        y1="14.2"
        x2="15.2"
        y2="14.2"
        stroke={active ? '#FFFFFF' : 'currentColor'}
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function NavDiscoverIcon({
  active,
  className = 'w-6 h-6',
}: {
  active: boolean;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 28 28" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="navDiscActive" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#3EF2D4" />
          <stop offset="100%" stopColor="#0DD3BA" />
        </linearGradient>
      </defs>
      {/* Rounded octagon compass */}
      <path
        d="M11 4.2H17L23.8 11V17L17 23.8H11L4.2 17V11Z"
        fill={active ? 'url(#navDiscActive)' : 'none'}
        stroke={active ? 'none' : 'currentColor'}
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      {/* Compass needle diamond */}
      <path
        d="M17.5 10.5L15.4 15.4L10.5 17.5L12.6 12.6Z"
        fill={active ? '#FFFFFF' : 'none'}
        stroke={active ? '#FFFFFF' : 'currentColor'}
        strokeWidth={active ? '0.6' : '1.6'}
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function NavMeIcon({ active, className = 'w-6 h-6' }: { active: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 28 28" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="navMeActive" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFF176" />
          <stop offset="100%" stopColor="#EAB308" />
        </linearGradient>
      </defs>
      {/* Head */}
      <circle
        cx="14"
        cy="9.5"
        r="4.5"
        fill={active ? 'url(#navMeActive)' : 'none'}
        stroke={active ? 'none' : 'currentColor'}
        strokeWidth="1.9"
      />
      {/* Shoulders */}
      <path
        d="M6 21.8C6 18.2 9.4 16 14 16C18.6 16 22 18.2 22 21.8C22 22.7 21.3 23.4 20.4 23.4H7.6C6.7 23.4 6 22.7 6 21.8Z"
        fill={active ? 'url(#navMeActive)' : 'none'}
        stroke={active ? 'none' : 'currentColor'}
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
    </svg>
  );
}
