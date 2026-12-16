export type UserStatus = 'online' | 'idle' | 'dnd' | 'offline';

export type SoundPack = 'obsidian' | 'aether' | 'tactile' | 'silent';

export type LocaleCode = 'tr' | 'en';

export interface UserProfile {
  id: string;
  username: string;
  tag: string;
  displayName: string;
  avatarColor: string;
  avatarUrl: string | null;
  bannerUrl: string | null;
  bannerColor: string | null;
  bio: string;
  status: UserStatus;
  effectiveStatus: UserStatus;
  muted: boolean;
  deafened: boolean;
  soundPack: SoundPack;
  createdAt: number;
}

export type FriendState = 'pending_incoming' | 'pending_outgoing' | 'accepted' | 'blocked';

export interface FriendRelation {
  id: string;
  user: UserProfile;
  state: FriendState;
  note: string;
  createdAt: number;
}

export type ChannelType = 'text';

export interface RealmChannel {
  id: string;
  realmId: string;
  name: string;
  topic: string;
  type: ChannelType;
  category: string;
  position: number;
}

export type RealmPermission =
  | 'manageChannels'
  | 'manageRoles'
  | 'manageServer'
  | 'manageMessages'
  | 'kickMembers';

export interface RealmRole {
  id: string;
  realmId: string;
  name: string;
  color: string;
  position: number;
  permissions: RealmPermission[];
  createdAt: number;
}

export interface RealmMember {
  userId: string;
  role: 'owner' | 'admin' | 'member';
  roleIds?: string[];
  permissions?: RealmPermission[];
  user: UserProfile;
}

export interface Realm {
  id: string;
  name: string;
  iconColor: string;
  iconUrl: string | null;
  bannerUrl: string | null;
  inviteCode: string;
  ownerId: string;
  isPublic?: boolean;
  createdAt: number;
  channels: RealmChannel[];
  members: RealmMember[];
  roles?: RealmRole[];
}

export interface DMThread {
  id: string;
  isGroup: boolean;
  name: string | null;
  ownerId: string | null;
  participants: UserProfile[];
  lastMessageAt: number;
  lastMessagePreview: string | null;
  unreadCount: number;
}

export interface MessageReaction {
  emoji: string;
  userIds: string[];
}

export interface ReplyPreview {
  id: string;
  authorName: string;
  content: string;
}

export interface ChatMessage {
  id: string;
  scopeType: 'channel' | 'dm';
  scopeId: string;
  authorId: string;
  author: UserProfile;
  content: string;
  attachmentUrl: string | null;
  isSystem: boolean;
  replyToId: string | null;
  replyPreview: ReplyPreview | null;
  pinned: boolean;
  editedAt: number | null;
  createdAt: number;
  reactions: MessageReaction[];
}

export type WsServerEvent =
  | { type: 'connected'; userId: string }
  | { type: 'presence:update'; user: UserProfile }
  | { type: 'message:create'; message: ChatMessage }
  | { type: 'message:update'; message: ChatMessage }
  | { type: 'message:delete'; scopeType: 'channel' | 'dm'; scopeId: string; messageId: string }
  | { type: 'reaction:update'; scopeType: 'channel' | 'dm'; scopeId: string; messageId: string; reactions: MessageReaction[] }
  | { type: 'typing:start'; scopeType: 'channel' | 'dm'; scopeId: string; userId: string; displayName: string }
  | { type: 'friend:sync' }
  | { type: 'dm:sync'; dmId?: string }
  | { type: 'realm:sync'; realmId?: string };

export type WhatsNewChapterId = 'scene_1' | 'scene_2' | 'scene_3' | 'scene_4' | 'scene_5';

export interface WhatsNewClip {
  id: WhatsNewChapterId;
  order: number;
  titleTr: string;
  titleEn: string;
  summaryTr: string;
  summaryEn: string;
  highlightsTr: string[];
  highlightsEn: string[];
  narrationTr: string;
  narrationEn: string;
  voice: string;
  mimeType: string;
  audioBase64?: string;
  fallbackAudioUrl: string;
  durationSec: number;
}

export interface WhatsNewRelease {
  id: string;
  titleTr: string;
  titleEn: string;
  subtitleTr: string;
  subtitleEn: string;
  publishedLabelTr: string;
  publishedLabelEn: string;
  voice: string;
  chapters: WhatsNewClip[];
  updatedAt: number;
}

