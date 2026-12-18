import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { USERNAME_REGEX } from '../shared/validation';

interface MinimalRequest extends IncomingMessage {
  query?: Record<string, unknown>;
  params?: Record<string, unknown>;
  ip?: string;
}

interface RateBucket {
  count: number;
  resetAt: number;
}

const RATE_WINDOW_MS = 60_000;
const LIMIT_AUTHENTICATED = 60;
const LIMIT_OPEN_PREVIEW = 30;
const MAX_BUCKETS = 1_500;
const rateBuckets = new Map<string, RateBucket>();

interface FirebaseTarget {
  projectId: string;
  databaseId: string;
}

let cachedFirebaseTarget: FirebaseTarget | null = null;

function resolveFirebaseTarget(): FirebaseTarget | null {
  if (cachedFirebaseTarget) return cachedFirebaseTarget;

  const envProject =
    process.env.FIREBASE_PROJECT_ID?.trim() || process.env.VITE_FIREBASE_PROJECT_ID?.trim() || '';
  const envDb =
    process.env.FIREBASE_DATABASE_ID?.trim() || process.env.VITE_FIREBASE_DATABASE_ID?.trim() || '';

  if (envProject) {
    cachedFirebaseTarget = {
      projectId: envProject,
      databaseId: envDb || '(default)',
    };
    return cachedFirebaseTarget;
  }

  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    const raw = fs.readFileSync(configPath, 'utf8');
    const parsed = JSON.parse(raw) as { projectId?: string; firestoreDatabaseId?: string };
    if (parsed.projectId) {
      cachedFirebaseTarget = {
        projectId: parsed.projectId,
        databaseId: parsed.firestoreDatabaseId || '(default)',
      };
      return cachedFirebaseTarget;
    }
  } catch {
    // Missing config file in deployment without env vars
  }
  return null;
}

function getHeader(req: IncomingMessage, name: string): string {
  const val = req.headers[name.toLowerCase()];
  if (Array.isArray(val)) return (val[0] ?? '').trim();
  return typeof val === 'string' ? val.trim() : '';
}

function getAllowedOrigins(): Set<string> {
  const raw = process.env.PEOPLETHINKS_ALLOWED_ORIGINS?.trim() || '';
  const set = new Set<string>();
  for (const part of raw.split(',')) {
    const trimmed = part.trim().replace(/\/+$/, '');
    if (!trimmed) continue;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        set.add(parsed.origin);
      }
    } catch {
      // Ignore malformed origin entries
    }
  }
  return set;
}

function applyCorsAndBaseHeaders(
  req: IncomingMessage,
  res: ServerResponse,
  requestId: string,
  authMode: 'enforced' | 'open-preview'
): void {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Request-Id', requestId);
  res.setHeader('X-Realms-Auth-Mode', authMode);

  const origin = getHeader(req, 'origin');
  if (!origin) return;

  const allowed = getAllowedOrigins();
  if (allowed.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'X-Realms-API-Key, Authorization, Content-Type');
    res.setHeader(
      'Access-Control-Expose-Headers',
      'X-Request-Id, X-RateLimit-Limit, X-RateLimit-Remaining, X-RateLimit-Reset, X-Realms-Auth-Mode'
    );
    res.setHeader('Access-Control-Max-Age', '600');
  }
}

function sendJson(res: ServerResponse, statusCode: number, body: unknown): void {
  res.statusCode = statusCode;
  res.end(JSON.stringify(body));
}

function safeCompareSecret(provided: string, expected: string): boolean {
  const a = crypto.createHash('sha256').update(provided, 'utf8').digest();
  const b = crypto.createHash('sha256').update(expected, 'utf8').digest();
  return crypto.timingSafeEqual(a, b);
}

function extractApiKey(req: IncomingMessage): string {
  const headerKey = getHeader(req, 'x-realms-api-key');
  if (headerKey) return headerKey;
  const authHeader = getHeader(req, 'authorization');
  if (authHeader.toLowerCase().startsWith('bearer ')) {
    return authHeader.slice(7).trim();
  }
  return '';
}

