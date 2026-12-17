import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type {
  ChatMessage,
  DMThread,
  FriendRelation,
  LocaleCode,
  Realm,
  RealmPermission,
  RealmRole,
  UserProfile,
  UserStatus,
} from '../shared/types';
import type { WhatsNewArticleId } from '../shared/whatsnewArticles';
import { ChatView } from './ChatView';
import { FriendsView } from './FriendsView';
import { HomeSidebar } from './HomeSidebar';
import { CreateChannelModal, QuickSwitcherModal, ServerSettingsModal } from './Modals';
import { ProfileCard } from './ProfileCard';
import { RealmRail } from './RealmRail';
import { RealmSidebar } from './RealmSidebar';
import { UserDock } from './UserDock';

interface ArticleLoopDemoProps {
  articleId: WhatsNewArticleId;
  locale: LocaleCode;
  caption?: string;
}

const NOOP = () => {};
const NOOP_ASYNC = async () => {};

const REALM_BANNER_SVG =
  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 480 220'><defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0%25' stop-color='%2323276B'/><stop offset='50%25' stop-color='%235865F2'/><stop offset='100%25' stop-color='%237C3AED'/></linearGradient></defs><rect width='480' height='220' fill='url(%23g)'/><circle cx='390' cy='52' r='74' fill='%23A5B4FC' fill-opacity='0.22'/><circle cx='110' cy='180' r='90' fill='%23C084FC' fill-opacity='0.18'/></svg>";

const USER_BANNER_SVG =
  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 480 180'><defs><linearGradient id='ug' x1='0' y1='0' x2='1' y2='1'><stop offset='0%25' stop-color='%231E1B4B'/><stop offset='50%25' stop-color='%235B21B6'/><stop offset='100%25' stop-color='%237C3AED'/></linearGradient></defs><rect width='480' height='180' fill='url(%23ug)'/><circle cx='400' cy='38' r='68' fill='%23C4B5FD' fill-opacity='0.2'/></svg>";

const PHOTO_ATTACHMENT_SVG =
  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 640 360'><defs><linearGradient id='pg' x1='0' y1='0' x2='1' y2='1'><stop offset='0%25' stop-color='%231E1B4B'/><stop offset='50%25' stop-color='%234338CA'/><stop offset='100%25' stop-color='%230F172A'/></linearGradient></defs><rect width='640' height='360' fill='url(%23pg)'/><circle cx='500' cy='95' r='55' fill='%23A78BFA' fill-opacity='0.28'/><path d='M0 290 L180 180 L340 265 L480 155 L640 250 L640 360 L0 360 Z' fill='%23312E81' fill-opacity='0.82'/><text x='36' y='58' fill='%23E0E7FF' font-family='sans-serif' font-size='22' font-weight='700'>Gece Turnuvası · Setup</text></svg>";

