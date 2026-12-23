import { useState } from 'react';
import {
  Award,
  Backpack,
  Camera,
  Check,
  ChevronRight,
  Copy,
  Crown,
  Eye,
  Globe,
  Heart,
  HelpCircle,
  Home,
  IdCard,
  LogOut,
  Settings,
  Shield,
  ShieldCheck,
  Store,
  Trophy,
  UserPlus,
  Wallet,
} from 'lucide-react';
import { format10DigitId, getCharmTierInfo } from '../lib/catalog';
import { CharmLevelPill } from './CharmBadge';
import {
  getEffectiveVipLevel,
  getFrameRingClass,
  loadUserBffBonds,
  updateBffBondMotto,
  type UserExtras,
} from '../lib/shopCatalog';
import type { SocialStoreData } from '../lib/socialStore';
import type { BffTagBond, GiftRecord, PublicProfile, UserAccount, VoiceRoom } from '../types';
import { BffSpaceModal } from './BffSpaceModal';
import {
  BronzeMedallion,
  MyHomeHeartIcon,
  ShopStoreIcon,
  VipGemIcon,
  VisitorsEyeIcon,
} from './CustomIcons';
import { ProfileCardModal } from './ProfileCardModal';
import { getVipNameClass, VipBadge } from './VipBadge';

interface MeProfileViewProps {
  user: UserAccount | null;
  bio: string;
  extras: UserExtras;
  social: SocialStoreData;
  giftsSent: GiftRecord[];
  giftsReceived?: GiftRecord[];
  leaderboard?: PublicProfile[];
  rooms?: VoiceRoom[];
  isAdmin: boolean;
  isSuperAdmin: boolean;
  isOwner?: boolean;
  liveRoom?: VoiceRoom | null;
  onSignIn: () => void;
  onSignOut: () => void;
  onOpenWallet: () => void;
  onOpenCharm: () => void;
  onOpenChats: () => void;
  onOpenFamily?: () => void;
  onSelectRoom?: (room: VoiceRoom) => void;
  onOpenAdmin: () => void;
  onOpenVip: () => void;
  onOpenShop: () => void;
  onOpenInventory: () => void;
  onOpenVisitors: () => void;
  onOpenSettings: () => void;
  onToggleLanguage: () => void;
  onUpdateProfile: (displayName: string, bio: string) => Promise<void>;
  onUpdatePhoto?: (url: string) => Promise<void> | void;
  onUpdateBackground?: (url: string | null) => void;
  onUpdateSocial: (updater: (prev: SocialStoreData) => SocialStoreData) => void;
  onCopyToast: (message: string) => void;
}

const LION_LOGO = '/assets/aistudio/75249b58a19241f60e4f5ec4ad3b80c4_895d5d41.jpg';

