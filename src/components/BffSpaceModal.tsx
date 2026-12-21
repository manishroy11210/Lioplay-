import { useState } from 'react';
import {
  ArrowLeft,
  Check,
  Edit3,
  Gift,
  HelpCircle,
  Lock,
  Sparkles,
  X,
} from 'lucide-react';
import {
  getRelationshipTagLevelInfo,
  getRelationshipTagMeta,
  RELATIONSHIP_TAGS,
} from '../lib/shopCatalog';
import type { BffTagBond, UserAccount } from '../types';
import { GiftIcon } from './GiftIcon';
import { RelationshipTagIcon } from './RelationshipTagBadge';

interface BffSpaceModalProps {
  user: UserAccount;
  customAvatarUrl?: string | null;
  bonds: BffTagBond[];
  onClose: () => void;
  onUpdateMotto: (bondId: string, motto: string) => void;
  onOpenGiftWithTag?: () => void;
}

const LIMITED_WALL_CARDS = [
  {
    id: 'wall_boss',
    title: 'Royal Duo',
    minLevel: 2,
    bg: 'linear-gradient(135deg, #4C1D24 0%, #1C0D12 100%)',
  },
  {
    id: 'wall_gala',
    title: 'Golden Toast',
    minLevel: 3,
    bg: 'linear-gradient(135deg, #78603C 0%, #2D2318 100%)',
  },
  {
    id: 'wall_drive',
    title: 'Golden Ride',
    minLevel: 4,
    bg: 'linear-gradient(135deg, #0284C7 0%, #B45309 100%)',
  },
];

