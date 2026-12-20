import { FilesetResolver, ImageSegmenter } from '@mediapipe/tasks-vision';
import {
  applyEdgeShift,
  applyManualBrushOffset,
  computeMaskAlpha,
  computePersonBoundingBox,
  computePortraitCropRect,
  estimateDataUrlBytes,
  keepPrimaryPersonMask,
  refineMaskEdgeAware,
} from './personCutoutMath';

const MEDIAPIPE_WASM_URL =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm';
const MULTICLASS_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/latest/selfie_multiclass_256x256.tflite';
const SELFIE_FALLBACK_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite';

const MAX_SEGMENT_DIM = 1152;
const MAX_FIRESTORE_DATA_URL_BYTES = 580_000;

export interface CutoutOptions {
  threshold: number; // 0.05 .. 0.95
  feather: number; // 0.01 .. 0.30
  contrast: number; // 1.0 .. 4.0
  edgeShift: number; // -6 .. +6 px (shrink/grow)
  padding: number; // 0.00 .. 0.24
  edgeSnap: boolean;
  cleanIslands: boolean;
  softEdgeClean: boolean;
}

export const DEFAULT_CUTOUT_OPTIONS: CutoutOptions = {
  threshold: 0.48,
  feather: 0.1,
  contrast: 1.9,
  edgeShift: 0,
  padding: 0.06,
  edgeSnap: true,
  cleanIslands: true,
  softEdgeClean: true,
};

export interface PreparedCutoutSession {
  width: number;
  height: number;
  sourcePixels: Uint8ClampedArray;
  rawMask: Float32Array;
  refinedMask: Float32Array;
  originalPreviewUrl: string;
  modelName: 'multiclass' | 'selfie';
}

export interface RenderedCutoutResult {
  dataUrl: string;
  width: number;
  height: number;
  bytes: number;
  personDetected: boolean;
  mimeType: string;
}

let segmenterPromise: Promise<{ segmenter: ImageSegmenter; modelName: 'multiclass' | 'selfie' }> | null = null;

async function getSegmenter(): Promise<{
  segmenter: ImageSegmenter;
  modelName: 'multiclass' | 'selfie';
}> {
  if (segmenterPromise) return segmenterPromise;

  segmenterPromise = (async () => {
    const vision = await FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_URL);

    // Prefer Google's 6-class portrait segmenter (hair, skin, face, clothes, accessories)
    // for dramatically sharper hair and shoulder separation.
    const attempts: { url: string; modelName: 'multiclass' | 'selfie'; delegate: 'GPU' | 'CPU' }[] = [
      { url: MULTICLASS_MODEL_URL, modelName: 'multiclass', delegate: 'GPU' },
      { url: MULTICLASS_MODEL_URL, modelName: 'multiclass', delegate: 'CPU' },
      { url: SELFIE_FALLBACK_MODEL_URL, modelName: 'selfie', delegate: 'GPU' },
      { url: SELFIE_FALLBACK_MODEL_URL, modelName: 'selfie', delegate: 'CPU' },
    ];

    let lastError: unknown;
    for (const attempt of attempts) {
      try {
        const segmenter = await ImageSegmenter.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: attempt.url,
            delegate: attempt.delegate,
          },
          runningMode: 'IMAGE',
          outputCategoryMask: false,
          outputConfidenceMasks: true,
        });
        return { segmenter, modelName: attempt.modelName };
      } catch (err) {
        lastError = err;
      }
    }
    throw lastError instanceof Error
      ? lastError
      : new Error('Could not initialize the AI segmentation model.');
  })().catch((err) => {
    segmenterPromise = null;
    throw err;
  });

  return segmenterPromise;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode the selected image file.'));
    img.src = src;
  });
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.readAsDataURL(file);
  });
}

