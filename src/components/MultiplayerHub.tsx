import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Crown,
  Dices,
  Flag,
  Gamepad2,
  Globe,
  Headphones,
  HelpCircle,
  MessageCircle,
  Mic,
  MicOff,
  PhoneOff,
  Radio,
  RotateCcw,
  Send,
  Sparkles,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useVoiceRoomSocket } from '../hooks/useVoiceRoomSocket';
import { COVER_IMAGES } from '../lib/catalog';
import {
  createWorldMessageId,
  postWorldChatMessage,
  submitChatReport,
  subscribeToWorldChatMessages,
} from '../lib/firestoreService';
import { playDiceRattle, playWinFanfare } from '../lib/sound';
import type { UserAccount, VoiceRoom } from '../types';
import { QuickEmojiPicker } from './QuickEmojiPicker';
import { VipBadge } from './VipBadge';

export type MultiplayerHubTab = 'chat' | 'games' | 'voice' | 'online';
type ActiveGameKind = 'ttt' | 'dice' | 'quiz';

interface LobbyPlayer {
  userId: string;
  displayName: string;
  photoURL?: string;
  vipLevel: number;
}

interface WorldChatMsg {
  id: string;
  senderUid: string;
  senderName: string;
  senderPhoto?: string;
  vipLevel: number;
  text: string;
  kind: 'chat' | 'system' | 'room_invite' | 'game';
  roomId?: string;
  roomTitle?: string;
  createdAt: number;
}

interface TicTacToeState {
  board: Array<'X' | 'O' | null>;
  players: { X: LobbyPlayer | null; O: LobbyPlayer | null };
  turn: 'X' | 'O';
  winner: 'X' | 'O' | 'draw' | null;
  winningLine: number[] | null;
  roundId: number;
}

interface DicePlayerEntry {
  userId: string;
  displayName: string;
  photoURL?: string;
  dice: [number, number] | null;
  total: number | null;
  rolledAt: number | null;
}

interface DiceDuelState {
  status: 'waiting' | 'finished';
  players: DicePlayerEntry[];
  winners: string[];
  roundId: number;
}

interface QuizScoreEntry {
  userId: string;
  displayName: string;
  photoURL?: string;
  score: number;
}

interface QuizState {
  status: 'idle' | 'question' | 'reveal';
  questionNumber: number;
  totalQuestions: number;
  questionText: string;
  options: string[];
  correctOption: number | null;
  endsAt: number;
  answeredUids: string[];
  scores: QuizScoreEntry[];
}

interface MultiplayerHubProps {
  user: UserAccount;
  vipLevel?: number;
  rooms: VoiceRoom[];
  myRoom?: VoiceRoom | null;
  initialTab?: MultiplayerHubTab;
  onClose: () => void;
  onSelectRoom: (room: VoiceRoom) => void;
  onOpenCreateRoom: () => void;
  onOpenUserProfile: (target: { uid: string; displayName: string; photoURL?: string }) => void;
  onOpenDirectChat: (target: { uid: string; displayName: string; photoURL?: string }) => void;
  onToast?: (msg: string) => void;
}

const LION_LOGO = '/assets/aistudio/75249b58a19241f60e4f5ec4ad3b80c4_895d5d41.jpg';
const DICE_FACES = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
const MULTIPLAYER_GLOBAL_VOICE_ROOM_ID = 'multiplayer_global_voice';
const MAX_GLOBAL_VOICE_SEATS = 24;

interface LobbyVoiceSummary {
  voiceCount: number;
  speakerCount: number;
  seatedCount: number;
  speakingNames: string[];
}