export function BffSpaceModal({
  user,
  customAvatarUrl,
  bonds,
  onClose,
  onUpdateMotto,
  onOpenGiftWithTag,
}: BffSpaceModalProps) {
  const [selectedBondId, setSelectedBondId] = useState<string | null>(null);
  const [showHelp, setShowHelp] = useState(false);
  const [editingMotto, setEditingMotto] = useState(false);
  const [mottoDraft, setMottoDraft] = useState('');

  const selectedBond = bonds.find((b) => b.id === selectedBondId) || null;
  const userAvatar = customAvatarUrl || user.photoURL;

  if (selectedBond) {
    const meta = getRelationshipTagMeta(selectedBond.tagId);
    const lvl = getRelationshipTagLevelInfo(selectedBond.exp);
    const daysTogether = Math.max(
      1,
      Math.floor((Date.now() - selectedBond.createdAt) / (1000 * 60 * 60 * 24)) + 1,
    );
    const heroGiftId = selectedBond.tokenGiftIds[0] || 'crown';

    return (
      <div className="fixed inset-0 z-50 bg-[#F8FAFC] text-[#18181B] flex flex-col overflow-hidden">
        {/* Sky / Gradient Intimate Space Hero (Matching Screenshots 2-5) */}
        <div
          className="relative pt-3 pb-16 px-4 shrink-0 overflow-hidden"
          style={{
            background: `linear-gradient(180deg, ${meta.skyFrom} 0%, ${meta.skyVia} 62%, ${meta.skyTo} 100%)`,
          }}
        >
          {/* Decorative Dotted Star Arcs */}
          <svg
            viewBox="0 0 360 120"
            className="pointer-events-none absolute top-0 left-0 w-full h-28 opacity-45"
            aria-hidden="true"
          >
            <path
              d="M -20 10 Q 90 95 210 5"
              fill="none"
              stroke="white"
              strokeWidth="1.2"
              strokeDasharray="3 4"
            />
            <path
              d="M 150 5 Q 255 95 380 15"
              fill="none"
              stroke="white"
              strokeWidth="1.2"
              strokeDasharray="3 4"
            />
          </svg>

          {/* Header Bar */}
          <div className="relative z-10 flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setEditingMotto(false);
                setSelectedBondId(null);
              }}
              aria-label="Back to BFF list"
              className="w-9 h-9 rounded-full bg-white/25 hover:bg-white/40 flex items-center justify-center text-[#18181B] cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <h2 className="text-[18px] font-bold text-[#18181B] leading-tight">
                Intimate Space
              </h2>
              <p className="text-xs font-medium text-[#18181B]/75">
                Together for {daysTogether} {daysTogether === 1 ? 'day' : 'days'}
              </p>
            </div>
          </div>

          {/* Center Token Artwork */}
          <div className="relative z-10 mt-5 flex flex-col items-center justify-center">
            <div className="w-24 h-24 rounded-3xl bg-white/25 backdrop-blur-sm border border-white/45 shadow-xl flex items-center justify-center">
              <GiftIcon giftId={heroGiftId} size="lg" />
            </div>
          </div>
        </div>

        {/* Floating Dual-Avatar Pair Card & Content */}
        <div className="relative z-10 flex-1 overflow-y-auto px-4 -mt-10 pb-8 space-y-4">
          <div className="rounded-2xl bg-white shadow-lg border border-black/[0.06] overflow-hidden">
            <div className="px-4 py-5 flex flex-col items-center gap-3">
              <div className="flex items-center justify-center gap-4">
                <div className="w-14 h-14 rounded-full bg-[#1A1224] overflow-hidden ring-2 ring-white shadow-md flex items-center justify-center text-white font-bold">
                  {userAvatar ? (
                    <img
                      src={userAvatar}
                      alt={user.displayName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    user.displayName.charAt(0).toUpperCase()
                  )}
                </div>

                <div className="w-10 h-10 rounded-full bg-[#F8FAFC] border border-black/5 flex items-center justify-center shadow-sm">
                  <RelationshipTagIcon tagId={selectedBond.tagId} className="w-7 h-7" />
                </div>

                <div className="w-14 h-14 rounded-full bg-[#1A1224] overflow-hidden ring-2 ring-white shadow-md flex items-center justify-center text-white font-bold">
                  {selectedBond.partnerPhoto ? (
                    <img
                      src={selectedBond.partnerPhoto}
                      alt={selectedBond.partnerName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    selectedBond.partnerName.charAt(0).toUpperCase()
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <span
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-extrabold text-white shadow-sm"
                  style={{
                    background: `linear-gradient(90deg, ${meta.accentFrom}, ${meta.accentTo})`,
                  }}
                >
                  <RelationshipTagIcon tagId={selectedBond.tagId} className="w-3.5 h-3.5" />
                  <span>LV {lvl.level}</span>
                </span>
                <span className="text-sm font-bold text-[#18181B] tabular-nums">
                  {selectedBond.exp.toLocaleString()}/{lvl.nextTarget.toLocaleString()}
                </span>
              </div>

              <p className="text-[11px] font-semibold text-[#71717A]">
                {user.displayName} &amp; {selectedBond.partnerName} · {meta.label}
              </p>
            </div>

            {/* Motto Bar */}
            <div className="bg-[#9CA3AF]/35 px-4 py-2 text-center">
              {editingMotto ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    onUpdateMotto(selectedBond.id, mottoDraft);
                    setEditingMotto(false);
                  }}
                  className="flex items-center gap-1.5"
                >
                  <input
                    value={mottoDraft}
                    onChange={(e) => setMottoDraft(e.target.value)}
                    maxLength={80}
                    placeholder="Write relationship note..."
                    className="flex-1 h-8 px-2.5 rounded-lg bg-white text-xs text-[#18181B] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="w-8 h-8 rounded-lg bg-[#10B981] text-white flex items-center justify-center cursor-pointer"
                  >
                    <Check className="w-4 h-4" />
                  </button>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMottoDraft(selectedBond.motto);
                    setEditingMotto(true);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#3F3F46] cursor-pointer hover:text-[#18181B]"
                >
                  <span>{selectedBond.motto}</span>
                  <Edit3 className="w-3 h-3 opacity-60" />
                </button>
              )}
            </div>
          </div>

          {/* BFF Token Wall */}
          <div className="rounded-2xl bg-white p-4 shadow-sm border border-black/[0.05] space-y-3">
            <h3 className="text-sm font-bold text-[#18181B]">BFF Token Wall</h3>
            <div className="flex items-center flex-wrap gap-2.5">
              {(selectedBond.tokenGiftIds.length > 0
                ? selectedBond.tokenGiftIds
                : ['rose']
              ).map((gid) => (
                <div
                  key={gid}
                  className="w-16 h-16 rounded-2xl border border-black/[0.06] flex items-center justify-center"
                  style={{ backgroundColor: `${meta.skyTo}` }}
                >
                  <GiftIcon giftId={gid} size="sm" />
                </div>
              ))}
            </div>
          </div>

          {/* Limited Relationship Wall */}
          <div className="rounded-2xl bg-white p-4 shadow-sm border border-black/[0.05] space-y-3">
            <h3 className="text-sm font-bold text-[#18181B]">Limited Relationship Wall</h3>
            <div className="grid grid-cols-3 gap-2.5">
              {LIMITED_WALL_CARDS.map((card) => {
                const unlocked = lvl.level >= card.minLevel;
                return (
                  <div
                    key={card.id}
                    className="relative aspect-[3/4] rounded-xl overflow-hidden flex flex-col items-center justify-end p-2 text-center"
                    style={{ background: card.bg }}
                  >
                    {!unlocked && (
                      <div className="absolute inset-0 bg-black/45 flex flex-col items-center justify-center gap-1">
                        <Lock className="w-5 h-5 text-white/90" />
                        <span className="text-[9px] font-bold text-white/80">
                          LV {card.minLevel}
                        </span>
                      </div>
                    )}
                    <Sparkles className="w-4 h-4 text-[#FDE68A] mb-1" />
                    <span className="text-[10px] font-bold text-white leading-tight">
                      {card.title}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-[#FDFCF7] text-[#18181B] flex flex-col overflow-hidden">
      {/* Header */}
      <header className="h-14 px-3 flex items-center justify-between border-b border-black/[0.06] bg-white shrink-0">
        <button
          type="button"
          onClick={onClose}
          aria-label="Back"
          className="w-10 h-10 flex items-center justify-center text-[#3F3F46] hover:text-[#18181B] cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h2 className="text-[17px] font-bold text-[#18181B]">BFF</h2>
        <button
          type="button"
          onClick={() => setShowHelp((p) => !p)}
          aria-label="BFF Tag Guide"
          className="w-10 h-10 flex items-center justify-center text-[#3F3F46] hover:text-[#18181B] cursor-pointer"
        >
          <HelpCircle className="w-5 h-5" />
        </button>
      </header>

      {showHelp && (
        <div className="mx-4 mt-3 p-3 rounded-2xl bg-[#FEF3C7] border border-[#F59E0B]/35 text-xs text-[#78350F] space-y-1.5">
          <div className="flex items-center justify-between font-bold">
            <span>How Gift Relationship Tags Work</span>
            <button type="button" onClick={() => setShowHelp(false)} className="cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <p>
            Select a tag (Bro, Siblings, Confidant, Bestie, Guardian) when sending a gift in any Voice Room to create or level up your BFF bond (LV 1 → LV 4 at 6,000 / 40,000 / 100,000 EXP)!
          </p>
        </div>
      )}

      {/* BFF Card Grid (Matching Screenshot 1) */}
      <div className="flex-1 overflow-y-auto px-4 pt-4 pb-24">
        <div className="rounded-3xl bg-[#FFFDF4] border-2 border-[#F3E5AB] p-3.5 shadow-sm">
          {/* Tag Legend Row */}
          <div className="flex items-center justify-center flex-wrap gap-1.5 pb-3 mb-3 border-b border-[#F3E5AB]/70">
            {RELATIONSHIP_TAGS.map((tag) => (
              <span
                key={tag.id}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold text-white shadow-xs"
                style={{
                  background: `linear-gradient(90deg, ${tag.accentFrom}, ${tag.accentTo})`,
                }}
              >
                <RelationshipTagIcon tagId={tag.id} className="w-3 h-3" />
                <span>{tag.label}</span>
              </span>
            ))}
          </div>

          {bonds.length === 0 ? (
            <div className="py-12 px-4 text-center space-y-3">
              <div className="flex items-center justify-center gap-2">
                {RELATIONSHIP_TAGS.map((t) => (
                  <div
                    key={t.id}
                    className="w-10 h-10 rounded-2xl flex items-center justify-center shadow-sm"
                    style={{
                      background: `linear-gradient(135deg, ${t.accentFrom}, ${t.accentTo})`,
                    }}
                  >
                    <RelationshipTagIcon tagId={t.id} className="w-6 h-6" />
                  </div>
                ))}
              </div>
              <h3 className="text-base font-bold text-[#18181B]">No BFF Tags Yet</h3>
              <p className="text-xs text-[#71717A] max-w-xs mx-auto">
                Send a gift with a tag like <strong>Bro</strong>, <strong>Siblings</strong>,{' '}
                <strong>Confidant</strong>, <strong>Bestie</strong>, or <strong>Guardian</strong> to unlock your BFF cards and Intimate Space!
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2.5">
              {bonds.map((bond) => {
                const meta = getRelationshipTagMeta(bond.tagId);
                const lvl = getRelationshipTagLevelInfo(bond.exp);
                const tokenId = bond.tokenGiftIds[0] || 'crown';

                return (
                  <button
                    key={bond.id}
                    type="button"
                    onClick={() => setSelectedBondId(bond.id)}
                    className="relative rounded-2xl p-2 flex flex-col items-center justify-between gap-1.5 text-center shadow-md overflow-hidden cursor-pointer hover:scale-[1.02] transition-transform aspect-[3/4.1]"
                    style={{
                      background: `linear-gradient(160deg, ${meta.accentFrom} 0%, ${meta.accentTo} 100%)`,
                    }}
                  >
                    {/* Top Tag Level Pill */}
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/25 text-white text-[10px] font-extrabold tracking-wide">
                      <RelationshipTagIcon tagId={bond.tagId} className="w-3 h-3" />
                      <span>LV{lvl.level}</span>
                    </span>

                    {/* Center Token */}
                    <div className="my-auto flex items-center justify-center">
                      <GiftIcon giftId={tokenId} size="sm" />
                    </div>

                    {/* Partner Avatar & Name */}
                    <div className="w-full flex flex-col items-center gap-1">
                      <div className="w-9 h-9 rounded-full bg-[#1A1224] ring-2 ring-white/85 overflow-hidden flex items-center justify-center text-white text-xs font-bold">
                        {bond.partnerPhoto ? (
                          <img
                            src={bond.partnerPhoto}
                            alt={bond.partnerName}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          bond.partnerName.charAt(0).toUpperCase()
                        )}
                      </div>
                      <p className="text-[11px] font-bold text-white truncate w-full drop-shadow-xs">
                        {bond.partnerName}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Pink CTA (Matching Screenshot 1) */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 w-[90%] max-w-md z-10">
        <button
          type="button"
          onClick={() => {
            if (onOpenGiftWithTag) {
              onClose();
              onOpenGiftWithTag();
            } else {
              onClose();
            }
          }}
          className="w-full min-h-[48px] rounded-full bg-gradient-to-r from-[#FB7185] to-[#F43F5E] hover:brightness-105 text-white font-bold text-sm shadow-xl flex items-center justify-center gap-2 cursor-pointer"
        >
          <Gift className="w-4 h-4" />
          <span>
            {onOpenGiftWithTag
              ? 'Send Gift & Give BFF Tag'
              : 'Invite the other user to be your BFF'}
          </span>
        </button>
      </div>
    </div>
  );
}
