export type AppTab =
  | 'home'
  | 'rooms'
  | 'chats'
  | 'other'
  | 'me'
  | 'charm'
  | 'wallet'
  | 'shop'
  | 'vip'
  | 'inventory'
  | 'visitors'
  | 'family'
  | 'wedding'
  | 'team'
  | 'partner'
  | 'rankings'
  | 'tasks'
  | 'settings'
  | 'admin';

export type RoomCategory = 'Music' | 'Shayari' | 'Games' | 'Chai & Chat' | 'Night Lounge';
export type RoomCoverKey = 'lounge' | 'music' | 'courtyard' | 'games';

export interface UserAccount {
  uid: string;
  email?: string;
  displayName: string;
  photoURL?: string;
  coins: number;
  charmPoints: number;
  charmLevel: number;
  totalTopUpCoins: number;
  giftsSentCount: number;
  giftsReceivedCount: number;
  banned?: boolean;
  lastDailyClaimAt?: number;
  lastFreeSpinAt?: number;
  lastLuckyGiftId?: string;
  charmDateKey?: string;
  dailyCharmPoints?: number;
  yesterdayCharmPoints?: number;
  vipActive?: boolean;
  vipLevel?: number;
  vipExpiresAt?: number | null;
  createdAt?: number;
  updatedAt?: number;
}

export interface AdminPermissions {
  manageCoins: boolean;
  manageRank: boolean;
  manageVip: boolean;
  manageBan: boolean;
  manageRooms: boolean;
  manageFamilies: boolean;
  manageSystem: boolean;
  viewGifts: boolean;
}

export const ALL_ADMIN_PERMISSIONS: AdminPermissions = {
  manageCoins: true,
  manageRank: true,
  manageVip: true,
  manageBan: true,
  manageRooms: true,
  manageFamilies: true,
  manageSystem: true,
  viewGifts: true,
};

export const DEFAULT_SUB_ADMIN_PERMISSIONS: AdminPermissions = {
  manageCoins: false,
  manageRank: false,
  manageVip: false,
  manageBan: true,
  manageRooms: true,
  manageFamilies: false,
  manageSystem: false,
  viewGifts: false,
};

export interface AdminMember {
  uid: string;
  displayName: string;
  email?: string;
  addedByUid: string;
  addedByEmail?: string;
  permissions?: AdminPermissions;
  createdAt?: number;
}

export interface PublicProfile {
  uid: string;
  displayName: string;
  photoURL?: string;
  bio: string;
  charmPoints: number;
  charmLevel: number;
  giftsSentCount: number;
  giftsReceivedCount: number;
  charmDateKey?: string;
  dailyCharmPoints?: number;
  yesterdayCharmPoints?: number;
  familyId?: string;
  familyTag?: string;
  familyName?: string;
  familyLevel?: number;
  familyWeeklyTag?: string;
  familyRole?: string;
  vipActive?: boolean;
  vipLevel?: number;
  vipExpiresAt?: number | null;
  vipGrowth?: number;
  vipGrowthDateKey?: string;
  dailyVipGrowth?: number;
  yesterdayVipGrowth?: number;
  gender?: string;
  region?: string;
  partnerName?: string;
  bffName?: string;
  bffSummary?: string;
  momentsCount?: number;
  momentsSummary?: string;
  giftWallSummary?: string;
  guardsSummary?: string;
  celebrityDates?: string[];
  vipCelebrityDates?: string[];
  profileBgUrl?: string;
  equippedFrameId?: string;
  equippedRingId?: string;
  equippedEffectId?: string;
  equippedChatBubbleId?: string;
  equippedRoomBubbleId?: string;
  equippedMomentsCardId?: string;
  equippedTitleId?: string;
  profileTitle?: string;
  birthday?: string;
  priceTag?: string;
  banned?: boolean;
  updatedAt?: number;
}

export interface PublicMoment {
  momentId: string;
  authorUid: string;
  authorName: string;
  authorPhoto?: string;
  text: string;
  mood: string;
  mediaUrl?: string;
  likes: number;
  createdAt: number;
}

export interface VoiceRoom {
  roomId: string;
  title: string;
  category: RoomCategory;
  description: string;
  coverKey: RoomCoverKey;
  hostUid: string;
  hostName: string;
  hostPhoto?: string;
  charmTotal: number;
  seatCount: number;
  status: 'active' | 'closed';
  isOwnerPinned?: boolean;
  ownerOnline?: boolean;
  lastLiveAt?: number;
  roomMode?: RoomMode;
  youtubeVideoId?: string;
  sideSeatEnabled?: boolean;
  auctionState?: AuctionState | null;
  liveStateAt?: number;
  roomCoverPhoto?: string;
  roomTag?: string;
  roomAnnouncement?: string;
  chatOff?: boolean;
  emoteOff?: boolean;
  banPhotoChat?: boolean;
  createdAt?: number;
  updatedAt?: number;
}