function copyConfidenceMask(
  rawMask: Float32Array,
  maskW: number,
  maskH: number,
  targetW: number,
  targetH: number,
): Float32Array {
  if (maskW === targetW && maskH === targetH) {
    return new Float32Array(rawMask);
  }
  const out = new Float32Array(targetW * targetH);
  for (let y = 0; y < targetH; y++) {
    const sy = Math.min(maskH - 1, (y / Math.max(1, targetH - 1)) * (maskH - 1));
    const y0 = Math.floor(sy);
    const y1 = Math.min(maskH - 1, y0 + 1);
    const fy = sy - y0;
    for (let x = 0; x < targetW; x++) {
      const sx = Math.min(maskW - 1, (x / Math.max(1, targetW - 1)) * (maskW - 1));
      const x0 = Math.floor(sx);
      const x1 = Math.min(maskW - 1, x0 + 1);
      const fx = sx - x0;

      const v00 = rawMask[y0 * maskW + x0];
      const v10 = rawMask[y0 * maskW + x1];
      const v01 = rawMask[y1 * maskW + x0];
      const v11 = rawMask[y1 * maskW + x1];

      const top = v00 + (v10 - v00) * fx;
      const bot = v01 + (v11 - v01) * fx;
      out[y * targetW + x] = top + (bot - top) * fy;
    }
  }
  return out;
}

/**
 * Runs Google MediaPipe 6-class person segmentation on the uploaded image file,
 * applies boundary-only joint bilateral RGB edge snapping, and keeps both raw and
 * edge-snapped masks in memory for instant slider & manual brush refinement.
 */
export async function preparePersonCutoutSession(
  file: File,
  onProgress?: (stage: string) => void,
): Promise<PreparedCutoutSession> {
  if (!/^image\/(jpeg|png|webp|avif)$/i.test(file.type)) {
    throw new Error('Please upload a JPG, PNG, or WebP portrait image.');
  }

  onProgress?.('Reading image…');
  const rawDataUrl = await readFileAsDataUrl(file);
  const img = await loadImageElement(rawDataUrl);

  const scale = Math.min(1, MAX_SEGMENT_DIM / Math.max(img.naturalWidth, img.naturalHeight));
  const width = Math.max(1, Math.round(img.naturalWidth * scale));
  const height = Math.max(1, Math.round(img.naturalHeight * scale));

  const workCanvas = document.createElement('canvas');
  workCanvas.width = width;
  workCanvas.height = height;
  const ctx = workCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas 2D context is not available in this browser.');
  ctx.drawImage(img, 0, 0, width, height);
  const imageData = ctx.getImageData(0, 0, width, height);

  onProgress?.('Loading HD multi-class person segmenter…');
  const { segmenter, modelName } = await getSegmenter();

  onProgress?.('Detecting hair, face, clothes & snapping edges…');
  const result = segmenter.segment(workCanvas);
  const masks = result.confidenceMasks;
  if (!masks || masks.length === 0) {
    result.close?.();
    throw new Error('Segmentation returned no mask. Try a clearer portrait photo.');
  }

  const maskW = masks[0].width;
  const maskH = masks[0].height;
  let combinedRaw: Float32Array;

  if (modelName === 'multiclass' && masks.length >= 2) {
    // Class 0 is background; sum classes 1..N (hair, body, face, clothes, accessories)
    // for maximum fidelity around wispy hair and layered clothing.
    combinedRaw = new Float32Array(maskW * maskH);
    for (let c = 1; c < masks.length; c++) {
      const m = masks[c].getAsFloat32Array();
      for (let i = 0; i < combinedRaw.length; i++) {
        combinedRaw[i] += m[i];
      }
    }
    for (let i = 0; i < combinedRaw.length; i++) {
      combinedRaw[i] = Math.max(0, Math.min(1, combinedRaw[i]));
    }
  } else {
    combinedRaw = new Float32Array(masks[0].getAsFloat32Array());
  }

  result.close?.();

  const resampled = copyConfidenceMask(combinedRaw, maskW, maskH, width, height);

  // Sanity check against inverted masks
  let cornerSum = 0;
  let cornerCount = 0;
  const sampleStep = Math.max(4, Math.floor(Math.min(width, height) / 24));
  for (let x = 0; x < width; x += sampleStep) {
    cornerSum += resampled[x];
    cornerCount++;
  }
  const avgTopEdge = cornerCount > 0 ? cornerSum / cornerCount : 0;

  let centerSum = 0;
  let centerCount = 0;
  for (let y = Math.floor(height * 0.3); y < Math.floor(height * 0.72); y += sampleStep) {
    for (let x = Math.floor(width * 0.3); x < Math.floor(width * 0.7); x += sampleStep) {
      centerSum += resampled[y * width + x];
      centerCount++;
    }
  }
  const avgCenter = centerCount > 0 ? centerSum / centerCount : 1;

  if (avgTopEdge > 0.75 && avgCenter < 0.35) {
    for (let i = 0; i < resampled.length; i++) {
      resampled[i] = 1 - resampled[i];
    }
  }

  // Two light boundary-only bilateral passes snap upscaled edges sharply onto real hair/clothes
  const sourcePixels = new Uint8ClampedArray(imageData.data);
  const refinedMask = refineMaskEdgeAware(
    refineMaskEdgeAware(resampled, sourcePixels, width, height, 4, 28),
    sourcePixels,
    width,
    height,
    2,
    20,
  );

  const originalPreviewUrl = workCanvas.toDataURL('image/jpeg', 0.8);

  return {
    width,
    height,
    sourcePixels,
    rawMask: resampled,
    refinedMask,
    originalPreviewUrl,
    modelName,
  };
}

