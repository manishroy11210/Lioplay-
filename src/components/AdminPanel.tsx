import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Ban,
  Check,
  CheckCircle2,
  Crown,
  Flag,
  Gift,
  Pin,
  Power,
  Radio,
  RefreshCw,
  Rocket,
  RotateCcw,
  Search,
  Server,
  Shield,
  ShieldCheck,
  ShieldOff,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
  Wifi,
  X,
} from 'lucide-react';
import { auth } from '../lib/firebase';
import {
  adminAdjustPlayer,
  adminDeleteFamily,
  adminMasterResetAll,
  adminRemoveAllRoomsAndResetCharm,
  adminUpdateFamily,
  adminUpdateRoom,
  fetchAllAdmins,
  fetchAllChatReportsAdmin,
  fetchAllFamiliesAdmin,
  fetchAllGiftsAdmin,
  fetchAllPlayersAdmin,
  fetchAllRoomsAdmin,
  grantAdminAccess,
  publishLiveAppUpdate,
  revokeAdminAccess,
  setTopUpEnabledConfig,
  SUPER_ADMIN_EMAIL,
  updateAdminPermissions,
  updateChatReportStatusAdmin,
} from '../lib/firestoreService';
import {
  ALL_ADMIN_PERMISSIONS,
  DEFAULT_SUB_ADMIN_PERMISSIONS,
  type AdminMember,
  type AdminPermissions,
  type ChatReport,
  type GiftRecord,
  type PublicFamily,
  type UserAccount,
  type VoiceRoom,
} from '../types';
import { GiftIcon } from './GiftIcon';
import { LioCoinIcon } from './LioCoinIcon';

interface AdminPanelProps {
  currentUser: UserAccount;
  isSuperAdmin: boolean;
  adminPermissions?: AdminPermissions;
  topUpEnabled?: boolean;
  onTopUpEnabledChange?: (enabled: boolean) => void;
  liveCounts: Record<string, { speakers: number; listeners: number }>;
  onBack?: () => void;
  onEnterRoom: (room: VoiceRoom) => void;
  onDataChanged: () => void;
  onMasterReset?: () => void;
}

type AdminSection =
  | 'players'
  | 'rooms'
  | 'families'
  | 'reports'
  | 'monitor'
  | 'admins'
  | 'gifts'
  | 'system';

interface ServerMonitorSnapshot {
  ok: boolean;
  startedAt: number;
  uptimeSec: number;
  memoryMb: number;
  activeRoomsCount: number;
  totalRoomParticipants: number;
  activeLobbyUsers: number;
  totalP2pPairs: number;
  turnConfigured: boolean;
  counters: {
    wsErrorCount: number;
    httpErrorCount: number;
    clientErrorCount: number;
    webrtcSignalCount: number;
  };
  rooms: Array<{
    roomId: string;
    participants: number;
    seated: number;
    p2pPairs: number;
    mode: string;
  }>;
  recentErrors: Array<{
    id: string;
    ts: number;
    source: string;
    code: string;
    message: string;
    roomId?: string;
  }>;
}

const PERMISSION_META: Array<{
  key: keyof AdminPermissions;
  label: string;
  desc: string;
  short: string;
}> = [
  { key: 'manageCoins', label: 'Coin Control', desc: 'Coins add / subtract / set exact', short: 'Coin' },
  { key: 'manageRank', label: 'Rank & Charm', desc: 'Charm points, level & gifts count', short: 'Rank' },
  { key: 'manageVip', label: 'VIP Control', desc: 'VIP give, remove, level & days', short: 'VIP' },
  { key: 'manageBan', label: 'Ban / Unban', desc: 'Players ko ban ya unban karna', short: 'Ban' },
  { key: 'manageRooms', label: 'Rooms Control', desc: 'Rooms close / reopen & rank points', short: 'Rooms' },
  { key: 'manageFamilies', label: 'Family Control', desc: 'Families edit & delete', short: 'Family' },
  { key: 'viewGifts', label: 'Gifts Log', desc: 'Global gifts feed dekhna', short: 'Gifts' },
  { key: 'manageSystem', label: 'Live Update', desc: 'Notice & auto-update broadcast', short: 'Update' },
];

