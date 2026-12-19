import { Component, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { AnimatePresence, MotionConfig } from 'motion/react';
import { Menu, Users, X } from 'lucide-react';
import { auth } from './firebase';
import type {
  ChatMessage,
  DMThread,
  FriendRelation,
  LocaleCode,
  Realm,
  RealmChannel,
  UserProfile,
  UserStatus,
} from './shared/types';
import { getInitials } from './shared/validation';
import { api } from './utils/api';
import { t } from './utils/i18n';
import { soundEngine } from './utils/soundEngine';
import { AuthGate } from './components/AuthGate';
import { RealmRail } from './components/RealmRail';
import { HomeSidebar } from './components/HomeSidebar';
import { RealmSidebar } from './components/RealmSidebar';
import { UserDock } from './components/UserDock';
import { FriendsView } from './components/FriendsView';
import { ChatView } from './components/ChatView';
import { TransparentLogo } from './components/TransparentLogo';
import { WhatsNewPage } from './components/WhatsNewPage';
import { DeveloperApiPage } from './components/DeveloperApiPage';
import {
  CategoryModal,
  CreateChannelModal,
  CreateGroupDmModal,
  DiscoverRealmsModal,
  EditChannelModal,
  QuickSwitcherModal,
  RealmModal,
  ServerSettingsModal,
  SettingsModal,
} from './components/Modals';

type ModalState =
  | null
  | { type: 'create-realm' }
  | { type: 'join-realm' }
  | { type: 'discover-realms' }
  | { type: 'server-settings'; realmId: string }
  | { type: 'create-dm' }
  | { type: 'create-channel'; realmId: string; defaultCategory?: string; newCategoryMode?: boolean }
  | { type: 'edit-channel'; realmId: string; channel: RealmChannel }
  | { type: 'edit-category'; realmId: string; categoryName: string }
  | { type: 'quick-switcher' }
  | { type: 'settings' };

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class RealmsErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="dc-bg-base h-full w-full flex items-center justify-center p-6 text-center">
          <div className="max-w-md rounded-xl bg-[#18181C] border border-[#2B2B32] p-6 space-y-3">
            <h2 className="text-lg font-bold text-white">Realms Connection Error</h2>
            <p className="text-xs text-[#B5BAC1] break-words">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg bg-[#5865F2] hover:bg-[#4752C4] text-white text-xs font-semibold"
            >
              Reload Realms
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const [pathname, setPathname] = useState(() => window.location.pathname);
  const [locale, setLocale] = useState<LocaleCode>('tr');
  const [authReady, setAuthReady] = useState(false);
  const [fbUser, setFbUser] = useState<FirebaseUser | null>(null);
  const [needsProfileSetup, setNeedsProfileSetup] = useState<{
    suggestedDisplayName: string;
  } | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [friends, setFriends] = useState<FriendRelation[]>([]);
  const [friendsLoaded, setFriendsLoaded] = useState(false);
  const [dms, setDms] = useState<DMThread[]>([]);
  const [realms, setRealms] = useState<Realm[]>([]);

  const [activeView, setActiveView] = useState<'home' | string>(() => {
    try {
      const saved = sessionStorage.getItem('realms_nav');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed?.activeView === 'string') return parsed.activeView;
      }
    } catch {
      // Ignore storage error
    }
    return 'home';
  });
  const [activeDmId, setActiveDmId] = useState<string | null>(() => {
    try {
      const saved = sessionStorage.getItem('realms_nav');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed?.activeDmId === 'string') return parsed.activeDmId;
      }
    } catch {
      // Ignore storage error
    }
    return null;
  });
  const [activeChannelByRealm, setActiveChannelByRealm] = useState<Record<string, string>>({});
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [activeScopeTyping, setActiveScopeTyping] = useState<
    { userId: string; displayName: string; expiresAt: number }[]
  >([]);

  const [showMembersPanel, setShowMembersPanel] = useState(true);
  const [modal, setModal] = useState<ModalState>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const userRef = useRef<UserProfile | null>(null);
  userRef.current = user;
  const prevMsgCountRef = useRef<number>(0);
  const prevIncomingFriendsRef = useRef<number>(0);
  const justOpenedDmRef = useRef<{ id: string; at: number } | null>(null);

  const activeRealm = useMemo(
    () => (activeView === 'home' ? null : realms.find((r) => r.id === activeView) ?? null),
    [activeView, realms]
  );

  const activeChannelId = useMemo(() => {
    if (!activeRealm) return null;
    const saved = activeChannelByRealm[activeRealm.id];
    if (saved && activeRealm.channels.some((c) => c.id === saved)) return saved;
    return activeRealm.channels[0]?.id ?? null;
  }, [activeRealm, activeChannelByRealm]);

  useEffect(() => {
    const onPopState = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigateTo = useCallback((nextPath: string) => {
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    setPathname(nextPath);
  }, []);

  const isWhatsNewRoute = useMemo(
    () => pathname.toLowerCase().replace(/\/+$/, '') === '/whatsnew',
    [pathname]
  );

  const isDevPortalRoute = useMemo(
    () => pathname.toLowerCase().replace(/\/+$/, '') === '/realms-ptsponcoredfordevs',
    [pathname]
  );

  const currentScope = useMemo<{
    scopeType: 'channel' | 'dm';
    scopeId: string;
    realmId?: string;
  } | null>(() => {
    if (activeView === 'home') {
      return activeDmId ? { scopeType: 'dm', scopeId: activeDmId } : null;
    }
    return activeChannelId && activeRealm
      ? { scopeType: 'channel', scopeId: activeChannelId, realmId: activeRealm.id }
      : null;
  }, [activeView, activeDmId, activeChannelId, activeRealm]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextFbUser) => {
      setFbUser(nextFbUser);
      if (!nextFbUser) {
        setUser(null);
        setNeedsProfileSetup(null);
        setFriends([]);
        setFriendsLoaded(false);
        setDms([]);
        setRealms([]);
        setMessages([]);
        setAuthReady(true);
        return;
      }

      try {
        const profile = await api.getCurrentUserProfile(nextFbUser.uid);
        if (profile) {
          soundEngine.setConfig(profile.soundPack);
          setUser(profile);
          setNeedsProfileSetup(null);
        } else {
          setUser(null);
          setNeedsProfileSetup({
            suggestedDisplayName: nextFbUser.displayName ?? '',
          });
        }
      } catch {
        setUser(null);
      } finally {
        setAuthReady(true);
      }
    });
    return unsub;
  }, []);

  // Presence heartbeat every 45s while signed in
  useEffect(() => {
    if (!authReady || !fbUser || !user) return;
    void api.heartbeatPresence(fbUser.uid);
    const id = setInterval(() => {
      void api.heartbeatPresence(fbUser.uid);
    }, 45_000);
    return () => clearInterval(id);
  }, [authReady, fbUser, user?.id]);

  // Persist non-sensitive navigation state across page refreshes
  useEffect(() => {
    if (!user) return;
    try {
      sessionStorage.setItem('realms_nav', JSON.stringify({ activeView, activeDmId }));
    } catch {
      // Ignore storage error
    }
  }, [user, activeView, activeDmId]);

  // Live Firestore subscriptions: current user, friends, DMs, realms (gated on authReady + user)
  useEffect(() => {
    if (!authReady || !fbUser || !user) return;
    const uid = fbUser.uid;

    const unsubCurrentUser = api.subscribeCurrentUser(
      uid,
      (nextProfile) => {
        if (nextProfile) {
          soundEngine.setConfig(nextProfile.soundPack);
          setUser(nextProfile);
        }
      },
      (err) => {
        console.error(err);
      }
    );

    const unsubFriends = api.subscribeFriends(
      uid,
      (nextFriends) => {
        const incomingCount = nextFriends.filter((f) => f.state === 'pending_incoming').length;
        if (
          prevIncomingFriendsRef.current > 0 &&
          incomingCount > prevIncomingFriendsRef.current &&
          !userRef.current?.deafened
        ) {
          soundEngine.playFriendRequest();
        }
        prevIncomingFriendsRef.current = incomingCount;
        setFriends(nextFriends);
        setFriendsLoaded(true);
      },
      (err) => {
        console.error(err);
      }
    );

    const unsubDms = api.subscribeDms(
      uid,
      (nextDms) => {
        setDms((prev) => {
          const pending = justOpenedDmRef.current;
          if (pending && Date.now() - pending.at < 4000 && !nextDms.some((d) => d.id === pending.id)) {
            const optimistic = prev.find((d) => d.id === pending.id);
            return optimistic ? [optimistic, ...nextDms] : nextDms;
          }
          return nextDms;
        });
        setActiveDmId((prev) => {
          if (!prev) return null;
          if (nextDms.some((d) => d.id === prev)) return prev;
          const pending = justOpenedDmRef.current;
          if (pending && pending.id === prev && Date.now() - pending.at < 4000) {
            return prev;
          }
          return null;
        });
      },
      (err) => {
        console.error(err);
      }
    );

    const unsubRealms = api.subscribeRealms(
      uid,
      (nextRealms) => {
        setRealms(nextRealms);
        setActiveView((prev) =>
          prev !== 'home' && nextRealms.length > 0 && !nextRealms.some((r) => r.id === prev)
            ? 'home'
            : prev
        );
      },
      (err) => {
        console.error(err);
      }
    );

    return () => {
      unsubCurrentUser();
      unsubFriends();
      unsubDms();
      unsubRealms();
    };
  }, [authReady, fbUser, user?.id]);

  // Live Firestore subscription for active channel/DM messages & typing
  useEffect(() => {
    if (!authReady || !user || !currentScope) {
      setMessages([]);
      setActiveScopeTyping([]);
      prevMsgCountRef.current = 0;
      return;
    }

    const { scopeType, scopeId, realmId } = currentScope;
    const cached = api.getCachedMessages(scopeType, scopeId);
    prevMsgCountRef.current = cached.length;
    setMessages(cached);

    const unsubMsgs = api.subscribeMessages(
      scopeType,
      scopeId,
      realmId,
      (nextMessages) => {
        const me = userRef.current;
        if (
          prevMsgCountRef.current > 0 &&
          nextMessages.length > prevMsgCountRef.current &&
          me &&
          !me.deafened
        ) {
          const newest = nextMessages[nextMessages.length - 1];
          if (newest && newest.authorId !== me.id) {
            soundEngine.playMessageReceive();
          }
        }
        prevMsgCountRef.current = nextMessages.length;
        setMessages(nextMessages);
        if (scopeType === 'dm') {
          void api.markDMRead(scopeId);
          setDms((prev) =>
            prev.map((d) => (d.id === scopeId ? { ...d, unreadCount: 0 } : d))
          );
        }
      },
      (err) => {
        console.error(err);
      }
    );

    const unsubTyping = api.subscribeTyping(
      scopeType,
      scopeId,
      realmId,
      user.id,
      (nextTyping) => setActiveScopeTyping(nextTyping)
    );

    return () => {
      unsubMsgs();
      unsubTyping();
    };
  }, [authReady, user?.id, currentScope?.scopeType, currentScope?.scopeId, currentScope?.realmId]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (userRef.current) {
          setModal((prev) => (prev?.type === 'quick-switcher' ? null : { type: 'quick-switcher' }));
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const refreshFriends = useCallback(async () => {}, []);
  const refreshRealms = useCallback(async () => {
    const res = await api.getRealms();
    setRealms(res.realms);
  }, []);

  const handleToggleMute = async () => {
    if (!user) return;
    const nextMuted = !user.muted;
    soundEngine.playMute(nextMuted);
    const res = await api.updateProfile({ muted: nextMuted });
    setUser(res.user);
  };

  const handleToggleDeafen = async () => {
    if (!user) return;
    const nextDeafened = !user.deafened;
    soundEngine.playDeafen(nextDeafened);
    const res = await api.updateProfile({ deafened: nextDeafened });
    setUser(res.user);
  };

  const handleChangeStatus = async (status: UserStatus) => {
    const prevUser = userRef.current;
    if (!prevUser) return;
    const optimisticUser: UserProfile = {
      ...prevUser,
      status,
      effectiveStatus: status,
    };
    setUser(optimisticUser);
    setRealms((prev) =>
      prev.map((realm) => ({
        ...realm,
        members: realm.members.map((m) =>
          m.userId === prevUser.id ? { ...m, user: optimisticUser } : m
        ),
      }))
    );
    setDms((prev) =>
      prev.map((dm) => ({
        ...dm,
        participants: dm.participants.map((p) => (p.id === prevUser.id ? optimisticUser : p)),
      }))
    );
    try {
      const res = await api.updateProfile({ status });
      setUser(res.user);
    } catch (err) {
      console.error(err);
      setUser(prevUser);
    }
  };

  const handleStartDmWithUser = async (targetUserId: string) => {
    const res = await api.createDM({ participantIds: [targetUserId] });
    justOpenedDmRef.current = { id: res.dm.id, at: Date.now() };
    setDms((prev) => (prev.some((d) => d.id === res.dm.id) ? prev : [res.dm, ...prev]));
    setActiveView('home');
    setActiveDmId(res.dm.id);
    setMobileNavOpen(false);
  };

  const handleEmitTyping = () => {
    if (!currentScope || !user) return;
    void api.emitTyping(currentScope.scopeType, currentScope.scopeId, currentScope.realmId, user);
  };

  const handleLogout = async () => {
    await api.logout();
    try {
      sessionStorage.removeItem('realms_nav');
    } catch {
      // Ignore storage error
    }
    setUser(null);
    setNeedsProfileSetup(null);
    setActiveView('home');
    setActiveDmId(null);
    setFriends([]);
    setFriendsLoaded(false);
    setDms([]);
    setRealms([]);
    setMessages([]);
    setModal(null);
  };

  const unreadDmsCount = dms.reduce((acc, d) => acc + d.unreadCount, 0);
  const pendingFriendsCount = friends.filter((f) => f.state === 'pending_incoming').length;

  const activeDm = useMemo(
    () => (activeView === 'home' && activeDmId ? dms.find((d) => d.id === activeDmId) ?? null : null),
    [activeView, activeDmId, dms]
  );

  const activeChannel = useMemo(
    () => activeRealm?.channels.find((c) => c.id === activeChannelId) ?? undefined,
    [activeRealm, activeChannelId]
  );

  if (isWhatsNewRoute) {
    return (
      <RealmsErrorBoundary>
        <MotionConfig reducedMotion="user">
          <WhatsNewPage
            locale={locale}
            fbUser={fbUser}
            isSignedIn={Boolean(user)}
            onToggleLocale={() => setLocale((l) => (l === 'tr' ? 'en' : 'tr'))}
            onNavigateHome={() => navigateTo('/')}
          />
        </MotionConfig>
      </RealmsErrorBoundary>
    );
  }

  if (isDevPortalRoute) {
    return (
      <RealmsErrorBoundary>
        <MotionConfig reducedMotion="user">
          <DeveloperApiPage
            locale={locale}
            onToggleLocale={() => setLocale((l) => (l === 'tr' ? 'en' : 'tr'))}
            onNavigateHome={() => navigateTo('/')}
          />
        </MotionConfig>
      </RealmsErrorBoundary>
    );
  }

  if (!authReady) {
    return (
      <div className="dc-bg-base h-full w-full flex items-center justify-center">
        <TransparentLogo
          src="/assets/aistudio/image_035d7bce.png"
          alt="Realms"
          className="w-12 h-12 object-contain animate-pulse"
        />
      </div>
    );
  }

  return (
    <RealmsErrorBoundary>
      <MotionConfig reducedMotion="user">
        {!user ? (
          <AuthGate
            locale={locale}
            pendingProfileSetup={needsProfileSetup}
            onToggleLocale={() => setLocale((l) => (l === 'tr' ? 'en' : 'tr'))}
            onOpenWhatsNew={() => navigateTo('/whatsnew')}
            onAuthenticated={async (authedUser) => {
              soundEngine.setConfig(authedUser.soundPack);
              setNeedsProfileSetup(null);
              setUser(authedUser);
            }}
          />
        ) : (
          <div className="dc-bg-base h-full w-full flex flex-col overflow-hidden">
            {/* Top Discord Slim Title Bar */}
            <div className="h-8 shrink-0 dc-bg-base border-b border-[#1E1F24] px-3 flex items-center justify-between select-none">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMobileNavOpen((p) => !p)}
                  aria-label={mobileNavOpen ? 'Close navigation' : 'Open navigation'}
                  className="md:hidden w-6 h-6 rounded flex items-center justify-center text-[#B5BAC1] hover:text-white"
                >
                  {mobileNavOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
                </button>
                <span className="hidden md:inline-block w-10" />
              </div>

              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#DBDEE1]">
                {activeRealm ? (
                  <>
                    {activeRealm.iconUrl ? (
                      <img
                        src={activeRealm.iconUrl}
                        alt={activeRealm.name}
                        className="w-4 h-4 rounded object-cover"
                      />
                    ) : (
                      <span
                        className="w-4 h-4 rounded flex items-center justify-center text-[9px] font-bold text-white"
                        style={{ backgroundColor: activeRealm.iconColor }}
                      >
                        {getInitials(activeRealm.name)}
                      </span>
                    )}
                    <span>{activeRealm.name}</span>
                  </>
                ) : (
                  <>
                    <Users className="w-3.5 h-3.5 text-[#949BA4]" />
                    <span>{activeDm ? t(locale, 'directMessages') : t(locale, 'friends')}</span>
                  </>
                )}
              </div>

              <div className="w-10" />
            </div>

            {/* Main 3-Column Discord Shell */}
            <div className="flex-1 flex min-h-0 overflow-hidden relative">
              {/* Left Navigation Container (Rail + Sidebar + Floating UserDock) */}
              <div
                className={`${
                  mobileNavOpen ? 'fixed inset-y-8 left-0 z-40 flex' : 'hidden md:flex'
                } relative h-full shrink-0`}
              >
                <RealmRail
                  locale={locale}
                  realms={realms}
                  activeView={activeView}
                  unreadDmsCount={unreadDmsCount}
                  pendingFriendsCount={pendingFriendsCount}
                  onSelectHome={() => {
                    setActiveView('home');
                    setMobileNavOpen(false);
                  }}
                  onSelectRealm={(realmId) => {
                    setActiveView(realmId);
                    setMobileNavOpen(false);
                  }}
                  onOpenCreateRealm={() => setModal({ type: 'create-realm' })}
                  onOpenDiscover={() => setModal({ type: 'discover-realms' })}
                />

                {activeView === 'home' || !activeRealm ? (
                  <HomeSidebar
                    user={user}
                    locale={locale}
                    dms={dms}
                    activeDmId={activeDmId}
                    pendingFriendsCount={pendingFriendsCount}
                    onSelectFriends={() => {
                      setActiveDmId(null);
                      setMobileNavOpen(false);
                    }}
                    onSelectDm={(dmId) => {
                      setActiveDmId(dmId);
                      setMobileNavOpen(false);
                    }}
                    onOpenCreateDm={() => setModal({ type: 'create-dm' })}
                    onOpenQuickSwitcher={() => setModal({ type: 'quick-switcher' })}
                  />
                ) : (
                  <RealmSidebar
                    key={activeRealm.id}
                    realm={activeRealm}
                    user={user}
                    locale={locale}
                    activeChannelId={activeChannelId}
                    onSelectChannel={(channelId) => {
                      setActiveChannelByRealm((prev) => ({ ...prev, [activeRealm.id]: channelId }));
                      setMobileNavOpen(false);
                    }}
                    onOpenCreateChannel={(opts) =>
                      setModal({
                        type: 'create-channel',
                        realmId: activeRealm.id,
                        defaultCategory: opts?.defaultCategory,
                        newCategoryMode: opts?.newCategoryMode,
                      })
                    }
                    onOpenEditChannel={(channel) =>
                      setModal({ type: 'edit-channel', realmId: activeRealm.id, channel })
                    }
                    onOpenEditCategory={(categoryName) =>
                      setModal({ type: 'edit-category', realmId: activeRealm.id, categoryName })
                    }
                    onOpenServerSettings={() =>
                      setModal({ type: 'server-settings', realmId: activeRealm.id })
                    }
                    onToggleMembersPanel={() => setShowMembersPanel((p) => !p)}
                    onLeaveRealm={async () => {
                      await api.leaveRealm(activeRealm.id);
                      setActiveView('home');
                    }}
                  />
                )}

                {/* Floating Bottom-Left Rounded UserDock matching Discord 2025/2026 UI */}
                <div className="absolute bottom-2 left-2 w-[296px] z-30">
                  <UserDock
                    user={user}
                    locale={locale}
                    onToggleMute={handleToggleMute}
                    onToggleDeafen={handleToggleDeafen}
                    onChangeStatus={handleChangeStatus}
                    onOpenSettings={() => setModal({ type: 'settings' })}
                  />
                </div>
              </div>

              {mobileNavOpen && (
                <div
                  className="md:hidden fixed inset-0 top-8 z-30 bg-black/50"
                  onClick={() => setMobileNavOpen(false)}
                />
              )}

              {/* Main Viewport */}
              <main className="flex-1 flex flex-col min-w-0 min-h-0 h-full overflow-hidden dc-bg-chat">
                {activeView === 'home' ? (
                  activeDm ? (
                    <ChatView
                      currentUser={user}
                      locale={locale}
                      scopeType="dm"
                      scopeId={activeDm.id}
                      dm={activeDm}
                      friends={friends}
                      friendsLoaded={friendsLoaded}
                      members={activeDm.participants}
                      messages={messages}
                      typingUsers={activeScopeTyping}
                      showMembersPanel={showMembersPanel}
                      onToggleMembersPanel={() => setShowMembersPanel((p) => !p)}
                      onEmitTyping={handleEmitTyping}
                      onStartDmWithUser={handleStartDmWithUser}
                      onSendFriendRequestByHandle={async (handle) => {
                        await api.sendFriendRequest(handle);
                      }}
                      onAcceptFriendRequest={async (relationId) => {
                        await api.acceptFriendRequest(relationId);
                      }}
                      onOpenUserSettings={() => setModal({ type: 'settings' })}
                    />
                  ) : (
                    <FriendsView
                      locale={locale}
                      friends={friends}
                      onRefreshFriends={refreshFriends}
                      onStartDmWithUser={handleStartDmWithUser}
                      onOpenCreateGroup={() => setModal({ type: 'create-dm' })}
                      onOpenDiscover={() => setModal({ type: 'discover-realms' })}
                    />
                  )
                ) : activeRealm && activeChannel ? (
                  <ChatView
                    currentUser={user}
                    locale={locale}
                    scopeType="channel"
                    scopeId={activeChannel.id}
                    realm={activeRealm}
                    channel={activeChannel}
                    friends={friends}
                    friendsLoaded={friendsLoaded}
                    members={activeRealm.members.map((m) => m.user)}
                    messages={messages}
                    typingUsers={activeScopeTyping}
                    showMembersPanel={showMembersPanel}
                    onToggleMembersPanel={() => setShowMembersPanel((p) => !p)}
                    onEmitTyping={handleEmitTyping}
                    onStartDmWithUser={handleStartDmWithUser}
                    onSendFriendRequestByHandle={async (handle) => {
                      await api.sendFriendRequest(handle);
                    }}
                    onAcceptFriendRequest={async (relationId) => {
                      await api.acceptFriendRequest(relationId);
                    }}
                    onOpenServerSettings={() =>
                      setModal({ type: 'server-settings', realmId: activeRealm.id })
                    }
                    onOpenUserSettings={() => setModal({ type: 'settings' })}
                  />
                ) : (
                  <div className="flex-1 flex items-center justify-center text-sm text-[#949BA4]">
                    Select or create a channel to start chatting.
                  </div>
                )}
              </main>
            </div>

            {/* Modals */}
            <AnimatePresence>
              {(modal?.type === 'create-realm' || modal?.type === 'join-realm') && (
                <RealmModal
                  mode={modal.type === 'create-realm' ? 'create' : 'join'}
                  userDisplayName={user.displayName}
                  locale={locale}
                  onClose={() => setModal(null)}
                  onDone={async (realm) => {
                    await refreshRealms();
                    setActiveView(realm.id);
                    setModal(null);
                  }}
                />
              )}

              {modal?.type === 'discover-realms' && (
                <DiscoverRealmsModal
                  locale={locale}
                  joinedRealmIds={realms.map((r) => r.id)}
                  onClose={() => setModal(null)}
                  onJoinedOrOpen={async (realm) => {
                    await refreshRealms();
                    setActiveView(realm.id);
                    setModal(null);
                  }}
                />
              )}

              {modal?.type === 'server-settings' && activeRealm && (
                <ServerSettingsModal
                  realm={activeRealm}
                  currentUserId={user.id}
                  locale={locale}
                  onClose={() => setModal(null)}
                  onUpdated={async () => {
                    await refreshRealms();
                  }}
                />
              )}

              {modal?.type === 'create-dm' && (
                <CreateGroupDmModal
                  locale={locale}
                  friends={friends}
                  onClose={() => setModal(null)}
                  onCreated={async (dm) => {
                    justOpenedDmRef.current = { id: dm.id, at: Date.now() };
                    setDms((prev) => (prev.some((d) => d.id === dm.id) ? prev : [dm, ...prev]));
                    setActiveView('home');
                    setActiveDmId(dm.id);
                    setModal(null);
                  }}
                />
              )}

              {modal?.type === 'create-channel' && (
                <CreateChannelModal
                  realmId={modal.realmId}
                  existingCategories={
                    realms
                      .find((r) => r.id === modal.realmId)
                      ?.channels.map((c) => c.category || 'Text Channels') ?? ['Text Channels']
                  }
                  defaultCategory={modal.defaultCategory}
                  initialNewCategory={modal.newCategoryMode}
                  locale={locale}
                  onClose={() => setModal(null)}
                  onCreated={async (realm, channelId) => {
                    await refreshRealms();
                    setActiveChannelByRealm((prev) => ({ ...prev, [realm.id]: channelId }));
                    setModal(null);
                  }}
                />
              )}

              {modal?.type === 'edit-channel' && (() => {
                const targetRealm = realms.find((r) => r.id === modal.realmId);
                if (!targetRealm) return null;
                return (
                  <EditChannelModal
                    realm={targetRealm}
                    channel={modal.channel}
                    locale={locale}
                    onClose={() => setModal(null)}
                    onUpdated={async () => {
                      await refreshRealms();
                    }}
                  />
                );
              })()}

              {modal?.type === 'edit-category' && (() => {
                const targetRealm = realms.find((r) => r.id === modal.realmId);
                if (!targetRealm) return null;
                return (
                  <CategoryModal
                    realm={targetRealm}
                    categoryName={modal.categoryName}
                    locale={locale}
                    onClose={() => setModal(null)}
                    onUpdated={async () => {
                      await refreshRealms();
                    }}
                  />
                );
              })()}

              {modal?.type === 'quick-switcher' && (
                <QuickSwitcherModal
                  locale={locale}
                  currentUser={user}
                  dms={dms}
                  realms={realms}
                  onClose={() => setModal(null)}
                  onSelectDm={(dmId) => {
                    setActiveView('home');
                    setActiveDmId(dmId);
                  }}
                  onSelectChannel={(realmId, channelId) => {
                    setActiveView(realmId);
                    setActiveChannelByRealm((prev) => ({ ...prev, [realmId]: channelId }));
                  }}
                />
              )}

              {modal?.type === 'settings' && (
                <SettingsModal
                  user={user}
                  locale={locale}
                  onToggleLocale={() => setLocale((l) => (l === 'tr' ? 'en' : 'tr'))}
                  onClose={() => setModal(null)}
                  onUserUpdated={(updated) => setUser(updated)}
                  onLogout={handleLogout}
                />
              )}
            </AnimatePresence>
          </div>
        )}
      </MotionConfig>
    </RealmsErrorBoundary>
  );
}