export function MeProfileView({
  user,
  bio,
  extras,
  social,
  giftsSent,
  giftsReceived = [],
  leaderboard = [],
  rooms = [],
  isAdmin,
  isSuperAdmin,
  isOwner = false,
  liveRoom = null,
  onSignIn,
  onSignOut,
  onOpenWallet,
  onOpenCharm,
  onOpenChats,
  onOpenFamily,
  onSelectRoom,
  onOpenAdmin,
  onOpenVip,
  onOpenShop,
  onOpenInventory,
  onOpenVisitors,
  onOpenSettings,
  onToggleLanguage,
  onUpdateProfile,
  onUpdatePhoto,
  onUpdateBackground,
  onUpdateSocial,
  onCopyToast,
}: MeProfileViewProps) {
  const [profileCardOpen, setProfileCardOpen] = useState(false);
  const [profileInitialTab, setProfileInitialTab] = useState<'about' | 'moments' | 'relationship' | 'badges'>('about');
  const [copiedId, setCopiedId] = useState(false);
  const [bffModalOpen, setBffModalOpen] = useState(false);
  const [bffBonds, setBffBonds] = useState<BffTagBond[]>(() =>
    user ? loadUserBffBonds(user.uid) : [],
  );

  if (!user) {
    return (
      <div className="max-w-md mx-auto py-16 text-center space-y-5 pb-24">
        <img
          src={LION_LOGO}
          alt="Lio Play"
          referrerPolicy="no-referrer"
          className="w-24 h-24 rounded-full object-cover mx-auto ring-2 ring-emerald-400/60"
        />
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl font-bold text-[#F7F5F0]">
            Welcome to Lio Play
          </h1>
          <p className="text-sm text-[#A9A4B2]">
            Sign in with Mobile Number, Facebook, Twitter / X, or Google to get 500 welcome Lio Coin, save your Charm rank, and join live voice rooms.
          </p>
        </div>
        <button
          onClick={onSignIn}
          className="min-h-[48px] px-8 rounded-xl bg-[#F5B731] text-[#140E07] text-sm font-bold cursor-pointer"
        >
          Sign In / Sign Up
        </button>
      </div>
    );
  }

  const tier = getCharmTierInfo(user.charmPoints);
  const shortId = user.uid.slice(0, 10).toUpperCase();
  const frameClass = getFrameRingClass(extras.equippedFrameId);
  const vipLevel = getEffectiveVipLevel(extras);

  const openProfile = (tab: 'about' | 'moments' | 'relationship' | 'badges') => {
    setProfileInitialTab(tab);
    setProfileCardOpen(true);
  };

  const handleCopyId = () => {
    navigator.clipboard?.writeText(user.uid).catch(() => {});
    setCopiedId(true);
    onCopyToast('Player ID copied!');
    setTimeout(() => setCopiedId(false), 1800);
  };

  const handleInvite = () => {
    navigator.clipboard?.writeText(window.location.href).catch(() => {});
    onCopyToast('Lio Play invite link copied! Share it with friends.');
  };

  const quickTiles = [
    { label: 'VIP', CustomIcon: VipGemIcon, badge: 0, onClick: onOpenVip },
    { label: 'Shop', CustomIcon: ShopStoreIcon, dot: true, onClick: onOpenShop },
    {
      label: 'My Home',
      CustomIcon: MyHomeHeartIcon,
      badge: 0,
      onClick: () => openProfile('about'),
    },
    {
      label: 'Visitors',
      CustomIcon: VisitorsEyeIcon,
      badge: 0,
      onClick: onOpenVisitors,
    },
  ];

  const menuRows = [
    {
      label: 'Moments',
      sub: `${social.moments.length} posts`,
      icon: Camera,
      onClick: () => openProfile('moments'),
    },
    {
      label: 'Charm Profile',
      sub: `${tier.current.name} · Lv.${tier.current.level}`,
      icon: Trophy,
      onClick: onOpenCharm,
    },
    {
      label: 'My Inventory',
      sub: `${extras.ownedItemIds.length + (extras.inventoryItems?.length ?? 0)} items · ${(extras.giftPackage ?? []).reduce((s, g) => s + g.count, 0)} gifts`,
      icon: Backpack,
      onClick: onOpenInventory,
    },
    {
      label: 'Fancy ID',
      sub: `ID: ${shortId}`,
      icon: IdCard,
      onClick: handleCopyId,
    },
    {
      label: 'Badge',
      sub: `Lv.${tier.current.level} tier`,
      icon: Award,
      onClick: () => openProfile('badges'),
    },
    {
      label: 'BFF & Relationship Tags',
      sub: `${bffBonds.length} cards`,
      icon: Heart,
      onClick: () => {
        setBffBonds(loadUserBffBonds(user.uid));
        setBffModalOpen(true);
      },
    },
    {
      label: 'Invite Friends',
      sub: 'Copy share link',
      icon: UserPlus,
      onClick: handleInvite,
    },
    {
      label: 'Lio Coin Wallet',
      sub: `${user.coins.toLocaleString()} Lio Coin`,
      icon: Wallet,
      onClick: onOpenWallet,
    },
    {
      label: 'Language',
      sub: extras.language,
      icon: Globe,
      onClick: onToggleLanguage,
    },
    {
      label: 'Help Center',
      sub: 'FAQ & guides',
      icon: HelpCircle,
      onClick: onOpenSettings,
    },
    {
      label: 'Safety Center',
      sub: 'Privacy & rules',
      icon: Shield,
      onClick: onOpenSettings,
    },
    {
      label: 'Settings',
      sub: 'Account & privacy',
      icon: Settings,
      onClick: onOpenSettings,
    },
  ];

  return (
    <div className="space-y-5 pb-24 md:pb-12 max-w-3xl mx-auto">
      {/* Top Profile Header */}
      <button
        onClick={() => openProfile('about')}
        className="relative overflow-hidden w-full rounded-3xl bg-gradient-to-br from-[#352329] to-[#20161C] border border-[#D4A14E]/25 p-5 sm:p-6 flex items-center justify-between gap-4 text-left hover:brightness-105 transition-all cursor-pointer"
      >
        {extras.profileBgUrl && (
          <>
            <img
              src={extras.profileBgUrl}
              alt="Profile background"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover opacity-55 pointer-events-none"
            />
            <div
              className="absolute inset-0 bg-gradient-to-r from-[#1D1318]/90 via-[#1D1318]/70 to-[#1D1318]/85 pointer-events-none"
              aria-hidden="true"
            />
          </>
        )}
        <div className="relative z-10 flex items-center gap-4 min-w-0">
          <div className={`w-16 h-16 sm:w-18 sm:h-18 rounded-full overflow-hidden ${frameClass} bg-[#3A2B31] flex items-center justify-center shrink-0`}>
            {extras.customAvatarUrl || user.photoURL ? (
              <img
                src={extras.customAvatarUrl || user.photoURL}
                alt={user.displayName}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="font-display text-2xl font-bold text-[#F7F5F0]">
                {user.displayName.charAt(0).toUpperCase()}
              </span>
            )}
          </div>
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className={`font-display text-2xl font-bold truncate ${getVipNameClass(vipLevel, 'dark-profile')}`}>
                {user.displayName}
              </h1>
              <CharmLevelPill charmPoints={user.charmPoints} size="xs" />
              {vipLevel >= 1 && <VipBadge level={vipLevel} size="sm" />}
            </div>
            <div className="flex items-center gap-2 text-xs text-[#C9C3D1] tabular-nums flex-wrap">
              <span>ID: {shortId}</span>
              <span
                onClick={(e) => {
                  e.stopPropagation();
                  handleCopyId();
                }}
                className="inline-flex items-center gap-1 hover:text-[#F5B731]"
              >
                {copiedId ? (
                  <Check className="w-3.5 h-3.5 text-[#22C55E]" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </span>
              {isOwner && (
                <span className="px-2 py-[1px] rounded bg-[#F5B731]/25 border border-[#F5B731]/80 text-[10px] font-extrabold text-[#FFE6A3]">
                  Owner
                </span>
              )}
              {liveRoom && (
                <span className="inline-flex items-center gap-1 px-2 py-[1px] rounded-full bg-[#22C55E]/20 border border-[#4ADE80]/60 text-[10px] font-extrabold text-[#86EFAC]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#4ADE80] animate-pulse" />
                  In the Room
                </span>
              )}
            </div>
          </div>
        </div>
        <div className="relative z-10 flex items-center gap-2 shrink-0">
          <ChevronRight className="w-5 h-5 text-[#A9A4B2] shrink-0" />
        </div>
      </button>

      {/* 4 Quick Action Icon Tiles (Exact Screenshot Match: VIP · Shop · My Home · Visitors) */}
      <div className="grid grid-cols-4 gap-2 sm:gap-3">
        {quickTiles.map((tile) => {
          const TileIcon = tile.CustomIcon;
          return (
            <button
              key={tile.label}
              onClick={tile.onClick}
              className="rounded-2xl bg-[#24191F] hover:bg-[#2F2129] border border-white/6 py-3.5 px-2 flex flex-col items-center gap-1.5 transition-all cursor-pointer group"
            >
              <span className="relative flex items-center justify-center">
                <TileIcon className="w-11 h-11 drop-shadow-md group-hover:scale-105 transition-transform" />
                {tile.dot && (
                  <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#FF4D4F] ring-2 ring-[#24191F]" />
                )}
                {tile.badge > 0 && (
                  <span className="absolute -top-1 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#FF4D4F] text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-[#24191F] tabular-nums">
                    {tile.badge > 99 ? '99+' : tile.badge}
                  </span>
                )}
              </span>
              <span className="text-xs font-medium text-[#EAE6F0] truncate max-w-full">
                {tile.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* Menu Rows List */}
      <section className="rounded-3xl bg-[#24191F] border border-white/8 divide-y divide-white/6 overflow-hidden">
        {isAdmin && (
          <button
            onClick={onOpenAdmin}
            className="w-full px-5 py-4 flex items-center justify-between bg-[#F5B731]/12 hover:bg-[#F5B731]/20 transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-3.5 text-sm font-bold text-[#F5B731]">
              <BronzeMedallion className="w-9 h-9">
                <ShieldCheck className="w-4 h-4 text-[#F5B731]" />
              </BronzeMedallion>
              {isSuperAdmin ? 'Super Admin Control Panel' : 'Admin Control Panel'}
            </span>
            <ChevronRight className="w-4 h-4 text-[#FFE6A3]" />
          </button>
        )}

        {menuRows.map((row) => {
          const Icon = row.icon;
          return (
            <button
              key={row.label}
              onClick={row.onClick}
              className="w-full px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-white/5 transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-3.5 min-w-0">
                <BronzeMedallion className="w-9 h-9">
                  <Icon className="w-4 h-4 text-[#F3E5D8]" />
                </BronzeMedallion>
                <span className="text-sm font-medium text-[#F7F5F0] truncate">
                  {row.label}
                </span>
              </span>
              <span className="flex items-center gap-2 shrink-0">
                <span className="text-xs text-[#A9A4B2] tabular-nums hidden sm:inline">
                  {row.sub}
                </span>
                <ChevronRight className="w-4 h-4 text-[#6F6A7A]" />
              </span>
            </button>
          );
        })}

        <button
          onClick={onSignOut}
          className="w-full px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-[#F45B69]/10 transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-3.5">
            <BronzeMedallion className="w-9 h-9">
              <LogOut className="w-4 h-4 text-[#F45B69]" />
            </BronzeMedallion>
            <span className="text-sm font-medium text-[#FFB3BB]">Sign Out</span>
          </span>
        </button>
      </section>

      {/* Public Profile Card Modal (My Home) */}
      {profileCardOpen && (
        <ProfileCardModal
          user={user}
          bio={bio}
          extras={extras}
          social={social}
          giftsSent={giftsSent}
          giftsReceived={giftsReceived}
          leaderboard={leaderboard}
          rooms={rooms}
          isOwner={isOwner}
          liveRoom={liveRoom}
          initialTab={profileInitialTab}
          onClose={() => setProfileCardOpen(false)}
          onUpdateBio={onUpdateProfile}
          onUpdatePhoto={onUpdatePhoto}
          onUpdateBackground={onUpdateBackground}
          onUpdateSocial={onUpdateSocial}
          onSendGift={onOpenCharm}
          onOpenChat={onOpenChats}
          onOpenFamily={onOpenFamily}
          onOpenSettings={onOpenSettings}
          onSelectRoom={onSelectRoom}
          onToast={onCopyToast}
        />
      )}

      {bffModalOpen && (
        <BffSpaceModal
          user={user}
          customAvatarUrl={extras.customAvatarUrl}
          bonds={bffBonds}
          onClose={() => setBffModalOpen(false)}
          onUpdateMotto={(bondId, motto) => {
            const updated = updateBffBondMotto(user.uid, bondId, motto);
            setBffBonds(updated);
            onCopyToast('Relationship motto saved!');
          }}
        />
      )}
    </div>
  );
}
