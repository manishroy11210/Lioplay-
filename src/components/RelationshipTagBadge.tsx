import { getRelationshipTagMeta } from '../lib/shopCatalog';
import type { RelationshipTagId } from '../types';

export function RelationshipTagIcon({
  tagId,
  className = 'w-4 h-4',
}: {
  tagId: RelationshipTagId;
  className?: string;
}) {
  if (tagId === 'bro') {
    // Blue Fist ("blue hath wala")
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
        <defs>
          <linearGradient id="broFistGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#93C5FD" />
            <stop offset="100%" stopColor="#2563EB" />
          </linearGradient>
        </defs>
        <path
          d="M9 12.5C9 10.6 10.5 9 12.4 9H13.5V15H9V12.5ZM13.5 8.5C13.5 7.4 14.4 6.5 15.5 6.5H16.8V15H13.5V8.5ZM16.8 8C16.8 7 17.6 6.2 18.6 6.2H19.9V15H16.8V8ZM19.9 9.5C19.9 8.6 20.6 7.9 21.5 7.9H22.2C23.5 7.9 24.5 8.9 24.5 10.2V16.8C24.5 21 21.3 24.5 17 24.5H15C11.4 24.5 8.5 21.6 8.5 18V15.5H17.5C18.6 15.5 19.5 16.4 19.5 17.5C19.5 18.3 18.8 19 18 19H14.5"
          fill="url(#broFistGrad)"
          stroke="#EFF6FF"
          strokeWidth="1.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (tagId === 'siblings') {
    // 4-Leaf Clover ("siblings 4 clover wala")
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
        <defs>
          <linearGradient id="cloverGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#99F6E4" />
            <stop offset="100%" stopColor="#0D9488" />
          </linearGradient>
        </defs>
        <path
          d="M16 15.5C12.5 12 10.5 7.5 13.8 5.5C15.4 4.5 16 6.5 16 6.5C16 6.5 16.6 4.5 18.2 5.5C21.5 7.5 19.5 12 16 15.5Z"
          fill="url(#cloverGrad)"
        />
        <path
          d="M16 16.5C19.5 20 21.5 24.5 18.2 26.5C16.6 27.5 16 25.5 16 25.5C16 25.5 15.4 27.5 13.8 26.5C10.5 24.5 12.5 20 16 16.5Z"
          fill="url(#cloverGrad)"
        />
        <path
          d="M15.5 16C12 19.5 7.5 21.5 5.5 18.2C4.5 16.6 6.5 16 6.5 16C6.5 16 4.5 15.4 5.5 13.8C7.5 10.5 12 12.5 15.5 16Z"
          fill="url(#cloverGrad)"
        />
        <path
          d="M16.5 16C20 12.5 24.5 10.5 26.5 13.8C27.5 15.4 25.5 16 25.5 16C25.5 16 27.5 16.6 26.5 18.2C24.5 21.5 20 19.5 16.5 16Z"
          fill="url(#cloverGrad)"
        />
        <circle cx="16" cy="16" r="2.2" fill="#ECFEFF" />
      </svg>
    );
  }

  if (tagId === 'confidant') {
    // Purple Puzzle Piece ("confidant purple puzzle wala")
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
        <defs>
          <linearGradient id="puzzleGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#D8B4FE" />
            <stop offset="100%" stopColor="#7C3AED" />
          </linearGradient>
        </defs>
        <path
          d="M13 6C13 4.6 14.3 3.5 16 3.5C17.7 3.5 19 4.6 19 6C19 6.6 18.8 7.1 18.5 7.5H23.5C24.6 7.5 25.5 8.4 25.5 9.5V14C25.9 13.7 26.4 13.5 27 13.5C28.4 13.5 29.5 14.7 29.5 16.2C29.5 17.7 28.4 19 27 19C26.4 19 25.9 18.8 25.5 18.5V23.5C25.5 24.6 24.6 25.5 23.5 25.5H18.5C18.8 25.1 19 24.6 19 24C19 22.6 17.7 21.5 16 21.5C14.3 21.5 13 22.6 13 24C13 24.6 13.2 25.1 13.5 25.5H8.5C7.4 25.5 6.5 24.6 6.5 23.5V18.5C6.1 18.8 5.6 19 5 19C3.6 19 2.5 17.7 2.5 16.2C2.5 14.7 3.6 13.5 5 13.5C5.6 13.5 6.1 13.7 6.5 14V9.5C6.5 8.4 7.4 7.5 8.5 7.5H13.5C13.2 7.1 13 6.6 13 6Z"
          fill="url(#puzzleGrad)"
          stroke="#F3E8FF"
          strokeWidth="1.1"
        />
      </svg>
    );
  }

  if (tagId === 'bestie') {
    // Pink Ribbon Bow ("bestie ribbon wala")
    return (
      <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
        <defs>
          <linearGradient id="ribbonGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FBCFE8" />
            <stop offset="100%" stopColor="#EC4899" />
          </linearGradient>
        </defs>
        <path
          d="M14 16L6.5 11C4.8 9.9 4.5 12.2 5.2 14.2L6.8 18.2C7.4 19.7 9.2 20.1 10.7 19.1L14 16Z"
          fill="url(#ribbonGrad)"
        />
        <path
          d="M18 16L25.5 11C27.2 9.9 27.5 12.2 26.8 14.2L25.2 18.2C24.6 19.7 22.8 20.1 21.3 19.1L18 16Z"
          fill="url(#ribbonGrad)"
        />
        <path d="M14 18L9.5 26L13 24.5L15.5 19" fill="#F472B6" />
        <path d="M18 18L22.5 26L19 24.5L16.5 19" fill="#F472B6" />
        <circle cx="16" cy="16" r="3" fill="#FDF2F8" stroke="#EC4899" strokeWidth="1.2" />
      </svg>
    );
  }

  // Guardian Orange Shield
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="shieldGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FDBA74" />
          <stop offset="100%" stopColor="#EA580C" />
        </linearGradient>
      </defs>
      <path
        d="M16 4L25 7.5V15.5C25 21.3 21.2 26 16 28C10.8 26 7 21.3 7 15.5V7.5L16 4Z"
        fill="url(#shieldGrad)"
        stroke="#FFF7ED"
        strokeWidth="1.2"
      />
      <path
        d="M16 11L17.6 14.2L21 14.7L18.5 17.1L19.1 20.5L16 18.9L12.9 20.5L13.5 17.1L11 14.7L14.4 14.2L16 11Z"
        fill="#FFF7ED"
      />
    </svg>
  );
}

export function RelationshipTagPill({
  tagId,
  level = 1,
  compact = false,
}: {
  tagId: RelationshipTagId;
  level?: number;
  compact?: boolean;
}) {
  const meta = getRelationshipTagMeta(tagId);
  return (
    <span
      className={`inline-flex items-center gap-0.5 rounded-full border font-bold shrink-0 ${
        compact ? 'px-1 py-[1px] text-[7px]' : 'px-1.5 py-0.5 text-[9px]'
      }`}
      style={{
        backgroundColor: meta.pillBg,
        borderColor: meta.pillBorder,
        color: meta.pillText,
      }}
    >
      <RelationshipTagIcon tagId={tagId} className={compact ? 'w-2.5 h-2.5' : 'w-3 h-3'} />
      <span>{meta.label}</span>
      {!compact && <span className="opacity-85">Lv.{level}</span>}
    </span>
  );
}
