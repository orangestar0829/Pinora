export const MONOGRAM_TONES = 6;

// A stable letter and color for sites without a usable favicon. The same host
// always gets the same tone, so a row of fallbacks stays easy to tell apart.
export function monogram(host: string, title: string) {
  const name = host.replace(/^www\./, "");
  const source = name || title.trim();
  let hash = 0;
  for (const char of source)
    hash = (Math.imul(hash, 31) + char.codePointAt(0)!) >>> 0;
  return {
    letter: ([...source][0] ?? "?").toUpperCase(),
    tone: hash % MONOGRAM_TONES,
  };
}

export interface Pixels {
  width: number;
  height: number;
  data: ArrayLike<number>;
}

// Chromium answers unknown pages with its generic globe instead of an error.
// Comparing against the image returned for a page that cannot exist detects it.
export function samePixels(a: Pixels, b: Pixels, tolerance = 2): boolean {
  if (a.width !== b.width || a.height !== b.height) return false;
  if (a.data.length !== b.data.length) return false;
  for (let index = 0; index < a.data.length; index++)
    if (Math.abs(a.data[index] - b.data[index]) > tolerance) return false;
  return true;
}