function getClientIp(req: MinimalRequest): string {
  const forwarded = getHeader(req, 'x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  const realIp = getHeader(req, 'x-real-ip');
  if (realIp) return realIp;
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

function checkRateLimit(bucketId: string, limit: number): {
  allowed: boolean;
  remaining: number;
  resetSec: number;
  retryAfterSec: number;
} {
  const now = Date.now();
  if (rateBuckets.size > MAX_BUCKETS) {
    for (const [key, val] of rateBuckets.entries()) {
      if (val.resetAt <= now) rateBuckets.delete(key);
    }
  }

  let entry = rateBuckets.get(bucketId);
  if (!entry || entry.resetAt <= now) {
    entry = { count: 0, resetAt: now + RATE_WINDOW_MS };
    rateBuckets.set(bucketId, entry);
  }
  entry.count += 1;

  const remaining = Math.max(0, limit - entry.count);
  const resetSec = Math.ceil(entry.resetAt / 1000);
  const retryAfterSec = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
  return {
    allowed: entry.count <= limit,
    remaining,
    resetSec,
    retryAfterSec,
  };
}

function extractRawUsername(req: MinimalRequest, explicitParam?: string): string {
  if (typeof explicitParam === 'string') return explicitParam;

  const qVal = req.query?.username;
  if (typeof qVal === 'string') return qVal;
  if (Array.isArray(qVal) && typeof qVal[0] === 'string') return qVal[0];

  const pVal = req.params?.username;
  if (typeof pVal === 'string') return pVal;

  try {
    const url = new URL(req.url || '/', 'http://localhost');
    const searchVal = url.searchParams.get('username');
    if (searchVal !== null) return searchVal;
  } catch {
    // Ignore URL parse error
  }
  return '';
}

function createRequestId(): string {
  return `req_${crypto.randomBytes(8).toString('hex')}`;
}

interface FirestorePublicHandleDoc {
  fields?: {
    username?: { stringValue?: string };
    tag?: { stringValue?: string };
  };
}

export async function handlePartnerHealth(req: MinimalRequest, res: ServerResponse): Promise<void> {
  const requestId = createRequestId();
  const configuredKey = process.env.REALMS_PARTNER_API_KEY?.trim() || '';
  const authMode: 'enforced' | 'open-preview' = configuredKey ? 'enforced' : 'open-preview';
  applyCorsAndBaseHeaders(req, res, requestId, authMode);

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET, OPTIONS');
    sendJson(res, 405, {
      ok: false,
      error: { code: 'METHOD_NOT_ALLOWED', message: 'Only GET requests are supported.' },
      requestId,
    });
    return;
  }

  sendJson(res, 200, {
    ok: true,
    data: {
      service: 'realms-partner-api',
      version: 'v1',
      status: 'operational',
      authMode,
    },
    requestId,
  });
}

export async function handlePartnerUsernameLookup(
  req: MinimalRequest,
  res: ServerResponse,
  explicitUsername?: string
): Promise<void> {
  const requestId = createRequestId();
  const configuredKey = process.env.REALMS_PARTNER_API_KEY?.trim() || '';
  const authMode: 'enforced' | 'open-preview' = configuredKey ? 'enforced' : 'open-preview';
  applyCorsAndBaseHeaders(req, res, requestId, authMode);

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET, OPTIONS');
    sendJson(res, 405, {
      ok: false,
      error: { code: 'METHOD_NOT_ALLOWED', message: 'Only GET requests are supported.' },
      requestId,
    });
    return;
  }

  let rateKey = `ip:${getClientIp(req)}`;
  let limit = LIMIT_OPEN_PREVIEW;

  if (configuredKey) {
    const provided = extractApiKey(req);
    if (!provided || !safeCompareSecret(provided, configuredKey)) {
      sendJson(res, 401, {
        ok: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'Missing or invalid API key. Provide X-Realms-API-Key or Authorization: Bearer <key>.',
        },
        requestId,
      });
      return;
    }
    const keyHash = crypto.createHash('sha256').update(provided).digest('hex').slice(0, 16);
    rateKey = `key:${keyHash}:${getClientIp(req)}`;
    limit = LIMIT_AUTHENTICATED;
  }

  const rl = checkRateLimit(rateKey, limit);
  res.setHeader('X-RateLimit-Limit', String(limit));
  res.setHeader('X-RateLimit-Remaining', String(rl.remaining));
  res.setHeader('X-RateLimit-Reset', String(rl.resetSec));

  if (!rl.allowed) {
    res.setHeader('Retry-After', String(rl.retryAfterSec));
    sendJson(res, 429, {
      ok: false,
      error: {
        code: 'RATE_LIMITED',
        message: 'Too many requests. Wait for Retry-After seconds before trying again.',
      },
      requestId,
    });
    return;
  }

  const raw = extractRawUsername(req, explicitUsername);
  if (!raw || !raw.trim()) {
    sendJson(res, 400, {
      ok: false,
      error: {
        code: 'MISSING_USERNAME',
        message: 'Provide a username query parameter or path segment (e.g. ?username=example).',
      },
      requestId,
    });
    return;
  }

  const cleaned = raw.trim().toLowerCase().replace(/^@/, '');
  if (!USERNAME_REGEX.test(cleaned)) {
    sendJson(res, 400, {
      ok: false,
      error: {
        code: 'INVALID_USERNAME',
        message:
          'Username must be 3-20 characters using only lowercase letters, numbers, or underscores (omit #tag).',
      },
      requestId,
    });
    return;
  }

  const target = resolveFirebaseTarget();
  if (!target) {
    sendJson(res, 503, {
      ok: false,
      error: {
        code: 'SERVICE_UNAVAILABLE',
        message: 'Directory lookup service is not configured.',
      },
      requestId,
    });
    return;
  }

  const endpoint = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    target.projectId
  )}/databases/${encodeURIComponent(target.databaseId)}/documents/public_handles/${encodeURIComponent(
    cleaned
  )}`;

  try {
    const resp = await fetch(endpoint, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(6_000),
    });

    if (resp.status === 404) {
      sendJson(res, 200, {
        ok: true,
        data: {
          username: cleaned,
          exists: false,
          available: true,
          handle: null,
          tag: null,
        },
        requestId,
      });
      return;
    }

    if (!resp.ok) {
      sendJson(res, 502, {
        ok: false,
        error: {
          code: 'UPSTREAM_ERROR',
          message: 'Unable to verify username right now. Please retry shortly.',
        },
        requestId,
      });
      return;
    }

    const doc = (await resp.json()) as FirestorePublicHandleDoc;
    const tagVal = doc.fields?.tag?.stringValue;
    const validTag = typeof tagVal === 'string' && /^[0-9]{4}$/.test(tagVal) ? tagVal : null;

    sendJson(res, 200, {
      ok: true,
      data: {
        username: cleaned,
        exists: true,
        available: false,
        handle: validTag ? `${cleaned}#${validTag}` : cleaned,
        tag: validTag,
      },
      requestId,
    });
  } catch {
    sendJson(res, 502, {
      ok: false,
      error: {
        code: 'UPSTREAM_TIMEOUT',
        message: 'Username directory lookup timed out. Please retry shortly.',
      },
      requestId,
    });
  }
}
