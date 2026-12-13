import { useEffect, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Globe, User, X } from 'lucide-react';
import type { LocaleCode, UserProfile } from '../shared/types';
import { api } from '../utils/api';
import { t } from '../utils/i18n';
import { soundEngine } from '../utils/soundEngine';
import { TransparentLogo } from './TransparentLogo';

interface AuthGateProps {
  locale: LocaleCode;
  pendingProfileSetup?: {
    suggestedDisplayName: string;
  } | null;
  onToggleLocale: () => void;
  onAuthenticated: (user: UserProfile) => Promise<void> | void;
}

type AuthModalMode = 'google' | 'username-setup' | null;

function suggestUsername(display: string): string {
  const cleaned = display
    .trim()
    .toLowerCase()
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 18);
  return cleaned.length >= 3 ? cleaned : '';
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47a5.54 5.54 0 0 1-2.4 3.63v3h3.88c2.27-2.09 3.54-5.17 3.54-8.87Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.94-2.9l-3.88-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.27v3.11A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.3a7.2 7.2 0 0 1 0-4.6V6.59H1.27a12 12 0 0 0 0 10.82l4.01-3.11Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.76 0 3.34.6 4.58 1.79l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.27 6.59l4.01 3.11c.95-2.84 3.6-4.95 6.72-4.95Z"
      />
    </svg>
  );
}

