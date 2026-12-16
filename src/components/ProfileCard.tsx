import { Check, Clock, Edit3, MessageCircle, ShieldBan, UserPlus, X } from 'lucide-react';
import type { FriendState, LocaleCode, UserProfile } from '../shared/types';
import { t } from '../utils/i18n';
import { hexToRgbTuple } from '../utils/upload';
import { Avatar } from './Avatar';

interface ProfileCardProps {
  user: UserProfile;
  locale: LocaleCode;
  isSelf?: boolean;
  friendState?: FriendState | 'none';
  actionFeedback?: { kind: 'ok' | 'err'; text: string } | null;
  actionBusy?: boolean;
  pulseKey?: number;
  onMessage?: () => void;
  onAddFriend?: () => void;
  onAcceptFriend?: () => void;
  onEditProfile?: () => void;
  onClose?: () => void;
}

export function ProfileCard({
  user,
  locale,
  isSelf = false,
  friendState,
  actionFeedback,
  actionBusy = false,
  pulseKey,
  onMessage,
  onAddFriend,
  onAcceptFriend,
  onEditProfile,
  onClose,
}: ProfileCardProps) {
  const accentHex = user.bannerColor || user.avatarColor || '#5865F2';
  const [r, g, b] = hexToRgbTuple(accentHex);

  const memberSince = new Date(user.createdAt).toLocaleDateString(
    locale === 'tr' ? 'tr-TR' : 'en-US',
    { month: 'short', day: '2-digit', year: 'numeric' }
  );

  const canMessage = friendState === undefined || friendState === 'accepted';

  return (
    <div
      className="relative w-full max-w-[340px] rounded-2xl overflow-hidden shadow-2xl border text-[#F2F3F5]"
      style={{
        borderColor: `rgba(${r}, ${g}, ${b}, 0.42)`,
        backgroundColor: '#121216',
      }}
    >
      {/* Top Banner */}
      <div
        className="relative h-[108px] w-full overflow-hidden"
        style={{ backgroundColor: accentHex }}
      >
        {user.bannerUrl ? (
          <img
            src={user.bannerUrl}
            alt={`${user.displayName} banner`}
            className="w-full h-full object-cover"
          />
        ) : (
          <div
            className="w-full h-full"
            style={{
              background: `linear-gradient(135deg, rgba(${r},${g},${b},1) 0%, rgba(${Math.max(0, r - 36)},${Math.max(0, g - 36)},${Math.max(0, b - 24)},1) 100%)`,
            }}
          />
        )}

        {/* Subtle bottom seam blend */}
        <div
          className="absolute inset-x-0 bottom-0 h-10 pointer-events-none"
          style={{
            background: `linear-gradient(to bottom, transparent 0%, rgba(${r}, ${g}, ${b}, 0.45) 100%)`,
          }}
        />

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full bg-black/50 hover:bg-black/75 text-white flex items-center justify-center transition"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Color-Adaptive Frosted Blur Body below Banner */}
      <div className="relative">
        {user.bannerUrl && (
          <img
            src={user.bannerUrl}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover scale-125 blur-2xl opacity-35 pointer-events-none select-none"
          />
        )}
        <div
          className="relative px-4 pb-4 pt-12 backdrop-blur-xl"
          style={{
            background: `linear-gradient(180deg, rgba(${r}, ${g}, ${b}, 0.36) 0%, rgba(${Math.round(r * 0.25)}, ${Math.round(g * 0.25)}, ${Math.round(b * 0.25)}, 0.88) 44%, rgba(16, 16, 20, 0.96) 100%)`,
          }}
        >
          {/* Overlapping Avatar */}
          <div className="absolute -top-11 left-4 rounded-full ring-[5px] ring-[#15151A] bg-[#15151A]">
            <Avatar user={user} size="xl" borderColor="#15151A" pulseKey={pulseKey} />
          </div>

          {/* Action Buttons top-right */}
          <div className="absolute top-3 right-4 flex items-center gap-1.5">
            {isSelf && onEditProfile && (
              <button
                type="button"
                onClick={onEditProfile}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/12 hover:bg-white/20 text-white text-xs font-semibold backdrop-blur-md transition"
              >
                <Edit3 className="w-3.5 h-3.5" />
                {t(locale, 'editProfile')}
              </button>
            )}
            {!isSelf && canMessage && onMessage && (
              <button
                type="button"
                disabled={actionBusy}
                onClick={onMessage}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#5865F2] hover:bg-[#4752C4] disabled:opacity-60 text-white text-xs font-semibold shadow-sm transition"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                {locale === 'tr' ? 'Mesaj' : 'Message'}
              </button>
            )}
            {!isSelf && friendState === 'pending_incoming' && onAcceptFriend && (
              <button
                type="button"
                disabled={actionBusy}
                onClick={onAcceptFriend}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#23A55A] hover:bg-[#1E8E4C] disabled:opacity-60 text-white text-xs font-semibold shadow-sm transition"
              >
                <Check className="w-3.5 h-3.5" />
                {t(locale, 'acceptRequest')}
              </button>
            )}
            {!isSelf && friendState === 'pending_outgoing' && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 text-white/75 text-xs font-semibold backdrop-blur-md">
                <Clock className="w-3.5 h-3.5" />
                {t(locale, 'requestSent')}
              </span>
            )}
            {!isSelf && friendState === 'blocked' && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F23F43]/20 text-[#FA8A8C] text-xs font-semibold">
                <ShieldBan className="w-3.5 h-3.5" />
                {t(locale, 'blocked')}
              </span>
            )}
            {!isSelf && (friendState === 'none' || friendState === undefined) && onAddFriend && (
              <button
                type="button"
                disabled={actionBusy}
                onClick={onAddFriend}
                title={t(locale, 'sendRequest')}
                aria-label={t(locale, 'sendRequest')}
                className={
                  friendState === 'none'
                    ? 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#5865F2] hover:bg-[#4752C4] disabled:opacity-60 text-white text-xs font-semibold shadow-sm transition'
                    : 'w-8 h-8 rounded-lg bg-white/12 hover:bg-white/20 disabled:opacity-60 text-white flex items-center justify-center backdrop-blur-md transition'
                }
              >
                <UserPlus className="w-3.5 h-3.5" />
                {friendState === 'none' && <span>{t(locale, 'addFriend')}</span>}
              </button>
            )}
          </div>

          <h4 className="text-[19px] font-extrabold text-white leading-tight truncate">
            {user.displayName}
          </h4>
          <p className="text-xs font-mono text-white/70 mt-0.5">@{user.username}</p>

          {actionFeedback && (
            <div
              className={`mt-2.5 rounded-lg px-2.5 py-1.5 text-[11px] font-medium border ${
                actionFeedback.kind === 'ok'
                  ? 'bg-[#23A55A]/20 border-[#23A55A]/40 text-[#6CF29B]'
                  : 'bg-[#F23F43]/20 border-[#F23F43]/40 text-[#FA8A8C]'
              }`}
            >
              {actionFeedback.text}
            </div>
          )}

          {!isSelf && friendState !== undefined && friendState !== 'accepted' && friendState !== 'blocked' && (
            <p className="mt-2 text-[11px] text-white/65 leading-snug">
              {t(locale, 'dmRequiresFriendAction')}
            </p>
          )}

          <div className="mt-3 rounded-xl bg-black/35 border border-white/10 backdrop-blur-md p-3 space-y-2.5">
            {user.bio && (
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-white/60 mb-1">
                  {t(locale, 'aboutMe')}
                </p>
                <p className="text-xs text-white/90 leading-relaxed whitespace-pre-wrap break-words">
                  {user.bio}
                </p>
              </div>
            )}

            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-white/60 mb-0.5">
                {t(locale, 'memberSince')}
              </p>
              <p className="text-xs text-white/85 font-medium">{memberSince}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
