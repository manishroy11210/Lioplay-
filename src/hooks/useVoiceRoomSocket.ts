import { useCallback, useEffect, useRef, useState } from 'react';
import type {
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

interface UseVoiceRoomSocketOptions {
  roomId: string | null;
  hostUid?: string;
  user: UserAccount | null;
  initialAdminUids?: string[];
  hasRoomBadge?: boolean;
  vipLevel?: number;
  initialUserTag?: UserRoomTagSummary | null;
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
  onPartyPrompt?: (prompt: PartyPrompt) => void;
  onModerationEvent?: (event: {
    action: 'muted' | 'removed_seat' | 'kicked' | 'lifted';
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
const VOICE_HANGOVER_MS = 900;
const VOICE_RMS_THRESHOLD = 0.0018;
const RELAY_OUTPUT_GAIN = 1.45;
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

function buildInitialRoomState(
  roomId: string | null,
  hostUid: string | undefined,
  user: UserAccount | null,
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
    sideSeatEnabled: true,
    roomMode: 'normal',
    youtubeVideoId: null,
    badgeUids: [],
    userTags: {},
    auction: null,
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
  initialUserTag = null,
  onRemoteMessage,
  onRemoteGift,
  onVipEntry,
  onPartyPrompt,
  onModerationEvent,
  onModerationAudit,
}: UseVoiceRoomSocketOptions) {
  const [connected, setConnected] = useState(false);
  const [roomInitReceived, setRoomInitReceived] = useState(false);
  const [roomState, setRoomState] = useState<RoomLiveState>(() =>
    buildInitialRoomState(roomId, hostUid, user),
  );
  const [micActive, setMicActive] = useState(false);
  const [speakerMuted, setSpeakerMuted] = useState(false);
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [localVolume, setLocalVolume] = useState(0);

  const wsRef = useRef<WebSocket | null>(null);
  const pendingPayloadsRef = useRef<string[]>([]);
  const clientIdRef = useRef<string>(`c_${Math.random().toString(36).slice(2, 10)}`);
  const localStreamRef = useRef<MediaStream | null>(null);
  const micActiveRef = useRef(false);
  const lastSeatIndexRef = useRef<number | null>(null);
  const userProfileRef = useRef<{ displayName: string; photoURL?: string }>({
    displayName: user?.displayName || 'Guest',
    photoURL: user?.photoURL,
  });
  const audioCtxRef = useRef<AudioContext | null>(null);
  const captureSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const captureWorkletRef = useRef<AudioWorkletNode | null>(null);
  const captureProcessorRef = useRef<ScriptProcessorNode | null>(null);
  const captureSinkRef = useRef<GainNode | null>(null);
  const captureStartingRef = useRef(false);
  const lastVoicePacketAtRef = useRef(0);
  const lastSpeakingSentAtRef = useRef(0);
  const lastSpokeAtRef = useRef(0);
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
    onPartyPrompt,
    onModerationEvent,
    onModerationAudit,
  });
  callbacksRef.current = {
    onRemoteMessage,
    onRemoteGift,
    onVipEntry,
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
  const initialUserTagRef = useRef<UserRoomTagSummary | null>(initialUserTag);
  initialUserTagRef.current = initialUserTag;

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
          } else if (isCtxPaused(ctx) && !speakerMutedRef.current) {
            ctx.resume().then(() => {
              if (ctx.state === 'running') setAudioBlocked(false);
            }).catch(() => {});
          }
        };

        playbackCtxRef.current = ctx;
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
        pCtx.resume().then(() => {
          if (pCtx.state === 'running') setAudioBlocked(false);
        }).catch(() => {});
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
    if (isCtxPaused(audioCtxRef.current)) {
      audioCtxRef.current!.resume().catch(() => {});
    }
  }, [ensurePlaybackContext]);

  const handleCapturedFrame = useCallback(
    (pcmBuffer: ArrayBuffer, rms: number) => {
      if (!micActiveRef.current) return;

      const normalized = Math.min(1, rms / 0.08);
      setLocalVolume(normalized);

      const now = Date.now();
      if (rms > VOICE_RMS_THRESHOLD) {
        lastVoicePacketAtRef.current = now;
      }
      if (rms > 0.012) {
        lastSpokeAtRef.current = now;
      }

      const isNowSpeaking = now - lastSpokeAtRef.current < 320;
      if (isNowSpeaking !== speakingRef.current && now - lastSpeakingSentAtRef.current > 100) {
        speakingRef.current = isNowSpeaking;
        lastSpeakingSentAtRef.current = now;
        sendRaw({ type: 'speaking:state', speaking: isNowSpeaking });
      }

      const ws = wsRef.current;
      if (!ws || ws.readyState !== WebSocket.OPEN) return;
      if (ws.bufferedAmount > MAX_WS_BUFFERED_BYTES) return;
      if (participantsRef.current.length < 2) return;
      if (now - lastVoicePacketAtRef.current > VOICE_HANGOVER_MS) return;

      ws.send(pcmBuffer);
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

      const pcmOffset = 1 + clientIdLen;
      const pcmByteLen = data.byteLength - pcmOffset;
      const sampleCount = Math.floor(pcmByteLen / 2);
      if (sampleCount <= 0) return;

      const ctx = ensurePlaybackContext();
      const targetNode = speakerCompressorRef.current || speakerGainRef.current;
      if (!ctx || !targetNode) return;

      if (isCtxPaused(ctx)) {
        ctx.resume().then(() => {
          if (ctx.state === 'running') setAudioBlocked(false);
        }).catch(() => {
          setAudioBlocked(true);
        });
        if (isCtxPaused(ctx)) {
          setAudioBlocked(true);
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

        const src = ctx.createBufferSource();
        src.buffer = buffer;
        src.connect(targetNode);

        const now = ctx.currentTime;
        let startAt = nextPlayTimeBySenderRef.current.get(senderClientId) ?? 0;
        if (startAt < now + 0.02 || startAt > now + 0.55) {
          startAt = now + 0.06;
        }
        src.start(startAt);
        nextPlayTimeBySenderRef.current.set(senderClientId, startAt + buffer.duration);
      } catch {
        // Ignore single-frame audio scheduling error
      }
    },
    [ensurePlaybackContext],
  );

  const stopCapturePipeline = useCallback(() => {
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
    if (audioCtxRef.current) {
      audioCtxRef.current.onstatechange = null;
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    captureStartingRef.current = false;
  }, []);

  const releaseMic = useCallback(() => {
    micActiveRef.current = false;
    stopCapturePipeline();
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => {
        t.onended = null;
        t.stop();
      });
      localStreamRef.current = null;
    }
    setMicActive(false);
    setLocalVolume(0);
    lastVoicePacketAtRef.current = 0;
    lastSpokeAtRef.current = 0;
    if (speakingRef.current) {
      speakingRef.current = false;
      sendRaw({ type: 'speaking:state', speaking: false });
    }
    sendRaw({ type: 'seat:mute', muted: true });
    unlockAudio();
  }, [sendRaw, stopCapturePipeline, unlockAudio]);

  // Soft mute: keeps OS mic stream & AudioContext open so OFF -> ON is instant with zero glitch
  const stopMic = useCallback(() => {
    micActiveRef.current = false;
    const track = localStreamRef.current?.getAudioTracks()[0];
    if (track && track.readyState === 'live') {
      track.enabled = false;
    }
    setMicActive(false);
    setLocalVolume(0);
    lastVoicePacketAtRef.current = 0;
    lastSpokeAtRef.current = 0;
    if (speakingRef.current) {
      speakingRef.current = false;
      sendRaw({ type: 'speaking:state', speaking: false });
    }
    sendRaw({ type: 'seat:mute', muted: true });
    unlockAudio();
  }, [sendRaw, unlockAudio]);

  const startCapturePipeline = useCallback(
    async (captureCtx: AudioContext, stream: MediaStream) => {
      if (captureStartingRef.current) return;
      captureStartingRef.current = true;

      try {
        if (isCtxPaused(captureCtx)) {
          await captureCtx.resume().catch(() => {});
        }
        captureCtx.onstatechange = () => {
          if (isCtxPaused(captureCtx) && micActiveRef.current) {
            captureCtx.resume().catch(() => {});
          }
        };

        const source = captureCtx.createMediaStreamSource(stream);
        captureSourceRef.current = source;

        const sinkGain = captureCtx.createGain();
        sinkGain.gain.value = 0;
        captureSinkRef.current = sinkGain;

        // Primary: dedicated real-time AudioWorklet thread
        if (typeof AudioWorkletNode !== 'undefined' && captureCtx.audioWorklet) {
          let workletUrl: string | null = null;
          try {
            const blob = new Blob([PCM_CAPTURE_WORKLET_CODE], { type: 'application/javascript' });
            workletUrl = URL.createObjectURL(blob);
            await captureCtx.audioWorklet.addModule(workletUrl);
            if (captureCtx.state === 'closed') return;

            const worklet = new AudioWorkletNode(captureCtx, 'lio-pcm-capture', {
              numberOfInputs: 1,
              numberOfOutputs: 1,
              outputChannelCount: [1],
            });
            worklet.port.onmessage = (e) => {
              const data = e.data as { pcm?: ArrayBuffer; rms?: number };
              if (data && data.pcm instanceof ArrayBuffer) {
                handleCapturedFrame(data.pcm, Number(data.rms || 0));
              }
            };
            source.connect(worklet);
            worklet.connect(sinkGain);
            sinkGain.connect(captureCtx.destination);
            captureWorkletRef.current = worklet;
            return;
          } catch {
            // Fallback to ScriptProcessorNode below if AudioWorklet is blocked by CSP/WebView
          } finally {
            if (workletUrl) {
              URL.revokeObjectURL(workletUrl);
            }
          }
        }

        // Fallback: ScriptProcessorNode
        if (captureCtx.state === 'closed') return;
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
      } finally {
        captureStartingRef.current = false;
      }
    },
    [handleCapturedFrame],
  );

  const startMic = useCallback(async () => {
    setMicError(null);
    // Unlock audio playback & capture contexts synchronously inside the tap gesture
    unlockAudio();

    // Fast path: reuse existing live mic stream so OFF -> ON is instant & glitch-free
    const existingStream = localStreamRef.current;
    const existingTrack = existingStream?.getAudioTracks()[0];
    if (existingStream && existingTrack && existingTrack.readyState === 'live') {
      existingTrack.enabled = true;
      micActiveRef.current = true;
      setMicActive(true);
      sendRaw({ type: 'seat:mute', muted: false });

      if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
        const AudioCtx = getAudioContextConstructor();
        if (AudioCtx) {
          try {
            const ctx = new AudioCtx();
            audioCtxRef.current = ctx;
            await startCapturePipeline(ctx, existingStream);
          } catch {
            // Keep UI consistent
          }
        }
      } else {
        if (isCtxPaused(audioCtxRef.current)) {
          audioCtxRef.current.resume().catch(() => {});
        }
        if (!captureWorkletRef.current && !captureProcessorRef.current) {
          await startCapturePipeline(audioCtxRef.current, existingStream);
        }
      }

      unlockAudio();
      return true;
    }

    // Fresh acquisition path (first time enabling mic, or after OS ended track / leaveSeat)
    const AudioCtx = getAudioContextConstructor();
    let captureCtx: AudioContext | null = null;
    if (AudioCtx) {
      try {
        stopCapturePipeline();
        captureCtx = new AudioCtx();
        audioCtxRef.current = captureCtx;
        if (isCtxPaused(captureCtx)) {
          captureCtx.resume().catch(() => {});
        }
      } catch {
        captureCtx = null;
      }
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      if (captureCtx) {
        captureCtx.close().catch(() => {});
        audioCtxRef.current = null;
      }
      setMicError('Microphone API unavailable in this browser.');
      return false;
    }

    try {
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((t) => {
          t.onended = null;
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

      localStreamRef.current = stream;
      micActiveRef.current = true;
      setMicActive(true);
      sendRaw({ type: 'seat:mute', muted: false });

      // On iOS/Android, getUserMedia can interrupt AudioContexts — re-unlock immediately
      unlockAudio();

      if ((!captureCtx || captureCtx.state === 'closed') && AudioCtx) {
        captureCtx = new AudioCtx();
        audioCtxRef.current = captureCtx;
      }
      if (captureCtx) {
        await startCapturePipeline(captureCtx, stream);
      }

      unlockAudio();
      return true;
    } catch {
      micActiveRef.current = false;
      stopCapturePipeline();
      setMicError('Mic permission denied — allow microphone in browser settings to speak.');
      setMicActive(false);
      return false;
    }
  }, [releaseMic, sendRaw, startCapturePipeline, stopCapturePipeline, unlockAudio]);

  const toggleSpeaker = useCallback(() => {
    setSpeakerMuted((prev) => {
      const next = !prev;
      speakerMutedRef.current = next;
      if (speakerGainRef.current && playbackCtxRef.current && playbackCtxRef.current.state !== 'closed') {
        speakerGainRef.current.gain.setValueAtTime(
          next ? 0 : RELAY_OUTPUT_GAIN,
          playbackCtxRef.current.currentTime,
        );
      }
      if (!next) {
        unlockAudio();
      } else {
        setAudioBlocked(false);
      }
      return next;
    });
  }, [unlockAudio]);

  // Keep playback & capture AudioContexts unlocked across taps and tab switches
  useEffect(() => {
    if (!roomId || !user) return;
    const handleGesture = () => unlockAudio();
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') unlockAudio();
    };
    window.addEventListener('pointerdown', handleGesture, { passive: true });
    window.addEventListener('touchstart', handleGesture, { passive: true });
    window.addEventListener('click', handleGesture, { passive: true });
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('pointerdown', handleGesture);
      window.removeEventListener('touchstart', handleGesture);
      window.removeEventListener('click', handleGesture);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [roomId, user, unlockAudio]);

  useEffect(() => {
    if (!roomId || !user) return;
    const initialState = buildInitialRoomState(roomId, hostUid, user);
    setRoomInitReceived(false);
    setRoomState(initialState);
    seatsRef.current = initialState.seats;
    participantsRef.current = [];
    lastSeatIndexRef.current = hostUid === user.uid ? 0 : null;

    let unmounted = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws`;

    const applyRoomState = (nextState: RoomLiveState) => {
      let nextSeats = [...(nextState.seats || [])];
      const serverUserSeat = nextSeats.find((s) => s.userId === user.uid);
      const desiredSeat = lastSeatIndexRef.current;

      if (serverUserSeat) {
        lastSeatIndexRef.current = serverUserSeat.seatIndex;
      } else if (desiredSeat !== null) {
        const isForbiddenOwnerSeat = Boolean(hostUid && desiredSeat === 0 && user.uid !== hostUid);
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
            userTag: initialUserTagRef.current,
          }),
        );
        if (pendingPayloadsRef.current.length > 0) {
          const queued = pendingPayloadsRef.current;
          pendingPayloadsRef.current = [];
          for (const item of queued) {
            ws.send(item);
          }
        }
      };

      ws.onmessage = (event) => {
        if (unmounted) return;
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

        if (type === 'room:init') {
          setRoomInitReceived(true);
          if (msg.state) {
            const nextState = msg.state as RoomLiveState;
            const serverUserSeat = nextState.seats.find((s) => s.userId === user.uid);
            const desiredSeat = lastSeatIndexRef.current;
            applyRoomState(nextState);
            if (serverUserSeat) {
              if (micActiveRef.current && serverUserSeat.muted) {
                sendRaw({ type: 'seat:mute', muted: false });
              }
            } else if (desiredSeat !== null) {
              const isForbiddenOwnerSeat = Boolean(hostUid && desiredSeat === 0 && user.uid !== hostUid);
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
            applyRoomState(msg.state as RoomLiveState);
          }
          return;
        }

        if (type === 'user:left') {
          const remoteClientId = String(msg.clientId || '');
          if (remoteClientId) {
            nextPlayTimeBySenderRef.current.delete(remoteClientId);
          }
          if (msg.state) {
            applyRoomState(msg.state as RoomLiveState);
          }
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
        if (unmounted) return;
        setConnected(false);
        nextPlayTimeBySenderRef.current.clear();
        reconnectTimer = setTimeout(connect, 1500);
      };

      ws.onerror = () => {
        ws.close();
      };
    };

    connect();

    return () => {
      unmounted = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      releaseMic();
      if (playbackCtxRef.current) {
        playbackCtxRef.current.onstatechange = null;
        playbackCtxRef.current.close().catch(() => {});
        playbackCtxRef.current = null;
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
    playRelayPcmFrame,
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
    (seatIndex: number) => {
      if (!user || !Number.isInteger(seatIndex) || seatIndex < 0 || seatIndex >= 11) return;
      if (hostUid && seatIndex === 0 && user.uid !== hostUid) return;
      lastSeatIndexRef.current = seatIndex;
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
            muted: !micActiveRef.current,
            speaking: false,
            locked: false,
          },
        ].sort((a, b) => a.seatIndex - b.seatIndex);
        seatsRef.current = nextSeats;
        return { ...prev, seats: nextSeats };
      });
      sendRaw({ type: 'seat:claim', seatIndex, muted: !micActiveRef.current });
    },
    [hostUid, sendRaw, user],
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
      sendRaw({ type: 'room:mode_change', mode });
    },
    [sendRaw],
  );

  const setYoutubeVideo = useCallback(
    (urlOrId: string) => {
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
      sendRaw({ type: 'room:auction_action', ...params });
    },
    [sendRaw],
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
    roomState,
    micActive,
    speakerMuted,
    audioBlocked,
    micError,
    localVolume,
    startMic,
    stopMic,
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
