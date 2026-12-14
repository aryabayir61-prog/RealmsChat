export type MessageEmojiToken =
  | { type: 'text'; value: string }
  | { type: 'emoji'; value: string; codepoint: string };

export interface ParsedMessageEmojis {
  tokens: MessageEmojiToken[];
  emojiCount: number;
  isEmojiOnly: boolean;
}

const EMOJI_GRAPHEME_RE =
  /^(?:\p{Extended_Pictographic}|[\u{1F1E6}-\u{1F1FF}]{2}|[0-9#*]\uFE0F?\u20E3)/u;

const graphemeSegmenter =
  typeof Intl !== 'undefined' && 'Segmenter' in Intl
    ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    : null;

function splitGraphemes(input: string): string[] {
  if (graphemeSegmenter) {
    const out: string[] = [];
    for (const part of graphemeSegmenter.segment(input)) {
      out.push(part.segment);
    }
    return out;
  }
  return Array.from(input);
}

export function emojiToNotoCodepoint(emoji: string): string {
  const cps: string[] = [];
  for (const ch of emoji) {
    const cp = ch.codePointAt(0);
    if (cp === undefined) continue;
    // Google Noto animated emoji URLs omit variation selectors fe0e / fe0f
    if (cp === 0xfe0f || cp === 0xfe0e) continue;
    cps.push(cp.toString(16).toLowerCase());
  }
  return cps.join('_');
}

export function getNotoLottieUrl(codepoint: string): string {
  return `https://fonts.gstatic.com/s/e/notoemoji/latest/${codepoint}/lottie.json`;
}

export function parseMessageEmojis(text: string): ParsedMessageEmojis {
  if (!text) {
    return { tokens: [], emojiCount: 0, isEmojiOnly: false };
  }

  const graphemes = splitGraphemes(text);
  const tokens: MessageEmojiToken[] = [];
  let textBuffer = '';
  let emojiCount = 0;

  for (const g of graphemes) {
    if (EMOJI_GRAPHEME_RE.test(g)) {
      if (textBuffer) {
        tokens.push({ type: 'text', value: textBuffer });
        textBuffer = '';
      }
      tokens.push({
        type: 'emoji',
        value: g,
        codepoint: emojiToNotoCodepoint(g),
      });
      emojiCount += 1;
    } else {
      textBuffer += g;
    }
  }

  if (textBuffer) {
    tokens.push({ type: 'text', value: textBuffer });
  }

  const isEmojiOnly =
    emojiCount > 0 &&
    tokens.every((token) => token.type === 'emoji' || token.value.trim() === '');

  return { tokens, emojiCount, isEmojiOnly };
}

export function hasAnyEmoji(text: string): boolean {
  if (!text) return false;
  return /(?:\p{Extended_Pictographic}|[\u{1F1E6}-\u{1F1FF}]{2}|[0-9#*]\uFE0F?\u20E3)/u.test(text);
}

const resolvedLottieCache = new Map<string, Record<string, unknown> | null>();
const inFlightLottieCache = new Map<string, Promise<Record<string, unknown> | null>>();

export function getCachedNotoLottieData(
  codepoint: string
): Record<string, unknown> | null | undefined {
  return resolvedLottieCache.get(codepoint);
}

export async function loadNotoLottieData(
  codepoint: string
): Promise<Record<string, unknown> | null> {
  if (!codepoint) return null;

  if (resolvedLottieCache.has(codepoint)) {
    return resolvedLottieCache.get(codepoint) ?? null;
  }

  const existing = inFlightLottieCache.get(codepoint);
  if (existing) return existing;

  const promise = (async () => {
    try {
      const res = await fetch(getNotoLottieUrl(codepoint), { mode: 'cors' });
      if (!res.ok) {
        resolvedLottieCache.set(codepoint, null);
        return null;
      }
      const data = (await res.json()) as Record<string, unknown>;
      if (!data || typeof data !== 'object' || !Array.isArray(data.layers)) {
        resolvedLottieCache.set(codepoint, null);
        return null;
      }
      resolvedLottieCache.set(codepoint, data);
      return data;
    } catch {
      resolvedLottieCache.set(codepoint, null);
      return null;
    } finally {
      inFlightLottieCache.delete(codepoint);
    }
  })();

  inFlightLottieCache.set(codepoint, promise);
  return promise;
}
