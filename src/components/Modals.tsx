import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Camera,
  Check,
  ChevronRight,
  Compass,
  Copy,
  Gamepad2,
  Globe,
  GraduationCap,
  Hash,
  Heart,
  ImagePlus,
  Loader2,
  LogOut,
  Plus,
  Search,
  Sparkles,
  Trash2,
  UserMinus,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import type {
  DMThread,
  LocaleCode,
  Realm,
  RealmChannel,
  RealmPermission,
  SoundPack,
  UserProfile,
} from '../shared/types';
import {
  ALL_REALM_PERMISSIONS,
  getMemberTopRole,
  hasRealmPermission,
  ROLE_COLOR_PALETTE,
} from '../shared/permissions';
import { AVATAR_PALETTE, getInitials, sanitizeChannelSlug } from '../shared/validation';
import { api } from '../utils/api';
import { formatAppError } from '../utils/errors';
import { t } from '../utils/i18n';
import { soundEngine } from '../utils/soundEngine';
import { uploadImageFile } from '../utils/upload';
import { Avatar } from './Avatar';
import { ProfileCard } from './ProfileCard';

/* -------------------------------------------------------------------------- */
/* 1. Discord Light-Mode 5-Step Server Creation & Join Wizard                 */
/* -------------------------------------------------------------------------- */

interface RealmModalProps {
  mode: 'create' | 'join';
  userDisplayName: string;
  locale: LocaleCode;
  onClose: () => void;
  onDone: (realm: Realm) => Promise<void> | void;
}

type WizardStep = 'overview' | 'purpose' | 'customize' | 'topic' | 'ready' | 'join';

