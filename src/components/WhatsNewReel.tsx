import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Captions,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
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
  WhatsNewClip,
} from '../shared/types';
import { ChatView } from './ChatView';
import { FriendsView } from './FriendsView';
import { HomeSidebar } from './HomeSidebar';
import { CreateChannelModal, QuickSwitcherModal, ServerSettingsModal } from './Modals';
import { ProfileCard } from './ProfileCard';
import { RealmRail } from './RealmRail';
import { RealmSidebar } from './RealmSidebar';
import { TransparentLogo } from './TransparentLogo';
import { UserDock } from './UserDock';

interface WhatsNewReelProps {
  locale: LocaleCode;
  chapters: WhatsNewClip[];
  activeSceneIdx: number;
  playSignal: number;
  onSceneChange: (index: number) => void;
}

const NOOP = () => {};
const NOOP_ASYNC = async () => {};
const EASE_OUT_EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];

const REALM_BANNER_SVG =
  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 480 220'><defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0%25' stop-color='%2323276B'/><stop offset='50%25' stop-color='%235865F2'/><stop offset='100%25' stop-color='%237C3AED'/></linearGradient></defs><rect width='480' height='220' fill='url(%23g)'/><circle cx='390' cy='52' r='74' fill='%23A5B4FC' fill-opacity='0.22'/><circle cx='110' cy='180' r='90' fill='%23C084FC' fill-opacity='0.18'/></svg>";

const USER_BANNER_SVG =
  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 480 180'><defs><linearGradient id='ug' x1='0' y1='0' x2='1' y2='1'><stop offset='0%25' stop-color='%231E293B'/><stop offset='55%25' stop-color='%234338CA'/><stop offset='100%25' stop-color='%236366F1'/></linearGradient></defs><rect width='480' height='180' fill='url(%23ug)'/></svg>";

const PHOTO_ATTACHMENT_SVG =
  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 640 360'><defs><linearGradient id='pg' x1='0' y1='0' x2='1' y2='1'><stop offset='0%25' stop-color='%231E1B4B'/><stop offset='50%25' stop-color='%234338CA'/><stop offset='100%25' stop-color='%230F172A'/></linearGradient></defs><rect width='640' height='360' fill='url(%23pg)'/><circle cx='500' cy='95' r='55' fill='%23818CF8' fill-opacity='0.28'/><path d='M0 290 L180 180 L340 265 L480 155 L640 250 L640 360 L0 360 Z' fill='%23312E81' fill-opacity='0.82'/><text x='36' y='58' fill='%23E0E7FF' font-family='sans-serif' font-size='22' font-weight='700'>Gece Turnuvası · Setup</text></svg>";

function sliceTyped(text: string, progress: number, start: number, end: number): string {
  if (progress <= start) return '';
  if (progress >= end) return text;
  const ratio = (progress - start) / Math.max(0.001, end - start);
  const count = Math.floor(ratio * text.length);
  return text.slice(0, count);
}

interface CursorKeyframe {
  at: number;
  x: number;
  y: number;
  click?: boolean;
}

function interpolateCursor(
  keyframes: CursorKeyframe[],
  progress: number
): { x: number; y: number; clicking: boolean } {
  if (keyframes.length === 0) return { x: 50, y: 50, clicking: false };
  if (progress <= keyframes[0].at) {
    return {
      x: keyframes[0].x,
      y: keyframes[0].y,
      clicking: Boolean(keyframes[0].click && Math.abs(progress - keyframes[0].at) < 0.03),
    };
  }
  for (let i = 0; i < keyframes.length - 1; i++) {
    const a = keyframes[i];
    const b = keyframes[i + 1];
    if (progress >= a.at && progress <= b.at) {
      const span = Math.max(0.0001, b.at - a.at);
      const tRaw = (progress - a.at) / span;
      // Smoothstep easing
      const tEase = tRaw * tRaw * (3 - 2 * tRaw);
      const x = a.x + (b.x - a.x) * tEase;
      const y = a.y + (b.y - a.y) * tEase;
      const clicking =
        (Boolean(a.click) && progress - a.at < 0.035) ||
        (Boolean(b.click) && b.at - progress < 0.02);
      return { x, y, clicking };
    }
  }
  const last = keyframes[keyframes.length - 1];
  return {
    x: last.x,
    y: last.y,
    clicking: Boolean(last.click && progress - last.at < 0.04),
  };
}

