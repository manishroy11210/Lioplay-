import { useState } from 'react';
import {
  ArrowLeft,
  CalendarHeart,
  Check,
  Copy,
  Crown,
  Heart,
  Plus,
  Search,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import type { CelebrationSlot, SocialStoreData, TeamRecord } from '../lib/socialStore';
import type { PublicProfile, UserAccount } from '../types';

export type SocialExtrasMode = 'wedding' | 'team' | 'partner';

interface SocialExtrasViewProps {
  mode: SocialExtrasMode;
  user: UserAccount | null;
  leaderboard: PublicProfile[];
  social: SocialStoreData;
  onBack: () => void;
  onSignIn: () => void;
  onUpdateSocial: (updater: (prev: SocialStoreData) => SocialStoreData) => void;
  onToast: (msg: string) => void;
}

const TEAM_COLORS = [
  ['#F5B731', '#B45309'],
  ['#2EC4B6', '#0F766E'],
  ['#F45B69', '#9F1239'],
  ['#818CF8', '#3730A3'],
];

export function SocialExtrasView({
  mode,
  user,
  leaderboard,
  social,
  onBack,
  onSignIn,
  onUpdateSocial,
  onToast,
}: SocialExtrasViewProps) {
  const [partnerTab, setPartnerTab] = useState<'bff' | 'partner'>('partner');
  const [teamSearch, setTeamSearch] = useState('');
  const [createTeamOpen, setCreateTeamOpen] = useState(false);
  const [teamName, setTeamName] = useState('');
  const [teamTag, setTeamTag] = useState('');
  const [teamSlogan, setTeamSlogan] = useState('');
  const [bookingKind, setBookingKind] = useState<CelebrationSlot['kind'] | null>(null);
  const [partnerDraft, setPartnerDraft] = useState('');
  const [eventDate, setEventDate] = useState('This Weekend');

  const otherMembers = leaderboard.filter((m) => m.uid !== user?.uid);

  const handleCopyInvite = (label: string) => {
    const text = `Join me on Lio Play (${label}) — ${window.location.origin}`;
    navigator.clipboard?.writeText(text).catch(() => {});
    onToast(`${label} invite link copied!`);
  };

  const handleCreateTeam = () => {
    if (!user) {
      onSignIn();
      return;
    }
    const clean = teamName.trim();
    if (!clean) {
      onToast('Enter a team name.');
      return;
    }
    const palette = TEAM_COLORS[social.teams.length % TEAM_COLORS.length];
    const newTeam: TeamRecord = {
      id: `team_${Date.now()}`,
      name: clean,
      tag: (teamTag.trim() || 'LIO').toUpperCase().slice(0, 4),
      slogan: teamSlogan.trim() || 'Stronger together in every voice room.',
      membersCount: 1,
      maxMembers: 20,
      accentFrom: palette[0],
      accentTo: palette[1],
      requested: false,
      isMine: true,
    };
    onUpdateSocial((prev) => ({ ...prev, teams: [newTeam, ...prev.teams] }));
    setTeamName('');
    setTeamTag('');
    setTeamSlogan('');
    setCreateTeamOpen(false);
    onToast(`Team "${clean}" created!`);
  };

  const handleBookCelebration = () => {
    if (!user || !bookingKind) {
      onSignIn();
      return;
    }
    const target = partnerDraft.trim();
    if (!target) {
      onToast('Enter your partner or friend name.');
      return;
    }
    const slot: CelebrationSlot = {
      id: `cel_${Date.now()}`,
      kind: bookingKind,
      title: `${user.displayName} & ${target}`,
      partnerName: target,
      dateLabel: eventDate,
      createdAt: Date.now(),
    };
    onUpdateSocial((prev) => ({
      ...prev,
      celebrations: [slot, ...prev.celebrations],
      partnerName: bookingKind === 'Wedding' || bookingKind === 'Propose' ? target : prev.partnerName,
      bffName: bookingKind === 'Bond' ? target : prev.bffName,
    }));
    setBookingKind(null);
    setPartnerDraft('');
    onToast(`${bookingKind} celebration scheduled!`);
  };

  const filteredTeams = social.teams.filter(
    (t) =>
      t.name.toLowerCase().includes(teamSearch.trim().toLowerCase()) ||
      t.tag.toLowerCase().includes(teamSearch.trim().toLowerCase()),
  );

  const title =
    mode === 'wedding'
      ? 'Celebration Hall'
      : mode === 'team'
        ? 'Team Hub'
        : 'Partner & BFF';

  return (
    <div className="space-y-5 pb-24 md:pb-12 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            aria-label="Back"
            className="min-h-[42px] min-w-[42px] rounded-xl bg-[#24191F] hover:bg-[#31222A] flex items-center justify-center text-[#F7F5F0] cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="font-display text-2xl font-bold text-[#F7F5F0]">{title}</h1>
        </div>

        {mode === 'team' && (
          <button
            onClick={() => (user ? setCreateTeamOpen(true) : onSignIn())}
            className="min-h-[40px] px-4 rounded-xl bg-[#F5B731] text-[#140E07] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Create Team
          </button>
        )}
      </div>

      {/* CELEBRATION HALL (Video 2 Wedding / Propose / Bond) */}
      {mode === 'wedding' && (
        <div className="space-y-5">
          <section className="rounded-3xl bg-gradient-to-br from-[#4A2033] via-[#2B1726] to-[#1A1118] border border-rose-300/25 p-6 text-center space-y-2">
            <CalendarHeart className="w-10 h-10 text-rose-300 mx-auto" />
            <h2 className="font-display text-2xl font-bold text-[#F7F5F0]">
              Royal Celebration Hall
            </h2>
            <p className="text-xs text-[#E5DFEE] max-w-md mx-auto">
              Host a Propose moment, celebrate a virtual Wedding, or seal a Best Friend Bond with your favorite Lio Play voice-room circle.
            </p>
          </section>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            {(
              [
                {
                  kind: 'Propose' as const,
                  desc: 'Send a vow & spotlight card',
                  grad: 'from-rose-500/25 to-pink-700/25 border-rose-400/35',
                  accent: 'text-rose-300',
                },
                {
                  kind: 'Wedding' as const,
                  desc: 'Reserve a celebration slot',
                  grad: 'from-amber-400/25 to-orange-700/25 border-[#F5B731]/40',
                  accent: 'text-[#F5B731]',
                },
                {
                  kind: 'Bond' as const,
                  desc: 'Create a lifetime BFF crest',
                  grad: 'from-teal-400/25 to-cyan-800/25 border-[#2EC4B6]/35',
                  accent: 'text-[#7AE5DB]',
                },
              ]
            ).map((card) => (
              <div
                key={card.kind}
                className={`rounded-3xl bg-gradient-to-br ${card.grad} border p-5 flex flex-col justify-between gap-4`}
              >
                <div className="space-y-1.5">
                  <Heart className={`w-6 h-6 ${card.accent}`} />
                  <h3 className="font-display text-lg font-bold text-[#F7F5F0]">
                    {card.kind}
                  </h3>
                  <p className="text-xs text-[#D6D0DF]">{card.desc}</p>
                </div>
                <button
                  onClick={() => (user ? setBookingKind(card.kind) : onSignIn())}
                  className="min-h-[40px] w-full rounded-xl bg-black/35 hover:bg-black/50 text-xs font-bold text-[#F7F5F0] cursor-pointer"
                >
                  Schedule {card.kind}
                </button>
              </div>
            ))}
          </div>

          <section className="rounded-3xl bg-[#24191F] border border-white/8 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-white/8">
              <h3 className="text-sm font-bold text-[#F7F5F0]">Upcoming Celebrations</h3>
            </div>
            {social.celebrations.length === 0 ? (
              <p className="p-8 text-xs text-[#A9A4B2] text-center">
                No celebrations scheduled yet. Pick Propose, Wedding, or Bond above to reserve a slot!
              </p>
            ) : (
              <div className="divide-y divide-white/6">
                {social.celebrations.map((c) => (
                  <div key={c.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-[#F7F5F0]">{c.title}</p>
                      <p className="text-xs text-[#A9A4B2]">
                        {c.kind} · {c.dateLabel}
                      </p>
                    </div>
                    <span className="text-[11px] font-bold text-rose-300 bg-rose-400/15 px-2.5 py-1 rounded-lg">
                      Confirmed
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TEAM HUB */}
      {mode === 'team' && (
        <div className="space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-[#A9A4B2] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              value={teamSearch}
              onChange={(e) => setTeamSearch(e.target.value)}
              placeholder="Search teams by name or tag..."
              className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#24191F] border border-white/10 text-sm text-[#F7F5F0] placeholder:text-[#7E7489] focus:outline-none focus:border-[#F5B731]"
            />
          </div>

          {filteredTeams.length === 0 ? (
            <div className="rounded-3xl bg-[#24191F] border border-white/8 p-10 text-center space-y-3">
              <Users className="w-10 h-10 text-[#F5B731] mx-auto" />
              <h2 className="font-display text-lg font-bold text-[#F7F5F0]">
                No Teams Yet
              </h2>
              <p className="text-xs text-[#A9A4B2] max-w-sm mx-auto">
                Start your own Lio Play voice squad and invite friends to host rooms together.
              </p>
              <button
                onClick={() => (user ? setCreateTeamOpen(true) : onSignIn())}
                className="min-h-[42px] px-5 rounded-xl bg-[#F5B731] text-[#140E07] text-xs font-bold cursor-pointer"
              >
                Create First Team
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {filteredTeams.map((team) => (
                <div
                  key={team.id}
                  className="rounded-2xl bg-[#24191F] border border-white/8 p-4 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-12 h-12 rounded-2xl flex items-center justify-center font-extrabold text-xs text-white shrink-0"
                      style={{
                        background: `linear-gradient(135deg, ${team.accentFrom}, ${team.accentTo})`,
                      }}
                    >
                      {team.tag}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#F7F5F0] truncate">{team.name}</p>
                      <p className="text-xs text-[#A9A4B2] truncate">{team.slogan}</p>
                      <p className="text-[10px] text-[#E5B869] mt-0.5 tabular-nums">
                        {team.membersCount}/{team.maxMembers} members
                      </p>
                    </div>
                  </div>
                  {team.isMine ? (
                    <span className="text-[11px] font-bold text-[#7AE5DB] bg-[#2EC4B6]/15 px-3 py-1.5 rounded-xl shrink-0">
                      Owner
                    </span>
                  ) : (
                    <button
                      onClick={() => handleCopyInvite(team.name)}
                      className="min-h-[36px] px-3 rounded-xl bg-white/10 text-xs font-semibold text-[#F7F5F0] shrink-0 cursor-pointer"
                    >
                      Invite
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* PARTNER & BFF */}
      {mode === 'partner' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-[#24191F] border border-white/8">
            {(
              [
                { id: 'partner', label: 'Partner' },
                { id: 'bff', label: 'My BFF' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                onClick={() => setPartnerTab(t.id)}
                className={`min-h-[40px] rounded-xl text-xs font-bold cursor-pointer ${
                  partnerTab === t.id ? 'bg-[#F5B731] text-[#140E07]' : 'text-[#C9C3D1]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <section className="rounded-3xl bg-gradient-to-br from-[#3D2234] via-[#24191F] to-[#171117] border border-rose-300/25 p-6 text-center space-y-4">
            <div className="flex items-center justify-center gap-4">
              <div className="w-16 h-16 rounded-full overflow-hidden ring-2 ring-[#F5B731] bg-[#160F15] flex items-center justify-center">
                {user?.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Crown className="w-7 h-7 text-[#F5B731]" />
                )}
              </div>
              <Sparkles className="w-6 h-6 text-rose-300" />
              <div className="w-16 h-16 rounded-full ring-2 ring-dashed ring-rose-300/60 bg-[#160F15] flex items-center justify-center">
                {(partnerTab === 'partner' ? social.partnerName : social.bffName) ? (
                  <span className="font-display text-xl font-bold text-rose-300">
                    {(partnerTab === 'partner' ? social.partnerName! : social.bffName!).charAt(0).toUpperCase()}
                  </span>
                ) : (
                  <Heart className="w-6 h-6 text-rose-300/60" />
                )}
              </div>
            </div>

            <div>
              <h2 className="font-display text-xl font-bold text-[#F7F5F0]">
                {partnerTab === 'partner'
                  ? social.partnerName
                    ? `${user?.displayName || 'You'} & ${social.partnerName}`
                    : 'No Partner Linked Yet'
                  : social.bffName
                    ? `${user?.displayName || 'You'} & ${social.bffName}`
                    : 'No BFF Linked Yet'}
              </h2>
              <p className="text-xs text-[#C9C3D1] mt-1">
                Share an invite link or pick a member below to start your {partnerTab === 'partner' ? 'Partner' : 'BFF'} bond.
              </p>
            </div>

            <button
              onClick={() => handleCopyInvite(partnerTab === 'partner' ? 'Partner Bond' : 'BFF Bond')}
              className="min-h-[44px] px-6 rounded-xl bg-[#F5B731] text-[#140E07] text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              <Copy className="w-4 h-4" />
              Copy Invite Link
            </button>
          </section>

          {otherMembers.length > 0 && (
            <section className="rounded-3xl bg-[#24191F] border border-white/8 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-white/8">
                <h3 className="text-sm font-bold text-[#F7F5F0]">Suggested Members</h3>
              </div>
              <div className="divide-y divide-white/6">
                {otherMembers.slice(0, 6).map((m) => {
                  const isLinked =
                    partnerTab === 'partner'
                      ? social.partnerName === m.displayName
                      : social.bffName === m.displayName;
                  return (
                    <div key={m.uid} className="px-5 py-3.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#F7F5F0] truncate">
                          {m.displayName}
                        </p>
                        <p className="text-xs text-[#A9A4B2] tabular-nums">
                          Lv.{m.charmLevel} · {m.charmPoints.toLocaleString()} Charm
                        </p>
                      </div>
                      <button
                        onClick={() => {
                          if (!user) {
                            onSignIn();
                            return;
                          }
                          onUpdateSocial((prev) => ({
                            ...prev,
                            partnerName: partnerTab === 'partner' ? m.displayName : prev.partnerName,
                            bffName: partnerTab === 'bff' ? m.displayName : prev.bffName,
                          }));
                          onToast(`Linked ${m.displayName} as your ${partnerTab === 'partner' ? 'Partner' : 'BFF'}!`);
                        }}
                        className={`min-h-[36px] px-3.5 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer ${
                          isLinked
                            ? 'bg-[#2EC4B6]/18 text-[#7AE5DB]'
                            : 'bg-white/10 hover:bg-white/16 text-[#F7F5F0]'
                        }`}
                      >
                        {isLinked && <Check className="w-3.5 h-3.5" />}
                        {isLinked ? 'Linked' : 'Set'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Book Celebration Modal */}
      {bookingKind && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setBookingKind(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-[#22171D] border border-rose-300/35 p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#F7F5F0]">
                Schedule {bookingKind}
              </h3>
              <button
                onClick={() => setBookingKind(null)}
                aria-label="Close"
                className="min-h-[36px] min-w-[36px] rounded-xl bg-white/8 flex items-center justify-center text-[#A9A4B2] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              value={partnerDraft}
              onChange={(e) => setPartnerDraft(e.target.value)}
              placeholder="Partner / friend name"
              className="w-full h-11 px-3.5 rounded-xl bg-[#160F15] border border-white/10 text-sm text-[#F7F5F0]"
            />
            <select
              value={eventDate}
              onChange={(e) => setEventDate(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl bg-[#160F15] border border-white/10 text-sm text-[#F7F5F0]"
            >
              <option>Tonight · 9:00 PM</option>
              <option>Tomorrow · 8:00 PM</option>
              <option>This Weekend</option>
            </select>
            <button
              onClick={handleBookCelebration}
              className="min-h-[44px] w-full rounded-xl bg-[#F5B731] text-[#140E07] text-sm font-bold cursor-pointer"
            >
              Confirm {bookingKind}
            </button>
          </div>
        </div>
      )}

      {/* Create Team Modal */}
      {createTeamOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setCreateTeamOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-[#22171D] border border-[#D4A14E]/35 p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#F7F5F0]">
                Create Team
              </h3>
              <button
                onClick={() => setCreateTeamOpen(false)}
                aria-label="Close"
                className="min-h-[36px] min-w-[36px] rounded-xl bg-white/8 flex items-center justify-center text-[#A9A4B2] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              value={teamName}
              onChange={(e) => setTeamName(e.target.value)}
              placeholder="Team name"
              className="w-full h-11 px-3.5 rounded-xl bg-[#160F15] border border-white/10 text-sm text-[#F7F5F0]"
            />
            <input
              value={teamTag}
              onChange={(e) => setTeamTag(e.target.value.toUpperCase().slice(0, 4))}
              placeholder="Tag (max 4 letters)"
              maxLength={4}
              className="w-full h-11 px-3.5 rounded-xl bg-[#160F15] border border-white/10 text-sm font-bold text-[#F7F5F0] uppercase"
            />
            <input
              value={teamSlogan}
              onChange={(e) => setTeamSlogan(e.target.value)}
              placeholder="Team slogan"
              className="w-full h-11 px-3.5 rounded-xl bg-[#160F15] border border-white/10 text-sm text-[#F7F5F0]"
            />
            <button
              onClick={handleCreateTeam}
              className="min-h-[44px] w-full rounded-xl bg-[#F5B731] text-[#140E07] text-sm font-bold cursor-pointer"
            >
              Create Team
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
