import { useCallback, useEffect, useRef, useState } from 'react';
import { reportClientConnectionError } from '../lib/clientMonitor';
import type {
  AuctionState,
  AuctionSubMode,
  GiftEventOverlay,
  PartyPrompt,
  RelationshipTagId,
  RoomLiveState,
  RoomMessage,
  RoomMode,
  RoomParticipant,
  SeatState,
  UserAccount,
  UserRoomTagSummary,
} from '../types';

const DEFAULT_ICE_SERVERS: RTCIceServer[] = [
  { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
];

interface RtcPeerEntry {
  pc: RTCPeerConnection;
  sender: RTCRtpSender | null;
  audioEl: HTMLAudioElement;
  pendingIce: RTCIceCandidateInit[];
  makingOffer: boolean;
  ignoreOffer: boolean;
  polite: boolean;
}

interface UseVoiceRoomSocketOptions {
  roomId: string | null;
  hostUid?: string;
  user: UserAccount | null;
  initialAdminUids?: string[];
  hasRoomBadge?: boolean;
  vipLevel?: number;
  memberLevel?: number;
  initialUserTag?: UserRoomTagSummary | null;
  initialLiveState?: {
    roomMode?: RoomMode;
    youtubeVideoId?: string;
    sideSeatEnabled?: boolean;
    auctionState?: AuctionState | null;
    liveStateAt?: number;
  };
  onRemoteMessage?: (message: RoomMessage) => void;
  onRemoteGift?: (gift: GiftEventOverlay) => void;
  onVipEntry?: (entry: {
    id: string;
    userId: string;
    displayName: string;
    photoURL?: string;
    vipLevel: number;
    timestamp: number;
  }) => void;
  onRoomEntry?: (entry: {
    id: string;
    userId: string;
    displayName: string;
    photoURL?: string;
    vipLevel: number;
    hasRoomBadge?: boolean;
    memberLevel?: number;
    timestamp: number;
  }) => void;
  onPartyPrompt?: (prompt: PartyPrompt) => void;
  onModerationEvent?: (event: {
    action: 'muted' | 'unmuted' | 'removed_seat' | 'kicked' | 'lifted';
    byName: string;
    seatIndex?: number;
  }) => void;
  onModerationAudit?: (audit: {
    action: string;
    targetUserId: string;
    targetName: string;
    byName: string;
    text: string;
  }) => void;
}

const TARGET_SAMPLE_RATE = 16000;
const WORKLET_FRAME_SAMPLES = 1024; // 64ms @ 16kHz
const SCRIPT_BUFFER_SIZE = 2048;
const VOICE_HANGOVER_MS = 1800;
const VOICE_RMS_THRESHOLD = 0.00012;
const RELAY_OUTPUT_GAIN = 1.55;
const MAX_WS_BUFFERED_BYTES = 262144;

const textDecoder = new TextDecoder();

// Runs on the browser's dedicated real-time audio rendering thread (no main-thread stalls or throttling)
const PCM_CAPTURE_WORKLET_CODE = `
class LioPcmCaptureProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.ratio = sampleRate / ${TARGET_SAMPLE_RATE};
    this.frameSize = ${WORKLET_FRAME_SAMPLES};
    this.out = new Int16Array(this.frameSize);
    this.outIdx = 0;
    this.accum = 0;
    this.accumCount = 0;
    this.nextTarget = this.ratio;
    this.srcCount = 0;
    this.energySum = 0;
    this.energyCount = 0;
  }
  process(inputs) {
    const input = inputs[0];
    if (!input || !input[0]) return true;
    const ch = input[0];
    for (let i = 0; i < ch.length; i++) {
      const s = ch[i];
      this.accum += s;
      this.accumCount += 1;
      this.energySum += s * s;
      this.energyCount += 1;
      this.srcCount += 1;
      if (this.srcCount >= this.nextTarget) {
        const avg = this.accumCount > 0 ? this.accum / this.accumCount : 0;
        const clamped = Math.max(-1, Math.min(1, avg));
        this.out[this.outIdx++] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
        this.accum = 0;
        this.accumCount = 0;
        this.nextTarget += this.ratio;
        if (this.outIdx >= this.frameSize) {
          const rms = Math.sqrt(this.energySum / Math.max(1, this.energyCount));
          const copy = this.out.slice(0);
          this.port.postMessage({ pcm: copy.buffer, rms }, [copy.buffer]);
          this.outIdx = 0;
          this.energySum = 0;
          this.energyCount = 0;
        }
      }
    }
    return true;
  }
}
registerProcessor('lio-pcm-capture', LioPcmCaptureProcessor);
`;

function getAudioContextConstructor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  return (
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext ||
    null
  );
}

function isCtxPaused(ctx: AudioContext | null): boolean {
  if (!ctx) return false;
  const state = ctx.state as string;
  return state === 'suspended' || state === 'interrupted';
}

