/**
 * Exact (SHA-256) + Perceptual (multi-crop 64-bit dHash & core luma signature)
 * image fingerprinting so re-uploaded screenshots AND screenshots-of-screenshots
 * (cropped/padded/re-compressed phone captures) are caught reliably.
 */

const _urlFingerprintCache = new Map();

function simpleFallbackHash(text) {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < text.length; i += 1) {
    const c = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193);
    h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

export async function computeBufferSha256(arrayBuffer) {
  const bytes = new Uint8Array(arrayBuffer);
  if (typeof crypto !== 'undefined' && crypto.subtle && typeof crypto.subtle.digest === 'function') {
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let sample = '';
  const step = Math.max(1, Math.floor(bytes.length / 4096));
  for (let i = 0; i < bytes.length; i += step) {
    sample += String.fromCharCode(bytes[i]);
  }
  return `${bytes.length.toString(16)}-${simpleFallbackHash(sample)}`;
}

function loadImageElement(src) {
  return new Promise((resolve, reject) => {
    if (typeof Image === 'undefined') {
      reject(new Error('Image API unavailable'));
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function computeCropDHash64(img, { cropX = 0, cropY = 0, cropW = 1, cropH = 1 } = {}) {
  if (typeof document === 'undefined') return '';
  const width = 9;
  const height = 8;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return '';

  const natW = img.naturalWidth || img.width || 380;
  const natH = img.naturalHeight || img.height || 540;
  const sx = Math.round(natW * cropX);
  const sy = Math.round(natH * cropY);
  const sw = Math.max(1, Math.round(natW * cropW));
  const sh = Math.max(1, Math.round(natH * cropH));

  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, width, height);
  const pixels = ctx.getImageData(0, 0, width, height).data;

  const luma = new Float32Array(width * height);
  for (let i = 0; i < width * height; i += 1) {
    const idx = i * 4;
    luma[i] = pixels[idx] * 0.299 + pixels[idx + 1] * 0.587 + pixels[idx + 2] * 0.114;
  }

  let hex = '';
  let nibble = 0;
  let bitCount = 0;
  for (let row = 0; row < height; row += 1) {
    for (let col = 0; col < width - 1; col += 1) {
      const left = luma[row * width + col];
      const right = luma[row * width + col + 1];
      nibble = (nibble << 1) | (left > right ? 1 : 0);
      bitCount += 1;
      if (bitCount === 4) {
        hex += nibble.toString(16);
        nibble = 0;
        bitCount = 0;
      }
    }
  }
  return hex;
}

function computeCoreLumaSignature(img) {
  if (typeof document === 'undefined') return '';
  const size = 6;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return '';

  const natW = img.naturalWidth || img.width || 380;
  const natH = img.naturalHeight || img.height || 540;
  ctx.drawImage(
    img,
    Math.round(natW * 0.12),
    Math.round(natH * 0.12),
    Math.max(1, Math.round(natW * 0.76)),
    Math.max(1, Math.round(natH * 0.76)),
    0,
    0,
    size,
    size,
  );
  const pixels = ctx.getImageData(0, 0, size, size).data;
  const values = [];
  let minVal = 255;
  let maxVal = 0;
  for (let i = 0; i < size * size; i += 1) {
    const idx = i * 4;
    const lum = pixels[idx] * 0.299 + pixels[idx + 1] * 0.587 + pixels[idx + 2] * 0.114;
    values.push(lum);
    if (lum < minVal) minVal = lum;
    if (lum > maxVal) maxVal = lum;
  }
  const span = Math.max(1, maxVal - minVal);
  return values.map((v) => Math.min(15, Math.floor(((v - minVal) / span) * 15)).toString(16)).join('');
}

export function hammingDistanceHex(hexA, hexB) {
  if (!hexA || !hexB || hexA.length !== hexB.length) return 64;
  let dist = 0;
  for (let i = 0; i < hexA.length; i += 1) {
    let xor = parseInt(hexA[i], 16) ^ parseInt(hexB[i], 16);
    while (xor) {
      dist += xor & 1;
      xor >>= 1;
    }
  }
  return dist;
}

function lumaSignatureDiff(sigA, sigB) {
  if (!sigA || !sigB || sigA.length !== sigB.length) return 15;
  let total = 0;
  for (let i = 0; i < sigA.length; i += 1) {
    total += Math.abs(parseInt(sigA[i], 16) - parseInt(sigB[i], 16));
  }
  return total / sigA.length;
}

/**
 * Compute file SHA-256 and multi-crop perceptual visual hashes from a File or image URL.
 */
export async function computeImageFingerprint({ file = null, dataUrl = '' } = {}) {
  let sha256 = '';
  let previewSrc = dataUrl;
  let revokeAfter = false;

  try {
    if (typeof File !== 'undefined' && file instanceof File) {
      const buffer = await file.arrayBuffer();
      sha256 = await computeBufferSha256(buffer);
      if (!previewSrc && typeof URL !== 'undefined' && URL.createObjectURL) {
        previewSrc = URL.createObjectURL(file);
        revokeAfter = true;
      }
    } else if (dataUrl) {
      sha256 = simpleFallbackHash(dataUrl);
    }

    if (!previewSrc) {
      return {
        sha256,
        fullDHash: '',
        centerDHash: '',
        tightDHash: '',
        coreLumaSig: '',
      };
    }

    const img = await loadImageElement(previewSrc);
    return {
      sha256,
      fullDHash: computeCropDHash64(img, { cropX: 0, cropY: 0, cropW: 1, cropH: 1 }),
      centerDHash: computeCropDHash64(img, { cropX: 0.08, cropY: 0.1, cropW: 0.84, cropH: 0.8 }),
      tightDHash: computeCropDHash64(img, { cropX: 0.12, cropY: 0.18, cropW: 0.76, cropH: 0.64 }),
      coreLumaSig: computeCoreLumaSignature(img),
    };
  } catch {
    return {
      sha256,
      fullDHash: '',
      centerDHash: '',
      tightDHash: '',
      coreLumaSig: '',
    };
  } finally {
    if (revokeAfter && previewSrc && typeof URL !== 'undefined' && URL.revokeObjectURL) {
      URL.revokeObjectURL(previewSrc);
    }
  }
}

/**
 * Compare two image fingerprints for exact match OR visual screenshot-of-screenshot similarity.
 */
export function compareImageFingerprints(fpA, fpB) {
  if (!fpA || !fpB) return null;

  if (fpA.sha256 && fpB.sha256 && fpA.sha256 === fpB.sha256) {
    return {
      isDuplicate: true,
      matchType: 'exact_file',
      similarityPct: 100,
      reason: 'Identical screenshot file has already been used for a recorded payment.',
    };
  }

  const sameCropPairs = [
    [fpA.fullDHash, fpB.fullDHash],
    [fpA.centerDHash, fpB.centerDHash],
    [fpA.tightDHash, fpB.tightDHash],
  ].filter(([a, b]) => a && b && a.length === b.length);

  const crossCropPairs = [
    [fpA.centerDHash, fpB.fullDHash],
    [fpA.tightDHash, fpB.fullDHash],
    [fpA.tightDHash, fpB.centerDHash],
    [fpA.fullDHash, fpB.centerDHash],
    [fpA.fullDHash, fpB.tightDHash],
    [fpA.centerDHash, fpB.tightDHash],
  ].filter(([a, b]) => a && b && a.length === b.length);

  let bestSameDist = 64;
  sameCropPairs.forEach(([a, b]) => {
    const d = hammingDistanceHex(a, b);
    if (d < bestSameDist) bestSameDist = d;
  });

  let bestCrossDist = 64;
  crossCropPairs.forEach(([a, b]) => {
    const d = hammingDistanceHex(a, b);
    if (d < bestCrossDist) bestCrossDist = d;
  });

  const lumaDiff = lumaSignatureDiff(fpA.coreLumaSig, fpB.coreLumaSig);

  if (bestSameDist <= 8 && (lumaDiff <= 2.4 || !fpA.coreLumaSig || !fpB.coreLumaSig)) {
    const similarityPct = Math.round(((64 - bestSameDist) / 64) * 100);
    return {
      isDuplicate: true,
      matchType: 'visual_match',
      similarityPct,
      reason: `Visually matches a previously submitted screenshot (${similarityPct}% similarity).`,
    };
  }

  if (bestCrossDist <= 9 && (lumaDiff <= 2.8 || !fpA.coreLumaSig || !fpB.coreLumaSig)) {
    const similarityPct = Math.round(((64 - bestCrossDist) / 64) * 100);
    return {
      isDuplicate: true,
      matchType: 'rescreenshot_match',
      similarityPct,
      reason: `Matches a cropped or re-captured screenshot of a previously submitted receipt (${similarityPct}% structural match).`,
    };
  }

  return null;
}

async function resolveCachedUrlFingerprint(url) {
  if (!url) return null;
  if (_urlFingerprintCache.has(url)) {
    return _urlFingerprintCache.get(url);
  }
  const fp = await computeImageFingerprint({ dataUrl: url });
  if (fp.fullDHash || fp.sha256) {
    _urlFingerprintCache.set(url, fp);
  }
  return fp;
}

/**
 * Search active (non-reversed) payments and previously uploaded screenshot records
 * for exact file or perceptual visual duplicates.
 */
export async function findDuplicateScreenshotMatch({
  fingerprint,
  payments = [],
  screenshots = [],
  students = [],
} = {}) {
  if (!fingerprint || (!fingerprint.sha256 && !fingerprint.fullDHash)) {
    return null;
  }

  const studentMap = new Map(students.map((s) => [s.id, s]));
  let bestMatch = null;

  for (const payment of payments) {
    if (payment.status === 'reversed') continue;
    let existingFp = payment.screenshotFingerprint || null;
    if (!existingFp && payment.screenshotUrl) {
      existingFp = await resolveCachedUrlFingerprint(payment.screenshotUrl);
    }
    if (!existingFp) continue;

    const comparison = compareImageFingerprints(fingerprint, existingFp);
    if (comparison?.isDuplicate) {
      const student = studentMap.get(payment.studentId);
      if (!bestMatch || comparison.similarityPct > bestMatch.similarityPct) {
        bestMatch = {
          ...comparison,
          matchedPayment: payment,
          studentName: student?.name || 'Registered Student',
          utr: payment.utr || '',
          paymentId: payment.paymentId || payment.receiptNo || payment.id,
          paidDate: payment.paidDate,
          amount: payment.amount,
        };
      }
    }
  }

  if (bestMatch) return bestMatch;

  for (const scr of screenshots) {
    if (scr.status !== 'verified' && !scr.matchedPaymentId) continue;
    let existingFp = scr.fingerprint || null;
    if (!existingFp && scr.imageUrl) {
      existingFp = await resolveCachedUrlFingerprint(scr.imageUrl);
    }
    if (!existingFp) continue;

    const comparison = compareImageFingerprints(fingerprint, existingFp);
    if (comparison?.isDuplicate) {
      return {
        ...comparison,
        matchedPayment: null,
        studentName: scr.extracted?.payerName || scr.fileName || 'Previous Upload',
        utr: scr.extracted?.utr || '',
        paymentId: scr.fileName || scr.id,
        paidDate: scr.extracted?.paymentDate || scr.uploadedAt?.slice(0, 10) || '',
        amount: scr.extracted?.amount || 0,
      };
    }
  }

  return null;
}

/**
 * Derive a deterministic 12-digit numeric UTR-style reference from a fingerprint
 * for offline mock simulation so re-uploading the exact same image produces the same mock UTR.
 */
export function deriveDeterministicMockUtr(fingerprint) {
  const seed = String(fingerprint?.centerDHash || fingerprint?.fullDHash || fingerprint?.sha256 || '');
  if (!seed) return '634912340987';
  let acc = 0;
  for (let i = 0; i < seed.length; i += 1) {
    acc = (acc * 31 + seed.charCodeAt(i)) % 100000000;
  }
  return `6349${String(acc).padStart(8, '0')}`;
}