export interface RoomPresence {
  uid: string;
  roomId: string;
  displayName: string;
  photoURL?: string;
  seatIndex: number; // -1 = listener, 0 = owner seat, 1..10 = stage/side seat
  muted: boolean;
  isOwner: boolean;
  vipLevel: number;
  enteredAt?: number;
  hasMemberBadge?: boolean;
  memberLevel?: number;
  lastActiveAt: number;
}

export interface RoomAdmin {
  uid: string;
  roomId: string;
  displayName: string;
  photoURL?: string;
  grantedByUid: string;
  createdAt?: number;
}

export interface RoomMember {
  uid: string;
  roomId: string;
  displayName: string;
  photoURL?: string;
  memberPoints?: number;
  memberLevel?: number;
  watchPoints?: number;
  chatPoints?: number;
  giftPoints?: number;
  pointsDateKey?: string;
  joinedAt?: number;
}

export interface RoomLevelTier {
  level: number;
  name: string;
  minCharm: number;
  maxCharm: number;
  maxAdmins: number;
}

export interface SeatState {
  seatIndex: number;
  userId: string;
  displayName: string;
  photoURL?: string;
  muted: boolean;
  speaking: boolean;
  locked: boolean;
}

export interface RoomParticipant {
  clientId: string;
  userId: string;
  displayName: string;
  photoURL?: string;
  vipLevel?: number;
}

export interface PartyPrompt {
  id: string;
  mode: 'truth' | 'dare' | 'quiz';
  prompt: string;
  triggeredBy: string;
  timestamp: number;
}

export type RoomMode = 'normal' | 'auction' | 'video' | 'game';

export type RelationshipTagId = 'bro' | 'siblings' | 'confidant' | 'bestie' | 'guardian';

export type AuctionSubMode = 'bidding' | 'relationship';

export interface UserRoomTagSummary {
  tagId: RelationshipTagId;
  level: number;
  partnerName: string;
  exp: number;
}

export interface BffTagBond {
  id: string;
  ownerUid: string;
  partnerUid: string;
  partnerName: string;
  partnerPhoto?: string;
  tagId: RelationshipTagId;
  exp: number;
  motto: string;
  tokenGiftIds: string[];
  createdAt: number;
  updatedAt: number;
}

export interface AuctionState {
  subMode?: AuctionSubMode;
  active: boolean;
  relationshipTagId?: RelationshipTagId | null;
  subjectUid?: string | null;
  subjectName?: string | null;
  subjectPhoto?: string | null;
  partnerBUid?: string | null;
  partnerBName?: string | null;
  partnerBPhoto?: string | null;
  relationshipExp?: number;
  itemName: string;
  startingBid: number;
  currentBid: number;
  highestBidderUid?: string;
  highestBidderName?: string;
  highestBidderPhoto?: string;
  startedBy?: string;
  endedAt?: number;
}

export interface RoomGameResult {
  id: string;
  gameType: 'dice' | 'truth' | 'dare' | 'quiz';
  value: string;
  triggeredBy: string;
  timestamp: number;
}

export interface RoomLiveState {
  roomId: string;
  seats: SeatState[];
  lockedSeats: number[];
  roomAdminUids?: string[];
  sideSeatEnabled?: boolean;
  roomMode?: RoomMode;
  youtubeVideoId?: string | null;
  badgeUids?: string[];
  userTags?: Record<string, UserRoomTagSummary>;
  auction?: AuctionState | null;
  liveStateAt?: number;
  lastGame?: RoomGameResult | null;
  participantCount: number;
  participants: RoomParticipant[];
  lastPrompt: PartyPrompt | null;
}

export interface RoomMessage {
  id: string;
  senderUid: string;
  senderName: string;
  senderFamilyTag?: string;
  senderFamilyLevel?: number;
  senderWeeklyTag?: string;
  senderVipLevel?: number;
  text: string;
  kind: 'chat' | 'gift' | 'game' | 'system';
  createdAt: number;
  pending?: boolean;
}

