import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { WebSocketServer, WebSocket } from 'ws';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';
const FIREBASE_PROJECT_ID = 'ringed-skein-n3x0l';
const FIRESTORE_DATABASE_ID = 'ai-studio-6eff6efc-0b75-4bc9-bfb4-04122c8bb181';
const SUPER_ADMIN_UID = 'QKmvnOAcNOXxuLs2SZO18spPDq23';
const SUPER_ADMIN_EMAIL = 'manishroy11210@gmail.com';
const SERVER_STARTED_AT = Date.now();

interface MonitorErrorEntry {
  id: string;
  ts: number;
  source: 'server' | 'webrtc' | 'websocket' | 'firestore' | 'mic' | 'client';
  code: string;
  message: string;
  roomId?: string;
}

const recentServerErrors: MonitorErrorEntry[] = [];
const monitorCounters = {
  wsErrorCount: 0,
  httpErrorCount: 0,
  clientErrorCount: 0,
  webrtcSignalCount: 0,
};

function recordMonitorError(
  source: MonitorErrorEntry['source'],
  code: string,
  message: string,
  roomId?: string,
) {
  const entry: MonitorErrorEntry = {
    id: `err_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
    ts: Date.now(),
    source,
    code: String(code || 'error').slice(0, 60),
    message: String(message || 'Unknown error').slice(0, 240),
    roomId: roomId ? String(roomId).slice(0, 80) : undefined,
  };
  recentServerErrors.unshift(entry);
  if (recentServerErrors.length > 50) {
    recentServerErrors.length = 50;
  }
}

let cachedCerts: { certs: Record<string, string>; expiresAt: number } | null = null;

async function getGooglePublicCerts(): Promise<Record<string, string>> {
  if (cachedCerts && Date.now() < cachedCerts.expiresAt) {
    return cachedCerts.certs;
  }
  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com',
  );
  if (!resp.ok) {
    throw new Error('Failed to fetch Google x509 certs');
  }
  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSec = maxAgeMatch ? Math.max(60, Number(maxAgeMatch[1])) : 3600;
  const certs = (await resp.json()) as Record<string, string>;
  cachedCerts = { certs, expiresAt: Date.now() + maxAgeSec * 1000 };
  return certs;
}

function decodeBase64Url(input: string): Buffer {
  const norm = input.replace(/-/g, '+').replace(/_/g, '/');
  const pad = norm.length % 4 === 0 ? '' : '='.repeat(4 - (norm.length % 4));
  return Buffer.from(norm + pad, 'base64');
}

async function verifyFirebaseAdminBearer(
  authHeader: string | undefined,
): Promise<{ uid: string; email?: string } | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  try {
    const header = JSON.parse(decodeBase64Url(parts[0]).toString('utf8')) as {
      alg?: string;
      kid?: string;
    };
    const payload = JSON.parse(decodeBase64Url(parts[1]).toString('utf8')) as {
      aud?: string;
      iss?: string;
      sub?: string;
      exp?: number;
      iat?: number;
      email?: string;
      email_verified?: boolean;
    };
    if (header.alg !== 'RS256' || !header.kid) return null;
    const nowSec = Math.floor(Date.now() / 1000);
    if (
      payload.aud !== FIREBASE_PROJECT_ID ||
      payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}` ||
      !payload.sub ||
      typeof payload.exp !== 'number' ||
      payload.exp <= nowSec ||
      typeof payload.iat !== 'number' ||
      payload.iat > nowSec + 120
    ) {
      return null;
    }

    const certs = await getGooglePublicCerts();
    const pem = certs[header.kid];
    if (!pem) return null;

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${parts[0]}.${parts[1]}`);
    const sigOk = verifier.verify(pem, decodeBase64Url(parts[2]));
    if (!sigOk) return null;

    const uid = payload.sub;
    const emailLower = typeof payload.email === 'string' ? payload.email.toLowerCase() : '';
    const isSuper =
      uid === SUPER_ADMIN_UID || (Boolean(payload.email_verified) && emailLower === SUPER_ADMIN_EMAIL);
    if (isSuper) {
      return { uid, email: payload.email };
    }

    const adminDocUrl = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/${FIRESTORE_DATABASE_ID}/documents/admins/${encodeURIComponent(uid)}`;
    const fsRes = await fetch(adminDocUrl, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (fsRes.ok) {
      return { uid, email: payload.email };
    }
    return null;
  } catch {
    return null;
  }
}

function scanLatestMtime(targetPath: string): number {
  let latest = 0;
  try {
    if (!fs.existsSync(targetPath)) return 0;
    const stat = fs.statSync(targetPath);
    if (stat.isFile()) return stat.mtimeMs;
    if (stat.isDirectory()) {
      for (const entry of fs.readdirSync(targetPath, { withFileTypes: true })) {
        if (entry.name === 'node_modules' || entry.name === '.git' || entry.name === 'dist') continue;
        const m = scanLatestMtime(path.join(targetPath, entry.name));
        if (m > latest) latest = m;
      }
    }
  } catch {
    return latest;
  }
  return latest;
}

function computeBuildVersion(): string {
  try {
    const candidates = [
      path.resolve(__dirname, 'dist', 'index.html'),
      path.resolve(__dirname, 'index.html'),
      path.resolve(__dirname, 'package.json'),
      path.resolve(__dirname, 'src'),
    ];
    let latestMtime = 0;
    for (const p of candidates) {
      const m = scanLatestMtime(p);
      if (m > latestMtime) latestMtime = m;
    }
    return latestMtime > 0 ? String(Math.floor(latestMtime)) : String(Date.now());
  } catch {
    return String(Date.now());
  }
}

const APP_BUILD_VERSION = computeBuildVersion();

interface SeatState {
  seatIndex: number;
  userId: string;
  displayName: string;
  photoURL?: string;
  muted: boolean;
  speaking: boolean;
  locked: boolean;
}

interface Participant {
  clientId: string;
  userId: string;
  displayName: string;
  photoURL?: string;
  vipLevel?: number;
  roomId: string;
  ws: WebSocket;
}

type RoomMode = 'normal' | 'auction' | 'video' | 'game';
type RelationshipTagId = 'bro' | 'siblings' | 'confidant' | 'bestie' | 'guardian';
type AuctionSubMode = 'bidding' | 'relationship';

interface UserRoomTagSummary {
  tagId: RelationshipTagId;
  level: number;
  partnerName: string;
  exp: number;
}

interface AuctionState {
  subMode: AuctionSubMode;
  active: boolean;
  relationshipTagId: RelationshipTagId | null;
  subjectUid?: string | null;
  subjectName?: string | null;
  subjectPhoto?: string | null;
  partnerBUid?: string | null;
  partnerBName?: string | null;
  partnerBPhoto?: string | null;
  relationshipExp: number;
  itemName: string;
  startingBid: number;
  currentBid: number;
  highestBidderUid?: string;
  highestBidderName?: string;
  highestBidderPhoto?: string;
  startedBy?: string;
  endedAt?: number;
}

interface RoomGameResult {
  id: string;
  gameType: 'dice' | 'truth' | 'dare' | 'quiz';
  value: string;
  triggeredBy: string;
  timestamp: number;
}

interface RoomLiveState {
  roomId: string;
  hostUid?: string;
  seats: SeatState[];
  participants: Map<string, Participant>;
  lockedSeats: Set<number>;
  roomAdminUids: Set<string>;
  roomAdminsLoaded: boolean;
  sideSeatEnabled: boolean;
  roomMode: RoomMode;
  youtubeVideoId: string | null;
  badgeUids: Set<string>;
  userTags: Map<string, UserRoomTagSummary>;
  auction: AuctionState | null;
  liveStateAt: number;
  lastGame: RoomGameResult | null;
  kickedUsers: Map<string, number>;
  lastPrompt: {
    id: string;
    mode: 'truth' | 'dare' | 'quiz';
    prompt: string;
    triggeredBy: string;
    timestamp: number;
  } | null;
  p2pConnected: Map<string, Set<string>>;
  modMutedUids: Set<string>;
}

// Seat 0 = Owner Seat, Seats 1-9 = 9 Stage Seats, Seat 10 = Owner Side Seat
const MAX_SEATS = 11;
const MULTIPLAYER_GLOBAL_VOICE_ROOM_ID = 'multiplayer_global_voice';
const MAX_GLOBAL_VOICE_SEATS = 24;
const MAX_VOICE_FRAME_BYTES = 16384;
const MAX_VOICE_BACKPRESSURE_BYTES = 524288;
const rooms = new Map<string, RoomLiveState>();
let onGlobalVoiceChanged: (() => void) | null = null;

function getMaxSeatsForRoom(roomId: string): number {
  return roomId === MULTIPLAYER_GLOBAL_VOICE_ROOM_ID ? MAX_GLOBAL_VOICE_SEATS : MAX_SEATS;
}

function notifyIfGlobalVoice(roomId: string) {
  if (roomId === MULTIPLAYER_GLOBAL_VOICE_ROOM_ID && onGlobalVoiceChanged) {
    onGlobalVoiceChanged();
  }
}

function extractYoutubeVideoId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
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

