import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Search,
  Share2,
  X,
} from 'lucide-react';
import type { LocaleCode } from '../shared/types';
import {
  WHATSNEW_ARTICLES,
  getLocalizedText,
  getWhatsNewArticleById,
  type WhatsNewArticle,
  type WhatsNewArticleId,
  type WhatsNewCategoryKey,
} from '../shared/whatsnewArticles';
import { ArticleLoopDemo } from './ArticleLoopDemo';
import { TransparentLogo } from './TransparentLogo';

interface WhatsNewPageProps {
  locale: LocaleCode;
  fbUser?: FirebaseUser | null;
  isSignedIn: boolean;
  onToggleLocale: () => void;
  onNavigateHome: () => void;
}

const EASE_EDITORIAL: [number, number, number, number] = [0.16, 1, 0.3, 1];

function readArticleIdFromUrl(): WhatsNewArticleId | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const id = params.get('article');
    if (id && getWhatsNewArticleById(id)) {
      return id as WhatsNewArticleId;
    }
  } catch {
    // Ignore URL parsing issues
  }
  return null;
}

function ArticleCoverArt({
  article,
  variant = 'card',
  ambientPlaying = true,
}: {
  article: WhatsNewArticle;
  variant?: 'hero-carousel' | 'card' | 'article-banner';
  ambientPlaying?: boolean;
}) {
  const showWordmark = variant !== 'card';
  const id = article.id;

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none ${
        ambientPlaying ? 'wn-ambient-running' : 'wn-ambient-paused'
      }`}
    >
      {/* 1. Server Architecture: Deep Violet Obsidian Glass Layers */}
      {id === 'server-architecture' && (
        <div className="relative w-full h-full bg-[#100B22]">
          <div
            className="absolute inset-0 opacity-95"
            style={{
              background:
                'radial-gradient(circle at 72% 28%, rgba(167,139,250,0.42), transparent 52%), radial-gradient(circle at 22% 80%, rgba(109,40,217,0.48), transparent 58%), linear-gradient(135deg, #0D081C 0%, #1F1247 55%, #120D28 100%)',
            }}
          />
          <div
            className={`absolute -right-10 -top-12 w-[66%] aspect-square rounded-[44px] border border-[#C4B5FD]/25 bg-gradient-to-br from-[#7C3AED]/30 via-[#4C1D95]/20 to-transparent backdrop-blur-sm rotate-12 transition-transform duration-700 ${
              ambientPlaying ? 'animate-[wnFloatSlow_11s_ease-in-out_infinite]' : ''
            }`}
          />
          <div
            className={`absolute left-[14%] bottom-[-18%] w-[52%] aspect-[4/3] rounded-[32px] border border-white/12 bg-gradient-to-tr from-[#2E1065]/65 to-[#8B5CF6]/20 -rotate-6 ${
              ambientPlaying ? 'animate-[wnFloatReverse_13s_ease-in-out_infinite]' : ''
            }`}
          />
          {/* Subtle architectural channel rails */}
          <div className="absolute inset-0 flex items-center justify-center px-10">
            <div className="w-full max-w-[440px] space-y-3 opacity-80">
              <div className="h-2.5 w-24 rounded-full bg-[#DDD6FE]/40" />
              <div className="grid grid-cols-3 gap-3">
                <div className="h-14 rounded-xl border border-[#C4B5FD]/25 bg-[#1B123C]/70" />
                <div className="h-14 rounded-xl border border-[#C4B5FD]/40 bg-[#4C1D95]/55" />
                <div className="h-14 rounded-xl border border-[#C4B5FD]/20 bg-[#1B123C]/50" />
              </div>
              <div className="h-10 rounded-xl border border-white/10 bg-white/[0.04]" />
            </div>
          </div>
          {showWordmark && (
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="text-center px-6 py-3 rounded-2xl bg-[#0D091B]/55 backdrop-blur-md border border-[#C4B5FD]/20 shadow-2xl">
                <p className="text-[28px] md:text-[38px] font-semibold tracking-[-0.03em] text-white">
                  Realms Mimari
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 2. Roles & Permissions: Luminous Amethyst Shield & Concentric Hierarchy */}
      {id === 'roles-and-permissions' && (
        <div className="relative w-full h-full bg-[#090B1C]">
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 48%, rgba(139,92,246,0.48), rgba(49,46,129,0.32) 45%, #070812 80%)',
            }}
          />
          {/* Concentric sculpted shield arcs inspired by metallic shield aesthetic in Realms purple */}
          <svg
            viewBox="0 0 800 500"
            className={`absolute inset-0 w-full h-full ${
              ambientPlaying ? 'animate-[wnBreath_9s_ease-in-out_infinite]' : ''
            }`}
            preserveAspectRatio="xMidYMid slice"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="shieldGlow" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#DDD6FE" stopOpacity="0.6" />
                <stop offset="50%" stopColor="#8B5CF6" stopOpacity="0.32" />
                <stop offset="100%" stopColor="#312E81" stopOpacity="0.1" />
              </linearGradient>
            </defs>
            <path
              d="M400 42 L610 112 V248 C610 364 514 434 400 472 C286 434 190 364 190 248 V112 Z"
              fill="url(#shieldGlow)"
              stroke="#C4B5FD"
              strokeOpacity="0.4"
              strokeWidth="2.5"
            />
            <path
              d="M400 84 L568 140 V244 C568 336 491 394 400 426 C309 394 232 336 232 244 V140 Z"
              fill="#141132"
              fillOpacity="0.58"
              stroke="#A78BFA"
              strokeOpacity="0.45"
              strokeWidth="2"
            />
            <path
              d="M400 132 L522 174 V242 C522 308 466 352 400 376 C334 352 278 308 278 242 V174 Z"
              fill="#5B21B6"
              fillOpacity="0.36"
              stroke="#DDD6FE"
              strokeOpacity="0.38"
              strokeWidth="1.5"
            />
          </svg>
          {showWordmark && (
            <div className="absolute inset-0 flex items-center justify-center px-6">
              <p className="text-[28px] md:text-[40px] font-semibold tracking-[-0.03em] text-white drop-shadow-[0_6px_28px_rgba(0,0,0,0.65)]">
                Roller & İzinler
              </p>
            </div>
          )}
        </div>
      )}

      {/* 3. Verified DM Gate: Luminous Alabaster-Lavender Mist Surface (Light-Contrast Card) */}
      {id === 'verified-dm-gate' && (
        <div className="relative w-full h-full bg-[#F5F3FF]">
          <div
            className={`absolute inset-0 ${
              ambientPlaying ? 'animate-[wnFloatSlow_12s_ease-in-out_infinite]' : ''
            }`}
            style={{
              background:
                'radial-gradient(circle at 22% 25%, rgba(196,181,253,0.9), transparent 52%), radial-gradient(circle at 78% 72%, rgba(167,139,250,0.72), transparent 54%), radial-gradient(circle at 60% 20%, rgba(129,140,248,0.52), transparent 48%), linear-gradient(140deg, #FAF8FF 0%, #EDE9FE 52%, #E0E7FF 100%)',
            }}
          />
          {/* Subtle dot grid matching editorial light panel */}
          <div
            className="absolute inset-0 opacity-30"
            style={{
              backgroundImage: 'radial-gradient(#4C1D95 1.4px, transparent 1.4px)',
              backgroundSize: '38px 38px',
            }}
          />
          <div className="absolute inset-0 flex items-center justify-center px-6">
            {showWordmark ? (
              <p className="text-[32px] md:text-[44px] font-semibold tracking-[-0.035em] text-[#1A1333]">
                Güvenli DM
              </p>
            ) : (
              <div className="flex items-center gap-3">
                <span className="w-12 h-12 rounded-2xl border border-[#5B21B6]/25 bg-white/60 backdrop-blur-md shadow-lg" />
                <span className="w-20 h-3 rounded-full bg-[#4C1D95]/25" />
              </div>
            )}
          </div>
        </div>
      )}

      {/* 4. Group Chats & Shortcuts: Obsidian-Plum Keyboard & Orbital Nodes */}
      {id === 'group-chats-and-shortcuts' && (
        <div className="relative w-full h-full bg-[#130C24]">
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 76% 30%, rgba(236,72,153,0.34), transparent 48%), radial-gradient(circle at 26% 68%, rgba(124,58,237,0.56), transparent 56%), linear-gradient(145deg, #0D0818 0%, #1F1240 60%, #140D2A 100%)',
            }}
          />
          <svg
            viewBox="0 0 800 500"
            className={`absolute inset-0 w-full h-full opacity-75 ${
              ambientPlaying ? 'animate-[wnFloatReverse_14s_ease-in-out_infinite]' : ''
            }`}
            preserveAspectRatio="xMidYMid slice"
            aria-hidden="true"
          >
            <ellipse
              cx="400"
              cy="250"
              rx="280"
              ry="130"
              transform="rotate(-14 400 250)"
              fill="none"
              stroke="#C4B5FD"
              strokeOpacity="0.32"
              strokeWidth="2"
            />
            <ellipse
              cx="400"
              cy="250"
              rx="210"
              ry="92"
              transform="rotate(11 400 250)"
              fill="none"
              stroke="#F0ABFC"
              strokeOpacity="0.28"
              strokeWidth="1.5"
            />
          </svg>
          <div className="absolute inset-0 flex items-center justify-center px-6">
            {showWordmark ? (
              <div className="flex flex-col items-center gap-3">
                <div className="flex items-center gap-2 text-sm font-mono text-[#DDD6FE] opacity-90">
                  <span className="px-3 py-1 rounded-lg bg-[#1C1435]/90 border border-[#C4B5FD]/30 shadow">
                    Ctrl
                  </span>
                  <span>+</span>
                  <span className="px-3 py-1 rounded-lg bg-[#1C1435]/90 border border-[#C4B5FD]/30 shadow">
                    K
                  </span>
                </div>
                <p className="text-[28px] md:text-[38px] font-semibold tracking-[-0.03em] text-white text-center">
                  Grup & Hızlı Geçiş
                </p>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-sm font-mono text-white">
                <span className="px-3 py-1.5 rounded-lg bg-white/10 border border-white/25 backdrop-blur-md">
                  Ctrl
                </span>
                <span className="text-[#C4B5FD]">+</span>
                <span className="px-3 py-1.5 rounded-lg bg-white/10 border border-white/25 backdrop-blur-md">
                  K
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 5. Profiles & Sound Packs: Acoustic Violet Wave & Glass Contour */}
      {id === 'profiles-and-soundpacks' && (
        <div className="relative w-full h-full bg-[#120F21]">
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 30% 35%, rgba(167,139,250,0.44), transparent 54%), radial-gradient(circle at 75% 75%, rgba(99,102,241,0.38), transparent 52%), linear-gradient(155deg, #0B0A16 0%, #26164E 55%, #16132E 100%)',
            }}
          />
          <div className="absolute inset-0 flex items-center justify-center gap-3 px-8 opacity-85">
            {[28, 54, 86, 46, 96, 62, 34, 72, 42].map((h, idx) => (
              <span
                key={idx}
                className={`w-2.5 rounded-full bg-gradient-to-b from-[#DDD6FE] to-[#7C3AED] ${
                  ambientPlaying ? 'animate-[wnWave_3.6s_ease-in-out_infinite]' : ''
                }`}
                style={{
                  height: `${h}%`,
                  maxHeight: showWordmark ? '170px' : '90px',
                  animationDelay: `${idx * 0.16}s`,
                  opacity: showWordmark ? 0.36 : 0.72,
                }}
              />
            ))}
          </div>
          {showWordmark && (
            <div className="absolute inset-0 flex items-center justify-center px-6">
              <p className="text-[28px] md:text-[38px] font-semibold tracking-[-0.03em] text-white drop-shadow-[0_8px_24px_rgba(0,0,0,0.65)]">
                Profil & Ses Paketleri
              </p>
            </div>
          )}
        </div>
      )}

      {/* 6. Realms Manifesto: Pure Deep Violet Prism & Zero-Paywall Horizon */}
      {id === 'realms-manifesto' && (
        <div className="relative w-full h-full bg-[#0E091E]">
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 28%, rgba(196,181,253,0.44), transparent 52%), radial-gradient(circle at 20% 85%, rgba(124,58,237,0.52), transparent 54%), radial-gradient(circle at 82% 80%, rgba(168,85,247,0.34), transparent 50%), linear-gradient(150deg, #0A0716 0%, #221149 56%, #120B26 100%)',
            }}
          />
          <div
            className="absolute inset-x-[14%] top-[20%] bottom-[20%] rounded-[28px] border border-[#DDD6FE]/25 bg-white/[0.03] backdrop-blur-sm animate-[wnFloatSlow_12s_ease-in-out_infinite]"
          />
          <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
            {showWordmark ? (
              <>
                <p className="text-[13px] font-medium tracking-[0.14em] uppercase text-[#C4B5FD] mb-2">
                  Realms Manifestosu
                </p>
                <p className="text-[28px] md:text-[40px] font-semibold tracking-[-0.03em] text-white drop-shadow-[0_8px_28px_rgba(0,0,0,0.65)]">
                  Sıfır Paywall. Sıfır Rozet.
                </p>
              </>
            ) : (
              <div className="flex items-center gap-3">
                <span className="h-2.5 w-16 rounded-full bg-[#DDD6FE]/70" />
                <span className="h-2.5 w-10 rounded-full bg-[#8B5CF6]/70" />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function WhatsNewPage({
  locale,
  isSignedIn,
  onToggleLocale,
  onNavigateHome,
}: WhatsNewPageProps) {
  const isTr = locale === 'tr';

  const [selectedArticleId, setSelectedArticleId] = useState<WhatsNewArticleId | null>(() =>
    readArticleIdFromUrl()
  );
  const [heroIndex, setHeroIndex] = useState(0);
  const [categoryFilter, setCategoryFilter] = useState<'all' | WhatsNewCategoryKey>('all');
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Reader state
  const [tocOpen, setTocOpen] = useState(true);
  const [activeSectionId, setActiveSectionId] = useState<string>('');
  const [scrollProgress, setScrollProgress] = useState(0);
  const [scrolledPastHeader, setScrolledPastHeader] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const scrollerRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const articlesGridRef = useRef<HTMLElement>(null);

  const activeArticle = useMemo(
    () => (selectedArticleId ? getWhatsNewArticleById(selectedArticleId) ?? null : null),
    [selectedArticleId]
  );

  // Sync URL query param (?article=...) cleanly without full reload
  const openArticle = useCallback((id: WhatsNewArticleId) => {
    setSelectedArticleId(id);
    setSearchOpen(false);
    setSearchQuery('');
    setMenuOpen(false);
    try {
      const nextUrl = `/whatsnew?article=${encodeURIComponent(id)}`;
      window.history.pushState({ article: id }, '', nextUrl);
    } catch {
      // Ignore history restrictions
    }
    scrollerRef.current?.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const closeArticleToIndex = useCallback(() => {
    setSelectedArticleId(null);
    setMenuOpen(false);
    try {
      window.history.pushState({}, '', '/whatsnew');
    } catch {
      // Ignore history restrictions
    }
    scrollerRef.current?.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  // Browser back/forward support
  useEffect(() => {
    const onPopState = () => {
      setSelectedArticleId(readArticleIdFromUrl());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Close header dropdown when clicking outside
  useEffect(() => {
    const onDocDown = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocDown);
    return () => document.removeEventListener('mousedown', onDocDown);
  }, []);

  // Reset active TOC section when switching articles
  useEffect(() => {
    if (activeArticle && activeArticle.sections.length > 0) {
      setActiveSectionId(activeArticle.sections[0].id);
      setScrollProgress(0);
      setScrolledPastHeader(false);
    }
  }, [activeArticle]);

  // Reader scroll progress + TOC active-section tracking
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el || !activeArticle) return;

    const handleScroll = () => {
      const maxScroll = Math.max(1, el.scrollHeight - el.clientHeight);
      const pct = Math.max(0, Math.min(100, (el.scrollTop / maxScroll) * 100));
      setScrollProgress(pct);
      setScrolledPastHeader(el.scrollTop > 220);

      // Find section closest to upper reading line
      let currentId = activeArticle.sections[0]?.id ?? '';
      const containerTop = el.getBoundingClientRect().top;
      for (const sec of activeArticle.sections) {
        const node = document.getElementById(`sec-${sec.id}`);
        if (node) {
          const offsetFromTop = node.getBoundingClientRect().top - containerTop;
          if (offsetFromTop <= 170) {
            currentId = sec.id;
          }
        }
      }
      setActiveSectionId(currentId);
    };

    handleScroll();
    el.addEventListener('scroll', handleScroll, { passive: true });
    return () => el.removeEventListener('scroll', handleScroll);
  }, [activeArticle]);

  const scrollToSection = useCallback((sectionId: string) => {
    const node = document.getElementById(`sec-${sectionId}`);
    if (node) {
      node.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  const handleShare = useCallback(() => {
    const url = activeArticle
      ? `${window.location.origin}/whatsnew?article=${encodeURIComponent(activeArticle.id)}`
      : `${window.location.origin}/whatsnew`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 2000);
  }, [activeArticle]);

  const filteredGridArticles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return WHATSNEW_ARTICLES.filter((art) => {
      if (categoryFilter !== 'all' && art.categoryKey !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      const haystack = `${art.titleTr} ${art.titleEn} ${art.deckTr} ${art.deckEn} ${art.categoryTr} ${art.categoryEn}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [categoryFilter, searchQuery]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return WHATSNEW_ARTICLES.filter((art) => {
      const text = `${art.titleTr} ${art.titleEn} ${art.deckTr} ${art.deckEn}`.toLowerCase();
      return text.includes(q);
    });
  }, [searchQuery]);

  const nextArticle = useMemo(() => {
    if (!activeArticle) return WHATSNEW_ARTICLES[0];
    const idx = WHATSNEW_ARTICLES.findIndex((a) => a.id === activeArticle.id);
    return WHATSNEW_ARTICLES[(idx + 1) % WHATSNEW_ARTICLES.length];
  }, [activeArticle]);

  const carouselProgressPct = ((heroIndex + 1) / WHATSNEW_ARTICLES.length) * 100;

  return (
    <div
      ref={scrollerRef}
      className="h-full w-full overflow-y-auto overflow-x-hidden bg-[#0E0E13] text-[#F4F4F8] selection:bg-[#7C3AED]/40 selection:text-white"
    >
      {/* Inline keyframe helpers for calm ambient visuals (GPU transform/opacity only) */}
      <style>{`
        @keyframes wnFloatSlow {
          0%, 100% { transform: translate3d(0, 0, 0) scale(1); }
          50% { transform: translate3d(10px, -12px, 0) scale(1.03); }
        }
        @keyframes wnFloatReverse {
          0%, 100% { transform: translate3d(0, 0, 0); }
          50% { transform: translate3d(-12px, 10px, 0); }
        }
        @keyframes wnBreath {
          0%, 100% { transform: scale(1); opacity: 0.92; }
          50% { transform: scale(1.035); opacity: 1; }
        }
        @keyframes wnWave {
          0%, 100% { transform: scaleY(0.86); }
          50% { transform: scaleY(1.12); }
        }
      `}</style>

      {/* STICKY EDITORIAL TOP NAVIGATION */}
      <header className="sticky top-0 z-40 bg-[#0E0E13]/92 backdrop-blur-md border-b border-white/[0.06]">
        <div className="max-w-[1320px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
          <AnimatePresence mode="wait" initial={false}>
            {/* Reader Scrolled Mode: R Emblem + Article Title + Search & Share */}
            {activeArticle && scrolledPastHeader ? (
              <motion.div
                key="reader-sticky-nav"
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 6 }}
                transition={{ duration: 0.24, ease: EASE_EDITORIAL }}
                className="flex-1 min-w-0 flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <motion.button
                    type="button"
                    onClick={closeArticleToIndex}
                    title={isTr ? 'Tüm Yeniliklere Dön' : 'Back to Updates'}
                    initial={{ scale: 0.72, rotate: -14, opacity: 0 }}
                    animate={{ scale: 1, rotate: 0, opacity: 1 }}
                    whileHover={{ scale: 1.08, rotate: -4 }}
                    whileTap={{ scale: 0.92 }}
                    transition={{ type: 'spring', stiffness: 420, damping: 24 }}
                    className="relative shrink-0 w-9 h-9 rounded-full bg-[#1C1B26] hover:bg-[#2A263D] border border-[#C4B5FD]/15 hover:border-[#A78BFA]/50 flex items-center justify-center transition-colors group"
                  >
                    <TransparentLogo
                      src="/assets/aistudio/image_035d7bce.png"
                      alt="Realms"
                      className="w-5 h-5 object-contain brightness-150 drop-shadow-[0_0_10px_rgba(167,139,250,0.5)]"
                    />
                  </motion.button>

                  <motion.span
                    key={activeArticle.id}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.28, delay: 0.05, ease: EASE_EDITORIAL }}
                    className="text-sm sm:text-[15px] font-medium text-white truncate"
                  >
                    {getLocalizedText(locale, activeArticle.titleTr, activeArticle.titleEn)}
                  </motion.span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <AnimatePresence>
                    {copiedLink && (
                      <motion.span
                        initial={{ opacity: 0, x: 8, scale: 0.95 }}
                        animate={{ opacity: 1, x: 0, scale: 1 }}
                        exit={{ opacity: 0, x: 6, scale: 0.95 }}
                        transition={{ duration: 0.18 }}
                        className="hidden sm:inline-block text-xs font-medium text-[#C4B5FD] pr-1"
                      >
                        {isTr ? 'Kopyalandı' : 'Copied'}
                      </motion.span>
                    )}
                  </AnimatePresence>

                  <motion.button
                    type="button"
                    onClick={() => setSearchOpen((v) => !v)}
                    aria-label={isTr ? 'Yazılarda ara' : 'Search articles'}
                    initial={{ opacity: 0, scale: 0.85, x: 8 }}
                    animate={{ opacity: 1, scale: 1, x: 0 }}
                    whileHover={{ scale: 1.07 }}
                    whileTap={{ scale: 0.92 }}
                    transition={{ duration: 0.22, delay: 0.06, ease: EASE_EDITORIAL }}
                    className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors ${
                      searchOpen
                        ? 'bg-[#7C3AED] text-white'
                        : 'bg-[#1B1B22] hover:bg-[#282736] text-[#E4E4EE]'
                    }`}
                  >
                    {searchOpen ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
                  </motion.button>

                  <motion.button
                    type="button"
                    onClick={handleShare}
                    aria-label={isTr ? 'Yazı bağlantısını paylaş' : 'Share article link'}
                    initial={{ opacity: 0, scale: 0.85, x: 8 }}
                    animate={{ opacity: 1, scale: 1, x: 0 }}
                    whileHover={{ scale: 1.07 }}
                    whileTap={{ scale: 0.92 }}
                    transition={{ duration: 0.22, delay: 0.11, ease: EASE_EDITORIAL }}
                    className="w-9 h-9 rounded-full bg-[#1B1B22] hover:bg-[#282736] text-[#E4E4EE] flex items-center justify-center transition-colors"
                  >
                    <AnimatePresence mode="wait" initial={false}>
                      {copiedLink ? (
                        <motion.span
                          key="copied-icon"
                          initial={{ scale: 0.5, rotate: -20, opacity: 0 }}
                          animate={{ scale: 1, rotate: 0, opacity: 1 }}
                          exit={{ scale: 0.6, opacity: 0 }}
                          transition={{ type: 'spring', stiffness: 500, damping: 22 }}
                        >
                          <Check className="w-4 h-4 text-[#C4B5FD]" />
                        </motion.span>
                      ) : (
                        <motion.span
                          key="share-icon"
                          initial={{ scale: 0.7, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          exit={{ scale: 0.7, opacity: 0 }}
                          transition={{ duration: 0.14 }}
                        >
                          <Share2 className="w-4 h-4" />
                        </motion.span>
                      )}
                    </AnimatePresence>
                  </motion.button>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="main-editorial-nav"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: EASE_EDITORIAL }}
                className="flex-1 min-w-0 flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-6 min-w-0">
                  <button
                    type="button"
                    onClick={closeArticleToIndex}
                    className="flex items-center gap-2.5 text-left shrink-0 group"
                  >
                    <motion.span
                      whileHover={{ rotate: -8, scale: 1.1 }}
                      whileTap={{ scale: 0.94 }}
                      transition={{ type: 'spring', stiffness: 420, damping: 20 }}
                      className="inline-flex items-center justify-center"
                    >
                      <TransparentLogo
                        src="/assets/aistudio/image_035d7bce.png"
                        alt="Realms"
                        className="w-6 h-6 object-contain brightness-150 drop-shadow-[0_0_8px_rgba(167,139,250,0.4)]"
                      />
                    </motion.span>
                    <span className="text-[17px] font-medium tracking-[-0.02em] text-white group-hover:text-[#DDD6FE] transition">
                      {isTr ? 'Realms Yenilikler' : 'News from Realms'}
                    </span>
                  </button>

                  <nav className="hidden md:flex items-center gap-5 text-[13.5px] font-medium text-[#C8C8D4]">
                    <div ref={dropdownRef} className="relative">
                      <button
                        type="button"
                        onClick={() => setMenuOpen((p) => !p)}
                        className="inline-flex items-center gap-1 hover:text-white transition"
                      >
                        <span>{isTr ? 'Özellikler' : 'Features'}</span>
                        <ChevronDown
                          className={`w-3.5 h-3.5 transition-transform duration-200 ${
                            menuOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </button>

                      <AnimatePresence>
                        {menuOpen && (
                          <motion.div
                            initial={{ opacity: 0, y: 8, scale: 0.98 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: 6, scale: 0.98 }}
                            transition={{ duration: 0.18, ease: EASE_EDITORIAL }}
                            className="absolute left-0 top-full mt-3 w-72 rounded-2xl bg-[#181820] border border-[#2B2B38] p-2 shadow-2xl z-50"
                          >
                            {WHATSNEW_ARTICLES.map((item) => (
                              <button
                                key={item.id}
                                type="button"
                                onClick={() => openArticle(item.id)}
                                className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-[#242333] transition"
                              >
                                <p className="text-[11px] font-medium text-[#C4B5FD]">
                                  {getLocalizedText(locale, item.categoryTr, item.categoryEn)}
                                </p>
                                <p className="text-xs font-medium text-white line-clamp-1 mt-0.5">
                                  {getLocalizedText(locale, item.shortTitleTr, item.shortTitleEn)}
                                </p>
                              </button>
                            ))}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        if (activeArticle) closeArticleToIndex();
                        window.setTimeout(() => {
                          articlesGridRef.current?.scrollIntoView({ behavior: 'smooth' });
                        }, 40);
                      }}
                      className="hover:text-white transition"
                    >
                      {isTr ? 'Tüm Yazılar' : 'All Updates'}
                    </button>

                    <button
                      type="button"
                      onClick={onToggleLocale}
                      className="hover:text-white transition uppercase tracking-wide text-xs"
                    >
                      {locale === 'tr' ? 'TR · EN' : 'EN · TR'}
                    </button>
                  </nav>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <motion.button
                    type="button"
                    onClick={() => setSearchOpen((v) => !v)}
                    aria-label={isTr ? 'Ara' : 'Search'}
                    whileHover={{ scale: 1.07 }}
                    whileTap={{ scale: 0.92 }}
                    className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors ${
                      searchOpen
                        ? 'bg-[#7C3AED] text-white'
                        : 'bg-[#1B1B22] hover:bg-[#272732] text-[#E4E4EE]'
                    }`}
                  >
                    {searchOpen ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
                  </motion.button>

                  <motion.button
                    type="button"
                    onClick={onNavigateHome}
                    whileHover={{ scale: 1.03 }}
                    whileTap={{ scale: 0.96 }}
                    className="inline-flex items-center gap-2 rounded-full bg-[#C4B5FD] hover:bg-[#DDD6FE] text-[#1A1035] text-[13px] font-semibold px-4 sm:px-5 py-2 transition-colors"
                  >
                    <span>
                      {isSignedIn
                        ? isTr
                          ? "Realms'e Dön"
                          : 'Open Realms'
                        : isTr
                        ? 'Giriş Yap'
                        : 'Sign In'}
                    </span>
                  </motion.button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Reading Progress Bar on Article View */}
        {activeArticle && (
          <div className="h-[2.5px] w-full bg-white/[0.06]">
            <div
              className="h-full bg-gradient-to-r from-[#7C3AED] via-[#A78BFA] to-[#DDD6FE] transition-[width] duration-100"
              style={{ width: `${scrollProgress}%` }}
            />
          </div>
        )}

        {/* Expandable Quick Search Overlay */}
        <AnimatePresence>
          {searchOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2 }}
              className="border-t border-white/[0.07] bg-[#13131A] overflow-hidden"
            >
              <div className="max-w-[920px] mx-auto px-5 py-4 space-y-3">
                <div className="relative flex items-center">
                  <Search className="w-4 h-4 text-[#9CA3AF] absolute left-3.5" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={
                      isTr
                        ? 'Yazılarda ara: kategori, rol izni, DM kilidi, Ctrl+K...'
                        : 'Search updates: categories, roles, DM gate, Ctrl+K...'
                    }
                    autoFocus
                    className="w-full rounded-xl bg-[#0D0D12] border border-[#2C2B39] focus:border-[#A78BFA] pl-10 pr-4 py-2.5 text-sm text-white outline-none transition"
                  />
                </div>

                {searchQuery.trim().length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    {searchResults.length === 0 ? (
                      <p className="text-xs text-[#9CA3AF] py-2">
                        {isTr ? 'Eşleşen güncelleme yazısı bulunamadı.' : 'No matching articles found.'}
                      </p>
                    ) : (
                      searchResults.map((res) => (
                        <button
                          key={res.id}
                          type="button"
                          onClick={() => openArticle(res.id)}
                          className="text-left p-3 rounded-xl bg-[#1A1A23] hover:bg-[#242334] border border-[#282836] transition"
                        >
                          <p className="text-[11px] font-medium text-[#C4B5FD]">
                            {getLocalizedText(locale, res.categoryTr, res.categoryEn)}
                          </p>
                          <p className="text-sm font-medium text-white mt-0.5 line-clamp-1">
                            {getLocalizedText(locale, res.titleTr, res.titleEn)}
                          </p>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* ================================================================= */}
      {/* VIEW 1: EDITORIAL NEWSROOM INDEX (Screenshots 1-4 in Realms Purple) */}
      {/* ================================================================= */}
      {!activeArticle ? (
        <main className="pb-24">
          {/* Split-Card Horizontal Carousel Hero */}
          <section className="pt-8 sm:pt-10 pb-12 overflow-hidden">
            <div className="max-w-[1320px] mx-auto px-5 sm:px-8">
              <div className="overflow-visible">
                <motion.div
                  className="flex gap-5"
                  animate={{ x: `calc(-${heroIndex} * (min(100%, 1110px) + 20px))` }}
                  transition={{ duration: 0.65, ease: EASE_EDITORIAL }}
                >
                  {WHATSNEW_ARTICLES.map((art, idx) => {
                    const isActive = idx === heroIndex;
                    return (
                      <article
                        key={art.id}
                        onClick={() => {
                          if (!isActive) setHeroIndex(idx);
                        }}
                        className={`shrink-0 w-full max-w-[1110px] grid grid-cols-1 lg:grid-cols-12 gap-3.5 transition-opacity duration-500 ${
                          isActive ? 'opacity-100' : 'opacity-65 cursor-pointer hover:opacity-85'
                        }`}
                      >
                        {/* Left Pastel-Lavender Summary Card */}
                        <div
                          className="lg:col-span-4 rounded-[22px] p-7 sm:p-8 flex flex-col justify-between min-h-[380px] lg:min-h-[470px]"
                          style={{ backgroundColor: art.cardSurface, color: art.cardInk }}
                        >
                          <div className="space-y-4">
                            <p className="text-[13px] font-medium tracking-[0.01em] opacity-85">
                              {getLocalizedText(locale, art.categoryTr, art.categoryEn)}
                            </p>
                            <h1 className="text-[26px] sm:text-[31px] leading-[1.15] font-medium tracking-[-0.025em]">
                              {getLocalizedText(locale, art.shortTitleTr, art.shortTitleEn)}
                            </h1>
                            <p className="text-[14.5px] leading-[1.6] opacity-85">
                              {getLocalizedText(locale, art.deckTr, art.deckEn)}
                            </p>
                          </div>

                          <div className="pt-8 space-y-5">
                            <div className="text-[12.5px] leading-snug opacity-80">
                              <p className="font-semibold">
                                {getLocalizedText(locale, art.authorTr, art.authorEn)}
                              </p>
                              <p>
                                {getLocalizedText(locale, art.dateTr, art.dateEn)} ·{' '}
                                {art.readTimeMin} {isTr ? 'dk okuma' : 'min read'}
                              </p>
                            </div>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openArticle(art.id);
                              }}
                              className="inline-flex items-center gap-2.5 rounded-full border border-current/35 px-5 py-2.5 text-[13.5px] font-medium hover:bg-[#191136] hover:text-white hover:border-[#191136] transition"
                            >
                              <span>{isTr ? 'Yazıyı Oku' : 'Read more'}</span>
                              <ArrowRight className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        {/* Right Atmospheric Visual Showcase Card */}
                        <button
                          type="button"
                          onClick={() => openArticle(art.id)}
                          aria-label={getLocalizedText(locale, art.titleTr, art.titleEn)}
                          className="lg:col-span-8 rounded-[22px] overflow-hidden min-h-[260px] lg:min-h-[470px] border border-white/[0.08] text-left group relative"
                        >
                          <div className="w-full h-full transition-transform duration-700 ease-out group-hover:scale-[1.02]">
                            <ArticleCoverArt article={art} variant="hero-carousel" />
                          </div>
                        </button>
                      </article>
                    );
                  })}
                </motion.div>
              </div>

              {/* Carousel Navigation Arrows + Realms Purple Progress Track */}
              <div className="mt-6 flex items-center gap-5">
                <div className="inline-flex items-center rounded-full bg-[#1C1C23] p-0.5 border border-white/[0.06]">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.88 }}
                    onClick={() =>
                      setHeroIndex(
                        (i) => (i - 1 + WHATSNEW_ARTICLES.length) % WHATSNEW_ARTICLES.length
                      )
                    }
                    aria-label={isTr ? 'Önceki yazı' : 'Previous story'}
                    className="w-9 h-9 rounded-full flex items-center justify-center text-[#C4C4D0] hover:text-white hover:bg-[#2A2A35] transition"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </motion.button>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.88 }}
                    onClick={() => setHeroIndex((i) => (i + 1) % WHATSNEW_ARTICLES.length)}
                    aria-label={isTr ? 'Sonraki yazı' : 'Next story'}
                    className="w-9 h-9 rounded-full flex items-center justify-center text-[#C4C4D0] hover:text-white hover:bg-[#2A2A35] transition"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </motion.button>
                </div>

                <div className="w-56 sm:w-72 h-[2px] bg-[#292935] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#A78BFA] transition-all duration-500 ease-out"
                    style={{ width: `${carouselProgressPct}%` }}
                  />
                </div>
              </div>
            </div>
          </section>

          {/* More Updates Grid */}
          <section
            ref={articlesGridRef}
            className="max-w-[1320px] mx-auto px-5 sm:px-8 pt-6"
          >
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
              <h2 className="text-[28px] sm:text-[32px] font-normal tracking-[-0.02em] text-white">
                {isTr ? 'Tüm Güncelleme Yazıları' : 'More updates'}
              </h2>

              {/* Unboxed plain editorial filter tabs with smooth sliding purple rail */}
              <div className="flex flex-wrap items-center gap-5 text-[13.5px]">
                {(
                  [
                    { key: 'all', tr: 'Tümü', en: 'All' },
                    { key: 'server', tr: 'Sunucu', en: 'Server' },
                    { key: 'roles', tr: 'Roller', en: 'Roles' },
                    { key: 'messaging', tr: 'Mesajlaşma', en: 'Messaging' },
                    { key: 'customization', tr: 'Özelleştirme', en: 'Customization' },
                    { key: 'manifesto', tr: 'Manifesto', en: 'Manifesto' },
                  ] as const
                ).map((tab) => {
                  const active = categoryFilter === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setCategoryFilter(tab.key)}
                      className={`relative pb-1.5 transition-colors ${
                        active
                          ? 'text-[#DDD6FE] font-medium'
                          : 'text-[#9090A2] hover:text-white'
                      }`}
                    >
                      {isTr ? tab.tr : tab.en}
                      {active && (
                        <motion.span
                          layoutId="whatsnewCategoryRail"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-gradient-to-r from-[#7C3AED] to-[#C4B5FD]"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <motion.div layout className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              <AnimatePresence mode="popLayout">
                {filteredGridArticles.map((art, idx) => (
                  <motion.article
                    key={art.id}
                    layout
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.96 }}
                    whileHover={{ y: -4 }}
                    transition={{
                      duration: 0.36,
                      delay: idx * 0.04,
                      ease: EASE_EDITORIAL,
                    }}
                    onClick={() => openArticle(art.id)}
                    className="group rounded-[20px] bg-[#17171E] hover:bg-[#1C1C25] border border-white/[0.06] hover:border-[#A78BFA]/25 overflow-hidden flex flex-col justify-between transition-colors cursor-pointer"
                  >
                    <div>
                      <div className="aspect-[16/10] w-full overflow-hidden">
                        <div className="w-full h-full transition-transform duration-500 ease-out group-hover:scale-[1.03]">
                          <ArticleCoverArt article={art} variant="card" />
                        </div>
                      </div>

                      <div className="p-6 sm:p-7 space-y-3">
                        <p className="text-[12.5px] font-medium text-[#C4B5FD]">
                          {getLocalizedText(locale, art.categoryTr, art.categoryEn)} ·{' '}
                          <span className="text-[#9898AA]">
                            {art.readTimeMin} {isTr ? 'dk' : 'min'}
                          </span>
                        </p>

                        <h3 className="text-[22px] sm:text-[24px] leading-[1.24] font-normal tracking-[-0.02em] text-white group-hover:text-[#EDE9FE] transition">
                          {getLocalizedText(locale, art.shortTitleTr, art.shortTitleEn)}
                        </h3>

                        <p className="text-[14px] leading-[1.6] text-[#A4A4B5] line-clamp-3">
                          {getLocalizedText(locale, art.deckTr, art.deckEn)}
                        </p>
                      </div>
                    </div>

                    <div className="px-6 sm:px-7 pb-7 pt-2">
                      <span className="inline-flex items-center gap-2.5 rounded-full border border-white/25 group-hover:border-[#C4B5FD] px-5 py-2 text-[13.5px] font-medium text-white group-hover:text-[#DDD6FE] transition">
                        <span>{isTr ? 'Yazıyı Oku' : 'Read article'}</span>
                        <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                      </span>
                    </div>
                  </motion.article>
                ))}
              </AnimatePresence>
            </motion.div>
          </section>
        </main>
      ) : (
        /* ================================================================= */
        /* VIEW 2: LONGFORM EDITORIAL ARTICLE READER                         */
        /* ================================================================= */
        <motion.main
          key={activeArticle.id}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.42, ease: EASE_EDITORIAL }}
          className="pb-28"
        >
          <div className="max-w-[1160px] mx-auto px-5 sm:px-8 pt-8 sm:pt-12">
            {/* Breadcrumb (Screenshot 5) */}
            <nav
              aria-label="Breadcrumb"
              className="flex flex-wrap items-center gap-2 text-[12.5px] text-[#9A9AAA] mb-6"
            >
              <button
                type="button"
                onClick={onNavigateHome}
                className="hover:text-white transition"
              >
                Realms
              </button>
              <ChevronRight className="w-3.5 h-3.5 opacity-60" />
              <button
                type="button"
                onClick={closeArticleToIndex}
                className="hover:text-white transition"
              >
                {isTr ? 'Yenilikler' : 'Updates'}
              </button>
              <ChevronRight className="w-3.5 h-3.5 opacity-60" />
              <span>{getLocalizedText(locale, activeArticle.categoryTr, activeArticle.categoryEn)}</span>
              <ChevronRight className="w-3.5 h-3.5 opacity-60" />
              <span className="text-[#DDD6FE]">
                {getLocalizedText(locale, activeArticle.shortTitleTr, activeArticle.shortTitleEn)}
              </span>
            </nav>

            {/* Longform H1 Headline */}
            <h1 className="max-w-[920px] text-[34px] sm:text-[46px] lg:text-[56px] leading-[1.09] font-normal tracking-[-0.028em] text-white">
              {getLocalizedText(locale, activeArticle.titleTr, activeArticle.titleEn)}
            </h1>

            {/* 2-Column Metadata & Lead Deck Row (Exact Screenshot 5 alignment) */}
            <div className="mt-8 grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
              <div className="md:col-span-3 text-[13.5px] leading-[1.6] text-[#B4B4C4]">
                <p>{getLocalizedText(locale, activeArticle.dateTr, activeArticle.dateEn)}</p>
                <p className="text-[#8E8E9E]">
                  {activeArticle.readTimeMin} {isTr ? 'dakika okuma' : 'min read'}
                </p>
              </div>
              <p className="md:col-span-9 text-[17.5px] sm:text-[19px] leading-[1.55] text-[#E8E8F0] font-normal max-w-[740px]">
                {getLocalizedText(locale, activeArticle.deckTr, activeArticle.deckEn)}
              </p>
            </div>

            {/* Hairline Divider + Author & Share Action */}
            <div className="mt-8 py-5 border-y border-white/[0.1] flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-[14px] font-medium text-white">
                  {getLocalizedText(locale, activeArticle.authorTr, activeArticle.authorEn)}
                </p>
                <p className="text-[13px] text-[#9A9AAA]">
                  {getLocalizedText(locale, activeArticle.authorRoleTr, activeArticle.authorRoleEn)}
                </p>
              </div>

              <button
                type="button"
                onClick={handleShare}
                className="inline-flex items-center gap-2 text-[13.5px] font-medium text-[#E4E4EE] hover:text-[#C4B5FD] transition"
              >
                {copiedLink ? (
                  <>
                    <Check className="w-4 h-4 text-[#C4B5FD]" />
                    <span>{isTr ? 'Bağlantı Kopyalandı' : 'Link Copied'}</span>
                  </>
                ) : (
                  <>
                    <Share2 className="w-4 h-4" />
                    <span>{isTr ? 'Paylaş' : 'Share'}</span>
                  </>
                )}
              </button>
            </div>

            {/* Full-Width Hero Cover Art */}
            <div className="mt-8 relative aspect-[16/9] sm:aspect-[16/8] w-full rounded-[22px] overflow-hidden border border-white/[0.08]">
              <ArticleCoverArt
                article={activeArticle}
                variant="article-banner"
                ambientPlaying
              />
            </div>

            {/* 2-Column Editorial Reading Canvas (Sticky TOC Left + Prose Right) */}
            <div className="mt-14 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
              {/* Left Sticky "Bu Yazıda" / "In this article" Card (Screenshot 7) */}
              <aside className="lg:col-span-4 lg:sticky lg:top-24">
                <div className="rounded-2xl bg-[#16161D] border border-white/[0.07] p-5">
                  <button
                    type="button"
                    onClick={() => setTocOpen((p) => !p)}
                    className="w-full flex items-center justify-between text-left"
                  >
                    <span className="text-[14px] font-medium text-white">
                      {isTr ? 'Bu yazıda' : 'In this article'}
                    </span>
                    {tocOpen ? (
                      <ChevronUp className="w-4 h-4 text-[#B4B4C4]" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-[#B4B4C4]" />
                    )}
                  </button>

                  <AnimatePresence initial={false}>
                    {tocOpen && (
                      <motion.ul
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.22, ease: EASE_EDITORIAL }}
                        className="mt-4 pt-3 border-t border-white/[0.08] space-y-2.5 overflow-hidden"
                      >
                        {activeArticle.sections.map((sec) => {
                          const active = sec.id === activeSectionId;
                          return (
                            <li key={sec.id} className="relative pl-3">
                              {active && (
                                <motion.span
                                  layoutId="tocActiveRail"
                                  transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                                  className="absolute left-0 top-0.5 bottom-0.5 w-[2.5px] rounded-full bg-gradient-to-b from-[#DDD6FE] via-[#A78BFA] to-[#7C3AED]"
                                />
                              )}
                              <button
                                type="button"
                                onClick={() => scrollToSection(sec.id)}
                                className={`text-left text-[13.5px] leading-[1.45] transition-colors ${
                                  active
                                    ? 'text-[#C4B5FD] font-medium'
                                    : 'text-[#9696A8] hover:text-[#E4E4EE]'
                                }`}
                              >
                                {getLocalizedText(locale, sec.headingTr, sec.headingEn)}
                              </button>
                            </li>
                          );
                        })}
                      </motion.ul>
                    )}
                  </AnimatePresence>
                </div>

                <button
                  type="button"
                  onClick={closeArticleToIndex}
                  className="mt-4 hidden lg:inline-flex items-center gap-2 text-[13px] text-[#9A9AAA] hover:text-white transition px-1"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>{isTr ? 'Tüm güncelleme yazılarına dön' : 'Back to all updates'}</span>
                </button>
              </aside>

              {/* Right Longform Prose + Calm Looping Component Demo */}
              <div className="lg:col-span-8 min-w-0 max-w-[710px] space-y-12">
                {activeArticle.sections.map((sec) => {
                  const paragraphs = isTr ? sec.paragraphsTr : sec.paragraphsEn;
                  const pullQuote =
                    sec.pullQuoteTr || sec.pullQuoteEn
                      ? getLocalizedText(locale, sec.pullQuoteTr ?? '', sec.pullQuoteEn ?? '')
                      : null;

                  return (
                    <motion.section
                      key={sec.id}
                      id={`sec-${sec.id}`}
                      initial={{ opacity: 0, y: 14 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, amount: 'some' }}
                      transition={{ duration: 0.42, ease: EASE_EDITORIAL }}
                      className="scroll-mt-28 space-y-5"
                    >
                      <h2 className="text-[24px] sm:text-[28px] leading-[1.24] font-normal tracking-[-0.02em] text-white">
                        {getLocalizedText(locale, sec.headingTr, sec.headingEn)}
                      </h2>

                      <div className="space-y-5">
                        {paragraphs.map((p, idx) => (
                          <p
                            key={idx}
                            className="text-[16.5px] sm:text-[17px] leading-[1.78] text-[#D4D4E0]"
                          >
                            {p}
                          </p>
                        ))}
                      </div>

                      {pullQuote && (
                        <blockquote className="my-7 py-5 border-y border-white/[0.12] text-[19px] sm:text-[21px] leading-[1.48] tracking-[-0.015em] text-[#DDD6FE]">
                          “{pullQuote}”
                        </blockquote>
                      )}

                      {sec.embedDemoAfter && (
                        <ArticleLoopDemo
                          articleId={activeArticle.id}
                          locale={locale}
                          caption={
                            sec.demoCaptionTr || sec.demoCaptionEn
                              ? getLocalizedText(
                                  locale,
                                  sec.demoCaptionTr ?? '',
                                  sec.demoCaptionEn ?? ''
                                )
                              : undefined
                          }
                        />
                      )}
                    </motion.section>
                  );
                })}

                {/* Next Article Editorial Handoff */}
                <div className="pt-10 mt-12 border-t border-white/[0.1] space-y-5">
                  <p className="text-[12.5px] font-medium uppercase tracking-wider text-[#9A9AAA]">
                    {isTr ? 'Sıradaki Yazı' : 'Up Next'}
                  </p>

                  <motion.div
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.99 }}
                    onClick={() => openArticle(nextArticle.id)}
                    className="group rounded-2xl bg-[#16161D] hover:bg-[#1C1C26] border border-white/[0.08] hover:border-[#A78BFA]/30 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5 cursor-pointer transition-colors"
                  >
                    <div className="space-y-1.5">
                      <p className="text-xs font-medium text-[#C4B5FD]">
                        {getLocalizedText(locale, nextArticle.categoryTr, nextArticle.categoryEn)} ·{' '}
                        {nextArticle.readTimeMin} {isTr ? 'dk okuma' : 'min read'}
                      </p>
                      <h3 className="text-[19px] sm:text-[21px] font-normal text-white group-hover:text-[#EDE9FE] transition">
                        {getLocalizedText(locale, nextArticle.titleTr, nextArticle.titleEn)}
                      </h3>
                    </div>

                    <span className="shrink-0 w-10 h-10 rounded-full border border-white/25 group-hover:border-[#C4B5FD] flex items-center justify-center text-white group-hover:text-[#C4B5FD] transition">
                      <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </motion.div>

                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={closeArticleToIndex}
                      className="inline-flex items-center gap-2 rounded-full border border-white/20 hover:border-[#C4B5FD] px-5 py-2.5 text-[13.5px] font-medium text-white hover:text-[#DDD6FE] transition"
                    >
                      <ArrowLeft className="w-4 h-4" />
                      <span>{isTr ? 'Tüm Yazılara Dön' : 'Back to All Articles'}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </motion.main>
      )}
    </div>
  );
}