function downsampleToInt16(input: Float32Array, inputSampleRate: number, targetSampleRate: number): Int16Array {
  if (inputSampleRate === targetSampleRate) {
    const out = new Int16Array(input.length);
    for (let i = 0; i < input.length; i++) {
      const s = Math.max(-1, Math.min(1, input[i]));
      out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    return out;
  }

  const ratio = inputSampleRate / targetSampleRate;
  const newLength = Math.max(1, Math.floor(input.length / ratio));
  const out = new Int16Array(newLength);
  let offsetResult = 0;
  let offsetBuffer = 0;

  while (offsetResult < newLength) {
    const nextOffsetBuffer = Math.min(input.length, Math.round((offsetResult + 1) * ratio));
    let accum = 0;
    let count = 0;
    for (let i = offsetBuffer; i < nextOffsetBuffer; i++) {
      accum += input[i];
      count += 1;
    }
    const sample = count > 0 ? accum / count : 0;
    const clamped = Math.max(-1, Math.min(1, sample));
    out[offsetResult] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
    offsetResult += 1;
    offsetBuffer = nextOffsetBuffer;
  }

  return out;
}

function extractYoutubeVideoIdLocal(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
  try {
    const parsed = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    const vParam = parsed.searchParams.get('v');
    if (vParam && /^[a-zA-Z0-9_-]{11}$/.test(vParam)) return vParam;
    const segments = parsed.pathname.split('/').filter(Boolean);
    if (parsed.hostname.includes('youtu.be') && segments[0] && /^[a-zA-Z0-9_-]{11}$/.test(segments[0])) {
      return segments[0];
    }
    const markerIdx = segments.findIndex((s) => s === 'shorts' || s === 'embed' || s === 'live');
    if (markerIdx >= 0 && segments[markerIdx + 1] && /^[a-zA-Z0-9_-]{11}$/.test(segments[markerIdx + 1])) {
      return segments[markerIdx + 1];
    }
  } catch {
    return null;
  }
  return null;
}

function buildDefaultAuctionLocal(): AuctionState {
  return {
    subMode: 'bidding',
    active: false,
    relationshipTagId: null,
    subjectUid: null,
    subjectName: null,
    subjectPhoto: null,
    partnerBUid: null,
    partnerBName: null,
    partnerBPhoto: null,
    relationshipExp: 0,
    itemName: 'BFF Relationship Tag',
    startingBid: 0,
    currentBid: 0,
  };
}

function buildInitialRoomState(
  roomId: string | null,
  hostUid: string | undefined,
  user: UserAccount | null,
  initialLiveState?: UseVoiceRoomSocketOptions['initialLiveState'],
): RoomLiveState {
  const isOwner = Boolean(roomId && hostUid && user && hostUid === user.uid);
  return {
    roomId: roomId || '',
    seats:
      isOwner && user
        ? [
            {
              seatIndex: 0,
              userId: user.uid,
              displayName: user.displayName,
              photoURL: user.photoURL,
              muted: true,
              speaking: false,
              locked: false,
            },
          ]
        : [],
    lockedSeats: [],
    roomAdminUids: [],
    sideSeatEnabled: initialLiveState?.sideSeatEnabled !== false,
    roomMode: initialLiveState?.roomMode || 'normal',
    youtubeVideoId: initialLiveState?.youtubeVideoId || null,
    badgeUids: [],
    userTags: {},
    auction: initialLiveState?.auctionState || null,
    liveStateAt: initialLiveState?.liveStateAt || 0,
    lastGame: null,
    participantCount: user ? 1 : 0,
    participants: [],
    lastPrompt: null,
  };
}

export function useVoiceRoomSocket({
  roomId,
  hostUid,
  user,
  initialAdminUids,
  hasRoomBadge = false,
  vipLevel = 0,
  memberLevel = 0,
  initialUserTag = null,
  initialLiveState,
  onRemoteMessage,
  onRemoteGift,
  onVipEntry,
  onRoomEntry,
  onPartyPrompt,
  onModerationEvent,
  onModerationAudit,
}: UseVoiceRoomSocketOptions) {
  const [connected, setConnected] = useState(false);
  const [roomInitReceived, setRoomInitReceived] = useState(false);
  const [wsLiveStateAt, setWsLiveStateAt] = useState(0);
  const [roomState, setRoomState] = useState<RoomLiveState>(() =>
    buildInitialRoomState(roomId, hostUid, user, initialLiveState),
  );
  const [micActive, setMicActive] = useState(false);
  const [speakerMuted, setSpeakerMuted] = useState(false);
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [localVolume, setLocalVolume] = useState(0);
  const [rtcPeerCount, setRtcPeerCount] = useState(0);
  const [voiceTransport, setVoiceTransport] = useState<'webrtc' | 'relay' | 'connecting'>('connecting');

  const wsRef = useRef<WebSocket | null>(null);
  const pendingPayloadsRef = useRef<string[]>([]);
  const clientIdRef = useRef<string>(`c_${Math.random().toString(36).slice(2, 10)}`);
  const localStreamRef = useRef<MediaStream | null>(null);
  const iceServersRef = useRef<RTCIceServer[]>(DEFAULT_ICE_SERVERS);
  const rtcPeersRef = useRef<Map<string, RtcPeerEntry>>(new Map());
  const p2pConnectedSetRef = useRef<Set<string>>(new Set());
  const micActiveRef = useRef(false);
  const micStartingPromiseRef = useRef<Promise<boolean> | null>(null);
  const lastMicUnmuteSentAtRef = useRef(0);
  const lastSeatIndexRef = useRef<number | null>(null);
  const userProfileRef = useRef<{ displayName: string; photoURL?: string }>({
    displayName: user?.displayName || 'Guest',
    photoURL: user?.photoURL,
  });
  const audioCtxRef = useRef<AudioContext | null>(null);
  const workletLoadedCtxRef = useRef<AudioContext | null>(null);
  const captureSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const captureWorkletRef = useRef<AudioWorkletNode | null>(null);
  const captureProcessorRef = useRef<ScriptProcessorNode | null>(null);
  const captureSinkRef = useRef<GainNode | null>(null);
  const captureStartingRef = useRef(false);
  const workletWatchdogRef = useRef<number | null>(null);
  const workletFramesReceivedRef = useRef(0);
  const lastVoicePacketAtRef = useRef(0);
  const lastSpeakingSentAtRef = useRef(0);
  const lastSpokeAtRef = useRef(0);
  const firstFrameAfterMicOnRef = useRef(false);
  const speakingRef = useRef(false);
  const speakerMutedRef = useRef(false);

  const participantsRef = useRef<RoomParticipant[]>([]);
  const seatsRef = useRef<SeatState[]>([]);

  const playbackCtxRef = useRef<AudioContext | null>(null);
  const speakerGainRef = useRef<GainNode | null>(null);
  const speakerCompressorRef = useRef<DynamicsCompressorNode | null>(null);
  const nextPlayTimeBySenderRef = useRef<Map<string, number>>(new Map());

  const callbacksRef = useRef({
    onRemoteMessage,
    onRemoteGift,
    onVipEntry,
    onRoomEntry,
    onPartyPrompt,
    onModerationEvent,
    onModerationAudit,
  });
  callbacksRef.current = {
    onRemoteMessage,
    onRemoteGift,
    onVipEntry,
    onRoomEntry,
    onPartyPrompt,
    onModerationEvent,
    onModerationAudit,
  };
  const initialAdminUidsRef = useRef<string[]>(initialAdminUids || []);
  initialAdminUidsRef.current = initialAdminUids || [];
  const hasRoomBadgeRef = useRef<boolean>(hasRoomBadge);
  hasRoomBadgeRef.current = hasRoomBadge;
  const vipLevelRef = useRef<number>(vipLevel);
  vipLevelRef.current = vipLevel;
  const memberLevelRef = useRef<number>(memberLevel);
  memberLevelRef.current = memberLevel;
  const initialUserTagRef = useRef<UserRoomTagSummary | null>(initialUserTag);
  initialUserTagRef.current = initialUserTag;
  const initialLiveStateRef = useRef(initialLiveState);
  initialLiveStateRef.current = initialLiveState;

  const sendRaw = useCallback((payload: Record<string, unknown>) => {
    const serialized = JSON.stringify(payload);
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(serialized);
      return;
    }
    const type = String(payload.type || '');
    if (type !== 'speaking:state' && type !== 'room:leave') {
      pendingPayloadsRef.current = [...pendingPayloadsRef.current.slice(-15), serialized];
    }
  }, []);

  const refreshRtcStats = useCallback((participantTotal?: number) => {
    const p2pCount = p2pConnectedSetRef.current.size;
    setRtcPeerCount(p2pCount);
    const total = participantTotal ?? participantsRef.current.length;
    if (p2pCount > 0) {
      setVoiceTransport('webrtc');
    } else if (wsRef.current?.readyState === WebSocket.OPEN) {
      setVoiceTransport(total > 1 ? 'relay' : 'relay');
    } else {
      setVoiceTransport('connecting');
    }
  }, []);

  const syncLocalTrackToPeers = useCallback((track: MediaStreamTrack | null) => {
    for (const entry of rtcPeersRef.current.values()) {
      if (entry.sender) {
        entry.sender.replaceTrack(track).catch(() => {});
      }
    }
  }, []);

  const closeRtcPeer = useCallback(
    (peerClientId: string, notifyServer = false) => {
      const entry = rtcPeersRef.current.get(peerClientId);
      if (entry) {
        rtcPeersRef.current.delete(peerClientId);
        try {
          entry.pc.onicecandidate = null;
          entry.pc.ontrack = null;
          entry.pc.onconnectionstatechange = null;
          entry.pc.oniceconnectionstatechange = null;
          entry.pc.onnegotiationneeded = null;
          entry.pc.close();
        } catch {
          // ignore
        }
        try {
          entry.audioEl.pause();
          entry.audioEl.srcObject = null;
        } catch {
          // ignore
        }
      }
      if (p2pConnectedSetRef.current.delete(peerClientId) && notifyServer) {
        sendRaw({ type: 'voice:p2p_state', peerClientId, connected: false });
      }
      refreshRtcStats();
    },
    [refreshRtcStats, sendRaw],
  );

  const closeAllRtcPeers = useCallback(() => {
    for (const peerClientId of Array.from(rtcPeersRef.current.keys())) {
      closeRtcPeer(peerClientId, false);
    }
    p2pConnectedSetRef.current.clear();
    setRtcPeerCount(0);
  }, [closeRtcPeer]);

  const ensureRtcPeer = useCallback(
    (peerClientId: string): RtcPeerEntry | null => {
      if (typeof RTCPeerConnection === 'undefined') return null;
      if (!peerClientId || peerClientId === clientIdRef.current) return null;
      const existing = rtcPeersRef.current.get(peerClientId);
      if (existing) return existing;

      try {
        const pc = new RTCPeerConnection({ iceServers: iceServersRef.current });
        const audioEl = new Audio();
        audioEl.autoplay = true;
        (audioEl as HTMLAudioElement & { playsInline: boolean }).playsInline = true;
        audioEl.muted = speakerMutedRef.current;

        const polite = clientIdRef.current > peerClientId;
        let sender: RTCRtpSender | null = null;

        try {
          const liveTrack = localStreamRef.current?.getAudioTracks()[0];
          const activeTrack =
            liveTrack && liveTrack.readyState === 'live' && micActiveRef.current ? liveTrack : null;
          if (activeTrack && localStreamRef.current) {
            sender = pc.addTrack(activeTrack, localStreamRef.current);
          } else {
            const transceiver = pc.addTransceiver('audio', { direction: 'sendrecv' });
            sender = transceiver.sender;
          }
        } catch {
          // ignore transceiver creation errors
        }

        const entry: RtcPeerEntry = {
          pc,
          sender,
          audioEl,
          pendingIce: [],
          makingOffer: false,
          ignoreOffer: false,
          polite,
        };
        rtcPeersRef.current.set(peerClientId, entry);

        pc.onicecandidate = (event) => {
          if (event.candidate) {
            sendRaw({
              type: 'webrtc:ice',
              targetClientId: peerClientId,
              payload: event.candidate.toJSON ? event.candidate.toJSON() : event.candidate,
            });
          }
        };

        pc.ontrack = (event) => {
          const remoteStream = event.streams?.[0] || new MediaStream([event.track]);
          audioEl.srcObject = remoteStream;
          audioEl.muted = speakerMutedRef.current;
          if (!speakerMutedRef.current) {
            audioEl.play().catch(() => {
              setAudioBlocked(true);
            });
          }
        };

        const syncConnState = () => {
          const cState = pc.connectionState;
          const iState = pc.iceConnectionState;
          const isNowConnected =
            cState === 'connected' || iState === 'connected' || iState === 'completed';
          const isNowBroken =
            cState === 'failed' ||
            cState === 'closed' ||
            iState === 'failed' ||
            iState === 'closed';

          if (isNowConnected) {
            if (!p2pConnectedSetRef.current.has(peerClientId)) {
              p2pConnectedSetRef.current.add(peerClientId);
              sendRaw({ type: 'voice:p2p_state', peerClientId, connected: true });
              refreshRtcStats();
            }
          } else if (isNowBroken || cState === 'disconnected' || iState === 'disconnected') {
            if (p2pConnectedSetRef.current.delete(peerClientId)) {
              sendRaw({ type: 'voice:p2p_state', peerClientId, connected: false });
              refreshRtcStats();
            }
            if (cState === 'failed' || iState === 'failed') {
              reportClientConnectionError({
                source: 'webrtc',
                code: 'ice_failed_relay_fallback',
                message: 'WebRTC peer ICE connection failed; switched to server PCM relay.',
                roomId: roomId || undefined,
              });
            }
          }
        };

        pc.onconnectionstatechange = syncConnState;
        pc.oniceconnectionstatechange = syncConnState;

        pc.onnegotiationneeded = async () => {
          if (entry.polite) return;
          try {
            entry.makingOffer = true;
            await pc.setLocalDescription();
            if (pc.localDescription) {
              sendRaw({
                type: 'webrtc:offer',
                targetClientId: peerClientId,
                payload: pc.localDescription,
              });
            }
          } catch {
            // ignore transient offer error
          } finally {
            entry.makingOffer = false;
          }
        };

        return entry;
      } catch (err) {
        reportClientConnectionError({
          source: 'webrtc',
          code: 'rtc_peer_create_failed',
          message: err instanceof Error ? err.message : 'RTCPeerConnection unavailable',
          roomId: roomId || undefined,
        });
        return null;
      }
    },
    [refreshRtcStats, roomId, sendRaw],
  );

  const reconcileRtcPeers = useCallback(
    (participants: RoomParticipant[]) => {
      const validIds = new Set(
        participants
          .map((p) => p.clientId)
          .filter((cid) => Boolean(cid) && cid !== clientIdRef.current),
      );
      for (const existingId of Array.from(rtcPeersRef.current.keys())) {
        if (!validIds.has(existingId)) {
          closeRtcPeer(existingId, false);
        }
      }
      for (const peerClientId of validIds) {
        ensureRtcPeer(peerClientId);
      }
      refreshRtcStats(participants.length);
    },
    [closeRtcPeer, ensureRtcPeer, refreshRtcStats],
  );

  const handleWebRtcSignal = useCallback(
    async (
      type: 'webrtc:offer' | 'webrtc:answer' | 'webrtc:ice',
      fromClientId: string,
      payload: unknown,
    ) => {
      if (!fromClientId || fromClientId === clientIdRef.current || !payload) return;
      const entry = ensureRtcPeer(fromClientId);
      if (!entry) return;
      const { pc } = entry;

      try {
        if (type === 'webrtc:offer' || type === 'webrtc:answer') {
          const desc = payload as RTCSessionDescriptionInit;
          if (!desc || !desc.type) return;
          const offerCollision =
            desc.type === 'offer' && (entry.makingOffer || pc.signalingState !== 'stable');
          entry.ignoreOffer = !entry.polite && offerCollision;
          if (entry.ignoreOffer) return;

          await pc.setRemoteDescription(desc);
          if (desc.type === 'offer') {
            const liveTrack = localStreamRef.current?.getAudioTracks()[0];
            if (liveTrack && liveTrack.readyState === 'live' && micActiveRef.current && entry.sender) {
              await entry.sender.replaceTrack(liveTrack).catch(() => {});
            }
            await pc.setLocalDescription();
            if (pc.localDescription) {
              sendRaw({
                type: 'webrtc:answer',
                targetClientId: fromClientId,
                payload: pc.localDescription,
              });
            }
          }
          if (entry.pendingIce.length > 0 && pc.remoteDescription) {
            const queued = entry.pendingIce.splice(0, entry.pendingIce.length);
            for (const cand of queued) {
              await pc.addIceCandidate(cand).catch(() => {});
            }
          }
        } else if (type === 'webrtc:ice') {
          const cand = payload as RTCIceCandidateInit;
          if (!pc.remoteDescription) {
            entry.pendingIce.push(cand);
          } else {
            await pc.addIceCandidate(cand).catch(() => {});
          }
        }
      } catch (err) {
        if (!entry.ignoreOffer) {
          reportClientConnectionError({
            source: 'webrtc',
            code: 'signal_error',
            message: err instanceof Error ? err.message : 'WebRTC signaling error',
            roomId: roomId || undefined,
          });
        }
      }
    },
    [ensureRtcPeer, roomId, sendRaw],
  );

  const ensurePlaybackContext = useCallback((): AudioContext | null => {
    const AudioCtx = getAudioContextConstructor();
    if (!AudioCtx) return null;
    if (!playbackCtxRef.current || playbackCtxRef.current.state === 'closed') {
      try {
        const ctx = new AudioCtx();
        const compressor = ctx.createDynamicsCompressor();
        compressor.threshold.setValueAtTime(-18, ctx.currentTime);
        compressor.knee.setValueAtTime(16, ctx.currentTime);
        compressor.ratio.setValueAtTime(4, ctx.currentTime);
        compressor.attack.setValueAtTime(0.005, ctx.currentTime);
        compressor.release.setValueAtTime(0.15, ctx.currentTime);

        const gain = ctx.createGain();
        gain.gain.value = speakerMutedRef.current ? 0 : RELAY_OUTPUT_GAIN;

        compressor.connect(gain);
        gain.connect(ctx.destination);

        ctx.onstatechange = () => {
          if (ctx.state === 'running') {
            setAudioBlocked(false);
          } else if (isCtxPaused(ctx) && (!speakerMutedRef.current || micActiveRef.current)) {
            ctx.resume()
              .then(() => {
                if (ctx.state === 'running') setAudioBlocked(false);
              })
              .catch(() => {});
          }
        };

        playbackCtxRef.current = ctx;
        audioCtxRef.current = ctx;
        speakerCompressorRef.current = compressor;
        speakerGainRef.current = gain;
      } catch {
        return null;
      }
    }
    return playbackCtxRef.current;
  }, []);

  const unlockAudio = useCallback(() => {
    const pCtx = ensurePlaybackContext();
    if (pCtx) {
      if (isCtxPaused(pCtx)) {
        pCtx
          .resume()
          .then(() => {
            if (pCtx.state === 'running') setAudioBlocked(false);
          })
          .catch(() => {});
      } else if (pCtx.state === 'running') {
        setAudioBlocked(false);
      }
      if (speakerGainRef.current && pCtx.state !== 'closed') {
        speakerGainRef.current.gain.setValueAtTime(
          speakerMutedRef.current ? 0 : RELAY_OUTPUT_GAIN,
          pCtx.currentTime,
        );
      }
    }
    if (isCtxPaused(audioCtxRef.current) && audioCtxRef.current !== pCtx) {
      audioCtxRef.current!.resume().catch(() => {});
    }
    for (const entry of rtcPeersRef.current.values()) {
      entry.audioEl.muted = speakerMutedRef.current;
      if (!speakerMutedRef.current && entry.audioEl.srcObject && entry.audioEl.paused) {
        entry.audioEl.play().catch(() => setAudioBlocked(true));
      }
    }
  }, [ensurePlaybackContext]);

  const handleCapturedFrame = useCallback(
    (pcmBuffer: ArrayBuffer, rms: number) => {
      if (!micActiveRef.current) return;

      const normalized = Math.min(1, rms / 0.05);
      setLocalVolume(normalized);

      const now = Date.now();
      if (firstFrameAfterMicOnRef.current) {
        firstFrameAfterMicOnRef.current = false;
        lastVoicePacketAtRef.current = now;
      }
      if (rms > VOICE_RMS_THRESHOLD) {
        lastVoicePacketAtRef.current = now;
      }
      if (rms > 0.003) {
        lastSpokeAtRef.current = now;
      }

      const isNowSpeaking = now - lastSpokeAtRef.current < 380;
      if (isNowSpeaking !== speakingRef.current && now - lastSpeakingSentAtRef.current > 100) {
        speakingRef.current = isNowSpeaking;
        lastSpeakingSentAtRef.current = now;
        sendRaw({ type: 'speaking:state', speaking: isNowSpeaking });
      }

      const ws = wsRef.current;
      if (!ws || ws.readyState !== WebSocket.OPEN) return;
      if (ws.bufferedAmount > MAX_WS_BUFFERED_BYTES) return;
      if (now - lastVoicePacketAtRef.current > VOICE_HANGOVER_MS) return;

      try {
        ws.send(pcmBuffer);
      } catch {
        // Ignore transient write errors
      }
    },
    [sendRaw],
  );

  const playRelayPcmFrame = useCallback(
    (data: ArrayBuffer) => {
      if (speakerMutedRef.current) return;
      if (data.byteLength < 4) return;
      const view = new DataView(data);
      const clientIdLen = view.getUint8(0);
      if (clientIdLen === 0 || 1 + clientIdLen + 2 > data.byteLength) return;

      const senderClientId = textDecoder.decode(new Uint8Array(data, 1, clientIdLen));
      if (!senderClientId || senderClientId === clientIdRef.current) return;
      if (p2pConnectedSetRef.current.has(senderClientId)) return;

      const pcmOffset = 1 + clientIdLen;
      const pcmByteLen = data.byteLength - pcmOffset;
      const sampleCount = Math.floor(pcmByteLen / 2);
      if (sampleCount <= 0) return;

      const ctx = ensurePlaybackContext();
      const targetNode = speakerCompressorRef.current || speakerGainRef.current;
      if (!ctx || !targetNode) return;

      if (isCtxPaused(ctx)) {
        setAudioBlocked(true);
        ctx
          .resume()
          .then(() => {
            if (ctx.state === 'running') {
              setAudioBlocked(false);
            } else {
              setAudioBlocked(true);
            }
          })
          .catch(() => {
            setAudioBlocked(true);
          });
        if (ctx.state !== 'running') {
          return;
        }
      }

      try {
        // Resample 16kHz Int16 directly to AudioContext native sampleRate for clean playback on all devices
        const outRate = ctx.sampleRate;
        const outLen = Math.max(1, Math.round((sampleCount * outRate) / TARGET_SAMPLE_RATE));
        const buffer = ctx.createBuffer(1, outLen, outRate);
        const channel = buffer.getChannelData(0);

        if (outRate === TARGET_SAMPLE_RATE || sampleCount < 2) {
          for (let i = 0; i < Math.min(sampleCount, outLen); i++) {
            channel[i] = view.getInt16(pcmOffset + i * 2, true) / 32768;
          }
        } else {
          const ratio = (sampleCount - 1) / Math.max(1, outLen - 1);
          for (let i = 0; i < outLen; i++) {
            const pos = i * ratio;
            const idx = Math.floor(pos);
            const frac = pos - idx;
            const s0 = view.getInt16(pcmOffset + idx * 2, true) / 32768;
            const s1 =
              idx + 1 < sampleCount ? view.getInt16(pcmOffset + (idx + 1) * 2, true) / 32768 : s0;
            channel[i] = s0 + (s1 - s0) * frac;
          }
        }

        const now = ctx.currentTime;
        let startAt = nextPlayTimeBySenderRef.current.get(senderClientId) ?? 0;
        let wasReset = false;
        if (startAt === 0 || startAt < now - 0.15) {
          startAt = now + 0.09;
          wasReset = true;
        } else if (startAt < now + 0.005) {
          startAt = now + 0.025;
        } else if (startAt > now + 0.48) {
          startAt = now + 0.11;
        }

        if (wasReset) {
          const ramp = Math.min(Math.floor(outRate * 0.0025), outLen);
          for (let i = 0; i < ramp; i++) {
            channel[i] *= i / Math.max(1, ramp);
          }
        }

        const src = ctx.createBufferSource();
        src.buffer = buffer;
        src.connect(targetNode);
        src.start(startAt);
        nextPlayTimeBySenderRef.current.set(senderClientId, startAt + buffer.duration);
      } catch {
        // Ignore single-frame audio scheduling error
      }
    },
    [ensurePlaybackContext],
  );

  const stopCapturePipeline = useCallback(() => {
    if (workletWatchdogRef.current !== null) {
      window.clearTimeout(workletWatchdogRef.current);
      workletWatchdogRef.current = null;
    }
    workletFramesReceivedRef.current = 0;
    if (captureWorkletRef.current) {
      captureWorkletRef.current.port.onmessage = null;
      try {
        captureWorkletRef.current.disconnect();
      } catch {
        // Ignore
      }
      captureWorkletRef.current = null;
    }
    if (captureProcessorRef.current) {
      captureProcessorRef.current.onaudioprocess = null;
      try {
        captureProcessorRef.current.disconnect();
      } catch {
        // Ignore
      }
      captureProcessorRef.current = null;
    }
    if (captureSinkRef.current) {
      try {
        captureSinkRef.current.disconnect();
      } catch {
        // Ignore
      }
      captureSinkRef.current = null;
    }
    if (captureSourceRef.current) {
      try {
        captureSourceRef.current.disconnect();
      } catch {
        // Ignore
      }
      captureSourceRef.current = null;
    }
    captureStartingRef.current = false;
  }, []);

  const applyLocalMuteState = useCallback(
    (muted: boolean) => {
      if (!user) return;
      setRoomState((prev) => {
        if (!prev.seats.some((s) => s.userId === user.uid)) return prev;
        const nextSeats = prev.seats.map((s) =>
          s.userId === user.uid
            ? { ...s, muted, speaking: muted ? false : s.speaking }
            : s,
        );
        seatsRef.current = nextSeats;
        return { ...prev, seats: nextSeats };
      });
    },
    [user],
  );

  const releaseMic = useCallback(() => {
    micActiveRef.current = false;
    stopCapturePipeline();
    syncLocalTrackToPeers(null);
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => {
        t.onended = null;
        t.stop();
      });
      localStreamRef.current = null;
    }
    setMicActive(false);
    setMicError(null);
    setLocalVolume(0);
    lastVoicePacketAtRef.current = 0;
    lastSpokeAtRef.current = 0;
    if (speakingRef.current) {
      speakingRef.current = false;
      sendRaw({ type: 'speaking:state', speaking: false });
    }
    applyLocalMuteState(true);
    sendRaw({ type: 'seat:mute', muted: true });
    unlockAudio();
  }, [applyLocalMuteState, sendRaw, stopCapturePipeline, syncLocalTrackToPeers, unlockAudio]);

  // Soft mute: keeps OS mic stream & AudioContext open so OFF -> ON is instant with zero glitch
  const stopMic = useCallback(() => {
    micActiveRef.current = false;
    const track = localStreamRef.current?.getAudioTracks()[0];
    if (track && track.readyState === 'live') {
      track.enabled = false;
    }
    setMicActive(false);
    setMicError(null);
    setLocalVolume(0);
    lastVoicePacketAtRef.current = 0;
    lastSpokeAtRef.current = 0;
    if (speakingRef.current) {
      speakingRef.current = false;
      sendRaw({ type: 'speaking:state', speaking: false });
    }
    applyLocalMuteState(true);
    sendRaw({ type: 'seat:mute', muted: true });
    unlockAudio();
  }, [applyLocalMuteState, sendRaw, unlockAudio]);

  const clearMicError = useCallback(() => {
    setMicError(null);
  }, []);

  const attachScriptProcessor = useCallback(
    (captureCtx: AudioContext, source: MediaStreamAudioSourceNode, sinkGain: GainNode) => {
      if (captureCtx.state === 'closed' || captureProcessorRef.current) return;
      const processor = captureCtx.createScriptProcessor(SCRIPT_BUFFER_SIZE, 1, 1);
      processor.onaudioprocess = (event) => {
        if (!micActiveRef.current) return;
        const input = event.inputBuffer.getChannelData(0);
        let sumSq = 0;
        for (let i = 0; i < input.length; i++) {
          sumSq += input[i] * input[i];
        }
        const rms = Math.sqrt(sumSq / Math.max(1, input.length));
        const pcm16 = downsampleToInt16(input, captureCtx.sampleRate, TARGET_SAMPLE_RATE);
        handleCapturedFrame(pcm16.buffer as ArrayBuffer, rms);
      };
      source.connect(processor);
      processor.connect(sinkGain);
      sinkGain.connect(captureCtx.destination);
      captureProcessorRef.current = processor;
    },
    [handleCapturedFrame],
  );

  const startCapturePipeline = useCallback(
    async (captureCtx: AudioContext, stream: MediaStream) => {
      if (captureStartingRef.current) return;
      captureStartingRef.current = true;

      try {
        if (isCtxPaused(captureCtx)) {
          await captureCtx.resume().catch(() => {});
        }

        const source = captureCtx.createMediaStreamSource(stream);
        captureSourceRef.current = source;

        const sinkGain = captureCtx.createGain();
        sinkGain.gain.value = 0;
        captureSinkRef.current = sinkGain;

        // Primary: dedicated real-time AudioWorklet thread
        if (typeof AudioWorkletNode !== 'undefined' && captureCtx.audioWorklet) {
          let workletUrl: string | null = null;
          let worklet: AudioWorkletNode | null = null;
          try {
            if (workletLoadedCtxRef.current !== captureCtx) {
              const blob = new Blob([PCM_CAPTURE_WORKLET_CODE], { type: 'application/javascript' });
              workletUrl = URL.createObjectURL(blob);
              await captureCtx.audioWorklet.addModule(workletUrl);
              workletLoadedCtxRef.current = captureCtx;
            }
            if ((captureCtx.state as string) === 'closed') return;

            workletFramesReceivedRef.current = 0;
            worklet = new AudioWorkletNode(captureCtx, 'lio-pcm-capture', {
              numberOfInputs: 1,
              numberOfOutputs: 1,
              outputChannelCount: [1],
            });
            worklet.port.onmessage = (e) => {
              workletFramesReceivedRef.current += 1;
              const data = e.data as { pcm?: ArrayBuffer; rms?: number };
              if (data && data.pcm instanceof ArrayBuffer) {
                handleCapturedFrame(data.pcm, Number(data.rms || 0));
              }
            };
            source.connect(worklet);
            worklet.connect(sinkGain);
            sinkGain.connect(captureCtx.destination);
            captureWorkletRef.current = worklet;

            // Watchdog: wait until AudioContext is actually running before falling back to ScriptProcessorNode
            if (workletWatchdogRef.current !== null) {
              window.clearTimeout(workletWatchdogRef.current);
            }
            const activeWorklet = worklet;
            let watchdogTicks = 0;
            const checkWorklet = () => {
              workletWatchdogRef.current = null;
              if (
                !micActiveRef.current ||
                captureWorkletRef.current !== activeWorklet ||
                workletFramesReceivedRef.current > 0 ||
                captureCtx.state === 'closed'
              ) {
                return;
              }
              if (isCtxPaused(captureCtx)) {
                captureCtx.resume().catch(() => {});
                if (watchdogTicks < 10) {
                  watchdogTicks += 1;
                  workletWatchdogRef.current = window.setTimeout(checkWorklet, 600);
                }
                return;
              }
              if (watchdogTicks < 2) {
                watchdogTicks += 1;
                workletWatchdogRef.current = window.setTimeout(checkWorklet, 600);
                return;
              }
              activeWorklet.port.onmessage = null;
              try {
                activeWorklet.disconnect();
              } catch {
                // Ignore
              }
              captureWorkletRef.current = null;
              attachScriptProcessor(captureCtx, source, sinkGain);
            };
            workletWatchdogRef.current = window.setTimeout(checkWorklet, 800);
            return;
          } catch {
            if (worklet) {
              worklet.port.onmessage = null;
              try {
                worklet.disconnect();
              } catch {
                // Ignore
              }
              if (captureWorkletRef.current === worklet) {
                captureWorkletRef.current = null;
              }
            }
            // Fallback to ScriptProcessorNode below if AudioWorklet is blocked by CSP/WebView
          } finally {
            if (workletUrl) {
              URL.revokeObjectURL(workletUrl);
            }
          }
        }

        // Fallback: ScriptProcessorNode
        attachScriptProcessor(captureCtx, source, sinkGain);
      } finally {
        captureStartingRef.current = false;
      }
    },
    [attachScriptProcessor, handleCapturedFrame],
  );

  const startMic = useCallback(async () => {
    if (micStartingPromiseRef.current) {
      return micStartingPromiseRef.current;
    }

    const run = async (): Promise<boolean> => {
      setMicError(null);
      // Unlock shared audio playback & capture context synchronously inside the tap gesture
      unlockAudio();

      // Fast path: reuse existing live & unmuted mic stream so OFF -> ON is instant & glitch-free
      const existingStream = localStreamRef.current;
      const existingTrack = existingStream?.getAudioTracks()[0];
      if (
        existingStream &&
        existingTrack &&
        existingTrack.readyState === 'live' &&
        !existingTrack.muted
      ) {
        existingTrack.enabled = true;
        micActiveRef.current = true;
        firstFrameAfterMicOnRef.current = true;
        lastVoicePacketAtRef.current = Date.now();
        setMicActive(true);
        syncLocalTrackToPeers(existingTrack);
        applyLocalMuteState(false);
        lastMicUnmuteSentAtRef.current = Date.now();
        sendRaw({
          type: 'seat:mute',
          muted: false,
          seatIndex: lastSeatIndexRef.current,
        });

        const sharedCtx = ensurePlaybackContext();
        if (sharedCtx) {
          audioCtxRef.current = sharedCtx;
          if (isCtxPaused(sharedCtx)) {
            await sharedCtx.resume().catch(() => {});
          }
          if (!captureWorkletRef.current && !captureProcessorRef.current) {
            await startCapturePipeline(sharedCtx, existingStream);
          }
        }

        unlockAudio();
        return true;
      }

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        const msg = 'Microphone API unavailable in this browser.';
        setMicError(msg);
        reportClientConnectionError({
          source: 'mic',
          code: 'media_devices_unavailable',
          message: msg,
          roomId: roomId || undefined,
        });
        return false;
      }

      const captureCtx = ensurePlaybackContext();
      if (captureCtx) {
        audioCtxRef.current = captureCtx;
        if (isCtxPaused(captureCtx)) {
          captureCtx.resume().catch(() => {});
        }
      }

      try {
        stopCapturePipeline();
        if (localStreamRef.current) {
          localStreamRef.current.getTracks().forEach((t) => {
            t.onended = null;
            t.onunmute = null;
            t.stop();
          });
          localStreamRef.current = null;
        }

        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
        const audioTrack = stream.getAudioTracks()[0];
        if (!audioTrack) {
          stream.getTracks().forEach((t) => t.stop());
          setMicError('No microphone input track found.');
          return false;
        }
        audioTrack.enabled = true;
        audioTrack.onended = () => {
          if (micActiveRef.current) {
            releaseMic();
          }
        };
        audioTrack.onunmute = () => {
          if (micActiveRef.current) {
            firstFrameAfterMicOnRef.current = true;
            lastVoicePacketAtRef.current = Date.now();
            unlockAudio();
          }
        };

        localStreamRef.current = stream;
        micActiveRef.current = true;
        firstFrameAfterMicOnRef.current = true;
        lastVoicePacketAtRef.current = Date.now();
        setMicActive(true);
        syncLocalTrackToPeers(audioTrack);
        applyLocalMuteState(false);
        lastMicUnmuteSentAtRef.current = Date.now();
        sendRaw({
          type: 'seat:mute',
          muted: false,
          seatIndex: lastSeatIndexRef.current,
        });

        // On iOS/Android, getUserMedia can interrupt the shared AudioContext — re-unlock immediately
        unlockAudio();

        const activeCtx = ensurePlaybackContext() || captureCtx;
        if (activeCtx) {
          audioCtxRef.current = activeCtx;
          if (isCtxPaused(activeCtx)) {
            await activeCtx.resume().catch(() => {});
          }
          await startCapturePipeline(activeCtx, stream);
        }

        unlockAudio();
        return true;
      } catch (err) {
        micActiveRef.current = false;
        stopCapturePipeline();
        const errMsg = 'Mic permission denied — allow microphone in browser settings to speak.';
        setMicError(errMsg);
        reportClientConnectionError({
          source: 'mic',
          code: 'mic_permission_denied',
          message: err instanceof Error ? err.message : errMsg,
          roomId: roomId || undefined,
        });
        setMicActive(false);
        applyLocalMuteState(true);
        return false;
      }
    };

    const p = run().finally(() => {
      micStartingPromiseRef.current = null;
    });
    micStartingPromiseRef.current = p;
    return p;
  }, [
    applyLocalMuteState,
    ensurePlaybackContext,
    releaseMic,
    roomId,
    sendRaw,
    startCapturePipeline,
    stopCapturePipeline,
    syncLocalTrackToPeers,
    unlockAudio,
  ]);

  const toggleSpeaker = useCallback(() => {
    setSpeakerMuted((prev) => {
      const next = !prev;
      speakerMutedRef.current = next;
      for (const entry of rtcPeersRef.current.values()) {
        entry.audioEl.muted = next;
      }
      if (speakerGainRef.current && playbackCtxRef.current && playbackCtxRef.current.state !== 'closed') {
        speakerGainRef.current.gain.setValueAtTime(
          next ? 0 : RELAY_OUTPUT_GAIN,
          playbackCtxRef.current.currentTime,
        );
      }
      if (!next) {
        nextPlayTimeBySenderRef.current.clear();
        unlockAudio();
      } else {
        nextPlayTimeBySenderRef.current.clear();
        setAudioBlocked(false);
      }
      return next;
    });
  }, [unlockAudio]);

  // Keep shared AudioContext unlocked across taps, mount, and tab switches
  useEffect(() => {
    if (!roomId || !user) return;
    unlockAudio();
    const handleGesture = () => unlockAudio();
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') unlockAudio();
    };
    window.addEventListener('pointerdown', handleGesture, { passive: true });
    window.addEventListener('touchstart', handleGesture, { passive: true });
    window.addEventListener('touchend', handleGesture, { passive: true });
    window.addEventListener('click', handleGesture, { passive: true });
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('pointerdown', handleGesture);
      window.removeEventListener('touchstart', handleGesture);
      window.removeEventListener('touchend', handleGesture);
      window.removeEventListener('click', handleGesture);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [roomId, user, unlockAudio]);

  useEffect(() => {
    if (!roomId || !user) {
      setConnected(false);
      setRoomInitReceived(false);
      setWsLiveStateAt(0);
      setVoiceTransport('connecting');
      setRtcPeerCount(0);
      setMicError(null);
      seatsRef.current = [];
      participantsRef.current = [];
      lastSeatIndexRef.current = null;
      setRoomState(buildInitialRoomState('', undefined, null));
      return;
    }
    const initialState = buildInitialRoomState(roomId, hostUid, user, initialLiveStateRef.current);
    setRoomInitReceived(false);
    setWsLiveStateAt(0);
    setVoiceTransport('connecting');
    setRoomState(initialState);
    seatsRef.current = initialState.seats;
    participantsRef.current = [];
    lastSeatIndexRef.current = hostUid === user.uid ? 0 : null;

    fetch('/api/rtc-config')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && Array.isArray(data.iceServers) && data.iceServers.length > 0) {
          iceServersRef.current = data.iceServers;
        }
      })
      .catch(() => {});

    let unmounted = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let heartbeatTimer: ReturnType<typeof setInterval> | null = null;
    let lastMessageAt = Date.now();
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws`;

    const applyRoomState = (nextState: RoomLiveState) => {
      let nextSeats = [...(nextState.seats || [])];
      const serverUserSeat = nextSeats.find((s) => s.userId === user.uid);
      const desiredSeat = lastSeatIndexRef.current;

      if (serverUserSeat) {
        lastSeatIndexRef.current = serverUserSeat.seatIndex;
        if (serverUserSeat.muted && micActiveRef.current) {
          nextSeats = nextSeats.map((s) =>
            s.userId === user.uid ? { ...s, muted: false } : s,
          );
          if (Date.now() - lastMicUnmuteSentAtRef.current > 200) {
            lastMicUnmuteSentAtRef.current = Date.now();
            sendRaw({ type: 'seat:mute', muted: false });
          }
        }
      } else if (desiredSeat !== null) {
        const isForbiddenOwnerSeat = Boolean(
          hostUid &&
            ((desiredSeat === 0 && user.uid !== hostUid) ||
              (desiredSeat !== 0 && user.uid === hostUid)),
        );
        const isLocked = (nextState.lockedSeats || []).includes(desiredSeat);
        const takenByOther = nextSeats.some(
          (s) => s.seatIndex === desiredSeat && s.userId !== user.uid,
        );
        if (isForbiddenOwnerSeat || isLocked || takenByOther) {
          lastSeatIndexRef.current = null;
        } else {
          nextSeats = [
            ...nextSeats,
            {
              seatIndex: desiredSeat,
              userId: user.uid,
              displayName: userProfileRef.current.displayName,
              photoURL: userProfileRef.current.photoURL,
              muted: !micActiveRef.current,
              speaking: false,
              locked: false,
            },
          ].sort((a, b) => a.seatIndex - b.seatIndex);
        }
      }

      seatsRef.current = nextSeats;
      if (Array.isArray(nextState.participants)) {
        participantsRef.current = nextState.participants;
        reconcileRtcPeers(nextState.participants);
      }
      setRoomState({ ...nextState, seats: nextSeats });
    };

    const connect = () => {
      if (unmounted) return;
      const ws = new WebSocket(wsUrl);
      ws.binaryType = 'arraybuffer';
      wsRef.current = ws;

      ws.onopen = () => {
        if (unmounted) return;
        lastMessageAt = Date.now();
        setConnected(true);
        ws.send(
          JSON.stringify({
            type: 'room:join',
            roomId,
            hostUid,
            clientId: clientIdRef.current,
            userId: user.uid,
            displayName: userProfileRef.current.displayName,
            photoURL: userProfileRef.current.photoURL,
            adminUids: initialAdminUidsRef.current,
            hasRoomBadge: hasRoomBadgeRef.current,
            vipLevel: vipLevelRef.current,
            memberLevel: memberLevelRef.current,
            userTag: initialUserTagRef.current,
            initialLiveState: initialLiveStateRef.current,
          }),
        );
        if (pendingPayloadsRef.current.length > 0) {
          const queued = pendingPayloadsRef.current;
          pendingPayloadsRef.current = [];
          for (const item of queued) {
            ws.send(item);
          }
        }
        if (micActiveRef.current) {
          lastMicUnmuteSentAtRef.current = Date.now();
          if (lastSeatIndexRef.current !== null) {
            ws.send(
              JSON.stringify({
                type: 'seat:claim',
                seatIndex: lastSeatIndexRef.current,
                muted: false,
              }),
            );
          }
          ws.send(
            JSON.stringify({
              type: 'seat:mute',
              muted: false,
              seatIndex: lastSeatIndexRef.current,
            }),
          );
        }
        if (heartbeatTimer) clearInterval(heartbeatTimer);
        heartbeatTimer = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            if (Date.now() - lastMessageAt > 65000) {
              try {
                ws.close();
              } catch {
                // ignore
              }
              return;
            }
            ws.send(JSON.stringify({ type: 'ping' }));
          }
        }, 20000);
      };

      ws.onmessage = (event) => {
        if (unmounted) return;
        lastMessageAt = Date.now();
        if (event.data instanceof ArrayBuffer) {
          playRelayPcmFrame(event.data);
          return;
        }
        if (typeof Blob !== 'undefined' && event.data instanceof Blob) {
          event.data.arrayBuffer().then(playRelayPcmFrame).catch(() => {});
          return;
        }
        if (typeof event.data !== 'string') return;

        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(event.data);
        } catch {
          return;
        }
        const type = String(msg.type || '');
        if (type === 'pong') return;

        if (type === 'room:init') {
          setRoomInitReceived(true);
          if (msg.state) {
            const nextState = msg.state as RoomLiveState;
            const serverLiveAt = Number(nextState.liveStateAt || 0);
            if (serverLiveAt > 0) {
              setWsLiveStateAt((prev) => Math.max(prev, serverLiveAt));
            }
            const serverUserSeat = nextState.seats.find((s) => s.userId === user.uid);
            const desiredSeat = lastSeatIndexRef.current;
            applyRoomState(nextState);
            if (serverUserSeat) {
              if (micActiveRef.current && serverUserSeat.muted) {
                lastMicUnmuteSentAtRef.current = Date.now();
                sendRaw({ type: 'seat:mute', muted: false });
              }
            } else if (desiredSeat !== null) {
              const isForbiddenOwnerSeat = Boolean(
                hostUid &&
                  ((desiredSeat === 0 && user.uid !== hostUid) ||
                    (desiredSeat !== 0 && user.uid === hostUid)),
              );
              const isLocked = (nextState.lockedSeats || []).includes(desiredSeat);
              const takenByOther = nextState.seats.some(
                (s) => s.seatIndex === desiredSeat && s.userId !== user.uid,
              );
              if (!isForbiddenOwnerSeat && !isLocked && !takenByOther) {
                sendRaw({
                  type: 'seat:claim',
                  seatIndex: desiredSeat,
                  muted: !micActiveRef.current,
                });
              }
            }
          }
          return;
        }

        if (type === 'room:state' || type === 'user:joined') {
          if (msg.state) {
            const nextState = msg.state as RoomLiveState;
            const serverLiveAt = Number(nextState.liveStateAt || 0);
            if (serverLiveAt > 0) {
              setWsLiveStateAt((prev) => Math.max(prev, serverLiveAt));
            }
            applyRoomState(nextState);
          }
          return;
        }

        if (type === 'user:left') {
          const remoteClientId = String(msg.clientId || '');
          if (remoteClientId) {
            nextPlayTimeBySenderRef.current.delete(remoteClientId);
            closeRtcPeer(remoteClientId, false);
          }
          if (msg.state) {
            applyRoomState(msg.state as RoomLiveState);
          }
          return;
        }

        if (type === 'webrtc:offer' || type === 'webrtc:answer' || type === 'webrtc:ice') {
          const fromClientId = String(msg.fromClientId || '');
          void handleWebRtcSignal(
            type as 'webrtc:offer' | 'webrtc:answer' | 'webrtc:ice',
            fromClientId,
            msg.payload,
          );
          return;
        }

        if (type === 'speaking:updated') {
          const userId = String(msg.userId || '');
          const speaking = Boolean(msg.speaking);
          seatsRef.current = seatsRef.current.map((s) =>
            s.userId === userId ? { ...s, speaking } : s,
          );
          setRoomState((prev) => ({
            ...prev,
            seats: prev.seats.map((s) => (s.userId === userId ? { ...s, speaking } : s)),
          }));
          return;
        }

        if (type === 'chat:message' && msg.message) {
          callbacksRef.current.onRemoteMessage?.(msg.message as RoomMessage);
          return;
        }

        if (type === 'gift:event' && msg.gift) {
          callbacksRef.current.onRemoteGift?.(msg.gift as GiftEventOverlay);
          return;
        }

        if (type === 'vip:entry' && msg.entry) {
          callbacksRef.current.onVipEntry?.(
            msg.entry as {
              id: string;
              userId: string;
              displayName: string;
              photoURL?: string;
              vipLevel: number;
              timestamp: number;
            },
          );
          return;
        }

        if (type === 'room:entry' && msg.entry) {
          callbacksRef.current.onRoomEntry?.(
            msg.entry as {
              id: string;
              userId: string;
              displayName: string;
              photoURL?: string;
              vipLevel: number;
              hasRoomBadge?: boolean;
              memberLevel?: number;
              timestamp: number;
            },
          );
          return;
        }

        if (type === 'party:prompt' && msg.lastPrompt) {
          const prompt = msg.lastPrompt as PartyPrompt;
          setRoomState((prev) => ({ ...prev, lastPrompt: prompt }));
          callbacksRef.current.onPartyPrompt?.(prompt);
          return;
        }

        if (type === 'moderation:muted') {
          releaseMic();
          callbacksRef.current.onModerationEvent?.({
            action: 'muted',
            byName: String(msg.byName || 'Room Admin'),
          });
          return;
        }

        if (type === 'moderation:unmuted') {
          callbacksRef.current.onModerationEvent?.({
            action: 'unmuted',
            byName: String(msg.byName || 'Room Admin'),
          });
          return;
        }

        if (type === 'moderation:removed_seat') {
          releaseMic();
          lastSeatIndexRef.current = null;
          callbacksRef.current.onModerationEvent?.({
            action: 'removed_seat',
            byName: String(msg.byName || 'Room Admin'),
          });
          return;
        }

        if (type === 'moderation:kicked') {
          releaseMic();
          lastSeatIndexRef.current = null;
          callbacksRef.current.onModerationEvent?.({
            action: 'kicked',
            byName: String(msg.byName || 'Room Admin'),
          });
          return;
        }

        if (type === 'moderation:lifted') {
          callbacksRef.current.onModerationEvent?.({
            action: 'lifted',
            byName: String(msg.byName || 'Room Owner'),
            seatIndex: Number(msg.seatIndex || 1),
          });
          return;
        }

        if (type === 'moderation:audit') {
          callbacksRef.current.onModerationAudit?.({
            action: String(msg.action || ''),
            targetUserId: String(msg.targetUserId || ''),
            targetName: String(msg.targetName || 'Member'),
            byName: String(msg.byName || 'Room Admin'),
            text: String(msg.text || ''),
          });
        }
      };

      ws.onclose = () => {
        if (heartbeatTimer) {
          clearInterval(heartbeatTimer);
          heartbeatTimer = null;
        }
        if (unmounted) return;
        setConnected(false);
        setVoiceTransport('connecting');
        closeAllRtcPeers();
        nextPlayTimeBySenderRef.current.clear();
        reconnectTimer = setTimeout(connect, 1500);
      };

      ws.onerror = () => {
        reportClientConnectionError({
          source: 'websocket',
          code: 'room_ws_disconnected',
          message: 'Voice room WebSocket encountered a connection error and will reconnect.',
          roomId: roomId || undefined,
        });
        ws.close();
      };
    };

    const handleSocketWake = () => {
      if (unmounted) return;
      if (document.visibilityState && document.visibilityState !== 'visible') return;
      const ws = wsRef.current;
      if (!ws || ws.readyState === WebSocket.CLOSED || ws.readyState === WebSocket.CLOSING) {
        if (reconnectTimer) {
          clearTimeout(reconnectTimer);
          reconnectTimer = null;
        }
        connect();
      } else if (ws.readyState === WebSocket.OPEN) {
        if (Date.now() - lastMessageAt > 30000) {
          try {
            ws.send(JSON.stringify({ type: 'ping' }));
          } catch {
            ws.close();
          }
        }
      }
    };

    window.addEventListener('online', handleSocketWake);
    document.addEventListener('visibilitychange', handleSocketWake);
    connect();

    return () => {
      unmounted = true;
      window.removeEventListener('online', handleSocketWake);
      document.removeEventListener('visibilitychange', handleSocketWake);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (heartbeatTimer) clearInterval(heartbeatTimer);
      releaseMic();
      closeAllRtcPeers();
      if (playbackCtxRef.current) {
        playbackCtxRef.current.onstatechange = null;
        playbackCtxRef.current.close().catch(() => {});
        playbackCtxRef.current = null;
        audioCtxRef.current = null;
        workletLoadedCtxRef.current = null;
        speakerGainRef.current = null;
        speakerCompressorRef.current = null;
      }
      nextPlayTimeBySenderRef.current.clear();
      setAudioBlocked(false);
      if (wsRef.current) {
        if (wsRef.current.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({ type: 'room:leave' }));
        }
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [
    roomId,
    hostUid,
    user?.uid,
    closeAllRtcPeers,
    closeRtcPeer,
    handleWebRtcSignal,
    playRelayPcmFrame,
    reconcileRtcPeers,
    releaseMic,
    sendRaw,
  ]);

  // Update live room profile in place without disconnecting or dropping owner seat
  useEffect(() => {
    if (!user) return;
    const prev = userProfileRef.current;
    if (prev.displayName === user.displayName && prev.photoURL === user.photoURL) return;
    userProfileRef.current = {
      displayName: user.displayName,
      photoURL: user.photoURL,
    };
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'room:profile_update',
          displayName: user.displayName,
          photoURL: user.photoURL ?? '',
        }),
      );
    }
  }, [user?.uid, user?.displayName, user?.photoURL]);

  const claimSeat = useCallback(
    (seatIndex: number, options?: { startUnmuted?: boolean }) => {
      const maxSeats = roomId === 'multiplayer_global_voice' ? 24 : 11;
      if (!user || !Number.isInteger(seatIndex) || seatIndex < 0 || seatIndex >= maxSeats) return;
      if (hostUid && seatIndex === 0 && user.uid !== hostUid) return;
      if (hostUid && seatIndex !== 0 && user.uid === hostUid) return;
      unlockAudio();
      lastSeatIndexRef.current = seatIndex;
      const shouldUnmute = Boolean(options?.startUnmuted || micActiveRef.current);
      setRoomState((prev) => {
        if (prev.lockedSeats.includes(seatIndex)) return prev;
        if (prev.seats.some((s) => s.seatIndex === seatIndex && s.userId !== user.uid)) {
          return prev;
        }
        const nextSeats = [
          ...prev.seats.filter((s) => s.userId !== user.uid),
          {
            seatIndex,
            userId: user.uid,
            displayName: userProfileRef.current.displayName,
            photoURL: userProfileRef.current.photoURL,
            muted: !shouldUnmute,
            speaking: false,
            locked: false,
          },
        ].sort((a, b) => a.seatIndex - b.seatIndex);
        seatsRef.current = nextSeats;
        return { ...prev, seats: nextSeats };
      });
      sendRaw({ type: 'seat:claim', seatIndex, muted: !shouldUnmute });
    },
    [hostUid, roomId, sendRaw, unlockAudio, user],
  );

  const leaveSeat = useCallback(() => {
    lastSeatIndexRef.current = null;
    if (user) {
      setRoomState((prev) => {
        const nextSeats = prev.seats.filter((s) => s.userId !== user.uid);
        seatsRef.current = nextSeats;
        return { ...prev, seats: nextSeats };
      });
    }
    releaseMic();
    sendRaw({ type: 'seat:leave' });
  }, [releaseMic, sendRaw, user]);

  const toggleSeatLock = useCallback(
    (seatIndex: number) => {
      sendRaw({ type: 'seat:lock', seatIndex });
    },
    [sendRaw],
  );

  const broadcastChat = useCallback(
    (message: RoomMessage) => {
      sendRaw({
        type: 'chat:send',
        id: message.id,
        text: message.text,
        kind: message.kind,
        senderFamilyTag: message.senderFamilyTag,
        senderFamilyLevel: message.senderFamilyLevel,
        senderWeeklyTag: message.senderWeeklyTag,
        senderVipLevel: message.senderVipLevel,
      });
    },
    [sendRaw],
  );

  const broadcastGift = useCallback(
    (gift: GiftEventOverlay) => {
      sendRaw({
        type: 'gift:send',
        id: gift.id,
        giftTypeId: gift.giftTypeId,
        giftName: gift.giftName,
        recipientName: gift.recipientName,
        quantity: gift.quantity,
        charmAwarded: gift.charmAwarded,
        coinCost: gift.coinCost,
        receiverRewardCoins: gift.receiverRewardCoins,
        senderFamilyTag: gift.senderFamilyTag,
        senderFamilyLevel: gift.senderFamilyLevel,
        senderWeeklyTag: gift.senderWeeklyTag,
        senderVipLevel: gift.senderVipLevel,
        tagId: gift.tagId,
        tagLevel: gift.tagLevel,
      });
    },
    [sendRaw],
  );

  const awardRoomUserTag = useCallback(
    (params: {
      targetUid: string;
      targetName: string;
      tagId: RelationshipTagId;
      level: number;
      partnerName: string;
      exp: number;
    }) => {
      sendRaw({ type: 'room:tag_award', ...params });
    },
    [sendRaw],
  );

  const broadcastPartyPrompt = useCallback(
    (mode: 'truth' | 'dare' | 'quiz', prompt: string) => {
      sendRaw({
        type: 'party:prompt',
        id: `p_${Date.now()}`,
        mode,
        prompt,
      });
    },
    [sendRaw],
  );

  const syncRoomAdmins = useCallback(
    (adminUids: string[]) => {
      sendRaw({ type: 'room:admins_sync', adminUids });
    },
    [sendRaw],
  );

  const moderateMuteUser = useCallback(
    (targetUserId: string, muted = true) => {
      sendRaw({ type: 'seat:admin_mute', targetUserId, muted });
    },
    [sendRaw],
  );

  const moderateRemoveSeat = useCallback(
    (targetUserId: string) => {
      sendRaw({ type: 'seat:admin_remove', targetUserId });
    },
    [sendRaw],
  );

  const moderateKickUser = useCallback(
    (targetUserId: string) => {
      sendRaw({ type: 'room:kick', targetUserId });
    },
    [sendRaw],
  );

  const moderateLiftUser = useCallback(
    (targetUserId: string, seatIndex: number) => {
      sendRaw({ type: 'seat:admin_lift', targetUserId, seatIndex });
    },
    [sendRaw],
  );

  const toggleSideSeat = useCallback(
    (enabled: boolean) => {
      setWsLiveStateAt(Date.now());
      setRoomState((prev) => ({
        ...prev,
        sideSeatEnabled: enabled,
        seats: enabled ? prev.seats : prev.seats.filter((s) => s.seatIndex !== 10),
      }));
      sendRaw({ type: 'room:side_seat_toggle', enabled });
    },
    [sendRaw],
  );

  const setRoomBadgeJoined = useCallback(
    (joined: boolean) => {
      sendRaw({ type: 'room:badge_join', joined });
    },
    [sendRaw],
  );

  const setRoomMode = useCallback(
    (mode: RoomMode) => {
      setWsLiveStateAt(Date.now());
      setRoomState((prev) => ({
        ...prev,
        roomMode: mode,
        auction: mode === 'auction' && !prev.auction ? buildDefaultAuctionLocal() : prev.auction,
      }));
      sendRaw({ type: 'room:mode_change', mode });
    },
    [sendRaw],
  );

  const setYoutubeVideo = useCallback(
    (urlOrId: string) => {
      const videoId = extractYoutubeVideoIdLocal(urlOrId);
      setWsLiveStateAt(Date.now());
      setRoomState((prev) => ({
        ...prev,
        roomMode: 'video',
        youtubeVideoId: videoId,
      }));
      sendRaw({ type: 'room:video_set', urlOrId });
    },
    [sendRaw],
  );

  const sendAuctionAction = useCallback(
    (params: {
      action:
        | 'set_submode'
        | 'set_tag'
        | 'set_price'
        | 'set_subject'
        | 'clear_subject'
        | 'advance_gift'
        | 'start'
        | 'bid'
        | 'end';
      subMode?: AuctionSubMode;
      relationshipTagId?: RelationshipTagId | null;
      slot?: 'subject' | 'partnerB';
      targetUid?: string;
      targetName?: string;
      targetPhoto?: string;
      itemName?: string;
      startingBid?: number;
      amount?: number;
    }) => {
      setWsLiveStateAt(Date.now());
      setRoomState((prev) => {
        const cur = prev.auction || buildDefaultAuctionLocal();
        let nextAuc: AuctionState = cur;
        let nextMode: RoomMode = prev.roomMode || 'normal';

        if (params.action === 'set_submode') {
          nextMode = 'auction';
          nextAuc = {
            ...cur,
            subMode: params.subMode === 'relationship' ? 'relationship' : 'bidding',
          };
        } else if (params.action === 'set_tag') {
          const tagId = params.relationshipTagId ?? null;
          nextAuc = {
            ...cur,
            relationshipTagId: tagId,
            itemName: tagId ? `${tagId.charAt(0).toUpperCase() + tagId.slice(1)} Tag` : 'BFF Relationship Tag',
          };
        } else if (params.action === 'set_price') {
          const price = Math.max(0, Math.min(1000000, Math.floor(Number(params.startingBid) || 0)));
          nextAuc = {
            ...cur,
            startingBid: price,
            currentBid: cur.active ? Math.max(cur.currentBid, price) : price,
          };
        } else if (params.action === 'set_subject') {
          const slot = params.slot === 'partnerB' ? 'partnerB' : 'subject';
          const targetUid = params.targetUid || user?.uid || '';
          const targetName = params.targetName || userProfileRef.current.displayName;
          const targetPhoto = params.targetPhoto ?? userProfileRef.current.photoURL ?? null;
          nextAuc =
            slot === 'partnerB'
              ? { ...cur, partnerBUid: targetUid, partnerBName: targetName, partnerBPhoto: targetPhoto }
              : { ...cur, subjectUid: targetUid, subjectName: targetName, subjectPhoto: targetPhoto };
        } else if (params.action === 'clear_subject') {
          const slot = params.slot === 'partnerB' ? 'partnerB' : 'subject';
          nextAuc =
            slot === 'partnerB'
              ? { ...cur, partnerBUid: null, partnerBName: null, partnerBPhoto: null }
              : { ...cur, subjectUid: null, subjectName: null, subjectPhoto: null };
        } else if (params.action === 'advance_gift') {
          const delta = Math.max(1, Math.min(100000, Math.floor(Number(params.amount) || 0)));
          nextAuc = {
            ...cur,
            subMode: 'relationship',
            relationshipExp: (cur.relationshipExp || 0) + delta,
          };
        } else if (params.action === 'start') {
          const tagId = params.relationshipTagId ?? cur.relationshipTagId ?? null;
          const startingBid = Math.max(10, Math.min(1000000, Math.floor(Number(params.startingBid) || cur.startingBid || 100)));
          nextMode = 'auction';
          nextAuc = {
            ...cur,
            subMode: 'bidding',
            active: true,
            relationshipTagId: tagId,
            itemName: params.itemName || (tagId ? `${tagId.charAt(0).toUpperCase() + tagId.slice(1)} Tag` : cur.itemName) || 'BFF Relationship Tag',
            startingBid,
            currentBid: startingBid,
            highestBidderUid: undefined,
            highestBidderName: undefined,
            highestBidderPhoto: undefined,
            startedBy: userProfileRef.current.displayName,
            endedAt: undefined,
          };
        } else if (params.action === 'bid' && cur.active && user) {
          const bidAmount = Math.floor(Number(params.amount) || 0);
          const minReq = cur.highestBidderUid ? cur.currentBid + 10 : cur.startingBid;
          if (bidAmount >= minReq) {
            nextAuc = {
              ...cur,
              currentBid: bidAmount,
              highestBidderUid: user.uid,
              highestBidderName: userProfileRef.current.displayName,
              highestBidderPhoto: userProfileRef.current.photoURL,
            };
          }
        } else if (params.action === 'end' && prev.auction) {
          nextAuc = {
            ...prev.auction,
            active: false,
            endedAt: Date.now(),
          };
        }
        return { ...prev, roomMode: nextMode, auction: nextAuc };
      });
      sendRaw({ type: 'room:auction_action', ...params });
    },
    [sendRaw, user],
  );

  const triggerRoomGame = useCallback(
    (gameType: 'dice' | 'truth' | 'dare' | 'quiz', value: string) => {
      sendRaw({ type: 'room:game_action', gameType, value });
    },
    [sendRaw],
  );

  const announceVipEntry = useCallback(
    (level: number) => {
      sendRaw({ type: 'vip:announce', vipLevel: level });
    },
    [sendRaw],
  );

  return {
    connected,
    roomInitReceived,
    wsLiveStateAt,
    roomState,
    micActive,
    speakerMuted,
    audioBlocked,
    micError,
    localVolume,
    rtcPeerCount,
    voiceTransport,
    startMic,
    stopMic,
    clearMicError,
    toggleSpeaker,
    unlockAudio,
    claimSeat,
    leaveSeat,
    toggleSeatLock,
    syncRoomAdmins,
    moderateMuteUser,
    moderateRemoveSeat,
    moderateKickUser,
    moderateLiftUser,
    toggleSideSeat,
    setRoomBadgeJoined,
    setRoomMode,
    setYoutubeVideo,
    sendAuctionAction,
    triggerRoomGame,
    broadcastChat,
    broadcastGift,
    announceVipEntry,
    awardRoomUserTag,
    broadcastPartyPrompt,
  };
}
