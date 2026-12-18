import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import {
  canAccessScope,
  createSession,
  createUserAccount,
  db,
  deleteSession,
  generateInviteCode,
  getDMThreadByIdForUser,
  getMessageReactionsMap,
  getRealmById,
  getScopeParticipantIds,
  getSessionUserId,
  getSingleMessageById,
  getUserById,
  listDiscoverableRealms,
  listDMThreadsForUser,
  listFriendsForUser,
  listMessagesForScope,
  listRealmsForUser,
  regenerateUserRecoveryKey,
  resetPasswordWithRecovery,
  rowToUserProfile,
  UPLOADS_DIR,
  verifyPassword,
} from './src/server/db';
import {
  attachWebSocketServer,
  broadcastPresence,
  broadcastToUsers,
  isUserOnline,
} from './src/server/ws';
import {
  AVATAR_PALETTE,
  isValidHexColor,
  isValidSoundPack,
  isValidStatus,
  isValidUploadUrl,
  normalizeUsername,
  parseFriendHandle,
  pickAvatarColor,
  sanitizeChannelSlug,
  validateMessageContent,
  validateRealmName,
  validateRegistrationInput,
} from './src/shared/validation';
import {
  handlePartnerHealth,
  handlePartnerUsernameLookup,
} from './src/server/partnerApi';

interface FirebaseTokenClaims {
  uid: string;
  email?: string;
  emailVerified?: boolean;
}

interface AuthedRequest extends Request {
  userId?: string;
  sessionToken?: string;
  firebaseClaims?: FirebaseTokenClaims;
}

const WHATSNEW_ADMIN_EMAIL = 'aryabayir61@gmail.com';
const WHATSNEW_VOICES = new Set(['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr']);
const WHATSNEW_LANGS = new Set(['tr-TR', 'en-US']);

function getGeminiAudioClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function getWavDurationSec(buf: Buffer): number {
  if (buf.length < 44 || buf.subarray(0, 4).toString('ascii') !== 'RIFF') {
    return 6;
  }
  const byteRate = buf.readUInt32LE(28);
  if (!byteRate) return 6;
  let offset = 12;
  while (offset + 8 <= buf.length) {
    const id = buf.subarray(offset, offset + 4).toString('ascii');
    const size = buf.readUInt32LE(offset + 4);
    if (id === 'data') {
      return Number((size / byteRate).toFixed(2));
    }
    offset += 8 + size + (size % 2);
  }
  return Number(((buf.length - 44) / byteRate).toFixed(2));
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!cookieHeader) return cookies;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx > -1) {
      const k = part.slice(0, idx).trim();
      const v = decodeURIComponent(part.slice(idx + 1).trim());
      cookies[k] = v;
    }
  }
  return cookies;
}

function isRequestHttps(req: Request): boolean {
  const forwarded = String(req.headers['x-forwarded-proto'] ?? '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  return req.secure || forwarded === 'https';
}

function setSessionCookie(req: Request, res: Response, token: string): void {
  const isHttps = isRequestHttps(req);
  const parts = [
    `realms_sid=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'Max-Age=2592000',
  ];
  if (isHttps) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(req: Request, res: Response): void {
  const isHttps = isRequestHttps(req);
  const parts = ['realms_sid=', 'Path=/', 'HttpOnly', 'Max-Age=0'];
  if (isHttps) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

let cachedFirebaseCerts: { certs: Record<string, string>; expiresAt: number } | null = null;
let cachedFirebaseProjectId: string | null = null;

function getFirebaseProjectId(): string | null {
  if (cachedFirebaseProjectId) return cachedFirebaseProjectId;
  try {
    const raw = fs.readFileSync(path.resolve(process.cwd(), 'firebase-applet-config.json'), 'utf8');
    const parsed = JSON.parse(raw) as { projectId?: string };
    if (parsed.projectId) {
      cachedFirebaseProjectId = parsed.projectId;
      return parsed.projectId;
    }
  } catch {
    // Ignore missing config
  }
  return null;
}

async function getGoogleSecureTokenCerts(): Promise<Record<string, string>> {
  if (cachedFirebaseCerts && cachedFirebaseCerts.expiresAt > Date.now()) {
    return cachedFirebaseCerts.certs;
  }
  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!resp.ok) throw new Error('Failed to fetch Firebase public certificates.');
  const certs = (await resp.json()) as Record<string, string>;
  const cc = resp.headers.get('cache-control') || '';
  const maxAgeMatch = /max-age=(\d+)/i.exec(cc);
  const ttlMs = maxAgeMatch ? Number(maxAgeMatch[1]) * 1000 : 3600_000;
  cachedFirebaseCerts = { certs, expiresAt: Date.now() + ttlMs };
  return certs;
}

async function verifyFirebaseIdTokenClaims(token: string): Promise<FirebaseTokenClaims | null> {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const projectId = getFirebaseProjectId();
  if (!projectId) return null;

  try {
    const header = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8')) as {
      alg?: string;
      kid?: string;
    };
    if (header.alg !== 'RS256' || !header.kid) return null;

    const certs = await getGoogleSecureTokenCerts();
    const pem = certs[header.kid];
    if (!pem) return null;

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${parts[0]}.${parts[1]}`);
    verifier.end();
    if (!verifier.verify(pem, Buffer.from(parts[2], 'base64url'))) return null;

    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) as {
      aud?: string;
      iss?: string;
      exp?: number;
      sub?: string;
      email?: string;
      email_verified?: boolean;
    };
    const nowSec = Math.floor(Date.now() / 1000);
    if (payload.aud !== projectId) return null;
    if (payload.iss !== `https://securetoken.google.com/${projectId}`) return null;
    if (typeof payload.exp !== 'number' || payload.exp <= nowSec) return null;
    if (typeof payload.sub !== 'string' || !payload.sub) return null;
    return {
      uid: payload.sub,
      email: typeof payload.email === 'string' ? payload.email : undefined,
      emailVerified: Boolean(payload.email_verified),
    };
  } catch {
    return null;
  }
}

