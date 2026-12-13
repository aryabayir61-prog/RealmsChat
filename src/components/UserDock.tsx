import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Copy, HeadphoneOff, Headphones, Mic, MicOff, Settings } from 'lucide-react';
import type { LocaleCode, UserProfile, UserStatus } from '../shared/types';
import { t } from '../utils/i18n';
import { soundEngine } from '../utils/soundEngine';
import { Avatar, StatusDot } from './Avatar';

import { ProfileCard } from './ProfileCard';

interface UserDockProps {
  user: UserProfile;
  locale: LocaleCode;
  onToggleMute: () => void;
  onToggleDeafen: () => void;
  onChangeStatus: (status: UserStatus) => void;
  onOpenSettings: () => void;
}

export function UserDock({
  user,
  locale,
  onToggleMute,
  onToggleDeafen,
  onChangeStatus,
  onOpenSettings,
}: UserDockProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [copiedHandle, setCopiedHandle] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const statusLabels: { id: UserStatus; label: string }[] = [
    { id: 'online', label: t(locale, 'statusOnline') },
    { id: 'idle', label: t(locale, 'statusIdle') },
    { id: 'dnd', label: t(locale, 'statusDnd') },
    { id: 'offline', label: t(locale, 'statusOffline') },
  ];

  const currentStatusText =
    statusLabels.find((s) => s.id === user.status)?.label ?? t(locale, 'statusOnline');

  return (
    <div ref={menuRef} className="relative w-full">
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.97 }}
            transition={{ duration: 0.14 }}
            className="absolute bottom-full left-0 mb-2 w-[296px] z-50 space-y-2"
          >
            <ProfileCard
              user={user}
              locale={locale}
              isSelf
              onEditProfile={() => {
                setMenuOpen(false);
                onOpenSettings();
              }}
            />
            <div className="rounded-xl bg-[#18181C] border border-[#2B2B32] shadow-2xl p-2 space-y-1">
              <div className="px-2 py-1 flex items-center justify-between gap-2 border-b border-[#26262C]">
                <span className="text-[11px] font-mono text-[#949BA4] truncate">
                  @{user.username}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(user.username).catch(() => {});
                    setCopiedHandle(true);
                    setTimeout(() => setCopiedHandle(false), 1500);
                  }}
                  className="px-2 py-1 rounded bg-[#27272E] hover:bg-[#32323A] text-[10px] font-semibold text-[#DBDEE1] flex items-center gap-1 transition shrink-0"
                >
                  {copiedHandle ? (
                    <Check className="w-3 h-3 text-[#23A55A]" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  {copiedHandle ? t(locale, 'copied') : 'Copy'}
                </button>
              </div>
              <div className="space-y-0.5">
                {statusLabels.map((item) => (
                  <motion.button
                    key={item.id}
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    onClick={() => {
                      if (item.id === 'online') soundEngine.playStatusOnline();
                      else if (item.id === 'idle') soundEngine.playStatusIdle();
                      else if (item.id === 'dnd') soundEngine.playStatusDnd();
                      else if (item.id === 'offline') soundEngine.playStatusOffline();

                      onChangeStatus(item.id);
                      setMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs transition ${
                      user.status === item.id
                        ? 'bg-[#5865F2]/20 text-white font-semibold'
                        : 'text-[#B5BAC1] hover:bg-[#27272E] hover:text-white'
                    }`}
                  >
                    <motion.div
                      whileHover={{ scale: 1.2 }}
                      whileTap={{ scale: 0.9 }}
                      transition={{ type: 'spring', stiffness: 400, damping: 15 }}
                    >
                      <StatusDot status={item.id} className="w-2.5 h-2.5" />
                    </motion.div>
                    <span>{item.label}</span>
                  </motion.button>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Discord Floating Rounded User Panel */}
      <div className="dc-bg-dock h-[56px] rounded-xl px-2 flex items-center justify-between gap-1 shadow-xl">
        <button
          type="button"
          onClick={() => setMenuOpen((p) => !p)}
          className="flex items-center gap-2 min-w-0 flex-1 rounded-lg px-1.5 py-1 hover:bg-[#25252B] transition text-left"
        >
          <Avatar user={user} size="sm" borderColor="#1A1A1E" />
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-semibold text-[#F2F3F5] truncate leading-tight">
              {user.displayName}
            </p>
            <p className="text-[11px] text-[#949BA4] truncate leading-tight">
              {currentStatusText}
            </p>
          </div>
        </button>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={user.muted ? 'Unmute' : 'Mute'}
            title={user.muted ? 'Unmute' : 'Mute'}
            className={`w-8 h-8 rounded-lg flex items-center justify-center transition ${
              user.muted
                ? 'bg-[#F23F43]/15 text-[#F23F43] hover:bg-[#F23F43]/25'
                : 'text-[#B5BAC1] hover:bg-[#27272D] hover:text-[#F2F3F5]'
            }`}
          >
            {user.muted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onToggleDeafen}
            aria-label={user.deafened ? 'Undeafen' : 'Deafen'}
            title={user.deafened ? 'Undeafen' : 'Deafen'}
            className={`w-8 h-8 rounded-lg flex items-center justify-center transition ${
              user.deafened
                ? 'bg-[#F23F43]/15 text-[#F23F43] hover:bg-[#F23F43]/25'
                : 'text-[#B5BAC1] hover:bg-[#27272D] hover:text-[#F2F3F5]'
            }`}
          >
            {user.deafened ? (
              <HeadphoneOff className="w-4 h-4" />
            ) : (
              <Headphones className="w-4 h-4" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label={t(locale, 'settings')}
            title={t(locale, 'settings')}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#B5BAC1] hover:bg-[#27272D] hover:text-[#F2F3F5] transition"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