export function AdminPanel({
  currentUser,
  isSuperAdmin,
  adminPermissions,
  topUpEnabled = false,
  onTopUpEnabledChange,
  liveCounts,
  onBack,
  onEnterRoom,
  onDataChanged,
  onMasterReset,
}: AdminPanelProps) {
  const perms: AdminPermissions = useMemo(
    () =>
      isSuperAdmin
        ? ALL_ADMIN_PERMISSIONS
        : adminPermissions ?? DEFAULT_SUB_ADMIN_PERMISSIONS,
    [isSuperAdmin, adminPermissions],
  );
  const canAdjustAny = perms.manageCoins || perms.manageRank || perms.manageVip;
  const canAccessPlayers = isSuperAdmin || canAdjustAny || perms.manageBan;
  const canAccessReports = isSuperAdmin || perms.manageBan || perms.manageRooms || perms.manageSystem;
  const canAccessMonitor = isSuperAdmin || perms.manageSystem || perms.manageRooms;
  const allowedSections = useMemo<AdminSection[]>(() => {
    const list: AdminSection[] = [];
    if (canAccessPlayers) list.push('players');
    if (perms.manageRooms) list.push('rooms');
    if (perms.manageFamilies) list.push('families');
    if (canAccessReports) list.push('reports');
    if (canAccessMonitor) list.push('monitor');
    if (perms.manageSystem || isSuperAdmin) list.push('system');
    if (isSuperAdmin) list.push('admins');
    if (perms.viewGifts) list.push('gifts');
    return list;
  }, [
    canAccessPlayers,
    canAccessReports,
    canAccessMonitor,
    perms.manageRooms,
    perms.manageFamilies,
    perms.manageSystem,
    perms.viewGifts,
    isSuperAdmin,
  ]);

  const [section, setSection] = useState<AdminSection>('players');
  const [players, setPlayers] = useState<UserAccount[]>([]);
  const [admins, setAdmins] = useState<AdminMember[]>([]);
  const [rooms, setRooms] = useState<VoiceRoom[]>([]);
  const [families, setFamilies] = useState<PublicFamily[]>([]);
  const [gifts, setGifts] = useState<GiftRecord[]>([]);
  const [reports, setReports] = useState<ChatReport[]>([]);
  const [reportFilter, setReportFilter] = useState<'all' | 'open' | 'resolved' | 'dismissed'>('all');
  const [reportNoteMap, setReportNoteMap] = useState<Record<string, string>>({});
  const [monitorData, setMonitorData] = useState<ServerMonitorSnapshot | null>(null);
  const [monitorLoading, setMonitorLoading] = useState(false);
  const [monitorError, setMonitorError] = useState<string | null>(null);
  const [iceProbe, setIceProbe] = useState<{
    running: boolean;
    hasTurn: boolean;
    hostCount: number;
    srflxCount: number;
    relayCount: number;
    done: boolean;
    error?: string;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Player Coin / Charm / Ranking / Gifts Adjust Modal
  const [adjustTarget, setAdjustTarget] = useState<UserAccount | null>(null);
  const [adjustMode, setAdjustMode] = useState<'delta' | 'exact'>('delta');
  const [coinInput, setCoinInput] = useState('500');
  const [charmInput, setCharmInput] = useState('0');
  const [levelInput, setLevelInput] = useState('');
  const [giftsSentInput, setGiftsSentInput] = useState('');
  const [giftsReceivedInput, setGiftsReceivedInput] = useState('');
  const [vipActiveInput, setVipActiveInput] = useState(false);
  const [vipLevelInput, setVipLevelInput] = useState('1');
  const [vipDaysInput, setVipDaysInput] = useState('30');
  const [reasonInput, setReasonInput] = useState('Admin reward bonus');

  // Room Ranking / Charm Edit Modal
  const [roomTarget, setRoomTarget] = useState<VoiceRoom | null>(null);
  const [roomCharmInput, setRoomCharmInput] = useState('0');

  // Family Ranking / Points Edit Modal
  const [familyTarget, setFamilyTarget] = useState<PublicFamily | null>(null);
  const [famLevelInput, setFamLevelInput] = useState('1');
  const [famActInput, setFamActInput] = useState('0');
  const [famWeeklyInput, setFamWeeklyInput] = useState('0');
  const [famGrowthInput, setFamGrowthInput] = useState('0');
  const [famFundInput, setFamFundInput] = useState('0');
  const [famSilverInput, setFamSilverInput] = useState('0');
  const [famBarrierInput, setFamBarrierInput] = useState('10');

  // Live Update Broadcast
  const [announcementInput, setAnnouncementInput] = useState('');

  // Master Reset All Confirmation Modal
  const [masterResetOpen, setMasterResetOpen] = useState(false);
  const [masterResetText, setMasterResetText] = useState('');
  const [confirmSimpleReset, setConfirmSimpleReset] = useState(false);

  // Manual promote by UID
  const [newAdminUid, setNewAdminUid] = useState('');
  const [newAdminName, setNewAdminName] = useState('');

  // Admin Authority Control Modal (Super Admin only)
  const [permModalTarget, setPermModalTarget] = useState<{
    mode: 'grant' | 'edit';
    uid: string;
    displayName: string;
    email?: string;
  } | null>(null);
  const [permDraft, setPermDraft] = useState<AdminPermissions>(DEFAULT_SUB_ADMIN_PERMISSIONS);

  const flash = (msg: string) => {
    setError(null);
    setNotice(msg);
    setTimeout(() => setNotice((p) => (p === msg ? null : p)), 3400);
  };

  const loadMonitor = useCallback(async () => {
    if (!canAccessMonitor) return;
    setMonitorLoading(true);
    setMonitorError(null);
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) {
        setMonitorError('Sign in required to view server telemetry.');
        return;
      }
      const resp = await fetch('/api/admin/monitor', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      const json = (await resp.json()) as ServerMonitorSnapshot & { error?: string };
      if (!resp.ok || !json.ok) {
        setMonitorError(json.error || `Server monitor returned HTTP ${resp.status}`);
        return;
      }
      setMonitorData(json);
    } catch {
      setMonitorError('Could not reach /api/admin/monitor endpoint.');
    } finally {
      setMonitorLoading(false);
    }
  }, [canAccessMonitor]);

  const runIceConnectivityTest = useCallback(async () => {
    setIceProbe({
      running: true,
      hasTurn: false,
      hostCount: 0,
      srflxCount: 0,
      relayCount: 0,
      done: false,
    });
    let pc: RTCPeerConnection | null = null;
    try {
      const resp = await fetch('/api/rtc-config');
      const cfg = (await resp.json()) as {
        iceServers?: RTCIceServer[];
        hasTurn?: boolean;
      };
      const hasTurn = Boolean(cfg.hasTurn);
      if (typeof RTCPeerConnection === 'undefined') {
        setIceProbe({
          running: false,
          hasTurn,
          hostCount: 0,
          srflxCount: 0,
          relayCount: 0,
          done: true,
          error: 'WebRTC RTCPeerConnection unavailable in this browser.',
        });
        return;
      }
      pc = new RTCPeerConnection({ iceServers: cfg.iceServers || [] });
      let hostCount = 0;
      let srflxCount = 0;
      let relayCount = 0;
      pc.createDataChannel('ice-probe');

      await new Promise<void>((resolve) => {
        if (!pc) {
          resolve();
          return;
        }
        let settled = false;
        const finish = () => {
          if (settled) return;
          settled = true;
          resolve();
        };
        const timeout = window.setTimeout(finish, 3200);
        pc.onicecandidate = (ev) => {
          const cand = ev.candidate?.candidate || '';
          if (cand.includes(' typ host')) hostCount += 1;
          else if (cand.includes(' typ srflx')) srflxCount += 1;
          else if (cand.includes(' typ relay')) relayCount += 1;
          if (!ev.candidate) {
            window.clearTimeout(timeout);
            finish();
          }
        };
        pc.onicegatheringstatechange = () => {
          if (pc?.iceGatheringState === 'complete') {
            window.clearTimeout(timeout);
            finish();
          }
        };
        pc.createOffer()
          .then((offer) => pc?.setLocalDescription(offer))
          .catch(() => {
            window.clearTimeout(timeout);
            finish();
          });
      });

      setIceProbe({
        running: false,
        hasTurn,
        hostCount,
        srflxCount,
        relayCount,
        done: true,
      });
    } catch {
      setIceProbe({
        running: false,
        hasTurn: false,
        hostCount: 0,
        srflxCount: 0,
        relayCount: 0,
        done: true,
        error: 'ICE connectivity test failed.',
      });
    } finally {
      try {
        pc?.close();
      } catch {
        // ignore
      }
    }
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [pList, aList, rList, gList, fList, repList] = await Promise.all([
        fetchAllPlayersAdmin(),
        fetchAllAdmins(),
        fetchAllRoomsAdmin(),
        fetchAllGiftsAdmin(),
        fetchAllFamiliesAdmin().catch(() => [] as PublicFamily[]),
        canAccessReports ? fetchAllChatReportsAdmin().catch(() => [] as ChatReport[]) : Promise.resolve([] as ChatReport[]),
      ]);
      setPlayers(pList);
      setAdmins(aList);
      setRooms(rList);
      setGifts(gList);
      setFamilies(fList);
      setReports(repList);
    } catch (err) {
      setError(
        err instanceof Error
          ? 'Could not load admin data. Please confirm you are signed in with admin permissions.'
          : 'Failed to load admin dashboard.',
      );
    } finally {
      setLoading(false);
    }
  }, [canAccessReports]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (section === 'monitor' && canAccessMonitor) {
      loadMonitor();
    }
  }, [section, canAccessMonitor, loadMonitor]);

  useEffect(() => {
    if (allowedSections.length > 0 && !allowedSections.includes(section)) {
      setSection(allowedSections[0]);
    }
  }, [allowedSections, section]);

  const adminUidSet = useMemo(() => new Set(admins.map((a) => a.uid)), [admins]);

  const filteredPlayers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return players;
    return players.filter(
      (p) =>
        p.displayName.toLowerCase().includes(q) ||
        (p.email || '').toLowerCase().includes(q) ||
        p.uid.toLowerCase().includes(q),
    );
  }, [players, search]);

  const totalCoins = useMemo(
    () => players.reduce((acc, p) => acc + (p.coins || 0), 0),
    [players],
  );
  const activeRoomsCount = useMemo(
    () => rooms.filter((r) => r.status === 'active').length,
    [rooms],
  );
  const openReportsCount = useMemo(
    () => reports.filter((r) => r.status === 'open').length,
    [reports],
  );
  const filteredReports = useMemo(() => {
    if (reportFilter === 'all') return reports;
    return reports.filter((r) => r.status === reportFilter);
  }, [reports, reportFilter]);

  const handleUpdateReport = async (
    rep: ChatReport,
    status: 'resolved' | 'dismissed' | 'open',
  ) => {
    setBusyId(rep.reportId);
    const note = (reportNoteMap[rep.reportId] ?? rep.adminNote ?? '').trim();
    try {
      await updateChatReportStatusAdmin({
        reportId: rep.reportId,
        status,
        reviewedByUid: currentUser.uid,
        adminNote: note || undefined,
      });
      setReports((prev) =>
        prev.map((r) =>
          r.reportId === rep.reportId
            ? {
                ...r,
                status,
                reviewedByUid: currentUser.uid,
                adminNote: note || r.adminNote,
                updatedAt: Date.now(),
              }
            : r,
        ),
      );
      flash(`Report marked as ${status}.`);
    } catch {
      setError('Could not update report status.');
    } finally {
      setBusyId(null);
    }
  };

  const openAdjustModal = (p: UserAccount) => {
    setAdjustTarget(p);
    setAdjustMode('delta');
    setCoinInput('500');
    setCharmInput('0');
    setLevelInput('');
    setGiftsSentInput(String(p.giftsSentCount ?? 0));
    setGiftsReceivedInput(String(p.giftsReceivedCount ?? 0));
    setVipActiveInput(Boolean(p.vipActive));
    setVipLevelInput(String(p.vipLevel && p.vipLevel >= 1 ? p.vipLevel : 1));
    setVipDaysInput(p.vipActive ? 'keep' : '30');
    setReasonInput('Owner control adjustment');
  };

  const handleToggleBan = async (player: UserAccount) => {
    if (player.email?.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase()) {
      setError('Super Admin cannot be banned.');
      return;
    }
    setBusyId(player.uid);
    try {
      const nextBanned = !player.banned;
      await adminAdjustPlayer({
        target: player,
        coinDelta: 0,
        charmDelta: 0,
        banned: nextBanned,
        reason: nextBanned ? 'Account suspended by admin' : 'Account restored by admin',
      });
      setPlayers((prev) =>
        prev.map((p) => (p.uid === player.uid ? { ...p, banned: nextBanned } : p)),
      );
      flash(
        nextBanned
          ? `${player.displayName} ko ban kar diya gaya.`
          : `${player.displayName} ko unban kar diya gaya.`,
      );
      onDataChanged();
    } catch {
      setError('Failed to update player status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSubmitAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustTarget) return;

    const coinVal = Math.floor(Number(coinInput) || 0);
    const charmVal = Math.floor(Number(charmInput) || 0);
    const parsedLevel = levelInput.trim() ? Math.floor(Number(levelInput)) : undefined;
    const parsedSent = giftsSentInput.trim() ? Math.floor(Number(giftsSentInput)) : undefined;
    const parsedRecv = giftsReceivedInput.trim()
      ? Math.floor(Number(giftsReceivedInput))
      : undefined;

    setBusyId(adjustTarget.uid);
    try {
      const res = await adminAdjustPlayer({
        target: adjustTarget,
        mode: adjustMode,
        coinDelta: perms.manageCoins && adjustMode === 'delta' ? coinVal : 0,
        charmDelta: perms.manageRank && adjustMode === 'delta' ? charmVal : 0,
        exactCoins: perms.manageCoins && adjustMode === 'exact' ? coinVal : undefined,
        exactCharm: perms.manageRank && adjustMode === 'exact' ? charmVal : undefined,
        exactCharmLevel: perms.manageRank ? parsedLevel : undefined,
        exactGiftsSent: perms.manageRank ? parsedSent : undefined,
        exactGiftsReceived: perms.manageRank ? parsedRecv : undefined,
        ...(perms.manageVip
          ? {
              vipActive: vipActiveInput,
              vipLevel: Math.max(1, Math.min(12, Math.floor(Number(vipLevelInput) || 1))),
              vipDays: vipDaysInput === 'keep' ? undefined : Number(vipDaysInput) || 0,
            }
          : {}),
        reason: reasonInput.trim() || 'Admin adjustment',
      });
      setPlayers((prev) =>
        prev.map((p) =>
          p.uid === adjustTarget.uid
            ? {
                ...p,
                coins: res.newCoins,
                charmPoints: res.newCharm,
                charmLevel: res.newLevel,
                giftsSentCount: res.newGiftsSent,
                giftsReceivedCount: res.newGiftsReceived,
                vipActive: res.vipActive,
                vipLevel: res.vipLevel,
                vipExpiresAt: res.vipExpiresAt,
              }
            : p,
        ),
      );
      setAdjustTarget(null);
      flash(`Updated ${adjustTarget.displayName}'s stats & VIP status!`);
      onDataChanged();
    } catch {
      setError('Could not adjust player stats.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveRoomPoints = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomTarget) return;
    const nextCharm = Math.max(0, Math.floor(Number(roomCharmInput) || 0));
    setBusyId(roomTarget.roomId);
    try {
      await adminUpdateRoom(roomTarget.roomId, { charmTotal: nextCharm });
      setRooms((prev) =>
        prev.map((r) => (r.roomId === roomTarget.roomId ? { ...r, charmTotal: nextCharm } : r)),
      );
      setRoomTarget(null);
      flash(`Room "${roomTarget.title}" points set to ${nextCharm.toLocaleString()}!`);
      onDataChanged();
    } catch {
      setError('Could not update room charm points.');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleRoomPin = async (room: VoiceRoom) => {
    if (!isSuperAdmin) return;
    setBusyId(room.roomId);
    const nextPin = !room.isOwnerPinned;
    try {
      await adminUpdateRoom(room.roomId, { isOwnerPinned: nextPin });
      setRooms((prev) =>
        prev.map((r) => (r.roomId === room.roomId ? { ...r, isOwnerPinned: nextPin } : r)),
      );
      flash(nextPin ? `Pinned "${room.title}" at top!` : `Unpinned "${room.title}".`);
      onDataChanged();
    } catch {
      setError('Could not update room pin status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveFamilyStats = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!familyTarget) return;
    setBusyId(familyTarget.familyId);
    const patch = {
      level: Math.max(1, Math.min(12, Math.floor(Number(famLevelInput) || 1))),
      activeness: Math.max(0, Math.floor(Number(famActInput) || 0)),
      weeklyActiveness: Math.max(0, Math.floor(Number(famWeeklyInput) || 0)),
      growthPoints: Math.max(0, Math.floor(Number(famGrowthInput) || 0)),
      treasuryCoins: Math.max(0, Math.floor(Number(famFundInput) || 0)),
      familyCoins: Math.max(0, Math.floor(Number(famSilverInput) || 0)),
      barrier: Math.max(0, Math.floor(Number(famBarrierInput) || 0)),
    };
    try {
      await adminUpdateFamily(familyTarget.familyId, patch);
      setFamilies((prev) =>
        prev.map((f) => (f.familyId === familyTarget.familyId ? { ...f, ...patch } : f)),
      );
      setFamilyTarget(null);
      flash(`Family "${familyTarget.name}" stats updated live!`);
      onDataChanged();
    } catch {
      setError('Failed to update family stats.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteFamily = async (fam: PublicFamily) => {
    setBusyId(fam.familyId);
    try {
      await adminDeleteFamily(fam.familyId);
      setFamilies((prev) => prev.filter((f) => f.familyId !== fam.familyId));
      flash(`Removed family "${fam.name}" from server.`);
      onDataChanged();
    } catch {
      setError('Could not delete family.');
    } finally {
      setBusyId(null);
    }
  };

  const handleResetAllRoomsAndCharm = async () => {
    setConfirmSimpleReset(false);
    setBusyId('reset_all');
    try {
      const res = await adminRemoveAllRoomsAndResetCharm();
      flash(`Success! Closed ${res.roomsClosed} rooms & reset charm/points for ${res.profilesReset} users.`);
      loadAll();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reset rooms and charm.');
    } finally {
      setBusyId(null);
    }
  };

  const handleMasterResetAll = async () => {
    if (!isSuperAdmin) return;
    if (masterResetText.trim().toUpperCase() !== 'RESET') {
      setError('Confirm karne ke liye box me RESET type karein.');
      return;
    }
    setBusyId('master_reset');
    setError(null);
    try {
      const res = await adminMasterResetAll(currentUser.uid);
      setMasterResetOpen(false);
      setMasterResetText('');
      setRooms([]);
      setFamilies([]);
      setGifts([]);
      flash(
        `Master Reset Complete! ${res.roomsDeleted} rooms, ${res.familiesDeleted} families, ${res.giftsDeleted} gifts delete hue aur ${res.usersReset} users ke coins, charm, rank & levels reset ho gaye.`,
      );
      onMasterReset?.();
      loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Master Reset fail ho gaya.');
    } finally {
      setBusyId(null);
    }
  };

  const handlePushLiveUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyId('push_update');
    try {
      await publishLiveAppUpdate(currentUser.uid, announcementInput);
      flash('Live Update pushed! Sabhi connected phones par naya data & version sync ho jayega.');
    } catch {
      setError('Failed to push live update.');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleTopUp = async () => {
    if (!isSuperAdmin) return;
    const next = !topUpEnabled;
    setBusyId('topup_toggle');
    try {
      const saved = await setTopUpEnabledConfig(currentUser.uid, next);
      onTopUpEnabledChange?.(saved);
      flash(saved ? 'Top-Up ON kar diya gaya! Users ab recharge kar sakte hain.' : 'Top-Up OFF kar diya gaya! Recharge temporarily band hai.');
    } catch {
      setError('Could not update Top-Up status.');
    } finally {
      setBusyId(null);
    }
  };

  const openGrantAdminModal = (player: UserAccount) => {
    if (!isSuperAdmin) return;
    setPermDraft({ ...DEFAULT_SUB_ADMIN_PERMISSIONS });
    setPermModalTarget({
      mode: 'grant',
      uid: player.uid,
      displayName: player.displayName,
      email: player.email,
    });
  };

  const openEditAdminPermsModal = (admin: AdminMember) => {
    if (!isSuperAdmin) return;
    setPermDraft({
      ...DEFAULT_SUB_ADMIN_PERMISSIONS,
      ...(admin.permissions ?? {}),
    });
    setPermModalTarget({
      mode: 'edit',
      uid: admin.uid,
      displayName: admin.displayName,
      email: admin.email,
    });
  };

  const handleSaveAdminPerms = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin || !permModalTarget) return;
    setBusyId(permModalTarget.uid);
    try {
      if (permModalTarget.mode === 'grant') {
        const added = await grantAdminAccess({
          actor: currentUser,
          target: {
            uid: permModalTarget.uid,
            displayName: permModalTarget.displayName,
            email: permModalTarget.email,
          },
          permissions: permDraft,
        });
        setAdmins((prev) =>
          prev.some((a) => a.uid === added.uid)
            ? prev.map((a) => (a.uid === added.uid ? added : a))
            : [added, ...prev],
        );
        setNewAdminUid('');
        setNewAdminName('');
        flash(`${permModalTarget.displayName} ko selected authority ke sath Admin bana diya gaya!`);
      } else {
        const saved = await updateAdminPermissions(permModalTarget.uid, permDraft);
        setAdmins((prev) =>
          prev.map((a) =>
            a.uid === permModalTarget.uid ? { ...a, permissions: saved } : a,
          ),
        );
        flash(`${permModalTarget.displayName} ki admin authority update ho gayi!`);
      }
      setPermModalTarget(null);
    } catch {
      setError('Could not save admin authority.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRevokeAdmin = async (uid: string, name: string) => {
    if (!isSuperAdmin) return;
    setBusyId(uid);
    try {
      await revokeAdminAccess(uid);
      setAdmins((prev) => prev.filter((a) => a.uid !== uid));
      flash(`${name} ka admin access hata diya gaya.`);
    } catch {
      setError('Could not remove admin role.');
    } finally {
      setBusyId(null);
    }
  };

  const handleManualAddAdmin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) return;
    const uid = newAdminUid.trim();
    const name = newAdminName.trim() || 'Lio Admin';
    if (!uid) {
      setError('Please enter a valid User UID.');
      return;
    }
    setPermDraft({ ...DEFAULT_SUB_ADMIN_PERMISSIONS });
    setPermModalTarget({
      mode: 'grant',
      uid,
      displayName: name,
    });
  };

  const handleToggleRoomStatus = async (room: VoiceRoom) => {
    setBusyId(room.roomId);
    const nextStatus = room.status === 'active' ? 'closed' : 'active';
    try {
      await adminUpdateRoom(room.roomId, { status: nextStatus });
      setRooms((prev) =>
        prev.map((r) => (r.roomId === room.roomId ? { ...r, status: nextStatus } : r)),
      );
      flash(
        nextStatus === 'closed'
          ? `Room "${room.title}" band kar diya gaya.`
          : `Room "${room.title}" reopen kar diya gaya.`,
      );
      onDataChanged();
    } catch {
      setError('Could not update room status.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6 pb-24 md:pb-12">
      {/* Header */}
      <section className="rounded-3xl bg-[#24191F] border border-[#D4A14E]/30 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          {onBack && (
            <button
              onClick={onBack}
              aria-label="Back"
              className="min-h-[42px] min-w-[42px] rounded-xl bg-white/8 hover:bg-white/14 flex items-center justify-center text-[#F7F5F0] shrink-0 cursor-pointer mt-0.5"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}
          <div className="space-y-1">
            <p className="text-xs font-semibold text-[#F5B731]">
              {isSuperAdmin ? 'Owner · Full Super Admin Control' : 'Assigned Admin'}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F7F5F0]">
              Lio Play Control Panel
            </h1>
            <p className="text-xs text-[#A9A4B2]">
              Coins, Rankings, Charm Points, Rooms, Families aur Live App Updates sab yahan se control karein.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isSuperAdmin && (
            <button
              type="button"
              onClick={handleToggleTopUp}
              disabled={busyId === 'topup_toggle'}
              className={`min-h-[42px] px-4 rounded-xl text-xs font-extrabold flex items-center gap-2 cursor-pointer disabled:opacity-50 border transition-colors ${
                topUpEnabled
                  ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300 hover:bg-emerald-500/25'
                  : 'bg-[#F45B69]/15 border-[#F45B69]/35 text-[#FFB3BB] hover:bg-[#F45B69]/25'
              }`}
            >
              <Power className="w-4 h-4" />
              Top-Up &amp; VIP: {topUpEnabled ? 'ON' : 'OFF'}
            </button>
          )}
          <button
            onClick={loadAll}
            disabled={loading}
            className="min-h-[42px] px-4 rounded-xl bg-white/8 hover:bg-white/14 text-xs font-semibold text-[#F7F5F0] flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh Data
          </button>
        </div>
      </section>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-2xl bg-[#24191F] p-5 space-y-1">
          <p className="text-xs text-[#A9A4B2] flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-[#F5B731]" />
            Total Players
          </p>
          <p className="font-display text-3xl font-bold text-[#F7F5F0] tabular-nums">
            {players.length}
          </p>
        </div>

        <div className="rounded-2xl bg-[#24191F] p-5 space-y-1">
          <p className="text-xs text-[#A9A4B2] flex items-center gap-1.5">
            <Radio className="w-3.5 h-3.5 text-[#2EC4B6]" />
            Active Rooms
          </p>
          <p className="font-display text-3xl font-bold text-[#F7F5F0] tabular-nums">
            {activeRoomsCount}
          </p>
        </div>

        <div className="rounded-2xl bg-[#24191F] p-5 space-y-1">
          <p className="text-xs text-[#A9A4B2] flex items-center gap-1.5">
            <LioCoinIcon size="xs" />
            Total Lio Coin
          </p>
          <p className="font-display text-3xl font-bold text-[#F5B731] tabular-nums">
            {totalCoins.toLocaleString()}
          </p>
        </div>

        <div className="rounded-2xl bg-[#24191F] p-5 space-y-1">
          <p className="text-xs text-[#A9A4B2] flex items-center gap-1.5">
            <Shield className="w-3.5 h-3.5 text-[#38BDF8]" />
            Shared Families
          </p>
          <p className="font-display text-3xl font-bold text-[#F7F5F0] tabular-nums">
            {families.length}
          </p>
        </div>
      </div>

      {notice && (
        <div className="rounded-2xl bg-[#2EC4B6]/15 px-4 py-3 flex items-center gap-2 text-sm text-[#7AE5DB]">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded-2xl bg-[#F45B69]/15 px-4 py-3 text-sm text-[#FFC4CB]">
          {error}
        </div>
      )}

      {/* Section Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar border-b border-white/8 pb-3">
        {[
          { id: 'players' as const, label: `Players (${players.length})`, icon: Users },
          { id: 'rooms' as const, label: `Rooms (${rooms.length})`, icon: Radio },
          { id: 'families' as const, label: `Families (${families.length})`, icon: Shield },
          { id: 'reports' as const, label: `Reports (${openReportsCount} open)`, icon: Flag },
          { id: 'monitor' as const, label: 'Server Monitor', icon: Activity },
          { id: 'system' as const, label: 'Top-Up & Live Sync', icon: Rocket },
          { id: 'admins' as const, label: `Admins (${admins.length + 1})`, icon: ShieldCheck },
          { id: 'gifts' as const, label: `Gifts (${gifts.length})`, icon: Gift },
        ]
          .filter((item) => allowedSections.includes(item.id))
          .map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setSection(item.id)}
                className={`min-h-[42px] px-4 rounded-xl text-xs font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#F5B731] text-[#140E07]'
                    : 'bg-[#24191F] text-[#C9C3D1] hover:text-[#F7F5F0]'
                }`}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </button>
            );
          })}
      </div>

      {allowedSections.length === 0 && (
        <div className="rounded-3xl bg-[#24191F] p-8 text-center text-sm text-[#A9A4B2]">
          Aapko abhi koi specific admin authority assign nahi ki gayi hai. Super Admin se sampark karein.
        </div>
      )}

      {/* PLAYERS SECTION */}
      {section === 'players' && (
        <section className="space-y-4">
          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-[#A9A4B2] absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search player by name, email or UID..."
              className="w-full min-h-[44px] pl-11 pr-4 rounded-xl bg-[#24191F] border border-white/10 text-sm text-[#F7F5F0] placeholder-[#6F6A7A] focus:outline-none focus:ring-1 focus:ring-[#F5B731]"
            />
          </div>

          <div className="rounded-3xl bg-[#24191F] divide-y divide-white/6 overflow-hidden">
            {loading ? (
              <p className="p-10 text-center text-sm text-[#A9A4B2]">Loading players...</p>
            ) : filteredPlayers.length === 0 ? (
              <p className="p-10 text-center text-sm text-[#A9A4B2]">No matching players found.</p>
            ) : (
              filteredPlayers.map((p, rankIdx) => {
                const isOwnerRow = p.email?.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase();
                const isAssignedAdmin = adminUidSet.has(p.uid);
                return (
                  <div
                    key={p.uid}
                    className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-7 text-center text-xs font-extrabold text-[#F5B731] tabular-nums shrink-0">
                        #{rankIdx + 1}
                      </span>
                      <div className="w-11 h-11 rounded-full bg-[#3A2B31] flex items-center justify-center overflow-hidden shrink-0">
                        {p.photoURL ? (
                          <img
                            src={p.photoURL}
                            alt={p.displayName}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span className="font-display font-bold text-[#F7F5F0]">
                            {p.displayName.charAt(0).toUpperCase()}
                          </span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#F7F5F0] truncate">
                          {p.displayName}
                          {isOwnerRow ? ' · Owner' : isAssignedAdmin ? ' · Admin' : ''}
                          {p.banned ? ' · Banned' : ''}
                        </p>
                        <p className="text-xs text-[#A9A4B2] truncate">
                          {p.email || 'Phone / Social Login'} · UID: {p.uid.slice(0, 12)}...
                        </p>
                        <p className="text-xs text-[#F5B731] mt-0.5 tabular-nums flex items-center gap-1 flex-wrap">
                          <LioCoinIcon size="xs" />
                          <span>{p.coins.toLocaleString()} Lio Coin ·</span>
                          <span className="text-[#F45B69]">
                            {p.charmPoints.toLocaleString()} pts (Lv.{p.charmLevel})
                          </span>
                          <span>
                            · Sent {p.giftsSentCount} / Recv {p.giftsReceivedCount}
                          </span>
                          {p.vipActive && (
                            <span className="px-1.5 py-0.5 rounded bg-[#F5B731]/20 text-[#FDE68A] text-[10px] font-bold">
                              VIP{Math.max(1, p.vipLevel || 1)} ·{' '}
                              {p.vipExpiresAt
                                ? `${Math.max(0, Math.ceil((p.vipExpiresAt - Date.now()) / 86400000))}d left`
                                : 'Lifetime'}
                            </span>
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {canAdjustAny && (
                        <button
                          onClick={() => openAdjustModal(p)}
                          className="min-h-[38px] px-3.5 rounded-xl bg-[#F5B731]/15 hover:bg-[#F5B731]/25 text-xs font-semibold text-[#F5B731] cursor-pointer"
                        >
                          {[
                            perms.manageCoins ? 'Coins' : null,
                            perms.manageRank ? 'Rank' : null,
                            perms.manageVip ? 'VIP' : null,
                          ]
                            .filter(Boolean)
                            .join(' / ')}
                        </button>
                      )}

                      {isSuperAdmin && !isOwnerRow && (
                        isAssignedAdmin ? (
                          <button
                            onClick={() => {
                              const found = admins.find((a) => a.uid === p.uid);
                              if (found) openEditAdminPermsModal(found);
                            }}
                            disabled={busyId === p.uid}
                            className="min-h-[38px] px-3 rounded-xl bg-[#38BDF8]/15 hover:bg-[#38BDF8]/25 text-xs font-semibold text-[#7DD3FC] flex items-center gap-1 cursor-pointer disabled:opacity-50"
                          >
                            <SlidersHorizontal className="w-3.5 h-3.5" />
                            Authority
                          </button>
                        ) : (
                          <button
                            onClick={() => openGrantAdminModal(p)}
                            disabled={busyId === p.uid}
                            className="min-h-[38px] px-3 rounded-xl bg-[#22C55E]/15 hover:bg-[#22C55E]/25 text-xs font-semibold text-[#86EFAC] flex items-center gap-1 cursor-pointer disabled:opacity-50"
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            Make Admin
                          </button>
                        )
                      )}

                      {isSuperAdmin && !isOwnerRow && isAssignedAdmin && (
                        <button
                          onClick={() => handleRevokeAdmin(p.uid, p.displayName)}
                          disabled={busyId === p.uid}
                          className="min-h-[38px] px-3 rounded-xl bg-white/8 hover:bg-white/14 text-xs font-semibold text-[#C9C3D1] flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <ShieldOff className="w-3.5 h-3.5" />
                          Remove Admin
                        </button>
                      )}

                      {perms.manageBan && !isOwnerRow && (
                        <button
                          onClick={() => handleToggleBan(p)}
                          disabled={busyId === p.uid}
                          className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-50 ${
                            p.banned
                              ? 'bg-[#2EC4B6]/15 hover:bg-[#2EC4B6]/25 text-[#7AE5DB]'
                              : 'bg-[#F45B69]/15 hover:bg-[#F45B69]/25 text-[#FFB3BB]'
                          }`}
                        >
                          <Ban className="w-3.5 h-3.5" />
                          {p.banned ? 'Unban' : 'Ban'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      )}

      {/* ROOMS MODERATION & RANKING POINTS */}
      {section === 'rooms' && (
        <div className="rounded-3xl bg-[#24191F] divide-y divide-white/6 overflow-hidden">
          {rooms.length === 0 ? (
            <p className="p-10 text-center text-sm text-[#A9A4B2]">No rooms created yet.</p>
          ) : (
            [...rooms]
              .sort((a, b) => (b.charmTotal || 0) - (a.charmTotal || 0))
              .map((r, idx) => {
                const live = liveCounts[r.roomId];
                return (
                  <div
                    key={r.roomId}
                    className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#F7F5F0] truncate">
                        #{idx + 1} · {r.title} · {r.status === 'active' ? 'Open' : 'Closed'}
                        {r.isOwnerPinned ? ' · Pinned' : ''}
                      </p>
                      <p className="text-xs text-[#A9A4B2] mt-0.5 tabular-nums">
                        Host {r.hostName} · {r.category} ·{' '}
                        <strong className="text-[#F5B731]">{r.charmTotal.toLocaleString()}</strong> Charm ·{' '}
                        {live?.speakers || 0} speaking / {live?.listeners || 0} listening
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        onClick={() => {
                          setRoomTarget(r);
                          setRoomCharmInput(String(r.charmTotal || 0));
                        }}
                        className="min-h-[38px] px-3.5 rounded-xl bg-[#F5B731]/15 hover:bg-[#F5B731]/25 text-xs font-semibold text-[#F5B731] cursor-pointer"
                      >
                        Edit Points / Rank
                      </button>
                      {isSuperAdmin && (
                        <button
                          onClick={() => handleToggleRoomPin(r)}
                          disabled={busyId === r.roomId}
                          className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-50 ${
                            r.isOwnerPinned
                              ? 'bg-[#38BDF8]/20 text-[#7DD3FC]'
                              : 'bg-white/8 text-[#C9C3D1]'
                          }`}
                        >
                          <Pin className="w-3.5 h-3.5" />
                          {r.isOwnerPinned ? 'Unpin' : 'Pin Top'}
                        </button>
                      )}
                      {r.status === 'active' && (
                        <button
                          onClick={() => onEnterRoom(r)}
                          className="min-h-[38px] px-3.5 rounded-xl bg-white/8 hover:bg-white/14 text-xs font-medium text-[#F7F5F0] cursor-pointer"
                        >
                          Enter
                        </button>
                      )}
                      <button
                        onClick={() => handleToggleRoomStatus(r)}
                        disabled={busyId === r.roomId}
                        className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50 ${
                          r.status === 'active'
                            ? 'bg-[#F45B69]/15 hover:bg-[#F45B69]/25 text-[#FFB3BB]'
                            : 'bg-[#2EC4B6]/15 hover:bg-[#2EC4B6]/25 text-[#7AE5DB]'
                        }`}
                      >
                        {r.status === 'active' ? 'Close Room' : 'Reopen'}
                      </button>
                    </div>
                  </div>
                );
              })
          )}
        </div>
      )}

      {/* FAMILIES CONTROL SECTION */}
      {section === 'families' && (
        <div className="rounded-3xl bg-[#24191F] divide-y divide-white/6 overflow-hidden">
          {families.length === 0 ? (
            <p className="p-10 text-center text-sm text-[#A9A4B2]">
              Abhi koi family cloud me synced nahi hai. Jab koi user Family banayega tab wo yahan control ke liye dikhegi.
            </p>
          ) : (
            families.map((f, idx) => (
              <div
                key={f.familyId}
                className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="min-w-0 space-y-1">
                  <p className="text-sm font-bold text-[#F7F5F0] truncate">
                    #{idx + 1} · {f.name} [{f.tag}] · ID {f.familyId} · Lv.{f.level}
                  </p>
                  <p className="text-xs text-[#A9A4B2] tabular-nums">
                    Leader: {f.leaderName} · Weekly Activeness:{' '}
                    <strong className="text-[#F5B731]">{f.weeklyActiveness.toLocaleString()}</strong> · Activeness:{' '}
                    {f.activeness.toLocaleString()} · Fund: {f.treasuryCoins.toLocaleString()} · Silver:{' '}
                    {f.familyCoins.toLocaleString()} · Barrier: {f.barrier}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => {
                      setFamilyTarget(f);
                      setFamLevelInput(String(f.level));
                      setFamActInput(String(f.activeness));
                      setFamWeeklyInput(String(f.weeklyActiveness));
                      setFamGrowthInput(String(f.growthPoints));
                      setFamFundInput(String(f.treasuryCoins));
                      setFamSilverInput(String(f.familyCoins));
                      setFamBarrierInput(String(f.barrier));
                    }}
                    className="min-h-[38px] px-3.5 rounded-xl bg-[#F5B731]/15 hover:bg-[#F5B731]/25 text-xs font-semibold text-[#F5B731] cursor-pointer"
                  >
                    Edit Family Points
                  </button>
                  <button
                    onClick={() => handleDeleteFamily(f)}
                    disabled={busyId === f.familyId}
                    className="min-h-[38px] px-3 rounded-xl bg-[#F45B69]/15 hover:bg-[#F45B69]/25 text-xs font-semibold text-[#FFB3BB] flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* CHAT REPORTS MODERATION SECTION */}
      {section === 'reports' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {(['all', 'open', 'resolved', 'dismissed'] as const).map((statusKey) => (
                <button
                  key={statusKey}
                  type="button"
                  onClick={() => setReportFilter(statusKey)}
                  className={`min-h-[36px] px-3.5 rounded-xl text-xs font-bold capitalize cursor-pointer ${
                    reportFilter === statusKey
                      ? 'bg-[#F5B731] text-[#140E07]'
                      : 'bg-[#24191F] text-[#C9C3D1] hover:text-[#F7F5F0]'
                  }`}
                >
                  {statusKey}
                </button>
              ))}
            </div>
            <span className="text-xs text-[#A9A4B2]">
              Showing {filteredReports.length} report{filteredReports.length === 1 ? '' : 's'}
            </span>
          </div>

          <div className="rounded-3xl bg-[#24191F] divide-y divide-white/6 overflow-hidden">
            {filteredReports.length === 0 ? (
              <p className="p-10 text-center text-sm text-[#A9A4B2]">
                No chat reports in this view.
              </p>
            ) : (
              filteredReports.map((rep) => {
                const targetPlayer = rep.targetUid
                  ? players.find((p) => p.uid === rep.targetUid)
                  : undefined;
                return (
                  <div key={rep.reportId} className="p-5 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase ${
                              rep.status === 'open'
                                ? 'bg-[#F45B69]/20 text-[#FFB3BB]'
                                : rep.status === 'resolved'
                                  ? 'bg-[#22C55E]/20 text-[#86EFAC]'
                                  : 'bg-white/10 text-[#C9C3D1]'
                            }`}
                          >
                            {rep.status}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-white/8 text-[10px] font-bold uppercase text-[#FDE68A]">
                            {rep.source}
                          </span>
                          <span className="text-[11px] text-[#A9A4B2]">
                            {new Date(rep.createdAt).toLocaleString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                        <p className="text-xs font-bold text-[#F7F5F0]">
                          Reporter: {rep.reporterName} ({rep.reporterUid.slice(0, 8)}…)
                          {rep.targetName ? ` → Target: ${rep.targetName}` : ''}
                          {rep.roomId ? ` · Room ${rep.roomId}` : ''}
                        </p>
                        <p className="text-xs text-[#FFB3BB] font-semibold">
                          Reason: {rep.reason}
                        </p>
                        <div className="rounded-xl bg-[#160F15] border border-white/8 px-3 py-2 text-xs text-[#E7E2EB] break-words">
                          &ldquo;{rep.messageText}&rdquo;
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {rep.status !== 'resolved' && (
                          <button
                            type="button"
                            onClick={() => handleUpdateReport(rep, 'resolved')}
                            disabled={busyId === rep.reportId}
                            className="min-h-[36px] px-3 rounded-xl bg-[#22C55E]/20 hover:bg-[#22C55E]/30 text-[#86EFAC] text-xs font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                          >
                            <Check className="w-3.5 h-3.5" />
                            Resolve
                          </button>
                        )}
                        {rep.status !== 'dismissed' && (
                          <button
                            type="button"
                            onClick={() => handleUpdateReport(rep, 'dismissed')}
                            disabled={busyId === rep.reportId}
                            className="min-h-[36px] px-3 rounded-xl bg-white/10 hover:bg-white/15 text-[#C9C3D1] text-xs font-bold cursor-pointer disabled:opacity-50"
                          >
                            Dismiss
                          </button>
                        )}
                        {rep.status !== 'open' && (
                          <button
                            type="button"
                            onClick={() => handleUpdateReport(rep, 'open')}
                            disabled={busyId === rep.reportId}
                            className="min-h-[36px] px-3 rounded-xl bg-[#F5B731]/15 hover:bg-[#F5B731]/25 text-[#FDE68A] text-xs font-bold cursor-pointer disabled:opacity-50"
                          >
                            Reopen
                          </button>
                        )}
                        {perms.manageBan &&
                          targetPlayer &&
                          targetPlayer.email?.toLowerCase() !== SUPER_ADMIN_EMAIL.toLowerCase() && (
                            <button
                              type="button"
                              onClick={() => handleToggleBan(targetPlayer)}
                              disabled={busyId === targetPlayer.uid}
                              className={`min-h-[36px] px-3 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50 ${
                                targetPlayer.banned
                                  ? 'bg-[#2EC4B6]/15 text-[#7AE5DB]'
                                  : 'bg-[#F45B69]/20 text-[#FFB3BB]'
                              }`}
                            >
                              <Ban className="w-3.5 h-3.5" />
                              {targetPlayer.banned ? 'Unban Target' : 'Ban Target'}
                            </button>
                          )}
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        value={reportNoteMap[rep.reportId] ?? rep.adminNote ?? ''}
                        onChange={(e) =>
                          setReportNoteMap((prev) => ({
                            ...prev,
                            [rep.reportId]: e.target.value,
                          }))
                        }
                        maxLength={240}
                        placeholder="Optional moderation note..."
                        className="flex-1 min-h-[38px] px-3 rounded-xl bg-[#140E12] border border-white/10 text-xs text-[#F7F5F0] placeholder-[#6F6A7A] focus:outline-none focus:ring-1 focus:ring-[#F5B731]"
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      )}

      {/* SERVER & CONNECTION ERROR MONITOR SECTION */}
      {section === 'monitor' && (
        <section className="space-y-4">
          <div className="rounded-3xl bg-[#24191F] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#F7F5F0] flex items-center gap-2">
                <Server className="w-4 h-4 text-[#2EC4B6]" />
                Live Voice, WebRTC &amp; Connection Telemetry
              </h2>
              <p className="text-xs text-[#A9A4B2] mt-0.5">
                Server health, active WebRTC P2P pairs, TURN relay status, and recent WebSocket/Firestore/Client errors.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={runIceConnectivityTest}
                disabled={iceProbe?.running}
                className="min-h-[40px] px-4 rounded-xl bg-emerald-500/20 border border-emerald-400/35 hover:bg-emerald-500/30 text-emerald-200 text-xs font-bold flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Wifi className={`w-3.5 h-3.5 ${iceProbe?.running ? 'animate-pulse' : ''}`} />
                {iceProbe?.running ? 'Testing ICE...' : 'Test Voice ICE / TURN'}
              </button>
              <button
                type="button"
                onClick={loadMonitor}
                disabled={monitorLoading}
                className="min-h-[40px] px-4 rounded-xl bg-[#F5B731] text-[#140E07] text-xs font-extrabold flex items-center gap-2 cursor-pointer disabled:opacity-50 shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${monitorLoading ? 'animate-spin' : ''}`} />
                Refresh Telemetry
              </button>
            </div>
          </div>

          {iceProbe?.done && (
            <div className="rounded-2xl bg-[#1C141A] border border-white/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              {iceProbe.error ? (
                <span className="text-[#FFB3BB]">{iceProbe.error}</span>
              ) : (
                <>
                  <div className="space-y-0.5">
                    <p className="font-bold text-[#F7F5F0]">
                      WebRTC ICE Diagnostic:{' '}
                      <span className={iceProbe.relayCount > 0 ? 'text-emerald-300' : 'text-[#FDE68A]'}>
                        {iceProbe.relayCount > 0
                          ? 'TURN Relay Verified (4G/5G NAT Ready)'
                          : iceProbe.srflxCount > 0
                            ? 'STUN P2P + WebSocket Relay Ready'
                            : 'Local Host + WebSocket Relay Active'}
                      </span>
                    </p>
                    <p className="text-[11px] text-[#A9A4B2] tabular-nums">
                      Candidates: {iceProbe.hostCount} host · {iceProbe.srflxCount} STUN (srflx) · {iceProbe.relayCount} TURN (relay)
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold shrink-0 ${
                      iceProbe.hasTurn
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/35'
                        : 'bg-amber-500/20 text-amber-200 border border-amber-400/35'
                    }`}
                  >
                    {iceProbe.hasTurn ? 'TURN Env Set' : 'No TURN Env (Using WS Relay Fallback)'}
                  </span>
                </>
              )}
            </div>
          )}

          {monitorError && (
            <div className="rounded-2xl bg-[#F45B69]/15 px-4 py-3 text-xs text-[#FFC4CB] flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              {monitorError}
            </div>
          )}

          {monitorData && (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="rounded-2xl bg-[#24191F] p-4 space-y-1">
                  <p className="text-[11px] text-[#A9A4B2]">Uptime / RAM</p>
                  <p className="font-display text-xl font-bold text-[#F7F5F0] tabular-nums">
                    {Math.floor(monitorData.uptimeSec / 60)}m · {monitorData.memoryMb} MB
                  </p>
                </div>
                <div className="rounded-2xl bg-[#24191F] p-4 space-y-1">
                  <p className="text-[11px] text-[#A9A4B2]">Voice Participants / Lobby</p>
                  <p className="font-display text-xl font-bold text-[#2EC4B6] tabular-nums">
                    {monitorData.totalRoomParticipants} / {monitorData.activeLobbyUsers}
                  </p>
                </div>
                <div className="rounded-2xl bg-[#24191F] p-4 space-y-1">
                  <p className="text-[11px] text-[#A9A4B2] flex items-center gap-1">
                    <Wifi className="w-3 h-3 text-[#86EFAC]" />
                    WebRTC P2P Pairs / TURN
                  </p>
                  <p className="font-display text-xl font-bold text-[#86EFAC] tabular-nums">
                    {monitorData.totalP2pPairs} · {monitorData.turnConfigured ? 'TURN Ready' : 'STUN Only'}
                  </p>
                </div>
                <div className="rounded-2xl bg-[#24191F] p-4 space-y-1">
                  <p className="text-[11px] text-[#A9A4B2]">WS / Client / Signals</p>
                  <p className="font-display text-xl font-bold text-[#F5B731] tabular-nums">
                    {monitorData.counters.wsErrorCount} / {monitorData.counters.clientErrorCount} /{' '}
                    {monitorData.counters.webrtcSignalCount}
                  </p>
                </div>
              </div>

              {!monitorData.turnConfigured && (
                <div className="rounded-3xl bg-[#24191F] border border-[#F5B731]/25 p-4 space-y-2">
                  <p className="text-xs font-extrabold text-[#FDE68A]">
                    Strict Mobile Network ke liye Optional TURN Setup (AI Studio Secrets)
                  </p>
                  <p className="text-[11px] text-[#C9C3D1] leading-relaxed">
                    Abhi STUN + WebSocket Audio Relay automatic chal raha hai. Agar aap Metered ya Coturn ka TURN server add karna chahein, to AI Studio ke <strong>Secrets</strong> panel me yeh 3 keys add karein:
                  </p>
                  <div className="flex flex-wrap gap-2 text-[11px] font-mono">
                    <span className="px-2.5 py-1 rounded-lg bg-[#140E12] border border-white/10 text-emerald-300">
                      TURN_URL
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-[#140E12] border border-white/10 text-emerald-300">
                      TURN_USERNAME
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-[#140E12] border border-white/10 text-emerald-300">
                      TURN_CREDENTIAL
                    </span>
                  </div>
                </div>
              )}

              {/* Active Voice Rooms */}
              <div className="rounded-3xl bg-[#24191F] overflow-hidden">
                <div className="px-5 py-3.5 border-b border-white/8 text-xs font-bold text-[#F7F5F0]">
                  Active Socket Voice Rooms ({monitorData.rooms.length})
                </div>
                {monitorData.rooms.length === 0 ? (
                  <p className="p-6 text-xs text-[#A9A4B2] text-center">
                    No active live voice room socket sessions right now.
                  </p>
                ) : (
                  <div className="divide-y divide-white/6">
                    {monitorData.rooms.map((rm) => (
                      <div key={rm.roomId} className="px-5 py-3 flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#F7F5F0] truncate">
                          {rm.roomId} · <span className="text-[#A9A4B2] uppercase">{rm.mode}</span>
                        </span>
                        <span className="text-[#2EC4B6] font-bold tabular-nums">
                          {rm.participants} online · {rm.seated} seated · {rm.p2pPairs} P2P
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Recent Error Log */}
              <div className="rounded-3xl bg-[#24191F] overflow-hidden">
                <div className="px-5 py-3.5 border-b border-white/8 text-xs font-bold text-[#F7F5F0]">
                  Recent Connection &amp; Server Errors ({monitorData.recentErrors.length})
                </div>
                {monitorData.recentErrors.length === 0 ? (
                  <p className="p-6 text-xs text-[#86EFAC] text-center">
                    Zero server/client errors recorded in current session.
                  </p>
                ) : (
                  <div className="divide-y divide-white/6">
                    {monitorData.recentErrors.map((errItem) => (
                      <div key={errItem.id} className="px-5 py-3 space-y-1 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2 py-0.5 rounded bg-[#F45B69]/20 text-[#FFB3BB] text-[10px] font-extrabold uppercase">
                            {errItem.source}
                          </span>
                          <span className="font-mono text-[11px] text-[#FDE68A]">{errItem.code}</span>
                          {errItem.roomId && (
                            <span className="text-[11px] text-[#A9A4B2]">Room: {errItem.roomId}</span>
                          )}
                          <span className="text-[11px] text-[#A9A4B2] ml-auto">
                            {new Date(errItem.ts).toLocaleTimeString('en-IN')}
                          </span>
                        </div>
                        <p className="text-[#E7E2EB] break-words">{errItem.message}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </section>
      )}

      {/* LIVE SYNC, TOP-UP CONTROL & AUTO UPDATE SECTION */}
      {section === 'system' && (
        <section className="space-y-6">
          {/* Top-Up ON/OFF Switch */}
          <div className={`rounded-3xl bg-[#24191F] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border ${topUpEnabled ? 'border-emerald-400/30' : 'border-[#F45B69]/35'}`}>
            <div className="space-y-1">
              <h2 className="text-base font-bold text-[#F7F5F0] flex items-center gap-2">
                <Power className={`w-4 h-4 ${topUpEnabled ? 'text-emerald-400' : 'text-[#F45B69]'}`} />
                Coin Top-Up &amp; VIP Purchase ({topUpEnabled ? 'ON' : 'OFF'})
              </h2>
              <p className="text-xs text-[#A9A4B2] leading-relaxed max-w-xl">
                {topUpEnabled
                  ? 'Abhi sabhi users wallet se coin recharge (Top-Up) aur VIP purchase kar sakte hain. Sabke liye band karne ke liye OFF karein.'
                  : 'Coin Top-Up aur VIP purchase abhi sabhi users ke liye band (OFF) hai. Koi bhi user top-up nahi kar sakta — sirf Super Admin panel se coin/VIP de sakte hain ya ise wapas ON kar sakte hain.'}
              </p>
            </div>
            {isSuperAdmin ? (
              <button
                type="button"
                onClick={handleToggleTopUp}
                disabled={busyId === 'topup_toggle'}
                className={`min-h-[44px] px-5 rounded-xl text-xs font-extrabold flex items-center gap-2 shrink-0 cursor-pointer disabled:opacity-50 ${
                  topUpEnabled
                    ? 'bg-[#F45B69] hover:bg-[#DC2626] text-white'
                    : 'bg-emerald-500 hover:bg-emerald-600 text-[#052014]'
                }`}
              >
                <Power className="w-4 h-4" />
                {busyId === 'topup_toggle'
                  ? 'Updating...'
                  : topUpEnabled
                    ? 'Turn Top-Up & VIP OFF'
                    : 'Turn Top-Up & VIP ON'}
              </button>
            ) : (
              <span className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 ${topUpEnabled ? 'bg-emerald-500/15 text-emerald-300' : 'bg-[#F45B69]/15 text-[#FFB3BB]'}`}>
                {topUpEnabled ? 'ON (Owner Controlled)' : 'OFF (Owner Controlled)'}
              </span>
            )}
          </div>

          {isSuperAdmin && (
            <div className="rounded-3xl bg-[#24191F] p-5 sm:p-6 space-y-4 border border-[#F45B69]/35">
              <div className="space-y-1">
                <h2 className="text-base font-bold text-[#F45B69] flex items-center gap-2">
                  <Trash2 className="w-4 h-4 text-[#F45B69]" />
                  Remove All Rooms &amp; Reset All Charm to 0
                </h2>
                <p className="text-xs text-[#A9A4B2] leading-relaxed">
                  Sabhi users ke rooms close kar do aur sabhi users ka charm, daily/yesterday charm, aur VIP growth points 0 kar do (aapka aur sabka).
                </p>
              </div>
              {confirmSimpleReset ? (
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleResetAllRoomsAndCharm}
                    disabled={busyId === 'reset_all'}
                    className="min-h-[44px] px-5 rounded-xl bg-gradient-to-r from-[#F45B69] to-[#DC2626] text-white text-xs font-extrabold flex items-center gap-2 cursor-pointer disabled:opacity-50 shadow-lg"
                  >
                    <Trash2 className="w-4 h-4" />
                    {busyId === 'reset_all' ? 'Resetting All...' : 'Confirm Close Rooms & Reset Charm'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmSimpleReset(false)}
                    disabled={busyId === 'reset_all'}
                    className="min-h-[44px] px-4 rounded-xl bg-white/10 text-[#E7E2EB] text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmSimpleReset(true)}
                  disabled={busyId === 'reset_all'}
                  className="min-h-[44px] px-5 rounded-xl bg-gradient-to-r from-[#F45B69] to-[#DC2626] text-white text-xs font-extrabold flex items-center gap-2 cursor-pointer disabled:opacity-50 shadow-lg"
                >
                  <Trash2 className="w-4 h-4" />
                  {busyId === 'reset_all' ? 'Resetting All...' : 'Remove All Rooms & Reset All Charm to 0'}
                </button>
              )}
            </div>
          )}

          {isSuperAdmin && (
            <div className="rounded-3xl bg-gradient-to-br from-[#2B1218] to-[#1A0D12] p-5 sm:p-6 space-y-4 border border-red-500/50 shadow-xl">
              <div className="space-y-1.5">
                <h2 className="text-base font-extrabold text-red-400 flex items-center gap-2">
                  <RotateCcw className="w-4 h-4 text-red-400" />
                  Master Reset All (Ek Click me Sab Reset)
                </h2>
                <p className="text-xs text-[#D6C5CC] leading-relaxed">
                  Ye option sirf Super Admin ke liye hai. Ek baar me sabhi users ka data fresh start par reset ho jayega:
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
                  {['Charms → 0', 'Rankings → 0', 'Coins → 0', 'Levels & VIP → Reset', 'All Rooms → Deleted', 'All Families → Deleted'].map((item) => (
                    <div
                      key={item}
                      className="px-2.5 py-1.5 rounded-xl bg-red-500/12 border border-red-500/25 text-[11px] font-bold text-red-200"
                    >
                      {item}
                    </div>
                  ))}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setMasterResetText('');
                  setMasterResetOpen(true);
                }}
                disabled={busyId === 'master_reset'}
                className="min-h-[46px] px-5 rounded-xl bg-gradient-to-r from-red-600 to-rose-700 hover:from-red-500 hover:to-rose-600 text-white text-xs font-extrabold flex items-center gap-2 cursor-pointer disabled:opacity-50 shadow-lg"
              >
                <RotateCcw className="w-4 h-4" />
                {busyId === 'master_reset' ? 'Resetting Everything...' : 'Reset All (Charms, Ranking, Coin, Level, Room, Family)'}
              </button>
            </div>
          )}

          {perms.manageSystem && (
            <div className="rounded-3xl bg-[#24191F] p-5 sm:p-6 space-y-4">
              <div className="space-y-1">
                <h2 className="text-base font-bold text-[#F7F5F0] flex items-center gap-2">
                  <Rocket className="w-4 h-4 text-[#F5B731]" />
                  Push Live Update to Other Phones
                </h2>
                <p className="text-xs text-[#A9A4B2] leading-relaxed">
                  Coins, Rankings aur Points real-time me sabhi phones par bina reload ke update hote hain. Agar koi purana phone ya version hold kar raha ho, toh neeche button dabakar turant sabhi connected phones ko auto-refresh/update signal bhej sakte hain.
                </p>
              </div>

              <form onSubmit={handlePushLiveUpdate} className="space-y-3 max-w-lg">
                <div className="space-y-1">
                  <label className="text-xs text-[#C9C3D1]" htmlFor="live-announce">
                    Optional Live Notice (Sabhi users ko dikhega)
                  </label>
                  <input
                    id="live-announce"
                    value={announcementInput}
                    onChange={(e) => setAnnouncementInput(e.target.value)}
                    maxLength={240}
                    placeholder="e.g., New Lio Play update live hai!"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#140E12] border border-white/10 text-sm text-[#F7F5F0] placeholder-[#6F6A7A] focus:outline-none focus:ring-1 focus:ring-[#F5B731]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={busyId === 'push_update'}
                  className="min-h-[44px] px-5 rounded-xl bg-[#F5B731] text-[#140E07] text-xs font-extrabold flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <Rocket className="w-4 h-4" />
                  {busyId === 'push_update'
                    ? 'Syncing...'
                    : 'Push Live Update to All Phones'}
                </button>
              </form>
            </div>
          )}
        </section>
      )}

      {/* ADMINS SECTION */}
      {section === 'admins' && (
        <section className="space-y-5">
          {isSuperAdmin && (
            <form
              onSubmit={handleManualAddAdmin}
              className="rounded-3xl bg-[#24191F] p-5 space-y-3"
            >
              <h2 className="text-sm font-semibold text-[#F7F5F0] flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-[#F5B731]" />
                Add Admin by User UID
              </h2>
              <p className="text-xs text-[#A9A4B2]">
                Tip: Players tab se kisi bhi player ko direct &ldquo;Make Admin&rdquo; button se admin bana sakte hain, ya yahan UID paste karein.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  value={newAdminUid}
                  onChange={(e) => setNewAdminUid(e.target.value)}
                  placeholder="Player UID"
                  className="min-h-[42px] px-3.5 rounded-xl bg-[#160F15] text-sm text-[#F7F5F0] placeholder-[#6F6A7A] focus:outline-none focus:ring-1 focus:ring-[#F5B731]"
                />
                <input
                  value={newAdminName}
                  onChange={(e) => setNewAdminName(e.target.value)}
                  placeholder="Display Name"
                  className="min-h-[42px] px-3.5 rounded-xl bg-[#160F15] text-sm text-[#F7F5F0] placeholder-[#6F6A7A] focus:outline-none focus:ring-1 focus:ring-[#F5B731]"
                />
                <button
                  type="submit"
                  disabled={busyId === 'manual_admin'}
                  className="min-h-[42px] rounded-xl bg-[#F5B731] text-[#140E07] text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  Grant Admin Access
                </button>
              </div>
            </form>
          )}

          <div className="rounded-3xl bg-[#24191F] divide-y divide-white/6 overflow-hidden">
            <div className="p-5 flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-[#F5B731]">
                  Super Admin (Owner)
                </p>
                <p className="text-xs text-[#A9A4B2]">{SUPER_ADMIN_EMAIL}</p>
              </div>
              <span className="text-xs text-[#F5B731] font-medium">Full Control</span>
            </div>

            {admins.length === 0 ? (
              <p className="p-6 text-xs text-[#A9A4B2] text-center">
                No extra admins assigned yet.
              </p>
            ) : (
              admins.map((a) => {
                const aPerms: AdminPermissions = {
                  ...DEFAULT_SUB_ADMIN_PERMISSIONS,
                  ...(a.permissions ?? {}),
                };
                const activeMeta = PERMISSION_META.filter((m) => aPerms[m.key]);
                return (
                  <div
                    key={a.uid}
                    className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="min-w-0 space-y-2">
                      <div>
                        <p className="text-sm font-semibold text-[#F7F5F0] truncate">
                          {a.displayName}
                        </p>
                        <p className="text-xs text-[#A9A4B2] truncate">
                          {a.email || a.uid}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {activeMeta.length === 0 ? (
                          <span className="px-2 py-0.5 rounded-md bg-white/8 text-[10px] font-semibold text-[#A9A4B2]">
                            No tasks assigned
                          </span>
                        ) : (
                          activeMeta.map((m) => (
                            <span
                              key={m.key}
                              className="px-2 py-0.5 rounded-md bg-[#F5B731]/15 border border-[#F5B731]/25 text-[10px] font-bold text-[#FDE68A]"
                            >
                              {m.short}
                            </span>
                          ))
                        )}
                      </div>
                    </div>
                    {isSuperAdmin && (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditAdminPermsModal(a)}
                          disabled={busyId === a.uid}
                          className="min-h-[38px] px-3.5 rounded-xl bg-[#38BDF8]/15 hover:bg-[#38BDF8]/25 text-xs font-semibold text-[#7DD3FC] flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <SlidersHorizontal className="w-3.5 h-3.5" />
                          Authority
                        </button>
                        <button
                          onClick={() => handleRevokeAdmin(a.uid, a.displayName)}
                          disabled={busyId === a.uid}
                          className="min-h-[38px] px-3.5 rounded-xl bg-[#F45B69]/15 hover:bg-[#F45B69]/25 text-xs font-semibold text-[#FFB3BB] flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Remove
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </section>
      )}

      {/* GIFTS FEED */}
      {section === 'gifts' && (
        <div className="rounded-3xl bg-[#24191F] divide-y divide-white/6 overflow-hidden">
          {gifts.length === 0 ? (
            <p className="p-10 text-center text-sm text-[#A9A4B2]">No gifts sent yet.</p>
          ) : (
            gifts.map((g) => (
              <div key={g.giftId} className="p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <GiftIcon giftId={g.giftTypeId} size="sm" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#F7F5F0] truncate">
                      {g.senderName} → {g.recipientName}: {g.giftName} ×{g.quantity}
                    </p>
                    <p className="text-[11px] text-[#A9A4B2] tabular-nums">
                      {new Date(g.createdAt).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}{' '}
                      · -{g.coinCost.toLocaleString()} Lio Coin
                    </p>
                  </div>
                </div>
                <span className="text-xs font-semibold text-[#F45B69] flex items-center gap-1 tabular-nums shrink-0">
                  <Sparkles className="w-3 h-3" />+{g.charmAwarded.toLocaleString()}
                </span>
              </div>
            ))
          )}
        </div>
      )}

      {/* Player Coins / Ranking / Points / Gifts Modal */}
      {adjustTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setAdjustTarget(null)}
        >
          <form
            onSubmit={handleSubmitAdjust}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-3xl bg-[#22171D] border border-[#D4A14E]/35 p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-lg font-bold text-[#F7F5F0]">
                  Control {adjustTarget.displayName}
                </h3>
                <p className="text-xs text-[#A9A4B2] tabular-nums">
                  {adjustTarget.coins.toLocaleString()} Lio Coin ·{' '}
                  {adjustTarget.charmPoints.toLocaleString()} pts (Lv.{adjustTarget.charmLevel})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAdjustTarget(null)}
                aria-label="Close"
                className="min-h-[38px] min-w-[38px] rounded-xl bg-white/8 flex items-center justify-center text-[#A9A4B2] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {(perms.manageCoins || perms.manageRank) && (
              <>
                {/* Mode Switch */}
                <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#140E12]">
                  <button
                    type="button"
                    onClick={() => {
                      setAdjustMode('delta');
                      setCoinInput('500');
                      setCharmInput('0');
                    }}
                    className={`py-2 rounded-lg text-xs font-bold cursor-pointer ${
                      adjustMode === 'delta'
                        ? 'bg-[#F5B731] text-[#140E07]'
                        : 'text-[#A9A4B2]'
                    }`}
                  >
                    Add / Subtract (+ / -)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAdjustMode('exact');
                      setCoinInput(String(adjustTarget.coins));
                      setCharmInput(String(adjustTarget.charmPoints));
                    }}
                    className={`py-2 rounded-lg text-xs font-bold cursor-pointer ${
                      adjustMode === 'exact'
                        ? 'bg-[#F5B731] text-[#140E07]'
                        : 'text-[#A9A4B2]'
                    }`}
                  >
                    Set Exact Total
                  </button>
                </div>

                {/* Quick Coin Presets */}
                {perms.manageCoins && (
                  <div className="space-y-1.5">
                    <span className="text-[11px] font-semibold text-[#A9A4B2]">Quick Lio Coin Presets</span>
                    <div className="grid grid-cols-6 gap-1.5">
                      {[500, 5000, 50000, 1000000, 50000000, -50000].map((amt) => (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => {
                            if (adjustMode === 'delta') {
                              setCoinInput(String(amt));
                            } else {
                              setCoinInput(String(Math.max(0, adjustTarget.coins + amt)));
                            }
                          }}
                          className={`py-1.5 rounded-lg text-[10px] font-extrabold cursor-pointer ${
                            amt > 0
                              ? 'bg-[#22C55E]/15 text-[#86EFAC]'
                              : 'bg-[#F45B69]/15 text-[#FFB3BB]'
                          }`}
                        >
                          {amt > 0
                            ? `+${amt >= 1000000 ? `${amt / 1000000}M` : amt >= 1000 ? `${amt / 1000}K` : amt}`
                            : `${amt <= -1000000 ? `${amt / 1000000}M` : amt <= -1000 ? `${amt / 1000}K` : amt}`}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  {perms.manageCoins && (
                    <div className={`space-y-1 ${!perms.manageRank ? 'col-span-2' : ''}`}>
                      <label className="text-xs text-[#C9C3D1]" htmlFor="adj-coins">
                        {adjustMode === 'exact' ? 'Exact Lio Coin' : 'Lio Coin (+ / -)'}
                      </label>
                      <input
                        id="adj-coins"
                        type="number"
                        value={coinInput}
                        onChange={(e) => setCoinInput(e.target.value)}
                        className="w-full min-h-[42px] px-3 rounded-xl bg-[#140E12] text-sm text-[#F7F5F0] tabular-nums focus:outline-none focus:ring-1 focus:ring-[#F5B731]"
                      />
                    </div>
                  )}
                  {perms.manageRank && (
                    <div className={`space-y-1 ${!perms.manageCoins ? 'col-span-2' : ''}`}>
                      <label className="text-xs text-[#C9C3D1]" htmlFor="adj-charm">
                        {adjustMode === 'exact' ? 'Exact Rank Points' : 'Rank / Charm (+ / -)'}
                      </label>
                      <input
                        id="adj-charm"
                        type="number"
                        value={charmInput}
                        onChange={(e) => setCharmInput(e.target.value)}
                        className="w-full min-h-[42px] px-3 rounded-xl bg-[#140E12] text-sm text-[#F7F5F0] tabular-nums focus:outline-none focus:ring-1 focus:ring-[#F5B731]"
                      />
                    </div>
                  )}
                </div>

                {perms.manageRank && (
                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="space-y-1">
                      <label className="text-[11px] text-[#C9C3D1]" htmlFor="adj-lvl">
                        Level (1-100)
                      </label>
                      <input
                        id="adj-lvl"
                        type="number"
                        min={1}
                        max={100}
                        placeholder={`Auto (${adjustTarget.charmLevel})`}
                        value={levelInput}
                        onChange={(e) => setLevelInput(e.target.value)}
                        className="w-full min-h-[40px] px-2.5 rounded-xl bg-[#140E12] text-xs text-[#F7F5F0] tabular-nums focus:outline-none focus:ring-1 focus:ring-[#F5B731]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] text-[#C9C3D1]" htmlFor="adj-sent">
                        Gifts Sent
                      </label>
                      <input
                        id="adj-sent"
                        type="number"
                        min={0}
                        value={giftsSentInput}
                        onChange={(e) => setGiftsSentInput(e.target.value)}
                        className="w-full min-h-[40px] px-2.5 rounded-xl bg-[#140E12] text-xs text-[#F7F5F0] tabular-nums focus:outline-none focus:ring-1 focus:ring-[#F5B731]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] text-[#C9C3D1]" htmlFor="adj-recv">
                        Gifts Recv
                      </label>
                      <input
                        id="adj-recv"
                        type="number"
                        min={0}
                        value={giftsReceivedInput}
                        onChange={(e) => setGiftsReceivedInput(e.target.value)}
                        className="w-full min-h-[40px] px-2.5 rounded-xl bg-[#140E12] text-xs text-[#F7F5F0] tabular-nums focus:outline-none focus:ring-1 focus:ring-[#F5B731]"
                      />
                    </div>
                  </div>
                )}
              </>
            )}

            {/* VIP Status & Level Control Section */}
            {perms.manageVip && (
              <div className="rounded-2xl bg-[#1C1218] border border-[#F5B731]/30 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#F5B731] flex items-center gap-1.5">
                    <Crown className="w-4 h-4 text-[#F5B731]" />
                    VIP Status &amp; Level Control
                  </span>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={vipActiveInput}
                      onChange={(e) => setVipActiveInput(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-9 h-5 bg-[#33252E] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#F5B731]"></div>
                    <span className="ml-2 text-xs font-bold text-[#F7F5F0]">
                      {vipActiveInput ? 'VIP Active' : 'No VIP'}
                    </span>
                  </label>
                </div>

                {vipActiveInput && (
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div className="space-y-1">
                      <label className="text-[11px] text-[#C9C3D1]" htmlFor="adj-vip-lvl">
                        VIP Level (1 - 12)
                      </label>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setVipLevelInput(String(Math.max(1, Number(vipLevelInput || 1) - 1)))}
                          className="w-9 h-10 rounded-xl bg-[#2C1D26] text-[#F5B731] font-bold text-sm flex items-center justify-center cursor-pointer hover:bg-[#3D2634]"
                        >
                          -
                        </button>
                        <input
                          id="adj-vip-lvl"
                          type="number"
                          min={1}
                          max={12}
                          value={vipLevelInput}
                          onChange={(e) => setVipLevelInput(e.target.value)}
                          className="w-full h-10 text-center rounded-xl bg-[#140E12] text-sm font-bold text-[#F5B731] tabular-nums focus:outline-none focus:ring-1 focus:ring-[#F5B731]"
                        />
                        <button
                          type="button"
                          onClick={() => setVipLevelInput(String(Math.min(12, Number(vipLevelInput || 1) + 1)))}
                          className="w-9 h-10 rounded-xl bg-[#2C1D26] text-[#F5B731] font-bold text-sm flex items-center justify-center cursor-pointer hover:bg-[#3D2634]"
                        >
                          +
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] text-[#C9C3D1]" htmlFor="adj-vip-days">
                        Duration (Days / Lifetime)
                      </label>
                      <select
                        id="adj-vip-days"
                        value={vipDaysInput}
                        onChange={(e) => setVipDaysInput(e.target.value)}
                        className="w-full h-10 px-3 rounded-xl bg-[#140E12] text-xs font-bold text-[#F7F5F0] focus:outline-none focus:ring-1 focus:ring-[#F5B731]"
                      >
                        {adjustTarget.vipActive && (
                          <option value="keep">
                            Keep Current (
                            {adjustTarget.vipExpiresAt
                              ? `${Math.max(0, Math.ceil((adjustTarget.vipExpiresAt - Date.now()) / 86400000))}d left`
                              : 'Lifetime'}
                            )
                          </option>
                        )}
                        <option value="0">Lifetime / Permanent</option>
                        <option value="7">7 Days</option>
                        <option value="15">15 Days</option>
                        <option value="30">30 Days (1 Month)</option>
                        <option value="90">90 Days (3 Months)</option>
                        <option value="365">365 Days (1 Year)</option>
                      </select>
                    </div>
                  </div>
                )}
                {vipActiveInput && adjustTarget.vipActive && (
                  <p className="text-[11px] text-[#A9A4B2]">
                    Current expiry:{' '}
                    <span className="text-[#FDE68A] font-semibold">
                      {adjustTarget.vipExpiresAt
                        ? new Date(adjustTarget.vipExpiresAt).toLocaleString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : 'Lifetime / Permanent'}
                    </span>
                  </p>
                )}
              </div>
            )}

            <div className="space-y-1">
              <label className="text-xs text-[#C9C3D1]" htmlFor="adj-reason">
                Note (visible in player ledger)
              </label>
              <input
                id="adj-reason"
                value={reasonInput}
                onChange={(e) => setReasonInput(e.target.value)}
                maxLength={80}
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#140E12] text-sm text-[#F7F5F0] focus:outline-none focus:ring-1 focus:ring-[#F5B731]"
              />
            </div>

            <button
              type="submit"
              disabled={busyId === adjustTarget.uid}
              className="w-full min-h-[46px] rounded-xl bg-[#F5B731] text-[#140E07] text-sm font-bold cursor-pointer disabled:opacity-50"
            >
              {busyId === adjustTarget.uid ? 'Updating...' : 'Apply Changes'}
            </button>
          </form>
        </div>
      )}

      {/* Room Ranking Points Edit Modal */}
      {roomTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setRoomTarget(null)}
        >
          <form
            onSubmit={handleSaveRoomPoints}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-[#22171D] border border-[#D4A14E]/35 p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#F7F5F0] truncate">
                Room Rank: {roomTarget.title}
              </h3>
              <button
                type="button"
                onClick={() => setRoomTarget(null)}
                className="w-8 h-8 rounded-xl bg-white/8 flex items-center justify-center text-[#A9A4B2] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {[500, 5000, -500, -5000].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() =>
                    setRoomCharmInput(String(Math.max(0, (Number(roomCharmInput) || 0) + d)))
                  }
                  className={`py-1.5 rounded-lg text-[10px] font-extrabold cursor-pointer ${
                    d > 0 ? 'bg-[#22C55E]/15 text-[#86EFAC]' : 'bg-[#F45B69]/15 text-[#FFB3BB]'
                  }`}
                >
                  {d > 0 ? `+${d >= 1000 ? `${d / 1000}K` : d}` : d}
                </button>
              ))}
            </div>
            <div className="space-y-1">
              <label className="text-xs text-[#C9C3D1]" htmlFor="room-charm-input">
                Total Room Charm / Heat Score
              </label>
              <input
                id="room-charm-input"
                type="number"
                min={0}
                value={roomCharmInput}
                onChange={(e) => setRoomCharmInput(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#140E12] text-sm text-[#F7F5F0] tabular-nums focus:outline-none focus:ring-1 focus:ring-[#F5B731]"
              />
            </div>
            <button
              type="submit"
              disabled={busyId === roomTarget.roomId}
              className="w-full min-h-[44px] rounded-xl bg-[#F5B731] text-[#140E07] text-sm font-bold cursor-pointer disabled:opacity-50"
            >
              Save Room Points
            </button>
          </form>
        </div>
      )}

      {/* Family Points / Ranking Edit Modal */}
      {familyTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setFamilyTarget(null)}
        >
          <form
            onSubmit={handleSaveFamilyStats}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-3xl bg-[#22171D] border border-[#D4A14E]/35 p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#F7F5F0] truncate">
                Family Control: {familyTarget.name}
              </h3>
              <button
                type="button"
                onClick={() => setFamilyTarget(null)}
                className="w-8 h-8 rounded-xl bg-white/8 flex items-center justify-center text-[#A9A4B2] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs text-[#C9C3D1]">Level (1–12)</label>
                <input
                  type="number"
                  min={1}
                  max={12}
                  value={famLevelInput}
                  onChange={(e) => setFamLevelInput(e.target.value)}
                  className="w-full min-h-[40px] px-3 rounded-xl bg-[#140E12] text-sm text-[#F7F5F0]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-[#C9C3D1]">Weekly Rank Points</label>
                <input
                  type="number"
                  min={0}
                  value={famWeeklyInput}
                  onChange={(e) => setFamWeeklyInput(e.target.value)}
                  className="w-full min-h-[40px] px-3 rounded-xl bg-[#140E12] text-sm text-[#F7F5F0]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-[#C9C3D1]">Activeness</label>
                <input
                  type="number"
                  min={0}
                  value={famActInput}
                  onChange={(e) => setFamActInput(e.target.value)}
                  className="w-full min-h-[40px] px-3 rounded-xl bg-[#140E12] text-sm text-[#F7F5F0]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-[#C9C3D1]">Growth Points</label>
                <input
                  type="number"
                  min={0}
                  value={famGrowthInput}
                  onChange={(e) => setFamGrowthInput(e.target.value)}
                  className="w-full min-h-[40px] px-3 rounded-xl bg-[#140E12] text-sm text-[#F7F5F0]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-[#C9C3D1]">Family Fund (Gold)</label>
                <input
                  type="number"
                  min={0}
                  value={famFundInput}
                  onChange={(e) => setFamFundInput(e.target.value)}
                  className="w-full min-h-[40px] px-3 rounded-xl bg-[#140E12] text-sm text-[#F7F5F0]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-[#C9C3D1]">Family Coin (Silver)</label>
                <input
                  type="number"
                  min={0}
                  value={famSilverInput}
                  onChange={(e) => setFamSilverInput(e.target.value)}
                  className="w-full min-h-[40px] px-3 rounded-xl bg-[#140E12] text-sm text-[#F7F5F0]"
                />
              </div>
              <div className="space-y-1 col-span-2">
                <label className="text-xs text-[#C9C3D1]">Barrier Shield</label>
                <input
                  type="number"
                  min={0}
                  value={famBarrierInput}
                  onChange={(e) => setFamBarrierInput(e.target.value)}
                  className="w-full min-h-[40px] px-3 rounded-xl bg-[#140E12] text-sm text-[#F7F5F0]"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={busyId === familyTarget.familyId}
              className="w-full min-h-[44px] rounded-xl bg-[#F5B731] text-[#140E07] text-sm font-bold cursor-pointer disabled:opacity-50"
            >
              Save Family Changes
            </button>
          </form>
        </div>
      )}
      {/* Admin Authority / Task Assignment Modal (Super Admin Only) */}
      {isSuperAdmin && permModalTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPermModalTarget(null)}
        >
          <form
            onSubmit={handleSaveAdminPerms}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-3xl bg-[#22171D] border border-[#38BDF8]/35 p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-bold text-[#F7F5F0]">
                  {permModalTarget.mode === 'grant' ? 'Assign Admin Authority' : 'Edit Admin Authority'}
                </h3>
                <p className="text-xs text-[#A9A4B2] mt-0.5">
                  {permModalTarget.displayName} · choose exact tasks this admin can perform.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPermModalTarget(null)}
                aria-label="Close"
                className="w-8 h-8 rounded-xl bg-white/8 flex items-center justify-center text-[#A9A4B2] cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Quick Presets */}
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setPermDraft({ ...ALL_ADMIN_PERMISSIONS })}
                className="px-2.5 py-1 rounded-lg bg-[#22C55E]/15 text-[#86EFAC] text-[11px] font-bold cursor-pointer"
              >
                All On
              </button>
              <button
                type="button"
                onClick={() =>
                  setPermDraft({
                    manageCoins: false,
                    manageRank: false,
                    manageVip: false,
                    manageBan: true,
                    manageRooms: false,
                    manageFamilies: false,
                    manageSystem: false,
                    viewGifts: false,
                  })
                }
                className="px-2.5 py-1 rounded-lg bg-[#F45B69]/15 text-[#FFB3BB] text-[11px] font-bold cursor-pointer"
              >
                Ban Only
              </button>
              <button
                type="button"
                onClick={() =>
                  setPermDraft({
                    manageCoins: true,
                    manageRank: false,
                    manageVip: true,
                    manageBan: false,
                    manageRooms: false,
                    manageFamilies: false,
                    manageSystem: false,
                    viewGifts: false,
                  })
                }
                className="px-2.5 py-1 rounded-lg bg-[#F5B731]/15 text-[#FDE68A] text-[11px] font-bold cursor-pointer"
              >
                Coin + VIP
              </button>
              <button
                type="button"
                onClick={() =>
                  setPermDraft({
                    manageCoins: false,
                    manageRank: false,
                    manageVip: false,
                    manageBan: false,
                    manageRooms: false,
                    manageFamilies: false,
                    manageSystem: false,
                    viewGifts: false,
                  })
                }
                className="px-2.5 py-1 rounded-lg bg-white/8 text-[#C9C3D1] text-[11px] font-bold cursor-pointer"
              >
                Clear All
              </button>
            </div>

            <div className="space-y-2">
              {PERMISSION_META.map((item) => {
                const enabled = Boolean(permDraft[item.key]);
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() =>
                      setPermDraft((prev) => ({ ...prev, [item.key]: !prev[item.key] }))
                    }
                    className={`w-full px-3.5 py-3 rounded-2xl border flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                      enabled
                        ? 'bg-[#F5B731]/12 border-[#F5B731]/40'
                        : 'bg-[#160F15] border-white/8 hover:border-white/20'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#F7F5F0]">{item.label}</p>
                      <p className="text-[11px] text-[#A9A4B2]">{item.desc}</p>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold shrink-0 ${
                        enabled
                          ? 'bg-[#F5B731] text-[#140E07]'
                          : 'bg-white/10 text-[#A9A4B2]'
                      }`}
                    >
                      {enabled ? 'ALLOWED' : 'OFF'}
                    </span>
                  </button>
                );
              })}
            </div>

            <p className="text-[11px] text-[#A9A4B2]">
              Note: Top-Up ON/OFF aur Admin Authority control sirf Super Admin (Owner) ke paas hi rahega.
            </p>

            <button
              type="submit"
              disabled={busyId === permModalTarget.uid}
              className="w-full min-h-[46px] rounded-xl bg-[#F5B731] text-[#140E07] text-sm font-bold cursor-pointer disabled:opacity-50"
            >
              {busyId === permModalTarget.uid
                ? 'Saving...'
                : permModalTarget.mode === 'grant'
                  ? 'Make Admin with Selected Tasks'
                  : 'Save Admin Authority'}
            </button>
          </form>
        </div>
      )}

      {/* MASTER RESET ALL CONFIRMATION MODAL */}
      {masterResetOpen && isSuperAdmin && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-[#1D1014] border border-red-500/45 p-5 sm:p-6 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-extrabold text-red-400 flex items-center gap-2">
                  <RotateCcw className="w-4 h-4" />
                  Confirm Master Reset All
                </h3>
                <p className="text-xs text-[#D6C5CC] mt-1 leading-relaxed">
                  Ye action wapas nahi hoga! Sabhi users ke charms, rankings, coins, levels (Charm &amp; VIP), rooms (aur chats), families, aur gift history delete/reset ho jayengi.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setMasterResetOpen(false);
                  setMasterResetText('');
                }}
                aria-label="Close confirmation"
                className="w-8 h-8 rounded-full bg-white/8 hover:bg-white/15 flex items-center justify-center text-[#D6C5CC] shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="master-reset-confirm" className="text-xs font-semibold text-[#F7F5F0]">
                Confirm karne ke liye neeche <span className="text-red-400 font-extrabold">RESET</span> likhein:
              </label>
              <input
                id="master-reset-confirm"
                value={masterResetText}
                onChange={(e) => setMasterResetText(e.target.value)}
                placeholder="Type RESET"
                autoComplete="off"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#12090C] border border-red-500/35 text-sm font-bold text-[#F7F5F0] placeholder-[#7B656D] focus:outline-none focus:ring-2 focus:ring-red-500/60"
              />
            </div>

            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  setMasterResetOpen(false);
                  setMasterResetText('');
                }}
                className="flex-1 min-h-[44px] rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-[#E7E2EB] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleMasterResetAll}
                disabled={busyId === 'master_reset' || masterResetText.trim().toUpperCase() !== 'RESET'}
                className="flex-1 min-h-[44px] rounded-xl bg-gradient-to-r from-red-600 to-rose-700 text-xs font-extrabold text-white cursor-pointer disabled:opacity-40"
              >
                {busyId === 'master_reset' ? 'Resetting...' : 'Confirm Reset All'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