async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
  const authHeader = req.headers.authorization;
  let token = '';
  let fromCookie = false;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
  }
  if (!token) {
    const cookies = parseCookies(req.headers.cookie);
    token = cookies.realms_sid || '';
    fromCookie = Boolean(token);
  }
  if (!token) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  // CSRF defense for cookie-authenticated state-changing requests
  if (fromCookie && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    const origin = req.headers.origin;
    const expectedHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
    const hasCustomHeader = req.headers['x-requested-with'] === 'Realms';
    if (origin && expectedHost) {
      try {
        const originHost = new URL(origin).host;
        if (originHost !== expectedHost && !hasCustomHeader) {
          res.status(403).json({ error: 'Cross-origin request rejected.' });
          return;
        }
      } catch {
        res.status(403).json({ error: 'Invalid request origin.' });
        return;
      }
    } else if (!hasCustomHeader) {
      res.status(403).json({ error: 'Missing request confirmation header.' });
      return;
    }
  }

  let userId = getSessionUserId(token);
  let firebaseClaims: FirebaseTokenClaims | undefined;
  if (!userId && !fromCookie && token.includes('.')) {
    const verified = await verifyFirebaseIdTokenClaims(token);
    if (verified) {
      userId = verified.uid;
      firebaseClaims = verified;
    }
  }
  if (!userId) {
    res.status(401).json({ error: 'Session expired or invalid.' });
    return;
  }
  req.userId = userId;
  req.sessionToken = token;
  if (firebaseClaims) {
    req.firebaseClaims = firebaseClaims;
  }
  next();
}

