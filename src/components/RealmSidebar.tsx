import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  ChevronDown,
  Copy,
  FolderPlus,
  Hash,
  ListChecks,
  LogOut,
  Pencil,
  Plus,
  Settings,
  UserPlus,
  Users,
} from 'lucide-react';
import { hasRealmPermission } from '../shared/permissions';
import type { LocaleCode, Realm, RealmChannel, UserProfile } from '../shared/types';
import { t } from '../utils/i18n';
import { soundEngine } from '../utils/soundEngine';

interface RealmSidebarProps {
  realm: Realm;
  user: UserProfile;
  locale: LocaleCode;
  activeChannelId: string | null;
  onSelectChannel: (channelId: string) => void;
  onOpenCreateChannel: (options?: { defaultCategory?: string; newCategoryMode?: boolean }) => void;
  onOpenEditChannel?: (channel: RealmChannel) => void;
  onOpenEditCategory?: (categoryName: string) => void;
  onOpenServerSettings: () => void;
  onToggleMembersPanel: () => void;
  onLeaveRealm: () => void;
  previewMenuOpen?: boolean;
  previewHighlightItem?: 'settings' | 'createChannel' | 'createCategory' | null;
}

export function RealmSidebar({
  realm,
  user,
  locale,
  activeChannelId,
  onSelectChannel,
  onOpenCreateChannel,
  onOpenEditChannel,
  onOpenEditCategory,
  onOpenServerSettings,
  onToggleMembersPanel,
  onLeaveRealm,
  previewMenuOpen,
  previewHighlightItem = null,
}: RealmSidebarProps) {
  const [menuOpen, setMenuOpen] = useState(Boolean(previewMenuOpen));
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [collapsedCats, setCollapsedCats] = useState<Record<string, boolean>>({});
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (previewMenuOpen !== undefined) {
      setMenuOpen(previewMenuOpen);
    }
  }, [previewMenuOpen]);

  const canManageChannels = hasRealmPermission(realm, user.id, 'manageChannels');
  const canOpenSettings =
    hasRealmPermission(realm, user.id, 'manageServer') ||
    hasRealmPermission(realm, user.id, 'manageRoles') ||
    hasRealmPermission(realm, user.id, 'kickMembers');
  const prevRealmIdRef = useRef<string>(realm.id);
  const prevMemberIdsRef = useRef<string[]>(realm.members.map((m) => m.userId));

  useEffect(() => {
    const currentIds = realm.members.map((m) => m.userId);

    if (prevRealmIdRef.current !== realm.id) {
      prevRealmIdRef.current = realm.id;
      prevMemberIdsRef.current = currentIds;
      return;
    }

    const prevIds = prevMemberIdsRef.current;
    if (prevIds.length > 0 && !user.deafened) {
      const joined = currentIds.some((id) => !prevIds.includes(id) && id !== user.id);
      const left = prevIds.some((id) => !currentIds.includes(id) && id !== user.id);
      if (joined) {
        soundEngine.playVoiceJoin();
      } else if (left) {
        soundEngine.playVoiceLeave();
      }
    }
    prevMemberIdsRef.current = currentIds;
  }, [realm.id, realm.members, user.id, user.deafened]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const categories = useMemo(() => {
    const map = new Map<string, typeof realm.channels>();
    for (const ch of realm.channels) {
      const cat = ch.category || 'Text Channels';
      const arr = map.get(cat) ?? [];
      arr.push(ch);
      map.set(cat, arr);
    }
    return Array.from(map.entries());
  }, [realm.channels]);

  const copyInvite = () => {
    navigator.clipboard?.writeText(realm.inviteCode).catch(() => {});
    setCopiedInvite(true);
    setTimeout(() => setCopiedInvite(false), 1800);
  };

  return (
    <aside className="w-[240px] shrink-0 dc-bg-base border-r border-[#1E1F24] flex flex-col h-full pb-[68px] select-none">
      {/* Server Header (with optional Discord Banner) */}
      <div ref={menuRef} className="relative shrink-0">
        {realm.bannerUrl ? (
          <div className="relative h-[132px] border-b border-[#1E1F24] overflow-hidden group">
            <img
              src={realm.bannerUrl}
              alt={`${realm.name} banner`}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-black/75 via-black/20 to-black/60 pointer-events-none" />
            <div className="absolute top-0 inset-x-0 h-12 px-3.5 flex items-center justify-between">
              <button
                type="button"
                data-demo-target="server-header-btn"
                onClick={() => setMenuOpen((p) => !p)}
                className="flex-1 min-w-0 flex items-center justify-between text-left pr-2 drop-shadow"
              >
                <span className="text-[15px] font-bold text-white truncate">{realm.name}</span>
                <ChevronDown
                  className={`w-4 h-4 text-white/90 shrink-0 transition-transform ${
                    menuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              <button
                type="button"
                onClick={copyInvite}
                title={t(locale, 'invitePeople')}
                aria-label={t(locale, 'invitePeople')}
                className="w-7 h-7 rounded-md flex items-center justify-center text-white/90 hover:text-white hover:bg-black/40 transition shrink-0"
              >
                {copiedInvite ? (
                  <Check className="w-4 h-4 text-[#57F287]" />
                ) : (
                  <UserPlus className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>
        ) : (
          <div className="h-12 px-3.5 border-b border-[#1E1F24] flex items-center justify-between hover:bg-[#1A1A1E] transition">
            <button
              type="button"
              data-demo-target="server-header-btn"
              onClick={() => setMenuOpen((p) => !p)}
              className="flex-1 min-w-0 flex items-center justify-between text-left pr-2"
            >
              <span className="text-[15px] font-semibold text-[#F2F3F5] truncate">{realm.name}</span>
              <ChevronDown
                className={`w-4 h-4 text-[#B5BAC1] shrink-0 transition-transform ${
                  menuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            <button
              type="button"
              onClick={copyInvite}
              title={t(locale, 'invitePeople')}
              aria-label={t(locale, 'invitePeople')}
              className="w-7 h-7 rounded-md flex items-center justify-center text-[#B5BAC1] hover:text-white hover:bg-[#27272C] transition shrink-0"
            >
              {copiedInvite ? (
                <Check className="w-4 h-4 text-[#23A55A]" />
              ) : (
                <UserPlus className="w-4 h-4" />
              )}
            </button>
          </div>
        )}

        <AnimatePresence>
          {menuOpen && (
            <motion.div
              initial={{ opacity: 0, y: -4, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -4, scale: 0.98 }}
              transition={{ duration: 0.14 }}
              className="absolute top-full left-2.5 right-2.5 mt-1.5 rounded-lg bg-[#18181C] border border-[#2B2B32] shadow-2xl p-1.5 z-40 space-y-0.5"
            >
              <button
                type="button"
                onClick={copyInvite}
                className="w-full flex items-center justify-between px-2.5 py-2 rounded-md text-xs font-medium text-[#949CF7] hover:bg-[#5865F2] hover:text-white transition"
              >
                <span>{t(locale, 'invitePeople')}</span>
                {copiedInvite ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>

              {canOpenSettings && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenServerSettings();
                  }}
                  className={`w-full flex items-center justify-between px-2.5 py-2 rounded-md text-xs font-medium transition ${
                    previewHighlightItem === 'settings'
                      ? 'bg-[#5865F2] text-white'
                      : 'text-[#DBDEE1] hover:bg-[#27272D]'
                  }`}
                >
                  <span>{t(locale, 'serverSettings')}</span>
                  <Settings className="w-3.5 h-3.5" />
                </button>
              )}
              {canManageChannels && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenCreateChannel();
                    }}
                    className={`w-full flex items-center justify-between px-2.5 py-2 rounded-md text-xs font-medium transition ${
                      previewHighlightItem === 'createChannel'
                        ? 'bg-[#5865F2] text-white'
                        : 'text-[#DBDEE1] hover:bg-[#27272D]'
                    }`}
                  >
                    <span>{t(locale, 'createChannel')}</span>
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    data-demo-target="menu-create-category"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenCreateChannel({ newCategoryMode: true });
                    }}
                    className={`w-full flex items-center justify-between px-2.5 py-2 rounded-md text-xs font-medium transition ${
                      previewHighlightItem === 'createCategory'
                        ? 'bg-[#5865F2] text-white'
                        : 'text-[#DBDEE1] hover:bg-[#27272D]'
                    }`}
                  >
                    <span>{t(locale, 'createCategory')}</span>
                    <FolderPlus className="w-3.5 h-3.5" />
                  </button>
                </>
              )}

              <div className="my-1 border-t border-[#26262C]" />

              <div className="px-2.5 py-1 flex items-center justify-between text-[10px] font-mono text-[#80848E]">
                <span>{t(locale, 'inviteCode')}</span>
                <span className="text-[#DBDEE1] font-semibold">{realm.inviteCode}</span>
              </div>

              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onLeaveRealm();
                }}
                className="w-full flex items-center justify-between px-2.5 py-2 rounded-md text-xs font-medium text-[#F23F43] hover:bg-[#F23F43]/15 transition"
              >
                <span>{t(locale, 'leaveRealm')}</span>
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Scrollable Server Quick Links + Text Channel Categories (NO VOICE CHANNELS) */}
      <div className="flex-1 overflow-y-auto dc-scroll px-2 py-2.5 space-y-3">
        {/* Quick Server Overview Items matching Discord */}
        <div className="space-y-0.5 pb-2 border-b border-[#1E1F24]">
          <button
            type="button"
            onClick={() => setCollapsedCats({})}
            className="w-full flex items-center justify-between px-2 py-1.5 rounded-md text-[13px] font-medium text-[#949BA4] hover:bg-[#1E1E22] hover:text-[#DBDEE1] transition"
          >
            <span className="flex items-center gap-2">
              <ListChecks className="w-4 h-4" />
              <span>{t(locale, 'browseChannels')}</span>
            </span>
          </button>
          <button
            type="button"
            onClick={onToggleMembersPanel}
            className="w-full flex items-center justify-between px-2 py-1.5 rounded-md text-[13px] font-medium text-[#949BA4] hover:bg-[#1E1E22] hover:text-[#DBDEE1] transition"
          >
            <span className="flex items-center gap-2">
              <Users className="w-4 h-4" />
              <span>{t(locale, 'members')}</span>
            </span>
            <span className="text-[11px] font-mono text-[#80848E]">{realm.members.length}</span>
          </button>
        </div>

        {/* Text Channels & Rooms Categories */}
        {categories.map(([catName, chList]) => {
          const isCollapsed = Boolean(collapsedCats[catName]);
          const displayCat =
            catName === 'Text Channels'
              ? t(locale, 'textChannels')
              : catName === 'Rooms'
              ? t(locale, 'roomsCategory')
              : catName;

          return (
            <div key={catName}>
              <div
                onContextMenu={(e) => {
                  if (!canManageChannels || !onOpenEditCategory) return;
                  e.preventDefault();
                  onOpenEditCategory(catName);
                }}
                className="group flex items-center justify-between px-1 mb-1"
              >
                <button
                  type="button"
                  onClick={() =>
                    setCollapsedCats((prev) => ({ ...prev, [catName]: !prev[catName] }))
                  }
                  className="flex-1 min-w-0 flex items-center gap-1 text-[11px] font-semibold text-[#949BA4] hover:text-[#DBDEE1] transition text-left"
                >
                  <ChevronDown
                    className={`w-3 h-3 shrink-0 transition-transform ${isCollapsed ? '-rotate-90' : ''}`}
                  />
                  <span className="truncate">{displayCat}</span>
                </button>
                {canManageChannels && (
                  <div className="flex items-center gap-0.5 shrink-0">
                    {onOpenEditCategory && (
                      <button
                        type="button"
                        onClick={() => onOpenEditCategory(catName)}
                        title={t(locale, 'editCategory')}
                        aria-label={t(locale, 'editCategory')}
                        className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 text-[#949BA4] hover:text-white p-0.5 rounded transition"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onOpenCreateChannel({ defaultCategory: catName })}
                      title={t(locale, 'createChannel')}
                      aria-label={t(locale, 'createChannel')}
                      className="text-[#949BA4] hover:text-white p-0.5 rounded transition"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {!isCollapsed && (
                <div className="space-y-0.5">
                  {chList.map((ch) => {
                    const isActive = activeChannelId === ch.id;
                    return (
                      <div
                        key={ch.id}
                        onContextMenu={(e) => {
                          if (!canManageChannels || !onOpenEditChannel) return;
                          e.preventDefault();
                          onOpenEditChannel(ch);
                        }}
                        className={`group flex items-center rounded-md transition ${
                          isActive
                            ? 'bg-[#27272C] text-white font-medium'
                            : 'text-[#949BA4] hover:bg-[#1E1E22] hover:text-[#DBDEE1]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playUiTick();
                            onSelectChannel(ch.id);
                          }}
                          className="flex-1 min-w-0 flex items-center gap-2 px-2 py-1.5 text-[14px] text-left"
                        >
                          <Hash className="w-4 h-4 shrink-0 text-[#80848E]" />
                          <span className="truncate">{ch.name}</span>
                        </button>
                        {canManageChannels && onOpenEditChannel && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenEditChannel(ch);
                            }}
                            title={t(locale, 'editChannel')}
                            aria-label={t(locale, 'editChannel')}
                            className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 mr-1.5 p-1 rounded text-[#949BA4] hover:text-white transition shrink-0"
                          >
                            <Settings className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </aside>
  );
}