/**
 * Computes the combined alpha Uint8ClampedArray applying threshold, contrast,
 * feather, morphological edge shift, primary-person island cleanup, and manual brush layer.
 */
export function computeCompositeCutoutPixels(
  session: PreparedCutoutSession,
  options: CutoutOptions,
  manualOffset?: Float32Array | null,
): { outPixels: Uint8ClampedArray<ArrayBuffer>; alphaBuffer: Uint8ClampedArray<ArrayBuffer> } {
  const { width, height, sourcePixels, rawMask, refinedMask } = session;
  const baseMask = options.edgeSnap ? refinedMask : rawMask;
  const n = width * height;

  let alphaBuffer: Uint8ClampedArray<ArrayBuffer> = new Uint8ClampedArray(n);
  for (let i = 0; i < n; i++) {
    alphaBuffer[i] = computeMaskAlpha(
      baseMask[i],
      options.threshold,
      options.feather,
      options.contrast,
    );
  }

  if (options.cleanIslands) {
    alphaBuffer = keepPrimaryPersonMask(alphaBuffer, width, height, 0.012);
  }

  if (options.edgeShift !== 0) {
    alphaBuffer = applyEdgeShift(alphaBuffer, width, height, options.edgeShift);
  }

  const outPixels = new Uint8ClampedArray(sourcePixels);
  for (let i = 0; i < n; i++) {
    const manual = manualOffset ? manualOffset[i] : 0;
    const a = applyManualBrushOffset(alphaBuffer[i], manual);
    alphaBuffer[i] = a;
    outPixels[i * 4 + 3] = a;

    // Gentle edge decontamination reduces bright background fringe on hair & shoulders
    if (options.softEdgeClean && a > 0 && a < 215) {
      const dim = 0.8 + (a / 215) * 0.2;
      outPixels[i * 4] = Math.round(outPixels[i * 4] * dim);
      outPixels[i * 4 + 1] = Math.round(outPixels[i * 4 + 1] * dim);
      outPixels[i * 4 + 2] = Math.round(outPixels[i * 4 + 2] * dim);
    }
  }

  return { outPixels, alphaBuffer };
}

/**
 * Draws the full uncropped composited cutout onto an interactive HTML5 canvas for
 * 60fps manual Erase/Restore brushing.
 */
export function drawCutoutToCanvas(
  canvas: HTMLCanvasElement,
  session: PreparedCutoutSession,
  options: CutoutOptions,
  manualOffset?: Float32Array | null,
): void {
  if (canvas.width !== session.width) canvas.width = session.width;
  if (canvas.height !== session.height) canvas.height = session.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const { outPixels } = computeCompositeCutoutPixels(session, options, manualOffset);
  ctx.putImageData(new ImageData(outPixels, session.width, session.height), 0, 0);
}

