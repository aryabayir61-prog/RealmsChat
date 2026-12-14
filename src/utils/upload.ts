

const MAX_RAW_BYTES = 4 * 1024 * 1024;

function dataUrlToBlob(dataUrl: string): Blob {
  const [header, b64] = dataUrl.split(',');
  const mimeMatch = /^data:([^;]+);base64$/i.exec(header ?? '');
  const mime = mimeMatch?.[1] || 'image/webp';
  const binary = atob(b64 ?? '');
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

function extForMime(mime: string): string {
  if (mime === 'image/png') return 'png';
  if (mime === 'image/jpeg') return 'jpg';
  if (mime === 'image/gif') return 'gif';
  return 'webp';
}

export function readAndOptimizeImage(
  file: File,
  kind?: 'avatar' | 'banner' | 'chat' | 'icon'
): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Please select a PNG, JPEG, WEBP, or GIF image.'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const rawUrl = String(reader.result ?? '');
      // If it's a small GIF (< 120 KB), preserve animation
      if (file.type === 'image/gif' && file.size <= 120 * 1024) {
        resolve(rawUrl);
        return;
      }

      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        let maxDim = 720;
        let quality = 0.72;

        if (kind === 'avatar' || kind === 'icon') {
          maxDim = 192;
          quality = 0.78;
        } else if (kind === 'banner') {
          maxDim = 720;
          quality = 0.72;
        } else {
          maxDim = 760;
          quality = 0.72;
        }

        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawUrl);
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);
        const out = canvas.toDataURL('image/webp', quality);
        if (out.startsWith('data:image/webp') && out.length <= 140000) {
          resolve(out);
        } else {
          // If webp not supported or still too large, compress slightly more with jpeg
          const fallback = canvas.toDataURL('image/jpeg', 0.65);
          resolve(fallback);
        }
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
}



export async function uploadImageFile(
  file: File,
  kind?: 'avatar' | 'banner' | 'chat' | 'icon'
): Promise<{ url: string; dominantColor: string }> {
  const dataUrl = await readAndOptimizeImage(file, kind);
  const dominantColor = await extractDominantColor(dataUrl);
  return { url: dataUrl, dominantColor };
}

export function extractDominantColor(src: string): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onerror = () => resolve('#5865F2');
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 24;
        canvas.height = 24;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve('#5865F2');
          return;
        }
        ctx.drawImage(img, 0, 0, 24, 24);
        const data = ctx.getImageData(0, 0, 24, 24).data;
        let rSum = 0;
        let gSum = 0;
        let bSum = 0;
        let weightSum = 0;
        for (let i = 0; i < data.length; i += 4) {
          if (data[i + 3] < 120) continue;
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const max = Math.max(r, g, b);
          const min = Math.min(r, g, b);
          const sat = max === 0 ? 0 : (max - min) / max;
          const w = 1 + sat * 2.5;
          rSum += r * w;
          gSum += g * w;
          bSum += b * w;
          weightSum += w;
        }
        if (weightSum === 0) {
          resolve('#5865F2');
          return;
        }
        const r = Math.round(rSum / weightSum);
        const g = Math.round(gSum / weightSum);
        const b = Math.round(bSum / weightSum);
        const toHex = (n: number) => Math.max(0, Math.min(255, n)).toString(16).padStart(2, '0');
        resolve(`#${toHex(r)}${toHex(g)}${toHex(b)}`);
      } catch {
        resolve('#5865F2');
      }
    };
    img.src = src;
  });
}

export function hexToRgbTuple(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!m) return [88, 101, 242];
  return [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)];
}

