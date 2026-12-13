import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  ChatMessage,
  DMThread,
  FriendRelation,
  MessageReaction,
  Realm,
  RealmChannel,
  RealmMember,
  SoundPack,
  UserProfile,
  UserStatus,
} from '../shared/types';
import { pickAvatarColor } from '../shared/validation';

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

export const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const rawDbEnv = process.env.REALMS_DB_PATH?.trim();
const resolvedDbPath = rawDbEnv ? path.resolve(process.cwd(), rawDbEnv) : path.join(DATA_DIR, 'realms.db');
if (!resolvedDbPath.startsWith(DATA_DIR + path.sep)) {
  throw new Error('REALMS_DB_PATH must reside inside data/ directory.');
}

export const db = new DatabaseSync(resolvedDbPath);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA synchronous = NORMAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    username TEXT NOT NULL UNIQUE,
    tag TEXT NOT NULL,
    display_name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    avatar_color TEXT NOT NULL,
    avatar_url TEXT,
    banner_url TEXT,
    banner_color TEXT,
    recovery_hash TEXT,
    bio TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'online',
    muted INTEGER NOT NULL DEFAULT 0,
    deafened INTEGER NOT NULL DEFAULT 0,
    sound_pack TEXT NOT NULL DEFAULT 'obsidian',
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS friendships (
    id TEXT PRIMARY KEY,
    user_a TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    user_b TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    requester_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status TEXT NOT NULL CHECK(status IN ('pending', 'accepted', 'blocked')),
    note TEXT NOT NULL DEFAULT '',
    created_at INTEGER NOT NULL,
    UNIQUE(user_a, user_b)
  );

  CREATE TABLE IF NOT EXISTS realms (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    icon_color TEXT NOT NULL,
    icon_url TEXT,
    banner_url TEXT,
    invite_code TEXT NOT NULL UNIQUE,
    owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS realm_members (
    realm_id TEXT NOT NULL REFERENCES realms(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role TEXT NOT NULL DEFAULT 'member' CHECK(role IN ('owner', 'admin', 'member')),
    joined_at INTEGER NOT NULL,
    PRIMARY KEY (realm_id, user_id)
  );

  CREATE TABLE IF NOT EXISTS channels (
    id TEXT PRIMARY KEY,
    realm_id TEXT NOT NULL REFERENCES realms(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    topic TEXT NOT NULL DEFAULT '',
    type TEXT NOT NULL DEFAULT 'text' CHECK(type IN ('text')),
    category TEXT NOT NULL DEFAULT 'Text Channels',
    position INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS dm_threads (
    id TEXT PRIMARY KEY,
    is_group INTEGER NOT NULL DEFAULT 0,
    name TEXT,
    owner_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    created_at INTEGER NOT NULL,
    last_message_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS dm_participants (
    dm_id TEXT NOT NULL REFERENCES dm_threads(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    last_read_at INTEGER NOT NULL DEFAULT 0,
    joined_at INTEGER NOT NULL,
    PRIMARY KEY (dm_id, user_id)
  );

  CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY,
    scope_type TEXT NOT NULL CHECK(scope_type IN ('channel', 'dm')),
    scope_id TEXT NOT NULL,
    author_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    attachment_url TEXT,
    is_system INTEGER NOT NULL DEFAULT 0,
    reply_to_id TEXT,
    pinned INTEGER NOT NULL DEFAULT 0,
    edited_at INTEGER,
    created_at INTEGER NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_messages_scope ON messages(scope_type, scope_id, created_at);

  CREATE TABLE IF NOT EXISTS message_reactions (
    message_id TEXT NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    emoji TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    PRIMARY KEY (message_id, user_id, emoji)
  );
`);

// Safe forward-compatible column guards for existing databases (e.g. user's data/realms.db)
const migrations = [
  "ALTER TABLE friendships ADD COLUMN note TEXT NOT NULL DEFAULT ''",
  'ALTER TABLE messages ADD COLUMN is_system INTEGER NOT NULL DEFAULT 0',
  'ALTER TABLE messages ADD COLUMN attachment_url TEXT',
  'ALTER TABLE users ADD COLUMN avatar_url TEXT',
  'ALTER TABLE users ADD COLUMN banner_url TEXT',
  'ALTER TABLE users ADD COLUMN banner_color TEXT',
  'ALTER TABLE users ADD COLUMN recovery_hash TEXT',
  'ALTER TABLE realms ADD COLUMN icon_url TEXT',
  'ALTER TABLE realms ADD COLUMN banner_url TEXT',
];
for (const sql of migrations) {
  try {
    db.exec(sql);
  } catch {
    // Column already exists
  }
}

export function hashSecret(secret: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(secret, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifySecret(secret: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(secret, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

export const hashPassword = hashSecret;
export const verifyPassword = verifySecret;

export function generateRecoveryKey(): string {
  const raw = crypto.randomBytes(6).toString('hex').toUpperCase();
  return `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`;
}

export function normalizeRecoveryKey(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function generateInviteCode(): string {
  return crypto.randomBytes(4).toString('hex').toUpperCase();
}

export function generateDiscriminator(): string {
  return String(crypto.randomInt(1000, 9999));
}

export function rowToUserProfile(
  row: Record<string, unknown>,
  isOnlineFn: (userId: string) => boolean
): UserProfile {
  const id = String(row.id);
  const prefStatus = String(row.status) as UserStatus;
  const online = isOnlineFn(id);
  const effectiveStatus: UserStatus = online ? prefStatus : 'offline';
  return {
    id,
    username: String(row.username),
    tag: String(row.tag),
    displayName: String(row.display_name),
    avatarColor: String(row.avatar_color),
    avatarUrl: row.avatar_url ? String(row.avatar_url) : null,
    bannerUrl: row.banner_url ? String(row.banner_url) : null,
    bannerColor: row.banner_color ? String(row.banner_color) : null,
    bio: String(row.bio ?? ''),
    status: prefStatus,
    effectiveStatus,
    muted: Boolean(row.muted),
    deafened: Boolean(row.deafened),
    soundPack: (String(row.sound_pack) as SoundPack) || 'obsidian',
    createdAt: Number(row.created_at),
  };
}

export function getUserById(userId: string, isOnlineFn: (id: string) => boolean): UserProfile | null {
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  if (!row) return null;
  return rowToUserProfile(row, isOnlineFn);
}

export function createSession(userId: string): string {
  const token = crypto.randomBytes(32).toString('hex');
  const now = Date.now();
  const expiresAt = now + 30 * 24 * 60 * 60 * 1000;
  db.prepare('INSERT INTO sessions (token, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)').run(
    token,
    userId,
    expiresAt,
    now
  );
  return token;
}

export function getSessionUserId(token: string): string | null {
  const row = db.prepare('SELECT user_id, expires_at FROM sessions WHERE token = ?').get(token);
  if (!row) return null;
  if (Number(row.expires_at) < Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
    return null;
  }
  return String(row.user_id);
}

export function deleteSession(token: string): void {
  db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
}

export function createUserAccount(params: {
  username: string;
  displayName: string;
  password: string;
}): { userId: string; recoveryKey: string } {
  const userId = crypto.randomUUID();
  const now = Date.now();
  const tag = generateDiscriminator();
  const avatarColor = pickAvatarColor(params.username);
  const passwordHash = hashSecret(params.password);
  const recoveryKey = generateRecoveryKey();
  const recoveryHash = hashSecret(normalizeRecoveryKey(recoveryKey));

  db.prepare(
    `INSERT INTO users (id, username, tag, display_name, password_hash, avatar_color, avatar_url, banner_url, banner_color, recovery_hash, bio, status, muted, deafened, sound_pack, created_at)
     VALUES (?, ?, ?, ?, ?, ?, NULL, NULL, NULL, ?, '', 'online', 0, 0, 'obsidian', ?)`
  ).run(userId, params.username, tag, params.displayName, passwordHash, avatarColor, recoveryHash, now);

  return { userId, recoveryKey };
}

export function regenerateUserRecoveryKey(userId: string): string {
  const recoveryKey = generateRecoveryKey();
  const recoveryHash = hashSecret(normalizeRecoveryKey(recoveryKey));
  db.prepare('UPDATE users SET recovery_hash = ? WHERE id = ?').run(recoveryHash, userId);
  return recoveryKey;
}

export function resetPasswordWithRecovery(params: {
  username: string;
  recoveryKey: string;
  newPassword: string;
}): { ok: true; userId: string; nextRecoveryKey: string } | { ok: false; error: string } {
  const row = db.prepare('SELECT id, recovery_hash FROM users WHERE username = ?').get(params.username);
  if (!row || !row.recovery_hash) {
    return { ok: false, error: 'Invalid username or recovery key.' };
  }
  const normalized = normalizeRecoveryKey(params.recoveryKey);
  if (!normalized || !verifySecret(normalized, String(row.recovery_hash))) {
    return { ok: false, error: 'Invalid username or recovery key.' };
  }

  const userId = String(row.id);
  const nextPasswordHash = hashSecret(params.newPassword);
  const nextRecoveryKey = generateRecoveryKey();
  const nextRecoveryHash = hashSecret(normalizeRecoveryKey(nextRecoveryKey));

  db.prepare('UPDATE users SET password_hash = ?, recovery_hash = ? WHERE id = ?').run(
    nextPasswordHash,
    nextRecoveryHash,
    userId
  );
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
  return { ok: true, userId, nextRecoveryKey };
}

export function listFriendsForUser(
  userId: string,
  isOnlineFn: (id: string) => boolean
): FriendRelation[] {
  const rows = db
    .prepare(
      `SELECT f.*, u.id AS other_id, u.username, u.tag, u.display_name, u.avatar_color, u.avatar_url, u.banner_url, u.banner_color, u.bio, u.status AS user_status, u.muted, u.deafened, u.sound_pack, u.created_at AS user_created_at
       FROM friendships f
       JOIN users u ON u.id = CASE WHEN f.user_a = ? THEN f.user_b ELSE f.user_a END
       WHERE f.user_a = ? OR f.user_b = ?
       ORDER BY f.created_at DESC`
    )
    .all(userId, userId, userId);

  return rows.map((row) => {
    const rawStatus = String(row.status);
    const requesterId = String(row.requester_id);
    let state: FriendRelation['state'];
    if (rawStatus === 'accepted') {
      state = 'accepted';
    } else if (rawStatus === 'blocked') {
      state = 'blocked';
    } else {
      state = requesterId === userId ? 'pending_outgoing' : 'pending_incoming';
    }

    const otherUser = rowToUserProfile(
      {
        id: row.other_id,
        username: row.username,
        tag: row.tag,
        display_name: row.display_name,
        avatar_color: row.avatar_color,
        avatar_url: row.avatar_url,
        banner_url: row.banner_url,
        banner_color: row.banner_color,
        bio: row.bio,
        status: row.user_status,
        muted: row.muted,
        deafened: row.deafened,
        sound_pack: row.sound_pack,
        created_at: row.user_created_at,
      },
      isOnlineFn
    );

    return {
      id: String(row.id),
      user: otherUser,
      state,
      note: String(row.note ?? ''),
      createdAt: Number(row.created_at),
    };
  });
}

export function listRealmsForUser(userId: string, isOnlineFn: (id: string) => boolean): Realm[] {
  const realmRows = db
    .prepare(
      `SELECT r.*
       FROM realms r
       JOIN realm_members rm ON rm.realm_id = r.id
       WHERE rm.user_id = ?
       ORDER BY rm.joined_at ASC`
    )
    .all(userId);

  return realmRows.map((r) => buildRealmObject(r, isOnlineFn));
}

export function listDiscoverableRealms(isOnlineFn: (id: string) => boolean): Realm[] {
  const realmRows = db.prepare('SELECT * FROM realms ORDER BY created_at DESC LIMIT 24').all();
  return realmRows.map((r) => buildRealmObject(r, isOnlineFn));
}

export function getRealmById(realmId: string, isOnlineFn: (id: string) => boolean): Realm | null {
  const row = db.prepare('SELECT * FROM realms WHERE id = ?').get(realmId);
  if (!row) return null;
  return buildRealmObject(row, isOnlineFn);
}

function buildRealmObject(row: Record<string, unknown>, isOnlineFn: (id: string) => boolean): Realm {
  const realmId = String(row.id);
  const channelRows = db
    .prepare("SELECT * FROM channels WHERE realm_id = ? AND type = 'text' ORDER BY position ASC, name ASC")
    .all(realmId);
  const memberRows = db
    .prepare(
      `SELECT rm.role, u.*
       FROM realm_members rm
       JOIN users u ON u.id = rm.user_id
       WHERE rm.realm_id = ?
       ORDER BY rm.joined_at ASC`
    )
    .all(realmId);

  const channels: RealmChannel[] = channelRows.map((c) => ({
    id: String(c.id),
    realmId: String(c.realm_id),
    name: String(c.name),
    topic: String(c.topic ?? ''),
    type: 'text',
    category: String(c.category ?? 'Text Channels'),
    position: Number(c.position),
  }));

  const members: RealmMember[] = memberRows.map((m) => ({
    userId: String(m.id),
    role: String(m.role) as RealmMember['role'],
    user: rowToUserProfile(m, isOnlineFn),
  }));

  return {
    id: realmId,
    name: String(row.name),
    iconColor: String(row.icon_color),
    iconUrl: row.icon_url ? String(row.icon_url) : null,
    bannerUrl: row.banner_url ? String(row.banner_url) : null,
    inviteCode: String(row.invite_code),
    ownerId: String(row.owner_id),
    createdAt: Number(row.created_at),
    channels,
    members,
  };
}

export function listDMThreadsForUser(
  userId: string,
  isOnlineFn: (id: string) => boolean
): DMThread[] {
  const threadRows = db
    .prepare(
      `SELECT dt.*, dp.last_read_at
       FROM dm_threads dt
       JOIN dm_participants dp ON dp.dm_id = dt.id
       WHERE dp.user_id = ?
       ORDER BY dt.last_message_at DESC`
    )
    .all(userId);

  return threadRows.map((t) => buildDMThread(t, userId, isOnlineFn));
}

export function getDMThreadByIdForUser(
  dmId: string,
  userId: string,
  isOnlineFn: (id: string) => boolean
): DMThread | null {
  const row = db
    .prepare(
      `SELECT dt.*, dp.last_read_at
       FROM dm_threads dt
       JOIN dm_participants dp ON dp.dm_id = dt.id
       WHERE dt.id = ? AND dp.user_id = ?`
    )
    .get(dmId, userId);
  if (!row) return null;
  return buildDMThread(row, userId, isOnlineFn);
}

function buildDMThread(
  row: Record<string, unknown>,
  viewerId: string,
  isOnlineFn: (id: string) => boolean
): DMThread {
  const dmId = String(row.id);
  const lastReadAt = Number(row.last_read_at ?? 0);

  const partRows = db
    .prepare(
      `SELECT u.*
       FROM dm_participants dp
       JOIN users u ON u.id = dp.user_id
       WHERE dp.dm_id = ?
       ORDER BY dp.joined_at ASC`
    )
    .all(dmId);

  const participants = partRows.map((u) => rowToUserProfile(u, isOnlineFn));

  const lastMsg = db
    .prepare(
      `SELECT content, attachment_url FROM messages WHERE scope_type = 'dm' AND scope_id = ? ORDER BY created_at DESC LIMIT 1`
    )
    .get(dmId);

  const unreadRow = db
    .prepare(
      `SELECT COUNT(*) AS cnt FROM messages WHERE scope_type = 'dm' AND scope_id = ? AND created_at > ? AND author_id != ?`
    )
    .get(dmId, lastReadAt, viewerId);

  let preview: string | null = null;
  if (lastMsg) {
    const txt = String(lastMsg.content ?? '').trim();
    preview = txt || (lastMsg.attachment_url ? '📷 Fotoğraf' : null);
  }

  return {
    id: dmId,
    isGroup: Boolean(row.is_group),
    name: row.name ? String(row.name) : null,
    ownerId: row.owner_id ? String(row.owner_id) : null,
    participants,
    lastMessageAt: Number(row.last_message_at),
    lastMessagePreview: preview,
    unreadCount: Number(unreadRow?.cnt ?? 0),
  };
}

export function getMessageReactionsMap(messageIds: string[]): Map<string, MessageReaction[]> {
  const map = new Map<string, MessageReaction[]>();
  if (messageIds.length === 0) return map;

  const placeholders = messageIds.map(() => '?').join(',');
  const rows = db
    .prepare(
      `SELECT message_id, user_id, emoji FROM message_reactions WHERE message_id IN (${placeholders}) ORDER BY created_at ASC`
    )
    .all(...messageIds);

  for (const r of rows) {
    const messageId = String(r.message_id);
    const emoji = String(r.emoji);
    const userId = String(r.user_id);
    const list = map.get(messageId) ?? [];
    let entry = list.find((item) => item.emoji === emoji);
    if (!entry) {
      entry = { emoji, userIds: [] };
      list.push(entry);
      map.set(messageId, list);
    }
    entry.userIds.push(userId);
  }
  return map;
}

export function listMessagesForScope(
  scopeType: 'channel' | 'dm',
  scopeId: string,
  isOnlineFn: (id: string) => boolean,
  limit = 100
): ChatMessage[] {
  const rows = db
    .prepare(
      `SELECT m.*, u.username, u.tag, u.display_name, u.avatar_color, u.avatar_url, u.banner_url, u.banner_color, u.bio, u.status AS user_status, u.muted, u.deafened, u.sound_pack, u.created_at AS user_created_at
       FROM messages m
       JOIN users u ON u.id = m.author_id
       WHERE m.scope_type = ? AND m.scope_id = ?
       ORDER BY m.created_at DESC
       LIMIT ?`
    )
    .all(scopeType, scopeId, limit)
    .reverse();

  const messageIds = rows.map((r) => String(r.id));
  const reactionsMap = getMessageReactionsMap(messageIds);

  const replyIds = Array.from(
    new Set(rows.map((r) => (r.reply_to_id ? String(r.reply_to_id) : null)).filter((x): x is string => Boolean(x)))
  );
  const replyMap = new Map<string, { id: string; authorName: string; content: string }>();
  if (replyIds.length > 0) {
    const placeholders = replyIds.map(() => '?').join(',');
    const replyRows = db
      .prepare(
        `SELECT m.id, m.content, m.attachment_url, u.display_name
         FROM messages m
         JOIN users u ON u.id = m.author_id
         WHERE m.id IN (${placeholders})`
      )
      .all(...replyIds);
    for (const rr of replyRows) {
      const txt = String(rr.content ?? '').trim();
      replyMap.set(String(rr.id), {
        id: String(rr.id),
        authorName: String(rr.display_name),
        content: txt || (rr.attachment_url ? '📷 Fotoğraf' : ''),
      });
    }
  }

  return rows.map((row) => {
    const id = String(row.id);
    const author = rowToUserProfile(
      {
        id: row.author_id,
        username: row.username,
        tag: row.tag,
        display_name: row.display_name,
        avatar_color: row.avatar_color,
        avatar_url: row.avatar_url,
        banner_url: row.banner_url,
        banner_color: row.banner_color,
        bio: row.bio,
        status: row.user_status,
        muted: row.muted,
        deafened: row.deafened,
        sound_pack: row.sound_pack,
        created_at: row.user_created_at,
      },
      isOnlineFn
    );
    const replyToId = row.reply_to_id ? String(row.reply_to_id) : null;
    return {
      id,
      scopeType,
      scopeId,
      authorId: String(row.author_id),
      author,
      content: String(row.content),
      attachmentUrl: row.attachment_url ? String(row.attachment_url) : null,
      isSystem: Boolean(row.is_system),
      replyToId,
      replyPreview: replyToId ? (replyMap.get(replyToId) ?? null) : null,
      pinned: Boolean(row.pinned),
      editedAt: row.edited_at ? Number(row.edited_at) : null,
      createdAt: Number(row.created_at),
      reactions: reactionsMap.get(id) ?? [],
    };
  });
}

export function getSingleMessageById(
  messageId: string,
  isOnlineFn: (id: string) => boolean
): ChatMessage | null {
  const row = db
    .prepare(
      `SELECT m.*, u.username, u.tag, u.display_name, u.avatar_color, u.avatar_url, u.banner_url, u.banner_color, u.bio, u.status AS user_status, u.muted, u.deafened, u.sound_pack, u.created_at AS user_created_at
       FROM messages m
       JOIN users u ON u.id = m.author_id
       WHERE m.id = ?`
    )
    .get(messageId);
  if (!row) return null;

  const reactionsMap = getMessageReactionsMap([messageId]);
  const replyToId = row.reply_to_id ? String(row.reply_to_id) : null;
  let replyPreview: ChatMessage['replyPreview'] = null;
  if (replyToId) {
    const rr = db
      .prepare(
        `SELECT m.id, m.content, m.attachment_url, u.display_name FROM messages m JOIN users u ON u.id = m.author_id WHERE m.id = ?`
      )
      .get(replyToId);
    if (rr) {
      const txt = String(rr.content ?? '').trim();
      replyPreview = {
        id: String(rr.id),
        authorName: String(rr.display_name),
        content: txt || (rr.attachment_url ? '📷 Fotoğraf' : ''),
      };
    }
  }

  return {
    id: String(row.id),
    scopeType: String(row.scope_type) as 'channel' | 'dm',
    scopeId: String(row.scope_id),
    authorId: String(row.author_id),
    author: rowToUserProfile(
      {
        id: row.author_id,
        username: row.username,
        tag: row.tag,
        display_name: row.display_name,
        avatar_color: row.avatar_color,
        avatar_url: row.avatar_url,
        banner_url: row.banner_url,
        banner_color: row.banner_color,
        bio: row.bio,
        status: row.user_status,
        muted: row.muted,
        deafened: row.deafened,
        sound_pack: row.sound_pack,
        created_at: row.user_created_at,
      },
      isOnlineFn
    ),
    content: String(row.content),
    attachmentUrl: row.attachment_url ? String(row.attachment_url) : null,
    isSystem: Boolean(row.is_system),
    replyToId,
    replyPreview,
    pinned: Boolean(row.pinned),
    editedAt: row.edited_at ? Number(row.edited_at) : null,
    createdAt: Number(row.created_at),
    reactions: reactionsMap.get(messageId) ?? [],
  };
}

export function canAccessScope(userId: string, scopeType: 'channel' | 'dm', scopeId: string): boolean {
  if (scopeType === 'dm') {
    const row = db
      .prepare('SELECT 1 FROM dm_participants WHERE dm_id = ? AND user_id = ?')
      .get(scopeId, userId);
    return Boolean(row);
  }
  const row = db
    .prepare(
      `SELECT 1 FROM channels c
       JOIN realm_members rm ON rm.realm_id = c.realm_id
       WHERE c.id = ? AND rm.user_id = ?`
    )
    .get(scopeId, userId);
  return Boolean(row);
}

export function getScopeParticipantIds(scopeType: 'channel' | 'dm', scopeId: string): string[] {
  if (scopeType === 'dm') {
    return db
      .prepare('SELECT user_id FROM dm_participants WHERE dm_id = ?')
      .all(scopeId)
      .map((r) => String(r.user_id));
  }
  return db
    .prepare(
      `SELECT rm.user_id FROM channels c
       JOIN realm_members rm ON rm.realm_id = c.realm_id
       WHERE c.id = ?`
    )
    .all(scopeId)
    .map((r) => String(r.user_id));
}