export function MultiplayerHub({
  user,
  vipLevel = 0,
  rooms,
  myRoom = null,
  initialTab = 'chat',
  onClose,
  onSelectRoom,
  onOpenCreateRoom,
  onOpenUserProfile,
  onOpenDirectChat,
  onToast,
}: MultiplayerHubProps) {
  const [activeTab, setActiveTab] = useState<MultiplayerHubTab>(initialTab);
  const [activeGame, setActiveGame] = useState<ActiveGameKind>('ttt');
  const [connected, setConnected] = useState(false);
  const [onlinePlayers, setOnlinePlayers] = useState<LobbyPlayer[]>([]);
  const [cloudMessages, setCloudMessages] = useState<WorldChatMsg[]>([]);
  const [liveMessages, setLiveMessages] = useState<WorldChatMsg[]>([]);
  const [draft, setDraft] = useState('');
  const [reportTarget, setReportTarget] = useState<WorldChatMsg | null>(null);
  const [reportReason, setReportReason] = useState('');
  const [submittingReport, setSubmittingReport] = useState(false);
  const [ttt, setTtt] = useState<TicTacToeState>({
    board: Array(9).fill(null),
    players: { X: null, O: null },
    turn: 'X',
    winner: null,
    winningLine: null,
    roundId: 1,
  });
  const [dice, setDice] = useState<DiceDuelState>({
    status: 'waiting',
    players: [],
    winners: [],
    roundId: 1,
  });
  const [quiz, setQuiz] = useState<QuizState>({
    status: 'idle',
    questionNumber: 0,
    totalQuestions: 5,
    questionText: '',
    options: [],
    correctOption: null,
    endsAt: 0,
    answeredUids: [],
    scores: [],
  });
  const [myQuizChoice, setMyQuizChoice] = useState<number | null>(null);
  const [nowTick, setNowTick] = useState(Date.now());
  const [voiceJoined, setVoiceJoined] = useState(false);
  const [voiceSummary, setVoiceSummary] = useState<LobbyVoiceSummary>({
    voiceCount: 0,
    speakerCount: 0,
    seatedCount: 0,
    speakingNames: [],
  });

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectRef = useRef<number | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const unmountedRef = useRef(false);
  const wantAutoSeatRef = useRef(false);

  const voice = useVoiceRoomSocket({
    roomId: voiceJoined ? MULTIPLAYER_GLOBAL_VOICE_ROOM_ID : null,
    user,
    vipLevel,
  });

  const messages = useMemo(() => {
    const map = new Map<string, WorldChatMsg>();
    for (const m of cloudMessages) map.set(m.id, m);
    for (const m of liveMessages) {
      if (!map.has(m.id)) map.set(m.id, m);
    }
    return Array.from(map.values())
      .sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id))
      .slice(-100);
  }, [cloudMessages, liveMessages]);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  // Persistent Firestore World Chat history & live updates across devices/restarts
  useEffect(() => {
    const unsub = subscribeToWorldChatMessages((list) => {
      setCloudMessages(
        list.map((m) => ({
          id: m.id,
          senderUid: m.senderUid,
          senderName: m.senderName,
          senderPhoto: m.senderPhoto,
          vipLevel: m.vipLevel || 0,
          text: m.text,
          kind: m.kind,
          roomId: m.roomId,
          roomTitle: m.roomTitle,
          createdAt: m.createdAt,
        })),
      );
    });
    return unsub;
  }, []);

  useEffect(() => {
    unmountedRef.current = false;

    const connect = () => {
      if (unmountedRef.current) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const socket = new WebSocket(`${proto}//${window.location.host}/ws-lobby`);
      wsRef.current = socket;

      socket.onopen = () => {
        if (unmountedRef.current) return;
        setConnected(true);
        socket.send(
          JSON.stringify({
            type: 'lobby:join',
            userId: user.uid,
            displayName: user.displayName,
            photoURL: user.photoURL,
            vipLevel,
          }),
        );
      };

      socket.onmessage = (event) => {
        try {
          const data = JSON.parse(String(event.data));
          if (data.type === 'lobby:init') {
            if (Array.isArray(data.onlinePlayers)) setOnlinePlayers(data.onlinePlayers);
            if (Array.isArray(data.messages)) setLiveMessages(data.messages);
            if (data.ttt) setTtt(data.ttt);
            if (data.dice) setDice(data.dice);
            if (data.quiz) setQuiz(data.quiz);
            if (data.voiceSummary) setVoiceSummary(data.voiceSummary);
          } else if (data.type === 'lobby:presence') {
            if (Array.isArray(data.onlinePlayers)) setOnlinePlayers(data.onlinePlayers);
          } else if (data.type === 'lobby:voice_presence' && data.voiceSummary) {
            setVoiceSummary(data.voiceSummary);
          } else if (data.type === 'world:message' && data.message) {
            setLiveMessages((prev) => {
              if (prev.some((m) => m.id === data.message.id)) return prev;
              return [...prev, data.message].slice(-80);
            });
          } else if (data.type === 'game:ttt' && data.ttt) {
            setTtt(data.ttt);
            if (data.ttt.winner) playWinFanfare();
          } else if (data.type === 'game:dice' && data.dice) {
            setDice(data.dice);
            if (data.dice.status === 'finished') playWinFanfare();
          } else if (data.type === 'game:quiz' && data.quiz) {
            setQuiz((prev) => {
              if (prev.questionNumber !== data.quiz.questionNumber || data.quiz.status === 'idle') {
                setMyQuizChoice(null);
              }
              return data.quiz;
            });
          }
        } catch {
          // ignore malformed event
        }
      };

      socket.onclose = () => {
        setConnected(false);
        if (!unmountedRef.current) {
          reconnectRef.current = window.setTimeout(connect, 2000);
        }
      };

      socket.onerror = () => {
        socket.close();
      };
    };

    const handleWake = () => {
      if (unmountedRef.current) return;
      if (document.visibilityState && document.visibilityState !== 'visible') return;
      const cur = wsRef.current;
      if (!cur || cur.readyState === WebSocket.CLOSED || cur.readyState === WebSocket.CLOSING) {
        if (reconnectRef.current) {
          window.clearTimeout(reconnectRef.current);
          reconnectRef.current = null;
        }
        connect();
      }
    };

    window.addEventListener('online', handleWake);
    document.addEventListener('visibilitychange', handleWake);
    connect();
    return () => {
      unmountedRef.current = true;
      window.removeEventListener('online', handleWake);
      document.removeEventListener('visibilitychange', handleWake);
      if (reconnectRef.current) window.clearTimeout(reconnectRef.current);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [user.uid, user.displayName, user.photoURL, vipLevel]);

  // Countdown tick for live Quiz Battle
  useEffect(() => {
    if (quiz.status !== 'question') return;
    const id = window.setInterval(() => setNowTick(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [quiz.status]);

  // Auto-scroll World Chat
  useEffect(() => {
    if (activeTab === 'chat' && chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [messages.length, activeTab]);

  // Auto-claim first open voice seat when user joins Server Voice
  useEffect(() => {
    if (!voiceJoined || !voice.roomInitReceived || !wantAutoSeatRef.current) return;
    wantAutoSeatRef.current = false;
    const alreadySeated = voice.roomState.seats.some((s) => s.userId === user.uid);
    if (alreadySeated) return;
    const taken = new Set(voice.roomState.seats.map((s) => s.seatIndex));
    for (let i = 0; i < MAX_GLOBAL_VOICE_SEATS; i += 1) {
      if (!taken.has(i) && !voice.roomState.lockedSeats.includes(i)) {
        voice.claimSeat(i, { startUnmuted: voice.micActive });
        break;
      }
    }
  }, [
    voiceJoined,
    voice.roomInitReceived,
    voice.roomState.seats,
    voice.roomState.lockedSeats,
    voice.micActive,
    voice.claimSeat,
    user.uid,
  ]);

  const myVoiceSeat = useMemo(
    () => voice.roomState.seats.find((s) => s.userId === user.uid) || null,
    [voice.roomState.seats, user.uid],
  );

  const uniqueVoiceParticipants = useMemo(() => {
    const map = new Map<
      string,
      { userId: string; displayName: string; photoURL?: string; vipLevel?: number }
    >();
    for (const p of voice.roomState.participants || []) {
      map.set(p.userId, p);
    }
    return Array.from(map.values());
  }, [voice.roomState.participants]);

  const voiceListeners = useMemo(() => {
    const seatedUids = new Set(voice.roomState.seats.map((s) => s.userId));
    return uniqueVoiceParticipants.filter((p) => !seatedUids.has(p.userId));
  }, [uniqueVoiceParticipants, voice.roomState.seats]);

  const serverVoiceLiveCount = voiceJoined
    ? Math.max(uniqueVoiceParticipants.length, voice.roomState.seats.length)
    : voiceSummary.voiceCount;

  const findOpenVoiceSeat = () => {
    const taken = new Set(voice.roomState.seats.map((s) => s.seatIndex));
    for (let i = 0; i < MAX_GLOBAL_VOICE_SEATS; i += 1) {
      if (!taken.has(i) && !voice.roomState.lockedSeats.includes(i)) {
        return i;
      }
    }
    return null;
  };

  const handleJoinServerVoice = async (withMic: boolean) => {
    wantAutoSeatRef.current = withMic;
    setVoiceJoined(true);
    voice.unlockAudio();
    if (withMic && !voice.micActive) {
      const ok = await voice.startMic();
      if (!ok) {
        onToast?.('Microphone allow karein ya Listener mode me sunein.');
      }
    }
  };

  const handleToggleServerMic = async () => {
    if (!voiceJoined) {
      await handleJoinServerVoice(true);
      return;
    }
    voice.unlockAudio();
    if (voice.micActive) {
      voice.stopMic();
      return;
    }
    if (!myVoiceSeat) {
      const openSeat = findOpenVoiceSeat();
      if (openSeat !== null) {
        voice.claimSeat(openSeat, { startUnmuted: true });
      }
    }
    await voice.startMic();
  };

  const handleLeaveServerVoice = () => {
    wantAutoSeatRef.current = false;
    voice.stopMic();
    voice.leaveSeat();
    setVoiceJoined(false);
  };

  const handleInviteWorldToServerVoice = () => {
    const text = 'Live Server Voice Call chal raha hai! Sab log yahan mic ON karke live baat karein 🎙️🔊';
    const msgId = createWorldMessageId();
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'world:send',
          kind: 'room_invite',
          roomId: MULTIPLAYER_GLOBAL_VOICE_ROOM_ID,
          roomTitle: 'Live Server Voice',
          text,
          messageId: msgId,
        }),
      );
    }
    postWorldChatMessage({
      sender: user,
      text,
      kind: 'room_invite',
      vipLevel,
      roomId: MULTIPLAYER_GLOBAL_VOICE_ROOM_ID,
      roomTitle: 'Live Server Voice',
      customMessageId: msgId,
    }).catch(() => {});
    onToast?.('Server Voice invite World Chat me share ho gaya!');
  };

  const sendEvent = (payload: Record<string, unknown>) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
    } else {
      onToast?.('Reconnecting to live multiplayer server...');
    }
  };

  const handleSendWorldMsg = (e?: React.FormEvent) => {
    e?.preventDefault();
    const clean = draft.trim();
    if (!clean) return;
    const msgId = createWorldMessageId();
    setDraft('');
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'world:send', text: clean, messageId: msgId }));
    }
    postWorldChatMessage({
      sender: user,
      text: clean,
      kind: 'chat',
      vipLevel,
      customMessageId: msgId,
    }).catch((err) => {
      onToast?.(err instanceof Error ? err.message : 'Could not send message.');
    });
  };

  const handleShareMyRoom = () => {
    const inviteRoom = myRoom || rooms[0];
    if (!inviteRoom) {
      onOpenCreateRoom();
      return;
    }
    const text = `Aao sab log "${inviteRoom.title}" voice room me baat aur game khelte hain! 🎙️`;
    const msgId = createWorldMessageId();
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'world:send',
          kind: 'room_invite',
          roomId: inviteRoom.roomId,
          roomTitle: inviteRoom.title,
          text,
          messageId: msgId,
        }),
      );
    }
    postWorldChatMessage({
      sender: user,
      text,
      kind: 'room_invite',
      vipLevel,
      roomId: inviteRoom.roomId,
      roomTitle: inviteRoom.title,
      customMessageId: msgId,
    }).catch(() => {});
    onToast?.('Room invite shared in World Chat!');
  };

  const myTttSlot = useMemo<'X' | 'O' | null>(() => {
    if (ttt.players.X?.userId === user.uid) return 'X';
    if (ttt.players.O?.userId === user.uid) return 'O';
    return null;
  }, [ttt.players, user.uid]);

  const myDiceEntry = useMemo(
    () => dice.players.find((p) => p.userId === user.uid) || null,
    [dice.players, user.uid],
  );

  const quizSecondsLeft = Math.max(0, Math.ceil((quiz.endsAt - nowTick) / 1000));
  const hasAnsweredQuiz = quiz.answeredUids.includes(user.uid) || myQuizChoice !== null;

  return (
    <div className="fixed inset-0 z-[60] bg-[#120B14] text-[#F7F5F0] flex flex-col">
      {/* Header */}
      <header className="h-14 px-3.5 bg-[#1D1221] border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onClose}
            aria-label="Back"
            className="w-9 h-9 rounded-full bg-white/8 hover:bg-white/15 flex items-center justify-center text-[#FDE68A] cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <h1 className="text-[15px] font-extrabold truncate flex items-center gap-1.5">
              <span>Live Multiplayer Hub</span>
            </h1>
            <p className="text-[11px] text-[#B9B2C6] flex items-center gap-1.5 leading-none mt-0.5">
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  connected ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
                }`}
              />
              <span>
                {connected ? `${onlinePlayers.length} online right now` : 'Connecting...'}
              </span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="w-9 h-9 rounded-full bg-white/8 hover:bg-white/15 flex items-center justify-center text-white/80 cursor-pointer shrink-0"
        >
          <X className="w-4.5 h-4.5" />
        </button>
      </header>

      {/* Top Mode Switcher */}
      <nav className="grid grid-cols-4 gap-1.5 px-3 py-2 bg-[#1A101E] border-b border-white/8 shrink-0">
        {[
          { id: 'chat' as const, label: 'World Chat', Icon: Globe },
          { id: 'games' as const, label: 'Play Games', Icon: Gamepad2 },
          {
            id: 'voice' as const,
            label: serverVoiceLiveCount > 0 ? `Voice (${serverVoiceLiveCount})` : 'Voice Talk',
            Icon: Mic,
          },
          { id: 'online' as const, label: `Online (${onlinePlayers.length})`, Icon: Users },
        ].map(({ id, label, Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`min-h-[38px] rounded-xl text-[11px] font-bold flex flex-col sm:flex-row items-center justify-center gap-1 cursor-pointer transition-all ${
                active
                  ? 'bg-gradient-to-r from-[#F5B731] to-[#D97706] text-[#140E07] shadow-md'
                  : 'bg-white/5 text-[#C8C2D4] hover:bg-white/10'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Persistent Live Multiplayer Server Voice Bar (works across World Chat, Games & Voice Tab) */}
      <div className="px-3 py-2 bg-gradient-to-r from-[#1A2520] via-[#1B162B] to-[#23162D] border-b border-emerald-400/20 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <button
            type="button"
            onClick={() => setActiveTab('voice')}
            className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition-all ${
              voiceJoined && voice.micActive && voice.localVolume > 0.02
                ? 'bg-emerald-500 text-white ring-2 ring-emerald-300 animate-pulse'
                : voiceJoined
                  ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-400/40'
                  : 'bg-[#F5B731]/20 text-[#FDE68A] border border-[#F5B731]/40'
            }`}
            title="Open Server Voice Lounge"
          >
            <Headphones className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('voice')}
            className="min-w-0 text-left cursor-pointer"
          >
            <p className="text-[11.5px] font-extrabold text-white truncate flex items-center gap-1.5">
              <span>Server Live Voice</span>
              {voiceJoined ? (
                <span className="px-1.5 py-0.5 rounded bg-emerald-500/25 text-emerald-300 text-[9px] font-bold">
                  {voice.connected
                    ? voice.rtcPeerCount > 0
                      ? `WebRTC P2P (${voice.rtcPeerCount})`
                      : 'Voice Connected'
                    : 'Connecting...'}
                </span>
              ) : serverVoiceLiveCount > 0 ? (
                <span className="px-1.5 py-0.5 rounded bg-emerald-500/25 text-emerald-300 text-[9px] font-bold">
                  {serverVoiceLiveCount} Live
                </span>
              ) : null}
            </p>
            <p className="text-[10px] text-[#C8C2D4] truncate">
              {voiceJoined
                ? voice.micError
                  ? voice.micError
                  : voice.micActive
                    ? 'Mic ON — Sabhi connected players aapki awaaz sun sakte hain'
                    : 'Listening live — Mic ON karke baat karein'
                : voiceSummary.speakingNames.length > 0
                  ? `Speaking: ${voiceSummary.speakingNames.join(', ')}`
                  : 'Game khelte ya chat karte waqt live voice par baat karein'}
            </p>
          </button>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {!voiceJoined ? (
            <>
              <button
                type="button"
                onClick={() => void handleJoinServerVoice(false)}
                className="px-2.5 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-[#E5E0EE] text-[10.5px] font-bold cursor-pointer"
              >
                Listen
              </button>
              <button
                type="button"
                onClick={() => void handleJoinServerVoice(true)}
                className="px-3 py-1.5 rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 text-white text-[10.5px] font-extrabold flex items-center gap-1 cursor-pointer shadow"
              >
                <Mic className="w-3.5 h-3.5" />
                Join &amp; Talk
              </button>
            </>
          ) : (
            <>
              {voice.audioBlocked && (
                <button
                  type="button"
                  onClick={() => voice.unlockAudio()}
                  className="px-2.5 py-1.5 rounded-full bg-amber-500 text-[#140E07] text-[10px] font-extrabold animate-pulse cursor-pointer"
                >
                  Tap to Hear
                </button>
              )}
              <button
                type="button"
                onClick={() => void handleToggleServerMic()}
                className={`px-2.5 py-1.5 rounded-full text-[10.5px] font-extrabold flex items-center gap-1 cursor-pointer transition-all ${
                  voice.micActive
                    ? 'bg-emerald-500 text-white shadow'
                    : 'bg-white/10 hover:bg-white/20 text-[#FDE68A]'
                }`}
              >
                {voice.micActive ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
                {voice.micActive ? 'Mic ON' : 'Unmute'}
              </button>
              <button
                type="button"
                onClick={() => voice.toggleSpeaker()}
                title={voice.speakerMuted ? 'Unmute Speaker' : 'Mute Speaker'}
                className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer ${
                  voice.speakerMuted
                    ? 'bg-rose-500/25 text-rose-300 border border-rose-400/40'
                    : 'bg-white/10 text-white hover:bg-white/20'
                }`}
              >
                {voice.speakerMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={handleLeaveServerVoice}
                title="Leave Server Voice"
                className="w-8 h-8 rounded-full bg-rose-500/20 hover:bg-rose-500/35 text-rose-300 flex items-center justify-center cursor-pointer"
              >
                <PhoneOff className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* ============ 1. WORLD CHAT ============ */}
      {activeTab === 'chat' && (
        <div className="flex-1 flex flex-col overflow-hidden">
          <div className="px-3.5 py-2 bg-[#231628]/80 border-b border-white/6 flex items-center justify-between gap-2 shrink-0">
            <span className="text-[11px] text-[#E5E0EE] truncate">
              Sabhi online users ek saath baat &amp; game invite kar sakte hain
            </span>
            <button
              type="button"
              onClick={handleShareMyRoom}
              className="px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[10.5px] font-bold flex items-center gap-1 shrink-0 cursor-pointer hover:bg-emerald-500/30"
            >
              <Radio className="w-3 h-3" />
              Invite Room
            </button>
          </div>

          <div
            ref={chatScrollRef}
            className="flex-1 overflow-y-auto px-3.5 py-3 space-y-2.5 bg-gradient-to-b from-[#140C17] to-[#0F0911]"
          >
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-12 space-y-2">
                <Globe className="w-10 h-10 text-[#F5B731]/70" />
                <p className="text-sm font-bold text-[#F7F5F0]">Welcome to World Chat!</p>
                <p className="text-xs text-[#A9A4B2] max-w-xs">
                  Send a message to chat with every player online right now, or share a Voice Room invite.
                </p>
              </div>
            ) : (
              messages.map((m) => {
                if (m.kind === 'game' || m.kind === 'system') {
                  return (
                    <div key={m.id} className="flex justify-center">
                      <span className="px-3 py-1 rounded-full bg-[#F5B731]/15 border border-[#F5B731]/30 text-[11px] font-bold text-[#FDE68A] text-center">
                        {m.text}
                      </span>
                    </div>
                  );
                }

                const isMine = m.senderUid === user.uid;
                const matchedRoom = m.roomId
                  ? rooms.find((r) => r.roomId === m.roomId && r.status === 'active')
                  : null;

                return (
                  <div
                    key={m.id}
                    className={`flex items-start gap-2 ${isMine ? 'flex-row-reverse' : 'flex-row'}`}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        onOpenUserProfile({
                          uid: m.senderUid,
                          displayName: m.senderName,
                          photoURL: m.senderPhoto,
                        })
                      }
                      className="shrink-0 rounded-full cursor-pointer hover:scale-105 transition-transform"
                    >
                      <img
                        src={m.senderPhoto || LION_LOGO}
                        alt={m.senderName}
                        referrerPolicy="no-referrer"
                        className="w-8 h-8 rounded-full object-cover ring-1 ring-white/20"
                      />
                    </button>

                    <div className={`max-w-[78%] space-y-0.5 ${isMine ? 'items-end' : 'items-start'} flex flex-col`}>
                      <div className={`flex items-center gap-1.5 ${isMine ? 'flex-row-reverse' : 'flex-row'}`}>
                        <button
                          type="button"
                          onClick={() =>
                            onOpenUserProfile({
                              uid: m.senderUid,
                              displayName: m.senderName,
                              photoURL: m.senderPhoto,
                            })
                          }
                          className="text-[11px] font-bold text-[#FDE68A] hover:underline cursor-pointer truncate max-w-[140px]"
                        >
                          {m.senderName}
                        </button>
                        {m.vipLevel >= 1 && <VipBadge level={m.vipLevel} size="sm" />}
                        <span className="text-[9.5px] text-[#8F899D] tabular-nums">
                          {new Date(m.createdAt).toLocaleTimeString('en-IN', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                        {!isMine && m.senderUid && m.senderUid !== 'system' && (
                          <button
                            type="button"
                            onClick={() => setReportTarget(m)}
                            title="Report message"
                            className="p-0.5 text-[#8F899D] hover:text-amber-300 cursor-pointer"
                          >
                            <Flag className="w-3 h-3" />
                          </button>
                        )}
                      </div>

                      {m.kind === 'room_invite' ? (
                        <div className="rounded-2xl bg-gradient-to-br from-[#133D7C] to-[#1E293B] border border-[#60A5FA]/40 p-3 space-y-2 text-left">
                          <p className="text-xs font-semibold text-white">{m.text}</p>
                          <button
                            type="button"
                            onClick={() => {
                              if (m.roomId === MULTIPLAYER_GLOBAL_VOICE_ROOM_ID) {
                                setActiveTab('voice');
                                void handleJoinServerVoice(true);
                              } else if (matchedRoom) {
                                onClose();
                                onSelectRoom(matchedRoom);
                              } else {
                                setActiveTab('voice');
                              }
                            }}
                            className="w-full py-1.5 rounded-xl bg-emerald-500 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer hover:brightness-110"
                          >
                            <Mic className="w-3.5 h-3.5" />
                            <span>
                              {m.roomId === MULTIPLAYER_GLOBAL_VOICE_ROOM_ID
                                ? voiceJoined
                                  ? 'Open Server Voice'
                                  : 'Join Server Voice'
                                : matchedRoom
                                  ? `Join ${matchedRoom.title}`
                                  : 'Browse Voice Rooms'}
                            </span>
                          </button>
                        </div>
                      ) : (
                        <div
                          className={`px-3.5 py-2 rounded-2xl text-[13px] leading-relaxed break-words ${
                            isMine
                              ? 'bg-gradient-to-r from-[#F5B731] to-[#D97706] text-[#140E07] font-medium rounded-tr-xs'
                              : 'bg-[#26192C] border border-white/10 text-[#F7F5F0] rounded-tl-xs'
                          }`}
                        >
                          {m.text}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <form
            onSubmit={handleSendWorldMsg}
            className="p-3 bg-[#1D1221] border-t border-white/10 flex items-center gap-2 shrink-0"
          >
            <QuickEmojiPicker
              onSelect={(emoji) => setDraft((prev) => (prev + emoji).slice(0, 260))}
              buttonClassName="w-10 h-10 rounded-full bg-white/8 hover:bg-white/15 text-[#F5B731] flex items-center justify-center shrink-0 cursor-pointer"
            />
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              maxLength={260}
              placeholder="Sabke saath message likhein..."
              className="flex-1 h-10 px-4 rounded-full bg-white/8 border border-white/10 text-sm text-white placeholder:text-[#9892A6] focus:outline-none focus:border-[#F5B731]"
            />
            <button
              type="submit"
              disabled={!draft.trim()}
              className="h-10 px-4 rounded-full bg-gradient-to-r from-[#F5B731] to-[#D97706] text-[#140E07] text-xs font-extrabold flex items-center gap-1.5 disabled:opacity-45 cursor-pointer shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              Send
            </button>
          </form>
        </div>
      )}

      {/* ============ 2. LIVE MULTIPLAYER GAMES ============ */}
      {activeTab === 'games' && (
        <div className="flex-1 overflow-y-auto px-3.5 py-3.5 space-y-4">
          <div className="grid grid-cols-3 gap-2">
            {[
              { id: 'ttt' as const, label: 'Tic-Tac-Toe', Icon: Sparkles, desc: '2 Players' },
              { id: 'dice' as const, label: 'Dice Duel', Icon: Dices, desc: '2–6 Players' },
              { id: 'quiz' as const, label: 'Quiz Battle', Icon: HelpCircle, desc: 'All Players' },
            ].map(({ id, label, Icon, desc }) => {
              const active = activeGame === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveGame(id)}
                  className={`rounded-2xl p-2.5 border text-center flex flex-col items-center gap-1 cursor-pointer transition-all ${
                    active
                      ? 'bg-gradient-to-b from-[#3E1F5C] to-[#24103B] border-[#F5B731] shadow-lg'
                      : 'bg-white/5 border-white/10 hover:bg-white/10'
                  }`}
                >
                  <Icon className={`w-5 h-5 ${active ? 'text-[#FDE68A]' : 'text-[#A9A4B2]'}`} />
                  <span className="text-xs font-extrabold text-white">{label}</span>
                  <span className="text-[10px] text-[#B9B2C6]">{desc}</span>
                </button>
              );
            })}
          </div>

          {/* ---- Game A: Live Tic-Tac-Toe ---- */}
          {activeGame === 'ttt' && (
            <section className="rounded-3xl bg-[#1E1324] border border-white/10 p-4 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-extrabold text-white">Tic-Tac-Toe (Live 2P)</h2>
                  <p className="text-[11px] text-[#B9B2C6]">
                    {ttt.winner === 'draw'
                      ? 'Match Draw!'
                      : ttt.winner
                        ? `${ttt.players[ttt.winner]?.displayName || ttt.winner} won! 🎉`
                        : !ttt.players.X || !ttt.players.O
                          ? 'Waiting for 2 players to join seats'
                          : `Turn: ${ttt.players[ttt.turn]?.displayName} (${ttt.turn})`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => sendEvent({ type: 'ttt:reset' })}
                  className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Rematch
                </button>
              </div>

              {/* Player X & O Seats */}
              <div className="grid grid-cols-2 gap-2.5">
                {(['X', 'O'] as const).map((slot) => {
                  const p = ttt.players[slot];
                  const isTurn = !ttt.winner && ttt.players.X && ttt.players.O && ttt.turn === slot;
                  return (
                    <div
                      key={slot}
                      className={`rounded-2xl p-2.5 border flex items-center justify-between gap-2 ${
                        isTurn
                          ? 'bg-[#F5B731]/15 border-[#F5B731]'
                          : 'bg-white/5 border-white/10'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-8 h-8 rounded-xl font-black text-sm flex items-center justify-center shrink-0 ${
                            slot === 'X'
                              ? 'bg-[#3B82F6] text-white'
                              : 'bg-[#EC4899] text-white'
                          }`}
                        >
                          {slot}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-bold truncate">
                            {p ? p.displayName : 'Open Seat'}
                          </p>
                          <p className="text-[10px] text-[#A9A4B2]">
                            {isTurn ? 'Playing...' : p ? 'Ready' : 'Tap Join'}
                          </p>
                        </div>
                      </div>
                      {!p ? (
                        <button
                          type="button"
                          onClick={() => sendEvent({ type: 'ttt:join', slot })}
                          className="px-2.5 py-1 rounded-lg bg-emerald-500 text-white text-[11px] font-bold cursor-pointer shrink-0"
                        >
                          Join
                        </button>
                      ) : p.userId === user.uid ? (
                        <button
                          type="button"
                          onClick={() => sendEvent({ type: 'ttt:leave' })}
                          className="px-2 py-1 rounded-lg bg-rose-500/20 text-rose-300 text-[10px] font-bold cursor-pointer shrink-0"
                        >
                          Leave
                        </button>
                      ) : null}
                    </div>
                  );
                })}
              </div>

              {/* 3x3 Live Board */}
              <div className="grid grid-cols-3 gap-2.5 max-w-[290px] mx-auto">
                {ttt.board.map((cell, idx) => {
                  const isWinCell = ttt.winningLine?.includes(idx);
                  const canPlay =
                    !cell &&
                    !ttt.winner &&
                    ttt.players.X &&
                    ttt.players.O &&
                    myTttSlot === ttt.turn;
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={!canPlay}
                      onClick={() => sendEvent({ type: 'ttt:move', index: idx })}
                      className={`aspect-square rounded-2xl text-4xl font-black flex items-center justify-center border transition-all ${
                        isWinCell
                          ? 'bg-emerald-500/30 border-emerald-400 scale-[1.03]'
                          : 'bg-[#140C17] border-white/12'
                      } ${canPlay ? 'hover:bg-white/10 cursor-pointer active:scale-95' : 'cursor-default'}`}
                    >
                      <span className={cell === 'X' ? 'text-[#60A5FA]' : 'text-[#F472B6]'}>
                        {cell || ''}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* ---- Game B: Live Dice Duel ---- */}
          {activeGame === 'dice' && (
            <section className="rounded-3xl bg-[#1E1324] border border-white/10 p-4 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-extrabold text-white">Dice Duel (2–6 Players)</h2>
                  <p className="text-[11px] text-[#B9B2C6]">
                    {dice.status === 'finished'
                      ? 'Round finished! Highest 2-dice total wins!'
                      : 'Join & roll real server dice with everyone!'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => sendEvent({ type: 'dice:reset' })}
                  className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  New Round
                </button>
              </div>

              <div className="flex items-center gap-2">
                {!myDiceEntry || dice.status === 'finished' ? (
                  <button
                    type="button"
                    onClick={() => {
                      playDiceRattle();
                      sendEvent({ type: 'dice:roll' });
                    }}
                    className="flex-1 min-h-[44px] rounded-2xl bg-gradient-to-r from-[#F5B731] to-[#D97706] text-[#140E07] text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer hover:brightness-110"
                  >
                    <Dices className="w-4.5 h-4.5" />
                    {dice.status === 'finished' ? 'Start New Round & Roll' : 'Join & Roll Dice'}
                  </button>
                ) : myDiceEntry.dice === null ? (
                  <button
                    type="button"
                    onClick={() => {
                      playDiceRattle();
                      sendEvent({ type: 'dice:roll' });
                    }}
                    className="flex-1 min-h-[44px] rounded-2xl bg-gradient-to-r from-[#2EC4B6] to-[#0D9488] text-white text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Dices className="w-4.5 h-4.5" />
                    Roll My Dice!
                  </button>
                ) : (
                  <div className="flex-1 min-h-[44px] rounded-2xl bg-white/8 border border-white/10 flex items-center justify-center text-xs font-bold text-[#FDE68A]">
                    You rolled {myDiceEntry.total}! Waiting for other players...
                  </div>
                )}
              </div>

              <div className="space-y-2">
                {dice.players.length === 0 ? (
                  <p className="text-center text-xs text-[#A9A4B2] py-6">
                    No rolls yet. Tap &ldquo;Join &amp; Roll Dice&rdquo; to start!
                  </p>
                ) : (
                  dice.players.map((p) => {
                    const isWinner = dice.status === 'finished' && dice.winners.includes(p.userId);
                    return (
                      <div
                        key={p.userId}
                        className={`rounded-2xl p-3 border flex items-center justify-between gap-3 ${
                          isWinner
                            ? 'bg-[#F5B731]/20 border-[#F5B731]'
                            : 'bg-white/5 border-white/10'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img
                            src={p.photoURL || LION_LOGO}
                            alt={p.displayName}
                            referrerPolicy="no-referrer"
                            className="w-9 h-9 rounded-full object-cover shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-bold truncate flex items-center gap-1.5">
                              <span>{p.displayName}</span>
                              {isWinner && <Crown className="w-3.5 h-3.5 text-[#FDE68A]" />}
                            </p>
                            <p className="text-[10.5px] text-[#B9B2C6]">
                              {p.dice ? 'Rolled' : 'Rolling...'}
                            </p>
                          </div>
                        </div>
                        {p.dice ? (
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-2xl leading-none">
                              {DICE_FACES[p.dice[0] - 1]}
                              {DICE_FACES[p.dice[1] - 1]}
                            </span>
                            <span className="px-2.5 py-1 rounded-lg bg-black/30 text-sm font-black text-[#FDE68A] tabular-nums">
                              {p.total}
                            </span>
                          </div>
                        ) : (
                          <span className="text-xs text-[#9892A6]">—</span>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </section>
          )}

          {/* ---- Game C: Live Quiz Battle ---- */}
          {activeGame === 'quiz' && (
            <section className="rounded-3xl bg-[#1E1324] border border-white/10 p-4 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-extrabold text-white">Live Quiz Battle</h2>
                  <p className="text-[11px] text-[#B9B2C6]">
                    {quiz.status === 'idle'
                      ? '5 quick questions — fastest right answer wins!'
                      : `Question ${quiz.questionNumber} / ${quiz.totalQuestions} · ${
                          quiz.status === 'reveal' ? 'Answer Revealed' : `${quizSecondsLeft}s left`
                        }`}
                  </p>
                </div>
                {quiz.status === 'idle' && (
                  <button
                    type="button"
                    onClick={() => sendEvent({ type: 'quiz:start' })}
                    className="px-3.5 py-2 rounded-full bg-gradient-to-r from-[#2EC4B6] to-[#0D9488] text-white text-xs font-extrabold cursor-pointer"
                  >
                    Start Quiz
                  </button>
                )}
              </div>

              {quiz.status !== 'idle' && (
                <div className="space-y-3">
                  <div className="rounded-2xl bg-[#140C17] border border-white/10 p-4 text-center">
                    <p className="text-sm sm:text-base font-extrabold text-white leading-snug">
                      {quiz.questionText}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {quiz.options.map((opt, idx) => {
                      const isCorrect = quiz.status === 'reveal' && quiz.correctOption === idx;
                      const isPicked = myQuizChoice === idx;
                      return (
                        <button
                          key={idx}
                          type="button"
                          disabled={quiz.status !== 'question' || hasAnsweredQuiz}
                          onClick={() => {
                            setMyQuizChoice(idx);
                            sendEvent({ type: 'quiz:answer', choice: idx });
                          }}
                          className={`min-h-[44px] px-3.5 rounded-2xl border text-left text-xs font-bold transition-all cursor-pointer disabled:cursor-default ${
                            isCorrect
                              ? 'bg-emerald-500/30 border-emerald-400 text-emerald-100'
                              : isPicked
                                ? 'bg-[#F5B731]/25 border-[#F5B731] text-[#FDE68A]'
                                : 'bg-white/6 border-white/12 text-white hover:bg-white/12'
                          }`}
                        >
                          <span className="mr-2 opacity-70">{String.fromCharCode(65 + idx)}.</span>
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Live Scoreboard */}
              <div className="space-y-2 pt-2 border-t border-white/10">
                <p className="text-xs font-bold text-[#FDE68A] flex items-center gap-1.5">
                  <Trophy className="w-3.5 h-3.5" />
                  Live Scoreboard
                </p>
                {quiz.scores.length === 0 ? (
                  <p className="text-xs text-[#A9A4B2]">Start a match to compete with players live!</p>
                ) : (
                  <div className="space-y-1.5">
                    {quiz.scores.map((s, idx) => (
                      <div
                        key={s.userId}
                        className="rounded-xl bg-white/5 px-3 py-2 flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-5 text-xs font-black text-[#FDE68A] tabular-nums">
                            #{idx + 1}
                          </span>
                          <img
                            src={s.photoURL || LION_LOGO}
                            alt={s.displayName}
                            referrerPolicy="no-referrer"
                            className="w-7 h-7 rounded-full object-cover shrink-0"
                          />
                          <span className="text-xs font-bold truncate">{s.displayName}</span>
                        </div>
                        <span className="text-xs font-extrabold text-emerald-300 tabular-nums">
                          {s.score} pts
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          )}
        </div>
      )}

      {/* ============ 3. VOICE TALK (Live Multiplayer Server Voice + Voice Rooms) ============ */}
      {activeTab === 'voice' && (
        <div className="flex-1 overflow-y-auto px-3.5 py-3.5 space-y-5">
          {/* Section A: Multiplayer Server Live Voice Lounge */}
          <section className="rounded-3xl bg-gradient-to-br from-[#142923] via-[#1B1326] to-[#23152A] border border-emerald-400/30 p-4 space-y-4 shadow-xl">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-extrabold text-white flex items-center gap-1.5">
                    <Headphones className="w-4.5 h-4.5 text-emerald-400" />
                    <span>Live Server Voice Channel</span>
                  </h2>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[10px] font-bold">
                    {voiceJoined
                      ? voice.voiceTransport === 'webrtc'
                        ? 'WebRTC HD'
                        : voice.voiceTransport === 'relay'
                          ? 'Live Audio'
                          : 'Connecting'
                      : `${serverVoiceLiveCount} Live`}
                  </span>
                </div>
                <p className="text-[11px] text-[#C8C2D4]">
                  Yahan join karke sabhi multiplayer players ke saath live voice chat karein (24 mic seats + unlimited listeners)
                </p>
              </div>

              <button
                type="button"
                onClick={handleInviteWorldToServerVoice}
                className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-[#FDE68A] text-[11px] font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Radio className="w-3.5 h-3.5" />
                Invite All
              </button>
            </div>

            {voice.micError && (
              <div className="rounded-2xl bg-rose-500/15 border border-rose-400/35 px-3 py-2 flex items-center justify-between gap-2 text-xs text-rose-200">
                <span>{voice.micError}</span>
                <button
                  type="button"
                  onClick={voice.clearMicError}
                  className="text-[10px] font-bold underline cursor-pointer shrink-0"
                >
                  Dismiss
                </button>
              </div>
            )}

            {!voiceJoined ? (
              <div className="rounded-2xl bg-black/25 border border-white/10 p-4 text-center space-y-3">
                <div className="w-12 h-12 rounded-full bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center mx-auto text-emerald-300">
                  <Mic className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-extrabold text-white">
                    {serverVoiceLiveCount > 0
                      ? `${serverVoiceLiveCount} player abhi live baat kar rahe hain`
                      : 'Multiplayer Server Voice Call Ready hai'}
                  </p>
                  <p className="text-[11px] text-[#B9B2C6] max-w-sm mx-auto">
                    Join &amp; Talk dabate hi aapka mic aur speaker live server se jud jayega — game khelte ya world chat karte waqt bhi voice ON rahegi.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => void handleJoinServerVoice(true)}
                    className="px-4 py-2.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer shadow-lg hover:brightness-110"
                  >
                    <Mic className="w-4 h-4" />
                    Join &amp; Talk (Mic ON)
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleJoinServerVoice(false)}
                    className="px-4 py-2.5 rounded-2xl bg-white/10 hover:bg-white/20 text-[#F7F5F0] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Headphones className="w-4 h-4" />
                    Join as Listener
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3.5">
                {/* Control Bar inside Lounge */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleToggleServerMic()}
                    className={`flex-1 min-w-[140px] py-2.5 px-3 rounded-2xl text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                      voice.micActive
                        ? 'bg-emerald-500 text-white shadow-md'
                        : 'bg-[#F5B731] text-[#140E07] hover:brightness-110'
                    }`}
                  >
                    {voice.micActive ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
                    {voice.micActive ? 'Mic ON (Tap to Mute)' : 'Turn Mic ON'}
                  </button>

                  <button
                    type="button"
                    onClick={() => voice.toggleSpeaker()}
                    className={`py-2.5 px-3.5 rounded-2xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                      voice.speakerMuted
                        ? 'bg-rose-500/25 text-rose-200 border border-rose-400/40'
                        : 'bg-white/10 text-white hover:bg-white/20'
                    }`}
                  >
                    {voice.speakerMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                    {voice.speakerMuted ? 'Speaker Muted' : 'Speaker ON'}
                  </button>

                  {myVoiceSeat ? (
                    <button
                      type="button"
                      onClick={() => {
                        voice.stopMic();
                        voice.leaveSeat();
                      }}
                      className="py-2.5 px-3 rounded-2xl bg-white/10 hover:bg-white/20 text-[#E5E0EE] text-xs font-bold cursor-pointer"
                    >
                      Step Down
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        const openSeat = findOpenVoiceSeat();
                        if (openSeat !== null) {
                          voice.claimSeat(openSeat, { startUnmuted: true });
                          void voice.startMic();
                        } else {
                          onToast?.('All 24 mic seats are currently full.');
                        }
                      }}
                      className="py-2.5 px-3 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-xs font-bold cursor-pointer"
                    >
                      Take Mic Seat
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleLeaveServerVoice}
                    className="py-2.5 px-3.5 rounded-2xl bg-rose-500/25 hover:bg-rose-500/35 text-rose-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <PhoneOff className="w-3.5 h-3.5" />
                    Leave Call
                  </button>
                </div>

                {/* Live Mic Grid (occupied seats + quick join open slots) */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-[#C8C2D4]">
                    <span className="font-bold text-[#FDE68A]">
                      Active Speakers ({voice.roomState.seats.length} / {MAX_GLOBAL_VOICE_SEATS})
                    </span>
                    <span>
                      {uniqueVoiceParticipants.length} total connected
                    </span>
                  </div>

                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                    {Array.from(
                      { length: Math.min(MAX_GLOBAL_VOICE_SEATS, Math.max(8, voice.roomState.seats.length + 4)) },
                      (_, idx) => idx,
                    ).map((seatIdx) => {
                      const seat = voice.roomState.seats.find((s) => s.seatIndex === seatIdx);
                      const isMine = seat?.userId === user.uid;
                      const isSpeaking = Boolean(
                        seat && !seat.muted && (seat.speaking || (isMine && voice.localVolume > 0.02)),
                      );
                      if (!seat) {
                        return (
                          <button
                            key={seatIdx}
                            type="button"
                            onClick={() => {
                              voice.claimSeat(seatIdx, { startUnmuted: true });
                              void voice.startMic();
                            }}
                            className="rounded-2xl bg-white/5 hover:bg-white/10 border border-dashed border-white/15 py-3 px-2 flex flex-col items-center justify-center gap-1 cursor-pointer transition-all"
                          >
                            <span className="w-9 h-9 rounded-full bg-white/8 flex items-center justify-center text-[#A9A4B2]">
                              <Mic className="w-4 h-4" />
                            </span>
                            <span className="text-[10px] font-semibold text-[#A9A4B2]">
                              Mic #{seatIdx + 1}
                            </span>
                          </button>
                        );
                      }

                      return (
                        <div
                          key={seatIdx}
                          className={`rounded-2xl p-2.5 border flex flex-col items-center gap-1.5 text-center transition-all ${
                            isSpeaking
                              ? 'bg-emerald-500/20 border-emerald-400 shadow-lg'
                              : 'bg-[#181120] border-white/12'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() =>
                              onOpenUserProfile({
                                uid: seat.userId,
                                displayName: seat.displayName,
                                photoURL: seat.photoURL,
                              })
                            }
                            className="relative cursor-pointer"
                          >
                            <img
                              src={seat.photoURL || LION_LOGO}
                              alt={seat.displayName}
                              referrerPolicy="no-referrer"
                              className={`w-11 h-11 rounded-full object-cover ${
                                isSpeaking
                                  ? 'ring-2 ring-emerald-400 ring-offset-2 ring-offset-[#181120]'
                                  : 'ring-1 ring-white/25'
                              }`}
                            />
                            <span
                              className={`absolute -bottom-0.5 -right-0.5 w-4.5 h-4.5 rounded-full flex items-center justify-center border border-[#181120] ${
                                seat.muted ? 'bg-rose-500 text-white' : 'bg-emerald-500 text-white'
                              }`}
                            >
                              {seat.muted ? <MicOff className="w-2.5 h-2.5" /> : <Mic className="w-2.5 h-2.5" />}
                            </span>
                          </button>
                          <p className="text-[11px] font-bold text-white truncate w-full">
                            {seat.displayName}
                          </p>
                          <span className="text-[9.5px] font-semibold text-emerald-300">
                            {isSpeaking ? 'Speaking...' : seat.muted ? 'Muted' : 'Mic ON'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {voiceListeners.length > 0 && (
                  <div className="pt-2 border-t border-white/10 space-y-1.5">
                    <p className="text-[10.5px] font-bold text-[#A9A4B2]">
                      Listeners ({voiceListeners.length})
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {voiceListeners.map((listener) => (
                        <button
                          key={listener.userId}
                          type="button"
                          onClick={() =>
                            onOpenUserProfile({
                              uid: listener.userId,
                              displayName: listener.displayName,
                              photoURL: listener.photoURL,
                            })
                          }
                          className="px-2.5 py-1 rounded-full bg-white/8 hover:bg-white/15 flex items-center gap-1.5 text-[11px] text-white cursor-pointer"
                        >
                          <img
                            src={listener.photoURL || LION_LOGO}
                            alt={listener.displayName}
                            referrerPolicy="no-referrer"
                            className="w-4 h-4 rounded-full object-cover"
                          />
                          <span className="truncate max-w-[100px]">{listener.displayName}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Section B: Custom Voice Rooms */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-extrabold text-white">Live Voice Rooms</h2>
                <p className="text-[11px] text-[#B9B2C6]">Private ya topic-wise Voice Rooms bhi join karein</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  if (myRoom) {
                    onSelectRoom(myRoom);
                  } else {
                    onOpenCreateRoom();
                  }
                }}
                className="px-3.5 py-2 rounded-full bg-gradient-to-r from-[#F5B731] to-[#D97706] text-[#140E07] text-xs font-extrabold cursor-pointer"
              >
                {myRoom ? 'My Room' : '+ Create Room'}
              </button>
            </div>

            {rooms.length === 0 ? (
              <div className="py-10 text-center space-y-2.5 rounded-3xl bg-[#1E1324] border border-white/10">
                <Mic className="w-8 h-8 text-[#F5B731]/60 mx-auto" />
                <p className="text-sm font-bold text-white">No active voice rooms yet</p>
                <p className="text-xs text-[#A9A4B2]">Upar Live Server Voice use karein ya naya Room banayein!</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {rooms.map((r) => (
                  <button
                    key={r.roomId}
                    type="button"
                    onClick={() => {
                      onClose();
                      onSelectRoom(r);
                    }}
                    className="rounded-2xl bg-[#1E1324] border border-white/10 hover:border-[#F5B731]/50 p-3 flex items-center gap-3 text-left cursor-pointer transition-all"
                  >
                    <img
                      src={COVER_IMAGES[r.coverKey] || COVER_IMAGES.lounge}
                      alt={r.title}
                      referrerPolicy="no-referrer"
                      className="w-14 h-14 rounded-xl object-cover shrink-0"
                    />
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="text-sm font-bold text-white truncate">{r.title}</p>
                      <p className="text-[11px] text-[#B9B2C6] truncate">
                        Host: {r.hostName} · {r.category}
                      </p>
                      <p className="text-[10.5px] font-bold text-emerald-400">
                        Tap to join voice stage
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ============ 4. ONLINE PLAYERS RIGHT NOW ============ */}
      {activeTab === 'online' && (
        <div className="flex-1 overflow-y-auto px-3.5 py-3.5 space-y-2.5">
          {onlinePlayers.length === 0 ? (
            <div className="py-16 text-center text-xs text-[#A9A4B2]">
              No players connected yet.
            </div>
          ) : (
            onlinePlayers.map((p) => (
              <div
                key={p.userId}
                className="rounded-2xl bg-[#1E1324] border border-white/10 px-3.5 py-3 flex items-center justify-between gap-3"
              >
                <button
                  type="button"
                  onClick={() =>
                    onOpenUserProfile({
                      uid: p.userId,
                      displayName: p.displayName,
                      photoURL: p.photoURL,
                    })
                  }
                  className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                >
                  <div className="relative shrink-0">
                    <img
                      src={p.photoURL || LION_LOGO}
                      alt={p.displayName}
                      referrerPolicy="no-referrer"
                      className="w-11 h-11 rounded-full object-cover ring-1 ring-white/20"
                    />
                    <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-400 border-2 border-[#1E1324]" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold truncate flex items-center gap-1.5">
                      <span>{p.displayName}</span>
                      {p.vipLevel >= 1 && <VipBadge level={p.vipLevel} size="sm" />}
                      {p.userId === user.uid && (
                        <span className="text-[10px] text-[#FDE68A] font-semibold">(You)</span>
                      )}
                    </p>
                    <p className="text-[11px] text-emerald-400 font-medium">Online in Hub</p>
                  </div>
                </button>

                {p.userId !== user.uid && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        onOpenDirectChat({
                          uid: p.userId,
                          displayName: p.displayName,
                          photoURL: p.photoURL,
                        })
                      }
                      className="px-3 py-1.5 rounded-full bg-[#2EC4B6] text-[#0C1917] text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      Chat
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {reportTarget && (
        <div
          className="fixed inset-0 z-[70] bg-black/75 flex items-center justify-center p-4"
          onClick={() => setReportTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-[#24191F] border border-[#F5B731]/35 p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-[#F7F5F0] flex items-center gap-2">
                <Flag className="w-4 h-4 text-amber-400" />
                Report World Chat Message
              </h3>
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                className="w-7 h-7 rounded-full hover:bg-white/10 flex items-center justify-center text-[#A9A4B2] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="rounded-2xl bg-[#181016] border border-white/10 p-3 text-xs text-[#C9C3D1] line-clamp-3">
              <strong>{reportTarget.senderName}:</strong> “{reportTarget.text}”
            </div>
            <textarea
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              placeholder="Describe the violation..."
              maxLength={260}
              rows={3}
              className="w-full rounded-2xl bg-[#181016] border border-white/10 p-3 text-xs text-[#F7F5F0] placeholder:text-[#A9A4B2] focus:outline-none focus:border-[#F5B731]/60"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                className="flex-1 py-2.5 rounded-xl bg-white/10 text-xs font-semibold text-[#E5E7EB] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!reportReason.trim() || submittingReport}
                onClick={async () => {
                  if (!reportTarget || !reportReason.trim()) return;
                  setSubmittingReport(true);
                  try {
                    await submitChatReport({
                      reporter: user,
                      source: 'world',
                      targetUid: reportTarget.senderUid,
                      targetName: reportTarget.senderName,
                      messageId: reportTarget.id,
                      messageText: reportTarget.text,
                      reason: reportReason.trim(),
                    });
                    setReportTarget(null);
                    setReportReason('');
                    onToast?.('Report submitted to moderators.');
                  } catch (err) {
                    onToast?.(err instanceof Error ? err.message : 'Failed to submit report.');
                  } finally {
                    setSubmittingReport(false);
                  }
                }}
                className="flex-1 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-[#140E07] text-xs font-extrabold cursor-pointer disabled:opacity-50"
              >
                {submittingReport ? 'Submitting...' : 'Submit Report'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
