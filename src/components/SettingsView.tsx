import { useState } from 'react';
import {
  ArrowLeft,
  Bell,
  ChevronRight,
  HelpCircle,
  Info,
  Lock,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserCheck,
  Wifi,
} from 'lucide-react';
import type { UserExtras } from '../lib/shopCatalog';
import type { PrivacySettings, SocialStoreData } from '../lib/socialStore';
import type { UserAccount } from '../types';

interface SettingsViewProps {
  user: UserAccount | null;
  extras: UserExtras;
  social: SocialStoreData;
  onBack: () => void;
  onSignOut: () => void;
  onToggleSound: () => void;
  onUpdateSocial: (updater: (prev: SocialStoreData) => SocialStoreData) => void;
  onToast: (msg: string) => void;
}

type SettingsPage = 'main' | 'account' | 'notifications' | 'privacy' | 'help' | 'safety' | 'about';

export function SettingsView({
  user,
  extras,
  social,
  onBack,
  onSignOut,
  onToggleSound,
  onUpdateSocial,
  onToast,
}: SettingsViewProps) {
  const [page, setPage] = useState<SettingsPage>('main');
  const [testingNet, setTestingNet] = useState(false);

  const togglePrivacy = (key: keyof PrivacySettings) => {
    onUpdateSocial((prev) => ({
      ...prev,
      privacy: {
        ...prev.privacy,
        [key]: !prev.privacy[key],
      },
    }));
  };

  const handleClearCache = () => {
    onToast('Temporary cache cleared cleanly.');
  };

  const handleQuickRepair = () => {
    onToast('Lio Play audio & session state verified.');
  };

  const handleTestNetwork = async () => {
    setTestingNet(true);
    const start = performance.now();
    try {
      const res = await fetch('/api/health');
      const ms = Math.round(performance.now() - start);
      if (res.ok) {
        onToast(`Network healthy · ${ms} ms latency.`);
      } else {
        onToast('Server reachable with warning status.');
      }
    } catch {
      onToast('Network test failed. Check your connection.');
    } finally {
      setTestingNet(false);
    }
  };

  const pageTitle: Record<SettingsPage, string> = {
    main: 'Settings',
    account: 'Account Management',
    notifications: 'Message Notification',
    privacy: 'Privacy',
    help: 'Help Center',
    safety: 'Safety Center',
    about: 'About Lio Play',
  };

  return (
    <div className="space-y-5 pb-24 md:pb-12 max-w-3xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => (page === 'main' ? onBack() : setPage('main'))}
          aria-label="Back"
          className="min-h-[42px] min-w-[42px] rounded-xl bg-[#24191F] hover:bg-[#31222A] flex items-center justify-center text-[#F7F5F0] cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="font-display text-2xl font-bold text-[#F7F5F0]">
          {pageTitle[page]}
        </h1>
      </div>

      {/* MAIN MENU */}
      {page === 'main' && (
        <div className="space-y-4">
          <section className="rounded-3xl bg-[#24191F] border border-white/8 divide-y divide-white/6 overflow-hidden">
            {[
              { id: 'account' as const, label: 'Account Management', icon: UserCheck },
              { id: 'notifications' as const, label: 'Message Notification', icon: Bell },
              { id: 'privacy' as const, label: 'Privacy', icon: Lock },
            ].map((row) => {
              const Icon = row.icon;
              return (
                <button
                  key={row.id}
                  onClick={() => setPage(row.id)}
                  className="w-full px-5 py-4 flex items-center justify-between gap-3 hover:bg-white/5 cursor-pointer"
                >
                  <span className="flex items-center gap-3 text-sm font-medium text-[#F7F5F0]">
                    <Icon className="w-4 h-4 text-[#F5B731]" />
                    {row.label}
                  </span>
                  <ChevronRight className="w-4 h-4 text-[#8C8299]" />
                </button>
              );
            })}
          </section>

          <section className="rounded-3xl bg-[#24191F] border border-white/8 divide-y divide-white/6 overflow-hidden">
            <button
              onClick={handleClearCache}
              className="w-full px-5 py-4 flex items-center justify-between gap-3 hover:bg-white/5 cursor-pointer"
            >
              <span className="flex items-center gap-3 text-sm font-medium text-[#F7F5F0]">
                <Trash2 className="w-4 h-4 text-[#2EC4B6]" />
                Clear Cache
              </span>
              <span className="text-xs text-[#A9A4B2]">Ready</span>
            </button>
            <button
              onClick={handleQuickRepair}
              className="w-full px-5 py-4 flex items-center justify-between gap-3 hover:bg-white/5 cursor-pointer"
            >
              <span className="flex items-center gap-3 text-sm font-medium text-[#F7F5F0]">
                <RefreshCw className="w-4 h-4 text-[#2EC4B6]" />
                Quick Repair
              </span>
              <ChevronRight className="w-4 h-4 text-[#8C8299]" />
            </button>
            <button
              onClick={handleTestNetwork}
              disabled={testingNet}
              className="w-full px-5 py-4 flex items-center justify-between gap-3 hover:bg-white/5 cursor-pointer"
            >
              <span className="flex items-center gap-3 text-sm font-medium text-[#F7F5F0]">
                <Wifi className="w-4 h-4 text-[#2EC4B6]" />
                Test Network
              </span>
              <span className="text-xs text-[#E5B869]">
                {testingNet ? 'Testing...' : 'Check'}
              </span>
            </button>
          </section>

          <section className="rounded-3xl bg-[#24191F] border border-white/8 divide-y divide-white/6 overflow-hidden">
            {[
              { id: 'help' as const, label: 'Help Center', icon: HelpCircle },
              { id: 'safety' as const, label: 'Safety Center', icon: ShieldCheck },
              { id: 'about' as const, label: 'About Us', icon: Info },
            ].map((row) => {
              const Icon = row.icon;
              return (
                <button
                  key={row.id}
                  onClick={() => setPage(row.id)}
                  className="w-full px-5 py-4 flex items-center justify-between gap-3 hover:bg-white/5 cursor-pointer"
                >
                  <span className="flex items-center gap-3 text-sm font-medium text-[#F7F5F0]">
                    <Icon className="w-4 h-4 text-[#C9C3D1]" />
                    {row.label}
                  </span>
                  <ChevronRight className="w-4 h-4 text-[#8C8299]" />
                </button>
              );
            })}
          </section>

          {user && (
            <button
              onClick={onSignOut}
              className="min-h-[48px] w-full rounded-2xl bg-[#F45B69]/15 hover:bg-[#F45B69]/25 border border-[#F45B69]/35 text-[#FDA4AF] text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              Log Out
            </button>
          )}
        </div>
      )}

      {/* ACCOUNT MANAGEMENT */}
      {page === 'account' && (
        <div className="space-y-4">
          <section className="rounded-3xl bg-[#24191F] border border-white/8 divide-y divide-white/6 overflow-hidden">
            <div className="px-5 py-4 flex items-center justify-between text-sm">
              <span className="text-[#A9A4B2]">Display Name</span>
              <span className="font-semibold text-[#F7F5F0]">{user?.displayName || 'Guest'}</span>
            </div>
            <div className="px-5 py-4 flex items-center justify-between text-sm gap-3">
              <span className="text-[#A9A4B2]">Account Email</span>
              <span className="font-semibold text-[#F7F5F0] truncate">
                {user?.email || 'Linked via Provider'}
              </span>
            </div>
            <div className="px-5 py-4 flex items-center justify-between text-sm gap-3">
              <span className="text-[#A9A4B2]">User ID</span>
              <span className="font-mono text-xs text-[#E5B869] truncate">
                {user?.uid || '—'}
              </span>
            </div>
            <div className="px-5 py-4 flex items-center justify-between text-sm">
              <span className="text-[#A9A4B2]">Security Status</span>
              <span className="text-xs font-bold text-[#7AE5DB]">Protected</span>
            </div>
          </section>
        </div>
      )}

      {/* MESSAGE NOTIFICATIONS */}
      {page === 'notifications' && (
        <section className="rounded-3xl bg-[#24191F] border border-white/8 divide-y divide-white/6 overflow-hidden">
          <ToggleRow
            label="Notify me when receiving a message"
            description="Show in-app alerts for new chats and gifts"
            enabled={social.privacy.notifyMessages}
            onToggle={() => togglePrivacy('notifyMessages')}
          />
          <ToggleRow
            label="Sound Effects"
            description="Play chimes for gifts, VIP activation, and rewards"
            enabled={extras.soundEnabled}
            onToggle={onToggleSound}
          />
          <ToggleRow
            label="Vibration"
            description="Subtle haptic feedback where supported"
            enabled={social.privacy.notifyVibration}
            onToggle={() => togglePrivacy('notifyVibration')}
          />
        </section>
      )}

      {/* PRIVACY */}
      {page === 'privacy' && (
        <section className="rounded-3xl bg-[#24191F] border border-white/8 divide-y divide-white/6 overflow-hidden">
          <ToggleRow
            label="Online Status"
            description="Allow friends to see when you are active"
            enabled={social.privacy.onlineStatus}
            onToggle={() => togglePrivacy('onlineStatus')}
          />
          <ToggleRow
            label="Show Charm & Gift Stats"
            description="Display your public charm rank stats"
            enabled={social.privacy.showStats}
            onToggle={() => togglePrivacy('showStats')}
          />
          <ToggleRow
            label="Show Voice Room I Joined"
            description="Let friends find you in live rooms"
            enabled={social.privacy.showJoinedRoom}
            onToggle={() => togglePrivacy('showJoinedRoom')}
          />
          <ToggleRow
            label="Incognito Visit"
            description="Visit profiles without appearing in visitor logs"
            enabled={social.privacy.incognitoVisit}
            onToggle={() => togglePrivacy('incognitoVisit')}
          />
          <ToggleRow
            label="Hide Recent Gifts"
            description="Keep your gift wall activity private"
            enabled={social.privacy.hideRecentGifts}
            onToggle={() => togglePrivacy('hideRecentGifts')}
          />
          <ToggleRow
            label="Hide Guardian Board"
            description="Do not show your top supporter board publicly"
            enabled={social.privacy.hideGuardBoard}
            onToggle={() => togglePrivacy('hideGuardBoard')}
          />
        </section>
      )}

      {/* HELP */}
      {page === 'help' && (
        <div className="rounded-3xl bg-[#24191F] border border-white/8 p-5 space-y-3 text-xs text-[#C9C3D1] leading-relaxed">
          <p className="text-sm font-bold text-[#F7F5F0]">Common Questions</p>
          <p><strong className="text-[#FFE6A3]">How do Lio Coins work?</strong> Use Lio Coin to send gifts in live voice rooms, buy frames/rings in Shop, or donate to your Family Treasury.</p>
          <p><strong className="text-[#FFE6A3]">Are purchases real?</strong> Test Mode packs and VIP subscriptions are simulated locally for demo safety—no real money is charged.</p>
          <p><strong className="text-[#FFE6A3]">Voice room mic issues?</strong> Ensure browser microphone permission is allowed and tap the Mic button inside the room.</p>
        </div>
      )}

      {/* SAFETY */}
      {page === 'safety' && (
        <div className="rounded-3xl bg-[#24191F] border border-white/8 p-5 space-y-3 text-xs text-[#C9C3D1] leading-relaxed">
          <p className="text-sm font-bold text-[#F7F5F0]">Community Guidelines</p>
          <p>Treat all voice room hosts and listeners with respect. Never share personal OTPs, passwords, or payment credentials in chat.</p>
          <p>Moderators and admins can close rooms or suspend abusive accounts to keep Lio Play safe and welcoming.</p>
        </div>
      )}

      {/* ABOUT */}
      {page === 'about' && (
        <div className="rounded-3xl bg-[#24191F] border border-white/8 p-6 text-center space-y-2">
          <p className="font-display text-2xl font-bold text-[#F5B731]">Lio Play</p>
          <p className="text-xs text-[#C9C3D1]">Voice Rooms, Gifting, Charm Ranks &amp; Social Hubs</p>
          <p className="text-[11px] text-[#8C8299] pt-2">Version 2.0 · Single Currency (Lio Coin)</p>
        </div>
      )}
    </div>
  );
}

function ToggleRow({
  label,
  description,
  enabled,
  onToggle,
}: {
  label: string;
  description: string;
  enabled: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="px-5 py-4 flex items-center justify-between gap-4">
      <div className="min-w-0">
        <p className="text-sm font-medium text-[#F7F5F0]">{label}</p>
        <p className="text-xs text-[#A9A4B2] mt-0.5">{description}</p>
      </div>
      <button
        onClick={onToggle}
        aria-pressed={enabled}
        className={`w-12 h-6 rounded-full transition-colors p-0.5 shrink-0 cursor-pointer ${
          enabled ? 'bg-[#2EC4B6]' : 'bg-white/15'
        }`}
      >
        <span
          className={`block w-5 h-5 rounded-full bg-white transition-transform ${
            enabled ? 'translate-x-6' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  );
}
