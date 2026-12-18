import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  Check,
  Copy,
  Eye,
  EyeOff,
  Play,
  RotateCcw,
} from 'lucide-react';
import type { LocaleCode } from '../shared/types';
import { TransparentLogo } from './TransparentLogo';

interface DeveloperApiPageProps {
  locale: LocaleCode;
  onToggleLocale: () => void;
  onNavigateHome: () => void;
}

type CodeLang = 'curl' | 'typescript' | 'nextjs' | 'python';
type PlaygroundEndpoint = 'lookup' | 'path' | 'health';

interface PlaygroundResult {
  status: number;
  statusText: string;
  durationMs: number;
  url: string;
  headers: {
    requestId: string;
    rateLimit: string;
    rateRemaining: string;
    authMode: string;
    retryAfter: string;
  };
  body: string;
  ok: boolean;
}

const PRODUCTION_BASE_URL = 'https://realmschat.vercel.app/api/v1';

const NAV_SECTIONS = [
  { id: 'overview', labelTr: 'Genel Bakış', labelEn: 'Overview' },
  { id: 'authentication', labelTr: 'Kimlik Doğrulama', labelEn: 'Authentication' },
  { id: 'endpoints', labelTr: 'Uç Noktalar', labelEn: 'Endpoints' },
  { id: 'examples', labelTr: 'Kod Örnekleri', labelEn: 'Integration' },
  { id: 'playground', labelTr: 'Canlı Test', labelEn: 'Playground' },
  { id: 'errors', labelTr: 'Limitler ve Hatalar', labelEn: 'Limits & Errors' },
] as const;

const CODE_TABS: { id: CodeLang; label: string }[] = [
  { id: 'curl', label: 'cURL' },
  { id: 'typescript', label: 'TypeScript' },
  { id: 'nextjs', label: 'Next.js Route' },
  { id: 'python', label: 'Python' },
];

function buildSnippet(lang: CodeLang, baseUrl: string, sampleUser: string): string {
  const safeUser = encodeURIComponent((sampleUser || 'aryabayir').trim().toLowerCase().replace(/^@/, ''));
  const url = `${baseUrl}/users/lookup?username=${safeUser}`;

  switch (lang) {
    case 'curl':
      return `curl -sS "${url}" \\
  -H "X-Realms-API-Key: $REALMS_PARTNER_API_KEY" \\
  -H "Accept: application/json"`;
    case 'typescript':
      return `interface RealmsLookupResponse {
  ok: boolean;
  data?: {
    username: string;
    exists: boolean;
    available: boolean;
    handle: string | null;
    tag: string | null;
  };
  error?: { code: string; message: string };
  requestId: string;
}

export async function checkRealmsUsername(username: string) {
  const url = new URL('${baseUrl}/users/lookup');
  url.searchParams.set('username', username.trim().toLowerCase().replace(/^@/, ''));

  const res = await fetch(url, {
    method: 'GET',
    headers: {
      'X-Realms-API-Key': process.env.REALMS_PARTNER_API_KEY ?? '',
      Accept: 'application/json',
    },
    cache: 'no-store',
  });

  const payload = (await res.json()) as RealmsLookupResponse;
  if (!res.ok || !payload.ok) {
    throw new Error(payload.error?.message ?? 'Realms lookup failed');
  }
  return payload.data!;
}`;
    case 'nextjs':
      return `import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest) {
  const username = req.nextUrl.searchParams.get('username') ?? '';
  const target = new URL('${baseUrl}/users/lookup');
  target.searchParams.set('username', username);

  const upstream = await fetch(target, {
    headers: {
      'X-Realms-API-Key': process.env.REALMS_PARTNER_API_KEY ?? '',
      Accept: 'application/json',
    },
    cache: 'no-store',
  });

  const data = await upstream.json();
  return NextResponse.json(data, { status: upstream.status });
}`;
    case 'python':
      return `import os
import requests

def check_realms_username(username: str) -> dict:
    resp = requests.get(
        "${baseUrl}/users/lookup",
        params={"username": username.strip().lower().lstrip("@")},
        headers={
            "X-Realms-API-Key": os.environ["REALMS_PARTNER_API_KEY"],
            "Accept": "application/json",
        },
        timeout=6,
    )
    resp.raise_for_status()
    return resp.json()["data"]`;
  }
}

function CopyButton({
  value,
  labelTr = 'Kopyala',
  labelEn = 'Copy',
  locale,
  compact = false,
}: {
  value: string;
  labelTr?: string;
  labelEn?: string;
  locale: LocaleCode;
  compact?: boolean;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className={`inline-flex items-center gap-1.5 rounded-md border border-[#2A2C38] bg-[#14151C] text-[#D4D6E0] hover:text-white hover:border-[#3D3F52] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
        compact ? 'px-2 py-1 text-[11px]' : 'px-2.5 py-1.5 text-xs font-medium'
      }`}
    >
      {copied ? (
        <Check className="w-3.5 h-3.5 text-emerald-400" />
      ) : (
        <Copy className="w-3.5 h-3.5 text-[#9094A8]" />
      )}
      <span>{copied ? (locale === 'tr' ? 'Kopyalandı' : 'Copied') : locale === 'tr' ? labelTr : labelEn}</span>
    </button>
  );
}

