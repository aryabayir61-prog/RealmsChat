import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type {
  ChatMessage,
  DMThread,
  LocaleCode,
  Realm,
  UserProfile,
  UserStatus,
} from '../shared/types';
import { ChatView } from './ChatView';
import { HomeSidebar } from './HomeSidebar';
import { ProfileCard } from './ProfileCard';
import { RealmRail } from './RealmRail';
import { RealmSidebar } from './RealmSidebar';
import { TransparentLogo } from './TransparentLogo';
import { UserDock } from './UserDock';

interface RealmsShowcaseReelProps {
  locale: LocaleCode;
}

const SCENE_DURATIONS_MS = [
  2100, // 0: Brand Cold Open
  4300, // 1: Real ChatView + Animated Noto Emojis + Real Emoji Picker & Composer
  1700, // 2: Kinetic Punch over zoomed Real ChatView
  3900, // 3: Real RealmRail + RealmSidebar + UserDock -> Channel ChatView Pop
  3400, // 4: Real ProfileCard + UserDock Live Presence & Sonic Ripples
  3800, // 5: Real HomeSidebar (DMs & Group DMs) -> Real Group DM ChatView
  2500, // 6: Full Desktop Realms Shell (Rail + Sidebar + Dock + ChatView + Members)
  3300, // 7: "Sohbet Sarmıyorsa." + Real TransparentLogo Finale
] as const;

const EASE_OUT_EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];

const NOOP = () => {};
const NOOP_ASYNC = async () => {};

const REALM_BANNER_SVG =
  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 480 220'><defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0%25' stop-color='%23312E81'/><stop offset='50%25' stop-color='%235865F2'/><stop offset='100%25' stop-color='%237C3AED'/></linearGradient></defs><rect width='480' height='220' fill='url(%23g)'/><circle cx='390' cy='52' r='74' fill='%23A5B4FC' fill-opacity='0.22'/><circle cx='110' cy='180' r='90' fill='%23C084FC' fill-opacity='0.18'/></svg>";