interface CursorWaypoint {
  t: number; // seconds
  target?: string; // [data-demo-target] inside stage canvas
  anchorX?: number; // 0..1 inside target box (default 0.5)
  anchorY?: number; // 0..1 inside target box (default 0.5)
  x: number; // fallback % of 960 if target is temporarily unmounted
  y: number; // fallback % of 540
  clickStart?: number;
  clickEnd?: number;
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function resolveWaypointCoords(
  wp: CursorWaypoint,
  resolvedMap: Record<string, { x: number; y: number; w: number; h: number }>
): { x: number; y: number } {
  if (wp.target && resolvedMap[wp.target]) {
    const box = resolvedMap[wp.target];
    const ax = wp.anchorX ?? 0.5;
    const ay = wp.anchorY ?? 0.5;
    return {
      x: box.x + (ax - 0.5) * box.w,
      y: box.y + (ay - 0.5) * box.h,
    };
  }
  return { x: wp.x, y: wp.y };
}

function sampleHumanCursor(
  waypoints: CursorWaypoint[],
  elapsedSec: number,
  resolvedMap: Record<string, { x: number; y: number; w: number; h: number }>
): { x: number; y: number; pressing: boolean; justClicked: boolean } {
  if (waypoints.length === 0) return { x: 50, y: 50, pressing: false, justClicked: false };

  let pressing = false;
  let justClicked = false;
  for (const wp of waypoints) {
    if (wp.clickStart !== undefined && wp.clickEnd !== undefined) {
      if (elapsedSec >= wp.clickStart && elapsedSec <= wp.clickEnd) {
        pressing = true;
      }
      if (elapsedSec >= wp.clickStart && elapsedSec <= wp.clickStart + 0.32) {
        justClicked = true;
      }
    }
  }

  if (elapsedSec <= waypoints[0].t) {
    const p = resolveWaypointCoords(waypoints[0], resolvedMap);
    return { x: p.x, y: p.y, pressing, justClicked };
  }

  for (let i = 0; i < waypoints.length - 1; i++) {
    const a = waypoints[i];
    const b = waypoints[i + 1];
    if (elapsedSec >= a.t && elapsedSec <= b.t) {
      const pA = resolveWaypointCoords(a, resolvedMap);
      const pB = resolveWaypointCoords(b, resolvedMap);
      const span = Math.max(0.001, b.t - a.t);
      const raw = (elapsedSec - a.t) / span;
      const eased = easeInOutCubic(raw);
      const dist = Math.hypot(pB.x - pA.x, pB.y - pA.y);
      const arc = dist > 5 ? Math.sin(raw * Math.PI) * Math.min(1.4, dist * 0.025) : 0;
      return {
        x: pA.x + (pB.x - pA.x) * eased,
        y: pA.y + (pB.y - pA.y) * eased + arc,
        pressing,
        justClicked,
      };
    }
  }

  const last = resolveWaypointCoords(waypoints[waypoints.length - 1], resolvedMap);
  return { x: last.x, y: last.y, pressing, justClicked };
}

function typeTextInWindow(
  text: string,
  elapsedSec: number,
  startSec: number,
  endSec: number
): string {
  if (elapsedSec < startSec) return '';
  if (elapsedSec >= endSec) return text;
  const ratio = (elapsedSec - startSec) / Math.max(0.01, endSec - startSec);
  const chars = Math.floor(ratio * text.length);
  return text.slice(0, chars);
}

function HumanPointer({
  x,
  y,
  pressing,
  justClicked,
}: {
  x: number;
  y: number;
  pressing: boolean;
  justClicked: boolean;
}) {
  return (
    <div
      className="pointer-events-none absolute z-50"
      style={{
        left: `${x}%`,
        top: `${y}%`,
        transform: `translate(-4px, -3px) scale(${pressing ? 0.85 : 1})`,
        transition: 'transform 130ms cubic-bezier(0.22, 1, 0.36, 1)',
      }}
      aria-hidden="true"
    >
      {justClicked && (
        <span className="absolute -left-3 -top-3 w-8 h-8 rounded-full border-2 border-[#A78BFA] bg-[#8B5CF6]/25 animate-ping" />
      )}
      <svg
        width="25"
        height="25"
        viewBox="0 0 24 24"
        fill="none"
        className="drop-shadow-[0_4px_12px_rgba(0,0,0,0.75)]"
      >
        <path
          d="M4.5 3.5L19.5 11.2L12.6 13.2L10.3 20.1L4.5 3.5Z"
          fill="#FFFFFF"
          stroke="#101014"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

function buildDemoEntities(
  locale: LocaleCode,
  opts: {
    hasTurnuvaCategory: boolean;
    roleAssigned: boolean;
    roleColor: string;
    rolePerms: RealmPermission[];
    presenceStatus: UserStatus;
    soundPack: 'obsidian' | 'aether' | 'tactile' | 'silent';
    dmAccepted: boolean;
    dmSentReply: boolean;
    groupSentMessage: boolean;
    groupReactionCount: number;
    manifestoPurpleAssigned: boolean;
  }
) {
  const isTr = locale === 'tr';
  const now = Date.now();

  const deniz: UserProfile = {
    id: 'demo-deniz',
    username: 'deniz',
    tag: '1042',
    displayName: 'Deniz',
    avatarColor: '#7C3AED',
    avatarUrl: null,
    bannerUrl: USER_BANNER_SVG,
    bannerColor: '#5B21B6',
    bio: isTr
      ? 'Özel banner, rol rengi ve ses paketi ilk günden herkes için açık.'
      : 'Custom banners, role colors, and sound packs unlocked for everyone by default.',
    status: opts.presenceStatus,
    effectiveStatus: opts.presenceStatus,
    muted: false,
    deafened: false,
    soundPack: opts.soundPack,
    createdAt: now - 1000 * 60 * 60 * 24 * 120,
  };

  const ece: UserProfile = {
    id: 'demo-ece',
    username: 'ece',
    tag: '2088',
    displayName: 'Ece',
    avatarColor: '#EC4899',
    avatarUrl: null,
    bannerUrl: null,
    bannerColor: '#EC4899',
    bio: isTr ? 'Fotoğraf & topluluk' : 'Photography & community',
    status: 'online',
    effectiveStatus: 'online',
    muted: false,
    deafened: false,
    soundPack: 'aether',
    createdAt: now - 1000 * 60 * 60 * 24 * 90,
  };

  const selin: UserProfile = {
    id: 'demo-selin',
    username: 'selin',
    tag: '7719',
    displayName: 'Selin',
    avatarColor: '#10B981',
    avatarUrl: null,
    bannerUrl: null,
    bannerColor: '#10B981',
    bio: isTr ? 'Akşam maçtayız' : 'On for evening matches',
    status: 'online',
    effectiveStatus: 'online',
    muted: false,
    deafened: false,
    soundPack: 'obsidian',
    createdAt: now - 1000 * 60 * 60 * 24 * 60,
  };

  const mert: UserProfile = {
    id: 'demo-mert',
    username: 'mert',
    tag: '4410',
    displayName: 'Mert',
    avatarColor: '#0EA5E9',
    avatarUrl: null,
    bannerUrl: null,
    bannerColor: '#0EA5E9',
    bio: '',
    status: 'idle',
    effectiveStatus: 'idle',
    muted: false,
    deafened: false,
    soundPack: 'tactile',
    createdAt: now - 1000 * 60 * 60 * 24 * 45,
  };

  const members = [deniz, ece, selin, mert];

  const baseChannels = [
    {
      id: 'ch-genel',
      realmId: 'realm-night',
      name: isTr ? 'genel' : 'general',
      topic: isTr ? 'Günlük sohbet ve topluluk akışı' : 'Daily chat and community updates',
      type: 'text' as const,
      category: 'Text Channels',
      position: 0,
    },
    {
      id: 'ch-duyuru',
      realmId: 'realm-night',
      name: isTr ? 'duyurular' : 'announcements',
      topic: isTr ? 'Önemli duyurular' : 'Announcements',
      type: 'text' as const,
      category: 'Text Channels',
      position: 1,
    },
    {
      id: 'ch-kareler',
      realmId: 'realm-night',
      name: isTr ? 'setup-kareleri' : 'setups',
      topic: isTr ? 'Setup fotoğrafları' : 'Desk setups',
      type: 'text' as const,
      category: 'Rooms',
      position: 2,
    },
  ];

  const channels = opts.hasTurnuvaCategory
    ? [
        ...baseChannels,
        {
          id: 'ch-turnuva',
          realmId: 'realm-night',
          name: isTr ? 'eslesmeler' : 'brackets',
          topic: isTr ? 'Haftalık turnuva eşleşmeleri' : 'Weekly tournament brackets',
          type: 'text' as const,
          category: isTr ? 'Turnuva' : 'Tournament',
          position: 3,
        },
      ]
    : baseChannels;

  const modRole: RealmRole = {
    id: 'role-mod',
    realmId: 'realm-night',
    name: isTr ? 'Moderatör' : 'Moderator',
    color: opts.roleColor,
    position: 0,
    permissions: opts.rolePerms,
    createdAt: now - 1000 * 60 * 60,
  };

  const vipRole: RealmRole = {
    id: 'role-vip',
    realmId: 'realm-night',
    name: isTr ? 'Kaptan' : 'Captain',
    color: '#57F287',
    position: 1,
    permissions: ['manageMessages'],
    createdAt: now - 1000 * 60 * 120,
  };

  const creatorRole: RealmRole = {
    id: 'role-creator',
    realmId: 'realm-night',
    name: isTr ? 'Kurucu' : 'Founder',
    color: '#9B59B6',
    position: 0,
    permissions: ['manageChannels', 'manageRoles', 'manageMessages'],
    createdAt: now - 1000 * 60 * 180,
  };

  const mainRealm: Realm = {
    id: 'realm-night',
    name: isTr ? 'Gece Tayfası' : 'Night Crew',
    iconColor: '#7C3AED',
    iconUrl: null,
    bannerUrl: REALM_BANNER_SVG,
    inviteCode: 'REALMS26',
    ownerId: deniz.id,
    isPublic: true,
    createdAt: now - 1000 * 60 * 60 * 24 * 80,
    channels,
    roles: opts.manifestoPurpleAssigned ? [creatorRole, vipRole] : [modRole, vipRole],
    members: [
      {
        userId: deniz.id,
        role: 'owner',
        roleIds: opts.manifestoPurpleAssigned ? [creatorRole.id] : [],
        permissions: [],
        user: deniz,
      },
      {
        userId: ece.id,
        role: 'member',
        roleIds: opts.roleAssigned || opts.manifestoPurpleAssigned ? [opts.manifestoPurpleAssigned ? creatorRole.id : modRole.id] : [],
        permissions: opts.roleAssigned ? opts.rolePerms : [],
        user: ece,
      },
      {
        userId: selin.id,
        role: 'member',
        roleIds: [vipRole.id],
        permissions: ['manageMessages'],
        user: selin,
      },
      { userId: mert.id, role: 'member', roleIds: [], permissions: [], user: mert },
    ],
  };

  const realms: Realm[] = [
    mainRealm,
    {
      ...mainRealm,
      id: 'realm-pixel',
      name: isTr ? 'Tasarım Atölyesi' : 'Design Studio',
      iconColor: '#EC4899',
      bannerUrl: null,
    },
    {
      ...mainRealm,
      id: 'realm-code',
      name: isTr ? 'Geliştirici Odası' : 'Dev Lounge',
      iconColor: '#10B981',
      bannerUrl: null,
    },
  ];

  const friends: FriendRelation[] = [
    { id: 'fr-ece', user: ece, state: 'accepted', note: '', createdAt: now - 100000 },
    { id: 'fr-mert', user: mert, state: 'accepted', note: '', createdAt: now - 90000 },
    {
      id: 'fr-selin',
      user: selin,
      state: opts.dmAccepted ? 'accepted' : 'pending_incoming',
      note: isTr ? 'akşam maç var mı?' : 'on for games tonight?',
      createdAt: now - 30000,
    },
  ];

  const selinDm: DMThread = {
    id: 'dm-selin',
    isGroup: false,
    name: null,
    ownerId: null,
    participants: [deniz, selin],
    lastMessageAt: now - 20000,
    lastMessagePreview: isTr ? 'Selin: akşam maç var mı?' : 'Selin: games tonight?',
    unreadCount: opts.dmAccepted ? 0 : 1,
  };

  const groupDm: DMThread = {
    id: 'dm-group',
    isGroup: true,
    name: isTr ? 'Hafta Sonu Ekibi' : 'Weekend Crew',
    ownerId: deniz.id,
    participants: [deniz, ece, selin, mert],
    lastMessageAt: now - 15000,
    lastMessagePreview: isTr ? 'Ece: kurulum hazır 🔥' : 'Ece: setup ready 🔥',
    unreadCount: 2,
  };

  const channelMessages: ChatMessage[] = [
    {
      id: 'rc-1',
      scopeType: 'channel',
      scopeId: 'ch-genel',
      authorId: deniz.id,
      author: deniz,
      content: isTr
        ? 'Sunucu kapağı, rol rengi ve profil bannerı için abonelik kilidi yok.'
        : 'Zero paywalls for server covers, role tints, or profile banners.',
      attachmentUrl: null,
      isSystem: false,
      replyToId: null,
      replyPreview: null,
      pinned: true,
      editedAt: null,
      createdAt: now - 1000 * 60 * 4,
      reactions: [{ emoji: '🔥', userIds: [ece.id, selin.id] }],
    },
    {
      id: 'rc-2',
      scopeType: 'channel',
      scopeId: 'ch-genel',
      authorId: ece.id,
      author: ece,
      content: isTr
        ? 'Rozet yığını olmadan sadece isim rengiyle sohbet çok daha temiz.'
        : 'Without stacked badge clutter, role tints keep chat crystal clear.',
      attachmentUrl: null,
      isSystem: false,
      replyToId: null,
      replyPreview: null,
      pinned: false,
      editedAt: null,
      createdAt: now - 1000 * 60 * 1,
      reactions: [{ emoji: '👍', userIds: [deniz.id, selin.id] }],
    },
  ];

  const dmMessages: ChatMessage[] = [
    {
      id: 'dm-1',
      scopeType: 'dm',
      scopeId: 'dm-selin',
      authorId: selin.id,
      author: selin,
      content: isTr
        ? 'Arkadaşlık isteğini notla bıraktım, kabul ettiğin an yazışabiliriz!'
        : 'Sent a friend request with a quick note—we can chat as soon as you accept!',
      attachmentUrl: null,
      isSystem: false,
      replyToId: null,
      replyPreview: null,
      pinned: false,
      editedAt: null,
      createdAt: now - 1000 * 60 * 2,
      reactions: [],
    },
    ...(opts.dmSentReply
      ? [
          {
            id: 'dm-2',
            scopeType: 'dm' as const,
            scopeId: 'dm-selin',
            authorId: deniz.id,
            author: deniz,
            content: isTr ? 'Kabul ettim, 9da lobideyiz!' : 'Accepted, see you in lobby at 9!',
            attachmentUrl: null,
            isSystem: false,
            replyToId: 'dm-1',
            replyPreview: {
              id: 'dm-1',
              authorName: selin.displayName,
              content: isTr ? 'Arkadaşlık isteğini notla bıraktım...' : 'Sent a friend request...',
            },
            pinned: false,
            editedAt: null,
            createdAt: now - 1000 * 5,
            reactions: [{ emoji: '❤️', userIds: [selin.id] }],
          },
        ]
      : []),
  ];

  const reactionUsers =
    opts.groupReactionCount > 1 ? [deniz.id, ece.id, selin.id] : [ece.id, selin.id];

  const groupMessages: ChatMessage[] = [
    {
      id: 'g-1',
      scopeType: 'dm',
      scopeId: 'dm-group',
      authorId: ece.id,
      author: ece,
      content: isTr ? 'Bu akşamki turnuva masası hazır' : 'Tonight’s tournament desk is set',
      attachmentUrl: PHOTO_ATTACHMENT_SVG,
      isSystem: false,
      replyToId: null,
      replyPreview: null,
      pinned: true,
      editedAt: null,
      createdAt: now - 1000 * 60 * 2,
      reactions: [{ emoji: '🔥', userIds: reactionUsers }],
    },
    ...(opts.groupSentMessage
      ? [
          {
            id: 'g-2',
            scopeType: 'dm' as const,
            scopeId: 'dm-group',
            authorId: deniz.id,
            author: deniz,
            content: isTr ? 'Harika, 9da başlıyoruz 🔥' : 'Awesome, starting at 9pm 🔥',
            attachmentUrl: null,
            isSystem: false,
            replyToId: null,
            replyPreview: null,
            pinned: false,
            editedAt: null,
            createdAt: now - 1000 * 10,
            reactions: [{ emoji: '🎉', userIds: [selin.id, mert.id] }],
          },
        ]
      : []),
  ];

  return {
    deniz,
    ece,
    selin,
    mert,
    members,
    realms,
    mainRealm,
    friends,
    dms: [groupDm, selinDm],
    selinDm,
    groupDm,
    channelMessages,
    dmMessages,
    groupMessages,
  };
}

export function ArticleLoopDemo({ articleId, locale, caption }: ArticleLoopDemoProps) {
  const isTr = locale === 'tr';
  const [elapsedSec, setElapsedSec] = useState(0);
  const [stageScale, setStageScale] = useState(1);

  const stageWrapRef = useRef<HTMLDivElement>(null);
  const stageCanvasRef = useRef<HTMLDivElement>(null);
  const resolvedTargetsRef = useRef<Record<string, { x: number; y: number; w: number; h: number }>>({});
  const elapsedRef = useRef(0);
  const lastTsRef = useRef<number | null>(null);

  const loopDurationSec = useMemo(() => {
    switch (articleId) {
      case 'server-architecture':
        return 14.8;
      case 'roles-and-permissions':
        return 17.6;
      case 'verified-dm-gate':
        return 17.5;
      case 'group-chats-and-shortcuts':
        return 17.2;
      case 'profiles-and-soundpacks':
        return 14.2;
      case 'realms-manifesto':
        return 13.5;
    }
  }, [articleId]);

  useEffect(() => {
    elapsedRef.current = 0;
    lastTsRef.current = null;
    resolvedTargetsRef.current = {};
    setElapsedSec(0);
  }, [articleId]);

  useEffect(() => {
    const el = stageWrapRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const sync = () => {
      if (el.clientWidth > 0) setStageScale(el.clientWidth / 960);
    };
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Measure live bounding boxes of mounted [data-demo-target] controls inside 960x540 canvas
  useLayoutEffect(() => {
    const root = stageCanvasRef.current;
    if (!root) return;
    const rootRect = root.getBoundingClientRect();
    if (rootRect.width <= 0 || rootRect.height <= 0) return;

    const nodes = root.querySelectorAll<HTMLElement>('[data-demo-target]');
    nodes.forEach((node) => {
      const key = node.dataset.demoTarget;
      if (!key) return;
      const r = node.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return;
      resolvedTargetsRef.current[key] = {
        x: ((r.left + r.width / 2 - rootRect.left) / rootRect.width) * 100,
        y: ((r.top + r.height / 2 - rootRect.top) / rootRect.height) * 100,
        w: (r.width / rootRect.width) * 100,
        h: (r.height / rootRect.height) * 100,
      };
    });
  });

  // Always-playing seamless rAF clock (no pause, no scrubber)
  useEffect(() => {
    let raf = 0;
    const tick = (ts: number) => {
      const dt = lastTsRef.current !== null ? Math.min(0.08, (ts - lastTsRef.current) / 1000) : 0;
      lastTsRef.current = ts;
      let next = elapsedRef.current + dt;
      if (next >= loopDurationSec) {
        next = next % loopDurationSec;
      }
      elapsedRef.current = next;
      setElapsedSec(next);
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [loopDurationSec]);

  // Derived choreography state flags (strictly sequential)
  const serverMenuOpen = articleId === 'server-architecture' && elapsedSec >= 1.5 && elapsedSec < 3.6;
  const serverModalOpen = articleId === 'server-architecture' && elapsedSec >= 3.6 && elapsedSec < 11.9;
  const serverHasTurnuva = articleId === 'server-architecture' && elapsedSec >= 11.9;

  const roleColor =
    articleId === 'roles-and-permissions' && elapsedSec >= 5.2 ? '#9B59B6' : '#5865F2';
  const rolePerms: RealmPermission[] =
    articleId === 'roles-and-permissions'
      ? elapsedSec >= 9.0
        ? ['manageChannels', 'manageMessages']
        : elapsedSec >= 7.2
        ? ['manageChannels']
        : []
      : ['manageChannels', 'manageMessages'];
  const roleAssigned = articleId === 'roles-and-permissions' && elapsedSec >= 13.0;
  const roleModalOpen = articleId === 'roles-and-permissions' && elapsedSec < 14.3;

  const dmScreenMode = articleId === 'verified-dm-gate' && elapsedSec >= 9.6;
  const dmAccepted = articleId === 'verified-dm-gate' && elapsedSec >= 12.6;
  const dmSentReply = articleId === 'verified-dm-gate' && elapsedSec >= 15.6;

  const groupEmojiOpen = articleId === 'group-chats-and-shortcuts' && elapsedSec >= 5.4 && elapsedSec < 7.8;
  const groupSentMsg = articleId === 'group-chats-and-shortcuts' && elapsedSec >= 8.1;
  const groupReactionCount = articleId === 'group-chats-and-shortcuts' && elapsedSec >= 9.6 ? 3 : 2;
  const switcherOpen =
    articleId === 'group-chats-and-shortcuts' && elapsedSec >= 11.0 && elapsedSec < 15.1;

  const profileStatus: UserStatus =
    articleId === 'profiles-and-soundpacks'
      ? elapsedSec < 2.2
        ? 'online'
        : elapsedSec < 4.4
        ? 'idle'
        : elapsedSec < 6.4
        ? 'dnd'
        : 'online'
      : articleId === 'realms-manifesto'
      ? elapsedSec >= 5.4 && elapsedSec < 7.8
        ? 'idle'
        : 'online'
      : 'online';
  const activeSoundPack: 'obsidian' | 'aether' | 'tactile' | 'silent' =
    articleId === 'profiles-and-soundpacks' && elapsedSec >= 9.2 ? 'aether' : 'obsidian';

  const manifestoDockOpen =
    articleId === 'realms-manifesto' && elapsedSec >= 2.2 && elapsedSec < 8.4;

  const entities = useMemo(
    () =>
      buildDemoEntities(locale, {
        hasTurnuvaCategory: serverHasTurnuva,
        roleAssigned,
        roleColor,
        rolePerms,
        presenceStatus: profileStatus,
        soundPack: activeSoundPack,
        dmAccepted,
        dmSentReply,
        groupSentMessage: groupSentMsg,
        groupReactionCount,
        manifestoPurpleAssigned: articleId === 'realms-manifesto',
      }),
    [
      locale,
      serverHasTurnuva,
      roleAssigned,
      roleColor,
      rolePerms,
      profileStatus,
      activeSoundPack,
      dmAccepted,
      dmSentReply,
      groupSentMsg,
      groupReactionCount,
      articleId,
    ]
  );

  // Target-locked pointer waypoints: moves right to exact DOM button/input center
  const pointer = useMemo(() => {
    const map = resolvedTargetsRef.current;

    if (articleId === 'server-architecture') {
      return sampleHumanCursor(
        [
          { t: 0.0, x: 46, y: 48 },
          { t: 1.0, target: 'server-header-btn', x: 18, y: 4.5 },
          { t: 1.35, target: 'server-header-btn', x: 18, y: 4.5, clickStart: 1.35, clickEnd: 1.6 },
          { t: 2.0, target: 'server-header-btn', x: 18, y: 4.5 },
          { t: 2.95, target: 'menu-create-category', x: 19, y: 46 },
          { t: 3.35, target: 'menu-create-category', x: 19, y: 46, clickStart: 3.35, clickEnd: 3.6 },
          { t: 4.2, target: 'menu-create-category', x: 19, y: 46 }, // settle while modal opens
          { t: 5.05, target: 'input-custom-category', anchorX: 0.25, x: 44, y: 41.5 },
          { t: 5.3, target: 'input-custom-category', anchorX: 0.25, x: 44, y: 41.5, clickStart: 5.3, clickEnd: 5.52 },
          { t: 6.95, target: 'input-custom-category', anchorX: 0.72, x: 56, y: 41.5 }, // stay parked while typing Turnuva
          { t: 7.75, target: 'input-channel-name', anchorX: 0.25, x: 44, y: 57.5 },
          { t: 8.0, target: 'input-channel-name', anchorX: 0.25, x: 44, y: 57.5, clickStart: 8.0, clickEnd: 8.22 },
          { t: 10.2, target: 'input-channel-name', anchorX: 0.72, x: 56, y: 57.5 }, // stay parked while typing eslesmeler
          { t: 11.15, target: 'btn-create-channel', x: 50, y: 80 },
          { t: 11.6, target: 'btn-create-channel', x: 50, y: 80, clickStart: 11.6, clickEnd: 11.9 },
          { t: 12.8, x: 19, y: 66 },
          { t: 14.8, x: 19, y: 66 },
        ],
        elapsedSec,
        map
      );
    }

    if (articleId === 'roles-and-permissions') {
      return sampleHumanCursor(
        [
          { t: 0.0, x: 50, y: 34 },
          { t: 0.8, target: 'role-name-input', anchorX: 0.25, x: 46, y: 35, clickStart: 0.8, clickEnd: 1.05 },
          { t: 3.3, target: 'role-name-input', anchorX: 0.72, x: 58, y: 35 }, // park while typing Moderatör
          { t: 4.3, target: 'role-swatch-#9B59B6', x: 56, y: 47 },
          { t: 4.85, target: 'role-swatch-#9B59B6', x: 56, y: 47, clickStart: 4.85, clickEnd: 5.15 },
          { t: 6.2, target: 'perm-check-manageChannels', x: 65, y: 59 },
          { t: 6.8, target: 'perm-check-manageChannels', x: 65, y: 59, clickStart: 6.8, clickEnd: 7.1 },
          { t: 8.1, target: 'perm-check-manageMessages', x: 65, y: 74 },
          { t: 8.65, target: 'perm-check-manageMessages', x: 65, y: 74, clickStart: 8.65, clickEnd: 8.95 },
          { t: 10.0, target: 'tab-members', x: 49, y: 19.5 },
          { t: 10.55, target: 'tab-members', x: 49, y: 19.5, clickStart: 10.55, clickEnd: 10.85 },
          { t: 11.4, target: 'tab-members', x: 49, y: 19.5 },
          { t: 12.25, target: 'member-role-chip-role-mod', x: 52, y: 53.5 },
          { t: 12.75, target: 'member-role-chip-role-mod', x: 52, y: 53.5, clickStart: 12.75, clickEnd: 13.05 },
          { t: 15.1, x: 86, y: 24 },
          { t: 17.6, x: 86, y: 24 },
        ],
        elapsedSec,
        map
      );
    }

    if (articleId === 'verified-dm-gate') {
      return sampleHumanCursor(
        [
          { t: 0.0, x: 48, y: 31 },
          { t: 0.7, target: 'add-friend-handle', anchorX: 0.25, x: 45, y: 31, clickStart: 0.7, clickEnd: 0.95 },
          { t: 3.1, target: 'add-friend-handle', anchorX: 0.65, x: 55, y: 31 }, // typing @selin
          { t: 4.0, target: 'add-friend-note', anchorX: 0.25, x: 45, y: 41.5 },
          { t: 4.45, target: 'add-friend-note', anchorX: 0.25, x: 45, y: 41.5, clickStart: 4.45, clickEnd: 4.7 },
          { t: 7.2, target: 'add-friend-note', anchorX: 0.65, x: 58, y: 41.5 }, // typing note
          { t: 8.1, target: 'add-friend-submit', x: 69, y: 32 },
          { t: 8.6, target: 'add-friend-submit', x: 69, y: 32, clickStart: 8.6, clickEnd: 8.9 },
          { t: 10.0, target: 'add-friend-submit', x: 69, y: 32 }, // wait for DM screen
          { t: 11.2, target: 'dm-accept-request', x: 85, y: 89.5 },
          { t: 12.2, target: 'dm-accept-request', x: 85, y: 89.5, clickStart: 12.2, clickEnd: 12.55 },
          { t: 13.5, target: 'chat-composer', anchorX: 0.2, x: 45, y: 89.5 },
          { t: 13.85, target: 'chat-composer', anchorX: 0.2, x: 45, y: 89.5, clickStart: 13.85, clickEnd: 14.1 },
          { t: 15.6, target: 'chat-composer', anchorX: 0.55, x: 60, y: 89.5 },
          { t: 17.5, target: 'chat-composer', anchorX: 0.55, x: 60, y: 89.5 },
        ],
        elapsedSec,
        map
      );
    }

    if (articleId === 'group-chats-and-shortcuts') {
      return sampleHumanCursor(
        [
          { t: 0.0, x: 52, y: 88 },
          { t: 0.85, target: 'chat-composer', anchorX: 0.2, x: 45, y: 89.5, clickStart: 0.85, clickEnd: 1.1 },
          { t: 4.1, target: 'chat-composer', anchorX: 0.55, x: 60, y: 89.5 }, // typing message
          { t: 4.85, target: 'chat-emoji-btn', x: 89, y: 89.5 },
          { t: 5.2, target: 'chat-emoji-btn', x: 89, y: 89.5, clickStart: 5.2, clickEnd: 5.45 },
          { t: 6.3, target: 'emoji-picker-🔥', x: 79, y: 58 },
          { t: 7.3, target: 'emoji-picker-🔥', x: 79, y: 58, clickStart: 7.3, clickEnd: 7.65 },
          { t: 8.6, target: 'reaction-pill-🔥', x: 46, y: 69 },
          { t: 9.3, target: 'reaction-pill-🔥', x: 46, y: 69, clickStart: 9.3, clickEnd: 9.6 },
          { t: 11.4, target: 'quick-switcher-input', anchorX: 0.25, x: 46, y: 34 },
          { t: 13.7, target: 'quick-switcher-input', anchorX: 0.55, x: 56, y: 34 }, // typing genel
          { t: 14.5, target: 'quick-switcher-item-0', x: 50, y: 46.5 },
          { t: 14.85, target: 'quick-switcher-item-0', x: 50, y: 46.5, clickStart: 14.85, clickEnd: 15.1 },
          { t: 17.2, target: 'quick-switcher-item-0', x: 50, y: 46.5 },
        ],
        elapsedSec,
        map
      );
    }

    if (articleId === 'profiles-and-soundpacks') {
      return sampleHumanCursor(
        [
          { t: 0.0, x: 30, y: 72 },
          { t: 1.5, target: 'user-dock-profile-btn', x: 24, y: 80, clickStart: 1.85, clickEnd: 2.15 },
          { t: 3.7, target: 'user-dock-profile-btn', x: 24, y: 80, clickStart: 4.05, clickEnd: 4.35 },
          { t: 5.7, target: 'user-dock-profile-btn', x: 24, y: 80, clickStart: 6.05, clickEnd: 6.35 },
          { t: 8.0, target: 'demo-soundpack-aether', x: 70, y: 45 },
          { t: 8.85, target: 'demo-soundpack-aether', x: 70, y: 45, clickStart: 8.85, clickEnd: 9.2 },
          { t: 11.2, x: 30, y: 42 },
          { t: 14.2, x: 30, y: 42 },
        ],
        elapsedSec,
        map
      );
    }

    // DEMO 6: Realms Manifesto (Full workspace: server banner, role tints, click UserDock to pop Frosted Card)
    return sampleHumanCursor(
      [
        { t: 0.0, x: 54, y: 44 },
        { t: 1.4, target: 'user-dock-profile-btn', x: 18, y: 92 },
        { t: 1.9, target: 'user-dock-profile-btn', x: 18, y: 92, clickStart: 1.9, clickEnd: 2.2 },
        { t: 4.4, target: 'user-dock-status-idle', x: 18, y: 74 },
        { t: 5.05, target: 'user-dock-status-idle', x: 18, y: 74, clickStart: 5.05, clickEnd: 5.38 },
        { t: 7.7, target: 'user-dock-profile-btn', x: 18, y: 92 },
        { t: 8.1, target: 'user-dock-profile-btn', x: 18, y: 92, clickStart: 8.1, clickEnd: 8.4 },
        { t: 10.2, x: 86, y: 26 },
        { t: 13.5, x: 86, y: 26 },
      ],
      elapsedSec,
      map
    );
  }, [articleId, elapsedSec]);

  return (
    <figure className="my-10 space-y-3">
      <div className="rounded-2xl border border-[#2B2B36] bg-[#131318] overflow-hidden shadow-[0_24px_64px_rgba(0,0,0,0.48)]">
        {/* 16:9 Clean Looping Real-Component Stage (No buttons, no bars) */}
        <div
          ref={stageWrapRef}
          className="relative w-full aspect-[16/9] bg-[#0B0C14] overflow-hidden select-none"
        >
          <div
            ref={stageCanvasRef}
            className="relative w-[960px] h-[540px] origin-top-left overflow-hidden"
            style={{ transform: `scale(${stageScale})` }}
          >
            {/* DEMO 1: Server Architecture */}
            {articleId === 'server-architecture' && (
              <div className="relative w-full h-full flex bg-[#121214] pointer-events-none">
                <div className="relative flex h-full shrink-0">
                  <RealmRail
                    locale={locale}
                    realms={entities.realms}
                    activeView={entities.mainRealm.id}
                    unreadDmsCount={2}
                    pendingFriendsCount={1}
                    onSelectHome={NOOP}
                    onSelectRealm={NOOP}
                    onOpenCreateRealm={NOOP}
                    onOpenDiscover={NOOP}
                  />
                  <RealmSidebar
                    realm={entities.mainRealm}
                    user={entities.deniz}
                    locale={locale}
                    activeChannelId={serverHasTurnuva ? 'ch-turnuva' : 'ch-genel'}
                    onSelectChannel={NOOP}
                    onOpenCreateChannel={NOOP}
                    onOpenEditChannel={NOOP}
                    onOpenEditCategory={NOOP}
                    onOpenServerSettings={NOOP}
                    onToggleMembersPanel={NOOP}
                    onLeaveRealm={NOOP}
                    previewMenuOpen={serverMenuOpen}
                    previewHighlightItem={
                      elapsedSec >= 2.85 && elapsedSec < 3.6 ? 'createCategory' : null
                    }
                  />
                  <div className="absolute bottom-2 left-2 w-[296px] z-30">
                    <UserDock
                      user={entities.deniz}
                      locale={locale}
                      onToggleMute={NOOP}
                      onToggleDeafen={NOOP}
                      onChangeStatus={NOOP}
                      onOpenSettings={NOOP}
                    />
                  </div>
                </div>

                <ChatView
                  currentUser={entities.deniz}
                  locale={locale}
                  scopeType="channel"
                  scopeId={serverHasTurnuva ? 'ch-turnuva' : 'ch-genel'}
                  realm={entities.mainRealm}
                  channel={
                    serverHasTurnuva
                      ? entities.mainRealm.channels[entities.mainRealm.channels.length - 1]
                      : entities.mainRealm.channels[0]
                  }
                  members={entities.members}
                  messages={
                    serverHasTurnuva
                      ? [
                          {
                            id: 'turnuva-welcome',
                            scopeType: 'channel',
                            scopeId: 'ch-turnuva',
                            authorId: entities.deniz.id,
                            author: entities.deniz,
                            content: isTr
                              ? 'Turnuva kategorisi ve #eslesmeler kanalı yayında!'
                              : 'Tournament category and #brackets channel are live!',
                            attachmentUrl: null,
                            isSystem: false,
                            replyToId: null,
                            replyPreview: null,
                            pinned: false,
                            editedAt: null,
                            createdAt: Date.now(),
                            reactions: [{ emoji: '🎉', userIds: [entities.ece.id, entities.selin.id] }],
                          },
                        ]
                      : entities.channelMessages
                  }
                  typingUsers={[]}
                  showMembersPanel={false}
                  onToggleMembersPanel={NOOP}
                  onEmitTyping={NOOP}
                  onStartDmWithUser={NOOP_ASYNC}
                  onSendFriendRequestByHandle={NOOP_ASYNC}
                  previewMode
                />

                <AnimatePresence>
                  {serverModalOpen && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.25 }}
                      className="absolute inset-0 z-40 bg-black/65 flex items-center justify-center p-6"
                    >
                      <CreateChannelModal
                        embedded
                        realmId={entities.mainRealm.id}
                        existingCategories={['Text Channels', 'Rooms']}
                        initialNewCategory
                        locale={locale}
                        onClose={NOOP}
                        onCreated={NOOP_ASYNC}
                        previewSelectedCat="__new__"
                        previewCustomCategory={typeTextInWindow(
                          isTr ? 'Turnuva' : 'Tournament',
                          elapsedSec,
                          5.6,
                          6.85
                        )}
                        previewChannelName={typeTextInWindow(
                          isTr ? 'eslesmeler' : 'brackets',
                          elapsedSec,
                          8.3,
                          10.1
                        )}
                        previewChannelTopic=""
                      />
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

            {/* DEMO 2: Roles & Permissions */}
            {articleId === 'roles-and-permissions' && (
              <div className="relative w-full h-full flex bg-[#121214] pointer-events-none">
                <div className="relative flex h-full shrink-0">
                  <RealmRail
                    locale={locale}
                    realms={entities.realms}
                    activeView={entities.mainRealm.id}
                    unreadDmsCount={2}
                    pendingFriendsCount={1}
                    onSelectHome={NOOP}
                    onSelectRealm={NOOP}
                    onOpenCreateRealm={NOOP}
                    onOpenDiscover={NOOP}
                  />
                  <RealmSidebar
                    realm={entities.mainRealm}
                    user={entities.deniz}
                    locale={locale}
                    activeChannelId="ch-genel"
                    onSelectChannel={NOOP}
                    onOpenCreateChannel={NOOP}
                    onOpenServerSettings={NOOP}
                    onToggleMembersPanel={NOOP}
                    onLeaveRealm={NOOP}
                  />
                  <div className="absolute bottom-2 left-2 w-[296px] z-30">
                    <UserDock
                      user={entities.deniz}
                      locale={locale}
                      onToggleMute={NOOP}
                      onToggleDeafen={NOOP}
                      onChangeStatus={NOOP}
                      onOpenSettings={NOOP}
                    />
                  </div>
                </div>

                <ChatView
                  currentUser={entities.deniz}
                  locale={locale}
                  scopeType="channel"
                  scopeId="ch-genel"
                  realm={entities.mainRealm}
                  channel={entities.mainRealm.channels[0]}
                  members={entities.members}
                  messages={entities.channelMessages}
                  typingUsers={[]}
                  showMembersPanel
                  onToggleMembersPanel={NOOP}
                  onEmitTyping={NOOP}
                  onStartDmWithUser={NOOP_ASYNC}
                  onSendFriendRequestByHandle={NOOP_ASYNC}
                  previewMode
                />

                <AnimatePresence>
                  {roleModalOpen && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.28 }}
                      className="absolute inset-0 z-40 bg-black/70 flex items-center justify-center p-4"
                    >
                      <div className="w-[512px] max-h-[480px] overflow-hidden">
                        <ServerSettingsModal
                          embedded
                          realm={entities.mainRealm}
                          currentUserId={entities.deniz.id}
                          locale={locale}
                          onClose={NOOP}
                          onUpdated={NOOP_ASYNC}
                          previewTab={elapsedSec >= 10.75 ? 'members' : 'roles'}
                          previewSelectedRoleId="role-mod"
                          previewRoleName={typeTextInWindow(
                            isTr ? 'Moderatör' : 'Moderator',
                            elapsedSec,
                            1.15,
                            3.2
                          )}
                          previewRoleColor={roleColor}
                          previewRolePerms={rolePerms}
                          previewExpandedMemberId={elapsedSec >= 11.1 ? entities.ece.id : null}
                        />
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

            {/* DEMO 3: Verified DM Gate */}
            {articleId === 'verified-dm-gate' && (
              <div className="relative w-full h-full flex bg-[#121214] pointer-events-none">
                <div className="relative flex h-full shrink-0">
                  <RealmRail
                    locale={locale}
                    realms={entities.realms}
                    activeView="home"
                    unreadDmsCount={dmAccepted ? 0 : 1}
                    pendingFriendsCount={dmAccepted ? 0 : 1}
                    onSelectHome={NOOP}
                    onSelectRealm={NOOP}
                    onOpenCreateRealm={NOOP}
                    onOpenDiscover={NOOP}
                  />
                  <HomeSidebar
                    user={entities.deniz}
                    locale={locale}
                    dms={entities.dms}
                    activeDmId={dmScreenMode ? 'dm-selin' : null}
                    pendingFriendsCount={dmAccepted ? 0 : 1}
                    onSelectFriends={NOOP}
                    onSelectDm={NOOP}
                    onOpenCreateDm={NOOP}
                    onOpenQuickSwitcher={NOOP}
                  />
                  <div className="absolute bottom-2 left-2 w-[296px] z-30">
                    <UserDock
                      user={entities.deniz}
                      locale={locale}
                      onToggleMute={NOOP}
                      onToggleDeafen={NOOP}
                      onChangeStatus={NOOP}
                      onOpenSettings={NOOP}
                    />
                  </div>
                </div>

                {!dmScreenMode ? (
                  <FriendsView
                    locale={locale}
                    friends={entities.friends}
                    onRefreshFriends={NOOP_ASYNC}
                    onStartDmWithUser={NOOP_ASYNC}
                    onOpenCreateGroup={NOOP}
                    onOpenDiscover={NOOP}
                    previewMode
                    previewTab="add"
                    previewHandleInput={typeTextInWindow('@selin', elapsedSec, 1.05, 2.95)}
                    previewNoteInput={typeTextInWindow(
                      isTr ? 'akşam maç var mı?' : 'on for games tonight?',
                      elapsedSec,
                      4.85,
                      7.1
                    )}
                    previewFeedback={
                      elapsedSec >= 8.85
                        ? {
                            kind: 'ok',
                            text: isTr
                              ? 'Arkadaşlık isteği gönderildi.'
                              : 'Friend request sent.',
                          }
                        : null
                    }
                  />
                ) : (
                  <ChatView
                    currentUser={entities.deniz}
                    locale={locale}
                    scopeType="dm"
                    scopeId="dm-selin"
                    dm={entities.selinDm}
                    friends={entities.friends}
                    friendsLoaded
                    members={[entities.deniz, entities.selin]}
                    messages={entities.dmMessages}
                    typingUsers={[]}
                    showMembersPanel={false}
                    onToggleMembersPanel={NOOP}
                    onEmitTyping={NOOP}
                    onStartDmWithUser={NOOP_ASYNC}
                    onSendFriendRequestByHandle={NOOP_ASYNC}
                    previewMode
                    previewDmLocked={!dmAccepted}
                    previewAcceptHighlight={elapsedSec >= 11.2 && elapsedSec < 12.6}
                    previewComposerText={
                      elapsedSec >= 14.15 && elapsedSec < 15.6
                        ? typeTextInWindow(
                            isTr ? 'Kabul ettim, 9da lobideyiz!' : 'Accepted, see you in lobby at 9!',
                            elapsedSec,
                            14.15,
                            15.5
                          )
                        : ''
                    }
                  />
                )}
              </div>
            )}

            {/* DEMO 4: Group Chats + Animated Emojis + Ctrl+K Quick Switcher */}
            {articleId === 'group-chats-and-shortcuts' && (
              <div className="relative w-full h-full flex bg-[#121214] pointer-events-none">
                <div className="relative flex h-full shrink-0">
                  <RealmRail
                    locale={locale}
                    realms={entities.realms}
                    activeView={elapsedSec >= 15.0 ? entities.mainRealm.id : 'home'}
                    unreadDmsCount={2}
                    pendingFriendsCount={0}
                    onSelectHome={NOOP}
                    onSelectRealm={NOOP}
                    onOpenCreateRealm={NOOP}
                    onOpenDiscover={NOOP}
                  />
                  {elapsedSec >= 15.0 ? (
                    <RealmSidebar
                      realm={entities.mainRealm}
                      user={entities.deniz}
                      locale={locale}
                      activeChannelId="ch-genel"
                      onSelectChannel={NOOP}
                      onOpenCreateChannel={NOOP}
                      onOpenServerSettings={NOOP}
                      onToggleMembersPanel={NOOP}
                      onLeaveRealm={NOOP}
                    />
                  ) : (
                    <HomeSidebar
                      user={entities.deniz}
                      locale={locale}
                      dms={entities.dms}
                      activeDmId="dm-group"
                      pendingFriendsCount={0}
                      onSelectFriends={NOOP}
                      onSelectDm={NOOP}
                      onOpenCreateDm={NOOP}
                      onOpenQuickSwitcher={NOOP}
                    />
                  )}
                  <div className="absolute bottom-2 left-2 w-[296px] z-30">
                    <UserDock
                      user={entities.deniz}
                      locale={locale}
                      onToggleMute={NOOP}
                      onToggleDeafen={NOOP}
                      onChangeStatus={NOOP}
                      onOpenSettings={NOOP}
                    />
                  </div>
                </div>

                {elapsedSec >= 15.0 ? (
                  <ChatView
                    currentUser={entities.deniz}
                    locale={locale}
                    scopeType="channel"
                    scopeId="ch-genel"
                    realm={entities.mainRealm}
                    channel={entities.mainRealm.channels[0]}
                    members={entities.members}
                    messages={entities.channelMessages}
                    typingUsers={[]}
                    showMembersPanel={false}
                    onToggleMembersPanel={NOOP}
                    onEmitTyping={NOOP}
                    onStartDmWithUser={NOOP_ASYNC}
                    onSendFriendRequestByHandle={NOOP_ASYNC}
                    previewMode
                  />
                ) : (
                  <ChatView
                    currentUser={entities.deniz}
                    locale={locale}
                    scopeType="dm"
                    scopeId="dm-group"
                    dm={entities.groupDm}
                    members={entities.members}
                    messages={entities.groupMessages}
                    typingUsers={[]}
                    showMembersPanel={false}
                    onToggleMembersPanel={NOOP}
                    onEmitTyping={NOOP}
                    onStartDmWithUser={NOOP_ASYNC}
                    onSendFriendRequestByHandle={NOOP_ASYNC}
                    previewMode
                    previewComposerText={
                      elapsedSec >= 1.2 && elapsedSec < 8.1
                        ? typeTextInWindow(
                            isTr ? 'Harika, 9da başlıyoruz' : 'Awesome, starting at 9pm',
                            elapsedSec,
                            1.2,
                            4.0
                          ) + (elapsedSec >= 7.55 ? ' 🔥' : '')
                        : ''
                    }
                    previewOpenEmojiPicker={groupEmojiOpen}
                  />
                )}

                <AnimatePresence>
                  {switcherOpen && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.22 }}
                      className="absolute inset-0 z-40 bg-black/70 flex flex-col items-center pt-16 p-6"
                    >
                      <div className="mb-3 flex items-center gap-1.5 text-xs font-mono text-[#DBDEE1]">
                        <kbd className="px-2 py-1 rounded bg-[#222229] border border-[#383844]">Ctrl</kbd>
                        <span>+</span>
                        <kbd className="px-2 py-1 rounded bg-[#222229] border border-[#383844]">K</kbd>
                      </div>
                      <QuickSwitcherModal
                        embedded
                        locale={locale}
                        currentUser={entities.deniz}
                        dms={entities.dms}
                        realms={entities.realms}
                        onClose={NOOP}
                        onSelectDm={NOOP}
                        onSelectChannel={NOOP}
                        previewQuery={typeTextInWindow(
                          isTr ? 'genel' : 'general',
                          elapsedSec,
                          11.75,
                          13.55
                        )}
                      />
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

            {/* DEMO 5: Profile Card + Sound Packs */}
            {articleId === 'profiles-and-soundpacks' && (
              <div className="relative w-full h-full overflow-hidden bg-[#101018] pointer-events-none flex items-center justify-center px-12">
                <div className="grid grid-cols-12 items-center gap-10 w-full max-w-[780px]">
                  <div className="col-span-6 flex flex-col items-center gap-2.5">
                    <div className="w-[300px] shadow-2xl">
                      <ProfileCard user={entities.deniz} locale={locale} isSelf />
                    </div>
                    <div className="w-[300px]">
                      <UserDock
                        user={entities.deniz}
                        locale={locale}
                        onToggleMute={NOOP}
                        onToggleDeafen={NOOP}
                        onChangeStatus={NOOP}
                        onOpenSettings={NOOP}
                      />
                    </div>
                  </div>

                  <div className="col-span-6 rounded-xl bg-[#18181C]/95 border border-[#2B2B36] p-5 shadow-2xl space-y-3">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#949BA4]">
                      {isTr ? 'Ses ve Bildirim Paketi' : 'Sound & Notification Pack'}
                    </p>
                    <div className="grid grid-cols-2 gap-2.5">
                      {(
                        [
                          { id: 'obsidian', title: 'Obsidian', desc: isTr ? 'Derin & net' : 'Deep & crisp' },
                          { id: 'aether', title: 'Aether', desc: isTr ? 'Parlak tonlar' : 'Bright chimes' },
                          { id: 'tactile', title: 'Tactile', desc: isTr ? 'Kısa klikler' : 'Tight clicks' },
                          { id: 'silent', title: isTr ? 'Sessiz' : 'Silent', desc: isTr ? 'Bildirim yok' : 'Muted' },
                        ] as const
                      ).map((pack) => {
                        const active = pack.id === activeSoundPack;
                        return (
                          <div
                            key={pack.id}
                            data-demo-target={`demo-soundpack-${pack.id}`}
                            className={`rounded-lg border p-3 transition-colors duration-200 ${
                              active
                                ? 'bg-[#7C3AED]/20 border-[#A78BFA] text-white'
                                : 'bg-[#121214] border-[#26262C] text-[#B5BAC1]'
                            }`}
                          >
                            <p className="text-xs font-bold">{pack.title}</p>
                            <p className="text-[11px] text-[#80848E]">{pack.desc}</p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* DEMO 6: Realms Manifesto (Server Banner + Role Tints + Frosted Profile Popover, Zero Clutter) */}
            {articleId === 'realms-manifesto' && (
              <div className="relative w-full h-full flex bg-[#121214] pointer-events-none">
                <div className="relative flex h-full shrink-0">
                  <RealmRail
                    locale={locale}
                    realms={entities.realms}
                    activeView={entities.mainRealm.id}
                    unreadDmsCount={1}
                    pendingFriendsCount={0}
                    onSelectHome={NOOP}
                    onSelectRealm={NOOP}
                    onOpenCreateRealm={NOOP}
                    onOpenDiscover={NOOP}
                  />
                  <RealmSidebar
                    realm={entities.mainRealm}
                    user={entities.deniz}
                    locale={locale}
                    activeChannelId="ch-genel"
                    onSelectChannel={NOOP}
                    onOpenCreateChannel={NOOP}
                    onOpenServerSettings={NOOP}
                    onToggleMembersPanel={NOOP}
                    onLeaveRealm={NOOP}
                  />
                  <div className="absolute bottom-2 left-2 w-[296px] z-30">
                    <UserDock
                      user={entities.deniz}
                      locale={locale}
                      onToggleMute={NOOP}
                      onToggleDeafen={NOOP}
                      onChangeStatus={NOOP}
                      onOpenSettings={NOOP}
                      previewMenuOpen={manifestoDockOpen}
                    />
                  </div>
                </div>

                <ChatView
                  currentUser={entities.deniz}
                  locale={locale}
                  scopeType="channel"
                  scopeId="ch-genel"
                  realm={entities.mainRealm}
                  channel={entities.mainRealm.channels[0]}
                  members={entities.members}
                  messages={entities.channelMessages}
                  typingUsers={[]}
                  showMembersPanel
                  onToggleMembersPanel={NOOP}
                  onEmitTyping={NOOP}
                  onStartDmWithUser={NOOP_ASYNC}
                  onSendFriendRequestByHandle={NOOP_ASYNC}
                  previewMode
                />
              </div>
            )}

            {/* Synchronized Exact-Target Pointer */}
            <HumanPointer
              x={pointer.x}
              y={pointer.y}
              pressing={pointer.pressing}
              justClicked={pointer.justClicked}
            />
          </div>
        </div>
      </div>

      {caption && (
        <figcaption className="text-[13px] text-[#8E8E9E] leading-relaxed px-1">
          {caption}
        </figcaption>
      )}
    </figure>
  );
}
