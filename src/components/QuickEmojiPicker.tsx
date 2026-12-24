import { useState } from 'react';
import { Smile, X } from 'lucide-react';

const EMOJI_GROUPS: Array<{ label: string; emojis: string[] }> = [
  {
    label: 'Faces',
    emojis: [
      '😀', '😂', '🥹', '😍', '🥰', '😘', '😎', '🤩',
      '🥳', '😜', '😇', '🤗', '🤭', '😉', '😴', '😭',
      '😡', '🤯', '😱', '🤔', '🫡', '🙏', '👏', '🔥',
    ],
  },
  {
    label: 'Love & VIP',
    emojis: [
      '❤️', '💖', '💘', '💝', '💋', '🌹', '👑', '💎',
      '🏆', '🎉', '🎊', '✨', '💫', '⭐', '🌟', '🎁',
      '🧧', '🦁', '🦋', '🍀', '🥂', '🎤', '🎧', '🎶',
    ],
  },
  {
    label: 'Games',
    emojis: [
      '🎲', '🎮', '🎯', '🃏', '🪙', '💰', '🚀', '⚡',
      '👍', '👎', '👌', '✌️', '🤝', '🫶', '💪', '💯',
    ],
  },
];

interface QuickEmojiPickerProps {
  onSelect: (emoji: string) => void;
  buttonClassName?: string;
  popoverAlign?: 'left' | 'right';
}

export function QuickEmojiPicker({
  onSelect,
  buttonClassName = 'w-10 h-10 rounded-full bg-white/8 hover:bg-white/15 text-[#F5B731] flex items-center justify-center shrink-0 cursor-pointer',
  popoverAlign = 'left',
}: QuickEmojiPickerProps) {
  const [open, setOpen] = useState(false);
  const [groupIdx, setGroupIdx] = useState(0);

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Emoji picker"
        title="Insert emoji"
        className={buttonClassName}
      >
        <Smile className="w-5 h-5" />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div
            className={`absolute bottom-12 ${
              popoverAlign === 'right' ? 'right-0' : 'left-0'
            } z-50 w-64 rounded-2xl bg-[#241822] border border-[#F5B731]/35 shadow-2xl p-2.5 space-y-2`}
          >
            <div className="flex items-center justify-between gap-1 border-b border-white/10 pb-1.5">
              <div className="flex items-center gap-1">
                {EMOJI_GROUPS.map((g, idx) => (
                  <button
                    key={g.label}
                    type="button"
                    onClick={() => setGroupIdx(idx)}
                    className={`px-2 py-0.5 rounded-lg text-[10px] font-bold cursor-pointer ${
                      groupIdx === idx
                        ? 'bg-[#F5B731] text-[#140E07]'
                        : 'text-[#A9A4B2] hover:bg-white/10'
                    }`}
                  >
                    {g.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close emoji picker"
                className="w-5 h-5 rounded-full hover:bg-white/10 flex items-center justify-center text-[#A9A4B2] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-8 gap-1 max-h-40 overflow-y-auto">
              {EMOJI_GROUPS[groupIdx].emojis.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => {
                    onSelect(emoji);
                    setOpen(false);
                  }}
                  className="h-7 w-7 rounded-lg hover:bg-white/10 flex items-center justify-center text-base cursor-pointer active:scale-90 transition-transform"
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