export interface GiftDefinition {
  id: string;
  name: string;
  hindiTag: string;
  coinCost: number;
  charmValue: number;
  accentHex: string;
  tier: 'classic' | 'signature' | 'royal' | 'special' | 'vip';
  badge?: 'RIDE' | 'LUX' | 'Goddess' | 'VIP';
  categoryTab?: 'gift' | 'special' | 'vip';
  fxPreset?:
    | 'sports_car'
    | 'dream_palace'
    | 'filthy_rich'
    | 'flower_goddess'
    | 'golden_castle'
    | 'sailing_ship'
    | 'sakura_kiss'
    | 'rainbow_ferrari'
    | 'a_kiss'
    | 'rose_car'
    | 'beer'
    | 'deepsea_treasure'
    | 'imperial_phoenix';
  emoji?: string;
  imageUrl?: string;
  isLuxury3d?: boolean;
}

export interface GiftEventOverlay {
  id: string;
  messageId?: string;
  senderUid: string;
  senderName: string;
  senderFamilyTag?: string;
  senderFamilyLevel?: number;
  senderWeeklyTag?: string;
  senderVipLevel?: number;
  recipientName: string;
  giftTypeId: string;
  giftName: string;
  quantity: number;
  charmAwarded: number;
  coinCost?: number;
  receiverLuckPct?: number;
  receiverRewardCoins?: number;
  tagId?: RelationshipTagId;
  tagLevel?: number;
  createdAt: number;
}

export interface GiftRecord {
  giftId: string;
  senderUid: string;
  senderName: string;
  recipientUid: string;
  recipientName: string;
  roomId: string;
  giftTypeId: string;
  giftName: string;
  quantity: number;
  coinCost: number;
  charmAwarded: number;
  receiverLuckPct?: number;
  receiverRewardCoins?: number;
  rewardClaimed?: boolean;
  claimedAt?: number;
  createdAt: number;
}

export interface WalletTransaction {
  txId: string;
  uid: string;
  type: 'topup' | 'gift_sent' | 'gift_lucky' | 'game_bet' | 'game_win' | 'daily_bonus' | 'free_spin' | 'admin_adjust';
  title: string;
  coinDelta: number;
  charmDelta: number;
  amountInr?: number;
  paymentMethod?: string;
  createdAt: number;
}

export interface TopUpPack {
  id: string;
  label: string;
  coins: number;
  bonusCoins: number;
  priceInr: number;
  highlight?: string;
}

export type CharmTierGroup =
  | 'newcomer'
  | 'star'
  | 'diamond'
  | 'crown'
  | 'ace_crown'
  | 'hiro_crown'
  | 'legendary_flame'
  | 'legendary_cosmic';

export interface CharmTier {
  level: number;
  name: string;
  group?: CharmTierGroup;
  displayMin?: string;
  minCharm: number;
  maxCharm: number;
  colorHex: string;
}

export interface SupportTicket {
  ticketId: string;
  uid: string;
  displayName: string;
  email?: string;
  message: string;
  status: 'pending' | 'resolved';
  createdAt: number;
  adminReply?: string;
}

export interface PublicFamily {
  familyId: string;
  name: string;
  tag: string;
  motto?: string;
  leaderUid: string;
  leaderName: string;
  level: number;
  activeness: number;
  weeklyActiveness: number;
  lastWeekActiveness?: number;
  weekKey?: string;
  weeklyTierTag?: string;
  memberCount?: number;
  growthPoints: number;
  treasuryCoins: number;
  familyCoins: number;
  barrier: number;
  crestColorFrom: string;
  crestColorTo: string;
  iconUrl?: string;
  weeklyRankOverride?: number;
  updatedAt?: number;
}

export interface SharedRedPacket {
  packetId: string;
  senderUid: string;
  senderName: string;
  senderPhoto?: string;
  scope: 'global' | 'room' | 'family';
  targetId: string;
  message: string;
  totalCoins: number;
  remainingCoins: number;
  totalShares: number;
  remainingShares: number;
  claimedByUids: string[];
  createdAt: number;
}

export interface AppMeta {
  configId: string;
  forceReloadNonce: number;
  announcement?: string;
  topUpEnabled?: boolean;
  updatedByUid?: string;
  updatedAt?: number;
}

export interface ChatReport {
  reportId: string;
  source: 'direct' | 'room' | 'world' | 'family';
  targetUid?: string;
  targetName?: string;
  roomId?: string;
  messageId?: string;
  messageText: string;
  reason: string;
  reporterUid: string;
  reporterName: string;
  status: 'open' | 'resolved' | 'dismissed';
  adminNote?: string;
  reviewedByUid?: string;
  createdAt: number;
  updatedAt?: number;
}

export interface WorldMessage {
  id: string;
  senderUid: string;
  senderName: string;
  senderPhoto?: string;
  vipLevel?: number;
  kind: 'chat' | 'system' | 'room_invite' | 'game';
  text: string;
  createdAt: number;
  roomId?: string;
  roomTitle?: string;
  pending?: boolean;
}

