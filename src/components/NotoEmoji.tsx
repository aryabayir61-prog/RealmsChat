import { useEffect, useMemo, useRef, useState } from 'react';
import lottie, { type AnimationItem } from 'lottie-web';
import {
  emojiToNotoCodepoint,
  getCachedNotoLottieData,
  loadNotoLottieData,
  parseMessageEmojis,
} from '../utils/notoEmoji';

interface NotoEmojiProps {
  emoji: string;
  codepoint?: string;
  size: number;
  replayKey?: number;
  autoPlayOnMount?: boolean;
  className?: string;
}

function cloneLottieData(data: Record<string, unknown>): Record<string, unknown> {
  if (typeof structuredClone === 'function') {
    return structuredClone(data);
  }
  return JSON.parse(JSON.stringify(data)) as Record<string, unknown>;
}

export function NotoEmoji({
  emoji,
  codepoint: propCodepoint,
  size,
  replayKey = 0,
  autoPlayOnMount = true,
  className = '',
}: NotoEmojiProps) {
  const codepoint = propCodepoint || emojiToNotoCodepoint(emoji);
  const [lottieData, setLottieData] = useState<Record<string, unknown> | null | undefined>(() =>
    getCachedNotoLottieData(codepoint)
  );
  const containerRef = useRef<HTMLSpanElement>(null);
  const animRef = useRef<AnimationItem | null>(null);
  const isPlayingRef = useRef(false);
  const lastReplayKeyRef = useRef(replayKey);

  useEffect(() => {
    const cached = getCachedNotoLottieData(codepoint);
    if (cached !== undefined) {
      setLottieData(cached);
      return;
    }
    let cancelled = false;
    void loadNotoLottieData(codepoint).then((data) => {
      if (!cancelled) {
        setLottieData(data);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [codepoint]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !lottieData) return;

    container.innerHTML = '';
    const anim = lottie.loadAnimation({
      container,
      renderer: 'svg',
      loop: false,
      autoplay: false,
      animationData: cloneLottieData(lottieData),
      rendererSettings: {
        preserveAspectRatio: 'xMidYMid meet',
      },
    });
    animRef.current = anim;

    const handleComplete = () => {
      isPlayingRef.current = false;
    };
    anim.addEventListener('complete', handleComplete);

    if (autoPlayOnMount) {
      isPlayingRef.current = true;
      anim.goToAndPlay(0, true);
    } else {
      const total = Math.max(0, Math.floor(anim.totalFrames) - 1);
      anim.goToAndStop(total, true);
      isPlayingRef.current = false;
    }

    return () => {
      anim.removeEventListener('complete', handleComplete);
      anim.destroy();
      animRef.current = null;
      isPlayingRef.current = false;
    };
  }, [lottieData, autoPlayOnMount]);

  useEffect(() => {
    if (replayKey === lastReplayKeyRef.current) return;
    lastReplayKeyRef.current = replayKey;

    const anim = animRef.current;
    if (!anim || isPlayingRef.current) return;

    isPlayingRef.current = true;
    anim.goToAndPlay(0, true);
  }, [replayKey]);

  const showFallback = !lottieData;

  return (
    <span
      role="img"
      aria-label={emoji}
      title={emoji}
      className={`inline-flex items-center justify-center shrink-0 select-none ${className}`}
      style={{ width: size, height: size }}
    >
      {showFallback ? (
        <span
          className="inline-flex items-center justify-center leading-none"
          style={{ fontSize: Math.round(size * 0.84) }}
        >
          {emoji}
        </span>
      ) : (
        <span ref={containerRef} className="w-full h-full block [&>svg]:w-full [&>svg]:h-full" />
      )}
    </span>
  );
}

interface MessageRichContentProps {
  content: string;
  replayKey?: number;
  editedLabel?: string | null;
  inlineSize?: number;
}

export function MessageRichContent({
  content,
  replayKey = 0,
  editedLabel = null,
  inlineSize = 22,
}: MessageRichContentProps) {
  const parsed = useMemo(() => parseMessageEmojis(content), [content]);

  if (parsed.isEmojiOnly) {
    const jumboSize =
      parsed.emojiCount === 1 ? 52 : parsed.emojiCount <= 3 ? 44 : 38;

    return (
      <div className="flex flex-wrap items-center gap-1.5 py-0.5">
        {parsed.tokens.map((tok, idx) =>
          tok.type === 'emoji' ? (
            <NotoEmoji
              key={`${idx}-${tok.codepoint}`}
              emoji={tok.value}
              codepoint={tok.codepoint}
              size={jumboSize}
              replayKey={replayKey}
            />
          ) : null
        )}
        {editedLabel && (
          <span className="ml-1 text-[10px] text-[#80848E] self-end pb-1">
            {editedLabel}
          </span>
        )}
      </div>
    );
  }

  return (
    <p className="text-[14px] text-[#DBDEE1] leading-[1.45] break-words whitespace-pre-wrap">
      {parsed.tokens.map((tok, idx) =>
        tok.type === 'emoji' ? (
          <NotoEmoji
            key={`${idx}-${tok.codepoint}`}
            emoji={tok.value}
            codepoint={tok.codepoint}
            size={inlineSize}
            replayKey={replayKey}
            className="align-[-0.24em] mx-[1px]"
          />
        ) : (
          <span key={idx}>{tok.value}</span>
        )
      )}
      {editedLabel && (
        <span className="ml-1.5 text-[10px] text-[#80848E]">{editedLabel}</span>
      )}
    </p>
  );
}