function renderStatusTone(status: number): string {
  if (status >= 200 && status < 300) return 'text-emerald-400';
  if (status >= 400 && status < 500) return 'text-amber-400';
  return 'text-rose-400';
}

export function DeveloperApiPage({
  locale,
  onToggleLocale,
  onNavigateHome,
}: DeveloperApiPageProps) {
  const isTr = locale === 'tr';
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const [activeSection, setActiveSection] = useState<string>('overview');
  const [baseEnv, setBaseEnv] = useState<'prod' | 'current'>('prod');
  const [codeLang, setCodeLang] = useState<CodeLang>('typescript');
  const [authMode, setAuthMode] = useState<'enforced' | 'open-preview' | 'unknown'>('unknown');

  // Playground state (API key lives strictly in memory; never persisted)
  const [pgEndpoint, setPgEndpoint] = useState<PlaygroundEndpoint>('lookup');
  const [pgUsername, setPgUsername] = useState('aryabayir');
  const [pgApiKey, setPgApiKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [pgLoading, setPgLoading] = useState(false);
  const [pgResult, setPgResult] = useState<PlaygroundResult | null>(null);

  const currentOriginBase = useMemo(() => {
    if (typeof window === 'undefined') return PRODUCTION_BASE_URL;
    return `${window.location.origin}/api/v1`;
  }, []);

  const selectedBaseUrl = baseEnv === 'prod' ? PRODUCTION_BASE_URL : currentOriginBase;

  const snippet = useMemo(
    () => buildSnippet(codeLang, selectedBaseUrl, pgUsername),
    [codeLang, selectedBaseUrl, pgUsername]
  );

  // Enforce noindex, nofollow and dedicated document title strictly on this hidden page
  useEffect(() => {
    const prevTitle = document.title;
    document.title = 'Realms Developers — Partner API v1';

    let meta = document.querySelector('meta[name="robots"]') as HTMLMetaElement | null;
    let created = false;
    const prevContent = meta?.getAttribute('content') ?? '';
    if (!meta) {
      meta = document.createElement('meta');
      meta.setAttribute('name', 'robots');
      document.head.appendChild(meta);
      created = true;
    }
    meta.setAttribute('content', 'noindex, nofollow, noarchive');

    return () => {
      document.title = prevTitle;
      if (created && meta?.parentNode) {
        meta.parentNode.removeChild(meta);
      } else if (meta) {
        meta.setAttribute('content', prevContent);
      }
    };
  }, []);

  // Read live authMode from the real /api/v1/health endpoint
  useEffect(() => {
    let active = true;
    fetch('/api/v1/health', { cache: 'no-store' })
      .then(async (resp) => {
        if (!active) return;
        const json = (await resp.json()) as { data?: { authMode?: string } };
        if (json?.data?.authMode === 'enforced' || json?.data?.authMode === 'open-preview') {
          setAuthMode(json.data.authMode);
        }
      })
      .catch(() => {
        // Leave unknown silently if server unreachable
      });
    return () => {
      active = false;
    };
  }, []);

  // Track active section while scrolling inside the dedicated page container
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    const handleScroll = () => {
      const containerTop = container.getBoundingClientRect().top;
      let current: string = NAV_SECTIONS[0].id;
      for (const sec of NAV_SECTIONS) {
        const el = document.getElementById(`dev-${sec.id}`);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top - containerTop <= 140) {
          current = sec.id;
        }
      }
      setActiveSection(current);
    };

    container.addEventListener('scroll', handleScroll, { passive: true });
    return () => container.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToSection = useCallback((id: string) => {
    const el = document.getElementById(`dev-${id}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setActiveSection(id);
    }
  }, []);

  const handleRunPlayground = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pgLoading) return;

    let path = '/api/v1/health';
    if (pgEndpoint === 'lookup') {
      path = `/api/v1/users/lookup?username=${encodeURIComponent(pgUsername)}`;
    } else if (pgEndpoint === 'path') {
      const segment = pgUsername.trim() || ' ';
      path = `/api/v1/usernames/${encodeURIComponent(segment)}`;
    }

    const headers: Record<string, string> = {
      Accept: 'application/json',
    };
    const trimmedKey = pgApiKey.trim();
    if (trimmedKey) {
      headers['X-Realms-API-Key'] = trimmedKey;
    }

    setPgLoading(true);
    const startedAt = performance.now();
    try {
      const resp = await fetch(path, {
        method: 'GET',
        headers,
        cache: 'no-store',
      });
      const durationMs = Math.round(performance.now() - startedAt);
      const rawText = await resp.text();
      let formatted = rawText;
      try {
        formatted = JSON.stringify(JSON.parse(rawText), null, 2);
      } catch {
        // Keep raw body
      }

      const modeHeader = resp.headers.get('x-realms-auth-mode');
      if (modeHeader === 'enforced' || modeHeader === 'open-preview') {
        setAuthMode(modeHeader);
      }

      setPgResult({
        status: resp.status,
        statusText: resp.statusText || (resp.ok ? 'OK' : 'Error'),
        durationMs,
        url: `${window.location.origin}${path}`,
        headers: {
          requestId: resp.headers.get('x-request-id') ?? '—',
          rateLimit: resp.headers.get('x-ratelimit-limit') ?? '—',
          rateRemaining: resp.headers.get('x-ratelimit-remaining') ?? '—',
          authMode: modeHeader ?? '—',
          retryAfter: resp.headers.get('retry-after') ?? '',
        },
        body: formatted,
        ok: resp.ok,
      });
    } catch (err) {
      const durationMs = Math.round(performance.now() - startedAt);
      setPgResult({
        status: 0,
        statusText: 'Network Error',
        durationMs,
        url: `${window.location.origin}${path}`,
        headers: {
          requestId: '—',
          rateLimit: '—',
          rateRemaining: '—',
          authMode: '—',
          retryAfter: '',
        },
        body: JSON.stringify(
          {
            ok: false,
            error: {
              code: 'NETWORK_ERROR',
              message: err instanceof Error ? err.message : 'Request failed.',
            },
          },
          null,
          2
        ),
        ok: false,
      });
    } finally {
      setPgLoading(false);
    }
  };

  return (
    <div
      ref={scrollContainerRef}
      className="h-full w-full overflow-y-auto bg-[#0A0B0F] text-[#E6E8F0] font-sans"
    >
      {/* Top Bar */}
      <header className="sticky top-0 z-30 h-14 bg-[#0A0B0F]/92 backdrop-blur-md border-b border-[#1D1F29]">
        <div className="max-w-[1260px] mx-auto h-full px-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onNavigateHome}
              className="flex items-center gap-2.5 text-white hover:opacity-90 transition-opacity shrink-0 cursor-pointer"
            >
              <TransparentLogo
                src="/assets/aistudio/image_035d7bce.png"
                alt="Realms"
                className="w-6 h-6 object-contain"
              />
              <span className="text-sm font-bold tracking-tight">Realms</span>
            </button>
            <span className="text-[#3C3F50] text-sm select-none">/</span>
            <span className="text-sm font-medium text-[#A9ADC0] truncate">
              Developers · PeopleThinks API
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onToggleLocale}
              className="text-xs font-medium text-[#9A9EB2] hover:text-white transition-colors whitespace-nowrap cursor-pointer"
            >
              <span className={isTr ? 'text-white' : ''}>TR</span>
              <span className="mx-1.5 text-[#45485B]">·</span>
              <span className={!isTr ? 'text-white' : ''}>EN</span>
            </button>
            <button
              type="button"
              onClick={onNavigateHome}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#282A36] bg-[#12131A] hover:bg-[#191B24] text-xs font-medium text-[#DCE0EC] hover:text-white transition-colors whitespace-nowrap cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{isTr ? 'Realms’e Dön' : 'Open Realms'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Documentation Grid */}
      <div className="max-w-[1260px] mx-auto px-5 py-10 flex flex-col lg:flex-row gap-10 lg:gap-14">
        {/* Sidebar Navigation */}
        <aside className="lg:w-56 shrink-0">
          <div className="lg:sticky lg:top-24">
            <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7B8098] mb-3 px-2.5">
              {isTr ? 'Partner API v1' : 'Partner API v1'}
            </div>
            <nav className="flex lg:flex-col gap-1 overflow-x-auto pb-2 lg:pb-0">
              {NAV_SECTIONS.map((sec) => {
                const isActive = activeSection === sec.id;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => scrollToSection(sec.id)}
                    className={`relative px-2.5 py-2 text-left text-[13px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'text-white'
                        : 'text-[#8C91A8] hover:text-[#D9DCE8]'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="dev-nav-indicator"
                        transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                        className="absolute inset-0 rounded-md bg-[#161822] border border-[#262838] -z-10"
                      />
                    )}
                    <span>{isTr ? sec.labelTr : sec.labelEn}</span>
                  </button>
                );
              })}
            </nav>

            <div className="hidden lg:block mt-8 pt-6 border-t border-[#1D1F29] px-2.5 space-y-2 text-xs text-[#7E839B]">
              <div className="flex items-center justify-between gap-2">
                <span>{isTr ? 'Sürüm' : 'Version'}</span>
                <span className="font-mono text-[#CFD3E2]">v1</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span>{isTr ? 'Biçim' : 'Format'}</span>
                <span className="font-mono text-[#CFD3E2]">JSON</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span>{isTr ? 'Anahtar' : 'Key Auth'}</span>
                <span
                  className={`font-mono ${
                    authMode === 'enforced'
                      ? 'text-emerald-400'
                      : authMode === 'open-preview'
                        ? 'text-amber-300'
                        : 'text-[#CFD3E2]'
                  }`}
                >
                  {authMode === 'enforced'
                    ? isTr
                      ? 'Zorunlu'
                      : 'Enforced'
                    : authMode === 'open-preview'
                      ? isTr
                        ? 'Açık Test'
                        : 'Preview'
                      : '—'}
                </span>
              </div>
            </div>
          </div>
        </aside>

        {/* Content Column */}
        <motion.main
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: 'easeOut' }}
          className="flex-1 min-w-0 max-w-3xl space-y-16 pb-20"
        >
          {/* Overview */}
          <section id="dev-overview" className="scroll-mt-24 space-y-6">
            <div className="space-y-3">
              <div className="text-xs font-medium text-[#B39DFF] tracking-wide">
                {isTr ? 'PeopleThinks Özel Entegrasyonu' : 'PeopleThinks Partner Integration'}
              </div>
              <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-white">
                {isTr ? 'Realms Partner API' : 'Realms Partner API'}
              </h1>
              <p className="text-[15px] leading-relaxed text-[#A3A7BC] max-w-2xl">
                {isTr
                  ? 'PeopleThinks sunucularının, bir kullanıcı adının Realms üzerinde kayıtlı olup olmadığını gerçek zamanlı ve sıfır kişisel veri (PII) paylaşarak doğrulaması için tasarlanmış salt okunur REST arayüzü. E-posta adresi, dahili kullanıcı kimliği (UID) veya özel profil bilgileri hiçbir koşulda dönülmez.'
                  : 'A read-only REST interface designed for PeopleThinks servers to verify whether a username is registered on Realms in real time without exposing personal data. Email addresses, internal UIDs, and private profile records are never returned.'}
              </p>
            </div>

            {/* Base URL Selector */}
            <div className="rounded-xl border border-[#1E202B] bg-[#0F1016] overflow-hidden">
              <div className="px-4 py-2.5 border-b border-[#1E202B] flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#8F94AA]">
                  {isTr ? 'Temel Adres (Base URL)' : 'Base URL'}
                </span>
                <div className="flex items-center gap-3 text-xs">
                  <button
                    type="button"
                    onClick={() => setBaseEnv('prod')}
                    className={`pb-0.5 border-b transition-colors cursor-pointer ${
                      baseEnv === 'prod'
                        ? 'text-white border-[#A891FF]'
                        : 'text-[#81869E] border-transparent hover:text-[#D5D8E6]'
                    }`}
                  >
                    {isTr ? 'Üretim' : 'Production'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setBaseEnv('current')}
                    className={`pb-0.5 border-b transition-colors cursor-pointer ${
                      baseEnv === 'current'
                        ? 'text-white border-[#A891FF]'
                        : 'text-[#81869E] border-transparent hover:text-[#D5D8E6]'
                    }`}
                  >
                    {isTr ? 'Bu Ortam' : 'Current Origin'}
                  </button>
                </div>
              </div>
              <div className="px-4 py-3 flex items-center justify-between gap-3">
                <code className="font-mono text-[13px] text-[#EDEFF8] truncate">
                  {selectedBaseUrl}
                </code>
                <CopyButton value={selectedBaseUrl} locale={locale} compact />
              </div>
            </div>

            <p className="text-xs leading-relaxed text-[#7E839B]">
              {isTr
                ? 'Bu dokümantasyon sayfası yalnızca doğrudan bağlantı ile erişilebilirdir; Realms arayüzünde listelenmez ve arama motorları için noindex olarak işaretlidir.'
                : 'This documentation route is reachable only by direct URL; it is unlinked from the Realms interface and marked noindex for search engines.'}
            </p>
          </section>

          {/* Authentication */}
          <section id="dev-authentication" className="scroll-mt-24 space-y-5 border-t border-[#1A1C26] pt-12">
            <h2 className="text-xl font-semibold tracking-tight text-white">
              {isTr ? 'Kimlik Doğrulama' : 'Authentication'}
            </h2>
            <p className="text-[14px] leading-relaxed text-[#A3A7BC]">
              {isTr
                ? 'Sunucu tarafında REALMS_PARTNER_API_KEY ortam değişkeni tanımlandığında tüm /api/v1/users/lookup ve /api/v1/usernames/:username istekleri geçerli bir API anahtarı ile doğrulanır. Anahtar doğrulaması zamanlama saldırılarına karşı sabit süreli (timing-safe) SHA-256 karşılaştırması ile yapılır.'
                : 'When REALMS_PARTNER_API_KEY is configured on the server, requests to /api/v1/users/lookup and /api/v1/usernames/:username require a valid partner key. Verification uses constant-time SHA-256 comparison.'}
            </p>

            <div className="rounded-xl border border-[#1E202B] bg-[#0F1016] divide-y divide-[#1E202B] text-[13px]">
              <div className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="text-[#8F94AA]">{isTr ? 'Önerilen Başlık' : 'Recommended Header'}</span>
                <code className="font-mono text-[#E4E7F5]">X-Realms-API-Key: &lt;secret&gt;</code>
              </div>
              <div className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="text-[#8F94AA]">{isTr ? 'Alternatif Başlık' : 'Alternative Header'}</span>
                <code className="font-mono text-[#E4E7F5]">Authorization: Bearer &lt;secret&gt;</code>
              </div>
              <div className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="text-[#8F94AA]">{isTr ? 'CORS İzin Listesi' : 'CORS Allowlist'}</span>
                <code className="font-mono text-[#E4E7F5]">PEOPLETHINKS_ALLOWED_ORIGINS</code>
              </div>
            </div>

            <div className="text-[13px] leading-relaxed text-[#9DA2B8] pt-1">
              {isTr ? (
                <>
                  API anahtarını yalnızca <span className="text-white font-medium">PeopleThinks sunucu ortamında</span> (backend route veya serverless function) saklayın; tarayıcıya giden frontend koduna veya <code className="font-mono text-[#C8CEEA]">VITE_</code> / <code className="font-mono text-[#C8CEEA]">NEXT_PUBLIC_</code> değişkenlerine kesinlikle koymayın.
                </>
              ) : (
                <>
                  Store the key exclusively in the <span className="text-white font-medium">PeopleThinks server environment</span>. Never expose it in client bundles or public environment prefixes such as <code className="font-mono text-[#C8CEEA]">VITE_</code> or <code className="font-mono text-[#C8CEEA]">NEXT_PUBLIC_</code>.
                </>
              )}
            </div>
          </section>

          {/* Endpoints */}
          <section id="dev-endpoints" className="scroll-mt-24 space-y-8 border-t border-[#1A1C26] pt-12">
            <div className="space-y-2">
              <h2 className="text-xl font-semibold tracking-tight text-white">
                {isTr ? 'Uç Noktalar' : 'Endpoints'}
              </h2>
              <p className="text-[14px] text-[#A3A7BC]">
                {isTr
                  ? 'Kullanıcı adı sorgusu küçük harfe çevrilir, baştaki @ işareti temizlenir ve tam olarak ^[a-z0-9_]{3,20}$ kuralıyla doğrulanır.'
                  : 'Incoming usernames are lowercased, trimmed of a single leading @, and validated against ^[a-z0-9_]{3,20}$.'}
              </p>
            </div>

            {/* Endpoint List */}
            <div className="rounded-xl border border-[#1E202B] bg-[#0F1016] divide-y divide-[#1E202B]">
              <div className="p-4 space-y-2">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="font-mono text-[11px] font-semibold text-emerald-400 tracking-wide">GET</span>
                  <code className="font-mono text-[13px] text-white">/api/v1/users/lookup?username=&lt;handle&gt;</code>
                </div>
                <p className="text-[13px] text-[#9A9EB2]">
                  {isTr
                    ? 'Bir kullanıcı adının Realms’te kayıtlı olup olmadığını ve kayıt için uygunluk durumunu döner.'
                    : 'Returns whether a Realms username currently exists along with its availability flag and public 4-digit tag.'}
                </p>
              </div>

              <div className="p-4 space-y-2">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="font-mono text-[11px] font-semibold text-emerald-400 tracking-wide">GET</span>
                  <code className="font-mono text-[13px] text-white">/api/v1/usernames/:username</code>
                </div>
                <p className="text-[13px] text-[#9A9EB2]">
                  {isTr
                    ? 'Aynı doğrulama mantığını REST yol parametresi olarak sunan eşdeğer uç nokta.'
                    : 'Equivalent RESTful alias accepting the username as a path parameter.'}
                </p>
              </div>

              <div className="p-4 space-y-2">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="font-mono text-[11px] font-semibold text-emerald-400 tracking-wide">GET</span>
                  <code className="font-mono text-[13px] text-white">/api/v1/health</code>
                </div>
                <p className="text-[13px] text-[#9A9EB2]">
                  {isTr
                    ? 'Servisin erişilebilirlik durumunu ve aktif kimlik doğrulama modunu (enforced / open-preview) döner.'
                    : 'Returns service readiness and active authentication mode (enforced or open-preview).'}
                </p>
              </div>
            </div>

            {/* Response Schema Table */}
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-white">
                {isTr ? 'Yanıt Alanları (200 OK)' : 'Response Fields (200 OK)'}
              </h3>
              <div className="overflow-x-auto rounded-xl border border-[#1E202B] bg-[#0F1016]">
                <table className="w-full text-left text-[13px] border-collapse">
                  <thead>
                    <tr className="border-b border-[#1E202B] text-[11px] font-semibold uppercase tracking-wider text-[#7C8199]">
                      <th className="py-2.5 px-4">{isTr ? 'Alan' : 'Field'}</th>
                      <th className="py-2.5 px-4">{isTr ? 'Tür' : 'Type'}</th>
                      <th className="py-2.5 px-4">{isTr ? 'Açıklama' : 'Description'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1A1C26]">
                    <tr>
                      <td className="py-2.5 px-4 font-mono text-[#E7E9F4] whitespace-nowrap">ok</td>
                      <td className="py-2.5 px-4 font-mono text-[#9499B0] whitespace-nowrap">boolean</td>
                      <td className="py-2.5 px-4 text-[#A5AAC0]">
                        {isTr ? 'İstek başarıyla işlendiyse true.' : 'True when the request succeeded.'}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-4 font-mono text-[#E7E9F4] whitespace-nowrap">data.username</td>
                      <td className="py-2.5 px-4 font-mono text-[#9499B0] whitespace-nowrap">string</td>
                      <td className="py-2.5 px-4 text-[#A5AAC0]">
                        {isTr ? 'Normalize edilmiş küçük harf kullanıcı adı.' : 'Normalized lowercase username.'}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-4 font-mono text-[#E7E9F4] whitespace-nowrap">data.exists</td>
                      <td className="py-2.5 px-4 font-mono text-[#9499B0] whitespace-nowrap">boolean</td>
                      <td className="py-2.5 px-4 text-[#A5AAC0]">
                        {isTr ? 'Realms’te kayıtlı ise true, değilse false.' : 'True if registered on Realms, otherwise false.'}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-4 font-mono text-[#E7E9F4] whitespace-nowrap">data.available</td>
                      <td className="py-2.5 px-4 font-mono text-[#9499B0] whitespace-nowrap">boolean</td>
                      <td className="py-2.5 px-4 text-[#A5AAC0]">
                        {isTr ? 'data.exists alanının tersi (boşta ise true).' : 'Inverse of data.exists (true when unclaimed).'}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-4 font-mono text-[#E7E9F4] whitespace-nowrap">data.handle</td>
                      <td className="py-2.5 px-4 font-mono text-[#9499B0] whitespace-nowrap">string | null</td>
                      <td className="py-2.5 px-4 text-[#A5AAC0]">
                        {isTr ? 'Kayıtlıysa username#0000 biçimi, değilse null.' : 'Public username#0000 handle when registered, else null.'}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-4 font-mono text-[#E7E9F4] whitespace-nowrap">data.tag</td>
                      <td className="py-2.5 px-4 font-mono text-[#9499B0] whitespace-nowrap">string | null</td>
                      <td className="py-2.5 px-4 text-[#A5AAC0]">
                        {isTr ? 'Kayıtlıysa 4 haneli etiket, değilse null.' : 'Four-digit public discriminator when registered, else null.'}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-4 font-mono text-[#E7E9F4] whitespace-nowrap">requestId</td>
                      <td className="py-2.5 px-4 font-mono text-[#9499B0] whitespace-nowrap">string</td>
                      <td className="py-2.5 px-4 text-[#A5AAC0]">
                        {isTr ? 'Hata ayıklama için benzersiz istek kimliği.' : 'Unique identifier echoed in X-Request-Id.'}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* Sample Payload */}
            <div className="rounded-xl border border-[#1E202B] bg-[#0F1016] overflow-hidden">
              <div className="px-4 py-2.5 border-b border-[#1E202B] flex items-center justify-between text-xs text-[#8D92A8]">
                <span className="font-mono">200 OK · application/json</span>
                <span className="text-emerald-400 font-medium">{isTr ? 'Kayıtlı Kullanıcı' : 'User Found'}</span>
              </div>
              <pre className="p-4 text-[12.5px] leading-relaxed font-mono text-[#DCE0F0] overflow-x-auto">
{`{
  "ok": true,
  "data": {
    "username": "aryabayir",
    "exists": true,
    "available": false,
    "handle": "aryabayir#4821",
    "tag": "4821"
  },
  "requestId": "req_9d4a21f80e3b7c12"
}`}
              </pre>
            </div>
          </section>

          {/* Code Examples */}
          <section id="dev-examples" className="scroll-mt-24 space-y-5 border-t border-[#1A1C26] pt-12">
            <div className="space-y-1.5">
              <h2 className="text-xl font-semibold tracking-tight text-white">
                {isTr ? 'Entegrasyon Örnekleri' : 'Integration Examples'}
              </h2>
              <p className="text-[14px] text-[#A3A7BC]">
                {isTr
                  ? 'PeopleThinks backend katmanına doğrudan ekleyebileceğiniz hazır istek örnekleri.'
                  : 'Copy-ready examples for calling the lookup API from your PeopleThinks backend.'}
              </p>
            </div>

            <div className="rounded-xl border border-[#1E202B] bg-[#0F1016] overflow-hidden">
              <div className="px-3 border-b border-[#1E202B] flex items-center justify-between gap-2 overflow-x-auto">
                <div className="flex items-center gap-1">
                  {CODE_TABS.map((tab) => {
                    const active = codeLang === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setCodeLang(tab.id)}
                        className={`relative px-3 py-3 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                          active ? 'text-white' : 'text-[#8489A1] hover:text-[#D1D4E3]'
                        }`}
                      >
                        {tab.label}
                        {active && (
                          <motion.span
                            layoutId="dev-code-underline"
                            transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                            className="absolute bottom-0 left-2 right-2 h-[2px] bg-[#A891FF] rounded-full"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
                <div className="py-1.5 shrink-0">
                  <CopyButton value={snippet} locale={locale} compact />
                </div>
              </div>
              <pre className="p-4 text-[12.5px] leading-relaxed font-mono text-[#E2E5F3] overflow-x-auto">
                <code>{snippet}</code>
              </pre>
            </div>
          </section>

          {/* Interactive Playground */}
          <section id="dev-playground" className="scroll-mt-24 space-y-5 border-t border-[#1A1C26] pt-12">
            <div className="space-y-1.5">
              <h2 className="text-xl font-semibold tracking-tight text-white">
                {isTr ? 'Canlı Test Alanı' : 'Live Playground'}
              </h2>
              <p className="text-[14px] text-[#A3A7BC]">
                {isTr
                  ? 'İstekler doğrudan bu sunucunun gerçek /api/v1 uç noktasına gönderilir. Girilen API anahtarı yalnızca bellek içinde tutulur ve kaydedilmez.'
                  : 'Requests hit the live /api/v1 endpoint on this origin. Any API key entered below stays strictly in memory and is never saved.'}
              </p>
            </div>

            <form
              onSubmit={handleRunPlayground}
              className="rounded-xl border border-[#1E202B] bg-[#0F1016] p-5 space-y-4"
            >
              {/* Endpoint selector */}
              <div className="flex flex-wrap items-center gap-2">
                {([
                  { id: 'lookup', label: 'GET /api/v1/users/lookup' },
                  { id: 'path', label: 'GET /api/v1/usernames/:username' },
                  { id: 'health', label: 'GET /api/v1/health' },
                ] as const).map((item) => {
                  const selected = pgEndpoint === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setPgEndpoint(item.id)}
                      className={`px-3 py-1.5 rounded-md font-mono text-[11.5px] border transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#1C1A2B] border-[#6F5BB5] text-white'
                          : 'bg-[#13141C] border-[#252735] text-[#9296AC] hover:text-white'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {pgEndpoint !== 'health' && (
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-[#9A9FB5]">
                      {isTr ? 'Kullanıcı adı' : 'Username'}
                    </span>
                    <input
                      type="text"
                      value={pgUsername}
                      onChange={(e) => setPgUsername(e.target.value)}
                      placeholder="aryabayir"
                      autoComplete="off"
                      spellCheck={false}
                      className="w-full h-10 px-3 rounded-lg bg-[#0A0B0F] border border-[#262836] focus:border-[#A891FF] outline-none font-mono text-[13px] text-white placeholder:text-[#52566B]"
                    />
                  </label>
                )}

                <label className={`block space-y-1.5 ${pgEndpoint === 'health' ? 'sm:col-span-2' : ''}`}>
                  <span className="text-xs font-medium text-[#9A9FB5]">
                    {isTr
                      ? authMode === 'enforced'
                        ? 'X-Realms-API-Key (Zorunlu)'
                        : 'X-Realms-API-Key (İsteğe bağlı)'
                      : authMode === 'enforced'
                        ? 'X-Realms-API-Key (Required)'
                        : 'X-Realms-API-Key (Optional in preview)'}
                  </span>
                  <div className="relative">
                    <input
                      type={showKey ? 'text' : 'password'}
                      value={pgApiKey}
                      onChange={(e) => setPgApiKey(e.target.value)}
                      placeholder={
                        authMode === 'enforced'
                          ? isTr
                            ? 'Sunucu API anahtarını girin'
                            : 'Enter server API key'
                          : isTr
                            ? 'Tanımlı değilse boş bırakabilirsiniz'
                            : 'Leave blank while open-preview is active'
                      }
                      autoComplete="off"
                      spellCheck={false}
                      className="w-full h-10 pl-3 pr-9 rounded-lg bg-[#0A0B0F] border border-[#262836] focus:border-[#A891FF] outline-none font-mono text-[13px] text-white placeholder:text-[#52566B]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowKey((s) => !s)}
                      aria-label={showKey ? 'Hide key' : 'Show key'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#777C94] hover:text-white cursor-pointer"
                    >
                      {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <span className="text-xs text-[#7D829A] font-mono truncate max-w-full">
                  {pgEndpoint === 'health'
                    ? 'GET /api/v1/health'
                    : pgEndpoint === 'lookup'
                      ? `GET /api/v1/users/lookup?username=${encodeURIComponent(pgUsername)}`
                      : `GET /api/v1/usernames/${encodeURIComponent(pgUsername.trim() || ' ')}`}
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  {pgResult && (
                    <button
                      type="button"
                      onClick={() => setPgResult(null)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#272938] text-xs font-medium text-[#9EA3B8] hover:text-white transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>{isTr ? 'Temizle' : 'Clear'}</span>
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={pgLoading}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#7C5CFF] hover:bg-[#8E73FF] disabled:opacity-60 text-xs font-semibold text-white transition-colors cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>
                      {pgLoading
                        ? isTr
                          ? 'Gönderiliyor…'
                          : 'Sending…'
                        : isTr
                          ? 'İstek Gönder'
                          : 'Send Request'}
                    </span>
                  </button>
                </div>
              </div>
            </form>

            {/* Live Response Viewer */}
            {pgResult && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2 }}
                className="rounded-xl border border-[#1E202B] bg-[#0F1016] overflow-hidden"
              >
                <div className="px-4 py-2.5 border-b border-[#1E202B] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-3 font-mono tabular-nums">
                    <span className={`font-semibold ${renderStatusTone(pgResult.status)}`}>
                      {pgResult.status || 'ERR'} {pgResult.statusText}
                    </span>
                    <span className="text-[#45485B]">·</span>
                    <span className="text-[#969BB2]">{pgResult.durationMs} ms</span>
                  </div>
                  <CopyButton value={pgResult.body} locale={locale} compact />
                </div>

                <div className="px-4 py-2 border-b border-[#1A1C26] bg-[#0C0D13] flex flex-wrap gap-x-5 gap-y-1 text-[11px] font-mono text-[#8287A0] tabular-nums">
                  <span>req: <span className="text-[#CBD0E2]">{pgResult.headers.requestId}</span></span>
                  <span>limit: <span className="text-[#CBD0E2]">{pgResult.headers.rateRemaining}/{pgResult.headers.rateLimit}</span></span>
                  <span>auth: <span className="text-[#CBD0E2]">{pgResult.headers.authMode}</span></span>
                  {pgResult.headers.retryAfter && (
                    <span>retry-after: <span className="text-amber-300">{pgResult.headers.retryAfter}s</span></span>
                  )}
                </div>

                <pre className="p-4 text-[12.5px] leading-relaxed font-mono text-[#E3E6F4] overflow-x-auto">
                  {pgResult.body}
                </pre>
              </motion.div>
            )}
          </section>

          {/* Rate Limits & Error Codes */}
          <section id="dev-errors" className="scroll-mt-24 space-y-5 border-t border-[#1A1C26] pt-12">
            <h2 className="text-xl font-semibold tracking-tight text-white">
              {isTr ? 'Hız Limitleri ve Hata Kodları' : 'Rate Limits & Error Codes'}
            </h2>
            <p className="text-[14px] leading-relaxed text-[#A3A7BC]">
              {isTr
                ? 'API anahtarıyla gelen istekler IP ve anahtar kombinasyonu başına dakikada 60 istekle, anahtarsız önizleme modu ise dakikada 30 istekle sınırlandırılır. Her yanıtta X-RateLimit-Limit, X-RateLimit-Remaining ve X-RateLimit-Reset başlıkları döner.'
                : 'Authenticated requests are limited to 60 requests per minute per key/IP pair; open-preview mode is limited to 30 requests per minute per IP. Every response includes X-RateLimit-Limit, X-RateLimit-Remaining, and X-RateLimit-Reset.'}
            </p>

            <div className="overflow-x-auto rounded-xl border border-[#1E202B] bg-[#0F1016]">
              <table className="w-full text-left text-[13px] border-collapse">
                <thead>
                  <tr className="border-b border-[#1E202B] text-[11px] font-semibold uppercase tracking-wider text-[#7C8199]">
                    <th className="py-2.5 px-4">{isTr ? 'Durum' : 'Status'}</th>
                    <th className="py-2.5 px-4">{isTr ? 'Kod' : 'Error Code'}</th>
                    <th className="py-2.5 px-4">{isTr ? 'Neden ve Çözüm' : 'Meaning'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1A1C26]">
                  <tr>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-emerald-400">200</td>
                    <td className="py-2.5 px-4 font-mono text-[#CFD3E2]">—</td>
                    <td className="py-2.5 px-4 text-[#A5AAC0]">
                      {isTr ? 'Kullanıcı adı geçerli; kayıtlı veya boşta bilgisi data içinde döner.' : 'Valid lookup; existence and availability are returned in data.'}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-amber-400">400</td>
                    <td className="py-2.5 px-4 font-mono text-[#CFD3E2]">INVALID_USERNAME</td>
                    <td className="py-2.5 px-4 text-[#A5AAC0]">
                      {isTr ? 'Kullanıcı adı eksik veya 3-20 [a-z0-9_] kuralına uymuyor.' : 'Missing username or fails the 3-20 [a-z0-9_] rule.'}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-amber-400">401</td>
                    <td className="py-2.5 px-4 font-mono text-[#CFD3E2]">UNAUTHORIZED</td>
                    <td className="py-2.5 px-4 text-[#A5AAC0]">
                      {isTr ? 'X-Realms-API-Key eksik veya sunucudaki anahtarla eşleşmiyor.' : 'Missing or invalid X-Realms-API-Key / Bearer header.'}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-amber-400">429</td>
                    <td className="py-2.5 px-4 font-mono text-[#CFD3E2]">RATE_LIMITED</td>
                    <td className="py-2.5 px-4 text-[#A5AAC0]">
                      {isTr ? 'Dakikalık sınır aşıldı; Retry-After saniye bekleyip tekrar deneyin.' : 'Rate limit exceeded; wait for Retry-After seconds before retrying.'}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-rose-400">502</td>
                    <td className="py-2.5 px-4 font-mono text-[#CFD3E2]">UPSTREAM_ERROR</td>
                    <td className="py-2.5 px-4 text-[#A5AAC0]">
                      {isTr ? 'Dizin sorgusu geçici olarak yanıt vermedi; kısa süre sonra tekrarlayın.' : 'Directory lookup temporarily unavailable; retry with backoff.'}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="rounded-xl border border-[#1E202B] bg-[#0F1016] p-4 space-y-2 text-[13px] text-[#A2A6BC]">
              <div className="font-medium text-white">
                {isTr ? 'Eski hesaplar hakkında kısa not' : 'Note on existing accounts'}
              </div>
              <p className="leading-relaxed">
                {isTr
                  ? 'Partner API yalnızca kişisel veri içermeyen public_handles dizinini okur. Yeni kayıt olan tüm kullanıcılar otomatik eklenir; bu güncellemeden önce açılmış hesaplar ise ilgili kullanıcı Realms’e bir kez giriş yaptığında otomatik olarak dizine senkronize edilir.'
                  : 'The Partner API reads strictly from the zero-PII public_handles index. New accounts are indexed atomically on signup; accounts created earlier are automatically backfilled the next time that user opens Realms.'}
              </p>
            </div>
          </section>
        </motion.main>
      </div>
    </div>
  );
}
