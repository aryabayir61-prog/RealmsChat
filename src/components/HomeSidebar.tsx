import { Plus, Users } from 'lucide-react';
import type { DMThread, LocaleCode, UserProfile } from '../shared/types';
import { t } from '../utils/i18n';
import { soundEngine } from '../utils/soundEngine';
import { Avatar } from './Avatar';

interface HomeSidebarProps {
  user: UserProfile;
  locale: LocaleCode;
  dms: DMThread[];
  activeDmId: string | null;
  pendingFriendsCount: number;
  onSelectFriends: () => void;
  onSelectDm: (dmId: string) => void;
  onOpenCreateDm: () => void;
  onOpenQuickSwitcher: () => void;
}

export function HomeSidebar({
  user,
  locale,
  dms,
  activeDmId,
  pendingFriendsCount,
  onSelectFriends,
  onSelectDm,
  onOpenCreateDm,
  onOpenQuickSwitcher,
}: HomeSidebarProps) {
  const getDmDisplay = (dm: DMThread) => {
    const others = dm.participants.filter((p) => p.id !== user.id);
    if (dm.isGroup) {
      const title =
        dm.name ||
        others.map((o) => o.displayName).join(', ') ||
        t(locale, 'groupChat');
      return {
        title,
        subtitle: `${dm.participants.length} ${t(locale, 'members').toLowerCase()}`,
        primaryUser: others[0] ?? user,
      };
    }
    const peer = others[0] ?? user;
    return {
      title: peer.displayName,
      subtitle: dm.lastMessagePreview || `@${peer.username}`,
      primaryUser: peer,
    };
  };

  return (
    <aside className="w-[240px] shrink-0 dc-bg-base border-r border-[#1E1F24] flex flex-col h-full pb-[68px] select-none">
      {/* Top Find Conversation Bar */}
      <div className="h-12 px-2.5 border-b border-[#1E1F24] flex items-center shrink-0">
        <button
          type="button"
          onClick={() => {
            soundEngine.playUiTick();
            onOpenQuickSwitcher();
          }}
          className="w-full h-7 rounded-[4px] bg-[#1E1F22] hover:bg-[#25262B] text-[#949BA4] hover:text-[#DBDEE1] text-xs font-medium px-2.5 flex items-center justify-between transition text-left"
        >
          <span className="truncate">{t(locale, 'findOrStart')}</span>
        </button>
      </div>

      {/* Navigation + Direct Messages List */}
      <div className="flex-1 overflow-y-auto dc-scroll px-2 py-2.5 space-y-1">
        <button
          type="button"
          onClick={() => {
            soundEngine.playUiTick();
            onSelectFriends();
          }}
          className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-[14px] font-medium transition ${
            activeDmId === null
              ? 'bg-[#27272C] text-white'
              : 'text-[#949BA4] hover:bg-[#1E1E22] hover:text-[#DBDEE1]'
          }`}
        >
          <span className="flex items-center gap-3">
            <Users className="w-5 h-5" />
            <span>{t(locale, 'friends')}</span>
          </span>
          {pendingFriendsCount > 0 && (
            <span className="min-w-[18px] h-[18px] px-1.5 rounded-full bg-[#F23F43] text-white text-[11px] font-bold flex items-center justify-center">
              {pendingFriendsCount}
            </span>
          )}
        </button>

        {/* Direct Messages Section */}
        <div className="pt-4 pb-1 px-2 flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-[#949BA4]">
            {t(locale, 'directMessages')}
          </span>
          <button
            type="button"
            onClick={() => {
              soundEngine.playUiTick();
              onOpenCreateDm();
            }}
            title={t(locale, 'createDmOrGroup')}
            aria-label={t(locale, 'createDmOrGroup')}
            className="text-[#949BA4] hover:text-white p-0.5 rounded transition"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        {dms.length === 0 ? (
          <div className="px-2 py-3 space-y-2.5">
            {/* Subtle placeholder bars matching Discord empty DM list */}
            {[82, 68, 75, 58].map((w, idx) => (
              <div key={idx} className="flex items-center gap-2.5 opacity-25">
                <span className="w-8 h-8 rounded-full bg-[#2B2D31] shrink-0" />
                <div className="h-3 rounded-full bg-[#2B2D31]" style={{ width: `${w}%` }} />
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-0.5">
            {dms.map((dm) => {
              const info = getDmDisplay(dm);
              const isSelected = activeDmId === dm.id;
              return (
                <button
                  key={dm.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playUiTick();
                    onSelectDm(dm.id);
                  }}
                  className={`w-full flex items-center gap-2.5 px-2 py-1.5 rounded-lg transition text-left ${
                    isSelected
                      ? 'bg-[#27272C] text-white'
                      : 'text-[#949BA4] hover:bg-[#1E1E22] hover:text-[#DBDEE1]'
                  }`}
                >
                  {dm.isGroup ? (
                    <div className="w-8 h-8 rounded-full bg-[#5865F2] flex items-center justify-center text-white text-xs font-bold shrink-0">
                      <Users className="w-4 h-4" />
                    </div>
                  ) : (
                    <Avatar user={info.primaryUser} size="sm" borderColor="#121214" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-[13px] truncate ${
                        dm.unreadCount > 0 ? 'font-bold text-white' : 'font-medium'
                      }`}
                    >
                      {info.title}
                    </p>
                    <p className="text-[11px] text-[#80848E] truncate">{info.subtitle}</p>
                  </div>
                  {dm.unreadCount > 0 && (
                    <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#F23F43] text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                      {dm.unreadCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </aside>
  );
}
