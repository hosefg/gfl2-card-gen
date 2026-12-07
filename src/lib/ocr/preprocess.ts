import { NormalizedBox } from './roiPresets';

export interface PreprocessOptions {
  /** Minimum upscale factor before OCR (auto-boosted up to 4x for short single-line ROIs) */
  scaleFactor?: number;
  /** Invert light text on dark GFL2 panels into dark text on white */
  invertDarkUi?: boolean;
  /** Apply binary threshold after contrast stretch */
  binarize?: boolean;
  /** Optional explicit binary threshold (0-255); auto-computed if omitted */
  threshold?: number;
  /** Quiet white margin in pixels around the processed crop (improves Tesseract accuracy) */
  padding?: number;
  /** Use max(R,G,B) luminance boost so orange/amber/cyan UI text has crisp contrast on dark panels */
  boostColoredText?: boolean;
}

/**
 * Crops a normalized ROI from an image onto an offscreen canvas, upscales at least 2x
 * (up to 4x for compact single-line stat rows), converts to luminance grayscale,
 * inverts dark-UI panels, applies contrast stretch + thresholding, and wraps with
 * clean white padding so Tesseract doesn't clip edge glyphs.
 */
export function preprocessRoiToCanvas(
  source: HTMLImageElement | HTMLCanvasElement,
  box: NormalizedBox,
  options: PreprocessOptions = {},
): HTMLCanvasElement {
  const {
    scaleFactor = 2,
    invertDarkUi = box.invertDarkUi,
    binarize = true,
    threshold,
    padding = 14,
    boostColoredText = false,
  } = options;

  const srcWidth =
    source instanceof HTMLImageElement ? source.naturalWidth || source.width : source.width;
  const srcHeight =
    source instanceof HTMLImageElement ? source.naturalHeight || source.height : source.height;

  const sx = Math.max(0, Math.floor(box.x * srcWidth));
  const sy = Math.max(0, Math.floor(box.y * srcHeight));
  const sw = Math.max(1, Math.floor(box.w * srcWidth));
  const sh = Math.max(1, Math.floor(box.h * srcHeight));

  // Ensure short UI rows (e.g. 18px tall stat bar) reach ~72px tall for crisp Tesseract recognition
  const effectiveScale = Math.min(4, Math.max(scaleFactor, Math.ceil(68 / Math.max(1, sh))));

  const innerW = Math.max(1, Math.round(sw * effectiveScale));
  const innerH = Math.max(1, Math.round(sh * effectiveScale));

  const workCanvas = document.createElement('canvas');
  workCanvas.width = innerW;
  workCanvas.height = innerH;

  const workCtx = workCanvas.getContext('2d', { willReadFrequently: true });
  if (!workCtx) return workCanvas;

  workCtx.imageSmoothingEnabled = true;
  workCtx.imageSmoothingQuality = 'high';
  workCtx.drawImage(source, sx, sy, sw, sh, 0, 0, innerW, innerH);

  const imageData = workCtx.getImageData(0, 0, innerW, innerH);
  const data = imageData.data;
  const pixelCount = innerW * innerH;
  const gray = new Uint8Array(pixelCount);

  let minLum = 255;
  let maxLum = 0;
  let sumLum = 0;

  for (let i = 0, p = 0; i < data.length; i += 4, p += 1) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    let lum = boostColoredText
      ? Math.max(r, g, b)
      : Math.round(0.299 * r + 0.587 * g + 0.114 * b);
    if (invertDarkUi) {
      lum = 255 - lum;
    }
    gray[p] = lum;
    if (lum < minLum) minLum = lum;
    if (lum > maxLum) maxLum = lum;
    sumLum += lum;
  }

  const range = Math.max(1, maxLum - minLum);
  const meanLum = sumLum / Math.max(1, pixelCount);
  const cutoff =
    typeof threshold === 'number'
      ? threshold
      : Math.max(105, Math.min(175, Math.round(meanLum * 0.82)));

  for (let i = 0, p = 0; i < data.length; i += 4, p += 1) {
    const stretched = Math.round(((gray[p] - minLum) / range) * 255);
    const out = binarize ? (stretched < cutoff ? 0 : 255) : stretched;
    data[i] = out;
    data[i + 1] = out;
    data[i + 2] = out;
    data[i + 3] = 255;
  }

  workCtx.putImageData(imageData, 0, 0);

  if (padding <= 0) return workCanvas;

  const padded = document.createElement('canvas');
  padded.width = innerW + padding * 2;
  padded.height = innerH + padding * 2;
  const padCtx = padded.getContext('2d');
  if (!padCtx) return workCanvas;

  padCtx.fillStyle = '#FFFFFF';
  padCtx.fillRect(0, 0, padded.width, padded.height);
  padCtx.drawImage(workCanvas, padding, padding);
  return padded;
}

export function loadImageElementFromUrl(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to decode screenshot image.'));
    img.src = url;
  });
}
