import { motion } from 'motion/react';
import { Compass, Plus } from 'lucide-react';
import type { LocaleCode, Realm } from '../shared/types';
import { getInitials } from '../shared/validation';
import { t } from '../utils/i18n';
import { soundEngine } from '../utils/soundEngine';
import { TransparentLogo } from './TransparentLogo';

interface RealmRailProps {
  locale: LocaleCode;
  realms: Realm[];
  activeView: 'home' | string;
  unreadDmsCount: number;
  pendingFriendsCount: number;
  onSelectHome: () => void;
  onSelectRealm: (realmId: string) => void;
  onOpenCreateRealm: () => void;
  onOpenDiscover: () => void;
}

export function RealmRail({
  locale,
  realms,
  activeView,
  unreadDmsCount,
  pendingFriendsCount,
  onSelectHome,
  onSelectRealm,
  onOpenCreateRealm,
  onOpenDiscover,
}: RealmRailProps) {
  const homeBadge = unreadDmsCount + pendingFriendsCount;

  return (
    <nav
      aria-label="Servers"
      className="w-[72px] shrink-0 dc-bg-base flex flex-col items-center pt-2.5 pb-[76px] gap-2 overflow-y-auto no-scrollbar select-none"
    >
      {/* Home / Realms DM Button */}
      <div className="relative flex items-center justify-center w-full">
        {activeView === 'home' && (
          <motion.span
            layoutId="dc-rail-pill"
            transition={{ type: 'spring', stiffness: 520, damping: 36 }}
            className="absolute left-0 w-1 h-10 rounded-r-full bg-white"
          />
        )}
        <button
          type="button"
          onClick={() => {
            soundEngine.playUiTick();
            onSelectHome();
          }}
          title={t(locale, 'directMessages')}
          aria-label={t(locale, 'directMessages')}
          className={`group relative w-12 h-12 flex items-center justify-center transition-all duration-200 active:translate-y-[1px] ${
            activeView === 'home'
              ? 'rounded-[16px] bg-[#5865F2]'
              : 'rounded-[24px] bg-[#1D1D22] hover:rounded-[16px] hover:bg-[#5865F2]'
          }`}
        >
          <TransparentLogo
            src="/assets/aistudio/image_035d7bce.png"
            alt="Realms"
            className={`w-7 h-7 object-contain transition-transform duration-150 group-hover:scale-105 ${
              activeView === 'home' ? 'brightness-200' : 'brightness-150 group-hover:brightness-200'
            }`}
          />
          {homeBadge > 0 && (
            <span className="absolute -bottom-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#F23F43] text-white text-[10px] font-bold flex items-center justify-center border-[3px] border-[#121214]">
              {homeBadge > 99 ? '99+' : homeBadge}
            </span>
          )}
        </button>
      </div>

      <div className="w-8 h-[2px] rounded-full bg-[#242429] my-0.5 shrink-0" />

      {/* Server Icons */}
      {realms.map((realm) => {
        const isActive = activeView === realm.id;
        return (
          <div key={realm.id} className="relative flex items-center justify-center w-full">
            {isActive && (
              <motion.span
                layoutId="dc-rail-pill"
                transition={{ type: 'spring', stiffness: 520, damping: 36 }}
                className="absolute left-0 w-1 h-10 rounded-r-full bg-white"
              />
            )}
            <button
              type="button"
              onClick={() => {
                if (!isActive) {
                  soundEngine.playServerDrive();
                }
                onSelectRealm(realm.id);
              }}
              title={realm.name}
              aria-label={realm.name}
              className={`group w-12 h-12 overflow-hidden flex items-center justify-center text-sm font-bold text-white transition-all duration-200 active:translate-y-[1px] ${
                isActive ? 'rounded-[16px]' : 'rounded-[24px] hover:rounded-[16px]'
              }`}
              style={{
                backgroundColor: realm.iconUrl ? '#1D1D22' : isActive ? realm.iconColor : '#1D1D22',
              }}
            >
              {realm.iconUrl ? (
                <img
                  src={realm.iconUrl}
                  alt={realm.name}
                  className="w-full h-full object-cover rounded-[inherit]"
                />
              ) : (
                <span
                  className="w-full h-full flex items-center justify-center rounded-[inherit] transition-colors"
                  style={{
                    backgroundColor: isActive ? realm.iconColor : undefined,
                  }}
                >
                  {getInitials(realm.name)}
                </span>
              )}
            </button>
          </div>
        );
      })}

      {/* Add a Server (+) */}
      <button
        type="button"
        onClick={() => {
          soundEngine.playUiTick();
          onOpenCreateRealm();
        }}
        title={t(locale, 'createRealm')}
        aria-label={t(locale, 'createRealm')}
        className="w-12 h-12 rounded-[24px] hover:rounded-[16px] bg-[#1D1D22] hover:bg-[#23A55A] text-[#23A55A] hover:text-white flex items-center justify-center transition-all duration-200 active:translate-y-[1px] shrink-0"
      >
        <Plus className="w-5 h-5" />
      </button>

      {/* Discover Servers (Compass) */}
      <button
        type="button"
        onClick={() => {
          soundEngine.playUiTick();
          onOpenDiscover();
        }}
        title={t(locale, 'discoverRealms')}
        aria-label={t(locale, 'discoverRealms')}
        className="w-12 h-12 rounded-[24px] hover:rounded-[16px] bg-[#1D1D22] hover:bg-[#23A55A] text-[#23A55A] hover:text-white flex items-center justify-center transition-all duration-200 active:translate-y-[1px] shrink-0"
      >
        <Compass className="w-5 h-5" />
      </button>
    </nav>
  );
}