export function AuthGate({
  locale,
  pendingProfileSetup,
  onToggleLocale,
  onAuthenticated,
}: AuthGateProps) {
  const [heroDisplayName, setHeroDisplayName] = useState('');
  const [authModal, setAuthModal] = useState<AuthModalMode>(() =>
    pendingProfileSetup ? 'username-setup' : null
  );
  const [modalIntent, setModalIntent] = useState<'register' | 'login'>('register');
  const [username, setUsername] = useState(() =>
    pendingProfileSetup ? suggestUsername(pendingProfileSetup.suggestedDisplayName) : ''
  );
  const [displayName, setDisplayName] = useState(
    () => pendingProfileSetup?.suggestedDisplayName ?? ''
  );
  const [mobilePreviewLoaded, setMobilePreviewLoaded] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (pendingProfileSetup) {
      const candidate = heroDisplayName.trim() || pendingProfileSetup.suggestedDisplayName;
      setDisplayName((prev) => prev || candidate);
      setUsername((prev) => prev || suggestUsername(candidate));
      setAuthModal('username-setup');
    }
  }, [pendingProfileSetup, heroDisplayName]);

  const openAuthModal = (intent: 'register' | 'login', e?: FormEvent) => {
    e?.preventDefault();
    setModalIntent(intent);
    setError(null);
    soundEngine.playUiTick();
    if (pendingProfileSetup) {
      setAuthModal('username-setup');
    } else {
      setAuthModal('google');
    }
  };

  const handleGoogleContinue = async () => {
    setError(null);
    setSubmitting(true);
    try {
      const res = await api.signInWithGoogle();
      if (res.needsSetup) {
        const candidate = heroDisplayName.trim() || res.fbUser.displayName || '';
        setDisplayName(candidate);
        setUsername(suggestUsername(candidate));
        setAuthModal('username-setup');
        return;
      }
      soundEngine.setConfig(res.user.soundPack);
      soundEngine.playMessageSend();
      await onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompleteProfile = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await api.completeProfileSetup({
        username,
        displayName: displayName.trim() || username.trim(),
      });
      soundEngine.setConfig(res.user.soundPack);
      soundEngine.playFriendRequest();
      await onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create account.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="dc-hero-bg relative h-full w-full overflow-y-auto overflow-x-hidden flex flex-col justify-between select-none">
      {/* Subtle Discord sky stars */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <span className="absolute top-[14%] left-[12%] w-1 h-1 rounded-full bg-white/30" />
        <span className="absolute top-[22%] left-[42%] w-1.5 h-1.5 rounded-full bg-[#7983F5]/45" />
        <span className="absolute top-[11%] right-[16%] w-1 h-1 rounded-full bg-white/35" />
        <span className="absolute bottom-[28%] left-[8%] w-1 h-1 rounded-full bg-white/25" />
        <span className="absolute bottom-[22%] right-[10%] w-1.5 h-1.5 rounded-full bg-white/25" />
      </div>

      {/* Top Navigation */}
      <header className="relative z-10 w-full max-w-[1180px] mx-auto px-6 md:px-10 pt-5 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <TransparentLogo
            src="/assets/aistudio/image_035d7bce.png"
            alt="Realms"
            className="w-8 h-8 object-contain brightness-150"
          />
          <TransparentLogo
            src="/assets/aistudio/image_b49a36e4.png"
            alt="Realms"
            className="h-5 object-contain brightness-150 drop-shadow-[0_1px_10px_rgba(168,85,247,0.35)]"
          />
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onToggleLocale}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/15 text-xs font-semibold text-white transition"
          >
            <Globe className="w-3.5 h-3.5" />
            {locale.toUpperCase()}
          </button>
          <button
            type="button"
            onClick={() => openAuthModal('login')}
            className="px-4 py-1.5 rounded-full bg-white text-[#1E1F22] hover:bg-[#E3E5E8] text-xs font-bold transition shadow-sm"
          >
            {t(locale, 'signIn')}
          </button>
        </div>
      </header>

      {/* Main Discord Hero */}
      <main className="relative z-10 w-full max-w-[1180px] mx-auto px-6 md:px-10 py-6 flex flex-col justify-center flex-1">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-8 lg:gap-10">
          {/* Left Typography */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-5 text-left"
          >
            <h1 className="text-4xl sm:text-5xl xl:text-[54px] font-black tracking-[-0.03em] leading-[0.96] text-white uppercase">
              {t(locale, 'heroTitleLine1')}
              <br />
              {t(locale, 'heroTitleLine2')}
              <br />
              {t(locale, 'heroTitleLine3')}
            </h1>
            <p className="mt-5 text-[15px] sm:text-base text-[#DCE0F9] leading-relaxed max-w-[440px] font-normal">
              {t(locale, 'heroDesc')}
            </p>
          </motion.div>

          {/* Right Real Looping Realms UI Capture Showcase (Desktop + Mobile Frame) */}
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.45, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-7 relative flex items-center justify-center"
          >
            <div className="relative w-full max-w-[620px]">
              {/* Desktop Monitor Frame playing real looping UI capture */}
              <div className="rounded-2xl bg-[#121214] border-[6px] border-[#252A6E] shadow-[0_30px_90px_rgba(0,0,0,0.65)] overflow-hidden">
                <div className="h-6 bg-[#121214] border-b border-[#1E1F24] px-3 flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#ED4245]/80" />
                    <span className="w-2 h-2 rounded-full bg-[#FEE75C]/80" />
                    <span className="w-2 h-2 rounded-full bg-[#57F287]/80" />
                  </div>
                  <span className="text-[10px] font-semibold text-[#949BA4] tracking-wide">
                    Realms
                  </span>
                  <div className="w-8" />
                </div>

                <div className="relative bg-[#121214] aspect-[16/10] w-full overflow-hidden">
                  <video
                    src="/assets/realms-showcase.webm"
                    poster="/assets/realms-showcase-poster.png"
                    autoPlay
                    loop
                    muted
                    playsInline
                    preload="auto"
                    aria-label="Realms live interface showcase"
                    className="w-full h-full object-cover block"
                  />
                </div>
              </div>

              {/* Companion Mobile Phone Frame (real mobile UI capture) */}
              {mobilePreviewLoaded && (
                <div className="hidden sm:flex flex-col w-[148px] h-[264px] rounded-[22px] bg-[#121214] border-[4px] border-[#292E76] shadow-2xl absolute -bottom-4 -right-3 overflow-hidden">
                  <div className="h-4 bg-[#121214] flex items-center justify-center shrink-0">
                    <div className="w-8 h-1 rounded-full bg-[#2B2D31]" />
                  </div>
                  <img
                    src="/assets/realms-mobile-showcase.png"
                    alt="Realms mobile interface"
                    onError={() => setMobilePreviewLoaded(false)}
                    className="w-full flex-1 object-cover object-top"
                  />
                </div>
              )}
            </div>
          </motion.div>
        </div>

        {/* Bottom-Center White Pill Input matching Discord Landing Screenshot */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.38, delay: 0.14 }}
          className="mt-10 sm:mt-12 flex flex-col items-center"
        >
          <form
            onSubmit={(e) => openAuthModal('register', e)}
            className="w-full max-w-[440px] bg-white rounded-2xl p-1.5 pl-5 flex items-center shadow-[0_18px_50px_rgba(0,0,0,0.45)]"
          >
            <input
              type="text"
              value={heroDisplayName}
              onChange={(e) => setHeroDisplayName(e.target.value)}
              placeholder={t(locale, 'enterDisplayName')}
              maxLength={32}
              aria-label={t(locale, 'displayName')}
              className="flex-1 min-w-0 bg-transparent text-[#1E1F22] placeholder-[#5C5F66] text-[15px] font-medium outline-none"
            />
            <button
              type="submit"
              aria-label={t(locale, 'createAccount')}
              className="w-11 h-11 rounded-xl bg-[#5865F2] hover:bg-[#4752C4] text-white flex items-center justify-center shrink-0 transition active:scale-95 shadow-sm"
            >
              <ArrowRight className="w-5 h-5" />
            </button>
          </form>

          <p className="mt-3 text-[11px] text-[#C9CEEF]/85 text-center max-w-[440px]">
            {t(locale, 'termsNotice')}{' '}
            <button
              type="button"
              onClick={() => openAuthModal('login')}
              className="underline text-white hover:text-[#B9C1FF] font-semibold ml-1"
            >
              {t(locale, 'signIn')}
            </button>
          </p>
        </motion.div>
      </main>

      <div className="h-4" />

      {/* Clean Single-Column Light Auth Modal */}
      <AnimatePresence>
        {authModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
            onClick={() => setAuthModal(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[440px] rounded-2xl bg-white text-[#060607] shadow-2xl overflow-hidden relative p-6 sm:p-8"
            >
              <button
                type="button"
                onClick={() => setAuthModal(null)}
                aria-label="Close"
                className="absolute top-3.5 right-3.5 z-10 w-8 h-8 rounded-full text-[#4E5058] hover:bg-black/5 flex items-center justify-center transition"
              >
                <X className="w-4 h-4" />
              </button>

              {authModal === 'username-setup' ? (
                <>
                  <div className="flex flex-col items-center text-center mb-5">
                    <div className="w-11 h-11 rounded-xl bg-[#5865F2] flex items-center justify-center p-2 shadow-sm mb-3">
                      <TransparentLogo
                        src="/assets/aistudio/image_035d7bce.png"
                        alt="Realms"
                        className="w-full h-full object-contain brightness-200"
                      />
                    </div>
                    <h2 className="text-xl font-bold text-[#060607]">
                      {t(locale, 'completeProfileTitle')}
                    </h2>
                    <p className="text-xs text-[#4E5058] mt-1">
                      {t(locale, 'completeProfileDesc')}
                    </p>
                  </div>

                  <form onSubmit={handleCompleteProfile} className="space-y-3.5">
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wide text-[#4E5058] mb-1">
                        {t(locale, 'displayName')} <span className="text-[#ED4245]">*</span>
                      </label>
                      <div className="relative">
                        <User className="w-4 h-4 text-[#80848E] absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={displayName}
                          onChange={(e) => setDisplayName(e.target.value)}
                          placeholder="Alex Smith"
                          maxLength={32}
                          required
                          className="w-full rounded-lg bg-[#E3E5E8] text-[#060607] pl-9 pr-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#5865F2]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wide text-[#4E5058] mb-1">
                        {t(locale, 'username')} <span className="text-[#ED4245]">*</span>
                      </label>
                      <div className="relative">
                        <span className="text-xs font-bold text-[#80848E] absolute left-3 top-1/2 -translate-y-1/2">
                          @
                        </span>
                        <input
                          type="text"
                          value={username}
                          onChange={(e) => setUsername(e.target.value.toLowerCase())}
                          placeholder="alexsmith"
                          autoComplete="username"
                          required
                          className="w-full rounded-lg bg-[#E3E5E8] text-[#060607] pl-8 pr-3 py-2 text-sm font-mono outline-none focus:ring-2 focus:ring-[#5865F2]"
                        />
                      </div>
                      <p className="mt-1 text-[11px] text-[#6D6F78]">{t(locale, 'usernameHint')}</p>
                    </div>

                    {error && (
                      <div className="rounded-lg bg-[#ED4245]/10 border border-[#ED4245]/30 px-3 py-2 text-xs font-medium text-[#C0282B]">
                        {error}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full rounded-lg bg-[#5865F2] hover:bg-[#4752C4] disabled:opacity-60 text-white font-semibold py-2.5 text-sm transition shadow-sm"
                    >
                      {submitting ? '...' : t(locale, 'completeSetup')}
                    </button>
                  </form>
                </>
              ) : (
                <>
                  <div className="flex flex-col items-center text-center mb-6">
                    <div className="w-11 h-11 rounded-xl bg-[#5865F2] flex items-center justify-center p-2 shadow-sm mb-3">
                      <TransparentLogo
                        src="/assets/aistudio/image_035d7bce.png"
                        alt="Realms"
                        className="w-full h-full object-contain brightness-200"
                      />
                    </div>
                    <h2 className="text-xl font-bold text-[#060607]">
                      {modalIntent === 'register'
                        ? locale === 'tr'
                          ? "Realms'e Hoş Geldin!"
                          : 'Welcome to Realms!'
                        : locale === 'tr'
                        ? 'Tekrar Hoş Geldin!'
                        : 'Welcome back!'}
                    </h2>
                    <p className="text-xs text-[#4E5058] mt-1.5 leading-relaxed max-w-[340px]">
                      {t(locale, 'googleAuthHint')}
                    </p>
                  </div>

                  {error && (
                    <div className="mb-4 rounded-lg bg-[#ED4245]/10 border border-[#ED4245]/30 px-3 py-2 text-xs font-medium text-[#C0282B]">
                      {error}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleGoogleContinue}
                    disabled={submitting}
                    className="w-full rounded-xl bg-[#F2F3F5] hover:bg-[#E3E5E8] border border-[#D4D7DD] text-[#060607] font-semibold py-3 px-4 text-sm flex items-center justify-center gap-2.5 transition shadow-xs disabled:opacity-60"
                  >
                    <GoogleMark />
                    <span>{submitting ? '...' : t(locale, 'continueWithGoogle')}</span>
                  </button>
                </>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