export function RealmModal({ mode, userDisplayName, locale, onClose, onDone }: RealmModalProps) {
  const [step, setStep] = useState<WizardStep>(mode === 'join' ? 'join' : 'overview');
  const [template, setTemplate] = useState<'custom' | 'gaming' | 'friends' | 'study'>('custom');
  const [serverName, setServerName] = useState(() =>
    locale === 'tr' ? `${userDisplayName} sunucusu` : `${userDisplayName}'s server`
  );
  const [iconColor, setIconColor] = useState<string>(AVATAR_PALETTE[0]);
  const [iconUrl, setIconUrl] = useState<string | null>(null);
  const [bannerUrl, setBannerUrl] = useState<string | null>(null);
  const [uploadingMedia, setUploadingMedia] = useState<'icon' | 'banner' | null>(null);
  const [topicChannel, setTopicChannel] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [createdRealm, setCreatedRealm] = useState<Realm | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const iconFileRef = useRef<HTMLInputElement>(null);
  const bannerFileRef = useRef<HTMLInputElement>(null);

  const handleUploadAsset = async (kind: 'icon' | 'banner', file: File) => {
    setError(null);
    setUploadingMedia(kind);
    try {
      const { url, dominantColor } = await uploadImageFile(file, kind);
      if (kind === 'icon') {
        setIconUrl(url);
        setIconColor(dominantColor);
      } else {
        setBannerUrl(url);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploadingMedia(null);
    }
  };

  const handleFinalizeCreate = async (overrideTopic?: string) => {
    setError(null);
    setLoading(true);
    try {
      const res = await api.createRealm({
        name: serverName.trim(),
        iconColor,
        iconUrl,
        bannerUrl,
        template,
        topicChannel: overrideTopic !== undefined ? overrideTopic : topicChannel.trim(),
      });
      soundEngine.playFriendRequest();
      setCreatedRealm(res.realm);
      setStep('ready');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create server.');
    } finally {
      setLoading(false);
    }
  };

  const handleJoinSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await api.joinRealm(inviteCode);
      soundEngine.playMessageSend();
      await onDone(res.realm);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid invite code.');
    } finally {
      setLoading(false);
    }
  };

  const tr = (trText: string, enText: string) => (locale === 'tr' ? trText : enText);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 10 }}
        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[460px] rounded-2xl bg-white text-[#060607] shadow-2xl overflow-hidden relative"
      >
        {step !== 'ready' && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute top-3.5 right-3.5 z-20 w-8 h-8 rounded-full text-[#4E5058] hover:bg-black/5 flex items-center justify-center transition"
          >
            <X className="w-4 h-4" />
          </button>
        )}

        {step === 'ready' && createdRealm ? (
          <div className="relative overflow-hidden">
            <div
              className="h-28 w-full relative flex items-center justify-center"
              style={{ backgroundColor: createdRealm.iconColor }}
            >
              {createdRealm.bannerUrl && (
                <img
                  src={createdRealm.bannerUrl}
                  alt={createdRealm.name}
                  className="w-full h-full object-cover"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-b from-black/20 to-black/60" />
            </div>
            <div className="px-6 pb-7 -mt-9 relative z-10 text-center">
              <div
                className="w-18 h-18 rounded-2xl mx-auto mb-3 overflow-hidden flex items-center justify-center text-xl font-extrabold text-white shadow-xl border-4 border-white"
                style={{ backgroundColor: createdRealm.iconUrl ? '#1E1F22' : createdRealm.iconColor }}
              >
                {createdRealm.iconUrl ? (
                  <img
                    src={createdRealm.iconUrl}
                    alt={createdRealm.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  getInitials(createdRealm.name)
                )}
              </div>
              <h2 className="text-xl font-extrabold text-[#060607]">
                {tr('Sunucun hazır!', 'Your server is ready!')}
              </h2>
              <p className="text-xs text-[#4E5058] mt-1">
                {tr('Hoş geldin! Burası senin alanın.', 'Welcome! You belong here.')}
              </p>
              <button
                type="button"
                onClick={() => onDone(createdRealm)}
                className="mt-5 w-full py-2.5 rounded-lg bg-[#5865F2] hover:bg-[#4752C4] text-white font-bold text-sm shadow-sm transition active:scale-95"
              >
                {tr('Beni sunucuma götür!', 'Take me to my server!')}
              </button>
            </div>
          </div>
        ) : (
          <div className="p-6 sm:p-7 flex flex-col justify-between min-h-[400px]">
              {step === 'overview' && (
                <>
                  <div>
                    <h2 className="text-xl font-extrabold text-[#060607] text-center pr-6">
                      {tr('İlk Realms Sunucunu Oluştur', 'Create Your First Realms Server')}
                    </h2>
                    <p className="text-xs text-[#4E5058] text-center mt-1.5 leading-relaxed">
                      {tr(
                        'Sunucun, arkadaşlarınla buluştuğun yerdir. Kendi alanını kur ve hemen konuşmaya başla.',
                        'Your server is where you and your friends hang out. Make yours and start talking.'
                      )}
                    </p>

                    <div className="mt-5 space-y-2">
                      <button
                        type="button"
                        onClick={() => {
                          setTemplate('custom');
                          setStep('purpose');
                        }}
                        className="w-full rounded-lg border border-[#E3E5E8] hover:bg-[#F2F3F5] px-3.5 py-2.5 flex items-center justify-between transition"
                      >
                        <span className="flex items-center gap-3 text-sm font-bold text-[#060607]">
                          <span className="w-9 h-9 rounded-lg bg-[#5865F2]/15 text-[#5865F2] flex items-center justify-center">
                            <Sparkles className="w-5 h-5" />
                          </span>
                          {tr('Kendim Oluşturayım', 'Create My Own')}
                        </span>
                        <ChevronRight className="w-4 h-4 text-[#4E5058]" />
                      </button>

                      <p className="pt-3 pb-1 text-[11px] font-bold uppercase tracking-wide text-[#4E5058]">
                        {tr('BİR ŞABLONLA BAŞLA', 'START FROM A TEMPLATE')}
                      </p>

                      {[
                        {
                          id: 'gaming' as const,
                          label: tr('Oyun Topluluğu', 'Gaming'),
                          icon: Gamepad2,
                          color: '#5865F2',
                        },
                        {
                          id: 'friends' as const,
                          label: tr('Arkadaşlar', 'Friends'),
                          icon: Heart,
                          color: '#EB459E',
                        },
                        {
                          id: 'study' as const,
                          label: tr('Çalışma Grubu', 'Study Group'),
                          icon: GraduationCap,
                          color: '#F0B232',
                        },
                      ].map((tpl) => {
                        const Icon = tpl.icon;
                        return (
                          <button
                            key={tpl.id}
                            type="button"
                            onClick={() => {
                              setTemplate(tpl.id);
                              setStep('purpose');
                            }}
                            className="w-full rounded-lg border border-[#E3E5E8] hover:bg-[#F2F3F5] px-3.5 py-2 flex items-center justify-between transition"
                          >
                            <span className="flex items-center gap-3 text-sm font-bold text-[#060607]">
                              <span
                                className="w-8 h-8 rounded-lg flex items-center justify-center text-white"
                                style={{ backgroundColor: tpl.color }}
                              >
                                <Icon className="w-4 h-4" />
                              </span>
                              {tpl.label}
                            </span>
                            <ChevronRight className="w-4 h-4 text-[#4E5058]" />
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="pt-4 text-center">
                    <button
                      type="button"
                      onClick={() => {
                        setError(null);
                        setStep('join');
                      }}
                      className="text-xs font-semibold text-[#0068E0] hover:underline"
                    >
                      {tr(
                        'Zaten bir davetin var mı? Bir sunucuya katıl',
                        'Have an invite already? Join a server'
                      )}
                    </button>
                  </div>
                </>
              )}

              {step === 'purpose' && (
                <>
                  <div>
                    <h2 className="text-xl font-extrabold text-[#060607] text-center pr-6">
                      {tr('Sunucun Hakkında Bize Bilgi Ver', 'Tell Us More About Your Server')}
                    </h2>
                    <p className="text-xs text-[#4E5058] text-center mt-1.5 leading-relaxed">
                      {tr(
                        'Kurulumuna yardımcı olabilmemiz için yeni sunucun sadece birkaç arkadaş için mi yoksa daha büyük bir topluluk için mi?',
                        'In order to help you with your setup, is your new server for just a few friends or a larger community?'
                      )}
                    </p>

                    <div className="mt-6 space-y-2.5">
                      <button
                        type="button"
                        onClick={() => setStep('customize')}
                        className="w-full rounded-lg border border-[#E3E5E8] hover:bg-[#F2F3F5] px-3.5 py-3 flex items-center justify-between transition"
                      >
                        <span className="flex items-center gap-3 text-sm font-bold text-[#060607]">
                          <span className="w-9 h-9 rounded-lg bg-[#23A55A]/15 text-[#23A55A] flex items-center justify-center">
                            <Globe className="w-5 h-5" />
                          </span>
                          {tr('Bir kulüp veya topluluk için', 'For a club or community')}
                        </span>
                        <ChevronRight className="w-4 h-4 text-[#4E5058]" />
                      </button>

                      <button
                        type="button"
                        onClick={() => setStep('customize')}
                        className="w-full rounded-lg border border-[#E3E5E8] hover:bg-[#F2F3F5] px-3.5 py-3 flex items-center justify-between transition"
                      >
                        <span className="flex items-center gap-3 text-sm font-bold text-[#060607]">
                          <span className="w-9 h-9 rounded-lg bg-[#EB459E]/15 text-[#EB459E] flex items-center justify-center">
                            <Users className="w-5 h-5" />
                          </span>
                          {tr('Benim ve arkadaşlarım için', 'For me and my friends')}
                        </span>
                        <ChevronRight className="w-4 h-4 text-[#4E5058]" />
                      </button>
                    </div>

                    <p className="mt-5 text-center text-xs text-[#4E5058]">
                      {tr('Emin değil misin? Şimdilik ', 'Not sure? You can ')}
                      <button
                        type="button"
                        onClick={() => setStep('customize')}
                        className="text-[#0068E0] hover:underline font-semibold"
                      >
                        {tr('bu soruyu atla', 'skip this question')}
                      </button>
                      .
                    </p>
                  </div>

                  <div className="pt-4">
                    <button
                      type="button"
                      onClick={() => setStep('overview')}
                      className="text-xs font-semibold text-[#4E5058] hover:text-[#060607]"
                    >
                      {tr('Geri', 'Back')}
                    </button>
                  </div>
                </>
              )}

              {step === 'customize' && (
                <>
                  <div>
                    <h2 className="text-xl font-extrabold text-[#060607] text-center pr-6">
                      {tr('Sunucunu Özelleştir', 'Customize Your Server')}
                    </h2>
                    <p className="text-xs text-[#4E5058] text-center mt-1 leading-relaxed">
                      {tr(
                        'Sunucuna cihazından simge ve banner yükle, adını belirle.',
                        'Upload a server icon and banner from your device and name your space.'
                      )}
                    </p>

                    <input
                      ref={iconFileRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        if (f) void handleUploadAsset('icon', f);
                      }}
                    />
                    <input
                      ref={bannerFileRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        if (f) void handleUploadAsset('banner', f);
                      }}
                    />

                    {/* Server Banner Preview + Upload */}
                    <div className="mt-4 relative rounded-xl overflow-hidden border border-[#D4D7DD] bg-[#F2F3F5] h-24 flex items-center justify-center">
                      {bannerUrl ? (
                        <img
                          src={bannerUrl}
                          alt="Server banner preview"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="text-xs font-medium text-[#4E5058]">
                          {t(locale, 'serverBanner')}
                        </span>
                      )}
                      <div className="absolute bottom-2 right-2 flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => bannerFileRef.current?.click()}
                          disabled={uploadingMedia === 'banner'}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-black/75 hover:bg-black text-white text-[11px] font-semibold transition"
                        >
                          {uploadingMedia === 'banner' ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <ImagePlus className="w-3 h-3" />
                          )}
                          {t(locale, 'uploadBanner')}
                        </button>
                        {bannerUrl && (
                          <button
                            type="button"
                            onClick={() => setBannerUrl(null)}
                            aria-label={t(locale, 'removeImage')}
                            className="w-6 h-6 rounded-md bg-black/75 hover:bg-[#ED4245] text-white flex items-center justify-center transition"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Server Icon Upload (Replaces Initials when Uploaded) */}
                    <div className="mt-4 flex flex-col items-center">
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => iconFileRef.current?.click()}
                          aria-label={t(locale, 'uploadIcon')}
                          className="w-20 h-20 rounded-full overflow-hidden flex items-center justify-center text-2xl font-extrabold text-white shadow-md border-2 border-dashed border-[#B5BAC1] hover:border-[#5865F2] transition group relative"
                          style={{ backgroundColor: iconUrl ? '#1E1F22' : iconColor }}
                        >
                          {iconUrl ? (
                            <img
                              src={iconUrl}
                              alt="Server icon preview"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            getInitials(serverName || 'R')
                          )}
                          <span className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 flex items-center justify-center transition">
                            {uploadingMedia === 'icon' ? (
                              <Loader2 className="w-5 h-5 animate-spin text-white" />
                            ) : (
                              <Camera className="w-5 h-5 text-white" />
                            )}
                          </span>
                        </button>
                        {iconUrl && (
                          <button
                            type="button"
                            onClick={() => setIconUrl(null)}
                            aria-label={t(locale, 'removeImage')}
                            className="absolute -top-1 -right-1 w-6 h-6 rounded-full bg-[#ED4245] text-white flex items-center justify-center shadow"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-2 mt-2">
                        <button
                          type="button"
                          onClick={() => iconFileRef.current?.click()}
                          className="text-xs font-semibold text-[#5865F2] hover:underline"
                        >
                          {t(locale, 'uploadIcon')}
                        </button>
                      </div>

                      {!iconUrl && (
                        <div className="flex items-center gap-1.5 mt-2">
                          {AVATAR_PALETTE.map((c) => (
                            <button
                              key={c}
                              type="button"
                              onClick={() => setIconColor(c)}
                              aria-label={`Color ${c}`}
                              className={`w-5 h-5 rounded-full transition ${
                                iconColor === c ? 'ring-2 ring-offset-2 ring-[#5865F2] scale-110' : ''
                              }`}
                              style={{ backgroundColor: c }}
                            />
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="mt-4">
                      <label className="block text-[11px] font-bold uppercase tracking-wide text-[#4E5058] mb-1.5">
                        {tr('Sunucu Adı', 'Server Name')} <span className="text-[#ED4245]">*</span>
                      </label>
                      <input
                        type="text"
                        value={serverName}
                        onChange={(e) => setServerName(e.target.value)}
                        maxLength={48}
                        required
                        className="w-full rounded-lg bg-[#E3E5E8] text-[#060607] px-3 py-2 text-sm font-medium outline-none focus:ring-2 focus:ring-[#5865F2]"
                      />
                    </div>
                    {error && <p className="mt-2 text-xs font-medium text-[#C0282B]">{error}</p>}
                  </div>

                  <div className="pt-5 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => setStep('purpose')}
                      className="text-xs font-semibold text-[#4E5058] hover:text-[#060607]"
                    >
                      {tr('Geri', 'Back')}
                    </button>
                    <button
                      type="button"
                      disabled={serverName.trim().length < 2 || uploadingMedia !== null}
                      onClick={() => setStep('topic')}
                      className="px-5 py-2 rounded-lg bg-[#5865F2] hover:bg-[#4752C4] disabled:opacity-50 text-white text-sm font-semibold transition"
                    >
                      {tr('Devam', 'Next')}
                    </button>
                  </div>
                </>
              )}

              {step === 'topic' && (
                <>
                  <div>
                    <div className="flex flex-col items-center text-center mb-4">
                      <div
                        className="w-12 h-12 rounded-full overflow-hidden flex items-center justify-center text-base font-extrabold text-white mb-2"
                        style={{ backgroundColor: iconUrl ? '#1E1F22' : iconColor }}
                      >
                        {iconUrl ? (
                          <img src={iconUrl} alt={serverName} className="w-full h-full object-cover" />
                        ) : (
                          getInitials(serverName || 'R')
                        )}
                      </div>
                      <span className="text-xs font-semibold text-[#4E5058]">{serverName}</span>
                      <h2 className="text-xl font-extrabold text-[#060607] mt-1">
                        {tr('Bir sohbet başlat', 'Start a conversation')}
                      </h2>
                      <p className="text-xs text-[#4E5058] mt-1">
                        {tr(
                          'Konuşmaya hazırlanman için grubunun sevdiği bir konu ekle.',
                          "Let's get you ready to talk. What's a topic your group likes?"
                        )}
                      </p>
                    </div>

                    <div className="mt-4">
                      <label className="block text-[11px] font-bold uppercase tracking-wide text-[#4E5058] mb-1.5">
                        {tr('Konu', 'Topic')}
                      </label>
                      <input
                        type="text"
                        value={topicChannel}
                        onChange={(e) => setTopicChannel(e.target.value)}
                        placeholder={tr('Çizim, teknoloji, oyun vb.', 'Drawing, climbing, memes, etc.')}
                        maxLength={32}
                        className="w-full rounded-lg bg-[#E3E5E8] text-[#060607] px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#5865F2]"
                      />
                    </div>

                    {error && (
                      <p className="mt-3 text-xs font-medium text-[#C0282B]">{error}</p>
                    )}
                  </div>

                  <div className="pt-5 flex items-center justify-between">
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => handleFinalizeCreate('')}
                      className="text-xs font-semibold text-[#4E5058] hover:text-[#060607]"
                    >
                      {tr('Atla', 'Skip')}
                    </button>
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => handleFinalizeCreate()}
                      className="px-5 py-2 rounded-lg bg-[#5865F2] hover:bg-[#4752C4] disabled:opacity-50 text-white text-sm font-semibold transition"
                    >
                      {loading ? '...' : tr('Tamamla', 'Done')}
                    </button>
                  </div>
                </>
              )}

              {step === 'join' && (
                <form onSubmit={handleJoinSubmit} className="flex flex-col justify-between h-full">
                  <div>
                    <h2 className="text-xl font-extrabold text-[#060607] text-center pr-6">
                      {t(locale, 'joinRealm')}
                    </h2>
                    <p className="text-xs text-[#4E5058] text-center mt-1.5">
                      {tr(
                        'Mevcut bir sunucuya katılmak için aşağıya davet kodunu gir.',
                        'Enter an invite code below to join an existing server.'
                      )}
                    </p>

                    <div className="mt-6">
                      <label className="block text-[11px] font-bold uppercase tracking-wide text-[#4E5058] mb-1.5">
                        {t(locale, 'inviteCode')} <span className="text-[#ED4245]">*</span>
                      </label>
                      <input
                        type="text"
                        value={inviteCode}
                        onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                        placeholder="A1B2C3D4"
                        required
                        className="w-full rounded-lg bg-[#E3E5E8] text-[#060607] px-3 py-2 text-sm font-mono uppercase outline-none focus:ring-2 focus:ring-[#5865F2]"
                      />
                    </div>

                    {error && (
                      <p className="mt-3 text-xs font-medium text-[#C0282B]">{error}</p>
                    )}
                  </div>

                  <div className="pt-5 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => {
                        setError(null);
                        setStep('overview');
                      }}
                      className="text-xs font-semibold text-[#4E5058] hover:text-[#060607]"
                    >
                      {tr('Geri', 'Back')}
                    </button>
                    <button
                      type="submit"
                      disabled={loading || !inviteCode.trim()}
                      className="px-5 py-2 rounded-lg bg-[#5865F2] hover:bg-[#4752C4] disabled:opacity-50 text-white text-sm font-semibold transition"
                    >
                      {loading ? '...' : t(locale, 'joinRealm')}
                    </button>
                  </div>
                </form>
              )}
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. Discover Realms Modal (Zero Mock Data — Lists Real User Servers)        */
/* -------------------------------------------------------------------------- */

export function DiscoverRealmsModal({
  locale,
  joinedRealmIds,
  onClose,
  onJoinedOrOpen,
}: {
  locale: LocaleCode;
  joinedRealmIds: string[];
  onClose: () => void;
  onJoinedOrOpen: (realm: Realm) => Promise<void> | void;
}) {
  const [realms, setRealms] = useState<Realm[]>([]);
  const [loading, setLoading] = useState(true);
  const [joiningId, setJoiningId] = useState<string | null>(null);
  const [joinError, setJoinError] = useState<string | null>(null);

  useEffect(() => {
    api
      .discoverRealms()
      .then((res) => setRealms(res.realms))
      .finally(() => setLoading(false));
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.96 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl rounded-xl bg-[#18181C] border border-[#2B2B32] shadow-2xl overflow-hidden flex flex-col max-h-[82vh]"
      >
        <div className="px-5 py-4 border-b border-[#242429] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-lg bg-[#23A55A] text-white flex items-center justify-center">
              <Compass className="w-4 h-4" />
            </span>
            <div>
              <h3 className="text-base font-bold text-white">
                {t(locale, 'exploreDiscoverableServers')}
              </h3>
              <p className="text-xs text-[#949BA4]">
                {locale === 'tr'
                  ? 'Kullanıcıların oluşturduğu gerçek Realms sunucuları'
                  : 'Live servers created by Realms members'}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="text-[#949BA4] hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto dc-scroll p-5">
          {joinError && (
            <div className="mb-4 rounded-xl bg-[#F23F43]/15 border border-[#F23F43]/40 px-4 py-2.5 text-xs text-[#FA8A8C] font-medium">
              {joinError}
            </div>
          )}
          {loading ? (
            <p className="text-sm text-[#949BA4] text-center py-10">Loading...</p>
          ) : realms.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-sm font-semibold text-white">
                {locale === 'tr' ? 'Henüz açık sunucu yok.' : 'No servers created yet.'}
              </p>
              <p className="text-xs text-[#80848E] mt-1">
                {locale === 'tr'
                  ? 'Soldaki + butonuna basarak ilk sunucuyu sen kurabilirsin!'
                  : 'Use the + button on the left rail to launch the first server!'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {realms.map((realm) => {
                const isJoined = joinedRealmIds.includes(realm.id);
                return (
                  <div
                    key={realm.id}
                    className="rounded-xl bg-[#202025] border border-[#2B2B33] p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className="w-11 h-11 rounded-xl overflow-hidden flex items-center justify-center text-sm font-bold text-white shrink-0"
                        style={{ backgroundColor: realm.iconUrl ? '#121214' : realm.iconColor }}
                      >
                        {realm.iconUrl ? (
                          <img
                            src={realm.iconUrl}
                            alt={realm.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          getInitials(realm.name)
                        )}
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-sm font-bold text-white truncate">{realm.name}</h4>
                        <p className="text-xs text-[#949BA4]">
                          {realm.members.length} {t(locale, 'members').toLowerCase()} ·{' '}
                          {realm.channels.length} ch
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={joiningId === realm.id}
                      onClick={async () => {
                        setJoinError(null);
                        setJoiningId(realm.id);
                        try {
                          const res = isJoined ? { realm } : await api.joinRealm(realm.inviteCode);
                          soundEngine.playMessageSend();
                          await onJoinedOrOpen(res.realm);
                        } catch (err) {
                          setJoinError(err instanceof Error ? err.message : 'Katılım başarısız.');
                        } finally {
                          setJoiningId(null);
                        }
                      }}
                      className={`w-full py-2 rounded-lg text-xs font-semibold transition ${
                        isJoined
                          ? 'bg-[#2B2D31] hover:bg-[#35373C] text-white'
                          : 'bg-[#5865F2] hover:bg-[#4752C4] text-white'
                      }`}
                    >
                      {isJoined
                        ? locale === 'tr'
                          ? 'Sunucuyu Aç'
                          : 'Open Server'
                        : t(locale, 'joinRealm')}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. Server Settings Modal                                                   */
/* -------------------------------------------------------------------------- */

const PERM_LABEL_KEYS: Record<
  RealmPermission,
  {
    title:
      | 'permManageChannels'
      | 'permManageRoles'
      | 'permManageServer'
      | 'permManageMessages'
      | 'permKickMembers';
    desc:
      | 'permManageChannelsDesc'
      | 'permManageRolesDesc'
      | 'permManageServerDesc'
      | 'permManageMessagesDesc'
      | 'permKickMembersDesc';
  }
> = {
  manageChannels: { title: 'permManageChannels', desc: 'permManageChannelsDesc' },
  manageRoles: { title: 'permManageRoles', desc: 'permManageRolesDesc' },
  manageServer: { title: 'permManageServer', desc: 'permManageServerDesc' },
  manageMessages: { title: 'permManageMessages', desc: 'permManageMessagesDesc' },
  kickMembers: { title: 'permKickMembers', desc: 'permKickMembersDesc' },
};

export function ServerSettingsModal({
  realm,
  currentUserId,
  locale,
  onClose,
  onUpdated,
  embedded = false,
  previewTab,
  previewSelectedRoleId,
  previewRoleName,
  previewRoleColor,
  previewRolePerms,
  previewExpandedMemberId,
}: {
  realm: Realm;
  currentUserId: string;
  locale: LocaleCode;
  onClose: () => void;
  onUpdated: (realm: Realm) => Promise<void> | void;
  embedded?: boolean;
  previewTab?: 'general' | 'roles' | 'members';
  previewSelectedRoleId?: string | null;
  previewRoleName?: string;
  previewRoleColor?: string;
  previewRolePerms?: RealmPermission[];
  previewExpandedMemberId?: string | null;
}) {
  const canManageServer = hasRealmPermission(realm, currentUserId, 'manageServer');
  const canManageRoles = hasRealmPermission(realm, currentUserId, 'manageRoles');
  const canKickMembers = hasRealmPermission(realm, currentUserId, 'kickMembers');

  type ServerTab = 'general' | 'roles' | 'members';
  const [tab, setTab] = useState<ServerTab>(() =>
    previewTab ?? (canManageServer ? 'general' : canManageRoles ? 'roles' : 'members')
  );

  // General tab state
  const [name, setName] = useState(realm.name);
  const [iconColor, setIconColor] = useState(realm.iconColor);
  const [iconUrl, setIconUrl] = useState<string | null>(realm.iconUrl);
  const [bannerUrl, setBannerUrl] = useState<string | null>(realm.bannerUrl);
  const [uploadingMedia, setUploadingMedia] = useState<'icon' | 'banner' | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);

  // Roles tab state
  const roles = realm.roles ?? [];
  const [selectedRoleId, setSelectedRoleId] = useState<string | null>(
    () => previewSelectedRoleId ?? roles[0]?.id ?? null
  );
  const selectedRole = useMemo(
    () => roles.find((r) => r.id === selectedRoleId) ?? roles[0] ?? null,
    [roles, selectedRoleId]
  );
  const [roleName, setRoleName] = useState(previewRoleName ?? selectedRole?.name ?? '');
  const [roleColor, setRoleColor] = useState<string>(
    previewRoleColor ?? selectedRole?.color ?? ROLE_COLOR_PALETTE[1]
  );
  const [rolePerms, setRolePerms] = useState<RealmPermission[]>(
    previewRolePerms ?? selectedRole?.permissions ?? []
  );
  const [roleBusy, setRoleBusy] = useState(false);
  const [roleError, setRoleError] = useState<string | null>(null);

  useEffect(() => {
    if (previewTab !== undefined) setTab(previewTab);
  }, [previewTab]);

  useEffect(() => {
    if (previewSelectedRoleId !== undefined) setSelectedRoleId(previewSelectedRoleId);
  }, [previewSelectedRoleId]);

  useEffect(() => {
    if (previewRoleName !== undefined) setRoleName(previewRoleName);
  }, [previewRoleName]);

  useEffect(() => {
    if (previewRoleColor !== undefined) setRoleColor(previewRoleColor);
  }, [previewRoleColor]);

  useEffect(() => {
    if (previewRolePerms !== undefined) setRolePerms(previewRolePerms);
  }, [previewRolePerms]);

  useEffect(() => {
    if (embedded) return;
    if (selectedRole) {
      setRoleName(selectedRole.name);
      setRoleColor(selectedRole.color);
      setRolePerms(selectedRole.permissions);
    } else {
      setRoleName('');
      setRoleColor(ROLE_COLOR_PALETTE[1]);
      setRolePerms([]);
    }
    setRoleError(null);
  }, [selectedRole?.id, embedded]);

  // Members tab state
  const [memberSearch, setMemberSearch] = useState('');
  const [expandedMemberId, setExpandedMemberId] = useState<string | null>(
    previewExpandedMemberId ?? null
  );
  const [kickConfirmId, setKickConfirmId] = useState<string | null>(null);
  const [memberBusyId, setMemberBusyId] = useState<string | null>(null);
  const [memberError, setMemberError] = useState<string | null>(null);

  useEffect(() => {
    if (previewExpandedMemberId !== undefined) setExpandedMemberId(previewExpandedMemberId);
  }, [previewExpandedMemberId]);

  const filteredMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase().replace(/^@/, '');
    const sorted = [...realm.members].sort((a, b) => {
      if (a.userId === realm.ownerId) return -1;
      if (b.userId === realm.ownerId) return 1;
      return a.user.displayName.localeCompare(b.user.displayName);
    });
    if (!q) return sorted;
    return sorted.filter(
      (m) =>
        m.user.displayName.toLowerCase().includes(q) ||
        m.user.username.toLowerCase().includes(q)
    );
  }, [realm.members, realm.ownerId, memberSearch]);

  const iconInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);

  const handleAssetUpload = async (kind: 'icon' | 'banner', file: File) => {
    setUploadError(null);
    setUploadingMedia(kind);
    try {
      const { url, dominantColor } = await uploadImageFile(file, kind);
      if (kind === 'icon') {
        setIconUrl(url);
        setIconColor(dominantColor);
      } else {
        setBannerUrl(url);
      }
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploadingMedia(null);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setUploadError(null);
    setSaving(true);
    try {
      const res = await api.updateRealm(realm.id, { name, iconColor, iconUrl, bannerUrl });
      await onUpdated(res.realm);
      onClose();
    } catch (err) {
      setUploadError(formatAppError(err, locale));
    } finally {
      setSaving(false);
    }
  };

  const handleCreateRole = async () => {
    setRoleError(null);
    setRoleBusy(true);
    try {
      const nextColor = ROLE_COLOR_PALETTE[(roles.length + 1) % ROLE_COLOR_PALETTE.length];
      const res = await api.createRole(realm.id, {
        name: t(locale, 'newRoleDefaultName'),
        color: nextColor,
        permissions: [],
      });
      await onUpdated(res.realm);
      setSelectedRoleId(res.roleId);
    } catch (err) {
      setRoleError(formatAppError(err, locale));
    } finally {
      setRoleBusy(false);
    }
  };

  const handleSaveRole = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedRole || !roleName.trim()) return;
    setRoleError(null);
    setRoleBusy(true);
    try {
      const res = await api.updateRole(realm.id, selectedRole.id, {
        name: roleName,
        color: roleColor,
        permissions: rolePerms,
      });
      soundEngine.playUiTick();
      await onUpdated(res.realm);
    } catch (err) {
      setRoleError(formatAppError(err, locale));
    } finally {
      setRoleBusy(false);
    }
  };

  const handleDeleteRole = async () => {
    if (!selectedRole) return;
    setRoleError(null);
    setRoleBusy(true);
    try {
      const res = await api.deleteRole(realm.id, selectedRole.id);
      await onUpdated(res.realm);
      setSelectedRoleId(res.realm.roles?.[0]?.id ?? null);
    } catch (err) {
      setRoleError(formatAppError(err, locale));
    } finally {
      setRoleBusy(false);
    }
  };

  const handleToggleMemberRole = async (memberId: string, currentRoleIds: string[], roleId: string) => {
    setMemberError(null);
    setMemberBusyId(memberId);
    const nextRoleIds = currentRoleIds.includes(roleId)
      ? currentRoleIds.filter((id) => id !== roleId)
      : [...currentRoleIds, roleId];
    try {
      const res = await api.updateMemberRoles(realm.id, memberId, nextRoleIds);
      await onUpdated(res.realm);
    } catch (err) {
      setMemberError(formatAppError(err, locale));
    } finally {
      setMemberBusyId(null);
    }
  };

  const handleKickMember = async (memberId: string) => {
    setMemberError(null);
    setMemberBusyId(memberId);
    try {
      const res = await api.kickMember(realm.id, memberId);
      setKickConfirmId(null);
      await onUpdated(res.realm);
    } catch (err) {
      setMemberError(formatAppError(err, locale));
    } finally {
      setMemberBusyId(null);
    }
  };

  return (
    <motion.div
      initial={embedded ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className={
        embedded
          ? 'w-full flex items-center justify-center'
          : 'fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4'
      }
      onClick={embedded ? undefined : onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.96 }}
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-lg rounded-xl bg-[#18181C] border border-[#2B2B32] shadow-2xl p-6 flex flex-col ${
          embedded ? 'max-h-full' : 'max-h-[90vh]'
        }`}
      >
        <div className="flex items-center justify-between mb-3 shrink-0">
          <h3 className="text-lg font-bold text-white">{t(locale, 'serverSettings')}</h3>
          <button type="button" onClick={onClose} className="text-[#949BA4] hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Clean Tab Bar */}
        <div className="flex items-center gap-1 border-b border-[#26262C] mb-4 shrink-0">
          {canManageServer && (
            <button
              type="button"
              onClick={() => setTab('general')}
              className={`px-3 py-2 text-xs font-semibold border-b-2 transition ${
                tab === 'general'
                  ? 'border-[#5865F2] text-white'
                  : 'border-transparent text-[#949BA4] hover:text-[#DBDEE1]'
              }`}
            >
              {t(locale, 'tabGeneral')}
            </button>
          )}
          {canManageRoles && (
            <button
              type="button"
              onClick={() => setTab('roles')}
              className={`px-3 py-2 text-xs font-semibold border-b-2 transition ${
                tab === 'roles'
                  ? 'border-[#5865F2] text-white'
                  : 'border-transparent text-[#949BA4] hover:text-[#DBDEE1]'
              }`}
            >
              {t(locale, 'tabRoles')}
            </button>
          )}
          {(canManageRoles || canKickMembers) && (
            <button
              type="button"
              data-demo-target="tab-members"
              onClick={() => setTab('members')}
              className={`px-3 py-2 text-xs font-semibold border-b-2 transition ${
                tab === 'members'
                  ? 'border-[#5865F2] text-white'
                  : 'border-transparent text-[#949BA4] hover:text-[#DBDEE1]'
              }`}
            >
              {t(locale, 'tabMembers')}
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto dc-scroll pr-0.5">
          {tab === 'general' && canManageServer && (
            <>
              <input
                ref={iconInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (f) void handleAssetUpload('icon', f);
                }}
              />
              <input
                ref={bannerInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (f) void handleAssetUpload('banner', f);
                }}
              />

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold uppercase text-[#949BA4] mb-1.5">
                    {t(locale, 'serverBanner')}
                  </label>
                  <div className="relative h-28 rounded-xl overflow-hidden bg-[#121214] border border-[#2B2B32] flex items-center justify-center">
                    {bannerUrl ? (
                      <img src={bannerUrl} alt="Server banner" className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-xs text-[#72767D]">{t(locale, 'serverBanner')}</span>
                    )}
                    <div className="absolute bottom-2 right-2 flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => bannerInputRef.current?.click()}
                        disabled={uploadingMedia === 'banner'}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-black/75 hover:bg-black text-white text-xs font-semibold transition"
                      >
                        {uploadingMedia === 'banner' ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <ImagePlus className="w-3.5 h-3.5" />
                        )}
                        {t(locale, 'uploadBanner')}
                      </button>
                      {bannerUrl && (
                        <button
                          type="button"
                          onClick={() => setBannerUrl(null)}
                          aria-label={t(locale, 'removeImage')}
                          className="w-7 h-7 rounded-lg bg-black/75 hover:bg-[#F23F43] text-white flex items-center justify-center transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-[#949BA4] mb-1.5">
                    {t(locale, 'serverIcon')}
                  </label>
                  <div className="flex items-center gap-4">
                    <div
                      className="w-16 h-16 rounded-2xl overflow-hidden flex items-center justify-center text-lg font-bold text-white shrink-0 border border-[#2B2B32]"
                      style={{ backgroundColor: iconUrl ? '#121214' : iconColor }}
                    >
                      {iconUrl ? (
                        <img src={iconUrl} alt={name} className="w-full h-full object-cover" />
                      ) : (
                        getInitials(name || 'R')
                      )}
                    </div>

                    <div className="flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => iconInputRef.current?.click()}
                          disabled={uploadingMedia === 'icon'}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#5865F2] hover:bg-[#4752C4] text-white text-xs font-semibold transition"
                        >
                          {uploadingMedia === 'icon' ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Camera className="w-3.5 h-3.5" />
                          )}
                          {t(locale, 'uploadIcon')}
                        </button>
                        {iconUrl && (
                          <button
                            type="button"
                            onClick={() => setIconUrl(null)}
                            className="px-2.5 py-1.5 rounded-lg bg-[#27272D] hover:bg-[#F23F43]/25 text-xs font-semibold text-[#DBDEE1] hover:text-[#FA777A] transition"
                          >
                            {t(locale, 'removeImage')}
                          </button>
                        )}
                      </div>

                      {!iconUrl && (
                        <div className="flex flex-wrap gap-1.5">
                          {AVATAR_PALETTE.map((c) => (
                            <button
                              key={c}
                              type="button"
                              onClick={() => setIconColor(c)}
                              className={`w-5 h-5 rounded-full ${
                                iconColor === c ? 'ring-2 ring-white ring-offset-2 ring-offset-[#18181C]' : ''
                              }`}
                              style={{ backgroundColor: c }}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {uploadError && (
                  <p className="text-xs font-medium text-[#FA777A]">{uploadError}</p>
                )}

                <div>
                  <label className="block text-xs font-bold uppercase text-[#949BA4] mb-1">
                    {locale === 'tr' ? 'Sunucu Adı' : 'Server Name'}
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    maxLength={48}
                    required
                    className="w-full rounded-lg bg-[#121214] border border-[#2B2B32] px-3 py-2 text-sm text-white outline-none focus:border-[#5865F2]"
                  />
                </div>

                <div className="rounded-lg bg-[#121214] border border-[#24242A] px-3 py-2 flex items-center justify-between">
                  <div>
                    <p className="text-[10px] font-bold uppercase text-[#80848E]">
                      {t(locale, 'inviteCode')}
                    </p>
                    <p className="text-sm font-mono font-bold text-white">{realm.inviteCode}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(realm.inviteCode).catch(() => {});
                      setCopied(true);
                      setTimeout(() => setCopied(false), 1500);
                    }}
                    className="px-3 py-1.5 rounded-md bg-[#27272D] hover:bg-[#32323A] text-xs font-semibold text-white flex items-center gap-1.5"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-[#23A55A]" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? t(locale, 'copied') : 'Copy'}
                  </button>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2 rounded-lg text-xs font-semibold text-[#B5BAC1] hover:text-white"
                  >
                    {t(locale, 'cancel')}
                  </button>
                  <button
                    type="submit"
                    disabled={saving || uploadingMedia !== null}
                    className="px-4 py-2 rounded-lg bg-[#5865F2] hover:bg-[#4752C4] text-white text-xs font-semibold"
                  >
                    {t(locale, 'saveChanges')}
                  </button>
                </div>
              </form>
            </>
          )}

          {tab === 'roles' && canManageRoles && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-[#949BA4]">
                  {roles.length} {t(locale, 'tabRoles').toLowerCase()}
                </p>
                <button
                  type="button"
                  disabled={roleBusy}
                  onClick={handleCreateRole}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#5865F2] hover:bg-[#4752C4] disabled:opacity-50 text-white text-xs font-semibold transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t(locale, 'createRole')}</span>
                </button>
              </div>

              {roleError && (
                <div className="rounded-lg bg-[#F23F43]/15 border border-[#F23F43]/35 px-3 py-2 text-xs font-medium text-[#FA8A8C]">
                  {roleError}
                </div>
              )}

              {roles.length === 0 ? (
                <div className="rounded-xl bg-[#121214] border border-[#24242A] p-6 text-center space-y-1">
                  <p className="text-sm font-semibold text-white">{t(locale, 'noRolesYet')}</p>
                  <p className="text-xs text-[#80848E]">{t(locale, 'noRolesDesc')}</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Compact Role Selector List */}
                  <div className="flex flex-wrap gap-1.5">
                    {roles.map((r) => {
                      const active = selectedRole?.id === r.id;
                      const count = realm.members.filter((m) => m.roleIds?.includes(r.id)).length;
                      return (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => setSelectedRoleId(r.id)}
                          className={`inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition ${
                            active
                              ? 'bg-[#27272D] border-[#5865F2] text-white'
                              : 'bg-[#121214] border-[#26262C] text-[#B5BAC1] hover:text-white'
                          }`}
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: r.color }}
                          />
                          <span className="truncate max-w-[140px]">{r.name}</span>
                          <span className="text-[10px] text-[#80848E]">{count}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Selected Role Editor */}
                  {selectedRole && (
                    <form
                      onSubmit={handleSaveRole}
                      className="rounded-xl bg-[#121214] border border-[#26262C] p-4 space-y-4"
                    >
                      <div>
                        <label className="block text-xs font-bold uppercase text-[#949BA4] mb-1">
                          {t(locale, 'roleName')}
                        </label>
                        <input
                          type="text"
                          data-demo-target="role-name-input"
                          value={roleName}
                          onChange={(e) => setRoleName(e.target.value)}
                          maxLength={32}
                          required
                          className="w-full rounded-lg bg-[#18181C] border border-[#2B2B32] px-3 py-2 text-sm text-white outline-none focus:border-[#5865F2]"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold uppercase text-[#949BA4] mb-1.5">
                          {t(locale, 'roleColor')}
                        </label>
                        <div className="flex flex-wrap gap-2">
                          {ROLE_COLOR_PALETTE.map((c) => (
                            <button
                              key={c}
                              type="button"
                              data-demo-target={`role-swatch-${c}`}
                              onClick={() => setRoleColor(c)}
                              className={`w-6 h-6 rounded-full transition ${
                                roleColor === c
                                  ? 'ring-2 ring-white ring-offset-2 ring-offset-[#121214]'
                                  : 'opacity-80 hover:opacity-100'
                              }`}
                              style={{ backgroundColor: c }}
                            />
                          ))}
                        </div>
                      </div>

                      <div className="space-y-2">
                        <p className="text-xs font-bold uppercase text-[#949BA4]">
                          {t(locale, 'rolePermissions')}
                        </p>
                        <div className="divide-y divide-[#202026] rounded-lg border border-[#24242A] bg-[#18181C]">
                          {ALL_REALM_PERMISSIONS.map((perm) => {
                            const checked = rolePerms.includes(perm);
                            const labels = PERM_LABEL_KEYS[perm];
                            return (
                              <label
                                key={perm}
                                className="flex items-center justify-between gap-3 px-3 py-2.5 cursor-pointer hover:bg-[#1E1E24] transition"
                              >
                                <div className="min-w-0">
                                  <p className="text-xs font-semibold text-[#F2F3F5]">
                                    {t(locale, labels.title)}
                                  </p>
                                  <p className="text-[11px] text-[#80848E]">
                                    {t(locale, labels.desc)}
                                  </p>
                                </div>
                                <input
                                  type="checkbox"
                                  data-demo-target={`perm-check-${perm}`}
                                  checked={checked}
                                  onChange={() =>
                                    setRolePerms((prev) =>
                                      prev.includes(perm)
                                        ? prev.filter((p) => p !== perm)
                                        : [...prev, perm]
                                    )
                                  }
                                  className="w-4 h-4 accent-[#5865F2] rounded shrink-0 cursor-pointer"
                                />
                              </label>
                            );
                          })}
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <button
                          type="button"
                          disabled={roleBusy}
                          onClick={handleDeleteRole}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-[#FA8A8C] hover:bg-[#F23F43]/15 transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{t(locale, 'deleteRole')}</span>
                        </button>
                        <button
                          type="submit"
                          disabled={roleBusy || !roleName.trim()}
                          className="px-4 py-2 rounded-lg bg-[#5865F2] hover:bg-[#4752C4] disabled:opacity-50 text-white text-xs font-semibold transition"
                        >
                          {roleBusy ? '...' : t(locale, 'saveChanges')}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}
            </div>
          )}

          {tab === 'members' && (canManageRoles || canKickMembers) && (
            <div className="space-y-3">
              {realm.members.length > 5 && (
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#80848E] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={memberSearch}
                    onChange={(e) => setMemberSearch(e.target.value)}
                    placeholder={t(locale, 'searchMembersPlaceholder')}
                    className="w-full rounded-lg bg-[#121214] border border-[#2B2B32] pl-8 pr-3 py-2 text-xs text-white outline-none focus:border-[#5865F2]"
                  />
                </div>
              )}

              {memberError && (
                <div className="rounded-lg bg-[#F23F43]/15 border border-[#F23F43]/35 px-3 py-2 text-xs font-medium text-[#FA8A8C]">
                  {memberError}
                </div>
              )}

              <div className="space-y-1.5">
                {filteredMembers.map((m) => {
                  const isRealmOwnerRow = m.userId === realm.ownerId;
                  const topRole = getMemberTopRole(realm, m.userId);
                  const memberRoleIds = m.roleIds ?? [];
                  const isExpanded = expandedMemberId === m.userId;
                  const isKickPending = kickConfirmId === m.userId;
                  const isBusy = memberBusyId === m.userId;

                  return (
                    <div
                      key={m.userId}
                      className="rounded-lg bg-[#121214] border border-[#24242A] px-3 py-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Avatar user={m.user} size="sm" borderColor="#121214" />
                          <div className="min-w-0">
                            <p
                              className="text-xs font-semibold truncate"
                              style={{ color: topRole ? topRole.color : '#F2F3F5' }}
                            >
                              {m.user.displayName}
                            </p>
                            <p className="text-[11px] text-[#80848E] truncate">
                              @{m.user.username}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {isRealmOwnerRow ? (
                            <span className="text-[11px] text-[#80848E] font-medium">
                              {t(locale, 'serverOwnerLabel')}
                            </span>
                          ) : (
                            <>
                              {canManageRoles && roles.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedMemberId((prev) =>
                                      prev === m.userId ? null : m.userId
                                    )
                                  }
                                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition ${
                                    isExpanded
                                      ? 'bg-[#27272D] border-[#5865F2] text-white'
                                      : 'bg-[#18181C] border-[#2B2B32] text-[#B5BAC1] hover:text-white'
                                  }`}
                                >
                                  {t(locale, 'tabRoles')}
                                  {memberRoleIds.length > 0 ? ` (${memberRoleIds.length})` : ''}
                                </button>
                              )}

                              {canKickMembers && m.userId !== currentUserId && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    setKickConfirmId((prev) =>
                                      prev === m.userId ? null : m.userId
                                    )
                                  }
                                  title={t(locale, 'kickMember')}
                                  aria-label={t(locale, 'kickMember')}
                                  className="p-1.5 rounded-md text-[#949BA4] hover:text-[#FA8A8C] hover:bg-[#F23F43]/15 transition"
                                >
                                  <UserMinus className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </div>

                      {isExpanded && canManageRoles && roles.length > 0 && !isRealmOwnerRow && (
                        <div className="mt-2.5 pt-2.5 border-t border-[#202026] flex flex-wrap gap-1.5">
                          {roles.map((r) => {
                            const hasRole = memberRoleIds.includes(r.id);
                            return (
                              <button
                                key={r.id}
                                type="button"
                                data-demo-target={`member-role-chip-${r.id}`}
                                disabled={isBusy}
                                onClick={() =>
                                  handleToggleMemberRole(m.userId, memberRoleIds, r.id)
                                }
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium border transition ${
                                  hasRole
                                    ? 'bg-[#27272D] border-[#5865F2] text-white'
                                    : 'bg-[#18181C] border-[#2B2B32] text-[#949BA4] hover:text-white'
                                }`}
                              >
                                <span
                                  className="w-2 h-2 rounded-full shrink-0"
                                  style={{ backgroundColor: r.color }}
                                />
                                <span>{r.name}</span>
                                {hasRole && <Check className="w-3 h-3 text-[#5865F2]" />}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {isKickPending && canKickMembers && !isRealmOwnerRow && (
                        <div className="mt-2.5 pt-2.5 border-t border-[#202026] flex items-center justify-between gap-2">
                          <span className="text-[11px] text-[#FA8A8C]">
                            {t(locale, 'kickMemberConfirm', { name: m.user.displayName })}
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleKickMember(m.userId)}
                              className="px-2.5 py-1 rounded bg-[#F23F43] hover:bg-[#DA373C] text-white text-[11px] font-semibold transition"
                            >
                              {isBusy ? '...' : t(locale, 'kickMember')}
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setKickConfirmId(null)}
                              className="px-2.5 py-1 rounded bg-[#27272C] text-[#DBDEE1] text-[11px] font-semibold transition"
                            >
                              {t(locale, 'cancel')}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}

/* -------------------------------------------------------------------------- */
/* 4. Create Group DM / 1:1 DM Modal                                          */
/* -------------------------------------------------------------------------- */

export function CreateGroupDmModal({
  locale,
  friends,
  onClose,
  onCreated,
}: {
  locale: LocaleCode;
  friends: { state: string; user: UserProfile }[];
  onClose: () => void;
  onCreated: (dm: DMThread) => Promise<void> | void;
}) {
  const accepted = useMemo(
    () => friends.filter((f) => f.state === 'accepted').map((f) => f.user),
    [friends]
  );
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [groupName, setGroupName] = useState('');
  const [lookup, setLookup] = useState('');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const candidates = useMemo(() => {
    const q = lookup.trim().toLowerCase().replace(/^@/, '');
    if (!q) return accepted;
    return accepted.filter(
      (u) => u.displayName.toLowerCase().includes(q) || u.username.toLowerCase().includes(q)
    );
  }, [accepted, lookup]);

  const toggle = (id: string) => {
    setError(null);
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (selectedIds.length === 0) return;
    setError(null);
    setCreating(true);
    try {
      const res = await api.createDM({
        participantIds: selectedIds,
        name: groupName.trim() || undefined,
        forceGroup: selectedIds.length > 1 || Boolean(groupName.trim()),
      });
      soundEngine.playMessageSend();
      await onCreated(res.dm);
    } catch (err) {
      setError(formatAppError(err, locale));
    } finally {
      setCreating(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.96 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-xl bg-[#18181C] border border-[#2B2B32] shadow-2xl p-6"
      >
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-lg font-bold text-white">{t(locale, 'createDmOrGroup')}</h3>
          <button type="button" onClick={onClose} className="text-[#949BA4] hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            type="text"
            value={lookup}
            onChange={(e) => setLookup(e.target.value)}
            placeholder={
              locale === 'tr' ? 'Kabul edilen arkadaşlarda ara...' : 'Filter accepted friends...'
            }
            className="w-full rounded-lg bg-[#121214] border border-[#2B2B32] px-3 py-2 text-sm text-white placeholder-[#72767D] outline-none focus:border-[#5865F2]"
          />

          {selectedIds.length > 1 && (
            <input
              type="text"
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              placeholder={t(locale, 'groupNameOptional')}
              className="w-full rounded-lg bg-[#121214] border border-[#2B2B32] px-3 py-2 text-sm text-white placeholder-[#72767D] outline-none focus:border-[#5865F2]"
            />
          )}

          <div className="max-h-56 overflow-y-auto dc-scroll space-y-1">
            {candidates.length === 0 ? (
              <p className="text-xs text-[#80848E] text-center py-6 px-3 leading-relaxed">
                {accepted.length === 0
                  ? t(locale, 'dmOnlyFriendsHint')
                  : locale === 'tr'
                  ? 'Eşleşen arkadaş bulunamadı.'
                  : 'No matching friends found.'}
              </p>
            ) : (
              candidates.map((u) => {
                const checked = selectedIds.includes(u.id);
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => toggle(u.id)}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-lg transition ${
                      checked ? 'bg-[#5865F2]/20' : 'hover:bg-[#222228]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar user={u} size="sm" borderColor="#18181C" />
                      <div className="text-left min-w-0">
                        <p className="text-sm font-medium text-white truncate">{u.displayName}</p>
                        <p className="text-xs font-mono text-[#80848E] truncate">@{u.username}</p>
                      </div>
                    </div>
                    <span
                      className={`w-5 h-5 rounded flex items-center justify-center border ${
                        checked
                          ? 'bg-[#5865F2] border-[#5865F2] text-white'
                          : 'border-[#4E5058]'
                      }`}
                    >
                      {checked && <Check className="w-3.5 h-3.5" />}
                    </span>
                  </button>
                );
              })
            )}
          </div>

          {error && (
            <div className="rounded-lg bg-[#F23F43]/15 border border-[#F23F43]/35 px-3 py-2 text-xs font-medium text-[#FA8A8C]">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={creating || selectedIds.length === 0}
            className="w-full rounded-lg bg-[#5865F2] hover:bg-[#4752C4] disabled:opacity-50 text-white font-semibold py-2.5 text-sm transition"
          >
            {selectedIds.length > 1 ? t(locale, 'createGroup') : t(locale, 'startConversation')}
          </button>
        </form>
      </motion.div>
    </motion.div>
  );
}

/* -------------------------------------------------------------------------- */
/* 5. Create Text Channel Modal (Strictly Text Channels Only)                 */
/* -------------------------------------------------------------------------- */

function formatCategoryLabel(cat: string, locale: LocaleCode): string {
  if (cat === 'Text Channels') return t(locale, 'textChannels');
  if (cat === 'Rooms') return t(locale, 'roomsCategory');
  return cat;
}

export function CreateChannelModal({
  realmId,
  existingCategories,
  defaultCategory,
  initialNewCategory = false,
  locale,
  onClose,
  onCreated,
  embedded = false,
  previewSelectedCat,
  previewCustomCategory,
  previewChannelName,
  previewChannelTopic,
}: {
  realmId: string;
  existingCategories: string[];
  defaultCategory?: string;
  initialNewCategory?: boolean;
  locale: LocaleCode;
  onClose: () => void;
  onCreated: (realm: Realm, channelId: string) => Promise<void> | void;
  embedded?: boolean;
  previewSelectedCat?: string;
  previewCustomCategory?: string;
  previewChannelName?: string;
  previewChannelTopic?: string;
}) {
  const categoryOptions = useMemo(() => {
    const base = existingCategories.length > 0 ? existingCategories : ['Text Channels'];
    return Array.from(new Set(base));
  }, [existingCategories]);

  const [name, setName] = useState(previewChannelName ?? '');
  const [topic, setTopic] = useState(previewChannelTopic ?? '');
  const [selectedCat, setSelectedCat] = useState<string>(() =>
    previewSelectedCat ??
    (initialNewCategory ? '__new__' : defaultCategory || categoryOptions[0] || 'Text Channels')
  );
  const [customCategory, setCustomCategory] = useState(previewCustomCategory ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!embedded) return;
    if (previewSelectedCat !== undefined) setSelectedCat(previewSelectedCat);
  }, [embedded, previewSelectedCat]);

  useEffect(() => {
    if (!embedded) return;
    if (previewCustomCategory !== undefined) setCustomCategory(previewCustomCategory);
  }, [embedded, previewCustomCategory]);

  useEffect(() => {
    if (!embedded) return;
    if (previewChannelName !== undefined) setName(previewChannelName);
  }, [embedded, previewChannelName]);

  useEffect(() => {
    if (!embedded) return;
    if (previewChannelTopic !== undefined) setTopic(previewChannelTopic);
  }, [embedded, previewChannelTopic]);

  const resolvedCategory = selectedCat === '__new__' ? customCategory.trim() : selectedCat;
  const slugPreview = sanitizeChannelSlug(name);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !resolvedCategory) return;
    setError(null);
    setSaving(true);
    try {
      const res = await api.createChannel(realmId, {
        name,
        type: 'text',
        topic,
        category: resolvedCategory,
      });
      soundEngine.playMessageSend();
      await onCreated(res.realm, res.channelId);
    } catch (err) {
      setError(formatAppError(err, locale));
    } finally {
      setSaving(false);
    }
  };

  return (
    <motion.div
      initial={embedded ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className={
        embedded
          ? 'w-full flex items-center justify-center'
          : 'fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4'
      }
      onClick={embedded ? undefined : onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.96 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-xl bg-[#18181C] border border-[#2B2B32] shadow-2xl p-6"
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-white">
            {initialNewCategory ? t(locale, 'createCategory') : t(locale, 'createChannel')}
          </h3>
          <button type="button" onClick={onClose} className="text-[#949BA4] hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase text-[#949BA4] mb-1">
              {t(locale, 'categoryLabel')}
            </label>
            <select
              value={selectedCat}
              onChange={(e) => setSelectedCat(e.target.value)}
              className="w-full rounded-lg bg-[#121214] border border-[#2B2B32] px-3 py-2 text-sm text-white outline-none focus:border-[#5865F2]"
            >
              {categoryOptions.map((cat) => (
                <option key={cat} value={cat}>
                  {formatCategoryLabel(cat, locale)}
                </option>
              ))}
              <option value="__new__">{t(locale, 'newCategoryOption')}</option>
            </select>

            {selectedCat === '__new__' && (
              <input
                type="text"
                data-demo-target="input-custom-category"
                value={customCategory}
                onChange={(e) => setCustomCategory(e.target.value)}
                maxLength={40}
                placeholder={t(locale, 'newCategoryPlaceholder')}
                required
                autoFocus={!embedded}
                className="mt-2 w-full rounded-lg bg-[#121214] border border-[#2B2B32] px-3 py-2 text-sm text-white outline-none focus:border-[#5865F2]"
              />
            )}
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-[#949BA4] mb-1">
              {t(locale, 'channelNameLabel')}
            </label>
            <div className="relative">
              <Hash className="w-4 h-4 text-[#80848E] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                data-demo-target="input-channel-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="yeni-kanal"
                maxLength={40}
                required
                autoFocus={!embedded && !initialNewCategory}
                className="w-full rounded-lg bg-[#121214] border border-[#2B2B32] pl-8 pr-3 py-2 text-sm text-white outline-none focus:border-[#5865F2]"
              />
            </div>
            {slugPreview && slugPreview !== name.trim() && (
              <p className="mt-1 text-[11px] text-[#949BA4]">#{slugPreview}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-[#949BA4] mb-1">
              {t(locale, 'channelTopicLabel')}
            </label>
            <input
              type="text"
              data-demo-target="input-channel-topic"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              maxLength={180}
              className="w-full rounded-lg bg-[#121214] border border-[#2B2B32] px-3 py-2 text-sm text-white outline-none focus:border-[#5865F2]"
            />
          </div>

          {error && (
            <div className="rounded-lg bg-[#F23F43]/15 border border-[#F23F43]/35 px-3 py-2 text-xs font-medium text-[#FA8A8C]">
              {error}
            </div>
          )}

          <button
            type="submit"
            data-demo-target="btn-create-channel"
            disabled={saving || !slugPreview || !resolvedCategory}
            className="w-full rounded-lg bg-[#5865F2] hover:bg-[#4752C4] disabled:opacity-50 text-white font-semibold py-2.5 text-sm transition"
          >
            {saving ? '...' : t(locale, 'createChannel')}
          </button>
        </form>
      </motion.div>
    </motion.div>
  );
}

/* -------------------------------------------------------------------------- */
/* 5b. Edit / Delete Channel Modal                                            */
/* -------------------------------------------------------------------------- */

export function EditChannelModal({
  realm,
  channel,
  locale,
  onClose,
  onUpdated,
}: {
  realm: Realm;
  channel: RealmChannel;
  locale: LocaleCode;
  onClose: () => void;
  onUpdated: (realm: Realm) => Promise<void> | void;
}) {
  const categoryOptions = useMemo(() => {
    const cats = realm.channels.map((c) => c.category || 'Text Channels');
    if (channel.category) cats.push(channel.category);
    return Array.from(new Set(cats));
  }, [realm.channels, channel.category]);

  const [name, setName] = useState(channel.name);
  const [topic, setTopic] = useState(channel.topic);
  const [selectedCat, setSelectedCat] = useState<string>(channel.category || 'Text Channels');
  const [customCategory, setCustomCategory] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const resolvedCategory = selectedCat === '__new__' ? customCategory.trim() : selectedCat;
  const slugPreview = sanitizeChannelSlug(name);
  const canDelete = realm.channels.length > 1;

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!slugPreview || !resolvedCategory) return;
    setError(null);
    setSaving(true);
    try {
      const res = await api.updateChannel(realm.id, channel.id, {
        name,
        topic,
        category: resolvedCategory,
      });
      soundEngine.playUiTick();
      await onUpdated(res.realm);
      onClose();
    } catch (err) {
      setError(formatAppError(err, locale));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!canDelete) return;
    setError(null);
    setDeleting(true);
    try {
      const res = await api.deleteChannel(realm.id, channel.id);
      soundEngine.playUiTick();
      await onUpdated(res.realm);
      onClose();
    } catch (err) {
      setError(formatAppError(err, locale));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.96 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-xl bg-[#18181C] border border-[#2B2B32] shadow-2xl p-6"
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-white flex items-center gap-2">
            <Hash className="w-4 h-4 text-[#949BA4]" />
            <span className="truncate">{channel.name}</span>
          </h3>
          <button type="button" onClick={onClose} className="text-[#949BA4] hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase text-[#949BA4] mb-1">
              {t(locale, 'channelNameLabel')}
            </label>
            <div className="relative">
              <Hash className="w-4 h-4 text-[#80848E] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={40}
                required
                className="w-full rounded-lg bg-[#121214] border border-[#2B2B32] pl-8 pr-3 py-2 text-sm text-white outline-none focus:border-[#5865F2]"
              />
            </div>
            {slugPreview && slugPreview !== name.trim() && (
              <p className="mt-1 text-[11px] text-[#949BA4]">#{slugPreview}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-[#949BA4] mb-1">
              {t(locale, 'channelTopicLabel')}
            </label>
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              maxLength={180}
              className="w-full rounded-lg bg-[#121214] border border-[#2B2B32] px-3 py-2 text-sm text-white outline-none focus:border-[#5865F2]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-[#949BA4] mb-1">
              {t(locale, 'categoryLabel')}
            </label>
            <select
              value={selectedCat}
              onChange={(e) => setSelectedCat(e.target.value)}
              className="w-full rounded-lg bg-[#121214] border border-[#2B2B32] px-3 py-2 text-sm text-white outline-none focus:border-[#5865F2]"
            >
              {categoryOptions.map((cat) => (
                <option key={cat} value={cat}>
                  {formatCategoryLabel(cat, locale)}
                </option>
              ))}
              <option value="__new__">{t(locale, 'newCategoryOption')}</option>
            </select>

            {selectedCat === '__new__' && (
              <input
                type="text"
                value={customCategory}
                onChange={(e) => setCustomCategory(e.target.value)}
                maxLength={40}
                placeholder={t(locale, 'newCategoryPlaceholder')}
                required
                className="mt-2 w-full rounded-lg bg-[#121214] border border-[#2B2B32] px-3 py-2 text-sm text-white outline-none focus:border-[#5865F2]"
              />
            )}
          </div>

          {error && (
            <div className="rounded-lg bg-[#F23F43]/15 border border-[#F23F43]/35 px-3 py-2 text-xs font-medium text-[#FA8A8C]">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={saving || deleting || !slugPreview || !resolvedCategory}
            className="w-full rounded-lg bg-[#5865F2] hover:bg-[#4752C4] disabled:opacity-50 text-white font-semibold py-2.5 text-sm transition"
          >
            {saving ? '...' : t(locale, 'saveChanges')}
          </button>
        </form>

        <div className="mt-5 pt-4 border-t border-[#26262C]">
          {!canDelete ? (
            <p className="text-xs text-[#80848E]">{t(locale, 'lastChannelWarning')}</p>
          ) : confirmDelete ? (
            <div className="space-y-2.5">
              <p className="text-xs text-[#FA8A8C]">{t(locale, 'deleteChannelConfirm')}</p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleDelete}
                  className="flex-1 rounded-lg bg-[#F23F43] hover:bg-[#DA373C] disabled:opacity-50 text-white font-semibold py-2 text-xs transition"
                >
                  {deleting ? '...' : t(locale, 'confirmDelete')}
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => setConfirmDelete(false)}
                  className="flex-1 rounded-lg bg-[#27272C] hover:bg-[#313138] text-[#DBDEE1] font-semibold py-2 text-xs transition"
                >
                  {t(locale, 'cancel')}
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="w-full flex items-center justify-center gap-2 rounded-lg border border-[#F23F43]/35 bg-[#F23F43]/10 hover:bg-[#F23F43]/20 text-[#FA8A8C] font-semibold py-2 text-xs transition"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{t(locale, 'deleteChannel')}</span>
            </button>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}

/* -------------------------------------------------------------------------- */
/* 5c. Edit / Delete Category Modal                                           */
/* -------------------------------------------------------------------------- */

export function CategoryModal({
  realm,
  categoryName,
  locale,
  onClose,
  onUpdated,
}: {
  realm: Realm;
  categoryName: string;
  locale: LocaleCode;
  onClose: () => void;
  onUpdated: (realm: Realm) => Promise<void> | void;
}) {
  const initialDisplay = formatCategoryLabel(categoryName, locale);
  const [newName, setNewName] = useState(initialDisplay);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<'move' | 'delete-channels' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const catChannels = useMemo(
    () => realm.channels.filter((c) => (c.category || 'Text Channels') === categoryName),
    [realm.channels, categoryName]
  );

  const moveTargets = useMemo(() => {
    const others = Array.from(
      new Set(
        realm.channels
          .map((c) => c.category || 'Text Channels')
          .filter((c) => c !== categoryName)
      )
    );
    if (others.length > 0) return others;
    return categoryName !== 'Text Channels' ? ['Text Channels'] : [];
  }, [realm.channels, categoryName]);

  const [targetCategory, setTargetCategory] = useState<string>(() => moveTargets[0] ?? '');

  useEffect(() => {
    if (moveTargets.length > 0 && !moveTargets.includes(targetCategory)) {
      setTargetCategory(moveTargets[0]);
    }
  }, [moveTargets, targetCategory]);

  const canDeleteWithChannels = realm.channels.length - catChannels.length >= 1;
  const canMoveChannels = moveTargets.length > 0;

  const handleRename = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    setError(null);
    setSaving(true);
    try {
      const res = await api.renameCategory(realm.id, categoryName, trimmed);
      soundEngine.playUiTick();
      await onUpdated(res.realm);
      onClose();
    } catch (err) {
      setError(formatAppError(err, locale));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCategory = async (mode: 'move' | 'delete-channels') => {
    setError(null);
    setDeleting(true);
    try {
      const res = await api.deleteCategory(
        realm.id,
        categoryName,
        mode,
        mode === 'move' ? targetCategory : undefined
      );
      soundEngine.playUiTick();
      await onUpdated(res.realm);
      onClose();
    } catch (err) {
      setError(formatAppError(err, locale));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.96 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-xl bg-[#18181C] border border-[#2B2B32] shadow-2xl p-6"
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-white truncate">{t(locale, 'editCategory')}</h3>
          <button type="button" onClick={onClose} className="text-[#949BA4] hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleRename} className="space-y-3">
          <div>
            <label className="block text-xs font-bold uppercase text-[#949BA4] mb-1">
              {t(locale, 'categoryName')}
            </label>
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              maxLength={40}
              required
              autoFocus
              className="w-full rounded-lg bg-[#121214] border border-[#2B2B32] px-3 py-2 text-sm text-white outline-none focus:border-[#5865F2]"
            />
          </div>

          <button
            type="submit"
            disabled={saving || deleting || !newName.trim()}
            className="w-full rounded-lg bg-[#5865F2] hover:bg-[#4752C4] disabled:opacity-50 text-white font-semibold py-2.5 text-sm transition"
          >
            {saving ? '...' : t(locale, 'saveChanges')}
          </button>
        </form>

        <div className="mt-5 pt-4 border-t border-[#26262C] space-y-2.5">
          <p className="text-xs font-bold uppercase text-[#949BA4]">{t(locale, 'deleteCategory')}</p>

          {error && (
            <div className="rounded-lg bg-[#F23F43]/15 border border-[#F23F43]/35 px-3 py-2 text-xs font-medium text-[#FA8A8C]">
              {error}
            </div>
          )}

          {deleteConfirm ? (
            <div className="rounded-lg bg-[#121214] border border-[#2B2B32] p-3 space-y-2.5">
              <p className="text-xs text-[#DBDEE1]">
                {deleteConfirm === 'move'
                  ? locale === 'tr'
                    ? `${catChannels.length} kanal "${formatCategoryLabel(targetCategory, locale)}" kategorisine taşınacak ve bu kategori kaldırılacak.`
                    : `${catChannels.length} channel(s) will move to "${formatCategoryLabel(targetCategory, locale)}" and this category will be removed.`
                  : locale === 'tr'
                  ? `Bu kategori ve içindeki ${catChannels.length} kanal kalıcı olarak silinecek.`
                  : `This category and its ${catChannels.length} channel(s) will be permanently deleted.`}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => handleDeleteCategory(deleteConfirm)}
                  className="flex-1 rounded-lg bg-[#F23F43] hover:bg-[#DA373C] disabled:opacity-50 text-white font-semibold py-2 text-xs transition"
                >
                  {deleting ? '...' : t(locale, 'confirmDelete')}
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => setDeleteConfirm(null)}
                  className="flex-1 rounded-lg bg-[#27272C] hover:bg-[#313138] text-[#DBDEE1] font-semibold py-2 text-xs transition"
                >
                  {t(locale, 'cancel')}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              {canMoveChannels ? (
                <div className="space-y-1.5">
                  {moveTargets.length > 1 && (
                    <select
                      value={targetCategory}
                      onChange={(e) => setTargetCategory(e.target.value)}
                      aria-label={t(locale, 'targetCategoryLabel')}
                      className="w-full rounded-lg bg-[#121214] border border-[#2B2B32] px-3 py-1.5 text-xs text-[#DBDEE1] outline-none focus:border-[#5865F2]"
                    >
                      {moveTargets.map((cat) => (
                        <option key={cat} value={cat}>
                          → {formatCategoryLabel(cat, locale)}
                        </option>
                      ))}
                    </select>
                  )}
                  <button
                    type="button"
                    onClick={() => setDeleteConfirm('move')}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-lg border border-[#2B2B32] bg-[#121214] hover:bg-[#1E1E24] text-xs font-medium text-[#DBDEE1] transition"
                  >
                    <span>{t(locale, 'deleteCategoryMoveChannels')}</span>
                    <span className="text-[11px] text-[#949BA4] truncate max-w-[110px]">
                      → {formatCategoryLabel(targetCategory, locale)}
                    </span>
                  </button>
                </div>
              ) : (
                <p className="text-[11px] text-[#80848E]">{t(locale, 'noTargetCategoryNote')}</p>
              )}

              {canDeleteWithChannels ? (
                <button
                  type="button"
                  onClick={() => setDeleteConfirm('delete-channels')}
                  className="w-full flex items-center justify-center gap-2 rounded-lg border border-[#F23F43]/35 bg-[#F23F43]/10 hover:bg-[#F23F43]/20 text-[#FA8A8C] font-semibold py-2 text-xs transition"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{t(locale, 'deleteCategoryWithChannels')}</span>
                </button>
              ) : (
                <p className="text-[11px] text-[#80848E]">{t(locale, 'lastChannelWarning')}</p>
              )}
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}

/* -------------------------------------------------------------------------- */
/* 6. Quick Switcher (Cmd+K / Ctrl+K)                                         */
/* -------------------------------------------------------------------------- */

export function QuickSwitcherModal({
  locale,
  currentUser,
  dms,
  realms,
  onClose,
  onSelectDm,
  onSelectChannel,
  embedded = false,
  previewQuery,
}: {
  locale: LocaleCode;
  currentUser: UserProfile;
  dms: DMThread[];
  realms: Realm[];
  onClose: () => void;
  onSelectDm: (dmId: string) => void;
  onSelectChannel: (realmId: string, channelId: string) => void;
  embedded?: boolean;
  previewQuery?: string;
}) {
  const [q, setQ] = useState(previewQuery ?? '');

  useEffect(() => {
    if (embedded && previewQuery !== undefined) {
      setQ(previewQuery);
    }
  }, [embedded, previewQuery]);

  const items = useMemo(() => {
    const out: { key: string; label: string; sub: string; action: () => void }[] = [];
    for (const dm of dms) {
      const others = dm.participants.filter((p) => p.id !== currentUser.id);
      const label = dm.isGroup
        ? dm.name || others.map((o) => o.displayName).join(', ')
        : others[0]?.displayName || 'DM';
      out.push({
        key: `dm-${dm.id}`,
        label,
        sub: t(locale, 'directMessages'),
        action: () => {
          onSelectDm(dm.id);
          onClose();
        },
      });
    }
    for (const r of realms) {
      for (const ch of r.channels) {
        out.push({
          key: `ch-${ch.id}`,
          label: `#${ch.name}`,
          sub: r.name,
          action: () => {
            onSelectChannel(r.id, ch.id);
            onClose();
          },
        });
      }
    }
    const cleaned = q.trim().toLowerCase();
    if (!cleaned) return out.slice(0, 12);
    return out.filter(
      (i) => i.label.toLowerCase().includes(cleaned) || i.sub.toLowerCase().includes(cleaned)
    );
  }, [dms, realms, currentUser.id, locale, q, onSelectDm, onSelectChannel, onClose]);

  return (
    <motion.div
      initial={embedded ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className={
        embedded
          ? 'w-full flex items-center justify-center'
          : 'fixed inset-0 z-50 bg-black/75 flex items-start justify-center pt-24 p-4'
      }
      onClick={embedded ? undefined : onClose}
    >
      <motion.div
        initial={{ opacity: 0, y: -8, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -8, scale: 0.97 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-xl bg-[#18181C] border border-[#2B2B32] shadow-2xl overflow-hidden"
      >
        <div className="p-3 border-b border-[#242429] flex items-center gap-2.5">
          <Search className="w-4 h-4 text-[#949BA4]" />
          <input
            type="text"
            data-demo-target="quick-switcher-input"
            autoFocus={!embedded}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t(locale, 'findOrStart')}
            className="flex-1 bg-transparent text-sm text-white placeholder-[#72767D] outline-none"
          />
        </div>
        <div className="max-h-72 overflow-y-auto dc-scroll p-2 space-y-0.5">
          {items.map((item, idx) => (
            <button
              key={item.key}
              type="button"
              data-demo-target={idx === 0 ? 'quick-switcher-item-0' : undefined}
              onClick={item.action}
              className="w-full flex items-center justify-between px-3 py-2 rounded-lg hover:bg-[#5865F2] text-left group transition"
            >
              <span className="text-sm font-medium text-white">{item.label}</span>
              <span className="text-xs text-[#80848E] group-hover:text-white/80">{item.sub}</span>
            </button>
          ))}
        </div>
      </motion.div>
    </motion.div>
  );
}

/* -------------------------------------------------------------------------- */
/* 7. User Settings & Custom Synthesized Sound Studio Modal                   */
/* -------------------------------------------------------------------------- */

export function SettingsModal({
  user,
  locale,
  onToggleLocale,
  onClose,
  onUserUpdated,
  onLogout,
}: {
  user: UserProfile;
  locale: LocaleCode;
  onToggleLocale: () => void;
  onClose: () => void;
  onUserUpdated: (user: UserProfile) => void;
  onLogout: () => Promise<void>;
}) {
  const [displayName, setDisplayName] = useState(user.displayName);
  const [bio, setBio] = useState(user.bio);
  const [avatarColor, setAvatarColor] = useState(user.avatarColor);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(user.avatarUrl);
  const [bannerUrl, setBannerUrl] = useState<string | null>(user.bannerUrl);
  const [bannerColor, setBannerColor] = useState<string | null>(user.bannerColor ?? user.avatarColor);
  const [soundPack, setSoundPack] = useState<SoundPack>(user.soundPack);
  const [volume, setVolume] = useState(() => soundEngine.getConfig().volume);
  const [uploading, setUploading] = useState<'avatar' | 'banner' | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const avatarFileRef = useRef<HTMLInputElement>(null);
  const bannerFileRef = useRef<HTMLInputElement>(null);

  const packs: { id: SoundPack; title: string; desc: string }[] = [
    { id: 'obsidian', title: 'Obsidian Crystal', desc: 'Crisp glassy harmonic chimes' },
    { id: 'aether', title: 'Aether Chime', desc: 'Warm ascending triad tones' },
    { id: 'tactile', title: 'Studio Tactile', desc: 'Clean damped mechanical clicks' },
    { id: 'silent', title: 'Silent', desc: 'Mute all Realms sound cues' },
  ];

  const handleUploadProfileMedia = async (kind: 'avatar' | 'banner', file: File) => {
    setUploadError(null);
    setUploading(kind);
    try {
      const { url, dominantColor } = await uploadImageFile(file, kind);
      if (kind === 'avatar') {
        setAvatarUrl(url);
      } else {
        setBannerUrl(url);
        setBannerColor(dominantColor);
      }
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(null);
    }
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setUploadError(null);
    try {
      soundEngine.setConfig(soundPack, volume);
      const res = await api.updateProfile({
        displayName,
        bio,
        avatarColor,
        avatarUrl,
        bannerUrl,
        bannerColor,
        soundPack,
      });
      onUserUpdated(res.user);
      onClose();
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Failed to save changes.');
    } finally {
      setSaving(false);
    }
  };

  const previewUser: UserProfile = {
    ...user,
    displayName: displayName || user.displayName,
    bio,
    avatarColor,
    avatarUrl,
    bannerUrl,
    bannerColor,
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.96 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl rounded-xl bg-[#18181C] border border-[#2B2B32] shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
      >
        <div className="px-6 py-4 border-b border-[#242429] flex items-center justify-between">
          <h3 className="text-lg font-bold text-white">{t(locale, 'settings')}</h3>
          <button type="button" onClick={onClose} className="text-[#949BA4] hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <input
          ref={avatarFileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) void handleUploadProfileMedia('avatar', f);
          }}
        />
        <input
          ref={bannerFileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) void handleUploadProfileMedia('banner', f);
          }}
        />

        <form onSubmit={handleSave} className="flex-1 overflow-y-auto dc-scroll p-6 space-y-5">
          {/* Live Profile Card Preview + Media Uploads */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
            <div className="md:col-span-6 space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase text-[#949BA4] mb-1.5">
                  {t(locale, 'profilePhoto')}
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => avatarFileRef.current?.click()}
                    disabled={uploading === 'avatar'}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#5865F2] hover:bg-[#4752C4] text-white text-xs font-semibold transition"
                  >
                    {uploading === 'avatar' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Camera className="w-3.5 h-3.5" />
                    )}
                    {t(locale, 'uploadPhoto')}
                  </button>
                  {avatarUrl && (
                    <button
                      type="button"
                      onClick={() => setAvatarUrl(null)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#27272D] hover:bg-[#F23F43]/25 text-xs font-semibold text-[#DBDEE1] hover:text-[#FA777A] transition"
                    >
                      {t(locale, 'removeImage')}
                    </button>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-[#949BA4] mb-1.5">
                  {t(locale, 'profileBanner')}
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => bannerFileRef.current?.click()}
                    disabled={uploading === 'banner'}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#27272D] hover:bg-[#32323B] text-white text-xs font-semibold transition"
                  >
                    {uploading === 'banner' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <ImagePlus className="w-3.5 h-3.5" />
                    )}
                    {t(locale, 'uploadBanner')}
                  </button>
                  {bannerUrl && (
                    <button
                      type="button"
                      onClick={() => setBannerUrl(null)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#27272D] hover:bg-[#F23F43]/25 text-xs font-semibold text-[#DBDEE1] hover:text-[#FA777A] transition"
                    >
                      {t(locale, 'removeImage')}
                    </button>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-[#949BA4] mb-1.5">
                  {locale === 'tr' ? 'Tema / Blur Rengi' : 'Accent / Blur Color'}
                </label>
                <div className="flex flex-wrap gap-2">
                  {AVATAR_PALETTE.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => {
                        setAvatarColor(c);
                        setBannerColor(c);
                      }}
                      className={`w-6 h-6 rounded-full ${
                        (bannerColor || avatarColor) === c
                          ? 'ring-2 ring-white ring-offset-2 ring-offset-[#18181C]'
                          : ''
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>

              {uploadError && (
                <p className="text-xs font-medium text-[#FA777A]">{uploadError}</p>
              )}
            </div>

            <div className="md:col-span-6">
              <p className="text-[11px] font-bold uppercase text-[#949BA4] mb-1.5">
                {t(locale, 'profilePreview')}
              </p>
              <ProfileCard user={previewUser} locale={locale} />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#242429]">
            <div>
              <label className="block text-xs font-bold uppercase text-[#949BA4] mb-1">
                {t(locale, 'displayName')}
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                maxLength={32}
                className="w-full rounded-lg bg-[#121214] border border-[#2B2B32] px-3 py-2 text-sm text-white outline-none focus:border-[#5865F2]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-[#949BA4] mb-1">
                {t(locale, 'language')}
              </label>
              <button
                type="button"
                onClick={onToggleLocale}
                className="w-full rounded-lg bg-[#121214] border border-[#2B2B32] px-3 py-2 text-sm text-white flex items-center justify-between hover:border-[#5865F2] transition"
              >
                <span>{locale === 'tr' ? 'Türkçe (TR)' : 'English (EN)'}</span>
                <Globe className="w-4 h-4 text-[#949BA4]" />
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-[#949BA4] mb-1">
              {t(locale, 'bio')}
            </label>
            <input
              type="text"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              maxLength={160}
              className="w-full rounded-lg bg-[#121214] border border-[#2B2B32] px-3 py-2 text-sm text-white outline-none focus:border-[#5865F2]"
            />
          </div>

          <div className="pt-2 border-t border-[#242429]">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold uppercase text-[#949BA4] flex items-center gap-1.5">
                <Volume2 className="w-4 h-4" />
                {t(locale, 'soundPack')}
              </span>
              <span className="text-xs font-mono text-[#DBDEE1]">
                {Math.round(volume * 100)}%
              </span>
            </div>

            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={volume}
              onChange={(e) => {
                const v = Number(e.target.value);
                setVolume(v);
                soundEngine.setConfig(soundPack, v);
              }}
              className="w-full accent-[#5865F2] mb-3"
            />

            <div className="grid grid-cols-2 gap-2">
              {packs.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setSoundPack(p.id);
                    soundEngine.setConfig(p.id, volume);
                    soundEngine.playMessageReceive(p.id);
                  }}
                  className={`rounded-lg border p-2.5 text-left transition ${
                    soundPack === p.id
                      ? 'bg-[#5865F2]/20 border-[#5865F2] text-white'
                      : 'bg-[#121214] border-[#26262C] text-[#B5BAC1] hover:border-[#3E3E47]'
                  }`}
                >
                  <p className="text-xs font-bold">{p.title}</p>
                  <p className="text-[11px] text-[#80848E]">{p.desc}</p>
                </button>
              ))}
            </div>

            <div className="mt-2.5 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => soundEngine.playMessageReceive(soundPack)}
                className="px-2.5 py-1 rounded bg-[#222228] hover:bg-[#2B2B33] text-[11px] text-[#DBDEE1]"
              >
                Message Chime
              </button>
              <button
                type="button"
                onClick={() => soundEngine.playFriendRequest(soundPack)}
                className="px-2.5 py-1 rounded bg-[#222228] hover:bg-[#2B2B33] text-[11px] text-[#DBDEE1]"
              >
                Friend Request
              </button>
              <button
                type="button"
                onClick={() => soundEngine.playMessageSend(soundPack)}
                className="px-2.5 py-1 rounded bg-[#222228] hover:bg-[#2B2B33] text-[11px] text-[#DBDEE1]"
              >
                Send Cue
              </button>
            </div>
          </div>

          <div className="pt-4 border-t border-[#242429] flex items-center justify-between">
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#F23F43]/15 hover:bg-[#F23F43]/25 text-[#F23F43] text-xs font-semibold transition"
            >
              <LogOut className="w-3.5 h-3.5" />
              {t(locale, 'logout')}
            </button>

            <button
              type="submit"
              disabled={saving || uploading !== null}
              className="px-5 py-2 rounded-lg bg-[#5865F2] hover:bg-[#4752C4] text-white text-xs font-semibold transition"
            >
              {saving ? '...' : t(locale, 'saveChanges')}
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}
