import type { ChatMessage, SoundPack, UserStatus } from './types';

export const USERNAME_REGEX = /^[a-z0-9_]{3,20}$/;
export const HANDLE_WITH_TAG_REGEX = /^([a-z0-9_]{3,20})(?:#(\d{4}))?$/;

export const AVATAR_PALETTE = [
  '#5865F2',
  '#57F287',
  '#FEE75C',
  '#EB459E',
  '#ED4245',
  '#3BA55C',
  '#FAA61A',
  '#9B59B6',
  '#1ABC9C',
] as const;

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

export function validateRegistrationInput(input: {
  username: string;
  displayName?: string;
  password: string;
}): { ok: true; username: string; displayName: string } | { ok: false; error: string } {
  const username = normalizeUsername(input.username);
  if (!USERNAME_REGEX.test(username)) {
    return {
      ok: false,
      error: 'Username must be 3-20 characters using lowercase letters, numbers, or underscores.',
    };
  }
  const displayName = (input.displayName ?? '').trim() || username;
  if (displayName.length < 1 || displayName.length > 32) {
    return { ok: false, error: 'Display name must be between 1 and 32 characters.' };
  }
  if (typeof input.password !== 'string' || input.password.length < 6 || input.password.length > 128) {
    return { ok: false, error: 'Password must be between 6 and 128 characters.' };
  }
  return { ok: true, username, displayName };
}

export function parseFriendHandle(raw: string): { username: string; tag: string | null } | null {
  const cleaned = raw.trim().toLowerCase().replace(/^@/, '');
  const match = HANDLE_WITH_TAG_REGEX.exec(cleaned);
  if (!match) return null;
  return {
    username: match[1],
    tag: match[2] ?? null,
  };
}

const TR_CHAR_MAP: Record<string, string> = {
  ç: 'c',
  Ç: 'c',
  ğ: 'g',
  Ğ: 'g',
  ı: 'i',
  I: 'i',
  İ: 'i',
  ö: 'o',
  Ö: 'o',
  ş: 's',
  Ş: 's',
  ü: 'u',
  Ü: 'u',
};

export function sanitizeChannelSlug(raw: string): string {
  return raw
    .trim()
    .replace(/[çÇğĞıIİöÖşŞüÜ]/g, (ch) => TR_CHAR_MAP[ch] ?? ch)
    .toLowerCase()
    .replace(/[^a-z0-9\s-_]/g, '')
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);
}

export function validateMessageContent(
  raw: string,
  hasAttachment = false
): { ok: true; content: string } | { ok: false; error: string } {
  const content = raw.trim();
  if (!content && !hasAttachment) {
    return { ok: false, error: 'Message cannot be empty.' };
  }
  if (content.length > 2000) {
    return { ok: false, error: 'Message cannot exceed 2000 characters.' };
  }
  return { ok: true, content };
}

export function isValidHexColor(raw: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(raw);
}

export function isValidUploadUrl(raw: string): boolean {
  if (typeof raw !== 'string' || !raw) return false;
  if (raw.startsWith('data:image/')) {
    return raw.length <= 150000;
  }
  if (/^\/api\/uploads\/[a-f0-9-]{36}\.(png|jpg|webp|gif)$/i.test(raw)) {
    return true;
  }
  return /^https?:\/\/[^\s]{4,2048}$/i.test(raw);
}

export function validateRealmName(raw: string): { ok: true; name: string } | { ok: false; error: string } {
  const name = raw.trim();
  if (name.length < 2 || name.length > 48) {
    return { ok: false, error: 'Realm name must be between 2 and 48 characters.' };
  }
  return { ok: true, name };
}

export function isValidStatus(value: string): value is UserStatus {
  return value === 'online' || value === 'idle' || value === 'dnd' || value === 'offline';
}

export function isValidSoundPack(value: string): value is SoundPack {
  return value === 'obsidian' || value === 'aether' || value === 'tactile' || value === 'silent';
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'R';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export function pickAvatarColor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return AVATAR_PALETTE[hash % AVATAR_PALETTE.length];
}

export function shouldGroupMessage(prev: ChatMessage | undefined, current: ChatMessage): boolean {
  if (!prev) return false;
  if (prev.isSystem || current.isSystem) return false;
  if (prev.authorId !== current.authorId) return false;
  if (current.replyToId) return false;
  const FIVE_MINUTES_MS = 5 * 60 * 1000;
  return current.createdAt - prev.createdAt < FIVE_MINUTES_MS;
}

export function formatMessageTimestamp(ts: number, now = Date.now()): string {
  const d = new Date(ts);
  const current = new Date(now);
  const timeStr = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const sameDay =
    d.getFullYear() === current.getFullYear() &&
    d.getMonth() === current.getMonth() &&
    d.getDate() === current.getDate();
  if (sameDay) {
    return `Today at ${timeStr}`;
  }
  const yesterday = new Date(current);
  yesterday.setDate(current.getDate() - 1);
  const isYesterday =
    d.getFullYear() === yesterday.getFullYear() &&
    d.getMonth() === yesterday.getMonth() &&
    d.getDate() === yesterday.getDate();
  if (isYesterday) {
    return `Yesterday at ${timeStr}`;
  }
  return `${d.toLocaleDateString()} ${timeStr}`;
}
