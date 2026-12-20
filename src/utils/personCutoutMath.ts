export interface PersonBoundingBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  found: boolean;
}

export interface CropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type BrushMode = 'erase' | 'restore';

/**
 * Applies S-curve contrast boosting around the threshold midpoint followed by
 * smoothstep feathering. Gives much cleaner separation for hair and clothing edges
 * than simple linear thresholding.
 */
export function computeMaskAlpha(
  confidence: number,
  threshold: number,
  feather: number,
  contrast = 1,
): number {
  let c = Number.isFinite(confidence) ? Math.max(0, Math.min(1, confidence)) : 0;

  // Apply gentle contrast curve centered on threshold so borderline hair/clothing
  // probabilities separate crisply without clipping mid-tones abruptly.
  if (contrast > 1.01) {
    const k = Math.min(6, contrast);
    const centered = c - threshold;
    c = 1 / (1 + Math.exp(-centered * k * 6.5));
    // Re-center sigmoid at 0.5 corresponding to threshold
    const f = Math.max(0.015, feather);
    const low = 0.5 - f * 0.5;
    const high = 0.5 + f * 0.5;
    if (c <= low) return 0;
    if (c >= high) return 255;
    const t = (c - low) / (high - low);
    return Math.round(t * t * (3 - 2 * t) * 255);
  }

  const f = Math.max(0.01, feather);
  const low = threshold - f * 0.5;
  const high = threshold + f * 0.5;
  if (c <= low) return 0;
  if (c >= high) return 255;
  const t = (c - low) / (high - low);
  const smooth = t * t * (3 - 2 * t);
  return Math.round(smooth * 255);
}

/**
 * Fast boundary-only joint bilateral filter that snaps upscaled segmentation mask
 * edges to real RGB edges in the photograph (hair, jacket collars, ears, shoulders).
 */
export function refineMaskEdgeAware(
  mask: Float32Array,
  rgbaPixels: Uint8ClampedArray,
  width: number,
  height: number,
  radius = 3,
  colorSigma = 26,
): Float32Array {
  const out = new Float32Array(mask);
  const invColorVar = 1 / (2 * Math.max(1, colorSigma * colorSigma));
  const invSpaceVar = 1 / (2 * Math.max(1, radius * radius * 0.45));

  for (let y = 1; y < height - 1; y++) {
    const row = y * width;
    for (let x = 1; x < width - 1; x++) {
      const idx = row + x;
      const m = mask[idx];
      // Skip confident interior/exterior pixels — keeps processing fast (~20-40ms)
      if (m <= 0.02 || m >= 0.98) continue;

      const p = idx * 4;
      const r0 = rgbaPixels[p];
      const g0 = rgbaPixels[p + 1];
      const b0 = rgbaPixels[p + 2];

      let wSum = 0;
      let valSum = 0;

      const yStart = Math.max(0, y - radius);
      const yEnd = Math.min(height - 1, y + radius);
      const xStart = Math.max(0, x - radius);
      const xEnd = Math.min(width - 1, x + radius);

      for (let ny = yStart; ny <= yEnd; ny++) {
        const nRow = ny * width;
        const dy = ny - y;
        for (let nx = xStart; nx <= xEnd; nx++) {
          const nIdx = nRow + nx;
          const np = nIdx * 4;
          const dr = rgbaPixels[np] - r0;
          const dg = rgbaPixels[np + 1] - g0;
          const db = rgbaPixels[np + 2] - b0;
          const colorDist2 = dr * dr + dg * dg + db * db;
          const dx = nx - x;
          const spaceDist2 = dx * dx + dy * dy;

          const w = Math.exp(-colorDist2 * invColorVar - spaceDist2 * invSpaceVar);
          wSum += w;
          valSum += w * mask[nIdx];
        }
      }

      if (wSum > 0) {
        out[idx] = valSum / wSum;
      }
    }
  }
  return out;
}

/**
 * Separable morphological erode (shiftPx < 0) or dilate (shiftPx > 0) to shrink
 * bright background halos or gently recover clipped hair/clothing strands.
 */
