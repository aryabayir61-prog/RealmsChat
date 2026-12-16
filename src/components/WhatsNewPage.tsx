import { useEffect, useMemo, useRef, useState } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import { ArrowLeft, ArrowRight, ChevronDown, ChevronUp, Database, Play, Sparkles, Volume2 } from 'lucide-react';
import {
  DEFAULT_WHATSNEW_RELEASE,
  WHATSNEW_ADMIN_EMAIL,
  WHATSNEW_DEFAULT_VOICE,
} from '../shared/whatsnewData';
import type { LocaleCode, WhatsNewClip, WhatsNewRelease } from '../shared/types';
import { api } from '../utils/api';
import { t } from '../utils/i18n';
import { soundEngine } from '../utils/soundEngine';
import { TransparentLogo } from './TransparentLogo';
import { WhatsNewReel } from './WhatsNewReel';

interface WhatsNewPageProps {
  locale: LocaleCode;
  fbUser: FirebaseUser | null;
  isSignedIn: boolean;
  onToggleLocale: () => void;
  onNavigateHome: () => void;
}

const AVAILABLE_VOICES = ['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr'] as const;

export function WhatsNewPage({
  locale,
  fbUser,
  isSignedIn,
  onToggleLocale,
  onNavigateHome,
}: WhatsNewPageProps) {
  const [release, setRelease] = useState<WhatsNewRelease>(DEFAULT_WHATSNEW_RELEASE);
  const [fromDatabase, setFromDatabase] = useState(false);
  const [dbLoaded, setDbLoaded] = useState(false);

  const [activeSceneIdx, setActiveSceneIdx] = useState(0);
  const [playSignal, setPlaySignal] = useState(0);

  const [adminOpen, setAdminOpen] = useState(false);
  const [draftChapters, setDraftChapters] = useState<WhatsNewClip[]>(DEFAULT_WHATSNEW_RELEASE.chapters);
  const [selectedVoice, setSelectedVoice] = useState<string>(WHATSNEW_DEFAULT_VOICE);
  const [synthesizing, setSynthesizing] = useState(false);
  const [savingOnly, setSavingOnly] = useState(false);
  const [adminProgress, setAdminProgress] = useState<string | null>(null);
  const [adminError, setAdminError] = useState<string | null>(null);

  const playerSectionRef = useRef<HTMLElement | null>(null);
  const autoSeededRef = useRef(false);

  const isAdmin = useMemo(
    () =>
      Boolean(
        fbUser?.emailVerified &&
          fbUser.email &&
          fbUser.email.toLowerCase() === WHATSNEW_ADMIN_EMAIL.toLowerCase()
      ),
    [fbUser]
  );

  // Subscribe live to Firestore /whatsnew/latest + /clips
  useEffect(() => {
    const unsub = api.subscribeWhatsNewShowcase(({ release: nextRelease, fromDatabase: isDb }) => {
      setRelease(nextRelease);
      setFromDatabase(isDb);
      setDbLoaded(true);
    });
    return unsub;
  }, []);

  // Keep draft edits synced when DB data arrives if admin isn't actively synthesizing
  useEffect(() => {
    if (!synthesizing && !savingOnly) {
      setDraftChapters(release.chapters);
      setSelectedVoice(release.voice || WHATSNEW_DEFAULT_VOICE);
    }
  }, [release, synthesizing, savingOnly]);

  // One-time silent publish from verified admin if Firestore doesn't have the release yet
  useEffect(() => {
    if (!isAdmin || !dbLoaded || fromDatabase || autoSeededRef.current) return;
    autoSeededRef.current = true;
    void api.saveWhatsNewShowcase(DEFAULT_WHATSNEW_RELEASE).catch((err) => {
      console.error('WhatsNew initial DB sync failed:', err);
    });
  }, [isAdmin, dbLoaded, fromDatabase]);

  const handleWatchChapter = (index: number) => {
    soundEngine.playUiTick();
    setActiveSceneIdx(index);
    setPlaySignal((n) => n + 1);
    playerSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handleRegenerateAndPublish = async () => {
    if (!isAdmin || synthesizing) return;
    setAdminError(null);
    setSynthesizing(true);
    try {
      const updatedClips: WhatsNewClip[] = [];
      for (let i = 0; i < draftChapters.length; i++) {
        const ch = draftChapters[i];
        const scriptText = (locale === 'tr' ? ch.narrationTr : ch.narrationEn).trim();
        setAdminProgress(
          locale === 'tr'
            ? `Gemini TTS seslendiriliyor (${i + 1}/${draftChapters.length})...`
            : `Synthesizing Gemini TTS (${i + 1}/${draftChapters.length})...`
        );
        const generated = await api.generateWhatsNewVoiceClip({
          text: scriptText,
          voice: selectedVoice,
          language: locale === 'tr' ? 'tr-TR' : 'en-US',
        });
        updatedClips.push({
          ...ch,
          voice: selectedVoice,
          mimeType: generated.mimeType,
          audioBase64: generated.audioBase64,
          durationSec: generated.durationSec,
        });
      }

      setAdminProgress(
        locale === 'tr'
          ? 'Sesler ve bölümler Firestore veritabanına kaydediliyor...'
          : 'Saving voice clips and chapters to Firestore...'
      );

      const saved = await api.saveWhatsNewShowcase({
        ...release,
        voice: selectedVoice,
        chapters: updatedClips,
        updatedAt: Date.now(),
      });
      setRelease(saved);
      setFromDatabase(true);
      setAdminProgress(
        locale === 'tr'
          ? 'Tamamlandı! Yeni Gemini TTS seslendirmeleri veritabanında yayında.'
          : 'Done! New Gemini TTS voiceovers are now live in the database.'
      );
    } catch (err) {
      setAdminError(err instanceof Error ? err.message : 'TTS sync failed.');
      setAdminProgress(null);
    } finally {
      setSynthesizing(false);
    }
  };

  const handleSaveTextOnlyToDb = async () => {
    if (!isAdmin || savingOnly || synthesizing) return;
    setAdminError(null);
    setSavingOnly(true);
    try {
      setAdminProgress(
        locale === 'tr'
          ? 'Veritabanı kaydı güncelleniyor...'
          : 'Updating database release...'
      );
      const saved = await api.saveWhatsNewShowcase({
        ...release,
        voice: selectedVoice,
        chapters: draftChapters,
        updatedAt: Date.now(),
      });
      setRelease(saved);
      setFromDatabase(true);
      setAdminProgress(
        locale === 'tr'
          ? 'Bölümler ve ses dosyaları Firestore veritabanında güncellendi.'
          : 'Chapters and audio clips updated in Firestore.'
      );
    } catch (err) {
      setAdminError(err instanceof Error ? err.message : 'Database save failed.');
      setAdminProgress(null);
    } finally {
      setSavingOnly(false);
    }
  };

  const pageTitle = locale === 'tr' ? release.titleTr : release.titleEn;
  const pageSubtitle = locale === 'tr' ? release.subtitleTr : release.subtitleEn;
  const publishedLabel = locale === 'tr' ? release.publishedLabelTr : release.publishedLabelEn;

  return (
    <div className="h-full w-full overflow-y-auto overflow-x-hidden bg-[#0C0C10] text-[#F2F3F5] dc-scroll">
      {/* Three-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-40 bg-[#0C0C10]/90 backdrop-blur-md border-b border-[#22222A]">
        <div className="max-w-[1160px] mx-auto px-6 md:px-10 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Title */}
          <button
            type="button"
            onClick={() => {
              soundEngine.playUiTick();
              onNavigateHome();
            }}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5865F2] rounded-md"
          >
            <TransparentLogo
              src="/assets/aistudio/image_035d7bce.png"
              alt="Realms"
              className="w-7 h-7 object-contain brightness-150"
            />
            <span className="text-lg font-extrabold tracking-tight text-white font-['Archivo']">
              Realms
            </span>
          </button>

          {/* Zone 2: Concise Single-Line Navigation Links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#B5BAC1]">
            <a
              href="#vitrin"
              className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              {locale === 'tr' ? 'Video Vitrin' : 'Video Showcase'}
            </a>
            <a
              href="#yenilikler"
              className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              {locale === 'tr' ? 'Yenilik Notları' : 'Release Notes'}
            </a>
            <button
              type="button"
              onClick={() => {
                soundEngine.playUiTick();
                onToggleLocale();
              }}
              className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {locale === 'tr' ? 'English' : 'Türkçe'}
            </button>
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => {
                soundEngine.playUiTick();
                onNavigateHome();
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#5865F2] hover:bg-[#4752C4] text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 shadow-sm cursor-pointer"
            >
              {isSignedIn ? (
                <>
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>{t(locale, 'backToRealms')}</span>
                </>
              ) : (
                <>
                  <span>{t(locale, 'signIn')}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-[1160px] mx-auto px-6 md:px-10 py-10 md:py-14 space-y-14">
        {/* Editorial Hero Header */}
        <section className="space-y-4 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#949BA4] tabular-nums">
            <span>{publishedLabel}</span>
            <span aria-hidden="true">·</span>
            <span>
              {release.chapters.length} {locale === 'tr' ? 'Bölüm' : 'Chapters'}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {fromDatabase
                ? locale === 'tr'
                  ? 'Veritabanından Senkronize'
                  : 'Synced from Database'
                : locale === 'tr'
                ? 'Hazır Vitrin'
                : 'Ready Showcase'}
            </span>
          </div>

          <h1
            className="text-3xl sm:text-5xl font-black tracking-tight text-white leading-[1.08] font-['Archivo']"
            style={{ textWrap: 'balance' }}
          >
            {pageTitle}
          </h1>

          <p className="text-[15px] sm:text-base text-[#C4C9D4] leading-relaxed max-w-2xl">
            {pageSubtitle}
          </p>

          <div className="flex md:hidden items-center gap-4 pt-1 text-xs font-medium text-[#B5BAC1]">
            <button
              type="button"
              onClick={onToggleLocale}
              className="underline underline-offset-4 hover:text-white"
            >
              {locale === 'tr' ? 'English' : 'Türkçe'}
            </button>
            <a href="#yenilikler" className="underline underline-offset-4 hover:text-white">
              {locale === 'tr' ? 'Tüm Yenilikler' : 'All Updates'}
            </a>
          </div>
        </section>

        {/* Dominant 16:9 Synchronized Video Showcase */}
        <section id="vitrin" ref={playerSectionRef} className="space-y-4">
          <div className="rounded-xl border border-[#27272F] bg-[#121216] p-2 sm:p-3 shadow-[0_24px_70px_rgba(0,0,0,0.55)]">
            <WhatsNewReel
              locale={locale}
              chapters={release.chapters}
              activeSceneIdx={activeSceneIdx}
              playSignal={playSignal}
              onSceneChange={setActiveSceneIdx}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#949BA4] px-1">
            <span>
              {locale === 'tr'
                ? 'Videodaki tüm menüler, modallar, DM kilitleri ve sohbet akışı gerçek Realms bileşenleriyle canlı oluşturulur.'
                : 'Every menu, modal, DM lock, and chat view inside this showcase runs on live Realms components.'}
            </span>
            <span className="tabular-nums text-[#B5BAC1]">
              {locale === 'tr'
                ? `Aktif Bölüm: 0${activeSceneIdx + 1} / 0${release.chapters.length}`
                : `Active Chapter: 0${activeSceneIdx + 1} / 0${release.chapters.length}`}
            </span>
          </div>
        </section>

        {/* Verified Admin Studio: Gemini TTS Synthesis & Firestore Sync */}
        {isAdmin && (
          <section className="rounded-xl border border-[#2A2A35] bg-[#14141A] overflow-hidden">
            <button
              type="button"
              onClick={() => setAdminOpen((o) => !o)}
              className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left hover:bg-[#191922] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Volume2 className="w-4 h-4 text-[#818CF8] shrink-0" />
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-white truncate">
                    {locale === 'tr'
                      ? 'Gemini TTS Seslendirme ve Veritabanı Yönetimi'
                      : 'Gemini TTS Narration & Database Studio'}
                  </div>
                  <div className="text-xs text-[#949BA4] truncate">
                    {locale === 'tr'
                      ? 'Bölüm seslendirmelerini Gemini TTS ile yeniden oluşturup Firestore /whatsnew koleksiyonuna kaydedin.'
                      : 'Synthesize chapter narrations with Gemini TTS and publish directly to Firestore /whatsnew.'}
                  </div>
                </div>
              </div>
              {adminOpen ? (
                <ChevronUp className="w-4 h-4 text-[#949BA4] shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 text-[#949BA4] shrink-0" />
              )}
            </button>

            {adminOpen && (
              <div className="px-5 pb-5 pt-2 border-t border-[#22222C] space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="flex items-center gap-2.5 text-xs text-[#C4C9D4]">
                    <span>{locale === 'tr' ? 'Seslendirmen:' : 'Voice:'}</span>
                    <select
                      value={selectedVoice}
                      onChange={(e) => setSelectedVoice(e.target.value)}
                      disabled={synthesizing || savingOnly}
                      className="rounded-lg bg-[#1E1E26] border border-[#2E2E3A] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#5865F2]"
                    >
                      {AVAILABLE_VOICES.map((v) => (
                        <option key={v} value={v}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </label>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={handleSaveTextOnlyToDb}
                      disabled={synthesizing || savingOnly}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#323240] bg-[#1C1C24] hover:bg-[#24242F] disabled:opacity-50 text-xs font-medium text-[#E0E3EB] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Database className="w-3.5 h-3.5" />
                      <span>
                        {locale === 'tr'
                          ? 'Mevcut Seslerle Veritabanına Kaydet'
                          : 'Save Current Clips to Database'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={handleRegenerateAndPublish}
                      disabled={synthesizing || savingOnly}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#5865F2] hover:bg-[#4752C4] disabled:opacity-50 text-xs font-semibold text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>
                        {synthesizing
                          ? locale === 'tr'
                            ? 'Seslendiriliyor...'
                            : 'Synthesizing...'
                          : locale === 'tr'
                          ? 'Gemini TTS ile Seslendir & Veritabanına Kaydet'
                          : 'Synthesize Gemini TTS & Save to DB'}
                      </span>
                    </button>
                  </div>
                </div>

                {adminProgress && (
                  <div className="rounded-lg bg-[#5865F2]/10 border border-[#5865F2]/30 px-3.5 py-2 text-xs text-[#C7D2FE]">
                    {adminProgress}
                  </div>
                )}

                {adminError && (
                  <div className="rounded-lg bg-[#ED4245]/10 border border-[#ED4245]/30 px-3.5 py-2 text-xs text-[#FCA5A5]">
                    {adminError}
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {draftChapters.map((ch, idx) => (
                    <div
                      key={ch.id}
                      className="rounded-lg border border-[#24242E] bg-[#101014] p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#DBDEE1]">
                        <span className="truncate">
                          0{ch.order}. {locale === 'tr' ? ch.titleTr : ch.titleEn}
                        </span>
                        <span className="text-[11px] font-normal text-[#80848E] tabular-nums shrink-0">
                          {ch.durationSec.toFixed(1)}s
                        </span>
                      </div>
                      <textarea
                        rows={2}
                        maxLength={480}
                        disabled={synthesizing || savingOnly}
                        value={locale === 'tr' ? ch.narrationTr : ch.narrationEn}
                        onChange={(e) => {
                          const val = e.target.value;
                          setDraftChapters((prev) =>
                            prev.map((item, itemIdx) =>
                              itemIdx === idx
                                ? locale === 'tr'
                                  ? { ...item, narrationTr: val }
                                  : { ...item, narrationEn: val }
                                : item
                            )
                          );
                        }}
                        className="w-full rounded-md bg-[#18181F] border border-[#282834] px-2.5 py-1.5 text-xs text-[#E3E5E8] outline-none focus:border-[#5865F2] resize-none"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {/* Medium-Length Release Notes Grid */}
        <section id="yenilikler" className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-[#22222A] pb-4">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                {locale === 'tr'
                  ? 'Güncellemede Neler Değişti?'
                  : "What's Included in This Update?"}
              </h2>
              <p className="text-sm text-[#949BA4] mt-1">
                {locale === 'tr'
                  ? 'Her özelliği açıklamasıyla okuyabilir veya tek tıkla videodaki ilgili sahneye atlayabilirsiniz.'
                  : 'Read each feature breakdown below or jump straight to its live demonstration in the showcase.'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {release.chapters.map((chapter, idx) => {
              const isActive = idx === activeSceneIdx;
              const title = locale === 'tr' ? chapter.titleTr : chapter.titleEn;
              const summary = locale === 'tr' ? chapter.summaryTr : chapter.summaryEn;
              const highlights = locale === 'tr' ? chapter.highlightsTr : chapter.highlightsEn;
              const spanClass = idx === 0 ? 'lg:col-span-2' : '';

              return (
                <article
                  key={chapter.id}
                  className={`${spanClass} rounded-xl border p-6 sm:p-7 transition-colors flex flex-col justify-between gap-5 ${
                    isActive
                      ? 'border-[#5865F2] bg-[#161722]'
                      : 'border-[#25252E] bg-[#131318] hover:border-[#343442]'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-4 text-xs text-[#949BA4] tabular-nums">
                      <span>
                        0{chapter.order}
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        {Math.round(chapter.durationSec)} {locale === 'tr' ? 'sn' : 'sec'}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleWatchChapter(idx)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#20212B] hover:bg-[#5865F2] text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Play className="w-3 h-3 fill-current" />
                        <span>{t(locale, 'watchInVideo')}</span>
                      </button>
                    </div>

                    <h3 className="text-lg sm:text-xl font-bold text-white leading-snug">
                      0{chapter.order}. {title}
                    </h3>

                    <p className="text-sm sm:text-[15px] text-[#C4C9D4] leading-relaxed max-w-[75ch]">
                      {summary}
                    </p>
                  </div>

                  <ul className="space-y-1.5 pt-3 border-t border-[#22222B]">
                    {highlights.map((item, hIdx) => (
                      <li key={hIdx} className="text-xs sm:text-[13px] text-[#A9B0BC] flex items-start gap-2">
                        <span className="text-[#7983F5] shrink-0" aria-hidden="true">–</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </article>
              );
            })}
          </div>
        </section>

        {/* Closing Conversion Banner */}
        <section className="rounded-xl border border-[#262632] bg-[#14141B] p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
              {locale === 'tr'
                ? 'Sohbet Sarmıyorsa. Realms.'
                : 'When chat feels quiet. Realms.'}
            </h2>
            <p className="text-sm text-[#949BA4] max-w-xl">
              {locale === 'tr'
                ? 'Kendi sunucunu kur, rollerini ayarla, arkadaşlarınla anında sohbet etmeye başla.'
                : 'Launch your server, tailor your roles, and start chatting in real time.'}
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              soundEngine.playUiTick();
              onNavigateHome();
            }}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#5865F2] hover:bg-[#4752C4] text-sm font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>{isSignedIn ? t(locale, 'backToRealms') : t(locale, 'signIn')}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-[#1D1D24] py-8 px-6 md:px-10">
        <div className="max-w-[1160px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#80848E]">
          <span>Realms · {publishedLabel}</span>
          <div className="flex items-center gap-5">
            <a href="#vitrin" className="hover:text-white transition-colors">
              {locale === 'tr' ? 'Vitrin' : 'Showcase'}
            </a>
            <button
              type="button"
              onClick={onNavigateHome}
              className="hover:text-white transition-colors cursor-pointer"
            >
              {isSignedIn ? t(locale, 'backToRealms') : t(locale, 'signIn')}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
