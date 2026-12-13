import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { auth, storage } from '../firebase';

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

export function readAndOptimizeImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Please select a PNG, JPEG, WEBP, or GIF image.'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const rawUrl = String(reader.result ?? '');
      if (file.type === 'image/gif') {
        if (file.size > MAX_RAW_BYTES) {
          reject(new Error('GIF size cannot exceed 4 MB.'));
          return;
        }
        resolve(rawUrl);
        return;
      }

      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const maxDim = 1280;
        let { width, height } = img;
        if (width <= maxDim && height <= maxDim && file.size <= 1.5 * 1024 * 1024) {
          if (
            file.type === 'image/png' ||
            file.type === 'image/jpeg' ||
            file.type === 'image/webp'
          ) {
            resolve(rawUrl);
            return;
          }
        }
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
        const out = canvas.toDataURL('image/webp', 0.88);
        if (out.startsWith('data:image/webp')) {
          resolve(out);
        } else {
          resolve(canvas.toDataURL('image/jpeg', 0.88));
        }
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
}

async function uploadToFirebaseStorage(blob: Blob): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('Authentication required for upload.');
  }
  const ext = extForMime(blob.type);
  const fileName = `${crypto.randomUUID()}.${ext}`;
  const storageRef = ref(storage, `uploads/${uid}/${fileName}`);
  await uploadBytes(storageRef, blob, { contentType: blob.type });
  return getDownloadURL(storageRef);
}

async function uploadToDevFallback(dataUrl: string): Promise<string> {
  const token = await auth.currentUser?.getIdToken().catch(() => undefined);
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Requested-With': 'Realms',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch('/api/uploads', {
    method: 'POST',
    headers,
    body: JSON.stringify({ dataUrl }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || typeof data?.url !== 'string') {
    throw new Error('Firebase Storage is not enabled yet. Enable Storage in Firebase Console to upload images.');
  }
  return data.url;
}

export async function uploadImageFile(file: File): Promise<{ url: string; dominantColor: string }> {
  const dataUrl = await readAndOptimizeImage(file);
  const dominantColor = await extractDominantColor(dataUrl);
  const blob = dataUrlToBlob(dataUrl);

  let url: string;
  try {
    url = await uploadToFirebaseStorage(blob);
  } catch {
    url = await uploadToDevFallback(dataUrl);
  }

  return { url, dominantColor };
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

