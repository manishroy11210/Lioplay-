import { ArrowLeft, BookOpen, Eye, Lock } from 'lucide-react';
import type { UserExtras } from '../lib/shopCatalog';
import type { PublicProfile, UserAccount } from '../types';

interface VisitorsViewProps {
  user: UserAccount | null;
  extras: UserExtras;
  leaderboard: PublicProfile[];
  onBack: () => void;
  onOpenShopItems: () => void;
  onOpenUserProfile?: (target: { uid: string; displayName: string; photoURL?: string }) => void;
}

export function VisitorsView({
  user,
  extras,
  leaderboard,
  onBack,
  onOpenShopItems,
  onOpenUserProfile,
}: VisitorsViewProps) {
  const unlocked = extras.ownedItemIds.includes('item_logbook');
  const recentMembers = leaderboard.filter((p) => p.uid !== user?.uid).slice(0, 8);

  return (
    <div className="space-y-5 pb-24 md:pb-12 max-w-3xl mx-auto">
      <div className="flex items-center gap-3">
        <button
          onClick={onBack}
          aria-label="Back"
          className="min-h-[42px] min-w-[42px] rounded-xl bg-[#24191F] hover:bg-[#31222A] flex items-center justify-center text-[#F7F5F0] cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="font-display text-2xl font-bold text-[#F7F5F0]">Visitors</h1>
      </div>

      {/* Hero Greeting Card */}
      <section className="rounded-3xl bg-gradient-to-b from-[#2E2035] to-[#1D151B] border border-[#A78BFA]/25 p-8 text-center space-y-5">
        <div className="space-y-1">
          <h2 className="font-display text-2xl font-bold text-[#F7F5F0]">
            Hi, {user?.displayName || 'Guest'}
          </h2>
          <p className="text-sm text-[#C9C3D1] tabular-nums">
            {recentMembers.length} active community members discovered
          </p>
        </div>

        <div className="flex items-center justify-center -space-x-3">
          {(recentMembers.slice(0, 3).length > 0 ? recentMembers.slice(0, 3) : [null]).map((m, idx) => (
            <div
              key={m?.uid || idx}
              className={`w-16 h-16 rounded-full overflow-hidden ring-2 ring-[#1D151B] bg-[#34262E] flex items-center justify-center ${
                !unlocked ? 'blur-[2px] opacity-80' : ''
              }`}
            >
              {m?.photoURL ? (
                <img
                  src={m.photoURL}
                  alt={m.displayName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <Eye className="w-6 h-6 text-[#A78BFA]" />
              )}
            </div>
          ))}
        </div>

        {!unlocked ? (
          <button
            onClick={onOpenShopItems}
            className="min-h-[46px] px-7 rounded-full bg-gradient-to-r from-[#2EC4B6] to-[#34D399] text-[#052E16] text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <BookOpen className="w-4 h-4" />
            Unlock Visitor Logbook
          </button>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7AE5DB]">
            Visitor Logbook Unlocked
          </span>
        )}
      </section>

      {/* Members List */}
      <section className="rounded-3xl bg-[#24191F] border border-white/8 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-white/8 flex items-center justify-between">
          <p className="text-sm font-semibold text-[#F7F5F0]">Recent Profiles</p>
          {!unlocked && (
            <span className="text-xs text-[#A9A4B2] flex items-center gap-1">
              <Lock className="w-3.5 h-3.5" />
              Locked
            </span>
          )}
        </div>

        {recentMembers.length === 0 ? (
          <p className="p-8 text-xs text-[#A9A4B2] text-center">
            No other member profiles yet. Invite friends to Lio Play!
          </p>
        ) : (
          <div className="divide-y divide-white/6">
            {recentMembers.map((m) => (
              <div
                key={m.uid}
                onClick={() => {
                  if (unlocked && onOpenUserProfile) {
                    onOpenUserProfile({
                      uid: m.uid,
                      displayName: m.displayName,
                      photoURL: m.photoURL,
                    });
                  }
                }}
                className={`px-5 py-3.5 flex items-center justify-between gap-3 ${
                  unlocked && onOpenUserProfile ? 'hover:bg-white/5 cursor-pointer transition-colors' : ''
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`w-10 h-10 rounded-full overflow-hidden bg-[#34262E] flex items-center justify-center shrink-0 ${!unlocked ? 'blur-[2px]' : ''}`}>
                    {m.photoURL ? (
                      <img
                        src={m.photoURL}
                        alt={m.displayName}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-xs font-bold text-[#F5B731]">
                        {m.displayName.charAt(0).toUpperCase()}
                      </span>
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#F7F5F0] truncate">
                      {unlocked ? m.displayName : 'Hidden Visitor'}
                    </p>
                    <p className="text-xs text-[#A9A4B2] tabular-nums">
                      Lv.{m.charmLevel} · {m.charmPoints.toLocaleString()} Charm
                    </p>
                  </div>
                </div>
                {!unlocked ? (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenShopItems();
                    }}
                    className="text-xs font-semibold text-[#F5B731] cursor-pointer"
                  >
                    Unlock
                  </button>
                ) : (
                  <span className="text-xs font-semibold text-[#2EC4B6]">Profile</span>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