export function applyEdgeShift(
  alpha: Uint8ClampedArray<ArrayBuffer>,
  width: number,
  height: number,
  shiftPx: number,
): Uint8ClampedArray<ArrayBuffer> {
  const r = Math.max(-8, Math.min(8, Math.round(shiftPx)));
  if (r === 0) return alpha;

  const isDilate = r > 0;
  const rad = Math.abs(r);
  const temp = new Uint8ClampedArray(alpha.length);
  const out = new Uint8ClampedArray(alpha.length);

  // Horizontal pass
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      const x0 = Math.max(0, x - rad);
      const x1 = Math.min(width - 1, x + rad);
      let best = alpha[row + x];
      for (let nx = x0; nx <= x1; nx++) {
        const v = alpha[row + nx];
        if (isDilate ? v > best : v < best) best = v;
      }
      temp[row + x] = best;
    }
  }

  // Vertical pass
  for (let y = 0; y < height; y++) {
    const y0 = Math.max(0, y - rad);
    const y1 = Math.min(height - 1, y + rad);
    for (let x = 0; x < width; x++) {
      let best = temp[y * width + x];
      for (let ny = y0; ny <= y1; ny++) {
        const v = temp[ny * width + x];
        if (isDilate ? v > best : v < best) best = v;
      }
      out[y * width + x] = best;
    }
  }

  return out;
}

/**
 * Blends a non-destructive manual brush offset (-1 = erase, 0 = auto, +1 = restore)
 * with the auto-computed alpha pixel value (0..255).
 */
export function applyManualBrushOffset(autoAlpha: number, offset: number): number {
  if (!offset) return autoAlpha;
  if (offset < 0) {
    const factor = Math.max(0, 1 + offset);
    return Math.round(autoAlpha * factor);
  }
  const factor = Math.min(1, offset);
  return Math.round(autoAlpha + (255 - autoAlpha) * factor);
}

/**
 * Stamps a continuous interpolated brush stroke from (x0, y0) to (x1, y1) directly
 * into the non-destructive manualOffset Float32Array buffer.
 */
export function paintBrushStroke(
  offsetBuffer: Float32Array,
  width: number,
  height: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  radius: number,
  strength: number,
  mode: BrushMode,
  soft: boolean,
): void {
  const rad = Math.max(2, radius);
  const str = Math.max(0.05, Math.min(1, strength));
  const dist = Math.hypot(x1 - x0, y1 - y0);
  const step = Math.max(1, rad * 0.25);
  const steps = dist === 0 ? 0 : Math.ceil(dist / step);

  for (let s = 0; s <= steps; s++) {
    const t = steps === 0 ? 0 : s / steps;
    const cx = x0 + (x1 - x0) * t;
    const cy = y0 + (y1 - y0) * t;

    const minX = Math.max(0, Math.floor(cx - rad));
    const maxX = Math.min(width - 1, Math.ceil(cx + rad));
    const minY = Math.max(0, Math.floor(cy - rad));
    const maxY = Math.min(height - 1, Math.ceil(cy + rad));

    for (let y = minY; y <= maxY; y++) {
      const row = y * width;
      const dy = y - cy;
      for (let x = minX; x <= maxX; x++) {
        const dx = x - cx;
        const d = Math.hypot(dx, dy);
        if (d > rad) continue;
        const norm = d / rad;
        const falloff = soft ? Math.max(0, 1 - norm * norm) : 1;
        const delta = falloff * str;
        const idx = row + x;
        if (mode === 'erase') {
          offsetBuffer[idx] = Math.max(-1, offsetBuffer[idx] - delta);
        } else {
          offsetBuffer[idx] = Math.min(1, offsetBuffer[idx] + delta);
        }
      }
    }
  }
}

/**
 * Removes tiny disconnected background speckles left over after thresholding while
 * keeping the main person silhouette intact.
 */