function CosmicBackdrop({ scene }: { scene: number }) {
  const glowShift =
    scene === 0 || scene === 7
      ? { x: 0, y: 0, scale: 1.08 }
      : scene % 2 === 1
      ? { x: 46, y: -12, scale: 1 }
      : { x: -40, y: 14, scale: 1.04 };

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden bg-[#060824]">
      <motion.div
        animate={glowShift}
        transition={{ duration: 1.1, ease: EASE_OUT_EXPO }}
        className="absolute -inset-24 opacity-95 bg-[radial-gradient(62%_60%_at_58%_48%,rgba(88,101,242,0.52)_0%,rgba(44,53,168,0.34)_42%,rgba(10,13,56,0.92)_82%)]"
      />
      <div className="absolute inset-0 bg-[radial-gradient(45%_45%_at_18%_22%,rgba(116,96,255,0.24)_0%,transparent_70%)]" />

      <motion.svg
        viewBox="0 0 64 64"
        animate={{ x: scene * -7, y: [0, -6, 0], rotate: [0, 12, 0] }}
        transition={{
          x: { duration: 1.2, ease: EASE_OUT_EXPO },
          y: { duration: 6, repeat: Infinity, ease: 'easeInOut' },
          rotate: { duration: 8, repeat: Infinity, ease: 'easeInOut' },
        }}
        className="absolute top-[11%] left-[10%] w-10 h-10 text-[#6F7BFF]/35 blur-[1px]"
        aria-hidden="true"
      >
        <polygon points="32,4 58,24 48,58 16,58 6,24" fill="currentColor" />
      </motion.svg>

      <motion.svg
        viewBox="0 0 48 48"
        animate={{ x: scene * 6, y: [0, 8, 0], rotate: [0, -16, 0] }}
        transition={{
          x: { duration: 1.2, ease: EASE_OUT_EXPO },
          y: { duration: 7, repeat: Infinity, ease: 'easeInOut' },
          rotate: { duration: 9, repeat: Infinity, ease: 'easeInOut' },
        }}
        className="absolute bottom-[12%] right-[10%] w-12 h-12 text-[#8F98FF]/25 blur-[1.5px]"
        aria-hidden="true"
      >
        <path
          d="M24 2L29.5 18.5L46 24L29.5 29.5L24 46L18.5 29.5L2 24L18.5 18.5L24 2Z"
          fill="currentColor"
        />
      </motion.svg>

      <motion.svg
        viewBox="0 0 40 40"
        animate={{ scale: [0.9, 1.15, 0.9], opacity: [0.35, 0.7, 0.35] }}
        transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute top-[18%] right-[22%] w-5 h-5 text-[#A5AEFF]"
        aria-hidden="true"
      >
        <path
          d="M20 0L23.5 16.5L40 20L23.5 23.5L20 40L16.5 23.5L0 20L16.5 16.5L20 0Z"
          fill="currentColor"
        />
      </motion.svg>

      <motion.svg
        viewBox="0 0 40 40"
        animate={{ scale: [1.1, 0.85, 1.1], opacity: [0.25, 0.6, 0.25] }}
        transition={{ duration: 4.1, delay: 0.8, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute bottom-[22%] left-[20%] w-4 h-4 text-[#8B95FF]"
        aria-hidden="true"
      >
        <path
          d="M20 0L23.5 16.5L40 20L23.5 23.5L20 40L16.5 23.5L0 20L16.5 16.5L20 0Z"
          fill="currentColor"
        />
      </motion.svg>
    </div>
  );
}

function KineticHeadline({
  lines,
  align = 'left',
  size = 'md',
}: {
  lines: string[];
  align?: 'left' | 'center';
  size?: 'sm' | 'md' | 'lg';
}) {
  const sizeClass =
    size === 'lg'
      ? 'text-[30px] leading-[0.95]'
      : size === 'sm'
      ? 'text-[22px] leading-[0.98]'
      : 'text-[26px] leading-[0.96]';

  return (
    <div
      className={`font-['Archivo',sans-serif] font-black uppercase tracking-[-0.025em] text-white drop-shadow-[0_6px_24px_rgba(6,8,36,0.65)] ${
        align === 'center' ? 'text-center' : 'text-left'
      } ${sizeClass}`}
    >
      {lines.map((line, i) => (
        <motion.div
          key={line}
          initial={{ opacity: 0, y: 14, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.36, delay: i * 0.08, ease: EASE_OUT_EXPO }}
          className="text-balance"
        >
          {line}
        </motion.div>
      ))}
    </div>
  );
}

function buildShowcaseData(locale: LocaleCode, presenceStatus: UserStatus) {
  const isTr = locale === 'tr';
  const now = Date.now();

  const deniz: UserProfile = {
    id: 'showcase-deniz',
    username: 'deniz',
    tag: '1042',
    displayName: 'Deniz',
    avatarColor: '#5865F2',
    avatarUrl: null,
    bannerUrl: null,
    bannerColor: '#5865F2',
    bio: isTr
      ? 'Arayüz tasarımı, akşam sohbetleri ve yeni sunucular.'
      : 'Interface craft, late-night chats, and new realms.',
    status: presenceStatus,
    effectiveStatus: presenceStatus,
    muted: false,
    deafened: false,
    soundPack: 'obsidian',
    createdAt: now - 1000 * 60 * 60 * 24 * 120,
  };

  const ece: UserProfile = {
    id: 'showcase-ece',
    username: 'ece',
    tag: '2088',
    displayName: 'Ece',
    avatarColor: '#EC4899',
    avatarUrl: null,
    bannerUrl: null,
    bannerColor: '#EC4899',
    bio: isTr ? 'Fotoğraf ve renk paletleri' : 'Photography & palettes',
    status: 'online',
    effectiveStatus: 'online',
    muted: false,
    deafened: false,
    soundPack: 'obsidian',
    createdAt: now - 1000 * 60 * 60 * 24 * 90,
  };

  const mert: UserProfile = {
    id: 'showcase-mert',
    username: 'mert',
    tag: '4410',
    displayName: 'Mert',
    avatarColor: '#0EA5E9',
    avatarUrl: null,
    bannerUrl: null,
    bannerColor: '#0EA5E9',
    bio: isTr ? 'Gece tayfası' : 'Night crew',
    status: 'idle',
    effectiveStatus: 'idle',
    muted: false,
    deafened: false,
    soundPack: 'obsidian',
    createdAt: now - 1000 * 60 * 60 * 24 * 60,
  };

  const selin: UserProfile = {
    id: 'showcase-selin',
    username: 'selin',
    tag: '7719',
    displayName: 'Selin',
    avatarColor: '#10B981',
    avatarUrl: null,
    bannerUrl: null,
    bannerColor: '#10B981',
    bio: isTr ? 'Müzik & sohbet' : 'Music & chat',
    status: 'online',
    effectiveStatus: 'online',
    muted: false,
    deafened: false,
    soundPack: 'obsidian',
    createdAt: now - 1000 * 60 * 60 * 24 * 45,
  };

  const kaan: UserProfile = {
    id: 'showcase-kaan',
    username: 'kaan',
    tag: '9001',
    displayName: 'Kaan',
    avatarColor: '#8B5CF6',
    avatarUrl: null,
    bannerUrl: null,
    bannerColor: '#8B5CF6',
    bio: '',
    status: 'offline',
    effectiveStatus: 'offline',
    muted: false,
    deafened: false,
    soundPack: 'obsidian',
    createdAt: now - 1000 * 60 * 60 * 24 * 30,
  };

  const members = [deniz, ece, mert, selin, kaan];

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
    channels: [
      {
        id: 'ch-genel',
        realmId: 'realm-night',
        name: isTr ? 'genel-sohbet' : 'general-chat',
        topic: isTr ? 'Günlük sohbet ve anlık paylaşımlar' : 'Daily chat & live drops',
        type: 'text',
        category: 'Text Channels',
        position: 0,
      },
      {
        id: 'ch-duyuru',
        realmId: 'realm-night',
        name: isTr ? 'duyurular' : 'announcements',
        topic: isTr ? 'Sunucu haberleri' : 'Server updates',
        type: 'text',
        category: 'Text Channels',
        position: 1,
      },
      {
        id: 'ch-kareler',
        realmId: 'realm-night',
        name: isTr ? 'anlık-kareler' : 'photo-drops',
        topic: isTr ? 'Masaüstü ve günün kareleri' : 'Setups and daily shots',
        type: 'text',
        category: 'Rooms',
        position: 2,
      },
      {
        id: 'ch-kod',
        realmId: 'realm-night',
        name: isTr ? 'kod-ve-tasarım' : 'build-log',
        topic: isTr ? 'Projeler ve fikirler' : 'Projects and ideas',
        type: 'text',
        category: 'Rooms',
        position: 3,
      },
    ],
    members: members.map((u, i) => ({
      userId: u.id,
      role: i === 0 ? 'owner' : 'member',
      user: u,
    })),
  };

  const secondaryRealms: Realm[] = [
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
      id: 'realm-music',
      name: isTr ? 'Müzik Kulübü' : 'Music Club',
      iconColor: '#10B981',
      bannerUrl: null,
    },
  ];

  const channelMessages: ChatMessage[] = [
    {
      id: 'msg-1',
      scopeType: 'channel',
      scopeId: 'ch-genel',
      authorId: deniz.id,
      author: deniz,
      content: isTr ? 'akşam ekip burada toplanıyor mu?' : 'everyone hopping into chat tonight?',
      attachmentUrl: null,
      isSystem: false,
      replyToId: null,
      replyPreview: null,
      pinned: true,
      editedAt: null,
      createdAt: now - 1000 * 60 * 4,
      reactions: [{ emoji: '👍', userIds: [ece.id, mert.id] }],
    },
    {
      id: 'msg-2',
      scopeType: 'channel',
      scopeId: 'ch-genel',
      authorId: ece.id,
      author: ece,
      content: '😂🔥',
      attachmentUrl: null,
      isSystem: false,
      replyToId: null,
      replyPreview: null,
      pinned: false,
      editedAt: null,
      createdAt: now - 1000 * 60 * 3,
      reactions: [],
    },
    {
      id: 'msg-3',
      scopeType: 'channel',
      scopeId: 'ch-genel',
      authorId: mert.id,
      author: mert,
      content: isTr ? 'yeni sunucu bannerı efsane oldu 🚀' : 'the new server banner looks wild 🚀',
      attachmentUrl: null,
      isSystem: false,
      replyToId: null,
      replyPreview: null,
      pinned: false,
      editedAt: null,
      createdAt: now - 1000 * 60 * 1,
      reactions: [
        { emoji: '🔥', userIds: [deniz.id, ece.id, selin.id, mert.id] },
        { emoji: '❤️', userIds: [deniz.id, ece.id] },
      ],
    },
  ];

  const dmThreads: DMThread[] = [
    {
      id: 'dm-group-1',
      isGroup: true,
      name: isTr ? 'Hafta Sonu Ekibi' : 'Weekend Crew',
      ownerId: deniz.id,
      participants: [deniz, ece, mert, selin],
      lastMessageAt: now - 1000 * 60 * 2,
      lastMessagePreview: isTr ? 'Mert: akşam 9da başlıyoruz 🍿' : 'Mert: starting at 9pm 🍿',
      unreadCount: 3,
    },
    {
      id: 'dm-selin',
      isGroup: false,
      name: null,
      ownerId: null,
      participants: [deniz, selin],
      lastMessageAt: now - 1000 * 60 * 12,
      lastMessagePreview: isTr ? 'tasarım çok temiz olmuş 🔥' : 'the new look is super clean 🔥',
      unreadCount: 1,
    },
    {
      id: 'dm-ece',
      isGroup: false,
      name: null,
      ownerId: null,
      participants: [deniz, ece],
      lastMessageAt: now - 1000 * 60 * 35,
      lastMessagePreview: isTr ? 'davet kodunu kopyaladım' : 'copied the invite code',
      unreadCount: 0,
    },
  ];

  const groupDmMessages: ChatMessage[] = [
    {
      id: 'dm-msg-1',
      scopeType: 'dm',
      scopeId: 'dm-group-1',
      authorId: selin.id,
      author: selin,
      content: isTr ? 'film gecesi için herkes hazır mı? 🍿' : 'ready for movie night? 🍿',
      attachmentUrl: null,
      isSystem: false,
      replyToId: null,
      replyPreview: null,
      pinned: false,
      editedAt: null,
      createdAt: now - 1000 * 60 * 3,
      reactions: [{ emoji: '🔥', userIds: [deniz.id, ece.id, mert.id] }],
    },
    {
      id: 'dm-msg-2',
      scopeType: 'dm',
      scopeId: 'dm-group-1',
      authorId: ece.id,
      author: ece,
      content: isTr ? 'ben mısırı hazırladım bile 😎' : 'already got the snacks ready 😎',
      attachmentUrl: null,
      isSystem: false,
      replyToId: null,
      replyPreview: null,
      pinned: false,
      editedAt: null,
      createdAt: now - 1000 * 60 * 1,
      reactions: [{ emoji: '❤️', userIds: [deniz.id, selin.id] }],
    },
  ];

  return {
    deniz,
    ece,
    mert,
    selin,
    members,
    mainRealm,
    secondaryRealms,
    channelMessages,
    dmThreads,
    groupDmMessages,
  };
}

export function RealmsShowcaseReel({ locale }: RealmsShowcaseReelProps) {
  const [scene, setScene] = useState(0);
  const [composerDraft, setComposerDraft] = useState('');
  const [emojiPickerOpen, setEmojiPickerOpen] = useState(false);
  const [activeShowcaseChannel, setActiveShowcaseChannel] = useState('ch-genel');
  const [channelPopOpen, setChannelPopOpen] = useState(false);
  const [presenceStatus, setPresenceStatus] = useState<UserStatus>('online');
  const [dmPhase, setDmPhase] = useState<0 | 1>(0);
  const [finaleLogoPhase, setFinaleLogoPhase] = useState(false);
  const [paused, setPaused] = useState(false);
  const [stageScale, setStageScale] = useState(1);

  const stageWrapRef = useRef<HTMLDivElement>(null);
  const isTr = locale === 'tr';

  // Scale 620x387.5 cinema stage smoothly to fit any viewport size cleanly
  useEffect(() => {
    const el = stageWrapRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const update = () => {
      const w = el.clientWidth;
      if (w > 0) {
        setStageScale(w / 620);
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Auto-advance reel seamlessly
  useEffect(() => {
    if (paused) return;
    const duration = SCENE_DURATIONS_MS[scene] ?? 3000;
    const timer = window.setTimeout(() => {
      setScene((prev) => (prev + 1) % SCENE_DURATIONS_MS.length);
    }, duration);
    return () => window.clearTimeout(timer);
  }, [scene, paused]);

  // Sub-beat choreography using real component props
  useEffect(() => {
    setComposerDraft('');
    setEmojiPickerOpen(false);
    setActiveShowcaseChannel('ch-genel');
    setChannelPopOpen(false);
    setPresenceStatus('online');
    setDmPhase(0);
    setFinaleLogoPhase(false);

    const timers: number[] = [];

    if (scene === 1) {
      timers.push(
        window.setTimeout(
          () => setComposerDraft(isTr ? 'akşam geliyorum 🔥' : 'joining right now 🔥'),
          1150
        )
      );
      timers.push(window.setTimeout(() => setEmojiPickerOpen(true), 2450));
    } else if (scene === 3) {
      timers.push(window.setTimeout(() => setActiveShowcaseChannel('ch-kareler'), 1100));
      timers.push(window.setTimeout(() => setChannelPopOpen(true), 1500));
    } else if (scene === 4) {
      timers.push(window.setTimeout(() => setPresenceStatus('idle'), 850));
      timers.push(window.setTimeout(() => setPresenceStatus('dnd'), 1700));
      timers.push(window.setTimeout(() => setPresenceStatus('offline'), 2550));
    } else if (scene === 5) {
      timers.push(window.setTimeout(() => setDmPhase(1), 1750));
    } else if (scene === 7) {
      timers.push(window.setTimeout(() => setFinaleLogoPhase(true), 750));
    }

    return () => {
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [scene, isTr]);

  const data = useMemo(() => buildShowcaseData(locale, presenceStatus), [locale, presenceStatus]);

  return (
    <div
      ref={stageWrapRef}
      className="relative w-full h-full overflow-hidden select-none group flex items-center justify-center bg-[#060824]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div
        className="relative w-[620px] h-[387.5px] shrink-0 overflow-hidden"
        style={{ transform: `scale(${stageScale})`, transformOrigin: 'center center' }}
      >
        <CosmicBackdrop scene={scene} />

        <AnimatePresence mode="wait">
          {/* SCENE 0: Brand Cold Open (Real TransparentLogo) */}
          {scene === 0 && (
            <motion.div
              key="scene-0"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, scale: 1.14, filter: 'blur(4px)' }}
              transition={{ duration: 0.45, ease: EASE_OUT_EXPO }}
              className="absolute inset-0 flex items-center justify-center px-6"
            >
              <motion.div
                initial={{ scale: 0.72, opacity: 0, y: 12 }}
                animate={{ scale: [0.72, 1.05, 1], opacity: 1, y: 0 }}
                transition={{ duration: 0.75, ease: EASE_OUT_EXPO }}
                className="relative flex items-center gap-3.5"
              >
                <div className="absolute -inset-8 rounded-full bg-[#5865F2]/30 blur-2xl" />
                <TransparentLogo
                  src="/assets/aistudio/image_035d7bce.png"
                  alt="Realms"
                  className="relative w-14 h-14 object-contain brightness-150 drop-shadow-[0_6px_22px_rgba(88,101,242,0.75)]"
                />
                <TransparentLogo
                  src="/assets/aistudio/image_b49a36e4.png"
                  alt="Realms"
                  className="relative h-9 object-contain brightness-150 drop-shadow-[0_6px_22px_rgba(88,101,242,0.55)]"
                />
              </motion.div>
            </motion.div>
          )}

          {/* SCENE 1: Real ChatView + Animated Noto Emojis + Real Emoji Picker & Telegram Send Button */}
          {scene === 1 && (
            <motion.div
              key="scene-1"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, scale: 1.06 }}
              transition={{ duration: 0.35 }}
              className="absolute inset-0 grid grid-cols-12 items-center px-9 gap-4"
            >
              <div className="col-span-5 z-10">
                <KineticHeadline lines={isTr ? ['CANLI', 'GRUP SOHBETİ'] : ['LIVE', 'GROUP CHAT']} />
                <motion.p
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.25, duration: 0.35 }}
                  className="mt-2.5 text-xs text-[#C7CEFF] font-medium leading-snug max-w-[190px]"
                >
                  {isTr
                    ? 'Hareketli emojiler ve anlık tepkilerle sohbet hiç soğumasın.'
                    : 'Animated emojis and live reactions keep every thread alive.'}
                </motion.p>
              </div>

              <div className="col-span-7 flex items-center justify-center perspective-[1000px]">
                <motion.div
                  initial={{ opacity: 0, x: 40, rotateY: -18, scale: 0.9 }}
                  animate={
                    emojiPickerOpen
                      ? { opacity: 1, x: 0, rotateY: -11, rotateX: 4, rotateZ: -1.5, scale: 1 }
                      : { opacity: 1, x: 0, rotateY: -7, rotateX: 2, rotateZ: 0, scale: 1 }
                  }
                  transition={{ duration: 0.65, ease: EASE_OUT_EXPO }}
                  className="w-[282px] h-[340px] rounded-[24px] bg-[#121214] border-[5px] border-[#38409E] shadow-[0_26px_70px_rgba(0,0,0,0.7)] overflow-hidden relative pointer-events-none"
                >
                  <div
                    className="w-[440px] h-[530px] origin-top-left"
                    style={{ transform: 'scale(0.618)' }}
                  >
                    <ChatView
                      currentUser={data.deniz}
                      locale={locale}
                      scopeType="channel"
                      scopeId="ch-genel"
                      realm={data.mainRealm}
                      channel={data.mainRealm.channels[0]}
                      members={data.members}
                      messages={data.channelMessages}
                      typingUsers={[{ userId: data.ece.id, displayName: data.ece.displayName }]}
                      showMembersPanel={false}
                      onToggleMembersPanel={NOOP}
                      onEmitTyping={NOOP}
                      onStartDmWithUser={NOOP_ASYNC}
                      onSendFriendRequestByHandle={NOOP_ASYNC}
                      previewMode
                      previewComposerText={composerDraft}
                      previewOpenEmojiPicker={emojiPickerOpen}
                    />
                  </div>
                </motion.div>
              </div>
            </motion.div>
          )}

          {/* SCENE 2: Kinetic Punch over Real Tilted ChatView */}
          {scene === 2 && (
            <motion.div
              key="scene-2"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="absolute inset-0 flex items-center justify-center overflow-hidden"
            >
              <motion.div
                initial={{ scale: 1.04, rotate: -7, x: -24 }}
                animate={{ scale: 1.18, rotate: -11, x: -6 }}
                transition={{ duration: 1.6, ease: 'easeOut' }}
                className="w-[410px] h-[320px] rounded-2xl border-[4px] border-[#3E469E]/70 shadow-2xl overflow-hidden opacity-75 pointer-events-none"
              >
                <div
                  className="w-[520px] h-[406px] origin-top-left"
                  style={{ transform: 'scale(0.788)' }}
                >
                  <ChatView
                    currentUser={data.deniz}
                    locale={locale}
                    scopeType="channel"
                    scopeId="ch-genel"
                    realm={data.mainRealm}
                    channel={data.mainRealm.channels[0]}
                    members={data.members}
                    messages={data.channelMessages}
                    typingUsers={[]}
                    showMembersPanel={false}
                    onToggleMembersPanel={NOOP}
                    onEmitTyping={NOOP}
                    onStartDmWithUser={NOOP_ASYNC}
                    onSendFriendRequestByHandle={NOOP_ASYNC}
                    previewMode
                  />
                </div>
              </motion.div>

              <motion.div
                initial={{ scale: 0.76, opacity: 0, y: 12 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                transition={{ type: 'spring', stiffness: 380, damping: 24 }}
                className="absolute z-10 rounded-2xl bg-[#272A3E]/90 border border-white/15 px-8 py-4 shadow-[0_24px_60px_rgba(0,0,0,0.75)] backdrop-blur-md"
              >
                <KineticHeadline
                  lines={isTr ? ['ANINDA', 'BAĞLAN'] : ['INSTANT', 'ENERGY']}
                  align="center"
                  size="lg"
                />
              </motion.div>
            </motion.div>
          )}

          {/* SCENE 3: Real RealmRail + RealmSidebar + UserDock + Channel ChatView Pop (Zero Voice!) */}
          {scene === 3 && (
            <motion.div
              key="scene-3"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, x: -24 }}
              transition={{ duration: 0.35 }}
              className="absolute inset-0 grid grid-cols-12 items-center px-9 gap-4"
            >
              <div className="col-span-5 z-10">
                <KineticHeadline
                  lines={isTr ? ['SUNUCUNU', 'ÖZELLEŞTİR'] : ['BUILD YOUR', 'OWN SPACE']}
                />
                <motion.p
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.22 }}
                  className="mt-2.5 text-xs text-[#C7CEFF] font-medium leading-snug max-w-[190px]"
                >
                  {isTr
                    ? 'Bannerını ekle, kanallarını düzenle, ekibini bir araya getir.'
                    : 'Set custom banners, organize channels, and gather your crew.'}
                </motion.p>
              </div>

              <div className="col-span-7 relative flex items-center justify-center perspective-[1000px]">
                {/* Real RealmRail + RealmSidebar + UserDock */}
                <motion.div
                  initial={{ opacity: 0, y: 24, rotateY: -10 }}
                  animate={{
                    opacity: channelPopOpen ? 0.52 : 1,
                    y: 0,
                    x: channelPopOpen ? -24 : 0,
                    rotateY: -6,
                    scale: channelPopOpen ? 0.94 : 1,
                  }}
                  transition={{ duration: 0.5, ease: EASE_OUT_EXPO }}
                  className="w-[266px] h-[340px] rounded-[24px] bg-[#121214] border-[5px] border-[#38409E] shadow-[0_26px_70px_rgba(0,0,0,0.7)] overflow-hidden pointer-events-none"
                >
                  <div
                    className="relative flex w-[312px] h-[400px] origin-top-left"
                    style={{ transform: 'scale(0.822)' }}
                  >
                    <RealmRail
                      locale={locale}
                      realms={data.secondaryRealms}
                      activeView={data.mainRealm.id}
                      unreadDmsCount={4}
                      pendingFriendsCount={0}
                      onSelectHome={NOOP}
                      onSelectRealm={NOOP}
                      onOpenCreateRealm={NOOP}
                      onOpenDiscover={NOOP}
                    />
                    <RealmSidebar
                      realm={data.mainRealm}
                      user={data.deniz}
                      locale={locale}
                      activeChannelId={activeShowcaseChannel}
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
                </motion.div>

                {/* Pop-out Real ChatView for #anlık-kareler */}
                <AnimatePresence>
                  {channelPopOpen && (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.8, x: 24, y: 14 }}
                      animate={{ opacity: 1, scale: 1, x: 18, y: 6 }}
                      exit={{ opacity: 0, scale: 0.85 }}
                      transition={{ type: 'spring', stiffness: 360, damping: 26 }}
                      className="absolute z-20 w-[264px] h-[250px] rounded-2xl bg-[#1A1A1E] border-[3px] border-[#5865F2] shadow-[0_28px_70px_rgba(0,0,0,0.85)] overflow-hidden pointer-events-none"
                    >
                      <div
                        className="w-[430px] h-[405px] origin-top-left"
                        style={{ transform: 'scale(0.602)' }}
                      >
                        <ChatView
                          currentUser={data.deniz}
                          locale={locale}
                          scopeType="channel"
                          scopeId="ch-kareler"
                          realm={data.mainRealm}
                          channel={data.mainRealm.channels[2]}
                          members={data.members}
                          messages={data.channelMessages.slice(1)}
                          typingUsers={[]}
                          showMembersPanel={false}
                          onToggleMembersPanel={NOOP}
                          onEmitTyping={NOOP}
                          onStartDmWithUser={NOOP_ASYNC}
                          onSendFriendRequestByHandle={NOOP_ASYNC}
                          previewMode
                        />
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </motion.div>
          )}

          {/* SCENE 4: Real ProfileCard + Real UserDock Live Presence & Sonic Status Ripples */}
          {scene === 4 && (
            <motion.div
              key="scene-4"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.35 }}
              className="absolute inset-0 grid grid-cols-12 items-center px-9 gap-5"
            >
              <div className="col-span-7 flex flex-col items-center justify-center pointer-events-none">
                <motion.div
                  initial={{ opacity: 0, y: 16, scale: 0.94 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ type: 'spring', stiffness: 320, damping: 24 }}
                  className="w-[288px] space-y-2 origin-center"
                  style={{ transform: 'scale(0.86)' }}
                >
                  <ProfileCard user={data.deniz} locale={locale} isSelf />
                  <UserDock
                    user={data.deniz}
                    locale={locale}
                    onToggleMute={NOOP}
                    onToggleDeafen={NOOP}
                    onChangeStatus={NOOP}
                    onOpenSettings={NOOP}
                  />
                </motion.div>
              </div>

              <div className="col-span-5">
                <KineticHeadline
                  lines={isTr ? ['KİM AKTİF', 'HEMEN GÖR'] : ["SEE WHO'S", 'AROUND']}
                />
                <AnimatePresence mode="wait">
                  <motion.div
                    key={presenceStatus}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.22 }}
                    className="mt-3 text-xs font-bold tracking-wide text-[#B9C1FF]"
                  >
                    {presenceStatus === 'online'
                      ? isTr
                        ? 'Durum · Çevrimiçi'
                        : 'Status · Online'
                      : presenceStatus === 'idle'
                      ? isTr
                        ? 'Durum · Boşta'
                        : 'Status · Idle'
                      : presenceStatus === 'dnd'
                      ? isTr
                        ? 'Durum · Rahatsız Etme'
                        : 'Status · Do Not Disturb'
                      : isTr
                      ? 'Durum · Görünmez'
                      : 'Status · Invisible'}
                  </motion.div>
                </AnimatePresence>
              </div>
            </motion.div>
          )}

          {/* SCENE 5: Real HomeSidebar (DMs & Group DMs) -> Real Group DM ChatView */}
          {scene === 5 && (
            <motion.div
              key="scene-5"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, scale: 1.06 }}
              transition={{ duration: 0.35 }}
              className="absolute inset-0 flex flex-col items-center justify-between pt-5 pb-0 px-8 overflow-hidden"
            >
              <AnimatePresence mode="wait">
                <motion.div
                  key={dmPhase}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.28 }}
                >
                  <KineticHeadline
                    lines={
                      dmPhase === 0
                        ? [isTr ? 'TAKILMAK İÇİN' : 'TO HANG OUT']
                        : [isTr ? 'PAYLAŞMAK İÇİN' : 'TO SHARE']
                    }
                    align="center"
                    size="md"
                  />
                </motion.div>
              </AnimatePresence>

              <motion.div
                initial={{ y: 36, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ duration: 0.5, ease: EASE_OUT_EXPO }}
                className="w-[360px] h-[296px] rounded-t-[24px] bg-[#121214] border-x-[5px] border-t-[5px] border-[#38409E] shadow-[0_-10px_55px_rgba(0,0,0,0.75)] overflow-hidden pointer-events-none"
              >
                <AnimatePresence mode="wait">
                  {dmPhase === 0 ? (
                    <motion.div
                      key="dm-sidebar-real"
                      initial={{ opacity: 0, x: -18 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -24 }}
                      transition={{ duration: 0.28 }}
                      className="relative flex w-[412px] h-[340px] origin-top-left"
                      style={{ transform: 'scale(0.85)' }}
                    >
                      <RealmRail
                        locale={locale}
                        realms={data.secondaryRealms}
                        activeView="home"
                        unreadDmsCount={4}
                        pendingFriendsCount={1}
                        onSelectHome={NOOP}
                        onSelectRealm={NOOP}
                        onOpenCreateRealm={NOOP}
                        onOpenDiscover={NOOP}
                      />
                      <div className="flex-1 flex">
                        <HomeSidebar
                          user={data.deniz}
                          locale={locale}
                          dms={data.dmThreads}
                          activeDmId="dm-group-1"
                          pendingFriendsCount={1}
                          onSelectFriends={NOOP}
                          onSelectDm={NOOP}
                          onOpenCreateDm={NOOP}
                          onOpenQuickSwitcher={NOOP}
                        />
                      </div>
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
                    </motion.div>
                  ) : (
                    <motion.div
                      key="dm-chat-real"
                      initial={{ opacity: 0, x: 24 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -18 }}
                      transition={{ duration: 0.28 }}
                      className="w-[480px] h-[394px] origin-top-left"
                      style={{ transform: 'scale(0.73)' }}
                    >
                      <ChatView
                        currentUser={data.deniz}
                        locale={locale}
                        scopeType="dm"
                        scopeId="dm-group-1"
                        dm={data.dmThreads[0]}
                        members={data.members}
                        messages={data.groupDmMessages}
                        typingUsers={[]}
                        showMembersPanel={false}
                        onToggleMembersPanel={NOOP}
                        onEmitTyping={NOOP}
                        onStartDmWithUser={NOOP_ASYNC}
                        onSendFriendRequestByHandle={NOOP_ASYNC}
                        previewMode
                      />
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            </motion.div>
          )}

          {/* SCENE 6: Real Full Desktop Realms Workspace (Rail + Sidebar + Dock + ChatView + Members) */}
          {scene === 6 && (
            <motion.div
              key="scene-6"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, scale: 0.92, filter: 'blur(4px)' }}
              transition={{ duration: 0.35 }}
              className="absolute inset-0 grid grid-cols-12 items-center px-8 gap-4"
            >
              <div className="col-span-4 z-10">
                <KineticHeadline
                  lines={isTr ? ['HER EKRANDA', 'SENİNLE'] : ['ON EVERY', 'SCREEN']}
                  size="sm"
                />
              </div>

              <div className="col-span-8 flex items-center justify-center perspective-[1100px]">
                <motion.div
                  initial={{ opacity: 0, x: 36, rotateY: -16 }}
                  animate={{ opacity: 1, x: 0, rotateY: -8, rotateX: 2 }}
                  transition={{ duration: 0.55, ease: EASE_OUT_EXPO }}
                  className="w-[376px] h-[238px] rounded-xl bg-[#121214] border-[4px] border-[#38409E] shadow-[0_26px_70px_rgba(0,0,0,0.8)] overflow-hidden pointer-events-none"
                >
                  <div
                    className="relative flex w-[960px] h-[600px] origin-top-left"
                    style={{ transform: 'scale(0.383)' }}
                  >
                    <div className="relative flex h-full shrink-0">
                      <RealmRail
                        locale={locale}
                        realms={data.secondaryRealms}
                        activeView={data.mainRealm.id}
                        unreadDmsCount={4}
                        pendingFriendsCount={0}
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
                      messages={data.channelMessages}
                      typingUsers={[{ userId: data.ece.id, displayName: data.ece.displayName }]}
                      showMembersPanel
                      onToggleMembersPanel={NOOP}
                      onEmitTyping={NOOP}
                      onStartDmWithUser={NOOP_ASYNC}
                      onSendFriendRequestByHandle={NOOP_ASYNC}
                      previewMode
                    />
                  </div>
                </motion.div>
              </div>
            </motion.div>
          )}

          {/* SCENE 7: Iconic Closing — "Sohbet Sarmıyorsa." + Real TransparentLogo Finale */}
          {scene === 7 && (
            <motion.div
              key="scene-7"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.45 }}
              className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center"
            >
              <motion.div
                initial={{ opacity: 0, y: 14, scale: 0.94 }}
                animate={{
                  opacity: 1,
                  y: finaleLogoPhase ? -6 : 0,
                  scale: 1,
                }}
                transition={{ duration: 0.45, ease: EASE_OUT_EXPO }}
                className="font-['Archivo',sans-serif] font-black tracking-[-0.025em] text-[30px] text-white drop-shadow-[0_6px_26px_rgba(6,8,36,0.75)]"
              >
                {isTr ? 'Sohbet Sarmıyorsa.' : 'Chat Feels Quiet?'}
              </motion.div>

              <AnimatePresence>
                {finaleLogoPhase && (
                  <motion.div
                    initial={{ opacity: 0, y: 18, scale: 0.86 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ type: 'spring', stiffness: 320, damping: 24 }}
                    className="relative mt-4 flex items-center gap-3.5"
                  >
                    <div className="absolute -inset-8 rounded-full bg-[#5865F2]/35 blur-2xl" />
                    <TransparentLogo
                      src="/assets/aistudio/image_035d7bce.png"
                      alt="Realms"
                      className="relative w-13 h-13 object-contain brightness-150 drop-shadow-[0_6px_24px_rgba(88,101,242,0.85)]"
                    />
                    <TransparentLogo
                      src="/assets/aistudio/image_b49a36e4.png"
                      alt="Realms"
                      className="relative h-8 object-contain brightness-150 drop-shadow-[0_6px_24px_rgba(88,101,242,0.65)]"
                    />
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Subtle hover-only chapter dots */}
      <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity duration-200 bg-[#0A0C2A]/65 backdrop-blur-sm px-2.5 py-1 rounded-full border border-white/10">
        {SCENE_DURATIONS_MS.map((_, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => setScene(idx)}
            aria-label={`Scene ${idx + 1}`}
            className={`h-1.5 rounded-full transition-all ${
              idx === scene ? 'w-4 bg-white' : 'w-1.5 bg-white/35 hover:bg-white/65'
            }`}
          />
        ))}
      </div>
    </div>
  );
}
