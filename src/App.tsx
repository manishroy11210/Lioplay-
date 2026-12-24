import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signOut } from '@firebase/auth';
import {
  Compass,
  Hexagon,
  Home,
  LogOut,
  MessageSquare,
  Plus,
  Radio,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { AdminPanel } from './components/AdminPanel';
import { AuthModal } from './components/AuthModal';
import { CharmHub } from './components/CharmHub';
import { ChatsView } from './components/ChatsView';
import { CreateRoomModal } from './components/CreateRoomModal';
import {
  NavChatsIcon,
  NavDiscoverIcon,
  NavHomeIcon,
  NavMeIcon,
  NavVoiceRoomIcon,
} from './components/CustomIcons';
import { DirectChatModal } from './components/DirectChatModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FamilyView } from './components/FamilyView';
import { HomeLobby } from './components/HomeLobby';
import { InventoryView } from './components/InventoryView';
import { LioCoinIcon } from './components/LioCoinIcon';
import { LoginWelcomeScreen } from './components/LoginWelcomeScreen';
import { MeProfileView } from './components/MeProfileView';
import { MultiplayerHub, type MultiplayerHubTab } from './components/MultiplayerHub';
import { OtherView } from './components/OtherView';
import { ProfileCardModal } from './components/ProfileCardModal';
import { RankingView } from './components/RankingView';
import { RoomMemberProfileModal, type RoomMemberTarget } from './components/RoomMemberProfileModal';
import { RoomsLobby } from './components/RoomsLobby';
import { SettingsView } from './components/SettingsView';
import { ShopView } from './components/ShopView';
import { SocialExtrasView } from './components/SocialExtrasView';
import { TasksView } from './components/TasksView';
import { VipMembershipView } from './components/VipMembershipView';
import { VisitorsView } from './components/VisitorsView';
import { VoiceRoomView } from './components/VoiceRoomView';
import { WalletTopUpView } from './components/WalletTopUpView';
import { auth, testConnection, wakeFirestoreNetwork } from './lib/firebase';
import {
  getCurrentWeekKey,
  getEffectiveDailyVipGrowth,
  getEffectiveYesterdayVipGrowth,
  getPreviousWeekKey,
  getTodayDateKey,
  getWeeklyActivenessTier,
  getYesterdayDateKey,
} from './lib/dateKeys';
import {
  checkIsAdminUser,
  claimDailyCheckIn,
  claimLuckyGiftReward,
  claimWelcomeRedPacket50k,
  contributeFamilyActivityInFirestore,
  createVoiceRoom,
  ensureOwnerBonus50k,
  ensureOwnerBonus50m,
  ensureOwnerFreshResetV2,
  ensureUserAccount,
  fetchActiveRooms,
  fetchCharmLeaderboard,
  fetchPublicProfileByUid,
  fetchUserGiftsReceived,
  fetchUserGiftsSent,
  fetchUserTransactions,
  fetchVoiceRoomById,
  joinFamilyInFirestore,
  leaveFamilyInFirestore,
  pinOwnerRooms,
  processDemoTopUp,
  purchaseShopItemWithLioCoin,
  recordGameOutcome,
  seedStarterRoomsForUser,
  sendFamilyCoinGift,
  sendGiftInRoom,
  sendPackageGiftInRoom,
  stealFromFamilyInFirestore,
  subscribeToActiveRooms,
  subscribeToAdminRecord,
  subscribeToAppMeta,
  subscribeToFamilies,
  subscribeToIncomingGifts,
  subscribeToLeaderboard,
  subscribeToPublicProfile,
  subscribeToUserAccount,
  syncFamilyToFirestore,
  syncUserFamilyBadgeToProfile,
  syncUserMomentToFirestore,
  syncUserProfileShowcaseToFirestore,
  syncUserVipBadgeToProfile,
  updateUserProfileInfo,
} from './lib/firestoreService';
import { subscribeToRecentConversations } from './lib/friendsService';
import { getCharmLevel } from './lib/catalog';
import {
  addVipGrowthToExtras,
  calculateVipGrowthFromSpend,
  getEffectiveVipLevel,
  getFrameRingClass,
  getVipLevel,
  loadUserBffBonds,
  loadUserExtras,
  saveUserExtras,
  type ShopCategory,
  type ShopItem,
  type UserExtras,
  type UserGiftPackageItem,
  type UserInventoryItem,
  type VipPlan,
} from './lib/shopCatalog';
import {
  createDefaultSocialStore,
  loadSocialStore,
  saveSocialStore,
  type SocialStoreData,
} from './lib/socialStore';
import { playGiftChime } from './lib/sound';
import {
  ALL_ADMIN_PERMISSIONS,
  DEFAULT_SUB_ADMIN_PERMISSIONS,
  type AdminPermissions,
  type AppTab,
  type GiftDefinition,
  type GiftEventOverlay,
  type GiftRecord,
  type PublicFamily,
  type PublicProfile,
  type RoomCategory,
  type RoomCoverKey,
  type TopUpPack,
  type UserAccount,
  type VoiceRoom,
  type WalletTransaction,
} from './types';

const LION_LOGO = '/assets/aistudio/75249b58a19241f60e4f5ec4ad3b80c4_895d5d41.jpg';

function formatCompact(num: number): string {
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}M`;
  if (num >= 10_000) return `${(num / 1_000).toFixed(1)}K`;
  return num.toLocaleString();
}

function LioPlayApp() {
  const [authReady, setAuthReady] = useState(false);
  const [enteringApp, setEnteringApp] = useState(false);
  const [user, setUser] = useState<UserAccount | null>(null);
  const [tab, setTab] = useState<AppTab>('home');
  const [rooms, setRooms] = useState<VoiceRoom[]>([]);
  const [recentRoomIds, setRecentRoomIds] = useState<string[]>([]);
  const [roomsLoading, setRoomsLoading] = useState(true);
  const [liveCounts, setLiveCounts] = useState<Record<string, { speakers: number; listeners: number }>>({});
  const [liveRoomUsers, setLiveRoomUsers] = useState<Record<string, string[]>>({});
  const [activeRoom, setActiveRoom] = useState<VoiceRoom | null>(null);
  const [roomMinimized, setRoomMinimized] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [adminPermissions, setAdminPermissions] = useState<AdminPermissions>({
    ...DEFAULT_SUB_ADMIN_PERMISSIONS,
    manageBan: false,
    manageRooms: false,
  });
  const [topUpEnabled, setTopUpEnabled] = useState(false);
  const [leaderboard, setLeaderboard] = useState<PublicProfile[]>([]);
  const [remoteFamilies, setRemoteFamilies] = useState<PublicFamily[]>([]);
  const [liveBanner, setLiveBanner] = useState<string | null>(null);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [giftsSent, setGiftsSent] = useState<GiftRecord[]>([]);
  const [giftsReceived, setGiftsReceived] = useState<GiftRecord[]>([]);
  const [homeProfileOpen, setHomeProfileOpen] = useState(false);
  const [globalProfileTarget, setGlobalProfileTarget] = useState<RoomMemberTarget | null>(null);
  const [activeDirectChatFriend, setActiveDirectChatFriend] = useState<{
    uid: string;
    displayName: string;
    photoURL?: string;
    shortId?: string;
  } | null>(null);
  const [multiplayerHubOpen, setMultiplayerHubOpen] = useState(false);
  const [multiplayerHubTab, setMultiplayerHubTab] = useState<MultiplayerHubTab>('chat');
  const [lobbyOnlineCount, setLobbyOnlineCount] = useState(0);
  const [unreadDmCount, setUnreadDmCount] = useState(0);
  const [extras, setExtras] = useState<UserExtras>(() => loadUserExtras('guest'));
  const [social, setSocial] = useState<SocialStoreData>(() => createDefaultSocialStore());
  const [shopInitialCategory, setShopInitialCategory] = useState<ShopCategory>('relationship');
  const [familyInitialView, setFamilyInitialView] = useState<'hub' | 'chat'>('hub');
  const [familyBackTab, setFamilyBackTab] = useState<'chats' | 'me' | 'home' | 'tasks'>('chats');
  const [rankingInitialCategory, setRankingInitialCategory] = useState<
    'popularity' | 'vip' | 'couple' | 'room' | 'bff' | 'family'
  >('popularity');
  const [rankingBackTab, setRankingBackTab] = useState<'home' | 'family' | 'other'>('home');
  const [dayTick, setDayTick] = useState(() => getTodayDateKey());
  const [weekTick, setWeekTick] = useState(() => getCurrentWeekKey());
  const [bffSyncTick, setBffSyncTick] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  const initialVersionRef = useRef<string | null>(null);
  const reloadingRef = useRef(false);
  const skipNextCloudFamilySyncRef = useRef(false);
  const lastLocalFamilyMutationRef = useRef(0);
  const lastLocalExtrasMutationRef = useRef(0);
  const lastBannerSeenRef = useRef<string>('');
  const claimingGiftIdsRef = useRef<Set<string>>(new Set());
  const isSuperAdminRef = useRef<boolean>(false);
  const vipRemoteSyncedUidRef = useRef<string | null>(null);
  const lastShowcaseHashRef = useRef<string>('');
  const syncedMomentIdsRef = useRef<Set<string>>(new Set());
  const userUidRef = useRef<string | null>(null);
  userUidRef.current = user?.uid ?? null;

  useEffect(() => {
    const onBffUpdated = () => setBffSyncTick((v) => v + 1);
    window.addEventListener('lio-bff-updated', onBffUpdated);
    return () => window.removeEventListener('lio-bff-updated', onBffUpdated);
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  const tabHistoryRef = useRef<AppTab[]>([]);
  const prevTabRef = useRef<AppTab>('home');
  const isPopNavRef = useRef(false);
  const lastHomeBackToastRef = useRef(0);
  const navStateRef = useRef({
    tab,
    activeRoom,
    roomMinimized,
    createOpen,
    authOpen,
    homeProfileOpen,
  });
  navStateRef.current = {
    tab,
    activeRoom,
    roomMinimized,
    createOpen,
    authOpen,
    homeProfileOpen,
  };

  useEffect(() => {
    const prev = prevTabRef.current;
    if (prev !== tab) {
      if (isPopNavRef.current) {
        isPopNavRef.current = false;
      } else if (tab === 'home') {
        tabHistoryRef.current = [];
      } else {
        tabHistoryRef.current = [...tabHistoryRef.current, prev].slice(-20);
      }
      prevTabRef.current = tab;
    }
  }, [tab]);

  // Keep browser/Android back button inside the app instead of closing or leaving the site
  useEffect(() => {
    if (typeof window === 'undefined' || !window.history) return;

    const currentUrl = window.location.href;
    if (window.history.state?.lioGuard !== 'app') {
      window.history.replaceState({ ...(window.history.state || {}), lioGuard: 'root' }, '', currentUrl);
      window.history.pushState({ lioGuard: 'app' }, '', currentUrl);
    }

    const handlePopState = () => {
      const state = navStateRef.current;
      const keepInside = () => {
        window.history.pushState({ lioGuard: 'app' }, '', window.location.href);
      };

      if (state.createOpen) {
        setCreateOpen(false);
        keepInside();
        return;
      }

      if (state.authOpen) {
        setAuthOpen(false);
        keepInside();
        return;
      }

      if (state.homeProfileOpen) {
        setHomeProfileOpen(false);
        keepInside();
        return;
      }

      if (state.activeRoom && !state.roomMinimized) {
        setActiveRoom(null);
        setRoomMinimized(false);
        loadRooms();
        refreshLiveCounts();
        keepInside();
        return;
      }

      if (state.tab !== 'home') {
        let nextTab: AppTab = 'home';
        if (tabHistoryRef.current.length > 0) {
          nextTab = tabHistoryRef.current.pop() || 'home';
        } else if (state.tab === 'family') {
          nextTab = familyInitialView === 'chat' ? 'chats' : familyBackTab;
        } else if (['wedding', 'team', 'partner'].includes(state.tab)) {
          nextTab = 'other';
        } else if (
          ['shop', 'vip', 'inventory', 'visitors', 'settings', 'admin', 'charm', 'wallet'].includes(state.tab)
        ) {
          nextTab = 'me';
        }
        isPopNavRef.current = true;
        setTab(nextTab);
        keepInside();
        return;
      }

      keepInside();
      const now = Date.now();
      if (now - lastHomeBackToastRef.current > 2500) {
        lastHomeBackToastRef.current = now;
        showToast('You are on the Home screen.');
      }
    };

    const ensureGestureGuard = () => {
      if (!window.history.state?.gesture) {
        window.history.pushState({ lioGuard: 'app', gesture: true }, '', window.location.href);
      }
      window.removeEventListener('pointerdown', ensureGestureGuard);
    };

    window.addEventListener('pointerdown', ensureGestureGuard, { passive: true });
    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('pointerdown', ensureGestureGuard);
      window.removeEventListener('popstate', handlePopState);
    };
  }, [showToast]);

  const refreshLiveCounts = useCallback(async () => {
    try {
      const res = await fetch('/api/rooms/live');
      if (res.ok) {
        const data = (await res.json()) as {
          rooms: Record<string, { speakers: number; listeners: number; userIds?: string[] }>;
        };
        const nextCounts: Record<string, { speakers: number; listeners: number }> = {};
        const nextUsers: Record<string, string[]> = {};
        for (const [rid, info] of Object.entries(data.rooms || {})) {
          nextCounts[rid] = { speakers: info.speakers, listeners: info.listeners };
          if (Array.isArray(info.userIds)) {
            nextUsers[rid] = info.userIds;
          }
        }
        setLiveCounts(nextCounts);
        setLiveRoomUsers(nextUsers);
      }
    } catch {
      // Ignore transient network errors
    }
  }, []);

  const appOwnerUids = useMemo(() => {
    const set = new Set<string>();
    rooms.filter((r) => r.isOwnerPinned).forEach((r) => set.add(r.hostUid));
    if (isSuperAdmin && user?.uid) set.add(user.uid);
    return set;
  }, [rooms, isSuperAdmin, user?.uid]);

  const getUserLiveRoom = useCallback(
    (uid?: string): VoiceRoom | null => {
      if (!uid) return null;
      if (activeRoom && uid === user?.uid) return activeRoom;
      const found = Object.entries(liveRoomUsers).find(([, uids]) => uids.includes(uid));
      if (found) {
        const [roomId] = found;
        return (
          rooms.find((r) => r.roomId === roomId) ||
          (activeRoom?.roomId === roomId ? activeRoom : null)
        );
      }
      const cutoff = Date.now() - 120_000;
      const ownedLive = rooms.find(
        (r) =>
          r.status === 'active' &&
          r.hostUid === uid &&
          r.ownerOnline &&
          (r.lastLiveAt || 0) >= cutoff,
      );
      return ownedLive || null;
    },
    [activeRoom, user?.uid, liveRoomUsers, rooms],
  );

  useEffect(() => {
    void refreshLiveCounts();
    const timer = window.setInterval(() => {
      void refreshLiveCounts();
    }, 10000);
    return () => window.clearInterval(timer);
  }, [refreshLiveCounts]);

  const loadRooms = useCallback(async () => {
    setRoomsLoading(true);
    try {
      const list = await fetchActiveRooms();
      setRooms(list);
    } catch {
      // Handled by structured Firestore logger
    } finally {
      setRoomsLoading(false);
    }
  }, []);

  const loadLeaderboard = useCallback(async () => {
    try {
      const list = await fetchCharmLeaderboard();
      setLeaderboard(list);
    } catch {
      // Ignore gracefully
    }
  }, []);

  const loadUserLists = useCallback(async (uid: string) => {
    try {
      const [txs, gifts, received] = await Promise.all([
        fetchUserTransactions(uid),
        fetchUserGiftsSent(uid),
        fetchUserGiftsReceived(uid),
      ]);
      setTransactions(txs);
      setGiftsSent(gifts);
      setGiftsReceived(received);
    } catch {
      // Handled by structured Firestore logger
    }
  }, []);

  useEffect(() => {
    testConnection();
    loadRooms();
    loadLeaderboard();
    refreshLiveCounts();

    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        setEnteringApp(true);
        const localExtrasBeforeAuth = loadUserExtras(fbUser.uid);
        const preferredFallbackPhoto =
          localExtrasBeforeAuth.customAvatarUrl === ''
            ? ''
            : localExtrasBeforeAuth.customAvatarUrl || fbUser.photoURL || undefined;
        const fallbackAccount: UserAccount = {
          uid: fbUser.uid,
          email: fbUser.email || undefined,
          displayName:
            fbUser.displayName ||
            fbUser.email?.split('@')[0] ||
            (fbUser.phoneNumber ? `Player ${fbUser.phoneNumber.slice(-4)}` : 'Lio Play Member'),
          photoURL: preferredFallbackPhoto,
          coins: 500,
          charmPoints: 0,
          charmLevel: 1,
          totalTopUpCoins: 0,
          giftsSentCount: 0,
          giftsReceivedCount: 0,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };

        try {
          const [account, role] = await Promise.all([
            ensureUserAccount(fbUser),
            checkIsAdminUser(fbUser),
          ]);
          let finalAccount = account;
          const bonus = await ensureOwnerBonus50k(fbUser, account);
          if (bonus.credited) {
            finalAccount = { ...account, coins: bonus.newCoins };
            showToast('Owner Bonus: +50,000 Lio Coin added!');
          }
          const bonus50m = await ensureOwnerBonus50m(fbUser, finalAccount);
          if (bonus50m.credited) {
            finalAccount = { ...finalAccount, coins: bonus50m.newCoins };
            showToast('👑 Super Admin Grant: +50,000,000 (50M) Lio Coin credited to your account!');
          }
          let nextExtras = loadUserExtras(fbUser.uid);
          const resetRes = await ensureOwnerFreshResetV2(fbUser, finalAccount);
          if (resetRes.resetDone) {
            finalAccount = resetRes.account;
            nextExtras = {
              ...nextExtras,
              vipActive: true,
              vipLevel: 1,
              vipExpiresAt: Date.now() + 365 * 86400000,
              vipGrowth: 0,
              vipGrowthDateKey: getTodayDateKey(),
              dailyVipGrowth: 0,
              yesterdayVipGrowth: 0,
              vipSpendRemainder: 0,
            };
            saveUserExtras(fbUser.uid, nextExtras);
            syncUserVipBadgeToProfile(fbUser.uid, {
              vipActive: true,
              vipLevel: 1,
              vipExpiresAt: nextExtras.vipExpiresAt,
              vipGrowth: 0,
              vipGrowthDateKey: getTodayDateKey(),
              dailyVipGrowth: 0,
              yesterdayVipGrowth: 0,
            }).catch(() => {});
            setRooms((prev) =>
              prev.map((r) => (r.hostUid === fbUser.uid ? { ...r, charmTotal: 0 } : r)),
            );
            showToast('Fresh ID Ready: Charm 0 · VIP 1 · Room Lv.1!');
          } else {
            const remotePub = await fetchPublicProfileByUid(fbUser.uid);
            if (remotePub) {
              const remoteGrowth = Math.max(0, Number(remotePub.vipGrowth || 0));
              const localGrowth = Math.max(0, Number(nextExtras.vipGrowth || 0));
              const remoteDaily = getEffectiveDailyVipGrowth(remotePub);
              const localDaily = getEffectiveDailyVipGrowth(nextExtras);
              const remoteYest = getEffectiveYesterdayVipGrowth(remotePub);
              const localYest = getEffectiveYesterdayVipGrowth(nextExtras);

              const remoteExp =
                typeof remotePub.vipExpiresAt === 'number' && remotePub.vipExpiresAt > 0
                  ? remotePub.vipExpiresAt
                  : null;
              const isRemoteExpired =
                !role.isSuperAdmin && remoteExp !== null && remoteExp <= Date.now();
              const remoteVipActive = Boolean(remotePub.vipActive) && !isRemoteExpired;
              const remoteVipLevel = remoteVipActive
                ? Math.max(1, Math.min(12, Math.floor(remotePub.vipLevel || getVipLevel(Math.max(localGrowth, remoteGrowth)))))
                : 0;

              nextExtras = {
                ...nextExtras,
                vipActive: remoteVipActive,
                vipLevel: remoteVipLevel,
                vipExpiresAt: remoteVipActive ? remoteExp : null,
                vipGrowth: Math.max(localGrowth, remoteGrowth),
                vipGrowthDateKey: getTodayDateKey(),
                dailyVipGrowth: Math.max(localDaily, remoteDaily),
                yesterdayVipGrowth: Math.max(localYest, remoteYest),
              };
              saveUserExtras(fbUser.uid, nextExtras);
              vipRemoteSyncedUidRef.current = fbUser.uid;
              if (Boolean(remotePub.vipActive) && isRemoteExpired) {
                syncUserVipBadgeToProfile(fbUser.uid, {
                  vipActive: false,
                  vipLevel: 0,
                  vipExpiresAt: null,
                }).catch(() => {});
              }
            } else if (
              !role.isSuperAdmin &&
              nextExtras.vipActive &&
              nextExtras.vipExpiresAt &&
              nextExtras.vipExpiresAt <= Date.now()
            ) {
              nextExtras = { ...nextExtras, vipActive: false, vipLevel: 0, vipExpiresAt: null };
              saveUserExtras(fbUser.uid, nextExtras);
            }
          }
          // Keep custom uploaded avatar or explicit removal synced with Firestore (never revert to Gmail photo)
          const remotePhoto = finalAccount.photoURL;
          const localAvatar = nextExtras.customAvatarUrl;
          if (remotePhoto === '' || (typeof remotePhoto === 'string' && remotePhoto.startsWith('data:'))) {
            if (nextExtras.customAvatarUrl !== remotePhoto) {
              nextExtras = { ...nextExtras, customAvatarUrl: remotePhoto };
              saveUserExtras(fbUser.uid, nextExtras);
            }
          } else if (
            typeof localAvatar === 'string' &&
            localAvatar.startsWith('data:') &&
            localAvatar.length <= 58000
          ) {
            // Migrate previously local-only custom avatar to Firestore permanently
            finalAccount = { ...finalAccount, photoURL: localAvatar };
            updateUserProfileInfo(fbUser.uid, finalAccount.displayName, '', localAvatar)
              .then(() => loadLeaderboard())
              .catch(() => {});
          } else if (localAvatar === '') {
            // Migrate previously removed avatar state to Firestore permanently
            finalAccount = { ...finalAccount, photoURL: '' };
            updateUserProfileInfo(fbUser.uid, finalAccount.displayName, '', '')
              .then(() => loadLeaderboard())
              .catch(() => {});
          }
          setUser(finalAccount);
          setExtras(nextExtras);
          setSocial(loadSocialStore(fbUser.uid, finalAccount.displayName));
          try {
            const raw = localStorage.getItem(`lio_play_recent_rooms_${fbUser.uid}`);
            const parsed = raw ? JSON.parse(raw) : [];
            setRecentRoomIds(
              Array.isArray(parsed)
                ? parsed.filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
                : [],
            );
          } catch {
            setRecentRoomIds([]);
          }
          setIsAdmin(role.isAdmin);
          isSuperAdminRef.current = role.isSuperAdmin;
          setIsSuperAdmin(role.isSuperAdmin);
          setAdminPermissions(
            role.isSuperAdmin ? ALL_ADMIN_PERMISSIONS : role.permissions,
          );
          loadUserLists(fbUser.uid);
          loadLeaderboard();
        } catch {
          // Ensure an authenticated Firebase user is never trapped on the login screen
          const isOwnerEmail =
            Boolean(fbUser.emailVerified) &&
            fbUser.email?.toLowerCase() === 'manishroy11210@gmail.com';
          setUser(fallbackAccount);
          setExtras(loadUserExtras(fbUser.uid));
          setSocial(loadSocialStore(fbUser.uid, fallbackAccount.displayName));
          try {
            const raw = localStorage.getItem(`lio_play_recent_rooms_${fbUser.uid}`);
            const parsed = raw ? JSON.parse(raw) : [];
            setRecentRoomIds(
              Array.isArray(parsed)
                ? parsed.filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
                : [],
            );
          } catch {
            setRecentRoomIds([]);
          }
          setIsAdmin(isOwnerEmail);
          isSuperAdminRef.current = isOwnerEmail;
          setIsSuperAdmin(isOwnerEmail);
          setAdminPermissions(
            isOwnerEmail
              ? ALL_ADMIN_PERMISSIONS
              : { ...DEFAULT_SUB_ADMIN_PERMISSIONS, manageBan: false, manageRooms: false },
          );
          showToast('Signed in! Syncing profile in background...');
        } finally {
          setEnteringApp(false);
        }
      } else {
        setUser(null);
        setEnteringApp(false);
        setRecentRoomIds([]);
        setExtras(loadUserExtras('guest'));
        setSocial(createDefaultSocialStore());
        setIsAdmin(false);
        isSuperAdminRef.current = false;
        vipRemoteSyncedUidRef.current = null;
        lastShowcaseHashRef.current = '';
        syncedMomentIdsRef.current.clear();
        setIsSuperAdmin(false);
        setAdminPermissions({
          ...DEFAULT_SUB_ADMIN_PERMISSIONS,
          manageBan: false,
          manageRooms: false,
        });
        setTransactions([]);
        setGiftsSent([]);
        setGiftsReceived([]);
        setHomeProfileOpen(false);
        setActiveRoom(null);
        setRoomMinimized(false);
      }
      setAuthReady(true);
    });

    return unsubscribe;
  }, [loadRooms, loadLeaderboard, loadUserLists, refreshLiveCounts, showToast]);

  // Always-on public real-time sync for rankings, rooms, families, notices & live update broadcasts
  useEffect(() => {
    const unsubLeaderboard = subscribeToLeaderboard((list) => {
      setLeaderboard(list);
    });
    const unsubRooms = subscribeToActiveRooms((list) => {
      setRooms(list);
      setRoomsLoading(false);
    });
    const unsubFamilies = subscribeToFamilies((list) => {
      setRemoteFamilies(list);
      const uid = userUidRef.current;
      if (!uid) return;
      setSocial((prev) => {
        if (!prev.family.joined) return prev;
        if (Date.now() - lastLocalFamilyMutationRef.current <= 4000) return prev;
        const myCode =
          prev.family.familyId && !/^O\d+$/.test(prev.family.familyId) ? prev.family.familyId : '01';
        const match = list.find((f) => f.familyId === myCode);
        if (!match) {
          if (list.length === 0) {
            skipNextCloudFamilySyncRef.current = true;
            const freshSocial: SocialStoreData = {
              ...prev,
              family: createDefaultSocialStore(undefined).family,
            };
            saveSocialStore(uid, freshSocial);
            return freshSocial;
          }
          return prev;
        }
        const currentWeek = getCurrentWeekKey();
        const isWeekRollover = Boolean(match.weekKey && match.weekKey !== currentWeek);
        const rolledWeekly = isWeekRollover ? 0 : match.weeklyActiveness;
        const rolledLastWeek = match.lastWeekActiveness ?? prev.family.lastWeekActiveness ?? 0;
        const rolledTag =
          match.weeklyTierTag ||
          (isWeekRollover
            ? getWeeklyActivenessTier(rolledLastWeek).tag
            : prev.family.weeklyTierTag || 'RISING');
        const changed =
          match.level !== prev.family.level ||
          match.activeness !== prev.family.activeness ||
          rolledWeekly !== (prev.family.weeklyActiveness ?? prev.family.activeness) ||
          rolledLastWeek !== (prev.family.lastWeekActiveness ?? 0) ||
          rolledTag !== (prev.family.weeklyTierTag || 'RISING') ||
          match.growthPoints !== prev.family.growthPoints ||
          match.treasuryCoins !== prev.family.treasuryCoins ||
          match.familyCoins !== prev.family.familyCoins ||
          match.barrier !== prev.family.barrier ||
          match.name !== prev.family.name ||
          match.tag !== prev.family.tag ||
          (match.motto || '') !== (prev.family.announcement || '') ||
          (match.iconUrl || '') !== (prev.family.iconUrl || '') ||
          (match.crestColorFrom || '') !== (prev.family.crestColorFrom || '') ||
          (match.crestColorTo || '') !== (prev.family.crestColorTo || '') ||
          (match.weekKey || currentWeek) !== (prev.family.weekKey || currentWeek);
        if (!changed) return prev;
        skipNextCloudFamilySyncRef.current = true;
        const nextSocial: SocialStoreData = {
          ...prev,
          family: {
            ...prev.family,
            name: match.name,
            tag: match.tag,
            announcement: match.motto || prev.family.announcement,
            iconUrl: match.iconUrl !== undefined ? match.iconUrl || undefined : prev.family.iconUrl,
            crestColorFrom: match.crestColorFrom || prev.family.crestColorFrom,
            crestColorTo: match.crestColorTo || prev.family.crestColorTo,
            level: match.level,
            activeness: match.activeness,
            weeklyActiveness: rolledWeekly,
            lastWeekActiveness: rolledLastWeek,
            weeklyTierTag: rolledTag,
            weekKey: currentWeek,
            growthPoints: match.growthPoints,
            treasuryCoins: match.treasuryCoins,
            familyCoins: match.familyCoins,
            barrier: match.barrier,
            claimedWeeklyChests: isWeekRollover ? [] : prev.family.claimedWeeklyChests,
          },
        };
        saveSocialStore(uid, nextSocial);
        return nextSocial;
      });
    });
    const unsubMeta = subscribeToAppMeta((meta) => {
      if (!meta) return;
      setTopUpEnabled(meta.topUpEnabled === true);
      const msg = meta.announcement?.trim() || '';
      if (msg && msg !== lastBannerSeenRef.current) {
        lastBannerSeenRef.current = msg;
        setLiveBanner(msg);
      } else if (!msg && lastBannerSeenRef.current) {
        lastBannerSeenRef.current = '';
        setLiveBanner(null);
      }

      const nonceKey = 'lio_play_seen_reload_nonce';
      try {
        const storedRaw = localStorage.getItem(nonceKey);
        if (storedRaw === null) {
          localStorage.setItem(nonceKey, String(meta.forceReloadNonce || 0));
        } else {
          const stored = Number(storedRaw) || 0;
          if (meta.forceReloadNonce > stored && !reloadingRef.current) {
            reloadingRef.current = true;
            localStorage.setItem(nonceKey, String(meta.forceReloadNonce));
            showToast('Naya live update aa gaya hai! Auto-updating...');
            setTimeout(() => window.location.reload(), 900);
          }
        }
      } catch {
        // Ignore storage errors
      }
    });

    const handleResumeSync = () => {
      if (document.visibilityState && document.visibilityState !== 'visible') return;
      wakeFirestoreNetwork();
      void refreshLiveCounts();
      void loadRooms();
      void loadLeaderboard();
    };
    window.addEventListener('online', handleResumeSync);
    document.addEventListener('visibilitychange', handleResumeSync);

    return () => {
      window.removeEventListener('online', handleResumeSync);
      document.removeEventListener('visibilitychange', handleResumeSync);
      unsubLeaderboard();
      unsubRooms();
      unsubFamilies();
      unsubMeta();
    };
  }, [showToast, refreshLiveCounts, loadRooms, loadLeaderboard]);

  // Real-time Firestore live sync for signed-in user coins, profile, permissions & incoming gifts
  useEffect(() => {
    const uid = user?.uid;
    if (!uid) {
      return;
    }

    const unsubUser = subscribeToUserAccount(uid, (nextAccount) => {
      setUser(nextAccount);
      if (
        nextAccount.photoURL === '' ||
        (typeof nextAccount.photoURL === 'string' && nextAccount.photoURL.startsWith('data:'))
      ) {
        setExtras((prev) => {
          if (prev.customAvatarUrl === nextAccount.photoURL) return prev;
          const updated = { ...prev, customAvatarUrl: nextAccount.photoURL ?? null };
          saveUserExtras(uid, updated);
          return updated;
        });
      }
    });
    const unsubPublicProfile = subscribeToPublicProfile(uid, (remotePub) => {
      vipRemoteSyncedUidRef.current = uid;
      const remoteExp =
        typeof remotePub.vipExpiresAt === 'number' && remotePub.vipExpiresAt > 0
          ? remotePub.vipExpiresAt
          : null;
      const isRemoteExpired =
        !isSuperAdminRef.current && remoteExp !== null && remoteExp <= Date.now();
      const nextVipActive = Boolean(remotePub.vipActive) && !isRemoteExpired;
      const nextVipLevel = nextVipActive
        ? Math.max(
            1,
            Math.min(
              12,
              Math.floor(remotePub.vipLevel || getVipLevel(Math.max(0, Number(remotePub.vipGrowth || 0)))),
            ),
          )
        : 0;
      const nextVipExpiresAt = nextVipActive ? remoteExp : null;

      if (Boolean(remotePub.vipActive) && isRemoteExpired) {
        syncUserVipBadgeToProfile(uid, {
          vipActive: false,
          vipLevel: 0,
          vipExpiresAt: null,
        }).catch(() => {});
      }

      setExtras((prev) => {
        const remoteGrowth = Math.max(0, Number(remotePub.vipGrowth || 0));
        const localGrowth = Math.max(0, Number(prev.vipGrowth || 0));
        const remoteDaily = getEffectiveDailyVipGrowth(remotePub);
        const localDaily = getEffectiveDailyVipGrowth(prev);
        const remoteYest = getEffectiveYesterdayVipGrowth(remotePub);
        const localYest = getEffectiveYesterdayVipGrowth(prev);
        const isRemoteReset = remoteGrowth === 0 && remoteDaily === 0 && remoteYest === 0;
        const mergedGrowth = isRemoteReset ? 0 : Math.max(localGrowth, remoteGrowth);
        const mergedDaily = isRemoteReset ? 0 : Math.max(localDaily, remoteDaily);
        const mergedYest = isRemoteReset ? 0 : Math.max(localYest, remoteYest);

        const canHydrateCosmetics = Date.now() - lastLocalExtrasMutationRef.current > 4000;
        const nextBgUrl =
          canHydrateCosmetics && remotePub.profileBgUrl !== undefined
            ? remotePub.profileBgUrl || null
            : prev.profileBgUrl;
        const nextFrameId =
          canHydrateCosmetics && remotePub.equippedFrameId !== undefined
            ? remotePub.equippedFrameId || null
            : prev.equippedFrameId;
        const nextRingId =
          canHydrateCosmetics && remotePub.equippedRingId !== undefined
            ? remotePub.equippedRingId || null
            : prev.equippedRingId;
        const nextEffectId =
          canHydrateCosmetics && remotePub.equippedEffectId !== undefined
            ? remotePub.equippedEffectId || null
            : prev.equippedEffectId;
        const nextChatBubbleId =
          canHydrateCosmetics && remotePub.equippedChatBubbleId !== undefined
            ? remotePub.equippedChatBubbleId || null
            : prev.equippedChatBubbleId;
        const nextRoomBubbleId =
          canHydrateCosmetics && remotePub.equippedRoomBubbleId !== undefined
            ? remotePub.equippedRoomBubbleId || null
            : prev.equippedRoomBubbleId;
        const nextMomentsCardId =
          canHydrateCosmetics && remotePub.equippedMomentsCardId !== undefined
            ? remotePub.equippedMomentsCardId || null
            : prev.equippedMomentsCardId;
        const nextTitleId =
          canHydrateCosmetics && remotePub.equippedTitleId !== undefined
            ? remotePub.equippedTitleId || null
            : prev.equippedTitleId;

        if (
          prev.vipActive === nextVipActive &&
          (prev.vipLevel ?? 0) === nextVipLevel &&
          (prev.vipExpiresAt ?? null) === nextVipExpiresAt &&
          prev.vipGrowth === mergedGrowth &&
          (prev.dailyVipGrowth ?? 0) === mergedDaily &&
          (prev.yesterdayVipGrowth ?? 0) === mergedYest &&
          prev.profileBgUrl === nextBgUrl &&
          prev.equippedFrameId === nextFrameId &&
          prev.equippedRingId === nextRingId &&
          prev.equippedEffectId === nextEffectId &&
          prev.equippedChatBubbleId === nextChatBubbleId &&
          prev.equippedRoomBubbleId === nextRoomBubbleId &&
          prev.equippedMomentsCardId === nextMomentsCardId &&
          prev.equippedTitleId === nextTitleId
        ) {
          return prev;
        }
        const updated: UserExtras = {
          ...prev,
          vipActive: nextVipActive,
          vipLevel: nextVipLevel,
          vipExpiresAt: nextVipExpiresAt,
          vipGrowth: mergedGrowth,
          vipGrowthDateKey: getTodayDateKey(),
          dailyVipGrowth: mergedDaily,
          yesterdayVipGrowth: mergedYest,
          profileBgUrl: nextBgUrl,
          equippedFrameId: nextFrameId,
          equippedRingId: nextRingId,
          equippedEffectId: nextEffectId,
          equippedChatBubbleId: nextChatBubbleId,
          equippedRoomBubbleId: nextRoomBubbleId,
          equippedMomentsCardId: nextMomentsCardId,
          equippedTitleId: nextTitleId,
        };
        saveUserExtras(uid, updated);
        return updated;
      });

      if (Date.now() - lastLocalFamilyMutationRef.current > 4000) {
        setSocial((prev) => {
          const nextGender =
            remotePub.gender === 'Male' ||
            remotePub.gender === 'Female' ||
            remotePub.gender === 'Other' ||
            remotePub.gender === 'Prefer not to say'
              ? remotePub.gender
              : prev.profileMeta.gender;
          const nextRegion =
            remotePub.region !== undefined && remotePub.region !== ''
              ? remotePub.region
              : prev.profileMeta.region;
          const nextSignature =
            remotePub.bio !== undefined && remotePub.bio !== ''
              ? remotePub.bio
              : prev.profileMeta.signature;
          const nextBirthday =
            remotePub.birthday !== undefined
              ? remotePub.birthday || prev.profileMeta.birthday
              : prev.profileMeta.birthday;
          const nextPriceTag =
            remotePub.priceTag !== undefined && remotePub.priceTag !== ''
              ? remotePub.priceTag
              : prev.profileMeta.priceTag;
          const nextTitle =
            remotePub.profileTitle !== undefined && remotePub.profileTitle !== ''
              ? remotePub.profileTitle
              : prev.profileMeta.title;
          const nextPartner =
            remotePub.partnerName !== undefined
              ? remotePub.partnerName || undefined
              : prev.partnerName;
          const nextBff =
            remotePub.bffName !== undefined ? remotePub.bffName || undefined : prev.bffName;

          if (
            prev.profileMeta.gender === nextGender &&
            prev.profileMeta.region === nextRegion &&
            prev.profileMeta.signature === nextSignature &&
            prev.profileMeta.birthday === nextBirthday &&
            prev.profileMeta.priceTag === nextPriceTag &&
            prev.profileMeta.title === nextTitle &&
            prev.partnerName === nextPartner &&
            prev.bffName === nextBff
          ) {
            return prev;
          }
          const updatedSocial: SocialStoreData = {
            ...prev,
            partnerName: nextPartner,
            bffName: nextBff,
            profileMeta: {
              ...prev.profileMeta,
              gender: nextGender,
              region: nextRegion,
              signature: nextSignature,
              birthday: nextBirthday,
              priceTag: nextPriceTag,
              title: nextTitle,
            },
          };
          saveSocialStore(uid, updatedSocial);
          return updatedSocial;
        });
      }
    });
    const unsubAdminRecord = !isSuperAdminRef.current
      ? subscribeToAdminRecord(uid, (rec) => {
          if (isSuperAdminRef.current) return;
          setIsAdmin(rec.exists);
          setAdminPermissions(rec.permissions);
        })
      : null;

    const unsubIncomingGifts = subscribeToIncomingGifts(uid, (list) => {
      setGiftsReceived(list);
      for (const gift of list) {
        const hasCoins = typeof gift.receiverRewardCoins === 'number' && gift.receiverRewardCoins > 0;
        const hasCharmFromOther = gift.senderUid !== uid && (gift.charmAwarded || 0) > 0;
        if (
          gift.rewardClaimed === false &&
          (hasCoins || hasCharmFromOther) &&
          !claimingGiftIdsRef.current.has(gift.giftId)
        ) {
          claimingGiftIdsRef.current.add(gift.giftId);
          void claimLuckyGiftReward(uid, gift).then((claimed) => {
            if (claimed.claimed) {
              setUser((prev) =>
                prev
                  ? {
                      ...prev,
                      coins: typeof claimed.newCoins === 'number' ? claimed.newCoins : prev.coins,
                      charmPoints:
                        typeof claimed.newCharm === 'number' ? claimed.newCharm : prev.charmPoints,
                      charmLevel:
                        typeof claimed.newLevel === 'number' ? claimed.newLevel : prev.charmLevel,
                      giftsReceivedCount:
                        typeof claimed.newGiftsReceived === 'number'
                          ? claimed.newGiftsReceived
                          : prev.giftsReceivedCount,
                    }
                  : null,
              );
              if (claimed.tx) {
                setTransactions((prev) =>
                  prev.some((t) => t.txId === claimed.tx!.txId) ? prev : [claimed.tx!, ...prev],
                );
              }
              if ((claimed.charmAwarded || 0) > 0) {
                void loadLeaderboard();
              }
              const pctText =
                claimed.luckPct && claimed.luckPct >= 200
                  ? 'DOUBLE (200%)'
                  : `${claimed.luckPct || 0}% Luck`;
              if (gift.senderUid !== uid) {
                if ((claimed.rewardCoins || 0) > 0 && (claimed.charmAwarded || 0) > 0) {
                  showToast(
                    `Gift mila! ${gift.senderName} ke ${gift.giftName} se aapko +${(claimed.rewardCoins || 0).toLocaleString()} Lio Coin & +${(claimed.charmAwarded || 0).toLocaleString()} Charm (${pctText}) mile!`,
                  );
                } else if ((claimed.charmAwarded || 0) > 0) {
                  showToast(
                    `Gift mila! ${gift.senderName} ke ${gift.giftName} se aapko +${(claimed.charmAwarded || 0).toLocaleString()} Charm mila!`,
                  );
                } else if ((claimed.rewardCoins || 0) > 0) {
                  showToast(
                    `Luck Bonus! ${gift.senderName} ke ${gift.giftName} se aapko +${(claimed.rewardCoins || 0).toLocaleString()} Lio Coin (${pctText}) mile!`,
                  );
                }
              }
            } else {
              claimingGiftIdsRef.current.delete(gift.giftId);
            }
          });
        }
      }
    });

    return () => {
      unsubUser();
      unsubPublicProfile();
      if (unsubAdminRecord) unsubAdminRecord();
      unsubIncomingGifts();
    };
  }, [user?.uid, showToast]);

  // Live midnight (12:00 AM IST) & Monday rollover watcher so Today Charm, Today VIP & Weekly Activeness reset automatically
  useEffect(() => {
    const checkRollover = () => {
      const todayKey = getTodayDateKey();
      const yesterdayKey = getYesterdayDateKey();
      const currentWeek = getCurrentWeekKey();
      const prevWeek = getPreviousWeekKey();
      let rolled = false;

      if (todayKey !== dayTick) {
        rolled = true;
        setDayTick(todayKey);
        setUser((prev) => {
          if (!prev || prev.charmDateKey === todayKey) return prev;
          const nextYest =
            prev.charmDateKey === yesterdayKey
              ? Math.max(0, Number(prev.dailyCharmPoints || 0))
              : 0;
          return {
            ...prev,
            charmDateKey: todayKey,
            dailyCharmPoints: 0,
            yesterdayCharmPoints: nextYest,
          };
        });
        setExtras((prev) => {
          if (prev.vipGrowthDateKey === todayKey) return prev;
          const nextYest = getEffectiveYesterdayVipGrowth(prev);
          const updated: UserExtras = {
            ...prev,
            vipGrowthDateKey: todayKey,
            dailyVipGrowth: 0,
            yesterdayVipGrowth: nextYest,
          };
          if (user?.uid) saveUserExtras(user.uid, updated);
          return updated;
        });
      }

      if (currentWeek !== weekTick || todayKey !== dayTick) {
        if (currentWeek !== weekTick) {
          rolled = true;
          setWeekTick(currentWeek);
          setRemoteFamilies((prev) =>
            prev.map((rf) => {
              if (!rf.weekKey || rf.weekKey === currentWeek) return rf;
              const isPrev = rf.weekKey === prevWeek;
              const prevAct = isPrev ? Math.max(0, Number(rf.weeklyActiveness ?? 0)) : 0;
              return {
                ...rf,
                weeklyActiveness: 0,
                lastWeekActiveness: prevAct,
                weekKey: currentWeek,
                weeklyTierTag: isPrev ? getWeeklyActivenessTier(prevAct).tag : 'RISING',
              };
            }),
          );
        }

        setSocial((prev) => {
          const needDailyReset = prev.lastResetDay !== todayKey;
          const needWeekReset = Boolean(prev.family.joined && prev.family.weekKey !== currentWeek);
          if (!needDailyReset && !needWeekReset) return prev;

          let nextFamily = prev.family;
          if (needDailyReset) {
            nextFamily = {
              ...nextFamily,
              dailyActiveness: 0,
              claimedDailyChests: [],
            };
          }
          if (needWeekReset) {
            const isPrev = prev.family.weekKey === prevWeek;
            const prevAct = isPrev ? Math.max(0, Number(prev.family.weeklyActiveness ?? 0)) : 0;
            nextFamily = {
              ...nextFamily,
              weeklyActiveness: 0,
              lastWeekActiveness: prevAct,
              weeklyTierTag: isPrev ? getWeeklyActivenessTier(prevAct).tag : 'RISING',
              weekKey: currentWeek,
              claimedWeeklyChests: [],
            };
          }

          const updated: SocialStoreData = {
            ...prev,
            lastResetDay: todayKey,
            dailyTaskClaimedIds: needDailyReset ? [] : prev.dailyTaskClaimedIds,
            dailyTaskActiveness: needDailyReset ? 0 : prev.dailyTaskActiveness,
            dailyTaskClaimedChests: needDailyReset ? [] : prev.dailyTaskClaimedChests,
            family: nextFamily,
          };
          if (user?.uid) saveSocialStore(user.uid, updated);
          return updated;
        });
      }

      if (rolled && user?.uid) {
        loadLeaderboard();
      }
    };

    const timer = window.setInterval(checkRollover, 15000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') checkRollover();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [dayTick, weekTick, user?.uid, loadLeaderboard]);

  // Publish current user's Family tag, role & weekly tier badge to publicProfiles so other players see it everywhere
  useEffect(() => {
    if (!user?.uid) return;
    syncUserFamilyBadgeToProfile(user.uid, social.family).catch(() => {});
  }, [
    user?.uid,
    social.family.joined,
    social.family.familyId,
    social.family.tag,
    social.family.name,
    social.family.level,
    social.family.role,
    social.family.lastWeekActiveness,
    social.family.weeklyTierTag,
  ]);

  // Publish current user's VIP growth points only (never overwrite admin-managed vipActive/vipLevel/vipExpiresAt)
  useEffect(() => {
    if (!user?.uid) return;
    if (vipRemoteSyncedUidRef.current !== user.uid) return;
    syncUserVipBadgeToProfile(user.uid, {
      vipGrowth: Math.max(0, Number(extras.vipGrowth || 0)),
      vipGrowthDateKey: getTodayDateKey(),
      dailyVipGrowth: getEffectiveDailyVipGrowth(extras),
      yesterdayVipGrowth: getEffectiveYesterdayVipGrowth(extras),
    }).catch(() => {});
  }, [
    user?.uid,
    extras.vipGrowth,
    extras.vipGrowthDateKey,
    extras.dailyVipGrowth,
    extras.yesterdayVipGrowth,
  ]);

  // Publish current user's public showcase (Gender, Region, BFF, Moments, Gift Wall & Guards)
  // so other users tapping their profile see complete real data across devices.
  useEffect(() => {
    if (!user?.uid) return;
    const timer = window.setTimeout(() => {
      const bffBonds = loadUserBffBonds(user.uid);
      const compactBff = bffBonds.slice(0, 6).map((b, idx) => ({
        id: b.id,
        name: (b.partnerName || 'BFF').slice(0, 30),
        photo: typeof b.partnerPhoto === 'string' && b.partnerPhoto.length <= 250 ? b.partnerPhoto : '',
        level: Math.max(1, Math.floor((b.exp || 0) / 1000) + 1),
        theme: b.tagId === 'bro' || b.tagId === 'guardian' || idx === 1 ? 'blue' : 'pink',
        art: idx % 3 === 2 ? 'plane' : 'room',
      }));
      const bffSummary = JSON.stringify(compactBff);

      const compactMoments = social.moments.slice(0, 8).map((m) => ({
        id: m.id,
        text: (m.text || '').slice(0, 140),
        mood: (m.mood || 'Vibing').slice(0, 20),
        likes: Number(m.likes || 0),
        createdAt: Number(m.createdAt || Date.now()),
        mediaUrl: typeof m.mediaUrl === 'string' && m.mediaUrl.length <= 250 ? m.mediaUrl : undefined,
      }));
      const momentsSummary = JSON.stringify(compactMoments);

      // Aggregate real received gifts into Gift Wall + Top Guards summaries
      const byId: Record<string, number> = {};
      let giftTotal = 0;
      const guardMap = new Map<
        string,
        { uid: string; name: string; photoURL: string; charmGifted: number; giftCount: number }
      >();
      const profileMap = new Map(leaderboard.map((p) => [p.uid, p]));
      for (const g of giftsReceived) {
        const qty = Number(g.quantity || 1);
        giftTotal += qty;
        byId[g.giftTypeId] = (byId[g.giftTypeId] || 0) + qty;
        const sUid = g.senderUid || 'unknown';
        const gain = Number(g.charmAwarded || g.coinCost || 0);
        const prof = profileMap.get(sUid);
        const prev = guardMap.get(sUid);
        if (prev) {
          prev.charmGifted += gain;
          prev.giftCount += qty;
        } else {
          guardMap.set(sUid, {
            uid: sUid,
            name: (prof?.displayName || g.senderName || 'Supporter').slice(0, 30),
            photoURL: typeof prof?.photoURL === 'string' && prof.photoURL.length <= 260 ? prof.photoURL : '',
            charmGifted: gain,
            giftCount: qty,
          });
        }
      }
      const charmLvl = getCharmLevel(user.charmPoints || 0);
      const giftWallSummary = JSON.stringify({
        total: giftTotal,
        star: Math.max(Object.keys(byId).length, Math.floor(charmLvl + giftTotal)),
        byId,
      });
      const guardsSummary = JSON.stringify(
        Array.from(guardMap.values())
          .sort((a, b) => b.charmGifted - a.charmGifted)
          .slice(0, 6),
      );

      const payload = {
        gender: social.profileMeta.gender || 'Prefer not to say',
        region: social.profileMeta.region || 'India',
        birthday: social.profileMeta.birthday || '',
        priceTag: social.profileMeta.priceTag || '100 Flowers',
        profileTitle: social.profileMeta.title || 'None',
        partnerName: social.partnerName || '',
        bffName: social.bffName || '',
        bffSummary,
        momentsCount: social.moments.length,
        momentsSummary,
        giftWallSummary,
        guardsSummary,
        profileBgUrl:
          extras.profileBgUrl && extras.profileBgUrl.length <= 58000 ? extras.profileBgUrl : '',
        equippedFrameId: extras.equippedFrameId || '',
        equippedRingId: extras.equippedRingId || '',
        equippedEffectId: extras.equippedEffectId || '',
        equippedChatBubbleId: extras.equippedChatBubbleId || '',
        equippedRoomBubbleId: extras.equippedRoomBubbleId || '',
        equippedMomentsCardId: extras.equippedMomentsCardId || '',
        equippedTitleId: extras.equippedTitleId || '',
      };
      const hash = JSON.stringify(payload);
      if (hash !== lastShowcaseHashRef.current) {
        lastShowcaseHashRef.current = hash;
        syncUserProfileShowcaseToFirestore(user.uid, payload).catch(() => {});
      }

      // Sync recent moments (including compressed gallery photos) to public subcollection
      for (const m of social.moments.slice(0, 8)) {
        if (!syncedMomentIdsRef.current.has(m.id)) {
          syncedMomentIdsRef.current.add(m.id);
          const rawAuthorPhoto = m.authorPhoto || user.photoURL;
          const safeAuthorPhoto =
            typeof rawAuthorPhoto === 'string' &&
            !rawAuthorPhoto.startsWith('data:') &&
            rawAuthorPhoto.length <= 400
              ? rawAuthorPhoto
              : undefined;
          syncUserMomentToFirestore(user.uid, {
            id: m.id,
            authorName: m.authorName || user.displayName,
            authorPhoto: safeAuthorPhoto,
            text: m.text,
            mood: m.mood,
            mediaUrl: m.mediaUrl,
            likes: m.likes,
            createdAt: m.createdAt,
          }).catch(() => {});
        }
      }
    }, 900);
    return () => window.clearTimeout(timer);
  }, [
    user?.uid,
    user?.displayName,
    user?.photoURL,
    user?.charmPoints,
    social.profileMeta.gender,
    social.profileMeta.region,
    social.profileMeta.birthday,
    social.profileMeta.priceTag,
    social.profileMeta.title,
    social.partnerName,
    social.bffName,
    social.moments,
    extras.profileBgUrl,
    extras.equippedFrameId,
    extras.equippedRingId,
    extras.equippedEffectId,
    extras.equippedChatBubbleId,
    extras.equippedRoomBubbleId,
    extras.equippedMomentsCardId,
    extras.equippedTitleId,
    bffSyncTick,
    giftsReceived,
    leaderboard,
  ]);

  // Automatic build/server version detection so other phones auto-refresh when updates are pushed
  useEffect(() => {
    let active = true;
    const checkVersion = async () => {
      if (!active || reloadingRef.current) return;
      try {
        const res = await fetch(`/api/version?t=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) return;
        const data = (await res.json()) as { version?: string };
        const nextVersion = typeof data.version === 'string' ? data.version.trim() : '';
        if (!nextVersion) return;
        if (!initialVersionRef.current) {
          initialVersionRef.current = nextVersion;
          return;
        }
        if (nextVersion !== initialVersionRef.current && !reloadingRef.current) {
          reloadingRef.current = true;
          showToast('New app version detected! Auto-updating...');
          setTimeout(() => window.location.reload(), 900);
        }
      } catch {
        // Ignore transient network errors
      }
    };

    void checkVersion();
    const interval = window.setInterval(checkVersion, 20000);
    const onFocus = () => void checkVersion();
    const onVisChange = () => {
      if (document.visibilityState === 'visible') void checkVersion();
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisChange);
    return () => {
      active = false;
      window.clearInterval(interval);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisChange);
    };
  }, [showToast]);

  // Sync joined family progress to Firestore for shared family rankings & steal targets
  useEffect(() => {
    if (!user || !social.family.joined) return;
    if (skipNextCloudFamilySyncRef.current) {
      skipNextCloudFamilySyncRef.current = false;
      return;
    }
    const timer = window.setTimeout(() => {
      void syncFamilyToFirestore(user, social.family);
    }, 700);
    return () => window.clearTimeout(timer);
  }, [user, social.family]);

  const handleSignIn = () => {
    setAuthOpen(true);
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setActiveRoom(null);
    setRoomMinimized(false);
    setTab('home');
    showToast('Signed out.');
  };

  const recordRecentRoom = useCallback(
    (roomId: string) => {
      if (!user) return;
      setRecentRoomIds((prev) => {
        const next = [roomId, ...prev.filter((id) => id !== roomId)].slice(0, 25);
        try {
          localStorage.setItem(`lio_play_recent_rooms_${user.uid}`, JSON.stringify(next));
        } catch {
          // Ignore storage quota errors
        }
        return next;
      });
    },
    [user],
  );

  const clearRecentRooms = useCallback(() => {
    setRecentRoomIds([]);
    if (user) {
      try {
        localStorage.removeItem(`lio_play_recent_rooms_${user.uid}`);
      } catch {
        // Ignore storage error
      }
    }
    showToast('Recent rooms cleared.');
  }, [user, showToast]);

  // Automatically pin the game owner's active rooms at the top of Popular
  useEffect(() => {
    if (!isSuperAdmin || !user || rooms.length === 0) return;
    const needsPin = rooms.some((r) => r.hostUid === user.uid && r.status === 'active' && !r.isOwnerPinned);
    if (!needsPin) return;
    pinOwnerRooms(user.uid, rooms).then((pinnedIds) => {
      if (pinnedIds.length === 0) return;
      const pinnedSet = new Set(pinnedIds);
      setRooms((prev) =>
        prev.map((r) => (pinnedSet.has(r.roomId) ? { ...r, isOwnerPinned: true } : r)),
      );
    });
  }, [isSuperAdmin, user, rooms]);

  const myOwnedRoom = useMemo(
    () => (user ? rooms.find((r) => r.hostUid === user.uid && r.status === 'active') || null : null),
    [rooms, user],
  );

  const openCreateRoomOrExisting = useCallback(() => {
    if (!user) {
      handleSignIn();
      return;
    }
    if (myOwnedRoom) {
      showToast('Aap sirf 1 hi room create kar sakte hain! Aapka room open ho raha hai.');
      handleSelectRoom(myOwnedRoom);
      return;
    }
    setCreateOpen(true);
  }, [user, myOwnedRoom]);

  const handleCreateRoom = async (input: {
    title: string;
    category: RoomCategory;
    description: string;
    coverKey: RoomCoverKey;
  }) => {
    if (!user) return;
    if (myOwnedRoom) {
      showToast(`Aap sirf 1 hi room create kar sakte hain. "${myOwnedRoom.title}" pehle se active hai.`);
      setCreateOpen(false);
      handleSelectRoom(myOwnedRoom);
      return;
    }
    const { room, newCoins, tx } = await createVoiceRoom(user, input, {
      chargeCoins: true,
      isSuperAdmin,
    });
    setUser((prev) => (prev ? { ...prev, coins: newCoins } : null));
    if (tx) {
      setTransactions((prev) => [tx, ...prev]);
    }
    setRooms((prev) => [room, ...prev]);
    recordRecentRoom(room.roomId);
    setActiveRoom(room);
    setRoomMinimized(false);
    showToast(`Room "${room.title}" is now open.`);
  };

  const handleSeedStarters = async () => {
    if (!user) return;
    if (myOwnedRoom) {
      showToast('Aap sirf 1 hi room create kar sakte hain.');
      return;
    }
    try {
      const created = await seedStarterRoomsForUser(user);
      setRooms((prev) => [...created, ...prev]);
      showToast('Added 1 starter voice room.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Room already exists.');
    }
  };

  const handleSelectRoom = (room: VoiceRoom) => {
    if (!user) {
      handleSignIn();
      return;
    }
    recordRecentRoom(room.roomId);
    setActiveRoom(room);
    setRoomMinimized(false);
    refreshLiveCounts();
  };

  const handleJoinById = async (rawInput: string): Promise<boolean> => {
    if (!user) {
      handleSignIn();
      return false;
    }
    let targetId = rawInput.trim();
    try {
      if (targetId.includes('room=')) {
        const parsed = new URL(targetId.startsWith('http') ? targetId : `https://lio.app/${targetId.replace(/^\//, '')}`);
        targetId = parsed.searchParams.get('room') || targetId;
      }
    } catch {
      const match = targetId.match(/room=([a-zA-Z0-9_-]+)/);
      if (match) targetId = match[1];
    }
    const cleanId = targetId.replace(/[^a-zA-Z0-9_-]/g, '');
    if (!cleanId) return false;

    const existing = rooms.find((r) => r.roomId === cleanId);
    if (existing) {
      handleSelectRoom(existing);
      return true;
    }
    const fetched = await fetchVoiceRoomById(cleanId);
    if (fetched) {
      setRooms((prev) => (prev.some((r) => r.roomId === fetched.roomId) ? prev : [fetched, ...prev]));
      handleSelectRoom(fetched);
      return true;
    }
    return false;
  };

  // URL query parameter auto-direct for room invites and reference code
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const refCode = params.get('ref');
      if (refCode && /^[a-zA-Z0-9]{6}$/.test(refCode)) {
        localStorage.setItem('lio_play_pending_ref', refCode.toUpperCase());
      }
      const roomParam = params.get('room');
      if (roomParam && rooms.length > 0 && !activeRoom && user) {
        const found = rooms.find((r) => r.roomId === roomParam);
        if (found) {
          recordRecentRoom(found.roomId);
          setActiveRoom(found);
          setRoomMinimized(false);
        }
      }
    } catch {
      // ignore URL parsing
    }
  }, [rooms, activeRoom, user, recordRecentRoom]);

  const openMultiplayerHub = useCallback(
    (nextTab: MultiplayerHubTab = 'chat') => {
      if (!user) {
        setAuthOpen(true);
        return;
      }
      setMultiplayerHubTab(nextTab);
      setMultiplayerHubOpen(true);
    },
    [user],
  );

  useEffect(() => {
    let active = true;
    const fetchLobbyLive = () => {
      fetch('/api/lobby/live')
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (active && data && typeof data.onlineCount === 'number') {
            setLobbyOnlineCount(data.onlineCount);
          }
        })
        .catch(() => {});
    };
    fetchLobbyLive();
    const timer = window.setInterval(fetchLobbyLive, 15000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  // Global real-time listener for unread direct messages + automatic delivery ack
  useEffect(() => {
    if (!user?.uid) {
      setUnreadDmCount(0);
      return;
    }
    const unsub = subscribeToRecentConversations(user.uid, (list) => {
      const total = list.reduce((sum, item) => sum + item.unreadCount, 0);
      setUnreadDmCount(total);
    });
    return unsub;
  }, [user?.uid]);

  const handleOpenUserProfile = useCallback(
    (target: RoomMemberTarget) => {
      if (!user) {
        setAuthOpen(true);
        return;
      }
      if (target.uid === user.uid) {
        loadLeaderboard();
        setHomeProfileOpen(true);
        return;
      }
      setGlobalProfileTarget(target);
    },
    [user, loadLeaderboard],
  );

  const handleSendGift = async (params: {
    room: VoiceRoom;
    gift: GiftDefinition;
    quantity: number;
    recipientUid: string;
    recipientName: string;
  }): Promise<GiftEventOverlay | null> => {
    if (!user) return null;
    const senderFamilyBadge = social.family.joined
      ? {
          tag: social.family.tag,
          level: social.family.level,
          weeklyTag:
            social.family.weeklyTierTag ||
            getWeeklyActivenessTier(social.family.lastWeekActiveness ?? 0).tag,
        }
      : undefined;
    const res = await sendGiftInRoom({
      sender: user,
      room: params.room,
      gift: params.gift,
      quantity: params.quantity,
      recipientUid: params.recipientUid,
      recipientName: params.recipientName,
      senderFamilyBadge,
    });

    setUser((prev) =>
      prev
        ? {
            ...prev,
            coins: res.newCoins,
            charmPoints: res.newCharm,
            charmLevel: res.newLevel,
            giftsSentCount: res.newGiftsSent,
          }
        : null,
    );
    setRooms((prev) =>
      prev.map((r) =>
        r.roomId === params.room.roomId
          ? { ...r, charmTotal: r.charmTotal + res.giftRecord.charmAwarded }
          : r,
      ),
    );
    setGiftsSent((prev) => [res.giftRecord, ...prev]);
    setTransactions((prev) => [res.tx, ...prev]);
    loadLeaderboard();

    if (res.luck.triggered) {
      const pctText = res.luck.pct >= 200 ? 'DOUBLE (200%)' : `${res.luck.pct}% Luck`;
      const charmNote =
        res.giftRecord.recipientUid !== user.uid
          ? ` & +${res.giftRecord.charmAwarded.toLocaleString()} Charm`
          : '';
      showToast(
        `${res.giftRecord.recipientName} ko ${pctText} se +${res.luck.rewardCoins.toLocaleString()} Lio Coin${charmNote} mile!`,
      );
    }

    const coinsSpent = Number(res.giftRecord.coinCost || 0);
    const activeVipLevel = getEffectiveVipLevel(extras);
    const prevGrowthLvl = getVipLevel(extras.vipGrowth);
    const { growthEarned, nextRemainder } = calculateVipGrowthFromSpend(
      coinsSpent,
      extras.vipSpendRemainder || 0,
    );
    const nextVipGrowth = extras.vipGrowth + growthEarned;
    const nextGrowthLvl = getVipLevel(nextVipGrowth);
    const nextVipLevel =
      extras.vipActive && nextGrowthLvl > prevGrowthLvl
        ? Math.max(activeVipLevel, nextGrowthLvl)
        : activeVipLevel;
    if (coinsSpent > 0) {
      handleUpdateExtras((prev) => addVipGrowthToExtras(prev, growthEarned, nextRemainder));
      if (growthEarned > 0 && extras.vipActive && user) {
        if (nextVipLevel > activeVipLevel) {
          syncUserVipBadgeToProfile(user.uid, { vipLevel: nextVipLevel }).catch(() => {});
          showToast(`VIP Level Up! V${nextVipLevel} badge & entry unlocked!`);
        } else {
          showToast(`+${growthEarned} VIP Growth Pts (1,000 Lio Coin = +2 pts)`);
        }
      }
    }

    return {
      id: res.giftRecord.giftId,
      messageId: res.message.id,
      senderUid: user.uid,
      senderName: user.displayName,
      senderFamilyTag: senderFamilyBadge?.tag,
      senderFamilyLevel: senderFamilyBadge?.level,
      senderWeeklyTag: senderFamilyBadge?.weeklyTag,
      senderVipLevel: (nextVipLevel || activeVipLevel) || undefined,
      recipientName: res.giftRecord.recipientName,
      giftTypeId: params.gift.id,
      giftName: params.gift.name,
      quantity: res.giftRecord.quantity,
      charmAwarded: res.giftRecord.charmAwarded,
      coinCost: res.giftRecord.coinCost,
      receiverLuckPct: res.luck.pct,
      receiverRewardCoins: res.luck.rewardCoins,
      createdAt: Date.now(),
    };
  };

  const mapPackageGiftVisualId = (pkgId: string): string => {
    switch (pkgId) {
      case 'gift_loveya':
      case 'gift_heart':
        return 'heart';
      case 'gift_boba':
      case 'gift_burger':
        return 'chai';
      case 'gift_bottle':
        return 'sparkler';
      case 'gift_fountain':
        return 'diamond';
      case 'gift_star':
        return 'crown';
      case 'gift_fireworks':
        return 'palace';
      default:
        return 'rose';
    }
  };

  const handleSendPackageGift = async (params: {
    room: VoiceRoom;
    item: UserGiftPackageItem;
    quantity: number;
    recipientUid: string;
    recipientName: string;
  }): Promise<GiftEventOverlay | null> => {
    if (!user) return null;
    const res = await sendPackageGiftInRoom({
      sender: user,
      room: params.room,
      itemName: params.item.name,
      charmValue: params.item.charmValue,
      quantity: params.quantity,
      recipientUid: params.recipientUid,
      recipientName: params.recipientName,
    });

    handleUpdateExtras((prev) => ({
      ...prev,
      giftPackage: prev.giftPackage
        .map((g) =>
          g.id === params.item.id
            ? { ...g, count: Math.max(0, g.count - params.quantity) }
            : g,
        )
        .filter((g) => g.count > 0),
    }));

    setUser((prev) =>
      prev
        ? {
            ...prev,
            charmPoints: res.newCharm,
            charmLevel: res.newLevel,
            giftsSentCount: res.newGiftsSent,
          }
        : null,
    );
    setRooms((prev) =>
      prev.map((r) =>
        r.roomId === params.room.roomId
          ? { ...r, charmTotal: r.charmTotal + res.charmAwarded }
          : r,
      ),
    );
    setTransactions((prev) => [res.tx, ...prev]);
    loadLeaderboard();

    const senderFamilyBadge = social.family.joined
      ? {
          tag: social.family.tag,
          level: social.family.level,
          weeklyTag:
            social.family.weeklyTierTag ||
            getWeeklyActivenessTier(social.family.lastWeekActiveness ?? 0).tag,
        }
      : undefined;

    return {
      id: res.giftId,
      messageId: res.message.id,
      senderUid: user.uid,
      senderName: user.displayName,
      senderFamilyTag: senderFamilyBadge?.tag,
      senderFamilyLevel: senderFamilyBadge?.level,
      senderWeeklyTag: senderFamilyBadge?.weeklyTag,
      senderVipLevel: extras.vipActive ? getEffectiveVipLevel(extras) : undefined,
      recipientName: params.recipientName,
      giftTypeId: mapPackageGiftVisualId(params.item.id),
      giftName: `${params.item.name} (Package)`,
      quantity: params.quantity,
      charmAwarded: res.charmAwarded,
      createdAt: Date.now(),
    };
  };

  const handleQuickBoostGift = async (gift: GiftDefinition) => {
    if (!user) return;
    let targetRoom = activeRoom || rooms[0];
    if (!targetRoom) {
      const created = await createVoiceRoom(
        user,
        {
          title: `${user.displayName}'s Stage`,
          category: 'Night Lounge',
          description: 'Personal charm showcase stage.',
          coverKey: 'lounge',
        },
        { chargeCoins: false, isSuperAdmin },
      );
      targetRoom = created.room;
      setRooms((prev) => [targetRoom!, ...prev]);
    }
    const overlay = await handleSendGift({
      room: targetRoom,
      gift,
      quantity: 1,
      recipientUid: user.uid,
      recipientName: user.displayName,
    });
    if (overlay) {
      playGiftChime(gift.tier);
      showToast(`Sent ${gift.name} · +${gift.charmValue.toLocaleString()} Charm!`);
    }
  };

  const handleTopUp = async (pack: TopUpPack, method: string) => {
    if (!user) return;
    if (!topUpEnabled) {
      throw new Error('Top-Up abhi sabhi users ke liye band (OFF) hai.');
    }
    const res = await processDemoTopUp(user, pack, method);
    setUser((prev) =>
      prev
        ? {
            ...prev,
            coins: res.newCoins,
            totalTopUpCoins: res.newTotalTopUp,
          }
        : null,
    );
    setTransactions((prev) => [res.tx, ...prev]);
  };

  const handleClaimDaily = async () => {
    if (!user) return;
    const res = await claimDailyCheckIn(user);
    setUser((prev) =>
      prev
        ? {
            ...prev,
            coins: res.newCoins,
            charmPoints: res.newCharm,
            charmLevel: res.newLevel,
            lastDailyClaimAt: Date.now(),
          }
        : null,
    );
    setTransactions((prev) => [res.tx, ...prev]);
    loadLeaderboard();
    showToast('Daily Bonus claimed! +120 Lio Coin & +30 Charm.');
  };

  const handleUpdateProfile = async (displayName: string, bio: string) => {
    if (!user) return;
    await updateUserProfileInfo(user.uid, displayName, bio);
    setUser((prev) => (prev ? { ...prev, displayName } : null));
    await loadLeaderboard();
    showToast('Profile updated.');
  };

  const handleUpdateProfilePhoto = async (url: string) => {
    if (!user) return;
    if (url.length > 58000) {
      showToast('Photo bahut badi hai, chhoti image choose karein.');
      return;
    }
    const prevPhoto = user.photoURL;
    const prevCustomAvatar = extras.customAvatarUrl;
    const currentBio = leaderboard.find((p) => p.uid === user.uid)?.bio || '';

    // Optimistic local update (empty string '' means explicitly removed, never revert to Gmail)
    handleUpdateExtras((prev) => ({ ...prev, customAvatarUrl: url }));
    setUser((prev) => (prev ? { ...prev, photoURL: url } : null));

    try {
      await updateUserProfileInfo(user.uid, user.displayName, currentBio, url);
      await loadLeaderboard();
      showToast(url === '' ? 'Profile photo removed permanently.' : 'Profile photo saved!');
    } catch {
      handleUpdateExtras((prev) => ({ ...prev, customAvatarUrl: prevCustomAvatar }));
      setUser((prev) => (prev ? { ...prev, photoURL: prevPhoto } : null));
      showToast('Photo save nahi ho paya. Kripya dobara try karein.');
    }
  };

  const handleUpdateProfileBackground = (url: string | null) => {
    handleUpdateExtras((prev) => ({ ...prev, profileBgUrl: url }));
    showToast(url ? 'Profile background photo updated!' : 'Profile background reset.');
  };

  const handleUpdateSocial = useCallback(
    (updater: (prev: SocialStoreData) => SocialStoreData) => {
      lastLocalFamilyMutationRef.current = Date.now();
      setSocial((prev) => {
        const next = updater(prev);
        if (user) saveSocialStore(user.uid, next);
        return next;
      });
    },
    [user],
  );

  const handleUpdateExtras = useCallback(
    (updater: (prev: UserExtras) => UserExtras) => {
      lastLocalExtrasMutationRef.current = Date.now();
      setExtras((prev) => {
        const next = updater(prev);
        if (user) saveUserExtras(user.uid, next);
        return next;
      });
    },
    [user],
  );

  const handleBuyShopItem = async (item: ShopItem) => {
    if (!user) return;
    const bonusCharm = item.id === 'item_charm_20' ? 100 : item.id === 'item_charm_15' ? 50 : 0;
    const res = await purchaseShopItemWithLioCoin(user, item.name, item.price, bonusCharm);
    setUser((prev) =>
      prev
        ? { ...prev, coins: res.newCoins, charmPoints: res.newCharm, charmLevel: res.newLevel }
        : null,
    );
    setTransactions((prev) => [res.tx, ...prev]);
    const { growthEarned: shopGrowthEarned, nextRemainder: shopNextRem } =
      calculateVipGrowthFromSpend(item.price, extras.vipSpendRemainder || 0);
    const cardBonus = item.id === 'item_growth' ? 200 : 0;
    const totalGrowthAdd = shopGrowthEarned + cardBonus;
    const prevVipLvl = getEffectiveVipLevel(extras);
    const prevGrowthLvl = getVipLevel(extras.vipGrowth);
    const nextGrowthLvl = getVipLevel(extras.vipGrowth + totalGrowthAdd);
    const nextVipLvl =
      extras.vipActive && nextGrowthLvl > prevGrowthLvl
        ? Math.max(prevVipLvl, nextGrowthLvl)
        : prevVipLvl;

    handleUpdateExtras((prev) => {
      const updated = addVipGrowthToExtras(prev, totalGrowthAdd, shopNextRem);
      return {
        ...updated,
        ownedItemIds: prev.ownedItemIds.includes(item.id)
          ? prev.ownedItemIds
          : [...prev.ownedItemIds, item.id],
        equippedFrameId: item.category === 'decorations' ? item.id : prev.equippedFrameId,
        equippedRingId: item.category === 'relationship' ? item.id : prev.equippedRingId,
        equippedEffectId: item.category === 'voiceroom' ? item.id : prev.equippedEffectId,
      };
    });
    if (extras.vipActive && nextVipLvl > prevVipLvl && user) {
      syncUserVipBadgeToProfile(user.uid, { vipLevel: nextVipLvl }).catch(() => {});
    }
    if (totalGrowthAdd > 0) {
      loadLeaderboard();
    }
    showToast(
      totalGrowthAdd > 0
        ? `${item.name} unlocked! +${totalGrowthAdd} VIP Growth Pts${nextVipLvl > prevVipLvl ? ` · VIP${nextVipLvl}!` : ''}`
        : `${item.name} unlocked!`,
    );
  };

  const handleSpendCoins = async (title: string, price: number, bonusCharm = 0) => {
    if (!user) return;
    const res = await purchaseShopItemWithLioCoin(user, title, price, bonusCharm);
    setUser((prev) =>
      prev
        ? { ...prev, coins: res.newCoins, charmPoints: res.newCharm, charmLevel: res.newLevel }
        : null,
    );
    setTransactions((prev) => [res.tx, ...prev]);
    const { growthEarned, nextRemainder } = calculateVipGrowthFromSpend(
      price,
      extras.vipSpendRemainder || 0,
    );
    if (price > 0) {
      handleUpdateExtras((prev) => addVipGrowthToExtras(prev, growthEarned, nextRemainder));
    }
    loadLeaderboard();
  };

  const handleAwardUserCoins = async (title: string, coinDelta: number, charmDelta = 0) => {
    if (!user) return;
    const res = await recordGameOutcome({
      user,
      title,
      coinDelta,
      charmDelta,
      type: 'game_win',
    });
    setUser((prev) =>
      prev
        ? { ...prev, coins: res.newCoins, charmPoints: res.newCharm, charmLevel: res.newLevel }
        : null,
    );
    setTransactions((prev) => [res.tx, ...prev]);
    loadLeaderboard();
  };

  const handleEquipShopItem = (item: ShopItem) => {
    handleUpdateExtras((prev) => {
      if (item.category === 'decorations') {
        return { ...prev, equippedFrameId: prev.equippedFrameId === item.id ? null : item.id };
      }
      if (item.category === 'relationship') {
        return { ...prev, equippedRingId: prev.equippedRingId === item.id ? null : item.id };
      }
      if (item.category === 'voiceroom') {
        return { ...prev, equippedEffectId: prev.equippedEffectId === item.id ? null : item.id };
      }
      return prev;
    });
    showToast(`${item.name} updated.`);
  };

  const handleEquipGachaItem = (item: UserInventoryItem) => {
    handleUpdateExtras((prev) => {
      switch (item.category) {
        case 'frame':
          return { ...prev, equippedFrameId: prev.equippedFrameId === item.id ? null : item.id };
        case 'ring':
          return { ...prev, equippedRingId: prev.equippedRingId === item.id ? null : item.id };
        case 'entry':
          return { ...prev, equippedEffectId: prev.equippedEffectId === item.id ? null : item.id };
        case 'chat_bubble':
          return {
            ...prev,
            equippedChatBubbleId: prev.equippedChatBubbleId === item.id ? null : item.id,
          };
        case 'room_bubble':
          return {
            ...prev,
            equippedRoomBubbleId: prev.equippedRoomBubbleId === item.id ? null : item.id,
          };
        case 'moments_card':
          return {
            ...prev,
            equippedMomentsCardId: prev.equippedMomentsCardId === item.id ? null : item.id,
          };
        case 'title':
          return { ...prev, equippedTitleId: prev.equippedTitleId === item.id ? null : item.id };
        default:
          return prev;
      }
    });
    showToast(`${item.name} updated.`);
  };

  const handleActivateVip = (plan: VipPlan) => {
    if (!topUpEnabled) {
      showToast('VIP purchase abhi sabhi users ke liye band (OFF) hai.');
      return;
    }
    const baseTime =
      extras.vipActive && extras.vipExpiresAt
        ? Math.max(Date.now(), extras.vipExpiresAt)
        : Date.now();
    const nextExpiresAt = baseTime + plan.durationDays * 24 * 60 * 60 * 1000;
    const withGrowth = addVipGrowthToExtras(
      { ...extras, vipActive: true },
      plan.growthBonus,
    );
    const nextVipLevel = Math.max(1, getEffectiveVipLevel({ ...withGrowth, vipActive: true }));
    handleUpdateExtras((prev) => {
      const updatedGrowth = addVipGrowthToExtras({ ...prev, vipActive: true }, plan.growthBonus);
      return {
        ...updatedGrowth,
        vipActive: true,
        vipLevel: Math.max(1, getEffectiveVipLevel({ ...updatedGrowth, vipActive: true })),
        vipExpiresAt: nextExpiresAt,
      };
    });
    if (user) {
      syncUserVipBadgeToProfile(user.uid, {
        vipActive: true,
        vipLevel: nextVipLevel,
        vipExpiresAt: nextExpiresAt,
        vipGrowth: withGrowth.vipGrowth,
        vipGrowthDateKey: withGrowth.vipGrowthDateKey,
        dailyVipGrowth: withGrowth.dailyVipGrowth,
        yesterdayVipGrowth: withGrowth.yesterdayVipGrowth,
      }).catch(() => {});
      loadLeaderboard();
    }
  };

  const bottomNavItems: Array<{
    id: AppTab;
    label: string;
    renderIcon: (active: boolean) => ReactNode;
  }> = [
    { id: 'home', label: 'Home', renderIcon: (a) => <NavHomeIcon active={a} className="w-6 h-6" /> },
    { id: 'rooms', label: 'Voice Room', renderIcon: (a) => <NavVoiceRoomIcon active={a} className="w-6 h-6" /> },
    { id: 'chats', label: 'Chats', renderIcon: (a) => <NavChatsIcon active={a} className="w-6 h-6" /> },
    { id: 'other', label: 'Other', renderIcon: (a) => <NavDiscoverIcon active={a} className="w-6 h-6" /> },
    { id: 'me', label: 'Me', renderIcon: (a) => <NavMeIcon active={a} className="w-6 h-6" /> },
  ];

  const isNavActive = (id: AppTab) => {
    if (activeRoom && !roomMinimized) return id === 'rooms';
    if (['charm', 'wallet', 'shop', 'vip', 'inventory', 'visitors', 'settings'].includes(tab)) {
      return id === 'me';
    }
    if (tab === 'family') {
      const originNav: AppTab =
        familyInitialView === 'chat'
          ? 'chats'
          : familyBackTab === 'tasks'
            ? 'home'
            : familyBackTab;
      return id === originNav;
    }
    if (['other', 'wedding', 'team', 'partner'].includes(tab)) {
      return id === 'other';
    }
    if (['rankings', 'tasks'].includes(tab)) {
      return id === 'home';
    }
    return tab === id;
  };

  if (!authReady || enteringApp) {
    return (
      <div className="min-h-[100dvh] bg-gradient-to-b from-[#2A1B1E] via-[#1B1218] to-[#110C12] flex flex-col items-center justify-center gap-4 text-[#F7F5F0]">
        <img
          src={LION_LOGO}
          alt="Lio Play"
          referrerPolicy="no-referrer"
          className="w-20 h-20 rounded-full object-cover ring-2 ring-[#F5B731]/70 animate-pulse"
        />
        <p className="font-display text-2xl font-bold text-[#FFE6A3]">Lio Play</p>
        {enteringApp && (
          <p className="text-xs text-[#C9C3D1]">Opening your lounge...</p>
        )}
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <LoginWelcomeScreen onSuccess={(msg) => showToast(msg)} />
        {toast && (
          <div
            role="status"
            className="fixed top-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-[#2B1F23]/95 border border-[#F5B731]/45 text-xs font-medium text-[#F7F5F0] shadow-xl max-w-[90vw] text-center"
          >
            {toast}
          </div>
        )}
      </>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#2A1B1E] via-[#1B1218] to-[#110C12] text-[#F7F5F0] flex flex-col">
      {/* Top Resource Header Bar (Single Currency: Lio Coin) - Shown ONLY on Home page */}
      {tab === 'home' && (!activeRoom || roomMinimized) && (
        <header className="sticky top-0 z-40 h-16 bg-[#2F1F1A]/95 backdrop-blur-md border-b border-[#D4A14E]/35 shadow-lg">
          <div className="max-w-7xl mx-auto h-full px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-4">
          {/* Left: Avatar + Level Shield */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              onClick={() => {
                if (user) {
                  loadLeaderboard();
                  setHomeProfileOpen(true);
                } else {
                  handleSignIn();
                }
              }}
              aria-label={user ? 'Open profile' : 'Sign in'}
              className="flex items-center gap-2 cursor-pointer"
            >
              <div
                className={`w-10 h-10 rounded-full overflow-hidden ${getFrameRingClass(extras.equippedFrameId)} bg-[#1B1218] flex items-center justify-center shrink-0`}
              >
                {extras.customAvatarUrl || user?.photoURL ? (
                  <img
                    src={extras.customAvatarUrl || user?.photoURL}
                    alt={user.displayName}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <img
                    src={LION_LOGO}
                    alt="Lio Play"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                )}
              </div>
              <span className="hidden lg:inline font-display text-lg font-bold text-[#F7F5F0] whitespace-nowrap">
                Lio Play
              </span>
            </button>
          </div>

          {/* Desktop Quick Nav (Hidden on mobile so resource bar stays uncluttered) */}
          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium">
            {bottomNavItems.map((item) => {
              const active = isNavActive(item.id);
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setTab(item.id);
                    if (item.id === 'rooms') {
                      loadRooms();
                      refreshLiveCounts();
                    }
                    if (item.id === 'me') loadLeaderboard();
                  }}
                  className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer flex items-center gap-1.5 ${
                    active
                      ? 'text-[#F5B731] border-[#F5B731]'
                      : 'text-[#C9C3D1] border-transparent hover:text-[#F7F5F0]'
                  }`}
                >
                  <span>{item.label}</span>
                  {item.id === 'chats' && unreadDmCount > 0 && (
                    <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#EF4444] text-white text-[10px] font-extrabold inline-flex items-center justify-center tabular-nums">
                      {unreadDmCount > 99 ? '99+' : unreadDmCount}
                    </span>
                  )}
                </button>
              );
            })}
            {isAdmin && (
              <button
                onClick={() => {
                  setTab('admin');
                }}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 flex items-center gap-1 transition-colors cursor-pointer ${
                  false
                    ? 'text-[#F5B731] border-[#F5B731]'
                    : 'text-[#FFE6A3] border-transparent hover:text-[#F5B731]'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Admin
              </button>
            )}
          </nav>

          {/* Center/Right: Single Lio Coin Balance + Events */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              onClick={() => {
                if (user) {
                  setTab('wallet');
                } else {
                  handleSignIn();
                }
              }}
              aria-label="Lio Coin wallet"
              className="h-9 pl-1.5 pr-1 rounded-full bg-[#1B120F]/90 hover:bg-[#261812] border border-[#F5B731]/45 flex items-center gap-2 tabular-nums transition-colors cursor-pointer"
            >
              <LioCoinIcon size="md" />
              <span className="text-xs font-bold text-[#FFE6A3] whitespace-nowrap">
                {user ? formatCompact(user.coins) : '500'}
              </span>
              <span className="hidden sm:inline text-[11px] font-medium text-[#E5B869] whitespace-nowrap">
                Lio Coin
              </span>
              <span className="w-6 h-6 rounded-full bg-[#22C55E] flex items-center justify-center text-[#052E16] shrink-0">
                <Plus className="w-3.5 h-3.5" strokeWidth={3} />
              </span>
            </button>
          </div>
        </div>
      </header>
      )}

      {/* Persistent Live Voice Room (Full-Screen OR Minimized Floating Bar) */}
      {activeRoom && user && !(user?.banned && !isAdmin) && (
        <VoiceRoomView
          room={rooms.find((r) => r.roomId === activeRoom.roomId) || activeRoom}
          user={user}
          customAvatarUrl={extras.customAvatarUrl}
          giftPackage={extras.giftPackage}
          leaderboard={leaderboard}
          remoteFamilies={remoteFamilies}
          social={social}
          equippedFrameId={extras.equippedFrameId}
          equippedRoomBubbleId={extras.equippedRoomBubbleId || extras.equippedChatBubbleId}
          appOwnerUids={appOwnerUids}
          liveRoomUsers={liveRoomUsers}
          rooms={rooms}
          vipActive={Boolean(extras.vipActive)}
          vipLevel={getEffectiveVipLevel(extras)}
          onAwardCoins={handleAwardUserCoins}
          minimized={roomMinimized}
          onMinimize={() => setRoomMinimized(true)}
          onExpand={() => setRoomMinimized(false)}
          onBack={() => {
            setActiveRoom(null);
            setRoomMinimized(false);
            loadRooms();
            refreshLiveCounts();
          }}
          onSelectRoom={handleSelectRoom}
          onSendGift={handleSendGift}
          onSendPackageGift={handleSendPackageGift}
          onOpenTopUp={() => {
            setRoomMinimized(true);
            setTab('wallet');
          }}
          onOpenVip={() => {
            setRoomMinimized(true);
            setTab('vip');
          }}
          onOpenOwnMainProfile={() => {
            loadLeaderboard();
            setHomeProfileOpen(true);
          }}
          onOpenDirectChat={(target) => setActiveDirectChatFriend(target)}
          onToast={(msg) => showToast(msg)}
        />
      )}

      {/* Live Owner Announcement Banner */}
      {liveBanner && (!activeRoom || roomMinimized) && (
        <div className="bg-gradient-to-r from-[#2D2114] via-[#3A2814] to-[#2D2114] border-b border-[#F5B731]/35 px-3 sm:px-6 py-2 flex items-center justify-between gap-3 text-xs text-[#FFE6A3]">
          <span className="font-semibold truncate">{liveBanner}</span>
          <button
            type="button"
            onClick={() => setLiveBanner(null)}
            aria-label="Dismiss announcement"
            className="w-6 h-6 rounded-full hover:bg-white/10 flex items-center justify-center text-[#E5B869] shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Content Area (Visible when no room or when room is minimized) */}
      {(!activeRoom || roomMinimized) && (
      <main
        className={
          tab === 'rankings'
            ? 'flex-1 w-full p-0 m-0'
            : 'flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 pt-4 sm:pt-6'
        }
      >
        {user?.banned && !isAdmin ? (
          <div className="max-w-md mx-auto my-20 rounded-3xl bg-[#24191F] border border-[#F45B69]/40 p-8 text-center space-y-4">
            <h1 className="font-display text-2xl font-bold text-[#F7F5F0]">
              Account Suspended
            </h1>
            <p className="text-sm text-[#C9C3D1] leading-relaxed">
              Your Lio Play account has been suspended by an administrator. Contact support if you believe this is a mistake.
            </p>
            <button
              onClick={handleSignOut}
              className="min-h-[44px] px-6 rounded-xl bg-[#F45B69] text-[#0C0B0F] text-sm font-bold cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        ) : tab === 'home' ? (
          <HomeLobby
            user={user}
            rooms={rooms}
            leaderboard={leaderboard}
            liveRoomUsers={liveRoomUsers}
            onSignIn={handleSignIn}
            onOpenRooms={() => {
              setTab('rooms');
              loadRooms();
              refreshLiveCounts();
            }}
            onSelectRoom={handleSelectRoom}
            onOpenCreateRoom={openCreateRoomOrExisting}
            myRoom={myOwnedRoom}
            onOpenCharm={() => {
              setTab('charm');
              loadLeaderboard();
            }}
            onOpenWallet={() => (user ? setTab('wallet') : handleSignIn())}
            onOpenRankings={() => {
              setRankingInitialCategory('popularity');
              setRankingBackTab('home');
              setTab('rankings');
              loadLeaderboard();
            }}
            onOpenTasks={() => setTab('tasks')}
            onOpenVip={() => setTab('vip')}
            onClaimDaily={handleClaimDaily}
            onOpenUserProfile={handleOpenUserProfile}
            onOpenMultiplayerHub={openMultiplayerHub}
            lobbyOnlineCount={lobbyOnlineCount}
          />
        ) : tab === 'rooms' ? (
          <RoomsLobby
            rooms={rooms}
            recentRoomIds={recentRoomIds}
            liveCounts={liveCounts}
            leaderboard={leaderboard}
            loading={roomsLoading}
            user={user}
            isSuperAdmin={isSuperAdmin}
            onSelectRoom={handleSelectRoom}
            onJoinById={handleJoinById}
            onClearRecent={clearRecentRooms}
            onOpenCreate={openCreateRoomOrExisting}
            onSeedStarters={handleSeedStarters}
            onSignIn={handleSignIn}
            onRefreshLiveCounts={refreshLiveCounts}
            onReloadRooms={async () => {
              await Promise.all([loadRooms(), refreshLiveCounts()]);
            }}
          />
        ) : tab === 'chats' ? (
          <ChatsView
            user={user}
            rooms={rooms}
            giftsSent={giftsSent}
            leaderboard={leaderboard}
            liveRoomUsers={liveRoomUsers}
            social={social}
            onSignIn={handleSignIn}
            onSelectRoom={handleSelectRoom}
            onOpenRooms={() => setTab('rooms')}
            onOpenCreateRoom={openCreateRoomOrExisting}
            onOpenFamily={() => {
              setFamilyBackTab('chats');
              setFamilyInitialView('hub');
              setTab('family');
            }}
            onOpenFamilyChat={() => {
              setFamilyBackTab('chats');
              setFamilyInitialView('chat');
              setTab('family');
            }}
            onOpenTeam={() => setTab('team')}
            onOpenPartner={() => setTab('partner')}
            onOpenUserProfile={handleOpenUserProfile}
            onOpenDirectChat={(target) => setActiveDirectChatFriend(target)}
            onOpenMultiplayerHub={openMultiplayerHub}
            onToast={(msg) => showToast(msg)}
            onClaimWelcomeRedPacket={async () => {
              if (!user) return { success: false, newCoins: 0 };
              const res = await claimWelcomeRedPacket50k(user.uid, user.coins);
              if (res.success) {
                setUser((prev) => (prev ? { ...prev, coins: res.newCoins } : null));
                if (res.tx) {
                  setTransactions((prev) => [res.tx!, ...prev]);
                }
                const threeDaysMs = 3 * 24 * 60 * 60 * 1000;
                const grantedLevel = Math.max(
                  1,
                  getEffectiveVipLevel({ ...extras, vipActive: true }),
                );
                const nextExpiresAt =
                  Math.max(
                    Date.now(),
                    extras.vipActive && extras.vipExpiresAt ? extras.vipExpiresAt : Date.now(),
                  ) + threeDaysMs;
                handleUpdateExtras((prev) => ({
                  ...prev,
                  vipActive: true,
                  vipLevel: grantedLevel,
                  vipExpiresAt: nextExpiresAt,
                }));
                syncUserVipBadgeToProfile(user.uid, {
                  vipActive: true,
                  vipLevel: grantedLevel,
                  vipExpiresAt: nextExpiresAt,
                }).catch(() => {});
              }
              return res;
            }}
          />
        ) : tab === 'other' ? (
          <OtherView
            user={user}
            leaderboard={leaderboard}
            remoteFamilies={remoteFamilies}
            rooms={rooms}
            liveRoomUsers={liveRoomUsers}
            appOwnerUids={appOwnerUids}
            giftsSent={giftsSent}
            giftsReceived={giftsReceived}
            social={social}
            extras={extras}
            onSignIn={handleSignIn}
            onUpdateSocial={handleUpdateSocial}
            onUpdateExtras={handleUpdateExtras}
            onUpdateProfile={handleUpdateProfile}
            onUpdatePhoto={handleUpdateProfilePhoto}
            onUpdateBackground={handleUpdateProfileBackground}
            onSpendCoins={handleSpendCoins}
            onSendFamilyCoinGift={async (params) => {
              if (!user) return { receiverRewardCoins: 0, receiverLuckPct: 0 };
              const res = await sendFamilyCoinGift({
                sender: user,
                ...params,
              });
              setUser((prev) =>
                prev
                  ? {
                      ...prev,
                      coins: res.newCoins,
                      charmPoints: res.newCharm,
                      charmLevel: res.newLevel,
                      giftsSentCount: res.newGiftsSent,
                    }
                  : null,
              );
              setGiftsSent((prev) => [res.giftRecord, ...prev]);
              setTransactions((prev) => [res.tx, ...prev]);

              const coinsSpent = Number(params.coinCost || 0);
              const prevVipLvl = getEffectiveVipLevel(extras);
              const prevGrowthLvl = getVipLevel(extras.vipGrowth);
              const { growthEarned, nextRemainder } = calculateVipGrowthFromSpend(
                coinsSpent,
                extras.vipSpendRemainder || 0,
              );
              const nextGrowthLvl = getVipLevel(extras.vipGrowth + growthEarned);
              const nextVipLvl =
                extras.vipActive && nextGrowthLvl > prevGrowthLvl
                  ? Math.max(prevVipLvl, nextGrowthLvl)
                  : prevVipLvl;
              if (coinsSpent > 0) {
                handleUpdateExtras((prev) => addVipGrowthToExtras(prev, growthEarned, nextRemainder));
                if (growthEarned > 0 && extras.vipActive && nextVipLvl > prevVipLvl) {
                  syncUserVipBadgeToProfile(user.uid, { vipLevel: nextVipLvl }).catch(() => {});
                  showToast(`VIP Level Up! V${nextVipLvl} badge & entry unlocked!`);
                }
              }

              loadLeaderboard();
              return {
                receiverRewardCoins: res.luck.rewardCoins,
                receiverLuckPct: res.luck.pct,
              };
            }}
            onAwardCoins={handleAwardUserCoins}
            onStealRemoteFamily={(targetFamilyId, hasBarrier, stolenAmt) =>
              stealFromFamilyInFirestore(targetFamilyId, hasBarrier, stolenAmt)
            }
            onJoinFamily={async (fam) => {
              if (!user) return;
              const synced = await joinFamilyInFirestore(user, fam);
              lastLocalFamilyMutationRef.current = Date.now();
              handleUpdateSocial((prev) => ({
                ...prev,
                family: {
                  ...prev.family,
                  joined: true,
                  familyId: synced.familyId,
                  name: synced.name,
                  tag: synced.tag,
                  level: synced.level,
                  crestColorFrom: synced.crestColorFrom,
                  crestColorTo: synced.crestColorTo,
                  iconUrl: synced.iconUrl,
                  role: 'Member',
                  announcement: synced.motto || prev.family.announcement,
                  activeness: synced.activeness,
                  weeklyActiveness: synced.weeklyActiveness,
                  lastWeekActiveness: synced.lastWeekActiveness ?? 0,
                  weeklyTierTag: synced.weeklyTierTag || 'RISING',
                  weekKey: getCurrentWeekKey(),
                  growthPoints: synced.growthPoints,
                  treasuryCoins: synced.treasuryCoins,
                  familyCoins: synced.familyCoins,
                  barrier: synced.barrier,
                },
              }));
              loadLeaderboard();
            }}
            onLeaveFamily={async () => {
              if (!user) return;
              const oldId = social.family.familyId || '';
              await leaveFamilyInFirestore(user.uid, oldId);
              lastLocalFamilyMutationRef.current = Date.now();
              handleUpdateSocial((prev) => ({
                ...prev,
                family: {
                  ...createDefaultSocialStore().family,
                  joined: false,
                },
              }));
              loadLeaderboard();
            }}
            onContributeActivity={async (deltas) => {
              const famId = social.family.familyId;
              if (!famId) return;
              await contributeFamilyActivityInFirestore(famId, {
                activeness: deltas.activenessDelta,
                weeklyActiveness: deltas.weeklyDelta,
                growthPoints: deltas.growthDelta,
                treasuryCoins: deltas.treasuryDelta,
              });
            }}
            onOpenWallet={() => setTab('wallet')}
            onOpenRooms={() => {
              setTab('rooms');
              loadRooms();
            }}
            onSelectRoom={handleSelectRoom}
            onOpenFamilyRanking={() => {
              setRankingInitialCategory('family');
              setRankingBackTab('other');
              setTab('rankings');
              loadLeaderboard();
            }}
            onOpenUserProfile={handleOpenUserProfile}
            onOpenDirectChat={(target) => setActiveDirectChatFriend(target)}
            onToast={(msg) => showToast(msg)}
          />
        ) : tab === 'me' ? (
          <MeProfileView
            user={user}
            bio={leaderboard.find((p) => p.uid === user?.uid)?.bio || ''}
            extras={extras}
            social={social}
            giftsSent={giftsSent}
            giftsReceived={giftsReceived}
            leaderboard={leaderboard}
            rooms={rooms}
            isAdmin={isAdmin}
            isSuperAdmin={isSuperAdmin}
            isOwner={Boolean(isSuperAdmin || (user && appOwnerUids.has(user.uid)))}
            liveRoom={getUserLiveRoom(user?.uid)}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
            onOpenWallet={() => setTab('wallet')}
            onOpenCharm={() => {
              setTab('charm');
              loadLeaderboard();
            }}
            onOpenChats={() => setTab('chats')}
            onOpenFamily={() => {
              setFamilyBackTab('me');
              setFamilyInitialView('hub');
              setTab('family');
            }}
            onSelectRoom={handleSelectRoom}
            onOpenAdmin={() => setTab('admin')}
            onOpenVip={() => setTab('vip')}
            onOpenShop={() => {
              setShopInitialCategory('relationship');
              setTab('shop');
            }}
            onOpenInventory={() => setTab('inventory')}
            onOpenVisitors={() => {
              loadLeaderboard();
              setTab('visitors');
            }}
            onOpenSettings={() => setTab('settings')}
            onToggleLanguage={() => {
              handleUpdateExtras((prev) => ({
                ...prev,
                language: prev.language === 'English' ? 'Hinglish' : 'English',
              }));
              showToast(`Language switched to ${extras.language === 'English' ? 'Hinglish' : 'English'}.`);
            }}
            onUpdateProfile={handleUpdateProfile}
            onUpdatePhoto={handleUpdateProfilePhoto}
            onUpdateBackground={handleUpdateProfileBackground}
            onUpdateSocial={handleUpdateSocial}
            onCopyToast={(msg) => showToast(msg)}
          />
        ) : tab === 'shop' ? (
          <ShopView
            user={user}
            extras={extras}
            initialCategory={shopInitialCategory}
            onBack={() => setTab('me')}
            onSignIn={handleSignIn}
            onOpenWallet={() => setTab('wallet')}
            onBuyItem={handleBuyShopItem}
            onEquipItem={handleEquipShopItem}
          />
        ) : tab === 'vip' ? (
          <VipMembershipView
            user={user}
            extras={extras}
            topUpEnabled={topUpEnabled}
            onBack={() => setTab('me')}
            onSignIn={handleSignIn}
            onActivateVip={handleActivateVip}
            onShareToast={(msg) => showToast(msg)}
          />
        ) : tab === 'inventory' ? (
          <InventoryView
            extras={extras}
            onBack={() => setTab('me')}
            onOpenShop={() => {
              setShopInitialCategory('decorations');
              setTab('shop');
            }}
            onEquipItem={handleEquipShopItem}
            onEquipGachaItem={handleEquipGachaItem}
            onOpenRooms={() => setTab('rooms')}
          />
        ) : tab === 'visitors' ? (
          <VisitorsView
            user={user}
            extras={extras}
            leaderboard={leaderboard}
            onBack={() => setTab('me')}
            onOpenShopItems={() => {
              setShopInitialCategory('items');
              setTab('shop');
            }}
            onOpenUserProfile={handleOpenUserProfile}
          />
        ) : tab === 'family' ? (
          <FamilyView
            user={user}
            leaderboard={leaderboard}
            remoteFamilies={remoteFamilies}
            social={social}
            extras={extras}
            rooms={rooms}
            liveRoomUsers={liveRoomUsers}
            appOwnerUids={appOwnerUids}
            giftsSent={giftsSent}
            giftsReceived={giftsReceived}
            initialView={familyInitialView}
            onBack={() => setTab(familyInitialView === 'chat' ? 'chats' : familyBackTab)}
            onSignIn={handleSignIn}
            onUpdateSocial={handleUpdateSocial}
            onUpdateExtras={handleUpdateExtras}
            onUpdateProfile={handleUpdateProfile}
            onUpdatePhoto={handleUpdateProfilePhoto}
            onUpdateBackground={handleUpdateProfileBackground}
            onSelectRoom={handleSelectRoom}
            onSpendCoins={handleSpendCoins}
            onSendFamilyCoinGift={async (params) => {
              if (!user) return { receiverRewardCoins: 0, receiverLuckPct: 0 };
              const res = await sendFamilyCoinGift({
                sender: user,
                ...params,
              });
              setUser((prev) =>
                prev
                  ? {
                      ...prev,
                      coins: res.newCoins,
                      charmPoints: res.newCharm,
                      charmLevel: res.newLevel,
                      giftsSentCount: res.newGiftsSent,
                    }
                  : null,
              );
              setGiftsSent((prev) => [res.giftRecord, ...prev]);
              setTransactions((prev) => [res.tx, ...prev]);

              const coinsSpent = Number(params.coinCost || 0);
              const prevVipLvl = getEffectiveVipLevel(extras);
              const prevGrowthLvl = getVipLevel(extras.vipGrowth);
              const { growthEarned, nextRemainder } = calculateVipGrowthFromSpend(
                coinsSpent,
                extras.vipSpendRemainder || 0,
              );
              const nextGrowthLvl = getVipLevel(extras.vipGrowth + growthEarned);
              const nextVipLvl =
                extras.vipActive && nextGrowthLvl > prevGrowthLvl
                  ? Math.max(prevVipLvl, nextGrowthLvl)
                  : prevVipLvl;
              if (coinsSpent > 0) {
                handleUpdateExtras((prev) => addVipGrowthToExtras(prev, growthEarned, nextRemainder));
                if (growthEarned > 0 && extras.vipActive && nextVipLvl > prevVipLvl) {
                  syncUserVipBadgeToProfile(user.uid, { vipLevel: nextVipLvl }).catch(() => {});
                  showToast(`VIP Level Up! V${nextVipLvl} badge & entry unlocked!`);
                }
              }

              loadLeaderboard();
              return {
                receiverRewardCoins: res.luck.rewardCoins,
                receiverLuckPct: res.luck.pct,
              };
            }}
            onAwardCoins={handleAwardUserCoins}
            onStealRemoteFamily={(targetFamilyId, hasBarrier, stolenAmt) =>
              stealFromFamilyInFirestore(targetFamilyId, hasBarrier, stolenAmt)
            }
            onJoinFamily={async (fam) => {
              if (!user) return;
              const synced = await joinFamilyInFirestore(user, fam);
              lastLocalFamilyMutationRef.current = Date.now();
              handleUpdateSocial((prev) => ({
                ...prev,
                family: {
                  ...prev.family,
                  joined: true,
                  familyId: synced.familyId,
                  name: synced.name,
                  tag: synced.tag,
                  level: synced.level,
                  crestColorFrom: synced.crestColorFrom,
                  crestColorTo: synced.crestColorTo,
                  iconUrl: synced.iconUrl,
                  role: 'Member',
                  announcement: synced.motto || prev.family.announcement,
                  activeness: synced.activeness,
                  weeklyActiveness: synced.weeklyActiveness,
                  lastWeekActiveness: synced.lastWeekActiveness ?? 0,
                  weeklyTierTag: synced.weeklyTierTag || 'RISING',
                  weekKey: getCurrentWeekKey(),
                  growthPoints: synced.growthPoints,
                  treasuryCoins: synced.treasuryCoins,
                  familyCoins: synced.familyCoins,
                  barrier: synced.barrier,
                },
              }));
              loadLeaderboard();
            }}
            onLeaveFamily={async () => {
              if (!user) return;
              const oldId = social.family.familyId || '';
              await leaveFamilyInFirestore(user.uid, oldId);
              lastLocalFamilyMutationRef.current = Date.now();
              handleUpdateSocial((prev) => ({
                ...prev,
                family: {
                  ...createDefaultSocialStore().family,
                  joined: false,
                },
              }));
              loadLeaderboard();
            }}
            onContributeActivity={async (deltas) => {
              const famId = social.family.familyId;
              if (!famId) return;
              await contributeFamilyActivityInFirestore(famId, {
                activeness: deltas.activenessDelta,
                weeklyActiveness: deltas.weeklyDelta,
                growthPoints: deltas.growthDelta,
                treasuryCoins: deltas.treasuryDelta,
              });
            }}
            onOpenWallet={() => setTab('wallet')}
            onOpenRooms={() => setTab('rooms')}
            onOpenFamilyRanking={() => {
              setFamilyInitialView('hub');
              setRankingInitialCategory('family');
              setRankingBackTab('family');
              setTab('rankings');
              loadLeaderboard();
            }}
            onOpenDirectChat={(target) => setActiveDirectChatFriend(target)}
            onToast={(msg) => showToast(msg)}
          />
        ) : tab === 'wedding' || tab === 'team' || tab === 'partner' ? (
          <SocialExtrasView
            mode={tab}
            user={user}
            leaderboard={leaderboard}
            social={social}
            onBack={() => setTab('other')}
            onSignIn={handleSignIn}
            onUpdateSocial={handleUpdateSocial}
            onToast={(msg) => showToast(msg)}
          />
        ) : tab === 'rankings' ? (
          <RankingView
            user={user}
            extras={extras}
            social={social}
            leaderboard={leaderboard}
            rooms={rooms}
            remoteFamilies={remoteFamilies}
            liveCounts={liveCounts}
            dayKey={`${dayTick}:${weekTick}`}
            initialCategory={rankingInitialCategory}
            onBack={() => setTab(rankingBackTab)}
            onOpenRooms={() => setTab('rooms')}
            onOpenVip={() => setTab('vip')}
            onOpenFamily={() => {
              setFamilyBackTab('home');
              setFamilyInitialView('hub');
              setTab('family');
            }}
            onOpenPartner={() => setTab('partner')}
            onSelectRoom={handleSelectRoom}
            onOpenUserProfile={handleOpenUserProfile}
          />
        ) : tab === 'tasks' ? (
          <TasksView
            user={user}
            social={social}
            onBack={() => setTab('home')}
            onSignIn={handleSignIn}
            onClaimDaily={handleClaimDaily}
            onOpenRooms={() => setTab('rooms')}
            onOpenFamily={() => {
              setFamilyBackTab('tasks');
              setFamilyInitialView('hub');
              setTab('family');
            }}
            onOpenProfileMoments={() => setTab('me')}
            onAwardCoins={handleAwardUserCoins}
            onUpdateSocial={handleUpdateSocial}
            onToast={(msg) => showToast(msg)}
          />
        ) : tab === 'settings' ? (
          <SettingsView
            user={user}
            extras={extras}
            social={social}
            onBack={() => setTab('me')}
            onSignOut={handleSignOut}
            onToggleSound={() => {
              handleUpdateExtras((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }));
              showToast(`Sound effects ${extras.soundEnabled ? 'muted' : 'enabled'}.`);
            }}
            onUpdateSocial={handleUpdateSocial}
            onToast={(msg) => showToast(msg)}
          />
        ) : tab === 'admin' && isAdmin && user ? (
          <AdminPanel
            currentUser={user}
            isSuperAdmin={isSuperAdmin}
            adminPermissions={adminPermissions}
            topUpEnabled={topUpEnabled}
            onTopUpEnabledChange={setTopUpEnabled}
            liveCounts={liveCounts}
            onBack={() => setTab('me')}
            onEnterRoom={handleSelectRoom}
            onDataChanged={() => {
              loadRooms();
              loadLeaderboard();
              refreshLiveCounts();
            }}
            onMasterReset={() => {
              setRooms([]);
              setLeaderboard([]);
              setRemoteFamilies([]);
              setActiveRoom(null);
              setRoomMinimized(false);
              setGiftsSent([]);
              setGiftsReceived([]);
              setUser((prev) =>
                prev
                  ? {
                      ...prev,
                      coins: 0,
                      totalTopUpCoins: 0,
                      charmPoints: 0,
                      charmLevel: 1,
                      dailyCharmPoints: 0,
                      yesterdayCharmPoints: 0,
                      giftsSentCount: 0,
                      giftsReceivedCount: 0,
                    }
                  : prev,
              );
              setExtras((prev) => {
                const updated: UserExtras = {
                  ...prev,
                  vipActive: false,
                  vipLevel: 0,
                  vipExpiresAt: null,
                  vipGrowth: 0,
                  vipGrowthDateKey: getTodayDateKey(),
                  dailyVipGrowth: 0,
                  yesterdayVipGrowth: 0,
                };
                if (user) saveUserExtras(user.uid, updated);
                return updated;
              });
              setSocial((prev) => {
                const fresh: SocialStoreData = {
                  ...prev,
                  family: createDefaultSocialStore(user?.displayName).family,
                };
                if (user) saveSocialStore(user.uid, fresh);
                return fresh;
              });
              loadRooms();
              loadLeaderboard();
              refreshLiveCounts();
            }}
          />
        ) : tab === 'charm' ? (
          <CharmHub
            user={user}
            leaderboard={leaderboard}
            giftsSent={giftsSent}
            onSignIn={handleSignIn}
            onQuickBoostGift={handleQuickBoostGift}
          />
        ) : (
          <WalletTopUpView
            user={user}
            transactions={transactions}
            topUpEnabled={topUpEnabled}
            isSuperAdmin={isSuperAdmin}
            onSignIn={handleSignIn}
            onTopUp={handleTopUp}
            onClaimDaily={handleClaimDaily}
          />
        )}
      </main>
      )}

      {/* Quiet Footer (Desktop) */}
      {(!activeRoom || roomMinimized) && tab !== 'family' && (
        <footer className="hidden lg:block border-t border-white/8 mt-auto bg-[#160F15]/80">
          <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between text-xs text-[#A9A4B2]">
            <span className="flex items-center gap-2">
              <img
                src={LION_LOGO}
                alt="Lio Play"
                referrerPolicy="no-referrer"
                className="w-5 h-5 rounded-full object-cover ring-1 ring-emerald-400/50"
              />
              Lio Play — Voice Rooms, Gifts &amp; Lio Coin
            </span>
            <div className="flex items-center gap-5">
              {user && (
                <>
                  <span className="tabular-nums">
                    {user.displayName} · Lv.{user.charmLevel} Charm
                  </span>
                  <button
                    onClick={handleSignOut}
                    className="hover:text-[#F7F5F0] flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign Out
                  </button>
                </>
              )}
            </div>
          </div>
        </footer>
      )}

      {/* 5-Tab Mobile Bottom Bar (Home · Voice Room · Chats · Other · Me) */}
      {(!activeRoom || roomMinimized) && tab !== 'family' && (
        <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-[64px] bg-[#2C1E1B]/96 backdrop-blur-md border-t border-[#D4A14E]/25 grid grid-cols-5 items-center">
          {bottomNavItems.map((item) => {
            const active = isNavActive(item.id);
            const activeTextCls =
              item.id === 'chats' || item.id === 'other'
                ? 'text-[#1CD7C2]'
                : 'text-[#F5B731]';
            return (
              <button
                key={item.id}
                onClick={() => {
                  setTab(item.id);
                  if (item.id === 'rooms') {
                    loadRooms();
                    refreshLiveCounts();
                  }
                  if (item.id === 'me') loadLeaderboard();
                }}
                className={`h-full flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors ${
                  active ? activeTextCls : 'text-[#B5A8A4]'
                }`}
              >
                <span className="relative flex items-center justify-center">
                  {item.renderIcon(active)}
                  {item.id === 'chats' && unreadDmCount > 0 && (
                    <span className="absolute -top-1 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-[#EF4444] text-white text-[9px] font-extrabold flex items-center justify-center ring-1 ring-[#2C1E1B] tabular-nums">
                      {unreadDmCount > 99 ? '99+' : unreadDmCount}
                    </span>
                  )}
                  {item.id === 'me' && active && (
                    <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#FF4D4F] ring-1 ring-[#2C1E1B]" />
                  )}
                </span>
                <span className="text-[10px] font-semibold leading-none">{item.label}</span>
              </button>
            );
          })}
        </nav>
      )}

      {/* Toast Feedback */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-20 lg:bottom-6 right-4 sm:right-6 z-[70] px-4 py-3 rounded-xl bg-[#2B1F23] border border-[#F5B731]/45 text-sm text-[#F7F5F0] shadow-xl max-w-sm"
        >
          {toast}
        </div>
      )}

      {/* Create Room Modal */}
      {createOpen && user && (
        <CreateRoomModal
          userCoins={user.coins}
          existingRoom={myOwnedRoom}
          onOpenExistingRoom={handleSelectRoom}
          onClose={() => setCreateOpen(false)}
          onOpenWallet={() => setTab('wallet')}
          onCreate={handleCreateRoom}
        />
      )}

      {/* Direct Home Profile Sheet */}
      {homeProfileOpen && user && (
        <ProfileCardModal
          user={user}
          bio={leaderboard.find((p) => p.uid === user.uid)?.bio || ''}
          extras={extras}
          social={social}
          giftsSent={giftsSent}
          giftsReceived={giftsReceived}
          leaderboard={leaderboard}
          rooms={rooms}
          isOwner={Boolean(isSuperAdmin || appOwnerUids.has(user.uid))}
          liveRoom={getUserLiveRoom(user.uid)}
          initialTab="about"
          onClose={() => setHomeProfileOpen(false)}
          onUpdateBio={handleUpdateProfile}
          onUpdatePhoto={handleUpdateProfilePhoto}
          onUpdateBackground={handleUpdateProfileBackground}
          onUpdateSocial={handleUpdateSocial}
          onSendGift={() => {
            setTab('charm');
            loadLeaderboard();
          }}
          onOpenChat={() => setTab('chats')}
          onOpenFamily={() => {
            setFamilyBackTab('home');
            setFamilyInitialView('hub');
            setTab('family');
          }}
          onOpenSettings={() => setTab('settings')}
          onSelectRoom={handleSelectRoom}
          onToast={(msg) => showToast(msg)}
        />
      )}

      {/* Global Member Profile Sheet (Chats, Rankings, Friends, Visitors, Home) */}
      {globalProfileTarget && user && (
        <RoomMemberProfileModal
          target={globalProfileTarget}
          currentUser={user}
          rooms={rooms}
          remoteFamilies={remoteFamilies}
          leaderboard={leaderboard}
          publicProfile={leaderboard.find((p) => p.uid === globalProfileTarget.uid)}
          isOwner={appOwnerUids.has(globalProfileTarget.uid)}
          liveRoom={getUserLiveRoom(globalProfileTarget.uid)}
          initialFullView
          onEnterRoom={(r) => {
            setGlobalProfileTarget(null);
            handleSelectRoom(r);
          }}
          onOpenDirectChat={(target) => {
            setGlobalProfileTarget(null);
            setActiveDirectChatFriend(target);
          }}
          onClose={() => setGlobalProfileTarget(null)}
          onSendGift={() => {
            setGlobalProfileTarget(null);
            setTab('charm');
            loadLeaderboard();
          }}
          onToast={(msg) => showToast(msg)}
        />
      )}

      {/* Global 1-on-1 Direct Messaging Modal with Real-Time Messages, Recall & Deletion */}
      {activeDirectChatFriend && user && (
        <DirectChatModal
          currentUser={user}
          friend={activeDirectChatFriend}
          liveRoomTitle={getUserLiveRoom(activeDirectChatFriend.uid)?.title || null}
          onClose={() => setActiveDirectChatFriend(null)}
          onOpenProfile={handleOpenUserProfile}
          onToast={(msg) => showToast(msg)}
        />
      )}

      {/* Real-Time Global Multiplayer Hub (World Chat, Games, Voice Rooms, Online Players) */}
      {multiplayerHubOpen && user && (
        <MultiplayerHub
          user={user}
          vipLevel={getEffectiveVipLevel(extras)}
          rooms={rooms}
          myRoom={myOwnedRoom}
          initialTab={multiplayerHubTab}
          onClose={() => setMultiplayerHubOpen(false)}
          onSelectRoom={(room) => {
            setMultiplayerHubOpen(false);
            handleSelectRoom(room);
          }}
          onOpenCreateRoom={() => {
            setMultiplayerHubOpen(false);
            openCreateRoomOrExisting();
          }}
          onOpenUserProfile={handleOpenUserProfile}
          onOpenDirectChat={(target) => {
            setMultiplayerHubOpen(false);
            setActiveDirectChatFriend(target);
          }}
          onToast={(msg) => showToast(msg)}
        />
      )}

      {/* Multi-Provider Auth Modal (Mobile OTP, Facebook, Twitter/X, Google) */}
      {authOpen && (
        <AuthModal
          onClose={() => setAuthOpen(false)}
          onSuccess={(msg) => showToast(msg)}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <LioPlayApp />
    </ErrorBoundary>
  );
}