/**
 * Auto-crops tightly around the final cutout (including manual edits) and encodes
 * a transparent WebP (or PNG fallback) safely under Firestore's 1 MiB limit.
 */
export function renderCutoutFromSession(
  session: PreparedCutoutSession,
  options: CutoutOptions,
  manualOffset?: Float32Array | null,
  preferPng = false,
): RenderedCutoutResult {
  const { width, height } = session;
  const { outPixels, alphaBuffer } = computeCompositeCutoutPixels(session, options, manualOffset);

  const bbox = computePersonBoundingBox(alphaBuffer, width, height, 42);
  const crop = computePortraitCropRect(bbox, width, height, options.padding);

  const fullCanvas = document.createElement('canvas');
  fullCanvas.width = width;
  fullCanvas.height = height;
  const fullCtx = fullCanvas.getContext('2d');
  if (!fullCtx) throw new Error('Canvas 2D context unavailable.');
  fullCtx.putImageData(new ImageData(outPixels, width, height), 0, 0);

  let targetW = crop.width;
  let targetH = crop.height;
  const maxOutH = preferPng ? 1024 : 920;
  if (targetH > maxOutH) {
    const r = maxOutH / targetH;
    targetW = Math.max(1, Math.round(targetW * r));
    targetH = maxOutH;
  }

  const cropCanvas = document.createElement('canvas');
  cropCanvas.width = targetW;
  cropCanvas.height = targetH;
  const cropCtx = cropCanvas.getContext('2d');
  if (!cropCtx) throw new Error('Canvas 2D context unavailable.');
  cropCtx.drawImage(
    fullCanvas,
    crop.x,
    crop.y,
    crop.width,
    crop.height,
    0,
    0,
    targetW,
    targetH,
  );

  if (preferPng) {
    const pngUrl = cropCanvas.toDataURL('image/png');
    return {
      dataUrl: pngUrl,
      width: targetW,
      height: targetH,
      bytes: estimateDataUrlBytes(pngUrl),
      personDetected: bbox.found,
      mimeType: 'image/png',
    };
  }

  let mimeType = 'image/webp';
  let bestUrl = '';
  for (const q of [0.88, 0.78, 0.68, 0.58]) {
    const url = cropCanvas.toDataURL('image/webp', q);
    if (!url.startsWith('data:image/webp')) {
      mimeType = 'image/png';
      break;
    }
    bestUrl = url;
    if (estimateDataUrlBytes(url) <= MAX_FIRESTORE_DATA_URL_BYTES) {
      return {
        dataUrl: url,
        width: targetW,
        height: targetH,
        bytes: estimateDataUrlBytes(url),
        personDetected: bbox.found,
        mimeType,
      };
    }
  }

  let scaleFactor = 0.78;
  while (scaleFactor >= 0.45) {
    const w2 = Math.max(1, Math.round(targetW * scaleFactor));
    const h2 = Math.max(1, Math.round(targetH * scaleFactor));
    const c2 = document.createElement('canvas');
    c2.width = w2;
    c2.height = h2;
    const ctx2 = c2.getContext('2d');
    if (ctx2) {
      ctx2.drawImage(cropCanvas, 0, 0, w2, h2);
      const url = c2.toDataURL(mimeType, mimeType === 'image/webp' ? 0.74 : undefined);
      bestUrl = url;
      if (estimateDataUrlBytes(url) <= MAX_FIRESTORE_DATA_URL_BYTES) {
        return {
          dataUrl: url,
          width: w2,
          height: h2,
          bytes: estimateDataUrlBytes(url),
          personDetected: bbox.found,
          mimeType,
        };
      }
    }
    scaleFactor -= 0.14;
  }

  return {
    dataUrl: bestUrl || cropCanvas.toDataURL('image/png'),
    width: targetW,
    height: targetH,
    bytes: estimateDataUrlBytes(bestUrl),
    personDetected: bbox.found,
    mimeType,
  };
}