function createDefaultAuction(): AuctionState {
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

function sanitizeTagId(raw: unknown): RelationshipTagId | null {
  if (
    raw === 'bro' ||
    raw === 'siblings' ||
    raw === 'confidant' ||
    raw === 'bestie' ||
    raw === 'guardian'
  ) {
    return raw;
  }
  return null;
}

function getOrCreateRoom(roomId: string): RoomLiveState {
  const safeId = String(roomId).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
  let room = rooms.get(safeId);
  if (!room) {
    room = {
      roomId: safeId,
      seats: [],
      participants: new Map(),
      lockedSeats: new Set(),
      roomAdminUids: new Set(),
      roomAdminsLoaded: false,
      sideSeatEnabled: true,
      roomMode: 'normal',
      youtubeVideoId: null,
      badgeUids: new Set(),
      userTags: new Map(),
      auction: null,
      liveStateAt: 0,
      lastGame: null,
      kickedUsers: new Map(),
      lastPrompt: null,
      p2pConnected: new Map(),
      modMutedUids: new Set(),
    };
    rooms.set(safeId, room);
  }
  return room;
}

function serializeRoom(room: RoomLiveState) {
  return {
    roomId: room.roomId,
    seats: room.seats,
    lockedSeats: Array.from(room.lockedSeats),
    roomAdminUids: Array.from(room.roomAdminUids),
    sideSeatEnabled: room.sideSeatEnabled,
    roomMode: room.roomMode,
    youtubeVideoId: room.youtubeVideoId,
    badgeUids: Array.from(room.badgeUids),
    userTags: Object.fromEntries(room.userTags.entries()),
    auction: room.auction,
    liveStateAt: room.liveStateAt,
    lastGame: room.lastGame,
    participantCount: room.participants.size,
    participants: Array.from(room.participants.values()).map((p) => ({
      clientId: p.clientId,
      userId: p.userId,
      displayName: p.displayName,
      photoURL: p.photoURL,
      vipLevel: p.vipLevel || 0,
    })),
    lastPrompt: room.lastPrompt,
  };
}

function isRoomModerator(room: RoomLiveState, userId: string): boolean {
  return Boolean((room.hostUid && userId === room.hostUid) || room.roomAdminUids.has(userId));
}

function sendToUser(room: RoomLiveState, targetUserId: string, payload: Record<string, unknown>) {
  const raw = JSON.stringify(payload);
  for (const participant of room.participants.values()) {
    if (participant.userId === targetUserId && participant.ws.readyState === WebSocket.OPEN) {
      participant.ws.send(raw);
    }
  }
}

function broadcastModerationAudit(
  room: RoomLiveState,
  sender: Participant,
  targetUserId: string,
  targetName: string,
  action: 'muted' | 'unmuted' | 'removed_seat' | 'kicked' | 'lifted' | 'locked',
  text: string,
) {
  const auditId = `mod_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  broadcast(room, {
    type: 'chat:message',
    message: {
      id: auditId,
      senderUid: sender.userId,
      senderName: 'Moderation',
      text,
      kind: 'system',
      createdAt: Date.now(),
    },
  });
  broadcast(room, {
    type: 'moderation:audit',
    action,
    targetUserId,
    targetName,
    byName: sender.displayName,
    text,
  });
}

function broadcast(room: RoomLiveState, payload: Record<string, unknown>, excludeClientId?: string) {
  const raw = JSON.stringify(payload);
  for (const participant of room.participants.values()) {
    if (excludeClientId && participant.clientId === excludeClientId) continue;
    if (participant.ws.readyState === WebSocket.OPEN) {
      participant.ws.send(raw);
    }
  }
}

function sendToClient(room: RoomLiveState, targetClientId: string, payload: Record<string, unknown>) {
  const target = room.participants.get(targetClientId);
  if (target && target.ws.readyState === WebSocket.OPEN) {
    target.ws.send(JSON.stringify(payload));
  }
}

function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function sanitizeAvatarUrl(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (/^data:image\/(jpeg|jpg|png|webp);base64,[a-zA-Z0-9+/=]+$/.test(trimmed)) {
    return trimmed.length <= 60000 ? trimmed : undefined;
  }
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed.slice(0, 500);
  }
  return undefined;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.json({ ok: true });
  });

  app.get('/api/version', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.json({ version: APP_BUILD_VERSION });
  });

  app.get('/api/rooms/live', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const summary: Record<string, { speakers: number; listeners: number; userIds: string[] }> = {};
    for (const [roomId, room] of rooms.entries()) {
      if (roomId === MULTIPLAYER_GLOBAL_VOICE_ROOM_ID) continue;
      const userIds = Array.from(
        new Set(Array.from(room.participants.values()).map((p) => p.userId)),
      );
      summary[roomId] = {
        speakers: room.seats.length,
        listeners: room.participants.size,
        userIds,
      };
    }
    res.json({ rooms: summary });
  });

  app.get('/api/lobby/live', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const uniqueUsers = new Map<string, { userId: string; displayName: string; photoURL?: string; vipLevel: number }>();
    for (const p of lobbyClients.values()) {
      uniqueUsers.set(p.userId, {
        userId: p.userId,
        displayName: p.displayName,
        photoURL: p.photoURL,
        vipLevel: p.vipLevel || 0,
      });
    }
    const voiceSummary = getLobbyVoiceSummary();
    res.json({
      onlineCount: uniqueUsers.size,
      users: Array.from(uniqueUsers.values()),
      messageCount: worldMessages.length,
      voiceCount: voiceSummary.voiceCount,
      speakerCount: voiceSummary.speakerCount,
      seatedCount: voiceSummary.seatedCount,
    });
  });

  const buildRtcIceConfig = () => {
    const iceServers: Array<{ urls: string | string[]; username?: string; credential?: string }> = [
      {
        urls: [
          'stun:stun.l.google.com:19302',
          'stun:stun1.l.google.com:19302',
          'stun:stun2.l.google.com:19302',
          'stun:global.stun.twilio.com:3478',
        ],
      },
    ];
    const rawTurnUrls = (process.env.TURN_URL || process.env.TURN_URLS || '').trim();
    const turnUrls = rawTurnUrls
      .split(/[\n,;]+/)
      .map((u) => u.trim())
      .filter((u) => /^(turns?|stuns?):/i.test(u));
    const turnUser = process.env.TURN_USERNAME?.trim() || '';
    const turnCred = process.env.TURN_CREDENTIAL?.trim() || '';
    const hasTurn = turnUrls.length > 0 && Boolean(turnUser && turnCred);
    if (hasTurn) {
      iceServers.push({
        urls: turnUrls.length === 1 ? turnUrls[0] : turnUrls,
        username: turnUser,
        credential: turnCred,
      });
    }
    return { iceServers, hasTurn, turnServerCount: turnUrls.length };
  };

  app.get('/api/rtc-config', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const { iceServers, hasTurn } = buildRtcIceConfig();
    res.json({ iceServers, hasTurn });
  });

  app.post('/api/client-error', (req, res) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const rawSource = String(body.source || 'client');
    const source: MonitorErrorEntry['source'] =
      rawSource === 'webrtc' ||
      rawSource === 'websocket' ||
      rawSource === 'firestore' ||
      rawSource === 'mic'
        ? rawSource
        : 'client';
    const code = sanitizeText(body.code, 60) || 'client_error';
    const message = sanitizeText(body.message, 240);
    const roomId = sanitizeText(body.roomId, 80) || undefined;
    if (!message) {
      monitorCounters.httpErrorCount += 1;
      res.status(400).json({ ok: false });
      return;
    }
    monitorCounters.clientErrorCount += 1;
    recordMonitorError(source, code, message, roomId);
    res.json({ ok: true });
  });

  app.get('/api/admin/monitor', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const adminUser = await verifyFirebaseAdminBearer(req.headers.authorization);
    if (!adminUser) {
      monitorCounters.httpErrorCount += 1;
      res.status(401).json({ error: 'Admin authorization required' });
      return;
    }
    let totalParticipants = 0;
    let totalP2pPairs = 0;
    const roomSummaries: Array<{
      roomId: string;
      participants: number;
      seated: number;
      p2pPairs: number;
      mode: RoomMode;
    }> = [];
    for (const [roomId, room] of rooms.entries()) {
      totalParticipants += room.participants.size;
      let pairs = 0;
      for (const s of room.p2pConnected.values()) pairs += s.size;
      const bidirectionalPairs = Math.floor(pairs / 2);
      totalP2pPairs += bidirectionalPairs;
      roomSummaries.push({
        roomId,
        participants: room.participants.size,
        seated: room.seats.length,
        p2pPairs: bidirectionalPairs,
        mode: room.roomMode,
      });
    }
    const mem = process.memoryUsage();
    res.json({
      ok: true,
      startedAt: SERVER_STARTED_AT,
      uptimeSec: Math.floor(process.uptime()),
      memoryMb: Math.round(mem.rss / (1024 * 1024)),
      activeRoomsCount: rooms.size,
      totalRoomParticipants: totalParticipants,
      activeLobbyUsers: getLobbyOnlinePlayers().length,
      totalP2pPairs,
      turnConfigured: buildRtcIceConfig().hasTurn,
      counters: { ...monitorCounters },
      rooms: roomSummaries.slice(0, 30),
      recentErrors: recentServerErrors.slice(0, 30),
    });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });
  const lobbyWss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    try {
      const pathname = new URL(request.url || '/', 'http://localhost').pathname;
      if (pathname === '/ws') {
        wss.handleUpgrade(request, socket, head, (ws) => {
          wss.emit('connection', ws, request);
        });
      } else if (pathname === '/ws-lobby') {
        lobbyWss.handleUpgrade(request, socket, head, (ws) => {
          lobbyWss.emit('connection', ws, request);
        });
      }
    } catch {
      socket.destroy();
    }
  });

  // ============ GLOBAL MULTIPLAYER LOBBY (/ws-lobby) ============
  // Real-time World Chat, Online Presence, Tic-Tac-Toe, Dice Duel & Live Quiz Battle

  interface LobbyClient {
    clientId: string;
    userId: string;
    displayName: string;
    photoURL?: string;
    vipLevel: number;
    ws: WebSocket;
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

  interface LobbyPlayer {
    userId: string;
    displayName: string;
    photoURL?: string;
    vipLevel: number;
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

  interface QuizQuestion {
    q: string;
    options: string[];
    answer: number;
  }

  const QUIZ_BANK: QuizQuestion[] = [
    { q: 'Bharat ki rajdhani (Capital) kya hai?', options: ['Mumbai', 'New Delhi', 'Kolkata', 'Jaipur'], answer: 1 },
    { q: 'Duniya ka sabse bada ocean kaunsa hai?', options: ['Atlantic', 'Indian', 'Pacific', 'Arctic'], answer: 2 },
    { q: 'Cricket me ek team me kitne players khelte hain?', options: ['9', '10', '11', '12'], answer: 2 },
    { q: 'Surya (Sun) se sabse kareeb planet kaunsa hai?', options: ['Venus', 'Mars', 'Mercury', 'Earth'], answer: 2 },
    { q: '7 × 8 kitna hota hai?', options: ['54', '56', '58', '64'], answer: 1 },
    { q: 'Rainbow (Indradhanush) me kitne rang hote hain?', options: ['5', '6', '7', '8'], answer: 2 },
    { q: 'Taj Mahal kis shehar me sthit hai?', options: ['Delhi', 'Agra', 'Jaipur', 'Lucknow'], answer: 1 },
    { q: 'Ek ghante me kitne seconds hote hain?', options: ['600', '1800', '3600', '4200'], answer: 2 },
    { q: 'Hamare Solar System ka Red Planet kaunsa hai?', options: ['Mars', 'Jupiter', 'Saturn', 'Venus'], answer: 0 },
    { q: 'Sabse tez daudne wala janwar kaunsa hai?', options: ['Lion', 'Tiger', 'Cheetah', 'Horse'], answer: 2 },
    { q: 'India ka National Bird kya hai?', options: ['Eagle', 'Peacock', 'Parrot', 'Swan'], answer: 1 },
    { q: 'Computer ka dimag (brain) kise kehte hain?', options: ['RAM', 'Monitor', 'CPU', 'Mouse'], answer: 2 },
    { q: 'Saal ka sabse chhota mahina kaunsa hota hai?', options: ['January', 'February', 'April', 'June'], answer: 1 },
    { q: 'Oxygen ka chemical symbol kya hai?', options: ['O', 'Ox', 'H', 'C'], answer: 0 },
    { q: 'Chess board par kul kitne squares hote hain?', options: ['48', '56', '64', '72'], answer: 2 },
  ];

  interface QuizState {
    status: 'idle' | 'question' | 'reveal';
    questionIndex: number;
    questionNumber: number;
    totalQuestions: number;
    questionText: string;
    options: string[];
    correctOption: number | null;
    endsAt: number;
    answeredBy: Record<string, { choice: number; points: number; correct: boolean }>;
    scores: Record<string, { userId: string; displayName: string; photoURL?: string; score: number }>;
  }

  const lobbyClients = new Map<string, LobbyClient>();
  const worldMessages: WorldChatMsg[] = [];
  let quizTimer: ReturnType<typeof setTimeout> | null = null;

  const tttState: TicTacToeState = {
    board: Array(9).fill(null),
    players: { X: null, O: null },
    turn: 'X',
    winner: null,
    winningLine: null,
    roundId: 1,
  };

  const diceState: DiceDuelState = {
    status: 'waiting',
    players: [],
    winners: [],
    roundId: 1,
  };

  const quizState: QuizState = {
    status: 'idle',
    questionIndex: -1,
    questionNumber: 0,
    totalQuestions: 5,
    questionText: '',
    options: [],
    correctOption: null,
    endsAt: 0,
    answeredBy: {},
    scores: {},
  };

  const TTT_LINES = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8],
    [0, 3, 6], [1, 4, 7], [2, 5, 8],
    [0, 4, 8], [2, 4, 6],
  ];

  function checkTttWinner(board: Array<'X' | 'O' | null>): { winner: 'X' | 'O' | 'draw' | null; line: number[] | null } {
    for (const line of TTT_LINES) {
      const [a, b, c] = line;
      if (board[a] && board[a] === board[b] && board[a] === board[c]) {
        return { winner: board[a], line };
      }
    }
    if (board.every((cell) => cell !== null)) {
      return { winner: 'draw', line: null };
    }
    return { winner: null, line: null };
  }

  function getLobbyOnlinePlayers(): LobbyPlayer[] {
    const map = new Map<string, LobbyPlayer>();
    for (const c of lobbyClients.values()) {
      map.set(c.userId, {
        userId: c.userId,
        displayName: c.displayName,
        photoURL: c.photoURL,
        vipLevel: c.vipLevel,
      });
    }
    return Array.from(map.values());
  }

  function serializeQuiz() {
    return {
      status: quizState.status,
      questionNumber: quizState.questionNumber,
      totalQuestions: quizState.totalQuestions,
      questionText: quizState.questionText,
      options: quizState.options,
      correctOption: quizState.status === 'reveal' ? quizState.correctOption : null,
      endsAt: quizState.endsAt,
      answeredUids: Object.keys(quizState.answeredBy),
      scores: Object.values(quizState.scores).sort((a, b) => b.score - a.score).slice(0, 12),
    };
  }

  function getLobbyVoiceSummary() {
    const globalRoom = rooms.get(MULTIPLAYER_GLOBAL_VOICE_ROOM_ID);
    if (!globalRoom) {
      return {
        voiceCount: 0,
        speakerCount: 0,
        seatedCount: 0,
        speakingNames: [] as string[],
      };
    }
    const uniqueUids = new Set(Array.from(globalRoom.participants.values()).map((p) => p.userId));
    return {
      voiceCount: uniqueUids.size,
      speakerCount: globalRoom.seats.filter((s) => !s.muted).length,
      seatedCount: globalRoom.seats.length,
      speakingNames: globalRoom.seats
        .filter((s) => s.speaking && !s.muted)
        .map((s) => s.displayName)
        .slice(0, 6),
    };
  }

  function serializeLobbySnapshot() {
    return {
      onlinePlayers: getLobbyOnlinePlayers(),
      messages: worldMessages.slice(-80),
      ttt: tttState,
      dice: diceState,
      quiz: serializeQuiz(),
      voiceSummary: getLobbyVoiceSummary(),
    };
  }

  function broadcastLobby(payload: Record<string, unknown>) {
    const raw = JSON.stringify(payload);
    for (const c of lobbyClients.values()) {
      if (c.ws.readyState === WebSocket.OPEN) {
        c.ws.send(raw);
      }
    }
  }

  onGlobalVoiceChanged = () => {
    broadcastLobby({
      type: 'lobby:voice_presence',
      voiceSummary: getLobbyVoiceSummary(),
    });
  };

  function pushWorldMessage(msg: WorldChatMsg) {
    worldMessages.push(msg);
    if (worldMessages.length > 80) {
      worldMessages.splice(0, worldMessages.length - 80);
    }
    broadcastLobby({ type: 'world:message', message: msg });
  }

  function scheduleNextQuizQuestion(startFresh = false) {
    if (quizTimer) {
      clearTimeout(quizTimer);
      quizTimer = null;
    }
    if (startFresh) {
      quizState.questionNumber = 0;
      quizState.scores = {};
    }
    quizState.questionNumber += 1;
    if (quizState.questionNumber > quizState.totalQuestions) {
      quizState.status = 'idle';
      quizState.questionText = '';
      quizState.options = [];
      quizState.correctOption = null;
      quizState.endsAt = 0;
      quizState.answeredBy = {};
      const top = Object.values(quizState.scores).sort((a, b) => b.score - a.score)[0];
      if (top && top.score > 0) {
        pushWorldMessage({
          id: `sys_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
          senderUid: 'system',
          senderName: 'Quiz Arena',
          vipLevel: 0,
          text: `${top.displayName} won Live Quiz Battle with ${top.score} pts! 🏆`,
          kind: 'game',
          createdAt: Date.now(),
        });
      }
      broadcastLobby({ type: 'game:quiz', quiz: serializeQuiz() });
      return;
    }

    const nextIdx = crypto.randomInt(0, QUIZ_BANK.length);
    const chosen = QUIZ_BANK[nextIdx === quizState.questionIndex ? (nextIdx + 1) % QUIZ_BANK.length : nextIdx];
    quizState.questionIndex = QUIZ_BANK.indexOf(chosen);
    quizState.status = 'question';
    quizState.questionText = chosen.q;
    quizState.options = chosen.options;
    quizState.correctOption = chosen.answer;
    quizState.endsAt = Date.now() + 15000;
    quizState.answeredBy = {};
    broadcastLobby({ type: 'game:quiz', quiz: serializeQuiz() });

    quizTimer = setTimeout(() => {
      quizState.status = 'reveal';
      quizState.endsAt = Date.now() + 4000;
      broadcastLobby({ type: 'game:quiz', quiz: serializeQuiz() });
      quizTimer = setTimeout(() => scheduleNextQuizQuestion(false), 4000);
    }, 15000);
  }

  lobbyWss.on('connection', (ws: WebSocket) => {
    let clientId: string | null = null;

    const leaveLobby = () => {
      if (!clientId) return;
      const existing = lobbyClients.get(clientId);
      lobbyClients.delete(clientId);
      clientId = null;
      if (existing) {
        const stillOnline = Array.from(lobbyClients.values()).some((c) => c.userId === existing.userId);
        if (!stillOnline) {
          broadcastLobby({ type: 'lobby:presence', onlinePlayers: getLobbyOnlinePlayers() });
        }
      }
    };

    ws.on('message', (data) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(data.toString());
      } catch {
        return;
      }
      const type = String(msg.type || '');

      if (type === 'lobby:join') {
        leaveLobby();
        const userId = sanitizeText(msg.userId, 128);
        const displayName = sanitizeText(msg.displayName, 50) || 'Player';
        const photoURL = sanitizeAvatarUrl(msg.photoURL);
        const vipLevel = Math.max(0, Math.min(12, Math.floor(Number(msg.vipLevel) || 0)));
        if (!userId) return;
        clientId = `lb_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
        lobbyClients.set(clientId, { clientId, userId, displayName, photoURL, vipLevel, ws });
        ws.send(JSON.stringify({ type: 'lobby:init', ...serializeLobbySnapshot() }));
        broadcastLobby({ type: 'lobby:presence', onlinePlayers: getLobbyOnlinePlayers() });
        return;
      }

      if (!clientId) return;
      const sender = lobbyClients.get(clientId);
      if (!sender) return;

      if (type === 'world:send') {
        const text = sanitizeText(msg.text, 280);
        if (!text) return;
        const rawMsgId = typeof msg.messageId === 'string' ? msg.messageId.trim() : '';
        const customId = /^[a-zA-Z0-9_-]{4,72}$/.test(rawMsgId) ? rawMsgId : '';
        const kind = msg.kind === 'room_invite' ? 'room_invite' : 'chat';
        const roomId = kind === 'room_invite' ? sanitizeText(msg.roomId, 80) || undefined : undefined;
        const roomTitle = kind === 'room_invite' ? sanitizeText(msg.roomTitle, 60) || undefined : undefined;
        pushWorldMessage({
          id: customId || `wm_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
          senderUid: sender.userId,
          senderName: sender.displayName,
          senderPhoto: sender.photoURL,
          vipLevel: sender.vipLevel,
          text,
          kind,
          roomId,
          roomTitle,
          createdAt: Date.now(),
        });
        return;
      }

      // ---- Tic-Tac-Toe ----
      if (type === 'ttt:join') {
        const slot = msg.slot === 'O' ? 'O' : 'X';
        if (tttState.players[slot] && tttState.players[slot]?.userId !== sender.userId) return;
        if (tttState.players.X?.userId === sender.userId) tttState.players.X = null;
        if (tttState.players.O?.userId === sender.userId) tttState.players.O = null;
        tttState.players[slot] = {
          userId: sender.userId,
          displayName: sender.displayName,
          photoURL: sender.photoURL,
          vipLevel: sender.vipLevel,
        };
        if (tttState.winner) {
          tttState.board = Array(9).fill(null);
          tttState.turn = 'X';
          tttState.winner = null;
          tttState.winningLine = null;
          tttState.roundId += 1;
        }
        broadcastLobby({ type: 'game:ttt', ttt: tttState });
        return;
      }

      if (type === 'ttt:leave') {
        if (tttState.players.X?.userId === sender.userId) tttState.players.X = null;
        if (tttState.players.O?.userId === sender.userId) tttState.players.O = null;
        tttState.board = Array(9).fill(null);
        tttState.turn = 'X';
        tttState.winner = null;
        tttState.winningLine = null;
        broadcastLobby({ type: 'game:ttt', ttt: tttState });
        return;
      }

      if (type === 'ttt:move') {
        if (tttState.winner) return;
        if (!tttState.players.X || !tttState.players.O) return;
        const activePlayer = tttState.players[tttState.turn];
        if (!activePlayer || activePlayer.userId !== sender.userId) return;
        const index = Number(msg.index);
        if (!Number.isInteger(index) || index < 0 || index > 8) return;
        if (tttState.board[index] !== null) return;

        tttState.board[index] = tttState.turn;
        const result = checkTttWinner(tttState.board);
        if (result.winner) {
          tttState.winner = result.winner;
          tttState.winningLine = result.line;
          if (result.winner === 'X' || result.winner === 'O') {
            const winPlayer = tttState.players[result.winner];
            if (winPlayer) {
              pushWorldMessage({
                id: `sys_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
                senderUid: 'system',
                senderName: 'Tic-Tac-Toe',
                vipLevel: 0,
                text: `${winPlayer.displayName} won Tic-Tac-Toe (${result.winner})! 🎉`,
                kind: 'game',
                createdAt: Date.now(),
              });
            }
          }
        } else {
          tttState.turn = tttState.turn === 'X' ? 'O' : 'X';
        }
        broadcastLobby({ type: 'game:ttt', ttt: tttState });
        return;
      }

      if (type === 'ttt:reset') {
        const isParticipant =
          tttState.players.X?.userId === sender.userId ||
          tttState.players.O?.userId === sender.userId;
        if (!isParticipant && (tttState.players.X || tttState.players.O)) return;
        tttState.board = Array(9).fill(null);
        tttState.turn = 'X';
        tttState.winner = null;
        tttState.winningLine = null;
        tttState.roundId += 1;
        broadcastLobby({ type: 'game:ttt', ttt: tttState });
        return;
      }

      // ---- Dice Duel ----
      if (type === 'dice:join') {
        if (diceState.status === 'finished') {
          diceState.status = 'waiting';
          diceState.players = [];
          diceState.winners = [];
          diceState.roundId += 1;
        }
        if (diceState.players.some((p) => p.userId === sender.userId)) return;
        if (diceState.players.length >= 6) return;
        diceState.players.push({
          userId: sender.userId,
          displayName: sender.displayName,
          photoURL: sender.photoURL,
          dice: null,
          total: null,
          rolledAt: null,
        });
        broadcastLobby({ type: 'game:dice', dice: diceState });
        return;
      }

      if (type === 'dice:roll') {
        let entry = diceState.players.find((p) => p.userId === sender.userId);
        if (!entry) {
          if (diceState.status === 'finished') {
            diceState.status = 'waiting';
            diceState.players = [];
            diceState.winners = [];
            diceState.roundId += 1;
          }
          if (diceState.players.length >= 6) return;
          entry = {
            userId: sender.userId,
            displayName: sender.displayName,
            photoURL: sender.photoURL,
            dice: null,
            total: null,
            rolledAt: null,
          };
          diceState.players.push(entry);
        }
        if (entry.dice !== null) return;
        const d1 = crypto.randomInt(1, 7);
        const d2 = crypto.randomInt(1, 7);
        entry.dice = [d1, d2];
        entry.total = d1 + d2;
        entry.rolledAt = Date.now();

        const rolledCount = diceState.players.filter((p) => p.dice !== null).length;
        if (diceState.players.length >= 2 && rolledCount === diceState.players.length) {
          const maxScore = Math.max(...diceState.players.map((p) => p.total || 0));
          diceState.winners = diceState.players
            .filter((p) => p.total === maxScore)
            .map((p) => p.userId);
          diceState.status = 'finished';
          const winnerNames = diceState.players
            .filter((p) => diceState.winners.includes(p.userId))
            .map((p) => p.displayName)
            .join(', ');
          pushWorldMessage({
            id: `sys_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
            senderUid: 'system',
            senderName: 'Dice Duel',
            vipLevel: 0,
            text: `${winnerNames} won Dice Duel with roll ${maxScore}! 🎲`,
            kind: 'game',
            createdAt: Date.now(),
          });
        }
        broadcastLobby({ type: 'game:dice', dice: diceState });
        return;
      }

      if (type === 'dice:reset') {
        diceState.status = 'waiting';
        diceState.players = [];
        diceState.winners = [];
        diceState.roundId += 1;
        broadcastLobby({ type: 'game:dice', dice: diceState });
        return;
      }

      // ---- Quiz Battle ----
      if (type === 'quiz:start') {
        if (quizState.status !== 'idle') return;
        scheduleNextQuizQuestion(true);
        return;
      }

      if (type === 'quiz:answer') {
        if (quizState.status !== 'question') return;
        if (quizState.answeredBy[sender.userId]) return;
        const choice = Number(msg.choice);
        if (!Number.isInteger(choice) || choice < 0 || choice > 3) return;
        const correct = choice === quizState.correctOption;
        const remainingRatio = Math.max(0, Math.min(1, (quizState.endsAt - Date.now()) / 15000));
        const points = correct ? Math.round(40 + remainingRatio * 60) : 0;
        quizState.answeredBy[sender.userId] = { choice, points, correct };
        const prev = quizState.scores[sender.userId];
        quizState.scores[sender.userId] = {
          userId: sender.userId,
          displayName: sender.displayName,
          photoURL: sender.photoURL,
          score: (prev?.score || 0) + points,
        };
        broadcastLobby({ type: 'game:quiz', quiz: serializeQuiz() });
        return;
      }
    });

    ws.on('close', leaveLobby);
    ws.on('error', (err) => {
      monitorCounters.wsErrorCount += 1;
      recordMonitorError('websocket', 'lobby_ws_error', err?.message || 'Lobby WebSocket error');
      leaveLobby();
    });
  });

  wss.on('connection', (ws: WebSocket) => {
    let activeClientId: string | null = null;
    let activeRoomId: string | null = null;

    const cleanup = () => {
      if (!activeRoomId || !activeClientId) return;
      const closedRoomId = activeRoomId;
      const room = rooms.get(closedRoomId);
      if (!room) {
        activeClientId = null;
        activeRoomId = null;
        return;
      }
      const departing = room.participants.get(activeClientId);
      // Never remove a newer reconnected socket that already took over this clientId
      if (departing && departing.ws !== ws) {
        activeClientId = null;
        activeRoomId = null;
        return;
      }
      room.participants.delete(activeClientId);
      room.p2pConnected.delete(activeClientId);
      for (const peerSet of room.p2pConnected.values()) {
        peerSet.delete(activeClientId);
      }
      if (departing) {
        const stillConnected = Array.from(room.participants.values()).some(
          (p) => p.userId === departing.userId && p.ws.readyState === WebSocket.OPEN,
        );
        if (!stillConnected) {
          room.seats = room.seats.filter((s) => s.userId !== departing.userId);
        }
        broadcast(room, {
          type: 'user:left',
          clientId: activeClientId,
          userId: departing.userId,
          state: serializeRoom(room),
        });
      }
      if (room.participants.size === 0 && room.seats.length === 0) {
        rooms.delete(closedRoomId);
      }
      notifyIfGlobalVoice(closedRoomId);
      activeClientId = null;
      activeRoomId = null;
    };

    ws.on('message', (data, isBinary) => {
      if (isBinary) {
        if (!activeRoomId || !activeClientId) return;
        const room = rooms.get(activeRoomId);
        if (!room) return;
        const sender = room.participants.get(activeClientId);
        if (!sender) return;
        const senderSeat = room.seats.find((s) => s.userId === sender.userId);
        if (!senderSeat || senderSeat.muted) return;

        let pcmBuf: Buffer;
        if (Buffer.isBuffer(data)) {
          pcmBuf = data;
        } else if (Array.isArray(data)) {
          pcmBuf = Buffer.concat(data);
        } else {
          pcmBuf = Buffer.from(data as ArrayBuffer);
        }
        if (pcmBuf.length < 2 || pcmBuf.length > MAX_VOICE_FRAME_BYTES) return;
        if (pcmBuf.length % 2 !== 0) {
          pcmBuf = pcmBuf.subarray(0, pcmBuf.length - 1);
        }

        const clientIdBuf = Buffer.from(activeClientId, 'utf8');
        if (clientIdBuf.length === 0 || clientIdBuf.length > 255) return;
        const packet = Buffer.allocUnsafe(1 + clientIdBuf.length + pcmBuf.length);
        packet[0] = clientIdBuf.length;
        clientIdBuf.copy(packet, 1);
        pcmBuf.copy(packet, 1 + clientIdBuf.length);

        const senderP2pSet = room.p2pConnected.get(activeClientId);
        for (const participant of room.participants.values()) {
          if (participant.clientId === activeClientId) continue;
          const peerP2pSet = room.p2pConnected.get(participant.clientId);
          if (senderP2pSet?.has(participant.clientId) && peerP2pSet?.has(activeClientId)) {
            continue;
          }
          if (participant.ws.readyState !== WebSocket.OPEN) continue;
          if (participant.ws.bufferedAmount > MAX_VOICE_BACKPRESSURE_BYTES) continue;
          try {
            participant.ws.send(packet, { binary: true });
          } catch {
            // Ignore write errors on closing sockets
          }
        }
        return;
      }

      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(data.toString());
      } catch {
        return;
      }

      const type = String(msg.type || '');

      if (type === 'room:join') {
        cleanup();
        const roomId = sanitizeText(msg.roomId, 80).replace(/[^a-zA-Z0-9_-]/g, '');
        const clientId = sanitizeText(msg.clientId, 80);
        const userId = sanitizeText(msg.userId, 128);
        const hostUid = sanitizeText(msg.hostUid, 128);
        const displayName = sanitizeText(msg.displayName, 50) || 'Guest';
        const photoURL = sanitizeAvatarUrl(msg.photoURL);

        if (!roomId || !clientId || !userId) return;

        const room = getOrCreateRoom(roomId);
        if (roomId !== MULTIPLAYER_GLOBAL_VOICE_ROOM_ID && hostUid && !room.hostUid) {
          room.hostUid = hostUid;
        }

        const kickExpiry = room.kickedUsers.get(userId);
        if (kickExpiry && kickExpiry > Date.now() && userId !== room.hostUid) {
          ws.send(
            JSON.stringify({
              type: 'moderation:kicked',
              byName: 'Room Moderation',
            }),
          );
          return;
        }
        if (kickExpiry && kickExpiry <= Date.now()) {
          room.kickedUsers.delete(userId);
        }

        if (Array.isArray(msg.adminUids) && (userId === room.hostUid || !room.roomAdminsLoaded)) {
          room.roomAdminUids = new Set(
            msg.adminUids
              .map((id) => sanitizeText(id, 128))
              .filter((id) => Boolean(id) && id !== room.hostUid)
              .slice(0, 20),
          );
          room.roomAdminsLoaded = true;
        }

        activeClientId = clientId;
        activeRoomId = roomId;

        // Prune any stale/closed participants before adding the new socket
        for (const [cid, p] of Array.from(room.participants.entries())) {
          if (p.ws.readyState !== WebSocket.OPEN) {
            room.participants.delete(cid);
          }
        }

        if (
          room.participants.size === 0 &&
          room.roomMode === 'normal' &&
          !room.auction &&
          !room.youtubeVideoId &&
          msg.initialLiveState &&
          typeof msg.initialLiveState === 'object'
        ) {
          const seed = msg.initialLiveState as Record<string, unknown>;
          const seedMode = sanitizeText(seed.roomMode, 16);
          if (seedMode === 'auction' || seedMode === 'video' || seedMode === 'game' || seedMode === 'normal') {
            room.roomMode = seedMode;
          }
          if (typeof seed.youtubeVideoId === 'string' && seed.youtubeVideoId.trim()) {
            const vid = extractYoutubeVideoId(seed.youtubeVideoId);
            if (vid) room.youtubeVideoId = vid;
          }
          if (typeof seed.sideSeatEnabled === 'boolean') {
            room.sideSeatEnabled = seed.sideSeatEnabled;
          }
          if (typeof seed.liveStateAt === 'number' && seed.liveStateAt > 0) {
            room.liveStateAt = seed.liveStateAt;
          }
          if (seed.auctionState && typeof seed.auctionState === 'object') {
            const rawA = seed.auctionState as Record<string, unknown>;
            room.auction = {
              subMode: rawA.subMode === 'relationship' ? 'relationship' : 'bidding',
              active: Boolean(rawA.active),
              relationshipTagId: sanitizeTagId(rawA.relationshipTagId),
              subjectUid: sanitizeText(rawA.subjectUid, 128) || null,
              subjectName: sanitizeText(rawA.subjectName, 50) || null,
              subjectPhoto: sanitizeAvatarUrl(rawA.subjectPhoto) || null,
              partnerBUid: sanitizeText(rawA.partnerBUid, 128) || null,
              partnerBName: sanitizeText(rawA.partnerBName, 50) || null,
              partnerBPhoto: sanitizeAvatarUrl(rawA.partnerBPhoto) || null,
              relationshipExp: Math.max(0, Math.floor(Number(rawA.relationshipExp) || 0)),
              itemName: sanitizeText(rawA.itemName, 60) || 'BFF Relationship Tag',
              startingBid: Math.max(0, Math.floor(Number(rawA.startingBid) || 0)),
              currentBid: Math.max(0, Math.floor(Number(rawA.currentBid) || 0)),
              highestBidderUid: sanitizeText(rawA.highestBidderUid, 128) || undefined,
              highestBidderName: sanitizeText(rawA.highestBidderName, 50) || undefined,
              highestBidderPhoto: sanitizeAvatarUrl(rawA.highestBidderPhoto) || undefined,
              startedBy: sanitizeText(rawA.startedBy, 50) || undefined,
              endedAt: typeof rawA.endedAt === 'number' && rawA.endedAt > 0 ? rawA.endedAt : undefined,
            };
          }
        }

        const vipLevel = Math.max(0, Math.min(12, Math.floor(Number(msg.vipLevel) || 0)));

        room.participants.set(clientId, {
          clientId,
          userId,
          displayName,
          photoURL,
          vipLevel,
          roomId,
          ws,
        });

        if (msg.hasRoomBadge === true) {
          room.badgeUids.add(userId);
        }

        if (msg.userTag && typeof msg.userTag === 'object') {
          const rawTag = msg.userTag as Record<string, unknown>;
          const tid = sanitizeTagId(rawTag.tagId);
          if (tid) {
            room.userTags.set(userId, {
              tagId: tid,
              level: Math.max(1, Math.min(4, Math.floor(Number(rawTag.level) || 1))),
              partnerName: sanitizeText(rawTag.partnerName, 50) || 'Friend',
              exp: Math.max(0, Math.floor(Number(rawTag.exp) || 0)),
            });
          }
        }

        // Automatically seat the room owner on Owner Seat (seatIndex 0) on room entry
        if (room.hostUid && userId === room.hostUid) {
          const existingOwnerSeat = room.seats.find(
            (s) => s.seatIndex === 0 && s.userId === userId,
          );
          if (existingOwnerSeat) {
            existingOwnerSeat.displayName = displayName;
            existingOwnerSeat.photoURL = photoURL;
          } else {
            room.seats = room.seats.filter((s) => s.userId !== userId && s.seatIndex !== 0);
            room.seats.push({
              seatIndex: 0,
              userId,
              displayName,
              photoURL,
              muted: true,
              speaking: false,
              locked: false,
            });
            room.seats.sort((a, b) => a.seatIndex - b.seatIndex);
          }
        }

        ws.send(JSON.stringify({ type: 'room:init', state: serializeRoom(room) }));
        broadcast(
          room,
          {
            type: 'user:joined',
            clientId,
            userId,
            displayName,
            vipLevel,
            state: serializeRoom(room),
          },
          clientId,
        );

        const entryId = `entry_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        const hasBadge = Boolean(msg.hasRoomBadge);
        const memberLevel =
          typeof msg.memberLevel === 'number' && Number.isFinite(msg.memberLevel)
            ? Math.max(0, Math.min(20, Math.floor(msg.memberLevel)))
            : 0;

        // Broadcast room entry event for ALL users (VIP 0..12 & Room Members)
        broadcast(
          room,
          {
            type: 'room:entry',
            entry: {
              id: entryId,
              userId,
              displayName,
              photoURL,
              vipLevel,
              hasRoomBadge: hasBadge,
              memberLevel,
              timestamp: Date.now(),
            },
          },
          clientId,
        );

        // Broadcast VIP luxury entry effect for VIP 2+ (plus system message for everyone)
        if (vipLevel >= 2) {
          broadcast(room, {
            type: 'vip:entry',
            entry: {
              id: `vip_${entryId}`,
              userId,
              displayName,
              photoURL,
              vipLevel,
              timestamp: Date.now(),
            },
          });
          broadcast(room, {
            type: 'chat:message',
            message: {
              id: `vipmsg_${entryId}`,
              senderUid: userId,
              senderName: displayName,
              senderVipLevel: vipLevel,
              text: `VIP${vipLevel} arrived in the room ✨`,
              kind: 'system',
              createdAt: Date.now(),
            },
          });
        } else {
          broadcast(
            room,
            {
              type: 'chat:message',
              message: {
                id: `entrymsg_${entryId}`,
                senderUid: userId,
                senderName: displayName,
                senderVipLevel: vipLevel,
                text: 'entered the room',
                kind: 'system',
                createdAt: Date.now(),
              },
            },
            clientId,
          );
        }
        notifyIfGlobalVoice(roomId);
        return;
      }

      if (type === 'ping') {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'pong', ts: Date.now() }));
        }
        return;
      }

      if (!activeRoomId || !activeClientId) return;
      const room = rooms.get(activeRoomId);
      if (!room) return;
      const sender = room.participants.get(activeClientId);
      if (!sender) return;

      if (type === 'room:leave') {
        cleanup();
        return;
      }

      if (type === 'room:profile_update') {
        const nextName = sanitizeText(msg.displayName, 50);
        if (nextName) sender.displayName = nextName;
        if (msg.photoURL === '') {
          sender.photoURL = undefined;
        } else if (msg.photoURL !== undefined) {
          sender.photoURL = sanitizeAvatarUrl(msg.photoURL);
        }
        for (const s of room.seats) {
          if (s.userId === sender.userId) {
            s.displayName = sender.displayName;
            s.photoURL = sender.photoURL;
          }
        }
        broadcast(room, { type: 'room:state', state: serializeRoom(room) });
        return;
      }

      if (type === 'seat:claim') {
        const seatIndex = Number(msg.seatIndex);
        const maxSeats = getMaxSeatsForRoom(room.roomId);
        if (!Number.isInteger(seatIndex) || seatIndex < 0 || seatIndex >= maxSeats) return;
        if (seatIndex === 10 && room.roomId !== MULTIPLAYER_GLOBAL_VOICE_ROOM_ID && !room.sideSeatEnabled) return;
        if (room.hostUid) {
          const isRoomOwner = sender.userId === room.hostUid;
          if (!isRoomOwner && seatIndex === 0) return;
          if (isRoomOwner && seatIndex !== 0) return;
        }
        if (room.lockedSeats.has(seatIndex)) return;
        const alreadyOccupied = room.seats.find((s) => s.seatIndex === seatIndex && s.userId !== sender.userId);
        if (alreadyOccupied) {
          const occupantStillOpen = Array.from(room.participants.values()).some(
            (p) => p.userId === alreadyOccupied.userId && p.ws.readyState === WebSocket.OPEN,
          );
          if (occupantStillOpen) {
            ws.send(JSON.stringify({ type: 'room:state', state: serializeRoom(room) }));
            return;
          }
          // Evict ghost seat held by a disconnected socket
          room.seats = room.seats.filter((s) => s.seatIndex !== seatIndex);
        }

        const isModMuted = room.modMutedUids.has(sender.userId);
        room.seats = room.seats.filter((s) => s.userId !== sender.userId);
        room.seats.push({
          seatIndex,
          userId: sender.userId,
          displayName: sender.displayName,
          photoURL: sender.photoURL,
          muted: isModMuted ? true : Boolean(msg.muted ?? true),
          speaking: false,
          locked: false,
        });
        room.seats.sort((a, b) => a.seatIndex - b.seatIndex);
        broadcast(room, { type: 'room:state', state: serializeRoom(room) });
        notifyIfGlobalVoice(room.roomId);
        return;
      }

      if (type === 'seat:leave') {
        room.seats = room.seats.filter((s) => s.userId !== sender.userId);
        broadcast(room, { type: 'room:state', state: serializeRoom(room) });
        notifyIfGlobalVoice(room.roomId);
        return;
      }

      if (type === 'seat:mute') {
        const requestedMuted = Boolean(msg.muted);
        const isModMuted = room.modMutedUids.has(sender.userId);
        const muted = isModMuted ? true : requestedMuted;
        const maxSeats = getMaxSeatsForRoom(room.roomId);
        let seat = room.seats.find((s) => s.userId === sender.userId);
        if (!seat && !muted) {
          let desiredSeat = Number.isInteger(Number(msg.seatIndex)) ? Number(msg.seatIndex) : -1;
          const isSeatFree = (idx: number) =>
            idx >= 0 &&
            idx < maxSeats &&
            (idx !== 10 || room.roomId === MULTIPLAYER_GLOBAL_VOICE_ROOM_ID || room.sideSeatEnabled) &&
            !room.lockedSeats.has(idx) &&
            (!room.hostUid || (sender.userId === room.hostUid ? idx === 0 : idx !== 0)) &&
            !room.seats.some((s) => s.seatIndex === idx && s.userId !== sender.userId);

          if (!isSeatFree(desiredSeat) && room.roomId === MULTIPLAYER_GLOBAL_VOICE_ROOM_ID) {
            for (let idx = 0; idx < maxSeats; idx += 1) {
              if (isSeatFree(idx)) {
                desiredSeat = idx;
                break;
              }
            }
          }
          if (isSeatFree(desiredSeat)) {
            seat = {
              seatIndex: desiredSeat,
              userId: sender.userId,
              displayName: sender.displayName,
              photoURL: sender.photoURL,
              muted: false,
              speaking: false,
              locked: false,
            };
            room.seats.push(seat);
            room.seats.sort((a, b) => a.seatIndex - b.seatIndex);
          }
        }
        if (seat) {
          seat.muted = muted;
          if (muted) {
            seat.speaking = false;
          } else {
            for (const peerSet of room.p2pConnected.values()) {
              peerSet.delete(activeClientId);
            }
          }
          broadcast(room, { type: 'room:state', state: serializeRoom(room) });
          notifyIfGlobalVoice(room.roomId);
        }
        return;
      }

      if (type === 'seat:lock') {
        if (!isRoomModerator(room, sender.userId)) return;
        const seatIndex = Number(msg.seatIndex);
        if (!Number.isInteger(seatIndex) || seatIndex < 1 || seatIndex >= MAX_SEATS) return;
        if (room.lockedSeats.has(seatIndex)) {
          room.lockedSeats.delete(seatIndex);
          broadcast(room, { type: 'room:state', state: serializeRoom(room) });
          broadcastModerationAudit(
            room,
            sender,
            '',
            `Seat ${seatIndex}`,
            'locked',
            `Seat ${seatIndex} was unlocked by ${sender.displayName}`,
          );
        } else {
          const occupiedSeat = room.seats.find((s) => s.seatIndex === seatIndex);
          if (occupiedSeat) {
            room.seats = room.seats.filter((s) => s.seatIndex !== seatIndex);
            sendToUser(room, occupiedSeat.userId, {
              type: 'moderation:removed_seat',
              byName: sender.displayName,
            });
          }
          room.lockedSeats.add(seatIndex);
          broadcast(room, { type: 'room:state', state: serializeRoom(room) });
          broadcastModerationAudit(
            room,
            sender,
            occupiedSeat?.userId || '',
            occupiedSeat?.displayName || `Seat ${seatIndex}`,
            'locked',
            `Seat ${seatIndex} was locked by ${sender.displayName}`,
          );
        }
        return;
      }

      if (type === 'room:admins_sync') {
        if (!room.hostUid || sender.userId !== room.hostUid) return;
        if (!Array.isArray(msg.adminUids)) return;
        room.roomAdminUids = new Set(
          msg.adminUids
            .map((id) => sanitizeText(id, 128))
            .filter((id) => Boolean(id) && id !== room.hostUid)
            .slice(0, 20),
        );
        room.roomAdminsLoaded = true;
        broadcast(room, { type: 'room:state', state: serializeRoom(room) });
        return;
      }

      if (type === 'seat:admin_mute') {
        if (!isRoomModerator(room, sender.userId)) return;
        const targetUserId = sanitizeText(msg.targetUserId, 128);
        if (!targetUserId || targetUserId === room.hostUid) return;
        if (sender.userId !== room.hostUid && room.roomAdminUids.has(targetUserId)) return;
        const muted = Boolean(msg.muted);
        if (muted) {
          room.modMutedUids.add(targetUserId);
        } else {
          room.modMutedUids.delete(targetUserId);
        }
        const targetSeat = room.seats.find((s) => s.userId === targetUserId);
        if (targetSeat) {
          targetSeat.muted = muted;
          if (muted) targetSeat.speaking = false;
          broadcast(room, { type: 'room:state', state: serializeRoom(room) });
          if (muted) {
            sendToUser(room, targetUserId, {
              type: 'moderation:muted',
              byName: sender.displayName,
            });
          } else {
            // Unmuted by moderator: ensure listeners receive WS relay cleanly
            const targetParticipants = Array.from(room.participants.values()).filter(
              (p) => p.userId === targetUserId,
            );
            for (const tp of targetParticipants) {
              for (const peerSet of room.p2pConnected.values()) {
                peerSet.delete(tp.clientId);
              }
            }
            sendToUser(room, targetUserId, {
              type: 'moderation:unmuted',
              byName: sender.displayName,
            });
          }
          broadcastModerationAudit(
            room,
            sender,
            targetUserId,
            targetSeat.displayName,
            muted ? 'muted' : 'unmuted',
            `${targetSeat.displayName}'s mic was ${muted ? 'muted' : 'unmuted'} by ${sender.displayName}`,
          );
        }
        return;
      }

      if (type === 'seat:admin_remove') {
        if (!isRoomModerator(room, sender.userId)) return;
        const targetUserId = sanitizeText(msg.targetUserId, 128);
        if (!targetUserId || targetUserId === room.hostUid) return;
        if (sender.userId !== room.hostUid && room.roomAdminUids.has(targetUserId)) return;
        const targetSeat = room.seats.find((s) => s.userId === targetUserId);
        if (targetSeat) {
          room.seats = room.seats.filter((s) => s.userId !== targetUserId);
          broadcast(room, { type: 'room:state', state: serializeRoom(room) });
          sendToUser(room, targetUserId, {
            type: 'moderation:removed_seat',
            byName: sender.displayName,
          });
          broadcastModerationAudit(
            room,
            sender,
            targetUserId,
            targetSeat.displayName,
            'removed_seat',
            `${targetSeat.displayName} was removed from Seat ${targetSeat.seatIndex} by ${sender.displayName}`,
          );
        }
        return;
      }

      if (type === 'seat:admin_lift') {
        if (!isRoomModerator(room, sender.userId)) return;
        const targetUserId = sanitizeText(msg.targetUserId, 128);
        const seatIndex = Number(msg.seatIndex);
        if (!targetUserId || targetUserId === room.hostUid) return;
        if (!Number.isInteger(seatIndex) || seatIndex < 1 || seatIndex >= MAX_SEATS) return;

        const targetParticipant = Array.from(room.participants.values()).find(
          (p) => p.userId === targetUserId,
        );
        if (!targetParticipant) return;

        room.lockedSeats.delete(seatIndex);
        const displacedSeat = room.seats.find(
          (s) => s.seatIndex === seatIndex && s.userId !== targetUserId,
        );
        if (displacedSeat) {
          sendToUser(room, displacedSeat.userId, {
            type: 'moderation:removed_seat',
            byName: sender.displayName,
          });
        }

        room.seats = room.seats.filter(
          (s) => s.userId !== targetUserId && s.seatIndex !== seatIndex,
        );
        room.seats.push({
          seatIndex,
          userId: targetParticipant.userId,
          displayName: targetParticipant.displayName,
          photoURL: targetParticipant.photoURL,
          muted: true,
          speaking: false,
          locked: false,
        });
        room.seats.sort((a, b) => a.seatIndex - b.seatIndex);
        broadcast(room, { type: 'room:state', state: serializeRoom(room) });
        sendToUser(room, targetUserId, {
          type: 'moderation:lifted',
          seatIndex,
          byName: sender.displayName,
        });
        broadcastModerationAudit(
          room,
          sender,
          targetUserId,
          targetParticipant.displayName,
          'lifted',
          `${targetParticipant.displayName} was lifted to Seat ${seatIndex} by ${sender.displayName}`,
        );
        return;
      }

      if (type === 'room:kick') {
        if (!isRoomModerator(room, sender.userId)) return;
        const targetUserId = sanitizeText(msg.targetUserId, 128);
        if (!targetUserId || targetUserId === room.hostUid) return;
        if (sender.userId !== room.hostUid && room.roomAdminUids.has(targetUserId)) return;

        const seatMatch = room.seats.find((s) => s.userId === targetUserId);
        const participantMatch = Array.from(room.participants.values()).find(
          (p) => p.userId === targetUserId,
        );
        const targetName = seatMatch?.displayName || participantMatch?.displayName || 'Member';

        room.seats = room.seats.filter((s) => s.userId !== targetUserId);
        room.kickedUsers.set(targetUserId, Date.now() + 5 * 60 * 1000);
        sendToUser(room, targetUserId, {
          type: 'moderation:kicked',
          byName: sender.displayName,
        });
        for (const [cid, p] of Array.from(room.participants.entries())) {
          if (p.userId === targetUserId) {
            room.participants.delete(cid);
            room.p2pConnected.delete(cid);
            for (const peerSet of room.p2pConnected.values()) {
              peerSet.delete(cid);
            }
          }
        }
        broadcast(room, { type: 'room:state', state: serializeRoom(room) });
        broadcastModerationAudit(
          room,
          sender,
          targetUserId,
          targetName,
          'kicked',
          `${targetName} was kicked from the room by ${sender.displayName}`,
        );
        return;
      }

      if (type === 'speaking:state') {
        const speaking = Boolean(msg.speaking);
        const seat = room.seats.find((s) => s.userId === sender.userId);
        if (seat && !seat.muted && seat.speaking !== speaking) {
          seat.speaking = speaking;
          broadcast(room, {
            type: 'speaking:updated',
            userId: sender.userId,
            speaking,
          });
          notifyIfGlobalVoice(room.roomId);
        }
        return;
      }

      if (type === 'chat:send') {
        const text = sanitizeText(msg.text, 240);
        const msgId = sanitizeText(msg.id, 80) || `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        if (!text) return;
        const senderVipLevel =
          Math.max(0, Math.min(12, Math.floor(Number(msg.senderVipLevel) || sender.vipLevel || 0))) || undefined;
        broadcast(room, {
          type: 'chat:message',
          message: {
            id: msgId,
            senderUid: sender.userId,
            senderName: sender.displayName,
            senderFamilyTag: sanitizeText(msg.senderFamilyTag, 10) || undefined,
            senderFamilyLevel: Number(msg.senderFamilyLevel) >= 1 ? Math.min(12, Math.floor(Number(msg.senderFamilyLevel))) : undefined,
            senderWeeklyTag: sanitizeText(msg.senderWeeklyTag, 16) || undefined,
            senderVipLevel,
            text,
            kind: sanitizeText(msg.kind, 20) || 'chat',
            createdAt: Date.now(),
          },
        });
        return;
      }

      if (type === 'vip:announce') {
        const lvl = Math.max(0, Math.min(12, Math.floor(Number(msg.vipLevel) || sender.vipLevel || 0)));
        if (lvl >= 2) {
          const prevLvl = sender.vipLevel || 0;
          sender.vipLevel = lvl;
          const entryId = `vip_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
          broadcast(room, {
            type: 'vip:entry',
            entry: {
              id: entryId,
              userId: sender.userId,
              displayName: sender.displayName,
              photoURL: sender.photoURL,
              vipLevel: lvl,
              timestamp: Date.now(),
            },
          });
          if (lvl !== prevLvl || msg.showChat !== false) {
            broadcast(room, {
              type: 'chat:message',
              message: {
                id: `vipmsg_${entryId}`,
                senderUid: sender.userId,
                senderName: sender.displayName,
                senderVipLevel: lvl,
                text: `VIP${lvl} arrived in the room ✨`,
                kind: 'system',
                createdAt: Date.now(),
              },
            });
          }
          broadcast(room, { type: 'room:state', state: serializeRoom(room) });
        }
        return;
      }

      if (type === 'gift:send') {
        const eventId = sanitizeText(msg.id, 80) || `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        const giftName = sanitizeText(msg.giftName, 50);
        const giftTypeId = sanitizeText(msg.giftTypeId, 40);
        const recipientName = sanitizeText(msg.recipientName, 50);
        const quantity = Math.max(1, Math.min(10, Math.floor(Number(msg.quantity) || 1)));
        const charmAwarded = Math.max(1, Math.min(100000, Math.floor(Number(msg.charmAwarded) || 0)));
        const tagId = sanitizeTagId(msg.tagId);
        const tagLevel = tagId ? Math.max(1, Math.min(4, Math.floor(Number(msg.tagLevel) || 1))) : undefined;
        if (!giftName || !giftTypeId) return;

        // Advance Relationship Advancement meter & sync couple/BFF tags automatically when gifts are sent
        if (room.roomMode === 'auction' && room.auction?.subMode === 'relationship') {
          const nextExp = (room.auction.relationshipExp || 0) + charmAwarded;
          room.auction = {
            ...room.auction,
            relationshipExp: nextExp,
          };
          const relTagId = room.auction.relationshipTagId || 'bestie';
          const relLvl = nextExp >= 100000 ? 4 : nextExp >= 40000 ? 3 : nextExp >= 6000 ? 2 : 1;
          if (room.auction.subjectUid) {
            room.userTags.set(room.auction.subjectUid, {
              tagId: relTagId,
              level: relLvl,
              partnerName: room.auction.partnerBName || sender.displayName,
              exp: nextExp,
            });
          }
          if (room.auction.partnerBUid) {
            room.userTags.set(room.auction.partnerBUid, {
              tagId: relTagId,
              level: relLvl,
              partnerName: room.auction.subjectName || sender.displayName,
              exp: nextExp,
            });
          }
          room.liveStateAt = Date.now();
          broadcast(room, { type: 'room:state', state: serializeRoom(room) });
        }

        broadcast(room, {
          type: 'gift:event',
          gift: {
            id: eventId,
            senderUid: sender.userId,
            senderName: sender.displayName,
            senderFamilyTag: sanitizeText(msg.senderFamilyTag, 10) || undefined,
            senderFamilyLevel: Number(msg.senderFamilyLevel) >= 1 ? Math.min(12, Math.floor(Number(msg.senderFamilyLevel))) : undefined,
            senderWeeklyTag: sanitizeText(msg.senderWeeklyTag, 16) || undefined,
            senderVipLevel:
              Math.max(0, Math.min(12, Math.floor(Number(msg.senderVipLevel) || sender.vipLevel || 0))) || undefined,
            recipientName: recipientName || 'Room Stage',
            giftTypeId,
            giftName,
            quantity,
            charmAwarded,
            coinCost: Number(msg.coinCost) > 0 ? Math.min(2000000, Math.floor(Number(msg.coinCost))) : undefined,
            receiverRewardCoins: Number(msg.receiverRewardCoins) >= 0 ? Math.min(4000000, Math.floor(Number(msg.receiverRewardCoins))) : undefined,
            ...(tagId ? { tagId, tagLevel } : {}),
            createdAt: Date.now(),
          },
        });
        return;
      }

      if (type === 'room:tag_award') {
        const targetUid = sanitizeText(msg.targetUid, 128);
        const tagId = sanitizeTagId(msg.tagId);
        const partnerName = sanitizeText(msg.partnerName, 50) || sender.displayName;
        const level = Math.max(1, Math.min(4, Math.floor(Number(msg.level) || 1)));
        const exp = Math.max(0, Math.floor(Number(msg.exp) || 0));
        if (!targetUid || !tagId) return;

        room.userTags.set(targetUid, { tagId, level, partnerName, exp });
        room.userTags.set(sender.userId, {
          tagId,
          level,
          partnerName: sanitizeText(msg.targetName, 50) || partnerName,
          exp,
        });
        broadcast(room, { type: 'room:state', state: serializeRoom(room) });
        return;
      }

      if (type === 'room:side_seat_toggle') {
        if (!isRoomModerator(room, sender.userId)) return;
        const enabled = Boolean(msg.enabled);
        room.sideSeatEnabled = enabled;
        room.liveStateAt = Date.now();
        if (!enabled) {
          const displaced = room.seats.find((s) => s.seatIndex === 10);
          if (displaced) {
            room.seats = room.seats.filter((s) => s.seatIndex !== 10);
            sendToUser(room, displaced.userId, {
              type: 'moderation:removed_seat',
              byName: sender.displayName,
            });
          }
          room.lockedSeats.delete(10);
        }
        broadcast(room, { type: 'room:state', state: serializeRoom(room) });
        return;
      }

      if (type === 'room:badge_join') {
        const joined = msg.joined !== false;
        if (joined) {
          room.badgeUids.add(sender.userId);
        } else {
          room.badgeUids.delete(sender.userId);
        }
        broadcast(room, { type: 'room:state', state: serializeRoom(room) });
        return;
      }

      if (type === 'room:mode_change') {
        if (!isRoomModerator(room, sender.userId)) return;
        const modeRaw = sanitizeText(msg.mode, 16);
        const nextMode: RoomMode =
          modeRaw === 'auction' || modeRaw === 'video' || modeRaw === 'game' ? modeRaw : 'normal';
        room.roomMode = nextMode;
        room.liveStateAt = Date.now();
        if (nextMode === 'auction' && !room.auction) {
          room.auction = createDefaultAuction();
        }
        broadcast(room, { type: 'room:state', state: serializeRoom(room) });
        broadcast(room, {
          type: 'chat:message',
          message: {
            id: `mode_${Date.now()}`,
            senderUid: sender.userId,
            senderName: 'system',
            text: `Owner changed the mode`,
            kind: 'system',
            createdAt: Date.now(),
          },
        });
        return;
      }

      if (type === 'room:video_set') {
        if (!isRoomModerator(room, sender.userId)) return;
        const videoId = extractYoutubeVideoId(msg.urlOrId);
        room.youtubeVideoId = videoId;
        room.roomMode = 'video';
        room.liveStateAt = Date.now();
        broadcast(room, { type: 'room:state', state: serializeRoom(room) });
        return;
      }

      if (type === 'room:auction_action') {
        const action = sanitizeText(msg.action, 24);
        const currentAuc = room.auction || createDefaultAuction();

        if (action === 'set_submode') {
          if (!isRoomModerator(room, sender.userId)) return;
          const subMode: AuctionSubMode = msg.subMode === 'relationship' ? 'relationship' : 'bidding';
          room.roomMode = 'auction';
          room.auction = { ...currentAuc, subMode };
          room.liveStateAt = Date.now();
          broadcast(room, { type: 'room:state', state: serializeRoom(room) });
          broadcast(room, {
            type: 'chat:message',
            message: {
              id: `auc_sub_${Date.now()}`,
              senderUid: sender.userId,
              senderName: 'system',
              text:
                subMode === 'relationship'
                  ? 'Owner switched the game to relationship advancement mode'
                  : 'Owner switched the game to bidding mode',
              kind: 'system',
              createdAt: Date.now(),
            },
          });
          return;
        }

        if (action === 'set_tag') {
          if (!isRoomModerator(room, sender.userId)) return;
          const tagId = sanitizeTagId(msg.relationshipTagId);
          room.auction = {
            ...currentAuc,
            relationshipTagId: tagId,
            itemName: tagId ? `${tagId.charAt(0).toUpperCase() + tagId.slice(1)} Tag` : 'BFF Relationship Tag',
          };
          room.liveStateAt = Date.now();
          broadcast(room, { type: 'room:state', state: serializeRoom(room) });
          return;
        }

        if (action === 'set_price') {
          if (!isRoomModerator(room, sender.userId)) return;
          const price = Math.max(0, Math.min(1000000, Math.floor(Number(msg.startingBid) || 0)));
          room.auction = {
            ...currentAuc,
            startingBid: price,
            currentBid: currentAuc.active ? Math.max(currentAuc.currentBid, price) : price,
          };
          room.liveStateAt = Date.now();
          broadcast(room, { type: 'room:state', state: serializeRoom(room) });
          return;
        }

        if (action === 'set_subject') {
          const slot = msg.slot === 'partnerB' ? 'partnerB' : 'subject';
          const targetUid = sanitizeText(msg.targetUid, 128) || sender.userId;
          const isSelf = targetUid === sender.userId;
          if (!isSelf && !isRoomModerator(room, sender.userId)) return;
          const participant = Array.from(room.participants.values()).find((p) => p.userId === targetUid);
          const targetName = sanitizeText(msg.targetName, 50) || participant?.displayName || sender.displayName;
          const targetPhoto = sanitizeAvatarUrl(msg.targetPhoto) || participant?.photoURL || sender.photoURL;

          room.auction =
            slot === 'partnerB'
              ? {
                  ...currentAuc,
                  partnerBUid: targetUid,
                  partnerBName: targetName,
                  partnerBPhoto: targetPhoto || null,
                }
              : {
                  ...currentAuc,
                  subjectUid: targetUid,
                  subjectName: targetName,
                  subjectPhoto: targetPhoto || null,
                };
          room.liveStateAt = Date.now();
          broadcast(room, { type: 'room:state', state: serializeRoom(room) });
          return;
        }

        if (action === 'clear_subject') {
          const slot = msg.slot === 'partnerB' ? 'partnerB' : 'subject';
          const currentOccupant =
            slot === 'partnerB' ? currentAuc.partnerBUid : currentAuc.subjectUid;
          if (!isRoomModerator(room, sender.userId) && currentOccupant !== sender.userId) {
            return;
          }
          room.auction =
            slot === 'partnerB'
              ? { ...currentAuc, partnerBUid: null, partnerBName: null, partnerBPhoto: null }
              : { ...currentAuc, subjectUid: null, subjectName: null, subjectPhoto: null };
          room.liveStateAt = Date.now();
          broadcast(room, { type: 'room:state', state: serializeRoom(room) });
          return;
        }

        if (action === 'advance_gift') {
          const delta = Math.max(1, Math.min(100000, Math.floor(Number(msg.amount) || 0)));
          const nextExp = (currentAuc.relationshipExp || 0) + delta;
          room.auction = {
            ...currentAuc,
            subMode: 'relationship',
            relationshipExp: nextExp,
          };
          const relTagId = currentAuc.relationshipTagId || 'bestie';
          const relLvl = nextExp >= 100000 ? 4 : nextExp >= 40000 ? 3 : nextExp >= 6000 ? 2 : 1;
          if (currentAuc.subjectUid) {
            room.userTags.set(currentAuc.subjectUid, {
              tagId: relTagId,
              level: relLvl,
              partnerName: currentAuc.partnerBName || sender.displayName,
              exp: nextExp,
            });
          }
          if (currentAuc.partnerBUid) {
            room.userTags.set(currentAuc.partnerBUid, {
              tagId: relTagId,
              level: relLvl,
              partnerName: currentAuc.subjectName || sender.displayName,
              exp: nextExp,
            });
          }
          room.liveStateAt = Date.now();
          broadcast(room, { type: 'room:state', state: serializeRoom(room) });
          return;
        }

        if (action === 'start') {
          if (!isRoomModerator(room, sender.userId)) return;
          const tagId = sanitizeTagId(msg.relationshipTagId) ?? currentAuc.relationshipTagId;
          const itemName =
            sanitizeText(msg.itemName, 60) ||
            (tagId ? `${tagId.charAt(0).toUpperCase() + tagId.slice(1)} Tag` : currentAuc.itemName) ||
            'BFF Relationship Tag';
          const startingBid = Math.max(
            10,
            Math.min(1000000, Math.floor(Number(msg.startingBid) || currentAuc.startingBid || 100)),
          );
          room.roomMode = 'auction';
          room.auction = {
            ...currentAuc,
            subMode: 'bidding',
            active: true,
            relationshipTagId: tagId,
            itemName,
            startingBid,
            currentBid: startingBid,
            highestBidderUid: undefined,
            highestBidderName: undefined,
            highestBidderPhoto: undefined,
            startedBy: sender.displayName,
            endedAt: undefined,
          };
          room.liveStateAt = Date.now();
          broadcast(room, { type: 'room:state', state: serializeRoom(room) });
          broadcast(room, {
            type: 'chat:message',
            message: {
              id: `auc_start_${Date.now()}`,
              senderUid: sender.userId,
              senderName: sender.displayName,
              text: `Started bidding for "${itemName}" at ${startingBid.toLocaleString()} Lio Coin!`,
              kind: 'system',
              createdAt: Date.now(),
            },
          });
          return;
        }

        if (action === 'bid') {
          if (!room.auction || !room.auction.active) return;
          const bidAmount = Math.floor(Number(msg.amount) || 0);
          const minRequired = room.auction.highestBidderUid
            ? room.auction.currentBid + 10
            : room.auction.startingBid;
          if (bidAmount < minRequired || bidAmount > 10000000) return;
          room.auction = {
            ...room.auction,
            currentBid: bidAmount,
            highestBidderUid: sender.userId,
            highestBidderName: sender.displayName,
            highestBidderPhoto: sender.photoURL,
          };
          room.liveStateAt = Date.now();
          broadcast(room, { type: 'room:state', state: serializeRoom(room) });
          broadcast(room, {
            type: 'chat:message',
            message: {
              id: `auc_bid_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              senderUid: sender.userId,
              senderName: sender.displayName,
              text: `Bid ${bidAmount.toLocaleString()} Lio Coin for "${room.auction.itemName}"!`,
              kind: 'game',
              createdAt: Date.now(),
            },
          });
          return;
        }

        if (action === 'end') {
          if (!isRoomModerator(room, sender.userId)) return;
          if (!room.auction) return;
          const endedAuction: AuctionState = {
            ...room.auction,
            active: false,
            endedAt: Date.now(),
          };
          room.auction = endedAuction;
          room.liveStateAt = Date.now();
          if (endedAuction.highestBidderUid) {
            const wonTagId = endedAuction.relationshipTagId || 'bestie';
            room.userTags.set(endedAuction.highestBidderUid, {
              tagId: wonTagId,
              level: 1,
              partnerName: endedAuction.subjectName || sender.displayName,
              exp: endedAuction.currentBid,
            });
            if (endedAuction.subjectUid && endedAuction.subjectUid !== endedAuction.highestBidderUid) {
              room.userTags.set(endedAuction.subjectUid, {
                tagId: wonTagId,
                level: 1,
                partnerName: endedAuction.highestBidderName || sender.displayName,
                exp: endedAuction.currentBid,
              });
            }
          }
          broadcast(room, { type: 'room:state', state: serializeRoom(room) });
          broadcast(room, {
            type: 'chat:message',
            message: {
              id: `auc_end_${Date.now()}`,
              senderUid: sender.userId,
              senderName: sender.displayName,
              text: endedAuction.highestBidderName
                ? `Bidding closed! ${endedAuction.highestBidderName} won "${endedAuction.itemName}" (${endedAuction.currentBid.toLocaleString()} Coins)`
                : `Bidding closed for "${endedAuction.itemName}" with no bids.`,
              kind: 'system',
              createdAt: Date.now(),
            },
          });
          return;
        }
        return;
      }

      if (type === 'room:game_action') {
        const gameRaw = sanitizeText(msg.gameType, 16);
        const gameType: 'dice' | 'truth' | 'dare' | 'quiz' =
          gameRaw === 'truth' || gameRaw === 'dare' || gameRaw === 'quiz' ? gameRaw : 'dice';
        const value = sanitizeText(msg.value, 220);
        if (!value) return;
        room.roomMode = 'game';
        room.lastGame = {
          id: `g_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          gameType,
          value,
          triggeredBy: sender.displayName,
          timestamp: Date.now(),
        };
        broadcast(room, { type: 'room:state', state: serializeRoom(room) });
        broadcast(room, {
          type: 'chat:message',
          message: {
            id: room.lastGame.id,
            senderUid: sender.userId,
            senderName: sender.displayName,
            text: gameType === 'dice' ? `Rolled Dice: ${value}` : `[${gameType.toUpperCase()}] ${value}`,
            kind: 'game',
            createdAt: Date.now(),
          },
        });
        return;
      }

      if (type === 'party:prompt') {
        const modeRaw = sanitizeText(msg.mode, 16);
        const mode: 'truth' | 'dare' | 'quiz' =
          modeRaw === 'dare' ? 'dare' : modeRaw === 'quiz' ? 'quiz' : 'truth';
        const prompt = sanitizeText(msg.prompt, 240);
        if (!prompt) return;
        room.lastPrompt = {
          id: sanitizeText(msg.id, 80) || `${Date.now()}`,
          mode,
          prompt,
          triggeredBy: sender.displayName,
          timestamp: Date.now(),
        };
        broadcast(room, {
          type: 'party:prompt',
          lastPrompt: room.lastPrompt,
        });
        return;
      }

      if (type === 'voice:p2p_state') {
        const peerClientId = sanitizeText(msg.peerClientId, 80);
        if (!peerClientId || peerClientId === activeClientId) return;
        const connectedFlag = Boolean(msg.connected);
        let peerSet = room.p2pConnected.get(activeClientId);
        if (connectedFlag) {
          if (!peerSet) {
            peerSet = new Set();
            room.p2pConnected.set(activeClientId, peerSet);
          }
          peerSet.add(peerClientId);
        } else if (peerSet) {
          peerSet.delete(peerClientId);
        }
        return;
      }

      if (type === 'webrtc:offer' || type === 'webrtc:answer' || type === 'webrtc:ice') {
        const targetClientId = sanitizeText(msg.targetClientId, 80);
        if (!targetClientId) return;
        monitorCounters.webrtcSignalCount += 1;
        sendToClient(room, targetClientId, {
          type,
          fromClientId: activeClientId,
          payload: msg.payload,
        });
      }
    });

    ws.on('close', cleanup);
    ws.on('error', (err) => {
      monitorCounters.wsErrorCount += 1;
      recordMonitorError(
        'websocket',
        'room_ws_error',
        err?.message || 'Room WebSocket error',
        activeRoomId || undefined,
      );
      cleanup();
    });
  });

  // Keep WebSocket connections alive across cloud proxies (25s ping heartbeat)
  const wsPingInterval = setInterval(() => {
    for (const client of wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        try {
          client.ping();
        } catch {
          // ignore
        }
      }
    }
    for (const client of lobbyWss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        try {
          client.ping();
        } catch {
          // ignore
        }
      }
    }
  }, 25000);
  server.on('close', () => clearInterval(wsPingInterval));

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distDir, {
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('index.html')) {
            res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
          }
        },
      }),
    );
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Lio Play server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Lio Play server:', err);
  process.exit(1);
});
