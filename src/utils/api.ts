import { signInWithPopup, signOut, type User as FirebaseUser } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  limitToLast,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase';
import type {
  ChannelType,
  ChatMessage,
  DMThread,
  FriendRelation,
  FriendState,
  MessageReaction,
  Realm,
  RealmChannel,
  RealmMember,
  RealmPermission,
  RealmRole,
  SoundPack,
  UserProfile,
  UserStatus,
  WhatsNewChapterId,
  WhatsNewClip,
  WhatsNewRelease,
} from '../shared/types';
import {
  DEFAULT_WHATSNEW_CHAPTERS,
  DEFAULT_WHATSNEW_RELEASE,
  WHATSNEW_DEFAULT_VOICE,
  WHATSNEW_RELEASE_ID,
} from '../shared/whatsnewData';
import {
  computePermissionsForRoleIds,
  ROLE_COLOR_PALETTE,
  sanitizeRolePermissions,
} from '../shared/permissions';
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
  USERNAME_REGEX,
  validateMessageContent,
  validateRealmName,
} from '../shared/validation';

const ONLINE_WINDOW_MS = 2 * 60 * 1000;
const profileCache = new Map<string, UserProfile>();
const channelToRealmMap = new Map<string, string>();
const messageScopeMap = new Map<string, { scopeType: 'channel' | 'dm'; scopeId: string; realmId?: string }>();
const liveProfileUnsubs = new Map<string, Unsubscribe>();
const liveProfileCallbacks = new Map<string, Set<() => void>>();
const lastPrivateProfileData = new Map<string, Record<string, unknown> | null>();
const MAX_CACHED_SCOPES = 25;
const scopeMessagesCache = new Map<string, ChatMessage[]>();

function cacheScopeMessages(scopeType: 'channel' | 'dm', scopeId: string, messages: ChatMessage[]): void {
  const key = `${scopeType}:${scopeId}`;
  if (scopeMessagesCache.has(key)) {
    scopeMessagesCache.delete(key);
  }
  scopeMessagesCache.set(key, messages);
  if (scopeMessagesCache.size > MAX_CACHED_SCOPES) {
    const oldestKey = scopeMessagesCache.keys().next().value;
    if (oldestKey) scopeMessagesCache.delete(oldestKey);
  }
}

function isPermissionDeniedError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const code = (error as { code?: unknown }).code;
  if (code === 'permission-denied') return true;
  const msg = String((error as { message?: unknown }).message ?? '');
  return msg.toLowerCase().includes('permission-denied') || msg.toLowerCase().includes('insufficient permissions');
}

async function classifyDmSendDenial(dmId: string, uid: string): Promise<string | null> {
  try {
    const dmSnap = await getDoc(doc(db, 'dms', dmId));
    if (!dmSnap.exists()) return 'DM_REQUIRES_FRIEND';
    const dmData = dmSnap.data() as Record<string, unknown>;
    if (!dmData.isGroup) {
      const pIds = Array.isArray(dmData.participantIds) ? dmData.participantIds.map(String) : [];
      const otherId = pIds.find((id) => id !== uid);
      if (!otherId) return 'DM_REQUIRES_FRIEND';
      const relationId = [uid, otherId].sort().join('__');
      const relSnap = await getDoc(doc(db, 'friends', relationId));
      if (!relSnap.exists()) return 'DM_REQUIRES_FRIEND';
      const relState = String(relSnap.data()?.state ?? '');
      if (relState === 'pending') return 'DM_REQUIRES_FRIEND_PENDING';
      if (relState === 'blocked') return 'DM_BLOCKED';
      if (relState !== 'accepted') return 'DM_REQUIRES_FRIEND';
    }
  } catch {
    return null;
  }
  return null;
}

function attachSharedProfileListener(uid: string, onProfileUpdate: () => void): () => void {
  let set = liveProfileCallbacks.get(uid);
  if (!set) {
    set = new Set();
    liveProfileCallbacks.set(uid, set);
  }
  set.add(onProfileUpdate);

  if (!liveProfileUnsubs.has(uid)) {
    const unsub = onSnapshot(
      doc(db, 'users_public', uid),
      (snap) => {
        if (!snap.exists()) return;
        const priv = lastPrivateProfileData.get(uid) ?? null;
        mapPublicDocToProfile(snap.data() as Record<string, unknown>, priv);
        const cbs = liveProfileCallbacks.get(uid);
        if (cbs) {
          cbs.forEach((cb) => cb());
        }
      },
      () => {
        // Ignore transient profile listener errors
      }
    );
    liveProfileUnsubs.set(uid, unsub);
  }

  return () => {
    const curSet = liveProfileCallbacks.get(uid);
    if (!curSet) return;
    curSet.delete(onProfileUpdate);
    if (curSet.size === 0) {
      liveProfileCallbacks.delete(uid);
      const unsub = liveProfileUnsubs.get(uid);
      if (unsub) {
        unsub();
        liveProfileUnsubs.delete(uid);
      }
    }
  };
}

function createDynamicProfileWatcher(onUpdate: () => void) {
  const watchedUnsubs = new Map<string, () => void>();

  return {
    sync(uids: string[]) {
      const target = new Set(uids.filter(Boolean));
      for (const [id, unsub] of watchedUnsubs.entries()) {
        if (!target.has(id)) {
          unsub();
          watchedUnsubs.delete(id);
        }
      }
      for (const id of target) {
        if (!watchedUnsubs.has(id)) {
          watchedUnsubs.set(id, attachSharedProfileListener(id, onUpdate));
        }
      }
    },
    dispose() {
      for (const unsub of watchedUnsubs.values()) {
        unsub();
      }
      watchedUnsubs.clear();
    },
  };
}

