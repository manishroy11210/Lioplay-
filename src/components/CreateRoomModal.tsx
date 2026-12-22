import { useState } from 'react';
import { X } from 'lucide-react';
import { COVER_IMAGES } from '../lib/catalog';
import { ROOM_CREATION_COST } from '../lib/firestoreService';
import type { RoomCategory, RoomCoverKey, VoiceRoom } from '../types';
import { LioCoinIcon } from './LioCoinIcon';

interface CreateRoomModalProps {
  userCoins: number;
  existingRoom?: VoiceRoom | null;
  onOpenExistingRoom?: (room: VoiceRoom) => void;
  onClose: () => void;
  onOpenWallet?: () => void;
  onCreate: (input: {
    title: string;
    category: RoomCategory;
    description: string;
    coverKey: RoomCoverKey;
  }) => Promise<void>;
}

const CATEGORIES: RoomCategory[] = ['Music', 'Shayari', 'Chai & Chat', 'Night Lounge'];
const COVERS: Array<{ key: RoomCoverKey; label: string }> = [
  { key: 'lounge', label: 'Velvet Lounge' },
  { key: 'music', label: 'Acoustic Studio' },
  { key: 'courtyard', label: 'Diya Courtyard' },
];

export function CreateRoomModal({
  userCoins,
  existingRoom,
  onOpenExistingRoom,
  onClose,
  onOpenWallet,
  onCreate,
}: CreateRoomModalProps) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<RoomCategory>('Music');
  const [description, setDescription] = useState('');
  const [coverKey, setCoverKey] = useState<RoomCoverKey>('lounge');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasEnoughCoins = userCoins >= ROOM_CREATION_COST;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasEnoughCoins) {
      setError(`Room banane ke liye ${ROOM_CREATION_COST.toLocaleString()} Lio Coin chahiye.`);
      return;
    }
    if (title.trim().length < 2) {
      setError('Please enter a room title (at least 2 characters).');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onCreate({ title: title.trim(), category, description: description.trim(), coverKey });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create room.');
    } finally {
      setSaving(false);
    }
  };

  if (existingRoom) {
    return (
      <div
        className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        onClick={onClose}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-md bg-[#15131B] border border-[#F5B731]/30 rounded-3xl p-6 space-y-5 text-center"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-semibold text-[#F7F5F0]">1 Room Limit</h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="min-h-[38px] min-w-[38px] rounded-xl bg-white/6 hover:bg-white/12 flex items-center justify-center text-[#A9A4B2] hover:text-[#F7F5F0] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="rounded-2xl bg-[#F5B731]/10 border border-[#F5B731]/30 p-4 space-y-1.5">
            <p className="text-sm font-bold text-[#FFE6A3]">
              Aap sirf 1 hi room create kar sakte hain
            </p>
            <p className="text-xs text-[#C9C3D1]">
              Aapka room <span className="text-white font-semibold">&ldquo;{existingRoom.title}&rdquo;</span> pehle se active hai.
            </p>
          </div>
          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] px-4 rounded-xl text-sm text-[#A9A4B2] hover:text-[#F7F5F0] cursor-pointer"
            >
              Close
            </button>
            {onOpenExistingRoom && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenExistingRoom(existingRoom);
                }}
                className="min-h-[42px] px-5 rounded-xl bg-[#F5B731] hover:brightness-110 text-[#140E07] text-sm font-bold cursor-pointer"
              >
                Open My Room
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-[#15131B] rounded-3xl p-6 sm:p-7 space-y-5 max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl font-semibold text-[#F7F5F0]">
            Host a Voice Room
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-h-[40px] min-w-[40px] rounded-xl bg-white/6 hover:bg-white/12 flex items-center justify-center text-[#A9A4B2] hover:text-[#F7F5F0] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Room creation fee notice (2,000 Lio Coin) */}
        <div
          className={`rounded-2xl px-4 py-3 flex items-center justify-between gap-3 border ${
            hasEnoughCoins
              ? 'bg-[#F5B731]/10 border-[#F5B731]/30'
              : 'bg-[#F45B69]/12 border-[#F45B69]/40'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <LioCoinIcon size="md" />
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#F7F5F0]">
                Room Cost: {ROOM_CREATION_COST.toLocaleString()} Lio Coin
              </p>
              <p className="text-[11px] text-[#C9C3D1] tabular-nums">
                Your balance: {userCoins.toLocaleString()} Lio Coin
              </p>
            </div>
          </div>
          {!hasEnoughCoins && onOpenWallet && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenWallet();
              }}
              className="min-h-[34px] px-3 rounded-xl bg-[#F5B731] text-[#140E07] text-[11px] font-bold shrink-0 cursor-pointer hover:brightness-110"
            >
              Top Up
            </button>
          )}
        </div>

        <div className="space-y-2">
          <label className="block text-xs font-medium text-[#C9C3D1]" htmlFor="room-title">
            Room Name
          </label>
          <input
            id="room-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={60}
            placeholder="e.g., Late Night Ghazal & Chai"
            className="w-full min-h-[44px] px-4 rounded-xl bg-[#0C0B0F] text-sm text-[#F7F5F0] placeholder-[#6F6A7A] focus:outline-none focus:ring-1 focus:ring-[#F5B731]"
          />
        </div>

        <div className="space-y-2">
          <p className="text-xs font-medium text-[#C9C3D1]">Category</p>
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCategory(c)}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  category === c
                    ? 'bg-[#F5B731] text-[#0C0B0F]'
                    : 'bg-[#0C0B0F] text-[#A9A4B2] hover:text-[#F7F5F0]'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <label className="block text-xs font-medium text-[#C9C3D1]" htmlFor="room-desc">
            Topic / Welcome Note
          </label>
          <textarea
            id="room-desc"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={180}
            rows={2}
            placeholder="What topic or music vibe are you hosting today?"
            className="w-full px-4 py-3 rounded-xl bg-[#0C0B0F] text-sm text-[#F7F5F0] placeholder-[#6F6A7A] focus:outline-none focus:ring-1 focus:ring-[#F5B731] resize-none"
          />
        </div>

        <div className="space-y-2">
          <p className="text-xs font-medium text-[#C9C3D1]">Room Ambience</p>
          <div className="grid grid-cols-3 gap-2.5">
            {COVERS.map((c) => (
              <button
                key={c.key}
                type="button"
                onClick={() => setCoverKey(c.key)}
                className={`rounded-xl overflow-hidden text-left transition-all cursor-pointer ${
                  coverKey === c.key ? 'ring-2 ring-[#F5B731]' : 'opacity-75 hover:opacity-100'
                }`}
              >
                <div className="aspect-[4/3] w-full bg-[#0C0B0F]">
                  <img
                    src={COVER_IMAGES[c.key]}
                    alt={c.label}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <p className="text-[11px] font-medium text-[#F7F5F0] px-2 py-1.5 bg-[#0C0B0F] truncate">
                  {c.label}
                </p>
              </button>
            ))}
          </div>
        </div>

        {error && <p className="text-xs text-[#F45B69]">{error}</p>}

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 rounded-xl text-sm text-[#A9A4B2] hover:text-[#F7F5F0] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving || !hasEnoughCoins}
            className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#F5B731] hover:bg-[#f7c450] text-[#0C0B0F] text-sm font-semibold transition-colors disabled:opacity-50 cursor-pointer"
          >
            {saving
              ? 'Opening room...'
              : hasEnoughCoins
                ? `Start Room (${ROOM_CREATION_COST.toLocaleString()})`
                : `Need ${ROOM_CREATION_COST.toLocaleString()} Coins`}
          </button>
        </div>
      </form>
    </div>
  );
}
