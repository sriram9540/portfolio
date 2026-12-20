import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyEdgeShift,
  applyManualBrushOffset,
  computeMaskAlpha,
  computePersonBoundingBox,
  computePortraitCropRect,
  estimateDataUrlBytes,
  keepPrimaryPersonMask,
  paintBrushStroke,
  refineMaskEdgeAware,
} from './personCutoutMath';

test('computeMaskAlpha produces smooth feathered alpha with contrast boost', () => {
  assert.equal(computeMaskAlpha(0.1, 0.5, 0.12), 0);
  assert.equal(computeMaskAlpha(0.9, 0.5, 0.12), 255);
  const mid = computeMaskAlpha(0.5, 0.5, 0.12);
  assert.ok(mid === 127 || mid === 128);
  assert.equal(computeMaskAlpha(Number.NaN, 0.5, 0.12), 0);

  // Higher contrast separates near-threshold values more strongly
  const lowLinear = computeMaskAlpha(0.42, 0.5, 0.2, 1);
  const lowContrast = computeMaskAlpha(0.42, 0.5, 0.2, 2.5);
  assert.ok(lowContrast <= lowLinear);
});

test('applyEdgeShift shrinks (erodes) and grows (dilates) alpha masks cleanly', () => {
  const w = 7;
  const h = 7;
  const alpha = new Uint8ClampedArray(w * h);
  for (let y = 2; y <= 4; y++) {
    for (let x = 2; x <= 4; x++) {
      alpha[y * w + x] = 255;
    }
  }
  const shrunk = applyEdgeShift(alpha, w, h, -1);
  assert.equal(shrunk[2 * w + 2], 0); // corner eroded
  assert.equal(shrunk[3 * w + 3], 255); // center survives

  const grown = applyEdgeShift(alpha, w, h, 1);
  assert.equal(grown[1 * w + 2], 255); // expanded outward
});

test('manual brush offset and continuous stroke painting erase and restore cleanly', () => {
  assert.equal(applyManualBrushOffset(200, 0), 200);
  assert.equal(applyManualBrushOffset(200, -1), 0);
  assert.equal(applyManualBrushOffset(40, 1), 255);

  const w = 20;
  const h = 20;
  const buf = new Float32Array(w * h);
  paintBrushStroke(buf, w, h, 2, 10, 16, 10, 3, 1, 'erase', false);
  assert.equal(buf[10 * w + 9], -1);
  assert.equal(buf[2 * w + 9], 0);

  paintBrushStroke(buf, w, h, 9, 10, 9, 10, 2, 1, 'restore', false);
  // Single click restore at 100% strength cleanly flips erased pixel back to +1 (visible) or lifts by +1
  assert.equal(buf[10 * w + 9], 0);
  paintBrushStroke(buf, w, h, 9, 10, 9, 10, 2, 1, 'restore', false);
  assert.equal(buf[10 * w + 9], 1);
});

test('refineMaskEdgeAware snaps boundary values toward matching RGB neighbors', () => {
  const w = 5;
  const h = 5;
  const mask = new Float32Array(w * h).fill(0.5);
  // Left side bright (person), right side dark (background)
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      const p = idx * 4;
      const val = x <= 2 ? 230 : 20;
      rgba[p] = val;
      rgba[p + 1] = val;
      rgba[p + 2] = val;
      rgba[p + 3] = 255;
      mask[idx] = x < 2 ? 0.99 : x > 2 ? 0.01 : 0.45;
    }
  }
  const refined = refineMaskEdgeAware(mask, rgba, w, h, 1, 25);
  // Center column (x=2) matches bright left pixels (x=1, mask=0.99), lifting sharply from 0.45 toward foreground
  assert.ok(refined[2 * w + 2] > 0.62);
});

test('keepPrimaryPersonMask removes small floating noise islands', () => {
  const w = 20;
  const h = 20;
  const alpha = new Uint8ClampedArray(w * h);
  // Large main blob (8x8 = 64 px)
  for (let y = 10; y < 18; y++) {
    for (let x = 10; x < 18; x++) alpha[y * w + x] = 255;
  }
  // Tiny stray noise speckle (2 px)
  alpha[1 * w + 1] = 255;
  alpha[1 * w + 2] = 255;
  const cleaned = keepPrimaryPersonMask(alpha, w, h, 0.2);
  assert.equal(cleaned[1 * w + 1], 0);
  assert.equal(cleaned[12 * w + 12], 255);
});

test('computePersonBoundingBox locates tight person bounds and handles empty masks', () => {
  const w = 10;
  const h = 10;
  const mask = new Uint8ClampedArray(w * h);
  assert.equal(computePersonBoundingBox(mask, w, h).found, false);

  for (let y = 2; y <= 8; y++) {
    for (let x = 3; x <= 6; x++) {
      mask[y * w + x] = 200;
    }
  }
  const bbox = computePersonBoundingBox(mask, w, h, 48);
  assert.deepEqual(bbox, { minX: 3, minY: 2, maxX: 6, maxY: 8, found: true });
});

test('computePortraitCropRect adds editorial headroom and stays clamped within image bounds', () => {
  const crop = computePortraitCropRect(
    { minX: 30, minY: 20, maxX: 70, maxY: 95, found: true },
    100,
    100,
    0.1,
  );
  assert.ok(crop.x < 30 && crop.x >= 0);
  assert.ok(crop.y < 20 && crop.y >= 0);
  assert.ok(crop.x + crop.width <= 100);
  assert.ok(crop.y + crop.height <= 100);
  assert.ok(crop.width > 40);
  assert.ok(crop.height > 75);

  const fallback = computePortraitCropRect(
    { minX: 0, minY: 0, maxX: 99, maxY: 99, found: false },
    100,
    100,
    0.1,
  );
  assert.deepEqual(fallback, { x: 0, y: 0, width: 100, height: 100 });
});

test('estimateDataUrlBytes returns accurate byte length', () => {
  assert.equal(estimateDataUrlBytes('data:image/webp;base64,ABCD'), 27);
});
