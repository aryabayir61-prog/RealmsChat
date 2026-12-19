import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ClipboardEvent,
  type DragEvent,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowDown,
  Check,
  ChevronRight,
  CornerUpLeft,
  Edit3,
  Hash,
  ImagePlus,
  Loader2,
  MessageCircle,
  Palette,
  Pin,
  Search,
  Send,
  ShieldCheck,
  Smile,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type {
  ChatMessage,
  DMThread,
  FriendRelation,
  LocaleCode,
  MessageReaction,
  Realm,
  RealmChannel,
  UserProfile,
} from '../shared/types';
import { getMemberTopRole, hasRealmPermission } from '../shared/permissions';
import { formatMessageTimestamp, shouldGroupMessage } from '../shared/validation';
import { api } from '../utils/api';
import { formatAppError } from '../utils/errors';
import { t } from '../utils/i18n';
import { soundEngine } from '../utils/soundEngine';
import { hasAnyEmoji } from '../utils/notoEmoji';
import { uploadImageFile } from '../utils/upload';
import { Avatar } from './Avatar';
import { MessageRichContent, NotoEmoji } from './NotoEmoji';
import { ProfileCard } from './ProfileCard';
import { TransparentLogo } from './TransparentLogo';

interface ChatViewProps {
  currentUser: UserProfile;
  locale: LocaleCode;
  scopeType: 'channel' | 'dm';
  scopeId: string;
  realm?: Realm;
  channel?: RealmChannel;
  dm?: DMThread;
  friends?: FriendRelation[];
  friendsLoaded?: boolean;
  members: UserProfile[];
  messages: ChatMessage[];
  typingUsers: { userId: string; displayName: string }[];
  showMembersPanel: boolean;
  onToggleMembersPanel: () => void;
  onEmitTyping: () => void;
  onStartDmWithUser: (userId: string) => Promise<void>;
  onSendFriendRequestByHandle: (handle: string) => Promise<void>;
  onAcceptFriendRequest?: (relationId: string) => Promise<void>;
  onOpenServerSettings?: () => void;
  onOpenUserSettings?: () => void;
  previewMode?: boolean;
  previewOpenEmojiPicker?: boolean;
  previewComposerText?: string;
  previewDmLocked?: boolean;
  previewAcceptHighlight?: boolean;
}

const QUICK_EMOJIS = ['👍', '❤️', '😂', '🔥', '👀', '🎉'];