function StageCursor({ x, y, clicking }: { x: number; y: number; clicking: boolean }) {
  return (
    <div
      className="pointer-events-none absolute z-50"
      style={{
        left: `${x}%`,
        top: `${y}%`,
        transform: `translate(-4px, -3px) scale(${clicking ? 0.88 : 1})`,
        transition: 'transform 110ms ease-out',
      }}
      aria-hidden="true"
    >
      {clicking && (
        <span className="absolute -left-2.5 -top-2.5 w-7 h-7 rounded-full border-2 border-[#818CF8] bg-[#5865F2]/25 animate-ping" />
      )}
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        className="drop-shadow-[0_4px_10px_rgba(0,0,0,0.7)]"
      >
        <path
          d="M4.5 3.5L19.5 11.2L12.6 13.2L10.3 20.1L4.5 3.5Z"
          fill="#FFFFFF"
          stroke="#121214"
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

function buildShowcaseEntities(
  locale: LocaleCode,
  options: {
    hasNewCategory: boolean;
    roleAssigned: boolean;
    roleColor: string;
    rolePerms: RealmPermission[];
    presenceStatus: UserStatus;
    dmUnlockedMessage: boolean;
  }
) {
  const isTr = locale === 'tr';
  const now = Date.now();

  const deniz: UserProfile = {
    id: 'demo-deniz',
    username: 'deniz',
    tag: '1042',
    displayName: 'Deniz',
    avatarColor: '#5865F2',
    avatarUrl: null,
    bannerUrl: USER_BANNER_SVG,
    bannerColor: '#4338CA',
    bio: isTr
      ? 'Arayüz tasarımı, turnuva akşamları ve yeni sunucular.'
      : 'Interface design, tournament nights, and custom realms.',
    status: options.presenceStatus,
    effectiveStatus: options.presenceStatus,
    muted: false,
    deafened: false,
    soundPack: 'obsidian',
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
      name: isTr ? 'genel-sohbet' : 'general-chat',
      topic: isTr ? 'Günlük sohbet ve anlık paylaşımlar' : 'Daily chat and updates',
      type: 'text' as const,
      category: 'Text Channels',
      position: 0,
    },
    {
      id: 'ch-duyuru',
      realmId: 'realm-night',
      name: isTr ? 'duyurular' : 'announcements',
      topic: isTr ? 'Topluluk duyuruları' : 'Community announcements',
      type: 'text' as const,
      category: 'Text Channels',
      position: 1,
    },
    {
      id: 'ch-kareler',
      realmId: 'realm-night',
      name: isTr ? 'anlık-kareler' : 'photo-drops',
      topic: isTr ? 'Setup ve oyun kareleri' : 'Setups and screenshots',
      type: 'text' as const,
      category: 'Rooms',
      position: 2,
    },
  ];

  const channels = options.hasNewCategory
    ? [
        ...baseChannels,
        {
          id: 'ch-turnuva',
          realmId: 'realm-night',
          name: isTr ? 'turnuva-sohbet' : 'tournament-chat',
          topic: isTr ? 'Haftalık turnuva eşleşmeleri' : 'Weekly tournament brackets',
          type: 'text' as const,
          category: isTr ? 'Oyun Gecesi' : 'Game Night',
          position: 3,
        },
      ]
    : baseChannels;

  const modRole: RealmRole = {
    id: 'role-mod',
    realmId: 'realm-night',
    name: isTr ? 'Moderatör' : 'Moderator',
    color: options.roleColor,
    position: 0,
    permissions: options.rolePerms,
    createdAt: now - 1000 * 60 * 60,
  };

  const vipRole: RealmRole = {
    id: 'role-vip',
    realmId: 'realm-night',
    name: isTr ? 'Turnuva Kaptanı' : 'Team Captain',
    color: '#22C55E',
    position: 1,
    permissions: ['manageMessages'],
    createdAt: now - 1000 * 60 * 120,
  };

  const mainRealm: Realm = {
    id: 'realm-night',
    name: isTr ? 'Gece Tayfası' : 'Night Crew',
    iconColor: '#5865F2',
    iconUrl: null,
    bannerUrl: REALM_BANNER_SVG,
    inviteCode: 'REALMS26',
    ownerId: deniz.id,
    isPublic: true,
    createdAt: now - 1000 * 60 * 60 * 24 * 80,
    channels,
    roles: [modRole, vipRole],
    members: [
      { userId: deniz.id, role: 'owner', roleIds: [], permissions: [], user: deniz },
      {
        userId: ece.id,
        role: 'member',
        roleIds: options.roleAssigned ? [modRole.id] : [],
        permissions: options.roleAssigned ? options.rolePerms : [],
        user: ece,
      },
      { userId: selin.id, role: 'member', roleIds: [vipRole.id], permissions: ['manageMessages'], user: selin },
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
      state: 'pending_incoming',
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
    unreadCount: 1,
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

  const roleChatMessages: ChatMessage[] = [
    {
      id: 'rc-1',
      scopeType: 'channel',
      scopeId: 'ch-genel',
      authorId: deniz.id,
      author: deniz,
      content: isTr
        ? 'Yeni kategori ve rol izinleri aktif, yetkiler sadece isim rengine yansıyor.'
        : 'New categories and role permissions are live—clean colored names with zero badge clutter.',
      attachmentUrl: null,
      isSystem: false,
      replyToId: null,
      replyPreview: null,
      pinned: true,
      editedAt: null,
      createdAt: now - 1000 * 60 * 3,
      reactions: [{ emoji: '🔥', userIds: [ece.id, selin.id] }],
    },
    {
      id: 'rc-2',
      scopeType: 'channel',
      scopeId: 'ch-genel',
      authorId: ece.id,
      author: ece,
      content: isTr
        ? 'Moderatör rengi çok temiz durmuş, turnuva kanallarını düzenledim 🚀'
        : 'The moderator tint looks super clean—just organized the tournament channels 🚀',
      attachmentUrl: null,
      isSystem: false,
      replyToId: null,
      replyPreview: null,
      pinned: false,
      editedAt: null,
      createdAt: now - 1000 * 60 * 1,
      reactions: [
        { emoji: '👍', userIds: [deniz.id, selin.id, mert.id] },
        { emoji: '🎉', userIds: [deniz.id] },
      ],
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
        ? 'Arkadaşlık isteğini notla gönderdim, kabul ettiğin an yazışalım!'
        : 'Sent a friend request with a note—let’s chat as soon as you accept!',
      attachmentUrl: null,
      isSystem: false,
      replyToId: null,
      replyPreview: null,
      pinned: false,
      editedAt: null,
      createdAt: now - 1000 * 60 * 2,
      reactions: [],
    },
    ...(options.dmUnlockedMessage
      ? [
          {
            id: 'dm-2',
            scopeType: 'dm' as const,
            scopeId: 'dm-selin',
            authorId: deniz.id,
            author: deniz,
            content: isTr ? 'Kabul ettim! Akşam 9da lobideyiz 🎮🔥' : 'Accepted! Lobby at 9pm 🎮🔥',
            attachmentUrl: null,
            isSystem: false,
            replyToId: 'dm-1',
            replyPreview: {
              id: 'dm-1',
              authorName: selin.displayName,
              content: isTr ? 'Arkadaşlık isteğini notla gönderdim...' : 'Sent a friend request...',
            },
            pinned: false,
            editedAt: null,
            createdAt: now - 1000 * 8,
            reactions: [{ emoji: '❤️', userIds: [selin.id] }],
          },
        ]
      : []),
  ];

  const groupMessages: ChatMessage[] = [
    {
      id: 'g-1',
      scopeType: 'dm',
      scopeId: 'dm-group',
      authorId: ece.id,
      author: ece,
      content: isTr ? 'Bu akşamki turnuva masası hazır 😂🔥' : 'Tonight’s tournament setup is ready 😂🔥',
      attachmentUrl: PHOTO_ATTACHMENT_SVG,
      isSystem: false,
      replyToId: null,
      replyPreview: null,
      pinned: true,
      editedAt: null,
      createdAt: now - 1000 * 60 * 2,
      reactions: [
        { emoji: '🔥', userIds: [deniz.id, selin.id, mert.id] },
        { emoji: '👀', userIds: [deniz.id, selin.id] },
      ],
    },
    {
      id: 'g-2',
      scopeType: 'dm',
      scopeId: 'dm-group',
      authorId: selin.id,
      author: selin,
      content: isTr ? 'Harika görünüyor, Ctrl+K ile odalara geçelim!' : 'Looks crisp, let’s jump channels with Ctrl+K!',
      attachmentUrl: null,
      isSystem: false,
      replyToId: 'g-1',
      replyPreview: {
        id: 'g-1',
        authorName: ece.displayName,
        content: isTr ? 'Bu akşamki turnuva masası hazır 😂🔥' : 'Tonight’s tournament setup is ready 😂🔥',
      },
      pinned: false,
      editedAt: null,
      createdAt: now - 1000 * 40,
      reactions: [{ emoji: '🎉', userIds: [deniz.id, ece.id] }],
    },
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
    roleChatMessages,
    dmMessages,
    groupMessages,
  };
}

export function WhatsNewReel({
  locale,
  chapters,
  activeSceneIdx,
  playSignal,
  onSceneChange,
}: WhatsNewReelProps) {
  const [playing, setPlaying] = useState(true);
  const [muted, setMuted] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [showCaptions, setShowCaptions] = useState(true);
  const [progress, setProgress] = useState(0);
  const [stageScale, setStageScale] = useState(1);

  const stageWrapRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const playingRef = useRef(playing);
  playingRef.current = playing;
  const mutedRef = useRef(muted);
  mutedRef.current = muted;
  const sceneIdxRef = useRef(activeSceneIdx);
  sceneIdxRef.current = activeSceneIdx;
  const virtualElapsedRef = useRef(0);
  const lastFrameTsRef = useRef<number | null>(null);

  const currentClip = chapters[activeSceneIdx] ?? chapters[0];
  const isTr = locale === 'tr';

  const totalDurationSec = useMemo(
    () => chapters.reduce((acc, ch) => acc + (ch.durationSec || 8), 0),
    [chapters]
  );

  const currentOffsetSec = useMemo(() => {
    let sum = 0;
    for (let i = 0; i < activeSceneIdx; i++) {
      sum += chapters[i]?.durationSec || 8;
    }
    return sum + progress * (currentClip?.durationSec || 8);
  }, [chapters, activeSceneIdx, progress, currentClip?.durationSec]);

  // Fit 960x540 cinema stage smoothly
  useEffect(() => {
    const el = stageWrapRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const update = () => {
      const w = el.clientWidth;
      if (w > 0) setStageScale(w / 960);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const audioSrc = useMemo(() => {
    if (!currentClip) return '';
    if (currentClip.audioBase64 && currentClip.audioBase64.length > 0) {
      return `data:${currentClip.mimeType || 'audio/wav'};base64,${currentClip.audioBase64}`;
    }
    return currentClip.fallbackAudioUrl;
  }, [currentClip]);

  const advanceScene = useCallback(() => {
    const nextIdx = (sceneIdxRef.current + 1) % chapters.length;
    onSceneChange(nextIdx);
  }, [chapters.length, onSceneChange]);

  // Load and sync audio whenever active chapter or external playSignal changes
  useEffect(() => {
    const audio = audioRef.current;
    virtualElapsedRef.current = 0;
    lastFrameTsRef.current = null;
    setProgress(0);

    if (!audio || !audioSrc) return;
    audio.pause();
    audio.src = audioSrc;
    audio.currentTime = 0;
    audio.muted = mutedRef.current;

    if (playingRef.current) {
      const p = audio.play();
      if (p) {
        p.then(() => {
          setAutoplayBlocked(false);
        }).catch(() => {
          setAutoplayBlocked(true);
        });
      }
    }
  }, [activeSceneIdx, audioSrc, playSignal]);

  // React to explicit playSignal from parent ("Videoda İzle" button)
  useEffect(() => {
    if (playSignal === 0) return;
    setPlaying(true);
    setMuted(false);
    const audio = audioRef.current;
    if (audio) {
      audio.muted = false;
      audio.currentTime = 0;
      audio.play().then(() => setAutoplayBlocked(false)).catch(() => setAutoplayBlocked(true));
    }
  }, [playSignal]);

  // Toggle play/pause on <audio>
  const togglePlay = () => {
    const audio = audioRef.current;
    if (playing) {
      setPlaying(false);
      audio?.pause();
    } else {
      setPlaying(true);
      setAutoplayBlocked(false);
      if (audio) {
        audio.muted = muted;
        audio.play().catch(() => {});
      }
    }
  };

  const toggleMute = () => {
    const nextMuted = !muted;
    setMuted(nextMuted);
    const audio = audioRef.current;
    if (audio) {
      audio.muted = nextMuted;
      if (!nextMuted && playing) {
        audio.play().then(() => setAutoplayBlocked(false)).catch(() => {});
      }
    }
  };

  // Strict rAF timeline synced directly to Gemini TTS <audio> currentTime (or fallback clock when autoplay is blocked)
  useEffect(() => {
    let rafId = 0;
    const duration = currentClip?.durationSec || 8.3;

    const tick = (ts: number) => {
      const dt = lastFrameTsRef.current !== null ? (ts - lastFrameTsRef.current) / 1000 : 0;
      lastFrameTsRef.current = ts;

      const audio = audioRef.current;
      const audioActive =
        audio && !audio.paused && Number.isFinite(audio.duration) && audio.duration > 0;

      if (audioActive) {
        const p = Math.min(1, audio.currentTime / audio.duration);
        virtualElapsedRef.current = p * duration;
        setProgress(p);
      } else if (playingRef.current) {
        virtualElapsedRef.current += dt;
        const p = Math.min(1, virtualElapsedRef.current / duration);
        setProgress(p);
        if (p >= 1) {
          advanceScene();
          return;
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [activeSceneIdx, currentClip?.durationSec, advanceScene]);

  // Derived choreography flags strictly locked to `progress` (0..1)
  const scene1Created = activeSceneIdx === 0 && progress >= 0.84;
  const scene2RoleAssigned = activeSceneIdx === 1 && progress >= 0.68;
  const scene2RoleColor = activeSceneIdx === 1 && progress >= 0.34 ? '#EC4899' : '#5865F2';
  const scene2Perms: RealmPermission[] =
    activeSceneIdx === 1
      ? progress >= 0.52
        ? ['manageChannels', 'manageMessages']
        : progress >= 0.42
        ? ['manageChannels']
        : []
      : ['manageChannels', 'manageMessages'];
  const scene3UnlockedMsg = activeSceneIdx === 2 && progress >= 0.88;
  const scene5Status: UserStatus =
    activeSceneIdx === 4
      ? progress < 0.2
        ? 'online'
        : progress < 0.36
        ? 'idle'
        : progress < 0.52
        ? 'dnd'
        : 'online'
      : 'online';

  const data = useMemo(
    () =>
      buildShowcaseEntities(locale, {
        hasNewCategory: scene1Created || activeSceneIdx > 0,
        roleAssigned: scene2RoleAssigned || activeSceneIdx > 1,
        roleColor: scene2RoleColor,
        rolePerms: scene2Perms,
        presenceStatus: scene5Status,
        dmUnlockedMessage: scene3UnlockedMsg,
      }),
    [locale, scene1Created, activeSceneIdx, scene2RoleAssigned, scene2RoleColor, scene2Perms, scene5Status, scene3UnlockedMsg]
  );

  // Scene-specific animated cursor track
  const cursor = useMemo(() => {
    if (activeSceneIdx === 0) {
      return interpolateCursor(
        [
          { at: 0.02, x: 38, y: 45 },
          { at: 0.11, x: 18, y: 12, click: true }, // Server header menu
          { at: 0.22, x: 19, y: 39, click: true }, // "Kategori Oluştur" item
          { at: 0.38, x: 52, y: 45, click: true }, // Custom category input
          { at: 0.58, x: 52, y: 58, click: true }, // Channel name input
          { at: 0.82, x: 52, y: 80, click: true }, // Submit create
          { at: 0.93, x: 18, y: 63 }, // Point to new created category
        ],
        progress
      );
    }
    if (activeSceneIdx === 1) {
      return interpolateCursor(
        [
          { at: 0.02, x: 50, y: 40 },
          { at: 0.16, x: 64, y: 24, click: true }, // Create role / select
          { at: 0.33, x: 46, y: 47, click: true }, // Color swatch #EC4899
          { at: 0.42, x: 64, y: 59, click: true }, // Toggle manageChannels
          { at: 0.52, x: 64, y: 74, click: true }, // Toggle manageMessages
          { at: 0.62, x: 49, y: 19, click: true }, // Switch to Üyeler tab
          { at: 0.71, x: 52, y: 53, click: true }, // Assign Moderatör role
          { at: 0.88, x: 86, y: 25 }, // Point to colored Ece name in Member list
        ],
        progress
      );
    }
    if (activeSceneIdx === 2) {
      return interpolateCursor(
        [
          { at: 0.04, x: 48, y: 31, click: true }, // Handle input
          { at: 0.24, x: 48, y: 41, click: true }, // Note input
          { at: 0.4, x: 69, y: 32, click: true }, // Send friend request
          { at: 0.55, x: 86, y: 89 }, // Move toward Accept Request in DM lock
          { at: 0.72, x: 86, y: 89, click: true }, // Click Accept Request!
          { at: 0.88, x: 58, y: 89 }, // Composer unlocked
        ],
        progress
      );
    }
    if (activeSceneIdx === 3) {
      return interpolateCursor(
        [
          { at: 0.08, x: 54, y: 89, click: true }, // Composer
          { at: 0.32, x: 89, y: 89, click: true }, // Emoji picker icon
          { at: 0.65, x: 50, y: 34, click: true }, // Quick switcher search
          { at: 0.85, x: 50, y: 46, click: true }, // Click channel result
        ],
        progress
      );
    }
    return interpolateCursor(
      [
        { at: 0.06, x: 25, y: 79, click: true }, // UserDock status toggle
        { at: 0.34, x: 65, y: 54, click: true }, // Sound pack selection
        { at: 0.75, x: 50, y: 55 },
      ],
      progress
    );
  }, [activeSceneIdx, progress]);

  const formatTime = (sec: number) => {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  return (
    <div className="rounded-xl border border-[#27272F] bg-[#121214] overflow-hidden shadow-[0_28px_80px_rgba(0,0,0,0.65)]">
      <audio
        ref={audioRef}
        preload="auto"
        onEnded={() => {
          advanceScene();
        }}
      />

      {/* 16:9 Scaled Stage housing REAL Realms components */}
      <div
        ref={stageWrapRef}
        className="relative w-full aspect-[16/9] bg-[#0B0C16] overflow-hidden select-none"
      >
        <div
          className="relative w-[960px] h-[540px] origin-top-left overflow-hidden"
          style={{ transform: `scale(${stageScale})` }}
        >
          {/* SCENE 0: Server Customization, Categories & Channels (Real RealmRail + RealmSidebar + CreateChannelModal + ChatView) */}
          {activeSceneIdx === 0 && (
            <div className="relative w-full h-full flex bg-[#121214] pointer-events-none">
              <div className="relative flex h-full shrink-0">
                <RealmRail
                  locale={locale}
                  realms={data.realms}
                  activeView={data.mainRealm.id}
                  unreadDmsCount={2}
                  pendingFriendsCount={1}
                  onSelectHome={NOOP}
                  onSelectRealm={NOOP}
                  onOpenCreateRealm={NOOP}
                  onOpenDiscover={NOOP}
                />
                <RealmSidebar
                  realm={data.mainRealm}
                  user={data.deniz}
                  locale={locale}
                  activeChannelId={scene1Created ? 'ch-turnuva' : 'ch-genel'}
                  onSelectChannel={NOOP}
                  onOpenCreateChannel={NOOP}
                  onOpenEditChannel={NOOP}
                  onOpenEditCategory={NOOP}
                  onOpenServerSettings={NOOP}
                  onToggleMembersPanel={NOOP}
                  onLeaveRealm={NOOP}
                  previewMenuOpen={progress >= 0.11 && progress < 0.25}
                  previewHighlightItem={progress >= 0.18 && progress < 0.25 ? 'createCategory' : null}
                />
                <div className="absolute bottom-2 left-2 w-[296px] z-30">
                  <UserDock
                    user={data.deniz}
                    locale={locale}
                    onToggleMute={NOOP}
                    onToggleDeafen={NOOP}
                    onChangeStatus={NOOP}
                    onOpenSettings={NOOP}
                  />
                </div>
              </div>

              <ChatView
                currentUser={data.deniz}
                locale={locale}
                scopeType="channel"
                scopeId={scene1Created ? 'ch-turnuva' : 'ch-genel'}
                realm={data.mainRealm}
                channel={
                  scene1Created
                    ? data.mainRealm.channels[data.mainRealm.channels.length - 1]
                    : data.mainRealm.channels[0]
                }
                members={data.members}
                messages={
                  scene1Created
                    ? [
                        {
                          id: 'turnuva-welcome',
                          scopeType: 'channel',
                          scopeId: 'ch-turnuva',
                          authorId: data.deniz.id,
                          author: data.deniz,
                          content: isTr
                            ? 'Oyun Gecesi kategorisi ve #turnuva-sohbet kanalı yayında! 🎮'
                            : 'Game Night category and #tournament-chat are live! 🎮',
                          attachmentUrl: null,
                          isSystem: false,
                          replyToId: null,
                          replyPreview: null,
                          pinned: false,
                          editedAt: null,
                          createdAt: Date.now(),
                          reactions: [{ emoji: '🎉', userIds: [data.ece.id, data.selin.id] }],
                        },
                      ]
                    : data.roleChatMessages
                }
                typingUsers={[]}
                showMembersPanel={false}
                onToggleMembersPanel={NOOP}
                onEmitTyping={NOOP}
                onStartDmWithUser={NOOP_ASYNC}
                onSendFriendRequestByHandle={NOOP_ASYNC}
                previewMode
              />

              {/* Real CreateChannelModal opened in newCategoryMode via synchronized cursor */}
              <AnimatePresence>
                {progress >= 0.25 && progress < 0.84 && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="absolute inset-0 z-40 bg-black/65 flex items-center justify-center p-6"
                  >
                    <CreateChannelModal
                      embedded
                      realmId={data.mainRealm.id}
                      existingCategories={['Text Channels', 'Rooms']}
                      initialNewCategory
                      locale={locale}
                      onClose={NOOP}
                      onCreated={NOOP_ASYNC}
                      previewSelectedCat="__new__"
                      previewCustomCategory={sliceTyped(
                        isTr ? 'Oyun Gecesi' : 'Game Night',
                        progress,
                        0.32,
                        0.52
                      )}
                      previewChannelName={sliceTyped(
                        isTr ? 'turnuva-sohbet' : 'tournament-chat',
                        progress,
                        0.54,
                        0.76
                      )}
                      previewChannelTopic={
                        progress >= 0.72
                          ? isTr
                            ? 'Haftalık turnuva eşleşmeleri'
                            : 'Weekly tournament brackets'
                          : ''
                      }
                    />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          {/* SCENE 1: Roles & Permissions System (Real ServerSettingsModal -> Real Colored ChatView) */}
          {activeSceneIdx === 1 && (
            <div className="relative w-full h-full flex bg-[#121214] pointer-events-none">
              <div className="relative flex h-full shrink-0">
                <RealmRail
                  locale={locale}
                  realms={data.realms}
                  activeView={data.mainRealm.id}
                  unreadDmsCount={2}
                  pendingFriendsCount={1}
                  onSelectHome={NOOP}
                  onSelectRealm={NOOP}
                  onOpenCreateRealm={NOOP}
                  onOpenDiscover={NOOP}
                />
                <RealmSidebar
                  realm={data.mainRealm}
                  user={data.deniz}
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
                    user={data.deniz}
                    locale={locale}
                    onToggleMute={NOOP}
                    onToggleDeafen={NOOP}
                    onChangeStatus={NOOP}
                    onOpenSettings={NOOP}
                  />
                </div>
              </div>

              <ChatView
                currentUser={data.deniz}
                locale={locale}
                scopeType="channel"
                scopeId="ch-genel"
                realm={data.mainRealm}
                channel={data.mainRealm.channels[0]}
                members={data.members}
                messages={data.roleChatMessages}
                typingUsers={[]}
                showMembersPanel
                onToggleMembersPanel={NOOP}
                onEmitTyping={NOOP}
                onStartDmWithUser={NOOP_ASYNC}
                onSendFriendRequestByHandle={NOOP_ASYNC}
                previewMode
              />

              <AnimatePresence>
                {progress < 0.78 && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.25 }}
                    className="absolute inset-0 z-40 bg-black/70 flex items-center justify-center p-4"
                  >
                    <div className="w-[512px] max-h-[480px] overflow-hidden">
                      <ServerSettingsModal
                        embedded
                        realm={data.mainRealm}
                        currentUserId={data.deniz.id}
                        locale={locale}
                        onClose={NOOP}
                        onUpdated={NOOP_ASYNC}
                        previewTab={progress >= 0.6 ? 'members' : 'roles'}
                        previewSelectedRoleId="role-mod"
                        previewRoleName={
                          progress >= 0.16
                            ? isTr
                              ? 'Moderatör'
                              : 'Moderator'
                            : isTr
                            ? 'Yeni Rol'
                            : 'New Role'
                        }
                        previewRoleColor={scene2RoleColor}
                        previewRolePerms={scene2Perms}
                        previewExpandedMemberId={progress >= 0.64 ? data.ece.id : null}
                      />
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          {/* SCENE 2: Friend Requests with Note -> Verified DM Gate Unlock */}
          {activeSceneIdx === 2 && (
            <div className="relative w-full h-full flex bg-[#121214] pointer-events-none">
              <div className="relative flex h-full shrink-0">
                <RealmRail
                  locale={locale}
                  realms={data.realms}
                  activeView="home"
                  unreadDmsCount={1}
                  pendingFriendsCount={progress >= 0.73 ? 0 : 1}
                  onSelectHome={NOOP}
                  onSelectRealm={NOOP}
                  onOpenCreateRealm={NOOP}
                  onOpenDiscover={NOOP}
                />
                <HomeSidebar
                  user={data.deniz}
                  locale={locale}
                  dms={data.dms}
                  activeDmId={progress >= 0.48 ? 'dm-selin' : null}
                  pendingFriendsCount={progress >= 0.73 ? 0 : 1}
                  onSelectFriends={NOOP}
                  onSelectDm={NOOP}
                  onOpenCreateDm={NOOP}
                  onOpenQuickSwitcher={NOOP}
                />
                <div className="absolute bottom-2 left-2 w-[296px] z-30">
                  <UserDock
                    user={data.deniz}
                    locale={locale}
                    onToggleMute={NOOP}
                    onToggleDeafen={NOOP}
                    onChangeStatus={NOOP}
                    onOpenSettings={NOOP}
                  />
                </div>
              </div>

              {progress < 0.48 ? (
                <FriendsView
                  locale={locale}
                  friends={data.friends}
                  onRefreshFriends={NOOP_ASYNC}
                  onStartDmWithUser={NOOP_ASYNC}
                  onOpenCreateGroup={NOOP}
                  onOpenDiscover={NOOP}
                  previewMode
                  previewTab="add"
                  previewHandleInput={sliceTyped('@selin', progress, 0.05, 0.2)}
                  previewNoteInput={sliceTyped(
                    isTr ? 'akşam maç var mı?' : 'on for games tonight?',
                    progress,
                    0.22,
                    0.38
                  )}
                  previewFeedback={
                    progress >= 0.41
                      ? {
                          kind: 'ok',
                          text: isTr
                            ? 'Arkadaşlık isteği gönderildi.'
                            : 'Success! Your friend request was sent.',
                        }
                      : null
                  }
                />
              ) : (
                <ChatView
                  currentUser={data.deniz}
                  locale={locale}
                  scopeType="dm"
                  scopeId="dm-selin"
                  dm={data.selinDm}
                  friends={data.friends}
                  friendsLoaded
                  members={[data.deniz, data.selin]}
                  messages={data.dmMessages}
                  typingUsers={[]}
                  showMembersPanel={false}
                  onToggleMembersPanel={NOOP}
                  onEmitTyping={NOOP}
                  onStartDmWithUser={NOOP_ASYNC}
                  onSendFriendRequestByHandle={NOOP_ASYNC}
                  previewMode
                  previewDmLocked={progress < 0.73}
                  previewAcceptHighlight={progress >= 0.67 && progress < 0.73}
                  previewComposerText={
                    progress >= 0.76 && progress < 0.88
                      ? sliceTyped(
                          isTr ? 'Kabul ettim! Akşam 9da lobideyiz 🎮🔥' : 'Accepted! Lobby at 9pm 🎮🔥',
                          progress,
                          0.76,
                          0.87
                        )
                      : ''
                  }
                />
              )}
            </div>
          )}

          {/* SCENE 3: Group DM + Animated Emojis + Photos + Ctrl+K Quick Switcher */}
          {activeSceneIdx === 3 && (
            <div className="relative w-full h-full flex bg-[#121214] pointer-events-none">
              <div className="relative flex h-full shrink-0">
                <RealmRail
                  locale={locale}
                  realms={data.realms}
                  activeView="home"
                  unreadDmsCount={2}
                  pendingFriendsCount={0}
                  onSelectHome={NOOP}
                  onSelectRealm={NOOP}
                  onOpenCreateRealm={NOOP}
                  onOpenDiscover={NOOP}
                />
                <HomeSidebar
                  user={data.deniz}
                  locale={locale}
                  dms={data.dms}
                  activeDmId="dm-group"
                  pendingFriendsCount={0}
                  onSelectFriends={NOOP}
                  onSelectDm={NOOP}
                  onOpenCreateDm={NOOP}
                  onOpenQuickSwitcher={NOOP}
                />
                <div className="absolute bottom-2 left-2 w-[296px] z-30">
                  <UserDock
                    user={data.deniz}
                    locale={locale}
                    onToggleMute={NOOP}
                    onToggleDeafen={NOOP}
                    onChangeStatus={NOOP}
                    onOpenSettings={NOOP}
                  />
                </div>
              </div>

              <ChatView
                currentUser={data.deniz}
                locale={locale}
                scopeType="dm"
                scopeId="dm-group"
                dm={data.groupDm}
                members={data.members}
                messages={data.groupMessages}
                typingUsers={[{ userId: data.ece.id, displayName: data.ece.displayName }]}
                showMembersPanel={false}
                onToggleMembersPanel={NOOP}
                onEmitTyping={NOOP}
                onStartDmWithUser={NOOP_ASYNC}
                onSendFriendRequestByHandle={NOOP_ASYNC}
                previewMode
                previewComposerText={sliceTyped(
                  isTr ? 'Bu akşam 9da başlıyoruz 🔥' : 'Starting tonight at 9pm 🔥',
                  progress,
                  0.08,
                  0.3
                )}
                previewOpenEmojiPicker={progress >= 0.32 && progress < 0.56}
              />

              {/* Real Ctrl+K Quick Switcher Modal */}
              <AnimatePresence>
                {progress >= 0.56 && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.2 }}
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
                      currentUser={data.deniz}
                      dms={data.dms}
                      realms={data.realms}
                      onClose={NOOP}
                      onSelectDm={NOOP}
                      onSelectChannel={NOOP}
                      previewQuery={sliceTyped(
                        isTr ? 'turnuva' : 'tournament',
                        progress,
                        0.62,
                        0.82
                      )}
                    />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          {/* SCENE 4: Profile Card + Sound Packs + Realms Closing Outro */}
          {activeSceneIdx === 4 && (
            <div className="relative w-full h-full overflow-hidden">
              <div
                className="w-full h-full dc-hero-bg flex items-center justify-center px-12 transition-opacity duration-500 pointer-events-none"
                style={{ opacity: progress >= 0.58 ? 0 : 1 }}
              >
                <div className="grid grid-cols-12 items-center gap-10 w-full max-w-[780px]">
                  <div className="col-span-6 flex flex-col items-center gap-2.5">
                    <div className="w-[300px] shadow-2xl">
                      <ProfileCard user={data.deniz} locale={locale} isSelf />
                    </div>
                    <div className="w-[300px]">
                      <UserDock
                        user={data.deniz}
                        locale={locale}
                        onToggleMute={NOOP}
                        onToggleDeafen={NOOP}
                        onChangeStatus={NOOP}
                        onOpenSettings={NOOP}
                      />
                    </div>
                  </div>

                  <div className="col-span-6 rounded-xl bg-[#18181C]/95 border border-[#2B2B32] p-5 shadow-2xl space-y-3">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#949BA4]">
                      {isTr ? 'Bildirim ve Ses Paketi' : 'Notification & Sound Pack'}
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { id: 'obsidian', title: 'Obsidian', desc: isTr ? 'Derin & net' : 'Deep & crisp' },
                        { id: 'aether', title: 'Aether', desc: isTr ? 'Parlak tonlar' : 'Bright chimes' },
                        { id: 'tactile', title: 'Tactile', desc: isTr ? 'Kısa klikler' : 'Tight clicks' },
                        { id: 'silent', title: isTr ? 'Sessiz' : 'Silent', desc: isTr ? 'Bildirim yok' : 'Muted' },
                      ].map((p) => {
                        const active =
                          (progress < 0.28 && p.id === 'obsidian') ||
                          (progress >= 0.28 && p.id === 'aether');
                        return (
                          <div
                            key={p.id}
                            className={`rounded-lg border p-2.5 transition ${
                              active
                                ? 'bg-[#5865F2]/20 border-[#5865F2] text-white'
                                : 'bg-[#121214] border-[#26262C] text-[#B5BAC1]'
                            }`}
                          >
                            <p className="text-xs font-bold">{p.title}</p>
                            <p className="text-[11px] text-[#80848E]">{p.desc}</p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              {/* Realms Signature Closing Screen ("Sohbet Sarmıyorsa." + Real TransparentLogo) */}
              <AnimatePresence>
                {progress >= 0.58 && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.45, ease: EASE_OUT_EXPO }}
                    className="absolute inset-0 dc-hero-bg flex flex-col items-center justify-center text-center px-8"
                  >
                    <motion.p
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.4, ease: EASE_OUT_EXPO }}
                      className="text-4xl font-black tracking-[-0.03em] text-white"
                    >
                      {isTr ? 'Sohbet Sarmıyorsa.' : 'Chat Feels Quiet?'}
                    </motion.p>
                    <motion.div
                      initial={{ opacity: 0, scale: 0.88, y: 14 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      transition={{ delay: 0.22, type: 'spring', stiffness: 320, damping: 24 }}
                      className="relative mt-5 flex items-center gap-4"
                    >
                      <div className="absolute -inset-10 rounded-full bg-[#5865F2]/35 blur-2xl" />
                      <TransparentLogo
                        src="/assets/aistudio/image_035d7bce.png"
                        alt="Realms"
                        className="relative w-14 h-14 object-contain brightness-150 drop-shadow-[0_8px_28px_rgba(88,101,242,0.8)]"
                      />
                      <TransparentLogo
                        src="/assets/aistudio/image_b49a36e4.png"
                        alt="Realms"
                        className="relative h-9 object-contain brightness-150 drop-shadow-[0_8px_24px_rgba(88,101,242,0.6)]"
                      />
                    </motion.div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          {/* Synchronized Animated Mouse Cursor (hidden during closing logo reveal) */}
          {!(activeSceneIdx === 4 && progress >= 0.56) && (
            <StageCursor x={cursor.x} y={cursor.y} clicking={cursor.clicking} />
          )}

          {/* Live Synchronized Narration Subtitles */}
          {showCaptions && currentClip && (
            <div className="pointer-events-none absolute bottom-4 inset-x-6 z-40 flex justify-center">
              <div className="max-w-[680px] rounded-lg bg-[#0D0E12]/88 backdrop-blur-sm border border-white/10 px-4 py-2 text-center shadow-xl">
                <p className="text-[13px] font-medium text-[#F2F3F5] leading-snug">
                  {isTr ? currentClip.narrationTr : currentClip.narrationEn}
                </p>
              </div>
            </div>
          )}

          {/* Unblock Audio Prompt if browser blocked unmuted autoplay on initial visit */}
          {autoplayBlocked && playing && (
            <button
              type="button"
              onClick={() => {
                setMuted(false);
                setAutoplayBlocked(false);
                const audio = audioRef.current;
                if (audio) {
                  audio.muted = false;
                  audio.play().catch(() => {});
                }
              }}
              className="absolute top-4 right-4 z-50 inline-flex items-center gap-2 rounded-lg bg-[#5865F2] hover:bg-[#4752C4] text-white text-xs font-semibold px-3.5 py-2 shadow-lg transition"
            >
              <Volume2 className="w-4 h-4" />
              <span>{isTr ? 'Seslendirmeyi Aç' : 'Unmute Narration'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Sleek Cinema Controls & Chapter Scrubber */}
      <div className="bg-[#16161B] border-t border-[#25252E] px-4 py-3 space-y-2.5">
        {/* Progress & Chapter Seek Bar */}
        <div className="grid grid-cols-5 gap-1.5">
          {chapters.map((ch, idx) => {
            const fillPct =
              idx < activeSceneIdx ? 100 : idx === activeSceneIdx ? Math.round(progress * 100) : 0;
            const label = isTr ? ch.titleTr : ch.titleEn;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => onSceneChange(idx)}
                title={`${idx + 1}. ${label}`}
                className="group text-left space-y-1 focus:outline-none"
              >
                <div className="h-1.5 rounded-full bg-[#272731] overflow-hidden">
                  <div
                    className="h-full bg-[#5865F2] transition-[width] duration-75"
                    style={{ width: `${fillPct}%` }}
                  />
                </div>
                <p
                  className={`text-[11px] truncate transition ${
                    idx === activeSceneIdx
                      ? 'text-white font-semibold'
                      : 'text-[#80848E] group-hover:text-[#DBDEE1]'
                  }`}
                >
                  0{idx + 1} · {label}
                </p>
              </button>
            );
          })}
        </div>

        {/* Transport Controls Row */}
        <div className="flex items-center justify-between gap-3 pt-0.5">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={togglePlay}
              aria-label={playing ? 'Pause' : 'Play'}
              className="w-8 h-8 rounded-lg bg-[#5865F2] hover:bg-[#4752C4] text-white flex items-center justify-center transition"
            >
              {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
            </button>

            <button
              type="button"
              onClick={() => onSceneChange((activeSceneIdx - 1 + chapters.length) % chapters.length)}
              aria-label="Previous chapter"
              className="w-8 h-8 rounded-lg bg-[#202027] hover:bg-[#2A2A34] text-[#DBDEE1] flex items-center justify-center transition"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onSceneChange((activeSceneIdx + 1) % chapters.length)}
              aria-label="Next chapter"
              className="w-8 h-8 rounded-lg bg-[#202027] hover:bg-[#2A2A34] text-[#DBDEE1] flex items-center justify-center transition"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? 'Unmute' : 'Mute'}
              className="w-8 h-8 rounded-lg bg-[#202027] hover:bg-[#2A2A34] text-[#DBDEE1] flex items-center justify-center transition"
            >
              {muted ? <VolumeX className="w-4 h-4 text-[#FA8A8C]" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <span className="ml-2 text-xs font-mono text-[#949BA4]">
              {formatTime(currentOffsetSec)} / {formatTime(totalDurationSec)}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowCaptions((p) => !p)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                showCaptions
                  ? 'bg-[#272731] text-white'
                  : 'bg-[#202027] text-[#949BA4] hover:text-white'
              }`}
            >
              <Captions className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{isTr ? 'Altyazı' : 'Captions'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onSceneChange(0);
                setPlaying(true);
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#202027] hover:bg-[#2A2A34] text-xs font-medium text-[#DBDEE1] transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{isTr ? 'Baştan Oynat' : 'Replay'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