export function keepPrimaryPersonMask(
  alpha: Uint8ClampedArray<ArrayBuffer>,
  width: number,
  height: number,
  minKeepRatio = 0.012,
): Uint8ClampedArray<ArrayBuffer> {
  const n = width * height;
  const visited = new Uint8Array(n);
  const queue = new Int32Array(n);
  const components: { pixels: number[]; size: number }[] = [];
  let maxSize = 0;

  // Use a stride-safe BFS over pixels with alpha > 24
  for (let i = 0; i < n; i++) {
    if (visited[i] || alpha[i] <= 24) continue;
    let head = 0;
    let tail = 0;
    queue[tail++] = i;
    visited[i] = 1;
    const pixels: number[] = [];

    while (head < tail) {
      const cur = queue[head++];
      pixels.push(cur);
      const x = cur % width;
      const y = (cur - x) / width;

      if (x > 0 && !visited[cur - 1] && alpha[cur - 1] > 24) {
        visited[cur - 1] = 1;
        queue[tail++] = cur - 1;
      }
      if (x < width - 1 && !visited[cur + 1] && alpha[cur + 1] > 24) {
        visited[cur + 1] = 1;
        queue[tail++] = cur + 1;
      }
      if (y > 0 && !visited[cur - width] && alpha[cur - width] > 24) {
        visited[cur - width] = 1;
        queue[tail++] = cur - width;
      }
      if (y < height - 1 && !visited[cur + width] && alpha[cur + width] > 24) {
        visited[cur + width] = 1;
        queue[tail++] = cur + width;
      }
    }

    if (pixels.length > maxSize) maxSize = pixels.length;
    components.push({ pixels, size: pixels.length });
  }

  if (components.length <= 1 || maxSize === 0) return alpha;

  const out = new Uint8ClampedArray(alpha);
  const minArea = Math.max(40, Math.round(maxSize * minKeepRatio));
  for (const comp of components) {
    if (comp.size < minArea) {
      for (const p of comp.pixels) out[p] = 0;
    }
  }
  return out;
}

/**
 * Finds the tight axis-aligned bounding box around pixels whose alpha meets minAlpha.
 */
export function computePersonBoundingBox(
  alphaValues: ArrayLike<number>,
  width: number,
  height: number,
  minAlpha = 48,
): PersonBoundingBox {
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    const rowOffset = y * width;
    for (let x = 0; x < width; x++) {
      if (alphaValues[rowOffset + x] >= minAlpha) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return { minX: 0, minY: 0, maxX: width - 1, maxY: height - 1, found: false };
  }
  return { minX, minY, maxX, maxY, found: true };
}

/**
 * Expands the detected person bounding box with balanced editorial portrait padding.
 * Adds slightly more headroom above the head and keeps the bottom edge tight so
 * the cutout stands flush at the base of the hero stage.
 */
export function computePortraitCropRect(
  bbox: PersonBoundingBox,
  imgWidth: number,
  imgHeight: number,
  paddingRatio = 0.06,
): CropRect {
  if (!bbox.found) {
    return { x: 0, y: 0, width: imgWidth, height: imgHeight };
  }
  const personW = Math.max(1, bbox.maxX - bbox.minX + 1);
  const personH = Math.max(1, bbox.maxY - bbox.minY + 1);
  const padRatio = Math.max(0, Math.min(0.35, paddingRatio));

  const padX = Math.round(personW * padRatio);
  const padTop = Math.round(personH * (padRatio * 1.15));
  const padBottom = Math.round(personH * Math.min(0.03, padRatio * 0.25));

  const x = Math.max(0, bbox.minX - padX);
  const y = Math.max(0, bbox.minY - padTop);
  const right = Math.min(imgWidth, bbox.maxX + 1 + padX);
  const bottom = Math.min(imgHeight, bbox.maxY + 1 + padBottom);

  return {
    x,
    y,
    width: Math.max(1, right - x),
    height: Math.max(1, bottom - y),
  };
}

/**
 * Estimates UTF-8 byte size of a string / data URL for safe Firestore 1 MiB limits.
 */
export function estimateDataUrlBytes(dataUrl: string): number {
  return dataUrl.length;
}
