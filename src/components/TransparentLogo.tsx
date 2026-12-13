import { useEffect, useState } from 'react';

interface TransparentLogoProps {
  src: string;
  alt: string;
  className?: string;
}

const cache = new Map<string, string>();

export function TransparentLogo({ src, alt, className = '' }: TransparentLogoProps) {
  const [dataUrl, setDataUrl] = useState<string>(() => cache.get(src) ?? '');

  useEffect(() => {
    const cached = cache.get(src);
    if (cached) {
      setDataUrl(cached);
      return;
    }

    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const d = imageData.data;

        for (let i = 0; i < d.length; i += 4) {
          const r = d[i];
          const g = d[i + 1];
          const b = d[i + 2];
          const lum = Math.max(r, g, b);
          if (lum < 18) {
            d[i + 3] = 0;
          } else if (lum < 48) {
            d[i + 3] = Math.round(((lum - 18) / 30) * 255);
          }
        }
        ctx.putImageData(imageData, 0, 0);
        const url = canvas.toDataURL('image/png');
        cache.set(src, url);
        if (!cancelled) setDataUrl(url);
      } catch {
        // Fallback to raw src if canvas fails
      }
    };
    img.src = src;

    return () => {
      cancelled = true;
    };
  }, [src]);

  if (!dataUrl) {
    return <img src={src} alt={alt} className={className} />;
  }

  return <img src={dataUrl} alt={alt} className={className} />;
}
