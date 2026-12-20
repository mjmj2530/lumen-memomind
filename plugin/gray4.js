export const HUD_WIDTH = 600;
export const HUD_HEIGHT = 350;
export const SPLIT_LEFT_WIDTH = 288;
export const SPLIT_RIGHT_X = 300;
export const SPLIT_RIGHT_WIDTH = 288;

/**
 * Convert RGBA pixel buffer into MemoMind GRAY_4 packed bytes.
 * High nibble = even x pixel (0..15), low nibble = odd x pixel (0..15).
 * Stride = ceil(width / 2), zero row padding.
 */
export function rgbaToGray4(rgba, width, height, { invertLightBg = true } = {}) {
  const stride = Math.ceil(width / 2);
  const out = new Uint8Array(stride * height);
  let brightCount = 0;
  const totalPixels = width * height;

  for (let i = 0; i < totalPixels; i++) {
    const o = i * 4;
    const lum = 0.299 * rgba[o] + 0.587 * rgba[o + 1] + 0.114 * rgba[o + 2];
    if (lum > 200) brightCount++;
  }
  // Avoid blinding green waveguide glare on white-background diagrams
  const shouldInvert = invertLightBg && totalPixels > 0 && brightCount / totalPixels > 0.55;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const o = (y * width + x) * 4;
      const alpha = rgba[o + 3] / 255;
      let lum = (0.299 * rgba[o] + 0.587 * rgba[o + 1] + 0.114 * rgba[o + 2]) * alpha;
      if (shouldInvert) lum = 255 - lum;
      const level = Math.max(0, Math.min(15, Math.round((lum / 255) * 15)));
      const byteIndex = y * stride + (x >> 1);
      if ((x & 1) === 0) {
        out[byteIndex] = (out[byteIndex] & 0x0f) | (level << 4);
      } else {
        out[byteIndex] = (out[byteIndex] & 0xf0) | level;
      }
    }
  }
  return { width, height, stride, bytes: out, inverted: shouldInvert };
}

/**
 * Paginate structured Korean/English clinical text into fixed-line HUD pages.
 * Keeps paragraph breaks and bullet prefixes clean for 600x350 displays.
 */
export function paginateText(text, { maxCharsPerLine = 22, maxLinesPerPage = 10 } = {}) {
  const rawLines = String(text || '').replace(/\r\n/g, '\n').split('\n');
  const wrapped = [];

  for (const raw of rawLines) {
    const line = raw.trimEnd();
    if (!line) {
      wrapped.push('');
      continue;
    }
    let rest = line;
    while (rest.length > maxCharsPerLine) {
      wrapped.push(rest.slice(0, maxCharsPerLine));
      rest = rest.slice(maxCharsPerLine);
    }
    wrapped.push(rest);
  }

  const pages = [];
  for (let i = 0; i < wrapped.length; i += maxLinesPerPage) {
    pages.push(wrapped.slice(i, i + maxLinesPerPage).join('\n'));
  }
  return pages.length ? pages : [''];
}

/**
 * Build a deterministic sample dental cross-section GRAY_4 bitmap (288x288)
 * so the HUD preview and Studio work offline without external image fetches.
 */
export function buildSampleToothDiagram(width = 288, height = 288) {
  const rgba = new Uint8Array(width * height * 4);
  const setPx = (x, y, v) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    const o = (y * width + x) * 4;
    rgba[o] = v;
    rgba[o + 1] = v;
    rgba[o + 2] = v;
    rgba[o + 3] = 255;
  };
  const cx = width / 2;
  const cy = height / 2;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const dx = (x - cx) / 96;
      const dy = (y - cy) / 112;
      const r = dx * dx + dy * dy;
      if (r <= 1.0 && r >= 0.88) setPx(x, y, 255); // Enamel outer contour
      else if (r < 0.88 && r >= 0.35 && y < cy + 60) setPx(x, y, 105); // Dentin
      else if (r < 0.35 && r >= 0.25 && y < cy + 40) setPx(x, y, 220); // Pulp chamber wall
      else if (r < 0.25 && y < cy + 40) setPx(x, y, 55); // Pulp core
    }
  }
  return rgbaToGray4(rgba, width, height, { invertLightBg: false });
}
