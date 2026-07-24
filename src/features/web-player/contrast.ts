/*
 * Contrast helpers for the web player's attribution row, which sits outside the
 * pill on the page background and so — unlike the pill — has no self-contained
 * contrast. Reads the effective background behind the row to pick a readable color.
 */

/** An sRGB triple, each channel 0–255. */
export type Rgb = [number, number, number];

/** Parse an sRGB CSS color (`rgb()`, `rgba()`, `#rgb`, `#rrggbb`) to a triple. */
export function parseColor(css: string): Rgb | null {
  const s = css.trim();
  const fn = s.match(/^rgba?\(([^)]+)\)$/i);
  if (fn) {
    const parts = fn[1]
      .split(/[\s,/]+/)
      .filter(Boolean)
      .map(parseFloat);
    if (parts.length >= 3 && parts.slice(0, 3).every((n) => !Number.isNaN(n))) {
      return [parts[0], parts[1], parts[2]];
    }
    return null;
  }
  const hex = s.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (hex) {
    const h = hex[1].length === 3 ? hex[1].replace(/./g, (c) => c + c) : hex[1];
    return [
      Number.parseInt(h.slice(0, 2), 16),
      Number.parseInt(h.slice(2, 4), 16),
      Number.parseInt(h.slice(4, 6), 16),
    ];
  }
  return null;
}

/** Alpha channel of a CSS color (1 for opaque / hex / named). */
export function colorAlpha(css: string): number {
  const fn = css.trim().match(/^rgba?\(([^)]+)\)$/i);
  if (!fn) return 1;
  const parts = fn[1].split(/[\s,/]+/).filter(Boolean);
  return parts.length >= 4 ? Number.parseFloat(parts[3]) : 1;
}

/** WCAG relative luminance (0–1) of an sRGB triple. */
export function relativeLuminance([r, g, b]: Rgb): number {
  const lin = (c: number) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/**
 * Effective opaque background color of the nearest ancestor that has one, or
 * `null` when a gradient/image background (or nothing readable) intervenes
 * first — the caller then keeps the themed color.
 */
export function readEffectiveBackground(start: Element | null): Rgb | null {
  for (let el = start; el; el = el.parentElement) {
    const cs = getComputedStyle(el);
    if (cs.backgroundImage && cs.backgroundImage !== 'none') return null;
    const rgb = parseColor(cs.backgroundColor);
    if (rgb && colorAlpha(cs.backgroundColor) >= 1) return rgb;
  }
  return null;
}

/** Luminance band of the effective page background behind the attribution row. */
export type AttributionBackground = 'dark' | 'mid' | 'light' | 'unreadable';

/**
 * Classifies the effective solid background by luminance: `'dark'` below
 * `darkMax`, `'mid'` below `midMax`, else `'light'`; `'unreadable'` for a
 * gradient/image background.
 */
export function classifyAttributionBackground(
  start: Element | null,
  darkMax = 0.22,
  midMax = 0.62
): AttributionBackground {
  const bg = readEffectiveBackground(start);
  if (!bg) return 'unreadable';
  const l = relativeLuminance(bg);
  if (l < darkMax) return 'dark';
  if (l < midMax) return 'mid';
  return 'light';
}

/** Average relative luminance of the color tokens in a CSS value (e.g. a gradient), or null. */
export function averageColorLuminance(css: string): number | null {
  const tokens = css.match(/#[0-9a-f]{3,8}|rgba?\([^)]+\)/gi);
  if (!tokens) return null;
  const lums = tokens
    .map(parseColor)
    .filter((c): c is Rgb => c !== null)
    .map(relativeLuminance);
  return lums.length ? lums.reduce((a, b) => a + b, 0) / lums.length : null;
}

/**
 * Tone of the nearest ancestor with a gradient/image background — used to pick
 * the fallback chip's shade. `'dark'` when the gradient's average color is dark;
 * `'light'` otherwise (and for images with no parseable colors, so the chip
 * matches the light pill).
 */
export function unreadableBackgroundTone(
  start: Element | null,
  threshold = 0.35
): 'dark' | 'light' {
  for (let el = start; el; el = el.parentElement) {
    const bgi = getComputedStyle(el).backgroundImage;
    if (bgi && bgi !== 'none') {
      const avg = averageColorLuminance(bgi);
      return avg !== null && avg < threshold ? 'dark' : 'light';
    }
  }
  return 'light';
}
