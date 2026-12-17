import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { motion } from 'motion/react';
import {
  Ban,
  Check,
  ChevronRight,
  Compass,
  MessageCircle,
  MessageSquarePlus,
  Search,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { FriendRelation, LocaleCode } from '../shared/types';
import { api } from '../utils/api';
import { formatAppError } from '../utils/errors';
import { t } from '../utils/i18n';
import { soundEngine } from '../utils/soundEngine';
import { Avatar } from './Avatar';

type FriendsTab = 'online' | 'all' | 'pending' | 'blocked' | 'add';

interface FriendsViewProps {
  locale: LocaleCode;
  friends: FriendRelation[];
  onRefreshFriends: () => Promise<void>;
  onStartDmWithUser: (userId: string) => Promise<void>;
  onOpenCreateGroup: () => void;
  onOpenDiscover: () => void;
  previewMode?: boolean;
  previewTab?: FriendsTab;
  previewHandleInput?: string;
  previewNoteInput?: string;
  previewFeedback?: { kind: 'ok' | 'err'; text: string } | null;
}

export function FriendsView({
  locale,
  friends,
  onRefreshFriends,
  onStartDmWithUser,
  onOpenCreateGroup,
  onOpenDiscover,
  previewMode = false,
  previewTab,
  previewHandleInput,
  previewNoteInput,
  previewFeedback,
}: FriendsViewProps) {
  const [tab, setTab] = useState<FriendsTab>(previewTab ?? 'add');
  const [search, setSearch] = useState('');
  const [handleInput, setHandleInput] = useState(previewHandleInput ?? '');
  const [noteInput, setNoteInput] = useState(previewNoteInput ?? '');
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(
    previewFeedback ?? null
  );
  const [listFeedback, setListFeedback] = useState<{
    kind: 'ok' | 'err';
    text: string;
    dmUserId?: string;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [busyRelId, setBusyRelId] = useState<string | null>(null);

  useEffect(() => {
    if (!previewMode) return;
    if (previewTab !== undefined) setTab(previewTab);
  }, [previewMode, previewTab]);

  useEffect(() => {
    if (!previewMode) return;
    if (previewHandleInput !== undefined) setHandleInput(previewHandleInput);
  }, [previewMode, previewHandleInput]);

  useEffect(() => {
    if (!previewMode) return;
    if (previewNoteInput !== undefined) setNoteInput(previewNoteInput);
  }, [previewMode, previewNoteInput]);

  useEffect(() => {
    if (!previewMode) return;
    if (previewFeedback !== undefined) setFeedback(previewFeedback);
  }, [previewMode, previewFeedback]);

  const onlineFriends = useMemo(
    () => friends.filter((f) => f.state === 'accepted' && f.user.effectiveStatus !== 'offline'),
    [friends]
  );
  const acceptedFriends = useMemo(
    () => friends.filter((f) => f.state === 'accepted'),
    [friends]
  );
  const pendingRelations = useMemo(
    () =>
      friends.filter((f) => f.state === 'pending_incoming' || f.state === 'pending_outgoing'),
    [friends]
  );
  const incomingCount = useMemo(
    () => friends.filter((f) => f.state === 'pending_incoming').length,
    [friends]
  );
  const blockedRelations = useMemo(
    () => friends.filter((f) => f.state === 'blocked'),
    [friends]
  );

  const visibleList = useMemo(() => {
    const base =
      tab === 'online'
        ? onlineFriends
        : tab === 'all'
        ? acceptedFriends
        : tab === 'pending'
        ? pendingRelations
        : blockedRelations;
    const q = search.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (r) =>
        r.user.displayName.toLowerCase().includes(q) ||
        r.user.username.toLowerCase().includes(q)
    );
  }, [tab, onlineFriends, acceptedFriends, pendingRelations, blockedRelations, search]);

  const handleSendRequest = async (e: FormEvent) => {
    e.preventDefault();
    if (!handleInput.trim()) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await api.sendFriendRequest(handleInput.trim(), noteInput.trim() || undefined);
      soundEngine.playFriendRequest();
      setHandleInput('');
      setNoteInput('');
      setFeedback({
        kind: 'ok',
        text: res.autoAccepted
          ? locale === 'tr'
            ? 'Arkadaşlık isteği otomatik olarak kabul edildi!'
            : 'Friend request accepted!'
          : locale === 'tr'
          ? 'Arkadaşlık isteği gönderildi.'
          : 'Success! Your friend request was sent.',
      });
      await onRefreshFriends();
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: formatAppError(err, locale),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const tabButton = (id: FriendsTab, label: string, badge?: number) => {
    const active = tab === id;
    return (
      <button
        key={id}
        type="button"
        onClick={() => {
          soundEngine.playUiTick();
          setListFeedback(null);
          setTab(id);
        }}
        className={`px-2.5 py-1 rounded-md text-[13px] font-medium flex items-center gap-1.5 transition ${
          active
            ? 'bg-[#2C2C33] text-white'
            : 'text-[#949BA4] hover:bg-[#232329] hover:text-[#DBDEE1]'
        }`}
      >
        <span>{label}</span>
        {typeof badge === 'number' && badge > 0 && (
          <span className="min-w-[16px] h-4 px-1 rounded-full bg-[#F23F43] text-white text-[10px] font-bold flex items-center justify-center">
            {badge}
          </span>
        )}
      </button>
    );
  };

  return (
    <div className="flex-1 flex flex-col h-full min-w-0 dc-bg-chat">
      {/* Top Friends Bar */}
      <header className="h-12 px-4 border-b border-[#242429] flex items-center justify-between gap-2 shrink-0 overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center gap-2 text-white font-semibold text-sm pr-2">
            <Users className="w-5 h-5 text-[#949BA4]" />
            <span>{t(locale, 'friends')}</span>
          </div>
          <span className="w-[1px] h-5 bg-[#2B2B32] mx-1" />
          {tabButton('online', t(locale, 'online'))}
          {tabButton('all', t(locale, 'all'))}
          {tabButton('pending', t(locale, 'pending'), incomingCount)}
          {tabButton('blocked', t(locale, 'blocked'))}
          <button
            type="button"
            onClick={() => {
              soundEngine.playUiTick();
              setTab('add');
            }}
            className={`px-2.5 py-1 rounded-md text-[13px] font-semibold transition ${
              tab === 'add'
                ? 'bg-[#5865F2]/20 text-[#949CF7]'
                : 'bg-[#5865F2] hover:bg-[#4752C4] text-white'
            }`}
          >
            {t(locale, 'addFriend')}
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenCreateGroup}
          title={t(locale, 'createDmOrGroup')}
          aria-label={t(locale, 'createDmOrGroup')}
          className="w-8 h-8 rounded-md flex items-center justify-center text-[#B5BAC1] hover:text-white hover:bg-[#27272D] transition shrink-0"
        >
          <MessageSquarePlus className="w-5 h-5" />
        </button>
      </header>

      {/* Main Split Content */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Left Main Friends Column */}
        <div className="flex-1 overflow-y-auto dc-scroll p-6">
          {tab === 'add' ? (
            <div className="max-w-[740px]">
              {/* Add Friend Header */}
              <div className="mb-4">
                <h2 className="text-[18px] font-bold text-[#F2F3F5]">
                  {t(locale, 'addFriendTitle')}
                </h2>
                <p className="text-[13px] text-[#B5BAC1] mt-1">{t(locale, 'addFriendDesc')}</p>
              </div>

              {/* Discord Stacked Add Friend Box with Optional Note */}
              <form onSubmit={handleSendRequest}>
                <div className="rounded-xl bg-[#141417] border border-[#2C2C33] focus-within:border-[#5865F2] transition overflow-hidden">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2 px-4 py-2.5 border-b border-[#222227]">
                    <input
                      type="text"
                      data-demo-target="add-friend-handle"
                      value={handleInput}
                      onChange={(e) => setHandleInput(e.target.value)}
                      placeholder={t(locale, 'addFriendPlaceholder')}
                      aria-label={t(locale, 'addFriendPlaceholder')}
                      className="flex-1 bg-transparent text-sm text-[#F2F3F5] placeholder-[#72767D] outline-none py-1"
                    />
                    <button
                      type="submit"
                      data-demo-target="add-friend-submit"
                      disabled={submitting || !handleInput.trim()}
                      className="px-4 py-2 rounded-lg bg-[#5865F2] hover:bg-[#4752C4] disabled:opacity-45 disabled:hover:bg-[#5865F2] text-white text-xs font-semibold transition shrink-0"
                    >
                      {t(locale, 'sendRequest')}
                    </button>
                  </div>

                  <div className="px-4 py-2.5 flex items-end justify-between gap-2">
                    <textarea
                      data-demo-target="add-friend-note"
                      value={noteInput}
                      onChange={(e) => setNoteInput(e.target.value.slice(0, 120))}
                      placeholder={t(locale, 'addFriendNotePlaceholder')}
                      rows={2}
                      maxLength={120}
                      className="flex-1 bg-transparent text-xs text-[#DBDEE1] placeholder-[#72767D] outline-none resize-none"
                    />
                    <span className="text-[11px] font-mono text-[#72767D] shrink-0">
                      {120 - noteInput.length}
                    </span>
                  </div>
                </div>
                <p className="text-[11px] text-[#80848E] mt-2">{t(locale, 'addFriendNoteHint')}</p>
              </form>

              {feedback && (
                <div
                  className={`mt-3 rounded-lg px-3.5 py-2.5 text-xs font-medium border ${
                    feedback.kind === 'ok'
                      ? 'bg-[#23A55A]/15 border-[#23A55A]/30 text-[#57F287]'
                      : 'bg-[#F23F43]/15 border-[#F23F43]/30 text-[#FA777A]'
                  }`}
                >
                  {feedback.text}
                </div>
              )}

              <div className="my-7 border-t border-[#242429]" />

              {/* Other Places to Make Friends -> Explore Discoverable Servers */}
              <div>
                <h3 className="text-base font-bold text-[#F2F3F5]">
                  {t(locale, 'otherPlacesTitle')}
                </h3>
                <p className="text-xs text-[#949BA4] mt-1 max-w-[540px] leading-relaxed">
                  {t(locale, 'otherPlacesDesc')}
                </p>

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playUiTick();
                    onOpenDiscover();
                  }}
                  className="mt-4 inline-flex items-center gap-3 px-4 py-3 rounded-xl bg-[#202025] hover:bg-[#27272E] border border-[#2C2C34] transition group text-left"
                >
                  <div className="w-8 h-8 rounded-lg bg-[#23A55A] text-white flex items-center justify-center shrink-0">
                    <Compass className="w-4 h-4" />
                  </div>
                  <span className="text-sm font-semibold text-[#F2F3F5]">
                    {t(locale, 'exploreDiscoverableServers')}
                  </span>
                  <ChevronRight className="w-4 h-4 text-[#949BA4] group-hover:translate-x-0.5 transition-transform" />
                </button>
              </div>
            </div>
          ) : (
            <div>
              {/* Filter Search Input */}
              <div className="relative mb-4">
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t(locale, 'searchMessages')}
                  className="w-full rounded-lg bg-[#121214] border border-[#26262C] focus:border-[#5865F2] pl-3.5 pr-9 py-2 text-sm text-[#F2F3F5] placeholder-[#72767D] outline-none transition"
                />
                <Search className="w-4 h-4 text-[#80848E] absolute right-3 top-1/2 -translate-y-1/2" />
              </div>

              {listFeedback && (
                <div
                  className={`mb-3 rounded-lg px-3.5 py-2.5 text-xs font-medium border flex items-center justify-between gap-3 ${
                    listFeedback.kind === 'ok'
                      ? 'bg-[#23A55A]/15 border-[#23A55A]/30 text-[#57F287]'
                      : 'bg-[#F23F43]/15 border-[#F23F43]/30 text-[#FA777A]'
                  }`}
                >
                  <span>{listFeedback.text}</span>
                  {listFeedback.dmUserId && (
                    <button
                      type="button"
                      onClick={() => {
                        const targetId = listFeedback.dmUserId!;
                        setListFeedback(null);
                        void onStartDmWithUser(targetId).catch((err) => {
                          setListFeedback({ kind: 'err', text: formatAppError(err, locale) });
                        });
                      }}
                      className="px-2.5 py-1 rounded-md bg-[#23A55A] hover:bg-[#1E8E4C] text-white text-[11px] font-semibold shrink-0 transition"
                    >
                      {locale === 'tr' ? 'Mesaj Gönder' : 'Send Message'}
                    </button>
                  )}
                </div>
              )}

              <p className="text-[11px] font-bold uppercase tracking-wider text-[#949BA4] mb-2 px-1">
                {tab === 'online'
                  ? t(locale, 'online')
                  : tab === 'all'
                  ? t(locale, 'all')
                  : tab === 'pending'
                  ? t(locale, 'pending')
                  : t(locale, 'blocked')}{' '}
                — {visibleList.length}
              </p>

              {visibleList.length === 0 ? (
                <div className="mt-10 flex flex-col items-center justify-center text-center py-10 px-4">
                  <div className="w-14 h-14 rounded-2xl bg-[#222227] flex items-center justify-center text-[#80848E] mb-3">
                    <UserPlus className="w-6 h-6" />
                  </div>
                  <p className="text-sm font-semibold text-[#DBDEE1]">
                    {tab === 'pending'
                      ? t(locale, 'noPendingTitle')
                      : tab === 'blocked'
                      ? t(locale, 'noBlockedTitle')
                      : t(locale, 'noFriendsTitle')}
                  </p>
                  <p className="text-xs text-[#80848E] mt-1 max-w-sm">
                    {t(locale, 'noFriendsDesc')}
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-[#242429]">
                  {visibleList.map((rel) => (
                    <motion.div
                      key={rel.id}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="flex items-center justify-between gap-3 py-2.5 px-2.5 rounded-lg hover:bg-[#232329] transition group"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar user={rel.user} size="md" borderColor="#1A1A1E" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-sm font-semibold text-[#F2F3F5] truncate">
                              {rel.user.displayName}
                            </span>
                            <span className="text-xs font-mono text-[#80848E] opacity-0 group-hover:opacity-100 transition">
                              @{rel.user.username}
                            </span>
                          </div>
                          <p className="text-xs text-[#949BA4] truncate">
                            {rel.state === 'pending_incoming'
                              ? rel.note
                                ? `"${rel.note}"`
                                : locale === 'tr'
                                ? 'Gelen Arkadaşlık İsteği'
                                : 'Incoming Friend Request'
                              : rel.state === 'pending_outgoing'
                              ? locale === 'tr'
                                ? 'Giden Arkadaşlık İsteği'
                                : 'Outgoing Friend Request'
                              : rel.state === 'blocked'
                              ? t(locale, 'blocked')
                              : rel.user.effectiveStatus === 'offline'
                              ? t(locale, 'statusOffline')
                              : t(locale, 'statusOnline')}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {rel.state === 'accepted' && (
                          <>
                            <button
                              type="button"
                              disabled={busyRelId === rel.id}
                              onClick={async () => {
                                setListFeedback(null);
                                setBusyRelId(rel.id);
                                try {
                                  await onStartDmWithUser(rel.user.id);
                                } catch (err) {
                                  setListFeedback({
                                    kind: 'err',
                                    text: formatAppError(err, locale),
                                  });
                                } finally {
                                  setBusyRelId(null);
                                }
                              }}
                              title={locale === 'tr' ? 'Mesaj Gönder' : 'Message'}
                              className="w-9 h-9 rounded-full bg-[#121214] hover:bg-[#2B2D31] disabled:opacity-50 text-[#B5BAC1] hover:text-white flex items-center justify-center transition"
                            >
                              <MessageCircle className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              disabled={busyRelId === rel.id}
                              onClick={async () => {
                                setListFeedback(null);
                                setBusyRelId(rel.id);
                                try {
                                  await api.blockUser(rel.user.id);
                                  await onRefreshFriends();
                                } catch (err) {
                                  setListFeedback({
                                    kind: 'err',
                                    text: formatAppError(err, locale),
                                  });
                                } finally {
                                  setBusyRelId(null);
                                }
                              }}
                              title={locale === 'tr' ? 'Engelle' : 'Block'}
                              className="w-9 h-9 rounded-full bg-[#121214] hover:bg-[#F23F43]/20 disabled:opacity-50 text-[#B5BAC1] hover:text-[#F23F43] flex items-center justify-center transition"
                            >
                              <Ban className="w-4 h-4" />
                            </button>
                          </>
                        )}

                        {rel.state === 'pending_incoming' && (
                          <button
                            type="button"
                            disabled={busyRelId === rel.id}
                            onClick={async () => {
                              setListFeedback(null);
                              setBusyRelId(rel.id);
                              try {
                                await api.acceptFriendRequest(rel.id);
                                soundEngine.playMessageSend();
                                await onRefreshFriends();
                                setListFeedback({
                                  kind: 'ok',
                                  text:
                                    locale === 'tr'
                                      ? `@${rel.user.username} ile artık arkadaşsınız! Yazışmaya başlayabilirsin.`
                                      : `You are now friends with @${rel.user.username}! You can start chatting.`,
                                  dmUserId: rel.user.id,
                                });
                              } catch (err) {
                                setListFeedback({
                                  kind: 'err',
                                  text: formatAppError(err, locale),
                                });
                              } finally {
                                setBusyRelId(null);
                              }
                            }}
                            title={t(locale, 'acceptRequest')}
                            className="w-9 h-9 rounded-full bg-[#121214] hover:bg-[#23A55A] disabled:opacity-50 text-[#23A55A] hover:text-white flex items-center justify-center transition"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                        )}

                        <button
                          type="button"
                          disabled={busyRelId === rel.id}
                          onClick={async () => {
                            setListFeedback(null);
                            setBusyRelId(rel.id);
                            try {
                              await api.removeFriend(rel.id);
                              await onRefreshFriends();
                            } catch (err) {
                              setListFeedback({
                                kind: 'err',
                                text: formatAppError(err, locale),
                              });
                            } finally {
                              setBusyRelId(null);
                            }
                          }}
                          title={locale === 'tr' ? 'Kaldır' : 'Remove'}
                          className="w-9 h-9 rounded-full bg-[#121214] hover:bg-[#F23F43]/20 disabled:opacity-50 text-[#B5BAC1] hover:text-[#F23F43] flex items-center justify-center transition"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </motion.div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right "Active Now" Column matching Screenshot */}
        <aside className="hidden lg:flex w-[320px] shrink-0 dc-bg-chat border-l border-[#242429] p-4 flex-col">
          <h3 className="text-[16px] font-bold text-[#F2F3F5] mb-3">
            {t(locale, 'activeNow')}
          </h3>

          {onlineFriends.length === 0 ? (
            <div className="rounded-xl bg-[#16161A] border border-[#242429] p-5 text-center">
              <p className="text-sm font-bold text-[#F2F3F5]">{t(locale, 'nobodyActive')}</p>
              <p className="text-xs text-[#949BA4] mt-1.5 leading-relaxed">
                {t(locale, 'nobodyActiveDesc')}
              </p>
            </div>
          ) : (
            <div className="space-y-2.5 overflow-y-auto dc-scroll">
              {onlineFriends.map((rel) => (
                <button
                  key={rel.id}
                  type="button"
                  onClick={() => {
                    setListFeedback(null);
                    void onStartDmWithUser(rel.user.id).catch((err) => {
                      setTab('online');
                      setListFeedback({ kind: 'err', text: formatAppError(err, locale) });
                    });
                  }}
                  className="w-full rounded-xl bg-[#16161A] hover:bg-[#202026] border border-[#242429] p-3 flex items-center gap-3 transition text-left"
                >
                  <Avatar user={rel.user} size="md" borderColor="#16161A" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-[#F2F3F5] truncate">
                      {rel.user.displayName}
                    </p>
                    <p className="text-xs text-[#23A55A] truncate">
                      {rel.user.bio || t(locale, 'statusOnline')}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