export function ChatView({
  currentUser,
  locale,
  scopeType,
  scopeId,
  realm,
  channel,
  dm,
  friends = [],
  friendsLoaded = false,
  members,
  messages,
  typingUsers,
  showMembersPanel,
  onToggleMembersPanel,
  onEmitTyping,
  onStartDmWithUser,
  onSendFriendRequestByHandle,
  onAcceptFriendRequest,
  onOpenServerSettings,
  onOpenUserSettings,
  previewMode = false,
  previewOpenEmojiPicker,
  previewComposerText,
  previewDmLocked = false,
  previewAcceptHighlight = false,
}: ChatViewProps) {
  const [composer, setComposer] = useState('');
  const [pendingAttachmentUrl, setPendingAttachmentUrl] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [editingMsg, setEditingMsg] = useState<ChatMessage | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [showPins, setShowPins] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [selectedProfile, setSelectedProfile] = useState<UserProfile | null>(null);
  const [profileActionFeedback, setProfileActionFeedback] = useState<{
    kind: 'ok' | 'err';
    text: string;
  } | null>(null);
  const [profileActionBusy, setProfileActionBusy] = useState(false);
  const [dmLockBusy, setDmLockBusy] = useState(false);
  const [copiedInviteCard, setCopiedInviteCard] = useState(false);
  const [emojiReplayByMsg, setEmojiReplayByMsg] = useState<Record<string, number>>({});
  const [pickerHoverKey, setPickerHoverKey] = useState<Record<string, number>>({});

  const [composerHeight, setComposerHeight] = useState(24);
  const [justSent, setJustSent] = useState(false);

  const [olderMessages, setOlderMessages] = useState<ChatMessage[]>([]);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [exhaustedOlder, setExhaustedOlder] = useState(false);
  const [isScrolledUp, setIsScrolledUp] = useState(false);
  const [unseenBelowCount, setUnseenBelowCount] = useState(0);

  const [optimisticMessages, setOptimisticMessages] = useState<ChatMessage[]>([]);
  const [optimisticHiddenIds, setOptimisticHiddenIds] = useState<Set<string>>(() => new Set());
  const [optimisticEdits, setOptimisticEdits] = useState<
    Record<string, { content: string; editedAt: number }>
  >({});
  const [optimisticReactions, setOptimisticReactions] = useState<
    Record<string, MessageReaction[]>
  >({});

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const feedContentRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const composerInputRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const lastTypingEmitRef = useRef(0);
  const composerHeightRef = useRef(24);

  const shouldStickToBottomRef = useRef(true);
  const prevScopeKeyRef = useRef('');
  const prevLastMsgIdRef = useRef<string | null>(null);
  const restoreScrollAnchorRef = useRef<{ prevScrollHeight: number; prevScrollTop: number } | null>(
    null
  );

  const scopeKey = `${scopeType}:${scopeId}`;

  const scopedLiveMessages = useMemo(
    () =>
      previewMode
        ? messages
        : messages.filter((m) => m.scopeType === scopeType && m.scopeId === scopeId),
    [messages, scopeType, scopeId, previewMode]
  );

  const combinedMessages = useMemo(() => {
    const hasOptimistic =
      optimisticMessages.length > 0 ||
      optimisticHiddenIds.size > 0 ||
      Object.keys(optimisticEdits).length > 0 ||
      Object.keys(optimisticReactions).length > 0;

    if (olderMessages.length === 0 && !hasOptimistic) return scopedLiveMessages;

    const seen = new Set<string>();
    const out: ChatMessage[] = [];

    const pushWithOverrides = (m: ChatMessage) => {
      if (seen.has(m.id) || optimisticHiddenIds.has(m.id)) return;
      seen.add(m.id);
      const edit = optimisticEdits[m.id];
      const rx = optimisticReactions[m.id];
      if (!edit && !rx) {
        out.push(m);
      } else {
        out.push({
          ...m,
          content: edit ? edit.content : m.content,
          editedAt: edit ? edit.editedAt : m.editedAt,
          reactions: rx ?? m.reactions,
        });
      }
    };

    for (const m of olderMessages) pushWithOverrides(m);
    for (const m of scopedLiveMessages) pushWithOverrides(m);
    for (const m of optimisticMessages) {
      if (m.scopeType === scopeType && m.scopeId === scopeId) {
        pushWithOverrides(m);
      }
    }
    return out;
  }, [
    olderMessages,
    scopedLiveMessages,
    optimisticMessages,
    optimisticHiddenIds,
    optimisticEdits,
    optimisticReactions,
    scopeType,
    scopeId,
  ]);

  const hasMoreOlder = !previewMode && !exhaustedOlder && scopedLiveMessages.length >= 100;

  const scrollToBottomNow = useCallback((smooth = false) => {
    const el = scrollContainerRef.current;
    if (!el) return;
    if (smooth) {
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    } else {
      el.scrollTop = el.scrollHeight;
    }
  }, []);

  const handleJumpToBottom = useCallback(() => {
    shouldStickToBottomRef.current = true;
    setIsScrolledUp(false);
    setUnseenBelowCount(0);
    scrollToBottomNow(true);
    window.setTimeout(() => {
      if (shouldStickToBottomRef.current) {
        scrollToBottomNow(false);
      }
    }, 240);
  }, [scrollToBottomNow]);

  const handleMessagesScroll = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el || restoreScrollAnchorRef.current) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const nearBottom = distanceFromBottom <= 90;
    shouldStickToBottomRef.current = nearBottom;
    if (nearBottom) {
      setIsScrolledUp(false);
      setUnseenBelowCount(0);
    } else if (distanceFromBottom > 140) {
      setIsScrolledUp(true);
    }
  }, []);

  const handleLoadOlder = useCallback(async () => {
    if (previewMode || loadingOlder || !hasMoreOlder) return;
    const oldest = combinedMessages[0];
    const el = scrollContainerRef.current;
    if (!oldest || !el) return;

    setLoadingOlder(true);
    try {
      const res = await api.loadOlderMessages(
        scopeType,
        scopeId,
        realm?.id,
        oldest.createdAt,
        50
      );
      if (res.messages.length > 0) {
        restoreScrollAnchorRef.current = {
          prevScrollHeight: el.scrollHeight,
          prevScrollTop: el.scrollTop,
        };
        setOlderMessages((prev) => {
          const seen = new Set(prev.map((m) => m.id));
          const uniqueIncoming = res.messages.filter((m) => !seen.has(m.id));
          return [...uniqueIncoming, ...prev];
        });
      }
      if (!res.hasMore) {
        setExhaustedOlder(true);
      }
    } catch (err) {
      setUploadError(formatAppError(err, locale));
    } finally {
      setLoadingOlder(false);
    }
  }, [previewMode, loadingOlder, hasMoreOlder, combinedMessages, scopeType, scopeId, realm?.id, locale]);

  // Reset per-channel/DM state & force stick-to-bottom on scope switch
  useEffect(() => {
    setOlderMessages([]);
    setLoadingOlder(false);
    setExhaustedOlder(false);
    setIsScrolledUp(false);
    setUnseenBelowCount(0);
    setReplyTo(null);
    setEditingMsg(null);
    setShowPins(false);
    setSearchQuery('');
    setPendingAttachmentUrl(null);
    setUploadError(null);
    setProfileActionFeedback(null);
    setOptimisticEdits({});
    setOptimisticReactions({});
    setOptimisticHiddenIds(new Set());
  }, [scopeKey, scopeType, scopeId]);

  // Synchronously maintain bottom scroll on initial load, new messages (when sticky or mine),
  // and preserve exact scroll position when prepending older history.
  useLayoutEffect(() => {
    if (previewMode) return;
    const el = scrollContainerRef.current;
    if (!el) return;

    if (prevScopeKeyRef.current !== scopeKey) {
      prevScopeKeyRef.current = scopeKey;
      prevLastMsgIdRef.current = null;
      shouldStickToBottomRef.current = true;
      restoreScrollAnchorRef.current = null;
    }

    if (restoreScrollAnchorRef.current) {
      const { prevScrollHeight, prevScrollTop } = restoreScrollAnchorRef.current;
      restoreScrollAnchorRef.current = null;
      el.scrollTop = prevScrollTop + (el.scrollHeight - prevScrollHeight);
      return;
    }

    const lastMsg = combinedMessages[combinedMessages.length - 1];
    const lastMsgId = lastMsg?.id ?? null;

    if (!lastMsgId) {
      prevLastMsgIdRef.current = null;
      return;
    }

    const isInitialForScope = prevLastMsgIdRef.current === null;
    const hasNewLastMsg = lastMsgId !== prevLastMsgIdRef.current;

    if (!isInitialForScope && !hasNewLastMsg) {
      return;
    }

    const isMine = lastMsg.authorId === currentUser.id;
    prevLastMsgIdRef.current = lastMsgId;

    if (isInitialForScope || isMine || shouldStickToBottomRef.current) {
      shouldStickToBottomRef.current = true;
      setIsScrolledUp(false);
      setUnseenBelowCount(0);
      scrollToBottomNow(false);

      const raf = requestAnimationFrame(() => {
        if (shouldStickToBottomRef.current) scrollToBottomNow(false);
      });
      const timer = window.setTimeout(() => {
        if (shouldStickToBottomRef.current) scrollToBottomNow(false);
      }, 170);

      return () => {
        cancelAnimationFrame(raf);
        window.clearTimeout(timer);
      };
    } else if (!isInitialForScope && hasNewLastMsg) {
      setUnseenBelowCount((c) => c + 1);
    }
  }, [combinedMessages, currentUser.id, previewMode, scopeKey, scrollToBottomNow]);

  // Keep pinned to bottom through motion animations, image loads, emoji fetches, or composer resizes
  useEffect(() => {
    if (previewMode || typeof ResizeObserver === 'undefined') return;
    const scroller = scrollContainerRef.current;
    const feed = feedContentRef.current;
    if (!scroller && !feed) return;

    const ro = new ResizeObserver(() => {
      if (shouldStickToBottomRef.current && !restoreScrollAnchorRef.current) {
        scrollToBottomNow(false);
      }
    });
    if (scroller) ro.observe(scroller);
    if (feed) ro.observe(feed);
    return () => ro.disconnect();
  }, [previewMode, scrollToBottomNow]);

  useEffect(() => {
    if (!previewMode) return;
    if (previewOpenEmojiPicker !== undefined) {
      setShowEmojiPicker(previewOpenEmojiPicker);
    }
  }, [previewMode, previewOpenEmojiPicker]);

  useEffect(() => {
    if (!previewMode) return;
    if (previewComposerText !== undefined) {
      setComposer(previewComposerText);
    }
  }, [previewMode, previewComposerText]);

  useEffect(() => {
    setProfileActionFeedback(null);
    setProfileActionBusy(false);
  }, [selectedProfile?.id]);

  const syncComposerHeight = useCallback(() => {
    const el = composerInputRef.current;
    if (!el) return;
    // Fast-path: avoid synchronous height-reset reflow while typing a short single line
    if (composerHeightRef.current === 24 && !el.value.includes('\n') && el.scrollHeight <= 24) {
      return;
    }
    const prevHeight = el.style.height;
    el.style.height = '24px';
    const nextHeight = Math.min(144, Math.max(24, el.scrollHeight));
    el.style.height = prevHeight;
    composerHeightRef.current = nextHeight;
    setComposerHeight((curr) => (curr === nextHeight ? curr : nextHeight));
  }, []);

  useLayoutEffect(() => {
    syncComposerHeight();
  }, [composer, scopeId, syncComposerHeight]);

  useEffect(() => {
    const el = composerInputRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      syncComposerHeight();
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [syncComposerHeight]);

  const title = useMemo(() => {
    if (scopeType === 'channel') return channel?.name ?? 'general';
    if (dm?.isGroup) {
      if (dm.name) return dm.name;
      const others = dm.participants.filter((p) => p.id !== currentUser.id);
      return others.map((o) => o.displayName).join(', ') || t(locale, 'groupChat');
    }
    const peer = dm?.participants.find((p) => p.id !== currentUser.id) ?? currentUser;
    return peer.displayName;
  }, [scopeType, channel, dm, currentUser, locale]);

  const filteredMessages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return combinedMessages;
    return combinedMessages.filter(
      (m) =>
        m.content.toLowerCase().includes(q) ||
        m.author.displayName.toLowerCase().includes(q)
    );
  }, [combinedMessages, searchQuery]);

  const liveMemberMap = useMemo(() => {
    const map = new Map<string, UserProfile>();
    members.forEach((m) => map.set(m.id, m));
    map.set(currentUser.id, currentUser);
    return map;
  }, [members, currentUser]);

  const friendByUserId = useMemo(() => {
    const map = new Map<string, FriendRelation>();
    for (const rel of friends) {
      map.set(rel.user.id, rel);
    }
    return map;
  }, [friends]);

  const liveSelectedProfile = useMemo(
    () => (selectedProfile ? liveMemberMap.get(selectedProfile.id) ?? selectedProfile : null),
    [selectedProfile, liveMemberMap]
  );

  const liveSelectedRelation = useMemo(
    () => (liveSelectedProfile ? friendByUserId.get(liveSelectedProfile.id) : undefined),
    [liveSelectedProfile, friendByUserId]
  );

  const dmPeer = useMemo(
    () =>
      scopeType === 'dm' && dm && !dm.isGroup
        ? dm.participants.find((p) => p.id !== currentUser.id) ?? null
        : null,
    [scopeType, dm, currentUser.id]
  );

  const dmPeerRelation = useMemo(
    () => (dmPeer ? friendByUserId.get(dmPeer.id) : undefined),
    [dmPeer, friendByUserId]
  );

  const isDmLockedByFriendship = previewMode
    ? Boolean(previewDmLocked)
    : scopeType === 'dm' &&
      Boolean(dm && !dm.isGroup) &&
      friendsLoaded &&
      Boolean(dmPeer) &&
      dmPeerRelation?.state !== 'accepted';

  const pinnedMessages = useMemo(() => messages.filter((m) => m.pinned), [messages]);
  const onlineMembers = useMemo(
    () => members.filter((m) => m.effectiveStatus !== 'offline'),
    [members]
  );
  const offlineMembers = useMemo(
    () => members.filter((m) => m.effectiveStatus === 'offline'),
    [members]
  );

  const hasUserMessages = useMemo(() => messages.some((m) => !m.isSystem), [messages]);

  const handlePhotoUpload = async (file: File) => {
    setUploadError(null);
    setUploadingPhoto(true);
    try {
      const { url } = await uploadImageFile(file, 'chat');
      setPendingAttachmentUrl(url);
      composerInputRef.current?.focus();
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handlePaste = (e: ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of Array.from(items)) {
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          e.preventDefault();
          void handlePhotoUpload(file);
          return;
        }
      }
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer?.files?.[0];
    if (file && file.type.startsWith('image/')) {
      void handlePhotoUpload(file);
    }
  };

  const handleOptimisticToggleReaction = useCallback(
    async (msg: ChatMessage, emoji: string) => {
      const cleanEmoji = emoji.trim().slice(0, 16);
      if (!cleanEmoji) return;

      const baseReactions = optimisticReactions[msg.id] ?? msg.reactions;
      const nextReactions: MessageReaction[] = [];
      let found = false;

      for (const rx of baseReactions) {
        if (rx.emoji !== cleanEmoji) {
          nextReactions.push(rx);
          continue;
        }
        found = true;
        if (rx.userIds.includes(currentUser.id)) {
          const remaining = rx.userIds.filter((id) => id !== currentUser.id);
          if (remaining.length > 0) nextReactions.push({ emoji: rx.emoji, userIds: remaining });
        } else {
          nextReactions.push({ emoji: rx.emoji, userIds: [...rx.userIds, currentUser.id] });
        }
      }
      if (!found && baseReactions.length < 16) {
        nextReactions.push({ emoji: cleanEmoji, userIds: [currentUser.id] });
      }

      setOptimisticReactions((prev) => ({ ...prev, [msg.id]: nextReactions }));

      try {
        await api.toggleReaction(msg.id, cleanEmoji, baseReactions);
      } catch (err) {
        setUploadError(formatAppError(err, locale));
      } finally {
        setOptimisticReactions((prev) => {
          const copy = { ...prev };
          delete copy[msg.id];
          return copy;
        });
      }
    },
    [currentUser.id, locale, optimisticReactions]
  );

  const handleOptimisticDelete = useCallback(
    async (msgId: string) => {
      setOptimisticHiddenIds((prev) => {
        const next = new Set(prev);
        next.add(msgId);
        return next;
      });
      try {
        await api.deleteMessage(msgId);
      } catch (err) {
        setOptimisticHiddenIds((prev) => {
          const next = new Set(prev);
          next.delete(msgId);
          return next;
        });
        setUploadError(formatAppError(err, locale));
      }
    },
    [locale]
  );

  const handleSend = async (e: FormEvent | KeyboardEvent) => {
    e.preventDefault();
    const content = composer.trim();
    const attachmentUrl = pendingAttachmentUrl;
    if (!content && !attachmentUrl) return;
    const prevReply = replyTo;
    const replySnapshot = prevReply
      ? {
          id: prevReply.id,
          authorName: prevReply.author.displayName,
          content: prevReply.content.slice(0, 140) || '📷 Photo',
        }
      : null;
    const replyId = prevReply?.id ?? null;
    const messageId = crypto.randomUUID();
    const nowMs = Date.now();

    setJustSent(true);
    setComposer('');
    setPendingAttachmentUrl(null);
    setUploadError(null);
    setReplyTo(null);
    if (previewMode) return;

    const optimisticMsg: ChatMessage = {
      id: messageId,
      scopeType,
      scopeId,
      authorId: currentUser.id,
      author: currentUser,
      content,
      attachmentUrl,
      isSystem: false,
      replyToId: replyId,
      replyPreview: replySnapshot,
      pinned: false,
      editedAt: null,
      createdAt: nowMs,
      reactions: [],
    };

    // Instant 0ms local render before Firestore network round-trip
    setOptimisticMessages((prev) => [...prev, optimisticMsg]);
    shouldStickToBottomRef.current = true;
    setIsScrolledUp(false);
    setUnseenBelowCount(0);
    soundEngine.playMessageSend();

    try {
      await api.sendMessage({
        scopeType,
        scopeId,
        realmId: realm?.id,
        content,
        attachmentUrl,
        replyToId: replyId,
        replyPreview: replySnapshot,
        messageId,
        authorProfile: currentUser,
      });
      setOptimisticMessages((prev) => prev.filter((m) => m.id !== messageId));
    } catch (err) {
      setOptimisticMessages((prev) => prev.filter((m) => m.id !== messageId));
      setJustSent(false);
      setComposer(content);
      setPendingAttachmentUrl(attachmentUrl);
      setReplyTo(prevReply);
      setUploadError(formatAppError(err, locale));
    }
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingMsg) return;
    const trimmed = editDraft.trim();
    if (!trimmed) return;
    const targetMsg = editingMsg;
    setEditingMsg(null);
    setEditDraft('');
    setOptimisticEdits((prev) => ({
      ...prev,
      [targetMsg.id]: { content: trimmed, editedAt: Date.now() },
    }));
    try {
      await api.editMessage(targetMsg.id, trimmed);
    } catch (err) {
      setUploadError(formatAppError(err, locale));
    } finally {
      setOptimisticEdits((prev) => {
        const copy = { ...prev };
        delete copy[targetMsg.id];
        return copy;
      });
    }
  };

  const handleComposerChange = (val: string) => {
    if (val.length > 0 && justSent) {
      setJustSent(false);
    }
    setComposer(val);
    const now = Date.now();
    if (val.trim().length > 0 && now - lastTypingEmitRef.current > 2000) {
      lastTypingEmitRef.current = now;
      onEmitTyping();
    }
  };

  const canShowSend = composer.trim().length > 0 || Boolean(pendingAttachmentUrl);

  const placeholderText =
    scopeType === 'channel'
      ? t(locale, 'typeMessageChannel', { name: channel?.name ?? 'general' })
      : dm?.isGroup
      ? t(locale, 'typeMessageGroup', { name: title })
      : t(locale, 'typeMessageDm', { name: title });

  const isGeneralChannel = scopeType === 'channel' && channel?.name === 'general' && realm;
  const canManageMessages =
    scopeType === 'channel' && realm
      ? hasRealmPermission(realm, currentUser.id, 'manageMessages')
      : false;
  const canManageServer =
    scopeType === 'channel' && realm
      ? hasRealmPermission(realm, currentUser.id, 'manageServer')
      : false;

  return (
    <div
      className="flex-1 flex flex-col h-full min-h-0 min-w-0 overflow-hidden dc-bg-chat relative"
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={handleDrop}
    >
      {dragOver && (
        <div className="pointer-events-none absolute inset-3 z-40 rounded-2xl border-2 border-dashed border-[#5865F2] bg-[#5865F2]/15 backdrop-blur-sm flex items-center justify-center">
          <p className="text-sm font-bold text-white">{t(locale, 'sendPhoto')}</p>
        </div>
      )}
      {/* Top Channel / DM Header */}
      <header className="h-12 px-4 border-b border-[#242429] flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          {scopeType === 'channel' ? (
            <Hash className="w-5 h-5 text-[#80848E] shrink-0" />
          ) : (
            <span className="text-[#80848E] font-bold text-lg shrink-0">@</span>
          )}
          <h2 className="text-[15px] font-semibold text-[#F2F3F5] truncate">{title}</h2>
          {channel?.topic && (
            <>
              <span className="hidden sm:inline-block w-[1px] h-4 bg-[#2E2E36] mx-1" />
              <span className="hidden sm:inline-block text-xs text-[#949BA4] truncate max-w-xs">
                {channel.topic}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowPins((p) => !p)}
            title={t(locale, 'pins')}
            aria-label={t(locale, 'pins')}
            className={`relative w-8 h-8 rounded-md flex items-center justify-center transition ${
              showPins
                ? 'bg-[#2B2B33] text-white'
                : 'text-[#B5BAC1] hover:text-white hover:bg-[#24242A]'
            }`}
          >
            <Pin className="w-4 h-4" />
            {pinnedMessages.length > 0 && (
              <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-[#F23F43]" />
            )}
          </button>

          <button
            type="button"
            onClick={onToggleMembersPanel}
            title={t(locale, 'members')}
            aria-label={t(locale, 'members')}
            className={`hidden md:flex w-8 h-8 rounded-md items-center justify-center transition ${
              showMembersPanel
                ? 'bg-[#2B2B33] text-white'
                : 'text-[#B5BAC1] hover:text-white hover:bg-[#24242A]'
            }`}
          >
            <Users className="w-4 h-4" />
          </button>

          <div className="relative hidden sm:block">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t(locale, 'searchMessages')}
              className="w-36 focus:w-52 transition-all rounded-md bg-[#121214] border border-[#242429] focus:border-[#5865F2] pl-2.5 pr-7 py-1 text-xs text-[#F2F3F5] placeholder-[#72767D] outline-none"
            />
            <Search className="w-3.5 h-3.5 text-[#80848E] absolute right-2 top-1/2 -translate-y-1/2" />
          </div>
        </div>
      </header>

      {/* Main Chat + Member List Split */}
      <div className="flex-1 flex min-h-0 overflow-hidden relative">
        {/* Pinned Popover */}
        <AnimatePresence>
          {showPins && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              className="absolute top-3 right-4 z-30 w-80 max-h-96 overflow-y-auto dc-scroll rounded-xl bg-[#18181C] border border-[#2B2B32] shadow-2xl p-3"
            >
              <div className="flex items-center justify-between mb-2 pb-2 border-b border-[#26262C]">
                <span className="text-xs font-bold uppercase tracking-wide text-[#F2F3F5]">
                  {t(locale, 'pins')} ({pinnedMessages.length})
                </span>
                <button
                  type="button"
                  onClick={() => setShowPins(false)}
                  className="text-[#949BA4] hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {pinnedMessages.length === 0 ? (
                <p className="text-xs text-[#80848E] py-4 text-center">No pinned messages yet.</p>
              ) : (
                <div className="space-y-2">
                  {pinnedMessages.map((pm) => (
                    <div
                      key={pm.id}
                      className="rounded-lg bg-[#202026] border border-[#2A2A32] p-2.5 text-xs"
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-semibold text-white">{pm.author.displayName}</span>
                        <button
                          type="button"
                          onClick={() => api.togglePinMessage(pm.id, false)}
                          className="text-[#949BA4] hover:text-white"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                      <MessageRichContent content={pm.content} inlineSize={18} />
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Scrollable Messages Pane */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0 h-full overflow-hidden relative">
          <div
            ref={scrollContainerRef}
            onScroll={handleMessagesScroll}
            className="flex-1 overflow-y-auto dc-scroll px-4 pt-6 pb-2 [overflow-anchor:none]"
          >
            <div ref={feedContentRef}>
            {/* Discord Server Onboarding Cards in #general */}
            {isGeneralChannel && (
              <div className="max-w-[560px] mx-auto mb-8 text-center">
                <h1 className="text-2xl sm:text-[28px] font-extrabold text-[#F2F3F5] leading-tight">
                  {t(locale, 'welcomeServerTitle')}
                  <br />
                  {realm.name}
                </h1>
                <p className="text-xs sm:text-[13px] text-[#949BA4] mt-2 max-w-md mx-auto leading-relaxed">
                  {t(locale, 'welcomeServerSub')}
                </p>

                <div className="mt-5 space-y-2 text-left">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(realm.inviteCode).catch(() => {});
                      setCopiedInviteCard(true);
                      setTimeout(() => setCopiedInviteCard(false), 1800);
                    }}
                    className="w-full rounded-lg bg-[#202025] hover:bg-[#27272D] border border-[#2B2B32] px-4 py-3 flex items-center justify-between transition"
                  >
                    <span className="flex items-center gap-3 text-[13px] font-semibold text-[#F2F3F5]">
                      <span className="w-7 h-7 rounded-md bg-[#5865F2]/20 text-[#949CF7] flex items-center justify-center">
                        <UserPlus className="w-4 h-4" />
                      </span>
                      {copiedInviteCard
                        ? `${t(locale, 'copied')} (${realm.inviteCode})`
                        : t(locale, 'stepInviteFriends')}
                    </span>
                    {copiedInviteCard ? (
                      <Check className="w-4 h-4 text-[#23A55A]" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-[#949BA4]" />
                    )}
                  </button>

                  {canManageServer && onOpenServerSettings && (
                    <button
                      type="button"
                      onClick={onOpenServerSettings}
                      className="w-full rounded-lg bg-[#202025] hover:bg-[#27272D] border border-[#2B2B32] px-4 py-3 flex items-center justify-between transition"
                    >
                      <span className="flex items-center gap-3 text-[13px] font-semibold text-[#F2F3F5]">
                        <span className="w-7 h-7 rounded-md bg-[#F0B232]/20 text-[#F0B232] flex items-center justify-center">
                          <Palette className="w-4 h-4" />
                        </span>
                        {t(locale, 'stepPersonalizeServer')}
                      </span>
                      <span className="w-5 h-5 rounded-full bg-[#23A55A] text-white flex items-center justify-center">
                        <Check className="w-3 h-3" />
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => composerInputRef.current?.focus()}
                    className="w-full rounded-lg bg-[#202025] hover:bg-[#27272D] border border-[#2B2B32] px-4 py-3 flex items-center justify-between transition"
                  >
                    <span className="flex items-center gap-3 text-[13px] font-semibold text-[#F2F3F5]">
                      <span className="w-7 h-7 rounded-md bg-[#EB459E]/20 text-[#EB459E] flex items-center justify-center">
                        <Send className="w-3.5 h-3.5" />
                      </span>
                      {t(locale, 'stepFirstMessage')}
                    </span>
                    {hasUserMessages ? (
                      <span className="w-5 h-5 rounded-full bg-[#23A55A] text-white flex items-center justify-center">
                        <Check className="w-3 h-3" />
                      </span>
                    ) : (
                      <ChevronRight className="w-4 h-4 text-[#949BA4]" />
                    )}
                  </button>
                </div>
              </div>
            )}

            {/* Channel / DM Start Banner when no onboarding or no messages */}
            {!isGeneralChannel && (
              <div className="mb-6 pb-4 border-b border-[#242429]">
                <div className="w-14 h-14 rounded-full bg-[#2B2D31] flex items-center justify-center text-white mb-3">
                  {scopeType === 'channel' ? (
                    <Hash className="w-8 h-8 text-[#DBDEE1]" />
                  ) : (
                    <MessageCircle className="w-7 h-7 text-[#DBDEE1]" />
                  )}
                </div>
                <h3 className="text-2xl font-bold text-[#F2F3F5]">
                  {scopeType === 'channel'
                    ? t(locale, 'noMessagesYet', { name: channel?.name ?? 'general' })
                    : title}
                </h3>
                <p className="text-xs text-[#949BA4] mt-1">
                  {scopeType === 'channel'
                    ? t(locale, 'noMessagesDesc', { name: channel?.name ?? 'general' })
                    : t(locale, 'dmStartDesc', { name: title })}
                </p>
              </div>
            )}

            {/* Older history loader */}
            {hasMoreOlder && (
              <div className="flex justify-center mb-4">
                <button
                  type="button"
                  disabled={loadingOlder}
                  onClick={() => void handleLoadOlder()}
                  className="px-3.5 py-1.5 rounded-lg bg-[#202026] hover:bg-[#2A2A33] border border-[#2D2D36] text-xs font-medium text-[#DBDEE1] disabled:opacity-60 transition cursor-pointer"
                >
                  {loadingOlder
                    ? t(locale, 'loadingOlderMessages')
                    : t(locale, 'loadOlderMessages')}
                </button>
              </div>
            )}

            {/* Messages Feed */}
            <div className="space-y-0.5">
              {filteredMessages.map((msg, idx) => {
                const prev = filteredMessages[idx - 1];
                const grouped = shouldGroupMessage(prev, msg);
                const isMine = msg.authorId === currentUser.id;
                const canDeleteMsg = isMine || canManageMessages;
                const isEditing = editingMsg?.id === msg.id;
                const liveAuthor = liveMemberMap.get(msg.authorId) ?? msg.author;
                const topRole =
                  scopeType === 'channel' && realm ? getMemberTopRole(realm, msg.authorId) : null;

                if (msg.isSystem) {
                  return (
                    <motion.div
                      key={msg.id}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.16 }}
                      className="mt-4 mb-2 rounded-xl bg-[#202026] border border-[#5865F2]/35 px-4 py-3 flex items-start gap-3"
                    >
                      <div className="w-9 h-9 rounded-full bg-[#5865F2] flex items-center justify-center p-1.5 shrink-0">
                        <TransparentLogo
                          src="/assets/aistudio/image_035d7bce.png"
                          alt="Realms"
                          className="w-full h-full object-contain brightness-200"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-bold text-white">Realms</span>
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#5865F2] text-white text-[10px] font-bold uppercase tracking-wide">
                            <ShieldCheck className="w-2.5 h-2.5" />
                            SİSTEM
                          </span>
                          <span className="text-[11px] text-[#80848E]">
                            {formatMessageTimestamp(msg.createdAt)}
                          </span>
                        </div>
                        <p className="mt-1 text-[14px] text-[#E0E3FF] leading-relaxed">
                          {msg.content}
                        </p>
                      </div>
                    </motion.div>
                  );
                }

                const msgHasEmoji = Boolean(
                  (msg.content && hasAnyEmoji(msg.content)) || msg.reactions.length > 0
                );

                return (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.14 }}
                    onMouseEnter={() => {
                      if (!msgHasEmoji) return;
                      setEmojiReplayByMsg((prevMap) => ({
                        ...prevMap,
                        [msg.id]: (prevMap[msg.id] ?? 0) + 1,
                      }));
                    }}
                    className={`group relative rounded-md px-2 py-0.5 hover:bg-[#222227]/75 transition ${
                      grouped ? 'mt-0' : 'mt-3.5 pt-1'
                    }`}
                  >
                    {/* Hover Action Toolbar */}
                    {!isEditing && (
                      <div className="hidden group-hover:flex items-center gap-0.5 absolute -top-3.5 right-3 z-10 rounded-lg bg-[#18181C] border border-[#2B2B33] shadow-lg px-1 py-0.5">
                        {QUICK_EMOJIS.slice(0, 4).map((emo) => (
                          <button
                            key={emo}
                            type="button"
                            onClick={() => void handleOptimisticToggleReaction(msg, emo)}
                            className="w-7 h-7 rounded hover:bg-[#2A2A32] text-sm flex items-center justify-center transition"
                          >
                            {emo}
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() => {
                            setReplyTo(msg);
                            composerInputRef.current?.focus();
                          }}
                          title="Reply"
                          className="w-7 h-7 rounded hover:bg-[#2A2A32] text-[#B5BAC1] hover:text-white flex items-center justify-center transition"
                        >
                          <CornerUpLeft className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => api.togglePinMessage(msg.id, !msg.pinned)}
                          title="Pin"
                          className={`w-7 h-7 rounded hover:bg-[#2A2A32] flex items-center justify-center transition ${
                            msg.pinned ? 'text-[#5865F2]' : 'text-[#B5BAC1] hover:text-white'
                          }`}
                        >
                          <Pin className="w-3.5 h-3.5" />
                        </button>
                        {isMine && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingMsg(msg);
                              setEditDraft(msg.content);
                            }}
                            title="Edit"
                            className="w-7 h-7 rounded hover:bg-[#2A2A32] text-[#B5BAC1] hover:text-white flex items-center justify-center transition"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {canDeleteMsg && (
                          <button
                            type="button"
                            onClick={() => void handleOptimisticDelete(msg.id)}
                            title="Delete"
                            className="w-7 h-7 rounded hover:bg-[#F23F43]/20 text-[#B5BAC1] hover:text-[#F23F43] flex items-center justify-center transition"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    )}

                    {/* Reply Preview */}
                    {msg.replyPreview && (
                      <div className="flex items-center gap-1.5 ml-5 mb-1 text-xs text-[#949BA4]">
                        <span className="w-6 h-3 border-l-2 border-t-2 border-[#4E5058] rounded-tl-md inline-block translate-y-1" />
                        <span className="font-semibold text-[#DBDEE1]">
                          @{msg.replyPreview.authorName}
                        </span>
                        <span className="truncate max-w-md">{msg.replyPreview.content}</span>
                      </div>
                    )}

                    <div className="flex items-start gap-3.5">
                      {grouped ? (
                        <span className="w-10 shrink-0 text-[10px] text-[#72767D] opacity-0 group-hover:opacity-100 text-right pr-1 pt-1 select-none font-mono">
                          {new Date(msg.createdAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setSelectedProfile(liveAuthor)}
                          className="shrink-0 mt-0.5"
                        >
                          <Avatar user={liveAuthor} size="md" showStatus={false} />
                        </button>
                      )}

                      <div className="min-w-0 flex-1">
                        {!grouped && (
                          <div className="flex items-center gap-2 flex-wrap">
                            <button
                              type="button"
                              onClick={() => setSelectedProfile(liveAuthor)}
                              style={topRole ? { color: topRole.color } : undefined}
                              className="text-[14px] font-semibold text-[#F2F3F5] hover:underline"
                            >
                              {liveAuthor.displayName}
                            </button>
                            <span className="text-[11px] text-[#80848E]">
                              {formatMessageTimestamp(msg.createdAt)}
                            </span>
                          </div>
                        )}

                        {isEditing ? (
                          <form onSubmit={handleSaveEdit} className="mt-1 space-y-1.5">
                            <input
                              type="text"
                              value={editDraft}
                              onChange={(e) => setEditDraft(e.target.value)}
                              autoFocus={!previewMode}
                              className="w-full rounded-lg bg-[#141417] border border-[#5865F2] px-3 py-1.5 text-sm text-white outline-none"
                            />
                            <div className="flex items-center gap-2 text-[11px]">
                              <button
                                type="submit"
                                className="text-[#5865F2] font-semibold hover:underline"
                              >
                                {t(locale, 'saveChanges')}
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingMsg(null)}
                                className="text-[#949BA4] hover:underline"
                              >
                                Cancel
                              </button>
                            </div>
                          </form>
                        ) : (
                          <>
                            {msg.content && (
                              <MessageRichContent
                                content={msg.content}
                                replayKey={emojiReplayByMsg[msg.id] ?? 0}
                                editedLabel={msg.editedAt ? t(locale, 'edited') : null}
                              />
                            )}
                            {msg.attachmentUrl && (
                              <div className={msg.content ? 'mt-2' : 'mt-0.5'}>
                                <button
                                  type="button"
                                  onClick={() => setLightboxUrl(msg.attachmentUrl)}
                                  className="block rounded-xl overflow-hidden border border-[#2B2B33] hover:border-[#5865F2] transition max-w-[380px] bg-[#141418]"
                                >
                                  <img
                                    src={msg.attachmentUrl}
                                    alt={msg.content || 'Uploaded photo'}
                                    onLoad={() => {
                                      if (shouldStickToBottomRef.current && !restoreScrollAnchorRef.current) {
                                        scrollToBottomNow(false);
                                      }
                                    }}
                                    className="max-h-[300px] w-auto object-contain block"
                                  />
                                </button>
                              </div>
                            )}
                          </>
                        )}

                        {msg.reactions.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 mt-1.5">
                            {msg.reactions.map((rx) => {
                              const reacted = rx.userIds.includes(currentUser.id);
                              return (
                                <motion.button
                                  key={rx.emoji}
                                  data-demo-target={`reaction-pill-${rx.emoji}`}
                                  layout
                                  whileTap={{ scale: 0.92 }}
                                  type="button"
                                  onClick={() => void handleOptimisticToggleReaction(msg, rx.emoji)}
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-xs border transition ${
                                    reacted
                                      ? 'bg-[#5865F2]/20 border-[#5865F2] text-[#DEE0FC]'
                                      : 'bg-[#222227] border-[#2E2E36] text-[#B5BAC1] hover:border-[#4E5058]'
                                  }`}
                                >
                                  <NotoEmoji
                                    emoji={rx.emoji}
                                    size={16}
                                    replayKey={emojiReplayByMsg[msg.id] ?? 0}
                                  />
                                  <span className="font-mono text-[11px] font-semibold">
                                    {rx.userIds.length}
                                  </span>
                                </motion.button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  </motion.div>
                );
              })}
              <div ref={bottomRef} className="h-1" />
            </div>
            </div>
          </div>

          {/* Floating Jump-to-Bottom Pill when reading older messages */}
          <AnimatePresence>
            {(isScrolledUp || unseenBelowCount > 0) && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 8 }}
                transition={{ duration: 0.16 }}
                className="pointer-events-none absolute bottom-[78px] inset-x-4 z-20 flex justify-end"
              >
                <button
                  type="button"
                  onClick={handleJumpToBottom}
                  className="pointer-events-auto inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#5865F2] hover:bg-[#4752C4] text-white text-xs font-semibold shadow-lg transition cursor-pointer"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                  <span>
                    {unseenBelowCount > 0
                      ? t(locale, 'newMessagesBelow', { count: String(unseenBelowCount) })
                      : t(locale, 'jumpToBottom')}
                  </span>
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Typing Indicator */}
          <div className="h-6 px-4 flex items-center gap-2 shrink-0">
            {typingUsers.length > 0 && (
              <div className="flex items-center gap-2 text-xs text-[#DBDEE1]">
                <span className="inline-flex items-center gap-0.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-white animate-bounce [animation-delay:-0.2s]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-white animate-bounce [animation-delay:-0.1s]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-white animate-bounce" />
                </span>
                <span>
                  {typingUsers.length === 1
                    ? t(locale, 'typingOne', { name: typingUsers[0].displayName })
                    : t(locale, 'typingMany', {
                        names: typingUsers.map((u) => u.displayName).join(', '),
                      })}
                </span>
              </div>
            )}
          </div>

          {/* Message Composer */}
          <div className="px-4 pb-4 shrink-0 relative">
            {replyTo && (
              <div className="mb-1 rounded-t-lg bg-[#202026] border border-b-0 border-[#2D2D33] px-3 py-1.5 flex items-center justify-between text-xs">
                <span className="text-[#949BA4] truncate">
                  {t(locale, 'replyingTo')}{' '}
                  <strong className="text-white">{replyTo.author.displayName}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => setReplyTo(null)}
                  className="text-[#949BA4] hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {pendingAttachmentUrl && (
              <div className="mb-2 rounded-xl bg-[#202026] border border-[#2D2D33] p-2.5 flex items-start gap-3">
                <div className="relative w-24 h-20 rounded-lg overflow-hidden border border-[#32323A] bg-[#141418] shrink-0">
                  <img
                    src={pendingAttachmentUrl}
                    alt="Attachment preview"
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setPendingAttachmentUrl(null)}
                    aria-label={t(locale, 'removeImage')}
                    className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/75 hover:bg-[#F23F43] text-white flex items-center justify-center transition"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
                <div className="text-xs text-[#949BA4] pt-1">
                  <p className="font-semibold text-[#F2F3F5]">{t(locale, 'sendPhoto')}</p>
                  <p className="mt-0.5 text-[11px]">
                    {locale === 'tr'
                      ? 'İstersen mesaj ekleyip Enter ile gönder.'
                      : 'Add a caption or press Enter to send.'}
                  </p>
                </div>
              </div>
            )}

            {uploadError && (
              <div className="mb-2 rounded-lg bg-[#F23F43]/15 border border-[#F23F43]/30 px-3 py-1.5 text-xs text-[#FA777A]">
                {uploadError}
              </div>
            )}

            <AnimatePresence>
              {showEmojiPicker && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 6 }}
                  className="absolute bottom-full right-4 mb-2 rounded-xl bg-[#18181C] border border-[#2B2B32] shadow-2xl p-2 flex items-center gap-1 z-20"
                >
                  {['👍', '❤️', '😂', '🔥', '🚀', '✨', '🎮', '🎉'].map((emo) => (
                    <button
                      key={emo}
                      type="button"
                      data-demo-target={`emoji-picker-${emo}`}
                      onMouseEnter={() =>
                        setPickerHoverKey((prev) => ({ ...prev, [emo]: (prev[emo] ?? 0) + 1 }))
                      }
                      onClick={() => {
                        setComposer((c) => `${c}${emo}`);
                        setShowEmojiPicker(false);
                        composerInputRef.current?.focus();
                      }}
                      className="w-8 h-8 rounded-lg hover:bg-[#27272E] flex items-center justify-center transition"
                    >
                      <NotoEmoji
                        emoji={emo}
                        size={22}
                        autoPlayOnMount={false}
                        replayKey={pickerHoverKey[emo] ?? 0}
                      />
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) void handlePhotoUpload(file);
              }}
            />

            <div className="relative">
              {isDmLockedByFriendship && dmPeer ? (
                <div className="rounded-lg bg-[#202026] border border-[#2D2D36] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#F2F3F5]">
                      {dmPeerRelation?.state === 'pending_incoming'
                        ? t(locale, 'dmLockedIncomingDesc', { username: dmPeer.username })
                        : dmPeerRelation?.state === 'pending_outgoing'
                        ? t(locale, 'dmLockedPendingDesc')
                        : dmPeerRelation?.state === 'blocked'
                        ? t(locale, 'blocked')
                        : t(locale, 'dmLockedNoneDesc', { username: dmPeer.username })}
                    </p>
                  </div>

                  {dmPeerRelation?.state === 'pending_incoming' && onAcceptFriendRequest && (
                    <button
                      type="button"
                      data-demo-target="dm-accept-request"
                      disabled={dmLockBusy}
                      onClick={async () => {
                        setUploadError(null);
                        setDmLockBusy(true);
                        try {
                          await onAcceptFriendRequest(dmPeerRelation.id);
                          soundEngine.playMessageSend();
                        } catch (err) {
                          setUploadError(formatAppError(err, locale));
                        } finally {
                          setDmLockBusy(false);
                        }
                      }}
                      className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-lg text-white text-xs font-semibold shrink-0 transition ${
                        previewAcceptHighlight
                          ? 'bg-[#1E8E4C] ring-2 ring-white/75 scale-[1.03]'
                          : 'bg-[#23A55A] hover:bg-[#1E8E4C] disabled:opacity-60'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                      {t(locale, 'acceptRequest')}
                    </button>
                  )}

                  {!dmPeerRelation && (
                    <button
                      type="button"
                      disabled={dmLockBusy}
                      onClick={async () => {
                        setUploadError(null);
                        setDmLockBusy(true);
                        try {
                          await onSendFriendRequestByHandle(dmPeer.username);
                          soundEngine.playFriendRequest();
                        } catch (err) {
                          setUploadError(formatAppError(err, locale));
                        } finally {
                          setDmLockBusy(false);
                        }
                      }}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#5865F2] hover:bg-[#4752C4] disabled:opacity-60 text-white text-xs font-semibold shrink-0 transition"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      {t(locale, 'addFriend')}
                    </button>
                  )}
                </div>
              ) : (
              <motion.form
                onSubmit={handleSend}
                animate={{
                  y: canShowSend ? -1 : 0,
                  boxShadow:
                    composerHeight > 24 || canShowSend
                      ? '0 8px 22px -12px rgba(0, 0, 0, 0.55)'
                      : '0 0px 0px 0px rgba(0, 0, 0, 0)',
                }}
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="dc-bg-composer rounded-lg px-3 py-2 flex items-end gap-2.5 transition-colors duration-300"
              >
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadingPhoto}
                  title={t(locale, 'sendPhoto')}
                  aria-label={t(locale, 'sendPhoto')}
                  className="h-6 flex items-center justify-center text-[#B5BAC1] hover:text-white disabled:opacity-50 transition shrink-0"
                >
                  {uploadingPhoto ? (
                    <Loader2 className="w-5 h-5 animate-spin text-[#5865F2]" />
                  ) : (
                    <ImagePlus className="w-5 h-5" />
                  )}
                </button>

                <motion.div
                  animate={{ height: composerHeight }}
                  transition={{ type: 'spring', stiffness: 460, damping: 30, mass: 0.7 }}
                  className="flex-1 min-w-0 overflow-hidden"
                >
                  <textarea
                    ref={composerInputRef}
                    data-demo-target="chat-composer"
                    rows={1}
                    value={composer}
                    onChange={(e) => handleComposerChange(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                        e.preventDefault();
                        void handleSend(e);
                      }
                    }}
                    onPaste={handlePaste}
                    placeholder={placeholderText}
                    maxLength={2000}
                    className={`w-full h-full resize-none bg-transparent text-[14px] leading-6 text-[#F2F3F5] placeholder-[#72767D] outline-none p-0 block ${
                      composerHeight >= 144 ? 'overflow-y-auto dc-scroll' : 'overflow-hidden'
                    }`}
                  />
                </motion.div>

                <div className="h-6 flex items-center shrink-0">
                  <button
                    type="button"
                    data-demo-target="chat-emoji-btn"
                    onClick={() => setShowEmojiPicker((p) => !p)}
                    aria-label="Emoji"
                    className="h-6 flex items-center justify-center text-[#B5BAC1] hover:text-white transition shrink-0"
                  >
                    <Smile className="w-5 h-5" />
                  </button>

                  <AnimatePresence
                    initial={false}
                    custom={justSent}
                    onExitComplete={() => setJustSent(false)}
                  >
                    {canShowSend && (
                      <motion.div
                        key="composer-send-slot"
                        custom={justSent}
                        initial={{ width: 0, opacity: 0 }}
                        animate={{ width: 42, opacity: 1 }}
                        exit={{ width: 0, opacity: 0 }}
                        transition={{ type: 'spring', stiffness: 480, damping: 32, mass: 0.72 }}
                        className="h-8 -my-1 flex items-center justify-end overflow-hidden shrink-0"
                      >
                        <motion.button
                          type="submit"
                          aria-label="Send message"
                          whileHover={{ scale: 1.05 }}
                          whileTap={{ scale: 0.92 }}
                          initial={{ scale: 0.45, rotate: -22 }}
                          animate={{ scale: 1, rotate: 0 }}
                          exit={{ scale: 0.55, rotate: 16 }}
                          transition={{ type: 'spring', stiffness: 520, damping: 25 }}
                          className="w-8 h-8 rounded-md bg-[#5865F2] hover:bg-[#4752C4] text-white flex items-center justify-center transition-colors shrink-0 overflow-hidden"
                        >
                          <motion.span
                            custom={justSent}
                            variants={{
                              initial: { x: -13, y: 13, scale: 0.5, rotate: -20, opacity: 0 },
                              animate: {
                                x: [null, 2.5, 0],
                                y: [null, -2.5, 0],
                                scale: [null, 1.08, 1],
                                rotate: [null, 6, 0],
                                opacity: 1,
                                transition: {
                                  duration: 0.34,
                                  ease: [0.22, 1, 0.36, 1],
                                },
                              },
                              exit: (wasSent: boolean) =>
                                wasSent
                                  ? {
                                      x: 19,
                                      y: -19,
                                      scale: 0.85,
                                      rotate: 12,
                                      opacity: 0,
                                      transition: { duration: 0.22, ease: [0.4, 0, 1, 1] },
                                    }
                                  : {
                                      x: -10,
                                      y: 10,
                                      scale: 0.5,
                                      rotate: -16,
                                      opacity: 0,
                                      transition: { duration: 0.16, ease: 'easeIn' },
                                    },
                            }}
                            initial="initial"
                            animate="animate"
                            exit="exit"
                            className="flex items-center justify-center pointer-events-none"
                          >
                            <Send className="w-4 h-4" />
                          </motion.span>
                        </motion.button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </motion.form>
              )}
            </div>
          </div>
        </div>

        {/* Right Member List */}
        {showMembersPanel && (
          <aside className="hidden md:flex w-[240px] shrink-0 bg-[#161619] border-l border-[#222227] flex-col p-3 overflow-y-auto dc-scroll select-none">
            {onlineMembers.length > 0 && (
              <div className="mb-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#949BA4] px-2 mb-1.5">
                  {t(locale, 'online')} — {onlineMembers.length}
                </p>
                <div className="space-y-0.5">
                  {onlineMembers.map((m) => {
                    const topRole =
                      scopeType === 'channel' && realm ? getMemberTopRole(realm, m.id) : null;
                    return (
                      <motion.div
                        key={m.id}
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedProfile(m)}
                          className="w-full flex items-center gap-2.5 px-2 py-1.5 rounded-md hover:bg-[#222228] transition text-left"
                        >
                          <Avatar user={m} size="sm" borderColor="#161619" />
                          <div className="min-w-0 flex-1">
                            <p
                              title={topRole?.name}
                              style={topRole ? { color: topRole.color } : undefined}
                              className="text-[13px] font-medium text-[#DBDEE1] truncate"
                            >
                              {m.displayName}
                            </p>
                            {m.bio && (
                              <p className="text-[11px] text-[#80848E] truncate">{m.bio}</p>
                            )}
                          </div>
                        </button>
                      </motion.div>
                    );
                  })}
                </div>
              </div>
            )}

            {offlineMembers.length > 0 && (
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#949BA4] px-2 mb-1.5">
                  {t(locale, 'statusOffline')} — {offlineMembers.length}
                </p>
                <div className="space-y-0.5 opacity-60">
                  {offlineMembers.map((m) => {
                    const topRole =
                      scopeType === 'channel' && realm ? getMemberTopRole(realm, m.id) : null;
                    return (
                      <motion.div
                        key={m.id}
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedProfile(m)}
                          className="w-full flex items-center gap-2.5 px-2 py-1.5 rounded-md hover:bg-[#222228] transition text-left"
                        >
                          <Avatar user={m} size="sm" borderColor="#161619" />
                          <div className="min-w-0 flex-1">
                            <p
                              title={topRole?.name}
                              style={topRole ? { color: topRole.color } : undefined}
                              className="text-[13px] font-medium text-[#949BA4] truncate"
                            >
                              {m.displayName}
                            </p>
                          </div>
                        </button>
                      </motion.div>
                    );
                  })}
                </div>
              </div>
            )}
          </aside>
        )}
      </div>

      {/* Quick User Profile Card Modal (with Banner + Dominant-Color Blur) */}
      <AnimatePresence>
        {liveSelectedProfile && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedProfile(null)}
            className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              onClick={(e) => e.stopPropagation()}
            >
              <ProfileCard
                user={liveSelectedProfile}
                locale={locale}
                isSelf={liveSelectedProfile.id === currentUser.id}
                friendState={previewMode ? undefined : liveSelectedRelation?.state ?? 'none'}
                actionFeedback={profileActionFeedback}
                actionBusy={profileActionBusy}
                onClose={() => setSelectedProfile(null)}
                onEditProfile={
                  onOpenUserSettings
                    ? () => {
                        setSelectedProfile(null);
                        onOpenUserSettings();
                      }
                    : undefined
                }
                onMessage={async () => {
                  const id = liveSelectedProfile.id;
                  setProfileActionFeedback(null);
                  setProfileActionBusy(true);
                  try {
                    await onStartDmWithUser(id);
                    setSelectedProfile(null);
                  } catch (err) {
                    setProfileActionFeedback({
                      kind: 'err',
                      text: formatAppError(err, locale),
                    });
                  } finally {
                    setProfileActionBusy(false);
                  }
                }}
                onAcceptFriend={
                  liveSelectedRelation?.state === 'pending_incoming' && onAcceptFriendRequest
                    ? async () => {
                        setProfileActionFeedback(null);
                        setProfileActionBusy(true);
                        try {
                          await onAcceptFriendRequest(liveSelectedRelation.id);
                          soundEngine.playMessageSend();
                          setProfileActionFeedback({
                            kind: 'ok',
                            text:
                              locale === 'tr'
                                ? 'Arkadaşlık isteği kabul edildi!'
                                : 'Friend request accepted!',
                          });
                        } catch (err) {
                          setProfileActionFeedback({
                            kind: 'err',
                            text: formatAppError(err, locale),
                          });
                        } finally {
                          setProfileActionBusy(false);
                        }
                      }
                    : undefined
                }
                onAddFriend={async () => {
                  setProfileActionFeedback(null);
                  setProfileActionBusy(true);
                  try {
                    await onSendFriendRequestByHandle(liveSelectedProfile.username);
                    soundEngine.playFriendRequest();
                    setProfileActionFeedback({
                      kind: 'ok',
                      text:
                        locale === 'tr'
                          ? 'Arkadaşlık isteği gönderildi!'
                          : 'Friend request sent!',
                    });
                  } catch (err) {
                    setProfileActionFeedback({
                      kind: 'err',
                      text: formatAppError(err, locale),
                    });
                  } finally {
                    setProfileActionBusy(false);
                  }
                }}
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Fullscreen Image Lightbox */}
      <AnimatePresence>
        {lightboxUrl && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLightboxUrl(null)}
            className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-6"
          >
            <button
              type="button"
              onClick={() => setLightboxUrl(null)}
              aria-label="Close image"
              className="absolute top-4 right-4 w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={lightboxUrl}
              alt="Full preview"
              onClick={(e) => e.stopPropagation()}
              className="max-w-full max-h-full rounded-xl shadow-2xl object-contain"
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
