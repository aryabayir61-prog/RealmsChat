import type http from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';
import type { WsServerEvent } from '../shared/types';
import {
  canAccessScope,
  db,
  getScopeParticipantIds,
  getSessionUserId,
  getUserById,
} from './db';

const userSockets = new Map<string, Set<WebSocket>>();

export function isUserOnline(userId: string): boolean {
  const set = userSockets.get(userId);
  return Boolean(set && set.size > 0);
}

export function sendToUser(userId: string, event: WsServerEvent): void {
  const set = userSockets.get(userId);
  if (!set || set.size === 0) return;
  const payload = JSON.stringify(event);
  for (const ws of set) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(payload);
    }
  }
}

export function broadcastToUsers(userIds: string[], event: WsServerEvent, excludeUserId?: string): void {
  const unique = new Set(userIds);
  for (const uid of unique) {
    if (excludeUserId && uid === excludeUserId) continue;
    sendToUser(uid, event);
  }
}

export function getRelatedUserIdsForPresence(userId: string): string[] {
  const ids = new Set<string>([userId]);
  const friendRows = db
    .prepare('SELECT user_a, user_b FROM friendships WHERE user_a = ? OR user_b = ?')
    .all(userId, userId);
  for (const r of friendRows) {
    ids.add(String(r.user_a));
    ids.add(String(r.user_b));
  }

  const dmRows = db
    .prepare(
      `SELECT dp2.user_id FROM dm_participants dp1
       JOIN dm_participants dp2 ON dp2.dm_id = dp1.dm_id
       WHERE dp1.user_id = ?`
    )
    .all(userId);
  for (const r of dmRows) {
    ids.add(String(r.user_id));
  }

  const realmRows = db
    .prepare(
      `SELECT rm2.user_id FROM realm_members rm1
       JOIN realm_members rm2 ON rm2.realm_id = rm1.realm_id
       WHERE rm1.user_id = ?`
    )
    .all(userId);
  for (const r of realmRows) {
    ids.add(String(r.user_id));
  }

  return Array.from(ids);
}

export function broadcastPresence(userId: string): void {
  const user = getUserById(userId, isUserOnline);
  if (!user) return;
  const targets = getRelatedUserIdsForPresence(userId);
  broadcastToUsers(targets, { type: 'presence:update', user });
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

export function attachWebSocketServer(server: http.Server): WebSocketServer {
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws, req) => {
    const url = new URL(req.url || '/ws', 'http://localhost');
    const queryToken = url.searchParams.get('token');
    const cookies = parseCookies(req.headers.cookie);
    const token = queryToken || cookies.realms_sid || '';

    const userId = token ? getSessionUserId(token) : null;
    if (!userId) {
      ws.close(4001, 'Unauthorized');
      return;
    }

    let set = userSockets.get(userId);
    const wasOffline = !set || set.size === 0;
    if (!set) {
      set = new Set();
      userSockets.set(userId, set);
    }
    set.add(ws);

    sendToUser(userId, { type: 'connected', userId });
    if (wasOffline) {
      broadcastPresence(userId);
    }

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(String(raw)) as {
          type?: string;
          scopeType?: 'channel' | 'dm';
          scopeId?: string;
        };
        if (msg.type === 'typing:start' && (msg.scopeType === 'channel' || msg.scopeType === 'dm') && msg.scopeId) {
          if (!canAccessScope(userId, msg.scopeType, msg.scopeId)) return;
          const user = getUserById(userId, isUserOnline);
          if (!user) return;
          const targets = getScopeParticipantIds(msg.scopeType, msg.scopeId);
          broadcastToUsers(
            targets,
            {
              type: 'typing:start',
              scopeType: msg.scopeType,
              scopeId: msg.scopeId,
              userId,
              displayName: user.displayName,
            },
            userId
          );
        }
      } catch {
        // Ignore malformed WS payloads
      }
    });

    ws.on('close', () => {
      const activeSet = userSockets.get(userId);
      if (activeSet) {
        activeSet.delete(ws);
        if (activeSet.size === 0) {
          userSockets.delete(userId);
          broadcastPresence(userId);
        }
      }
    });
  });

  return wss;
}
