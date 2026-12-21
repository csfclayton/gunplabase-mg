import { useEffect, useState } from 'react';

const trimmedCache = new Map<string, string>();
const failedCache = new Set<string>();

function isNearWhite(r: number, g: number, b: number, a: number): boolean {
  if (a < 16) return true;
  return r >= 244 && g >= 244 && b >= 244;
}

function trimWhiteBorders(img: HTMLImageElement): string | null {
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  if (!w || !h) return null;

  // Downscale for fast edge detection
  const maxProbe = 240;
  const scale = Math.min(1, maxProbe / Math.max(w, h));
  const pw = Math.max(1, Math.round(w * scale));
  const ph = Math.max(1, Math.round(h * scale));

  const probe = document.createElement('canvas');
  probe.width = pw;
  probe.height = ph;
  const pCtx = probe.getContext('2d', { willReadFrequently: true });
  if (!pCtx) return null;

  pCtx.drawImage(img, 0, 0, pw, ph);
  const { data } = pCtx.getImageData(0, 0, pw, ph);

  let top = 0;
  let bottom = ph - 1;
  let left = 0;
  let right = pw - 1;

  const rowIsWhite = (y: number) => {
    const rowStart = y * pw * 4;
    for (let x = 0; x < pw; x++) {
      const i = rowStart + x * 4;
      if (!isNearWhite(data[i], data[i + 1], data[i + 2], data[i + 3])) return false;
    }
    return true;
  };

  const colIsWhite = (x: number, yStart: number, yEnd: number) => {
    for (let y = yStart; y <= yEnd; y++) {
      const i = (y * pw + x) * 4;
      if (!isNearWhite(data[i], data[i + 1], data[i + 2], data[i + 3])) return false;
    }
    return true;
  };

  while (top < bottom && rowIsWhite(top)) top++;
  while (bottom > top && rowIsWhite(bottom)) bottom--;
  while (left < right && colIsWhite(left, top, bottom)) left++;
  while (right > left && colIsWhite(right, top, bottom)) right--;

  const cropW = Math.round(((right - left + 1) / pw) * w);
  const cropH = Math.round(((bottom - top + 1) / ph) * h);

  // Skip if nothing meaningful to crop or image is all white
  if (cropW <= 10 || cropH <= 10) return null;
  if (cropW >= w - 4 && cropH >= h - 4) return null;

  const cropX = Math.max(0, Math.round((left / pw) * w));
  const cropY = Math.max(0, Math.round((top / ph) * h));
  const safeW = Math.min(w - cropX, cropW);
  const safeH = Math.min(h - cropY, cropH);

  const out = document.createElement('canvas');
  out.width = safeW;
  out.height = safeH;
  const oCtx = out.getContext('2d');
  if (!oCtx) return null;

  oCtx.drawImage(img, cropX, cropY, safeW, safeH, 0, 0, safeW, safeH);
  return out.toDataURL('image/jpeg', 0.92);
}

interface TrimmedImageProps {
  src: string;
  alt: string;
  style?: React.CSSProperties;
  loading?: 'lazy' | 'eager';
}

export function TrimmedImage({ src, alt, style, loading = 'lazy' }: TrimmedImageProps) {
  const [resolvedSrc, setResolvedSrc] = useState<string>(() => trimmedCache.get(src) || src);
  const [errored, setErrored] = useState(false);

  useEffect(() => {
    setErrored(false);
    const cached = trimmedCache.get(src);
    if (cached) {
      setResolvedSrc(cached);
      return;
    }
    setResolvedSrc(src);

    if (!src || failedCache.has(src)) return;

    let cancelled = false;
    const probeImg = new Image();
    probeImg.crossOrigin = 'anonymous';
    probeImg.onload = () => {
      if (cancelled) return;
      try {
        const trimmed = trimWhiteBorders(probeImg);
        if (trimmed) {
          trimmedCache.set(src, trimmed);
          setResolvedSrc(trimmed);
        } else {
          trimmedCache.set(src, src);
        }
      } catch {
        failedCache.add(src);
      }
    };
    probeImg.onerror = () => {
      failedCache.add(src);
    };
    probeImg.src = src;

    return () => {
      cancelled = true;
    };
  }, [src]);

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      loading={loading}
      style={{
        ...style,
        opacity: errored ? 0.3 : style?.opacity,
      }}
      onError={() => setErrored(true)}
    />
  );
}