const IMAGE_MIME_MAP = {
  'image/png': { ext: 'png', check: (b: Buffer) => b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 },
  'image/jpeg': { ext: 'jpg', check: (b: Buffer) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  'image/jpg': { ext: 'jpg', check: (b: Buffer) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  'image/webp': { ext: 'webp', check: (b: Buffer) => b.length > 12 && b.subarray(0, 4).toString('ascii') === 'RIFF' && b.subarray(8, 12).toString('ascii') === 'WEBP' },
  'image/gif': { ext: 'gif', check: (b: Buffer) => b.length > 6 && (b.subarray(0, 6).toString('ascii') === 'GIF87a' || b.subarray(0, 6).toString('ascii') === 'GIF89a') },
} as const;

const EXT_CONTENT_TYPE: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
};

const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '6mb' }));

  // Prevent browser/proxy caching of dynamic API responses (including /api/auth/me)
  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');
    next();
  });

  // Realms Partner API v1 (PeopleThinks username existence lookup)
  app.all('/api/v1/health', (req, res) => {
    void handlePartnerHealth(req, res);
  });
  app.all('/api/v1/users/lookup', (req, res) => {
    void handlePartnerUsernameLookup(req, res);
  });
  app.all('/api/v1/usernames/:username', (req, res) => {
    void handlePartnerUsernameLookup(req, res, String(req.params.username ?? ''));
  });

  // Gemini TTS endpoint for What's New voiceover generation (verified admin only)
  app.post('/api/whatsnew/tts', requireAuth, async (req: AuthedRequest, res) => {
    const email = req.firebaseClaims?.email?.toLowerCase();
    if (!req.firebaseClaims?.emailVerified || email !== WHATSNEW_ADMIN_EMAIL) {
      res.status(403).json({ error: 'Only the Realms maintainer can synthesize release voiceovers.' });
      return;
    }

    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    if (text.length < 2 || text.length > 500) {
      res.status(400).json({ error: 'Text must be between 2 and 500 characters.' });
      return;
    }

    const rawVoice = typeof req.body?.voice === 'string' ? req.body.voice.trim() : 'Kore';
    const voice = WHATSNEW_VOICES.has(rawVoice) ? rawVoice : 'Kore';
    const rawLang = typeof req.body?.language === 'string' ? req.body.language.trim() : 'tr-TR';
    const language = WHATSNEW_LANGS.has(rawLang) ? rawLang : 'tr-TR';

    const audioAi = getGeminiAudioClient();
    if (!audioAi) {
      res.status(503).json({ error: 'Gemini TTS service is not configured on the server.' });
      return;
    }

    try {
      const interaction = await audioAi.interactions.create({
        model: 'gemini-3.8-flash-lite-tts',
        input: text,
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [{ language, voice }],
        },
      });
      const interactionAny = interaction as unknown as {
        output_audio?: { data?: string; mime_type?: string };
        outputs?: { type?: string; data?: string; mime_type?: string }[];
        steps?: { content?: { type?: string; data?: string; mime_type?: string }[] }[];
      };
      const audioOutput =
        interactionAny.output_audio ??
        interactionAny.outputs?.find((out) => out.type === 'audio') ??
        interactionAny.steps?.[0]?.content?.find((c) => c.type === 'audio');
      if (!audioOutput?.data) {
        res.status(502).json({ error: 'Gemini TTS returned no audio data.' });
        return;
      }

      const audioBase64 = audioOutput.data.replace(/\s+/g, '');
      const mimeType = audioOutput.mime_type || 'audio/wav';
      if (audioBase64.length > 900_000) {
        res.status(413).json({ error: 'Synthesized clip exceeds storage limit. Shorten the script.' });
        return;
      }

      const wavBuf = Buffer.from(audioBase64, 'base64');
      const durationSec = getWavDurationSec(wavBuf);

      res.json({
        audioBase64,
        mimeType,
        durationSec,
      });
    } catch (err) {
      console.error('Gemini TTS generation error:', err);
      res.status(502).json({ error: 'Failed to synthesize voiceover audio.' });
    }
  });

  // Safe image uploads endpoint (avatars, banners, server icons/banners, chat photos)
  app.post('/api/uploads', requireAuth, (req: AuthedRequest, res) => {
    const rawDataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';
    const match = /^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,([A-Za-z0-9+/=]+)$/.exec(rawDataUrl);
    if (!match) {
      res.status(400).json({ error: 'Only PNG, JPEG, WEBP, or GIF images are allowed.' });
      return;
    }

    const mime = match[1].toLowerCase() as keyof typeof IMAGE_MIME_MAP;
    const spec = IMAGE_MIME_MAP[mime];
    const buffer = Buffer.from(match[2], 'base64');

    if (buffer.length === 0 || buffer.length > MAX_IMAGE_BYTES) {
      res.status(400).json({ error: 'Image must be between 1 byte and 4 MB.' });
      return;
    }

    if (!spec.check(buffer)) {
      res.status(400).json({ error: 'File contents do not match the declared image format.' });
      return;
    }

    const filename = `${crypto.randomUUID()}.${spec.ext}`;
    const targetPath = path.resolve(UPLOADS_DIR, filename);
    if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid upload path.' });
      return;
    }

    fs.writeFileSync(targetPath, buffer);
    res.status(201).json({ url: `/api/uploads/${filename}` });
  });

  app.get('/api/uploads/:filename', (req, res) => {
    const filename = String(req.params.filename ?? '');
    if (!/^[a-f0-9-]{36}\.(png|jpg|webp|gif)$/i.test(filename)) {
      res.status(404).end();
      return;
    }
    const targetPath = path.resolve(UPLOADS_DIR, filename);
    if (!targetPath.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(targetPath)) {
      res.status(404).end();
      return;
    }
    const ext = filename.split('.').pop()?.toLowerCase() ?? 'png';
    res.setHeader('Content-Type', EXT_CONTENT_TYPE[ext] ?? 'application/octet-stream');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.sendFile(targetPath);
  });

  // Auth routes
  app.post('/api/auth/register', (req, res) => {
    const parsed = validateRegistrationInput({
      username: String(req.body?.username ?? ''),
      displayName: req.body?.displayName ? String(req.body.displayName) : undefined,
      password: String(req.body?.password ?? ''),
    });
    if (!parsed.ok) {
      res.status(400).json({ error: parsed.error });
      return;
    }

    const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(parsed.username);
    if (existing) {
      res.status(409).json({ error: 'That username is already taken.' });
      return;
    }

    const { userId, recoveryKey } = createUserAccount({
      username: parsed.username,
      displayName: parsed.displayName,
      password: String(req.body.password),
    });

    const token = createSession(userId);
    setSessionCookie(req, res, token);
    const user = getUserById(userId, isUserOnline);
    res.status(201).json({ user, token, recoveryKey });
  });

  app.post('/api/auth/login', (req, res) => {
    const username = normalizeUsername(String(req.body?.username ?? ''));
    const password = String(req.body?.password ?? '');
    if (!username || !password) {
      res.status(400).json({ error: 'Username and password are required.' });
      return;
    }

    const row = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
    if (!row || !verifyPassword(password, String(row.password_hash))) {
      res.status(401).json({ error: 'Invalid username or password.' });
      return;
    }

    const userId = String(row.id);
    const token = createSession(userId);
    setSessionCookie(req, res, token);
    const user = getUserById(userId, isUserOnline);
    res.json({ user, token });
  });

  app.post('/api/auth/reset-password', (req, res) => {
    const username = normalizeUsername(String(req.body?.username ?? ''));
    const recoveryKey = String(req.body?.recoveryKey ?? '');
    const newPassword = String(req.body?.newPassword ?? '');
    if (!username || !recoveryKey || newPassword.length < 6 || newPassword.length > 128) {
      res.status(400).json({ error: 'Valid username, recovery key, and 6+ character password are required.' });
      return;
    }

    const result = resetPasswordWithRecovery({ username, recoveryKey, newPassword });
    if (!result.ok) {
      res.status(401).json({ error: result.error });
      return;
    }

    const token = createSession(result.userId);
    setSessionCookie(req, res, token);
    const user = getUserById(result.userId, isUserOnline);
    res.json({ user, token, nextRecoveryKey: result.nextRecoveryKey });
  });

  app.post('/api/auth/recovery-key', requireAuth, (req: AuthedRequest, res) => {
    const recoveryKey = regenerateUserRecoveryKey(req.userId!);
    res.json({ recoveryKey });
  });

  app.post('/api/auth/logout', requireAuth, (req: AuthedRequest, res) => {
    if (req.sessionToken) {
      deleteSession(req.sessionToken);
    }
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  app.get('/api/auth/me', (req, res) => {
    const authHeader = req.headers.authorization;
    let token = '';
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.slice(7).trim();
    }
    if (!token) {
      const cookies = parseCookies(req.headers.cookie);
      token = cookies.realms_sid || '';
    }
    if (!token) {
      res.json({ user: null, token: null });
      return;
    }
    const userId = getSessionUserId(token);
    if (!userId) {
      res.json({ user: null, token: null });
      return;
    }
    const user = getUserById(userId, isUserOnline);
    res.json({ user, token });
  });

  // Update user profile, avatar, banner, status, mute/deafen, sound pack
  app.patch('/api/users/me', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.userId!;
    const current = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    if (!current) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    const displayName =
      typeof req.body?.displayName === 'string' && req.body.displayName.trim().length > 0
        ? req.body.displayName.trim().slice(0, 32)
        : String(current.display_name);
    const bio =
      typeof req.body?.bio === 'string' ? req.body.bio.trim().slice(0, 160) : String(current.bio ?? '');
    const status =
      typeof req.body?.status === 'string' && isValidStatus(req.body.status)
        ? req.body.status
        : String(current.status);
    const muted = typeof req.body?.muted === 'boolean' ? (req.body.muted ? 1 : 0) : Number(current.muted);
    const deafened =
      typeof req.body?.deafened === 'boolean' ? (req.body.deafened ? 1 : 0) : Number(current.deafened);
    const soundPack =
      typeof req.body?.soundPack === 'string' && isValidSoundPack(req.body.soundPack)
        ? req.body.soundPack
        : String(current.sound_pack);
    const avatarColor =
      typeof req.body?.avatarColor === 'string' &&
      (AVATAR_PALETTE as readonly string[]).includes(req.body.avatarColor)
        ? req.body.avatarColor
        : String(current.avatar_color);

    let avatarUrl: string | null = current.avatar_url ? String(current.avatar_url) : null;
    if (req.body?.avatarUrl === null) {
      avatarUrl = null;
    } else if (typeof req.body?.avatarUrl === 'string' && isValidUploadUrl(req.body.avatarUrl)) {
      avatarUrl = req.body.avatarUrl;
    }

    let bannerUrl: string | null = current.banner_url ? String(current.banner_url) : null;
    if (req.body?.bannerUrl === null) {
      bannerUrl = null;
    } else if (typeof req.body?.bannerUrl === 'string' && isValidUploadUrl(req.body.bannerUrl)) {
      bannerUrl = req.body.bannerUrl;
    }

    let bannerColor: string | null = current.banner_color ? String(current.banner_color) : null;
    if (req.body?.bannerColor === null) {
      bannerColor = null;
    } else if (typeof req.body?.bannerColor === 'string' && isValidHexColor(req.body.bannerColor)) {
      bannerColor = req.body.bannerColor;
    }

    db.prepare(
      `UPDATE users SET display_name = ?, bio = ?, status = ?, muted = ?, deafened = ?, sound_pack = ?, avatar_color = ?, avatar_url = ?, banner_url = ?, banner_color = ? WHERE id = ?`
    ).run(
      displayName,
      bio,
      status,
      muted,
      deafened,
      soundPack,
      avatarColor,
      avatarUrl,
      bannerUrl,
      bannerColor,
      userId
    );

    const updated = getUserById(userId, isUserOnline);
    broadcastPresence(userId);
    res.json({ user: updated });
  });

  // Friends endpoints
  app.get('/api/friends', requireAuth, (req: AuthedRequest, res) => {
    const friends = listFriendsForUser(req.userId!, isUserOnline);
    res.json({ friends });
  });

  app.post('/api/friends/request', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.userId!;
    const parsed = parseFriendHandle(String(req.body?.handle ?? ''));
    const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 120) : '';
    if (!parsed) {
      res.status(400).json({ error: 'Enter a valid username or username#0000.' });
      return;
    }

    const targetRow = parsed.tag
      ? db.prepare('SELECT * FROM users WHERE username = ? AND tag = ?').get(parsed.username, parsed.tag)
      : db.prepare('SELECT * FROM users WHERE username = ?').get(parsed.username);

    if (!targetRow) {
      res.status(404).json({ error: 'No user found with that Realms handle.' });
      return;
    }

    const targetId = String(targetRow.id);
    if (targetId === userId) {
      res.status(400).json({ error: 'You cannot add yourself as a friend.' });
      return;
    }

    const [userA, userB] = userId < targetId ? [userId, targetId] : [targetId, userId];
    const existing = db
      .prepare('SELECT * FROM friendships WHERE user_a = ? AND user_b = ?')
      .get(userA, userB);

    if (existing) {
      const existingStatus = String(existing.status);
      if (existingStatus === 'accepted') {
        res.status(409).json({ error: 'You are already friends with this user.' });
        return;
      }
      if (existingStatus === 'blocked') {
        res.status(403).json({ error: 'Cannot send a request to this user.' });
        return;
      }
      if (String(existing.requester_id) !== userId) {
        db.prepare("UPDATE friendships SET status = 'accepted' WHERE id = ?").run(String(existing.id));
        broadcastToUsers([userId, targetId], { type: 'friend:sync' });
        res.json({ ok: true, autoAccepted: true });
        return;
      }
      res.status(409).json({ error: 'Friend request already sent.' });
      return;
    }

    const id = crypto.randomUUID();
    db.prepare(
      `INSERT INTO friendships (id, user_a, user_b, requester_id, status, note, created_at) VALUES (?, ?, ?, ?, 'pending', ?, ?)`
    ).run(id, userA, userB, userId, note, Date.now());

    broadcastToUsers([userId, targetId], { type: 'friend:sync' });
    res.status(201).json({ ok: true });
  });

  app.post('/api/friends/:id/accept', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.userId!;
    const rel = db.prepare('SELECT * FROM friendships WHERE id = ?').get(String(req.params.id));
    if (!rel || (String(rel.user_a) !== userId && String(rel.user_b) !== userId)) {
      res.status(404).json({ error: 'Friend request not found.' });
      return;
    }
    if (String(rel.requester_id) === userId) {
      res.status(400).json({ error: 'Cannot accept your own outgoing request.' });
      return;
    }
    db.prepare("UPDATE friendships SET status = 'accepted' WHERE id = ?").run(String(rel.id));
    broadcastToUsers([String(rel.user_a), String(rel.user_b)], { type: 'friend:sync' });
    res.json({ ok: true });
  });

  app.post('/api/friends/block', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.userId!;
    const targetId = String(req.body?.targetUserId ?? '');
    if (!targetId || targetId === userId) {
      res.status(400).json({ error: 'Invalid target user.' });
      return;
    }
    const [userA, userB] = userId < targetId ? [userId, targetId] : [targetId, userId];
    const existing = db
      .prepare('SELECT * FROM friendships WHERE user_a = ? AND user_b = ?')
      .get(userA, userB);
    if (existing) {
      db.prepare("UPDATE friendships SET status = 'blocked', requester_id = ? WHERE id = ?").run(
        userId,
        String(existing.id)
      );
    } else {
      db.prepare(
        `INSERT INTO friendships (id, user_a, user_b, requester_id, status, note, created_at) VALUES (?, ?, ?, ?, 'blocked', '', ?)`
      ).run(crypto.randomUUID(), userA, userB, userId, Date.now());
    }
    broadcastToUsers([userId, targetId], { type: 'friend:sync' });
    res.json({ ok: true });
  });

  app.delete('/api/friends/:id', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.userId!;
    const rel = db.prepare('SELECT * FROM friendships WHERE id = ?').get(String(req.params.id));
    if (!rel || (String(rel.user_a) !== userId && String(rel.user_b) !== userId)) {
      res.status(404).json({ error: 'Relation not found.' });
      return;
    }
    db.prepare('DELETE FROM friendships WHERE id = ?').run(String(rel.id));
    broadcastToUsers([String(rel.user_a), String(rel.user_b)], { type: 'friend:sync' });
    res.json({ ok: true });
  });

  // DM & Group DM endpoints
  app.get('/api/dms', requireAuth, (req: AuthedRequest, res) => {
    const dms = listDMThreadsForUser(req.userId!, isUserOnline);
    res.json({ dms });
  });

  app.post('/api/dms', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.userId!;
    const rawIds = Array.isArray(req.body?.participantIds)
      ? req.body.participantIds.map(String).filter(Boolean)
      : [];
    const uniqueOthers = Array.from(new Set<string>(rawIds)).filter((id) => id !== userId);
    if (uniqueOthers.length === 0) {
      res.status(400).json({ error: 'Select at least one user.' });
      return;
    }

    for (const pid of uniqueOthers) {
      const exists = db.prepare('SELECT id FROM users WHERE id = ?').get(pid);
      if (!exists) {
        res.status(404).json({ error: 'Selected user does not exist.' });
        return;
      }
    }

    if (uniqueOthers.length === 1 && !req.body?.forceGroup) {
      const otherId = uniqueOthers[0];
      const existing = db
        .prepare(
          `SELECT dt.id FROM dm_threads dt
           JOIN dm_participants dp1 ON dp1.dm_id = dt.id AND dp1.user_id = ?
           JOIN dm_participants dp2 ON dp2.dm_id = dt.id AND dp2.user_id = ?
           WHERE dt.is_group = 0`
        )
        .get(userId, otherId);
      if (existing) {
        const dm = getDMThreadByIdForUser(String(existing.id), userId, isUserOnline);
        res.json({ dm });
        return;
      }
    }

    const isGroup = uniqueOthers.length > 1 || Boolean(req.body?.forceGroup);
    const groupName = isGroup
      ? typeof req.body?.name === 'string' && req.body.name.trim().length > 0
        ? req.body.name.trim().slice(0, 48)
        : null
      : null;

    const dmId = crypto.randomUUID();
    const now = Date.now();
    db.prepare(
      `INSERT INTO dm_threads (id, is_group, name, owner_id, created_at, last_message_at) VALUES (?, ?, ?, ?, ?, ?)`
    ).run(dmId, isGroup ? 1 : 0, groupName, isGroup ? userId : null, now, now);

    const allParticipants = [userId, ...uniqueOthers];
    const insertPart = db.prepare(
      `INSERT INTO dm_participants (dm_id, user_id, last_read_at, joined_at) VALUES (?, ?, ?, ?)`
    );
    for (const pid of allParticipants) {
      insertPart.run(dmId, pid, now, now);
    }

    broadcastToUsers(allParticipants, { type: 'dm:sync', dmId });
    const dm = getDMThreadByIdForUser(dmId, userId, isUserOnline);
    res.status(201).json({ dm });
  });

  app.patch('/api/dms/:dmId', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.userId!;
    const dmId = String(req.params.dmId);
    if (!canAccessScope(userId, 'dm', dmId)) {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }
    const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 48) : '';
    db.prepare('UPDATE dm_threads SET name = ? WHERE id = ? AND is_group = 1').run(name || null, dmId);
    const participants = getScopeParticipantIds('dm', dmId);
    broadcastToUsers(participants, { type: 'dm:sync', dmId });
    res.json({ ok: true });
  });

  app.post('/api/dms/:dmId/read', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.userId!;
    const dmId = String(req.params.dmId);
    db.prepare('UPDATE dm_participants SET last_read_at = ? WHERE dm_id = ? AND user_id = ?').run(
      Date.now(),
      dmId,
      userId
    );
    res.json({ ok: true });
  });

  // Realms (Servers) endpoints
  app.get('/api/realms', requireAuth, (req: AuthedRequest, res) => {
    const realms = listRealmsForUser(req.userId!, isUserOnline);
    res.json({ realms });
  });

  app.get('/api/realms/discover', requireAuth, (_req, res) => {
    const realms = listDiscoverableRealms(isUserOnline);
    res.json({ realms });
  });

  app.post('/api/realms', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.userId!;
    const parsed = validateRealmName(String(req.body?.name ?? ''));
    if (!parsed.ok) {
      res.status(400).json({ error: parsed.error });
      return;
    }

    const realmId = crypto.randomUUID();
    const now = Date.now();
    const iconColor =
      typeof req.body?.iconColor === 'string' &&
      (AVATAR_PALETTE as readonly string[]).includes(req.body.iconColor)
        ? req.body.iconColor
        : pickAvatarColor(parsed.name);
    const iconUrl =
      typeof req.body?.iconUrl === 'string' && isValidUploadUrl(req.body.iconUrl)
        ? req.body.iconUrl
        : null;
    const bannerUrl =
      typeof req.body?.bannerUrl === 'string' && isValidUploadUrl(req.body.bannerUrl)
        ? req.body.bannerUrl
        : null;
    const inviteCode = generateInviteCode();

    db.prepare(
      `INSERT INTO realms (id, name, icon_color, icon_url, banner_url, invite_code, owner_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(realmId, parsed.name, iconColor, iconUrl, bannerUrl, inviteCode, userId, now);

    db.prepare(`INSERT INTO realm_members (realm_id, user_id, role, joined_at) VALUES (?, ?, 'owner', ?)`).run(
      realmId,
      userId,
      now
    );

    const generalId = crypto.randomUUID();
    db.prepare(
      `INSERT INTO channels (id, realm_id, name, topic, type, category, position) VALUES (?, ?, 'general', '', 'text', 'Text Channels', 0)`
    ).run(generalId, realmId);

    const rawTopic = typeof req.body?.topicChannel === 'string' ? sanitizeChannelSlug(req.body.topicChannel) : '';
    let pos = 1;
    if (rawTopic && rawTopic !== 'general') {
      db.prepare(
        `INSERT INTO channels (id, realm_id, name, topic, type, category, position) VALUES (?, ?, ?, '', 'text', 'Text Channels', ?)`
      ).run(crypto.randomUUID(), realmId, rawTopic, pos++);
    }

    const template = String(req.body?.template ?? 'custom');
    const templateRooms: Record<string, string[]> = {
      gaming: ['game-night', 'clips'],
      friends: ['chitchat', 'photos'],
      study: ['study-room', 'resources'],
    };
    for (const chName of templateRooms[template] ?? []) {
      if (chName !== rawTopic) {
        db.prepare(
          `INSERT INTO channels (id, realm_id, name, topic, type, category, position) VALUES (?, ?, ?, '', 'text', 'Rooms', ?)`
        ).run(crypto.randomUUID(), realmId, chName, pos++);
      }
    }

    const sysMessage =
      'Sunucular için sesli aramayı ve sesli odaları şu an geliştiriyoruz. İyi eğlenceler!';
    db.prepare(
      `INSERT INTO messages (id, scope_type, scope_id, author_id, content, attachment_url, is_system, reply_to_id, pinned, edited_at, created_at)
       VALUES (?, 'channel', ?, ?, ?, NULL, 1, NULL, 0, NULL, ?)`
    ).run(crypto.randomUUID(), generalId, userId, sysMessage, now);

    const realm = getRealmById(realmId, isUserOnline);
    res.status(201).json({ realm });
  });

  app.post('/api/realms/join', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.userId!;
    const code = String(req.body?.inviteCode ?? '')
      .trim()
      .toUpperCase();
    if (!code) {
      res.status(400).json({ error: 'Invite code is required.' });
      return;
    }

    const realmRow = db.prepare('SELECT id FROM realms WHERE invite_code = ?').get(code);
    if (!realmRow) {
      res.status(404).json({ error: 'Invalid or expired invite code.' });
      return;
    }
    const realmId = String(realmRow.id);
    const existing = db
      .prepare('SELECT 1 FROM realm_members WHERE realm_id = ? AND user_id = ?')
      .get(realmId, userId);

    if (!existing) {
      db.prepare(`INSERT INTO realm_members (realm_id, user_id, role, joined_at) VALUES (?, ?, 'member', ?)`).run(
        realmId,
        userId,
        Date.now()
      );
      const memberIds = db
        .prepare('SELECT user_id FROM realm_members WHERE realm_id = ?')
        .all(realmId)
        .map((r) => String(r.user_id));
      broadcastToUsers(memberIds, { type: 'realm:sync', realmId });
    }

    const realm = getRealmById(realmId, isUserOnline);
    res.json({ realm });
  });

  app.patch('/api/realms/:realmId', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.userId!;
    const realmId = String(req.params.realmId);
    const existing = db.prepare('SELECT * FROM realms WHERE id = ?').get(realmId);
    if (!existing) {
      res.status(404).json({ error: 'Realm not found.' });
      return;
    }
    if (String(existing.owner_id) !== userId) {
      res.status(403).json({ error: 'Only the server owner can update settings.' });
      return;
    }
    const nameRes = validateRealmName(String(req.body?.name ?? existing.name));
    if (!nameRes.ok) {
      res.status(400).json({ error: nameRes.error });
      return;
    }
    const iconColor =
      typeof req.body?.iconColor === 'string' &&
      (AVATAR_PALETTE as readonly string[]).includes(req.body.iconColor)
        ? req.body.iconColor
        : String(existing.icon_color);

    let iconUrl: string | null = existing.icon_url ? String(existing.icon_url) : null;
    if (req.body?.iconUrl === null) {
      iconUrl = null;
    } else if (typeof req.body?.iconUrl === 'string' && isValidUploadUrl(req.body.iconUrl)) {
      iconUrl = req.body.iconUrl;
    }

    let bannerUrl: string | null = existing.banner_url ? String(existing.banner_url) : null;
    if (req.body?.bannerUrl === null) {
      bannerUrl = null;
    } else if (typeof req.body?.bannerUrl === 'string' && isValidUploadUrl(req.body.bannerUrl)) {
      bannerUrl = req.body.bannerUrl;
    }

    db.prepare('UPDATE realms SET name = ?, icon_color = ?, icon_url = ?, banner_url = ? WHERE id = ?').run(
      nameRes.name,
      iconColor,
      iconUrl,
      bannerUrl,
      realmId
    );
    const memberIds = db
      .prepare('SELECT user_id FROM realm_members WHERE realm_id = ?')
      .all(realmId)
      .map((r) => String(r.user_id));
    broadcastToUsers(memberIds, { type: 'realm:sync', realmId });
    const realm = getRealmById(realmId, isUserOnline);
    res.json({ realm });
  });

  app.post('/api/realms/:realmId/channels', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.userId!;
    const realmId = String(req.params.realmId);
    const member = db
      .prepare('SELECT role FROM realm_members WHERE realm_id = ? AND user_id = ?')
      .get(realmId, userId);
    if (!member) {
      res.status(403).json({ error: 'You are not a member of this Realm.' });
      return;
    }

    const name = sanitizeChannelSlug(String(req.body?.name ?? ''));
    if (!name) {
      res.status(400).json({ error: 'Channel name is required.' });
      return;
    }
    const topic = typeof req.body?.topic === 'string' ? req.body.topic.trim().slice(0, 140) : '';
    const category =
      typeof req.body?.category === 'string' && req.body.category.trim()
        ? req.body.category.trim().slice(0, 32)
        : 'Text Channels';

    const maxPosRow = db.prepare('SELECT MAX(position) AS maxp FROM channels WHERE realm_id = ?').get(realmId);
    const position = Number(maxPosRow?.maxp ?? -1) + 1;
    const channelId = crypto.randomUUID();

    db.prepare(
      `INSERT INTO channels (id, realm_id, name, topic, type, category, position) VALUES (?, ?, ?, ?, 'text', ?, ?)`
    ).run(channelId, realmId, name, topic, category, position);

    const memberIds = db
      .prepare('SELECT user_id FROM realm_members WHERE realm_id = ?')
      .all(realmId)
      .map((r) => String(r.user_id));
    broadcastToUsers(memberIds, { type: 'realm:sync', realmId });

    const realm = getRealmById(realmId, isUserOnline);
    res.status(201).json({ realm, channelId });
  });

  app.post('/api/realms/:realmId/leave', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.userId!;
    const realmId = String(req.params.realmId);
    const realm = db.prepare('SELECT owner_id FROM realms WHERE id = ?').get(realmId);
    if (!realm) {
      res.status(404).json({ error: 'Realm not found.' });
      return;
    }
    if (String(realm.owner_id) === userId) {
      db.prepare('DELETE FROM realms WHERE id = ?').run(realmId);
    } else {
      db.prepare('DELETE FROM realm_members WHERE realm_id = ? AND user_id = ?').run(realmId, userId);
    }
    const memberIds = db
      .prepare('SELECT user_id FROM realm_members WHERE realm_id = ?')
      .all(realmId)
      .map((r) => String(r.user_id));
    broadcastToUsers([...memberIds, userId], { type: 'realm:sync', realmId });
    res.json({ ok: true });
  });

  // Messages endpoints
  app.get('/api/messages', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.userId!;
    const scopeType = req.query.scopeType === 'dm' ? 'dm' : 'channel';
    const scopeId = String(req.query.scopeId ?? '');
    if (!scopeId || !canAccessScope(userId, scopeType, scopeId)) {
      res.status(403).json({ error: 'Access denied to this conversation.' });
      return;
    }
    const messages = listMessagesForScope(scopeType, scopeId, isUserOnline, 120);
    if (scopeType === 'dm') {
      db.prepare('UPDATE dm_participants SET last_read_at = ? WHERE dm_id = ? AND user_id = ?').run(
        Date.now(),
        scopeId,
        userId
      );
    }
    res.json({ messages });
  });

  app.post('/api/messages', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.userId!;
    const scopeType = req.body?.scopeType === 'dm' ? 'dm' : 'channel';
    const scopeId = String(req.body?.scopeId ?? '');
    if (!scopeId || !canAccessScope(userId, scopeType, scopeId)) {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }

    const attachmentUrl =
      typeof req.body?.attachmentUrl === 'string' && isValidUploadUrl(req.body.attachmentUrl)
        ? req.body.attachmentUrl
        : null;

    const valid = validateMessageContent(String(req.body?.content ?? ''), Boolean(attachmentUrl));
    if (!valid.ok) {
      res.status(400).json({ error: valid.error });
      return;
    }

    let replyToId: string | null = null;
    if (typeof req.body?.replyToId === 'string' && req.body.replyToId) {
      const target = db
        .prepare('SELECT id FROM messages WHERE id = ? AND scope_type = ? AND scope_id = ?')
        .get(req.body.replyToId, scopeType, scopeId);
      if (target) {
        replyToId = String(target.id);
      }
    }

    const messageId = crypto.randomUUID();
    const now = Date.now();
    db.prepare(
      `INSERT INTO messages (id, scope_type, scope_id, author_id, content, attachment_url, is_system, reply_to_id, pinned, edited_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, ?, 0, NULL, ?)`
    ).run(messageId, scopeType, scopeId, userId, valid.content, attachmentUrl, replyToId, now);

    if (scopeType === 'dm') {
      db.prepare('UPDATE dm_threads SET last_message_at = ? WHERE id = ?').run(now, scopeId);
      db.prepare('UPDATE dm_participants SET last_read_at = ? WHERE dm_id = ? AND user_id = ?').run(
        now,
        scopeId,
        userId
      );
    }

    const message = getSingleMessageById(messageId, isUserOnline)!;
    const targets = getScopeParticipantIds(scopeType, scopeId);
    broadcastToUsers(targets, { type: 'message:create', message });
    if (scopeType === 'dm') {
      broadcastToUsers(targets, { type: 'dm:sync', dmId: scopeId });
    }
    res.status(201).json({ message });
  });

  app.patch('/api/messages/:messageId', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.userId!;
    const messageId = String(req.params.messageId);
    const existing = db.prepare('SELECT * FROM messages WHERE id = ?').get(messageId);
    if (!existing) {
      res.status(404).json({ error: 'Message not found.' });
      return;
    }
    const scopeType = String(existing.scope_type) as 'channel' | 'dm';
    const scopeId = String(existing.scope_id);

    if (typeof req.body?.pinned === 'boolean') {
      if (!canAccessScope(userId, scopeType, scopeId)) {
        res.status(403).json({ error: 'Access denied.' });
        return;
      }
      db.prepare('UPDATE messages SET pinned = ? WHERE id = ?').run(req.body.pinned ? 1 : 0, messageId);
    } else {
      if (String(existing.author_id) !== userId || Boolean(existing.is_system)) {
        res.status(403).json({ error: 'You can only edit your own messages.' });
        return;
      }
      const valid = validateMessageContent(
        String(req.body?.content ?? ''),
        Boolean(existing.attachment_url)
      );
      if (!valid.ok) {
        res.status(400).json({ error: valid.error });
        return;
      }
      db.prepare('UPDATE messages SET content = ?, edited_at = ? WHERE id = ?').run(
        valid.content,
        Date.now(),
        messageId
      );
    }

    const message = getSingleMessageById(messageId, isUserOnline)!;
    const targets = getScopeParticipantIds(scopeType, scopeId);
    broadcastToUsers(targets, { type: 'message:update', message });
    res.json({ message });
  });

  app.delete('/api/messages/:messageId', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.userId!;
    const messageId = String(req.params.messageId);
    const existing = db.prepare('SELECT * FROM messages WHERE id = ?').get(messageId);
    if (!existing) {
      res.status(404).json({ error: 'Message not found.' });
      return;
    }
    if (String(existing.author_id) !== userId || Boolean(existing.is_system)) {
      res.status(403).json({ error: 'You can only delete your own messages.' });
      return;
    }
    const scopeType = String(existing.scope_type) as 'channel' | 'dm';
    const scopeId = String(existing.scope_id);
    db.prepare('DELETE FROM messages WHERE id = ?').run(messageId);
    const targets = getScopeParticipantIds(scopeType, scopeId);
    broadcastToUsers(targets, { type: 'message:delete', scopeType, scopeId, messageId });
    res.json({ ok: true });
  });

  app.post('/api/messages/:messageId/reactions', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.userId!;
    const messageId = String(req.params.messageId);
    const emoji = String(req.body?.emoji ?? '').trim().slice(0, 12);
    if (!emoji) {
      res.status(400).json({ error: 'Emoji is required.' });
      return;
    }
    const existing = db.prepare('SELECT * FROM messages WHERE id = ?').get(messageId);
    if (!existing) {
      res.status(404).json({ error: 'Message not found.' });
      return;
    }
    const scopeType = String(existing.scope_type) as 'channel' | 'dm';
    const scopeId = String(existing.scope_id);
    if (!canAccessScope(userId, scopeType, scopeId)) {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }

    const hasReaction = db
      .prepare('SELECT 1 FROM message_reactions WHERE message_id = ? AND user_id = ? AND emoji = ?')
      .get(messageId, userId, emoji);

    if (hasReaction) {
      db.prepare('DELETE FROM message_reactions WHERE message_id = ? AND user_id = ? AND emoji = ?').run(
        messageId,
        userId,
        emoji
      );
    } else {
      db.prepare(
        'INSERT INTO message_reactions (message_id, user_id, emoji, created_at) VALUES (?, ?, ?, ?)'
      ).run(messageId, userId, emoji, Date.now());
    }

    const reactions = getMessageReactionsMap([messageId]).get(messageId) ?? [];
    const targets = getScopeParticipantIds(scopeType, scopeId);
    broadcastToUsers(targets, { type: 'reaction:update', scopeType, scopeId, messageId, reactions });
    res.json({ reactions });
  });

  app.get('/api/users/lookup', requireAuth, (req: AuthedRequest, res) => {
    const q = normalizeUsername(String(req.query.q ?? ''));
    if (q.length < 2) {
      res.json({ users: [] });
      return;
    }
    const rows = db
      .prepare('SELECT * FROM users WHERE (username LIKE ? OR LOWER(display_name) LIKE ?) AND id != ? LIMIT 12')
      .all(`${q}%`, `%${q}%`, req.userId!);
    res.json({ users: rows.map((r) => rowToUserProfile(r, isUserOnline)) });
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = http.createServer(app);
  attachWebSocketServer(server);

  const PORT = Number(process.env.PORT) || 3000;
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Realms server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Realms server:', err);
  process.exit(1);
});