function toMillis(val: unknown): number {
  if (typeof val === 'number') return val;
  if (val instanceof Timestamp) return val.toMillis();
  if (val && typeof (val as { toMillis?: () => number }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

function computeEffectiveStatus(status: UserStatus, lastSeenAt: number): UserStatus {
  if (status === 'offline') return 'offline';
  if (Date.now() - lastSeenAt > ONLINE_WINDOW_MS) return 'offline';
  return status;
}

function mapPublicDocToProfile(
  data: Record<string, unknown>,
  priv?: Record<string, unknown> | null
): UserProfile {
  const statusRaw = String(data.status ?? 'offline');
  const status: UserStatus = isValidStatus(statusRaw) ? statusRaw : 'offline';
  const lastSeenAt = typeof data.lastSeenAt === 'number' ? data.lastSeenAt : 0;
  const uid = String(data.uid ?? '');
  const soundRaw = String(priv?.soundPack ?? 'obsidian');

  const profile: UserProfile = {
    id: uid,
    username: String(data.username ?? 'user'),
    tag: String(data.tag ?? '0000'),
    displayName: String(data.displayName ?? 'User'),
    avatarColor: typeof data.avatarColor === 'string' ? data.avatarColor : '#5865F2',
    avatarUrl: typeof data.avatarUrl === 'string' ? data.avatarUrl : null,
    bannerUrl: typeof data.bannerUrl === 'string' ? data.bannerUrl : null,
    bannerColor: typeof data.bannerColor === 'string' ? data.bannerColor : null,
    bio: typeof data.bio === 'string' ? data.bio : '',
    status,
    effectiveStatus:
      uid === auth.currentUser?.uid
        ? status
        : computeEffectiveStatus(status, lastSeenAt),
    muted: Boolean(priv?.muted ?? false),
    deafened: Boolean(priv?.deafened ?? false),
    soundPack: isValidSoundPack(soundRaw) ? soundRaw : 'obsidian',
    createdAt: toMillis(data.createdAt),
  };

  if (uid) {
    profileCache.set(uid, profile);
  }
  return profile;
}

async function fetchPublicProfile(uid: string): Promise<UserProfile | null> {
  const path = `users_public/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users_public', uid));
    if (!snap.exists()) return null;
    return mapPublicDocToProfile(snap.data() as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

async function fetchPublicProfiles(uids: string[]): Promise<Map<string, UserProfile>> {
  const unique = Array.from(new Set(uids.filter(Boolean)));
  const out = new Map<string, UserProfile>();
  await Promise.all(
    unique.map(async (uid) => {
      try {
        const snap = await getDoc(doc(db, 'users_public', uid));
        if (snap.exists()) {
          out.set(uid, mapPublicDocToProfile(snap.data() as Record<string, unknown>));
        }
      } catch {
        const cached = profileCache.get(uid);
        if (cached) out.set(uid, cached);
      }
    })
  );
  return out;
}

function getDmReadMap(uid: string): Record<string, number> {
  try {
    const raw = localStorage.getItem(`realms_dm_read_${uid}`);
    return raw ? (JSON.parse(raw) as Record<string, number>) : {};
  } catch {
    return {};
  }
}

function setDmReadTime(uid: string, dmId: string, ts: number): void {
  try {
    const map = getDmReadMap(uid);
    map[dmId] = ts;
    localStorage.setItem(`realms_dm_read_${uid}`, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

function makeInviteCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 8; i++) {
    out += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return out;
}

function requireUid(): string {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Authentication required.');
  return uid;
}

function mapMessageDoc(
  data: Record<string, unknown>,
  scopeType: 'channel' | 'dm',
  scopeId: string,
  realmId?: string
): ChatMessage {
  const id = String(data.id ?? '');
  if (id) {
    messageScopeMap.set(id, { scopeType, scopeId, realmId });
  }
  const authorId = String(data.authorId ?? '');
  const cachedAuthor = profileCache.get(authorId);

  const fallbackAuthor: UserProfile = {
    id: authorId,
    username: String(data.authorUsername ?? 'user'),
    tag: cachedAuthor?.tag ?? '0000',
    displayName: String(data.authorName ?? 'Realms User'),
    avatarColor:
      typeof data.authorAvatarColor === 'string' ? data.authorAvatarColor : '#5865F2',
    avatarUrl: typeof data.authorAvatarUrl === 'string' ? data.authorAvatarUrl : null,
    bannerUrl: cachedAuthor?.bannerUrl ?? null,
    bannerColor: cachedAuthor?.bannerColor ?? null,
    bio: cachedAuthor?.bio ?? '',
    status: cachedAuthor?.status ?? 'online',
    effectiveStatus: cachedAuthor?.effectiveStatus ?? 'online',
    muted: false,
    deafened: false,
    soundPack: 'obsidian',
    createdAt: cachedAuthor?.createdAt ?? Date.now(),
  };

  const rawReactions = (data.reactions ?? {}) as Record<string, unknown>;
  const reactions: MessageReaction[] = Object.entries(rawReactions)
    .filter(([, v]) => Array.isArray(v) && v.length > 0)
    .map(([emoji, v]) => ({
      emoji,
      userIds: (v as unknown[]).map(String),
    }));

  const rp = data.replyPreview as Record<string, unknown> | null | undefined;

  return {
    id,
    scopeType,
    scopeId,
    authorId,
    author: cachedAuthor ? { ...cachedAuthor } : fallbackAuthor,
    content: String(data.content ?? ''),
    attachmentUrl: typeof data.attachmentUrl === 'string' ? data.attachmentUrl : null,
    isSystem: Boolean(data.isSystem),
    replyToId: typeof data.replyToId === 'string' ? data.replyToId : null,
    replyPreview:
      rp && typeof rp === 'object'
        ? {
            id: String(rp.id ?? ''),
            authorName: String(rp.authorName ?? ''),
            content: String(rp.content ?? ''),
          }
        : null,
    pinned: Boolean(data.pinned),
    editedAt: typeof data.editedAt === 'number' ? data.editedAt : null,
    createdAt: toMillis(data.createdAt),
    reactions,
  };
}

async function hydrateRealm(realmId: string): Promise<Realm | null> {
  const realmPath = `realms/${realmId}`;
  let realmSnap;
  try {
    realmSnap = await getDoc(doc(db, 'realms', realmId));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, realmPath);
  }
  if (!realmSnap.exists()) return null;

  const r = realmSnap.data() as Record<string, unknown>;
  let channelsSnap;
  let membersSnap;
  let rolesSnap;
  try {
    [channelsSnap, membersSnap, rolesSnap] = await Promise.all([
      getDocs(query(collection(db, 'realms', realmId, 'channels'), orderBy('position', 'asc'), limit(50))),
      getDocs(query(collection(db, 'realms', realmId, 'members'), limit(100))),
      getDocs(query(collection(db, 'realms', realmId, 'roles'), orderBy('position', 'asc'), limit(50))),
    ]);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `${realmPath}/channels`);
  }

  const channels: RealmChannel[] = channelsSnap.docs.map((d) => {
    const c = d.data() as Record<string, unknown>;
    const chId = String(c.id ?? d.id);
    channelToRealmMap.set(chId, realmId);
    return {
      id: chId,
      realmId,
      name: String(c.name ?? 'general'),
      topic: String(c.topic ?? ''),
      type: 'text',
      category: String(c.category ?? 'Text Channels'),
      position: typeof c.position === 'number' ? c.position : 0,
    };
  });

  const roles: RealmRole[] = rolesSnap.docs.map((d) => {
    const rd = d.data() as Record<string, unknown>;
    return {
      id: String(rd.id ?? d.id),
      realmId,
      name: String(rd.name ?? 'Role'),
      color: typeof rd.color === 'string' && isValidHexColor(rd.color) ? rd.color : '#99AAB5',
      position: typeof rd.position === 'number' ? rd.position : 0,
      permissions: sanitizeRolePermissions(rd.permissions),
      createdAt: toMillis(rd.createdAt),
    };
  });

  const memberDocs = membersSnap.docs.map((d) => d.data() as Record<string, unknown>);
  const profiles = await fetchPublicProfiles(memberDocs.map((m) => String(m.userId ?? '')));

  const members: RealmMember[] = memberDocs.map((m) => {
    const uid = String(m.userId ?? '');
    const roleRaw = String(m.role ?? 'member');
    const role: RealmMember['role'] =
      roleRaw === 'owner' || roleRaw === 'admin' ? roleRaw : 'member';
    const roleIds = Array.isArray(m.roleIds) ? m.roleIds.map(String) : [];
    const permissions = sanitizeRolePermissions(m.permissions);
    const user =
      profiles.get(uid) ?? {
        id: uid,
        username: 'member',
        tag: '0000',
        displayName: 'Member',
        avatarColor: '#5865F2',
        avatarUrl: null,
        bannerUrl: null,
        bannerColor: null,
        bio: '',
        status: 'offline',
        effectiveStatus: 'offline',
        muted: false,
        deafened: false,
        soundPack: 'obsidian',
        createdAt: Date.now(),
      };
    return { userId: uid, role, roleIds, permissions, user };
  });

  return {
    id: String(r.id ?? realmId),
    name: String(r.name ?? 'Realm'),
    iconColor: typeof r.iconColor === 'string' ? r.iconColor : '#5865F2',
    iconUrl: typeof r.iconUrl === 'string' ? r.iconUrl : null,
    bannerUrl: typeof r.bannerUrl === 'string' ? r.bannerUrl : null,
    inviteCode: String(r.inviteCode ?? ''),
    ownerId: String(r.ownerId ?? ''),
    isPublic: typeof r.isPublic === 'boolean' ? r.isPublic : true,
    createdAt: toMillis(r.createdAt),
    channels,
    members,
    roles,
  };
}

export const api = {
  signInWithGoogle: async (): Promise<
    | { needsSetup: false; user: UserProfile }
    | { needsSetup: true; fbUser: FirebaseUser }
  > => {
    const cred = await signInWithPopup(auth, googleProvider);
    const profile = await api.getCurrentUserProfile(cred.user.uid);
    if (!profile) {
      return { needsSetup: true, fbUser: cred.user };
    }
    return { needsSetup: false, user: profile };
  },

  getCurrentUserProfile: async (uid: string): Promise<UserProfile | null> => {
    let pubSnap;
    let privSnap;
    try {
      [pubSnap, privSnap] = await Promise.all([
        getDoc(doc(db, 'users_public', uid)),
        getDoc(doc(db, 'users_private', uid)),
      ]);
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `users_public/${uid}`);
    }
    if (!pubSnap.exists()) return null;
    const pubData = pubSnap.data() as Record<string, unknown>;
    const privData = privSnap.exists() ? (privSnap.data() as Record<string, unknown>) : null;
    lastPrivateProfileData.set(uid, privData);

    // One-time idempotent backfill for accounts created before public_handles existed
    const uname = typeof pubData.username === 'string' ? pubData.username : '';
    const tag = typeof pubData.tag === 'string' ? pubData.tag : '';
    if (USERNAME_REGEX.test(uname) && /^[0-9]{4}$/.test(tag)) {
      void (async () => {
        try {
          const handleRef = doc(db, 'public_handles', uname);
          const handleSnap = await getDoc(handleRef);
          if (!handleSnap.exists()) {
            const backfill = writeBatch(db);
            backfill.set(handleRef, {
              username: uname,
              tag,
              createdAt: serverTimestamp(),
            });
            await backfill.commit();
          }
        } catch {
          // Non-fatal: ignore if offline or already synced
        }
      })();
    }

    return mapPublicDocToProfile(pubData, privData);
  },

  subscribeCurrentUser: (
    uid: string,
    onData: (user: UserProfile | null) => void,
    onError: (err: Error) => void
  ): Unsubscribe => {
    let latestPub: Record<string, unknown> | null = null;
    let latestPriv: Record<string, unknown> | null = lastPrivateProfileData.get(uid) ?? null;

    const emitIfReady = () => {
      if (!latestPub) return;
      onData(mapPublicDocToProfile(latestPub, latestPriv));
    };

    const unsubPub = onSnapshot(
      doc(db, 'users_public', uid),
      (snap) => {
        if (!snap.exists()) {
          latestPub = null;
          onData(null);
          return;
        }
        latestPub = snap.data() as Record<string, unknown>;
        emitIfReady();
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.GET, `users_public/${uid}`);
        } catch (err) {
          onError(err instanceof Error ? err : new Error(String(err)));
        }
      }
    );

    const unsubPriv = onSnapshot(
      doc(db, 'users_private', uid),
      (snap) => {
        latestPriv = snap.exists() ? (snap.data() as Record<string, unknown>) : null;
        lastPrivateProfileData.set(uid, latestPriv);
        emitIfReady();
      },
      () => {
        // Non-fatal private doc listener error
      }
    );

    return () => {
      unsubPub();
      unsubPriv();
    };
  },

  completeProfileSetup: async (payload: {
    username: string;
    displayName: string;
  }): Promise<{ user: UserProfile }> => {
    const fbUser = auth.currentUser;
    if (!fbUser) throw new Error('Google sign-in required.');

    const username = normalizeUsername(payload.username);
    if (!USERNAME_REGEX.test(username)) {
      throw new Error(
        'Username must be 3-20 characters using lowercase letters, numbers, or underscores.'
      );
    }
    const displayName = (payload.displayName.trim() || username).slice(0, 32);

    const existingUsername = await getDoc(doc(db, 'usernames', username));
    if (existingUsername.exists()) {
      throw new Error('This username is already taken.');
    }

    const existingProfile = await getDoc(doc(db, 'users_public', fbUser.uid));
    if (existingProfile.exists()) {
      const existing = await api.getCurrentUserProfile(fbUser.uid);
      if (existing) return { user: existing };
    }

    const tag = String(Math.floor(1000 + Math.random() * 9000));
    const avatarColor = pickAvatarColor(username);
    const nowMs = Date.now();

    const batch = writeBatch(db);
    batch.set(doc(db, 'usernames', username), {
      uid: fbUser.uid,
      username,
      tag,
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, 'public_handles', username), {
      username,
      tag,
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users_public', fbUser.uid), {
      uid: fbUser.uid,
      username,
      tag,
      displayName,
      avatarColor,
      avatarUrl: null,
      bannerUrl: null,
      bannerColor: null,
      bio: '',
      status: 'online',
      lastSeenAt: nowMs,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users_private', fbUser.uid), {
      uid: fbUser.uid,
      email: (fbUser.email ?? '').slice(0, 320),
      muted: false,
      deafened: false,
      soundPack: 'obsidian',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users_public/${fbUser.uid}`);
    }

    const user = await api.getCurrentUserProfile(fbUser.uid);
    if (!user) throw new Error('Failed to create profile.');
    return { user };
  },

  heartbeatPresence: async (uid: string): Promise<void> => {
    try {
      await updateDoc(doc(db, 'users_public', uid), {
        lastSeenAt: Date.now(),
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Non-blocking heartbeat
    }
  },

  logout: async () => {
    const uid = auth.currentUser?.uid;
    if (uid) {
      try {
        await updateDoc(doc(db, 'users_public', uid), {
          lastSeenAt: 0,
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Ignore offline update error on signout
      }
    }
    await signOut(auth);
    for (const unsub of liveProfileUnsubs.values()) {
      unsub();
    }
    liveProfileUnsubs.clear();
    liveProfileCallbacks.clear();
    lastPrivateProfileData.clear();
    scopeMessagesCache.clear();
    messageScopeMap.clear();
    profileCache.clear();
    channelToRealmMap.clear();
    messageScopeMap.clear();
    return { ok: true };
  },

  updateProfile: async (payload: {
    displayName?: string;
    bio?: string;
    status?: UserStatus;
    muted?: boolean;
    deafened?: boolean;
    soundPack?: SoundPack;
    avatarColor?: string;
    avatarUrl?: string | null;
    bannerUrl?: string | null;
    bannerColor?: string | null;
  }): Promise<{ user: UserProfile }> => {
    const uid = requireUid();
    const publicUpdate: Record<string, unknown> = {
      lastSeenAt: Date.now(),
      updatedAt: serverTimestamp(),
    };
    const privateUpdate: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };

    if (typeof payload.displayName === 'string' && payload.displayName.trim().length > 0) {
      publicUpdate.displayName = payload.displayName.trim().slice(0, 32);
    }
    if (typeof payload.bio === 'string') {
      publicUpdate.bio = payload.bio.trim().slice(0, 190);
    }
    if (typeof payload.status === 'string' && isValidStatus(payload.status)) {
      publicUpdate.status = payload.status;
    }
    if (typeof payload.avatarColor === 'string' && isValidHexColor(payload.avatarColor)) {
      publicUpdate.avatarColor = payload.avatarColor;
    }
    if (payload.avatarUrl === null) {
      publicUpdate.avatarUrl = null;
    } else if (typeof payload.avatarUrl === 'string' && isValidUploadUrl(payload.avatarUrl)) {
      publicUpdate.avatarUrl = payload.avatarUrl;
    }
    if (payload.bannerUrl === null) {
      publicUpdate.bannerUrl = null;
    } else if (typeof payload.bannerUrl === 'string' && isValidUploadUrl(payload.bannerUrl)) {
      publicUpdate.bannerUrl = payload.bannerUrl;
    }
    if (payload.bannerColor === null) {
      publicUpdate.bannerColor = null;
    } else if (typeof payload.bannerColor === 'string' && isValidHexColor(payload.bannerColor)) {
      publicUpdate.bannerColor = payload.bannerColor;
    }

    let hasPrivateUpdate = false;
    if (typeof payload.muted === 'boolean') {
      privateUpdate.muted = payload.muted;
      hasPrivateUpdate = true;
    }
    if (typeof payload.deafened === 'boolean') {
      privateUpdate.deafened = payload.deafened;
      hasPrivateUpdate = true;
    }
    if (typeof payload.soundPack === 'string' && isValidSoundPack(payload.soundPack)) {
      privateUpdate.soundPack = payload.soundPack;
      hasPrivateUpdate = true;
    }

    try {
      const ops: Promise<unknown>[] = [updateDoc(doc(db, 'users_public', uid), publicUpdate)];
      if (hasPrivateUpdate) {
        ops.push(updateDoc(doc(db, 'users_private', uid), privateUpdate));
      }
      await Promise.all(ops);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users_public/${uid}`);
    }

    const updated = await api.getCurrentUserProfile(uid);
    if (!updated) throw new Error('Profile not found.');
    return { user: updated };
  },

  lookupUsers: async (q: string): Promise<{ users: UserProfile[] }> => {
    const uid = requireUid();
    const cleaned = normalizeUsername(q).replace(/^@/, '').split('#')[0];
    if (!USERNAME_REGEX.test(cleaned)) {
      return { users: [] };
    }
    try {
      const snap = await getDoc(doc(db, 'usernames', cleaned));
      if (!snap.exists()) return { users: [] };
      const targetUid = String((snap.data() as { uid?: string }).uid ?? '');
      if (!targetUid || targetUid === uid) return { users: [] };
      const profile = await fetchPublicProfile(targetUid);
      return { users: profile ? [profile] : [] };
    } catch {
      return { users: [] };
    }
  },

  sendFriendRequest: async (handle: string, note?: string) => {
    const uid = requireUid();
    const parsed = parseFriendHandle(handle);
    if (!parsed) {
      throw new Error('INVALID_HANDLE');
    }

    let usernameSnap;
    try {
      usernameSnap = await getDoc(doc(db, 'usernames', parsed.username));
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `usernames/${parsed.username}`);
    }
    if (!usernameSnap.exists()) {
      throw new Error('USER_NOT_FOUND');
    }

    const targetData = usernameSnap.data() as Record<string, unknown>;
    if (parsed.tag && String(targetData.tag) !== parsed.tag) {
      throw new Error('TAG_MISMATCH');
    }

    const targetId = String(targetData.uid);
    if (targetId === uid) {
      throw new Error('SELF_FRIEND');
    }

    const participantIds = [uid, targetId].sort();
    const relationId = participantIds.join('__');
    const relRef = doc(db, 'friends', relationId);

    let existingSnap;
    try {
      existingSnap = await getDoc(relRef);
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `friends/${relationId}`);
    }

    if (existingSnap.exists()) {
      const existing = existingSnap.data() as Record<string, unknown>;
      if (existing.state === 'blocked') {
        throw new Error('USER_BLOCKED');
      }
      if (existing.state === 'accepted') {
        throw new Error('ALREADY_FRIENDS');
      }
      if (existing.requesterId === uid) {
        throw new Error('REQUEST_ALREADY_SENT');
      }
      try {
        await updateDoc(relRef, {
          state: 'accepted',
          blockedBy: null,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `friends/${relationId}`);
      }
      return { ok: true, autoAccepted: true };
    }

    const cleanNote = typeof note === 'string' ? note.trim().slice(0, 120) : '';
    try {
      await setDoc(relRef, {
        id: relationId,
        participantIds,
        requesterId: uid,
        recipientId: targetId,
        state: 'pending',
        blockedBy: null,
        note: cleanNote,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `friends/${relationId}`);
    }
    return { ok: true };
  },

  acceptFriendRequest: async (id: string) => {
    requireUid();
    try {
      await updateDoc(doc(db, 'friends', id), {
        state: 'accepted',
        blockedBy: null,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `friends/${id}`);
    }
    return { ok: true };
  },

  blockUser: async (targetUserId: string) => {
    const uid = requireUid();
    if (targetUserId === uid) throw new Error('Cannot block yourself.');
    const participantIds = [uid, targetUserId].sort();
    const relationId = participantIds.join('__');
    const relRef = doc(db, 'friends', relationId);
    try {
      const snap = await getDoc(relRef);
      if (snap.exists()) {
        await updateDoc(relRef, {
          state: 'blocked',
          blockedBy: uid,
          requesterId: uid,
          recipientId: targetUserId,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(relRef, {
          id: relationId,
          participantIds,
          requesterId: uid,
          recipientId: targetUserId,
          state: 'blocked',
          blockedBy: uid,
          note: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `friends/${relationId}`);
    }
    return { ok: true };
  },

  removeFriend: async (id: string) => {
    requireUid();
    try {
      await deleteDoc(doc(db, 'friends', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `friends/${id}`);
    }
    return { ok: true };
  },

  subscribeFriends: (
    uid: string,
    onData: (friends: FriendRelation[]) => void,
    onError: (err: Error) => void
  ): Unsubscribe => {
    const path = 'friends';
    let latestDocs: Record<string, unknown>[] = [];
    let hasSnapshot = false;

    const buildAndEmit = (profiles?: Map<string, UserProfile>) => {
      if (!hasSnapshot) return;
      const list: FriendRelation[] = [];
      for (const d of latestDocs) {
        const parts = Array.isArray(d.participantIds) ? d.participantIds.map(String) : [];
        const otherId = parts.find((p) => p !== uid);
        if (!otherId) continue;
        const user = profiles?.get(otherId) ?? profileCache.get(otherId);
        if (!user) continue;

        const rawState = String(d.state ?? 'pending');
        let state: FriendState | null = null;
        if (rawState === 'accepted') {
          state = 'accepted';
        } else if (rawState === 'blocked') {
          if (d.blockedBy === uid) state = 'blocked';
          else continue;
        } else if (rawState === 'pending') {
          state = d.requesterId === uid ? 'pending_outgoing' : 'pending_incoming';
        }

        if (!state) continue;
        list.push({
          id: String(d.id),
          user,
          state,
          note: typeof d.note === 'string' ? d.note : '',
          createdAt: toMillis(d.createdAt),
        });
      }
      onData(list);
    };

    const profileWatcher = createDynamicProfileWatcher(() => {
      buildAndEmit();
    });

    const q = query(
      collection(db, path),
      where('participantIds', 'array-contains', uid),
      limit(100)
    );
    const unsubFriends = onSnapshot(
      q,
      async (snapshot) => {
        latestDocs = snapshot.docs.map((d) => d.data() as Record<string, unknown>);
        hasSnapshot = true;
        const otherUids = latestDocs
          .map((d) => {
            const parts = Array.isArray(d.participantIds) ? d.participantIds.map(String) : [];
            return parts.find((p) => p !== uid) ?? '';
          })
          .filter(Boolean);

        profileWatcher.sync(otherUids);
        const profiles = await fetchPublicProfiles(otherUids);
        buildAndEmit(profiles);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (err) {
          onError(err instanceof Error ? err : new Error(String(err)));
        }
      }
    );

    return () => {
      unsubFriends();
      profileWatcher.dispose();
    };
  },

  createDM: async (payload: {
    participantIds: string[];
    name?: string;
    forceGroup?: boolean;
  }): Promise<{ dm: DMThread }> => {
    const uid = requireUid();
    const uniqueOthers = Array.from(new Set(payload.participantIds.filter((id) => id && id !== uid)));
    if (uniqueOthers.length === 0) {
      throw new Error('Select at least one user.');
    }

    // Require accepted friendship with every participant before starting a DM or Group DM
    for (const otherId of uniqueOthers) {
      const relationId = [uid, otherId].sort().join('__');
      let relSnap;
      try {
        relSnap = await getDoc(doc(db, 'friends', relationId));
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, `friends/${relationId}`);
      }
      if (!relSnap.exists()) {
        throw new Error('DM_REQUIRES_FRIEND');
      }
      const relState = String(relSnap.data()?.state ?? '');
      if (relState === 'pending') {
        throw new Error('DM_REQUIRES_FRIEND_PENDING');
      }
      if (relState === 'blocked') {
        throw new Error('DM_BLOCKED');
      }
      if (relState !== 'accepted') {
        throw new Error('DM_REQUIRES_FRIEND');
      }
    }

    const isGroup = uniqueOthers.length > 1 || Boolean(payload.forceGroup);
    const allParticipants = [uid, ...uniqueOthers].slice(0, 20);
    const sortedParticipants = [...allParticipants].sort();
    const dmId = !isGroup
      ? `dm_${sortedParticipants.join('__')}`
      : crypto.randomUUID();
    const dmRef = doc(db, 'dms', dmId);

    if (!isGroup) {
      let existingSnap;
      try {
        existingSnap = await getDoc(dmRef);
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, `dms/${dmId}`);
      }
      if (existingSnap.exists()) {
        const d = existingSnap.data() as Record<string, unknown>;
        const profiles = await fetchPublicProfiles(allParticipants);
        return {
          dm: {
            id: dmId,
            isGroup: false,
            name: null,
            ownerId: null,
            participants: allParticipants
              .map((id) => profiles.get(id) ?? profileCache.get(id))
              .filter(Boolean) as UserProfile[],
            lastMessageAt: typeof d.lastMessageAt === 'number' ? d.lastMessageAt : Date.now(),
            lastMessagePreview:
              typeof d.lastMessagePreview === 'string' ? d.lastMessagePreview : null,
            unreadCount: 0,
          },
        };
      }
    }

    const groupName = isGroup
      ? typeof payload.name === 'string' && payload.name.trim().length > 0
        ? payload.name.trim().slice(0, 60)
        : null
      : null;

    const nowMs = Date.now();
    try {
      await setDoc(dmRef, {
        id: dmId,
        isGroup,
        name: groupName,
        ownerId: isGroup ? uid : null,
        participantIds: isGroup ? allParticipants : sortedParticipants,
        lastMessageAt: nowMs,
        lastMessagePreview: null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `dms/${dmId}`);
    }

    setDmReadTime(uid, dmId, nowMs);
    const profiles = await fetchPublicProfiles(allParticipants);
    return {
      dm: {
        id: dmId,
        isGroup,
        name: groupName,
        ownerId: isGroup ? uid : null,
        participants: allParticipants
          .map((id) => profiles.get(id) ?? profileCache.get(id))
          .filter(Boolean) as UserProfile[],
        lastMessageAt: nowMs,
        lastMessagePreview: null,
        unreadCount: 0,
      },
    };
  },

  renameGroupDM: async (dmId: string, name: string) => {
    requireUid();
    const clean = name.trim().slice(0, 60) || null;
    try {
      await updateDoc(doc(db, 'dms', dmId), {
        name: clean,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `dms/${dmId}`);
    }
    return { ok: true };
  },

  markDMRead: async (dmId: string) => {
    const uid = auth.currentUser?.uid;
    if (uid) {
      setDmReadTime(uid, dmId, Date.now());
    }
    return { ok: true };
  },

  subscribeDms: (
    uid: string,
    onData: (dms: DMThread[]) => void,
    onError: (err: Error) => void
  ): Unsubscribe => {
    const path = 'dms';
    let latestDocs: Record<string, unknown>[] = [];
    let hasSnapshot = false;

    const buildAndEmit = (profiles?: Map<string, UserProfile>) => {
      if (!hasSnapshot) return;
      const readMap = getDmReadMap(uid);
      const threads: DMThread[] = latestDocs
        .map((d) => {
          const id = String(d.id);
          const pIds = Array.isArray(d.participantIds) ? d.participantIds.map(String) : [];
          const lastMessageAt =
            typeof d.lastMessageAt === 'number' ? d.lastMessageAt : toMillis(d.createdAt);
          const lastRead = readMap[id] ?? 0;
          const hasUnread = Boolean(d.lastMessagePreview) && lastMessageAt > lastRead;
          return {
            id,
            isGroup: Boolean(d.isGroup),
            name: typeof d.name === 'string' ? d.name : null,
            ownerId: typeof d.ownerId === 'string' ? d.ownerId : null,
            participants: pIds
              .map((pid) => profiles?.get(pid) ?? profileCache.get(pid))
              .filter(Boolean) as UserProfile[],
            lastMessageAt,
            lastMessagePreview:
              typeof d.lastMessagePreview === 'string' ? d.lastMessagePreview : null,
            unreadCount: hasUnread ? 1 : 0,
          };
        })
        .sort((a, b) => b.lastMessageAt - a.lastMessageAt);

      onData(threads);
    };

    const profileWatcher = createDynamicProfileWatcher(() => {
      buildAndEmit();
    });

    const q = query(
      collection(db, path),
      where('participantIds', 'array-contains', uid),
      limit(50)
    );
    const unsubDms = onSnapshot(
      q,
      async (snapshot) => {
        latestDocs = snapshot.docs.map((d) => d.data() as Record<string, unknown>);
        hasSnapshot = true;
        const allUids = latestDocs.flatMap((d) =>
          Array.isArray(d.participantIds) ? d.participantIds.map(String) : []
        );
        profileWatcher.sync(allUids);
        const profiles = await fetchPublicProfiles(allUids);
        buildAndEmit(profiles);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (err) {
          onError(err instanceof Error ? err : new Error(String(err)));
        }
      }
    );

    return () => {
      unsubDms();
      profileWatcher.dispose();
    };
  },

  discoverRealms: async (): Promise<{ realms: Realm[] }> => {
    const path = 'realms';
    try {
      const snap = await getDocs(
        query(collection(db, path), where('isPublic', '==', true), limit(25))
      );
      const realms = snap.docs.map((d) => {
        const r = d.data() as Record<string, unknown>;
        return {
          id: String(r.id ?? d.id),
          name: String(r.name ?? 'Realm'),
          iconColor: typeof r.iconColor === 'string' ? r.iconColor : '#5865F2',
          iconUrl: typeof r.iconUrl === 'string' ? r.iconUrl : null,
          bannerUrl: typeof r.bannerUrl === 'string' ? r.bannerUrl : null,
          inviteCode: String(r.inviteCode ?? ''),
          ownerId: String(r.ownerId ?? ''),
          isPublic: typeof r.isPublic === 'boolean' ? r.isPublic : true,
          createdAt: toMillis(r.createdAt),
          channels: [],
          members: [],
        } satisfies Realm;
      });
      return { realms };
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },

  getRealms: async (): Promise<{ realms: Realm[] }> => {
    const uid = requireUid();
    const indexPath = `users_private/${uid}/realms`;
    let idxSnap;
    try {
      idxSnap = await getDocs(query(collection(db, 'users_private', uid, 'realms'), limit(50)));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, indexPath);
    }
    const realmIds = idxSnap.docs.map((d) => String((d.data() as { realmId?: string }).realmId ?? d.id));
    const hydrated = await Promise.all(realmIds.map((rid) => hydrateRealm(rid)));
    return {
      realms: hydrated
        .filter((r): r is Realm => Boolean(r))
        .sort((a, b) => a.createdAt - b.createdAt),
    };
  },

  subscribeRealms: (
    uid: string,
    onData: (realms: Realm[]) => void,
    onError: (err: Error) => void
  ): Unsubscribe => {
    const path = `users_private/${uid}/realms`;
    const subListeners = new Map<string, Unsubscribe[]>();
    const realmsMap = new Map<string, Realm>();

    const emit = () => {
      onData(Array.from(realmsMap.values()).sort((a, b) => a.createdAt - b.createdAt));
    };

    const syncProfileWatcher = () => {
      const allMemberIds: string[] = [];
      for (const realm of realmsMap.values()) {
        for (const member of realm.members) {
          if (member.userId) allMemberIds.push(member.userId);
        }
      }
      memberProfileWatcher.sync(allMemberIds);
    };

    const memberProfileWatcher = createDynamicProfileWatcher(() => {
      let changed = false;
      for (const [realmId, realm] of realmsMap.entries()) {
        const updatedMembers = realm.members.map((member) => {
          const fresh = profileCache.get(member.userId);
          if (fresh && fresh !== member.user) {
            changed = true;
            return { ...member, user: fresh };
          }
          return member;
        });
        if (changed) {
          realmsMap.set(realmId, { ...realm, members: updatedMembers });
        }
      }
      if (changed) emit();
    });

    const syncRealmSubs = (realmIds: string[]) => {
      const nextSet = new Set(realmIds);
      for (const [existingId, unsubs] of subListeners.entries()) {
        if (!nextSet.has(existingId)) {
          unsubs.forEach((u) => u());
          subListeners.delete(existingId);
          realmsMap.delete(existingId);
        }
      }

      for (const realmId of realmIds) {
        if (subListeners.has(realmId)) continue;
        const unsubs: Unsubscribe[] = [];

        unsubs.push(
          onSnapshot(
            doc(db, 'realms', realmId),
            (snap) => {
              if (!snap.exists()) return;
              const r = snap.data() as Record<string, unknown>;
              const prev = realmsMap.get(realmId);
              realmsMap.set(realmId, {
                id: String(r.id ?? realmId),
                name: String(r.name ?? 'Realm'),
                iconColor: typeof r.iconColor === 'string' ? r.iconColor : '#5865F2',
                iconUrl: typeof r.iconUrl === 'string' ? r.iconUrl : null,
                bannerUrl: typeof r.bannerUrl === 'string' ? r.bannerUrl : null,
                inviteCode: String(r.inviteCode ?? ''),
                ownerId: String(r.ownerId ?? ''),
                isPublic: typeof r.isPublic === 'boolean' ? r.isPublic : true,
                createdAt: toMillis(r.createdAt),
                channels: prev?.channels ?? [],
                members: prev?.members ?? [],
                roles: prev?.roles ?? [],
              });
              syncProfileWatcher();
              emit();
            },
            () => {
              // Ignore transient realm doc errors
            }
          )
        );

        unsubs.push(
          onSnapshot(
            query(collection(db, 'realms', realmId, 'channels'), orderBy('position', 'asc'), limit(50)),
            (snap) => {
              const channels: RealmChannel[] = snap.docs.map((d) => {
                const c = d.data() as Record<string, unknown>;
                const chId = String(c.id ?? d.id);
                channelToRealmMap.set(chId, realmId);
                return {
                  id: chId,
                  realmId,
                  name: String(c.name ?? 'general'),
                  topic: String(c.topic ?? ''),
                  type: 'text',
                  category: String(c.category ?? 'Text Channels'),
                  position: typeof c.position === 'number' ? c.position : 0,
                };
              });
              const prev = realmsMap.get(realmId);
              if (prev) {
                realmsMap.set(realmId, { ...prev, channels });
                emit();
              }
            },
            () => {
              // Ignore if member was removed/kicked
            }
          )
        );

        unsubs.push(
          onSnapshot(
            query(collection(db, 'realms', realmId, 'roles'), orderBy('position', 'asc'), limit(50)),
            (snap) => {
              const roles: RealmRole[] = snap.docs.map((d) => {
                const rd = d.data() as Record<string, unknown>;
                return {
                  id: String(rd.id ?? d.id),
                  realmId,
                  name: String(rd.name ?? 'Role'),
                  color: typeof rd.color === 'string' && isValidHexColor(rd.color) ? rd.color : '#99AAB5',
                  position: typeof rd.position === 'number' ? rd.position : 0,
                  permissions: sanitizeRolePermissions(rd.permissions),
                  createdAt: toMillis(rd.createdAt),
                };
              });
              const prev = realmsMap.get(realmId);
              if (prev) {
                realmsMap.set(realmId, { ...prev, roles });
                emit();
              }
            },
            () => {
              // Ignore if member was removed/kicked
            }
          )
        );

        unsubs.push(
          onSnapshot(
            query(collection(db, 'realms', realmId, 'members'), limit(100)),
            async (snap) => {
              const memberDocs = snap.docs.map((d) => d.data() as Record<string, unknown>);
              if (!memberDocs.some((m) => String(m.userId ?? '') === uid)) {
                realmsMap.delete(realmId);
                emit();
                void deleteDoc(doc(db, 'users_private', uid, 'realms', realmId)).catch(() => {});
                return;
              }
              const profiles = await fetchPublicProfiles(memberDocs.map((m) => String(m.userId ?? '')));
              const members: RealmMember[] = memberDocs.map((m) => {
                const mUid = String(m.userId ?? '');
                const roleRaw = String(m.role ?? 'member');
                const role: RealmMember['role'] =
                  roleRaw === 'owner' || roleRaw === 'admin' ? roleRaw : 'member';
                const roleIds = Array.isArray(m.roleIds) ? m.roleIds.map(String) : [];
                const permissions = sanitizeRolePermissions(m.permissions);
                const user =
                  profiles.get(mUid) ?? {
                    id: mUid,
                    username: 'member',
                    tag: '0000',
                    displayName: 'Member',
                    avatarColor: '#5865F2',
                    avatarUrl: null,
                    bannerUrl: null,
                    bannerColor: null,
                    bio: '',
                    status: 'offline',
                    effectiveStatus: 'offline',
                    muted: false,
                    deafened: false,
                    soundPack: 'obsidian',
                    createdAt: Date.now(),
                  };
                return { userId: mUid, role, roleIds, permissions, user };
              });
              const prev = realmsMap.get(realmId);
              if (prev) {
                realmsMap.set(realmId, { ...prev, members });
                syncProfileWatcher();
                emit();
              }
            },
            () => {
              realmsMap.delete(realmId);
              emit();
              void deleteDoc(doc(db, 'users_private', uid, 'realms', realmId)).catch(() => {});
            }
          )
        );

        subListeners.set(realmId, unsubs);
      }

      syncProfileWatcher();
      if (realmIds.length === 0) emit();
    };

    const unsubRoot = onSnapshot(
      query(collection(db, 'users_private', uid, 'realms'), limit(50)),
      async (snapshot) => {
        const ids = snapshot.docs.map((d) =>
          String((d.data() as { realmId?: string }).realmId ?? d.id)
        );
        await Promise.all(
          ids.map(async (id) => {
            if (!realmsMap.has(id)) {
              const hydrated = await hydrateRealm(id);
              if (hydrated) realmsMap.set(id, hydrated);
            }
          })
        );
        syncRealmSubs(ids);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (err) {
          onError(err instanceof Error ? err : new Error(String(err)));
        }
      }
    );

    return () => {
      unsubRoot();
      memberProfileWatcher.dispose();
      for (const unsubs of subListeners.values()) {
        unsubs.forEach((u) => u());
      }
      subListeners.clear();
    };
  },

  createRealm: async (payload: {
    name: string;
    iconColor?: string;
    iconUrl?: string | null;
    bannerUrl?: string | null;
    template?: string;
    topicChannel?: string;
  }): Promise<{ realm: Realm }> => {
    const uid = requireUid();
    const check = validateRealmName(payload.name);
    if (!check.ok) throw new Error(check.error);

    const me =
      profileCache.get(uid) ?? (await fetchPublicProfile(uid));
    if (!me) throw new Error('User profile not found.');

    const realmId = crypto.randomUUID();
    const generalId = crypto.randomUUID();
    const welcomeMsgId = crypto.randomUUID();
    const inviteCode = makeInviteCode();
    const iconColor =
      payload.iconColor && isValidHexColor(payload.iconColor)
        ? payload.iconColor
        : AVATAR_PALETTE[Math.floor(Math.random() * AVATAR_PALETTE.length)];
    const iconUrl =
      payload.iconUrl && isValidUploadUrl(payload.iconUrl) ? payload.iconUrl : null;
    const bannerUrl =
      payload.bannerUrl && isValidUploadUrl(payload.bannerUrl) ? payload.bannerUrl : null;

    const batch = writeBatch(db);
    batch.set(doc(db, 'realms', realmId), {
      id: realmId,
      name: check.name,
      iconColor,
      iconUrl,
      bannerUrl,
      inviteCode,
      ownerId: uid,
      isPublic: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'realms', realmId, 'members', uid), {
      userId: uid,
      role: 'owner',
      joinedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users_private', uid, 'realms', realmId), {
      realmId,
      role: 'owner',
      joinedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'realms', realmId, 'channels', generalId), {
      id: generalId,
      realmId,
      name: 'general',
      topic: `${check.name} — main chat`,
      type: 'text',
      category: 'Text Channels',
      position: 0,
      createdAt: serverTimestamp(),
    });

    const topicSlug = payload.topicChannel ? sanitizeChannelSlug(payload.topicChannel) : '';
    if (topicSlug && topicSlug !== 'general') {
      const topicId = crypto.randomUUID();
      batch.set(doc(db, 'realms', realmId, 'channels', topicId), {
        id: topicId,
        realmId,
        name: topicSlug,
        topic: `${topicSlug} discussions`,
        type: 'text',
        category: 'Text Channels',
        position: 1,
        createdAt: serverTimestamp(),
      });
      channelToRealmMap.set(topicId, realmId);
    }

    batch.set(doc(db, 'realms', realmId, 'channels', generalId, 'messages', welcomeMsgId), {
      id: welcomeMsgId,
      authorId: uid,
      authorName: me.displayName,
      authorUsername: me.username,
      authorAvatarColor: me.avatarColor,
      authorAvatarUrl: me.avatarUrl,
      content: 'Sunucular için sesli aramayı şu an geliştiriyoruz. İyi eğlenceler!',
      attachmentUrl: null,
      isSystem: true,
      replyToId: null,
      replyPreview: null,
      pinned: false,
      reactions: {},
      editedAt: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    channelToRealmMap.set(generalId, realmId);

    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `realms/${realmId}`);
    }

    const realm = await hydrateRealm(realmId);
    if (!realm) throw new Error('Failed to load newly created realm.');
    return { realm };
  },

  updateRealm: async (
    realmId: string,
    payload: {
      name?: string;
      iconColor?: string;
      iconUrl?: string | null;
      bannerUrl?: string | null;
      isPublic?: boolean;
    }
  ): Promise<{ realm: Realm }> => {
    requireUid();
    const patch: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (typeof payload.name === 'string') {
      const check = validateRealmName(payload.name);
      if (!check.ok) throw new Error(check.error);
      patch.name = check.name;
    }
    if (typeof payload.iconColor === 'string' && isValidHexColor(payload.iconColor)) {
      patch.iconColor = payload.iconColor;
    }
    if (payload.iconUrl === null) {
      patch.iconUrl = null;
    } else if (typeof payload.iconUrl === 'string' && isValidUploadUrl(payload.iconUrl)) {
      patch.iconUrl = payload.iconUrl;
    }
    if (payload.bannerUrl === null) {
      patch.bannerUrl = null;
    } else if (typeof payload.bannerUrl === 'string' && isValidUploadUrl(payload.bannerUrl)) {
      patch.bannerUrl = payload.bannerUrl;
    }
    if (typeof payload.isPublic === 'boolean') {
      patch.isPublic = payload.isPublic;
    }

    try {
      await updateDoc(doc(db, 'realms', realmId), patch);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `realms/${realmId}`);
    }

    const realm = await hydrateRealm(realmId);
    if (!realm) throw new Error('Realm not found.');
    return { realm };
  },

  joinRealm: async (inviteCode: string): Promise<{ realm: Realm }> => {
    const uid = requireUid();
    const cleaned = inviteCode.trim().toUpperCase().replace(/^REALMS\.GG\//, '');
    if (!cleaned) throw new Error('Enter a valid invite code.');

    let realmSnap;
    try {
      realmSnap = await getDocs(
        query(
          collection(db, 'realms'),
          where('isPublic', '==', true),
          where('inviteCode', '==', cleaned),
          limit(1)
        )
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'realms');
    }

    if (realmSnap.empty) {
      throw new Error('Invite code not found or expired.');
    }

    const realmId = realmSnap.docs[0].id;
    const memberRef = doc(db, 'realms', realmId, 'members', uid);
    const existingMember = await getDoc(memberRef);
    if (!existingMember.exists()) {
      const batch = writeBatch(db);
      batch.set(memberRef, {
        userId: uid,
        role: 'member',
        joinedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'users_private', uid, 'realms', realmId), {
        realmId,
        role: 'member',
        joinedAt: serverTimestamp(),
      });
      try {
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `realms/${realmId}/members/${uid}`);
      }
    }

    const realm = await hydrateRealm(realmId);
    if (!realm) throw new Error('Failed to join realm.');
    return { realm };
  },

  createChannel: async (
    realmId: string,
    payload: {
      name: string;
      type: ChannelType;
      topic?: string;
      category?: string;
    }
  ): Promise<{ realm: Realm; channelId: string }> => {
    requireUid();
    const slug = sanitizeChannelSlug(payload.name);
    if (!slug) throw new Error('INVALID_CHANNEL_NAME');

    const channelId = crypto.randomUUID();
    const existingChannels = await getDocs(
      query(collection(db, 'realms', realmId, 'channels'), limit(50))
    );
    const nextPos = existingChannels.size;

    try {
      await setDoc(doc(db, 'realms', realmId, 'channels', channelId), {
        id: channelId,
        realmId,
        name: slug,
        topic: typeof payload.topic === 'string' ? payload.topic.trim().slice(0, 180) : '',
        type: 'text',
        category:
          typeof payload.category === 'string' && payload.category.trim()
            ? payload.category.trim().slice(0, 40)
            : 'Text Channels',
        position: nextPos,
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.CREATE,
        `realms/${realmId}/channels/${channelId}`
      );
    }

    channelToRealmMap.set(channelId, realmId);
    const realm = await hydrateRealm(realmId);
    if (!realm) throw new Error('Realm not found.');
    return { realm, channelId };
  },

  updateChannel: async (
    realmId: string,
    channelId: string,
    payload: {
      name?: string;
      topic?: string;
      category?: string;
      position?: number;
    }
  ): Promise<{ realm: Realm }> => {
    requireUid();
    const patch: Record<string, unknown> = {};

    if (typeof payload.name === 'string') {
      const slug = sanitizeChannelSlug(payload.name);
      if (!slug) throw new Error('INVALID_CHANNEL_NAME');
      patch.name = slug;
    }
    if (typeof payload.topic === 'string') {
      patch.topic = payload.topic.trim().slice(0, 180);
    }
    if (typeof payload.category === 'string') {
      const trimmedCat = payload.category.trim().slice(0, 40);
      if (!trimmedCat) throw new Error('INVALID_CATEGORY_NAME');
      patch.category = trimmedCat;
    }
    if (typeof payload.position === 'number' && Number.isFinite(payload.position)) {
      patch.position = Math.max(0, Math.min(1000, Math.round(payload.position)));
    }

    if (Object.keys(patch).length > 0) {
      try {
        await updateDoc(doc(db, 'realms', realmId, 'channels', channelId), patch);
      } catch (error) {
        handleFirestoreError(
          error,
          OperationType.UPDATE,
          `realms/${realmId}/channels/${channelId}`
        );
      }
    }

    const realm = await hydrateRealm(realmId);
    if (!realm) throw new Error('Realm not found.');
    return { realm };
  },

  deleteChannel: async (realmId: string, channelId: string): Promise<{ ok: true; realm: Realm }> => {
    requireUid();
    let existingChannels;
    try {
      existingChannels = await getDocs(
        query(collection(db, 'realms', realmId, 'channels'), limit(50))
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, `realms/${realmId}/channels`);
    }

    if (existingChannels.size <= 1) {
      throw new Error('LAST_CHANNEL_CANNOT_DELETE');
    }

    try {
      await deleteDoc(doc(db, 'realms', realmId, 'channels', channelId));
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.DELETE,
        `realms/${realmId}/channels/${channelId}`
      );
    }

    channelToRealmMap.delete(channelId);
    const realm = await hydrateRealm(realmId);
    if (!realm) throw new Error('Realm not found.');
    return { ok: true, realm };
  },

  renameCategory: async (
    realmId: string,
    oldCategory: string,
    newCategory: string
  ): Promise<{ realm: Realm }> => {
    requireUid();
    const trimmed = newCategory.trim().slice(0, 40);
    if (!trimmed) throw new Error('INVALID_CATEGORY_NAME');

    if (trimmed === oldCategory) {
      const realm = await hydrateRealm(realmId);
      if (!realm) throw new Error('Realm not found.');
      return { realm };
    }

    let existingChannels;
    try {
      existingChannels = await getDocs(
        query(collection(db, 'realms', realmId, 'channels'), limit(50))
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, `realms/${realmId}/channels`);
    }

    const matching = existingChannels.docs.filter(
      (d) => ((d.data().category as string) || 'Text Channels') === oldCategory
    );

    if (matching.length > 0) {
      const batch = writeBatch(db);
      for (const chDoc of matching) {
        batch.update(chDoc.ref, { category: trimmed });
      }
      try {
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `realms/${realmId}/channels`);
      }
    }

    const realm = await hydrateRealm(realmId);
    if (!realm) throw new Error('Realm not found.');
    return { realm };
  },

  deleteCategory: async (
    realmId: string,
    categoryName: string,
    mode: 'move' | 'delete-channels',
    targetCategory?: string
  ): Promise<{ realm: Realm }> => {
    requireUid();
    let existingChannels;
    try {
      existingChannels = await getDocs(
        query(collection(db, 'realms', realmId, 'channels'), limit(50))
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, `realms/${realmId}/channels`);
    }

    const matching = existingChannels.docs.filter(
      (d) => ((d.data().category as string) || 'Text Channels') === categoryName
    );
    const others = existingChannels.docs.filter(
      (d) => ((d.data().category as string) || 'Text Channels') !== categoryName
    );

    if (matching.length > 0) {
      const batch = writeBatch(db);
      if (mode === 'delete-channels') {
        if (others.length < 1) {
          throw new Error('LAST_CHANNEL_CANNOT_DELETE');
        }
        for (const chDoc of matching) {
          batch.delete(chDoc.ref);
          channelToRealmMap.delete(chDoc.id);
        }
        try {
          await batch.commit();
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, `realms/${realmId}/channels`);
        }
      } else {
        const cleanedTarget = targetCategory?.trim().slice(0, 40);
        let dest = cleanedTarget && cleanedTarget !== categoryName ? cleanedTarget : '';
        if (!dest && others.length > 0) {
          dest = ((others[0].data().category as string) || 'Text Channels').slice(0, 40);
        }
        if (!dest && categoryName !== 'Text Channels') {
          dest = 'Text Channels';
        }
        if (!dest || dest === categoryName) {
          throw new Error('CATEGORY_NO_TARGET');
        }
        for (const chDoc of matching) {
          batch.update(chDoc.ref, { category: dest });
        }
        try {
          await batch.commit();
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, `realms/${realmId}/channels`);
        }
      }
    }

    const realm = await hydrateRealm(realmId);
    if (!realm) throw new Error('Realm not found.');
    return { realm };
  },

  createRole: async (
    realmId: string,
    payload: {
      name: string;
      color?: string;
      permissions?: RealmPermission[];
    }
  ): Promise<{ realm: Realm; roleId: string }> => {
    requireUid();
    const trimmed = payload.name.trim().slice(0, 32);
    if (!trimmed) throw new Error('INVALID_ROLE_NAME');

    const color =
      payload.color && isValidHexColor(payload.color) ? payload.color : ROLE_COLOR_PALETTE[0];
    const permissions = sanitizeRolePermissions(payload.permissions);

    let existingRoles;
    try {
      existingRoles = await getDocs(query(collection(db, 'realms', realmId, 'roles'), limit(50)));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, `realms/${realmId}/roles`);
    }

    const roleId = crypto.randomUUID();
    const position = Math.min(1000, existingRoles.size);

    try {
      await setDoc(doc(db, 'realms', realmId, 'roles', roleId), {
        id: roleId,
        realmId,
        name: trimmed,
        color,
        position,
        permissions,
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `realms/${realmId}/roles/${roleId}`);
    }

    const realm = await hydrateRealm(realmId);
    if (!realm) throw new Error('Realm not found.');
    return { realm, roleId };
  },

  updateRole: async (
    realmId: string,
    roleId: string,
    payload: {
      name?: string;
      color?: string;
      position?: number;
      permissions?: RealmPermission[];
    }
  ): Promise<{ realm: Realm }> => {
    requireUid();
    const patch: Record<string, unknown> = {};

    if (typeof payload.name === 'string') {
      const trimmed = payload.name.trim().slice(0, 32);
      if (!trimmed) throw new Error('INVALID_ROLE_NAME');
      patch.name = trimmed;
    }
    if (typeof payload.color === 'string' && isValidHexColor(payload.color)) {
      patch.color = payload.color;
    }
    if (typeof payload.position === 'number' && Number.isFinite(payload.position)) {
      patch.position = Math.max(0, Math.min(1000, Math.round(payload.position)));
    }
    let nextPermissions: RealmPermission[] | undefined;
    if (Array.isArray(payload.permissions)) {
      nextPermissions = sanitizeRolePermissions(payload.permissions);
      patch.permissions = nextPermissions;
    }

    if (Object.keys(patch).length > 0) {
      try {
        await updateDoc(doc(db, 'realms', realmId, 'roles', roleId), patch);
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `realms/${realmId}/roles/${roleId}`);
      }
    }

    if (nextPermissions !== undefined) {
      const [rolesSnap, membersSnap] = await Promise.all([
        getDocs(query(collection(db, 'realms', realmId, 'roles'), limit(50))),
        getDocs(query(collection(db, 'realms', realmId, 'members'), limit(100))),
      ]);
      const allRoles: RealmRole[] = rolesSnap.docs.map((d) => {
        const rd = d.data() as Record<string, unknown>;
        return {
          id: String(rd.id ?? d.id),
          realmId,
          name: String(rd.name ?? 'Role'),
          color: typeof rd.color === 'string' ? rd.color : '#99AAB5',
          position: typeof rd.position === 'number' ? rd.position : 0,
          permissions: sanitizeRolePermissions(rd.permissions),
          createdAt: toMillis(rd.createdAt),
        };
      });

      const batch = writeBatch(db);
      let hasUpdates = false;
      for (const mDoc of membersSnap.docs) {
        const mData = mDoc.data() as Record<string, unknown>;
        if (String(mData.role ?? '') === 'owner') continue;
        const mRoleIds = Array.isArray(mData.roleIds) ? mData.roleIds.map(String) : [];
        if (mRoleIds.includes(roleId)) {
          const computed = computePermissionsForRoleIds(mRoleIds, allRoles);
          batch.update(mDoc.ref, { permissions: computed });
          hasUpdates = true;
        }
      }
      if (hasUpdates) {
        try {
          await batch.commit();
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, `realms/${realmId}/members`);
        }
      }
    }

    const realm = await hydrateRealm(realmId);
    if (!realm) throw new Error('Realm not found.');
    return { realm };
  },

  deleteRole: async (realmId: string, roleId: string): Promise<{ realm: Realm }> => {
    requireUid();
    const [rolesSnap, membersSnap] = await Promise.all([
      getDocs(query(collection(db, 'realms', realmId, 'roles'), limit(50))),
      getDocs(query(collection(db, 'realms', realmId, 'members'), limit(100))),
    ]);

    const remainingRoles: RealmRole[] = rolesSnap.docs
      .filter((d) => d.id !== roleId)
      .map((d) => {
        const rd = d.data() as Record<string, unknown>;
        return {
          id: String(rd.id ?? d.id),
          realmId,
          name: String(rd.name ?? 'Role'),
          color: typeof rd.color === 'string' ? rd.color : '#99AAB5',
          position: typeof rd.position === 'number' ? rd.position : 0,
          permissions: sanitizeRolePermissions(rd.permissions),
          createdAt: toMillis(rd.createdAt),
        };
      });

    const batch = writeBatch(db);
    batch.delete(doc(db, 'realms', realmId, 'roles', roleId));

    for (const mDoc of membersSnap.docs) {
      const mData = mDoc.data() as Record<string, unknown>;
      if (String(mData.role ?? '') === 'owner') continue;
      const mRoleIds = Array.isArray(mData.roleIds) ? mData.roleIds.map(String) : [];
      if (mRoleIds.includes(roleId)) {
        const nextRoleIds = mRoleIds.filter((id) => id !== roleId);
        const computed = computePermissionsForRoleIds(nextRoleIds, remainingRoles);
        batch.update(mDoc.ref, { roleIds: nextRoleIds, permissions: computed });
      }
    }

    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `realms/${realmId}/roles/${roleId}`);
    }

    const realm = await hydrateRealm(realmId);
    if (!realm) throw new Error('Realm not found.');
    return { realm };
  },

  updateMemberRoles: async (
    realmId: string,
    targetUserId: string,
    roleIds: string[]
  ): Promise<{ realm: Realm }> => {
    requireUid();
    const rolesSnap = await getDocs(query(collection(db, 'realms', realmId, 'roles'), limit(50)));
    const allRoles: RealmRole[] = rolesSnap.docs.map((d) => {
      const rd = d.data() as Record<string, unknown>;
      return {
        id: String(rd.id ?? d.id),
        realmId,
        name: String(rd.name ?? 'Role'),
        color: typeof rd.color === 'string' ? rd.color : '#99AAB5',
        position: typeof rd.position === 'number' ? rd.position : 0,
        permissions: sanitizeRolePermissions(rd.permissions),
        createdAt: toMillis(rd.createdAt),
      };
    });
    const validIdsSet = new Set(allRoles.map((r) => r.id));
    const cleanRoleIds = Array.from(new Set(roleIds.filter((id) => validIdsSet.has(id)))).slice(0, 20);
    const permissions = computePermissionsForRoleIds(cleanRoleIds, allRoles);

    try {
      await updateDoc(doc(db, 'realms', realmId, 'members', targetUserId), {
        roleIds: cleanRoleIds,
        permissions,
      });
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.UPDATE,
        `realms/${realmId}/members/${targetUserId}`
      );
    }

    const realm = await hydrateRealm(realmId);
    if (!realm) throw new Error('Realm not found.');
    return { realm };
  },

  kickMember: async (realmId: string, targetUserId: string): Promise<{ realm: Realm }> => {
    requireUid();
    const realmSnap = await getDoc(doc(db, 'realms', realmId));
    if (realmSnap.exists() && String(realmSnap.data().ownerId ?? '') === targetUserId) {
      throw new Error('CANNOT_KICK_OWNER');
    }
    try {
      await deleteDoc(doc(db, 'realms', realmId, 'members', targetUserId));
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.DELETE,
        `realms/${realmId}/members/${targetUserId}`
      );
    }
    const realm = await hydrateRealm(realmId);
    if (!realm) throw new Error('Realm not found.');
    return { realm };
  },

  leaveRealm: async (realmId: string) => {
    const uid = requireUid();
    const batch = writeBatch(db);
    batch.delete(doc(db, 'users_private', uid, 'realms', realmId));
    batch.delete(doc(db, 'realms', realmId, 'members', uid));
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `realms/${realmId}/members/${uid}`);
    }
    return { ok: true };
  },

  getCachedMessages: (scopeType: 'channel' | 'dm', scopeId: string): ChatMessage[] => {
    return scopeMessagesCache.get(`${scopeType}:${scopeId}`) ?? [];
  },

  subscribeMessages: (
    scopeType: 'channel' | 'dm',
    scopeId: string,
    realmId: string | undefined,
    onData: (messages: ChatMessage[]) => void,
    onError: (err: Error) => void
  ): Unsubscribe => {
    const resolvedRealmId = scopeType === 'channel' ? realmId || channelToRealmMap.get(scopeId) : undefined;
    if (scopeType === 'channel' && !resolvedRealmId) {
      onData([]);
      return () => {};
    }

    const colRef =
      scopeType === 'dm'
        ? collection(db, 'dms', scopeId, 'messages')
        : collection(db, 'realms', resolvedRealmId!, 'channels', scopeId, 'messages');

    const path =
      scopeType === 'dm'
        ? `dms/${scopeId}/messages`
        : `realms/${resolvedRealmId}/channels/${scopeId}/messages`;

    const q = query(colRef, orderBy('createdAt', 'asc'), limitToLast(100));
    let cancelled = false;
    let lastDocs: Record<string, unknown>[] = [];

    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const docs = snapshot.docs.map((d) => d.data() as Record<string, unknown>);
        lastDocs = docs;
        // Emit immediately using embedded author metadata (zero blocking network wait)
        const mapped = docs.map((d) => mapMessageDoc(d, scopeType, scopeId, resolvedRealmId));
        cacheScopeMessages(scopeType, scopeId, mapped);
        onData(mapped);

        const missingAuthorIds = Array.from(
          new Set(
            docs
              .map((d) => String(d.authorId ?? ''))
              .filter((aid) => aid && !profileCache.has(aid))
          )
        );
        if (missingAuthorIds.length > 0) {
          void fetchPublicProfiles(missingAuthorIds).then(() => {
            if (cancelled || lastDocs !== docs) return;
            const refreshed = docs.map((d) => mapMessageDoc(d, scopeType, scopeId, resolvedRealmId));
            cacheScopeMessages(scopeType, scopeId, refreshed);
            onData(refreshed);
          }).catch(() => {
            // Non-fatal: embedded author fields are already rendered
          });
        }
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (err) {
          onError(err instanceof Error ? err : new Error(String(err)));
        }
      }
    );

    return () => {
      cancelled = true;
      unsub();
    };
  },

  loadOlderMessages: async (
    scopeType: 'channel' | 'dm',
    scopeId: string,
    realmId: string | undefined,
    beforeCreatedAtMs: number,
    pageSize = 50
  ): Promise<{ messages: ChatMessage[]; hasMore: boolean }> => {
    const resolvedRealmId =
      scopeType === 'channel' ? realmId || channelToRealmMap.get(scopeId) : undefined;
    if (scopeType === 'channel' && !resolvedRealmId) {
      return { messages: [], hasMore: false };
    }

    const colRef =
      scopeType === 'dm'
        ? collection(db, 'dms', scopeId, 'messages')
        : collection(db, 'realms', resolvedRealmId!, 'channels', scopeId, 'messages');

    const path =
      scopeType === 'dm'
        ? `dms/${scopeId}/messages`
        : `realms/${resolvedRealmId}/channels/${scopeId}/messages`;

    const boundedLimit = Math.max(10, Math.min(100, pageSize));
    const q = query(
      colRef,
      orderBy('createdAt', 'desc'),
      startAfter(Timestamp.fromMillis(beforeCreatedAtMs)),
      limit(boundedLimit)
    );

    let snap;
    try {
      snap = await getDocs(q);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }

    const docs = snap.docs.map((d) => d.data() as Record<string, unknown>);
    const missingAuthorIds = docs
      .map((d) => String(d.authorId ?? ''))
      .filter((aid) => aid && !profileCache.has(aid));
    if (missingAuthorIds.length > 0) {
      await fetchPublicProfiles(missingAuthorIds);
    }

    const mappedAsc = docs
      .map((d) => mapMessageDoc(d, scopeType, scopeId, resolvedRealmId))
      .reverse();

    return {
      messages: mappedAsc,
      hasMore: docs.length >= boundedLimit,
    };
  },

  emitTyping: async (
    scopeType: 'channel' | 'dm',
    scopeId: string,
    realmId: string | undefined,
    user: UserProfile
  ): Promise<void> => {
    const resolvedRealmId = scopeType === 'channel' ? realmId || channelToRealmMap.get(scopeId) : undefined;
    if (scopeType === 'channel' && !resolvedRealmId) return;

    const docRef =
      scopeType === 'dm'
        ? doc(db, 'dms', scopeId, 'typing', user.id)
        : doc(db, 'realms', resolvedRealmId!, 'channels', scopeId, 'typing', user.id);

    try {
      await setDoc(docRef, {
        uid: user.id,
        displayName: user.displayName,
        expiresAt: Date.now() + 3600,
      });
    } catch {
      // Typing indicator failures are non-fatal
    }
  },

  subscribeTyping: (
    scopeType: 'channel' | 'dm',
    scopeId: string,
    realmId: string | undefined,
    myUid: string,
    onData: (users: { userId: string; displayName: string; expiresAt: number }[]) => void
  ): Unsubscribe => {
    const resolvedRealmId = scopeType === 'channel' ? realmId || channelToRealmMap.get(scopeId) : undefined;
    if (scopeType === 'channel' && !resolvedRealmId) {
      onData([]);
      return () => {};
    }

    const colRef =
      scopeType === 'dm'
        ? collection(db, 'dms', scopeId, 'typing')
        : collection(db, 'realms', resolvedRealmId!, 'channels', scopeId, 'typing');

    return onSnapshot(
      query(colRef, limit(20)),
      (snapshot) => {
        const now = Date.now();
        const active = snapshot.docs
          .map((d) => d.data() as { uid: string; displayName: string; expiresAt: number })
          .filter((t) => t.uid !== myUid && t.expiresAt > now)
          .map((t) => ({
            userId: t.uid,
            displayName: t.displayName,
            expiresAt: t.expiresAt,
          }));
        onData(active);
      },
      () => {
        // Ignore transient typing listener errors
      }
    );
  },

  sendMessage: async (payload: {
    scopeType: 'channel' | 'dm';
    scopeId: string;
    realmId?: string;
    content: string;
    attachmentUrl?: string | null;
    replyToId?: string | null;
    replyPreview?: { id: string; authorName: string; content: string } | null;
    messageId?: string;
    authorProfile?: UserProfile;
  }) => {
    const uid = requireUid();
    const attachmentUrl =
      typeof payload.attachmentUrl === 'string' && isValidUploadUrl(payload.attachmentUrl)
        ? payload.attachmentUrl
        : null;
    const check = validateMessageContent(payload.content ?? '', Boolean(attachmentUrl));
    if (!check.ok) throw new Error(check.error);

    const me =
      payload.authorProfile ?? profileCache.get(uid) ?? (await fetchPublicProfile(uid));
    if (!me) throw new Error('User profile not found.');

    const messageId = payload.messageId || crypto.randomUUID();
    const resolvedRealmId =
      payload.scopeType === 'channel'
        ? payload.realmId || channelToRealmMap.get(payload.scopeId)
        : undefined;
    if (payload.scopeType === 'channel' && !resolvedRealmId) {
      throw new Error('Channel realm context missing.');
    }

    const msgRef =
      payload.scopeType === 'dm'
        ? doc(db, 'dms', payload.scopeId, 'messages', messageId)
        : doc(db, 'realms', resolvedRealmId!, 'channels', payload.scopeId, 'messages', messageId);

    const msgDoc = {
      id: messageId,
      authorId: uid,
      authorName: me.displayName,
      authorUsername: me.username,
      authorAvatarColor: me.avatarColor,
      authorAvatarUrl: me.avatarUrl,
      content: check.content,
      attachmentUrl,
      isSystem: false,
      replyToId: payload.replyToId ?? null,
      replyPreview: payload.replyPreview
        ? {
            id: payload.replyPreview.id.slice(0, 128),
            authorName: payload.replyPreview.authorName.slice(0, 32),
            content: payload.replyPreview.content.slice(0, 160),
          }
        : null,
      pinned: false,
      reactions: {},
      editedAt: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      if (payload.scopeType === 'dm') {
        const previewText = (check.content || '📷 Photo').slice(0, 160);
        const nowMs = Date.now();
        const batch = writeBatch(db);
        batch.set(msgRef, msgDoc);
        batch.update(doc(db, 'dms', payload.scopeId), {
          lastMessageAt: nowMs,
          lastMessagePreview: previewText,
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
        setDmReadTime(uid, payload.scopeId, nowMs + 500);
      } else {
        await setDoc(msgRef, msgDoc);
      }
    } catch (error) {
      if (payload.scopeType === 'dm' && isPermissionDeniedError(error)) {
        const reason = await classifyDmSendDenial(payload.scopeId, uid);
        if (reason) throw new Error(reason);
      }
      handleFirestoreError(error, OperationType.CREATE, msgRef.path);
    }

    return {
      message: mapMessageDoc(
        { ...msgDoc, createdAt: Date.now() },
        payload.scopeType,
        payload.scopeId,
        resolvedRealmId
      ),
    };
  },

  editMessage: async (messageId: string, content: string) => {
    requireUid();
    const loc = messageScopeMap.get(messageId);
    if (!loc) throw new Error('Message location not found.');
    const check = validateMessageContent(content);
    if (!check.ok) throw new Error(check.error);

    const msgRef =
      loc.scopeType === 'dm'
        ? doc(db, 'dms', loc.scopeId, 'messages', messageId)
        : doc(db, 'realms', loc.realmId!, 'channels', loc.scopeId, 'messages', messageId);

    try {
      await updateDoc(msgRef, {
        content: check.content,
        editedAt: Date.now(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, msgRef.path);
    }
    return { ok: true };
  },

  togglePinMessage: async (messageId: string, pinned: boolean) => {
    requireUid();
    const loc = messageScopeMap.get(messageId);
    if (!loc) throw new Error('Message location not found.');
    const msgRef =
      loc.scopeType === 'dm'
        ? doc(db, 'dms', loc.scopeId, 'messages', messageId)
        : doc(db, 'realms', loc.realmId!, 'channels', loc.scopeId, 'messages', messageId);

    try {
      await updateDoc(msgRef, {
        pinned,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, msgRef.path);
    }
    return { ok: true };
  },

  deleteMessage: async (messageId: string) => {
    requireUid();
    const loc = messageScopeMap.get(messageId);
    if (!loc) throw new Error('Message location not found.');
    const msgRef =
      loc.scopeType === 'dm'
        ? doc(db, 'dms', loc.scopeId, 'messages', messageId)
        : doc(db, 'realms', loc.realmId!, 'channels', loc.scopeId, 'messages', messageId);

    try {
      await deleteDoc(msgRef);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, msgRef.path);
    }
    return { ok: true };
  },

  toggleReaction: async (
    messageId: string,
    emoji: string,
    currentReactions?: MessageReaction[]
  ) => {
    const uid = requireUid();
    const cleanEmoji = emoji.trim().slice(0, 16);
    if (!cleanEmoji) return { reactions: [] as MessageReaction[] };

    const loc = messageScopeMap.get(messageId);
    if (!loc) throw new Error('Message location not found.');
    const msgRef =
      loc.scopeType === 'dm'
        ? doc(db, 'dms', loc.scopeId, 'messages', messageId)
        : doc(db, 'realms', loc.realmId!, 'channels', loc.scopeId, 'messages', messageId);

    try {
      let reactionsMap: Record<string, string[]>;
      if (currentReactions) {
        reactionsMap = {};
        for (const rx of currentReactions) {
          if (rx.userIds.length > 0) {
            reactionsMap[rx.emoji] = [...rx.userIds];
          }
        }
      } else {
        const snap = await getDoc(msgRef);
        if (!snap.exists()) return { reactions: [] };
        const data = snap.data() as Record<string, unknown>;
        reactionsMap = { ...((data.reactions ?? {}) as Record<string, string[]>) };
      }

      const list = Array.isArray(reactionsMap[cleanEmoji]) ? [...reactionsMap[cleanEmoji]] : [];
      if (list.includes(uid)) {
        const next = list.filter((id) => id !== uid);
        if (next.length === 0) delete reactionsMap[cleanEmoji];
        else reactionsMap[cleanEmoji] = next;
      } else {
        if (Object.keys(reactionsMap).length >= 16 && !reactionsMap[cleanEmoji]) {
          throw new Error('Maximum reaction emojis reached.');
        }
        reactionsMap[cleanEmoji] = [...list, uid];
      }

      await updateDoc(msgRef, {
        reactions: reactionsMap,
        updatedAt: serverTimestamp(),
      });

      return {
        reactions: Object.entries(reactionsMap).map(([e, userIds]) => ({
          emoji: e,
          userIds,
        })),
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, msgRef.path);
    }
  },

  getWhatsNewShowcase: async (): Promise<{
    release: WhatsNewRelease;
    fromDatabase: boolean;
  }> => {
    const releaseId = WHATSNEW_RELEASE_ID;
    try {
      const [relSnap, clipsSnap] = await Promise.all([
        getDoc(doc(db, 'whatsnew', releaseId)),
        getDocs(query(collection(db, 'whatsnew', releaseId, 'clips'), orderBy('order', 'asc'), limit(10))),
      ]);
      if (!relSnap.exists() || clipsSnap.empty) {
        return { release: DEFAULT_WHATSNEW_RELEASE, fromDatabase: false };
      }
      const r = relSnap.data() as Record<string, unknown>;
      const clipById = new Map<string, WhatsNewClip>();
      for (const d of clipsSnap.docs) {
        const c = d.data() as Record<string, unknown>;
        const id = String(c.id ?? d.id) as WhatsNewChapterId;
        const fallback =
          DEFAULT_WHATSNEW_CHAPTERS.find((def) => def.id === id) ?? DEFAULT_WHATSNEW_CHAPTERS[0];
        clipById.set(id, {
          id,
          order: typeof c.order === 'number' ? c.order : fallback.order,
          titleTr: typeof c.titleTr === 'string' ? c.titleTr : fallback.titleTr,
          titleEn: typeof c.titleEn === 'string' ? c.titleEn : fallback.titleEn,
          summaryTr: typeof c.summaryTr === 'string' ? c.summaryTr : fallback.summaryTr,
          summaryEn: typeof c.summaryEn === 'string' ? c.summaryEn : fallback.summaryEn,
          highlightsTr: Array.isArray(c.highlightsTr)
            ? c.highlightsTr.map(String)
            : fallback.highlightsTr,
          highlightsEn: Array.isArray(c.highlightsEn)
            ? c.highlightsEn.map(String)
            : fallback.highlightsEn,
          narrationTr: typeof c.narrationTr === 'string' ? c.narrationTr : fallback.narrationTr,
          narrationEn: typeof c.narrationEn === 'string' ? c.narrationEn : fallback.narrationEn,
          voice: typeof c.voice === 'string' ? c.voice : fallback.voice,
          mimeType: typeof c.mimeType === 'string' ? c.mimeType : fallback.mimeType,
          audioBase64:
            typeof c.audioBase64 === 'string' && c.audioBase64.length > 0
              ? c.audioBase64
              : undefined,
          fallbackAudioUrl:
            typeof c.fallbackAudioUrl === 'string'
              ? c.fallbackAudioUrl
              : fallback.fallbackAudioUrl,
          durationSec:
            typeof c.durationSec === 'number' && c.durationSec > 0
              ? c.durationSec
              : fallback.durationSec,
        });
      }
      const chapters = DEFAULT_WHATSNEW_CHAPTERS.map(
        (def) => clipById.get(def.id) ?? def
      ).sort((a, b) => a.order - b.order);

      return {
        fromDatabase: true,
        release: {
          id: releaseId,
          titleTr:
            typeof r.titleTr === 'string' ? r.titleTr : DEFAULT_WHATSNEW_RELEASE.titleTr,
          titleEn:
            typeof r.titleEn === 'string' ? r.titleEn : DEFAULT_WHATSNEW_RELEASE.titleEn,
          subtitleTr:
            typeof r.subtitleTr === 'string' ? r.subtitleTr : DEFAULT_WHATSNEW_RELEASE.subtitleTr,
          subtitleEn:
            typeof r.subtitleEn === 'string' ? r.subtitleEn : DEFAULT_WHATSNEW_RELEASE.subtitleEn,
          publishedLabelTr:
            typeof r.publishedLabelTr === 'string'
              ? r.publishedLabelTr
              : DEFAULT_WHATSNEW_RELEASE.publishedLabelTr,
          publishedLabelEn:
            typeof r.publishedLabelEn === 'string'
              ? r.publishedLabelEn
              : DEFAULT_WHATSNEW_RELEASE.publishedLabelEn,
          voice: typeof r.voice === 'string' ? r.voice : WHATSNEW_DEFAULT_VOICE,
          chapters,
          updatedAt: toMillis(r.updatedAt),
        },
      };
    } catch {
      return { release: DEFAULT_WHATSNEW_RELEASE, fromDatabase: false };
    }
  },

  subscribeWhatsNewShowcase: (
    onData: (payload: { release: WhatsNewRelease; fromDatabase: boolean }) => void
  ): Unsubscribe => {
    const releaseId = WHATSNEW_RELEASE_ID;
    let relData: Record<string, unknown> | null = null;
    let clipDocs: Record<string, unknown>[] = [];

    const emit = () => {
      if (!relData || clipDocs.length === 0) {
        onData({ release: DEFAULT_WHATSNEW_RELEASE, fromDatabase: false });
        return;
      }
      const clipById = new Map<string, WhatsNewClip>();
      for (const c of clipDocs) {
        const id = String(c.id ?? '') as WhatsNewChapterId;
        const fallback =
          DEFAULT_WHATSNEW_CHAPTERS.find((def) => def.id === id) ?? DEFAULT_WHATSNEW_CHAPTERS[0];
        clipById.set(id, {
          id,
          order: typeof c.order === 'number' ? c.order : fallback.order,
          titleTr: typeof c.titleTr === 'string' ? c.titleTr : fallback.titleTr,
          titleEn: typeof c.titleEn === 'string' ? c.titleEn : fallback.titleEn,
          summaryTr: typeof c.summaryTr === 'string' ? c.summaryTr : fallback.summaryTr,
          summaryEn: typeof c.summaryEn === 'string' ? c.summaryEn : fallback.summaryEn,
          highlightsTr: Array.isArray(c.highlightsTr)
            ? c.highlightsTr.map(String)
            : fallback.highlightsTr,
          highlightsEn: Array.isArray(c.highlightsEn)
            ? c.highlightsEn.map(String)
            : fallback.highlightsEn,
          narrationTr: typeof c.narrationTr === 'string' ? c.narrationTr : fallback.narrationTr,
          narrationEn: typeof c.narrationEn === 'string' ? c.narrationEn : fallback.narrationEn,
          voice: typeof c.voice === 'string' ? c.voice : fallback.voice,
          mimeType: typeof c.mimeType === 'string' ? c.mimeType : fallback.mimeType,
          audioBase64:
            typeof c.audioBase64 === 'string' && c.audioBase64.length > 0
              ? c.audioBase64
              : undefined,
          fallbackAudioUrl:
            typeof c.fallbackAudioUrl === 'string'
              ? c.fallbackAudioUrl
              : fallback.fallbackAudioUrl,
          durationSec:
            typeof c.durationSec === 'number' && c.durationSec > 0
              ? c.durationSec
              : fallback.durationSec,
        });
      }
      const chapters = DEFAULT_WHATSNEW_CHAPTERS.map(
        (def) => clipById.get(def.id) ?? def
      ).sort((a, b) => a.order - b.order);

      onData({
        fromDatabase: true,
        release: {
          id: releaseId,
          titleTr:
            typeof relData.titleTr === 'string'
              ? relData.titleTr
              : DEFAULT_WHATSNEW_RELEASE.titleTr,
          titleEn:
            typeof relData.titleEn === 'string'
              ? relData.titleEn
              : DEFAULT_WHATSNEW_RELEASE.titleEn,
          subtitleTr:
            typeof relData.subtitleTr === 'string'
              ? relData.subtitleTr
              : DEFAULT_WHATSNEW_RELEASE.subtitleTr,
          subtitleEn:
            typeof relData.subtitleEn === 'string'
              ? relData.subtitleEn
              : DEFAULT_WHATSNEW_RELEASE.subtitleEn,
          publishedLabelTr:
            typeof relData.publishedLabelTr === 'string'
              ? relData.publishedLabelTr
              : DEFAULT_WHATSNEW_RELEASE.publishedLabelTr,
          publishedLabelEn:
            typeof relData.publishedLabelEn === 'string'
              ? relData.publishedLabelEn
              : DEFAULT_WHATSNEW_RELEASE.publishedLabelEn,
          voice: typeof relData.voice === 'string' ? relData.voice : WHATSNEW_DEFAULT_VOICE,
          chapters,
          updatedAt: toMillis(relData.updatedAt),
        },
      });
    };

    const unsubRel = onSnapshot(
      doc(db, 'whatsnew', releaseId),
      (snap) => {
        relData = snap.exists() ? (snap.data() as Record<string, unknown>) : null;
        emit();
      },
      () => {
        // Fallback silently to bundled Gemini TTS release if offline
      }
    );

    const unsubClips = onSnapshot(
      query(collection(db, 'whatsnew', releaseId, 'clips'), orderBy('order', 'asc'), limit(10)),
      (snap) => {
        clipDocs = snap.docs.map((d) => d.data() as Record<string, unknown>);
        emit();
      },
      () => {
        // Fallback silently
      }
    );

    return () => {
      unsubRel();
      unsubClips();
    };
  },

  generateWhatsNewVoiceClip: async (payload: {
    text: string;
    voice?: string;
    language?: 'tr-TR' | 'en-US';
  }): Promise<{ audioBase64: string; mimeType: string; durationSec: number }> => {
    const fbUser = auth.currentUser;
    if (!fbUser) {
      throw new Error('Authentication required.');
    }
    const idToken = await fbUser.getIdToken();
    const res = await fetch('/api/whatsnew/tts', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as {
      error?: string;
      audioBase64?: string;
      mimeType?: string;
      durationSec?: number;
    };
    if (!res.ok || !data.audioBase64) {
      throw new Error(data.error || 'Gemini TTS failed.');
    }
    return {
      audioBase64: data.audioBase64,
      mimeType: data.mimeType || 'audio/wav',
      durationSec: typeof data.durationSec === 'number' ? data.durationSec : 8,
    };
  },

  saveWhatsNewShowcase: async (release: WhatsNewRelease): Promise<WhatsNewRelease> => {
    requireUid();
    const releaseId = WHATSNEW_RELEASE_ID;

    const toBase64 = (buf: ArrayBuffer): string => {
      const bytes = new Uint8Array(buf);
      let binary = '';
      const chunk = 0x8000;
      for (let i = 0; i < bytes.length; i += chunk) {
        binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
      }
      return btoa(binary);
    };

    const hydratedChapters: WhatsNewClip[] = await Promise.all(
      release.chapters.map(async (ch) => {
        let audioBase64 = ch.audioBase64 || '';
        if (!audioBase64 && ch.fallbackAudioUrl) {
          const resp = await fetch(ch.fallbackAudioUrl);
          if (resp.ok) {
            const buf = await resp.arrayBuffer();
            audioBase64 = toBase64(buf);
          }
        }
        return {
          ...ch,
          audioBase64,
        };
      })
    );

    const batch = writeBatch(db);
    batch.set(doc(db, 'whatsnew', releaseId), {
      id: releaseId,
      titleTr: release.titleTr.slice(0, 120),
      titleEn: release.titleEn.slice(0, 120),
      subtitleTr: release.subtitleTr.slice(0, 400),
      subtitleEn: release.subtitleEn.slice(0, 400),
      publishedLabelTr: release.publishedLabelTr.slice(0, 120),
      publishedLabelEn: release.publishedLabelEn.slice(0, 120),
      voice: release.voice || WHATSNEW_DEFAULT_VOICE,
      chapterCount: hydratedChapters.length,
      updatedAt: serverTimestamp(),
    });

    for (const ch of hydratedChapters) {
      batch.set(doc(db, 'whatsnew', releaseId, 'clips', ch.id), {
        id: ch.id,
        order: ch.order,
        titleTr: ch.titleTr.slice(0, 120),
        titleEn: ch.titleEn.slice(0, 120),
        summaryTr: ch.summaryTr.slice(0, 1200),
        summaryEn: ch.summaryEn.slice(0, 1200),
        highlightsTr: ch.highlightsTr.slice(0, 6),
        highlightsEn: ch.highlightsEn.slice(0, 6),
        narrationTr: ch.narrationTr.slice(0, 500),
        narrationEn: ch.narrationEn.slice(0, 500),
        voice: ch.voice || release.voice || WHATSNEW_DEFAULT_VOICE,
        mimeType: ch.mimeType || 'audio/wav',
        audioBase64: (ch.audioBase64 || '').slice(0, 900_000),
        fallbackAudioUrl: ch.fallbackAudioUrl,
        durationSec: Math.max(1, Math.min(60, Number(ch.durationSec) || 8)),
        updatedAt: serverTimestamp(),
      });
    }

    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `whatsnew/${releaseId}`);
    }

    return {
      ...release,
      chapters: hydratedChapters,
      updatedAt: Date.now(),
    };
  },
};

